import os
import bpy
import numpy as np
from bl_ext.user_default.mpfb.services.humanservice import HumanService

OUT_GLB = "/Users/kamalalyouzbashi/.gemini/antigravity/scratch/bjj3d/apps/web/public/models/bjj_fighter_nogi.glb"
os.makedirs(os.path.dirname(OUT_GLB), exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)

# 1. Create a clean CC0 human AND attach the rig FIRST (rig builder uses MPFB2's JointCubes)
human_obj = HumanService.create_human()
rig = HumanService.add_builtin_rig(human_obj, "default")
bpy.context.view_layer.update()

# 2. Bake shape keys, then apply 'Hide helpers' MASK so ALL 5,778 floating cubes/helpers vanish!
bpy.ops.object.select_all(action="DESELECT")
human_obj.select_set(True)
bpy.context.view_layer.objects.active = human_obj
if human_obj.data.shape_keys:
    bpy.ops.object.shape_key_remove(all=True, apply_mix=True)
    print("BAKED SHAPE KEYS")
for mod in list(human_obj.modifiers):
    if mod.type == "MASK":
        bpy.ops.object.modifier_apply(modifier=mod.name)
        print("APPLIED MASK MODIFIER:", mod.name)

# Also remove any leftover disconnected helper vertices (keep ONLY largest connected body!)
import bmesh
bm = bmesh.new()
bm.from_mesh(human_obj.data)
bm.verts.ensure_lookup_table()
visited = set()
components = []
for v in bm.verts:
    if v in visited:
        continue
    stack = [v]
    comp = []
    visited.add(v)
    while stack:
        cur = stack.pop()
        comp.append(cur)
        for e in cur.link_edges:
            nxt = e.other_vert(cur)
            if nxt not in visited:
                visited.add(nxt)
                stack.append(nxt)
    components.append(comp)

components.sort(key=len, reverse=True)
print("COMPONENTS:", [len(c) for c in components[:10]])
to_delete = [v for comp in components[1:] for v in comp]
if to_delete:
    bmesh.ops.delete(bm, geom=to_delete, context="VERTS")
    print("DELETED DETACHED HELPER VERTS:", len(to_delete))
bm.to_mesh(human_obj.data)
bm.free()
human_obj.data.update()

print("CLEAN BODY VERTS:", len(human_obj.data.vertices), "POLYS:", len(human_obj.data.polygons))
bpy.context.view_layer.update()

# 3. Assign ONE single material + generate crisp high-res UV-mapped No-Gi Rashguard + Shorts texture!
# Using a single material eliminates ALL jagged stair-stepped triangle edges between skin/rashguard/shorts!
mesh = human_obj.data
mesh.materials.clear()

# Bake clean clothing + hair + skin directly via a 1024x1024 UV texture sampled from 3D world coords
TEX_RES = 1024
uv_layer = mesh.uv_layers.active
if not uv_layer:
    raise RuntimeError("No active UV layer on MPFB2 human mesh!")

img = bpy.data.images.new("bjj_nogi_albedo", width=TEX_RES, height=TEX_RES, alpha=False)
# Fill base skin color (neutral white-ish skin so Three.js can tint skin cleanly, OR baked realistic athletic palette)
# Wait: we export 2 separate textures? Even better: export a CLEAN greyscale/neutral clothing mask?
# Best: bake a crisp white-shirt / slate-shorts / skin / dark-hair texture per fighter? No — assign 2 crisp UVs/textures OR
# simply paint crisp athletic white/amber/blue neutral base directly in 3D via clean face-zone + smooth alpha blending!
px = np.zeros((TEX_RES, TEX_RES, 4), dtype=np.float32)
px[:, :, 0] = 0.82
px[:, :, 1] = 0.63
px[:, :, 2] = 0.50
px[:, :, 3] = 1.0

# Build clean per-texel material colors via rasterizing triangles in UV space (fast vectorized bounding boxes)
# Color codes: skin=(0.82,0.63,0.50), rash=(0.18,0.42,0.88), shorts=(0.09,0.12,0.18), hair=(0.10,0.08,0.07), collar=(0.06,0.08,0.12)
# Even better: store clothing mask in 3 clean smooth PBR materials? Wait: we only had jagged edges because of helper verts
# AND missing UV texture. With rasterized 1024x1024 UV pixels, every hem (sleeve, collar, waist, shorts cuff) is razor-sharp!

zs = [v.co.z for v in mesh.vertices]
z_min, z_max = min(zs), max(zs)
h = z_max - z_min

def bone_z(bname, fallback):
    b = rig.data.bones.get(bname)
    return (rig.matrix_world @ b.head_local).z if b else fallback

z_hips = bone_z("pelvis.L", 0.51 * h)
z_neck = bone_z("neck01", 0.83 * h)
z_waist = z_hips + 0.055 * h
z_shorts_bot = 0.345 * h
z_collar = z_neck + 0.006 * h

# Smooth anti-aliased per-pixel barycentric UV texture bake (razor-sharp collar, sleeve, waist, shorts & hairline hems!)
def smoothstep(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0 + 1e-8), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)

