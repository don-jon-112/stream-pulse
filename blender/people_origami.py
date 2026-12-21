# Penonton dan Bu Sari bergaya origami (bidang datar). Kerangka pivot sama dengan chars.py
# sehingga pose() yang sama tetap berlaku.  blender -b --factory-startup -P blender/people_origami.py
exec(open('D:/AI/StreamChat/blender/chars.py', encoding='utf8').read())
import random

DEST = OUT + '/people'

def facets(mesh_fn, loc, color, parent, scale=(1, 1, 1), rot=(0, 0, 0), jitter=0.0, seed=1, **mk):
    bm = bmesh.new(); mesh_fn(bm)
    rnd = random.Random(seed)
    for v in bm.verts:
        v.co *= 1 + rnd.uniform(-jitter, jitter)
    bmesh.ops.scale(bm, vec=Vector(scale), verts=bm.verts)
    me = bpy.data.meshes.new('f'); bm.to_mesh(me); bm.free()
    o = _link(bpy.data.objects.new('f', me))
    return _finish(o, me, color, parent, loc, rot, smooth=False, **mk)

def gem(r, loc, color, parent, scale=(1, 1, 1), sub=1, jitter=0.0, seed=1, **mk):
    return facets(lambda bm: bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r), loc, color, parent, scale, jitter=jitter, seed=seed, **mk)

def prism(r1, r2, h, loc, color, parent, seg=6, scale=(1, 1, 1), **mk):
    return facets(lambda bm: bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r1, radius2=r2, depth=h), loc, color, parent, scale, **mk)

def build_person(skin, shirt, pants, hair, style, cap='#e53e3e', apron=None, glasses=False, badge=None):
    P = {}
    root = pivot((0, 0, 0), name='person'); P['root'] = root
    for s, key in ((-1, 'legL'), (1, 'legR')):
        lg = pivot((s * 0.115, 0, 0.74), root); P[key] = lg
        prism(0.075, 0.11, 0.70, (0, 0, -0.35), pants, lg)
        gem(0.11, (0, -0.045, -0.69), '#2a2a38', lg, (0.9, 1.35, 0.6))
    torso = pivot((0, 0, 0.74), root); P['torso'] = torso
    prism(0.24, 0.29, 0.62, (0, 0, 0.31), shirt, torso, seg=7, scale=(1, 0.62, 1))
    if apron: prism(0.21, 0.15, 0.46, (0, -0.14, 0.24), apron, torso, seg=4, scale=(1, 0.18, 1))
    if badge: gem(0.035, (0.1, -0.18, 0.46), badge, torso, (1, 0.5, 1), emit=0.3)
    for s, key in ((-1, 'armL'), (1, 'armR')):
        sh = pivot((s * 0.30, 0, 0.56), torso); P[key] = sh
        prism(0.065, 0.095, 0.30, (0, 0, -0.13), shirt, sh)
        el = pivot((0, 0, -0.27), sh); P[key + 'El'] = el
        prism(0.05, 0.068, 0.26, (0, 0, -0.12), skin, el)
        gem(0.085, (0, 0, -0.28), skin, el)
    prism(0.075, 0.075, 0.1, (0, 0, 0.64), skin, torso)
    head = pivot((0, 0, 0.66), torso); P['head'] = head
    gem(0.255, (0, 0, 0.23), skin, head, (1.0, 0.92, 0.95), sub=2)
    for s in (-1, 1):
        gem(0.036, (s * 0.092, -0.232, 0.235), '#1b1b2f', head, (1, 0.5, 1.3))
        gem(0.013, (s * 0.102, -0.255, 0.252), '#ffffff', head, emit=1.5)
        gem(0.045, (s * 0.15, -0.205, 0.15), '#ff9fb4', head, (1, 0.35, 0.7))
        P['brow' + ('L' if s < 0 else 'R')] = rbox((0.075, 0.018, 0.018), (s * 0.092, -0.248, 0.30), '#3a2a22', head, 0.0, smooth=False)
    P['mouth'] = rbox((0.1, 0.02, 0.024), (0, -0.242, 0.105), '#7a2d2d', head, 0.0, smooth=False)
    P['mouthO'] = gem(0.045, (0, -0.235, 0.1), '#5a1d1d', head, (1, 0.4, 1.1)); P['mouthO'].hide_render = True
    gem(0.03, (0, -0.25, 0.17), skin, head)
    # rambut / topi: gumpalan bersudut
    def top(col, scale=(1.08, 1.02, 0.7), z=0.36, y=0.03, sub=2, seed=3):
        gem(0.255, (0, y, z), col, head, scale, sub=sub, jitter=0.07, seed=seed)
    back = lambda col, sz, z: gem(0.2, (0, 0.14, z), col, head, sz, jitter=0.09, seed=5)
    if style == 'short':
        top(hair); back(hair, (1.2, 0.7, 1.0), 0.26)
    elif style == 'long':
        top(hair); back(hair, (1.3, 0.8, 1.6), 0.12)
        for s in (-1, 1): gem(0.1, (s * 0.23, 0.02, 0.13), hair, head, (0.7, 1, 2.0), jitter=0.1)
    elif style == 'bun':
        top(hair); back(hair, (1.2, 0.7, 1.0), 0.26); gem(0.12, (0, 0.1, 0.55), hair, head, jitter=0.1)
    elif style == 'cap':
        top(cap, (1.1, 1.05, 0.62), 0.39, seed=9); gem(0.17, (0, -0.25, 0.39), cap, head, (1.0, 0.9, 0.16))
    elif style == 'beanie':
        top(cap, (1.08, 1.05, 0.85), 0.40, seed=11); gem(0.075, (0, 0.03, 0.64), '#ffffff', head, jitter=0.12)
    elif style == 'bob':
        top(hair); back(hair, (1.35, 0.85, 1.15), 0.21)
        for s in (-1, 1): gem(0.1, (s * 0.23, 0.0, 0.22), hair, head, (0.75, 1.1, 1.4), jitter=0.1)
    if glasses:
        for s in (-1, 1): torus(0.055, 0.008, (s * 0.092, -0.262, 0.235), '#2a2a38', head, rot=(math.pi / 2, 0, 0))
        rbox((0.06, 0.01, 0.01), (0, -0.262, 0.24), '#2a2a38', head, 0.0)
    return P

def shoot(spec, poses, yaw, w, h, names):
    for pose_name, out in zip(poses, names):
        clear()
        P = build_person(**spec); pose(P, pose_name)
        P['root'].rotation_euler = (0, 0, math.radians(yaw))
        setup(w, h, 24); ortho_camera(2.0, (0, -10, 1.0), (math.radians(90), 0, 0))
        lights(sun=2.6, fill=60, ambient=0.85)
        render(f'{DEST}/{out}.png')

os.makedirs(DEST, exist_ok=True)
for i in range(12):
    n = f'p{i:02d}'
    shoot(avatar_spec(i), ('walkA', 'walkB'), 0, 300, 600, (f'{n}_walkA', f'{n}_walkB'))
    shoot(avatar_spec(i), ('idle', 'cheer', 'sad', 'think'), -32, 300, 600, tuple(f'{n}_t_{p}' for p in ('idle', 'cheer', 'sad', 'think')))
shoot(GUARD, ('idle', 'nod', 'think', 'stamp', 'cheer'), 42, 375, 600, tuple(f'guard55_{p}' for p in ('idle', 'nod', 'think', 'stamp', 'cheer')))
print('SELESAI')
