# Penonton dan Bu Sari: model blok membulat. Menghadap -Y. Satuan meter (tinggi sekitar 1,7).
exec(open('D:/AI/StreamChat/blender/common.py', encoding='utf8').read())

SKINS = ['#f2c9a0', '#e0a97a', '#c88a5c', '#9a6440', '#f7d9bd', '#7a4a2c']
SHIRTS = ['#4aa3ff', '#ff7a8a', '#7be07b', '#ffb347', '#c79bff', '#4fd1c5', '#f56565', '#ecc94b', '#63b3ed', '#9ae6b4']
PANTS = ['#2b2a3a', '#3b4a6b', '#5a4632', '#394b3a', '#4a3a5a']
HAIRS = ['#2b2118', '#5a3a1e', '#8a5a2b', '#e0b44a', '#c04a3a', '#1f1f2e', '#8e8e9a']
STYLES = ['short', 'long', 'bun', 'cap', 'beanie', 'bob']

def build_person(skin, shirt, pants, hair, style, cap='#e53e3e', apron=None, glasses=False, badge=None):
    P = {}
    root = pivot((0, 0, 0), name='person'); P['root'] = root
    for s, key in ((-1, 'legL'), (1, 'legR')):
        lg = pivot((s * 0.115, 0, 0.74), root); P[key] = lg
        rbox((0.17, 0.18, 0.74), (0, 0, -0.37), pants, lg, 0.05)
        rbox((0.19, 0.29, 0.1), (0, -0.045, -0.70), '#2a2a38', lg, 0.04)
    torso = pivot((0, 0, 0.74), root); P['torso'] = torso
    rbox((0.46, 0.26, 0.62), (0, 0, 0.31), shirt, torso, 0.08)
    if apron: rbox((0.36, 0.02, 0.5), (0, -0.14, 0.27), apron, torso, 0.02)
    if badge: rbox((0.07, 0.02, 0.045), (0.1, -0.145, 0.46), badge, torso, 0.01, emit=0.3)
    for s, key in ((-1, 'armL'), (1, 'armR')):
        sh = pivot((s * 0.30, 0, 0.56), torso); P[key] = sh
        rbox((0.14, 0.15, 0.3), (0, 0, -0.13), shirt, sh, 0.05)
        el = pivot((0, 0, -0.27), sh); P[key + 'El'] = el
        rbox((0.125, 0.135, 0.26), (0, 0, -0.12), skin, el, 0.045)
        sphere(0.075, (0, 0, -0.27), skin, el)
    neck = rbox((0.14, 0.14, 0.06), (0, 0, 0.64), skin, torso, 0.02)
    head = pivot((0, 0, 0.66), torso); P['head'] = head
    rbox((0.42, 0.40, 0.40), (0, 0, 0.20), skin, head, 0.1, segs=4)
    for s in (-1, 1):
        sphere(0.034, (s * 0.092, -0.2, 0.235), '#1b1b2f', head, (1, 0.5, 1.3))
        sphere(0.012, (s * 0.1, -0.215, 0.25), '#ffffff', head, (1, 0.5, 1), emit=0.4)
        sphere(0.045, (s * 0.15, -0.19, 0.15), '#ff9fb4', head, (1, 0.3, 0.7))
        P['brow' + ('L' if s < 0 else 'R')] = rbox((0.075, 0.018, 0.014), (s * 0.092, -0.205, 0.30), '#3a2a22', head, 0.005)
    P['mouth'] = rbox((0.1, 0.02, 0.022), (0, -0.205, 0.105), '#7a2d2d', head, 0.008)
    P['mouthO'] = sphere(0.04, (0, -0.2, 0.1), '#5a1d1d', head, (1, 0.4, 1.1)); P['mouthO'].hide_render = True
    rbox((0.05, 0.05, 0.05), (0, -0.2, 0.17), skin, head, 0.02)  # hidung
    # rambut
    h = lambda size, loc, col=hair, bev=0.05: rbox(size, loc, col, head, bev)
    if style == 'short':
        h((0.45, 0.43, 0.1), (0, 0.0, 0.41)); h((0.45, 0.09, 0.3), (0, 0.17, 0.25)); h((0.09, 0.35, 0.18), (-0.2, 0.0, 0.33)); h((0.09, 0.35, 0.18), (0.2, 0.0, 0.33))
    elif style == 'long':
        h((0.45, 0.43, 0.1), (0, 0.0, 0.41)); h((0.45, 0.1, 0.48), (0, 0.17, 0.12)); h((0.08, 0.34, 0.45), (-0.215, 0.02, 0.15)); h((0.08, 0.34, 0.45), (0.215, 0.02, 0.15))
    elif style == 'bun':
        h((0.45, 0.43, 0.1), (0, 0.0, 0.41)); h((0.45, 0.09, 0.3), (0, 0.17, 0.25)); sphere(0.1, (0, 0.1, 0.5), hair, head)
    elif style == 'cap':
        h((0.46, 0.44, 0.1), (0, 0.0, 0.42), cap); h((0.34, 0.22, 0.03), (0, -0.3, 0.38), cap, 0.01)
    elif style == 'beanie':
        h((0.46, 0.44, 0.18), (0, 0.0, 0.44), cap, 0.07); sphere(0.06, (0, 0, 0.56), '#ffffff', head)
    elif style == 'bob':
        h((0.45, 0.43, 0.1), (0, 0.0, 0.41)); h((0.45, 0.09, 0.32), (0, 0.17, 0.22)); h((0.08, 0.36, 0.3), (-0.215, 0.0, 0.22)); h((0.08, 0.36, 0.3), (0.215, 0.0, 0.22)); h((0.4, 0.06, 0.07), (0, -0.2, 0.39))
    if glasses:
        for s in (-1, 1): torus(0.045, 0.008, (s * 0.092, -0.215, 0.235), '#2a2a38', head, rot=(math.pi / 2, 0, 0))
        rbox((0.05, 0.01, 0.01), (0, -0.215, 0.24), '#2a2a38', head, 0.003)
    return P