# Pre-allocate 3D-coordinate buffer in UV space + coverage mask
pos_x = np.zeros((TEX_RES, TEX_RES), dtype=np.float32)
pos_y = np.zeros((TEX_RES, TEX_RES), dtype=np.float32)
pos_z = np.zeros((TEX_RES, TEX_RES), dtype=np.float32)
mask = np.zeros((TEX_RES, TEX_RES), dtype=bool)

mesh.calc_loop_triangles()
uv_data = uv_layer.data
verts = mesh.vertices

for tri in mesh.loop_triangles:
    li0, li1, li2 = tri.loops
    vi0, vi1, vi2 = tri.vertices
    u0, v0 = uv_data[li0].uv.x * (TEX_RES - 1), uv_data[li0].uv.y * (TEX_RES - 1)
    u1, v1 = uv_data[li1].uv.x * (TEX_RES - 1), uv_data[li1].uv.y * (TEX_RES - 1)
    u2, v2 = uv_data[li2].uv.x * (TEX_RES - 1), uv_data[li2].uv.y * (TEX_RES - 1)

    x0 = max(0, int(np.floor(min(u0, u1, u2))))
    x1 = min(TEX_RES - 1, int(np.ceil(max(u0, u1, u2))))
    y0 = max(0, int(np.floor(min(v0, v1, v2))))
    y1 = min(TEX_RES - 1, int(np.ceil(max(v0, v1, v2))))
    if x1 < x0 or y1 < y0:
        continue

    denom = (v1 - v2) * (u0 - u2) + (u2 - u1) * (v0 - v2)
    if abs(denom) < 1e-6:
        continue

    xs = np.arange(x0, x1 + 1, dtype=np.float32)[None, :]
    ys = np.arange(y0, y1 + 1, dtype=np.float32)[:, None]

    w0 = ((v1 - v2) * (xs - u2) + (u2 - u1) * (ys - v2)) / denom
    w1 = ((v2 - v0) * (xs - u2) + (u0 - u2) * (ys - v2)) / denom
    w2 = 1.0 - w0 - w1
    inside = (w0 >= -0.002) & (w1 >= -0.002) & (w2 >= -0.002)
    if not np.any(inside):
        continue

    p0, p1, p2 = verts[vi0].co, verts[vi1].co, verts[vi2].co
    sub_mask = mask[y0:y1 + 1, x0:x1 + 1]
    sub_mask[inside] = True
    pos_x[y0:y1 + 1, x0:x1 + 1][inside] = (w0 * p0.x + w1 * p1.x + w2 * p2.x)[inside]
    pos_y[y0:y1 + 1, x0:x1 + 1][inside] = (w0 * p0.y + w1 * p1.y + w2 * p2.y)[inside]
    pos_z[y0:y1 + 1, x0:x1 + 1][inside] = (w0 * p0.z + w1 * p1.z + w2 * p2.z)[inside]

# Simple 6-pass dilation into UV gutter so seams never bleed dark pixels!
for _ in range(6):
    inv = ~mask
    if not np.any(inv):
        break
    for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
        sm = np.roll(mask, (dy, dx), axis=(0, 1))
        take = inv & sm
        if np.any(take):
            pos_x[take] = np.roll(pos_x, (dy, dx), axis=(0, 1))[take]
            pos_y[take] = np.roll(pos_y, (dy, dx), axis=(0, 1))[take]
            pos_z[take] = np.roll(pos_z, (dy, dx), axis=(0, 1))[take]
            mask[take] = True
            inv = ~mask

