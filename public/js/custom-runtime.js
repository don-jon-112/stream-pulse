// Menjalankan HTML/CSS/JS buatan sendiri di iframe sandbox tanpa allow-same-origin, sehingga kodenya
// tidak bisa membaca token atau data StreamPulse. Komunikasi hanya lewat postMessage.
const DOCUMENT = `<!DOCTYPE html><meta charset="UTF-8">
<style>html,body{margin:0;width:100%;height:100%;overflow:hidden;background:transparent}#root{width:100%;height:100%}</style>
<style id="user"></style><div id="root"></div>
<script>
(() => {
  const root = document.getElementById('root');
  const queue = [];
  let config = null, timer = null, busy = false, volume = 1;

  const escape = (value) => String(value).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
  const fill = (template, data) => template.replace(/\\{(\\w+)\\}/g, (all, key) => Object.hasOwn(data, key) ? escape(data[key]) : '');
  const setVolume = () => root.querySelectorAll('audio,video').forEach((m) => { m.volume = volume; });

  function render(data) {
    root.innerHTML = fill(config.html, data);
    setVolume();
    try { new Function('data', 'root', config.js)(data, root); }
    catch (error) { console.error('[Custom Overlay JS]', error); }
  }

  function next() {
    const data = queue.shift();
    busy = Boolean(data);
    if (!data) return;
    render(data);
    timer = setTimeout(() => { root.replaceChildren(); timer = setTimeout(next, 300); }, config.duration * 1000);
  }

  addEventListener('message', (e) => {
    if (e.source !== parent) return;
    const message = e.data || {};
    if (message.type === 'sp-init') {
      clearTimeout(timer);
      queue.length = 0;
      busy = false;
      config = message.config;
      document.getElementById('user').textContent = config.css;
      root.replaceChildren();
      if (config.persistent) render({});
    } else if (message.type === 'sp-event' && config) {
      if (config.persistent) return render(message.data);
      if (queue.length < 30) queue.push(message.data);
      if (!busy) next();
    } else if (message.type === 'sp-volume') {
      volume = Math.min(1, Math.max(0, Number(message.volume) || 0));
      setVolume();
    }
  });
})();
<\/script>`;

// Mengisi container dengan kotak sandbox. load() mengganti kode, event() memicunya.
export function createRuntime(container) {
  const frame = document.createElement('iframe');
  frame.setAttribute('sandbox', 'allow-scripts');
  frame.setAttribute('allow', 'autoplay');
  frame.title = 'Custom overlay';
  frame.style.cssText = 'width:100%;height:100%;border:0;background:transparent;color-scheme:normal';
  const send = (message) => frame.contentWindow?.postMessage(message, '*');
  let config = null;
  let ready = false;
  frame.addEventListener('load', () => {
    ready = true;
    if (config) send({ type: 'sp-init', config });
  });
  frame.srcdoc = DOCUMENT;
  container.replaceChildren(frame);

  return {
    load(overlay) {
      config = {
        html: overlay.html, css: overlay.css, js: overlay.js, duration: overlay.duration,
        persistent: overlay.triggers.includes('always')
      };
      if (ready) send({ type: 'sp-init', config });
    },
    event: (data) => send({ type: 'sp-event', data }),
    volume: (volume) => send({ type: 'sp-volume', volume }),
    frame
  };
}
