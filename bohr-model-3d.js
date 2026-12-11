'use strict';

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const OUT_DIR = path.join(__dirname, 'bohr-models-3d');
const IMG_W = 560;
const IMG_H = 560;

const SYMBOLS = [
  'H','He','Li','Be','B','C','N','O','F','Ne',
  'Na','Mg','Al','Si','P','S','Cl','Ar','K','Ca',
  'Sc','Ti','V','Cr','Mn','Fe','Co','Ni','Cu','Zn',
  'Ga','Ge','As','Se','Br','Kr','Rb','Sr','Y','Zr',
  'Nb','Mo','Tc','Ru','Rh','Pd','Ag','Cd','In','Sn',
  'Sb','Te','I','Xe','Cs','Ba','La','Ce','Pr','Nd',
  'Pm','Sm','Eu','Gd','Tb','Dy','Ho','Er','Tm','Yb',
  'Lu','Hf','Ta','W','Re','Os','Ir','Pt','Au','Hg',
  'Tl','Pb','Bi','Po','At','Rn','Fr','Ra','Ac','Th'
];

const SHELLS = [
  [1],
  [2],
  [2,1],
  [2,2],
  [2,3],
  [2,4],
  [2,5],
  [2,6],
  [2,7],
  [2,8],
  [2,8,1],
  [2,8,2],
  [2,8,3],
  [2,8,4],
  [2,8,5],
  [2,8,6],
  [2,8,7],
  [2,8,8],
  [2,8,8,1],
  [2,8,8,2],
  [2,8,9,2],
  [2,8,10,2],
  [2,8,11,2],
  [2,8,13,1],
  [2,8,13,2],
  [2,8,14,2],
  [2,8,15,2],
  [2,8,16,2],
  [2,8,18,1],
  [2,8,18,2],
  [2,8,18,3],
  [2,8,18,4],
  [2,8,18,5],
  [2,8,18,6],
  [2,8,18,7],
  [2,8,18,8],
  [2,8,18,8,1],
  [2,8,18,8,2],
  [2,8,18,9,2],
  [2,8,18,10,2],
  [2,8,18,12,1],
  [2,8,18,13,1],
  [2,8,18,13,2],
  [2,8,18,15,1],
  [2,8,18,16,1],
  [2,8,18,18],
  [2,8,18,18,1],
  [2,8,18,18,2],
  [2,8,18,18,3],
  [2,8,18,18,4],
  [2,8,18,18,5],
  [2,8,18,18,6],
  [2,8,18,18,7],
  [2,8,18,18,8],
  [2,8,18,18,8,1],
  [2,8,18,18,8,2],
  [2,8,18,18,9,2],
  [2,8,18,19,9,2],
  [2,8,18,21,8,2],
  [2,8,18,22,8,2],
  [2,8,18,23,8,2],
  [2,8,18,24,8,2],
  [2,8,18,25,8,2],
  [2,8,18,25,9,2],
  [2,8,18,27,8,2],
  [2,8,18,28,8,2],
  [2,8,18,29,8,2],
  [2,8,18,30,8,2],
  [2,8,18,31,8,2],
  [2,8,18,32,8,2],
  [2,8,18,32,9,2],
  [2,8,18,32,10,2],
  [2,8,18,32,11,2],
  [2,8,18,32,12,2],
  [2,8,18,32,13,2],
  [2,8,18,32,14,2],
  [2,8,18,32,15,2],
  [2,8,18,32,17,1],
  [2,8,18,32,18,1],
  [2,8,18,32,18,2],
  [2,8,18,32,18,3],
  [2,8,18,32,18,4],
  [2,8,18,32,18,5],
  [2,8,18,32,18,6],
  [2,8,18,32,18,7],
  [2,8,18,32,18,8],
  [2,8,18,32,18,8,1],
  [2,8,18,32,18,8,2],
  [2,8,18,32,18,9,2],
  [2,8,18,32,18,10,2]
];

