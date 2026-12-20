import json
import math
import os
import bpy
from mathutils import Vector

DATA_PATH = "/Users/kamalalyouzbashi/.gemini/antigravity/scratch/bjj3d/tools/top5_bjj_samples.json"
LOGO_PATH = "/Users/kamalalyouzbashi/.gemini/antigravity/scratch/bjj3d/apps/web/public/axis-logo-horiz.png"
OUT_DIR = "/Users/kamalalyouzbashi/.gemini/antigravity/brain/95b35d49-7371-4845-84f7-5ca1356aa152/renders"
VIDEO_FRAMES_DIR = os.path.join(OUT_DIR, "armbar_frames")
os.makedirs(OUT_DIR, exist_ok=True)
os.makedirs(VIDEO_FRAMES_DIR, exist_ok=True)

with open(DATA_PATH, "r", encoding="utf-8") as f:
    SAMPLES = json.load(f)


def to_blender(v):
    return Vector((float(v[0]), float(-v[2]), float(v[1])))


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_skin_mat(name, base_color):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*base_color, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.43
    bsdf.inputs["Metallic"].default_value = 0.0
    if "Subsurface Weight" in bsdf.inputs:
        bsdf.inputs["Subsurface Weight"].default_value = 0.25
    if "Subsurface Scale" in bsdf.inputs:
        bsdf.inputs["Subsurface Scale"].default_value = 0.025
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = 0.14
    if "Coat Roughness" in bsdf.inputs:
        bsdf.inputs["Coat Roughness"].default_value = 0.35
    return mat


def make_fabric_mat(name, base_color, roughness=0.55, coat=0.06, emission=None, emission_strength=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*base_color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = 0.04
    if "Sheen Weight" in bsdf.inputs:
        bsdf.inputs["Sheen Weight"].default_value = 0.45
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = coat
    if emission is not None and "Emission Color" in bsdf.inputs:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def add_mb_chain(mb_data, p0, p1, r0, r1, steps=5):
    for i in range(steps + 1):
        t = i / max(1, steps)
        p = p0.lerp(p1, t)
        r = r0 + (r1 - r0) * t
        el = mb_data.elements.new(type="BALL")
        el.co = p
        el.radius = r


def build_metaball_mesh(name, resolution, builder_fn, mat, smooth_iters=4, collection=None):
    mb_data = bpy.data.metaballs.new(name=f"{name}_mb")
    mb_data.resolution = resolution
    mb_data.render_resolution = resolution
    mb_data.threshold = 0.42
    builder_fn(mb_data)

    mb_obj = bpy.data.objects.new(name, mb_data)
    bpy.context.scene.collection.objects.link(mb_obj)
    bpy.ops.object.select_all(action="DESELECT")
    mb_obj.select_set(True)
    bpy.context.view_layer.objects.active = mb_obj
    bpy.ops.object.convert(target="MESH")

    # Immediately purge original metaball datablock so subsequent fighters never merge across objects
    bpy.data.metaballs.remove(mb_data, do_unlink=True)

    mesh_obj = bpy.context.active_object
    mesh_obj.name = name
    mesh_obj.data.materials.append(mat)
    bpy.ops.object.shade_smooth()

    if smooth_iters > 0:
        sm = mesh_obj.modifiers.new(name="Smooth", type="SMOOTH")
        sm.factor = 0.5
        sm.iterations = smooth_iters

    if collection is not None:
        for c in list(mesh_obj.users_collection):
            c.objects.unlink(mesh_obj)
        collection.objects.link(mesh_obj)
    return mesh_obj


def build_realistic_fighter(player_dict, prefix, skin_mat, rash_mat, shorts_mat, hair_mat, collection, mb_res=0.024):
    """Builds a seamless organic human athlete using fused metaballs (zero robot ball-joints!)."""
    pts = {k: to_blender(v) for k, v in player_dict.items()}
    hip_mid = (pts["LeftHip"] + pts["RightHip"]) * 0.5
    sh_mid = (pts["LeftShoulder"] + pts["RightShoulder"]) * 0.5
    core_up = (pts["Neck"] - pts["Core"]).normalized()
    head_dir = (pts["Head"] - pts["Neck"]).normalized()

    # 1. Seamless muscular skin body (continuous torso, neck, head, arms, legs, hands, feet)
    def fill_body(mb):
        # Spine, lats, chest, core
        add_mb_chain(mb, hip_mid, pts["Core"], 0.118, 0.128, 4)
        add_mb_chain(mb, pts["Core"], sh_mid, 0.128, 0.145, 4)
        add_mb_chain(mb, pts["LeftShoulder"], pts["RightShoulder"], 0.088, 0.088, 5)
        add_mb_chain(mb, pts["LeftHip"], pts["RightHip"], 0.092, 0.092, 4)

        # Neck + Head + Jaw
        add_mb_chain(mb, pts["Neck"], pts["Head"] + head_dir * 0.022, 0.064, 0.095, 4)
        jaw = pts["Head"] - head_dir * 0.015
        el_jaw = mb.elements.new(type="BALL")
        el_jaw.co = jaw
        el_jaw.radius = 0.072

        # Arms (delts -> biceps -> elbow -> tapered forearm -> hand) — dense overlap, zero droplets
        for s in ("Left", "Right"):
            sh, el, wr, ha = pts[f"{s}Shoulder"], pts[f"{s}Elbow"], pts[f"{s}Wrist"], pts[f"{s}Hand"]
            add_mb_chain(mb, sh, el, 0.068, 0.056, 8)
            add_mb_chain(mb, el, wr, 0.055, 0.044, 8)
            add_mb_chain(mb, wr, ha, 0.044, 0.038, 4)

        # Legs (glutes/quads -> knee -> calf -> ankle -> foot) — dense overlap, zero droplets
        for s in ("Left", "Right"):
            hp, kn, an, hl, to = pts[f"{s}Hip"], pts[f"{s}Knee"], pts[f"{s}Ankle"], pts[f"{s}Heel"], pts[f"{s}Toe"]
            add_mb_chain(mb, hp, kn, 0.095, 0.068, 9)
            add_mb_chain(mb, kn, an, 0.066, 0.048, 9)
            add_mb_chain(mb, hl, to, 0.046, 0.040, 5)

    build_metaball_mesh(f"{prefix}_Body", mb_res, fill_body, skin_mat, smooth_iters=4, collection=collection)

    # 2. Fitted Athletic Compression Rashguard (slightly inflated over upper torso & upper arms)
    waist_pt = pts["Core"] - core_up * 0.06
    def fill_rashguard(mb):
        add_mb_chain(mb, waist_pt, sh_mid, 0.142, 0.160, 7)
        add_mb_chain(mb, pts["LeftShoulder"], pts["RightShoulder"], 0.102, 0.102, 7)
        for s in ("Left", "Right"):
            sh, el = pts[f"{s}Shoulder"], pts[f"{s}Elbow"]
            sleeve_end = sh.lerp(el, 0.62)
            add_mb_chain(mb, sh, sleeve_end, 0.078, 0.066, 6)

    build_metaball_mesh(f"{prefix}_Rashguard", mb_res * 1.02, fill_rashguard, rash_mat, smooth_iters=3, collection=collection)

    # 3. Fitted MMA/BJJ Fight Shorts (slightly inflated over hips & mid-thighs)
    def fill_shorts(mb):
        add_mb_chain(mb, hip_mid, waist_pt + core_up * 0.025, 0.134, 0.145, 7)
        add_mb_chain(mb, pts["LeftHip"], pts["RightHip"], 0.108, 0.108, 6)
        for s in ("Left", "Right"):
            hp, kn = pts[f"{s}Hip"], pts[f"{s}Knee"]
            short_end = hp.lerp(kn, 0.62)
            add_mb_chain(mb, hp, short_end, 0.104, 0.086, 6)

    build_metaball_mesh(f"{prefix}_Shorts", mb_res * 1.02, fill_shorts, shorts_mat, smooth_iters=3, collection=collection)

    # 4. Athletic cropped hair cap
    head_pos = pts["Head"] + head_dir * 0.044
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=16, radius=0.099, location=head_pos)
    hair = bpy.context.active_object
    hair.name = f"{prefix}_Hair"
    hair.scale = (0.94, 0.99, 0.72)
    hair.rotation_mode = "QUATERNION"
    hair.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(head_dir)
    hair.data.materials.append(hair_mat)
    bpy.ops.object.shade_smooth()
    for c in list(hair.users_collection):
        c.objects.unlink(hair)
    collection.objects.link(hair)

    return pts


