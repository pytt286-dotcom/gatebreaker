# Renders the strength-tier badges (1.17) into app/img/badges/tier-<id>.webp with Blender's Cycles.
# Same ladder as 1.12 (round shield > shield > laurel > star > wings > crystal > crown), now real 3D:
# raised metal rims, enamel or cut-crystal faces, feathered wings. Everything is modelled here from plain
# shapes (no outside artwork, so no credits needed). Never copy another app's badges.
#
#   pip install bpy scipy matplotlib pillow && python3 tools/badges-render.py [tier ...]      (about 2 minutes)
import bpy, math, os, sys, time
import numpy as np
from mathutils import Vector
from scipy import ndimage as nd
from matplotlib.path import Path
ROOT=os.path.abspath(os.path.dirname(os.path.abspath(__file__))+'/..'); OUT=ROOT+'/tools/.art-src'; os.makedirs(OUT,exist_ok=True)
RES=int(os.environ.get('RES','640')); SPP=int(os.environ.get('SPP','160'))
CUR=['']; SC={}; OY={}
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s=bpy.context.scene; s.render.engine='CYCLES'; s.cycles.device='CPU'; s.cycles.samples=SPP; s.cycles.use_denoising=True
    s.render.resolution_x=s.render.resolution_y=RES; s.render.film_transparent=True
    s.render.image_settings.file_format='PNG'; s.render.image_settings.color_mode='RGBA'
    s.view_settings.view_transform='Standard'; s.view_settings.look='None'
    w=bpy.data.worlds.new('w'); s.world=w; w.use_nodes=True; nt=w.node_tree; bg=nt.nodes['Background']
    # studio: dark floor, bright sky band, so bevels catch crisp highlights
    tc=nt.nodes.new('ShaderNodeTexCoord'); sep=nt.nodes.new('ShaderNodeSeparateXYZ'); r=nt.nodes.new('ShaderNodeValToRGB'); mp=nt.nodes.new('ShaderNodeMapRange')
    mp.inputs[1].default_value=-1; mp.inputs[2].default_value=1
    nt.links.new(tc.outputs['Generated'],sep.inputs[0]); nt.links.new(sep.outputs['Y'],mp.inputs[0]); nt.links.new(mp.outputs[0],r.inputs[0]); nt.links.new(r.outputs[0],bg.inputs[0])
    e=r.color_ramp.elements; e[0].position=0; e[0].color=(.02,.025,.05,1); e[1].position=1; e[1].color=(.55,.6,.72,1)
    for p,c in((.42,.06),(.5,.35),(.56,.12),(.72,.9),(.8,.4)):
        x=e.new(p); x.color=(c,c,c*1.08,1)
    bg.inputs[1].default_value=1.0
    cam=bpy.data.cameras.new('c'); cam.type='ORTHO'; cam.ortho_scale=SC.get(CUR[0],2.6); co=bpy.data.objects.new('c',cam); co.location=(0,OY.get(CUR[0],.1),8); s.collection.objects.link(co); s.camera=co
    def area(loc,size,en,col=(1,1,1)):
        l=bpy.data.lights.new('l','AREA'); l.energy=en; l.size=size; l.color=col; o=bpy.data.objects.new('l',l); o.location=loc; o.rotation_euler=(Vector((0,0,0))-Vector(loc)).to_track_quat('-Z','Y').to_euler(); s.collection.objects.link(o)
    area((-3,4,4),2.2,420); area((3.5,1,3),1.2,120,(.8,.88,1)); area((0,-4,2.5),2.5,90,(1,.86,.7))

def mat(name,col,metal=1,rough=.25,emit=None,es=0,alpha=1,coat=0,bump=0,scale=9):
    m=bpy.data.materials.new(name); m.use_nodes=True; nt=m.node_tree; b=nt.nodes['Principled BSDF']; I=b.inputs
    I['Base Color'].default_value=(*col,1); I['Metallic'].default_value=metal; I['Roughness'].default_value=rough
    I['Coat Weight'].default_value=coat; I['Coat Roughness'].default_value=.05
    if emit: I['Emission Color'].default_value=(*emit,1); I['Emission Strength'].default_value=es
    if bump:
        n=nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=scale; n.inputs['Detail'].default_value=6; bp=nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=bump; bp.inputs['Distance'].default_value=.06
        tc=nt.nodes.new('ShaderNodeTexCoord'); nt.links.new(tc.outputs['Object'],n.inputs['Vector']); nt.links.new(n.outputs[0],bp.inputs['Height']); nt.links.new(bp.outputs[0],I['Normal'])
    return m
