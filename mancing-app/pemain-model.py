# Model pemain: blender --background --factory-startup --python pemain-model.py  (menulis public/models/pemain.json)
import bpy, bmesh, math, json, os
from mathutils import Vector, Matrix
LOW = False
META = {}
col = bpy.data.collections.new('ContohReal'); bpy.context.scene.collection.children.link(col)

def ball(bm, c, r, u=20, v=14):
    if LOW: u, v = min(u, 12), min(v, 8)
    r = (r, r, r) if isinstance(r, (int, float)) else r
    bmesh.ops.create_uvsphere(bm, u_segments=u, v_segments=v, radius=1, matrix=Matrix.Translation(c) @ Matrix.Diagonal((*r, 1)))
def cap(bm, a, b, r0, r1, n=18):
    seg = (n, max(5, n*2//3))
    a, b = Vector(a), Vector(b); d = b - a
    ball(bm, a, r0, *seg); ball(bm, b, r1, *seg)
    m = Matrix.Translation((a + b) / 2) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=n, radius1=r0, radius2=r1, depth=d.length, matrix=m)

# Blender: Z ke atas, muka karakter ke -Y
B = {'hips': ((0,0,.86),(0,0,1.0)), 'spine': ((0,0,1.0),(0,0,1.16)), 'chest': ((0,0,1.16),(0,0,1.36)), 'head': ((0,0,1.40),(0,0,1.80))}
for s, x in (('L', 1), ('R', -1)):
    B['upper.'+s] = ((x*.23,0,1.29),(x*.33,0,1.07)); B['fore.'+s] = ((x*.33,0,1.07),(x*.39,-.02,.83))
    B['thigh.'+s] = ((x*.11,0,.86),(x*.125,-.01,.49)); B['shin.'+s] = ((x*.125,-.01,.49),(x*.135,.01,.09))
PARENT = {'hips':None,'spine':'hips','chest':'spine','head':'chest','upper.L':'chest','fore.L':'upper.L','upper.R':'chest','fore.R':'upper.R',
          'thigh.L':'hips','shin.L':'thigh.L','thigh.R':'hips','shin.R':'thigh.R'}
ORDER = list(PARENT)
PIECES = []
def piece(name, color, build, bones, voxel=.012, smooth=8, ratio=.25, rough=.8):
    bm = bmesh.new(); build(bm)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); col.objects.link(o)
    if voxel:
        m = o.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = voxel
        if smooth:
            m = o.modifiers.new('s', 'SMOOTH'); m.iterations = smooth; m.factor = .6
        m = o.modifiers.new('d', 'DECIMATE'); m.ratio = ratio
    PIECES.append((o, color, bones, rough))
    META[o.name] = (TAG[0], ROLE.get(name, color))

TAG = ['base']
ROLE = {'kulit':'skin','tangan':'skin','baju':'shirt','rompi':'vest','saku':'vest2','celana':'pants','rambut':'hair','alis':'hair','sepatu':'shoes'}
def skin(bm):
    ball(bm,(0,0,1.585),(.205,.195,.215)); ball(bm,(0,-.035,1.53),(.165,.16,.14))
    cap(bm,(0,0,1.33),(0,-.005,1.46),.07,.075)
    ball(bm,(0,-.196,1.535),(.018,.02,.016))
    for x in (1,-1): ball(bm,(x*.205,0,1.565),(.028,.045,.058))
piece('kulit','#d9a074',skin,['chest','head'],voxel=.011,smooth=6,ratio=.1,rough=.6)
def arms(bm):
    for x in (1,-1):
        cap(bm,(x*.315,0,1.10),(x*.385,-.018,.86),.058,.042)
        ball(bm,(x*.40,-.022,.80),(.04,.052,.062))
        cap(bm,(x*.385,-.05,.82),(x*.37,-.085,.775),.02,.016)
piece('tangan','#d9a074',arms,['fore.L','fore.R'],voxel=.009,smooth=4,ratio=.08,rough=.6)
def shirt(bm):
    cap(bm,(0,0,.99),(0,0,1.16),.16,.178); cap(bm,(0,0,1.16),(0,0,1.25),.178,.175)
    cap(bm,(-.17,0,1.27),(.17,0,1.27),.098,.098)
    for x in (1,-1): cap(bm,(x*.22,0,1.28),(x*.315,0,1.10),.09,.068)
