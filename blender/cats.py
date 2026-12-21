# Kucing blok membulat (padanan model three.js sebelumnya). Menghadap -Y; satuan 1 kotak = 0.1 m.
exec(open('D:/AI/StreamChat/blender/common.py', encoding='utf8').read())
import json, colorsys
K = 0.1

def lum(h):
    r, g, b = srgb(h)[:3]; return 0.3 * r + 0.59 * g + 0.11 * b
def shade(h, k):
    r, g, b = [int(h.lstrip('#')[i:i+2], 16) for i in (0, 2, 4)]
    t = 0 if k < 0 else 255; k = abs(k)
    return '#%02x%02x%02x' % tuple(int(c + (t - c) * k) for c in (r, g, b))

def part(parent, sx, sy, sz, color, x, y, z, bevel=0.35, **mk):
    # koordinat gaya three.js (x, y atas, z depan) -> Blender (x, -z, y)
    return rbox((sx * K, sz * K, sy * K), (x * K, -z * K, y * K), color, parent, bevel * K * min(sx, sy, sz) if bevel else 0, segs=3, **mk)

def build_cat(c):
    P = {}
    c1, c2, pat, rar = c['c1'], c['c2'], c['pattern'], c['rarity']
    WHITE, DARK, PINK = '#f6f3ee', '#2b2a36', '#ff9fb4'
    base, points, patch = c1, None, None
    if pat == 'siam':
        dark = c1 if lum(c1) < lum(c2) else c2; base = c2 if dark == c1 else c1; points = dark
    if pat == 'calico': base = WHITE; patch = ['#e8913c' if lum(c1) > 0.8 else c1, DARK]
    stripe = shade(c1, -0.38); paws = WHITE if pat == 'tuxedo' else (points or base); belly = WHITE if pat == 'tuxedo' else shade(base, 0.18)
    root = pivot((0, 0, 0), name='cat'); P['root'] = root
    body = pivot((0, 0, 3.8 * K), root); P['body'] = body
    part(body, 3.2, 3.0, 3.6, base, 0, 0, 0)
    part(body, 2.8, 0.2, 3.3, belly, 0, -1.46, 0.05, 0.05)
    if pat == 'belang':
        for z in (-1.2, 0, 1.2):
            part(body, 3.26, 0.5, 0.45, stripe, 0, 0.55, z, 0.1); part(body, 3.3, 0.9, 0.4, stripe, 0, -0.1, z + 0.05, 0.1)
    if pat == 'tuxedo': part(body, 2.2, 3.05, 1.4, WHITE, 0, -0.1, 1.45, 0.1)
    if pat == 'calico':
        part(body, 1.7, 3.05, 1.5, patch[0], -0.8, 0, -0.9, 0.1); part(body, 1.2, 3.05, 1.1, patch[1], 1.0, 0.2, 0.4, 0.1); part(body, 1.2, 1.2, 1.6, patch[0], 0.9, 1.45, -1.0, 0.1)
    if pat == 'siam': part(body, 3.0, 2.8, 1.0, shade(base, 0.08), 0, 0, 0.5, 0.1)
    P['legs'] = []
    for x, z, h in ((-0.95, 1.2, 2.2), (0.95, 1.2, 2.2), (-1.0, -1.2, 2.0), (1.0, -1.2, 2.0)):
        lg = pivot((x * K, -z * K, h * K), root)
        part(lg, 0.95, h, 0.95, base, 0, -h / 2, 0); part(lg, 1.0, 0.55, 1.05, paws, 0, -h + 0.28, 0.05)
        lg['len'] = h; P['legs'].append(lg)
    head = pivot((0, -2.1 * K, 4.7 * K), root); P['head'] = head
    part(head, 3.6, 3.0, 3.0, base, 0, 0, 0, 0.4)
    fz = 1.51
    part(head, 1.6, 1.0, 0.12, points if pat == 'siam' else shade(base, 0.22), 0, -0.75, fz, 0.1)
    if pat == 'tuxedo': part(head, 1.4, 1.6, 0.14, WHITE, 0, -0.55, fz + 0.01, 0.1)
    if pat == 'belang':
        for x in (-0.5, 0, 0.5): part(head, 0.28, 0.7, 0.14, stripe, x, 1.05, fz, 0.1)
    if pat == 'calico': part(head, 1.5, 1.4, 3.05, patch[0], -1.0, 0.8, 0, 0.1); part(head, 0.9, 1.0, 3.05, patch[1], 1.2, 0.9, 0, 0.1)
    part(head, 0.5, 0.35, 0.16, PINK, 0, -0.35, fz + 0.02, 0.3)
    part(head, 0.12, 0.5, 0.14, DARK, 0, -0.78, fz + 0.02, 0)
    P['mouth'] = part(head, 0.7, 0.14, 0.14, DARK, 0, -1.02, fz + 0.02, 0)
    P['mouthO'] = sphere(0.38 * K, (0, -(fz + 0.05) * K, -1.0 * K), '#6a1d2d', head, (1, 0.4, 1.0)); P['mouthO'].hide_render = True
    eyec = {'legendary': '#ffd34d', 'epic': '#c79bff', 'rare': '#7fd0ff'}.get(rar, '#9be36b')
    P['eyes'] = []
    for x in (-0.95, 0.95):
        e = pivot((x * K, -(fz + 0.01) * K, 0.35 * K), head); P['eyes'].append(e)
        part(e, 0.8, 0.8, 0.14, WHITE, 0, 0, 0, 0.3); part(e, 0.55, 0.62, 0.16, eyec, 0, 0, 0.02, 0, emit=0.0 if rar == 'common' else 0.7); part(e, 0.22, 0.5, 0.18, DARK, 0, 0, 0.04, 0)
    for s in (-1, 1):
        for dy in (0.05, -0.2):
            rbox((1.1 * K, 0.06 * K, 0.06 * K), (s * 1.75 * K, -(fz + 0.1) * K, (-0.45 + dy) * K), '#f4f4f4', head, 0, rot=(0, 0, 0))
    P['ears'] = []
    for s in (-1, 1):
        ear = pivot((s * 1.2 * K, 0.1 * K, 1.5 * K), head); P['ears'].append(ear)
        part(ear, 1.0, 1.0, 0.9, points or base, 0, 0.45, 0, 0.3); part(ear, 0.5, 0.6, 0.2, PINK, 0, 0.35, 0.4, 0.2)
    P['tails'] = []
    parent = pivot((0, 1.8 * K, 4.6 * K), root)
    for i in range(3):
        seg = pivot((0, (1.1 * K) if i else 0, 0), parent); P['tails'].append(seg)
        col = points if (points and i > 0) else stripe if (pat == 'belang' and i == 1) else patch[1] if (pat == 'calico' and i == 2) else base
        part(seg, 0.8, 0.8, 1.3, col, 0, 0, 0.55, 0.3)
        if i == 2: part(seg, 0.84, 0.84, 0.5, WHITE if pat == 'tuxedo' else (points or shade(base, 0.3)), 0, 0, 1.15, 0.3)
        parent = seg
    if rar != 'common':
        col = {'rare': '#4aa3ff', 'epic': '#a855f7', 'legendary': '#ffd34d'}[rar]
        part(root, 3.0, 0.5, 2.6, col, 0, 4.0, 1.6, 0.2, emit=0.35); part(root, 0.5, 0.5, 0.2, '#ffe27a', 0, 3.65, 2.95, 0.3, emit=0.6)
    if rar == 'legendary':
        P['halo'] = torus(1.6 * K, 0.16 * K, (0, -2.1 * K, 7.4 * K), '#ffe27a', root, emit=3.0)
    return P

