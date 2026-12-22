"""Quick refinement of the generated .blend without rebuilding all geometry."""
import bpy, os, sys, argparse, json, math
from mathutils import Vector
p=argparse.ArgumentParser();p.add_argument('--output',required=True);p.add_argument('--render',action='store_true')
a=p.parse_args(sys.argv[sys.argv.index('--')+1:]);out=os.path.abspath(a.output)
project=os.path.abspath(os.path.join(os.path.dirname(__file__),'../..'))
root=bpy.data.objects['ersoylarScene'];boom=bpy.data.objects['boomPivot']
def V(p):return Vector((p[0],-p[2],p[1]))
def empty(name,parent,pos):
    o=bpy.data.objects.new(name,None);bpy.context.collection.objects.link(o);o.parent=parent;o.location=V(pos);return o
def rod(name,parent,a,b,r,mat):
    av,bv=V(a),V(b);d=bv-av
    bpy.ops.mesh.primitive_cylinder_add(vertices=24,radius=r,depth=d.length,location=(av+bv)/2)
    o=bpy.context.object;o.name=name;o.parent=parent;o.rotation_mode='QUATERNION';o.rotation_quaternion=Vector((0,0,1)).rotation_difference(d)
    o.data.materials.append(bpy.data.materials[mat]);bevel=o.modifiers.new('Machined edge','BEVEL');bevel.width=.004;bevel.segments=3
    for face in o.data.polygons:face.use_smooth=len(face.vertices)==4
    return o
for o in list(root.children):
    if o.type=='MESH':bpy.data.objects.remove(o,do_unlink=True)
start=Vector((4.9,1.27,1.1));angle=.6325858358186226
attach=Vector((4.1-math.sin(angle)*1.25,1.85+math.cos(angle)*1.25,1.1))
direction=(attach-start).normalized()
barrel=empty('hydraulicBarrel',root,start);barrel.rotation_mode='QUATERNION';barrel.rotation_quaternion=Vector((0,0,1)).rotation_difference(V(direction))
rod('Hydraulic barrel',barrel,(0,0,0),(0,1.22,0),.115,'ERSOYLAR red powder coat')
ram=empty('hydraulicRod',root,start+direction*1.22);ram.rotation_mode='QUATERNION';ram.rotation_quaternion=barrel.rotation_quaternion;ram.scale.z=(attach-start).length-1.22
rod('Hydraulic piston',ram,(0,0,0),(0,1,0),.066,'Polished hydraulic piston')
rod('Lower clevis',root,(4.9,1.27,.92),(4.9,1.27,1.28),.065,'Brushed aluminum')
rod('Upper clevis',boom,(0,1.25,-.18),(0,1.25,.18),.065,'Brushed aluminum')
# Reframe the complete assembly, including roof and support feet.
bpy.data.objects['Overview'].data.ortho_scale=20.7
c=bpy.data.objects['Truck detail'];c.location=V((-3,4.9,11));c.rotation_euler=(V((3.8,1.45,1.1))-c.location).to_track_quat('-Z','Y').to_euler()
bpy.context.preferences.filepaths.file_preview_type='NONE'
bpy.context.preferences.filepaths.save_version=0
scene=bpy.context.scene;scene.render.threads_mode='FIXED';scene.render.threads=4
bpy.ops.object.select_all(action='DESELECT')
for o in root.children_recursive:o.select_set(True)
root.select_set(True)
model=os.path.join(project,'assets/blender/ersoylar-scene.source.glb')
bpy.ops.export_scene.gltf(filepath=model,export_format='GLB',use_selection=True,export_yup=True,export_apply=True,export_extras=True,export_animations=False,export_cameras=False,export_lights=False)
manifest=os.path.join(project,'public/models/scene-manifest.json')
with open(manifest,encoding='utf-8')as f:stats=json.load(f)
stats['glb_bytes']=os.path.getsize(model);stats['revision']=2
stats['mesh_objects']=sum(1 for o in root.children_recursive if o.type=='MESH')
stats.pop('blend',None);stats.pop('glb',None)
with open(manifest,'w',encoding='utf-8')as f:json.dump(stats,f,indent=2)
scene.camera=bpy.data.objects['Overview'];scene.render.resolution_x=1600;scene.render.resolution_y=1400
blend=os.path.join(out,'ersoylar-sahne.blend')
bpy.ops.wm.save_as_mainfile(filepath=blend)
print('REFINED_ASSET_READY',flush=True)
if a.render:
    for cam,filename,res in [('Overview','ersoylar-blender-onizleme.png',(1600,1400)),('Truck detail','ersoylar-kamyon-detay.png',(1500,1000))]:
        scene.camera=bpy.data.objects[cam];scene.render.resolution_x=res[0];scene.render.resolution_y=res[1];scene.render.filepath=os.path.join(out,filename);bpy.ops.render.render(write_still=True)
    scene.camera=bpy.data.objects['Overview'];scene.render.resolution_x=1600;scene.render.resolution_y=1400
    bpy.ops.wm.save_as_mainfile(filepath=blend)
print('REFINED_DONE',flush=True)
