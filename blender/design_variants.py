# Tiga alternatif gaya kucing: A mochi, B ramping semi-realistis, C low-poly origami.
# Jalankan: blender -b --factory-startup -P blender/design_variants.py
_src = open('D:/AI/StreamChat/blender/design_cat.py', encoding='utf8').read()
exec(_src[:_src.index('os.makedirs(DEST')])

def paint_base(y_front=-0.05, cream_z=0.09):
    def fn(p):
        c = FUR
        if p.y > -0.05:
            c = mix(c, FUR_DARK, (math.sin((p.z + p.y * 0.5) * 34) - 0.55) / 0.2 * min(1, max(0, (p.z - 0.3) / 0.1)))
        c = mix(c, CREAM, (cream_z - p.z) / 0.015)
        return c
    return fn

# ---------- A: mochi, satu gumpalan, mata titik ----------
def mochi():
    clear()
    body = blob([((0, 0, 0.36), (0.47, 0.38, 0.36)), ((0, 0, 0.55), (0.37, 0.32, 0.29)), ((0, 0.02, 0.22), (0.50, 0.40, 0.22))], smooth=14, name='mochi')
    def col(p):
        x, y, z = p.x, p.y, p.z
        c = '#fff4e2'
        # topeng jahe di atas dan punggung
        edge = 0.66 - 0.12 * abs(math.sin(x * 7.5)) if y < 0 else 0.30
        c = mix(c, FUR, (z - edge) / 0.012)
        if z > 0.74 and abs(x) < 0.15:
            c = mix(c, FUR_DARK, (math.cos(x * 62) - 0.45) / 0.15)
        return c
    paint(body, col)
    for s in (-1, 1):
        paw = blob([((s * 0.15, -0.37, 0.055), (0.085, 0.09, 0.055))], smooth=2, name='kaki')
        paint(paw, lambda p: '#fff4e2')
        ear_ = blob([((s * 0.24, 0.0, 0.79), (0.095, 0.06, 0.10), (0, math.radians(s * 32), 0))], smooth=2, voxel=0.012, name='telinga')
        paint(ear_, lambda p: FUR)
        inner = sphere(0.045, (s * 0.243, -0.055, 0.795), PINK, None, (0.85, 0.3, 1.0), emit=0.2)
    tail = blob([((0.34 + 0.02 * i, 0.20 - 0.035 * i, 0.10 + 0.004 * i), (0.085, 0.085, 0.08)) for i in range(9)], smooth=6, name='ekor')
    paint(tail, lambda p: FUR_DARK if p.x > 0.47 else FUR)
    bpy.context.view_layer.update()
    for s in (-1, 1):
        disc(body, s * 0.15, 0.50, 0.033, 0.042, 0.016, EYE, 0.002)
        disc(body, s * 0.15 - 0.012, 0.517, 0.010, 0.011, 0.005, '#ffffff', 0.02, emit=2.0)
        disc(body, s * 0.25, 0.43, 0.058, 0.030, 0.006, PINK, 0.001, emit=0.35)
        line([on(body, 0, 0.452, 0.008), on(body, s * 0.028, 0.428, 0.008), on(body, s * 0.058, 0.452, 0.008)], r=0.007)

