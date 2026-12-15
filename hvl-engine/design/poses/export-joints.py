"""Export the Motion Studio animation library as 2D joint positions.

Run with Blender 4.5 in background mode:

  blender -b --factory-startup -P export-joints.py -- --studio <Motion Studio folder> --fbx "<Y Bot.fbx>"

For every <clip>.motion.json in <Studio>/sprites it poses the Y Bot exactly as
the Studio's generate.py replays a saved clip (same bone corrections, floor
contact, travel and locked foot) and projects each joint through the Studio's
camera. The result, joints.json beside this script, holds per clip and frame
the joint positions in the mannequin sheets' 256 x 256 tile pixels (ground
point 128,240), plus each joint's depth towards the camera (larger is nearer).
The pose reference page (poses.html) draws fighters' pose guides from it.
"""
import bpy as b, sys, json, argparse
from pathlib import Path
from mathutils import Quaternion as Q, Vector
from bpy_extras.object_utils import world_to_camera_view

argv=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
ap=argparse.ArgumentParser()
ap.add_argument('--studio',type=Path,required=True)
ap.add_argument('--fbx',type=Path,required=True)
ap.add_argument('--out',type=Path,default=Path(__file__).resolve().parent/'joints.json')
a=ap.parse_args(argv)
sys.path.insert(0,str(a.studio))
from motion import canonical

b.ops.wm.read_factory_settings(use_empty=True)
b.ops.import_scene.fbx(filepath=str(a.fbx.resolve()))
s=b.context.scene
rig=next(o for o in s.objects if o.type=='ARMATURE')
rig.animation_data_clear()
bones={}
for bone in rig.pose.bones:
    key=canonical(bone.name)
    if key and key not in bones:bones[key]=bone
b.context.view_layer.update()
def bind(key):return rig.matrix_world@bones[key].bone.head_local
scale=(bind('Hips')-bind('RightFoot')).length/.898
correction={}
for side,sign in [('Left',1),('Right',-1)]:
    for part,end in [('Arm','ForeArm'),('ForeArm','Hand'),('UpLeg','Leg'),('Leg','Foot')]:
        axis=Vector((sign,0,0) if part in ('Arm','ForeArm') else (0,0,-1))
        correction[side+part]=(bind(side+end)-bind(side+part)).rotation_difference(axis)
    correction[side+'Hand']=correction[side+'ForeArm']
meshes=[o for o in s.objects if o.type=='MESH']

# The Studio's camera: orthographic, 2.56 x scale wide, 256 px.
N=256
s.render.resolution_x=s.render.resolution_y=N
s.render.resolution_percentage=100
b.ops.object.camera_add(location=(-6*scale,-2*scale,1.12*scale))
s.camera=cam=b.context.object
cam.rotation_euler=Vector((6,2,0)).to_track_quat('-Z','Y').to_euler()
cam.data.type='ORTHO'
cam.data.ortho_scale=2.56*scale
view=cam.matrix_world.to_quaternion()@Vector((0,0,-1))

def short(name):return name.split(':')[-1]
POINTS=['Hips','Spine','Spine1','Spine2','Neck','Head','HeadTop_End']+[side+part for side in ('Left','Right') for part in
        ('Shoulder','Arm','ForeArm','Hand','HandMiddle1','HandMiddle4','UpLeg','Leg','Foot','ToeBase','Toe_End')]
pose_bones={short(p.name):p for p in rig.pose.bones}
missing=[p for p in POINTS if p not in pose_bones]
if missing:raise ValueError('Missing joints '+str(missing))

W=rig.matrix_world.to_quaternion()
hip=bones['Hips']
basis=W@hip.bone.matrix_local.to_quaternion()
def apply(sample,anchors):
    R={key:Q(v) for key,v in sample['rotations'].items()}
    lift,travel,lock=sample['lift'],sample['travel'],sample['lock']
    actual={};corrected={}
    for bone in rig.pose.bones:
        name=canonical(bone.name)
        parent=actual.get(bone.parent.name if bone.parent else '',Q())
        actual[bone.name]=r=R.get(name,parent)
        if name in correction and name in R:r=r@correction[name]
        elif name=='LeftHand' or name=='RightHand':r=r@correction[name]
        elif name and 'Hand' in name:r=r@correction[name.split('Hand')[0]+'Hand']
        elif name not in R and bone.parent:r=corrected[bone.parent.name]
        corrected[bone.name]=r
        B=W@bone.bone.matrix_local.to_quaternion()
        bone.rotation_mode='QUATERNION'
        bone.rotation_quaternion=B.inverted()@parent.inverted()@r@B
    hip.location=basis.inverted()@Vector((0,0,0))
    b.context.view_layer.update()
    deps=b.context.evaluated_depsgraph_get()
    floor=min((o.matrix_world@v.co).z for o in meshes for v in o.evaluated_get(deps).data.vertices)
    delta=Vector((0,travel*scale,lift*scale-floor))
    if lock:
        ankle=rig.matrix_world@bones['RightFoot'].head
        if not anchors:anchors.append(ankle.copy())
        delta.xy=(anchors[0]-ankle).xy
    hip.location=basis.inverted()@delta/rig.matrix_world.to_scale().x
    b.context.view_layer.update()

def project(point):
    uv=world_to_camera_view(s,cam,point)
    return [round(uv.x*N,1),round((1-uv.y)*N,1),round(-(point-cam.matrix_world.translation).dot(view)/scale,3)]

library={}
for path in sorted((a.studio/'sprites').glob('*.motion.json')):
    clip=json.loads(path.read_text())
    name=path.name[:-len('.motion.json')]
    anchors=[];frames=[]
    for sample in clip['poses']:
        apply(sample,anchors)
        frames.append([project(rig.matrix_world@pose_bones[p].head) for p in POINTS])
    library[name]={'fps':clip['fps'],'loop':bool(clip.get('loop')),'frames':frames}
    print('JOINTS',name,len(frames),flush=True)
a.out.write_text(json.dumps({'format':1,'tile':[N,N],'ground':[128,240],
    'note':'Each frame lists [x,y,z] per name in points: sheet tile pixels, z is depth towards the camera (larger is nearer).',
    'points':POINTS,'clips':library},separators=(',',':')))
print('WROTE',a.out,len(library),'clips',flush=True)
