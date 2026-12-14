// Efek visual game memancing: riak air, percikan, cahaya ikan langka, dan hiasan yang bergerak.
import * as THREE from '/vendor/three/three.module.js';

export function createFx(scene, inPond) {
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
    return { m, phase: rand(0, 6), speed: rand(0.7, 1.6), at: inPond() };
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
    return { g, wings, x: side * rand(11.5, 12.5), z: -12 + i * 5 + rand(-1.5, 1.5), phase: rand(0, 6) };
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
    // Meloncat searah panjang jalur air supaya tidak mendarat di dermaga
    const from = inPond(), side = from.z > 0 ? -1 : 1;
    const to = from.clone().add(new THREE.Vector3(0, 0, side * 1.7));
    g.rotation.y = -side * Math.PI / 2;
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
      if (v < -0.95) g.at = inPond(); // pindah saat tidak terlihat
      g.m.visible = v > 0.55;
      g.m.position.set(g.at.x, 0.05, g.at.z);
      g.m.scale.set(0.34 * Math.max(0, v - 0.55) * 2.2, 0.03, 0.07);
    }
    for (const b of butterflies) {
      const x = b.x + Math.sin(t * 0.6 + b.phase) * 0.9, z = b.z + Math.cos(t * 0.45 + b.phase) * 1.8;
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

  // Cuaca rezeki, khas tiap map: 'rain' hujan, 'storm' badai rimba, 'tide' air pasang, 'snow' badai salju
  let weather = null; // { kind, group, step(dt, t) }
  const streak = new THREE.BoxGeometry(1, 1, 1);
  const see = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false });
  function drop(group, material, sx, sy, sz, x, y, z) {
    const m = new THREE.Mesh(streak, material);
    m.scale.set(sx, sy, sz);
    m.position.set(x, y, z);
    group.add(m);
    return m;
  }
  const wrap = (v, half) => (v > half ? v - half * 2 : v < -half ? v + half * 2 : v);

  // Tetes jatuh, sebagian berkilau emas; `wind` membuatnya miring
  function raining(group, amount, wind) {
    const water = see('#dff4ff', 0.75), gold = see('#ffe27a', 1);
    const drops = Array.from({ length: amount }, (_, i) => {
      const m = drop(group, i % 6 ? water : gold, 0.05, 0.7, 0.05, rand(-13, 13), rand(0, 16), rand(-19, 19));
      m.rotation.z = Math.atan(wind / 16);
      return { m, speed: rand(13, 20) };
    });
    return (dt) => {
      for (const d of drops) {
        d.m.position.y -= d.speed * dt;
        d.m.position.x = wrap(d.m.position.x + wind * dt, 13);
        if (d.m.position.y < 0) d.m.position.y += 16;
      }
    };
  }

  const WEATHER = {
    rain: (group) => raining(group, 320, 0),
    storm(group) {
      const rainStep = raining(group, 340, 7);
      const greens = ['#4ade80', '#a3e635', '#166534', '#facc15'].map(c => see(c, 1));
      const flying = Array.from({ length: 60 }, (_, i) => ({ m: drop(group, greens[i % 4], 0.45, 0.06, 0.28, rand(-13, 13), rand(0.5, 7), rand(-19, 19)), speed: rand(6, 11), phase: rand(0, 6) }));
      // Kilat: garis patah yang menyala sekejap di luar kolam
      const bolt = new THREE.Group(), light = see('#fefce8', 1);
      for (const [x, y, lean] of [[0, 7, 0.5], [-0.5, 5.2, -0.6], [0, 3.4, 0.55], [-0.45, 1.6, -0.45]]) drop(bolt, light, 0.28, 2.1, 0.28, x, y, 0).rotation.z = lean;
      bolt.visible = false;
      group.add(bolt);
      let next = 0.6, on = 0;
      return (dt, t) => {
        rainStep(dt);
        for (const l of flying) {
          l.m.position.x = wrap(l.m.position.x + l.speed * dt, 13);
          l.m.position.y += Math.sin(t * 4 + l.phase) * dt * 1.5;
          l.m.rotation.set(t * 7 + l.phase, t * 5, l.phase);
        }
        next -= dt;
        on -= dt;
        if (next <= 0) {
          next = rand(1.6, 4);
          on = 0.22;
          bolt.position.set((Math.random() < 0.5 ? -1 : 1) * rand(8.5, 11), 0, rand(-12, 12));
        }
        bolt.visible = on > 0;
      };
    },
    tide(group) {
      const air = see('#e0fbff', 0.7), foam = see('#ffffff', 0.85), gold = see('#ffe27a', 0.9);
      const bubbles = Array.from({ length: 110 }, (_, i) => {
        const at = inPond(), size = rand(0.12, 0.34);
        return { m: drop(group, i % 7 ? air : gold, size, size, size, at.x, rand(0, 5), at.z), speed: rand(1.4, 3.6), phase: rand(0, 6), x: at.x };
      });
      // Buih ombak yang menyusuri jalur air
      const waves = Array.from({ length: 14 }, (_, i) => drop(group, foam, rand(1.2, 2.1), 0.07, 0.3, (i % 2 ? 1 : -1) * Math.abs(inPond().x), 0.12, -11 + i * 1.6));
      let next = 0;
      return (dt, t) => {
        for (const b of bubbles) {
          b.m.position.y += b.speed * dt;
          b.m.position.x = b.x + Math.sin(t * 2.4 + b.phase) * 0.25;
          if (b.m.position.y > 5) { const at = inPond(); b.x = at.x; b.m.position.set(at.x, 0, at.z); }
        }
        for (const w of waves) {
          w.position.z = wrap(w.position.z + 3.2 * dt, 11);
          w.position.y = 0.12 + Math.abs(Math.sin(t * 3 + w.position.z)) * 0.22;
        }
        next -= dt;
        if (next <= 0) { next = 0.25; ripple(inPond(), rand(0.8, 1.6), '#ffffff'); }
      };
    },
    snow(group) {
      const white = see('#ffffff', 0.95), ice = see('#bae6fd', 0.9), gust = see('#ffffff', 0.35);
      const flakes = Array.from({ length: 520 }, (_, i) => {
        const size = rand(0.09, 0.24);
        return { m: drop(group, i % 5 ? white : ice, size, size, size, rand(-13, 13), rand(0, 12), rand(-19, 19)), speed: rand(1.5, 4), wind: rand(4, 8), phase: rand(0, 6) };
      });
      const gusts = Array.from({ length: 22 }, () => drop(group, gust, rand(2, 4.5), 0.07, 0.07, rand(-13, 13), rand(1, 7), rand(-19, 19)));
      return (dt, t) => {
        const blow = 1 + Math.sin(t * 0.9) * 0.45; // angin menguat dan melemah
        for (const s of flakes) {
          s.m.position.y -= s.speed * dt;
          s.m.position.x = wrap(s.m.position.x + s.wind * blow * dt, 13);
          s.m.position.z = wrap(s.m.position.z + Math.sin(t * 2 + s.phase) * dt, 19);
          if (s.m.position.y < 0) s.m.position.y += 12;
        }
        for (const g of gusts) g.position.x = wrap(g.position.x + 17 * blow * dt, 13);
      };
    }
  };

  function setRain(on, kind = 'rain') {
    if (weather && (!on || weather.kind !== kind)) { scene.remove(weather.group); weather = null; }
    if (!on || weather) return;
    const group = new THREE.Group();
    weather = { kind, group, step: WEATHER[kind](group) };
    scene.add(group);
  }

  return { ripple, burst, beam, setRain, update: (t, dt, theme) => { weather?.step(dt, t); update(t, dt, theme); } };
}
