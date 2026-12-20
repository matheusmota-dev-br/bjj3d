import json
import math
import os
import bpy
from mathutils import Vector, Matrix

DATA_PATH = "/Users/kamalalyouzbashi/.gemini/antigravity/scratch/bjj3d/tools/armbar_sample.json"
LOGO_PATH = "/Users/kamalalyouzbashi/.gemini/antigravity/scratch/bjj3d/apps/web/public/axis-logo-horiz.png"
OUT_PNG = "/Users/kamalalyouzbashi/.gemini/antigravity/brain/95b35d49-7371-4845-84f7-5ca1356aa152/axis_jj_armbar_blender_v2.png"
OUT_GLB = "/Users/kamalalyouzbashi/.gemini/antigravity/scratch/bjj3d/tools/axis_jj_armbar_test.glb"

with open(DATA_PATH, "r", encoding="utf-8") as f:
    data = json.load(f)

pose = data["pose"]
caps_raw = data["capsules"]


def to_blender(v):
    """Convert Three.js Y-up (x, y, z) to Blender Z-up (x, -z, y)."""
    return Vector((float(v[0]), float(-v[2]), float(v[1])))


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_mat(name, color, roughness=0.45, metallic=0.05, coat=0.0, emission=None, emission_strength=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = coat
    if emission is not None and "Emission Color" in bsdf.inputs:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def add_capsule_between(p0, p1, r0, r1, mat, name, collection):
    """Creates a smooth tapered rounded capsule between p0 and p1."""
    vec = p1 - p0
    length = vec.length
    if length < 1e-4:
        return None

    # Create tapered cylinder
    bpy.ops.mesh.primitive_cone_add(
        vertices=28,
        radius1=r0,
        radius2=r1,
        depth=length,
        location=(0, 0, 0),
    )
    cyl = bpy.context.active_object
    cyl.name = name
    # Align +Z to vec
    quat = Vector((0, 0, 1)).rotation_difference(vec.normalized())
    cyl.rotation_mode = "QUATERNION"
    cyl.rotation_quaternion = quat
    cyl.location = (p0 + p1) * 0.5
    cyl.data.materials.append(mat)
    bpy.ops.object.shade_smooth()

    # Joint end spheres for seamless organic silhouette
    for idx, (pt, rad) in enumerate(((p0, r0), (p1, r1))):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=16, radius=rad * 1.01, location=pt)
        sph = bpy.context.active_object
        sph.name = f"{name}_cap{idx}"
        sph.data.materials.append(mat)
        bpy.ops.object.shade_smooth()
        for c in list(sph.users_collection):
            c.objects.unlink(sph)
        collection.objects.link(sph)

    for c in list(cyl.users_collection):
        c.objects.unlink(cyl)
    collection.objects.link(cyl)
    return cyl


# Limb pairs matching GrappleMap's 23 joints
SEGMENTS = [
    ("Core", "Neck", 0.135, 0.118, "suit"),
    ("Neck", "Head", 0.056, 0.072, "skin"),
    ("LeftShoulder", "RightShoulder", 0.112, 0.112, "suit"),
    ("LeftHip", "RightHip", 0.105, 0.105, "pants"),
    ("LeftShoulder", "LeftElbow", 0.062, 0.049, "suit"),
    ("LeftElbow", "LeftWrist", 0.048, 0.035, "skin"),
    ("LeftWrist", "LeftHand", 0.036, 0.034, "skin"),
    ("RightShoulder", "RightElbow", 0.062, 0.049, "suit"),
    ("RightElbow", "RightWrist", 0.048, 0.035, "skin"),
    ("RightWrist", "RightHand", 0.036, 0.034, "skin"),
    ("LeftHip", "LeftKnee", 0.088, 0.064, "pants"),
    ("LeftKnee", "LeftAnkle", 0.062, 0.041, "skin"),
    ("LeftHeel", "LeftToe", 0.038, 0.032, "skin"),
    ("RightHip", "RightKnee", 0.088, 0.064, "pants"),
    ("RightKnee", "RightAnkle", 0.062, 0.041, "skin"),
    ("RightHeel", "RightToe", 0.038, 0.032, "skin"),
]


