import { renderGlobe, globeCss } from './traffic-globe.mjs';

const safe = (value) => String(value).replace(/[&<>"']/g, c => ({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;',
})[c]);
const num = (value) => value.toLocaleString('zh-CN');

export function renderStats(stats, range, nonce) {
  const today = stats.days.at(-1);
  const total = stats.days.reduce((n, d) => n + d.views, 0);
  const menu = [7,30].map(n => '<a href="?days=' + n + '"' + (n === range ? ' aria-current="page"' : '') + '>近 ' + n + ' 天</a>').join('');
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>主页访问看板 · yuanyiyan.com</title><style>
:root{color-scheme:light dark;--bg:#f4f7f6;--paper:#fff;--ink:#142822;--muted:#516560;--line:#d8e4df;--accent:#166e57;--pale:#e7f4ee}
@media(prefers-color-scheme:dark){:root{--bg:#112019;--paper:#182b23;--ink:#e2f1ea;--muted:#a5bcb1;--line:#385045;--accent:#83e2bd;--pale:#233d31}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.55 system-ui,sans-serif}main{max-width:1020px;margin:auto;padding:28px 16px 60px}h1,h2,p{margin:0}h1{font-size:clamp(25px,6vw,36px)}h2{font-size:17px;margin-bottom:12px}.sub{color:var(--muted)}nav{display:flex;gap:8px;margin:20px 0}a{padding:6px 12px;border:1px solid var(--line);border-radius:8px;color:var(--accent);text-decoration:none}a[aria-current]{background:var(--pale);font-weight:bold}.cards,.details{display:grid;gap:12px}.cards{grid-template-columns:repeat(3,1fr)}.details{grid-template-columns:1fr 1fr}section,.metric{background:var(--paper);border:1px solid var(--line);border-radius:12px;padding:14px;min-width:0}section{margin-top:14px}.metric strong{display:block;font-size:clamp(21px,5vw,32px);font-variant-numeric:tabular-nums}.metric span,th,.empty,footer{color:var(--muted)}table{width:100%;border-collapse:collapse}th,td{border-bottom:1px solid var(--line);text-align:left;padding:7px 4px;font-variant-numeric:tabular-nums}th:last-child,td:last-child{text-align:right}code{overflow-wrap:anywhere}.bar{display:flex;align-items:center;gap:7px}.bar span{min-width:3ch}meter{width:100%;height:12px;min-width:25px;accent-color:var(--accent)}footer{margin-top:18px;font-size:13px}@media(max-width:600px){.details{grid-template-columns:1fr}.cards{gap:6px}.metric{padding:9px}.metric span{font-size:12px}}
${globeCss}
</style></head><body><main><header><div class="sub">YUANYIYAN.COM / 仅站主可见</div><h1>主页访问看板</h1><p class="sub">${safe(today.date)} · 北京时间</p></header><nav aria-label="统计区间">${menu}</nav>
<div class="cards"><div class="metric"><span>今日浏览量</span><strong>${num(today.views)}</strong></div><div class="metric"><span>今日独立 IP</span><strong>${num(today.ips)}</strong></div><div class="metric"><span>近 ${range} 天浏览量</span><strong>${num(total)}</strong></div></div>
${renderGlobe(stats.regions, nonce)}
<footer>独立 IP 按日去重，不等同于独立访客。地图依据访问出口 IP 所在国家或地区；若经 VPN 访问，通常显示 VPN 出口所在地。</footer></main></body></html>`;
}
