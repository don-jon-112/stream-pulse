// Penggambar avatar PNGTuber, dipakai overlay OBS dan pratinjau di halaman manager.

// Karakter contoh bawaan (dipakai selama gambar idle belum diunggah)
const sample = (mouthOpen, blink) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
  <path d="M30 195c0-60 8-160 70-160s70 100 70 160z" fill="#6366f1"/>
  <circle cx="100" cy="30" r="10" fill="#f59e0b"/>
  ${blink
    ? '<path d="M62 95h24M114 95h24" stroke="#14141c" stroke-width="7" stroke-linecap="round"/>'
    : '<circle cx="74" cy="94" r="11" fill="#14141c"/><circle cx="126" cy="94" r="11" fill="#14141c"/>'}
  ${mouthOpen
    ? '<ellipse cx="100" cy="131" rx="20" ry="17" fill="#14141c"/><ellipse cx="100" cy="140" rx="11" ry="6" fill="#fb7185"/>'
    : '<path d="M84 128q16 12 32 0" stroke="#14141c" stroke-width="7" fill="none" stroke-linecap="round"/>'}
</svg>`)}`;

const SAMPLE = { idle: sample(false, false), talk: sample(true, false), idleBlink: sample(false, true), talkBlink: sample(true, true) };

const CSS = `
.png-avatar { position: relative; width: 100%; height: 100%; }
.png-avatar img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; object-position: bottom; visibility: hidden; }
.png-avatar img.on { visibility: visible; }
.png-avatar.flip img { transform: scaleX(-1); }
.png-avatar.dim img { filter: brightness(.6); }
.png-avatar.talking img { filter: none; }
.png-avatar.talking.fx-bounce { animation: png-bounce .35s ease-in-out infinite; }
.png-avatar.talking.fx-shake { animation: png-shake .18s linear infinite; }
@keyframes png-bounce { 50% { transform: translateY(-3%); } }
@keyframes png-shake { 25% { transform: translateX(-1%); } 75% { transform: translateX(1%); } }`;

export function createAvatar(container) {
  if (!document.getElementById('png-avatar-style')) {
    document.head.append(Object.assign(document.createElement('style'), { id: 'png-avatar-style', textContent: CSS }));
  }
  const box = document.createElement('div');
  // Semua gambar dimuat sekaligus lalu ditukar lewat visibility, supaya tidak berkedip saat ganti
  const images = Object.fromEntries(Object.keys(SAMPLE).map((slot) => [slot, box.appendChild(Object.assign(new Image(), { alt: '' }))]));
  container.replaceChildren(box);

  let config = { settings: { effect: 'bounce', dim: true }, images: {} };
  let talking = false;
  let blinking = false;

  function draw() {
    const set = config.images.idle ? config.images : SAMPLE;
    const mouth = talking ? 'talk' : 'idle';
    const slot = blinking && set[`${mouth}Blink`] ? `${mouth}Blink` : set[mouth] ? mouth : 'idle';
    for (const [name, image] of Object.entries(images)) image.classList.toggle('on', name === slot);
    box.className = `png-avatar fx-${config.settings.effect}${config.settings.dim ? ' dim' : ''}${config.settings.flip ? ' flip' : ''}${talking ? ' talking' : ''}`;
  }

  function load(next) {
    config = next;
    const set = config.images.idle ? config.images : SAMPLE;
    for (const [slot, image] of Object.entries(images)) {
      const url = set[slot];
      if (!url) image.removeAttribute('src');
      else if (image.getAttribute('src') !== url) image.src = url;
    }
    draw();
  }

  (function blink() {
    setTimeout(() => {
      blinking = true;
      draw();
      setTimeout(() => { blinking = false; draw(); blink(); }, 140);
    }, 2000 + Math.random() * 4000);
  })();

  load(config);
  return {
    load,
    talk(value) { if (talking !== value) { talking = value; draw(); } }
  };
}