piece('baju','#2f7d6b',shirt,['hips','spine','chest','upper.L','upper.R','fore.L','fore.R'],smooth=6,ratio=.06,rough=.9)
def vest(bm):
    cap(bm,(0,.004,1.05),(0,.004,1.22),.19,.207)
    for x in (1,-1):
        cap(bm,(x*.12,0,1.22),(x*.13,0,1.33),.098,.082)
TAG[0]='vest'
piece('rompi','#c98a2e',vest,['spine','chest'],smooth=5,ratio=.06,rough=.85)
def pockets(bm):
    for x in (1,-1):
        for z,h in ((1.085,.07),(1.128,.02)):
            bmesh.ops.create_cube(bm,size=1,matrix=Matrix.Translation((x*.082,-.19 if z<1.1 else -.197,z))@Matrix.Diagonal((.085,.03,h,1)))
    bmesh.ops.create_cube(bm,size=1,matrix=Matrix.Translation((0,-.196,1.14))@Matrix.Diagonal((.012,.02,.2,1)))
piece('saku','#9c6a20',pockets,['spine','chest'],voxel=0,rough=.8)
TAG[0]='base'
def pants(bm):
    ball(bm,(0,0,.93),(.175,.14,.12))
    for x in (1,-1):
        cap(bm,(x*.085,0,.90),(x*.125,-.01,.49),.105,.072)
        cap(bm,(x*.125,-.01,.49),(x*.133,.008,.20),.072,.062)
piece('celana','#33465e',pants,['hips','thigh.L','thigh.R','shin.L','shin.R'],smooth=5,ratio=.06,rough=.9)
def belt(bm):
    bmesh.ops.create_cone(bm,cap_ends=False,segments=32,radius1=1,radius2=1,depth=.05,matrix=Matrix.Translation((0,0,.99))@Matrix.Diagonal((.182,.172,1,1)))
    bmesh.ops.create_cube(bm,size=1,matrix=Matrix.Translation((0,-.172,.99))@Matrix.Diagonal((.06,.015,.045,1)))
piece('sabuk','#3b2a1c',belt,['hips','spine'],voxel=0)
def boots(bm):
    for x in (1,-1):
        cap(bm,(x*.134,.006,.24),(x*.137,.012,.08),.073,.072)
        cap(bm,(x*.137,0,.065),(x*.142,-.11,.055),.068,.058)
piece('sepatu','#5a3b22',boots,['shin.L','shin.R'],voxel=.011,smooth=4,ratio=.08,rough=.65)
def hair(bm):
    ball(bm,(0,.028,1.66),(.224,.205,.165)); ball(bm,(0,.075,1.59),(.19,.15,.165))
    for x in (1,-1): ball(bm,(x*.175,.02,1.65),(.055,.09,.075))
    for x,z in ((-.11,1.745),(0,1.76),(.11,1.74)): ball(bm,(x,-.14,z),(.085,.07,.05))
piece('rambut','#2b1a12',hair,['head'],voxel=.013,smooth=5,ratio=.08,rough=.75)
LOW = True
def rigid(name, color, fn, rough=.5): piece(name,color,fn,['head'],voxel=0,rough=rough)
rigid('putihmata','#f7f3ea',lambda bm:[ball(bm,(x*.083,-.174,1.572),(.052,.022,.063)) for x in (1,-1)],.3)
rigid('iris','#3a2414',lambda bm:[ball(bm,(x*.081,-.196,1.568),(.042,.01,.053)) for x in (1,-1)],.2)
rigid('kilau','#ffffff',lambda bm:[ball(bm,(x*.081+.016,-.207,1.592),.0145,10,8) for x in (1,-1)],.1)
def brows(bm):
    for x in (1,-1):
        cap(bm,(x*.055,-.188,1.668),(x*.085,-.189,1.678),.006,.007,8); cap(bm,(x*.085,-.189,1.678),(x*.112,-.178,1.67),.007,.004,8)
rigid('alis','#2b1a12',brows)
def mouth(bm):
    pts=[(-.03,-.187,1.497),(-.015,-.193,1.487),(0,-.195,1.484),(.015,-.193,1.487),(.03,-.187,1.497)]
    for a,b in zip(pts,pts[1:]): cap(bm,a,b,.0062,.0062,8)