# ---------- B: ramping semi-realistis ----------
def ramping():
    clear()
    before = set(bpy.data.objects)
    head = blob([((0, 0, HZ), (0.36, 0.31, 0.29)), ((-0.14, -0.04, HZ - 0.10), (0.21, 0.21, 0.15)), ((0.14, -0.04, HZ - 0.10), (0.21, 0.21, 0.15)), ((0, -0.20, HZ - 0.14), (0.15, 0.14, 0.11))], smooth=6, name='kepala')
    paint(head, head_color)
    bpy.context.view_layer.update()
    outline_objs = [head]
    for s in (-1, 1):
        e = ear(s); e.location = (s * 0.21, 0.02, HZ + 0.20); e.scale = (1.0, 1.0, 1.18)
    for s in (-1, 1):
        x, z = s * 0.14, HZ - 0.02
        c0, n0 = surface(head, x, z)
        q = n0.to_track_quat('-Y', 'Z')
        def bit(dx, dz, bx, bz, d, f, color, tilt=0, **mk):
            o = sphere(1.0, c0 + q @ Vector((dx, -f, dz)), color, None, (bx, d, bz), **mk)
            o.rotation_euler = (q.to_matrix() @ __import__('mathutils').Euler((0, tilt, 0)).to_matrix()).to_euler()
        t = math.radians(-s * 14)
        bit(0, 0, 0.083, 0.060, 0.022, -0.004, LINE, t)
        bit(0, 0, 0.070, 0.049, 0.026, 0.004, '#a8d65a', t, emit=0.45)
        bit(0, 0, 0.018, 0.046, 0.012, 0.030, '#14100c', 0)
        bit(-0.022, 0.016, 0.012, 0.012, 0.006, 0.040, '#ffffff', 0, emit=2.0)
        for k, dz in enumerate((-0.11, -0.15, -0.185)):
            a = on(head, s * 0.12, HZ + dz, 0.01)
            line([a, a + Vector((s * 0.16, -0.02, 0.02 - k * 0.015)), a + Vector((s * 0.34, 0.03, 0.025 - k * 0.045))], '#ffffff', 0.0028)
    disc(head, 0, HZ - 0.10, 0.036, 0.024, 0.022, '#d9697c', 0.004, emit=0.15)
    line([on(head, 0, HZ - 0.125), on(head, 0, HZ - 0.165)], r=0.006)
    for s in (-1, 1):
        line([on(head, 0, HZ - 0.165), on(head, s * 0.04, HZ - 0.19), on(head, s * 0.082, HZ - 0.172)], r=0.006)
    # kecilkan kepala dan naikkan
    bpy.context.view_layer.update()
    k = 0.74
    grp = pivot((0, -0.03, 0.97 - k * HZ), name='grup_kepala'); grp.scale = (k, k, k)
    for o in list(set(bpy.data.objects) - before):
        if o.parent is None and o is not grp: o.parent = grp
    body = blob([((0, 0.03, 0.56), (0.155, 0.15, 0.22)), ((0, 0.04, 0.75), (0.12, 0.12, 0.14)), ((0, 0.10, 0.33), (0.19, 0.22, 0.25)),
                 ((-0.16, 0.12, 0.20), (0.11, 0.21, 0.19)), ((0.16, 0.12, 0.20), (0.11, 0.21, 0.19))], smooth=8, name='badan')
    def bc(p):
        x, y, z = p.x, p.y, p.z
        c = FUR
        if y > 0.02:
            c = mix(c, FUR_DARK, (math.sin((z + y * 0.6) * 38) - 0.5) / 0.2)
        if y < 0.0:
            c = mix(c, CREAM, (1.05 - ell(x, z, 0, 0.55, 0.12, 0.27)) / 0.15)
        return mix(c, CREAM, (0.09 - z) / 0.012)
    paint(body, bc); outline_objs = [body]
    for s in (-1, 1):
        leg = blob([((s * 0.075, -0.10, 0.28), (0.052, 0.055, 0.27)), ((s * 0.078, -0.135, 0.043), (0.066, 0.095, 0.043))], smooth=4, voxel=0.012, name='kaki')
        paint(leg, bc); outline_objs.append(leg)
        foot = blob([((s * 0.23, -0.05, 0.04), (0.07, 0.14, 0.042))], smooth=2, voxel=0.012, name='telapak')
        paint(foot, bc); outline_objs.append(foot)
    pts = [Vector(v) for v in ((0.05, 0.28, 0.10), (0.33, 0.28, 0.06), (0.42, 0.02, 0.06), (0.30, -0.17, 0.055), (0.10, -0.23, 0.05))]
    balls = []
    for i in range(len(pts) - 1):
        for j in range(9):
            r = 0.058 - 0.004 * i
            balls.append((tuple(pts[i].lerp(pts[i + 1], j / 9)), (r, r, r)))
    balls.append((tuple(pts[-1]), (0.047, 0.047, 0.047)))
    tail = blob(balls, smooth=6, voxel=0.012, name='ekor')
    paint(tail, lambda p: FUR_DARK if math.sin((p.x + p.y) * 30) > 0.55 or (p - pts[-1]).length < 0.09 else FUR)
    for o in outline_objs + [tail, head]: outline(o, 0.006)

# ---------- C: low-poly origami ----------
def facet(o, ratio):
    d = o.modifiers.new('d', 'DECIMATE'); d.ratio = ratio
    dg = bpy.context.evaluated_depsgraph_get()
    new = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    o.modifiers.clear(); o.data = new
    for p in new.polygons: p.use_smooth = False

def paint_faces(o, fn):
    """Satu warna per bidang supaya tepi warnanya tegas."""
    me = o.data
    col = me.color_attributes.new('warna', 'FLOAT_COLOR', 'CORNER')
    for p in me.polygons:
        c = srgb(fn(p.center))
        for i in p.loop_indices: col.data[i].color = c
    me.materials.clear(); me.materials.append(vc_mat())

