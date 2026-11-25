/* ===================== 3D ARENA RENDERER (three.js r128) ===================== */
(function (root) {
'use strict';
const H = root.HockeySim, C = H.C;
const { HL, HW, CR, GOAL_X, BLUE, GOAL_HW, GOAL_H, NET_D, DOT_END_X, DOT_Z, DOT_NZ_X, CIRCLE_R, CREASE_R } = C;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const TAU = Math.PI * 2;

/* ---------- path helpers ---------- */
function roundedPath(off, segs = 14) {
  // closed rounded rectangle offset outward by `off`; returns [{x,z,nx,nz,s}]
  const pts = [];
  const cx = HL - CR, cz = HW - CR, r = CR + off;
  const corners = [[cx, cz, 0], [-cx, cz, Math.PI / 2], [-cx, -cz, Math.PI], [cx, -cz, Math.PI * 1.5]];
  for (const [ox, oz, a0] of corners) for (let i = 0; i <= segs; i++) {
    const a = a0 + (i / segs) * Math.PI / 2;
    pts.push({ x: ox + Math.cos(a) * r, z: oz + Math.sin(a) * r, nx: Math.cos(a), nz: Math.sin(a) });
  }
  let s = 0; pts[0].s = 0;
  for (let i = 1; i < pts.length; i++) { s += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z); pts[i].s = s; }
  pts.total = s + Math.hypot(pts[0].x - pts[pts.length - 1].x, pts[0].z - pts[pts.length - 1].z);
  return pts;
}
// walk along a rounded path at a given arclength
function pathAt(off, sArc) {
  const cx = HL - CR, cz = HW - CR, r = CR + off;
  const straightL = 2 * cx, straightW = 2 * cz, arc = r * Math.PI / 2;
  const segs = [ // start at (cx+r, -cz) going +z (right side), then corner etc. — CCW
    { L: straightW, f: t => ({ x: cx + r, z: -cz + t, nx: 1, nz: 0 }) },
    { L: arc, f: t => { const a = t / r; return { x: cx + Math.cos(a) * r, z: cz + Math.sin(a) * r, nx: Math.cos(a), nz: Math.sin(a) }; } },
    { L: straightL, f: t => ({ x: cx - t, z: cz + r, nx: 0, nz: 1 }) },
    { L: arc, f: t => { const a = Math.PI / 2 + t / r; return { x: -cx + Math.cos(a) * r, z: cz + Math.sin(a) * r, nx: Math.cos(a), nz: Math.sin(a) }; } },
    { L: straightW, f: t => ({ x: -cx - r, z: cz - t, nx: -1, nz: 0 }) },
    { L: arc, f: t => { const a = Math.PI + t / r; return { x: -cx + Math.cos(a) * r, z: -cz + Math.sin(a) * r, nx: Math.cos(a), nz: Math.sin(a) }; } },
    { L: straightL, f: t => ({ x: -cx + t, z: -cz - r, nx: 0, nz: -1 }) },
    { L: arc, f: t => { const a = Math.PI * 1.5 + t / r; return { x: cx + Math.cos(a) * r, z: -cz + Math.sin(a) * r, nx: Math.cos(a), nz: Math.sin(a) }; } },
  ];
  const total = segs.reduce((a, b) => a + b.L, 0);
  let t = ((sArc % total) + total) % total;
  for (const sg of segs) { if (t <= sg.L) return sg.f(t); t -= sg.L; }
  return segs[0].f(0);
}
function pathLen(off) { const r = CR + off; return 2 * (2 * (HL - CR)) + 2 * (2 * (HW - CR)) + TAU * r; }

/* Vertical wall strip along a path, inner face toward rink. */
function wallGeometry(off, y0, y1, uScale, faceIn = true) {
  const pts = roundedPath(off, 16);
  const pos = [], uv = [], nrm = [], idx = [];
  const n = pts.length;
  for (let i = 0; i <= n; i++) {
    const p = pts[i % n], s = i === n ? pts.total : p.s;
    pos.push(p.x, y0, p.z, p.x, y1, p.z);
    const f = faceIn ? -1 : 1;
    nrm.push(p.nx * f, 0, p.nz * f, p.nx * f, 0, p.nz * f);
    uv.push(s / uScale, 0, s / uScale, 1);
  }
  for (let i = 0; i < n; i++) { const a = i * 2, b = a + 1, c = a + 2, d = a + 3; if (faceIn) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}
/* Horizontal ring between two offsets at height y (tread, cap). */
function ringGeometry(off0, off1, y0, y1, uScale = 10) {
  const a = roundedPath(off0, 16), b = roundedPath(off1, 16);
  const pos = [], uv = [], nrm = [], idx = [];
  const n = a.length;
  for (let i = 0; i <= n; i++) {
    const p = a[i % n], q = b[i % n], s = i === n ? a.total : p.s;
    pos.push(p.x, y0, p.z, q.x, y1, q.z);
    nrm.push(0, 1, 0, 0, 1, 0);
    uv.push(s / uScale, 0, s / uScale, 1);
  }
  for (let i = 0; i < n; i++) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
function mergeGeos(list) {
  // minimal merge for non-indexed or indexed geometries with position/normal/uv
  let pos = [], nrm = [], uv = [], idx = [], base = 0;
  for (const g of list) {
    const p = g.attributes.position.array, n = g.attributes.normal.array, u = g.attributes.uv ? g.attributes.uv.array : null;
    for (let i = 0; i < p.length; i++) pos.push(p[i]);
    for (let i = 0; i < n.length; i++) nrm.push(n[i]);
    const cnt = p.length / 3;
    for (let i = 0; i < cnt; i++) { if (u) uv.push(u[i * 2], u[i * 2 + 1]); else uv.push(0, 0); }
    if (g.index) { const ix = g.index.array; for (let i = 0; i < ix.length; i++) idx.push(ix[i] + base); }
    else for (let i = 0; i < cnt; i++) idx.push(i + base);
    base += cnt;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

/* ---------- canvas textures ---------- */
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8;
  t.userData = { canvas: c, ctx: g };
  return t;
}
function drawIce(g, W, Hh, teams) {
  const sx = W / (2 * HL), sz = Hh / (2 * HW);
  const X = x => (x + HL) * sx, Z = z => (z + HW) * sz, M = m => m * sx;
  // base: slightly blue-white with variation
  const grd = g.createRadialGradient(W / 2, Hh / 2, 50, W / 2, Hh / 2, W * 0.6);
  grd.addColorStop(0, '#f4f8fb'); grd.addColorStop(1, '#e3ebf1');
  g.fillStyle = grd; g.fillRect(0, 0, W, Hh);
  // skate scratches
  g.globalAlpha = 0.05; g.strokeStyle = '#7e93a6'; g.lineWidth = 1.2;
  let seed = 7; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 1600; i++) {
    const x = r() * W, y = r() * Hh, a = r() * TAU, L = 20 + r() * 120;
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * L * .5 + (r() - .5) * 30, y + Math.sin(a) * L * .5 + (r() - .5) * 30, x + Math.cos(a) * L, y + Math.sin(a) * L); g.stroke();
  }
  g.globalAlpha = 1;
  // centre ice logo (home team): snowflake medallion
  g.save(); g.translate(X(0), Z(0));
  g.globalAlpha = 0.9;
  g.fillStyle = teams[0].primary; g.beginPath(); g.arc(0, 0, M(3.4), 0, TAU); g.fill();
  g.strokeStyle = teams[0].secondary; g.lineWidth = M(0.18); g.beginPath(); g.arc(0, 0, M(3.1), 0, TAU); g.stroke();
  g.strokeStyle = '#ffffff'; g.lineWidth = M(0.2); g.lineCap = 'round';
  for (let k = 0; k < 6; k++) { g.save(); g.rotate(k * Math.PI / 3); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -M(2.3)); g.moveTo(0, -M(1.3)); g.lineTo(-M(.5), -M(1.8)); g.moveTo(0, -M(1.3)); g.lineTo(M(.5), -M(1.8)); g.stroke(); g.restore(); }
  g.fillStyle = '#fff'; g.font = `800 ${M(0.9)}px "Barlow Condensed", Arial Narrow, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.save(); g.rotate(Math.PI); g.fillText('LAKESHORE', 0, M(2.55)); g.restore(); g.globalAlpha = 1; g.restore();
  // painted-under-ice ads in the neutral zone
  g.save(); g.globalAlpha = 0.18; g.fillStyle = '#20406a'; g.font = `800 ${M(1.3)}px "Barlow Condensed", Arial Narrow, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const [x, z, t] of [[-4.2, 8.8, 'GLACIER BANK'], [4.2, -8.8, 'SUMMIT AUTO'], [4.2, 8.8, 'NORTHLINE'], [-4.2, -8.8, 'PEAK SPORTS']]) { g.save(); g.translate(X(x), Z(z)); g.rotate(Math.PI / 2 * (x > 0 ? 1 : -1)); g.fillText(t, 0, 0); g.restore(); }
  g.restore();
  // creases
  for (const s of [-1, 1]) {
    const gx = s * GOAL_X;
    g.fillStyle = 'rgba(90,160,225,0.55)'; g.strokeStyle = '#c8102e'; g.lineWidth = M(0.05);
    g.beginPath(); g.moveTo(X(gx), Z(-1.22)); g.lineTo(X(gx - s * 1.37), Z(-1.22));
    g.arc(X(gx), Z(0), M(CREASE_R), s > 0 ? Math.PI + 0.73 : -0.73, s > 0 ? Math.PI - 0.73 : 0.73, s > 0);
    g.lineTo(X(gx - s * 1.37), Z(1.22)); g.lineTo(X(gx), Z(1.22)); g.closePath(); g.fill(); g.stroke();
    // trapezoid behind net
    g.beginPath(); g.moveTo(X(gx), Z(-3.35)); g.lineTo(X(s * HL), Z(-4.27)); g.moveTo(X(gx), Z(3.35)); g.lineTo(X(s * HL), Z(4.27)); g.stroke();
  }
  // goal lines
  g.fillStyle = '#c8102e';
  for (const s of [-1, 1]) {
    const gx = s * GOAL_X; const half = Math.sqrt(Math.max(0, CR * CR - Math.pow(Math.abs(gx) - (HL - CR), 2)));
    const zr = (HW - CR) + half;
    g.fillRect(X(gx) - M(0.025), Z(-zr), M(0.05), Z(zr) - Z(-zr));
  }
  // blue lines
  g.fillStyle = '#1d4fa8';
  for (const s of [-1, 1]) g.fillRect(X(s * BLUE) - M(0.152), 0, M(0.305), Hh);
  // centre red line with white hash pattern
  g.fillStyle = '#c8102e'; g.fillRect(X(0) - M(0.152), 0, M(0.305), Hh);
  g.fillStyle = 'rgba(255,255,255,.85)'; for (let z = -HW; z < HW; z += 1.0) g.fillRect(X(0) - M(0.05), Z(z), M(0.1), M(0.45));
  // centre circle & dot
  g.strokeStyle = '#1d4fa8'; g.lineWidth = M(0.05); g.beginPath(); g.arc(X(0), Z(0), M(CIRCLE_R), 0, TAU); g.stroke();
  g.fillStyle = '#1d4fa8'; g.beginPath(); g.arc(X(0), Z(0), M(0.15), 0, TAU); g.fill();
  // end zone circles + hash marks + dots
  for (const sx2 of [-1, 1]) for (const sz2 of [-1, 1]) {
    const cx = sx2 * DOT_END_X, cz = sz2 * DOT_Z;
    g.strokeStyle = '#c8102e'; g.lineWidth = M(0.05); g.beginPath(); g.arc(X(cx), Z(cz), M(CIRCLE_R), 0, TAU); g.stroke();
    g.lineWidth = M(0.05);
    for (const hx of [-0.9, 0.9]) for (const hz of [-1, 1]) { g.beginPath(); g.moveTo(X(cx + hx), Z(cz + hz * CIRCLE_R)); g.lineTo(X(cx + hx), Z(cz + hz * (CIRCLE_R + 0.6))); g.stroke(); }
    for (const hx of [-1, 1]) for (const hz of [-1, 1]) { g.beginPath(); g.moveTo(X(cx + hx * 0.25), Z(cz + hz * 0.45)); g.lineTo(X(cx + hx * 1.15), Z(cz + hz * 0.45)); g.moveTo(X(cx + hx * 0.25), Z(cz + hz * 0.45)); g.lineTo(X(cx + hx * 0.25), Z(cz + hz * 1.35)); g.stroke(); }
    g.fillStyle = '#c8102e'; g.beginPath(); g.arc(X(cx), Z(cz), M(0.305), 0, TAU); g.fill();
    g.fillStyle = '#f2f6f9'; g.beginPath(); g.ellipse(X(cx), Z(cz), M(0.2), M(0.08), 0, 0, TAU); g.fill();
  }
  for (const sx2 of [-1, 1]) for (const sz2 of [-1, 1]) { g.fillStyle = '#c8102e'; g.beginPath(); g.arc(X(sx2 * DOT_NZ_X), Z(sz2 * DOT_Z), M(0.305), 0, TAU); g.fill(); }
  // referee's crease (camera side, by the scorers' bench)
  g.strokeStyle = '#c8102e'; g.lineWidth = M(0.05); g.beginPath(); g.arc(X(0), Z(-HW), M(3.05), 0, Math.PI); g.stroke();
  // vignette near the boards (snow build-up)
  g.globalAlpha = 0.08; g.strokeStyle = '#9fb3c4'; g.lineWidth = M(0.7); g.strokeRect(M(0.2), M(0.2), W - M(0.4), Hh - M(0.4)); g.globalAlpha = 1;
}
const SPONSORS = ['GLACIER BANK', 'SUMMIT AUTO GROUP', 'NORTHLINE ENERGY', 'PEAK SPORTS', 'COLDWATER BREWING', 'HARBOR LANE REALTY', 'LAKESHORE HEALTH', 'FROSTBITE BURGERS'];
const SP_COL = [['#0d3b66', '#ffffff'], ['#ffffff', '#b3121b'], ['#1b1b1b', '#f2c230'], ['#e8f1f8', '#0b5394'], ['#2c5e3f', '#ffffff'], ['#ffffff', '#123a6b'], ['#ffffff', '#00897b'], ['#c62828', '#ffffff']];
function drawBoards(g, W, Hh, sponsors) {
  g.fillStyle = '#f7f7f4'; g.fillRect(0, 0, W, Hh);
  const n = 16, w = W / n;
  for (let i = 0; i < n; i++) {
    const k = i % sponsors.length, [bg, fg] = SP_COL[k % SP_COL.length];
    g.fillStyle = bg; g.fillRect(i * w + 2, Hh * 0.2, w - 4, Hh * 0.62);
    g.fillStyle = fg; g.font = `800 ${Hh * 0.36}px "Barlow Condensed", Arial Narrow, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    const t = sponsors[k];
    g.save(); const mw = g.measureText(t).width; const sc = Math.min(1, (w - 30) / mw); g.translate(i * w + w / 2, Hh * 0.52); g.scale(sc, 1); g.fillText(t, 0, 0); g.restore();
  }
  g.fillStyle = '#f2c02a'; g.fillRect(0, 0, W, Hh * 0.14);  // kick plate (texture v=0 at bottom → flipped below)
}
function jerseyTex(team, pl, isRef) {
  return canvasTex(512, 256, (g, W, Hh) => {
    if (isRef) {
      for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#111' : '#f4f4f4'; g.fillRect(i * W / 16, 0, W / 16 + 1, Hh); }
      if (isRef === 'ref') { g.fillStyle = '#ff6a13'; g.fillRect(0, 0, W, 8); }
      return;
    }
    const T = H.TEAMS[team];
    g.fillStyle = T.primary; g.fillRect(0, 0, W, Hh);
    // hem stripes
    g.fillStyle = T.secondary; g.fillRect(0, Hh * 0.08, W, Hh * 0.07); g.fillStyle = T.trim; g.fillRect(0, Hh * 0.15, W, Hh * 0.03);
    // shoulder yoke
    g.fillStyle = T.secondary; g.fillRect(0, Hh * 0.86, W, Hh * 0.14);
    // back (u = 0.75): name & number. canvas y is flipped relative to v.
    g.save(); g.translate(W * 0.75, 0); g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = T.trim; g.font = `700 ${Hh * 0.13}px "Barlow Condensed", Arial Narrow, sans-serif`;
    g.fillText(pl.last.toUpperCase(), 0, Hh * 0.27);
    g.font = `800 ${Hh * 0.42}px "Barlow Condensed", Arial Narrow, sans-serif`;
    g.lineWidth = 7; g.strokeStyle = T.secondary === '#16161a' ? T.trim : T.secondary; g.strokeText(String(pl.num), 0, Hh * 0.56);
    g.fillStyle = '#ffffff'; g.fillText(String(pl.num), 0, Hh * 0.56); g.restore();
    // front crest (u = 0.25)
    g.save(); g.translate(W * 0.25, Hh * 0.5);
    g.fillStyle = T.trim; g.beginPath(); g.arc(0, 0, Hh * 0.17, 0, TAU); g.fill();
    g.fillStyle = T.primary; g.font = `800 ${Hh * 0.2}px "Barlow Condensed", Arial Narrow, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(team === 0 ? 'L' : 'F', 0, Hh * 0.01); g.restore();
    // sleeve numbers at u ≈ 0 and 0.5 (sides)
    g.fillStyle = '#fff'; g.font = `800 ${Hh * 0.14}px "Barlow Condensed", Arial Narrow, sans-serif`; g.textAlign = 'center';
    g.fillText(String(pl.num), W * 0.0 + 18, Hh * 0.7); g.fillText(String(pl.num), W * 0.5, Hh * 0.7);
  });
}