// ---------- math helpers ----------
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function norm3(v) {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}
function cross(a, b) {
  return [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
}
function fibSphere(i, n) {
  const y = 1 - (i + 0.5) * 2 / n;
  const r = Math.sqrt(Math.max(0, 1 - y * y));
  const phi = i * Math.PI * (3 - Math.sqrt(5));
  return [Math.cos(phi) * r, y, Math.sin(phi) * r];
}

// ---------- framebuffer ----------
function createBuffer() {
  const px = new Uint8Array(IMG_W * IMG_H * 4);
  const depth = new Float32Array(IMG_W * IMG_H).fill(1e9);

  // soft background
  const cx = IMG_W / 2, cy = IMG_H / 2;
  for (let y = 0; y < IMG_H; y++) {
    for (let x = 0; x < IMG_W; x++) {
      const d = Math.hypot(x - cx, y - cy) / (IMG_W * 0.62);
      const t = Math.min(1, d);
      const bg = 10 + 26 * (1 - t) * (1 - t);
      const i = (y * IMG_W + x) * 4;
      px[i] = bg * 0.55 | 0;
      px[i+1] = bg * 0.7 | 0;
      px[i+2] = bg * 1.0 | 0;
      px[i+3] = 255;
    }
  }
  return { px, depth, cx, cy };
}

function setPixel(buf, x, y, d, r, g, b, a) {
  if (x < 0 || y < 0 || x >= IMG_W || y >= IMG_H) return;
  const idx = y * IMG_W + x;
  if (d >= buf.depth[idx]) return;
  const i = idx * 4;
  if (a >= 0.999) {
    buf.px[i] = r; buf.px[i+1] = g; buf.px[i+2] = b; buf.px[i+3] = 255;
  } else {
    buf.px[i] = r * a + buf.px[i] * (1 - a);
    buf.px[i+1] = g * a + buf.px[i+1] * (1 - a);
    buf.px[i+2] = b * a + buf.px[i+2] * (1 - a);
    buf.px[i+3] = 255;
  }
  buf.depth[idx] = d;
}

// ---------- camera / projection ----------
class Camera {
  constructor(fovDeg, w, h, dist) {
    this.w = w; this.h = h;
    this.cx = w / 2; this.cy = h / 2;
    this.dist = dist;
    this.focal = (h / 2) / Math.tan(fovDeg * Math.PI / 180 / 2);
  }
  project(p) {
    const zc = p[2] - this.dist; // <= 0 in front
    const denom = -zc;
    if (denom <= 1e-4) return null;
    const sx = this.cx + this.focal * p[0] / denom;
    const sy = this.cy - this.focal * p[1] / denom;
    return { sx, sy, depth: denom };
  }
}

// light in screen frame (x right, y up, z toward viewer)
const LIGHT = norm3([0.55, 0.75, 0.7]);

function drawSphere(buf, cam, center, radius, color, alpha = 1, emissive = 0) {
  const c = cam.project(center);
  if (!c) return;
  const pr = cam.focal * radius / c.depth;
  if (pr < 0.35) return;
  const x0 = Math.max(0, Math.floor(c.sx - pr));
  const x1 = Math.min(IMG_W - 1, Math.ceil(c.sx + pr));
  const y0 = Math.max(0, Math.floor(c.sy - pr));
  const y1 = Math.min(IMG_H - 1, Math.ceil(c.sy + pr));
  const [r0, g0, b0] = color;
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const dx = (x + 0.5 - c.sx) / pr;
      const dy = (y + 0.5 - c.sy) / pr;
      const d2 = dx * dx + dy * dy;
      if (d2 > 1) continue;
      const nz = Math.sqrt(1 - d2);
      const diff = Math.max(0, dx * LIGHT[0] + dy * LIGHT[1] + nz * LIGHT[2]);
      const spec = Math.pow(Math.max(0, diff), 18) * 0.55 * (1 - emissive);
      const amb = emissive > 0 ? 0.85 : 0.30;
      const shade = amb + (1 - amb) * (emissive > 0 ? 0.9 : diff);
      let r = r0 * shade + 255 * spec;
      let g = g0 * shade + 255 * spec;
      let b = b0 * shade + 255 * spec;
      const edge = Math.min(1, (1 - Math.sqrt(d2)) * 6);
      const localAlpha = alpha * edge;
      const dep = c.depth - nz * Math.min(pr, 1.2);
      setPixel(buf, x, y, dep, Math.min(255, r) | 0, Math.min(255, g) | 0, Math.min(255, b) | 0, localAlpha);
    }
  }
}

