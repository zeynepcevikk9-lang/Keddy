"""MediaPipe .tflite modelleri -> TensorFlow.js graph-model, ağırlıklar 8 bit (derinlik süzgeçleri 16 bit).

  magic_touch  dokunulan nesneyi keser            -> public/models/cat-cut
  deeplab_v3   fotoğrafta kedinin yerini bulur    -> public/models/cat-find

Uygulama zaten TensorFlow.js indirdiği için ikinci bir çalışma ortamı (MediaPipe wasm, ~9 MB) gerekmez.

    pip install tflite numpy
    curl -O https://storage.googleapis.com/mediapipe-models/interactive_segmenter/magic_touch/float32/1/magic_touch.tflite
    curl -O https://storage.googleapis.com/mediapipe-models/image_segmenter/deeplab_v3/float32/1/deeplab_v3.tflite
    python3 scripts/sticker-model/convert.py magic_touch.tflite public/models/cat-cut
    python3 scripts/sticker-model/convert.py deeplab_v3.tflite public/models/cat-find
"""
import base64
import json
import os
import sys

import numpy as np
import tflite

src, out = sys.argv[1], sys.argv[2]
buf = open(src, "rb").read()
model = tflite.Model.GetRootAsModel(buf, 0)
g = model.Subgraphs(0)
DTYPE = {tflite.TensorType.FLOAT32: "f4", tflite.TensorType.FLOAT16: "f2", tflite.TensorType.INT32: "i4"}


def const(i):
    t = g.Tensors(i)
    data = model.Buffers(t.Buffer()).DataAsNumpy()
    if isinstance(data, int):  # boş tampon: hesaplanan tensör
        return None
    return np.frombuffer(data.tobytes(), DTYPE[t.Type()]).reshape(t.ShapeAsNumpy())


nodes, specs, blobs, name = [], [], [], {}
b64 = lambda s: base64.b64encode(s.encode()).decode()
S = lambda s: {"s": b64(s)}
INTS = lambda *v: {"list": {"i": [str(int(x)) for x in v]}}
FLOAT = {"type": "DT_FLOAT"}


def add_const(key, a):
    a = np.ascontiguousarray(a)
    is_int = a.dtype.kind == "i"
    nodes.append({"name": key, "op": "Const", "attr": {
        "dtype": {"type": "DT_INT32" if is_int else "DT_FLOAT"},
        "value": {"tensor": {"dtype": "DT_INT32" if is_int else "DT_FLOAT",
                             "tensorShape": {"dim": [{"size": str(d)} for d in a.shape]}}}}})
    spec = {"name": key, "shape": list(map(int, a.shape)), "dtype": "int32" if is_int else "float32"}
    if is_int:
        blobs.append(a.astype("<i4").tobytes())
    elif a.ndim < 2 or a.size < 1024:  # bias'lar ve küçük süzgeçler: yer tutmaz, tam kalsın
        blobs.append(a.astype("<f4").tobytes())
    else:
        # Derinlik süzgeçlerinde (son boyut 1) kanalların ölçeği çok farklı: 8 bit maskeyi bozuyor, 16 bit gerekiyor.
        dtype, top = ("uint16", 65535) if a.shape[-1] == 1 else ("uint8", 255)
        lo, hi = float(min(a.min(), 0)), float(max(a.max(), 0))
        scale = (hi - lo) / top or 1.0
        lo = round(lo / scale) * scale  # sıfır tam temsil edilsin
        q = np.clip(np.round((a.astype("f8") - lo) / scale), 0, top).astype("<u2" if top > 255 else "u1")
        spec["quantization"] = {"dtype": dtype, "min": lo, "scale": scale, "original_dtype": "float32"}
        blobs.append(q.tobytes())
    specs.append(spec)
    return key


def node(key, op, inputs, **attr):
    nodes.append({"name": key, "op": op, "input": inputs, "attr": attr})
    return key


def options(op, cls):
    o = cls()
    t = op.BuiltinOptions()
    o.Init(t.Bytes, t.Pos)
    return o


def activate(key, act):
    if act == tflite.ActivationFunctionType.NONE:
        return key
    kind = {tflite.ActivationFunctionType.RELU: "Relu", tflite.ActivationFunctionType.RELU6: "Relu6"}[act]
    return node(f"{key}/act", kind, [key], T=FLOAT)


