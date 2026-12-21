# Ruang Shelter Meong ala pos perbatasan. x kanan, y menjauh dari kamera, z atas.
exec(open('D:/AI/StreamChat/blender/common.py', encoding='utf8').read())
import random

LANE_X = 0.9            # sumbu jalur antrean
ACTIVE = (0.9, 0.2)     # tempat penonton di loket
GUARD_AT = (-1.15, 1.25)

def wood_floor(y0, y1, x0, x1):
    cols = ['#c98f5a', '#bd8350', '#d29a66', '#c28a56']
    n = int((x1 - x0) / 0.6) + 1
    for i in range(n):
        rbox((0.58, y1 - y0, 0.06), (x0 + i * 0.6 + 0.3, (y0 + y1) / 2, -0.03), cols[i % 4], None, 0.01, rough=0.5)

def stanchion(x, y, h=0.95):
    cyl(0.22, 0.24, 0.05, (x, y, 0.025), '#c9a227', None, metal=0.8, rough=0.3)
    cyl(0.035, 0.035, h, (x, y, h / 2), '#d8b43a', None, metal=0.8, rough=0.3)
    sphere(0.07, (x, y, h + 0.04), '#e8c64a', None, metal=0.8, rough=0.3)

def belt(x, y0, y1, h=0.82, color='#b3262f'):
    L = abs(y1 - y0)
    rbox((0.035, L, 0.09), (x, (y0 + y1) / 2, h), color, None, 0.01, rough=0.8)

def plant(x, y, s=1.0, pot='#b5643a', leaf='#4f9d4d'):
    cyl(0.3 * s, 0.22 * s, 0.4 * s, (x, y, 0.2 * s), pot, None)
    for dx, dy, dz, r in ((0, 0, 0.75, 0.38), (-0.2, 0.05, 0.55, 0.3), (0.22, -0.05, 0.6, 0.32), (0.05, 0.12, 1.0, 0.26)):
        sphere(r * s, (x + dx * s, y + dy * s, dz * s), leaf, None, (1, 1, 1.1))

def cat_tree(x, y, h=2.4, col='#d9b48a', fab='#8fc7b0'):
    rbox((0.9, 0.9, 0.12), (x, y, 0.06), '#a9815a', None, 0.03)
    cyl(0.14, 0.14, h, (x, y, h / 2), '#e8d2a8', None)
    for k, (dz, dx, dy, w) in enumerate(((0.65, 0.0, 0.0, 0.9), (1.3, 0.1, 0.0, 0.8), (h - 0.05, -0.05, 0.0, 0.95))):
        rbox((w, w * 0.9, 0.1), (x + dx, y + dy, dz), fab, None, 0.04)
    rbox((0.7, 0.6, 0.5), (x - 0.05, y, 0.4 + 0.25), col, None, 0.08)       # rumah kecil
    rbox((0.34, 0.05, 0.3), (x - 0.05, y - 0.31, 0.58), '#3a2a22', None, 0.02)

def shelf(x, y, z, w=1.6, items=True):
    rbox((w, 0.35, 0.06), (x, y, z), '#8a5a35', None, 0.02)
    if not items: return
    cols = ['#e56b6f', '#6d9dc5', '#f2c14e', '#7bc67b', '#b784d9']
    xx = x - w / 2 + 0.2
    i = 0
    while xx < x + w / 2 - 0.2:
        kind = i % 3
        if kind == 0: rbox((0.1, 0.24, 0.32 + 0.04 * (i % 3)), (xx, y, z + 0.19), cols[i % 5], None, 0.02)
        elif kind == 1: cyl(0.1, 0.08, 0.14, (xx, y, z + 0.1), cols[(i + 2) % 5], None)
        else: sphere(0.09, (xx, y, z + 0.12), cols[(i + 1) % 5], None)
        xx += 0.26; i += 1

def frame(x, y, z, w, h, col='#f7e3c0', art='#e8913c'):
    rbox((w, 0.06, h), (x, y, z), '#6b4423', None, 0.02)
    rbox((w - 0.12, 0.07, h - 0.12), (x, y - 0.01, z), col, None, 0.01)
    sphere(min(w, h) * 0.22, (x, y - 0.05, z - 0.02), art, None, (1, 0.3, 1))
    for s in (-1, 1): rbox((0.07, 0.04, 0.1), (x + s * w * 0.16, y - 0.07, z + h * 0.22), art, None, 0.01)

