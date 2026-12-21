# Model lingkungan membulat (rumah, pohon, perahu, dll).
# blender --background --factory-startup --python lingkungan-model.py
# Menimpa model bernama sama di public/models/*.json (harbor, dermaga, kapal, panggung); model lain di file itu dibiarkan.
import bpy, bmesh, math, json, os, random
from mathutils import Vector, Matrix

random.seed(11)
PARTS = []  # (bm, warna, halus)
rgb = lambda h: tuple(int(h[i:i+2], 16) / 255 for i in (1, 3, 5))
# Koordinat di sini sama dengan game: X kanan, Y ke atas, Z ke penonton.
def P(x, y, z): return Vector((x, y, z))

def add(bm, color, smooth=True):
    PARTS.append((bm, rgb(color), smooth))

def ball(c, r, color, u=14, v=10, noise=0):
    r = (r, r, r) if isinstance(r, (int, float)) else r
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=u, v_segments=v, radius=1)
    for vert in bm.verts:
        k = 1 + (random.random() - .5) * noise
        vert.co = Vector((vert.co.x * r[0] * k, vert.co.z * r[1] * k, -vert.co.y * r[2] * k)) + Vector(c)
    add(bm, color)

def rbox(c, s, color, r=.1, seg=3, ry=0, rz=0, rx=0):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts: v.co = Vector((v.co.x * s[0], v.co.y * s[1], v.co.z * s[2]))
    r = min(r, min(s) * .48)
    if r > 0: bmesh.ops.bevel(bm, geom=list(bm.edges) + list(bm.verts), offset=r, segments=seg, affect='EDGES', profile=.5, clamp_overlap=True)
    m = Matrix.Translation(c) @ Matrix.Rotation(ry, 4, 'Y') @ Matrix.Rotation(rx, 4, 'X') @ Matrix.Rotation(rz, 4, 'Z')
    bmesh.ops.transform(bm, matrix=m, verts=bm.verts)
    add(bm, color)