/* ================== RENDERER ================== */
function create(canvas, sim, opts = {}) {
  const T = H.TEAMS;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!opts.preserve });
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.setClearColor(0x05070b);
  let quality = opts.quality || 'high';
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x05070b, 70, 160);

  // ---------- lights ----------
  scene.add(new THREE.HemisphereLight(0xcfdcf0, 0x1a1d24, 0.8));
  const sun = new THREE.DirectionalLight(0xffffff, 1.15); sun.position.set(-10, 40, -12); scene.add(sun);
  const fill = new THREE.DirectionalLight(0xdfe8ff, 0.6); fill.position.set(14, 30, 18); scene.add(fill);
  scene.add(new THREE.AmbientLight(0x404650, 0.2));

  const lin = c => new THREE.Color(c).convertSRGBToLinear();   // hex colours are authored in sRGB
  const mat = (c, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: lin(c), roughness: 0.75, metalness: 0 }, o));
  const lam = (c, o = {}) => new THREE.MeshLambertMaterial(Object.assign({ color: lin(c) }, o));

  // ---------- ice with planar reflection ----------
  const iceTex = canvasTex(4096, Math.round(4096 * HW / HL), (g, w, h) => drawIce(g, w, h, T));
  const iceShape = new THREE.Shape();
  { const cx = HL - CR, cz = HW - CR;
    iceShape.moveTo(-cx, -HW); iceShape.lineTo(cx, -HW); iceShape.absarc(cx, -cz, CR, -Math.PI / 2, 0, false);
    iceShape.lineTo(HL, cz); iceShape.absarc(cx, cz, CR, 0, Math.PI / 2, false); iceShape.lineTo(-cx, HW);
    iceShape.absarc(-cx, cz, CR, Math.PI / 2, Math.PI, false); iceShape.lineTo(-HL, -cz); iceShape.absarc(-cx, -cz, CR, Math.PI, Math.PI * 1.5, false); }
  const iceGeo = new THREE.ShapeGeometry(iceShape, 24);
  iceGeo.rotateX(-Math.PI / 2);   // lie flat, facing up
  { const p = iceGeo.attributes.position, uv = iceGeo.attributes.uv;
    for (let i = 0; i < p.count; i++) { uv.setXY(i, (p.getX(i) + HL) / (2 * HL), 1 - (p.getZ(i) + HW) / (2 * HW)); } }
  const reflRT = new THREE.WebGLRenderTarget(512, 288, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const texMatrix = new THREE.Matrix4();
  const iceMat = new THREE.ShaderMaterial({
    uniforms: { map: { value: iceTex }, refl: { value: reflRT.texture }, texMatrix: { value: texMatrix }, reflAmt: { value: 0.22 }, camPos: { value: new THREE.Vector3() } },
    vertexShader: `varying vec2 vUv; varying vec4 vR; varying vec3 vW; uniform mat4 texMatrix;
      void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; vR = texMatrix * w; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform sampler2D map; uniform sampler2D refl; uniform float reflAmt; uniform vec3 camPos; varying vec2 vUv; varying vec4 vR; varying vec3 vW;
      void main(){
        vec3 base = pow(texture2D(map, vUv).rgb, vec3(2.2));
        vec2 ruv = vR.xy / vR.w;
        vec3 r = vec3(0.0);
        float o = 0.0035;
        r += texture2D(refl, ruv).rgb * 0.4; r += texture2D(refl, ruv + vec2(o,0.0)).rgb * 0.15; r += texture2D(refl, ruv - vec2(o,0.0)).rgb * 0.15;
        r += texture2D(refl, ruv + vec2(0.0,o*1.8)).rgb * 0.15; r += texture2D(refl, ruv - vec2(0.0,o*1.8)).rgb * 0.15;
        vec3 V = normalize(camPos - vW); float fres = 0.35 + 0.65 * pow(1.0 - clamp(V.y, 0.0, 1.0), 3.0);
        vec3 col = base * 0.93 + r * reflAmt * fres;
        // arena light hot-spots
        float spot = 0.0; for (int i = 0; i < 3; i++) { float fx = -18.0 + float(i) * 18.0; spot += 0.05 * exp(-pow(length(vW.xz - vec2(fx, 0.0)) / 14.0, 2.0)); }
        col += vec3(spot);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <encodings_fragment>
      }`,
  });
  iceTex.encoding = THREE.LinearEncoding;   // shader samples directly
  iceTex.needsUpdate = true;
  const ice = new THREE.Mesh(iceGeo, iceMat); ice.layers.set(2); scene.add(ice);
  // concrete under/around
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(220, 160), lam(0x14171c)); floor.rotation.x = -Math.PI / 2; floor.position.y = -0.02; scene.add(floor);

  // ---------- boards & glass ----------
  let sponsors = SPONSORS.slice();
  const boardsTex = canvasTex(4096, 128, (g, w, h) => drawBoards(g, w, h, sponsors));
  boardsTex.wrapS = THREE.RepeatWrapping; boardsTex.flipY = true;
  const boardLen = pathLen(0);
  const boards = new THREE.Mesh(wallGeometry(0.0, 0, 1.07, boardLen / 3), new THREE.MeshStandardMaterial({ map: boardsTex, roughness: 0.45 }));
  scene.add(boards);
  const boardsOut = new THREE.Mesh(wallGeometry(0.18, 0, 1.07, 10, false), lam(0xe8e8e4)); scene.add(boardsOut);
  const cap = new THREE.Mesh(ringGeometry(-0.02, 0.2, 1.07, 1.07), mat(0xf5f5f5, { roughness: 0.4 })); scene.add(cap);
  const glassMat = new THREE.MeshPhysicalMaterial({ color: lin(0xcfe6f5), transparent: true, opacity: 0.09, roughness: 0.05, metalness: 0, side: THREE.DoubleSide, depthWrite: false });
  const glass = new THREE.Mesh(wallGeometry(0.06, 1.07, 2.45, 10), glassMat); glass.renderOrder = 5; scene.add(glass);
  const glassTop = new THREE.Mesh(ringGeometry(0.03, 0.09, 2.45, 2.45), mat(0x9aa4ad, { roughness: 0.4 })); scene.add(glassTop);
  // stanchions
  { const g = new THREE.BoxGeometry(0.05, 1.38, 0.05), m = mat(0xd8dde2, { roughness: 0.3, metalness: 0.4 });
    const L = pathLen(0.06), n = Math.floor(L / 1.55); const im = new THREE.InstancedMesh(g, m, n); const o = new THREE.Object3D();
    for (let i = 0; i < n; i++) { const p = pathAt(0.06, i * L / n); o.position.set(p.x, 1.76, p.z); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }
    scene.add(im); }

  // ---------- benches & penalty boxes ----------
  const benchGroup = new THREE.Group(); scene.add(benchGroup);
  { const floorM = lam(0x2a2f38), wallM = lam(0x1a2230);
    for (const [x0, x1, z, team] of [[-11.5, -2.5, HW + 0.2, 0], [2.5, 11.5, HW + 0.2, 1]]) {
      const f = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.25, 1.9), floorM); f.position.set((x0 + x1) / 2, 0.12, z + 0.95); benchGroup.add(f);
      const bench = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.45, 0.45), lam(T[team].primary)); bench.position.set((x0 + x1) / 2, 0.47, z + 1.55); benchGroup.add(bench);
      const back = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 1.2, 0.15), wallM); back.position.set((x0 + x1) / 2, 0.85, z + 2.0); benchGroup.add(back);
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, 0.5), new THREE.MeshBasicMaterial({ map: canvasTex(1024, 64, (g, w, h) => { g.fillStyle = T[team].primary; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.font = '800 46px "Barlow Condensed", Arial Narrow, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText((T[team].city + ' ' + T[team].name).toUpperCase(), w / 2, h / 2 + 2); }) }));
      sign.position.set((x0 + x1) / 2, 1.75, z + 2.08); sign.rotation.y = Math.PI; benchGroup.add(sign);
    }
    for (const [x0, x1] of [[-4.6, -0.9], [0.9, 4.6]]) {
      const f = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.25, 1.7), floorM); f.position.set((x0 + x1) / 2, 0.12, -HW - 1.05); benchGroup.add(f);
      const b = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.45, 0.45), lam(0x30343c)); b.position.set((x0 + x1) / 2, 0.47, -HW - 1.6); benchGroup.add(b);
    }
    const tk = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.0, 1.4), lam(0x22262e)); tk.position.set(0, 0.6, -HW - 1.0); benchGroup.add(tk);
  }

  // ---------- seating bowl + crowd ----------
  const bowl = new THREE.Group(); scene.add(bowl);
  const crowdSeats = [];  // {x,y,z,ang}
  const rowsLower = 18, rowsUpper = 16;
  const seatMatL = lam(0x1c2c4a), stepMat = lam(0x3a3f47);
  const bowlGeos = [], seatGeos = [];
  function addSection(off0, y0, rows, rise, depth, seatEvery) {
    for (let i = 0; i < rows; i++) {
      const o = off0 + i * depth, y = y0 + i * rise;
      bowlGeos.push(ringGeometry(o, o + depth, y, y, 8));
      bowlGeos.push(wallGeometry(o, y - rise, y, 8));
      const L = pathLen(o + depth * 0.45), n = Math.floor(L / seatEvery);
      for (let k = 0; k < n; k++) {
        if (k % 22 === 0 || k % 22 === 1) continue;   // aisles
        const p = pathAt(o + depth * 0.45, k * L / n);
        // leave camera/booth gantry & tunnels clear
        if (Math.abs(p.x) > HL + 2 && Math.abs(p.z) < 2.2 && i < 5 && off0 < 3) continue;
        crowdSeats.push({ x: p.x, y, z: p.z, ang: Math.atan2(-p.nz, -p.nx), row: i, upper: off0 > 10 });
      }
    }
  }
  addSection(2.4, 1.35, rowsLower, 0.5, 0.86, 0.56);
  addSection(21.2, 13.9, rowsUpper, 0.62, 0.86, 0.56);
  const bowlMesh = new THREE.Mesh(mergeGeos(bowlGeos), stepMat); bowlMesh.layers.set(1); bowl.add(bowlMesh);
  // front walls of each section
  const dasher = new THREE.Mesh(wallGeometry(2.38, 0.25, 1.35, 6), lam(0x1a1e26)); bowl.add(dasher);
  // club / suite level band between bowls
  const clubTex = canvasTex(2048, 128, (g, w, h) => {
    g.fillStyle = '#0c0f15'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 64; i++) { const lit = (i * 37) % 11 > 2; g.fillStyle = lit ? '#e8c891' : '#2a3140'; g.globalAlpha = lit ? 0.75 : 1; g.fillRect(i * w / 64 + 3, h * 0.25, w / 64 - 6, h * 0.55); }
    g.globalAlpha = 1;
  });
  clubTex.wrapS = THREE.RepeatWrapping;
  const clubWall = new THREE.Mesh(wallGeometry(19.0, 10.2, 13.9, pathLen(19) / 6), new THREE.MeshBasicMaterial({ map: clubTex })); bowl.add(clubWall);
  const clubFloor = new THREE.Mesh(ringGeometry(17.9, 21.2, 10.2, 10.2), lam(0x22262e)); bowl.add(clubFloor);
  const clubRail = new THREE.Mesh(wallGeometry(17.95, 10.2, 11.1, 6), lam(0x15181e)); bowl.add(clubRail);
  // LED ribbon board on the fascia between bowls
  const ribbonTex = canvasTex(4096, 96, (g, w, h) => drawRibbon(g, w, h, 'LAKESHORE BLIZZARD HOCKEY  ·  HARBORVIEW ARENA  ·  '));
  ribbonTex.wrapS = THREE.RepeatWrapping;
  const ribbon = new THREE.Mesh(wallGeometry(21.15, 13.25, 13.9, pathLen(21.15) / 2), new THREE.MeshBasicMaterial({ map: ribbonTex })); bowl.add(ribbon);
  // upper concourse back wall + roof
  const backWall = new THREE.Mesh(wallGeometry(21.2 + rowsUpper * 0.86, 13.9, 34, 8), lam(0x0e1116)); bowl.add(backWall);
  const roof = new THREE.Mesh(new THREE.PlaneGeometry(170, 120), lam(0x090b0f, { side: THREE.DoubleSide })); roof.rotation.x = Math.PI / 2; roof.position.y = 34; scene.add(roof);
  // trusses & light rigs
  { const tm = lam(0x272b33);
    for (let x = -48; x <= 48; x += 12) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.9, 80), tm); b.position.set(x, 31.5, 0); scene.add(b); }
    for (let z = -30; z <= 30; z += 15) { const b = new THREE.Mesh(new THREE.BoxGeometry(110, 0.4, 0.4), tm); b.position.set(0, 31, z); scene.add(b); }
    const lg = new THREE.BoxGeometry(1.3, 0.25, 1.3), lmat = new THREE.MeshBasicMaterial({ color: 0xfff6e0 });
    const im = new THREE.InstancedMesh(lg, lmat, 40); const o = new THREE.Object3D(); let k = 0;
    for (let x = -36; x <= 36; x += 8) for (const z of [-12, -4, 4, 12]) { o.position.set(x, 30.7, z); o.updateMatrix(); im.setMatrixAt(k++, o.matrix); }
    im.count = k; scene.add(im);
  }
  // banners (fictional history)
  { const list = [['2019', 'CHAMPIONS'], ['2011', 'CONFERENCE'], ['2004', 'CHAMPIONS'], ['#7', 'K. LINDGREN'], ['#16', 'D. MERCER'], ['1998', 'DIVISION']];
    list.forEach(([a, b], i) => {
      const t = canvasTex(256, 384, (g, w, h) => { g.fillStyle = T[0].primary; g.fillRect(0, 0, w, h); g.fillStyle = T[0].secondary; g.fillRect(0, h - 40, w, 16); g.fillRect(0, 22, w, 8); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = '800 92px "Barlow Condensed", Arial Narrow, sans-serif'; g.fillText(a, w / 2, 170); g.font = '700 36px "Barlow Condensed", Arial Narrow, sans-serif'; g.fillText(b, w / 2, 240); g.font = '600 24px "Barlow Condensed", Arial Narrow, sans-serif'; g.fillText('LAKESHORE', w / 2, 300); });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 3.9), new THREE.MeshLambertMaterial({ map: t, side: THREE.DoubleSide }));
      m.position.set(-HL - 10, 26.5, -10 + i * 4); m.rotation.y = Math.PI / 2; scene.add(m);
    });
  }
  // ---------- crowd (instanced, animated in the vertex shader) ----------
  const crowdUniforms = { uTime: { value: 0 }, uHype: { value: 0.2 }, uStand: { value: 0 }, uWave: { value: -10 }, uSide: { value: 0 } };
  const NC = crowdSeats.length;
  const fanBody = new THREE.CylinderGeometry(0.17, 0.2, 0.62, 6); fanBody.translate(0, 0.31, 0);
  const fanHead = new THREE.SphereGeometry(0.11, 8, 6); fanHead.translate(0, 0.74, 0);
  const crowdMat = (geo) => {
    const m = new THREE.MeshLambertMaterial({ color: 0xffffff });
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, crowdUniforms);
      sh.vertexShader = 'uniform float uTime, uHype, uStand, uWave, uSide; attribute vec3 aInfo;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        float ph = aInfo.x; float ang = aInfo.y; float team = aInfo.z;
        float cheer = uHype * (0.5 + 0.5 * sin(uTime * (6.0 + ph * 3.0) + ph * 40.0));
        float st = uStand * (team > 0.5 ? (uSide > 0.5 ? 0.0 : 1.0) : (uSide > 0.5 ? 1.0 : 0.15));
        float wave = smoothstep(0.85, 1.0, cos(ang - uWave)) ;
        float up = max(st * (0.32 + 0.12 * abs(sin(uTime * 9.0 + ph * 30.0))), wave * 0.38) + cheer * 0.08;
        transformed.y += up;
        if (position.y > 0.55) transformed.x += sin(uTime * 2.0 + ph * 17.0) * 0.025;`);
    };
    return m;
  };
  const bodyIM = new THREE.InstancedMesh(fanBody, crowdMat(), NC), headIM = new THREE.InstancedMesh(fanHead, crowdMat(), NC);
  const info = new Float32Array(NC * 3);
  { const o = new THREE.Object3D(), col = new THREE.Color();
    let s = 99; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const tops = [T[0].primary, T[0].primary, T[0].primary, '#ffffff', '#ffffff', T[0].secondary, T[0].secondary, '#2d2f33', '#5b5f66', '#1f4e79', '#d6d0c4', T[0].primary, '#0f2c52'];
    const skins = ['#f1c9a5', '#e0ac69', '#c68642', '#8d5524', '#ffdbac', '#d9a77e'];
    let k = 0;
    for (const st of crowdSeats) {
      const empty = r() < (st.upper ? 0.09 : 0.04);
      o.position.set(st.x, empty ? -50 : st.y + 0.05, st.z); o.rotation.set(0, -st.ang + Math.PI / 2, 0); o.scale.setScalar(0.92 + r() * 0.16); o.updateMatrix();
      bodyIM.setMatrixAt(k, o.matrix); headIM.setMatrixAt(k, o.matrix);
      let top = tops[(r() * tops.length) | 0];
      const away = top === T[1].primary || (r() < 0.06);
      if (away) top = T[1].primary;
      col.set(top); col.multiplyScalar(0.75 + r() * 0.3); col.convertSRGBToLinear(); bodyIM.setColorAt(k, col);
      col.set(skins[(r() * skins.length) | 0]); col.convertSRGBToLinear(); headIM.setColorAt(k, col);
      info[k * 3] = r(); info[k * 3 + 1] = Math.atan2(st.z, st.x); info[k * 3 + 2] = away ? 1 : 0;
      k++;
    }
  }
  fanBody.setAttribute('aInfo', new THREE.InstancedBufferAttribute(info, 3));
  fanHead.setAttribute('aInfo', new THREE.InstancedBufferAttribute(info, 3));
  bodyIM.layers.set(1); headIM.layers.set(1);
  bodyIM.frustumCulled = headIM.frustumCulled = false;
  scene.add(bodyIM, headIM);

  // ---------- centre-hung scoreboard ----------
  const jumboTex = canvasTex(1024, 576, () => {});
  const jumbo = new THREE.Group(); jumbo.position.set(0, 21, 0); scene.add(jumbo);
  { const box = new THREE.Mesh(new THREE.BoxGeometry(9.2, 5.4, 6.2), lam(0x101216)); jumbo.add(box);
    const scrM = new THREE.MeshBasicMaterial({ map: jumboTex });
    const sideTex = canvasTex(1024, 576, () => {}); jumbo.userData.sideTex = sideTex;
    const scrS = new THREE.MeshBasicMaterial({ map: sideTex });
    for (const [w, ry, d] of [[9.0, 0, 3.12], [9.0, Math.PI, 3.12]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, 5.06), scrM); m.position.z = d; m.rotation.y = ry; if (ry) m.position.z = -d; jumbo.add(m); }
    for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(6.0, 5.06), scrS); m.position.x = s * 4.62; m.rotation.y = s * Math.PI / 2; jumbo.add(m); }
    const ringTex = canvasTex(2048, 64, (g, w, h) => drawRibbon(g, w, h, '  BLIZZARD  ·  LOUDER  ·  '));
    ringTex.wrapS = THREE.RepeatWrapping; jumbo.userData.ringTex = ringTex;
    const ringM = new THREE.MeshBasicMaterial({ map: ringTex });
    const r1 = new THREE.Mesh(new THREE.CylinderGeometry(5.9, 5.9, 0.9, 48, 1, true), ringM); r1.position.y = -3.3; jumbo.add(r1);
    const r2 = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 5.6, 0.7, 48, 1, true), ringM); r2.position.y = 3.2; jumbo.add(r2);
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 10, 4), lam(0x333333)); cable.position.y = 8; jumbo.add(cable);
  }

  // ---------- nets ----------
  function makeNet(s) {
    const g = new THREE.Group();
    const red = mat(0xd0101e, { roughness: 0.35, metalness: 0.2 });
    const post = new THREE.CylinderGeometry(0.03, 0.03, GOAL_H, 10);
    for (const z of [-GOAL_HW, GOAL_HW]) { const p = new THREE.Mesh(post, red); p.position.set(0, GOAL_H / 2, z); g.add(p); }
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, GOAL_HW * 2, 10), red); bar.rotation.x = Math.PI / 2; bar.position.set(0, GOAL_H, 0); g.add(bar);
    // base frame (curved back)
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.02, -GOAL_HW), new THREE.Vector3(NET_D * 0.75, 0.02, -GOAL_HW * 1.0), new THREE.Vector3(NET_D, 0.02, 0), new THREE.Vector3(NET_D * 0.75, 0.02, GOAL_HW), new THREE.Vector3(0, 0.02, GOAL_HW)]);
    const base = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.02, 6, false), mat(0xdddddd)); g.add(base);
    // net mesh: grid of lines
    const net = [], step = 0.11;
    const shell = (u, v) => { // u along base curve 0..1, v height 0..1 (top bends back to crossbar)
      const p = curve.getPoint(u); const top = new THREE.Vector3(Math.min(p.x, NET_D * 0.35), GOAL_H, p.z);
      return new THREE.Vector3().lerpVectors(p, top, v);
    };
    const NU = 26, NV = 11;
    for (let i = 0; i <= NU; i++) for (let j = 0; j < NV; j++) { const a = shell(i / NU, j / NV), b = shell(i / NU, (j + 1) / NV); net.push(a, b); }
    for (let j = 0; j <= NV; j++) for (let i = 0; i < NU; i++) { const a = shell(i / NU, j / NV), b = shell((i + 1) / NU, j / NV); net.push(a, b); }
    // top mesh
    for (let i = 0; i <= 8; i++) { const z = -GOAL_HW + i * GOAL_HW * 2 / 8; net.push(new THREE.Vector3(0, GOAL_H, z), new THREE.Vector3(NET_D * 0.35, GOAL_H, z)); }
    const ng = new THREE.BufferGeometry().setFromPoints(net);
    g.add(new THREE.LineSegments(ng, new THREE.LineBasicMaterial({ color: 0xf2f2f2, transparent: true, opacity: 0.75 })));
    g.position.set(s * GOAL_X, 0, 0); if (s < 0) g.rotation.y = Math.PI;
    g.userData.ng = ng;
    scene.add(g); return g;
  }
  const nets = [makeNet(1), makeNet(-1)];

  // ---------- puck ----------
  const puck = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.0254, 16), mat(0x0b0b0c, { roughness: 0.5 }));
  scene.add(puck);
  const puckTrail = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.06), new THREE.MeshBasicMaterial({ color: 0x111111, transparent: true, opacity: 0.0, depthWrite: false }));
  puckTrail.rotation.x = -Math.PI / 2; scene.add(puckTrail);

  // ---------- blob shadows ----------
  const shTex = canvasTex(64, 64, (g, w, h) => { const gr = g.createRadialGradient(32, 32, 2, 32, 32, 31); gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); });
  const shadowMat = new THREE.MeshBasicMaterial({ map: shTex, transparent: true, depthWrite: false });
  const shadowGeo = new THREE.PlaneGeometry(1.1, 1.1); shadowGeo.rotateX(-Math.PI / 2);

  /* ---------- player rigs ---------- */
  const cyl = new THREE.CylinderGeometry(1, 1, 1, 8);
  const sphereG = new THREE.SphereGeometry(1, 14, 10);
  const boxG = new THREE.BoxGeometry(1, 1, 1);
  const up = new THREE.Vector3(0, 1, 0), tmpV = new THREE.Vector3(), tmpQ = new THREE.Quaternion();
  function limb(m, a, b, r) {
    tmpV.subVectors(b, a); const L = tmpV.length();
    m.position.copy(a).addScaledVector(tmpV, 0.5);
    m.scale.set(r, Math.max(L, 1e-3), r);
    tmpQ.setFromUnitVectors(up, tmpV.normalize()); m.quaternion.copy(tmpQ);
  }
  function ik(A, Cc, l1, l2, hint, out) {
    const d = tmpV.subVectors(Cc, A); let L = d.length(); const dir = d.clone().divideScalar(L || 1);
    L = clamp(L, 0.05, l1 + l2 - 1e-3);
    const a = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
    const bend = hint.clone().addScaledVector(dir, -hint.dot(dir)).normalize();
    return out.copy(A).addScaledVector(dir, a).addScaledVector(bend, h);
  }
  const jerseyMats = {};
  function jerseyMat(pid) {
    if (!jerseyMats[pid]) { const pl = sim.P(pid); jerseyMats[pid] = mat(0xffffff, { map: jerseyTex(pl.team, pl), roughness: 0.8 }); }
    return jerseyMats[pid];
  }
  const refMats = { ref: mat(0xffffff, { map: jerseyTex(0, null, 'ref'), roughness: 0.8 }), lines: mat(0xffffff, { map: jerseyTex(0, null, 'lines'), roughness: 0.8 }) };
  const skinM = mat(0xe2b48c, { roughness: 0.6 }), blackM = mat(0x111214, { roughness: 0.5 }), steelM = mat(0xcfd6dc, { roughness: 0.2, metalness: 0.8 });
  const stickM = mat(0x1d1f22, { roughness: 0.4 }), tapeM = mat(0xf2f2f2, { roughness: 0.9 }), whiteM = mat(0xf1f1ef, { roughness: 0.5 });

  function makeRig(kind, team) {
    const g = new THREE.Group();
    const T0 = kind === 'ref' || kind === 'lines' ? null : T[team];
    const helmetM = T0 ? mat(T0.primary === '#163f73' ? 0x0f2c52 : 0x141418, { roughness: 0.3, metalness: 0.1 }) : blackM;
    const pantsM = T0 ? mat(T0.pants, { roughness: 0.7 }) : blackM;
    const sockM = T0 ? mat(T0.primary, { roughness: 0.85 }) : blackM;
    const gloveM = T0 ? mat(T0.primary, { roughness: 0.6 }) : blackM;
    const goalie = kind === 'G';
    const parts = {};
    const add = (name, geo, m) => { const o = new THREE.Mesh(geo, m); g.add(o); parts[name] = o; return o; };
    add('torso', new THREE.CylinderGeometry(goalie ? 0.32 : 0.27, goalie ? 0.29 : 0.22, 0.62, 12, 1), T0 ? whiteM : refMats[kind]);
    add('pants', new THREE.CylinderGeometry(goalie ? 0.27 : 0.23, goalie ? 0.25 : 0.21, 0.3, 10), pantsM);
    add('head', sphereG, goalie ? whiteM : helmetM); parts.head.scale.setScalar(goalie ? 0.15 : 0.135);
    add('face', sphereG, goalie ? mat(0x222222, { wireframe: true }) : skinM); parts.face.scale.setScalar(0.105);
    if (!goalie && kind !== 'ref' && kind !== 'lines') { add('visor', new THREE.BoxGeometry(0.02, 0.06, 0.2), new THREE.MeshStandardMaterial({ color: 0x9fd3ff, transparent: true, opacity: 0.35, roughness: 0.05 })); }
    for (const sd of ['L', 'R']) {
      add('thigh' + sd, cyl, pantsM); add('shin' + sd, cyl, goalie ? whiteM : sockM);
      add('skate' + sd, boxG, blackM); add('blade' + sd, boxG, steelM);
      add('uarm' + sd, cyl, T0 ? (kind === 'G' ? whiteM : sockM) : refMats[kind]); add('farm' + sd, cyl, T0 ? gloveM : refMats[kind]);
      add('hand' + sd, sphereG, T0 ? gloveM : blackM);
      if (goalie) add('pad' + sd, boxG, whiteM);
    }
    if (kind !== 'ref' && kind !== 'lines') {
      add('shaft', cyl, stickM); add('stickblade', boxG, goalie ? stickM : tapeM);
      if (goalie) { add('blocker', boxG, whiteM); add('glove', sphereG, whiteM); }
    }
    for (const k in parts) parts[k].layers.enable(0);
    const shadow = new THREE.Mesh(shadowGeo, shadowMat); shadow.position.y = 0.006; shadow.renderOrder = 2;
    scene.add(shadow);
    g.userData = { parts, kind, goalie, team, shadow, tilt: 0, pid: -1, hint: new THREE.Vector3(1, 0, 0) };
    scene.add(g);
    return g;
  }
  const rigs = sim.S.skaters.map(s => makeRig(s.goalie ? 'G' : 'S', s.team));
  const refRigs = sim.S.refs.map(r => makeRig(r.kind, 0));
  // bench players: everyone not on the ice sits on the bench
  const benchRigs = [];
  for (let i = 0; i < 12; i++) benchRigs.push(makeRig('S', i < 6 ? 0 : 1));

  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const A = V(0, 0, 0), B = V(0, 0, 0), Cc = V(0, 0, 0), K = V(0, 0, 0), HINT_K = V(1, 0, 0), HINT_E = V(-0.4, -1, 0);

  function poseRig(rig, st, dt, opts2 = {}) {
    // st: {x,z,face,vx,vz,stride,fall,bx,bz,shoot,butter,back,celebrate,saveK,hasPuck,seated,shoots}
    const P = rig.userData.parts, ud = rig.userData;
    const sp = Math.hypot(st.vx, st.vz);
    rig.position.set(st.x, 0, st.z);
    rig.rotation.set(0, -st.face, 0);
    const amp = st.seated ? 0 : clamp(sp / 7.2, 0, 1);
    const tiltT = st.fall > 0.2 ? 1 : 0;
    ud.tilt += (tiltT - ud.tilt) * Math.min(1, dt * (tiltT ? 10 : 3));
    const goalie = ud.goalie;
    const bf = goalie ? st.butter : 0;
    let hipH = st.seated ? 0.84 : goalie ? lerp(0.78, 0.42, bf) : 0.93 - 0.13 * amp - (st.celebrate ? 0 : 0.03);
    let lean = st.seated ? 0.05 : goalie ? lerp(0.35, 0.15, bf) : 0.18 + 0.5 * amp;
    if (st.back) lean = 0.22;
    if (st.celebrate) lean = 0.08;
    const phase = st.stride / 2.4 * TAU;
    const hipX = st.seated ? -0.1 : 0;
    // legs
    for (const [sd, sg] of [['L', 1], ['R', -1]]) {
      const lp = phase + (sg > 0 ? 0 : Math.PI);
      const s = Math.sin(lp), c = Math.cos(lp);
      const hip = A.set(hipX, hipH - 0.08, sg * 0.12);
      let ax, ay, az;
      if (st.seated) { ax = 0.42; ay = 0.32; az = sg * 0.18; }
      else if (goalie) { ax = lerp(0.08, -0.2, bf); ay = lerp(0.07, 0.05, bf); az = sg * lerp(0.36, 0.62, bf); }
      else {
        const dirB = st.back ? -1 : 1;
        ax = (0.05 + 0.32 * c * amp) * dirB - 0.05;
        az = sg * (0.15 + 0.26 * Math.max(0, s) * amp + (st.back ? 0.12 * Math.abs(s) * amp : 0));
        ay = 0.07 + 0.13 * Math.max(0, -s) * amp;
      }
      Cc.set(ax, ay, az);
      const knee = goalie && bf > 0.5 ? K.set(0.25, 0.1, sg * 0.3) : ik(hip, Cc, 0.47, 0.47, HINT_K.set(1, 0.15, sg * 0.25), K);
      limb(P['thigh' + sd], hip, knee, goalie ? 0.11 : 0.085);
      limb(P['shin' + sd], knee, Cc, goalie ? 0.07 : 0.06);
      if (goalie) { limb(P['pad' + sd], knee, Cc, 1); P['pad' + sd].scale.set(0.27, P['pad' + sd].scale.y + 0.1, 0.16); }
      P['skate' + sd].position.set(ax + 0.04, ay - 0.03, az); P['skate' + sd].scale.set(0.3, 0.09, 0.1);
      P['skate' + sd].rotation.set(0, 0, 0);
      P['blade' + sd].position.set(ax + 0.04, ay - 0.085, az); P['blade' + sd].scale.set(0.3, 0.02, 0.012);
    }
    // torso
    const tx = hipX + Math.sin(lean) * 0.32, ty = hipH + Math.cos(lean) * 0.32;
    P.pants.position.set(hipX + Math.sin(lean) * 0.05, hipH - 0.02, 0); P.pants.rotation.set(0, 0, -lean * 0.6);
    P.torso.position.set(tx, ty, 0); P.torso.rotation.set(0, Math.PI / 2 * 0, -lean);
    P.torso.scale.set(1, 1, 1.0);
    const neck = V(hipX + Math.sin(lean) * 0.68, hipH + Math.cos(lean) * 0.68, 0);
    P.head.position.set(neck.x + 0.03, neck.y + 0.13, 0);
    P.face.position.set(neck.x + 0.07, neck.y + 0.1, 0);
    if (P.visor) P.visor.position.set(neck.x + 0.16, neck.y + 0.13, 0);
    // stick & arms
    const shoulderY = hipH + Math.cos(lean) * 0.58, shoulderX = hipX + Math.sin(lean) * 0.58;
    const hand = st.shoots === 'L' ? 1 : -1;   // bottom hand side
    // blade target in local space
    let bl = null;
    if (P.shaft) {
      if (st.bx != null) {
        const dx = st.bx - st.x, dz = st.bz - st.z, cf = Math.cos(st.face), sf = Math.sin(st.face);
        bl = V(dx * cf + dz * sf, 0.03, -(-dx * sf + dz * cf));
      } else bl = V(0.95, 0.03, hand * 0.28);
      if (st.seated) bl.set(0.55, 0.9, hand * 0.5);
      if (goalie) bl.set(0.55, 0.03, -0.1);
      // shooting follow-through raises the blade
      if (st.shoot > 0 && !goalie) { const k = Math.sin(clamp(st.shoot / 0.5, 0, 1) * Math.PI); bl.x += 0.4 * k; bl.y += (st.shootType === 'slap' ? 1.1 : 0.55) * k; bl.z -= hand * 0.25 * k; }
      if (st.celebrate) bl.set(0.4, 2.3, hand * 0.2);
      const top = V(shoulderX + 0.12, shoulderY - 0.18, -hand * 0.1);
      if (st.celebrate) top.set(0.2, 1.9, 0);
      const shaftDir = new THREE.Vector3().subVectors(bl, top).normalize();
      const heel = bl.clone().addScaledVector(shaftDir, -0.02);
      const shaftLen = top.distanceTo(heel);
      const extend = Math.max(0, 1.55 - shaftLen);
      const topExt = top.clone().addScaledVector(shaftDir, -extend);
      limb(P.shaft, topExt, heel, 0.016);
      // blade, perpendicular-ish to shaft on the ice
      P.stickblade.position.copy(bl); P.stickblade.scale.set(goalie ? 0.36 : 0.32, goalie ? 0.09 : 0.07, 0.02);
      P.stickblade.rotation.set(0, Math.atan2(-(bl.z - top.z), bl.x - top.x) + hand * 0.45, 0);
      const lower = topExt.clone().lerp(heel, 0.42);
      const hands = [topExt.clone().addScaledVector(shaftDir, 0.06), lower];
      // arms: side L is +z
      const sideFor = [-hand, hand];   // top hand on opposite side of shot
      for (let i = 0; i < 2; i++) {
        const sd = sideFor[i] > 0 ? 'L' : 'R';
        const sh = V(shoulderX, shoulderY, sideFor[i] * 0.24);
        let hpos = hands[i];
        if (goalie) hpos = i === 0 ? V(0.35, lerp(0.75, 0.55, bf) + (st.saveK || 0) * 0.25, -0.35 - (st.saveK || 0) * 0.25) : V(0.3, lerp(0.9, 0.7, bf) + (st.saveK || 0) * 0.4, 0.42 + (st.saveK || 0) * 0.3);
        if (goalie && i === 1) hpos.z = 0.45;
        const elbow = ik(sh, hpos, 0.3, 0.3, HINT_E.set(-0.3, -1, sideFor[i] * 0.6), K);
        limb(P['uarm' + sd], sh, elbow, 0.07); limb(P['farm' + sd], elbow, hpos, 0.058);
        P['hand' + sd].position.copy(hpos); P['hand' + sd].scale.setScalar(0.065);
        if (goalie) {
          if (i === 0) { P.blocker.position.copy(hpos).add(V(0.02, 0, -0.06)); P.blocker.scale.set(0.08, 0.38, 0.22); }
          else { P.glove.position.copy(hpos).add(V(0.04, 0.04, 0.06)); P.glove.scale.set(0.12, 0.17, 0.15); }
        }
      }
      if (goalie) { // stick held by blocker hand, paddle on ice
        const gtop = P.blocker.position.clone(); limb(P.shaft, gtop, bl, 0.022);
      }
    } else {
      // officials: arms at sides / skating swing
      for (const [sd, sg] of [['L', 1], ['R', -1]]) {
        const sh = V(shoulderX, shoulderY, sg * 0.24);
        const sw = Math.sin(phase + (sg > 0 ? Math.PI : 0)) * 0.3 * amp;
        const hpos = V(shoulderX + 0.15 + sw, shoulderY - 0.5, sg * 0.32);
        if (opts2.arm && sg > 0) hpos.set(shoulderX + 0.05, shoulderY + 0.55, sg * 0.3);
        const elbow = ik(sh, hpos, 0.3, 0.3, HINT_E.set(-0.5, -1, sg * 0.4), K);
        limb(P['uarm' + sd], sh, elbow, 0.065); limb(P['farm' + sd], elbow, hpos, 0.055);
        P['hand' + sd].position.copy(hpos); P['hand' + sd].scale.setScalar(0.06);
      }
    }
    // fallen: rotate the whole body onto the ice
    if (ud.tilt > 0.01) { rig.rotation.z = -ud.tilt * 1.35; rig.position.y = -ud.tilt * 0.05 + ud.tilt * 0.25; }
    else rig.rotation.z = 0;
    ud.shadow.position.set(st.x, 0.006, st.z); ud.shadow.scale.setScalar(goalie ? 1.4 : 1); ud.shadow.visible = !st.seated && rig.visible;
  }

  /* ---------- cameras ---------- */
  const W0 = canvas.clientWidth || 960, H0 = canvas.clientHeight || 540;
  const progCam = new THREE.PerspectiveCamera(30, 16 / 9, 0.5, 400); progCam.layers.enableAll();
  const viewCam = new THREE.PerspectiveCamera(60, W0 / H0, 0.05, 400); viewCam.layers.enableAll();
  const mirrorCam = new THREE.PerspectiveCamera(); mirrorCam.layers.set(0);
  const camState = {
    game: { pos: V(0, 12.4, -31.3), look: V(0, 0, 0), fov: 30 },
    look: V(0, 0, 0), lookV: V(0, 0, 0), fov: 30, shot: 'game', shotT: 0, target: null,
  };
  const BOOTH = V(5.2, 11.6, -31.55);
  let boothYaw = 0.0, boothPitch = -0.38;
  let orbit = { yaw: -0.6, pitch: 0.45, dist: 52 };

  function updateProgramCamera(shot, focus, dt, info = {}) {
    const S = sim.S;
    const pk = focus.puck;
    // Smoothed puck follow
    const px = pk[0], pz = pk[2];
    const lead = info.lead || 0;
    camState.lookV.set(px + lead, 0, pz * 0.45);
    if (shot !== camState.shot) { camState.shot = shot; camState.shotT = 0; camState.snap = true; }
    camState.shotT += dt;
    const k = camState.snap ? 1 : Math.min(1, dt * 2.4);
    let pos, look, fov;
    if (shot === 'game') {
      const tx = clamp(camState.lookV.x, -HL + 6, HL - 6);
      camState.look.x += (tx - camState.look.x) * k; camState.look.z += (camState.lookV.z * 0.6 - camState.look.z) * k;
      pos = V(camState.look.x * 0.22, 12.4, -31.3);
      look = V(camState.look.x, 0.5, camState.look.z);
      const spread = info.spread || 14;
      fov = clamp(18 + spread * 0.65, 22, 34);
    } else if (shot === 'wide') {
      pos = V(0, 16, -36); look = V(0, 0, 0); fov = 46;
    } else if (shot === 'high') {
      pos = V(px * 0.4, 30, -14); look = V(px * 0.7, 0, pz * 0.3); fov = 52;
    } else if (shot === 'ice') {
      const tx = clamp(px, -HL + 4, HL - 4);
      camState.look.x += (tx - camState.look.x) * k; camState.look.z += (pz - camState.look.z) * k;
      pos = V(camState.look.x * 0.85, 1.55, -HW - 0.9); look = V(camState.look.x, 0.7, camState.look.z); fov = 42;
    } else if (shot === 'end' || shot === 'endR') {
      const s = info.end || (px >= 0 ? 1 : -1);
      pos = V(s * (HL + 5.5), 6.4, (shot === 'endR' ? -1 : 1) * 3.2); look = V(s * (GOAL_X - 7), 0.4, pz * 0.4); fov = 34;
    } else if (shot === 'sky') {
      const s = info.dir || 1;
      pos = V(px - s * 12, 9, pz * 0.5 - 4); look = V(px + s * 6, 0, pz * 0.6); fov = 50;
    } else if (shot === 'close' && info.target) {
      const t = info.target;
      const sideZ = t.z > 0 ? -1 : 1;
      pos = V(t.x + (info.camDx || 2.2), 1.9, t.z + sideZ * 6.5); look = V(t.x, 1.25, t.z); fov = 24;
      if (info.slowPush) fov -= Math.min(4, camState.shotT * 0.8);
    } else if (shot === 'crowd') {
      const a = info.crowdAng || 2.2;
      const p = pathAt(10, a * 30);
      pos = V(p.x * 0.55, 6, p.z * 0.55); look = V(p.x, 5.5, p.z); fov = 34;
      pos.x += Math.sin(camState.shotT * 0.3) * 1.5;
    } else if (shot === 'bench') {
      const team = info.team || 0;
      const bx = team === 0 ? -7 : 7;
      pos = V(bx + 4, 2.1, HW - 4.5); look = V(bx, 1.0, HW + 1.4); fov = 34;
    } else if (shot === 'box') {
      pos = V(info.team === 0 ? -2.7 : 2.7, 2.0, -HW + 3.8); look = V(info.team === 0 ? -2.7 : 2.7, 1.0, -HW - 1.5); fov = 30;
    } else if (shot === 'jumbo') {
      pos = V(0, 8, -18); look = V(0, 21, 0); fov = 40;
    } else if (shot === 'scenic') {
      const a = camState.shotT * 0.05 + 2.4;
      pos = V(Math.cos(a) * 44, 24, Math.sin(a) * 30); look = V(0, 2, 0); fov = 50;
    } else { pos = V(0, 12.4, -31.3); look = V(px, 0.5, pz * 0.3); fov = 30; }
    // gentle handheld drift on non-game shots
    if (shot !== 'game' && shot !== 'scenic') { const t = performance.now() / 1000; pos.x += Math.sin(t * 0.7) * 0.03; pos.y += Math.sin(t * 0.9) * 0.02; }
    if (camState.snap || !camState.pos) { camState.pos = pos.clone(); camState.lk = look.clone(); camState.fovS = fov; camState.snap = false; }
    else {
      const kk = shot === 'game' ? 1 : Math.min(1, dt * 3.5);
      camState.pos.lerp(pos, kk); camState.lk.lerp(look, shot === 'game' ? 1 : Math.min(1, dt * 4)); camState.fovS += (fov - camState.fovS) * Math.min(1, dt * 1.6);
    }
    progCam.position.copy(camState.pos); progCam.lookAt(camState.lk); progCam.fov = camState.fovS; progCam.updateProjectionMatrix();
  }

  /* ---------- booth (press box) ---------- */
  const booth = new THREE.Group(); scene.add(booth);
  const boothScreens = {};
  {
    const deskM = lam(0x14171c), topM = lam(0x23272e);
    const g = booth; g.position.copy(BOOTH);
    const desk = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.06, 1.0), topM); desk.position.set(0, -0.62, 0.62); g.add(desk);
    const front = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.7, 0.06), deskM); front.position.set(0, -0.97, 1.1); g.add(front);
    // window frame
    const frameM = lam(0x0d0f13);
    for (const x of [-2.2, 2.2]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.6, 0.12), frameM); p.position.set(x, 0.3, 1.25); g.add(p); }
    const sill = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.1, 0.25), frameM); sill.position.set(0, -0.62, 1.2); g.add(sill);
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.3, 0.2), frameM); lintel.position.set(0, 1.55, 1.25); g.add(lintel);
    const bwall = new THREE.Mesh(new THREE.BoxGeometry(5, 3, 0.1), lam(0x181b21)); bwall.position.set(0, 0.3, -1.4); g.add(bwall);
    for (const x of [-2.4, 2.4]) { const sw = new THREE.Mesh(new THREE.BoxGeometry(0.1, 3, 2.7), lam(0x16191e)); sw.position.set(x, 0.3, -0.05); g.add(sw); }
    const ceil = new THREE.Mesh(new THREE.BoxGeometry(5, 0.1, 2.8), lam(0x111317)); ceil.position.set(0, 1.75, -0.05); g.add(ceil);
    const ceilLight = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.3), new THREE.MeshBasicMaterial({ color: 0xfff1d8 })); ceilLight.rotation.x = Math.PI / 2; ceilLight.position.set(0, 1.69, 0); g.add(ceilLight);
    // monitors: program, stats, play-by-play
    const mon = (name, w, h, x, y, z, ry) => {
      const grp = new THREE.Group(); grp.position.set(x, y, z); grp.rotation.set(-0.12, ry, 0);
      const bezel = new THREE.Mesh(new THREE.BoxGeometry(w + 0.05, h + 0.05, 0.04), lam(0x0a0a0c)); grp.add(bezel);
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false })); scr.position.z = 0.021; grp.add(scr);
      const stand = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.1, 0.05), lam(0x222222)); stand.position.set(0, -h / 2 - 0.04, 0.05); grp.add(stand);
      grp.rotation.y += Math.PI; g.add(grp); boothScreens[name] = scr; return scr;
    };
    mon('program', 0.56, 0.315, 0, -0.43, 0.86, 0);
    mon('stats', 0.46, 0.28, -0.68, -0.44, 0.8, -0.42);
    mon('pbp', 0.46, 0.28, 0.68, -0.44, 0.8, 0.42);
    // mic, headset, paper rundown, coffee, lamp
    const micBase = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.03, 16), blackM); micBase.position.set(-1.15, -0.58, 0.3); g.add(micBase);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.32, 6), steelM); arm.position.set(-1.15, -0.45, 0.33); arm.rotation.x = 0.4; g.add(arm);
    const mic = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.025, 0.12, 12), mat(0x2a2a2a, { roughness: 0.3, metalness: 0.6 })); mic.position.set(-1.12, -0.33, 0.38); mic.rotation.x = 1.2; g.add(mic);
    const tally = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), new THREE.MeshBasicMaterial({ color: 0x441111 })); tally.position.set(-1.12, -0.31, 0.44); g.add(tally); boothScreens.tally = tally;
    const cardsTex = canvasTex(256, 360, (gg, w, h) => { gg.fillStyle = '#f3efe6'; gg.fillRect(0, 0, w, h); gg.strokeStyle = '#b9c7d9'; for (let y = 60; y < h; y += 24) { gg.beginPath(); gg.moveTo(10, y); gg.lineTo(w - 10, y); gg.stroke(); } gg.fillStyle = '#c0392b'; gg.fillRect(0, 44, w, 2); gg.fillStyle = '#1b1b1b'; gg.font = '700 26px Arial'; gg.fillText('OPEN', 14, 34); });
    for (let i = 0; i < 3; i++) { const c = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.31), new THREE.MeshLambertMaterial({ map: cardsTex })); c.rotation.set(-Math.PI / 2, 0, 0.15 - i * 0.12); c.position.set(0.42 + i * 0.03, -0.585 + i * 0.002, 0.42 + i * 0.01); g.add(c); }
    const sheetTex = canvasTex(512, 360, (gg, w, h) => drawSheet(gg, w, h, sim));
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.44), new THREE.MeshLambertMaterial({ map: sheetTex })); sheet.rotation.set(-Math.PI / 2, 0, -0.05); sheet.position.set(-0.85, -0.585, 0.35); g.add(sheet);
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.032, 0.11, 14), whiteM); cup.position.set(1.25, -0.535, 0.4); g.add(cup);
    const head = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.012, 6, 18, Math.PI), blackM); head.position.set(-1.25, -0.52, 0.45); head.rotation.set(-Math.PI / 2, 0, 0); g.add(head);
    const lamp = new THREE.PointLight(0xffe2b8, 0.25, 3); lamp.position.set(0, 0.8, 0.2); g.add(lamp);
    booth.traverse(o => { o.layers.set(3); });
  }
  viewCam.layers.enable(3);
  const progRT = new THREE.WebGLRenderTarget(640, 360, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  progRT.texture.encoding = THREE.sRGBEncoding;
  boothScreens.program.material.map = progRT.texture; boothScreens.program.material.needsUpdate = true;
  const statsTex = canvasTex(512, 330, () => {}), pbpTex = canvasTex(512, 330, () => {});
  boothScreens.stats.material.map = statsTex; boothScreens.pbp.material.map = pbpTex;
  [statsTex, pbpTex].forEach(t => { t.encoding = THREE.sRGBEncoding; });
  boothScreens.stats.material.needsUpdate = boothScreens.pbp.material.needsUpdate = true;

  /* ---------- per-frame application of a snapshot ---------- */
  let snapLast = null;
  function applySnapshot(snap, dt, extras = {}) {
    const S = sim.S;
    const pk = snap.puck;
    puck.position.set(pk[0], pk[1] + 0.0127, pk[2]);
    puck.rotation.y = pk[3];
    const onIcePids = new Set();
    snap.sk.forEach((a, i) => {
      const rig = rigs[i];
      const boxed = a[11] === 1;
      const pid = a[14];
      if (pid !== rig.userData.pid) {
        rig.userData.pid = pid;
        const m = jerseyMat(pid);
        rig.userData.parts.torso.material = m;
      }
      onIcePids.add(pid);
      const pl = sim.P(pid);
      let st = { x: a[0], z: a[1], face: a[2], vx: a[3], vz: a[4], stride: a[5], fall: a[6], bx: a[7], bz: a[8], shoot: a[9], butter: a[10], back: a[12] === 1, celebrate: a[13], saveK: a[15], shoots: pl ? pl.shoots : 'L', shootType: '' };
      if (boxed) {
        const team = rig.userData.team;
        st = { x: team === 0 ? -2.7 : 2.7, z: -HW - 1.25, face: Math.PI / 2, vx: 0, vz: 0, stride: 0, fall: 0, seated: true, shoots: st.shoots };
      }
      poseRig(rig, st, dt);
    });
    snap.refs.forEach((r, i) => {
      const st = { x: r[0], z: r[1], face: r[2], vx: r[3], vz: r[4], stride: r[5], fall: 0 };
      poseRig(refRigs[i], st, dt, { arm: extras.armUp && i === 0 });
    });
    // bench
    const counts = [0, 0];
    for (const p of sim.players) {
      if (p.pos === 'G' || onIcePids.has(p.id)) continue;
      const k = p.team * 6 + counts[p.team]++;
      const rig = benchRigs[k]; if (!rig) continue;
      if (rig.userData.pid !== p.id) { rig.userData.pid = p.id; rig.userData.parts.torso.material = jerseyMat(p.id); }
      const bx = (p.team === 0 ? -10.5 : 3.5) + (counts[p.team] - 1) * 1.35;
      poseRig(rig, { x: bx, z: HW + 1.55, face: -Math.PI / 2, vx: 0, vz: 0, stride: 0, fall: 0, seated: true, shoots: p.shoots }, dt);
    }
    for (let k = 0; k < 12; k++) { const team = k < 6 ? 0 : 1; benchRigs[k].visible = (k % 6) < counts[team]; }
    snapLast = snap;
  }

  /* ---------- scoreboard & ribbon content ---------- */
  let jumboMsg = null, jumboMsgT = 0, ribbonOff = 0;
  function drawJumbo(info) {
    const g = jumboTex.userData.ctx, w = 1024, h = 576;
    g.fillStyle = '#05070a'; g.fillRect(0, 0, w, h);
    if (jumboMsg && jumboMsgT > 0) {
      const flash = Math.floor(performance.now() / 180) % 2;
      g.fillStyle = flash ? jumboMsg.c1 : jumboMsg.c2; g.fillRect(0, 0, w, h);
      g.fillStyle = flash ? jumboMsg.c2 : '#ffffff'; g.font = '900 230px "Barlow Condensed", Arial Narrow, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(jumboMsg.text, w / 2, h / 2 - 40);
      g.font = '700 70px "Barlow Condensed", Arial Narrow, sans-serif'; g.fillText(jumboMsg.sub || '', w / 2, h / 2 + 150);
    } else {
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = '#ffd34d'; g.font = '800 150px "JetBrains Mono", monospace'; g.fillText(info.clock, w / 2, 150);
      g.fillStyle = '#ff5a3c'; g.font = '800 70px "Barlow Condensed", Arial Narrow, sans-serif'; g.fillText('PERIOD ' + info.period, w / 2, 265);
      for (const [i, x] of [[0, 210], [1, 814]]) {
        g.fillStyle = T[i].primary; g.fillRect(x - 170, 330, 340, 60);
        g.fillStyle = '#fff'; g.font = '800 54px "Barlow Condensed", Arial Narrow, sans-serif'; g.fillText(T[i].name.toUpperCase(), x, 362);
        g.fillStyle = '#ff3b2f'; g.font = '800 160px "JetBrains Mono", monospace'; g.fillText(String(info.score[i]), x, 480);
      }
      g.fillStyle = '#9ad1ff'; g.font = '700 44px "Barlow Condensed", Arial Narrow, sans-serif'; g.fillText(`SHOTS ${info.shots[0]} - ${info.shots[1]}`, w / 2, 450);
      if (info.pp) { g.fillStyle = '#ffd34d'; g.fillText(info.pp, w / 2, 520); }
    }
    jumboTex.needsUpdate = true;
    const sg = jumbo.userData.sideTex.userData.ctx;
    sg.fillStyle = '#05070a'; sg.fillRect(0, 0, w, h);
    sg.fillStyle = jumboMsg && jumboMsgT > 0 ? jumboMsg.c1 : T[0].primary; sg.fillRect(40, 40, w - 80, h - 80);
    sg.fillStyle = '#fff'; sg.font = '900 150px "Barlow Condensed", Arial Narrow, sans-serif'; sg.textAlign = 'center'; sg.textBaseline = 'middle';
    { const tx = jumboMsg && jumboMsgT > 0 ? jumboMsg.text : 'MAKE SOME NOISE'; const mw = sg.measureText(tx).width; sg.save(); sg.translate(w / 2, h / 2); const k = Math.min(1, (w - 120) / mw); sg.scale(k, k); sg.fillText(tx, 0, 0); sg.restore(); }
    jumbo.userData.sideTex.needsUpdate = true;
  }
  function flashJumbo(text, sub, c1 = T[0].primary, c2 = '#ffffff', dur = 6) { jumboMsg = { text, sub, c1, c2 }; jumboMsgT = dur; }

  /* ---------- reflection ---------- */
  function renderReflection(cam) {
    if (quality === 'low') { iceMat.uniforms.reflAmt.value = 0; return; }
    iceMat.uniforms.reflAmt.value = 0.24;
    mirrorCam.position.set(cam.position.x, -cam.position.y, cam.position.z);
    const dir = new THREE.Vector3(); cam.getWorldDirection(dir);
    const tgt = cam.position.clone().add(dir); tgt.y = -tgt.y;
    const u = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion); u.y = -u.y;
    mirrorCam.up.copy(u); mirrorCam.lookAt(tgt);
    mirrorCam.fov = cam.fov; mirrorCam.aspect = cam.aspect; mirrorCam.near = cam.near; mirrorCam.far = cam.far; mirrorCam.updateProjectionMatrix();
    mirrorCam.updateMatrixWorld();
    texMatrix.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
    texMatrix.multiply(mirrorCam.projectionMatrix).multiply(mirrorCam.matrixWorldInverse);
    iceMat.uniforms.camPos.value.copy(cam.position);
    renderer.setRenderTarget(reflRT); renderer.clear(); renderer.render(scene, mirrorCam); renderer.setRenderTarget(null);
  }

  /* ---------- frame ---------- */
  let viewMode = 'program';   // program | booth | free
  let lastW = 0, lastH = 0, frameN = 0, monitorsDrawn = false;
  const pipRect = { x: 0, y: 0, w: 0, h: 0 };
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (w === lastW && h === lastH) return;
    lastW = w; lastH = h;
    const pr = Math.min(window.devicePixelRatio || 1, quality === 'low' ? 1 : 1.75);
    bodyIM.count = headIM.count = quality === 'low' ? Math.floor(NC * 0.7) : NC;
    renderer.setPixelRatio(pr); renderer.setSize(w, h, false);
    reflRT.setSize(Math.round(w * pr * 0.5), Math.round(h * pr * 0.5));
  }
  function frame(dt, info) {
    frameN++;
    resize();
    const w = lastW, h = lastH;
    if (w < 2 || h < 2) return;
    crowdUniforms.uTime.value += dt;
    crowdUniforms.uHype.value += ((info.hype || 0.2) - crowdUniforms.uHype.value) * Math.min(1, dt * 2);
    crowdUniforms.uStand.value += ((info.stand || 0) - crowdUniforms.uStand.value) * Math.min(1, dt * 3);
    crowdUniforms.uSide.value = info.standSide || 0;
    crowdUniforms.uWave.value = info.wave != null ? info.wave : -10;
    ribbonOff += dt * 0.012; ribbonTex.offset.x = ribbonOff; jumbo.userData.ringTex.offset.x = -ribbonOff * 2;
    jumboMsgT -= dt;
    if (frameN % 8 === 0) drawJumbo(info.board);
    jumbo.rotation.y += dt * 0.0;
    // program camera
    progCam.aspect = viewMode === 'program' ? w / h : 16 / 9; progCam.updateProjectionMatrix();
    renderer.setScissorTest(false);
    if (viewMode === 'program') {
      booth.visible = false;
      renderReflection(progCam);
      renderer.setViewport(0, 0, w, h);
      renderer.render(scene, progCam);
    } else {
      booth.visible = viewMode === 'booth';
      if (viewMode === 'booth') {
        viewCam.position.copy(BOOTH).add(V(0, 0.32, -0.2));
        const d = V(Math.sin(boothYaw) * Math.cos(boothPitch), Math.sin(boothPitch), Math.cos(boothYaw) * Math.cos(boothPitch));
        viewCam.lookAt(viewCam.position.clone().add(d)); viewCam.fov = 62; viewCam.near = 0.05;
        // program feed onto the desk monitor (every other frame)
        if (frameN % 2 === 0) { booth.visible = false; progCam.aspect = 16 / 9; progCam.updateProjectionMatrix(); renderReflection(progCam); renderer.setRenderTarget(progRT); renderer.clear(); renderer.render(scene, progCam); renderer.setRenderTarget(null); booth.visible = true; }
        if ((frameN % 15 === 0 || !monitorsDrawn) && info.drawMonitors) { info.drawMonitors(statsTex.userData.ctx, pbpTex.userData.ctx); statsTex.needsUpdate = pbpTex.needsUpdate = true; monitorsDrawn = true; }
        boothScreens.tally.material.color.set(info.live ? 0xff2a2a : 0x331111);
      } else {
        const c = Math.cos(orbit.pitch);
        viewCam.position.set(Math.cos(orbit.yaw) * c * orbit.dist, Math.sin(orbit.pitch) * orbit.dist + 1, Math.sin(orbit.yaw) * c * orbit.dist);
        viewCam.lookAt(0, 1, 0); viewCam.fov = 50; viewCam.near = 0.3;
      }
      viewCam.aspect = w / h; viewCam.updateProjectionMatrix();
      renderReflection(viewCam);
      renderer.setViewport(0, 0, w, h);
      renderer.render(scene, viewCam);
      // picture-in-picture program feed
      if (info.pip) {
        const pw = Math.round(Math.min(w * 0.34, 420)), ph = Math.round(pw * 9 / 16), m = 12;
        pipRect.w = pw; pipRect.h = ph; pipRect.x = w - pw - m; pipRect.y = m;
        booth.visible = false;
        progCam.aspect = 16 / 9; progCam.updateProjectionMatrix();
        renderer.setScissorTest(true); renderer.setScissor(pipRect.x, h - pipRect.y - ph, pw, ph); renderer.setViewport(pipRect.x, h - pipRect.y - ph, pw, ph);
        renderer.render(scene, progCam);
        renderer.setScissorTest(false); renderer.setViewport(0, 0, w, h);
      }
    }
  }

  return {
    renderer, scene, progCam, viewCam, applySnapshot, updateProgramCamera, frame, flashJumbo, pipRect,
    get viewMode() { return viewMode; }, set viewMode(v) { viewMode = v; lastW = 0; },
    lookBooth(dx, dy) { boothYaw = clamp(boothYaw - dx * 0.004, -1.5, 1.5); boothPitch = clamp(boothPitch - dy * 0.004, -0.9, 0.6); },
    orbitBy(dx, dy) { orbit.yaw += dx * 0.005; orbit.pitch = clamp(orbit.pitch + dy * 0.004, 0.06, 1.35); },
    zoomBy(d) { orbit.dist = clamp(orbit.dist * (1 + d * 0.001), 12, 90); },
    setQuality(q) { quality = q; lastW = 0; },
    setSponsor(name) {
      if (!name) return; sponsors[5] = name.toUpperCase().slice(0, 26);
      const g = boardsTex.userData.ctx; drawBoards(g, 4096, 128, sponsors); boardsTex.needsUpdate = true;
    },
    camState,
    redrawStatic() {
      drawIce(iceTex.userData.ctx, iceTex.userData.canvas.width, iceTex.userData.canvas.height, T); iceTex.needsUpdate = true;
      drawBoards(boardsTex.userData.ctx, 4096, 128, sponsors); boardsTex.needsUpdate = true;
      for (const k in jerseyMats) { const pl = sim.P(+k); const t = jerseyMats[k].map; const nt = jerseyTex(pl.team, pl); jerseyMats[k].map = nt; jerseyMats[k].needsUpdate = true; t.dispose(); }
      drawRibbon(ribbonTex.userData.ctx, 4096, 96, 'LAKESHORE BLIZZARD HOCKEY  ·  HARBORVIEW ARENA  ·  '); ribbonTex.needsUpdate = true;
    },
  };
}
function drawRibbon(g, w, h, text) {
  g.fillStyle = '#05060a'; g.fillRect(0, 0, w, h);
  const grd = g.createLinearGradient(0, 0, w, 0); grd.addColorStop(0, '#163f73'); grd.addColorStop(0.5, '#1d5fa8'); grd.addColorStop(1, '#163f73');
  g.fillStyle = grd; g.fillRect(0, h * 0.08, w, h * 0.84);
  g.fillStyle = '#ffffff'; g.font = `800 ${h * 0.62}px "Barlow Condensed", Arial Narrow, sans-serif`; g.textBaseline = 'middle';
  const tw = g.measureText(text).width; for (let x = 0; x < w; x += tw) g.fillText(text, x, h * 0.54);
  // LED dot grid
  g.fillStyle = 'rgba(0,0,0,.25)'; for (let x = 0; x < w; x += 4) g.fillRect(x, 0, 1, h);
}
function drawSheet(g, w, h, sim) {
  g.fillStyle = '#f4f1ea'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#1b1b1b'; g.font = '700 20px Arial'; g.fillText('LINEUPS', 14, 26);
  g.font = '15px Arial';
  sim.players.forEach((p, i) => { const col = p.team, row = sim.players.filter(q => q.team === p.team).indexOf(p); g.fillStyle = col ? '#8b1a22' : '#163f73'; g.fillText(`${p.num} ${p.last} ${p.pos}`, 14 + col * 250, 52 + row * 26); });
}

root.ArenaRenderer = { create, roundedPath, pathAt };
})(typeof window !== 'undefined' ? window : globalThis);