rigid('mulut','#8c3b32',mouth)
def revolve(bm, prof, n=40, tilt=0):
    n = min(n, 20)
    rings=[[bm.verts.new((r*.9*math.cos(i/n*math.tau),r*.9*math.sin(i/n*math.tau),z+.014)) for i in range(n)] for r,z in prof]
    for a,b in zip(rings,rings[1:]):
        for i in range(n): bm.faces.new((a[i],a[(i+1)%n],b[(i+1)%n],b[i]))
    bmesh.ops.rotate(bm,verts=bm.verts,cent=(0,0,1.75),matrix=Matrix.Rotation(math.radians(tilt),3,'X'))
TAG[0]='hat:straw'
rigid('topi','#d9b86c',lambda bm:revolve(bm,[(.37,1.700),(.375,1.712),(.30,1.745),(.21,1.765),(.195,1.84),(.165,1.885),(.09,1.905),(.001,1.91)],tilt=-8),.95)
rigid('pita','#8e2f28',lambda bm:revolve(bm,[(.214,1.762),(.208,1.80)],tilt=-8),.8)

rigid('kilaukecil','#ffffff',lambda bm:[ball(bm,(x*.081-.015,-.206,1.546),.007,8,6) for x in (1,-1)],.1)
rigid('pipi','#e8766a',lambda bm:[ball(bm,(x*.132,-.157,1.505),(.042,.014,.025)) for x in (1,-1)],.6)

# ---- Proporsi chibi: tiap tulang punya skala sendiri, titik ikut campuran bobotnya (jadi sambungannya tetap mulus) ----
SC={b:(1.14,1.18,.72) for b in ('hips','spine','chest')}
SC['head']=(1.78,1.74,1.66)
for s_ in ('L','R'):
    SC['upper.'+s_]=SC['fore.'+s_]=(1.22,1.3,.68)
    SC['thigh.'+s_]=SC['shin.'+s_]=(1.22,1.3,.5)
mul=lambda s,v:Vector((s[0]*v.x,s[1]*v.y,s[2]*v.z))
NH={'hips':Vector((0,0,.495))}
for b in ORDER[1:]:
    q=PARENT[b]; NH[b]=NH[q]+mul(SC[q],Vector(B[b][0])-Vector(B[q][0]))
def warp(p,ws,name):
    if name=='sepatu':  # sepatu dibesarkan rata di sekitar mata kaki supaya tidak gepeng
        b='shin.L' if p.x>0 else 'shin.R'
        ankle=NH[b]+mul(SC[b],Vector(B[b][1])-Vector(B[b][0]))
        return ankle+mul((1.3,1.3,1.05),p-Vector(B[b][1]))
    out_=Vector((0,0,0))
    for w,i in ws:
        b=ORDER[i]
        if w: out_+=w*(NH[b]+mul(SC[b],p-Vector(B[b][0])))
    return out_

def domes(prof, n=20): return lambda bm: revolve(bm, prof, n=n)
def box_(bm,c,sz): bmesh.ops.create_cube(bm,size=1,matrix=Matrix.Translation(c)@Matrix.Diagonal((*sz,1)))
TAG[0]='hat:cap'
rigid('topi_cap','shirt',domes([(.236,1.69),(.232,1.76),(.195,1.835),(.11,1.88),(.001,1.895)]))
rigid('lidah_cap','shirt',lambda bm:ball(bm,(0,-.235,1.712),(.125,.125,.016)))
rigid('kancing','#f8fafc',lambda bm:ball(bm,(0,0,1.895),.025))
TAG[0]='hat:beanie'
rigid('kupluk','pants',domes([(.238,1.69),(.238,1.78),(.19,1.855),(.1,1.895),(.001,1.905)]))
rigid('lipatan','#f8fafc',domes([(.246,1.69),(.246,1.737),(.232,1.742)]))
rigid('pompom','#f8fafc',lambda bm:ball(bm,(0,0,1.945),.06))
TAG[0]='hat:bucket'
rigid('ember','shirt',domes([(.305,1.69),(.242,1.745),(.217,1.75),(.198,1.862),(.14,1.89),(.001,1.895)]))
rigid('pita_ember','#f8fafc',domes([(.222,1.755),(.214,1.795)]))
TAG[0]='hat:captain'
rigid('pet_biru','#1e3a8a',domes([(.234,1.715),(.238,1.775)]))
rigid('pet_putih','#f8fafc',domes([(.238,1.775),(.275,1.85),(.235,1.9),(.001,1.91)]))
rigid('pet_lidah','#111827',lambda bm:ball(bm,(0,-.232,1.722),(.13,.11,.014)))
rigid('lencana','#f5c542',lambda bm:ball(bm,(0,-.245,1.815),(.04,.018,.04)))
TAG[0]='hair:long'
def longhair(bm):
    ball(bm,(0,.095,1.52),(.215,.13,.2))
    for x in (1,-1): cap(bm,(x*.19,.03,1.62),(x*.185,.04,1.43),.06,.05)
