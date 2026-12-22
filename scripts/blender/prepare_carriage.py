"""Block 2: offset the horizontal deck from the inclined rails and add a yoke.
Run against the editable .blend, export GLB with identical control-node names.
"""
import bpy, math, os, sys, json, argparse, struct
from mathutils import Vector
p=argparse.ArgumentParser();p.add_argument('--output',required=True)
a=p.parse_args(sys.argv[sys.argv.index('--')+1:]);out=os.path.abspath(a.output)
project=os.path.abspath(os.path.join(os.path.dirname(__file__),'../..'))
def V(p):return Vector((p[0],-p[2],p[1]))
root=bpy.data.objects['ersoylarScene'];boom=bpy.data.objects['boomPivot'];platform=bpy.data.objects['platform']
length=math.hypot(6.8,7.98);angle=math.atan2(6.8,7.98);extension=(length-4)/2
boom.rotation_euler.y=-angle
bpy.data.objects['railMiddle'].location=V((0,extension,0))
bpy.data.objects['railTip'].location=V((0,extension,0))
bpy.data.objects['carriage'].location=V((0,length,0))
start=Vector((4.9,1.27,1.1));attach=Vector((4.1-math.sin(angle)*1.25,1.85+math.cos(angle)*1.25,1.1));direction=(attach-start).normalized()
barrel=bpy.data.objects['hydraulicBarrel'];ram=bpy.data.objects['hydraulicRod']
barrel.rotation_mode='QUATERNION';barrel.rotation_quaternion=Vector((0,0,1)).rotation_difference(V(direction))
ram.location=V(start+direction*1.22);ram.rotation_mode='QUATERNION';ram.rotation_quaternion=barrel.rotation_quaternion;ram.scale.z=(attach-start).length-1.22
# Re-running replaces the yoke rather than accumulating geometry.
old=bpy.data.objects.get('platformYoke')
if old:
    for o in list(old.children_recursive):bpy.data.objects.remove(o,do_unlink=True)
    bpy.data.objects.remove(old,do_unlink=True)
yoke=bpy.data.objects.new('platformYoke',None);bpy.context.collection.objects.link(yoke);yoke.parent=platform
def finish(o,mat):
    o.parent=yoke;o.data.materials.append(bpy.data.materials[mat])
    b=o.modifiers.new('Machined edges','BEVEL');b.width=.012;b.segments=3
    o.modifiers.new('Surface normals','WEIGHTED_NORMAL')
def box(name,size,pos,mat):
    bpy.ops.mesh.primitive_cube_add(size=1,location=V(pos));o=bpy.context.object;o.name=name;o.dimensions=(size[0],size[2],size[1]);bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);finish(o,mat)
def rod(name,a,b):
    av,bv=V(a),V(b);d=bv-av
    bpy.ops.mesh.primitive_cylinder_add(vertices=16,radius=.045,depth=d.length,location=(av+bv)/2);o=bpy.context.object;o.name=name;o.rotation_mode='QUATERNION';o.rotation_quaternion=Vector((0,0,1)).rotation_difference(d);finish(o,'Deep red structural steel')
box('Leveling head bracket',(.12,.42,1.08),(-.95,-.03,0),'Graphite powder coat')
for z in [-.49,.49]:
    box('Carriage horizontal fork',(1.55,.09,.09),(-.2,.10,z),'ERSOYLAR red powder coat')
    rod('Carriage triangulated fork',(-.95,-.20,z),(.55,.12,z))
bpy.context.preferences.filepaths.file_preview_type='NONE';bpy.context.preferences.filepaths.save_version=0
bpy.context.view_layer.update()
bpy.ops.object.select_all(action='DESELECT')
for o in root.children_recursive:o.select_set(True)
root.select_set(True)
model=os.path.join(project,'assets/blender/ersoylar-scene.source.glb')
bpy.ops.export_scene.gltf(filepath=model,export_format='GLB',use_selection=True,export_yup=True,export_apply=True,export_extras=True,export_animations=False,export_cameras=False,export_lights=False)
with open(model,'rb')as f:
    data=f.read()
j=json.loads(data[20:20+struct.unpack_from('<I',data,12)[0]])
triangles=sum(j['accessors'][p['indices']]['count']//3 for m in j['meshes'] for p in m['primitives'])
stats={'glb_bytes':len(data),'mesh_objects':len(j['meshes']),'triangles':triangles,'parts':['building','balcony','truck','outriggers','boomPivot','railBase','railMiddle','railTip','platform','boxes'],'blender':bpy.app.version_string,'open_angle':angle,'extension':extension,'platform_carriage_offset':.95,'revision':3}
with open(os.path.join(project,'public/models/scene-manifest.json'),'w',encoding='utf-8')as f:json.dump(stats,f,indent=2)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out,'ersoylar-sahne.blend'))
print('CARRIAGE_READY '+json.dumps(stats),flush=True)
