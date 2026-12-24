// Kontrak widget: mount(root, ctx) dipanggil dengan shadow root-nya sendiri dan mengembalikan
// { update(config), destroy() }. ctx = { socket, config, signal }; signal batal saat widget dilepas.
// Kotak contoh ini dipakai sampai widget aslinya dipindahkan.
export function mount(root, { config }) {
  root.innerHTML = `
    <style>
      div { box-sizing: border-box; width: 100%; height: 100%; display: flex; flex-direction: column;
        align-items: center; justify-content: center; gap: 6px; overflow: hidden;
        border: 3px dashed #818cf8; border-radius: 16px; background: rgba(17, 24, 39, 0.6);
        color: #fff; font: 700 28px/1.2 system-ui, sans-serif; }
      small { font-size: 18px; font-weight: 500; opacity: 0.75; }
    </style>
    <div><span></span><small></small></div>`;
  const [name, size] = [root.querySelector('span'), root.querySelector('small')];
  const update = (next) => {
    name.textContent = next.type.toUpperCase();
    size.textContent = `${next.w} × ${next.h} di (${next.x}, ${next.y})`;
  };
  update(config);
  return { update, destroy: () => root.replaceChildren() };
}
