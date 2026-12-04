/* Selvedge R18 · 解剖细节与着装状态
   该模型的三组材质（皮肤 / 内衬 / 安全裤）其实是同一条连续人体表面的分段，
   所以“脱衣”= 把对应分段换回皮肤材质，而不是隐藏一层外壳。
   外阴与乳首的体积在浏览器端用局部线性细分 + 解析位移塑形，
   因为随包的解剖网格只做过一次 Catmull-Clark，裆部顶点间距约 0.022，
   直接位移会糊成一团。 */
(() => {
const T = THREE;
const $ = id => document.getElementById(id);

/* 场景单位：模特身高 4.885，1 单位约 348 mm。 */
const CROTCH = { x: 0, y: 2.235, z: 0.06, rx: 0.115, ry: 0.17, rz: 0.14 };
const AREOLAE = [{ x: -0.263, y: 3.578, z: 0.293 }, { x: 0.263, y: 3.578, z: 0.293 }];

let figure = null, body = null, skinMat = null, topMat = null, shortsMat = null;
const wear = { top: true, shorts: false, skirt: true, stocking: true };
let garments = [];

const smoothstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const gauss = (a, b) => Math.exp(-(a * a + b * b));

function regionKind(x, y, z) {
  if (z > -0.02) {
    const d = ((x - CROTCH.x) / CROTCH.rx) ** 2 + ((y - CROTCH.y) / CROTCH.ry) ** 2 + ((z - CROTCH.z) / CROTCH.rz) ** 2;
    if (d <= 1) return 'vulva';
  }
  return null;

}

/* 外阴：以固定局部坐标系的解析场塑形，沿 +Z 正面位移。
   该处是两腿之间的鞍面，顶点法线方向散乱，沿法线推会皱成一团。 */
function vulvaOffset(x, y, z, nz) {
  const front = smoothstep(0.12, 0.55, nz);
  if (front <= 0) return 0;
  const win = Math.exp(-Math.pow(x / 0.062, 6) - Math.pow((y - 2.235) / 0.092, 6));
  if (win < 0.002) return 0;
  const ax = Math.abs(x);
  let d = 0;
  d += 0.0058 * Math.exp(-Math.pow((ax - 0.030) / 0.016, 2) - Math.pow((y - 2.228) / 0.065, 2));   // 大阴唇
  d += 0.0024 * Math.exp(-Math.pow(x / 0.018, 2) - Math.pow((y - 2.315) / 0.018, 2));              // 阴蒂包皮
  d += 0.0016 * Math.exp(-Math.pow((ax - 0.013) / 0.007, 2) - Math.pow((y - 2.210) / 0.045, 2));   // 小阴唇
  d -= 0.0092 * Math.exp(-Math.pow(x / 0.0085, 2)) * Math.exp(-Math.pow(Math.abs(y - 2.220) / 0.078, 4)); // 阴裂
  d -= 0.0028 * Math.exp(-Math.pow(x / 0.011, 2) - Math.pow((y - 2.242) / 0.030, 2));              // 入口
  return d * win * front * 0.35;
}
/* 乳晕外缘微隆、乳首突起、乳头周围一圈浅凹。 */
function areolaOffset(x, y, z) {
  if (z < 0.08) return 0;
  let d = 0;
  for (const a of AREOLAE) {
    const r = Math.hypot(x - a.x, y - a.y, z - a.z);
    if (r > 0.085) continue;
    const w = 1 - smoothstep(0.055, 0.085, r);
    d += (0.0070 * Math.exp(-Math.pow(r / 0.017, 2))
        + 0.0020 * Math.exp(-Math.pow((r - 0.030) / 0.012, 2))
        - 0.0016 * Math.exp(-Math.pow((r - 0.044) / 0.010, 2))) * w;
  }
  return d;
}

function refine(geo, levels) {
  const posA = geo.attributes.position.array;
  const uvAttr = geo.attributes.uv;
  const uvA = uvAttr.array, uvScale = uvAttr.normalized ? 1 / 65535 : 1;
  const idx = geo.index.array;
  const triCount = idx.length / 3;
  const matOf = new Uint8Array(triCount);
  for (const g of geo.groups) {
    const a = g.start / 3, b = (g.start + g.count) / 3;
    for (let t = a; t < b; t++) matOf[t] = g.materialIndex;
  }
  const P = Array.from(posA), UV = [];
  for (let i = 0; i < posA.length / 3; i++) UV.push(uvA[i * 2] * uvScale, uvA[i * 2 + 1] * uvScale);

  const cache = new Map();
  const mid = (a, b) => {
    const k = a < b ? a * 4194304 + b : b * 4194304 + a;
    let m = cache.get(k);
    if (m !== undefined) return m;
    m = P.length / 3;
    P.push((P[a * 3] + P[b * 3]) * .5, (P[a * 3 + 1] + P[b * 3 + 1]) * .5, (P[a * 3 + 2] + P[b * 3 + 2]) * .5);
    UV.push((UV[a * 2] + UV[b * 2]) * .5, (UV[a * 2 + 1] + UV[b * 2 + 1]) * .5);
    cache.set(k, m);
    return m;
  };
  const outI = [], outM = [];
  const split = (a, b, c, level, m) => {
    if (level === 0) { outI.push(a, b, c); outM.push(m); return; }
    const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a);
    split(a, ab, ca, level - 1, m); split(ab, b, bc, level - 1, m);
    split(ca, bc, c, level - 1, m); split(ab, bc, ca, level - 1, m);
  };
  let refined = 0;
  for (let t = 0; t < triCount; t++) {
    const a = idx[t * 3], b = idx[t * 3 + 1], c = idx[t * 3 + 2];
    const cx = (P[a * 3] + P[b * 3] + P[c * 3]) / 3;
    const cy = (P[a * 3 + 1] + P[b * 3 + 1] + P[c * 3 + 1]) / 3;
    const cz = (P[a * 3 + 2] + P[b * 3 + 2] + P[c * 3 + 2]) / 3;
    const kind = regionKind(cx, cy, cz);
    if (kind) refined++;
    /* 裆部的细分片并入“安全裤”组：穿上安全裤时一起被布料颜色盖住。 */
    const m = kind === 'vulva' && cy > 2.21 ? 2 : matOf[t];
    split(a, b, c, kind ? levels : 0, m);
  }

  const out = new T.BufferGeometry();
  out.setAttribute('position', new T.BufferAttribute(new Float32Array(P), 3));
  out.setAttribute('uv', new T.BufferAttribute(new Float32Array(UV), 2));
  out.setIndex(new T.BufferAttribute(new Uint32Array(outI), 1));
  /* 按材质重排，保证 group 连续。 */
  const buckets = [[], [], []];
  for (let t = 0; t < outM.length; t++) buckets[outM[t]].push(t * 3);
  const sorted = outI.slice();
  let cursor = 0;
  for (const b of buckets) for (const t of b) { sorted[cursor++] = outI[t]; sorted[cursor++] = outI[t + 1]; sorted[cursor++] = outI[t + 2]; }
  out.setIndex(new T.BufferAttribute(new Uint32Array(sorted), 1));
  cursor = 0;
  buckets.forEach((b, i) => { if (b.length) { out.addGroup(cursor, b.length * 3, i); cursor += b.length * 3; } });
  out.computeVertexNormals();
  console.info('[r18] 局部细分三角面', refined, '→', outI.length / 3, '总面数');
  return out;
}

function smoothSeamNormals(geo) {
  const p = geo.attributes.position.array, n = geo.attributes.normal.array;
  const pool = new Map(), dups = new Map();
  const key = i => Math.round(p[i * 3] * 16384) + ',' + Math.round(p[i * 3 + 1] * 16384) + ',' + Math.round(p[i * 3 + 2] * 16384);
  for (let i = 0; i < p.length / 3; i++) {
    const k = key(i), first = pool.get(k);
    if (first === undefined) { pool.set(k, i); continue; }
    let a = dups.get(first);
    if (!a) { a = [first]; dups.set(first, a); }
    a.push(i);
  }
  for (const ids of dups.values()) {
    let x = 0, y = 0, z = 0;
    for (const i of ids) { x += n[i * 3]; y += n[i * 3 + 1]; z += n[i * 3 + 2]; }
    const l = Math.hypot(x, y, z) || 1;
    for (const i of ids) { n[i * 3] = x / l; n[i * 3 + 1] = y / l; n[i * 3 + 2] = z / l; }
  }
}

function sculpt(geo) {
  const p = geo.attributes.position.array, n = geo.attributes.normal.array;
  let touched = 0, max = 0;
  for (let i = 0; i < p.length; i += 3) {
    const dz = vulvaOffset(p[i], p[i + 1], p[i + 2], n[i + 2]);
    const da = areolaOffset(p[i], p[i + 1], p[i + 2]);
    if (!dz && !da) continue;
    p[i] += n[i] * da; p[i + 1] += n[i + 1] * da; p[i + 2] += n[i + 2] * da + dz;
    touched++; max = Math.max(max, Math.abs(dz) + Math.abs(da));
  }
  geo.attributes.position.needsUpdate = true;
  console.info('[r18] 塑形顶点', touched, '最大位移', max.toFixed(4));
}

/* 安全裤壳比躯干表面内缩约 8 mm，裸露时腰线会出现台阶。把这段沿法线推出去。 */
function weldWaist(geo) {
  const p = geo.attributes.position.array, n = geo.attributes.normal.array, idx = geo.index.array;
  let start = 0, end = 0;
  for (const g of geo.groups) if (g.materialIndex === 2) { start = g.start; end = g.start + g.count; }
  if (!end) return;
  const seen = new Set();
  for (let k = start; k < end; k++) {
    const i = idx[k];
    if (seen.has(i)) continue;
    seen.add(i);
    const y = p[i * 3 + 1];
    const w = smoothstep(2.69, 2.80, y);
    if (w <= 0) continue;
    const d = 0.0084 * w;
    p[i * 3] += n[i * 3] * d; p[i * 3 + 1] += n[i * 3 + 1] * d; p[i * 3 + 2] += n[i * 3 + 2] * d;
  }
  geo.attributes.position.needsUpdate = true;
}

/* 丝袜管在裆部与大腿内侧相交，顶部圆环会在私处划出一圈弧线。
   把两腿丝袜收在 y<2.18，变成大腿袜，接缝就落在腿根。 */
function trimStockingsDisabled(yMax) {
  for (const o of items) {
    if (o.userData.kind !== 'nylon' || !o.geometry.index) continue;
    const idx = o.geometry.index.array, pos = o.geometry.attributes.position.array, keep = [];
    for (let t = 0; t < idx.length; t += 3) {
      const y = (pos[idx[t] * 3 + 1] + pos[idx[t + 1] * 3 + 1] + pos[idx[t + 2] * 3 + 1]) / 3;
      if (y < yMax) keep.push(idx[t], idx[t + 1], idx[t + 2]);
    }
    o.geometry.setIndex(keep);
    o.geometry.computeBoundingSphere();
  }
}
/* 安全裤壳的裤脚一圈比腿面高出约 8 mm，换成皮肤后会在腿根留下几道同心弧。
   把裤脚沿法线收进腿里，接缝就藏住了。 */
function tuckShortsRim(geo) {
  const p = geo.attributes.position.array, n = geo.attributes.normal.array, idx = geo.index.array;
  let start = 0, end = 0;
  for (const g of geo.groups) if (g.materialIndex === 2) { start = Math.min(start || g.start, g.start); end = Math.max(end, g.start + g.count); }
  if (!end) return;
  const seen = new Set();
  for (let k = start; k < end; k++) {
    const i = idx[k];
    if (seen.has(i)) continue;
    seen.add(i);
    const w = smoothstep(2.325, 2.240, p[i * 3 + 1]);
    if (w <= 0) continue;
    const d = -0.0095 * w;
    p[i * 3] += n[i * 3] * d; p[i * 3 + 1] += n[i * 3 + 1] * d; p[i * 3 + 2] += n[i * 3 + 2] * d;
  }
  geo.attributes.position.needsUpdate = true;
}
function applyWear() {
  if (!body) return;
  if (!garments.length) garments = scene.children.filter(o => o.isMesh && (() => { const b = new T.Box3().setFromObject(o); return b.min.y > 2.5 && b.max.y < 4.2; })());
  const mats = body.material;
  mats[1] = wear.top ? topMat : skinMat;
  mats[2] = wear.shorts ? shortsMat : skinMat;
  body.material.needsUpdate = true;
  for (const o of items) {
    if (o.userData.kind === 'skirt') o.visible = wear.skirt;
    if (o.userData.kind === 'nylon') o.visible = wear.stocking;
  }
  for (const o of accessoryCloth) o.visible = wear.skirt;
  for (const m of garments) m.visible = wear.top;
  renderer.shadowMap.needsUpdate = true;
}

const FLAGS = new URLSearchParams(location.search);

function attach(fig) {
  figure = fig; body = fig.body;
  const mats = body.material;
  skinMat = mats[0]; topMat = mats[1]; shortsMat = mats[2];

  const fill = new T.PointLight(0xffe4da, 1.0, 6, 2);
  fill.position.set(0, .06, .42);
  camera.add(fill); scene.add(camera);

  weldWaist(body.geometry);
  const H = location.hash;
  const geo = (FLAGS.has('nofine') || H.includes('nofine')) ? body.geometry.clone() : refine(body.geometry, 3);
  body.geometry.dispose();
  body.geometry = geo;
  body.geometry.computeVertexNormals();
  smoothSeamNormals(body.geometry);
  if (H.includes('nog2')) body.material[2] = new T.MeshBasicMaterial({ visible: false });
  if (H.includes('nog0')) body.material[0] = new T.MeshBasicMaterial({ visible: false });
  if (H.includes('wire')) { skinMat.wireframe = true; }
  if (!(FLAGS.has('nobump') || H.includes('nobump'))) sculpt(body.geometry);
  body.geometry.computeVertexNormals();
  smoothSeamNormals(body.geometry);
  body.geometry.computeBoundingSphere();
  applyWear();
}

function bind() {
  const bar = $('r18bar');
  if (!bar) return;
  for (const b of bar.querySelectorAll('[data-wear]')) {
    const k = b.dataset.wear;
    b.setAttribute('aria-pressed', String(!!wear[k]));
    b.onclick = () => { wear[k] = !wear[k]; b.setAttribute('aria-pressed', String(wear[k])); applyWear(); };
  }
  for (const b of bar.querySelectorAll('[data-view]')) {
    b.onclick = () => { studioView(b.dataset.view); };
  }
}

globalThis.Intimate = { attach, bind, applyWear, wear, describe: () => scene.children.filter(o => o.isMesh).map(o => { const b = new T.Box3().setFromObject(o); const s2 = v => v.toFixed(2); return (o.name || 'mesh') + '|v' + o.geometry.attributes.position.count + '|' + (Array.isArray(o.material) ? 'multi' : o.material.type) + '|c' + (o.material.color ? o.material.color.getHexString() : '-') + '|y' + s2(b.min.y) + '-' + s2(b.max.y) + '|x' + s2(b.max.x) + '|vis' + o.visible; }).join(' ;; ') };
addEventListener('load', () => setTimeout(() => console.info('[r18] scene ' + globalThis.Intimate.describe()), 400));
})();