def build_fighter(player_dict, prefix, suit_mat, pants_mat, skin_mat, belt_mat, collection):
    pts = {k: to_blender(v) for k, v in player_dict.items()}
    mat_map = {"suit": suit_mat, "pants": pants_mat, "skin": skin_mat}

    for a, b, ra, rb, mkey in SEGMENTS:
        if a in pts and b in pts:
            add_capsule_between(pts[a], pts[b], ra, rb, mat_map[mkey], f"{prefix}_{a}_{b}", collection)

    # Smooth sculpted pelvis oval linking Core to Hip midpoint
    if "Core" in pts and "LeftHip" in pts and "RightHip" in pts:
        hip_mid = (pts["LeftHip"] + pts["RightHip"]) * 0.5
        core_dir = (pts["Neck"] - pts["Core"]).normalized()
        waist_pt = pts["Core"] - core_dir * 0.04
        add_capsule_between(hip_mid, waist_pt, 0.114, 0.122, pants_mat, f"{prefix}_pelvis", collection)

        # Clean matte athletic waistband ring covering torso/shorts seam (eliminates zigzag!)
        bpy.ops.mesh.primitive_torus_add(
            major_radius=0.126,
            minor_radius=0.022,
            major_segments=40,
            minor_segments=14,
            location=waist_pt,
        )
        band = bpy.context.active_object
        band.name = f"{prefix}_waistband"
        quat = Vector((0, 0, 1)).rotation_difference(core_dir)
        band.rotation_mode = "QUATERNION"
        band.rotation_quaternion = quat
        band.scale = (1.06, 0.88, 1.0)
        band.data.materials.append(belt_mat)
        bpy.ops.object.shade_smooth()
        for c in list(band.users_collection):
            c.objects.unlink(band)
        collection.objects.link(band)

    # Sculpted Head Sphere + athletic cropped hair cap & ears
    if "Head" in pts and "Neck" in pts:
        head_dir = (pts["Head"] - pts["Neck"]).normalized()
        head_pos = pts["Head"] + head_dir * 0.028
        bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=20, radius=0.098, location=head_pos)
        h = bpy.context.active_object
        h.name = f"{prefix}_head_cranium"
        h.scale = (0.92, 1.0, 1.08)
        quat = Vector((0, 0, 1)).rotation_difference(head_dir)
        h.rotation_mode = "QUATERNION"
        h.rotation_quaternion = quat
        h.data.materials.append(skin_mat)
        bpy.ops.object.shade_smooth()
        for c in list(h.users_collection):
            c.objects.unlink(h)
        collection.objects.link(h)

        # Subtle cropped hair cap seated smoothly over crown
        hair_pos = head_pos + head_dir * 0.018
        bpy.ops.mesh.primitive_uv_sphere_add(segments=28, ring_count=16, radius=0.102, location=hair_pos)
        hair = bpy.context.active_object
        hair.name = f"{prefix}_hair"
        hair.scale = (0.92, 0.99, 0.82)
        hair.rotation_mode = "QUATERNION"
        hair.rotation_quaternion = quat
        hair.data.materials.append(belt_mat)
        bpy.ops.object.shade_smooth()
        for c in list(hair.users_collection):
            c.objects.unlink(hair)
        collection.objects.link(hair)

    return pts


def build_studio(mid_xy):
    cx, cy = mid_xy

    # Competition Mat (subtle slate-blue rubber vinyl)
    bpy.ops.mesh.primitive_plane_add(size=10.0, location=(cx, cy, 0.0))
    mat_floor = bpy.context.active_object
    mat_floor.name = "BJJ_Mat"
    floor_mat = make_mat("Mat_Material", (0.06, 0.11, 0.21), roughness=0.78, metallic=0.02, coat=0.06)
    mat_floor.data.materials.append(floor_mat)

    # Outer dark studio floor
    bpy.ops.mesh.primitive_plane_add(size=30.0, location=(cx, cy, -0.008))
    outer = bpy.context.active_object
    outer.data.materials.append(make_mat("Outer_Floor", (0.025, 0.032, 0.05), roughness=0.88))

    # Subtle glowing competition zone circle on mat
    bpy.ops.mesh.primitive_torus_add(
        major_radius=1.85,
        minor_radius=0.012,
        major_segments=96,
        minor_segments=12,
        location=(cx, cy, 0.003),
    )
    ring = bpy.context.active_object
    ring.data.materials.append(make_mat("Mat_Ring", (0.2, 0.55, 0.95), roughness=0.3, emission=(0.18, 0.55, 1.0), emission_strength=1.4))

    # Back Gym Wall (behind fighters at +Y in Blender)
    wall_y = cy + 2.85
    bpy.ops.mesh.primitive_plane_add(size=14.0, location=(cx, wall_y, 2.2))
    wall = bpy.context.active_object
    wall.rotation_euler = (math.pi / 2, 0, 0)
    wall.data.materials.append(make_mat("Gym_Wall", (0.86, 0.85, 0.82), roughness=0.88))

    # Padded lower navy wainscot wall panel
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(cx, wall_y - 0.03, 0.58))
    pad = bpy.context.active_object
    pad.scale = (14.0, 0.06, 1.16)
    pad.data.materials.append(make_mat("Wall_Pad", (0.07, 0.11, 0.20), roughness=0.72, coat=0.08))

    # Axis JJ Horizontal Logo on the wall (above the padded section!)
    if os.path.exists(LOGO_PATH):
        img = bpy.data.images.load(LOGO_PATH)
        lw = 3.2
        lh = lw * (312.0 / 1024.0)
        bpy.ops.mesh.primitive_plane_add(size=1.0, location=(cx + 0.35, wall_y - 0.015, 1.66))
        logo_obj = bpy.context.active_object
        logo_obj.name = "Axis_JJ_Wall_Logo"
        logo_obj.scale = (lw, lh, 1.0)
        logo_obj.rotation_euler = (math.pi / 2, 0, 0)

        lmat = bpy.data.materials.new("Axis_Logo_Mat")
        lmat.use_nodes = True
        nt = lmat.node_tree
        nt.nodes.clear()
        out_node = nt.nodes.new("ShaderNodeOutputMaterial")
        bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
        tex = nt.nodes.new("ShaderNodeTexImage")
        tex.image = img
        bsdf.inputs["Roughness"].default_value = 0.55
        nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
        nt.links.new(tex.outputs["Alpha"], bsdf.inputs["Alpha"])
        nt.links.new(bsdf.outputs["BSDF"], out_node.inputs["Surface"])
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
        direction = mid - lo.location
        lo.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
        return lo

    add_area("Key_Softbox", mid + Vector((2.6, -2.2, 3.1)), 280, 2.2, (1.0, 0.96, 0.91))
    add_area("Fill_Softbox", mid + Vector((-3.2, -1.5, 2.0)), 110, 2.8, (0.76, 0.88, 1.0))
    add_area("Rim_Light", mid + Vector((-0.6, 2.4, 2.6)), 160, 2.0, (0.55, 0.82, 1.0))


