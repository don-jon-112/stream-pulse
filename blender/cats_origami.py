# Kucing gaya origami (low-poly) untuk 40 model katalog.
# blender -b --factory-startup -P blender/cats_origami.py -- sheet   (lembar desain)
# blender -b --factory-startup -P blender/cats_origami.py -- game    (sprite public/shelter/cats)
import bpy, bmesh, math, json, sys, os
from mathutils import Vector
exec(open('D:/AI/StreamChat/blender/common.py', encoding='utf8').read())

PINK = '#ffb3c6'
HZ = 0.80

def rgb(h): return [int(h.lstrip('#')[i:i + 2], 16) for i in (0, 2, 4)]
def lum(h):
    r, g, b = srgb(h)[:3]; return 0.3 * r + 0.59 * g + 0.11 * b
def shade(h, k):
    t = 0 if k < 0 else 255; k = abs(k)
    return '#%02x%02x%02x' % tuple(int(c + (t - c) * k) for c in rgb(h))
def ell(x, z, cx, cz, rx, rz): return math.hypot((x - cx) / rx, (z - cz) / rz)

def palette(c):
    c1, c2, pat = c['c1'], c['c2'], c['pattern']
    light = shade(c2, 0.6) if lum(c2) > 0.3 else c2
    P = {'pat': pat, 'base': c1, 'belly': light, 'mark': shade(c1, -0.22), 'point': None, 'paw': light, 'ear': c1}
    if pat == 'plain': P['mark'] = None
    if pat == 'tuxedo': P.update(belly='#f8f5ef', paw='#f8f5ef', mark=None)
    if pat == 'calico': P.update(base='#f8f4ec', belly='#ffffff', paw='#ffffff', ear='#e8913c', mark=None,
                                 patch=('#e8913c' if lum(c1) > 0.7 or lum(c1) < 0.05 else c1, '#35313d'))
    if pat == 'siam':
        dark, light = (c1, c2) if lum(c1) < lum(c2) else (c2, c1)
        P.update(base=light, belly=shade(light, 0.3), point=dark, paw=dark, ear=dark, mark=None)
    if lum(P['base']) < 0.04: P['base'] = shade(P['base'], 0.08)   # hitam pekat: beri sedikit terang agar bidangnya terbaca
    return P