function drawRing(buf, cam, center, u, v, radius, color, alpha) {
  const N = 200;
  const pts = [];
  for (let i = 0; i <= N; i++) {
    const t = (i / N) * Math.PI * 2;
    const w = [
      center[0] + radius * (Math.cos(t) * u[0] + Math.sin(t) * v[0]),
      center[1] + radius * (Math.cos(t) * u[1] + Math.sin(t) * v[1]),
      center[2] + radius * (Math.cos(t) * u[2] + Math.sin(t) * v[2])
    ];
    const p = cam.project(w);
    pts.push(p);
  }
  const [r0, g0, b0] = color;
  for (let i = 0; i < N; i++) {
    const a = pts[i], b = pts[i + 1];
    if (!a || !b) continue;
    drawLine(buf, a, b, r0, g0, b0, alpha);
  }
}

function drawLine(buf, a, b, r0, g0, b0, alpha) {
  const dx = b.sx - a.sx, dy = b.sy - a.sy;
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy)));
  const soft = 1.15;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const sx = a.sx + dx * t;
    const sy = a.sy + dy * t;
    const dep = a.depth + (b.depth - a.depth) * t;
    for (let oy = -1; oy <= 1; oy++) {
      for (let ox = -1; ox <= 1; ox++) {
        const wgt = 1 - Math.hypot(ox, oy) / soft;
        if (wgt <= 0) continue;
        setPixel(buf, Math.round(sx) + ox, Math.round(sy) + oy, dep, r0, g0, b0, alpha * wgt);
      }
    }
  }
}

