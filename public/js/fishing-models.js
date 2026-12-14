// Model 3D kotak-kotak untuk setiap tangkapan game memancing. Semua dibentuk dari kode, tanpa file aset.
// Ikan menghadap sumbu +X, ukurannya diseragamkan supaya panjang terbesarnya 2 satuan.
import * as THREE from '/vendor/three/three.module.js';

const unit = new THREE.BoxGeometry(1, 1, 1);
const cylinder = new THREE.CylinderGeometry(0.5, 0.5, 1, 20);
const materials = new Map();
function mat(color, glow = 0) {
  const id = color + glow;
  if (!materials.has(id)) materials.set(id, new THREE.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: glow }));
  return materials.get(id);
}
function box(parent, sx, sy, sz, color, x = 0, y = 0, z = 0, glow = 0) {
  const m = new THREE.Mesh(unit, mat(color, glow));
  m.scale.set(sx, sy, sz);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
const both = (fn) => { fn(1); fn(-1); };

function eyes(g, x, y, z, size = 0.14) {
  both(s => {
    box(g, size, size, 0.04, '#ffffff', x, y, s * z);
    box(g, size * 0.55, size * 0.55, 0.05, '#0b1020', x + size * 0.15, y, s * (z + 0.012));
  });
}

// Ekor dibuat sebagai grup tersendiri agar bisa dikibaskan
function tail(g, x, h, color, type = 'fork') {
  const t = new THREE.Group();
  t.position.x = x;
  box(t, 0.2, h * 0.36, 0.09, color, -0.08, 0, 0);
  if (type === 'round') {
    box(t, 0.22, h * 0.85, 0.07, color, -0.27, 0, 0);
    box(t, 0.12, h * 0.55, 0.07, color, -0.43, 0, 0);
  } else if (type === 'crescent') {
    both(s => { box(t, 0.18, h * 0.42, 0.08, color, -0.22, s * h * 0.34, 0); box(t, 0.14, h * 0.34, 0.07, color, -0.36, s * h * 0.62, 0); box(t, 0.1, h * 0.2, 0.06, color, -0.46, s * h * 0.84, 0); });
  } else if (type === 'flowy') {
    both(s => { box(t, 0.26, h * 0.42, 0.06, color, -0.28, s * h * 0.26, 0); box(t, 0.26, h * 0.3, 0.05, color, -0.5, s * h * 0.45, 0); });
    box(t, 0.2, h * 0.3, 0.05, color, -0.28, 0, 0);
  } else {
    both(s => { box(t, 0.2, h * 0.34, 0.07, color, -0.24, s * h * 0.26, 0); box(t, 0.18, h * 0.24, 0.06, color, -0.4, s * h * 0.47, 0); });
  }
  g.add(t);
  g.userData.tail = t;
}

// Badan bersegmen dari kepala (+X) ke ekor, tiga lapis warna: punggung, sisi, perut
function body(g, { len, h, w, top, side, belly, shape = [0.55, 0.82, 0.98, 1, 0.9, 0.72, 0.5, 0.32] }) {
  const n = shape.length, step = len / n;
  const parts = shape.map((k, i) => {
    const x = len / 2 - step * (i + 0.5), sh = h * k, sw = w * (0.45 + k * 0.55);
    box(g, step * 1.02, sh * 0.34, sw * 0.9, top, x, sh * 0.33, 0);
    box(g, step * 1.02, sh * 0.34, sw, side, x, 0, 0);
    box(g, step * 1.02, sh * 0.34, sw * 0.88, belly, x, -sh * 0.33, 0);
    return { x, h: sh, w: sw, step };
  });
  return parts;
}

// Tempel bercak/garis di kedua sisi pada segmen ke-i; v = posisi tegak (-0.5..0.5)
function mark(g, part, v, sx, sy, color, dx = 0, glow = 0) {
  both(s => box(g, sx, sy, 0.025, color, part.x + dx, part.h * v, s * (part.w / 2 + 0.012), glow));
}

function fins(g, parts, color, { dorsal = [2, 5], height = 0.22, spiky = false, anal = true, pectoral = true } = {}) {
  for (let i = dorsal[0]; i <= dorsal[1]; i++) {
    const p = parts[i], k = spiky && i % 2 ? 0.55 : 1;
    box(g, p.step * (spiky ? 0.6 : 1.02), height * k, 0.06, color, p.x, p.h / 2 + height * k / 2, 0);
  }
  if (anal) for (const i of [parts.length - 3, parts.length - 2]) box(g, parts[i].step, 0.14, 0.05, color, parts[i].x, -parts[i].h / 2 - 0.06, 0);
  if (pectoral) both(s => {
    const f = box(g, 0.28, 0.14, 0.05, color, parts[2].x - 0.05, -parts[2].h * 0.16, s * (parts[2].w / 2 + 0.07));
    f.rotation.y = s * 0.5;
    f.rotation.z = -0.35;
  });
}

function whiskers(g, x, y, z, length, color, pairs = 2) {
  both(s => {
    for (let i = 0; i < pairs; i++) {
      const b = box(g, length, 0.03, 0.03, color, x + length * 0.2, y - i * 0.09, s * (z + i * 0.03));
      b.rotation.y = -s * (0.5 + i * 0.25);
      b.rotation.z = -0.15 - i * 0.25;
    }
  });
}

const mouth = (g, parts, color = '#3b1414', y = -0.1) => box(g, 0.05, 0.05, parts[0].w * 0.8, color, parts[0].x + parts[0].step / 2, parts[0].h * y, 0);

/* ---------- Setiap tangkapan ---------- */
const BUILDERS = {
  sandal(g) {
    // Alas karet berbentuk tapak kaki: tumit bulat, ujung lebih lebar
    const widths = [0.34, 0.48, 0.56, 0.6, 0.6, 0.58, 0.56, 0.56, 0.58, 0.6, 0.64, 0.68, 0.7, 0.72, 0.72, 0.7, 0.66, 0.6, 0.5, 0.34];
    widths.forEach((w, i) => {
      const x = -0.82 + i * 0.085;
      box(g, 0.087, 0.1, w, '#1d4ed8', x, -0.05, 0);
      box(g, 0.087, 0.08, w - 0.02, '#f8fafc', x, 0.04, 0);
    });
    // Tali V: batang lurus dari sela jempol ke sisi kiri dan kanan
    const bar = (from, to) => {
      const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to);
      const m = box(g, a.distanceTo(b), 0.07, 0.1, '#e11d48');
      m.position.copy(a).add(b).multiplyScalar(0.5);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), b.sub(a).normalize());
    };
    both(side => {
      bar([0.42, 0.26, 0], [0.16, 0.25, side * 0.19]);
      bar([0.16, 0.25, side * 0.19], [-0.14, 0.08, side * 0.29]);
    });
    box(g, 0.12, 0.2, 0.12, '#e11d48', 0.42, 0.17, 0);
    g.rotation.set(1.15, 0.35, 0.3, 'YXZ'); // tampak dari atas, sedikit serong
  },
  kaleng(g) {
    const c = (sx, sy, color, y) => { const m = new THREE.Mesh(cylinder, mat(color)); m.scale.set(sx, sy, sx); m.position.y = y; g.add(m); };
    c(0.78, 1.15, '#cbd5e1', 0); c(0.8, 0.55, '#dc2626', 0); c(0.82, 0.12, '#f8fafc', 0.05); c(0.7, 0.08, '#94a3b8', 0.6); c(0.7, 0.08, '#94a3b8', -0.6);
    box(g, 0.24, 0.05, 0.14, '#64748b', 0.1, 0.66, 0);
    box(g, 0.2, 0.26, 0.05, '#78350f', -0.18, -0.34, 0.4);
    g.rotation.z = -0.25;
  },
  sepatu(g) {
    // Batang sepatu agak miring, ujung kaki membulat bertingkat, sol tebal bertumit
    for (let i = 0; i < 5; i++) box(g, 0.6 - i * 0.012, 0.2, 0.56, '#9a5b2c', -0.42 - i * 0.025, -0.16 + i * 0.19, 0);
    box(g, 0.66, 0.15, 0.62, '#d9a566', -0.53, 0.82, 0);
    box(g, 0.44, 0.04, 0.42, '#3b2008', -0.53, 0.91, 0);
    box(g, 0.7, 0.34, 0.58, '#9a5b2c', -0.36, -0.42, 0);
    box(g, 0.36, 0.3, 0.57, '#9a5b2c', 0.14, -0.44, 0);
    box(g, 0.26, 0.26, 0.55, '#b06d36', 0.44, -0.46, 0);
    box(g, 0.14, 0.18, 0.48, '#b06d36', 0.63, -0.5, 0);
    box(g, 1.46, 0.11, 0.66, '#f1e3c6', 0.0, -0.64, 0);
    box(g, 0.44, 0.13, 0.64, '#4a2c12', -0.5, -0.75, 0);
    box(g, 0.66, 0.09, 0.64, '#4a2c12', 0.38, -0.73, 0);
    both(z => {
      for (let i = 0; i < 4; i++) {
        const y = 0.56 - i * 0.2;
        const a = box(g, 0.26, 0.04, 0.02, '#fde68a', -0.3 + i * 0.022, y, z * 0.29);
        a.rotation.z = i % 2 ? 0.42 : -0.42;
        box(g, 0.06, 0.06, 0.03, '#e5e7eb', -0.17 + i * 0.022, y - 0.04, z * 0.29);
      }
      box(g, 0.02, 0.3, 0.015, '#6b3a17', 0.28, -0.42, z * 0.292);
    });
  },
  teri(g) {
    const p = body(g, { len: 1.7, h: 0.3, w: 0.2, top: '#64748b', side: '#e2e8f0', belly: '#f8fafc' });
    p.slice(1).forEach(s => mark(g, s, 0.04, s.step, 0.05, '#38bdf8', 0, 0.35));
    tail(g, -0.85, 0.34, '#94a3b8');
    fins(g, p, '#94a3b8', { dorsal: [3, 4], height: 0.1 });
    eyes(g, p[0].x, 0.03, p[0].w / 2, 0.15);
    mouth(g, p);
  },
  mujair(g) {
    const p = body(g, { len: 1.5, h: 0.72, w: 0.34, top: '#3f4a3c', side: '#65705c', belly: '#a8ae98' });
    for (const i of [2, 4, 6]) mark(g, p[i], 0.04, 0.07, p[i].h * 0.72, '#323a2e');
    tail(g, -0.75, 0.6, '#3f4a3c', 'round');
    fins(g, p, '#4b5743', { dorsal: [1, 5], height: 0.22, spiky: true });
    eyes(g, p[1].x + 0.06, 0.08, p[1].w / 2, 0.14);
    mouth(g, p);
  },
  nila(g) {
    const p = body(g, { len: 1.5, h: 0.8, w: 0.32, top: '#64748b', side: '#b6c2d1', belly: '#fda4af' });
    for (const i of [2, 3, 4, 5, 6]) mark(g, p[i], 0.1, 0.055, p[i].h * 0.66, '#475569');
    tail(g, -0.75, 0.62, '#f97316', 'round');
    for (const x of [-1.02, -1.14]) box(g.userData.tail, 0.04, 0.44, 0.1, '#475569', x + 0.75, 0, 0);
    fins(g, p, '#fb923c', { dorsal: [1, 5], height: 0.2, spiky: true });
    eyes(g, p[1].x + 0.06, 0.1, p[1].w / 2, 0.15);
    mouth(g, p, '#9f1239');
  },
  lele(g) {
    const p = body(g, { len: 1.6, h: 0.6, w: 0.56, top: '#4c4f66', side: '#71748c', belly: '#ede9e3', shape: [0.72, 0.96, 1, 0.9, 0.78, 0.64, 0.5, 0.4] });
    box(g, 0.28, 0.26, 0.76, '#5b5e75', p[0].x + 0.05, 0.02, 0);
    tail(g, -0.8, 0.56, '#3a3c50', 'round');
    fins(g, p, '#3a3c50', { dorsal: [3, 7], height: 0.16 });
    eyes(g, p[0].x + 0.06, 0.17, 0.385, 0.13);
    mouth(g, p, '#1c1917', -0.14);
    box(g, 0.05, 0.06, 0.6, '#f9a8a8', p[0].x + 0.2, -0.08, 0);
    whiskers(g, p[0].x + 0.12, -0.02, 0.37, 0.66, '#e7e5e4', 3);
  },
  sepat(g) {
    const p = body(g, { len: 1.3, h: 0.78, w: 0.2, top: '#6b6f3f', side: '#a8a66a', belly: '#d8d3a4' });
    for (const i of [1, 3, 5]) mark(g, p[i], 0.02, 0.13, 0.13, '#2b2d16');
    tail(g, -0.65, 0.5, '#84864a');
    fins(g, p, '#84864a', { dorsal: [3, 4], height: 0.24 });
    both(s => { const th = box(g, 0.03, 0.8, 0.03, '#f59e0b', p[2].x - 0.12, -0.66, s * 0.06); th.rotation.z = -0.35; });
    eyes(g, p[1].x + 0.05, 0.12, p[1].w / 2, 0.12);
    mouth(g, p, '#3f3f1a', 0.02);
  },
  bandeng(g) {
    const p = body(g, { len: 1.85, h: 0.52, w: 0.3, top: '#475569', side: '#e8eef5', belly: '#ffffff' });
    p.slice(1, 7).forEach(s => mark(g, s, 0.2, s.step, 0.035, '#94a3b8'));
    tail(g, -0.92, 0.86, '#64748b');
    fins(g, p, '#94a3b8', { dorsal: [3, 4], height: 0.24 });
    eyes(g, p[0].x, 0.06, p[0].w / 2 + 0.01, 0.16);
    mouth(g, p);
  },
  gurame(g) {
    const p = body(g, { len: 1.45, h: 1.02, w: 0.3, top: '#92400e', side: '#d97706', belly: '#fcd34d', shape: [0.62, 0.86, 1, 1, 0.9, 0.74, 0.52, 0.32] });
    box(g, 0.3, 0.2, 0.26, '#92400e', p[1].x + 0.04, p[1].h / 2, 0);
    box(g, 0.14, 0.14, 0.3, '#f9a8d4', p[0].x + 0.12, -0.13, 0);
    for (const i of [2, 3, 4, 5]) for (const v of [-0.14, 0.14]) mark(g, p[i], v + (i % 2) * 0.06, 0.09, 0.09, '#b45309');
    tail(g, -0.72, 0.66, '#b45309', 'round');
    fins(g, p, '#92400e', { dorsal: [3, 6], height: 0.18 });
    both(s => { const th = box(g, 0.03, 0.7, 0.03, '#fcd34d', p[2].x - 0.1, -0.76, s * 0.07); th.rotation.z = -0.4; });
    eyes(g, p[1].x + 0.02, 0.12, p[1].w / 2, 0.14);
  },
  patin(g) {
    const p = body(g, { len: 1.6, h: 0.74, w: 0.4, top: '#3f6f9f', side: '#a9c4de', belly: '#f8fafc', shape: [0.6, 0.88, 1, 0.92, 0.76, 0.58, 0.42, 0.28] });
    p.slice(1, 6).forEach(q => mark(g, q, 0.12, q.step, 0.045, '#6d9bc7'));
    tail(g, -0.8, 0.9, '#5b8bb8');
    box(g, 0.24, 0.28, 0.07, '#5b8bb8', p[2].x, p[2].h / 2 + 0.14, 0);
    box(g, 0.13, 0.22, 0.06, '#5b8bb8', p[2].x - 0.06, p[2].h / 2 + 0.38, 0);
    fins(g, p, '#5b8bb8', { dorsal: [6, 6], height: 0.08 });
    eyes(g, p[0].x - 0.02, 0, p[0].w / 2 + 0.02, 0.17);
    mouth(g, p, '#1e3a5f', -0.22);
    whiskers(g, p[0].x + 0.09, -0.1, 0.18, 0.42, '#dbeafe', 2);
  },
  mas(g) {
    const p = body(g, { len: 1.5, h: 0.76, w: 0.38, top: '#ea580c', side: '#fbbf24', belly: '#fef3c7' });
    for (let i = 2; i <= 6; i++) for (const v of [-0.12, 0.06, 0.24]) mark(g, p[i], v + (i % 2) * 0.07, 0.11, 0.08, '#f59e0b', 0, 0.2);
    tail(g, -0.75, 0.72, '#fb923c', 'flowy');
    fins(g, p, '#f97316', { dorsal: [2, 5], height: 0.2 });
    eyes(g, p[1].x + 0.06, 0.1, p[1].w / 2, 0.15);
    mouth(g, p, '#9a3412');
    whiskers(g, p[0].x + 0.08, -0.12, 0.12, 0.24, '#c2410c', 1);
  },
  kembung(g) {
    const p = body(g, { len: 1.7, h: 0.48, w: 0.28, top: '#0369a1', side: '#7dd3fc', belly: '#f8fafc' });
    for (let i = 1; i <= 6; i++) { const s = mark; s(g, p[i], 0.36, 0.05, p[i].h * 0.2, '#082f49'); }
    p.slice(1, 7).forEach(s => mark(g, s, 0.08, s.step, 0.035, '#fde047', 0, 0.25));
    tail(g, -0.85, 0.66, '#eab308');
    fins(g, p, '#0369a1', { dorsal: [2, 3], height: 0.18 });
    for (const i of [5, 6]) both(s => box(g, 0.08, 0.08, 0.05, '#fde047', p[i].x, s * (p[i].h / 2 + 0.03), 0));
    eyes(g, p[0].x, 0.05, p[0].w / 2 + 0.01, 0.14);
    mouth(g, p);
  },
  gabus(g) {
    const p = body(g, { len: 1.65, h: 0.56, w: 0.48, top: '#4f6b1c', side: '#8a9c3f', belly: '#f3edb8', shape: [0.7, 0.94, 1, 0.98, 0.94, 0.84, 0.68, 0.5] });
    for (const i of [1, 3, 5, 7]) mark(g, p[i], 0.05, 0.17, p[i].h * 0.36, '#2c3d0c');
    for (const i of [2, 4, 6]) mark(g, p[i], -0.17, 0.11, 0.09, '#2c3d0c');
    tail(g, -0.82, 0.62, '#6b7f28', 'round');
    fins(g, p, '#6b7f28', { dorsal: [2, 7], height: 0.19 });
    eyes(g, p[0].x + 0.02, 0.12, p[0].w / 2 + 0.01, 0.15);
    box(g, 0.4, 0.035, p[0].w + 0.03, '#2a1c0c', p[0].x + 0.01, -0.09, 0);
    box(g, 0.14, 0.11, p[0].w * 0.86, '#f3edb8', p[0].x + 0.14, -0.16, 0);
  },
  kakap(g) {
    const p = body(g, { len: 1.6, h: 0.82, w: 0.38, top: '#991b1b', side: '#ef4444', belly: '#fecaca', shape: [0.5, 0.82, 1, 1, 0.86, 0.68, 0.46, 0.3] });
    box(g, 0.18, 0.12, 0.26, '#fca5a5', p[0].x + 0.1, -0.14, 0);
    for (let i = 2; i <= 5; i++) mark(g, p[i], 0.12 - (i % 2) * 0.12, 0.08, 0.06, '#f87171');
    tail(g, -0.8, 0.66, '#b91c1c', 'round');
    fins(g, p, '#dc2626', { dorsal: [1, 5], height: 0.26, spiky: true });
    eyes(g, p[1].x + 0.06, 0.12, p[1].w / 2, 0.19);
    mouth(g, p, '#450a0a', -0.05);
  },
  kerapu(g) {
    const p = body(g, { len: 1.6, h: 0.82, w: 0.46, top: '#5b3410', side: '#a16207', belly: '#d6b26e', shape: [0.7, 0.9, 1, 0.98, 0.86, 0.68, 0.5, 0.34] });
    [[1, .2], [2, -.1], [2, .25], [3, .05], [3, -.26], [4, .22], [4, -.12], [5, .04], [6, -.1]].forEach(([i, v], n) => mark(g, p[i], v, 0.09, 0.09, n % 2 ? '#fde9b0' : '#3f2206'));
    box(g, 0.2, 0.12, p[0].w * 0.9, '#7c4a0e', p[0].x + 0.1, -0.2, 0);
    box(g, 0.12, 0.05, p[0].w * 0.82, '#3b1414', p[0].x + 0.12, -0.12, 0);
    tail(g, -0.8, 0.64, '#713f12', 'round');
    fins(g, p, '#713f12', { dorsal: [1, 5], height: 0.2, spiky: true });
    eyes(g, p[1].x + 0.04, 0.18, p[1].w / 2, 0.14);
  },
  buntal(g) {
    const p = body(g, { len: 1.25, h: 1.15, w: 1, top: '#a16207', side: '#facc15', belly: '#fefce8', shape: [0.66, 0.92, 1, 1, 0.82, 0.5] });
    for (let i = 1; i <= 4; i++) {
      both(s => box(g, 0.07, 0.18, 0.07, '#713f12', p[i].x, s * (p[i].h / 2 + 0.08), 0));
      both(s => { box(g, 0.07, 0.07, 0.18, '#713f12', p[i].x, p[i].h * 0.22, s * (p[i].w / 2 + 0.07)); box(g, 0.07, 0.07, 0.18, '#713f12', p[i].x - 0.08, -p[i].h * 0.22, s * (p[i].w / 2 + 0.07)); });
    }
    mark(g, p[2], 0.04, 0.14, 0.14, '#713f12');
    tail(g, -0.64, 0.5, '#ca8a04', 'round');
    fins(g, p, '#eab308', { dorsal: [4, 4], height: 0.14, anal: false });
    eyes(g, p[1].x + 0.04, 0.2, p[1].w / 2, 0.26);
    box(g, 0.14, 0.18, 0.24, '#f97316', p[0].x + 0.13, -0.08, 0);
  },
  tuna(g) {
    const p = body(g, { len: 1.85, h: 0.76, w: 0.5, top: '#172554', side: '#3b6fd4', belly: '#dbe4ee', shape: [0.45, 0.78, 0.98, 1, 0.86, 0.62, 0.36, 0.18] });
    p.slice(1, 6).forEach(s => mark(g, s, -0.03, s.step, 0.04, '#93c5fd', 0, 0.25));
    tail(g, -0.92, 0.8, '#1e3a8a', 'crescent');
    fins(g, p, '#1e3a8a', { dorsal: [2, 3], height: 0.24, anal: false });
    box(g, 0.1, 0.26, 0.06, '#facc15', p[4].x, p[4].h / 2 + 0.1, 0);
    box(g, 0.1, 0.24, 0.05, '#facc15', p[4].x, -p[4].h / 2 - 0.09, 0);
    for (const i of [5, 6, 7]) both(s => box(g, 0.08, 0.09, 0.05, '#facc15', p[i].x, s * (p[i].h / 2 + 0.04), 0, 0.3));
    eyes(g, p[1].x + 0.08, 0.06, p[1].w / 2, 0.15);
    mouth(g, p);
  },
  pari(g) {
    // Sayap segitiga melengkung: tiap irisan punya tepi depan dan belakang sendiri
    const n = 13;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const front = 0.62 - Math.pow(t, 1.35) * 0.98;
      const back = -0.52 + Math.sin(t * Math.PI) * 0.17;
      const chord = Math.max(0.09, front - back);
      const thick = 0.24 * (1 - t) + 0.04, lift = Math.pow(t, 2) * 0.34;
      for (const side of i ? [1, -1] : [1]) {
        const z = side * t * 1.45;
        box(g, chord, thick, 0.13, '#2b4a78', back + chord / 2, lift, z);
        box(g, chord * 0.86, 0.03, 0.12, '#f1f5f9', back + chord / 2, lift - thick / 2 - 0.012, z);
        box(g, 0.07, thick * 0.7, 0.132, '#5d86bd', back + chord - 0.035, lift + 0.012, z);
      }
    }
    both(side => {
      box(g, 0.3, 0.1, 0.11, '#2b4a78', 0.74, 0, side * 0.24);
      box(g, 0.13, 0.08, 0.08, '#5d86bd', 0.92, -0.04, side * 0.18);
      box(g, 0.14, 0.12, 0.08, '#ffffff', 0.5, 0.11, side * 0.29);
      box(g, 0.08, 0.13, 0.085, '#0b1020', 0.54, 0.115, side * 0.3);
      box(g, 0.24, 0.02, 0.2, '#e2e8f0', 0.12, 0.13, side * 0.3);
      box(g, 0.1, 0.022, 0.1, '#e2e8f0', -0.14, 0.115, side * 0.52);
    });
    box(g, 0.05, 0.07, 0.34, '#0b1020', 0.63, -0.02, 0);
    const tl = new THREE.Group();
    tl.position.x = -0.5;
    box(tl, 0.34, 0.09, 0.09, '#2b4a78', -0.17, 0, 0);
    box(tl, 0.4, 0.055, 0.055, '#2b4a78', -0.53, 0, 0);
    box(tl, 0.36, 0.035, 0.035, '#5d86bd', -0.89, 0, 0);
    g.add(tl);
    g.userData.tail = tl;
    g.rotation.x = 0.8; // dilihat dari atas-depan supaya bentang sayapnya terlihat
  },
  arwana(g) {
    const p = body(g, { len: 1.85, h: 0.68, w: 0.28, top: '#9f1239', side: '#e11d48', belly: '#fb7185', shape: [0.6, 0.82, 0.96, 1, 0.94, 0.84, 0.7, 0.52] });
    // Sisik besar rapi: satu garis emas di tepi belakang dan bawah tiap sisik
    for (let i = 1; i <= 6; i++) {
      const q = p[i];
      for (const v of [0.14, -0.14]) {
        mark(g, q, v, 0.035, q.h * 0.24, '#fcd34d', -q.step * 0.36, 0.35);
        mark(g, q, v - 0.12, q.step * 0.74, 0.028, '#fcd34d', 0, 0.35);
      }
    }
    tail(g, -0.92, 0.66, '#be123c', 'round');
    fins(g, p, '#be123c', { dorsal: [5, 7], height: 0.2, anal: false, pectoral: false });
    for (let i = 4; i <= 7; i++) box(g, p[i].step, 0.22, 0.05, '#be123c', p[i].x, -p[i].h / 2 - 0.1, 0);
    both(side => { const f = box(g, 0.46, 0.08, 0.05, '#fcd34d', p[2].x - 0.14, -0.3, side * (p[2].w / 2 + 0.06)); f.rotation.z = 0.5; });
    const jaw = box(g, 0.28, 0.11, 0.22, '#fb7185', p[0].x + 0.12, 0.02, 0);
    jaw.rotation.z = 0.55;
    whiskers(g, p[0].x + 0.22, 0.22, 0.06, 0.28, '#fde68a', 1);
    eyes(g, p[0].x - 0.01, 0.1, p[0].w / 2 + 0.01, 0.18);
  },
  marlin(g) {
    const p = body(g, { len: 1.75, h: 0.52, w: 0.32, top: '#172554', side: '#2563eb', belly: '#e0f2fe', shape: [0.55, 0.85, 1, 0.94, 0.78, 0.56, 0.36, 0.2] });
    box(g, 0.34, 0.11, 0.12, '#1e3a8a', 1.02, 0.02, 0);
    box(g, 0.56, 0.055, 0.06, '#1e3a8a', 1.45, 0.02, 0);
    [0.62, 0.55, 0.42, 0.3, 0.2].forEach((height, i) => box(g, p[i + 1].step * 0.96, height, 0.05, i % 2 ? '#1d4ed8' : '#3b82f6', p[i + 1].x, p[i + 1].h / 2 + height / 2 - 0.02, 0, 0.15));
    for (const i of [2, 3, 4, 5]) mark(g, p[i], 0.06, 0.05, p[i].h * 0.6, '#93c5fd', 0, 0.3);
    tail(g, -0.87, 0.9, '#1e3a8a', 'crescent');
    fins(g, p, '#1e40af', { dorsal: [6, 6], height: 0.06 });
    eyes(g, p[0].x, 0.04, p[0].w / 2 + 0.01, 0.13);
  },
  hiu(g) {
    const p = body(g, { len: 2, h: 0.66, w: 0.5, top: '#475569', side: '#7c8da3', belly: '#f1f5f9', shape: [0.5, 0.8, 0.98, 1, 0.86, 0.64, 0.42, 0.24] });
    box(g, 0.34, 0.3, 0.07, '#475569', p[3].x, p[3].h / 2 + 0.15, 0);
    box(g, 0.22, 0.22, 0.06, '#475569', p[3].x - 0.1, p[3].h / 2 + 0.4, 0);
    box(g, 0.12, 0.14, 0.05, '#475569', p[3].x - 0.19, p[3].h / 2 + 0.56, 0);
    both(s => { const f = box(g, 0.34, 0.09, 0.42, '#64748b', p[2].x - 0.1, -0.25, s * 0.38); f.rotation.x = s * 0.5; f.rotation.y = s * 0.3; });
    for (let i = 0; i < 3; i++) mark(g, p[2], -0.02, 0.03, 0.22, '#334155', 0.06 - i * 0.08);
    tail(g, -1, 0.9, '#475569', 'crescent');
    box(g, 0.34, 0.11, p[0].w * 0.9, '#7f1d1d', p[0].x - 0.02, -0.19, 0);
    for (let i = 0; i < 4; i++) both(s => { box(g, 0.045, 0.075, 0.03, '#ffffff', p[0].x + 0.11 - i * 0.08, -0.16, s * (p[0].w * 0.45 + 0.012)); });
    eyes(g, p[0].x - 0.02, 0.06, p[0].w / 2 + 0.01, 0.11);
  },
  arapaima(g) {
    const p = body(g, { len: 2.2, h: 0.62, w: 0.44, top: '#14321f', side: '#3f6b4a', belly: '#b7c4a2', shape: [0.55, 0.76, 0.92, 1, 1, 0.94, 0.8, 0.56] });
    for (let i = 3; i <= 7; i++) for (const v of [-0.18, 0.12]) mark(g, p[i], v + (i % 2) * 0.07, 0.17, 0.13, i < 5 ? '#b45309' : '#dc2626', 0, 0.2);
    box(g, 0.2, 0.1, p[0].w * 0.9, '#2f4f38', p[0].x + 0.12, -0.08, 0);
    tail(g, -1.1, 0.54, '#dc2626', 'round');
    fins(g, p, '#991b1b', { dorsal: [5, 7], height: 0.16 });
    eyes(g, p[0].x + 0.02, 0.08, p[0].w / 2 + 0.01, 0.1);
  },
  naga(g) {
    // Tubuh meliuk tinggi dengan kepala terangkat supaya terlihat besar dan megah
    const n = 17;
    const at = (i) => ({ x: 0.62 - i * 0.11, y: Math.sin(i * 0.52 + 0.9) * 0.46 + (i < 3 ? (3 - i) * 0.05 : 0) });
    for (let i = 0; i < n; i++) {
      const { x, y } = at(i), r = 0.54 - i * 0.022;
      box(g, 0.19, r, r * 0.8, i % 2 ? '#f59e0b' : '#fbbf24', x, y, 0, 0.35);
      box(g, 0.17, r * 0.34, r * 0.84, '#fef3c7', x, y - r * 0.36, 0, 0.3);
      box(g, 0.11, r * 0.5, 0.06, '#dc2626', x, y + r * 0.66, 0, 0.45);
      if (i === 3 || i === 11) both(z => {
        box(g, 0.11, 0.26, 0.11, '#f59e0b', x, y - r * 0.6, z * r * 0.42, 0.3);
        for (const k of [-0.07, 0.02, 0.11]) box(g, 0.05, 0.1, 0.05, '#fef9c3', x + k, y - r * 0.6 - 0.17, z * r * 0.42, 0.4);
      });
    }
    const head = new THREE.Group();
    head.position.set(at(0).x + 0.2, at(0).y + 0.08, 0);
    box(head, 0.54, 0.56, 0.54, '#fbbf24', 0.05, 0.02, 0, 0.35);
    box(head, 0.4, 0.21, 0.42, '#f59e0b', 0.46, 0.07, 0, 0.3);
    box(head, 0.1, 0.09, 0.3, '#d97706', 0.66, 0.2, 0, 0.3);
    box(head, 0.38, 0.12, 0.4, '#d97706', 0.4, -0.26, 0, 0.3);
    box(head, 0.32, 0.12, 0.34, '#7f1d1d', 0.38, -0.12, 0, 0.3);
    both(z => {
      for (const k of [0.62, 0.5]) box(head, 0.05, 0.1, 0.05, '#ffffff', k, -0.08, z * 0.15);
      box(head, 0.19, 0.17, 0.04, '#ffffff', 0.17, 0.14, z * 0.285);
      box(head, 0.1, 0.11, 0.05, '#dc2626', 0.21, 0.14, z * 0.295, 0.8);
      box(head, 0.24, 0.07, 0.07, '#b45309', 0.16, 0.27, z * 0.28, 0.3);
      for (let k = 0; k < 4; k++) box(head, 0.12, 0.12, 0.1, '#fef9c3', -0.06 - k * 0.1, 0.34 + k * 0.11, z * 0.17, 0.5);
      box(head, 0.1, 0.16, 0.08, '#fef9c3', -0.14, 0.54, z * 0.17, 0.5);
      for (let k = 0; k < 4; k++) box(head, 0.26, 0.11, 0.06, k % 2 ? '#dc2626' : '#ef4444', -0.24 - k * 0.03, 0.24 - k * 0.15, z * 0.29, 0.45);
    });
    whiskers(head, 0.6, 0.02, 0.18, 0.55, '#fef3c7', 2);
    g.add(head);
    const end = at(n - 1);
    tail(g, end.x - 0.06, 0.62, '#ef4444', 'flowy');
    g.userData.tail.position.y = end.y;
  },
  paus(g) {
    const p = body(g, { len: 1.9, h: 1, w: 0.86, top: '#075985', side: '#38bdf8', belly: '#f0f9ff', shape: [0.82, 0.98, 1, 0.94, 0.78, 0.56, 0.36, 0.2] });
    for (let i = 0; i < 4; i++) mark(g, p[i], -0.29 - (i % 2) * 0.05, p[i].step, 0.025, '#7dd3fc');
    const t = new THREE.Group();
    t.position.x = -0.95;
    box(t, 0.24, 0.14, 0.14, '#0284c7', -0.1, 0.02, 0);
    both(s => { box(t, 0.28, 0.09, 0.36, '#0284c7', -0.3, 0.07, s * 0.22); box(t, 0.18, 0.08, 0.2, '#075985', -0.44, 0.08, s * 0.42); });
    g.add(t);
    g.userData.tail = t;
    both(s => { const f = box(g, 0.34, 0.09, 0.3, '#0284c7', p[2].x, -0.26, s * 0.52); f.rotation.x = s * 0.55; });
    eyes(g, p[1].x + 0.04, -0.02, p[1].w / 2, 0.13);
    box(g, 0.05, 0.04, p[0].w * 0.82, '#075985', p[0].x + p[0].step / 2, -0.14, 0);
    both(s => { box(g, 0.34, 0.035, 0.03, '#075985', p[0].x - 0.05, -0.16, s * (p[0].w / 2 + 0.012)); box(g, 0.15, 0.08, 0.025, '#f9a8d4', p[1].x - 0.1, -0.12, s * (p[1].w / 2 + 0.014)); });
    box(g, 0.09, 0.3, 0.09, '#bae6fd', p[2].x, 0.64, 0, 0.5);
    both(s => { box(g, 0.2, 0.09, 0.09, '#e0f2fe', p[2].x + s * 0.13, 0.82, 0, 0.5); box(g, 0.09, 0.11, 0.09, '#e0f2fe', p[2].x + s * 0.27, 0.72, 0, 0.5); });
  }
};