inp = g.Inputs(0)
name[inp] = "input"
nodes.append({"name": "input", "op": "Placeholder", "attr": {
    "dtype": FLOAT, "shape": {"shape": {"dim": [{"size": str(d)} for d in g.Tensors(inp).ShapeAsNumpy()]}}}})
values = {}
for i in range(g.OperatorsLength()):
    op = g.Operators(i)
    code = model.OperatorCodes(op.OpcodeIndex())
    kind = tflite.opcode2name(max(code.BuiltinCode(), code.DeprecatedBuiltinCode()))
    ins, dst, k = list(op.InputsAsNumpy()), op.Outputs(0), f"n{i}"
    value = lambda t: values[t] if t in values else const(t)
    if kind == "DEQUANTIZE":
        values[dst] = const(ins[0]).astype("f4")
        continue
    if kind in ("CONV_2D", "DEPTHWISE_CONV_2D"):
        depthwise = kind == "DEPTHWISE_CONV_2D"
        o = options(op, tflite.DepthwiseConv2DOptions if depthwise else tflite.Conv2DOptions)
        # TFLite OHWI / 1HWC -> TF HWIO / HWC1
        w = value(ins[1]).transpose((1, 2, 3, 0))
        r = node(k, "DepthwiseConv2dNative" if depthwise else "Conv2D", [name[ins[0]], add_const(f"{k}/w", w)],
                 T=FLOAT, data_format=S("NHWC"), padding=S("VALID" if o.Padding() else "SAME"),
                 strides=INTS(1, o.StrideH(), o.StrideW(), 1), dilations=INTS(1, o.DilationHFactor(), o.DilationWFactor(), 1))
        r = node(f"{k}/bias", "BiasAdd", [r, add_const(f"{k}/b", value(ins[2]))], T=FLOAT, data_format=S("NHWC"))
        r = activate(r, o.FusedActivationFunction())
    elif kind in ("ADD", "MUL"):
        o = options(op, tflite.AddOptions if kind == "ADD" else tflite.MulOptions)
        r = activate(node(k, "AddV2" if kind == "ADD" else "Mul", [name[ins[0]], name[ins[1]]], T=FLOAT), o.FusedActivationFunction())
    elif kind == "LOGISTIC":
        r = node(k, "Sigmoid", [name[ins[0]]], T=FLOAT)
    elif kind == "MEAN":
        r = node(k, "Mean", [name[ins[0]], add_const(f"{k}/axis", value(ins[1]).astype("i4"))], T=FLOAT, keep_dims={"b": True})
    elif kind == "RESIZE_BILINEAR":
        o = options(op, tflite.ResizeBilinearOptions)
        r = node(k, "ResizeBilinear", [name[ins[0]], add_const(f"{k}/size", value(ins[1]).astype("i4"))], T=FLOAT,
                 align_corners={"b": bool(o.AlignCorners())}, half_pixel_centers={"b": bool(o.HalfPixelCenters())})
    elif kind == "AVERAGE_POOL_2D":
        o = options(op, tflite.Pool2DOptions)
        r = node(k, "AvgPool", [name[ins[0]]], T=FLOAT, data_format=S("NHWC"), padding=S("VALID" if o.Padding() else "SAME"),
                 strides=INTS(1, o.StrideH(), o.StrideW(), 1), ksize=INTS(1, o.FilterHeight(), o.FilterWidth(), 1))
    elif kind == "CONCATENATION":
        o = options(op, tflite.ConcatenationOptions)
        r = node(k, "ConcatV2", [name[t] for t in ins] + [add_const(f"{k}/axis", np.array(o.Axis(), "i4"))], T=FLOAT, N={"i": str(len(ins))})
    else:
        raise SystemExit(f"bilinmeyen işlem: {kind}")
    name[dst] = r
node("mask", "Identity", [name[g.Outputs(0)]], T=FLOAT)

os.makedirs(out, exist_ok=True)
with open(os.path.join(out, "model.json"), "w") as f:
    json.dump({"format": "graph-model", "modelTopology": {"node": nodes, "versions": {}},
               "weightsManifest": [{"paths": ["weights.bin"], "weights": specs}]}, f, separators=(",", ":"))
with open(os.path.join(out, "weights.bin"), "wb") as f:
    f.write(b"".join(blobs))
print(len(nodes), "düğüm,", sum(map(len, blobs)), "bayt ağırlık")