def poly(name,rings,z,depth,bev,m,seg=3,smooth=False):
    c=bpy.data.curves.new(name,'CURVE'); c.dimensions='2D'; c.fill_mode='BOTH'; c.extrude=depth/2; c.bevel_depth=bev; c.bevel_resolution=seg; c.offset=-bev
    for pts in rings:
        s=c.splines.new('POLY'); s.points.add(len(pts)-1); s.use_cyclic_u=True
        for i,(x,y) in enumerate(pts): s.points[i].co=(x,y,0,1)
    o=bpy.data.objects.new(name,c); o.location=(0,0,z); c.materials.append(m); bpy.context.scene.collection.objects.link(o); return o
def rot(p,a,o=(0,0)):
    ca,sa=math.cos(a),math.sin(a); return [(o[0]+(x*ca-y*sa),o[1]+(x*sa+y*ca)) for x,y in p]
def facet(name,pts,z,h,m,top=.0,c=None):
    """A cut crystal: outline at z, ridge/apex above it."""
    cx=sum(p[0] for p in pts)/len(pts) if c is None else c[0]; cy=sum(p[1] for p in pts)/len(pts) if c is None else c[1]
    n=len(pts); v=[(x,y,z) for x,y in pts]; f=[]
    if top>0:
        v+=[(cx+(x-cx)*top,cy+(y-cy)*top,z+h) for x,y in pts]; f=[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)]+[tuple(range(n,2*n))]
    else: v.append((cx,cy,z+h)); f=[(i,(i+1)%n,n) for i in range(n)]
    me=bpy.data.meshes.new(name); me.from_pydata(v,[],f); me.materials.append(m); o=bpy.data.objects.new(name,me); bpy.context.scene.collection.objects.link(o)
    b=o.modifiers.new('b','BEVEL'); b.width=.008; b.segments=2; return o
def star(x,y,r,m,z,h=.12,n=4,inn=.3):
    p=[]
    for i in range(2*n):
        q=r if i%2==0 else r*inn; q*=1.35 if (n==4 and i%4==0) else 1; p.append((x+q*math.sin(i*math.pi/n),y+q*math.cos(i*math.pi/n)))
    return facet('star',p,z,h,m,0,(x,y))
def shard(x,y,a,L,w,m,z,h=.09): # a crystal blade pointing along angle a
    p=[(-w,0),(-w*.75,L*.62),(0,L),(w*.75,L*.62),(w,0),(0,-L*.12)]
    return facet('sh',rot(p,a,(x,y)),z,h,m,0,rot([(0,L*.5)],a,(x,y))[0])
S=lambda h:tuple(((int(h[i:i+2],16)/255+.055)/1.055)**2.4 if int(h[i:i+2],16)>10 else int(h[i:i+2],16)/255/12.92 for i in(1,3,5))
def gem(x,y,r,m,z,h=.09,n=6,sy=1.25):
    p=[(x+r*math.sin(i*2*math.pi/n),y+sy*r*math.cos(i*2*math.pi/n)) for i in range(n)]
    return facet('gem',p,z,h,m,.52)
PAL=dict(mortal=('#c9ced8','#8b93a3','#dfe5ee','#c3cede'),warrior=('#4fd07a','#0e5a2c','#46cf6a','#46cf6a'),knight=('#8fc2ff','#123f86','#4c9ff5','#4c9ff5'),hero=('#c79bff','#46158f','#a95fff','#a95fff'),legend=('#ffc628','#8a4b06','#ffd24a','#ffb400'),demigod=('#ffb27a','#8a2f04','#ff7a1a','#ff7a1a'),immortal=('#ffcf5a','#5a0610','#ff1f38','#ff2b40'))
T=list(PAL)
def mats(id):
    p=PAL[id]; r=dict(mortal=.85).get(id,.2); st=id=='mortal'
    m=mat('m',S(p[0]),0 if st else 1,r,bump=.8 if st else 0); m2=mat('m2',S(p[1]),0 if st else 1,.35 if not st else .9,bump=.8 if st else 0)
    cr=None; gm=mat('gm',S(p[2]),0,.05,S(p[3]),.5 if st else 1.7,coat=1)
    hot=mat('hot',(1,.97,.9),.2,.08,tuple(min(1,c*.5+.5) for c in S(p[3])),.9,coat=1); steel=mat('steel',S('#dfe6f2'),1,.18); return m,m2,cr,gm,hot,steel