def build_studio(mid_xy):
    cx, cy = mid_xy

    bpy.ops.mesh.primitive_plane_add(size=12.0, location=(cx, cy, 0.0))
    mat_floor = bpy.context.active_object
    mat_floor.data.materials.append(make_fabric_mat("Mat_Floor", (0.055, 0.105, 0.21), roughness=0.76, coat=0.08))

    bpy.ops.mesh.primitive_plane_add(size=32.0, location=(cx, cy, -0.008))
    outer = bpy.context.active_object
    outer.data.materials.append(make_fabric_mat("Outer_Floor", (0.02, 0.028, 0.045), roughness=0.88))

    bpy.ops.mesh.primitive_torus_add(major_radius=1.9, minor_radius=0.011, major_segments=96, minor_segments=12, location=(cx, cy, 0.003))
    ring = bpy.context.active_object
    ring.data.materials.append(make_fabric_mat("Mat_Ring", (0.2, 0.55, 0.95), roughness=0.3, emission=(0.18, 0.55, 1.0), emission_strength=1.5))

    # Back gym wall + padded navy wainscot
    wall_y = cy + 2.95
    bpy.ops.mesh.primitive_plane_add(size=14.0, location=(cx, wall_y, 2.2))
    wall = bpy.context.active_object
    wall.rotation_euler = (math.pi / 2, 0, 0)
    wall.data.materials.append(make_fabric_mat("Gym_Wall", (0.86, 0.85, 0.82), roughness=0.86))

    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(cx, wall_y - 0.03, 0.58))
    pad = bpy.context.active_object
    pad.scale = (14.0, 0.06, 1.16)
    pad.data.materials.append(make_fabric_mat("Wall_Pad", (0.06, 0.10, 0.19), roughness=0.72, coat=0.08))

    # Crisp Axis JJ horizontal logo on the wall only
    if os.path.exists(LOGO_PATH):
        img = bpy.data.images.load(LOGO_PATH)
        lw = 3.05
        lh = lw * (312.0 / 1024.0)
        bpy.ops.mesh.primitive_plane_add(size=1.0, location=(cx + 0.15, wall_y - 0.015, 1.62))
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
    bg.inputs["Color"].default_value = (0.035, 0.055, 0.10, 1.0)
    bg.inputs["Strength"].default_value = 0.42

    def add_area(name, loc, energy, size, color=(1, 1, 1)):
        ld = bpy.data.lights.new(name=name, type="AREA")
        ld.energy = energy
        ld.size = size
        ld.color = color
        lo = bpy.data.objects.new(name, ld)
        bpy.context.scene.collection.objects.link(lo)
        lo.location = loc
        lo.rotation_euler = (mid - lo.location).to_track_quat("-Z", "Y").to_euler()
        return lo

    add_area("Key_Softbox", mid + Vector((2.6, -2.2, 3.0)), 310, 2.1, (1.0, 0.96, 0.90))
    add_area("Fill_Softbox", mid + Vector((-3.1, -1.6, 2.0)), 115, 2.8, (0.76, 0.88, 1.0))
    add_area("Rim_Light", mid + Vector((-0.6, 2.4, 2.5)), 175, 2.0, (0.55, 0.84, 1.0))