def tube(points, radii, color, n=10, cap=True):
    """Pipa mulus lewat titik-titik, jari-jari tiap titik bisa berbeda."""
    bm = bmesh.new(); pts = [Vector(p) for p in points]; rings = []
    for i, p in enumerate(pts):
        d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        a = d.orthogonal().normalized(); b = d.cross(a)
        rings.append([bm.verts.new(p + (a * math.cos(k / n * math.tau) + b * math.sin(k / n * math.tau)) * radii[i]) for k in range(n)])
    for a, b in zip(rings, rings[1:]):
        # samakan puntiran antar cincin
        off = min(range(n), key=lambda o: (b[o].co - a[0].co).length)
        b[:] = b[off:] + b[:off]
        for k in range(n): bm.faces.new((a[k], a[(k + 1) % n], b[(k + 1) % n], b[k]))
    if cap:
        for ring, p in ((rings[0], pts[0]), (rings[-1], pts[-1])):
            c = bm.verts.new(p)
            for k in range(n): bm.faces.new((c, ring[k], ring[(k + 1) % n]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    add(bm, color)

def revolve(profile, color, c=(0, 0, 0), n=20):
    """Bentuk putar mengelilingi sumbu Y. profile = [(jari-jari, tinggi)]."""
    bm = bmesh.new(); c = Vector(c)
    rings = [[bm.verts.new(c + P(r * math.cos(k / n * math.tau), y, r * math.sin(k / n * math.tau))) for k in range(n)] for r, y in profile]
    for a, b in zip(rings, rings[1:]):
        for k in range(n): bm.faces.new((a[k], b[k], b[(k + 1) % n], a[(k + 1) % n]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    add(bm, color)

def build(fn):
    PARTS.clear(); fn()
    pos, nor, col = [], [], []
    lo = min(v.co.y for bm, _, _ in PARTS for v in bm.verts); hi = max(v.co.y for bm, _, _ in PARTS for v in bm.verts)
    for bm, color, smooth in PARTS:
        bmesh.ops.triangulate(bm, faces=bm.faces)
        bm.normal_update()
        for f in bm.faces:
            for loop in f.loops:
                v = loop.vert
                n = v.normal if smooth and f.normal.angle(v.normal, 0) < 1.0 else f.normal
                pos.extend(round(x, 3) for x in v.co)
                nor.extend(round(x, 2) for x in n)
                # sedikit lebih gelap di bagian bawah dan sisi yang menghadap ke bawah: kesan lembut dan berisi
                shade = (0.86 + 0.14 * min(1, (v.co.y - lo) / max(.01, (hi - lo) * .5))) * (1 + min(0, n.y) * .18)
                col.extend(round(min(1, x * shade), 3) for x in color)
        bm.free()
    return dict(p=pos, n=nor, c=col)

# ---------------- Rumah ----------------
def house(wall, roof, roof2, door, base, floors=1):
    top = 2.9 if floors == 1 else 2.6
    rbox((0, .25, 0), (4.3, .5, 3.9), base, .18)
    rbox((0, .45 + top / 2, 0), (3.9, top, 3.5), wall, .42, 4)
    y = .45 + top
    # atap gemuk melengkung: penampang lengkung yang ditarik sepanjang rumah
    bm = bmesh.new()
    prof = [(-2.55, -.12), (-2.4, .12), (-1.6, .72), (-.7, 1.3), (-.2, 1.56), (.2, 1.56), (.7, 1.3), (1.6, .72), (2.4, .12), (2.55, -.12), (1.9, .06), (0, 1.1), (-1.9, .06)]
    ends = [[bm.verts.new(P(x, y + h, z)) for x, h in prof] for z in (-2.15, 2.15)]
    n = len(prof)
    for k in range(n): bm.faces.new((ends[0][k], ends[0][(k + 1) % n], ends[1][(k + 1) % n], ends[1][k]))
    for e in ends: bm.faces.new(e)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.ops.bevel(bm, geom=list(bm.edges), offset=.09, segments=2, affect='EDGES', clamp_overlap=True)
    add(bm, roof)
    # dinding segitiga di bawah atap
    bm = bmesh.new()
    tri = [(-1.75, -.1), (0, 1.15), (1.75, -.1)]
    ends = [[bm.verts.new(P(x, y + h, z)) for x, h in tri] for z in (-1.72, 1.72)]
    for k in range(3): bm.faces.new((ends[0][k], ends[0][(k + 1) % 3], ends[1][(k + 1) % 3], ends[1][k]))
    for e in ends: bm.faces.new(e)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    add(bm, wall, False)
    tube([(0, y + 1.6, -2.2), (0, y + 1.6, 2.2)], [.14, .14], roof2)
    for side in (-1, 1):  # deretan sirap bergelombang
        for row, (x, h) in enumerate(((2.3, .24), (1.55, .8), (.8, 1.28))):
            for i in range(9):
                ball((side * x, y + h, -1.9 + i * .475), (.26, .09, .26), roof2 if (i + row) % 2 else roof, 8, 6)
    # jendela bundar di bawah atap
    tube([(0, y + .42, 1.72), (0, y + .42, 1.84)], [.36, .36], '#fff6e0', 18)
    tube([(0, y + .42, 1.8), (0, y + .42, 1.88)], [.25, .25], '#8fd3f4', 18)
    # pintu lengkung
    rbox((0, .95, 1.76), (.86, 1.1, .14), door, .12)
    tube([(0, 1.5, 1.7), (0, 1.5, 1.83)], [.43, .43], door, 20)
    ball((.24, 1.05, 1.86), .07, '#ffd54a', 8, 6)
    rbox((0, .36, 2.05), (1.2, .2, .55), '#c9b8a0', .09)
    for x in (-1.25, 1.25):  # jendela dengan daun jendela dan pot bunga
        rbox((x, 1.75, 1.75), (.86, .86, .14), '#fff6e0', .22)
        rbox((x, 1.75, 1.81), (.64, .64, .08), '#8fd3f4', .18)
        rbox((x, 1.75, 1.86), (.06, .62, .04), '#fff6e0', .02); rbox((x, 1.75, 1.86), (.62, .06, .04), '#fff6e0', .02)
        rbox((x, 1.18, 1.88), (.95, .24, .3), '#b06a3b', .08)
        for i in range(5):
            ball((x - .36 + i * .18, 1.36 + (i % 2) * .05, 1.92), .1, ['#ff6b8a', '#ffd54a', '#ffffff'][i % 3], 8, 6)
            ball((x - .3 + i * .15, 1.29, 1.95), .09, '#4ea64a', 8, 6)
    rbox((1.15, y + 1.15, -.6), (.55, 1.1, .55), '#c96a4b', .14)
    rbox((1.15, y + 1.72, -.6), (.72, .2, .72), '#8f8a86', .08)
    for i, (dx, dy, r) in enumerate(((0, .35, .2), (.18, .68, .26), (.44, 1.02, .3))):
        ball((1.15 + dx, y + 1.72 + dy, -.6), r, '#f4f6f8', 10, 8)

def house_a(): house('#fdf0d5', '#e4604a', '#c94a3a', '#8a5a3b', '#c9b8a0')
def house_b(): house('#f7ead0', '#4f9ec4', '#3b83aa', '#a8603f', '#a9a39a', floors=2)

# ---------------- Pohon dan batu ----------------
def tree_round():
    tube([(0, -.2, 0), (.05, .6, 0), (-.04, 1.3, .02), (0, 1.9, 0)], [.42, .3, .25, .22], '#8a5a34')
    for c, r, col in (((0, 2.3, 0), 1.25, '#5cb84f'), ((-.85, 1.95, .25), .85, '#4fa846'), ((.85, 1.95, .1), .85, '#4fa846'),
                      ((0, 3.0, -.1), .85, '#6fca5c'), ((-.45, 2.6, .65), .7, '#74cf60'), ((.5, 2.55, -.65), .75, '#4fa846')):
        ball(c, r, col, 18, 13, .05)
    for _ in range(9):  # buah mungil
        a, h = random.random() * math.pi, 1.7 + random.random() * 1.4
        ball((math.cos(a) * 1.15, h, abs(math.sin(a)) * 1.05 + .15), .11, '#ff6f59', 8, 6)

def tree_pine():
    tube([(0, -.3, 0), (0, 1.1, 0)], [.34, .25], '#7a4c2b')
    for i, (y, r, col) in enumerate(((.8, 1.55, '#2f8a57'), (1.9, 1.28, '#37995f'), (2.95, 1.0, '#41a869'), (3.9, .7, '#4cb774'))):
        revolve([(.02, y + .14), (r * .72, y), (r, y + .06), (r * 1.01, y + .2), (r * .82, y + .42), (r * .5, y + .82), (r * .24, y + 1.2), (.1, y + 1.38), (.01, y + 1.42)], col, n=20)
    ball((0, 5.32, 0), .14, '#ffd54a', 10, 8)

def palm():
    pts = [(0, -.4, 0), (.12, .7, 0), (.34, 1.8, 0), (.62, 2.9, 0), (.95, 3.9, 0), (1.2, 4.6, 0)]
    tube(pts, [.36, .27, .23, .2, .18, .16], '#b9854f')
    for i in range(1, 9):
        t = i / 9 * (len(pts) - 1); k = int(t); f = t - k
        p = Vector(pts[k]).lerp(Vector(pts[k + 1]), f)
        revolve([(.2, -.06), (.285 - i * .012, 0), (.19, .07)], '#9c6b3c', c=p, n=10)
    crown = Vector((1.2, 4.75, 0))
    for i in range(7):
        a = i / 7 * math.tau + .3
        d = Vector((math.cos(a), 0, math.sin(a))); side = Vector((-d.z, 0, d.x))
        bm = bmesh.new(); rows = []
        for j in range(9):
            u = j / 8
            c = crown + d * (u * 2.45) + Vector((0, math.sin(u * 2.3) * .75 - u * u * .85, 0))
            w = math.sin(min(1, u * .93 + .05) * math.pi) * .5 * (1 - .18 * (j % 2))
            rows.append([bm.verts.new(c + side * w - Vector((0, w * .35, 0))), bm.verts.new(c + Vector((0, .07, 0))), bm.verts.new(c - side * w - Vector((0, w * .35, 0)))])
        for a_, b_ in zip(rows, rows[1:]):
            for k in range(2): bm.faces.new((a_[k], a_[k + 1], b_[k + 1], b_[k]))
        for f_ in bm.faces:
            f_.normal_update()
            if f_.normal.y < 0: f_.normal_flip()
        under = bm.copy()
        bmesh.ops.reverse_faces(under, faces=under.faces)
        for v in under.verts: v.co.y -= .02
        add(bm, '#45b356' if i % 2 else '#38a04d'); add(under, '#2c8340')
    for x, z in ((1.0, .2), (1.4, .12), (1.2, -.22)): ball((x, 4.5, z), .22, '#8a5a34', 10, 8)

def rock():
    ball((-.15, .05, 0), (.95, .6, .7), '#aab4bd', 16, 11, .07)
    ball((.75, -.08, .2), (.62, .42, .52), '#96a1ab', 14, 10, .07)
    ball((-.85, -.15, .3), (.4, .28, .34), '#bcc5cc', 12, 8, .07)
    ball((-.3, .55, .05), (.42, .14, .34), '#7cbf5a', 12, 8, .15)

def lamp():
    revolve([(.01, -.12), (.25, -.1), (.22, .05), (.11, .14), (.09, .3)], '#3a4250', n=14)
    tube([(0, .2, 0), (0, 2.85, 0), (.08, 3.18, 0), (.36, 3.34, 0), (.66, 3.22, 0)], [.085, .07, .065, .06, .05], '#3a4250')
    revolve([(.01, 3.2), (.22, 3.08), (.3, 2.98), (.06, 2.96)], '#3a4250', c=(.68, 0, 0), n=14)
    ball((.68, 2.78, 0), .23, '#ffe08a', 14, 10)
    revolve([(.01, 2.5), (.09, 2.55), (.03, 2.6)], '#3a4250', c=(.68, 0, 0), n=10)

def bollard():
    revolve([(.01, -.3), (.19, -.28), (.17, .2), (.25, .27), (.24, .37), (.14, .43), (.01, .44)], '#4a5260', n=16)
    for y in (-.02, .07):
        revolve([(.17, y - .045), (.23, y), (.17, y + .045)], '#d9a85a', n=16)

# ---------------- Perahu, pelampung, tong, peti ----------------
def boat():
    bm = bmesh.new(); rings = []
    n_z = 14
    for i in range(n_z + 1):
        u = i / n_z * 2 - 1            # -1 buritan .. 1 haluan
        z = u * 2.1
        w = .8 * math.sqrt(max(0, 1 - abs(u) ** (2.2 if u > 0 else 5))) + .02
        lift = .18 * max(0, u) ** 3
        rings.append([bm.verts.new(P(w * math.sin(a), lift - .4 + .78 * (1 - math.cos(a)) if abs(a) < math.pi / 2 else .38 + lift, z))
                      for a in [(-math.pi / 2) + k / 12 * math.pi for k in range(13)]])
    for a, b in zip(rings, rings[1:]):
        for k in range(12): bm.faces.new((a[k], a[k + 1], b[k + 1], b[k]))
    for e in (rings[0], rings[-1]): bm.faces.new(e)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    add(bm, '#e4604a')
    for side in (-1, 1):
        rim, stripe = [], []
        for i in range(n_z + 1):
            u = i / n_z * 2 - 1; w = .8 * math.sqrt(max(0, 1 - abs(u) ** (2.2 if u > 0 else 5))) + .02; lift = .18 * max(0, u) ** 3
            rim.append((side * w, .4 + lift, u * 2.1)); stripe.append((side * w * .985, .2 + lift, u * 2.1))
        tube(rim, [.085] * len(rim), '#8a5a34', 8)
        tube(stripe, [.045] * len(stripe), '#fff3d6', 8)
    rbox((0, .33, -.15), (1.34, .12, 3.0), '#c99457', .05)
    rbox((0, .9, -.75), (1.0, 1.05, 1.1), '#fff3d6', .28)
    rbox((0, 1.52, -.75), (1.22, .24, 1.34), '#3b9ecf', .11)
    for x in (-.51, .51):
        tube([(x * .97, .98, -.75), (x * 1.04, .98, -.75)], [.23, .23], '#ffc43d', 14)
        tube([(x, .98, -.75), (x * 1.08, .98, -.75)], [.15, .15], '#8fd3f4', 14)
    rbox((0, 1.0, -.18), (.6, .5, .06), '#8fd3f4', .12)
    tube([(0, .38, .6), (0, 2.3, .6)], [.055, .045], '#8a5a34', 8)
    bm = bmesh.new()
    flag = [bm.verts.new(P(0, 2.32, .6)), bm.verts.new(P(.55, 2.14, .6)), bm.verts.new(P(0, 1.95, .6))]
    bm.faces.new(flag); back = bm.copy(); bmesh.ops.reverse_faces(back, faces=back.faces)
    add(bm, '#ffc43d', False); add(back, '#ffc43d', False)
    ball((0, .55, 1.25), (.28, .2, .28), '#c99457', 12, 8)

def buoy():
    revolve([(.01, -.35), (.4, -.25), (.55, 0), (.5, .22), (.3, .4), (.18, .46)], '#ef4444', n=20)
    revolve([(.52, -.02), (.575, .05), (.51, .13)], '#f8fafc', n=20)
    revolve([(.2, .44), (.14, .9), (.12, 1.05)], '#f8fafc', n=16)
    revolve([(.01, 1.0), (.22, 1.08), (.24, 1.22), (.16, 1.34), (.01, 1.38)], '#ef4444', n=16)
    ball((0, 1.42, 0), .08, '#ffd54a', 10, 8)

def barrel():
    revolve([(.01, -.5), (.34, -.5), (.42, -.3), (.46, 0), (.42, .3), (.34, .5), (.29, .53), (.27, .46), (.01, .46)], '#b06a3b', n=22)
    for y, r in ((-.3, .43), (.0, .47), (.3, .43)):
        revolve([(r - .03, y - .05), (r + .025, y), (r - .03, y + .05)], '#5b6270', n=22)

def crate():
    rbox((0, 0, 0), (.9, .84, .9), '#c99457', .1)
    for y in (-.4, .4): rbox((0, y, 0), (1.04, .14, 1.04), '#9a6a3a', .06)
    for x in (-.45, .45):
        for z in (-.45, .45): rbox((x, 0, z), (.14, .86, .14), '#9a6a3a', .06)
    for z in (-.47, .47): rbox((0, 0, z), (1.0, .11, .05), '#9a6a3a', .02, rz=.75 if z > 0 else -.75)

def kapal():  # kapal layar yang lalu lalang; haluan ke +X, lunas di Y = 0
    bm = bmesh.new(); rings = []
    n = 16
    for i in range(n + 1):
        u = i / n * 2 - 1; x = u * 1.85 + .1
        w = .72 * math.sqrt(max(0, 1 - abs(u) ** (2.2 if u > 0 else 5))) + .02
        lift = .28 * max(0, u) ** 3
        rings.append([bm.verts.new(P(x, lift + .72 * (1 - math.cos(a)) if abs(a) < math.pi / 2 - .01 else .72 + lift, w * math.sin(a)))
                      for a in [-math.pi / 2 + k / 12 * math.pi for k in range(13)]])
    for a, b in zip(rings, rings[1:]):
        for k in range(12): bm.faces.new((a[k], a[k + 1], b[k + 1], b[k]))
    for e in (rings[0], rings[-1]): bm.faces.new(e)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    add(bm, '#b06a3b')
    for side in (-1, 1):
        rim, stripe = [], []
        for i in range(n + 1):
            u = i / n * 2 - 1; w = .72 * math.sqrt(max(0, 1 - abs(u) ** (2.2 if u > 0 else 5))) + .02; lift = .28 * max(0, u) ** 3
            rim.append((u * 1.85 + .1, .74 + lift, side * w)); stripe.append((u * 1.85 + .1, .52 + lift, side * w * .98))
        tube(rim, [.085] * len(rim), '#8a5a34', 8)
        tube(stripe, [.06] * len(stripe), '#fff3d6', 8)
    rbox((0, .68, 0), (3.0, .12, 1.2), '#e0b070', .05)
    rbox((-.95, .98, 0), (.8, .55, .85), '#fff3d6', .2)
    rbox((-.95, 1.32, 0), (.96, .18, 1.0), '#e4604a', .08)
    for z in (-.44, .44): tube([(-.95, 1.0, z * .96), (-.95, 1.0, z * 1.03)], [.15, .15], '#8fd3f4', 12)
    tube([(.2, .7, 0), (.2, 3.4, 0)], [.07, .05], '#8a5a34', 8)
    for side, tip, col in ((1, 1.75, '#fff3d6'), (-1, -.95, '#ffd07a')):  # layar menggembung
        bm = bmesh.new(); rows = []
        for j in range(9):
            v = j / 8; y = 1.45 + v * 1.7 if side < 0 else 1.0 + v * 2.2
            x0 = .2 + side * .06; x1 = x0 + (tip - x0) * (1 - v)
            rows.append([bm.verts.new(P(x0 + (x1 - x0) * k / 6, y, math.sin(math.pi * k / 6) * math.sin(math.pi * (.15 + .7 * v)) * .3)) for k in range(7)])
        for a, b in zip(rows, rows[1:]):
            for k in range(6): bm.faces.new((a[k], a[k + 1], b[k + 1], b[k]))
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.001)
        bm.normal_update()
        back = bm.copy(); bmesh.ops.reverse_faces(back, faces=back.faces)
        for v_ in back.verts: v_.co.z -= .015
        add(bm, col); add(back, col)
    bm = bmesh.new()
    flag = [bm.verts.new(P(.2, 3.55, 0)), bm.verts.new(P(-.35, 3.4, 0)), bm.verts.new(P(.2, 3.25, 0))]
    bm.faces.new(flag); back = bm.copy(); bmesh.ops.reverse_faces(back, faces=back.faces)
    add(bm, '#ef4444', False); add(back, '#ef4444', False)

# ---------------- Gerbang Jawara Mancing dan singgasana Sultan ----------------
def mahkota(c, r, color='#ffd23d'):
    c = Vector(c)
    revolve([(r * .8, 0), (r, r * .05), (r, r * .35), (r * .9, r * .4)], color, c=c, n=20)
    for i in range(7):
        a = i / 7 * math.tau + math.pi / 2
        p = c + P(math.cos(a) * r * .9, r * .3, math.sin(a) * r * .9)
        tube([p, p + P(math.cos(a) * r * .12, r * .75, math.sin(a) * r * .12)], [r * .24, r * .04], color, 8)
        ball(p + P(math.cos(a) * r * .12, r * .8, math.sin(a) * r * .12), r * .13, '#fff3b0', 8, 6)
        ball(c + P(math.cos(a) * r * 1.02, r * .2, math.sin(a) * r * 1.02), r * .11, ['#ef4444', '#38bdf8', '#22c55e'][i % 3], 8, 6)

def ikan_hias(c, dirx, color, perut):
    c = Vector(c)
    pts = [c + P(dirx * x, y, 0) for x, y in ((-.75, -.12), (-.45, .06), (0, .17), (.4, .12), (.68, -.02))]
    tube(pts, [.09, .24, .34, .27, .08], color, 12)
    ball(c + P(dirx * .03, .02, .06), (.44, .2, .29), perut, 12, 8)
    for s in (-1, 1):
        tube([pts[0], pts[0] + P(-dirx * .34, s * .3 - .02, 0)], [.11, .025], color, 8)
    tube([c + P(0, .42, 0), c + P(-dirx * .25, .68, 0)], [.14, .02], color, 8)
    for z in (-.27, .27):
        ball(c + P(dirx * .38, .2, z), .11, '#ffffff', 10, 8)
        ball(c + P(dirx * .42, .2, z * 1.3), .065, '#101828', 8, 6)

def gerbang():  # dua tiang; koordinat sama dengan podium di game
    for side in (-1, 1):
        x = side * 4.85
        revolve([(.01, 0), (.55, .02), (.5, .34), (.36, .46), (.01, .48)], '#aab4bd', c=(x, 0, -1.05), n=16)
        tube([(x, .3, -1.05), (x, 6.9, -1.05)], [.24, .2], '#9a6436', 14)
        for y in (.75, .95, 3.0, 3.18, 3.36, 5.0, 5.18):
            revolve([(.2, -.09), (.29, 0), (.2, .09)], '#e8c98a', c=(x, y, -1.05), n=14)
        ball((x, 7.08, -1.05), .3, '#ffd23d', 14, 10)
        # lampion menggantung di sisi dalam tiang
        lx = x - side * .62
        tube([(x, 4.55, -1.0), (lx, 4.62, -.85), (lx, 4.28, -.8)], [.06, .05, .025], '#6b4426', 8)
        ball((lx, 3.88, -.8), (.34, .42, .34), '#ef4444', 14, 10)
        for y, r in ((4.27, .19), (3.49, .19)): revolve([(.01, -.07), (r, -.05), (r, .05), (.01, .07)], '#ffd23d', c=(lx, y, -.8), n=12)
        tube([(lx, 3.44, -.8), (lx, 3.02, -.8)], [.06, .11], '#ffd23d', 8)

def papan_jawara():  # titik (0,0) = tengah papan; tulisan dipasang game di depannya
    rbox((0, 0, -.16), (9.5, 2.3, .26), '#8a5a2e', .24, 3)
    rbox((0, 0, -.04), (9.1, 1.92, .14), '#fff0cf', .2, 3)
    rbox((0, 0, .02), (8.7, 1.56, .1), '#c65a12', .16, 3)
    for x in (-4.5, -3.0, -1.5, 1.5, 3.0, 4.5):
        for y in (-1.06, 1.06):
            ball((x, y, .02), .1, '#ffd23d', 10, 8)
    mahkota((0, 1.12, .0), .5)
    ikan_hias((-1.75, 1.42, 0), 1, '#2f9fe0', '#dff4ff')
    ikan_hias((1.75, 1.42, 0), -1, '#ff8a2a', '#ffe9c4')
    for side in (-1, 1):  # gulungan ombak di ujung papan
        for i, (dx, dy, r) in enumerate(((0, 1.12, .3), (-.42, 1.2, .23), (-.75, 1.14, .16))):
            ball((side * (4.35 + dx), dy, -.05), r, '#7dd3fc' if i % 2 else '#38bdf8', 12, 8)

def takhta():  # koordinat sama dengan singgasana di game; muka atas panggung di y = 2,24
    for y0, y1, r, col, trim in ((0, .42, 2.15, '#8f1d2c', '#ffd23d'), (.42, .92, 1.75, '#b3263a', '#ffd23d'), (.92, 2.1, 1.38, '#f4b913', '#fff0a8')):
        revolve([(.01, y0), (r - .08, y0), (r, y0 + .1), (r, y1 - .1), (r - .08, y1), (.01, y1)], col, n=32)
        revolve([(r - .06, y1 - .1), (r + .07, y1 - .03), (r - .06, y1 + .03)], trim, n=32)
    revolve([(.01, 2.08), (1.45, 2.1), (1.5, 2.18), (1.42, 2.24), (.01, 2.24)], '#fde68a', n=32)
    for i in range(10):  # permata di sekeliling panggung emas
        a = i / 10 * math.tau + math.pi / 10
        ball((math.sin(a) * 1.38, 1.5, math.cos(a) * 1.38), (.14, .2, .14), ['#ef4444', '#38bdf8', '#22c55e', '#c084fc'][i % 4], 10, 8)
    rbox((0, .46, 1.85), (1.0, .1, .7), '#e23b50', .04)
    rbox((0, .2, 2.2), (1.1, .42, .3), '#e23b50', .08)
    # kursi raja di belakang sultan
    rbox((0, 3.05, -.82), (1.75, 1.75, .26), '#ffd23d', .3, 4)
    revolve([(.01, -.02), (.84, 0), (.01, .02)], '#ffd23d', c=(0, 3.9, -.82), n=4)
    ball((0, 3.86, -.82), (.875, .42, .14), '#ffd23d', 20, 12)
    rbox((0, 3.15, -.66), (1.3, 1.55, .12), '#b3263a', .34, 4)
    for x, y in ((-.32, 2.9), (.32, 2.9), (0, 3.35), (-.32, 3.75), (.32, 3.75)):
        ball((x, y, -.59), .07, '#ffd23d', 8, 6)
    for x in (-.92, .92):
        rbox((x, 2.62, -.35), (.3, .26, .95), '#ffd23d', .12)
        tube([(x, 2.2, .02), (x, 2.55, .02)], [.11, .11], '#f4b913', 10)
        ball((x, 2.72, .14), .2, '#ffd23d', 12, 8)
        ball((x, 3.98, -.82), .2, '#ffd23d', 12, 8)
    mahkota((0, 4.24, -.82), .34)
    for side in (-1, 1):  # tiang bertirai dan tumpukan koin
        x = side * 2.05
        revolve([(.01, 0), (.38, .02), (.34, .3), (.2, .4)], '#f4b913', c=(x, 0, -1.3), n=16)
        tube([(x, .3, -1.3), (x, 5.35, -1.3)], [.15, .13], '#ffd23d', 14)
        for y in (.8, 4.7): revolve([(.13, -.09), (.23, 0), (.13, .09)], '#fff0a8', c=(x, y, -1.3), n=14)
        ball((x, 5.5, -1.3), .27, '#ef4444', 14, 10)
        tube([(x - side * .1, 4.6, -1.25), (x - side * .42, 3.7, -1.2), (x - side * .12, 2.8, -1.22), (x - side * .05, 1.9, -1.25)], [.1, .34, .13, .2], '#c22f45', 12)
        revolve([(.11, -.08), (.2, 0), (.11, .08)], '#ffd23d', c=(x - side * .12, 2.8, -1.22), n=12)
        for cx, cz, n in ((1.55, 1.3, 5), (1.95, .85, 3), (1.15, 1.72, 2)):
            for i in range(n):
                revolve([(.01, -.045), (.2, -.04), (.23, 0), (.2, .04), (.01, .045)], '#ffd23d' if i % 2 else '#f4b913', c=(side * cx + (i % 2) * .03, .47 + i * .095, cz), n=14)

def papan_sultan():  # titik (0,0) = tengah papan
    rbox((0, 0, -.14), (4.0, 1.12, .22), '#8a5a2e', .2, 3)
    rbox((0, 0, -.04), (3.8, .94, .12), '#ffd23d', .18, 3)
    rbox((0, 0, .02), (3.5, .7, .08), '#8f1d2c', .12, 3)
    for x in (-1.92, 1.92):
        ball((x, 0, -.02), .24, '#ffd23d', 14, 10)
        ball((x, 0, .18), .11, '#38bdf8', 10, 8)

here = os.path.dirname(os.path.abspath(__file__))
for file, fns in (('harbor', [house_a, house_b, tree_round, tree_pine, palm, rock, lamp, bollard]), ('dermaga', [boat, buoy, barrel, crate]), ('kapal', [kapal]),
                  ('panggung', [gerbang, papan_jawara, takhta, papan_sultan])):
    path = os.path.join(here, '..', 'public', 'models', file + '.json')
    data = json.load(open(path)) if os.path.exists(path) else {}
    for fn in fns:
        data[fn.__name__] = build(fn)
        print('TRIS', fn.__name__, len(data[fn.__name__]['p']) // 9)
    json.dump(data, open(path, 'w'), separators=(',', ':'))
