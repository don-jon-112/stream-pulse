# Pustaka bantu pembuat model Shelter Meong di Blender (dijalankan lewat exec dari execute_blender_code).
import bpy, bmesh, math, os
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view

OUT = 'D:/AI/StreamChat/public/shelter'

def srgb(h):
    h = h.lstrip('#'); r, g, b = [int(h[i:i+2], 16) / 255 for i in (0, 2, 4)]
    f = lambda c: c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return (f(r), f(g), f(b), 1)

_mats = {}
def mat(color, rough=0.62, emit=0.0, metal=0.0, alpha=1.0):
    key = (color, rough, emit, metal, alpha)
    if key in _mats and _mats[key].name in bpy.data.materials: return _mats[key]
    m = bpy.data.materials.new('m%d' % len(_mats)); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = srgb(color)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    if emit:
        b.inputs['Emission Color'].default_value = srgb(color); b.inputs['Emission Strength'].default_value = emit
    if alpha < 1:
        b.inputs['Alpha'].default_value = alpha
        try: m.surface_render_method = 'BLENDED'
        except Exception: pass
    _mats[key] = m
    return m

def clear():
    for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
    for d in (bpy.data.meshes, bpy.data.curves, bpy.data.materials, bpy.data.lights, bpy.data.cameras):
        for x in list(d): d.remove(x)
    _mats.clear()

def _link(o):
    bpy.context.scene.collection.objects.link(o); return o

def pivot(loc=(0, 0, 0), parent=None, name='p'):
    o = bpy.data.objects.new(name, None); _link(o); o.location = loc
    if parent: o.parent = parent
    return o

def _finish(o, mesh, color, parent, loc, rot, smooth=True, **mk):
    mesh.materials.append(mat(color, **mk))
    if smooth:
        for p in mesh.polygons: p.use_smooth = True
    o.location = loc; o.rotation_euler = rot
    if parent: o.parent = parent
    return o

def rbox(size, loc, color, parent=None, bevel=0.03, rot=(0, 0, 0), name='b', segs=3, **mk):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=Vector(size), verts=bm.verts)
    mesh = bpy.data.meshes.new(name); bm.to_mesh(mesh); bm.free()
    o = _link(bpy.data.objects.new(name, mesh))
    if bevel > 0:
        md = o.modifiers.new('bv', 'BEVEL'); md.width = min(bevel, min(size) * 0.48); md.segments = segs; md.limit_method = 'ANGLE'
    return _finish(o, mesh, color, parent, loc, rot, **mk)

def sphere(r, loc, color, parent=None, scale=(1, 1, 1), name='s', **mk):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=24, v_segments=14, radius=r)
    mesh = bpy.data.meshes.new(name); bm.to_mesh(mesh); bm.free()
    o = _link(bpy.data.objects.new(name, mesh)); o.scale = scale
    return _finish(o, mesh, color, parent, loc, (0, 0, 0), **mk)

def cyl(r1, r2, depth, loc, color, parent=None, rot=(0, 0, 0), seg=24, name='c', **mk):
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r1, radius2=r2, depth=depth)
    mesh = bpy.data.meshes.new(name); bm.to_mesh(mesh); bm.free()
    o = _link(bpy.data.objects.new(name, mesh))
    return _finish(o, mesh, color, parent, loc, rot, **mk)

def torus(R, r, loc, color, parent=None, rot=(0, 0, 0), name='t', **mk):
    bm = bmesh.new()
    # torus manual: ring of tube segments
    segs, tub = 40, 10
    verts = []
    for i in range(segs):
        a = 2 * math.pi * i / segs
        row = []
        for j in range(tub):
            b = 2 * math.pi * j / tub
            row.append(bm.verts.new(((R + r * math.cos(b)) * math.cos(a), (R + r * math.cos(b)) * math.sin(a), r * math.sin(b))))
        verts.append(row)
    for i in range(segs):
        for j in range(tub):
            bm.faces.new((verts[i][j], verts[(i + 1) % segs][j], verts[(i + 1) % segs][(j + 1) % tub], verts[i][(j + 1) % tub]))
    mesh = bpy.data.meshes.new(name); bm.to_mesh(mesh); bm.free()
    o = _link(bpy.data.objects.new(name, mesh))
    return _finish(o, mesh, color, parent, loc, rot, **mk)

def text(s, loc, color, size=0.2, parent=None, rot=(math.pi / 2, 0, 0), extrude=0.01, align='CENTER', **mk):
    c = bpy.data.curves.new('txt', 'FONT'); c.body = s; c.size = size; c.extrude = extrude; c.align_x = align; c.align_y = 'CENTER'
    o = _link(bpy.data.objects.new('txt', c)); c.materials.append(mat(color, **mk))
    o.location = loc; o.rotation_euler = rot
    if parent: o.parent = parent
    return o

def delete_tree(root):
    kids = list(root.children_recursive) + [root]
    for o in kids: bpy.data.objects.remove(o, do_unlink=True)

# ---------- render ----------
def setup(w, h, samples=32, transparent=True):
    sc = bpy.context.scene
    sc.render.engine = 'BLENDER_EEVEE'
    sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = w, h, 100
    sc.render.film_transparent = transparent
    sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'; sc.render.image_settings.compression = 60
    sc.view_settings.view_transform = 'Standard'
    try: sc.eevee.taa_render_samples = samples
    except Exception: pass
    return sc

def ortho_camera(scale, loc, rot):
    cam = bpy.data.cameras.new('cam'); cam.type = 'ORTHO'; cam.ortho_scale = scale
    o = _link(bpy.data.objects.new('cam', cam)); o.location = loc; o.rotation_euler = rot
    bpy.context.scene.camera = o
    return o

def lights(sun=3.2, fill=120, ambient=0.9):
    sc = bpy.context.scene
    L = bpy.data.lights.new('sun', 'SUN'); L.energy = sun; L.angle = math.radians(18)
    so = _link(bpy.data.objects.new('sun', L)); so.rotation_euler = (math.radians(48), math.radians(8), math.radians(-32))
    A = bpy.data.lights.new('fill', 'AREA'); A.energy = fill; A.size = 4; A.color = (1.0, 0.92, 0.85)
    ao = _link(bpy.data.objects.new('fill', A)); ao.location = (-2.5, -4, 2.5); ao.rotation_euler = (math.radians(70), 0, math.radians(-30))
    w = bpy.data.worlds.get('W') or bpy.data.worlds.new('W'); w.use_nodes = True
    bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = (0.86, 0.88, 0.95, 1); bg.inputs[1].default_value = ambient
    sc.world = w

def render(path):
    bpy.context.scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