def aim_camera(mid, angle_offset=0.0, dist=3.75, z=1.12, lens=32):
    cd = bpy.data.cameras.new("HeroCam")
    cd.lens = lens
    co = bpy.data.objects.new("HeroCam", cd)
    bpy.context.scene.collection.objects.link(co)
    base_angle = -math.pi / 2 + 0.52 + angle_offset
    co.location = mid + Vector((math.cos(base_angle) * dist, math.sin(base_angle) * dist, z))
    target = mid + Vector((0.05, 0.42, 0.42))
    co.rotation_euler = (target - co.location).to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.camera = co


def render_pose(pose, out_path, res=(1024, 576), samples=36, mb_res=0.025, angle_offset=0.0):
    reset_scene()
    col = bpy.data.collections.new("Fighters")
    bpy.context.scene.collection.children.link(col)

    skin_a = make_skin_mat("Skin_A", (0.76, 0.54, 0.41))
    skin_b = make_skin_mat("Skin_B", (0.64, 0.44, 0.32))
    rash_a = make_fabric_mat("Rash_Amber", (0.86, 0.52, 0.12), roughness=0.40, coat=0.18)
    rash_b = make_fabric_mat("Rash_Blue", (0.09, 0.38, 0.84), roughness=0.40, coat=0.18)
    shorts_a = make_fabric_mat("Shorts_Dark", (0.10, 0.12, 0.16), roughness=0.58)
    shorts_b = make_fabric_mat("Shorts_Navy", (0.05, 0.12, 0.28), roughness=0.58)
    hair_a = make_fabric_mat("Hair_A", (0.08, 0.06, 0.05), roughness=0.82)
    hair_b = make_fabric_mat("Hair_B", (0.05, 0.04, 0.03), roughness=0.82)

    p0 = build_realistic_fighter(pose[0], "F0", skin_a, rash_a, shorts_a, hair_a, col, mb_res=mb_res)
    p1 = build_realistic_fighter(pose[1], "F1", skin_b, rash_b, shorts_b, hair_b, col, mb_res=mb_res)

    mid = (p0["Core"] + p1["Core"]) * 0.5
    mid.z = 0.28
    build_studio((mid.x, mid.y))
    setup_lighting(mid)
    aim_camera(mid, angle_offset=angle_offset)

    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    scene.render.resolution_x = res[0]
    scene.render.resolution_y = res[1]
    scene.render.image_settings.file_format = "PNG"
    scene.render.filepath = out_path
    bpy.ops.render.render(write_still=True)


def main():
    mode = os.environ.get("PACK_MODE", "thumbs")
    if mode == "thumbs":
        for sample in SAMPLES:
            out_png = os.path.join(OUT_DIR, f"{sample['key']}.png")
            print(f"RENDER_THUMB={sample['key']} -> {out_png}")
            render_pose(sample["pose"], out_png, res=(1024, 576), samples=32, mb_res=0.025)
    elif mode == "video":
        armbar = next(s for s in SAMPLES if s["key"] == "armbar")
        poses = armbar["allPoses"]
        n = len(poses)
        for i, p in enumerate(poses):
            out_png = os.path.join(VIDEO_FRAMES_DIR, f"frame_{i:02d}.png")
            angle = (i / max(1, n - 1) - 0.5) * 0.45  # smooth gentle cinematic orbit
            print(f"RENDER_FRAME={i+1}/{n}")
            render_pose(p, out_png, res=(960, 540), samples=24, mb_res=0.028, angle_offset=angle)
    print("PACK_DONE=" + mode)


if __name__ == "__main__":
    main()
