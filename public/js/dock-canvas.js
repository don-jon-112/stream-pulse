/* Kontrol Canvas di dock. Tombolnya hanya muncul untuk akun yang diizinkan server. */
(() => {
  const openButton = document.getElementById('btn-dock-canvas');
  const modal = document.getElementById('dock-canvas-modal');
  const list = document.getElementById('dock-canvas-list');
  const note = document.getElementById('dock-canvas-note');
  if (!openButton || !modal) return;

  const token = () => new URLSearchParams(location.search).get('token') || localStorage.getItem('streampulse_user_token') || '';

  const api = async (path, method = 'GET', body) => {
    const res = await fetch(path, {
      method,
      headers: { 'x-user-token': token(), 'Content-Type': 'application/json' },
      body: body && JSON.stringify(body)
    });
    if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'Server tidak merespons');
    return res.json();
  };

  const el = (tag, props = {}, ...children) => {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...children);
    return node;
  };

  const fail = (error) => { note.textContent = error.message; };

  function render(canvas) {
    note.textContent = canvas.items.length ? '' : 'Belum ada URL. Tambahkan di menu Canvas pada web StreamPulse.';
    list.replaceChildren(...canvas.items.map((item) => {
      const update = (body) => api(`/api/canvas/item/${item.id}`, 'POST', body).then(render).catch(fail);
      const row = el('div', { style: 'display:flex; flex-wrap:wrap; gap:6px; align-items:center; padding:6px 0; border-bottom:1px solid var(--border-subtle);' },
        el('span', { textContent: item.name, style: 'flex:1; min-width:90px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;' }),
        el('button', { type: 'button', className: 'dock-btn-cancel', textContent: item.visible ? '👁 Tampil' : '🚫 Sembunyi', onclick: () => update({ visible: !item.visible }) }),
        el('button', { type: 'button', className: 'dock-btn-cancel', textContent: '↻', title: 'Muat ulang', onclick: () => api(`/api/canvas/reload/${item.id}`, 'POST').catch(fail) }));
      // Volume hanya bisa untuk overlay StreamPulse sendiri
      if (new URL(item.url).origin === location.origin) {
        row.append(el('input', {
          type: 'range', min: 0, max: 100, value: item.volume, ariaLabel: `Volume ${item.name}`, style: 'width:100%;',
          onchange: (e) => update({ volume: Number(e.target.value) })
        }));
      }
      return row;
    }));
    return canvas;
  }

  openButton.onclick = () => {
    modal.style.display = 'flex';
    api('/api/canvas').then(render).catch(fail);
  };
  const close = () => { modal.style.display = 'none'; };
  document.getElementById('btn-close-canvas-modal').onclick = close;
  modal.addEventListener('click', (e) => { if (e.target === modal) close(); });

  if (token()) api('/api/canvas').then(() => { openButton.hidden = false; }).catch(() => {});
})();