def bed(x, y, col='#e56b6f'):
    cyl(0.5, 0.45, 0.16, (x, y, 0.08), col, None)
    cyl(0.36, 0.36, 0.18, (x, y, 0.12), '#fff1dc', None)

def hang_lamp(x, y, z, col='#ffcf6b'):
    cyl(0.015, 0.015, 1.0, (x, y, z + 0.5), '#333333', None)
    sphere(0.22, (x, y, z), col, None, (1, 1, 0.85), emit=4.0)

def build_room(with_booth_front=False):
    build_extras()
    # lantai & dinding
    wood_floor(-4, 16, -9, 11)
    rbox((22, 0.3, 7), (1, 16.15, 3.5), '#f4d9c6', None, 0.0, rough=0.9)           # dinding belakang
    rbox((22, 0.3, 1.25), (1, 16.0, 0.62), '#a9704a', None, 0.02)                    # lambrisering
    rbox((0.3, 22, 7), (-9, 6, 3.5), '#f1d0bd', None, 0.0)                           # dinding kiri
    rbox((0.3, 22, 7), (11, 6, 3.5), '#f1d0bd', None, 0.0)
    for k in range(-8, 11, 2): rbox((0.08, 0.05, 5.6), (k + 0.5, 15.95, 3.9), '#f0c4aa', None, 0.0)  # garis wallpaper
    rbox((22, 22, 0.2), (1, 6, 7.1), '#f7ecdc', None, 0.0)                           # langit-langit
    # jendela besar berlengkung di belakang
    for wx in (-3.2, 5.0):
        rbox((2.3, 0.1, 2.9), (wx, 15.9, 3.4), '#7a4b2a', None, 0.04)
        rbox((2.0, 0.12, 2.6), (wx, 15.88, 3.4), '#bfe6ff', None, 0.0, emit=2.2)
        rbox((0.07, 0.14, 2.6), (wx, 15.82, 3.4), '#7a4b2a', None, 0.0); rbox((2.0, 0.14, 0.07), (wx, 15.82, 3.4), '#7a4b2a', None, 0.0)
    # papan nama besar
    rbox((5.2, 0.15, 0.95), (0.9, 15.8, 5.6), '#2f6f8f', None, 0.05)
    text('SHELTER MEONG', (0.9, 15.69, 5.68), '#fff4d6', 0.58, None, extrude=0.03, emit=0.6)
    text('PUSAT ADOPSI KUCING', (0.9, 15.69, 5.3), '#ffd27a', 0.26, None, extrude=0.02, emit=0.5)
    # rak, bingkai, tanaman, pohon kucing: ramai di belakang
    shelf(-6.2, 15.55, 2.6, 2.2); shelf(-6.2, 15.55, 1.7, 2.2); shelf(7.2, 15.55, 2.5, 2.4); shelf(7.2, 15.55, 1.6, 2.4)
    frame(-4.6, 15.8, 4.5, 0.9, 1.1); frame(-3.4, 15.8, 4.9, 0.7, 0.9, '#d9f0ff', '#6d9dc5'); frame(7.0, 15.8, 4.6, 1.0, 1.0, '#ffe3e3', '#c79bff'); frame(8.3, 15.8, 4.0, 0.7, 0.9)
    cat_tree(-7.3, 12.8, 3.2); cat_tree(-1.3, 13.8, 2.0, '#cfa7d9', '#f0b36a'); cat_tree(9.0, 11.0, 2.8, '#b8dcb0', '#e56b6f'); cat_tree(3.3, 14.2, 2.6)
    for px, py, s in ((-5.0, 14.8, 1.3), (2.0, 15.2, 1.1), (8.6, 14.0, 1.4), (-8.0, 9.0, 1.2), (10.0, 6.0, 1.3), (-3.0, 15.0, 1.0)): plant(px, py, s)
    for bx, by, c in ((-4.5, 12.0, '#e56b6f'), (5.8, 12.6, '#6d9dc5'), (7.4, 9.5, '#f2c14e'), (-6.0, 9.6, '#b784d9'), (1.0, 14.0, '#e56b6f')): bed(bx, by, c)
    # sofa
    rbox((2.4, 0.9, 0.5), (-5.6, 7.4, 0.3), '#e08a6a', None, 0.12); rbox((2.4, 0.3, 0.9), (-5.6, 7.85, 0.65), '#d27859', None, 0.12)
    for s in (-1, 1): rbox((0.3, 0.9, 0.7), (-5.6 + s * 1.2, 7.4, 0.5), '#d27859', None, 0.1)
    for lx in (-6.5, -2.6, 1.0, 4.8, 8.4): hang_lamp(lx, 11.0, 6.0)
    for k in range(10): sphere(0.12, (-8 + k * 2.1, 14.5, 6.6 - 0.15 * (k % 2)), ['#e56b6f', '#f2c14e', '#6d9dc5', '#7bc67b'][k % 4], None, emit=0.6)  # lampu hias
    # kardus tumpuk & mainan
    for bx, by in ((10.2, 8.0), (-8.4, 5.0)):
        rbox((0.9, 0.9, 0.6), (bx, by, 0.3), '#c8a074', None, 0.04); rbox((0.7, 0.7, 0.5), (bx, by, 0.85), '#d1ac80', None, 0.04)
    # karpet jalur merah & garis kuning
    rbox((1.9, 20.0, 0.03), (LANE_X, 7.0, 0.015), '#9b2c2c', None, 0.0, rough=0.9)
    rbox((2.1, 0.1, 0.035), (LANE_X, -0.35, 0.02), '#ffd23f', None, 0.0, emit=0.4)
    for k in range(7): rbox((0.5, 0.18, 0.035), (LANE_X, 1.5 + k * 1.5, 0.02), '#ffd23f', None, 0.0, emit=0.3)
    # tiang & tali antrean
    ys = [1.4 + 1.5 * k for k in range(9)]
    for sx in (-0.2, 2.0):
        for y in ys: stanchion(sx, y)
        belt(sx, ys[0], ys[-1], 0.82)
        belt(sx, ys[0], ys[-1], 0.62)
    # palang gerbang di depan jalur (naik)
    # loket penjaga di kiri
    rbox((3.6, 0.2, 3.1), (-2.7, 3.1, 1.55), '#f6e8d4', None, 0.04)                 # dinding belakang loket
    rbox((0.2, 2.8, 3.1), (-4.5, 1.7, 1.55), '#f0dcc0', None, 0.04)                 # dinding kiri loket
    rbox((4.0, 3.3, 0.18), (-2.6, 1.7, 3.2), '#2f6f8f', None, 0.05)                 # atap
    rbox((4.0, 0.14, 0.4), (-2.6, 0.05, 3.0), '#ffd27a', None, 0.04)                # list atap
    text('LOKET ADOPSI', (-2.6, -0.05, 3.0), '#3a2a22', 0.3, None, extrude=0.02)
    rbox((1.2, 0.04, 0.8), (-2.5, 3.0, 1.9), '#ffffff', None, 0.01); text('SALIP', (-2.5, 2.97, 1.9), '#2f6f8f', 0.3, None)   # papan di belakang
    rbox((0.9, 0.5, 0.6), (-3.7, 2.4, 1.0), '#cdd8e0', None, 0.05, metal=0.3)       # lemari arsip
    for k in range(3): rbox((0.7, 0.02, 0.16), (-3.7, 2.14, 0.8 + 0.2 * k), '#9fb0bd', None, 0.0)
    rbox((0.5, 0.35, 0.3), (-1.5, 2.8, 1.08), '#2c3e50', None, 0.03)                # monitor
    rbox((0.46, 0.02, 0.26), (-1.5, 2.62, 1.1), '#7fd0ff', None, 0.0, emit=1.5)
    # tong "ADOPSI" di sisi, spanduk, papan tulisan
    # lantai luar
    return True

