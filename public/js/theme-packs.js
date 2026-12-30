// Dibuat oleh scripts/build-theme-packs.cjs. Maskot dipilih tetap berdasarkan nama penonton.
window.ThemePacks = (function () {
  const packs = {"animal":{"dir":"animals","ext":"png","names":["cat","dog","bunny","panda","fox","bear","frog","koala"]},"hantu":{"dir":"hantu","ext":"svg","names":["pocong","tuyul","boo","kunti"]},"angkasa":{"dir":"angkasa","ext":"svg","names":["astronot","alien","robot","planet"]},"jajanan":{"dir":"jajanan","ext":"svg","names":["klepon","onde","lapis","dadar"]},"dino":{"dir":"dino","ext":"png","names":["trex","bronto","trike","stego","ptero","ankylo","raptor","telur"]}};
  function index(name, count = 4) {
    let hash = 0;
    for (const ch of String(name || '').toLowerCase()) hash = (hash * 31 + ch.codePointAt(0)) >>> 0;
    return hash % count;
  }
  const has = theme => Object.prototype.hasOwnProperty.call(packs, theme);
  const src = (theme, name) => {
    const pack = packs[theme];
    return `/images/${pack.dir}/${pack.names[index(name, pack.names.length)]}.${pack.ext}`;
  };

  // Tandai kartu dengan hewan pemilik gambarnya, supaya telinga, ekor, dan warnanya ikut
  const mark = img => {
    const card = img.closest('.overlay-item, .spotlight-card, .tt-alert-card');
    if (!card) return;
    const found = /\/images\/(?:animals|dino)\/([a-z]+)\.png/.exec(img.getAttribute('src') || '');
    if (found) card.dataset.animal = found[1];
    else if (/avatar/i.test(img.className)) delete card.dataset.animal;
  };
  new MutationObserver(changes => {
    for (const change of changes) {
      if (change.type === 'attributes') { if (change.target.tagName === 'IMG') mark(change.target); continue; }
      for (const node of change.addedNodes) {
        if (node.nodeType !== 1) continue;
        if (node.tagName === 'IMG') mark(node);
        else node.querySelectorAll('img').forEach(mark);
      }
    }
  }).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['src'] });

  return { has, index, src };
})();
