# Desain kucing baru (chibi mulus). Dijalankan: blender -b --factory-startup -P blender/design_cat.py
import bpy, bmesh, math
from mathutils import Vector
exec(open('D:/AI/StreamChat/blender/common.py', encoding='utf8').read())

DEST = 'D:/AI/StreamChat/blender/design'

FUR = '#f59a3c'; FUR_DARK = '#c9661f'; CREAM = '#fff1da'; PINK = '#ff9db0'; LINE = '#4a2418'; EYE = '#2a1710'

def outline_mat():
    m = bpy.data.materials.new('garis'); m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial'); em = nt.nodes.new('ShaderNodeEmission')
    em.inputs['Color'].default_value = srgb(LINE); nt.links.new(em.outputs[0], out.inputs['Surface'])
    m.use_backface_culling = True
    return m

def outline(o, t=0.012):
    o.data.materials.append(outline_mat())
    md = o.modifiers.new('garis', 'SOLIDIFY'); md.thickness = t; md.offset = 1
    md.use_flip_normals = True; md.material_offset = len(o.data.materials) - 1; md.use_rim = False

def vc_mat():
    m = bpy.data.materials.new('bulu'); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    a = nt.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'warna'
    nt.links.new(a.outputs['Color'], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = 0.75
    nt.links.new(a.outputs['Color'], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = 0.12
    return m

def blob(parts, voxel=0.018, smooth=6, name='blob'):
    """Gabungkan beberapa bola/kapsul jadi satu permukaan mulus."""
    bm = bmesh.new()
    for center, scale, *rot in parts:
        tmp = bmesh.new(); bmesh.ops.create_icosphere(tmp, subdivisions=4, radius=1.0)
        bmesh.ops.scale(tmp, vec=Vector(scale), verts=tmp.verts)
        if rot:
            from mathutils import Euler
            bmesh.ops.rotate(tmp, verts=tmp.verts, matrix=Euler(rot[0]).to_matrix())
        bmesh.ops.translate(tmp, vec=Vector(center), verts=tmp.verts)
        me = bpy.data.meshes.new('t'); tmp.to_mesh(me); tmp.free(); bm.from_mesh(me); bpy.data.meshes.remove(me)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    r = o.modifiers.new('r', 'REMESH'); r.mode = 'VOXEL'; r.voxel_size = voxel
    s = o.modifiers.new('s', 'SMOOTH'); s.iterations = smooth; s.factor = 0.6
    dg = bpy.context.evaluated_depsgraph_get()
    new = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    o.modifiers.clear(); o.data = new
    for p in new.polygons: p.use_smooth = True
    return o

def paint(o, fn):
    me = o.data
    col = me.color_attributes.new('warna', 'FLOAT_COLOR', 'POINT')
    for i, v in enumerate(me.vertices):
        col.data[i].color = srgb(fn(v.co))
    me.materials.clear(); me.materials.append(vc_mat())

def mix(a, b, t):
    t = max(0.0, min(1.0, t))
    ca = [int(a[i:i+2], 16) for i in (1, 3, 5)]; cb = [int(b[i:i+2], 16) for i in (1, 3, 5)]
    return '#%02x%02x%02x' % tuple(int(x + (y - x) * t) for x, y in zip(ca, cb))

def ell(x, z, cx, cz, rx, rz):
    return math.hypot((x - cx) / rx, (z - cz) / rz)

# ---- warna bulu berdasarkan posisi (depan = -Y) ----
HZ = 0.80   # pusat kepala
def head_color(p):
    x, y, z = p.x, p.y, p.z - HZ
    c = FUR
    # tiga belang dahi
    for cx, w, low in ((0.0, 0.035, 0.17), (-0.115, 0.028, 0.22), (0.115, 0.028, 0.22)):
        if z > low and y < 0.12:
            k = (w * min(1, (z - low) / 0.07) - abs(x - cx)) / 0.008
            c = mix(c, FUR_DARK, k)
    # belang pipi
    for s in (-1, 1):
        for zz in (-0.02, -0.11):
            if x * s > 0.29:
                c = mix(c, FUR_DARK, (0.022 - abs(z - zz - (abs(x) - 0.29) * 0.25)) / 0.008 * min(1, (abs(x) - 0.29) / 0.05))
    # moncong krem
    if y < -0.1:
        d = min(ell(x, z, -0.075, -0.17, 0.14, 0.11), ell(x, z, 0.075, -0.17, 0.14, 0.11), ell(x, z, 0, -0.23, 0.17, 0.11))
        c = mix(c, CREAM, (1.04 - d) / 0.08)
    return c

def body_color(p):
    x, y, z = p.x, p.y, p.z
    c = FUR
    if y > -0.02 and z > 0.2:
        for yy, zz in ((0.0, 0.43), (0.12, 0.37), (0.22, 0.27)):
            k = (0.026 - abs((z - zz) + (y - yy) * 0.55)) / 0.009
            c = mix(c, FUR_DARK, k * min(1, max(0, (abs(x) - 0.04) / 0.05) + (1 if y > 0.16 else 0)))
    if y < -0.08:
        c = mix(c, CREAM, (1.05 - ell(x, z, 0, 0.27, 0.15, 0.22)) / 0.1)
    # kaus kaki
    c = mix(c, CREAM, (0.085 - z) / 0.012)
    return c

def ear(side):
    """Telinga segitiga membulat dengan isi merah muda."""
    def tri(w, h, d, name):
        bm = bmesh.new()
        base = [(-w, -d, 0), (w, -d, 0), (w, d, 0), (-w, d, 0)]
        vs = [bm.verts.new(v) for v in base]; tip = bm.verts.new((side * w * 0.25, 0, h))
        bm.faces.new(vs[::-1])
        for i in range(4): bm.faces.new((vs[i], vs[(i + 1) % 4], tip))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
        o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
        b = o.modifiers.new('b', 'BEVEL'); b.width = min(d * 0.95, 0.055); b.segments = 4
        for p in me.polygons: p.use_smooth = True
        return o
    root = pivot((side * 0.235, 0.02, HZ + 0.25), name='telinga')
    root.rotation_euler = (math.radians(-4), math.radians(side * 27), 0)
    out = tri(0.155, 0.30, 0.07, 'luar'); out.parent = root; out.data.materials.append(mat(FUR, rough=0.75, emit=0.1)); outline(out, 0.011)
    inn = tri(0.088, 0.19, 0.008, 'dalam'); inn.parent = root; inn.location = (0, -0.068, 0.045)
    for v in inn.data.vertices: v.co.y += v.co.z * 0.233; inn.data.materials.append(mat(PINK, emit=0.2))
    return root

def line(points, color=LINE, r=0.008, parent=None, taper=False):
    cu = bpy.data.curves.new('garis', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = 4; cu.use_fill_caps = True
    sp = cu.splines.new('BEZIER'); sp.bezier_points.add(len(points) - 1)
    for i, pt in enumerate(points):
        bp = sp.bezier_points[i]; bp.co = pt; bp.handle_left_type = bp.handle_right_type = 'AUTO'
        bp.radius = (1.0 if not taper else 0.25 + 0.75 * math.sin(math.pi * (i + 0.5) / len(points)))
    o = bpy.data.objects.new('garis', cu); bpy.context.scene.collection.objects.link(o)
    cu.materials.append(mat(color, rough=0.8, emit=0.25 if color != '#ffffff' else 0.5))
    if parent: o.parent = parent
    return o

def surface(o, x, z):
    """Titik permukaan paling depan (-Y) pada (x, z)."""
    hit, loc, nor, _ = o.ray_cast(Vector((x, -3, z)), Vector((0, 1, 0)))
    return (loc, nor) if hit else (Vector((x, -0.4, z)), Vector((0, -1, 0)))

def on(o, x, z, lift=0.006):
    loc, nor = surface(o, x, z)
    return loc + nor * lift

def disc(head, x, z, rx, rz, depth, color, lift=0.0, **mk):
    loc, nor = surface(head, x, z)
    s = sphere(1.0, loc + nor * lift, color, None, (rx, depth, rz), **mk)
    s.rotation_euler = nor.to_track_quat('-Y', 'Z').to_euler()
    return s

def face(head, mood):
    out = []
    EX, EZ = 0.155, HZ - 0.02
    for s in (-1, 1):
        x = s * EX
        if mood in ('normal', 'sedih', 'kaget'):
            rx, rz = (0.078, 0.095) if mood != 'kaget' else (0.084, 0.104)
            c0, n0 = surface(head, x, EZ)
            q = n0.to_track_quat('-Y', 'Z')
            def bit(dx, dz, bx, bz, d, f, color, **mk):
                o = sphere(1.0, c0 + q @ Vector((dx, f, dz)), color, None, (bx, d, bz), **mk)
                o.rotation_euler = q.to_euler()
            bit(0, 0, rx + 0.009, rz + 0.009, 0.03, -0.004, LINE)
            bit(0, 0, rx, rz, 0.036, 0.004, EYE, rough=0.5)
            if mood != 'kaget':
                bit(0, -0.042, rx * 0.66, rz * 0.42, 0.012, 0.034, '#c9771f', emit=0.6)
                bit(0, -0.022, rx * 0.56, rz * 0.40, 0.012, 0.040, EYE, rough=0.5)
                bit(-0.024, 0.036, 0.028, 0.032, 0.012, 0.046, '#ffffff', emit=2.0)
                bit(0.028, -0.034, 0.012, 0.013, 0.008, 0.050, '#ffffff', emit=2.0)
            else:
                bit(-0.02, 0.03, 0.022, 0.026, 0.012, 0.046, '#ffffff', emit=2.0)
        elif mood == 'senang':
            line([on(head, x - 0.075, EZ - 0.02, 0.012), on(head, x, EZ + 0.045, 0.014), on(head, x + 0.075, EZ - 0.02, 0.012)], r=0.017)
        elif mood == 'tidur':
            line([on(head, x - 0.07, EZ, 0.012), on(head, x, EZ - 0.038, 0.012), on(head, x + 0.07, EZ, 0.012)], r=0.014)
        if mood == 'sedih':
            line([on(head, x - s * 0.075, EZ + 0.165, 0.014), on(head, x + s * 0.06, EZ + 0.115, 0.014)], r=0.012, taper=True)
            if s > 0:
                loc = on(head, x + 0.05, EZ - 0.12, 0.028)
                sphere(0.03, loc, '#7fd3ff', None, (1, 0.6, 1.35), emit=0.8)
        # pipi merona
        disc(head, s * 0.27, HZ - 0.14, 0.062, 0.034, 0.008, PINK, 0.001, emit=0.35)
        # kumis
        for k, dz in enumerate((-0.11, -0.165)):
            a = on(head, s * 0.285, HZ + dz, 0.008)
            line([a, a + Vector((s * 0.11, -0.01, 0.012 - k * 0.012)), a + Vector((s * 0.2, 0.01, 0.004 - k * 0.034))], '#ffffff', 0.0042)
    # hidung
    disc(head, 0, HZ - 0.115, 0.032, 0.022, 0.02, '#ff6f8a', 0.006, emit=0.25)
    nz = HZ - 0.138
    if mood in ('normal', 'tidur'):
        line([on(head, 0, nz), on(head, 0, nz - 0.03)], r=0.0065)
        for s in (-1, 1):
            line([on(head, 0, nz - 0.03), on(head, s * 0.035, nz - 0.058), on(head, s * 0.072, nz - 0.03)], r=0.0065)
    elif mood == 'senang':
        disc(head, 0, nz - 0.052, 0.064, 0.05, 0.02, '#7a1f2e', -0.002)
        disc(head, 0, nz - 0.075, 0.042, 0.022, 0.018, '#ff8496', 0.01, emit=0.2)
    elif mood == 'sedih':
        line([on(head, -0.055, nz - 0.07), on(head, 0, nz - 0.035), on(head, 0.055, nz - 0.07)], r=0.0075)
    elif mood == 'kaget':
        disc(head, 0, nz - 0.055, 0.036, 0.046, 0.022, '#7a1f2e', -0.002)

def build(mood='normal'):
    clear()
    head = blob([((0, 0, HZ), (0.435, 0.37, 0.345)), ((-0.17, -0.03, HZ - 0.12), (0.27, 0.27, 0.19)), ((0.17, -0.03, HZ - 0.12), (0.27, 0.27, 0.19))], smooth=10, name='kepala')
    paint(head, head_color)
    # badan duduk: dada, perut, paha
    body = blob([((0, 0.03, 0.33), (0.22, 0.20, 0.25)), ((0, 0.08, 0.23), (0.25, 0.25, 0.20)),
                 ((-0.19, 0.08, 0.16), (0.14, 0.20, 0.16)), ((0.19, 0.08, 0.16), (0.14, 0.20, 0.16))], smooth=5, name='badan')
    paint(body, body_color)
    legs = []
    for s in (-1, 1):
        leg = blob([((s * 0.095, -0.13, 0.20), (0.072, 0.072, 0.17)), ((s * 0.095, -0.165, 0.055), (0.095, 0.115, 0.058))], smooth=4, name='kaki')
        paint(leg, body_color); legs.append(leg)
        foot = blob([((s * 0.255, -0.09, 0.05), (0.09, 0.13, 0.052))], smooth=2, name='telapak')
        paint(foot, body_color); legs.append(foot)
    # ekor melengkung ke samping
    pts = [(0.05, 0.25, 0.12), (0.30, 0.32, 0.10), (0.46, 0.20, 0.20), (0.48, 0.12, 0.40), (0.40, 0.10, 0.52)]
    balls = []
    for i in range(len(pts) - 1):
        a, b = Vector(pts[i]), Vector(pts[i + 1])
        for k in range(8):
            t = (i + k / 8) / (len(pts) - 1)
            r = 0.075 + 0.014 * math.sin(math.pi * t)
            balls.append((tuple(a.lerp(b, k / 8)), (r, r, r)))
    balls.append((pts[-1], (0.08, 0.08, 0.08)))
    tail = blob(balls, smooth=8, name='ekor')
    def tail_color(p):
        d = (p - Vector(pts[-1])).length
        c = mix(FUR, CREAM, (0.14 - d) / 0.02)
        for q in (pts[2], pts[3]):
            c = mix(c, FUR_DARK, (0.045 - (p - Vector(q)).length + 0.05) / 0.015)
        return c
    paint(tail, tail_color)
    for o in [head, body, tail] + legs: outline(o, 0.012)
    ear(-1); ear(1)
    bpy.context.view_layer.update()
    face(head, mood)
    # kalung dan lonceng
    torus(0.19, 0.028, (0, 0.0, 0.50), '#e8455f', None, rot=(math.radians(9), 0, 0), emit=0.1)
    g = sphere(0.055, (0, -0.215, 0.445), '#ffcf3f', None, metal=0.6, rough=0.3, emit=0.25); outline(g, 0.008)
    rbox((0.05, 0.012, 0.012), (0, -0.268, 0.435), '#8a5a10', None, 0.004)

def stage(yaw):
    sc = setup(720, 760, 48)
    cam = ortho_camera(1.42, (0, -10, 0.63 + 10 * math.tan(math.radians(7))), (math.radians(90 - 7), 0, 0))
    lights(sun=2.0, fill=45, ambient=0.75)
    for o in sc.collection.objects:
        if o.type == 'LIGHT': o.data.use_shadow = False
    # putar seluruh model
    root = pivot((0, 0, 0), name='putar')
    for o in list(sc.collection.objects):
        if o is not root and o.parent is None and o.type not in ('CAMERA', 'LIGHT'):
            o.parent = root
    root.rotation_euler = (0, 0, math.radians(yaw))
    # bayangan lembut di lantai
    sphere(1.0, (0, 0.03, -0.012), '#d9c3a4', None, (0.46, 0.34, 0.012), alpha=0.55)

os.makedirs(DEST, exist_ok=True)
for name, yaw in (('depan', 0), ('serong', -38), ('samping', -90), ('belakang', 180)):
    build('normal'); stage(yaw); render(f'{DEST}/tampak_{name}.png')
for mood in ('normal', 'senang', 'sedih', 'tidur'):
    build(mood); stage(0); render(f'{DEST}/wajah_{mood}.png')
build('normal'); stage(0)
bpy.ops.wm.save_as_mainfile(filepath=f'{DEST}/kucing_jahe.blend')
print('SELESAI')