def origami():
    clear()
    def make(parts, fn, ratio, name, smooth=3):
        o = blob(parts, voxel=0.025, smooth=smooth, name=name); facet(o, ratio); paint_faces(o, fn); return o
    def hc(p):
        x, y, z = p.x, p.y, p.z - HZ
        c = FUR
        if y < -0.12 and min(ell(x, z, 0, -0.19, 0.22, 0.14), ell(x, z, 0, -0.10, 0.09, 0.12)) < 1: c = CREAM
        if z > 0.19 and y < 0.1 and (abs(x) < 0.04 or 0.09 < abs(x) < 0.15): c = FUR_DARK
        if abs(x) > 0.30 and -0.12 < z < -0.02: c = FUR_DARK
        return c
    head = make([((0, 0, HZ), (0.42, 0.35, 0.33)), ((-0.20, -0.03, HZ - 0.12), (0.26, 0.25, 0.17)), ((0.20, -0.03, HZ - 0.12), (0.26, 0.25, 0.17))], hc, 0.022, 'kepala', 8)
    def bc(p):
        if p.z < 0.10: return CREAM
        if p.y < -0.08 and ell(p.x, p.z, 0, 0.28, 0.14, 0.22) < 1: return CREAM
        if p.y > 0.05 and math.sin((p.z + p.y * 0.6) * 30) > 0.5: return FUR_DARK
        return FUR
    make([((0, 0.03, 0.33), (0.22, 0.20, 0.25)), ((0, 0.08, 0.23), (0.25, 0.25, 0.20)), ((-0.19, 0.08, 0.16), (0.14, 0.20, 0.16)), ((0.19, 0.08, 0.16), (0.14, 0.20, 0.16))], bc, 0.035, 'badan')
    for s in (-1, 1):
        make([((s * 0.095, -0.14, 0.19), (0.075, 0.075, 0.17)), ((s * 0.095, -0.17, 0.055), (0.095, 0.115, 0.058))], bc, 0.07, 'kaki')
    pts = [Vector(v) for v in ((0.05, 0.25, 0.12), (0.34, 0.30, 0.11), (0.48, 0.15, 0.25), (0.45, 0.10, 0.50))]
    balls = []
    for i in range(3):
        for j in range(8): balls.append((tuple(pts[i].lerp(pts[i + 1], j / 8)), (0.08, 0.08, 0.08)))
    make(balls, lambda p: CREAM if (p - pts[-1]).length < 0.16 else FUR, 0.04, 'ekor')
    for s in (-1, 1):
        for w, h, d, yy, color in ((0.16, 0.30, 0.08, 0.0, FUR), (0.09, 0.19, 0.01, -0.074, PINK)):
            bm = bmesh.new()
            vs = [bm.verts.new(v) for v in ((-w, -d, 0), (w, -d, 0), (w, d, 0), (-w, d, 0))]
            tip = bm.verts.new((s * w * 0.35, 0 if color == FUR else 0.05, h))
            for i in range(4): bm.faces.new((vs[i], vs[(i + 1) % 4], tip))
            bm.faces.new(vs[::-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
            me = bpy.data.meshes.new('telinga'); bm.to_mesh(me); bm.free()
            o = bpy.data.objects.new('telinga', me); bpy.context.scene.collection.objects.link(o)
            o.location = (s * 0.235, yy + 0.02, HZ + (0.23 if color == FUR else 0.27)); o.rotation_euler = (0, math.radians(s * 27), 0)
            me.materials.append(mat(color, rough=0.75, emit=0.12))
    bpy.context.view_layer.update()
    def gem(x, z, rx, rz, d, lift, color, **mk):
        loc, nor = surface(head, x, z)
        bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=1, radius=1.0)
        me = bpy.data.meshes.new('g'); bm.to_mesh(me); bm.free()
        o = bpy.data.objects.new('g', me); bpy.context.scene.collection.objects.link(o)
        o.location = loc + nor * lift; o.scale = (rx, d, rz); o.rotation_euler = nor.to_track_quat('-Y', 'Z').to_euler()
        me.materials.append(mat(color, rough=0.35, **mk))
    for s in (-1, 1):
        gem(s * 0.16, HZ - 0.02, 0.075, 0.09, 0.04, 0.012, EYE)
        gem(s * 0.16 - 0.02, HZ + 0.015, 0.024, 0.026, 0.012, 0.062, '#ffffff', emit=2.0)
        for k, dz in enumerate((-0.12, -0.17)):
            a = on(head, s * 0.29, HZ + dz, 0.012)
            line([a, a + Vector((s * 0.19, 0, 0.01 - k * 0.04))], '#ffffff', 0.005)
    gem(0, HZ - 0.12, 0.036, 0.026, 0.03, 0.012, '#ff6f8a', emit=0.2)
    for s in (-1, 1):
        line([on(head, 0, HZ - 0.145, 0.016), on(head, s * 0.04, HZ - 0.19, 0.016), on(head, s * 0.082, HZ - 0.16, 0.016)], r=0.008)

def stage2(yaw):
    stage(yaw)
    cam = bpy.context.scene.camera
    cam.data.ortho_scale = 1.50; cam.location.z += 0.03

os.makedirs(DEST, exist_ok=True)
for name, fn in (('a', mochi), ('b', ramping), ('c', origami)):
    for view, yaw in (('depan', 0), ('serong', -38)):
        fn(); stage2(yaw); render(f'{DEST}/gaya_{name}_{view}.png')
print('SELESAI')
