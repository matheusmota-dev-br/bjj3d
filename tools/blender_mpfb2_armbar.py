import json
import math
import os
import bpy
from mathutils import Vector, Matrix, Quaternion
from bl_ext.user_default.mpfb.services.humanservice import HumanService

DATA_PATH = "/Users/kamalalyouzbashi/.gemini/antigravity/scratch/bjj3d/tools/armbar_sample.json"
LOGO_PATH = "/Users/kamalalyouzbashi/.gemini/antigravity/scratch/bjj3d/apps/web/public/axis-logo-horiz.png"
OUT_PNG = "/Users/kamalalyouzbashi/.gemini/antigravity/brain/95b35d49-7371-4845-84f7-5ca1356aa152/renders/mpfb2_armbar_hero.png"
OUT_GLB = "/Users/kamalalyouzbashi/.gemini/antigravity/scratch/bjj3d/tools/axis_jj_mpfb2_armbar.glb"
os.makedirs(os.path.dirname(OUT_PNG), exist_ok=True)

with open(DATA_PATH, "r", encoding="utf-8") as f:
    DATA = json.load(f)


def to_blender(v):
    return Vector((float(v[0]), float(-v[2]), float(v[1])))


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_mat(name, color, roughness=0.45, metallic=0.02, sss=0.0, coat=0.0, emission=None, emission_strength=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if sss > 0 and "Subsurface Weight" in bsdf.inputs:
        bsdf.inputs["Subsurface Weight"].default_value = sss
    if "Subsurface Scale" in bsdf.inputs:
        bsdf.inputs["Subsurface Scale"].default_value = 0.02
    if coat > 0 and "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = coat
    if emission is not None and "Emission Color" in bsdf.inputs:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def assign_athlete_materials(human_obj, skin_mat, rash_mat, shorts_mat):
    """Assigns skin, fitted rashguard, and fight shorts directly to MPFB2 polygons (zero cloth clipping!)."""
    mesh = human_obj.data
    mesh.materials.clear()
    mesh.materials.append(skin_mat)    # index 0
    mesh.materials.append(rash_mat)    # index 1
    mesh.materials.append(shorts_mat)  # index 2

    # In MPFB2 base rest pose (Z-up, Y-forward, standing ~1.7m tall):
    # Compute local bounds to classify torso/upper-arms (rashguard) and hips/thighs (shorts) cleanly.
    verts = mesh.vertices
    zs = [v.co.z for v in verts]
    z_min, z_max = min(zs), max(zs)
    h = z_max - z_min

    for poly in mesh.polygons:
        c = poly.center
        zn = (c.z - z_min) / h  # normalized 0 (feet) .. 1 (top of head)
        ax = abs(c.x)
        if 0.62 <= zn <= 0.825 and ax <= 0.36:
            poly.material_index = 1  # Compression Rashguard (torso + short sleeves)
        elif 0.34 <= zn < 0.62 and ax <= 0.24:
            poly.material_index = 2  # Fight Shorts (hips + mid-thighs)
        else:
            poly.material_index = 0  # Skin (head, neck, forearms, hands, calves, feet)


def set_bone_world_dir(rig, bone_name, target_dir):
    """Rotates a pose bone so its local +Y (head->tail) aligns cleanly with world target_dir."""
    pb = rig.pose.bones.get(bone_name)
    if not pb or target_dir.length < 1e-5:
        return
    bpy.context.view_layer.update()
    target_dir = target_dir.normalized()

    mw = rig.matrix_world @ pb.matrix
    cur_dir = (mw.to_3x3() @ Vector((0, 1, 0))).normalized()
    dot = max(-1.0, min(1.0, cur_dir.dot(target_dir)))
    if dot > 0.9999:
        return
    q_world = cur_dir.rotation_difference(target_dir)
    # Apply world-space rotation to pose bone matrix
    new_rot = q_world.to_matrix() @ mw.to_3x3()
    new_mw = Matrix.Translation(mw.translation) @ new_rot.to_4x4()
    pb.matrix = rig.matrix_world.inverted() @ new_mw
    bpy.context.view_layer.update()


def pose_mpfb2_fighter(rig, player_dict):
    pts = {k: to_blender(v) for k, v in player_dict.items()}
    hip_mid = (pts["LeftHip"] + pts["RightHip"]) * 0.5
    sh_mid = (pts["LeftShoulder"] + pts["RightShoulder"]) * 0.5

    # Position root at pelvis midpoint and align its orientation to torso frame
    up = (pts["Neck"] - hip_mid).normalized()
    right = (pts["RightShoulder"] - pts["LeftShoulder"])
    right = (right - up * right.dot(up)).normalized()
    # MPFB2 rest frame: +Z up, -Y facing, +X = character's LEFT side.
    # Flip right/left basis so chest/face faces the true GrappleMap opponent direction (not away!).
    fwd = up.cross(right).normalized()
    back = -fwd
    rot_mat = Matrix((
        (-right.x, back.x, up.x),
        (-right.y, back.y, up.y),
        (-right.z, back.z, up.z),
    )).to_4x4()

    # Translate root so pelvis sits cleanly at GrappleMap hip_mid
    rig.matrix_world = Matrix.Translation(hip_mid) @ rot_mat
    bpy.context.view_layer.update()

    # Fine-tune root translation so world hip bone midpoint matches GrappleMap hip_mid
    pl = rig.pose.bones.get("pelvis.L")
    pr = rig.pose.bones.get("pelvis.R")
    if pl and pr:
        cur_hip = (rig.matrix_world @ pl.head + rig.matrix_world @ pr.head) * 0.5
        rig.location += (hip_mid - cur_hip)
        bpy.context.view_layer.update()

    # Align torso / neck / head
    for b in ("spine05", "spine04", "spine03", "spine02", "spine01"):
        set_bone_world_dir(rig, b, (sh_mid - hip_mid).normalized())
    set_bone_world_dir(rig, "neck01", (pts["Neck"] - sh_mid).normalized())
    set_bone_world_dir(rig, "head", (pts["Head"] - pts["Neck"]).normalized())

    # Align arms & legs sequentially parent -> child
    for side, sfx in (("Left", "L"), ("Right", "R")):
        upper_arm_dir = pts[f"{side}Elbow"] - pts[f"{side}Shoulder"]
        fore_arm_dir = pts[f"{side}Wrist"] - pts[f"{side}Elbow"]
        hand_dir = pts[f"{side}Hand"] - pts[f"{side}Wrist"]
        thigh_dir = pts[f"{side}Knee"] - pts[f"{side}Hip"]
        shin_dir = pts[f"{side}Ankle"] - pts[f"{side}Knee"]
        foot_dir = pts[f"{side}Toe"] - pts[f"{side}Heel"]

        set_bone_world_dir(rig, f"upperarm01.{sfx}", upper_arm_dir)
        set_bone_world_dir(rig, f"upperarm02.{sfx}", upper_arm_dir)
        set_bone_world_dir(rig, f"lowerarm01.{sfx}", fore_arm_dir)
        set_bone_world_dir(rig, f"lowerarm02.{sfx}", fore_arm_dir)
        set_bone_world_dir(rig, f"wrist.{sfx}", hand_dir)

        set_bone_world_dir(rig, f"upperleg01.{sfx}", thigh_dir)
        set_bone_world_dir(rig, f"upperleg02.{sfx}", thigh_dir)
        set_bone_world_dir(rig, f"lowerleg01.{sfx}", shin_dir)
        set_bone_world_dir(rig, f"lowerleg02.{sfx}", shin_dir)
        set_bone_world_dir(rig, f"foot.{sfx}", foot_dir)

    return pts


def build_studio(mid_xy):
    cx, cy = mid_xy
    bpy.ops.mesh.primitive_plane_add(size=12.0, location=(cx, cy, 0.0))
    bpy.context.active_object.data.materials.append(make_mat("Mat_Floor", (0.055, 0.105, 0.21), roughness=0.78, coat=0.06))

    bpy.ops.mesh.primitive_plane_add(size=32.0, location=(cx, cy, -0.008))
    bpy.context.active_object.data.materials.append(make_mat("Outer_Floor", (0.02, 0.028, 0.045), roughness=0.88))

    bpy.ops.mesh.primitive_torus_add(major_radius=1.9, minor_radius=0.011, major_segments=96, minor_segments=12, location=(cx, cy, 0.003))
    bpy.context.active_object.data.materials.append(make_mat("Mat_Ring", (0.2, 0.55, 0.95), roughness=0.3, emission=(0.18, 0.55, 1.0), emission_strength=1.5))

    wall_y = cy + 2.95
    bpy.ops.mesh.primitive_plane_add(size=14.0, location=(cx, wall_y, 2.2))
    wall = bpy.context.active_object
    wall.rotation_euler = (math.pi / 2, 0, 0)
    wall.data.materials.append(make_mat("Gym_Wall", (0.86, 0.85, 0.82), roughness=0.86))

    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(cx, wall_y - 0.03, 0.58))
    pad = bpy.context.active_object
    pad.scale = (14.0, 0.06, 1.16)
    pad.data.materials.append(make_mat("Wall_Pad", (0.06, 0.10, 0.19), roughness=0.72, coat=0.08))

    if os.path.exists(LOGO_PATH):
        img = bpy.data.images.load(LOGO_PATH)
        lw = 3.15
        lh = lw * (312.0 / 1024.0)
        bpy.ops.mesh.primitive_plane_add(size=1.0, location=(cx + 0.15, wall_y - 0.015, 1.66))
        logo_obj = bpy.context.active_object
        logo_obj.scale = (lw, lh, 1.0)
        logo_obj.rotation_euler = (math.pi / 2, 0, 0)
        lmat = bpy.data.materials.new("Axis_Logo_Mat")
        lmat.use_nodes = True
        nt = lmat.node_tree
        nt.nodes.clear()
        out_n = nt.nodes.new("ShaderNodeOutputMaterial")
        bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
        tex = nt.nodes.new("ShaderNodeTexImage")
        tex.image = img
        bsdf.inputs["Roughness"].default_value = 0.55
        nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
        nt.links.new(tex.outputs["Alpha"], bsdf.inputs["Alpha"])
        nt.links.new(bsdf.outputs["BSDF"], out_n.inputs["Surface"])
        logo_obj.data.materials.append(lmat)