def build_extras():
    # pintu masuk di ujung jalur
    rbox((2.6, 0.2, 3.4), (LANE_X, 15.7, 1.7), '#6b4423', None, 0.05)
    rbox((2.0, 0.22, 3.0), (LANE_X, 15.6, 1.5), '#f6d28a', None, 0.04)
    sphere(0.08, (LANE_X + 0.7, 15.45, 1.4), '#8a5a35', None)
    rbox((1.6, 0.1, 0.45), (LANE_X, 15.5, 3.55), '#b3262f', None, 0.04); text('PINTU MASUK', (LANE_X, 15.44, 3.55), '#fff4d6', 0.22, None, emit=0.5)
    # pohon kucing & tanaman di dua sisi jalur
    cat_tree(-3.0, 8.2, 2.6, '#f0c987', '#7fb8d9'); cat_tree(-2.4, 11.0, 2.2); cat_tree(5.4, 10.8, 2.4, '#b8dcb0', '#f0b36a')
    for px, py, s in ((3.0, 2.9, 0.8), (-1.2, 9.3, 1.0), (2.9, 13.0, 1.1), (-0.9, 13.0, 1.1)): plant(px, py, s)
    bed(3.4, 4.4, '#f2c14e'); bed(-0.6, 7.8, '#e56b6f'); pass
    # bendera segitiga melintang
    cols = ['#e56b6f', '#f2c14e', '#6d9dc5', '#7bc67b', '#b784d9']
    for k in range(24):
        x = -5 + k * 0.5
        rbox((0.32, 0.03, 0.34), (x, 8.0, 5.7 - 0.25 * math.sin(k / 23 * math.pi)), cols[k % 5], None, 0.0, rot=(0, math.radians(45), 0))
    # papan "ANTRE DI SINI"
    rbox((1.3, 0.06, 0.5), (LANE_X + 1.55, 2.4, 1.5), '#2f6f8f', None, 0.03); text('ANTRE', (LANE_X + 1.55, 2.35, 1.5), '#fff4d6', 0.26, None, emit=0.4)
    # bola & mainan di lantai
    for bx, by, c in ((-1.0, -1.2, '#e56b6f'), (2.6, -1.8, '#f2c14e'), (-0.3, 3.0, '#6d9dc5')): sphere(0.12, (bx, by, 0.12), c, None)
    # stasiun VIP di kanan, agak jauh
    rbox((3.0, 2.2, 0.06), (3.0, 8.8, 0.03), '#7b1e3a', None, 0.02)
    rbox((2.6, 1.8, 0.07), (3.0, 8.8, 0.06), '#c9a227', None, 0.02, emit=0.15)
    for sx in (1.6, 4.4): cyl(0.09, 0.09, 2.9, (sx, 9.9, 1.45), '#d8b43a', None, metal=0.8, rough=0.3)
    rbox((3.2, 0.14, 0.55), (3.0, 9.9, 2.95), '#c9a227', None, 0.05, metal=0.6, rough=0.3)
    text('MEJA VIP', (3.0, 9.8, 2.95), '#3a2a22', 0.34, None)
    rbox((0.9, 0.5, 0.8), (3.0, 8.9, 0.45), '#8a5a35', None, 0.05); rbox((1.0, 0.6, 0.06), (3.0, 8.9, 0.86), '#fff4d6', None, 0.02)
    return True

