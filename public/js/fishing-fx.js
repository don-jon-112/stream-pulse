// Efek visual game memancing: riak air, percikan, cahaya ikan langka, dan hiasan yang bergerak.
import * as THREE from '/vendor/three/three.module.js';

export function createFx(scene, pondX, pondZ) {
  const cube = new THREE.BoxGeometry(1, 1, 1);
  const ringGeometry = new THREE.RingGeometry(0.82, 1, 36);
  const colors = new Map();
  const solid = (color) => {
    if (!colors.has(color)) colors.set(color, new THREE.MeshBasicMaterial({ color }));
    return colors.get(color);
  };
  const piece = (color, size, parent = scene) => {
    const m = new THREE.Mesh(cube, solid(color));
    m.scale.setScalar(size);
    parent.add(m);
    return m;
  };
  const rand = (min, max) => min + Math.random() * (max - min);
  const inPond = (radius) => {
    const a = rand(0, Math.PI * 2), r = Math.sqrt(Math.random()) * radius;
    return new THREE.Vector3(Math.cos(a) * pondX * r, 0, Math.sin(a) * pondZ * r);
  };

  const rings = [], bits = [], beams = [], jumpers = [];

  // Lingkaran riak yang melebar lalu pudar
  function ripple(at, size = 1, color = '#e0f7ff', delay = 0, y = 0.07) {
    if (rings.length >= 60) return;
    const material = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
    const m = new THREE.Mesh(ringGeometry, material);
    m.rotation.x = -Math.PI / 2;
    m.position.set(at.x, y, at.z);
    scene.add(m);
    rings.push({ m, size, age: -delay });
  }

  // Semburan butiran; gravity negatif membuatnya naik seperti asap
  function burst(at, { amount = 12, palette = ['#ffffff'], power = 3, gravity = 10, life = 0.9, size = 0.15, lift = 1 } = {}) {
    for (let i = 0; i < amount && bits.length < 260; i++) {
      const m = piece(palette[i % palette.length], size);
      m.position.copy(at);
      const a = rand(0, Math.PI * 2), r = rand(0.3, 1) * power * 0.55;
      bits.push({ m, size, life, left: life, gravity, v: new THREE.Vector3(Math.cos(a) * r, rand(0.4, 1.2) * power * lift, Math.sin(a) * r) });
    }
  }

  // Tiang cahaya di atas pemain yang mendapat ikan langka
  function beam(at, color, seconds = 1.8) {
    const material = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 1.05, 9, 20, 1, true), material);
    m.position.set(at.x, 4.5, at.z);
    scene.add(m);
    beams.push({ m, age: 0, seconds });
    for (const [i, scale] of [1.6, 2.4, 3.2].entries()) ripple(at, scale, color, i * 0.18, 0.12);
  }

  // Kilau kecil di permukaan air
  const glints = Array.from({ length: 26 }, () => {
    const m = piece('#ffffff', 0.1);
    return { m, phase: rand(0, 6), speed: rand(0.7, 1.6), at: inPond(0.92) };
  });

  // Kupu-kupu di tepi kolam
  const butterflies = ['#fde047', '#f472b6', '#ffffff', '#fb923c', '#a78bfa', '#7dd3fc'].map((color, i) => {
    const g = new THREE.Group();
    const wings = [-1, 1].map(side => {
      const pivot = new THREE.Group();
      const wing = piece(color, 1, pivot);
      wing.scale.set(0.34, 0.04, 0.4);
      wing.position.x = side * 0.19;
      g.add(pivot);
      return { pivot, side };
    });
    piece('#1f2937', 1, g).scale.set(0.07, 0.07, 0.36);
    scene.add(g);
    const side = i % 2 ? 1 : -1;
    return { g, wings, x: side * rand(9.5, 11.5), z: -12 + i * 5 + rand(-1.5, 1.5), phase: rand(0, 6) };
  });

  // Daun (atau salju) yang jatuh pelan
  const leaves = Array.from({ length: 16 }, () => {
    const m = piece('#4fa845', 1);
    m.scale.set(0.24, 0.04, 0.16);
    return { m, x: rand(-12, 12), z: rand(-16, 18), y: rand(0, 9), speed: rand(0.6, 1.2), phase: rand(0, 6) };
  });

  let nextJump = 1.5;
  // Sesekali ikan kecil meloncat keluar dari air
  function jumpFish() {
    const g = new THREE.Group();
    const color = ['#94a3b8', '#fb923c', '#facc15', '#60a5fa'][Math.floor(Math.random() * 4)];
    piece(color, 1, g).scale.set(0.62, 0.26, 0.18);
    const tail = piece(color, 1, g);
    tail.scale.set(0.2, 0.36, 0.1);
    tail.position.x = -0.38;
    scene.add(g);
    const from = inPond(0.5), angle = rand(0, Math.PI * 2);
    const to = from.clone().add(new THREE.Vector3(Math.cos(angle) * 1.7, 0, Math.sin(angle) * 1.7));
    g.rotation.y = -angle;
    jumpers.push({ g, from, to, age: 0 });
    ripple(from, 0.8);
    burst(from, { amount: 6, palette: ['#e0f7ff'], power: 2, size: 0.11 });
  }

  function update(t, dt, theme) {
    for (let i = rings.length - 1; i >= 0; i--) {
      const r = rings[i];
      r.age += dt;
      if (r.age < 0) continue;
      const k = r.age / 0.9;
      r.m.scale.setScalar(r.size * (0.25 + k));
      r.m.material.opacity = Math.max(0, 0.85 * (1 - k));
      if (k >= 1) { scene.remove(r.m); r.m.material.dispose(); rings.splice(i, 1); }
    }
    for (let i = bits.length - 1; i >= 0; i--) {
      const b = bits[i];
      b.left -= dt;
      b.v.y -= b.gravity * dt;
      b.m.position.addScaledVector(b.v, dt);
      b.m.scale.setScalar(b.size * Math.min(1, b.left / b.life * 2));
      if (b.left <= 0 || b.m.position.y < -0.1) { scene.remove(b.m); bits.splice(i, 1); }
    }
    for (let i = beams.length - 1; i >= 0; i--) {
      const b = beams[i];
      b.age += dt;
      const k = b.age / b.seconds;
      b.m.material.opacity = Math.max(0, Math.sin(Math.min(1, k) * Math.PI)) * 0.42;
      b.m.rotation.y = b.age * 2;
      if (k >= 1) { scene.remove(b.m); b.m.geometry.dispose(); b.m.material.dispose(); beams.splice(i, 1); }
    }
    for (const g of glints) {
      const v = Math.sin(t * g.speed + g.phase);
      if (v < -0.95) g.at = inPond(0.92); // pindah saat tidak terlihat
      g.m.visible = v > 0.55;
      g.m.position.set(g.at.x, 0.05, g.at.z);
      g.m.scale.set(0.34 * Math.max(0, v - 0.55) * 2.2, 0.03, 0.07);
    }
    for (const b of butterflies) {
      const x = b.x + Math.sin(t * 0.6 + b.phase) * 1.3, z = b.z + Math.cos(t * 0.45 + b.phase) * 1.8;
      b.g.rotation.y = Math.atan2(x - b.g.position.x, z - b.g.position.z);
      b.g.position.set(x, 2.6 + Math.sin(t * 2.3 + b.phase) * 0.45, z);
      const flap = Math.sin(t * 17 + b.phase) * 0.9;
      for (const w of b.wings) w.pivot.rotation.z = flap * w.side;
    }
    for (const l of leaves) {
      l.y -= l.speed * dt;
      if (l.y < 0) { l.y = rand(7, 10); l.x = rand(-12, 12); l.z = rand(-16, 18); }
      l.m.material = solid(theme.leaf2);
      l.m.position.set(l.x + Math.sin(t + l.phase) * 0.9, l.y, l.z);
      l.m.rotation.set(Math.sin(t * 2 + l.phase), t + l.phase, 0.4);
    }
    nextJump -= dt;
    if (nextJump <= 0) { nextJump = rand(1.8, 4.5); jumpFish(); }
    for (let i = jumpers.length - 1; i >= 0; i--) {
      const j = jumpers[i];
      j.age += dt;
      const k = Math.min(1, j.age / 0.85);
      j.g.position.lerpVectors(j.from, j.to, k);
      j.g.position.y = Math.sin(k * Math.PI) * 1.9 - 0.1;
      j.g.rotation.z = Math.cos(k * Math.PI) * 1.1;
      if (k >= 1) {
        scene.remove(j.g);
        jumpers.splice(i, 1);
        ripple(j.to, 0.9);
        burst(j.to, { amount: 7, palette: ['#e0f7ff'], power: 2.2, size: 0.11 });
      }
    }
  }

  return { ripple, burst, beam, update };
}