def aim_camera(mid):
    cd = bpy.data.cameras.new("HeroCam")
    cd.lens = 34
    co = bpy.data.objects.new("HeroCam", cd)
    bpy.context.scene.collection.objects.link(co)
    # 3/4 view pulled back so both fighters AND the full Axis JJ wall logo frame cleanly!
    co.location = mid + Vector((2.05, -3.35, 1.05))
    target = mid + Vector((0.05, 0.5, 0.42))
    direction = target - co.location
    co.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.camera = co


def main():
    reset_scene()

    col_fighters = bpy.data.collections.new("Fighters")
    bpy.context.scene.collection.children.link(col_fighters)

    # Athletic No-Gi PBR materials
    amber_suit = make_mat("Amber_Rashguard", (0.94, 0.62, 0.16), roughness=0.38, metallic=0.06, coat=0.18)
    amber_pants = make_mat("Amber_Shorts", (0.14, 0.17, 0.24), roughness=0.58, coat=0.05)
    blue_suit = make_mat("Blue_Rashguard", (0.12, 0.44, 0.92), roughness=0.38, metallic=0.06, coat=0.18)
    blue_pants = make_mat("Blue_Shorts", (0.07, 0.18, 0.42), roughness=0.58, coat=0.05)
    skin_a = make_mat("Skin_A", (0.76, 0.56, 0.43), roughness=0.52, coat=0.08)
    skin_b = make_mat("Skin_B", (0.68, 0.48, 0.35), roughness=0.52, coat=0.08)
    belt_dummy = make_mat("Belt", (0.08, 0.08, 0.1), roughness=0.7)

    p0 = build_fighter(pose[0], "F0", amber_suit, amber_pants, skin_a, belt_dummy, col_fighters)
    p1 = build_fighter(pose[1], "F1", blue_suit, blue_pants, skin_b, belt_dummy, col_fighters)

    # Compute center between both fighters
    mid = (p0["Core"] + p1["Core"]) * 0.5
    mid.z = 0.28

    # Export clean fighters-only GLB test asset
    bpy.ops.object.select_all(action="DESELECT")
    for obj in col_fighters.objects:
        obj.select_set(True)
    bpy.ops.export_scene.gltf(filepath=OUT_GLB, export_format="GLB", use_selection=True)

    # Add studio + Axis JJ wall logo
    build_studio((mid.x, mid.y))
    setup_lighting(mid)
    aim_camera(mid)

    # Highlight the attacked elbow softly (matches BJJ3D joint-load highlight!)
    elbow = p0.get("LeftElbow")
    if elbow:
        bpy.ops.mesh.primitive_torus_add(major_radius=0.082, minor_radius=0.008, location=elbow)
        r = bpy.context.active_object
        r.rotation_euler = (math.pi / 2, 0.3, 0.2)
        r.data.materials.append(make_mat("Load_Ring", (1.0, 0.22, 0.35), emission=(1.0, 0.2, 0.35), emission_strength=4.0))

    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"  # safe headless fallback if Metal init prompts; fast at 36 samples w/ denoising
    scene.cycles.samples = 64
    scene.cycles.use_denoising = True
    scene.render.resolution_x = 1280
    scene.render.resolution_y = 720
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.filepath = OUT_PNG
    bpy.ops.render.render(write_still=True)
    print(f"DONE_RENDER={OUT_PNG}")
    print(f"DONE_GLB={OUT_GLB}")


if __name__ == "__main__":
    main()