def build_counter():
    # meja loket bagian depan (lapis depan)
    c = rbox((3.4, 0.8, 1.0), (-2.7, 0.55, 0.5), '#ffd27a', None, 0.04)
    rbox((3.5, 0.9, 0.08), (-2.7, 0.52, 1.02), '#8a5a35', None, 0.02)
    rbox((3.0, 0.05, 0.5), (-2.7, 0.1, 0.5), '#e8a84c', None, 0.02)
    text('SALIP', (-2.7, 0.07, 0.5), '#3a2a22', 0.34, None)
    rbox((0.5, 0.35, 0.04), (-1.4, 0.4, 1.08), '#fff4d6', None, 0.0)                  # berkas
    cyl(0.1, 0.1, 0.12, (-3.6, 0.4, 1.1), '#b3262f', None)                            # stempel
    rbox((0.05, 0.05, 0.2), (-3.6, 0.4, 1.25), '#6b4423', None, 0.01)
    return True

def cam_setup(lens=60, loc=(2.3, -7.4, 3.6), target=(0.2, 2.2, 1.2), w=1080, h=1920):
    sc = setup(w, h, 40, transparent=False)
    cd = bpy.data.cameras.new('cam'); cd.lens = lens; cd.sensor_width = 36; cd.sensor_fit = 'HORIZONTAL'
    co = bpy.data.objects.new('cam', cd); bpy.context.scene.collection.objects.link(co)
    co.location = loc
    d = Vector(target) - Vector(loc)
    co.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    sc.camera = co
    return co

def project(cam, p):
    sc = bpy.context.scene
    v = world_to_camera_view(sc, cam, Vector(p))
    return (round(v.x * sc.render.resolution_x, 1), round((1 - v.y) * sc.render.resolution_y, 1))