/* ---------- Ikan tambahan untuk map lain ---------- */
// Ikan sederhana dari warna dan proporsi; ciri khasnya ditambahkan lewat `extra`
function simple(g, { len = 1.5, h = 0.6, w = 0.32, top, side, belly, fin, tailType = 'fork', shape, stripes, spots, spiky }, extra) {
  const p = body(g, { len, h, w, top, side, belly, ...(shape ? { shape } : {}) });
  if (stripes) for (const i of [2, 4, 6]) mark(g, p[i], 0.02, 0.08, p[i].h * 0.7, stripes);
  if (spots) for (const [i, v] of [[1, .2], [2, -.1], [3, .12], [4, -.2], [5, .1], [6, -.05]]) mark(g, p[i], v, 0.08, 0.08, spots);
  tail(g, -len / 2, h * 0.9, fin, tailType);
  fins(g, p, fin, { dorsal: [2, 5], height: h * 0.28, spiky });
  eyes(g, p[1].x + 0.04, h * 0.1, p[1].w / 2, 0.14);
  mouth(g, p);
  extra?.(p);
}

// Ubah warna model yang sudah ada menjadi variannya
function recolor(g, colors) {
  g.traverse(m => {
    if (!m.isMesh) return;
    const next = colors['#' + m.material.color.getHexString()];
    if (next) m.material = mat(next, m.material.emissiveIntensity);
  });
}