# ---------- pembuat bentuk ----------
_vc = None
def vc_mat():
    m = bpy.data.materials.new('bulu'); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    a = nt.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'warna'
    nt.links.new(a.outputs['Color'], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = 0.75
    nt.links.new(a.outputs['Color'], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = 0.12
    return m

def paint_faces(o, fn):
    me = o.data
    col = me.color_attributes.new('warna', 'FLOAT_COLOR', 'CORNER')
    for p in me.polygons:
        c = srgb(fn(p.center))
        for i in p.loop_indices: col.data[i].color = c
    me.materials.clear(); me.materials.append(vc_mat())

def make(parts, fn, ratio, name, smooth=3, voxel=0.025):
    """Gabungan bola -> satu permukaan -> disederhanakan jadi bidang-bidang datar."""
    bm = bmesh.new()
    for center, scale in parts:
        tmp = bmesh.new(); bmesh.ops.create_icosphere(tmp, subdivisions=3, radius=1.0)
        bmesh.ops.scale(tmp, vec=Vector(scale), verts=tmp.verts); bmesh.ops.translate(tmp, vec=Vector(center), verts=tmp.verts)
        me = bpy.data.meshes.new('t'); tmp.to_mesh(me); tmp.free(); bm.from_mesh(me); bpy.data.meshes.remove(me)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    r = o.modifiers.new('r', 'REMESH'); r.mode = 'VOXEL'; r.voxel_size = voxel
    s = o.modifiers.new('s', 'SMOOTH'); s.iterations = smooth; s.factor = 0.6
    d = o.modifiers.new('d', 'DECIMATE'); d.ratio = ratio
    new = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    o.modifiers.clear(); o.data = new
    for p in new.polygons: p.use_smooth = False
    paint_faces(o, fn)
    return o

def line(points, color, r=0.008):
    cu = bpy.data.curves.new('garis', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = 1; cu.use_fill_caps = True
    sp = cu.splines.new('POLY'); sp.points.add(len(points) - 1)
    for i, pt in enumerate(points): sp.points[i].co = (*pt, 1)
    o = bpy.data.objects.new('garis', cu); bpy.context.scene.collection.objects.link(o)
    cu.materials.append(mat(color, rough=0.8, emit=0.3))
    return o

def surface(o, x, z):
    hit, loc, nor, _ = o.ray_cast(Vector((x, -3, z)), Vector((0, 1, 0)))
    return (loc, nor) if hit else (Vector((x, -0.35, z)), Vector((0, -1, 0)))

def on(o, x, z, lift=0.014):
    loc, nor = surface(o, x, z); return loc + nor * lift

def gem(at, nor, rx, rz, d, color, **mk):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=1, radius=1.0)
    me = bpy.data.meshes.new('g'); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new('g', me); bpy.context.scene.collection.objects.link(o)
    o.location = at; o.scale = (rx, d, rz); o.rotation_euler = nor.to_track_quat('-Y', 'Z').to_euler()
    me.materials.append(mat(color, rough=0.35, **mk))
    return o

def triangle(side, pos, w, h, d, color, tipy=0.0):
    bm = bmesh.new()
    vs = [bm.verts.new(v) for v in ((-w, -d, 0), (w, -d, 0), (w, d, 0), (-w, d, 0))]
    tip = bm.verts.new((side * w * 0.35, tipy, h))
    for i in range(4): bm.faces.new((vs[i], vs[(i + 1) % 4], tip))
    bm.faces.new(vs[::-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new('telinga'); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new('telinga', me); bpy.context.scene.collection.objects.link(o)
    o.location = pos; o.rotation_euler = (0, math.radians(side * 27), 0)
    me.materials.append(mat(color, rough=0.75, emit=0.12))
    return o

# ---------- kepala ----------
def head_group(P, rarity, mood, at, scale=1.0, tilt=(0, 0, 0)):
    """Buat kepala di (0,0,HZ) lalu pindahkan sehingga pusatnya berada di `at`."""
    before = set(bpy.data.objects)
    def col(p):
        x, y, z = p.x, p.y, p.z - HZ
        c = P['base']
        if P['pat'] == 'calico':
            if x < -0.10 and z > 0.02: c = P['patch'][0]
            if x > 0.14 and z > 0.08: c = P['patch'][1]
        muzzle = y < -0.12 and min(ell(x, z, 0, -0.19, 0.22, 0.14), ell(x, z, 0, -0.10, 0.09, 0.12)) < 1
        if P['point'] and y < -0.1 and ell(x, z, 0, -0.09, 0.30, 0.24) < 1: c = P['point']
        if muzzle and P['pat'] != 'plain' and not P['point']: c = P['belly']
        if muzzle and P['pat'] == 'plain': c = shade(P['base'], 0.35)
        if P['pat'] == 'belang':
            if z > 0.19 and y < 0.1 and (abs(x) < 0.04 or 0.09 < abs(x) < 0.15): c = P['mark']
            if abs(x) > 0.30 and (-0.12 < z < -0.03 or 0.04 < z < 0.10): c = P['mark']
        if P['pat'] == 'tuxedo' and y < -0.15 and abs(x) < 0.035 + max(0, -z) * 0.4 and z < 0.14: c = P['belly']
        return c
    head = make([((0, 0, HZ), (0.42, 0.35, 0.33)), ((-0.20, -0.03, HZ - 0.12), (0.26, 0.25, 0.17)), ((0.20, -0.03, HZ - 0.12), (0.26, 0.25, 0.17))], col, 0.022, 'kepala', 8)
    for s in (-1, 1):
        outer = P['ear']
        if P['pat'] == 'calico' and s > 0: outer = P['patch'][1]
        triangle(s, (s * 0.235, 0.02, HZ + 0.23), 0.16, 0.30, 0.08, outer)
        triangle(s, (s * 0.235, -0.054, HZ + 0.27), 0.09, 0.19, 0.01, PINK, 0.05)
    bpy.context.view_layer.update()

    under_eye = P['point'] or P['base']
    dark_fur = lum(under_eye) < 0.12
    muzzle_col = P['point'] or (shade(P['base'], 0.35) if P['pat'] == 'plain' else P['belly'])
    ink = '#f7ead9' if lum(muzzle_col) < 0.12 else '#4a2418'
    lid = '#f7ead9' if dark_fur else '#3a1c12'
    eye = {'common': '#24140e', 'rare': '#123a7a', 'epic': '#3d1670', 'legendary': '#7a4a00'}[rarity]
    ring = {'common': '#ffe08a' if dark_fur else None, 'rare': '#7fd0ff', 'epic': '#d9a8ff', 'legendary': '#ffd34d'}[rarity]
    EZ = HZ - 0.02
    for s in (-1, 1):
        x = s * 0.16
        loc, nor = surface(head, x, EZ)
        if mood in ('normal', 'sedih', 'meong'):
            if ring: gem(loc + nor * 0.008, nor, 0.092, 0.108, 0.036, ring, emit=0.45)
            gem(loc + nor * 0.022, nor, 0.075, 0.09, 0.04, eye)
            gem(loc + nor * 0.062 + Vector((-0.02, 0, 0.035)), nor, 0.024, 0.027, 0.012, '#ffffff', emit=2.0)
        elif mood == 'senang':
            line([on(head, x - 0.08, EZ - 0.03, 0.022), on(head, x, EZ + 0.045, 0.028), on(head, x + 0.08, EZ - 0.03, 0.022)], lid, 0.019)
        else:
            line([on(head, x - 0.075, EZ + 0.005, 0.022), on(head, x, EZ - 0.038, 0.026), on(head, x + 0.075, EZ + 0.005, 0.022)], lid, 0.016)
        if mood == 'sedih':
            line([on(head, x - s * 0.085, EZ + 0.19, 0.022), on(head, x + s * 0.07, EZ + 0.135, 0.022)], lid, 0.014)
            if s > 0:
                tl, tn = surface(head, x + 0.055, EZ - 0.14)
                gem(tl + tn * 0.04, tn, 0.03, 0.045, 0.025, '#7fd3ff', emit=0.7)
        for k, dz in enumerate((-0.12, -0.17)):
            a = on(head, s * 0.29, HZ + dz, 0.014)
            line([a, a + Vector((s * 0.19, 0, 0.01 - k * 0.04))], '#ffffff', 0.0055)
        if mood == 'senang':
            pl, pn = surface(head, s * 0.27, HZ - 0.13)
            gem(pl + pn * 0.006, pn, 0.06, 0.035, 0.012, '#ff9db0', emit=0.3)
    nl, nn = surface(head, 0, HZ - 0.115)
    gem(nl + nn * 0.014, nn, 0.038, 0.028, 0.03, '#ff6f8a', emit=0.2)
    mz = HZ - 0.145
    if mood in ('senang', 'meong'):
        ml, mn = surface(head, 0, mz - 0.06)
        gem(ml + mn * 0.006, mn, 0.06, 0.058 if mood == 'meong' else 0.048, 0.026, '#6e1c2c')
        gem(ml + mn * 0.028 + Vector((0, 0, -0.022)), mn, 0.036, 0.022, 0.012, '#ff8496', emit=0.2)
    elif mood == 'sedih':
        line([on(head, -0.06, mz - 0.075, 0.02), on(head, 0, mz - 0.04, 0.02), on(head, 0.06, mz - 0.075, 0.02)], ink, 0.0095)
    else:
        for s in (-1, 1):
            line([on(head, 0, mz, 0.02), on(head, s * 0.042, mz - 0.045, 0.02), on(head, s * 0.086, mz - 0.012, 0.02)], ink, 0.0095)
    bpy.context.view_layer.update()
    grp = pivot((at[0], at[1], at[2] - HZ * scale), name='grup_kepala'); grp.scale = (scale,) * 3; grp.rotation_euler = tilt
    if tilt[0] or tilt[1]:
        # miringkan terhadap pusat kepala, bukan terhadap lantai
        c = Vector((0, 0, HZ * scale)); grp.location = Vector(at) - (grp.rotation_euler.to_matrix() @ c)
    for o in list(set(bpy.data.objects) - before):
        if o is not grp and o.parent is None: o.parent = grp
    return grp

def collar(rarity, at, tilt=9, r=0.19):
    col = {'common': '#e8455f', 'rare': '#3d8bff', 'epic': '#a24be8', 'legendary': '#ffc21f'}[rarity]
    torus(r, 0.03, at, col, None, rot=(math.radians(tilt), 0, 0), emit=0.2, smooth=False)
    nl = (at[0], at[1] - r - 0.02, at[2] - 0.055)
    gem(Vector(nl), Vector((0, -1, 0)), 0.055, 0.055, 0.045, '#ffcf3f', metal=0.6, emit=0.3)

# ---------- badan per pose ----------
def body_color(P, front_y, belly_z):
    def fn(p):
        c = P['base']
        if P['pat'] == 'calico':
            if p.x < -0.06 and p.z > 0.22: c = P['patch'][0]
            if p.x > 0.08 and p.y > 0.02: c = P['patch'][1]
        if p.y < front_y and ell(p.x, p.z, 0, belly_z, 0.14, 0.22) < 1: c = P['belly']
        if P['pat'] == 'belang' and p.y > 0.05 and math.sin((p.z + p.y * 0.6) * 30) > 0.5: c = P['mark']
        if p.z < 0.10: c = P['paw']
        return c
    return fn

def tail(P, pts, r=0.08):
    pts = [Vector(v) for v in pts]
    balls = []
    for i in range(len(pts) - 1):
        for j in range(8): balls.append((tuple(pts[i].lerp(pts[i + 1], j / 8)), (r, r, r)))
    balls.append((tuple(pts[-1]), (r, r, r)))
    def fn(p):
        c = P['point'] or P['base']
        if P['pat'] == 'calico': c = P['patch'][0] if p.z > 0.25 else P['patch'][1]
        if P['pat'] == 'belang' and math.sin((p.x + p.y + p.z) * 24) > 0.55: c = P['mark']
        if (p - pts[-1]).length < 0.16 and P['pat'] in ('belang', 'tuxedo', 'plain'): c = P['belly']
        return c
    make(balls, fn, 0.04, 'ekor')

def sit_body(P):
    make([((0, 0.03, 0.33), (0.22, 0.20, 0.25)), ((0, 0.08, 0.23), (0.25, 0.25, 0.20)), ((-0.19, 0.08, 0.16), (0.14, 0.20, 0.16)), ((0.19, 0.08, 0.16), (0.14, 0.20, 0.16))], body_color(P, -0.08, 0.28), 0.035, 'badan')
    leg_col = lambda p: P['paw'] if p.z < (0.19 if P['point'] else 0.10) else (P['belly'] if P['pat'] == 'tuxedo' and p.z < 0.16 else P['base'])
    for s in (-1, 1):
        make([((s * 0.095, -0.14, 0.19), (0.075, 0.075, 0.17)), ((s * 0.095, -0.17, 0.055), (0.095, 0.115, 0.058))], leg_col, 0.07, 'kaki')

def build(cat, pose):
    P = palette(cat); rar = cat['rarity']
    if pose == 'sit' or pose in ('normal', 'senang', 'sedih', 'tidur', 'meong'):
        mood = 'normal' if pose == 'sit' else pose
        sit_body(P)
        tail(P, ((0.05, 0.25, 0.12), (0.34, 0.30, 0.11), (0.48, 0.15, 0.25), (0.45, 0.10, 0.50)))
        head_group(P, rar, mood, (0, 0, HZ))
        collar(rar, (0, 0.0, 0.50))
    elif pose == 'meow':
        sit_body(P)
        tail(P, ((0.05, 0.25, 0.12), (0.30, 0.34, 0.16), (0.40, 0.25, 0.42), (0.36, 0.16, 0.66)))
        head_group(P, rar, 'meong', (0, -0.02, 0.83), tilt=(math.radians(-10), math.radians(9), 0))
        collar(rar, (0, 0.0, 0.51))
    elif pose == 'loaf':
        make([((0, 0.08, 0.22), (0.36, 0.36, 0.23)), ((0, 0.18, 0.24), (0.33, 0.30, 0.22))], body_color(P, -0.10, 0.16), 0.03, 'badan')
        for s in (-1, 1):
            make([((s * 0.14, -0.24, 0.055), (0.095, 0.10, 0.055))], lambda p: P['paw'], 0.08, 'kaki')
        tail(P, ((0.10, 0.40, 0.09), (0.40, 0.24, 0.085), (0.42, -0.08, 0.085), (0.22, -0.24, 0.085)), 0.072)
        head_group(P, rar, 'tidur', (0, -0.12, 0.54), tilt=(math.radians(6), 0, 0))
        collar(rar, (0, -0.11, 0.24), 4, 0.21)
    else:   # walkA / walkB: berdiri, menghadap -Y
        k = 1 if pose == 'walkA' else -1
        def bc(p):
            c = P['base']
            if P['pat'] == 'calico':
                if p.y < -0.05 and p.z > 0.38: c = P['patch'][0]
                if p.y > 0.14 and p.z > 0.30: c = P['patch'][1]
            if p.z < 0.30: c = P['belly']
            if P['pat'] == 'belang' and p.z > 0.38 and math.sin(p.y * 30) > 0.45: c = P['mark']
            return c
        make([((0, 0.06, 0.38), (0.22, 0.36, 0.19)), ((0, -0.14, 0.42), (0.19, 0.20, 0.19))], bc, 0.035, 'badan')
        leg_col = lambda p: P['paw'] if p.z < (0.17 if P['point'] else 0.09) else P['base']
        for x, y, sw in ((-0.13, -0.20, 1), (0.13, -0.20, -1), (-0.13, 0.25, -1), (0.13, 0.25, 1)):
            dy = 0.11 * sw * k
            lift = 0.05 if sw * k < 0 else 0.0
            make([((x, y + dy * t, 0.34 - 0.29 * t + lift * t), (0.07, 0.07, 0.085)) for t in (0, 0.33, 0.66, 1.0)] + [((x, y + dy - 0.035, 0.045 + lift), (0.08, 0.10, 0.048))], leg_col, 0.06, 'kaki')
        tail(P, ((0, 0.36, 0.45), (0, 0.55, 0.58), (0.02 * k, 0.55, 0.80), (0.05 * k, 0.45, 0.90)), 0.068)
        head_group(P, rar, 'normal', (0, -0.34, 0.66 + (0.015 if k > 0 else 0)), scale=0.82, tilt=(0, 0, math.radians(-42)))
        collar(rar, (0, -0.30, 0.45), 30, 0.16)
    if rar == 'legendary':
        top = {'loaf': (0, -0.12, 1.16), 'walkA': (0, -0.34, 1.20), 'walkB': (0, -0.34, 1.20)}.get(pose, (0, 0, 1.42))
        torus(0.17, 0.025, top, '#ffe27a', None, emit=3.0, smooth=False)

# ---------- render ----------
def wrap(yaw, s=1.0):
    root = pivot((0, 0, 0), name='putar')
    for o in list(bpy.context.scene.collection.objects):
        if o is not root and o.parent is None and o.type not in ('CAMERA', 'LIGHT'): o.parent = root
    root.rotation_euler = (0, 0, math.radians(yaw)); root.scale = (s,) * 3

def scene_setup(w, h, ortho, center_z, elev, samples):
    sc = setup(w, h, samples)
    e = math.radians(elev)
    ortho_camera(ortho, (0, -10 * math.cos(e), center_z + 10 * math.sin(e)), (math.radians(90 - elev), 0, 0))
    lights(sun=2.0, fill=45, ambient=0.75)
    for o in sc.collection.objects:
        if o.type == 'LIGHT': o.data.use_shadow = False
    return sc

cats = json.load(open('D:/AI/StreamChat/blender/catalog.json', encoding='utf8'))
mode = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else 'sheet'
only = sys.argv[sys.argv.index('--') + 2:] if '--' in sys.argv else []

if mode == 'sheet':
    DEST = 'D:/AI/StreamChat/blender/design'
    os.makedirs(DEST, exist_ok=True)
    jahe = cats[1]
    def shot(pose, yaw, path):
        clear(); build(jahe, pose); wrap(yaw)
        scene_setup(720, 760, 1.50, 0.66, 7, 48)
        sphere(1.0, (0, 0.03, -0.012), '#d9c3a4', None, (0.46, 0.34, 0.012), alpha=0.55)
        render(path)
    for name, yaw in (('depan', 0), ('serong', -38), ('samping', -90), ('belakang', 180)):
        shot('normal', yaw, f'{DEST}/tampak_{name}.png')
    for mood in ('normal', 'senang', 'sedih', 'tidur'):
        shot(mood, 0, f'{DEST}/wajah_{mood}.png')
    clear(); build(jahe, 'normal'); bpy.ops.wm.save_as_mainfile(filepath=f'{DEST}/kucing_origami.blend')
elif mode == 'stage':
    DEST = f'{OUT}/cats'
    for c in cats:
        if only and c['id'] not in only: continue
        for mood in ('normal', 'senang', 'sedih', 'tidur', 'meong'):
            clear(); build(c, mood); wrap(-12, 0.56)
            scene_setup(640, 640, 1.0, 0.40, 9, 32)
            render(f'{DEST}/{c["id"]}_st_{mood}.png')
else:
    DEST = f'{OUT}/cats'
    POSES = (('sit', -22), ('walkA', 90), ('walkB', 90), ('loaf', -22), ('meow', -22))
    for c in cats:
        if only and c['id'] not in only: continue
        for pose, yaw in POSES:
            clear(); build(c, pose); wrap(yaw, 0.56)
            # kaki berada pada 90% tinggi gambar, sama seperti yang dipakai overlay
            sc = scene_setup(384, 384, 1.0, 0.40, 9, 24)
            render(f'{DEST}/{c["id"]}_{pose}.png')
print('SELESAI')