def bez(p,n=16):
    out=[]
    for s in p:
        if len(s)==2: out.append(s); continue
        a=out[-1]; b,c,d=s
        for i in range(1,n+1): t=i/n; u=1-t; out.append(tuple(u**3*a[k]+3*u*u*t*b[k]+3*u*t*t*c[k]+t**3*d[k] for k in(0,1)))
    return out
def sym(r): return r+[(-x,y) for x,y in reversed(r) if abs(x)>1e-6]
circ=lambda r,n=48,x=0,y=0:[(x+r*math.cos(i*2*math.pi/n),y+r*math.sin(i*2*math.pi/n)) for i in range(n)]
def relief(outs,holes,z,h,m,wid=.16,ridge=False,res=.0042,smooth=1.4,mod=None,skirt=.03):
    A=np.concatenate([np.array(o) for o in outs]); x0,y0=A.min(0)-.02; x1,y1=A.max(0)+.02
    gx=np.arange(x0,x1,res); gy=np.arange(y0,y1,res); X,Y=np.meshgrid(gx,gy); P=np.c_[X.ravel(),Y.ravel()]; M=np.zeros(len(P),bool)
    for o in outs: M|=Path(o).contains_points(P)
    for o in holes: M&=~Path(o).contains_points(P)
    M=M.reshape(X.shape); D=nd.distance_transform_edt(M)*res; t=np.clip(D/wid,0,1); H=h*(t if ridge else np.sqrt(1-(1-t)**2))
    if mod is not None: H=H+mod(X,Y,t)*np.clip(D/.02,0,1)
    H=nd.gaussian_filter(H,smooth); idx=-np.ones(M.shape,int); idx[M]=np.arange(M.sum()); v=np.c_[X[M],Y[M],z+H[M]]
    a,b,c,d=idx[:-1,:-1],idx[:-1,1:],idx[1:,1:],idx[1:,:-1]; ok=(a>=0)&(b>=0)&(c>=0)&(d>=0); f=np.c_[a[ok],b[ok],c[ok],d[ok]]
    me=bpy.data.meshes.new('r'); me.from_pydata(v.tolist(),[],f.tolist()); me.materials.append(m); me.polygons.foreach_set('use_smooth',[True]*len(me.polygons)); o=bpy.data.objects.new('r',me); bpy.context.scene.collection.objects.link(o); return o
SH=sym(bez([(0,.80),((.2,.80),(.42,.74),(.60,.62)),((.64,.30),(.64,.06),(.60,-.12)),((.52,-.46),(.28,-.70),(0,-.88))]))
def sc(p,k,dy=0,cy=-.02): return [(x*k,cy+(y-cy)*k+dy) for x,y in p]
def shield3(m,m2,field,k=1,dy=0,crystal=None):
    """Raised metal rim, thin dark groove, bright inner lip, then the enamel (or cut crystal) face."""
    s=lambda q:sc(SH,q*k,dy)
    poly('back',[s(1.0)],-.1,.12,.02,m2)
    relief([s(1.0)],[s(.80)],-.04,.15,m,.066,res=.003,smooth=3.2)
    poly('gr',[s(.82)],-.03,.05,0,m2)
    if crystal:
        n=9; q=s(.745); c=(0,dy-.02); idx=[int(i*len(q)/12) for i in range(12)]; pts=[(0,.80),(.36,.755),(.60,.62),(.632,.2),(.57,-.22),(.34,-.62),(0,-.88)]; pts=[(x*.775*k,-.02+(y+.02)*.775*k+dy) for x,y in pts]; pts=pts+[(-x,y) for x,y in reversed(pts[1:-1])]
        facet('cs',pts,.0,.17,crystal,.56,(0,.0+dy))
    else: relief([s(.775)],[],-.01,.1,field,.5,smooth=4)
def chev(y,m,w=.27,t=.12,z=.09): relief([[(-w,y+.13),(0,y-.06),(w,y+.13),(w,y+.13-t),(0,y-.06-t),(-w,y+.13-t)]],[],z,.075,m,.082,ridge=True,smooth=1)
def star5(r,m,z,y=0,h=.13): return facet('s5',[( (r if i%2==0 else r*.42)*math.sin(i*math.pi/5), y+(r if i%2==0 else r*.42)*math.cos(i*math.pi/5)) for i in range(10)],z,h,m,0,(0,y))
def leaf(x,y,a,L,w,m,z):
    p=bez([(0,0),((w,L*.2),(w,L*.65),(0,L)),((-w,L*.65),(-w,L*.2),(0,0))],10); relief([rot(p,a,(x,y))],[],z,.06,m,w*.55,ridge=True,smooth=.9)
