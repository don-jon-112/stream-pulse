# Latar panggung Shelter Meong bergaya origami.  blender -b --factory-startup -P blender/stage.py
exec(open('D:/AI/StreamChat/blender/scene.py', encoding='utf8').read())
import json, random

# Semua bentuk dari scene.py dibuat bersudut: bola jadi ikosahedron, silinder segi enam, kotak tanpa bevel bulat.
_cyl, _rbox = cyl, rbox
def sphere(r, loc, color, parent=None, scale=(1, 1, 1), name='s', **mk):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=1, radius=r)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = _link(bpy.data.objects.new(name, me)); o.scale = scale
    return _finish(o, me, color, parent, loc, (0, 0, 0), smooth=False, **mk)
def cyl(r1, r2, depth, loc, color, parent=None, rot=(0, 0, 0), seg=6, name='c', **mk):
    return _cyl(r1, r2, depth, loc, color, parent, rot, seg=seg, name=name, smooth=False, **mk)
def rbox(size, loc, color, parent=None, bevel=0.03, rot=(0, 0, 0), name='b', segs=1, **mk):
    return _rbox(size, loc, color, parent, bevel, rot, name, segs=1, smooth=False, **mk)

def shade(h, k):
    c = [int(h[i:i + 2], 16) for i in (1, 3, 5)]
    return '#%02x%02x%02x' % tuple(max(0, min(255, int(v * (1 + k)))) for v in c)

def paper(origin, u, v, nu, nv, color, relief, amount=0.07, seed=7, **mk):
    """Bidang segitiga seperti kertas lipat: titik digeser acak, tiap warna sedikit berbeda."""
    rnd = random.Random(seed)
    o0, U, V = Vector(origin), Vector(u), Vector(v)
    N = U.cross(V).normalized()
    pts = []
    for j in range(nv + 1):
        row = []
        for i in range(nu + 1):
            inner = 0 < i < nu and 0 < j < nv
            a = (i + (rnd.uniform(-0.3, 0.3) if inner else 0)) / nu
            b = (j + (rnd.uniform(-0.3, 0.3) if inner else 0)) / nv
            row.append(o0 + U * a + V * b + N * (rnd.uniform(-relief, relief) if inner else 0))
        pts.append(row)
    buckets = {}
    for j in range(nv):
        for i in range(nu):
            a, b, c, d = pts[j][i], pts[j][i + 1], pts[j + 1][i + 1], pts[j + 1][i]
            for tri in ((a, b, c), (a, c, d)):
                buckets.setdefault(rnd.randrange(5), []).append(tri)
    for k, tris in buckets.items():
        verts = [p for t in tris for p in t]
        me = bpy.data.meshes.new('kertas'); me.from_pydata(verts, [], [(3 * n, 3 * n + 1, 3 * n + 2) for n in range(len(tris))]); me.update()
        o = _link(bpy.data.objects.new('kertas', me)); me.materials.append(mat(shade(color, (k - 2) * amount / 2), **mk))

def star(x, y, z, r, color):
    sphere(r, (x, y, z), color, None, (1, 0.4, 1.35), emit=0.7)

