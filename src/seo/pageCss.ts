// Rehber sayfalarının stili (sayfaya satır içi basılır). Renkler src/styles.css :root paletiyle aynı.
export const PAGE_CSS = `
*{box-sizing:border-box}
body{margin:0;background:#e2d9cc;color:#35261f;font:16px/1.6 'DM Sans',system-ui,-apple-system,'Segoe UI',sans-serif;-webkit-text-size-adjust:100%}
a{color:#933c28}
:focus-visible{outline:2px solid #98402b;outline-offset:2px}
header,main,footer{max-width:720px;margin:0 auto;padding:0 20px}
header{display:flex;flex-wrap:wrap;align-items:center;gap:4px 18px;padding-top:14px;padding-bottom:12px}
header a{display:inline-flex;align-items:center;min-height:40px;color:#584439;text-decoration:none;font-size:15px}
header a:hover,header a[aria-current]{color:#933c28;text-decoration:underline;text-underline-offset:4px}
header nav{display:flex;flex-wrap:wrap;gap:0 18px;order:3;width:100%}
header .brand{gap:8px;color:#35261f;font:700 22px/1 'Playfair Display',Georgia,serif}
.brand svg{width:22px;height:26px}
.lang{margin-left:auto}
main{padding-top:14px}
h1,h2{font-family:'Playfair Display',Georgia,serif;font-weight:700;line-height:1.2;text-wrap:balance}
h1{font-size:34px;margin:4px 0 10px}
h2{font-size:23px;margin:38px 0 10px}
p{margin:0 0 14px}
.kicker{margin:0;color:#98402b;font-size:14px;font-weight:600}
.lead{font-size:18px;color:#584439}
.crumbs a{display:inline-flex;align-items:center;min-height:40px;font-size:15px}
figure{margin:20px 0 24px}
figure img{display:block;width:100%;height:auto;aspect-ratio:3/2;object-fit:cover;border-radius:7px}
figcaption,.note{margin-top:8px;font-size:13px;color:#66544a}
blockquote{margin:22px 0;padding:14px 18px;background:#f8f2e7;border-radius:7px}
blockquote p{margin:2px 0 0}
.cards{list-style:none;margin:0;padding:0;display:grid;gap:10px}
.card{display:flex;align-items:center;gap:14px;min-height:84px;background:#f8f2e7;border-radius:7px;overflow:hidden;color:#35261f;text-decoration:none}
.card:hover strong{text-decoration:underline;text-underline-offset:3px}
.card img{flex:none;width:112px;height:84px;object-fit:cover}
.card span{padding:10px 14px 10px 0}
.card strong,.card small{display:block;line-height:1.35}
.card small{margin-top:3px;font-size:14px;color:#66544a}
dl{margin:0}
dt{font-weight:600}
dd{margin:0 0 12px}
.stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:12px;padding:14px 18px;background:#f8f2e7;border-radius:7px}
.stats dt{font-weight:400;font-size:14px;color:#66544a}
.stats dd{margin:0;font-weight:600}
.stops{padding-left:24px}
.stops li{padding-left:6px;margin-bottom:12px}
.stops p{margin:2px 0 0}
em{color:#66544a}
.app{margin:44px 0 0;padding:20px;background:#3a2b23;color:#f8f2e7;border-radius:8px}
.btn{display:inline-flex;align-items:center;min-height:46px;padding:0 22px;background:#98402b;color:#fff;border-radius:6px;font-weight:600;text-decoration:none}
footer{padding-top:22px;padding-bottom:36px;font-size:14px;color:#66544a}
footer p{margin:0 0 4px}
footer a{display:inline-flex;align-items:center;min-height:40px;margin-right:18px}
@media(min-width:640px){h1{font-size:44px}header nav{order:0;width:auto}.cards{grid-template-columns:1fr 1fr}}
`;