def laurel(m,R=.84,a0=28,a1=150,n=8,z=-.02,cy=-.05,L=.27):
    for sx in(-1,1):
        st=[(sx*(R+.012)*math.sin(math.radians(180-(180-a1)+0-(a1-a0)*i/24)),cy-(-(R+.012))*math.cos(math.radians(a1-(a1-a0)*i/24))) for i in range(25)]; st2=[(x*(R-.012)/(R+.012),cy+(y-cy)*(R-.012)/(R+.012)) for x,y in st]
        relief([st+st2[::-1]],[],z,.03,m,.012,smooth=.6)
        for i in range(n):
            t=math.radians(a1-(a1-a0)*(i+.3)/n); x,y=sx*R*math.sin(t),cy+R*math.cos(t); th=-sx*t+sx*math.pi/2  # along the stem, pointing up
            for o in(-1,1): leaf(x,y,th+(-sx)*0+o*.62,L*(1-.035*i),.062,m,z+.012*(o>0)+.002*i)
def wings(m,m2,k=1,rows=((7,.84),(6,.62),(4,.4)),lift=0):
    for sx in(-1,1):
        for r,(n,L0) in enumerate(rows):
            for i in range(n):
                t=i/(n-1); a=math.radians(20+lift+ (104-lift)*t); L=L0*k*(1-.42*t**1.3); x,y=.42+.12*math.sin(t*3)-.02*r,.36-.62*t
                f=lambda q:q*sx; me=m if r%2==0 else m2
                p=(sx*x,y*1.0+.05); feather(p,a,L,.125*k*(1-.12*r),me,-.3+.035*r+.004*(n-i),sx)
def feather(p,a,L,w,m,z,sx):
    q=bez([(0,-.02),((w*1.05,L*.12),(w*1.05,L*.62),(-.1*L,L)),((-w*.55,L*.8),(-w*.7,L*.36),(0,-.02))],14); q=rot(q,-a); q=[(p[0]+sx*x,p[1]+y) for x,y in q]
    relief([q],[],z,.07,m,w*.7,smooth=1.1,ridge=False)
def crown(m,gm,y,k=1,z=.02):
    c=[(-.36,0),(-.46,.4),(-.25,.2),(0,.52),(.25,.2),(.46,.4),(.36,0)]; c=[(x*k,y+v*k) for x,v in c]; relief([c],[],z,.12,m,.06,smooth=1.2)
    b=[(-.38,-.07),(-.37,.06),(.37,.06),(.38,-.07)]; relief([[(x*k,y+v*k) for x,v in b]],[],z+.05,.1,m,.05)
    for x,v,r in((-.46,.42,.05),(0,.55,.065),(.46,.42,.05)): bpy.ops.mesh.primitive_uv_sphere_add(radius=r*k,location=(x*k,y+v*k,z+.06),segments=32,ring_count=16); o=bpy.context.object; o.data.materials.append(gm); bpy.ops.object.shade_smooth()
    for x in(-.22,0,.22): gem(x*k,y,.045*k,gm,z+.14,.04)
def rays(n,r0,r1,m,z,cy=0,w=.05):
    for i in range(n):
        a=i*2*math.pi/n; shard(r0*math.sin(a),cy+r0*math.cos(a),-a,(r1-r0)*(1 if i%2==0 else .66),w,m,z,.05)
