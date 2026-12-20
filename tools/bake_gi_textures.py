import os
import bpy
import bmesh
import numpy as np
from bl_ext.user_default.mpfb.services.humanservice import HumanService

OUT_DIR = "/Users/kamalalyouzbashi/.gemini/antigravity/scratch/bjj3d/apps/web/public/models"
os.makedirs(OUT_DIR, exist_ok=True)
TEX_RES = 1024

bpy.ops.wm.read_factory_settings(use_empty=True)
human_obj = HumanService.create_human()
rig = HumanService.add_builtin_rig(human_obj, "default")
bpy.context.view_layer.update()

bpy.ops.object.select_all(action="DESELECT")
human_obj.select_set(True)
bpy.context.view_layer.objects.active = human_obj
if human_obj.data.shape_keys:
    bpy.ops.object.shape_key_remove(all=True, apply_mix=True)
for mod in list(human_obj.modifiers):
    if mod.type == "MASK":
        bpy.ops.object.modifier_apply(modifier=mod.name)

bm = bmesh.new()
bm.from_mesh(human_obj.data)
bm.verts.ensure_lookup_table()
visited = set()
components = []
for v in bm.verts:
    if v in visited:
        continue
    stack, comp = [v], []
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
to_delete = [v for comp in components[1:] for v in comp]
if to_delete:
    bmesh.ops.delete(bm, geom=to_delete, context="VERTS")
bm.to_mesh(human_obj.data)
bm.free()
human_obj.data.update()

mesh = human_obj.data
zs = [v.co.z for v in mesh.vertices]
z_min, z_max = min(zs), max(zs)
h = z_max - z_min

def bone_z(bname, fallback):
    b = rig.data.bones.get(bname)
    return (rig.matrix_world @ b.head_local).z if b else fallback

z_hips = bone_z("pelvis.L", 0.51 * h)
z_neck = bone_z("neck01", 0.83 * h)
z_waist = z_hips + 0.08 * h
z_skirt_bot = z_hips - 0.02 * h
z_ankle = 0.095 * h
z_collar = z_neck + 0.012 * h

def smoothstep(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0 + 1e-8), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)

pos_x = np.zeros((TEX_RES, TEX_RES), dtype=np.float32)
pos_y = np.zeros((TEX_RES, TEX_RES), dtype=np.float32)
pos_z = np.zeros((TEX_RES, TEX_RES), dtype=np.float32)
mask = np.zeros((TEX_RES, TEX_RES), dtype=bool)

mesh.calc_loop_triangles()
uv_data = mesh.uv_layers.active.data
verts = mesh.vertices

for tri in mesh.loop_triangles:
    li0, li1, li2 = tri.loops
    vi0, vi1, vi2 = tri.vertices
    u0, v0 = uv_data[li0].uv.x * (TEX_RES - 1), uv_data[li0].uv.y * (TEX_RES - 1)
    u1, v1 = uv_data[li1].uv.x * (TEX_RES - 1), uv_data[li1].uv.y * (TEX_RES - 1)
    u2, v2 = uv_data[li2].uv.x * (TEX_RES - 1), uv_data[li2].uv.y * (TEX_RES - 1)
    x0, x1 = max(0, int(np.floor(min(u0, u1, u2)))), min(TEX_RES - 1, int(np.ceil(max(u0, u1, u2))))
    y0, y1 = max(0, int(np.floor(min(v0, v1, v2)))), min(TEX_RES - 1, int(np.ceil(max(v0, v1, v2))))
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
    mask[y0:y1 + 1, x0:x1 + 1][inside] = True
    pos_x[y0:y1 + 1, x0:x1 + 1][inside] = (w0 * p0.x + w1 * p1.x + w2 * p2.x)[inside]
    pos_y[y0:y1 + 1, x0:x1 + 1][inside] = (w0 * p0.y + w1 * p1.y + w2 * p2.y)[inside]
    pos_z[y0:y1 + 1, x0:x1 + 1][inside] = (w0 * p0.z + w1 * p1.z + w2 * p2.z)[inside]

# 6-pass dilation into UV gutters (zero seam bleeding)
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

# Subtle woven pearl-weave canvas micro-texture
yy, xx = np.mgrid[0:TEX_RES, 0:TEX_RES]
weave = 0.018 * (np.sin(xx * 0.9) * np.sin(yy * 0.9))