def cat_pose(P, name):
    r = math.radians
    B = 3.8 * K
    P['body'].rotation_euler = (0, 0, 0); P['body'].location.z = B
    P['head'].rotation_euler = (0, 0, 0); P['head'].location = (0, -2.1 * K, 4.7 * K)
    P['mouth'].hide_render = False; P['mouthO'].hide_render = True
    for e in P['eyes']: e.scale = (1, 1, 1)
    for lg in P['legs']: lg.rotation_euler = (0, 0, 0); lg.hide_render = False; lg.location.z = lg['len'] * K
    # lg['len'] disimpan di properti; sinkronkan saat pertama
    tl = P['tails']; tl[0].rotation_euler = (r(-30), 0, 0); tl[1].rotation_euler = (r(-20), 0, 0); tl[2].rotation_euler = (r(-10), 0, 0)
    if name == 'sit':
        P['body'].rotation_euler = (r(20), 0, 0); P['body'].location.z = 3.1 * K; P['head'].location.z = 5.3 * K
        P['legs'][2].location.z = 1.2 * K; P['legs'][3].location.z = 1.2 * K
        for i, t in enumerate(tl): t.rotation_euler = (r(-8), r(18 * (i + 1)), 0)
    elif name in ('walkA', 'walkB'):
        s = 1 if name == 'walkA' else -1
        P['legs'][0].rotation_euler = (r(22 * s), 0, 0); P['legs'][3].rotation_euler = (r(22 * s), 0, 0)
        P['legs'][1].rotation_euler = (r(-22 * s), 0, 0); P['legs'][2].rotation_euler = (r(-22 * s), 0, 0)
        tl[0].rotation_euler = (r(-60), 0, 0); tl[1].rotation_euler = (r(-25), 0, 0); tl[2].rotation_euler = (r(-5), 0, 0)
        P['body'].location.z = B + (0.08 * K if s > 0 else 0); P['head'].rotation_euler = (0, 0, r(-42))
    elif name == 'loaf':
        P['body'].location.z = 2.6 * K; P['head'].location = (0, -2.4 * K, 3.6 * K); P['head'].rotation_euler = (r(14), 0, 0)
        for lg in P['legs']: lg.hide_render = True
        for e in P['eyes']: e.scale = (1, 1, 0.12)
        for i, t in enumerate(tl): t.rotation_euler = (r(-4), r(35 * (i + 1)), 0)
    elif name == 'meow':
        P['head'].rotation_euler = (r(-22), 0, 0); P['mouth'].hide_render = True; P['mouthO'].hide_render = False
        P['legs'][0].rotation_euler = (r(10), 0, 0)
        tl[0].rotation_euler = (r(-70), 0, 0); tl[1].rotation_euler = (r(-30), 0, 0)
    for lg in P['legs']: pass

def set_leg_lens(P):
    pass

def cat_camera(cam, elev=12, center_z=0.40, scale=1.0, dist=10):
    e = math.radians(elev)
    cam.data.ortho_scale = scale
    cam.location = (0, -dist * math.cos(e), center_z + dist * math.sin(e))
    cam.rotation_euler = (math.radians(90 - elev), 0, 0)