def build_palette(skin_col, rash_main, rash_side, trim_col, shorts_col, cuff_col, hair_col):
    zn = (pos_z - z_min) / h
    ax = np.abs(pos_x)
    out = np.zeros((TEX_RES, TEX_RES, 4), dtype=np.float32)
    out[:, :, 3] = 1.0
    # Start with clean warm skin base
    out[:, :, 0], out[:, :, 1], out[:, :, 2] = skin_col

    def blend(col, alpha):
        a = np.clip(alpha, 0.0, 1.0)[:, :, None]
        c = np.array(col, dtype=np.float32)[None, None, :]
        out[:, :, :3] = out[:, :, :3] * (1.0 - a) + c * a

    # 1. Athletic fight shorts (smooth crisp waistband + thigh cuff)
    aa = 0.0035
    in_shorts_z = smoothstep(z_shorts_bot - aa, z_shorts_bot + aa, pos_z) * (1.0 - smoothstep(z_waist - aa, z_waist + aa, pos_z))
    in_shorts_x = 1.0 - smoothstep(0.225 - aa, 0.225 + aa, ax)
    shorts_m = in_shorts_z * in_shorts_x
    blend(shorts_col, shorts_m)
    # Waistband trim
    band_m = shorts_m * smoothstep(z_waist - 0.036 - aa, z_waist - 0.036 + aa, pos_z)
    blend(trim_col, band_m)
    # Crisp bottom shorts cuff stripe
    cuff_m = shorts_m * (1.0 - smoothstep(z_shorts_bot + 0.022 - aa, z_shorts_bot + 0.022 + aa, pos_z))
    blend(cuff_col, cuff_m)

    # 2. Short-sleeve athletic rashguard (smooth collar, torso flanks & sleeve cuff!)
    in_rash_z = smoothstep(z_waist - aa, z_waist + aa, pos_z) * (1.0 - smoothstep(z_collar - aa, z_collar + aa, pos_z))
    in_rash_x = 1.0 - smoothstep(0.328 - aa, 0.328 + aa, ax)
    rash_m = in_rash_z * in_rash_x
    blend(rash_main, rash_m)
    # Side athletic flank panels (clean vertical cut along torso sides)
    side_m = rash_m * smoothstep(0.135 - aa, 0.135 + aa, ax) * (1.0 - smoothstep(z_neck - 0.055 - aa, z_neck - 0.055 + aa, pos_z))
    blend(rash_side, side_m)
    # Clean collar trim ring
    collar_m = rash_m * smoothstep(z_collar - 0.017 - aa, z_collar - 0.017 + aa, pos_z) * (1.0 - smoothstep(0.115 - aa, 0.115 + aa, ax))
    blend(trim_col, collar_m)
    # Clean dark sleeve cuff hem
    scuff_m = rash_m * smoothstep(0.310 - aa, 0.310 + aa, ax)
    blend(trim_col, scuff_m)

    # 3. Cropped athletic hair (smooth hairline curve!)
    hair_top = smoothstep(0.946 - 0.0025, 0.946 + 0.0025, zn)
    hair_back = smoothstep(0.896 - 0.003, 0.896 + 0.003, zn) * smoothstep(0.018 - 0.004, 0.018 + 0.004, pos_y - np.maximum(0.0, 0.938 - zn) * 0.42)
    hair_m = np.maximum(hair_top, hair_back)
    blend(hair_col, hair_m)

    return out

px = build_palette(
    skin_col=(0.76, 0.56, 0.43),
    rash_main=(0.15, 0.41, 0.86),
    rash_side=(0.08, 0.21, 0.48),
    trim_col=(0.05, 0.07, 0.11),
    shorts_col=(0.08, 0.11, 0.17),
    cuff_col=(0.20, 0.34, 0.56),
    hair_col=(0.09, 0.07, 0.06),
)
img.pixels.foreach_set(px.ravel())
tex_path = "/Users/kamalalyouzbashi/.gemini/antigravity/scratch/bjj3d/apps/web/public/models/bjj_nogi_albedo.png"
img.filepath_raw = tex_path
img.file_format = "PNG"
img.save()

px_amber = build_palette(
    skin_col=(0.86, 0.69, 0.57),
    rash_main=(0.90, 0.58, 0.15),
    rash_side=(0.56, 0.32, 0.07),
    trim_col=(0.07, 0.08, 0.11),
    shorts_col=(0.10, 0.12, 0.16),
    cuff_col=(0.78, 0.49, 0.14),
    hair_col=(0.14, 0.10, 0.08),
)
img_amber = bpy.data.images.new("bjj_nogi_amber", width=TEX_RES, height=TEX_RES, alpha=False)
img_amber.pixels.foreach_set(px_amber.ravel())
img_amber.filepath_raw = "/Users/kamalalyouzbashi/.gemini/antigravity/scratch/bjj3d/apps/web/public/models/bjj_nogi_amber.png"
img_amber.file_format = "PNG"
img_amber.save()

mat = bpy.data.materials.new("bjj_athlete_mat")
mat.use_nodes = True
nt = mat.node_tree
bsdf = nt.nodes.get("Principled BSDF")
bsdf.inputs["Roughness"].default_value = 0.62
bsdf.inputs["Metallic"].default_value = 0.02
tex_node = nt.nodes.new("ShaderNodeTexImage")
tex_node.image = img
nt.links.new(tex_node.outputs["Color"], bsdf.inputs["Base Color"])
mesh.materials.append(mat)
for poly in mesh.polygons:
    poly.material_index = 0

# Smooth shading across the entire watertight body (no hard dark seams!)
bpy.ops.object.select_all(action="DESELECT")
human_obj.select_set(True)
bpy.context.view_layer.objects.active = human_obj
bpy.ops.object.shade_smooth()
if hasattr(mesh, "normals_split_custom_set"):
    pass

# Remove any other unused objects
for obj in list(bpy.data.objects):
    if obj not in (human_obj, rig):
        bpy.data.objects.remove(obj, do_unlink=True)

bpy.ops.export_scene.gltf(
    filepath=OUT_GLB,
    export_format="GLB",
    use_selection=False,
    export_yup=True,
    export_skins=True,
    export_morph=False,
    export_animations=False,
    export_materials="EXPORT",
    export_texcoords=True,
    export_normals=True,
    export_image_format="AUTO",
)
print(f"EXPORTED CLEAN GLB: {OUT_GLB} ({os.path.getsize(OUT_GLB) // 1024} KB)")
