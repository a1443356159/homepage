import { centers, outlines } from './world-outline.mjs';

const names = new Intl.DisplayNames(['zh-CN'], { type: 'region' });
const safe = (value) => String(value).replace(/[&<>"']/g, c => ({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;',
})[c]);

export const globeCss = `
.globe-layout{display:grid;grid-template-columns:minmax(0,1.6fr) minmax(0,1fr);gap:16px;align-items:center}
.globe-card{background:var(--pale);border-radius:10px;padding:9px 8px;text-align:center}
.globe-card canvas{width:100%;max-width:440px;aspect-ratio:1;display:block;margin:auto;cursor:grab;touch-action:none}
.globe-card canvas:active{cursor:grabbing}.globe-buttons{display:flex;justify-content:center;gap:6px;flex-wrap:wrap}
.globe-buttons button,.region-list button{border:1px solid var(--line);border-radius:7px;padding:5px 9px;font:inherit;cursor:pointer;color:var(--ink);background:var(--paper)}
.globe-buttons button:focus-visible,.region-list button:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.region-list{list-style:none;margin:8px 0;padding:0;max-height:250px;overflow:auto}.region-list li{margin:5px 0}
.region-list button{display:flex;justify-content:space-between;width:100%;text-align:left;gap:12px}
.region-list button[aria-pressed="true"]{background:var(--pale);border-color:var(--accent)}
.map-note{font-size:13px;color:var(--muted);margin-top:8px}#map-selection{font-weight:bold;margin:10px 0 3px}
@media(max-width:620px){.globe-layout{grid-template-columns:1fr}.region-list{max-height:160px}}
`;

export function renderGlobe(regions, nonce) {
  const valid = regions.filter(([id]) => typeof id === 'string' && /^[A-Z]{2}$/.test(id) && Object.hasOwn(centers, id));
  const spots = valid.map(([id, count]) => [id, names.of(id), ...centers[id], count]);
  const snapshot = JSON.stringify({ spots, outlines }).replace(/</g, '\\u003c');
  const regionList = spots.length
    ? '<ol class="region-list">' + spots.map(([id, label,,, count]) =>
        '<li><button type="button" data-region="' + id + '" aria-pressed="false"><span>' + safe(label) + '</span><strong>' + count.toLocaleString('zh-CN') + '</strong></button></li>').join('') + '</ol>'
    : '<p class="empty">暂无可定位到国家或地区的浏览。</p>';
  return `<section aria-labelledby="globe-title"><h2 id="globe-title">访问小地球</h2>
<div class="globe-layout">
  <div class="globe-card">
    <canvas id="visit-globe" width="600" height="600" aria-label="按国家或地区聚合的访问地球；可用下方按钮旋转，也可从地区列表定位">请使用旁边的访问地区列表。</canvas>
    <div class="globe-buttons"><button id="globe-west" type="button">向西转</button><button id="globe-east" type="button">向东转</button><button id="globe-reset" type="button">复位</button></div>
  </div>
  <div><p id="map-selection" aria-live="polite">点选地球或地区列表</p>${regionList}<p class="map-note">点越大，浏览量越多。位置是国家或地区的代表点，不是访客的实际位置。排名最多显示 20 个可定位地区。</p></div>
</div>
<script nonce="${nonce}">${'const globeData = ' + snapshot + ';'}(${globeClient.toString()})();</script>
</section>`;
}