def build_gi(skin_col, gi_col, seam_col, lapel_col, belt_col, stripe_col, hair_col):
    zn = (pos_z - z_min) / h
    ax = np.abs(pos_x)
    out = np.zeros((TEX_RES, TEX_RES, 4), dtype=np.float32)
    out[:, :, 3] = 1.0
    out[:, :, 0], out[:, :, 1], out[:, :, 2] = skin_col

    def blend(col, alpha, tex_mod=0.0):
        a = np.clip(alpha, 0.0, 1.0)[:, :, None]
        c = np.array(col, dtype=np.float32)[None, None, :]
        if tex_mod != 0.0:
            c = np.clip(c + weave[:, :, None] * tex_mod, 0.0, 1.0)
        out[:, :, :3] = out[:, :, :3] * (1.0 - a) + c * a

    aa = 0.0038
    # 1. Full Gi pants (ankles to waist) + crisp ankle cuff seam
    in_pants_z = smoothstep(z_ankle - aa, z_ankle + aa, pos_z) * (1.0 - smoothstep(z_waist - aa, z_waist + aa, pos_z))
    in_pants_x = 1.0 - smoothstep(0.24 - aa, 0.24 + aa, ax)
    pants_m = in_pants_z * in_pants_x
    blend(gi_col, pants_m, tex_mod=0.7)
    ankle_trim = pants_m * (1.0 - smoothstep(z_ankle + 0.025 - aa, z_ankle + 0.025 + aa, pos_z))
    blend(seam_col, ankle_trim * 0.85)

    # 2. Long-sleeve Gi jacket (down past wrists slightly short for hands, full torso & skirt)
    in_torso_z = smoothstep(z_skirt_bot - aa, z_skirt_bot + aa, pos_z) * (1.0 - smoothstep(z_collar - aa, z_collar + aa, pos_z))
    # MPFB2 A-pose wrist starts around |x| ~ 0.44
    in_sleeve_x = 1.0 - smoothstep(0.425 - aa, 0.425 + aa, ax)
    gi_m = in_torso_z * in_sleeve_x
    blend(gi_col, gi_m, tex_mod=1.0)

    # Clean cuff trim at wrists
    wcuff_m = gi_m * smoothstep(0.398 - aa, 0.398 + aa, ax)
    blend(seam_col, wcuff_m * 0.9)

    # Bottom jacket hem trim
    jhem_m = gi_m * (1.0 - smoothstep(z_skirt_bot + 0.022 - aa, z_skirt_bot + 0.022 + aa, pos_z))
    blend(seam_col, jhem_m * 0.65)

    # 3. Classic V-shaped front lapel (Revers) opening exposing neck/upper chest skin cleanly!
    is_front = smoothstep(-0.02, 0.02, -pos_y)  # Blender -Y is forward!
    lapel_progress = np.clip((pos_z - (z_waist + 0.03)) / (z_collar - (z_waist + 0.03) + 1e-6), 0.0, 1.0)
    v_width = 0.008 + 0.082 * lapel_progress
    in_v_skin = is_front * (1.0 - smoothstep(v_width - 0.006, v_width + 0.006, ax)) * smoothstep(z_waist + 0.14, z_waist + 0.17, pos_z)
    blend(skin_col, in_v_skin)
    # Crisp lapel border bands framing the V-opening
    lapel_band = is_front * gi_m * smoothstep(v_width - 0.005, v_width + 0.004, ax) * (1.0 - smoothstep(v_width + 0.024, v_width + 0.033, ax)) * smoothstep(z_waist + 0.01, z_waist + 0.03, pos_z)
    blend(lapel_col, lapel_band, tex_mod=0.5)

    # 4. Crisp tied belt around the waist (with small knot accent at front)
    belt_m = smoothstep(z_waist - 0.026 - aa, z_waist - 0.026 + aa, pos_z) * (1.0 - smoothstep(z_waist + 0.022 - aa, z_waist + 0.022 + aa, pos_z)) * (1.0 - smoothstep(0.22 - aa, 0.22 + aa, ax))
    blend(belt_col, belt_m, tex_mod=0.4)
    # Subtle rank bar on front belt tip
    bar_m = belt_m * is_front * smoothstep(0.055 - aa, 0.055 + aa, pos_x) * (1.0 - smoothstep(0.105 - aa, 0.105 + aa, pos_x))
    blend(stripe_col, bar_m)

    # 5. Cropped athletic hair (smooth hairline)
    hair_top = smoothstep(0.946 - 0.0025, 0.946 + 0.0025, zn)
    hair_back = smoothstep(0.896 - 0.003, 0.896 + 0.003, zn) * smoothstep(0.018 - 0.004, 0.018 + 0.004, pos_y - np.maximum(0.0, 0.938 - zn) * 0.42)
    blend(hair_col, np.maximum(hair_top, hair_back))

    return out

# Fighter 0: Classic White Gi + Blue Belt (high contrast against dark arena & blue opponent!)
gi_white = build_gi(
    skin_col=(0.86, 0.69, 0.57),
    gi_col=(0.91, 0.91, 0.89),
    seam_col=(0.74, 0.76, 0.80),
    lapel_col=(0.81, 0.83, 0.86),
    belt_col=(0.11, 0.34, 0.76),
    stripe_col=(0.06, 0.07, 0.09),
    hair_col=(0.14, 0.10, 0.08),
)
img_w = bpy.data.images.new("bjj_gi_white", width=TEX_RES, height=TEX_RES, alpha=False)
img_w.pixels.foreach_set(gi_white.ravel())
img_w.filepath_raw = os.path.join(OUT_DIR, "bjj_gi_white.png")
img_w.file_format = "PNG"
img_w.save()

# Fighter 1: Classic Royal Blue Gi + Black Belt with Red Rank Bar
gi_blue = build_gi(
    skin_col=(0.76, 0.56, 0.43),
    gi_col=(0.11, 0.30, 0.70),
    seam_col=(0.06, 0.18, 0.46),
    lapel_col=(0.08, 0.22, 0.54),
    belt_col=(0.06, 0.07, 0.09),
    stripe_col=(0.76, 0.14, 0.14),
    hair_col=(0.09, 0.07, 0.06),
)
img_b = bpy.data.images.new("bjj_gi_blue", width=TEX_RES, height=TEX_RES, alpha=False)
img_b.pixels.foreach_set(gi_blue.ravel())
img_b.filepath_raw = os.path.join(OUT_DIR, "bjj_gi_blue.png")
img_b.file_format = "PNG"
img_b.save()

print("SAVED GI TEXTURES:", os.path.getsize(os.path.join(OUT_DIR, "bjj_gi_white.png")) // 1024, "KB,",
      os.path.getsize(os.path.join(OUT_DIR, "bjj_gi_blue.png")) // 1024, "KB")