Object.assign(BUILDERS, {
  belut(g) {
    for (let i = 0; i < 16; i++) {
      const x = 0.8 - i * 0.11, z = Math.sin(i * 0.6) * 0.2, r = 0.24 - i * 0.008;
      box(g, 0.13, r, r, '#57534e', x, Math.sin(i * 0.45) * 0.12, z);
      box(g, 0.12, r * 0.4, r * 1.02, '#d6d3a0', x, Math.sin(i * 0.45) * 0.12 - r * 0.32, z);
    }
    box(g, 0.24, 0.27, 0.27, '#57534e', 0.92, 0, 0);
    eyes(g, 0.94, 0.06, 0.14, 0.1);
  },
  lelejumbo(g) {
    BUILDERS.lele(g);
    recolor(g, { '#4c4f66': '#1f2937', '#71748c': '#374151', '#5b5e75': '#2b3444', '#3a3c50': '#111827', '#ede9e3': '#d6c7a1' });
    g.scale.set(1, 1.18, 1.22);
    for (const [x, v] of [[0.1, 0.34], [-0.25, 0.3], [-0.5, 0.24]]) box(g, 0.16, 0.07, 0.2, '#fbbf24', x, v, 0, 0.35);
  },
  koi(g) {
    simple(g, { len: 1.55, h: 0.74, w: 0.38, top: '#f8fafc', side: '#f8fafc', belly: '#fef3c7', fin: '#fb923c', tailType: 'flowy' }, p => {
      for (const [i, v, sx, color] of [[0, .28, .2, '#ea580c'], [2, .2, .3, '#ea580c'], [3, -.05, .22, '#111827'], [5, .15, .28, '#ea580c'], [6, -.1, .16, '#111827']]) mark(g, p[i], v, sx, p[i].h * 0.36, color);
      whiskers(g, p[0].x + 0.08, -0.12, 0.12, 0.24, '#c2410c', 1);
    });
  },
  sapusapu(g) {
    simple(g, { len: 1.6, h: 0.46, w: 0.48, top: '#3f3a2b', side: '#57503a', belly: '#a8a07a', fin: '#2f2b1f', spots: '#d6c98a', shape: [0.9, 1, 0.92, 0.76, 0.6, 0.46, 0.34, 0.24] }, p => {
      box(g, 0.4, 0.36, 0.06, '#2f2b1f', p[2].x, p[2].h / 2 + 0.18, 0);
      box(g, 0.14, 0.06, p[0].w * 0.6, '#d6a5a5', p[0].x + 0.08, -0.2, 0);
    });
  },
  ban(g) {
    const n = 16;
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2;
      const part = box(g, 0.34, 0.34, 0.38, i % 2 ? '#1f2937' : '#111827', Math.cos(a) * 0.72, Math.sin(a) * 0.72, 0);
      part.rotation.z = a;
      box(g, 0.1, 0.1, 0.42, '#94a3b8', Math.cos(a) * 0.5, Math.sin(a) * 0.5, 0).rotation.z = a;
    }
    g.rotation.x = -0.35;
  },
  wader(g) { simple(g, { len: 1.5, h: 0.36, w: 0.2, top: '#84cc16', side: '#ecfccb', belly: '#ffffff', fin: '#facc15' }, p => p.slice(1, 7).forEach(s => mark(g, s, 0, s.step, 0.05, '#166534'))); },
  betok(g) { simple(g, { len: 1.35, h: 0.68, w: 0.34, top: '#365314', side: '#65a30d', belly: '#d9f99d', fin: '#4d7c0f', tailType: 'round', spiky: true, stripes: '#1a2e05' }); },
  baung(g) {
    simple(g, { len: 1.7, h: 0.56, w: 0.4, top: '#713f12', side: '#a16207', belly: '#fde68a', fin: '#854d0e' }, p => {
      whiskers(g, p[0].x + 0.1, -0.06, 0.2, 0.62, '#fde68a', 3);
      box(g, 0.34, 0.14, 0.06, '#854d0e', p[5].x, p[5].h / 2 + 0.08, 0);
    });
  },
  piranha(g) {
    simple(g, { len: 1.3, h: 0.95, w: 0.34, top: '#475569', side: '#94a3b8', belly: '#dc2626', fin: '#334155', shape: [0.62, 0.9, 1, 1, 0.82, 0.6, 0.4, 0.26], spots: '#e2e8f0' }, p => {
      box(g, 0.3, 0.14, p[0].w * 0.9, '#b91c1c', p[0].x + 0.02, -0.26, 0);
      both(s => { for (let i = 0; i < 4; i++) box(g, 0.05, 0.11, 0.03, '#ffffff', p[0].x + 0.14 - i * 0.08, -0.14, s * (p[0].w * 0.45 + 0.02)); });
    });
  },
  belida(g) {
    simple(g, { len: 1.95, h: 0.62, w: 0.18, top: '#475569', side: '#e2e8f0', belly: '#f8fafc', fin: '#64748b', tailType: 'round', shape: [0.4, 0.82, 1, 0.92, 0.76, 0.58, 0.42, 0.26] }, p => {
      for (let i = 3; i <= 7; i++) { box(g, p[i].step, 0.16, 0.04, '#94a3b8', p[i].x, -p[i].h / 2 - 0.08, 0); mark(g, p[i], -0.18, 0.07, 0.07, '#1e293b'); }
    });
  },
  parisungai(g) {
    BUILDERS.pari(g);
    recolor(g, { '#2b4a78': '#854d0e', '#5d86bd': '#ca8a04', '#f1f5f9': '#fde68a', '#e2e8f0': '#fde68a' });
  },
  buaya(g) {
    for (let i = 0; i < 9; i++) {
      const x = 0.35 - i * 0.14, h = 0.34 - Math.abs(i - 3) * 0.028;
      box(g, 0.15, h, 0.46 - Math.max(0, i - 4) * 0.07, '#e2e8f0', x, 0, 0);
      box(g, 0.08, 0.09, 0.1, '#94a3b8', x, h / 2 + 0.04, 0);
    }
    box(g, 0.34, 0.3, 0.42, '#f1f5f9', 0.56, 0.02, 0);
    box(g, 0.55, 0.11, 0.3, '#f1f5f9', 0.98, 0.02, 0);
    box(g, 0.55, 0.09, 0.27, '#cbd5e1', 0.96, -0.13, 0);
    both(s => {
      for (let i = 0; i < 5; i++) box(g, 0.045, 0.07, 0.03, '#ffffff', 0.76 + i * 0.1, -0.055, s * 0.14);
      box(g, 0.13, 0.13, 0.11, '#e2e8f0', 0.6, 0.2, s * 0.15);
      box(g, 0.08, 0.08, 0.05, '#dc2626', 0.63, 0.22, s * 0.21, 0.7);
      for (const x of [0.25, -0.45]) box(g, 0.14, 0.26, 0.13, '#cbd5e1', x, -0.24, s * 0.28);
    });
    const t = new THREE.Group();
    t.position.x = -0.85;
    for (let i = 0; i < 4; i++) box(t, 0.2, 0.2 - i * 0.035, 0.14 - i * 0.025, '#e2e8f0', -0.08 - i * 0.18, 0, 0);
    g.add(t);
    g.userData.tail = t;
  },
  botol(g) {
    const c = (r, h, color, x) => { const m = new THREE.Mesh(cylinder, mat(color)); m.scale.set(r, h, r); m.rotation.z = Math.PI / 2; m.position.x = x; g.add(m); };
    c(0.56, 1, '#7dd3fc', -0.1); c(0.58, 0.4, '#2563eb', -0.15); c(0.4, 0.2, '#7dd3fc', 0.48); c(0.22, 0.2, '#bae6fd', 0.66); c(0.28, 0.12, '#dc2626', 0.8);
    g.rotation.z = -0.3;
  },
  baronang(g) { simple(g, { len: 1.35, h: 0.82, w: 0.24, top: '#ca8a04', side: '#facc15', belly: '#fef9c3', fin: '#eab308', spots: '#1e3a8a', spiky: true }, p => mark(g, p[1], 0.05, 0.09, p[1].h * 0.7, '#1e3a8a')); },
  cumi(g) {
    for (let i = 0; i < 6; i++) box(g, 0.19, 0.22 + i * 0.07, 0.22 + i * 0.07, i % 2 ? '#fb7185' : '#f43f5e', 0.85 - i * 0.18, 0, 0);
    both(s => box(g, 0.3, 0.05, 0.34, '#fda4af', 0.66, 0, s * 0.27));
    box(g, 0.3, 0.46, 0.46, '#fb7185', -0.3, 0, 0);
    eyes(g, -0.3, 0.06, 0.24, 0.2);
    const t = new THREE.Group();
    t.position.x = -0.45;
    for (const [y, z] of [[0.18, 0.14], [0.18, -0.14], [-0.02, 0.2], [-0.02, -0.2], [-0.18, 0.1], [-0.18, -0.1]]) {
      for (let i = 0; i < 4; i++) box(t, 0.17, 0.07, 0.07, i % 2 ? '#fda4af' : '#fb7185', -0.08 - i * 0.16, y * (1 + i * 0.22), z * (1 + i * 0.18) + Math.sin(i * 2 + y * 20) * 0.04);
    }
    g.add(t);
    g.userData.tail = t;
  },
  esbatu(g) {
    box(g, 1, 0.8, 0.8, '#bae6fd', 0, 0, 0, 0.3);
    box(g, 0.5, 0.45, 0.45, '#e0f2fe', 0.5, 0.35, 0.25, 0.35);
    box(g, 0.4, 0.4, 0.4, '#7dd3fc', -0.55, -0.25, 0.3, 0.3);
    box(g, 0.3, 0.3, 0.3, '#ffffff', -0.3, 0.5, -0.2, 0.4);
    g.rotation.set(0.3, 0.5, 0.15);
  },
  smelt(g) { simple(g, { len: 1.7, h: 0.3, w: 0.18, top: '#7dd3fc', side: '#e0f2fe', belly: '#ffffff', fin: '#bae6fd' }, p => p.slice(1, 7).forEach(s => mark(g, s, 0.02, s.step, 0.04, '#c084fc', 0, 0.4))); },
  trout(g) { simple(g, { len: 1.6, h: 0.6, w: 0.34, top: '#57534e', side: '#d6d3d1', belly: '#fafaf9', fin: '#a8a29e', spots: '#292524' }, p => p.slice(1, 7).forEach(s => mark(g, s, -0.02, s.step, 0.08, '#f472b6'))); },
  herring(g) { simple(g, { len: 1.6, h: 0.46, w: 0.24, top: '#1e3a8a', side: '#cbd5e1', belly: '#f8fafc', fin: '#475569' }); },
  salmon(g) {
    simple(g, { len: 1.75, h: 0.66, w: 0.36, top: '#9f1239', side: '#fb7185', belly: '#fecdd3', fin: '#be123c', spots: '#4c0519' }, p => {
      const jaw = box(g, 0.24, 0.09, p[0].w * 0.7, '#9f1239', p[0].x + 0.18, -0.12, 0);
      jaw.rotation.z = 0.35;
    });
  },
  kod(g) {
    simple(g, { len: 1.7, h: 0.66, w: 0.42, top: '#78716c', side: '#a8a29e', belly: '#f5f5f4', fin: '#57534e', tailType: 'round', spots: '#57534e', shape: [0.8, 1, 0.98, 0.9, 0.74, 0.56, 0.4, 0.26] },
      p => box(g, 0.05, 0.2, 0.05, '#f5f5f4', p[0].x + 0.06, -0.34, 0));
  },
  kepiting(g) {
    box(g, 0.9, 0.34, 0.8, '#dc2626', 0, 0, 0);
    box(g, 0.66, 0.16, 0.6, '#ef4444', 0, 0.24, 0);
    box(g, 0.7, 0.14, 0.62, '#fed7aa', 0, -0.2, 0);
    both(s => {
      box(g, 0.07, 0.2, 0.07, '#dc2626', 0.45, 0.24, s * 0.16);
      box(g, 0.12, 0.12, 0.12, '#111827', 0.45, 0.38, s * 0.16);
      for (let i = 0; i < 3; i++) {
        const x = 0.1 - i * 0.3;
        box(g, 0.11, 0.1, 0.34, '#dc2626', x, 0, s * 0.56);
        box(g, 0.09, 0.3, 0.09, '#f97316', x, -0.17, s * 0.74);
      }
      box(g, 0.34, 0.12, 0.14, '#dc2626', 0.5, 0, s * 0.5);
      box(g, 0.34, 0.26, 0.26, '#ef4444', 0.78, 0.04, s * 0.55);
      box(g, 0.24, 0.09, 0.1, '#f97316', 1.02, 0.14, s * 0.62);
      box(g, 0.24, 0.09, 0.1, '#f97316', 1.02, -0.07, s * 0.47);
    });
    g.rotation.set(0.55, -1.0, 0); // tampak dari depan-atas supaya capitnya kelihatan
  },
  char(g) { simple(g, { len: 1.6, h: 0.64, w: 0.34, top: '#134e4a', side: '#0f766e', belly: '#f97316', fin: '#ea580c', spots: '#fde68a' }); },
  sturgeon(g) {
    simple(g, { len: 2.1, h: 0.46, w: 0.36, top: '#334155', side: '#64748b', belly: '#e2e8f0', fin: '#475569', shape: [0.44, 0.7, 0.92, 1, 0.94, 0.78, 0.56, 0.34] }, p => {
      box(g, 0.34, 0.09, 0.12, '#475569', p[0].x + 0.26, -0.03, 0);
      for (let i = 1; i <= 6; i++) box(g, 0.11, 0.1, 0.09, '#cbd5e1', p[i].x, p[i].h / 2 + 0.03, 0);
      whiskers(g, p[0].x + 0.2, -0.1, 0.07, 0.24, '#cbd5e1', 2);
    });
  },
  narwhal(g) {
    BUILDERS.paus(g);
    recolor(g, { '#075985': '#475569', '#38bdf8': '#94a3b8', '#f0f9ff': '#f8fafc', '#0284c7': '#64748b', '#7dd3fc': '#cbd5e1', '#bae6fd': '#94a3b8', '#e0f2fe': '#cbd5e1', '#f9a8d4': '#cbd5e1' });
    for (let i = 0; i < 7; i++) box(g, 0.17, 0.1 - i * 0.008, 0.1 - i * 0.008, i % 2 ? '#fef3c7' : '#fde68a', 1.05 + i * 0.16, -0.02 + i * 0.012, 0, 0.25);
  },
  nagaes(g) {
    BUILDERS.naga(g);
    recolor(g, { '#fbbf24': '#7dd3fc', '#f59e0b': '#38bdf8', '#d97706': '#0284c7', '#dc2626': '#1d4ed8', '#ef4444': '#3b82f6', '#b45309': '#075985', '#fef3c7': '#f0f9ff', '#fef9c3': '#ffffff' });
  }
});

/** Buat model satu tangkapan, sudah dipusatkan dan diseragamkan ukurannya. */
export function buildCatch(id) {
  const model = new THREE.Group();
  (BUILDERS[id] || BUILDERS.mujair)(model);
  model.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(model);
  const size = bounds.getSize(new THREE.Vector3());
  const center = bounds.getCenter(new THREE.Vector3());
  const scale = 2 / Math.max(size.x, size.y, size.z);
  const holder = new THREE.Group();
  model.position.sub(center);
  holder.add(model);
  const outer = new THREE.Group();
  holder.scale.setScalar(scale);
  outer.add(holder);
  outer.userData.tail = model.userData.tail || null;
  return outer;
}

export const CATCH_IDS = Object.keys(BUILDERS);