// ---------- build atom primitives ----------
function buildAtom(Z, shells) {
  const rand = mulberry32(1337 + Z * 7919);
  const nShells = shells.length;

  // unscaled orbital radii: inner orbit at R0, spaced by `step`
  const R0 = 1.0;
  const step = 0.82;
  const outerUnscaled = R0 + (nShells - 1) * step;
  const maxR = outerUnscaled;
  const scale = 6.2 / maxR;

  const protons = Z;
  let neutrons = Math.round(Z * (0.7 + 0.01 * Z));
  if (Z === 1) neutrons = 0;
  const A = protons + neutrons;

  // nucleus radius (unscaled)
  const nucR = Math.min(0.52, 0.14 * Math.cbrt(A));
  const nucleonR = Math.max(0.05, nucR * 1.2 / Math.cbrt(A));

  const spheres = [];
  const rings = [];

  // nucleons packed in sphere (protons first, then neutrons)
  const total = A;
  const order = [];
  for (let i = 0; i < total; i++) order.push(i);
  const dirs = [];
  for (let i = 0; i < total; i++) dirs.push(fibSphere(i, total));
  for (let i = total - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  for (let k = 0; k < total; k++) {
    const isProton = k < protons;
    const rr = nucR * Math.cbrt((k + 0.5) / total) * 0.92;
    const d = dirs[order[k]];
    const c = [d[0] * rr, d[1] * rr, d[2] * rr];
    spheres.push({
      center: [c[0] * scale, c[1] * scale, c[2] * scale],
      radius: nucleonR * scale,
      color: isProton ? [225, 70, 62] : [150, 156, 168],
      alpha: 1,
      emissive: 0.25
    });
  }

  // shells
  for (let s = 0; s < nShells; s++) {
    const count = shells[s];
    const worldR = (R0 + s * step) * scale;
    const tilt = 0.30 + s * 0.11;
    const az = s * 2.39996323;
    const normal = norm3([
      Math.sin(tilt) * Math.cos(az),
      Math.sin(tilt) * Math.sin(az),
      Math.cos(tilt)
    ]);
    let u = cross(normal, Math.abs(normal[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]);
    u = norm3(u);
    const v = norm3(cross(normal, u));

    const ringColor = [150, 190, 235];
    rings.push({ u, v, radius: worldR, color: ringColor, alpha: 0.8 });

    const eR = Math.max(0.09, 0.13 * scale);
    const phase = s * 0.7 + Z * 0.11;
    for (let e = 0; e < count; e++) {
      const t = phase + (e / count) * Math.PI * 2;
      const pos = [
        worldR * (Math.cos(t) * u[0] + Math.sin(t) * v[0]),
        worldR * (Math.cos(t) * u[1] + Math.sin(t) * v[1]),
        worldR * (Math.cos(t) * u[2] + Math.sin(t) * v[2])
      ];
      spheres.push({
        center: pos, radius: eR,
        color: [70, 140, 255], alpha: 1, emissive: 0.12
      });
    }
  }

  return { spheres, rings, maxWorldR: outerUnscaled * scale, nucR: nucR * scale };
}

function renderAtom(Z) {
  const shells = SHELLS[Z - 1];
  const atom = buildAtom(Z, shells);
  const buf = createBuffer();
  const cam = new Camera(42, IMG_W, IMG_H, 24);

  // fit distance so outer ring ~0.42 of image
  const focal = cam.focal;
  const targetPx = IMG_H * 0.405;
  cam.dist = (atom.maxWorldR * focal) / targetPx;

  // rings: draw far part first is handled by depth buffer via painter sort
  const prims = [];
  for (const ring of atom.rings) {
    prims.push({
      type: 'ring', ring, minDepth: -Infinity // filled after projection approx
    });
  }
  for (const sp of atom.spheres) {
    const p = cam.project(sp.center);
    if (!p) continue;
    prims.push({ type: 'sphere', sp, depth: p.depth });
  }
  // draw rings first (they have large depth range); paint far-to-near by depth buffer anyway
  for (const pr of prims) {
    if (pr.type === 'ring') {
      drawRing(buf, cam, [0, 0, 0], pr.ring.u, pr.ring.v, pr.ring.radius, pr.ring.color, pr.ring.alpha);
    }
  }
  prims.sort((a, b) => (b.depth || 0) - (a.depth || 0));
  for (const pr of prims) {
    if (pr.type === 'sphere') {
      drawSphere(buf, cam, pr.sp.center, pr.sp.radius, pr.sp.color, pr.sp.alpha, pr.sp.emissive);
    }
  }
  return buf;
}

// ---------- PNG ----------
function crc32(buf) {
  let c = ~0;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xEDB88320 & -(c & 1));
  }
  return (~c) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const t = Buffer.from(type, 'ascii');
  const body = Buffer.concat([t, data]);
  const c = Buffer.alloc(4);
  c.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, c]);
}
function encodePNG(px, w, h) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0;
    px.copy ? raw.set(px.subarray(y * w * 4, (y + 1) * w * 4), y * (w * 4 + 1) + 1)
            : raw.set(px.subarray(y * w * 4, (y + 1) * w * 4), y * (w * 4 + 1) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const idat = zlib.deflateSync(raw, { level: 9 });
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))]);
}

// ---------- main ----------
function main() {
  if (!fs.existsSync(OUT_DIR)) fs.mkdirSync(OUT_DIR, { recursive: true });
  const args = process.argv.slice(2);
  let from = 1, to = SYMBOLS.length;
  if (args[0] === '--only' && args[1]) {
    from = to = parseInt(args[1], 10);
  } else if (args[0] === '--range' && args[1] && args[2]) {
    from = parseInt(args[1], 10); to = parseInt(args[2], 10);
  }

  for (let Z = from; Z <= to; Z++) {
    if (Z < 1 || Z > SYMBOLS.length) continue;
    const buf = renderAtom(Z);
    const png = encodePNG(Buffer.from(buf.px.buffer, buf.px.byteOffset, buf.px.byteLength), IMG_W, IMG_H);
    const name = `bohr-${String(Z).padStart(2, '0')}-${SYMBOLS[Z - 1]}.png`;
    fs.writeFileSync(path.join(OUT_DIR, name), png);
    process.stdout.write(`rendered ${name}\n`);
  }
  console.log(`Done. Output: ${OUT_DIR}`);
}

main();
