/* Editor Canvas: menyusun banyak URL browser source dalam satu overlay */
(() => {
  const $ = (id) => document.getElementById(id);
  const token = localStorage.getItem('streampulse_user_token') || '';
  const handles = new Map();
  let canvas = null;
  let selected = '';
  let saveTimer = null;
  let dirty = false;
  let dragging = false;
  let scale = 1;
  const mode = new URLSearchParams(location.search).get('mode') === 'vertical' ? 'vertical' : 'horizontal';
  const query = `?mode=${mode}`;

  const el = (tag, props = {}, ...children) => {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...children);
    return node;
  };

  const api = async (path, method = 'GET', body) => {
    const res = await fetch(path, {
      method,
      headers: { 'x-user-token': token, 'Content-Type': 'application/json' },
      body: body && JSON.stringify(body)
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error(data.error || 'Server tidak merespons'), { status: res.status });
    return data;
  };

  const status = (text) => { $('status').textContent = text; };

  async function save() {
    clearTimeout(saveTimer);
    try {
      dirty = false;
      await api(`/api/canvas${query}`, 'PUT', canvas);
      status('Tersimpan');
    } catch (error) {
      dirty = true;
      status(error.message);
    }
  }

  const queueSave = () => {
    dirty = true;
    status('Menyimpan...');
    clearTimeout(saveTimer);
    saveTimer = setTimeout(save, 400);
  };

  const place = (node, item) => Object.assign(node.style, {
    left: `${item.x * scale}px`, top: `${item.y * scale}px`, width: `${item.w * scale}px`, height: `${item.h * scale}px`
  });

  function drawStage() {
    const maxWidth = $('stageWrap').clientWidth || 800;
    scale = Math.min(maxWidth / canvas.width, 620 / canvas.height);
    $('stage').style.width = `${canvas.width * scale}px`;
    $('stage').style.height = `${canvas.height * scale}px`;

    for (const node of handles.values()) node.remove();
    handles.clear();
    canvas.items.forEach((item, layer) => {
      if (!item.visible) return;
      const grip = el('div', { className: 'cv-grip', hidden: item.locked });
      const node = el('div', { className: `cv-handle${item.id === selected ? ' selected' : ''}${item.locked ? ' locked' : ''}` },
        el('span', { textContent: item.name }), grip);
      node.style.zIndex = item.id === selected ? 100 : layer + 1;
      place(node, item);
      node.addEventListener('pointerdown', (event) => startDrag(event, item, node, event.target === grip));
      handles.set(item.id, node);
      $('stage').append(node);
    });
  }

  // Magnet: tepi dan tengah canvas, serta tepi kotak lain. Jaraknya 12 px layar; tahan Alt untuk mematikan.
  function snapLines(item, size, start, end) {
    const others = canvas.items.filter((o) => o !== item && o.visible);
    return [0, canvas[size] / 2, canvas[size], ...others.flatMap((o) => [o[start], o[start] + o[end]])];
  }

  // Geseran terkecil yang membuat salah satu titik menempel ke salah satu garis
  function snap(points, lines) {
    let best = { shift: 0, line: null, distance: 12 / scale };
    for (const point of points) {
      for (const line of lines) {
        const distance = Math.abs(line - point);
        if (distance <= best.distance) best = { shift: Math.round(line - point), line, distance };
      }
    }
    return best;
  }

  function showGuide(axis, line) {
    let guide = $('stage').querySelector(`.cv-guide-${axis}`);
    if (!guide) {
      guide = el('div', { className: `cv-guide cv-guide-${axis}` });
      $('stage').append(guide);
    }
    guide.hidden = line === null;
    // Garis di tepi kanan/bawah digeser 1px ke dalam supaya tetap terlihat
    if (line !== null) guide.style[axis === 'x' ? 'left' : 'top'] = `${Math.min(line * scale, (axis === 'x' ? canvas.width : canvas.height) * scale - 1)}px`;
  }

  function startDrag(event, item, node, resizing) {
    selected = item.id;
    handles.forEach((n, id) => n.classList.toggle('selected', id === selected));
    drawList();
    if (item.locked) return;
    event.preventDefault();
    dragging = true;
    node.setPointerCapture(event.pointerId);
    const start = { x: event.clientX, y: event.clientY, item: { ...item } };

    const move = (e) => {
      const dx = Math.round((e.clientX - start.x) / scale);
      const dy = Math.round((e.clientY - start.y) / scale);
      if (resizing) {
        item.w = Math.max(20, start.item.w + dx);
        item.h = Math.max(20, start.item.h + dy);
      } else {
        item.x = start.item.x + dx;
        item.y = start.item.y + dy;
      }
      let x = { line: null, shift: 0 };
      let y = { line: null, shift: 0 };
      if (!e.altKey) {
        x = snap(resizing ? [item.x + item.w] : [item.x, item.x + item.w / 2, item.x + item.w], snapLines(item, 'width', 'x', 'w'));
        y = snap(resizing ? [item.y + item.h] : [item.y, item.y + item.h / 2, item.y + item.h], snapLines(item, 'height', 'y', 'h'));
        if (resizing) {
          item.w = Math.max(20, item.w + x.shift);
          item.h = Math.max(20, item.h + y.shift);
        } else {
          item.x += x.shift;
          item.y += y.shift;
        }
      }
      showGuide('x', x.line);
      showGuide('y', y.line);
      place(node, item);
    };
    const end = () => {
      dragging = false;
      showGuide('x', null);
      showGuide('y', null);
      node.removeEventListener('pointermove', move);
      node.removeEventListener('pointerup', end);
      node.removeEventListener('pointercancel', end);
      if (['x', 'y', 'w', 'h'].some(k => item[k] !== start.item[k])) {
        drawList();
        queueSave();
      }
    };
    node.addEventListener('pointermove', move);
    node.addEventListener('pointerup', end);
    node.addEventListener('pointercancel', end);
  }

  const change = (redrawList = true) => {
    drawStage();
    if (redrawList) drawList();
    queueSave();
  };

  const button = (text, onclick, title) => el('button', { type: 'button', className: 'btn-icon', textContent: text, title: title || text, onclick });

  function itemCard(item, index) {
    const own = new URL(item.url).origin === location.origin;
    const numberField = (label, key) => el('label', {}, `${label} `, el('input', {
      className: 'cv-input cv-num', type: 'number', value: item[key], disabled: item.locked,
      onchange: (e) => { item[key] = Math.round(Number(e.target.value) || 0); change(false); }
    }));
    const move = (step) => {
      const [moved] = canvas.items.splice(index, 1);
      canvas.items.splice(index + step, 0, moved);
      change();
    };

    const name = el('input', { className: 'cv-input', value: item.name, maxLength: 40, ariaLabel: 'Nama', onchange: (e) => { item.name = e.target.value; change(false); } });
    const front = button('▲', () => move(1), 'Ke depan');
    const back = button('▼', () => move(-1), 'Ke belakang');
    front.disabled = index === canvas.items.length - 1;
    back.disabled = index === 0;

    // Terkunci: ukuran, posisi, dan hapus dimatikan supaya tidak berubah tak sengaja
    const full = button('⛶ Penuh', () => { Object.assign(item, { x: 0, y: 0, w: canvas.width, h: canvas.height }); change(); }, 'Penuhi canvas');
    const remove = button('🗑 Hapus', () => {
      if (!confirm(`Hapus "${item.name}" dari canvas?`)) return;
      canvas.items.splice(index, 1);
      change();
    });
    full.disabled = remove.disabled = item.locked;

    const head = el('div', { className: 'cv-row' }, name,
      button(item.visible ? '👁 Tampil' : '🚫 Sembunyi', () => { item.visible = !item.visible; change(); }),
      button(item.locked ? '🔒 Terkunci' : '🔓 Bebas', () => { item.locked = !item.locked; change(); }),
      front, back,
      button('↻ Muat ulang', () => api(`/api/canvas/reload/${item.id}${query}`, 'POST').catch(e => status(e.message))),
      full, remove);

    const url = el('input', {
      className: 'cv-input', value: item.url, ariaLabel: 'URL', style: 'width:100%; margin-top:8px; font-family:var(--font-mono);',
      onchange: async (e) => {
        try {
          const checked = await api('/api/canvas/check', 'POST', { url: e.target.value });
          Object.assign(item, checked);
          change();
        } catch (error) {
          status(error.message);
          e.target.value = item.url;
        }
      }
    });

    const volume = own
      ? el('label', {}, 'Volume ', el('input', {
          type: 'range', min: 0, max: 100, value: item.volume,
          onchange: (e) => { item.volume = Number(e.target.value); queueSave(); }
        }))
      : el('span', { textContent: 'Volume: atur di layanan asal URL ini' });

    const card = el('div', { className: `cv-item${item.id === selected ? ' selected' : ''}` }, head, url,
      el('div', { className: 'cv-row', style: 'margin-top:8px;' },
        numberField('X', 'x'), numberField('Y', 'y'), numberField('Lebar', 'w'), numberField('Tinggi', 'h'), volume));

    if (item.frame === 'blocked') {
      card.append(el('p', { className: 'cv-note cv-warn', textContent: '⚠ Situs ini menolak dimuat di canvas. Pasang sebagai browser source terpisah di OBS.' }));
    } else if (item.frame === 'unknown') {
      card.append(el('p', { className: 'cv-note', textContent: 'Belum bisa dipastikan apakah situs ini bisa tampil. Cek di pratinjau.' }));
    }
    return card;
  }

  function drawList() {
    const cards = canvas.items.map(itemCard).reverse();
    $('list').replaceChildren(...(cards.length ? cards : [el('p', { className: 'cv-note', textContent: 'Belum ada URL.' })]));
  }

  function drawSize() {
    const size = `${canvas.width}x${canvas.height}`;
    $('width').value = canvas.width;
    $('height').value = canvas.height;
    $('preset').value = [...$('preset').options].some(o => o.value === size) ? size : 'custom';
    $('sizeHint').textContent = `${canvas.width} × ${canvas.height}`;
  }

  const drawAll = () => { drawSize(); drawStage(); drawList(); };

  function setSize(width, height) {
    canvas.width = Math.min(7680, Math.max(100, Math.round(width) || canvas.width));
    canvas.height = Math.min(7680, Math.max(100, Math.round(height) || canvas.height));
    drawSize();
    change(false);
  }

  $('preset').onchange = (e) => {
    if (e.target.value !== 'custom') setSize(...e.target.value.split('x').map(Number));
  };
  $('width').onchange = () => setSize(Number($('width').value), canvas.height);
  $('height').onchange = () => setSize(canvas.width, Number($('height').value));

  $('addForm').onsubmit = async (event) => {
    event.preventDefault();
    $('addButton').disabled = true;
    status('Memeriksa URL...');
    try {
      const { url, frame } = await api('/api/canvas/check', 'POST', { url: $('addUrl').value });
      const item = {
        id: Math.random().toString(36).slice(2, 10),
        name: $('addName').value.trim() || new URL(url).hostname,
        url, frame, x: 0, y: 0, w: canvas.width, h: canvas.height, visible: true, locked: false, volume: 100
      };
      canvas.items.push(item);
      selected = item.id;
      $('addForm').reset();
      change();
    } catch (error) {
      status(error.message);
    }
    $('addButton').disabled = false;
  };

  // Overlay StreamPulse milik akun: sekali klik, tanpa menempel URL
  function addPreset({ name, path, w, h }) {
    // Promosi memakai tema dan jadwal yang terakhir diatur di halaman /promo pada browser ini
    if (path.startsWith('/promo-overlay')) {
      let saved = {};
      try { saved = JSON.parse(localStorage.getItem('streampulse_promo')) || {}; } catch (_) {}
      const { posisi, ukuran, ...settings } = saved;
      path = `${path}&${new URLSearchParams(settings)}`;
      if (settings.susunan === 'tumpuk') [w, h] = [460, 380];
    }
    const width = Math.min(w, canvas.width);
    const height = Math.min(h, canvas.height);
    const item = {
      id: Math.random().toString(36).slice(2, 10),
      name, url: location.origin + path, frame: 'ok',
      x: Math.round((canvas.width - width) / 2), y: Math.round((canvas.height - height) / 2),
      w: width, h: height, visible: true, locked: false, volume: 100
    };
    canvas.items.push(item);
    selected = item.id;
    change();
  }

  async function loadPresets() {
    const presets = await api('/api/canvas/presets').catch(() => []);
    $('presets').append(...presets.map((preset) =>
      el('button', { type: 'button', className: 'btn-icon', textContent: `+ ${preset.name}`, onclick: () => addPreset(preset) })));
  }

  $('copyUrl').onclick = () => navigator.clipboard.writeText($('obsUrl').value)
    .then(() => status('URL disalin'), () => { $('obsUrl').select(); });

  addEventListener('resize', () => canvas && drawStage());
  addEventListener('beforeunload', (e) => { if (dirty) { save(); e.preventDefault(); } });

  // Pindah canvas: simpan dulu perubahan yang tertunda, baru muat halaman canvas satunya
  for (const tab of document.querySelectorAll('#tabs a')) {
    const active = tab.dataset.mode === mode;
    tab.classList.toggle('btn-primary', active);
    if (active) tab.setAttribute('aria-current', 'page');
    tab.onclick = async (event) => {
      event.preventDefault();
      if (dirty) await save();
      if (!dirty) location.href = tab.href;
    };
  }

  async function start() {
    if (!token) return location.replace('/studio?auth=1');
    try {
      canvas = await api(`/api/canvas${query}`);
    } catch (error) {
      if (error.status === 401) return location.replace('/studio?auth=1');
      if (error.status === 403) return location.replace('/');
      document.documentElement.removeAttribute('data-gate');
      return status(error.message);
    }
    document.documentElement.removeAttribute('data-gate');
    $('obsUrl').value = `${location.origin}/canvas-overlay?id=${canvas.key}`;
    $('preview').src = `/canvas-overlay?id=${canvas.key}&preview=1`;
    drawAll();
    loadPresets();

    // Ikuti perubahan dari dock, kecuali sedang ada perubahan lokal yang belum tersimpan
    const socket = io({ transports: ['websocket', 'polling'] });
    socket.on('connect', () => socket.emit('watch_canvas', canvas.key));
    socket.on('canvas_update', (next) => {
      if (dirty || dragging || JSON.stringify(next) === JSON.stringify(canvas)) return;
      if (document.activeElement?.closest('#list')) return;
      canvas = next;
      drawAll();
    });
  }

  start();
})();