def pose(P, name):
    for k in ('legL', 'legR', 'armL', 'armR', 'armLEl', 'armREl', 'head', 'torso'): P[k].rotation_euler = (0, 0, 0)
    P['mouth'].hide_render = False; P['mouthO'].hide_render = True
    P['browL'].rotation_euler = P['browR'].rotation_euler = (0, 0, 0)
    r = math.radians
    P['armL'].rotation_euler = (0, 0, r(4)); P['armR'].rotation_euler = (0, 0, r(-4))
    if name == 'walkA':
        P['legL'].rotation_euler = (r(26), 0, 0); P['legR'].rotation_euler = (r(-26), 0, 0)
        P['armL'].rotation_euler = (r(-30), 0, r(4)); P['armR'].rotation_euler = (r(30), 0, r(-4)); P['torso'].location.z = 0.745
    elif name == 'walkB':
        P['legL'].rotation_euler = (r(-26), 0, 0); P['legR'].rotation_euler = (r(26), 0, 0)
        P['armL'].rotation_euler = (r(30), 0, r(4)); P['armR'].rotation_euler = (r(-30), 0, r(-4))
    elif name == 'cheer':
        P['armL'].rotation_euler = (0, 0, r(-150)); P['armR'].rotation_euler = (0, 0, r(150))
        P['mouth'].hide_render = True; P['mouthO'].hide_render = False
    elif name == 'sad':
        P['head'].rotation_euler = (r(16), 0, 0); P['torso'].rotation_euler = (r(5), 0, 0)
        P['armL'].rotation_euler = (r(5), 0, r(2)); P['armR'].rotation_euler = (r(5), 0, r(-2))
        P['browL'].rotation_euler = (0, 0, r(-18)); P['browR'].rotation_euler = (0, 0, r(18))
        P['mouth'].scale = (0.6, 1, 1); P['mouth'].location.z = 0.09
    elif name == 'nod':
        P['head'].rotation_euler = (r(10), 0, 0); P['armL'].rotation_euler = (r(-25), 0, r(8)); P['armR'].rotation_euler = (r(-25), 0, r(-8))
        P['armLEl'].rotation_euler = (r(-60), 0, 0); P['armREl'].rotation_euler = (r(-60), 0, 0)
    elif name == 'think':
        P['head'].rotation_euler = (0, 0, r(10)); P['armR'].rotation_euler = (r(-95), 0, r(-8)); P['armREl'].rotation_euler = (r(-95), 0, 0)
        P['armL'].rotation_euler = (r(-25), 0, r(8)); P['armLEl'].rotation_euler = (r(-60), 0, 0)
        P['browL'].rotation_euler = (0, 0, r(10))
    elif name == 'stamp':
        P['armR'].rotation_euler = (r(-60), 0, r(-6)); P['armREl'].rotation_euler = (r(-50), 0, 0)
        P['armL'].rotation_euler = (r(-25), 0, r(8)); P['armLEl'].rotation_euler = (r(-60), 0, 0)
    else:  # idle
        pass
    if name != 'walkA': P['torso'].location.z = 0.74

def avatar_spec(i):
    return dict(skin=SKINS[i % 6], shirt=SHIRTS[(i * 3 + 1) % 10], pants=PANTS[(i * 2) % 5], hair=HAIRS[(i * 5 + 2) % 7], style=STYLES[i % 6], cap=['#e53e3e', '#3182ce', '#38a169', '#d69e2e'][i % 4])

GUARD = dict(skin='#e0a97a', shirt='#c0507a', pants='#3b3550', hair='#9a9aa8', style='bun', apron='#f2c98a', glasses=True, badge='#ffc857')