// Runs only in the authenticated dashboard. No map tiles or scripts are fetched.
function globeClient() {
  const canvas = document.querySelector('#visit-globe');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const { spots, outlines } = globeData;
  const selection = document.querySelector('#map-selection');
  const list = [...document.querySelectorAll('[data-region]')];
  const rad = Math.PI / 180, size = 600, center = 300, radius = 272;
  const home = [spots[0]?.[2] ?? 108, spots[0]?.[3] ?? 23];
  let [lon, lat] = home;
  let selected = null;
  let dots = [];
  const mesh = [];
  for (let x=-180;x<180;x+=30) mesh.push(Array.from({length:61},(_,i)=>[x,-90+i*3]));
  for (let y=-60;y<=60;y+=30) mesh.push(Array.from({length:121},(_,i)=>[-180+i*3,y]));
  const dark = matchMedia('(prefers-color-scheme: dark)');

  function draw() {
    const sinLat = Math.sin(lat*rad), cosLat = Math.cos(lat*rad);
    const project = (x, y) => {
      const a = (x-lon)*rad, b = y*rad;
      const s = Math.sin(b), c = Math.cos(b), h = Math.cos(a);
      return [center + radius*c*Math.sin(a), center - radius*(cosLat*s - sinLat*c*h),
        sinLat*s + cosLat*c*h];
    };
    function lines(segment) {
      let prev;
      for (const [x,y] of segment) {
        const p = project(x,y);
        if (prev && (p[2] >= 0 || prev[2] >= 0)) {
          const cross = prev[2] / (prev[2] - p[2]);
          const edgeX = prev[0] + cross*(p[0]-prev[0]);
          const edgeY = prev[1] + cross*(p[1]-prev[1]);
          ctx.moveTo(prev[2] >= 0 ? prev[0] : edgeX, prev[2] >= 0 ? prev[1] : edgeY);
          ctx.lineTo(p[2] >= 0 ? p[0] : edgeX, p[2] >= 0 ? p[1] : edgeY);
        }
        prev = p;
      }
    }
    ctx.clearRect(0,0,size,size);
    ctx.save();
    const light = ctx.createRadialGradient(205,155,20,center,center,radius);
    light.addColorStop(0,dark.matches ? '#27443c' : '#ecfaf2');
    light.addColorStop(1,dark.matches ? '#122a24' : '#c5e7da');
    ctx.beginPath(); ctx.arc(center,center,radius,0,2*Math.PI);
    ctx.fillStyle=light; ctx.fill(); ctx.clip();
    ctx.lineWidth=1; ctx.strokeStyle=dark.matches ? '#3a6254' : '#a7cebe';
    ctx.beginPath(); mesh.forEach(lines); ctx.stroke();
    ctx.lineWidth=2; ctx.strokeStyle=dark.matches ? '#8ab9a4' : '#527f70';
    ctx.beginPath(); outlines.forEach(lines); ctx.stroke();
    dots=[];
    for (const spot of [...spots].reverse()) {
      const [id,,x,y,count] = spot;
      const [px,py,depth] = project(x,y);
      if (depth < 0.01) continue;
      const r = Math.min(21, 6 + Math.sqrt(count)*1.5);
      ctx.beginPath(); ctx.arc(px,py,r,0,2*Math.PI);
      ctx.fillStyle=selected === id ? '#e86b36' : '#198768';
      ctx.fill(); ctx.strokeStyle='#fff'; ctx.lineWidth=2; ctx.stroke();
      dots.push({spot,px,py,r});
    }
    ctx.restore();
    ctx.beginPath(); ctx.arc(center,center,radius,0,2*Math.PI);
    ctx.strokeStyle=dark.matches ? '#79a894' : '#628f81'; ctx.lineWidth=2; ctx.stroke();
  }
  function focus(id, centerOn) {
    const spot = spots.find(s => s[0] === id);
    if (!spot) return;
    selected = id;
    if (centerOn) { lon = spot[2]; lat = spot[3]; }
    selection.textContent = spot[1] + ' · ' + spot[4].toLocaleString('zh-CN') + ' 次浏览';
    list.forEach(node => node.setAttribute('aria-pressed', String(node.dataset.region === id)));
    draw();
  }
  list.forEach(node => node.addEventListener('click', () => focus(node.dataset.region, true)));
  document.querySelector('#globe-west').onclick = () => { lon -= 30; draw(); };
  document.querySelector('#globe-east').onclick = () => { lon += 30; draw(); };
  document.querySelector('#globe-reset').onclick = () => { [lon,lat]=home; draw(); };
  dark.addEventListener('change', draw);
  let gesture;
  canvas.addEventListener('pointerdown', (e) => {
    gesture = { id:e.pointerId, x:e.clientX, y:e.clientY, lon, lat, moved:false };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (gesture?.id !== e.pointerId) return;
    const dx = e.clientX-gesture.x, dy = e.clientY-gesture.y;
    if (Math.abs(dx)+Math.abs(dy) < 5 && !gesture.moved) return;
    gesture.moved=true;
    lon = gesture.lon-dx*0.6;
    lat = Math.max(-84, Math.min(84, gesture.lat+dy*0.6));
    draw();
  });
  canvas.addEventListener('pointerup', (e) => {
    if (gesture?.id !== e.pointerId) return;
    if (!gesture.moved) {
      const bounds = canvas.getBoundingClientRect();
      const x = (e.clientX-bounds.left)*size/bounds.width, y = (e.clientY-bounds.top)*size/bounds.height;
      const hit = [...dots].reverse().find(d => Math.hypot(d.px-x,d.py-y) <= d.r + 8);
      if (hit) focus(hit.spot[0],false);
    }
    gesture=undefined;
  });
  canvas.addEventListener('pointercancel', () => { gesture=undefined; });
  draw();
}