def halo(col,z,R,es):
    m=bpy.data.materials.new('halo'); m.use_nodes=True; nt=m.node_tree; nt.nodes.clear(); N=nt.nodes.new; L=nt.links.new; o=N('ShaderNodeOutputMaterial'); mx=N('ShaderNodeMixShader'); tr=N('ShaderNodeBsdfTransparent'); em=N('ShaderNodeEmission'); em.inputs[0].default_value=(*col,1); em.inputs[1].default_value=es
    tc=N('ShaderNodeTexCoord'); mp=N('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(1/R,1/R,1); g=N('ShaderNodeTexGradient'); g.gradient_type='SPHERICAL'; pw=N('ShaderNodeMath'); pw.operation='POWER'; pw.inputs[1].default_value=1.3
    L(tc.outputs['Object'],mp.inputs[0]); L(mp.outputs[0],g.inputs[0]); L(g.outputs[1],pw.inputs[0]); L(pw.outputs[0],mx.inputs[0]); L(tr.outputs[0],mx.inputs[1]); L(em.outputs[0],mx.inputs[2]); L(mx.outputs[0],o.inputs[0]); poly('halo',[circ(R*.99,64)],z,.001,0,m)
def fD(id):
    k=T.index(id); m,m2,cr,gm,hot,st=mats(id); en=lambda c,r=.22:mat('en',S(c),.55,r,coat=1)
    if id=='mortal':
        w=mat('wood',S('#b4bbc8'),0,.6,bump=.55,scale=5); iron=mat('iron',S('#99a1b0'),1,.42,bump=.25,scale=14)
        R=.72; pl=lambda X,Y,t:-.035*(np.abs(((X+.12)%.24)-.12)<.009)
        relief([circ(R,96)],[],-.05,.1,w,.7,mod=pl); relief([circ(R+.09,96)],[circ(R-.045,96)],-.04,.15,iron,.06); poly('b',[circ(R+.05,64)],-.1,.08,0,iron)
        relief([circ(.27,64)],[circ(.2,64)],.03,.09,iron,.03); relief([circ(.21,64)],[],.03,.2,iron,.21)
        for i in range(12): a=i*math.pi/6+.26; bpy.ops.mesh.primitive_uv_sphere_add(radius=.034,location=((R+.022)*math.sin(a),(R+.022)*math.cos(a),.1)); bpy.context.object.data.materials.append(iron); bpy.ops.object.shade_smooth()
    if id=='warrior':
        shield3(m,m2,en('#1f9a48',.3)); chev(.0,mat('cm',S('#e2ffe9'),1,.2),.33,.18)
        for x,y in((.545,.57),(-.545,.57),(0,-.795)): bpy.ops.mesh.primitive_uv_sphere_add(radius=.036,location=(x,y,.08)); bpy.context.object.data.materials.append(m); bpy.ops.object.shade_smooth()
    if id=='knight':
        laurel(m,.8,58,158,6,-.12,-.1); shield3(m,m2,en('#2f7fe0')); [chev(y,mat('cm',S('#ffffff'),1,.14),.32,.15) for y in(.2,-.1)]
    if id=='hero':
        laurel(m,.86,24,160,9,-.12,-.06); shield3(m,m2,en('#7a35d8')); star5(.4,mat('sm',S('#f3e8ff'),1,.14),.08,.02,.18)
    if id=='legend':
        wings(m,mat('w2',S('#ffe07a'),1,.22),.98); shield3(m,m2,en('#e3a012')); star5(.4,mat('sm',S('#fff6d6'),1,.14),.08,.02,.16)
    if id=='demigod':
        halo(S('#ff6a10'),-.5,1.12,.8); wings(mat('w1',S('#f3ece6'),1,.17),mat('w2',S('#ff7a24'),1,.2),1.1,lift=-4); shield3(mat('fr',S('#efe9e4'),1,.15),m2,None,crystal=mat('cs',S('#ff6a12'),.15,.06,S('#ff5a08'),.45,coat=1)); star(0,-.0,.25,hot,.18,.07)
        facet('tp',[(-.13,.74),(0,.66),(.13,.74),(0,1.14)],.02,.12,mat('fr',S('#efe9e4'),1,.15),0,(0,.82)); gem(0,.84,.075,gm,.12)
    if id=='immortal':
        halo(S('#ff2b40'),-.55,1.14,.9); rays(24,.5,1.2,m,-.45,.02,.045); wings(m,mat('w2',S('#ff3a2e'),1,.24),1.16,((8,.88),(7,.66),(5,.42)),-6); shield3(m,m2,None,crystal=mat('cs',S('#ff1f38'),.15,.06,S('#ff1028'),.45,coat=1)); star(0,-.0,.25,mat('sg',S('#fff0c0'),.4,.12,S('#ffe9a8'),.8),.18,.09); crown(m,gm,.74,.74,.02)
ZM=[1.72,1.84,1.98,2.1,2.38,2.52,2.66]; YO=[0,-.04,-.06,-.04,.12,.13,.16]
if __name__=='__main__':
    for id in (sys.argv[1:] or T):
        t=time.time(); CUR[0]=id; k=T.index(id); SC[id]=ZM[k]; OY[id]=YO[k]; reset(); fD(id); bpy.context.scene.render.filepath=f'{OUT}/{id}.png'; bpy.ops.render.render(write_still=True); 
        from PIL import Image; f=f'{ROOT}/app/img/badges/tier-{id}.webp'; Image.open(f'{OUT}/{id}.png').resize((300,300),Image.LANCZOS).save(f,'WEBP',quality=84,method=6); print(id,round(time.time()-t,1),'s',os.path.getsize(f)//1024,'KB')
