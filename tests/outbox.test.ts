import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = new Map<string, unknown>();
vi.mock('idb-keyval', () => ({
  get: async (k: string) => db.get(k),
  set: async (k: string, v: unknown) => void db.set(k, v),
  del: async (k: string) => void db.delete(k),
  keys: async () => [...db.keys()],
}));
import { addToOutbox, afterError, clearOutbox, flushOutbox, loadOutbox, type NewPending, outboxItems, OUTBOX_MAX, patchPending } from '../src/lib/outbox';
import { isNetworkError, withTimeout } from '../src/lib/net';
import { installHost, wayFor } from '../src/lib/install';
import { snapToCell } from '../src/lib/geo';

const me = 'user-1';
const item = (id: string, over: Partial<NewPending> = {}): NewPending => ({
  id, userId: me, catId: null, name: id, area: 'Moda', lat: 40.983612, lng: 29.025734, photo: new Blob(['x']),
  coat: null, moment: null, galleryHidden: false, unchecked: false, ...over,
});
const check = vi.fn(async () => 'cat' as 'cat' | 'unsure' | 'notcat' | null);

beforeEach(async () => {
  db.clear();
  check.mockReset().mockResolvedValue('cat');
  await loadOutbox(me);
});

describe('offline outbox', () => {
  it('keeps only the approximate cell, never the exact spot', async () => {
    await addToOutbox(item('a'));
    const cell = snapToCell({ lat: 40.983612, lng: 29.025734 });
    expect(outboxItems()[0]).toMatchObject({ lat: cell.lat, lng: cell.lng });
    expect(JSON.stringify([...db.values()])).not.toContain('40.983612');
  });

  it('uploads with the stored id, then forgets the item', async () => {
    await addToOutbox(item('a'));
    const send = vi.fn(async () => {});
    expect(await flushOutbox(me, { send, check })).toEqual(['a']);
    expect(send).toHaveBeenCalledWith(expect.objectContaining({ id: 'a' }), expect.any(Blob));
    expect(outboxItems()).toEqual([]);
    expect(db.size).toBe(0);
  });

  it('stops on a dead connection and keeps everything', async () => {
    await addToOutbox(item('a'));
    await addToOutbox(item('b'));
    const send = vi.fn(async () => { throw new Error('TypeError: Failed to fetch'); });
    expect(await flushOutbox(me, { send, check })).toEqual([]);
    expect(send).toHaveBeenCalledTimes(1);
    expect(outboxItems()).toHaveLength(2);
  });

  it('a rejected item asks the user and does not block the others', async () => {
    await addToOutbox(item('a'));
    await addToOutbox(item('b'));
    const send = async (p: { id: string }) => { if (p.id === 'a') throw new Error('keddy:cat_gone'); };
    expect(await flushOutbox(me, { send, check })).toEqual(['b']);
    expect(outboxItems()).toEqual([expect.objectContaining({ id: 'a', problem: 'cat_gone' })]);
  });

  it('runs the cat check that was impossible offline before uploading', async () => {
    await addToOutbox(item('a', { unchecked: true }));
    check.mockResolvedValue('notcat');
    const send = vi.fn(async () => {});
    await flushOutbox(me, { send, check });
    expect(send).not.toHaveBeenCalled();
    expect(outboxItems()[0].problem).toBe('notcat');
    await patchPending('a', { problem: null, unchecked: false, galleryHidden: true });
    expect(await flushOutbox(me, { send, check })).toEqual(['a']);
  });

  it('never shows or uploads another account’s cats', async () => {
    await addToOutbox(item('a'));
    await loadOutbox('user-2');
    expect(outboxItems()).toEqual([]);
    const send = vi.fn(async () => {});
    await flushOutbox('user-2', { send, check });
    expect(send).not.toHaveBeenCalled();
    await loadOutbox(me);
    expect(outboxItems()).toHaveLength(1);
    await clearOutbox(me);
    expect(db.size).toBe(0);
  });

  it('is limited, and waits out cooldown and daily limits', async () => {
    for (let i = 0; i < OUTBOX_MAX; i++) await addToOutbox(item(`c${i}`));
    await expect(addToOutbox(item('extra'))).rejects.toThrow();
    expect(afterError(new Error('keddy:cooldown'))).toBe('wait');
    expect(afterError(new Error('keddy:rate_limit'))).toBe('wait');
    expect(afterError(new Error('something new'))).toBe('wait');
    expect(afterError(new Error('keddy:too_far'))).toBe('too_far');
  });

  it('treats a hanging request as no connection', async () => {
    const e = await withTimeout(new Promise(() => {}), 5).catch((x) => x);
    expect(isNetworkError(e)).toBe(true);
    expect(isNetworkError(new Error('keddy:cooldown'))).toBe(false);
  });
});

describe('add to home screen', () => {
  const base = { host: 'keddy.com.tr', standalone: false, hasPrompt: false, ios: false, phone: true, ua: 'x' };
  it('is only offered on the permanent address', () => {
    expect(installHost('keddy.pointcraft.com.tr')).toBe(false);
    expect(wayFor({ ...base, hasPrompt: true, host: 'keddy.pointcraft.com.tr' })).toBe('none');
    expect(wayFor({ ...base, hasPrompt: true })).toBe('prompt');
  });
  it('explains the steps on iPhone, but not inside Instagram or once installed', () => {
    expect(wayFor({ ...base, ios: true })).toBe('ios');
    expect(wayFor({ ...base, ios: true, ua: 'iPhone Instagram 300' })).toBe('none');
    expect(wayFor({ ...base, ios: true, standalone: true })).toBe('none');
    expect(wayFor({ ...base, hasPrompt: true, phone: false })).toBe('none');
  });
});