def setup_lighting(mid):
    world = bpy.data.worlds.new("StudioWorld")
    bpy.context.scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    bg.inputs["Color"].default_value = (0.04, 0.06, 0.11, 1.0)
    bg.inputs["Strength"].default_value = 0.45

    def add_area(name, loc, energy, size, color=(1, 1, 1)):
        ld = bpy.data.lights.new(name=name, type="AREA")
        ld.energy = energy
        ld.size = size
        ld.color = color
        lo = bpy.data.objects.new(name, ld)
        bpy.context.scene.collection.objects.link(lo)
        lo.location = loc
        lo.rotation_euler = (mid - lo.location).to_track_quat("-Z", "Y").to_euler()

    add_area("Key_Softbox", mid + Vector((2.6, -2.2, 3.0)), 320, 2.2, (1.0, 0.96, 0.90))
    add_area("Fill_Softbox", mid + Vector((-3.1, -1.6, 2.0)), 120, 2.8, (0.76, 0.88, 1.0))
    add_area("Rim_Light", mid + Vector((-0.6, 2.4, 2.5)), 180, 2.0, (0.55, 0.84, 1.0))


def main():
    reset_scene()
    pose = DATA["pose"]

    # Spawn two real MPFB2 CC0 humans (19,158 verts each!)
    h0 = HumanService.create_human()
    h0.name = "Athlete_Amber"
    rig0 = HumanService.add_builtin_rig(h0, "default")
    rig0.name = "Athlete_Amber_Rig"
    assign_athlete_materials(
        h0,
        make_mat("Skin_A", (0.76, 0.55, 0.42), roughness=0.44, sss=0.28, coat=0.12),
        make_mat("Rash_Amber", (0.88, 0.53, 0.11), roughness=0.42, coat=0.15),
        make_mat("Shorts_Dark", (0.09, 0.11, 0.15), roughness=0.58),
    )
    bpy.context.view_layer.update()
    p0 = pose_mpfb2_fighter(rig0, pose[0])

    h1 = HumanService.create_human()
    h1.name = "Athlete_Blue"
    rig1 = HumanService.add_builtin_rig(h1, "default")
    rig1.name = "Athlete_Blue_Rig"
    assign_athlete_materials(
        h1,
        make_mat("Skin_B", (0.64, 0.44, 0.32), roughness=0.44, sss=0.28, coat=0.12),
        make_mat("Rash_Blue", (0.09, 0.39, 0.86), roughness=0.42, coat=0.15),
        make_mat("Shorts_Navy", (0.05, 0.12, 0.28), roughness=0.58),
    )
    bpy.context.view_layer.update()
    p1 = pose_mpfb2_fighter(rig1, pose[1])

    # Export clean rigged GLB
    bpy.ops.object.select_all(action="DESELECT")
    for obj in (h0, rig0, h1, rig1):
        obj.select_set(True)
    bpy.ops.export_scene.gltf(filepath=OUT_GLB, export_format="GLB", use_selection=True)

    mid = (p0["Core"] + p1["Core"]) * 0.5
    mid.z = 0.28
    build_studio((mid.x, mid.y))
    setup_lighting(mid)

    cd = bpy.data.cameras.new("HeroCam")
    cd.lens = 34
    co = bpy.data.objects.new("HeroCam", cd)
    bpy.context.scene.collection.objects.link(co)
    co.location = mid + Vector((2.15, -3.55, 1.12))
    target = mid + Vector((0.05, 0.45, 0.42))
    co.rotation_euler = (target - co.location).to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.camera = co

    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 48
    scene.cycles.use_denoising = True
    scene.render.resolution_x = 1280
    scene.render.resolution_y = 720
    scene.render.image_settings.file_format = "PNG"
    scene.render.filepath = OUT_PNG
    bpy.ops.render.render(write_still=True)
    print(f"DONE_MPFB2_RENDER={OUT_PNG}")
    print(f"DONE_MPFB2_GLB={OUT_GLB}")


if __name__ == "__main__":
    main()
