"""Build the editable Blender source and the web GLB. No downloaded models.

Authoring coordinates match the web (X right, Y up, Z toward viewer).
V() maps them into Blender Z-up. glTF export converts them back to Y-up.
Run with Blender --background --factory-startup --python this_file -- --output DIR.
"""
import bpy, math, os, sys, json, argparse
from mathutils import Vector, Quaternion

parser = argparse.ArgumentParser()
parser.add_argument('--output', required=True)
parser.add_argument('--render', action='store_true')
args = parser.parse_args(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [])
OUT = os.path.abspath(args.output)
PROJECT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../..'))
MODEL = os.path.join(PROJECT, 'assets/blender/ersoylar-scene.source.glb')
os.makedirs(os.path.dirname(MODEL), exist_ok=True)
os.makedirs(OUT, exist_ok=True)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
for data in list(bpy.data.materials): bpy.data.materials.remove(data)

def V(p): return Vector((p[0], -p[2], p[1]))
def rgb(h):
    v = [int(h[i:i+2], 16) / 255 for i in (0,2,4)]
    return tuple(((c+.055)/1.055)**2.4 if c>.04045 else c/12.92 for c in v)
def material(name, color, rough=.5, metal=0, coat=0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    p = m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value = (*rgb(color), 1)
    p.inputs['Metallic'].default_value = metal
    p.inputs['Roughness'].default_value = rough
    p.inputs['Coat Weight'].default_value = coat
    m.diffuse_color = (*rgb(color), 1)
    return m

M = {
 'paint':material('Pearl white automotive paint','f0f2f1',.25,.15,.35),
 'facade':material('Warm white mineral facade','e4e7e5',.85),
 'concrete':material('Cast concrete slab edges','c4cac8',.86),
 'red':material('ERSOYLAR red powder coat','d91e29',.31,.34,.2),
 'redDark':material('Deep red structural steel','951721',.42,.4),
 'rubber':material('Tire rubber','202427',.88),
 'tread':material('Tread edges','303639',.94),
 'black':material('Graphite powder coat','252d30',.47,.3),
 'glass':material('Blue black reflective glass','243c49',.13,.65,.3),
 'silver':material('Brushed aluminum','aab6bd',.3,.85),
 'chrome':material('Polished hydraulic piston','dce4e8',.17,.98),
 'floor':material('Balcony stone tile','b5bdb9',.85),
 'seal':material('Window and door seals','172124',.72),
 'light':material('Headlamp lens','e4f1f6',.15,.2,.4),
 'amber':material('Amber safety lens','f7a51a',.25,.2),
 'tail':material('Rear lamp red','b91627',.22,.2),
 'box':material('Corrugated kraft cardboard','a88152',.95),
 'box2':material('Light kraft cardboard','b79362',.95),
 'tape':material('Packing tape','c9b17f',.42),
 'label':material('Paper labels','eeeae1',.95),
 'ink':material('Cardboard print','554b3e',.9),
}

def empty(name, parent=None, pos=(0,0,0)):
    o = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(o)
    o.empty_display_type='PLAIN_AXES'; o.empty_display_size=.25
    o.parent=parent; o.location=V(pos); return o
def finish(o, name, parent, mat, bevel=0):
    o.name=name; o.parent=parent
    if mat: o.data.materials.append(M[mat] if isinstance(mat,str) else mat)
    if bevel:
        mod=o.modifiers.new('Manufactured edge radii','BEVEL'); mod.width=bevel; mod.segments=3
        mod.affect='EDGES'
        norm=o.modifiers.new('Weighted surface normals','WEIGHTED_NORMAL'); norm.keep_sharp=True
    return o
def box(name, parent, size, pos, mat, bevel=.015):
    bpy.ops.mesh.primitive_cube_add(size=1, location=V(pos))
    o=bpy.context.object; o.dimensions=V((size[0],size[1],-size[2]))
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    return finish(o,name,parent,mat,bevel)
def mesh(name,parent,verts,faces,mat,bevel=.015):
    data=bpy.data.meshes.new(name); data.from_pydata([V(v) for v in verts],[],faces); data.update()
    o=bpy.data.objects.new(name,data); bpy.context.collection.objects.link(o)
    return finish(o,name,parent,mat,bevel)
def profile(name,parent,points,z0,z1,mat,bevel=.03):
    n=len(points); vs=[(x,y,z) for z in [z0,z1] for x,y in points]
    fs=[tuple(range(n-1,-1,-1)),tuple(range(n,2*n))]
    fs += [(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
    return mesh(name,parent,vs,fs,mat,bevel)
def rod(name,parent,a,b,r,mat,verts=16):
    av,bv=V(a),V(b); d=bv-av
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=d.length, location=(av+bv)/2)
    o=bpy.context.object; o.rotation_mode='QUATERNION'; o.rotation_quaternion=Vector((0,0,1)).rotation_difference(d)
    finish(o,name,parent,mat,.004 if r>.03 else 0)
    for p in o.data.polygons: p.use_smooth = len(p.vertices)==4
    return o
def tube(name,parent,points,r,mat):
    cu=bpy.data.curves.new(name,'CURVE'); cu.dimensions='3D'; cu.resolution_u=10
    cu.bevel_depth=r; cu.bevel_resolution=2
    s=cu.splines.new('BEZIER'); s.bezier_points.add(len(points)-1)
    for point,p in zip(s.bezier_points,points): point.co=V(p); point.handle_left_type='AUTO'; point.handle_right_type='AUTO'
    o=bpy.data.objects.new(name,cu); bpy.context.collection.objects.link(o); o.parent=parent; cu.materials.append(M[mat]); return o
def torus(name,parent,pos,major,minor,mat,axis='z'):
    bpy.ops.mesh.primitive_torus_add(major_radius=major,minor_radius=minor,major_segments=48,minor_segments=10,location=V(pos))
    o=bpy.context.object
    if axis=='z': o.rotation_euler.x=math.pi/2
    finish(o,name,parent,mat)
    for p in o.data.polygons:p.use_smooth=True
    return o
def bolt(parent,pos,r=.035,axis='z'):
    d={'x':(1,0,0),'y':(0,1,0),'z':(0,0,1)}[axis]
    rod('Hex fastener',parent,tuple(pos[i]-.015*d[i] for i in range(3)),tuple(pos[i]+.015*d[i] for i in range(3)),r,'chrome',6)

root=empty('ersoylarScene')
root['authoring_tool']='Blender 5.3'
root['revision']='Blok 1 - detailed editable Blender model'
building=empty('building',root)
box('Insulated facade main volume',building,(4.2,13.2,3.35),(-4.85,6.6,-1.73),'facade',.045)
box('Foundation plinth',building,(4.4,.26,3.55),(-4.85,.13,-1.73),'concrete',.025)
box('Roof cornice',building,(4.5,.15,3.65),(-4.85,13.22,-1.73),'concrete',.025)
box('Roof coping',building,(4.38,.15,3.52),(-4.85,13.36,-1.73),'silver',.02)
box('Roof recessed membrane',building,(3.95,.02,3.1),(-4.85,13.45,-1.73),'black',.01)
for x in [-6.68,-2.96]:
    box('Red aluminum facade spine',building,(.15,13.02,.16),(x,6.65,.04),'red',.018)
    for y in [1.5,3.1,4.7,6.3,7.9,9.5,11.1,12.7]:
        box('Spine panel joint',building,(.16,.018,.17),(x,y,.05),'redDark',.002)
for f in range(8):
    y=1.0+1.55*f
    box('Horizontal expansion seam',building,(4.2,.018,.014),(-4.85,y+.71,-.048),'concrete',0)
    for x in [-5.72,-4.02]:
        window=empty('Recessed facade window',building,(x,y,0))
        box('Deep black reveal',window,(1.28,1.14,.15),(0,0,.015),'seal',.012)
        box('Reflective glazing',window,(1.13,1.0,.025),(0,0,.1),'glass',.006)
        for dx in [-.6,.6,0]:box('Aluminum upright',window,(.035,1.09,.065),(dx,0,.13),'silver',.005)
        for dy in [-.54,.54]:box('Aluminum head sill',window,(1.23,.035,.065),(0,dy,.13),'silver',.005)
        box('Stone window sill',window,(1.4,.065,.31),(0,-.6,.06),'concrete',.01)
        box('Window interior horizontal reflection',window,(1.11,.018,.008),(0,.30,.118),'silver',.002)
    for z in [-.87,-2.45]:
        box('Side window reveal',building,(.12,1.14,1.1),(-2.71,y,z),'seal',.012)
        box('Side glazing',building,(.025,1.0,.95),(-2.64,y,z),'glass',.006)
        for dz in [-.51,0,.51]:box('Side window frame',building,(.05,1.09,.035),(-2.61,y,z+dz),'silver',.004)
        for dy in [-.54,.54]:box('Side window sill head',building,(.05,.035,1.05),(-2.61,y+dy,z),'silver',.004)
# Ground floor entrance, with visible frame and handle.
box('Lobby doorway',building,(1.18,1.9,.13),(-4.02,.98,.03),'seal',.015)
box('Entrance glass',building,(1.04,1.77,.04),(-4.02,.98,.12),'glass',.008)
rod('Door handle',building,(-3.67,.7,.18),(-3.67,1.14,.18),.018,'chrome')
box('Entrance step',building,(1.7,.12,.65),(-4.02,.06,.32),'floor',.015)

balcony=empty('balcony',building,(-4.45,10.2,1.0))
box('Balcony concrete slab',balcony,(3.54,.2,2.02),(0,-.1,0),'concrete',.025)
box('Balcony fascia painted edge',balcony,(3.56,.055,.07),(0,-.05,1.025),'red',.009)
for ix in range(6):
    for iz in range(3):box('Stone balcony floor tile',balcony,(.581,.025,.648),(-1.47+ix*.59,.0125,-.66+iz*.66),'floor',.004)
for x in [-1.7,-.55,.55,1.7]:
    rod('Balustrade post',balcony,(x,.02,.98),(x,1.04,.98),.025,'black')
    box('Post base flange',balcony,(.10,.025,.11),(x,.025,.98),'silver',.006)
    for dx in [-.033,.033]:bolt(balcony,(x+dx,.043,.98),.009,'y')
rod('Continuous balcony handrail',balcony,(-1.73,1.05,.98),(1.73,1.05,.98),.032,'black')
for y in [.23,.45,.67,.87]:rod('Balcony horizontal infill',balcony,(-1.7,y,.98),(1.7,y,.98),.012,'silver')
for y in [.23,.45,.67,.87,1.05]:rod('Balcony return rail',balcony,(-1.7,y,-.98),(-1.7,y,.98),.018 if y<1 else .032,'black')
rod('Left rear corner post',balcony,(-1.7,0,-.98),(-1.7,1.05,-.98),.025,'black')

boxes=empty('boxes',root,(-4.35,10.2,.88))
for i,(size,pos) in enumerate([((.72,.64,.66),(-.45,.345,.03)),((.61,.57,.61),(.38,.310,-.06)),((.55,.49,.56),(-.45,.910,.03))]):
    p=empty('box'+str(i+1),boxes,pos); w,h,d=size
    box('Cardboard carton',p,size,(0,0,0),'box2' if i==2 else 'box',.012)
    for z in [-d/2-.002,d/2+.002]:
        box('Vertical carton folded seam',p,(.012,h-.02,.002),(-w/2+.04,0,z),'ink',0)
        box('Paper shipping label',p,(w*.35,h*.24,.003),(w*.18,-h*.04,z),'label',.002)
        for k in range(7):box('Label barcode',p,(.004 if k%2 else .009,.07,.002),(w*.08+k*.017,-h*.05,z+(0.003 if z>0 else -.003)),'ink',0)
        for x in [-w*.3,-w*.2]:
            box('This way up shaft',p,(.012,.085,.003),(x,-h*.26,z),'ink',0)
            rod('This way up arrow',p,(x,-h*.218,z),(x-.024,-h*.25,z),.006,'ink',6)
            rod('This way up arrow',p,(x,-h*.218,z),(x+.024,-h*.25,z),.006,'ink',6)
    box('Carton top split',p,(.008,.004,d-.01),(0,h/2+.002,0),'ink',0)
    box('Tape strip over top',p,(.095,.006,d+.006),(0,h/2+.006,0),'tape',.002)
    for z in [-d/2-.004,d/2+.004]:box('Tape folded ends',p,(.095,h*.35,.006),(0,h*.32,z),'tape',.002)

truck=empty('truck',root,(3.9,0,1.1))
for z in [-.57,.57]:box('Longitudinal chassis C rail',truck,(5.42,.24,.11),(.14,.77,z),'black',.015)
for x in [-2,-.5,1,2.5]:box('Chassis cross member',truck,(.14,.17,1.4),(x,.77,0),'black',.01)
box('Equipment bed aluminum border',truck,(3.55,.17,1.91),(1.05,1.04,0),'silver',.025)
box('Red lift equipment bed',truck,(3.48,.09,1.83),(1.05,1.16,0),'red',.018)
for z in [-.89,.89]:
    box('Bed drop side rail',truck,(3.48,.14,.055),(1.05,1.09,z),'paint',.015)
    for x in [-.5,.1,.7,1.3,1.9,2.5]:bolt(truck,(x,1.09,z*1.03),.022)
    box('Side step aluminum',truck,(.48,.08,.30),(-.9,.63,z),'silver',.015)
box('Hydraulic reservoir',truck,(.65,.43,.6),(-.38,.92,0),'black',.06)
rod('Reservoir fill cap',truck,(-.38,1.13,0),(-.38,1.19,0),.065,'silver')
box('Hydraulic pump cover',truck,(.52,.49,.75),(1.65,1.44,0),'red',.05)
for k in range(6):box('Pump ventilation slot',truck,(.30,.018,.008),(1.64,1.29+k*.045,.38),'black',.004)
box('Toolbox',truck,(.85,.42,.47),(.6,.66,.75),'silver',.035)
box('Toolbox lid seam',truck,(.76,.015,.012),(.6,.75,1.0),'black',.003)
box('Toolbox latch',truck,(.11,.08,.018),(.6,.64,1.0),'chrome',.012)

cab=empty('cab',truck,(-1.65,0,0))
# Shaped cab outline: raked windscreen, rounded roof, and lower front nose.
outline=[(-.98,.82),(-1.02,1.34),(-.89,1.71),(-.66,2.34),(-.49,2.43),(.73,2.43),(.88,2.29),(.88,.84)]
profile('Sculpted cab shell',cab,outline,-.85,.85,'paint',.065)
box('Roof pressed panel',cab,(1.18,.055,1.52),(.08,2.45,0),'paint',.035)
for z in [-.72,.72]:box('Roof rain channel',cab,(1.26,.027,.026),(.1,2.48,z),'silver',.008)
# Windscreen is sloped and follows the actual front cab profile.
mesh('Windscreen rubber surround',cab,[(-.922,1.65,-.77),(-.922,1.65,.77),(-.704,2.27,.75),(-.704,2.27,-.75)],[(0,1,2,3)],'seal',0)
mesh('Panoramic front windscreen',cab,[(-.929,1.71,-.70),(-.929,1.71,.70),(-.730,2.21,.68),(-.730,2.21,-.68)],[(0,1,2,3)],'glass',0)
for z in [-.86,.86]:
    s=1 if z>0 else -1
    points=[(-.82,1.66),(-.61,2.28),(.66,2.28),(.69,1.65)]
    profile('Side window rubber gasket',cab,points,z-.012,z+.012,'seal',.025)
    profile('Cab side glazing',cab,[(-.72,1.73),(-.53,2.21),(.58,2.21),(.61,1.73)],z+s*.015,z+s*.023,'glass',.02)
    box('Quarter light divider',cab,(.032,.48,.025),(-.37,1.97,z+s*.03),'black',.006)
    tube('Door panel shut line',cab,[(.71,.98,z+s*.012),(.73,1.61,z+s*.012),(-.80,1.59,z+s*.012),(-.86,1.03,z+s*.012)],.007,'black')
    box('Door pull recess',cab,(.25,.075,.014),(.45,1.51,z+s*.03),'black',.02)
    box('Door pull chrome',cab,(.18,.024,.025),(.45,1.525,z+s*.04),'silver',.008)
    box('Brand red cab stripe',cab,(1.63,.115,.012),(-.02,1.29,z+s*.022),'red',.006)
    tube('Mirror support arm',cab,[(-.65,1.87,z),(-.96,1.9,z+s*.25),(-.93,1.95,z+s*.28)],.025,'black')
    box('Wing mirror housing',cab,(.12,.32,.20),(-.93,1.98,z+s*.29),'black',.045)
    box('Wing mirror reflective face',cab,(.012,.25,.14),(-.855,1.98,z+s*.29),'glass',.025)
    rod('Cab side grab rail',cab,(.72,1.05,z+s*.05),(.72,1.48,z+s*.05),.018,'silver')
    box('Amber cab repeater',cab,(.13,.045,.02),(-.65,1.44,z+s*.03),'amber',.012)
    box('Lower cab access step',cab,(.60,.075,.29),(.36,.80,z),'silver',.016)
    for k in range(5):box('Step grip grooves',cab,(.48,.012,.016),(.36,.841,z-.1+k*.05),'black',.003)
# Grille, headlamps, numberplate holder, wipers.
box('Front grille panel',cab,(.052,.32,1.05),(-1.027,1.27,0),'black',.025)
for y in [1.16,1.23,1.30,1.37]:box('Front grille horizontal blade',cab,(.025,.018,.95),(-1.06,y,0),'silver',.006)
box('Front bumper',cab,(.22,.25,1.89),(-1.03,.89,0),'paint',.055)
box('Lower bumper black lip',cab,(.20,.07,1.82),(-1.06,.73,0),'black',.02)
for z in [-.68,.68]:
    box('Headlamp black surround',cab,(.065,.20,.32),(-1.06,1.12,z),'black',.028)
    box('Headlamp lens',cab,(.075,.15,.25),(-1.1,1.13,z),'light',.023)
    rod('Projector lamp',cab,(-1.14,1.13,z-.045),(-1.17,1.13,z-.045),.053,'chrome',24)
    box('Amber headlamp segment',cab,(.079,.12,.04),(-1.1,1.13,z+(.11 if z>0 else -.11)),'amber',.009)
    rod('Fog light',cab,(-1.15,.9,z),(-1.18,.9,z),.052,'light',24)
box('Blank plate holder',cab,(.025,.10,.38),(-1.16,.88,0),'black',.005)
for z in [-.34,.34]:
    tube('Windshield wiper',cab,[(-.94,1.72,z),(-.92,1.79,z+.10),(-.84,1.98,z+.19)],.011,'black')

def wheel(x,z):
    w=empty('Wheel assembly',truck,(x,.52,z)); side=1 if z>0 else -1
    torus('Rounded tire sidewall',w,(0,0,0),.385,.135,'rubber')
    rod('Tire tread cylinder',w,(0,0,-.095),(0,0,.095),.515,'rubber',48)
    for k in range(40):
        a=k*math.tau/40
        for row in [-1,1]:
            lug=box('Angled tread block',w,(.067,.022,.078),(math.sin(a)*.514,math.cos(a)*.514,row*.067),'tread',.005)
            lug.rotation_mode='QUATERNION'; lug.rotation_quaternion=Quaternion(V((0,0,1)), -a)
    for dz in [-.11,.11]:torus('Sidewall bead',w,(0,0,dz),.314,.013,'tread')
    rod('Alloy wheel rim',w,(0,0,-.14),(0,0,.14),.295,'silver',40)
    torus('Rim polished lip',w,(0,0,side*.151),.27,.016,'chrome')
    rod('Recessed wheel dish',w,(0,0,side*.145),(0,0,side*.153),.235,'black',32)
    rod('Wheel hub',w,(0,0,side*.15),(0,0,side*.19),.115,'silver',32)
    for k in range(6):
        a=k*math.tau/6
        bolt(w,(math.sin(a)*.152,math.cos(a)*.152,side*.17),.024)
        rod('Rim ventilation pocket',w,(math.sin(a)*.208,math.cos(a)*.208,side*.155),(math.sin(a)*.208,math.cos(a)*.208,side*.165),.034,'silver',12)
for x in [-1.6,1.97]:
    rod('Axle',truck,(x,.52,-.89),(x,.52,.89),.095,'black')
    for z in [-.88,.88]:wheel(x,z)
    for z in [-.58,.58]:
        for layer in range(3):box('Leaf spring stack',truck,(.88-layer*.12,.025,.065),(x,.68+layer*.026,z),'black',.007)
for z in [-.90,.90]:
    # A real curved front wheel fender rather than a block hiding the wheel.
    pts=[]
    for k in range(15):
        a=math.pi*k/14
        pts.append((-1.6+math.cos(a)*.60,.52+math.sin(a)*.60,z))
    tube('Front wheel arch moulding',truck,pts,.045,'black')
    pts=[(1.97+math.cos(math.pi*k/14)*.60,.52+math.sin(math.pi*k/14)*.60,z) for k in range(15)]
    tube('Rear wheel arch',truck,pts,.055,'black')
    box('Rear rubber mudflap',truck,(.075,.38,.31),(2.57,.37,z),'rubber',.012)
box('Rear bumper beam',truck,(.13,.17,1.95),(2.89,.75,0),'black',.025)
for z in [-.72,.72]:
    box('Rear lamp surround',truck,(.10,.20,.33),(2.94,.91,z),'black',.016)
    box('Rear lamp lens',truck,(.11,.13,.22),(2.97,.93,z),'tail',.012)
    box('Amber rear segment',truck,(.112,.05,.08),(2.97,.91,z+.11),'amber',.006)

outriggers=empty('outriggers',root,(3.9,0,1.1))
for xi,x in enumerate([-.25,1.65]):
    box('Outrigger transverse housing',outriggers,(.33,.27,1.83),(x,.85,0),'redDark',.025)
    for side in [-1,1]:
        z=side*1.67
        box('Sliding stabilizer beam',outriggers,(.22,.19,.98),(x,.85,side*1.22),'red',.015)
        for k in range(4):box('Beam high visibility stripe',outriggers,(.225,.045,.045),(x,.89,side*(1.13+k*.13)),'label',.002)
        rod('Stabilizer cylinder body',outriggers,(x,.47,z),(x,1.02,z),.102,'red')
        rod('Stabilizer polished piston',outriggers,(x,.11,z),(x,.51,z),.056,'chrome')
        rod('Ram top end cap',outriggers,(x,.99,z),(x,1.055,z),.118,'silver')
        foot=box('outriggerFoot_'+str(xi)+'_'+str(side),outriggers,(.48,.10,.46),(x,.05,z),'black',.022)
        foot['contact_surface']='ground_y_0'
        rod('Articulated foot ball',outriggers,(x,.09,z),(x,.15,z),.09,'silver')
        tube('Stabilizer hydraulic hose',outriggers,[(x-.1,.94,z),(x-.19,1.08,z),(x-.2,1.05,z-side*.3),(x-.18,.9,z-side*.6)],.018,'black')

# Exact mechanical anchor positions match the web controller.
pivot=(4.1,1.85,1.1)
target=(-1.75,9.83,1.1)
length=math.hypot(target[0]-pivot[0],target[1]-pivot[1])
angle=math.atan2(pivot[0]-target[0],target[1]-pivot[1])
extension=(length-4)/2
box('Rotating base pedestal',truck,(.96,.30,1.15),(.2,1.38,0),'redDark',.035)
rod('Turntable bearing',truck,(.2,1.52,0),(.2,1.59,0),.40,'silver',48)
for z in [-.41,.41]:
    profile('Hinge steel cheek',truck,[(-.17,1.57),(-.09,1.99),(.45,1.99),(.57,1.57)],z-.06,z+.06,'red',.04)
rod('Main hinge pin',truck,(.2,1.85,-.56),(.2,1.85,.56),.13,'chrome',32)
for z in [-.57,.57]:bolt(truck,(.2,1.85,z),.09)
boom=empty('boomPivot',root,pivot)
boom.rotation_euler.y=-angle
base=empty('railBase',boom)
middle=empty('railMiddle',base,(0,extension,0))
tip=empty('railTip',middle,(0,extension,0))
for stage,width,tint in [(base,.89,'redDark'),(middle,.65,'red'),(tip,.40,'red')]:
    for side in [-1,1]:
        z=side*width/2
        box('Structural rail web',stage,(.13,4,.045),(0,2,z),tint,.009)
        for dx in [-.083,.083]:box('Rolled rail flange',stage,(.045,4,.115),(dx,2,z),tint,.008)
        box('Bright carriage running track',stage,(.016,3.96,.035),(-.109,2,z),'chrome',.004)
    for k in range(12):
        y=.16+k*.33
        box('Ladder cross brace',stage,(.10,.065,width),(.02,y,0),'silver',.007)
        for z in [-width/2,width/2]:bolt(stage,(-.07,y,z),.019,'x')
    for y in [.12,3.88]:
        for z in [-width/2,width/2]:box('Telescopic slide block',stage,(.20,.15,.15),(0,y,z),'black',.014)
    rod('Steel lifting cable',stage,(-.15,.08,0),(-.15,3.98,0),.012,'chrome',10)
    rod('Cable return sheave',stage,(-.15,3.89,-.09),(-.15,3.89,.09),.08,'black',24)
for z in [-.31,.31]:
    rod('Main boom gusset',boom,(.13,.05,z),(.19,.83,z),.085,'red')
# Hydraulic actuator reaches from the bed to the underside of the first rail.
attach=(pivot[0]-math.sin(angle)*1.25,pivot[1]+math.cos(angle)*1.25,1.1)
start=(4.9,1.27,1.1)
direction=(Vector(attach)-Vector(start)).normalized()
barrel=empty('hydraulicBarrel',root,start)
barrel.rotation_mode='QUATERNION';barrel.rotation_quaternion=Vector((0,0,1)).rotation_difference(V(direction))
rod('Boom hydraulic barrel',barrel,(0,0,0),(0,1.22,0),.115,'red')
ram=empty('hydraulicRod',root,Vector(start)+direction*1.22)
ram.rotation_mode='QUATERNION';ram.rotation_quaternion=barrel.rotation_quaternion
ram.scale.z=(Vector(attach)-Vector(start)).length-1.22
rod('Boom hydraulic chrome ram',ram,(0,0,0),(0,1,0),.066,'chrome')
rod('Hydraulic bottom clevis pin',root,(start[0],start[1],start[2]-.18),(start[0],start[1],start[2]+.18),.065,'silver')
rod('Hydraulic top clevis pin',boom,(0,1.25,-.18),(0,1.25,.18),.065,'silver')
tube('Twin hydraulic hose A',truck,[(1.6,1.5,.25),(1.3,1.6,.45),(.6,1.45,.48),(.21,1.83,.48),(-.02,2.15,.45)],.022,'black')
tube('Twin hydraulic hose B',truck,[(1.6,1.5,.33),(1.3,1.7,.52),(.6,1.55,.55),(.21,1.92,.55),(-.02,2.20,.52)],.018,'black')

carriage=empty('carriage',boom,(0,length,0))
box('Carriage attachment spine',carriage,(.16,.68,1.0),(-.13,0,0),'black',.015)
for y in [-.25,.25]:
    rod('Carriage roller shaft',carriage,(0,y,-.53),(0,y,.53),.04,'chrome')
    for z in [-.47,.47]:
        rod('Carriage track roller',carriage,(0,y,z-.065),(0,y,z+.065),.115,'black',24)
        rod('Carriage roller hub',carriage,(0,y,z-.07),(0,y,z+.07),.055,'silver',20)
platform=empty('platform',root,target)
box('Platform aluminum deck',platform,(1.85,.16,1.7),(0,.29,0),'silver',.018)
for z in [-.86,.86]:box('Platform red fascia',platform,(1.87,.105,.07),(0,.29,z),'red',.009)
# Small raised lozenges on the actual floor provide a diamond plate surface.
for ix in range(11):
    for iz in range(9):
        p=box('Diamond plate lozenge',platform,(.065,.006,.013),(-.81+ix*.16,.373,-.70+iz*.17),'chrome',.003)
        p.rotation_euler.z = math.pi/4 if (ix+iz)%2 else -math.pi/4
for z in [-.64,.64]:
    box('Underdeck longitudinal stiffener',platform,(1.6,.085,.08),(0,.15,z),'black',.01)
    for x in [-.67,.67]:rod('Platform triangulated bracket',platform,(x,.15,z),(0,-.26,z),.045,'redDark')
for z in [-.79,.79]:
    for x in [-.77,.77]:
        rod('Platform safety post',platform,(x,.37,z),(x,1.0,z),.025,'red')
        box('Post mounting shoe',platform,(.10,.055,.10),(x,.40,z),'redDark',.008)
    tube('Rounded platform safety rail',platform,[(-.77,.96,z),(-.75,1.02,z),(.74,1.02,z),(.77,.96,z)],.026,'red')
    rod('Platform intermediate rail',platform,(-.77,.65,z),(.77,.65,z),.016,'red')
rod('Platform outside handrail',platform,(.77,1.02,-.79),(.77,1.02,.79),.026,'red')
box('Transfer edge loading lip',platform,(.13,.045,1.57),(-.90,.36,0),'silver',.006)

# Merge render meshes by their immediate animated owner and material.
# This keeps the 10 controllable groups intact and reduces web draw calls.
owners={root,building,balcony,boxes,truck,outriggers,boom,base,middle,tip,carriage,platform,barrel,ram}
owners.update(o for o in bpy.data.objects if o.name.startswith('box') and o.type=='EMPTY')
buckets={}
for o in list(bpy.data.objects):
    if o.type not in {'MESH','CURVE'}:continue
    owner=o.parent
    while owner and owner not in owners:owner=owner.parent
    owner=owner or root
    key=(owner.name,o.data.materials[0].name if o.data.materials else 'none')
    buckets.setdefault(key,[]).append(o)
for (owner_name,mat_name),objects in buckets.items():
    # Foot meshes remain separately identifiable for contact tests.
    feet=[o for o in objects if o.name.startswith('outriggerFoot')]
    objects=[o for o in objects if o not in feet]
    for o in objects+feet:
        bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active=o
        bpy.ops.object.convert(target='MESH')
        for mod in list(o.modifiers):
            try:bpy.ops.object.modifier_apply(modifier=mod.name)
            except RuntimeError:pass
    if not objects:continue
    bpy.ops.object.select_all(action='DESELECT')
    for o in objects:o.select_set(True)
    bpy.context.view_layer.objects.active=objects[0]
    bpy.ops.object.join(); merged=bpy.context.object
    world=merged.matrix_world.copy(); merged.parent=bpy.data.objects[owner_name]; merged.matrix_world=world
    merged.name=owner_name+'__'+mat_name.replace(' ','_')

# Export only model objects. Studio ground/lights/cameras stay in .blend.
bpy.ops.object.select_all(action='DESELECT')
for o in root.children_recursive:o.select_set(True)
root.select_set(True)
bpy.ops.export_scene.gltf(filepath=MODEL,export_format='GLB',use_selection=True,
    export_yup=True,export_apply=True,export_extras=True,export_animations=False,
    export_cameras=False,export_lights=False,export_materials='EXPORT')

studio=bpy.data.collections.new('STUDIO - Blender render only'); bpy.context.scene.collection.children.link(studio)
def studio_move(o):
    for c in list(o.users_collection):c.objects.unlink(o)
    studio.objects.link(o)
ground=box('Studio ground',None,(200,.08,200),(0,-.06,0),material('Studio off white','e5e9e7',.86),0); studio_move(ground)
def area(name,pos,power,size,target,color=(1,1,1)):
    data=bpy.data.lights.new(name,'AREA'); data.energy=power; data.shape='DISK'; data.size=size; data.color=color
    o=bpy.data.objects.new(name,data); studio.objects.link(o);o.location=V(pos);o.rotation_euler=(V(target)-o.location).to_track_quat('-Z','Y').to_euler()
area('Large soft key',(-7,19,12),2600,9,(-2,6,0))
area('Cool rim panel',(9,13,-5),2300,7,(0,6,0),(.79,.88,1))
area('Truck softbox',(4,8,9),950,5,(3,1,1))
scene=bpy.context.scene; scene.world.color=(.25,.25,.25)
scene.world.use_nodes=True;scene.world.node_tree.nodes['Background'].inputs[0].default_value=(.55,.61,.65,1);scene.world.node_tree.nodes['Background'].inputs[1].default_value=.45
def camera(name,pos,target,ortho):
    data=bpy.data.cameras.new(name);data.type='ORTHO';data.ortho_scale=ortho;data.lens=55
    o=bpy.data.objects.new(name,data);studio.objects.link(o);o.location=V(pos);o.rotation_euler=(V(target)-o.location).to_track_quat('-Z','Y').to_euler();return o
overview=camera('Overview', (19,17,29),(-.8,6.3,0),20.7)
detail=camera('Truck detail',(-3,4.9,11),(3.8,1.45,1.1),8.2)
balcony_cam=camera('Balcony detail',(5,15,15),(-3.5,10.3,.6),5.9)
scene.camera=overview
scene.render.engine='CYCLES';scene.cycles.samples=40;scene.cycles.use_denoising=True
scene.render.threads_mode='FIXED';scene.render.threads=4
bpy.context.preferences.filepaths.file_preview_type='NONE'
bpy.context.preferences.filepaths.save_version=0
scene.render.resolution_x=1600;scene.render.resolution_y=1400;scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG';scene.render.film_transparent=False
scene.view_settings.view_transform='AgX'
# Open the saved file in a useful camera-framed material view.
for screen in bpy.data.screens:
    for a in screen.areas:
        if a.type=='VIEW_3D':
            a.spaces.active.region_3d.view_perspective='CAMERA'
            a.spaces.active.shading.type='MATERIAL'
            a.spaces.active.overlay.show_overlays=False
bpy.ops.object.select_all(action='DESELECT');truck.select_set(True);bpy.context.view_layer.objects.active=truck
blend=os.path.join(OUT,'ersoylar-sahne.blend')
bpy.ops.wm.save_as_mainfile(filepath=blend)
stats={'blend':blend,'glb':MODEL,'glb_bytes':os.path.getsize(MODEL),
       'mesh_objects':sum(1 for o in root.children_recursive if o.type=='MESH'),
       'triangles':sum(sum(len(p.vertices)-2 for p in o.data.polygons) for o in root.children_recursive if o.type=='MESH'),
       'parts':[o.name for o in [building,balcony,truck,outriggers,boom,base,middle,tip,platform,boxes]],
       'blender':bpy.app.version_string,'open_angle':angle,'extension':extension}
with open(os.path.join(PROJECT,'public/models/scene-manifest.json'),'w',encoding='utf-8') as f:json.dump(stats,f,indent=2)
print('ERSOYLAR_ASSET_READY '+json.dumps(stats),flush=True)
if args.render:
    for cam,name,res in [(overview,'ersoylar-blender-onizleme.png',(1600,1400)),(detail,'ersoylar-kamyon-detay.png',(1500,1000)),(balcony_cam,'ersoylar-balkon-detay.png',(1200,1100))]:
        scene.camera=cam;scene.render.resolution_x=res[0];scene.render.resolution_y=res[1]
        scene.render.filepath=os.path.join(OUT,name);bpy.ops.render.render(write_still=True)
    scene.camera=overview;scene.render.resolution_x=1600;scene.render.resolution_y=1400
    bpy.ops.wm.save_as_mainfile(filepath=blend)
print('ERSOYLAR_DONE',flush=True)
