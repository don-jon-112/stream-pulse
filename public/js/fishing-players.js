// Daftar pemain untuk halaman admin: siapa di kolam, antre, atau sedang kumpul like; tendang; atur pancingan bot.
// Dipakai bersama oleh halaman web (fishing.html) dan aplikasi Mancing Bareng (control.html).
const RODS = ['Biasa', 'Fiber', 'Emas', 'Legendaris'];

const css = `
#plList { max-height: 460px; overflow-y: auto; padding-right: 4px; }
.pl-head { margin: 10px 0 4px; font-size: 12px; font-weight: 700; opacity: .75; text-transform: uppercase; }
.pl-row { display: grid; grid-template-columns: minmax(0, 1.5fr) minmax(0, 1.5fr) auto auto; gap: 8px; align-items: center; padding: 6px 8px; margin-bottom: 4px; border-radius: 10px; background: rgba(127, 127, 127, .14); font-size: 13px; }
.pl-row b { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.pl-row small { display: block; opacity: .75; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.pl-row select, .pl-row button { font: inherit; font-size: 12px; padding: 4px 8px; border-radius: 8px; border: 1px solid rgba(127, 127, 127, .5); background: transparent; color: inherit; cursor: pointer; }
.pl-row button.kick:hover { background: #e11d48; border-color: #e11d48; color: #fff; }
.pl-empty { opacity: .7; font-size: 13px; padding: 6px 0; }
@media (max-width: 560px) { .pl-row { grid-template-columns: 1fr auto; } .pl-row > :nth-child(2) { grid-column: 1; } }
`;

function el(tag, props = {}, ...kids) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...kids);
  return node;
}

export function setupPlayers({ api, onError = () => {} }) {
  const list = document.getElementById('plList');
  const count = document.getElementById('plCount');
  if (!list) return;
  document.head.append(el('style', { textContent: css }));

  const act = (promise) => promise.then(load).catch(onError);

  function row(p) {
    const rod = p.bot
      ? el('select', { title: 'Pancingan bot' }, ...RODS.map((name, i) => el('option', { value: i, textContent: '🎣 ' + name, selected: i === p.rod })))
      : el('span', { textContent: '🎣 ' + RODS[p.rod] });
    if (p.bot) rod.addEventListener('change', () => act(api('rod', { id: p.id, rod: Number(rod.value) })));
    const kick = el('button', { type: 'button', className: 'kick', textContent: 'Tendang', title: 'Keluarkan dari kolam; harus antre lagi' });
    kick.addEventListener('click', () => act(api('kick', { id: p.id })));
    const detail = p.where === 'kolam' ? `${p.seat} · ${p.status}` : p.status;
    const stat = p.where === 'join' ? '' : `🎣 ${p.casts} lemparan · 🐟 ${p.fish} · ⭐ ${p.points.toLocaleString('id-ID')}`;
    return el('div', { className: 'pl-row' },
      el('div', {}, el('b', { textContent: (p.bot ? '🤖 ' : '') + p.name }), el('small', { textContent: stat })),
      el('div', {}, el('b', { textContent: detail }), el('small', { textContent: p.where === 'kolam' ? `duduk ${p.minutes} mnt · diam ${p.idle} mnt` : '' })),
      rod, kick);
  }

  async function load() {
    // Jangan membangun ulang saat pilihan pancingan sedang dibuka
    if (list.contains(document.activeElement) && document.activeElement.tagName === 'SELECT') return;
    const { players, botRod } = await api('players');
    const groups = [['kolam', '🎣 Sedang memancing'], ['antre', '⏳ Antre kursi'], ['join', '❤️ Mengumpulkan like']];
    const nodes = [];
    for (const [where, title] of groups) {
      const rows = players.filter(p => p.where === where);
      if (!rows.length) continue;
      nodes.push(el('div', { className: 'pl-head', textContent: `${title} (${rows.length})` }), ...rows.map(row));
    }
    list.replaceChildren(...(nodes.length ? nodes : [el('div', { className: 'pl-empty', textContent: 'Belum ada yang bermain.' })]));
    if (count) count.textContent = `${players.filter(p => p.bot).length} bot simulasi dari ${players.length} orang`;
    const select = document.getElementById('botRod');
    if (select && document.activeElement !== select) select.value = botRod;
  }

  const add = document.getElementById('btnAddBots');
  if (add) add.addEventListener('click', () => act(api('simulate', { action: 'add', count: Number(document.getElementById('botCount').value) || 1 })));
  const select = document.getElementById('botRod');
  if (select) select.addEventListener('change', () => act(api('simulate', { action: 'botrod', rod: select.value })));

  load().catch(onError);
  setInterval(() => { if (!document.hidden) load().catch(() => {}); }, 3000);
}
