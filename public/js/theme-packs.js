// Dibuat oleh scripts/build-theme-packs.cjs. Maskot dipilih tetap berdasarkan nama penonton.
window.ThemePacks = (function () {
  const packs = {"animal":{"dir":"animals","names":["cat","dog","bunny","panda"]},"hantu":{"dir":"hantu","names":["pocong","tuyul","boo","kunti"]},"angkasa":{"dir":"angkasa","names":["astronot","alien","robot","planet"]},"jajanan":{"dir":"jajanan","names":["klepon","onde","lapis","dadar"]},"dino":{"dir":"dino","names":["trex","trike","telur","bronto"]}};
  function index(name) {
    let hash = 0;
    for (const ch of String(name || '').toLowerCase()) hash = (hash * 31 + ch.codePointAt(0)) >>> 0;
    return hash % 4;
  }
  const has = theme => Object.prototype.hasOwnProperty.call(packs, theme);
  return { has, index, src: (theme, name) => `/images/${packs[theme].dir}/${packs[theme].names[index(name)]}.svg` };
})();
