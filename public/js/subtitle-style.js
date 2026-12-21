/* Pilihan tema subtitle (halaman /subtitle dan panel admin). Setiap perubahan langsung disimpan dan dikirim ke overlay. */
(function () {
  'use strict';
  const themes = window.SUBTITLE_THEMES;
  const frame = document.getElementById('subPreviewFrame');
  const list = document.getElementById('subThemes');
  if (!themes || !frame || !list) return;

  const status = document.getElementById('subStyleStatus');
  const inputs = [...document.querySelectorAll('#subStyle [data-style]')];
  const api = window.subtitleApi;
  let style = null;
  let saveTimer = null;

  // Pratinjau digambar seukuran kanvas OBS lalu diperkecil, supaya proporsinya sama persis
  const fit = () => { frame.style.transform = `scale(${frame.parentElement.clientWidth / 1920})`; };
  new ResizeObserver(fit).observe(frame.parentElement);

  function sync() {
    inputs.forEach(input => {
      const value = style[input.dataset.style];
      if (input.type === 'checkbox') input.checked = value;
      else input.value = value;
    });
    [...list.children].forEach(button => {
      const active = button.dataset.theme === style.theme;
      button.style.borderColor = active ? 'var(--primary)' : '';
      button.style.background = active ? 'rgba(99, 102, 241, 0.2)' : '';
      button.setAttribute('aria-pressed', active);
    });
  }

  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(async () => {
      const res = await fetch(`${api.base}/style`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...api.headers() },
        body: JSON.stringify(style)
      }).catch(() => null);
      status.textContent = res?.ok ? 'Tersimpan. Overlay di OBS langsung ikut berubah.' : 'Gagal menyimpan tampilan.';
    }, 250);
  }

  async function load() {
    if (style || !api.token()) return;
    const res = await fetch(api.base, { headers: api.headers() }).catch(() => null);
    if (!res?.ok) return;
    const data = await res.json();
    style = data.style;
    frame.src = `/subtitle-overlay?demo=1&id=${encodeURIComponent(data.id)}`;
    sync();
  }

  Object.entries(themes).forEach(([key, theme]) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'btn-icon';
    button.dataset.theme = key;
    button.textContent = theme.name;
    // Memilih tema memakai warna dan susunan bawaannya; ukuran, posisi, dan jeda tetap
    button.addEventListener('click', () => {
      if (!style) return;
      const { color, accent, align, lines, bg, uppercase } = theme;
      // Mode per kata: jumlah baris berarti jumlah kata, jadi tidak ikut bawaan tema
      style = { ...style, theme: key, color, accent, align, lines: style.stack ? style.lines : lines, bg, uppercase };
      sync();
      save();
    });
    list.append(button);
  });

  inputs.forEach(input => input.addEventListener('input', () => {
    if (!style) return;
    const key = input.dataset.style;
    style[key] = input.type === 'checkbox' ? input.checked : input.type === 'range' || key === 'lines' ? Number(input.value) : input.value;
    if (key === 'stack') {
      style.lines = style.stack ? Math.max(style.lines, 4) : Math.min(style.lines, 2);
      sync();
    }
    save();
  }));

  document.querySelector('.nav-item[data-tab="tabSubtitle"]')?.addEventListener('click', load);
  if (api.startNow) load();
})();