piece('rambut_panjang','hair',longhair,['head'],voxel=.015,smooth=4,ratio=.1)
TAG[0]='hair:pigtail'
def pigs(bm):
    for x in (1,-1): ball(bm,(x*.265,.04,1.52),(.08,.085,.12))
piece('kuncir','hair',pigs,['head'],voxel=.015,smooth=3,ratio=.1)
rigid('ikat','#ec4899',lambda bm:[ball(bm,(x*.235,.035,1.625),.035) for x in (1,-1)])
TAG[0]='hair:spiky'
def spk(bm):
    for x,y,z in ((-.12,0,1.81),(0,.02,1.845),(.12,0,1.81),(-.06,.11,1.80),(.07,-.09,1.80)): cap(bm,(x*.6,y*.6,1.74),(x,y,z),.085,.022)
piece('jabrik','hair',spk,['head'],voxel=.014,smooth=2,ratio=.1)
TAG[0]='bow'
rigid('pita_rambut','#ec4899',lambda bm:[ball(bm,(.13+x*.05,-.1,1.815),(.05,.03,.04)) for x in (1,-1)]+[ball(bm,(.13,-.11,1.815),.025)])
TAG[0]='bib'
def bib(bm):
    box_(bm,(0,-.172,1.07),(.2,.03,.14))
    for x in (1,-1):
        box_(bm,(x*.085,-.168,1.2),(.035,.03,.16)); ball(bm,(x*.07,-.19,1.115),.018)
piece('kodok','pants',bib,['spine','chest'],voxel=0)

def segd(p,a,b):
    a,b=Vector(a),Vector(b); d=b-a; t=max(0,min(1,(p-a).dot(d)/d.length_squared)); return (p-(a+d*t)).length
out=[]; total=0
for o,color,bones,rough in PIECES:
    for poly in o.data.polygons: poly.use_smooth=o.name not in ('saku','kodok')
    dg=bpy.context.evaluated_depsgraph_get()
    ev=o.evaluated_get(dg); me=ev.to_mesh(); me.calc_loop_triangles()
    if o.name in ('saku','kodok'):  # kotak bersudut tajam: pecah titik supaya normalnya rata
        bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.split_edges(bm,edges=bm.edges); bm.to_mesh(me); bm.free(); me.update(); me.calc_loop_triangles()
    P=[];N=[];I=[];SI=[];SW=[]
    for v in me.vertices:
        p=Vector(v.co); n=v.normal
        cand=[b for b in bones if not (b.startswith(('upper','fore')) and abs(p.x)<.17)
              and not (b[-2:]=='.L' and p.x<0) and not (b[-2:]=='.R' and p.x>0)] or bones
        if 'head' in cand and len(bones)>1: cand=['head'] if p.z>1.43 else ['chest','head']
        w=sorted((((1/(segd(p,*B[b])+.012))**6,ORDER.index(b)) for b in cand),reverse=True)[:4]
        s=sum(x for x,_ in w); w+=[(0,0)]*(4-len(w))
        SI+=[i for _,i in w]; SW+=[round(x/s,4) for x,_ in w]
        q=warp(p,[(x/s,i) for x,i in w],o.name); P+=[round(q.x,4),round(q.z,4),round(-q.y,4)]; N+=[round(n.x,3),round(n.z,3),round(-n.y,3)]
    for t in me.loop_triangles: I+=list(t.vertices)
    total+=len(I)//3
    tag, role = META[o.name]
    out.append(dict(tag=tag,color=role,p=[round(v,3) for v in P],n=[round(v,2) for v in N],i=I,si=SI,sw=[round(v,3) for v in SW]))
    ev.to_mesh_clear()
conv=lambda v:[v[0],v[2],-v[1]]
bones=[dict(name=b,parent=ORDER.index(PARENT[b]) if PARENT[b] else -1,head=conv(NH[b])) for b in ORDER]
here=os.path.dirname(os.path.abspath(__file__))
json.dump(dict(bones=bones,pieces=out),open(os.path.join(here,'..','public','models','pemain.json'),'w'),separators=(',',':'))
print('TRIS', total, {t:sum(len(p['i'])//3 for p in out if p['tag']==t) for t in {p['tag'] for p in out}})