def build_stage():
    # lantai dan dinding kertas
    paper((-8, -6, 0), (16, 0, 0), (0, 16, 0), 20, 20, '#d9a46c', 0.012, 0.09, seed=3, rough=0.8)
    paper((-7, 10, 0), (14, 0, 0), (0, 0, 9), 14, 10, '#9fd3c7', 0.14, 0.07, seed=5, rough=0.9)
    rbox((14, 0.25, 0.35), (0, 9.85, 0.18), '#5f9e95', None, 0.02)
    # jendela
    for wx in (-2.7, 2.7):
        rbox((1.9, 0.12, 2.3), (wx, 9.75, 2.6), '#f6e2c0', None, 0.03)
        paper((wx - 0.8, 9.66, 1.6), (1.6, 0, 0), (0, 0, 2.0), 3, 4, '#bfe8ff', 0.02, 0.06, seed=int(wx * 3) + 20, emit=0.8)
        rbox((0.08, 0.1, 2.0), (wx, 9.62, 2.6), '#f6e2c0', None, 0.0)
        for s in (-1, 1): cyl(0.3, 0.05, 2.4, (wx + s * 1.1, 9.6, 2.6), '#e8776f', None, seg=4)
    # papan nama
    rbox((3.6, 0.14, 1.0), (0, 9.7, 4.35), '#ffcf6b', None, 0.04)
    text('SHELTER MEONG', (0, 9.6, 4.45), '#5a2c1a', 0.4, None, extrude=0.03)
    text('ADOPSI KUCING', (0, 9.6, 4.07), '#a5522f', 0.22, None, extrude=0.02)
    # rak, pohon kucing, tanaman, kasur di belakang
    shelf(-3.5, 9.5, 1.9, 1.5); shelf(3.5, 9.5, 2.0, 1.5)
    cat_tree(-3.6, 7.6, 2.3, '#f2b38a', '#8a6fd1'); cat_tree(3.7, 7.9, 2.0, '#f2d38a', '#e8776f')
    for px, py, s in ((-2.3, 8.9, 1.0), (2.3, 8.8, 0.9), (-3.4, 4.4, 0.85), (3.5, 4.8, 0.8)): plant(px, py, s)
    bed(-1.6, 8.0, '#e8776f'); bed(1.7, 7.2, '#6d9dc5'); bed(-3.0, 5.8, '#f2c14e')
    # bendera segitiga
    cols = ['#e8776f', '#f2c14e', '#6d9dc5', '#7bc67b', '#b784d9']
    for k in range(17):
        x = -4 + k * 0.5
        cyl(0.16, 0.001, 0.3, (x, 8.6, 5.2 - 0.35 * math.sin(k / 16 * math.pi)), cols[k % 5], None, seg=3, rot=(math.pi, 0, 0))
    for x, z, r, c in ((-2.0, 5.0, 0.09, '#fff0b0'), (2.2, 5.2, 0.07, '#fff0b0'), (-3.3, 4.2, 0.07, '#ffd1e0'), (3.2, 4.0, 0.09, '#ffd1e0')): star(x, 9.5, z, r, c)
    # panggung kucing bintang
    cyl(1.02, 0.92, 0.16, (0, 0, 0.08), '#8a5fc4', None, seg=10)
    cyl(0.86, 0.80, 0.12, (0, 0, 0.20), '#ffd166', None, seg=10)
    cyl(0.66, 0.66, 0.03, (0, 0, 0.27), '#e8776f', None, seg=10)
    for k in range(10):
        a = 2 * math.pi * (k + 0.5) / 10
        sphere(0.06, (0.95 * math.cos(a), 0.95 * math.sin(a), 0.18), '#fff6c8', None, emit=2.5)
    # alas penjaga dan pengadopsi
    for s, c in ((-1, '#6d9dc5'), (1, '#7bc67b')):
        cyl(0.46, 0.46, 0.04, (s * 1.55, 0.35, 0.02), c, None, seg=8)
    # benang wol di depan
    sphere(0.14, (-1.35, -1.1, 0.14), '#e8776f', None); sphere(0.11, (1.4, -1.3, 0.11), '#6d9dc5', None)

clear()
build_stage()
lights(sun=1.9, fill=110, ambient=0.82)
cam = cam_setup(lens=70, loc=(0.0, -9.0, 3.5), target=(0.0, 0.0, 1.79))
sc = bpy.context.scene
sc.render.image_settings.file_format = 'JPEG'; sc.render.image_settings.quality = 90; sc.render.image_settings.color_mode = 'RGB'
render(OUT + '/bg.jpg')

def anchor(p):
    a = project(cam, p); b = project(cam, (p[0] + 1, p[1], p[2]))
    return {'x': a[0], 'y': a[1], 'ppm': round(b[0] - a[0], 2)}
tab = []
for y in range(-4, 11):
    a = anchor((0, y, 0)); tab.append({'y': y, 'sx0': a['x'], 'fy': a['y'], 'ppm': a['ppm']})
json.dump({'w': 1080, 'h': 1920, 'rows': tab, 'star': anchor((0, 0, 0.28)), 'guard': anchor((-1.55, 0.35, 0.04)), 'adopter': anchor((1.55, 0.35, 0.04))},
          open(OUT + '/layout.json', 'w'))
print('SELESAI')
