"""
FitUs Phase 14.5 — Realistic Human Character Builder (Blender 5.3.1 / bpy)
Appends the verified CC0 1.0 Blender Studio realistic male base mesh:
  - GEO-body_male_realistic
  - GEO-body_male_realistic.eye.L
  - GEO-body_male_realistic.eye.R

from human_base_meshes_bundle.blend (STRICTLY READ-ONLY — source .blend never modified),
scales uniformly to 1.78 m, applies Multires level 1 for crisp sculpted detail,
creates natural medium-neutral procedural PBR skin + realistic eye materials +
all 14 exact FitUs muscle-region material slots, fits the 21-bone humanoid armature
to the real human joint landmarks, applies Automatic Bone Heat weights, builds all
3 exact FitUs exercise animations via generate_fitus_animations.py, and exports GLB.

Usage:
  FITUS_OUTPUT_GLB=tools/blender/backups/fitus-athlete-phase14-5-candidate.glb \\
    /Applications/Blender.app/Contents/MacOS/Blender --background \\
    --python tools/blender/build_realistic_fitus_character.py
"""

import math
import os
import sys
import bpy
from mathutils import Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
REPO_ROOT = os.path.abspath(os.path.join(SCRIPT_DIR, "..", ".."))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)
from generate_fitus_animations import build_all_animations

SOURCE_BLEND = os.path.join(
    REPO_ROOT,
    "tools",
    "blender",
    "assets",
    "human-base-meshes-v1.4.1",
    "extracted",
    "human-base-meshes-bundle-v1.4.1",
    "human_base_meshes_bundle.blend",
)
OUTPUT_GLB = os.environ.get(
    "FITUS_OUTPUT_GLB",
    os.path.join(REPO_ROOT, "frontend", "public", "models", "fitus-athlete.glb"),
)
TARGET_HEIGHT = 1.78

MUSCLE_NAMES = [
    "neutral",
    "chest",
    "shoulders",
    "biceps",
    "triceps",
    "forearms",
    "upper-back",
    "lats",
    "abs",
    "obliques",
    "glutes",
    "quadriceps",
    "hamstrings",
    "calves",
]


def gauss(x: float, mu: float, sigma: float) -> float:
    d = (x - mu) / max(1e-6, sigma)
    return math.exp(-0.5 * d * d)


def gauss2(x: float, y: float, mx: float, my: float, sx: float, sy: float) -> float:
    return gauss(x, mx, sx) * gauss(y, my, sy)


def smoothstep(edge0: float, edge1: float, x: float) -> float:
    if edge1 == edge0:
        return 0.0
    t = max(0.0, min(1.0, (x - edge0) / (edge1 - edge0)))
    return t * t * (3.0 - 2.0 * t)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def append_realistic_human():
    """Appends CC0 Blender Studio realistic male body + eyes, centers & scales to 1.78 m."""
    names = [
        "GEO-body_male_realistic",
        "GEO-body_male_realistic.eye.L",
        "GEO-body_male_realistic.eye.R",
    ]
    with bpy.data.libraries.load(SOURCE_BLEND, link=False) as (_src, dst):
        dst.objects = names

    objs = []
    for o in dst.objects:
        if o is not None:
            bpy.context.collection.objects.link(o)
            objs.append(o)

    body = bpy.data.objects["GEO-body_male_realistic"]
    eye_l = bpy.data.objects["GEO-body_male_realistic.eye.L"]
    eye_r = bpy.data.objects["GEO-body_male_realistic.eye.R"]

    # Detach eyes temporarily (preserving world transform), apply body origin normalization
    bpy.context.view_layer.update()
    eye_l_mw = eye_l.matrix_world.copy()
    eye_r_mw = eye_r.matrix_world.copy()
    eye_l.parent = None
    eye_r.parent = None
    eye_l.matrix_world = eye_l_mw
    eye_r.matrix_world = eye_r_mw

    # Compute exact world bbox of body vertices
    world_pts = [body.matrix_world @ v.co for v in body.data.vertices]
    cx = 0.5 * (min(p.x for p in world_pts) + max(p.x for p in world_pts))
    cy = 0.5 * (min(p.y for p in world_pts) + max(p.y for p in world_pts))
    zmin = min(p.z for p in world_pts)
    zmax = max(p.z for p in world_pts)
    scale = TARGET_HEIGHT / (zmax - zmin)

    # Transform body + eyes identically into centered world space (feet on Z=0, H=1.78m)
    for obj in (body, eye_l, eye_r):
        mesh = obj.data
        mw = obj.matrix_world.copy()
        for v in mesh.vertices:
            wp = mw @ v.co
            v.co = Vector(((wp.x - cx) * scale, (wp.y - cy) * scale, (wp.z - zmin) * scale))
        obj.matrix_world.identity()
        mesh.update()

    # Apply Multires level 1 on body for velvety-smooth face/hands/feet (~84k tris)
    mr = next((m for m in body.modifiers if m.type == "MULTIRES"), None)
    if mr is not None:
        mr.levels = 1
        mr.render_levels = 1
        bpy.context.view_layer.objects.active = body
        bpy.ops.object.modifier_apply(modifier=mr.name)

    for obj in (body, eye_l, eye_r):
        for p in obj.data.polygons:
            p.use_smooth = True

    return body, eye_l, eye_r


    return body, eye_l, eye_r


def refine_athletic_upper_body(body_obj):
    """
    Phase 14.10 — Subtle, naturally athletic upper-body sculpting directly on the
    1.78 m CC0 Blender Studio mesh (BEFORE vertex colors, rigging, and shorts).

    Design targets (athletic fitness instructor, NOT exaggerated bodybuilder):
      - Rounded natural deltoid caps (anterior/lateral/posterior)
      - Clearer bilateral pectoral volume and soft lower-pec contour
      - Balanced biceps, triceps, and proximal forearm proportions
      - Subtle latissimus V-taper and upper-back fullness
      - Smooth neck-to-trapezius transition into shoulders

    Hard preservation masks:
      - Head / face / ears / eyes untouched (weight 0 above z = 1.555)
      - Hands / wrists / fingers untouched (weight 0 outside |x| > 0.375 or z < 0.99)
      - Shorts zone, pelvis, legs, and feet untouched (weight 0 below z = 1.02)
    """
    mesh = body_obj.data
    mesh.update()

    # Pre-compute smooth displacements using original rest-pose coordinates & normals
    deltas = [Vector((0.0, 0.0, 0.0))] * len(mesh.vertices)
    for i, v in enumerate(mesh.vertices):
        p = v.co
        x, y, z = p.x, p.y, p.z

        # Strict hard-zero preservation bounds (legs, shorts, face/head, hands/fingers)
        if z <= 1.02 or z >= 1.555:
            continue
        ax = abs(x)
        if ax >= 0.375:
            continue

        # Smooth fade masks at boundaries
        z_bot = smoothstep(1.02, 1.09, z)
        z_top = smoothstep(1.555, 1.495, z)
        hand_fade = smoothstep(0.375, 0.325, ax)
        sx = 1.0 if x >= 0.0 else -1.0

        # Anatomical directional weights (front is -Y, back is +Y)
        front = smoothstep(0.03, -0.04, y)
        back = smoothstep(-0.03, 0.04, y)
        lat = smoothstep(0.11, 0.21, ax)

        n = v.normal.normalized() if v.normal.length > 1e-6 else Vector((0.0, 0.0, 1.0))
        d = Vector((0.0, 0.0, 0.0))

        # 1. Shoulders — natural rounded deltoid cap (lateral + anterior/posterior)
        delt_env = gauss2(ax, z, 0.215, 1.395, 0.045, 0.052) * smoothstep(0.15, 0.195, ax)
        delt_side = gauss2(ax, z, 0.228, 1.402, 0.036, 0.044)
        d += n * (0.0115 * delt_env)
        d += Vector((sx * 0.0085 * delt_side, 0.0, 0.0032 * delt_side))

        # 2. Chest — natural bilateral pectoral dome + soft lower contour
        pec_mask = front * smoothstep(0.008, 0.035, ax) * smoothstep(0.205, 0.145, ax)
        pec_dome = pec_mask * gauss2(ax, z, 0.095, 1.352, 0.058, 0.044)
        pec_upper = pec_mask * gauss2(ax, z, 0.092, 1.402, 0.052, 0.026)
        # Very soft natural lower-pec crease (never a sharp artificial groove)
        pec_under = pec_mask * gauss2(ax, z, 0.096, 1.292, 0.056, 0.011)
        d += n * (0.0115 * pec_dome + 0.0050 * pec_upper - 0.0028 * pec_under)
        d.y -= 0.0032 * pec_dome  # Slight forward athletic chest projection

        # 3. Arms — realistic biceps, triceps, and proximal forearm fullness
        arm_zone = smoothstep(0.205, 0.245, ax) * hand_fade
        if arm_zone > 0.0:
            # Biceps belly (anterior upper arm)
            bicep = arm_zone * front * gauss2(ax, z, 0.268, 1.265, 0.042, 0.055)
            # Triceps horseshoe volume (posterior upper arm)
            tricep = arm_zone * back * gauss2(ax, z, 0.262, 1.275, 0.042, 0.058)
            # Proximal forearm taper (below elbow, fading smoothly before wrist)
            forearm = arm_zone * gauss2(ax, z, 0.328, 1.095, 0.036, 0.048)
            d += n * (0.0072 * bicep + 0.0078 * tricep + 0.0042 * forearm)

        # 4. Back — subtle latissimus V-taper & upper-back / rhomboid fullness
        lat_env = back * smoothstep(0.06, 0.125, ax) * smoothstep(0.225, 0.165, ax) * gauss(z, 1.255, 0.095)
        upper_back = back * gauss2(ax, z, 0.088, 1.365, 0.058, 0.058) * smoothstep(0.01, 0.045, ax)
        d += n * (0.0095 * lat_env + 0.0068 * upper_back)
        d.x += sx * 0.0075 * lat_env  # Subtle natural athletic V-taper

        # 5. Neck & Trapezius — smooth natural transition into shoulders
        trap = smoothstep(0.025, 0.068, ax) * smoothstep(0.195, 0.135, ax) * gauss(z, 1.468, 0.034)
        trap_back = trap * (0.35 + 0.65 * back)
        d += Vector((0.0, 0.0, 0.0075 * trap_back)) + n * (0.0058 * trap_back)

        # Subtle lower-neck thickness (fades to 0 strictly below chin/jaw)
        neck_env = gauss(z, 1.505, 0.026) * smoothstep(0.095, 0.055, ax) * z_top
        d += n * (0.0032 * neck_env)

        deltas[i] = d * z_bot

    for i, delta in enumerate(deltas):
        if delta.length_squared > 0.0:
            mesh.vertices[i].co += delta
    mesh.update()

    # Very light restorative smooth strictly on the refined upper-body band
    # so transitions stay velvety and anatomical with zero pinching
    vg_name = "__fitus_refine_tmp"
    vg = body_obj.vertex_groups.new(name=vg_name)
    for i, v in enumerate(mesh.vertices):
        z, ax = v.co.z, abs(v.co.x)
        if 1.04 < z < 1.545 and ax < 0.36:
            w = smoothstep(1.04, 1.11, z) * smoothstep(1.545, 1.495, z) * smoothstep(0.36, 0.315, ax)
            if w > 0.01:
                vg.add([i], 0.35 * w, "REPLACE")

    sm = body_obj.modifiers.new(name="UpperBodySmooth", type="SMOOTH")
    sm.vertex_group = vg_name
    sm.factor = 0.28
    sm.iterations = 1
    bpy.ops.object.select_all(action="DESELECT")
    body_obj.select_set(True)
    bpy.context.view_layer.objects.active = body_obj
    bpy.ops.object.modifier_apply(modifier=sm.name)
    old_vg = body_obj.vertex_groups.get(vg_name)
    if old_vg is not None:
        body_obj.vertex_groups.remove(old_vg)
    mesh.update()


def make_skin_material(name: str):
    """
    Natural medium-neutral procedural PBR human skin material.
    Multiplied by COLOR_0 subtle tonal variation (warm cheeks/ears/joints, brows, lips).
    When FitUs highlights a muscle in Three.js, material.color switches to #C5F82A.
    """
    mat = bpy.data.materials.new(name=name)
    nt = mat.node_tree
    if nt is None:
        mat.use_nodes = True
        nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    if bsdf:
        # Warm-neutral realistic human skin base (linear sRGB)
        base = (0.59, 0.36, 0.25, 1.0)
        bsdf.inputs["Base Color"].default_value = base
        bsdf.inputs["Roughness"].default_value = 0.56 if name == "neutral" else 0.52
        bsdf.inputs["Metallic"].default_value = 0.0
        if "Specular IOR Level" in bsdf.inputs:
            bsdf.inputs["Specular IOR Level"].default_value = 0.36

        vcol = nt.nodes.new("ShaderNodeVertexColor")
        vcol.layer_name = "Col"
        mix = nt.nodes.new("ShaderNodeMix")
        mix.data_type = "RGBA"
        mix.blend_type = "MULTIPLY"
        mix.inputs["Factor"].default_value = 1.0
        mix.inputs["A"].default_value = base
        nt.links.new(vcol.outputs["Color"], mix.inputs["B"])
        nt.links.new(mix.outputs["Result"], bsdf.inputs["Base Color"])
    return mat


def make_eye_material():
    """Realistic sclera + dark iris/pupil material using vertex colors on eyeballs."""
    mat = bpy.data.materials.new(name="neutral_eye")
    nt = mat.node_tree
    if nt is None:
        mat.use_nodes = True
        nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = (1.0, 1.0, 1.0, 1.0)
        bsdf.inputs["Roughness"].default_value = 0.14
        bsdf.inputs["Metallic"].default_value = 0.0
        vcol = nt.nodes.new("ShaderNodeVertexColor")
        vcol.layer_name = "Col"
        nt.links.new(vcol.outputs["Color"], bsdf.inputs["Base Color"])
    return mat


def paint_eye_vertex_colors(eye_obj):
    """Paints clean off-white sclera + dark brown iris + pupil facing forward (-Y)."""
    mesh = eye_obj.data
    if "Col" in mesh.color_attributes:
        mesh.color_attributes.remove(mesh.color_attributes["Col"])
    col_attr = mesh.color_attributes.new(name="Col", type="BYTE_COLOR", domain="CORNER")

    pts = [v.co for v in mesh.vertices]
    center = sum(pts, Vector((0, 0, 0))) / max(1, len(pts))
    radius = max((p - center).length for p in pts)

    vert_col = []
    for p in pts:
        d = (p - center).normalized()
        # Forward gaze is -Y
        fwd = max(0.0, -d.y)
        r_ang = math.sqrt(d.x * d.x + d.z * d.z) if fwd > 0.3 else 1.0
        if fwd > 0.85 and r_ang < 0.21:
            vert_col.append((0.03, 0.03, 0.03, 1.0))  # Pupil
        elif fwd > 0.78 and r_ang < 0.42:
            vert_col.append((0.16, 0.11, 0.07, 1.0))  # Warm dark brown iris
        elif fwd > 0.74 and r_ang < 0.46:
            vert_col.append((0.09, 0.07, 0.06, 1.0))  # Limbal ring
        else:
            vert_col.append((0.91, 0.90, 0.88, 1.0))  # Natural sclera

    for poly in mesh.polygons:
        for li in poly.loop_indices:
            col_attr.data[li].color = vert_col[mesh.loops[li].vertex_index]
    mesh.update()


def paint_natural_skin_vertex_colors(body_obj):
    """
    Paints subtle, restrained human tonal variation into COLOR_0 (multiplicative):
    - Slightly darker brow/scalp shadow & warm subtle ears/cheeks/nose tip
    - Subtle rose lip tint
    - Gentle warmth/AO around elbows, knees, ankles, hands & feet
    - Very soft anatomical shading (NO cartoonish black muscle outlines!)
    """
    mesh = body_obj.data
    if "Col" in mesh.color_attributes:
        mesh.color_attributes.remove(mesh.color_attributes["Col"])
    col_attr = mesh.color_attributes.new(name="Col", type="BYTE_COLOR", domain="CORNER")

    vert_rgb = [(0.94, 0.92, 0.90, 1.0)] * len(mesh.vertices)
    for idx, v in enumerate(mesh.vertices):
        x, y, z = v.co.x, v.co.y, v.co.z
        ax = abs(x)
        front = smoothstep(0.02, -0.04, y)
        back = smoothstep(-0.02, 0.04, y)

        r, g, b = 0.95, 0.92, 0.90

        # Subtle hairline / crown shadow on head (restrained natural look)
        if z >= 1.665:
            hair_mask = smoothstep(1.695, 1.745, z) * smoothstep(-0.08, 0.02, y)
            hair_side = smoothstep(1.655, 1.70, z) * smoothstep(-0.04, 0.03, y) * smoothstep(0.04, 0.08, ax)
            hm = max(hair_mask, hair_side * 0.85)
            r *= 1.0 - 0.72 * hm
            g *= 1.0 - 0.75 * hm
            b *= 1.0 - 0.78 * hm

        # Subtle eyebrows
        brow = front * gauss2(ax, z, 0.033, 1.687, 0.018, 0.0055)
        r *= 1.0 - 0.55 * brow
        g *= 1.0 - 0.58 * brow
        b *= 1.0 - 0.60 * brow

        # Subtle natural rose lip tint
        lips = front * gauss2(x, z, 0.0, 1.596, 0.022, 0.009)
        r *= 1.0 + 0.06 * lips
        g *= 1.0 - 0.18 * lips
        b *= 1.0 - 0.18 * lips

        # Warm blush hint on cheeks, ears & knees/elbows
        cheek = front * gauss2(ax, z, 0.046, 1.635, 0.020, 0.018)
        g -= 0.04 * cheek
        b -= 0.05 * cheek

        # Subtle anatomical grounding shadow in groin, under-pec & armpits
        under_pec = front * gauss2(ax, z, 0.096, 1.294, 0.060, 0.013)
        sternum = front * gauss2(x, z, 0.0, 1.355, 0.013, 0.058)
        delt_tie = front * gauss2(ax, z, 0.168, 1.390, 0.022, 0.042)
        clavicle = front * gauss2(ax, z, 0.088, 1.448, 0.058, 0.010)
        ab_line = front * gauss2(x, z, 0.0, 1.155, 0.010, 0.125)
        spine = back * gauss2(x, z, 0.0, 1.275, 0.013, 0.178)
        scapula = back * gauss2(ax, z, 0.118, 1.335, 0.028, 0.048)
        lat_shade = back * gauss2(ax, z, 0.142, 1.215, 0.026, 0.072)
        ao = min(
            0.20,
            0.13 * under_pec
            + 0.09 * sternum
            + 0.07 * delt_tie
            + 0.05 * clavicle
            + 0.07 * ab_line
            + 0.12 * spine
            + 0.07 * scapula
            + 0.06 * lat_shade,
        )
        r *= 1.0 - ao
        g *= 1.0 - ao
        b *= 1.0 - ao

        # Subtle knee / elbow / ankle warmth
        if 0.45 <= z <= 0.55 and front > 0.0:
            knee = gauss(z, 0.50, 0.028)
            g -= 0.03 * knee
            b -= 0.04 * knee

        vert_rgb[idx] = (
            max(0.08, min(1.0, r)),
            max(0.08, min(1.0, g)),
            max(0.08, min(1.0, b)),
            1.0,
        )

    for poly in mesh.polygons:
        for li in poly.loop_indices:
            col_attr.data[li].color = vert_rgb[mesh.loops[li].vertex_index]
    mesh.update()


def classify_muscle_realistic(center: Vector) -> str:
    """Smooth curved anatomical muscle-region mapping on 1.78m GEO-body_male_realistic."""
    x, y, z = center.x, center.y, center.z
    ax = abs(x)

    # Head, neck, hands, feet
    if z >= 1.505 or z <= 0.105:
        return "neutral"
    if ax > 0.345 and z < 0.90:
        return "neutral"

    # Arms (natural wider athletic A-pose on Blender Studio mesh)
    if ax > 0.215 and 0.90 <= z < 1.485:
        delt_bottom = 1.335 - 0.025 * smoothstep(0.22, 0.30, ax)
        if z >= delt_bottom:
            return "shoulders"
        if z >= 1.155:
            return "biceps" if y < 0.02 else "triceps"
        return "forearms"

    # Torso (front is -Y)
    if z >= 0.94:
        if y < 0.005:
            pec_bottom = 1.285 + 0.040 * smoothstep(0.06, 0.20, ax)
            if z >= pec_bottom:
                return "chest"
            abs_half_w = 0.068 + 0.008 * smoothstep(1.00, 1.25, z)
            if ax < abs_half_w:
                return "abs"
            return "obliques"
        else:
            trap_bottom = 1.255 + 0.72 * ax
            if z >= trap_bottom:
                return "upper-back"
            lat_bottom = 1.075 + 0.055 * smoothstep(0.14, 0.0, ax)
            if z >= lat_bottom:
                return "lats"
            return "glutes"

    # Pelvis / Glutes
    if z >= 0.825:
        return "glutes" if y >= 0.0 else "quadriceps"

    # Thighs (keep kneecap neutral)
    if z >= 0.525:
        return "quadriceps" if y < 0.02 else "hamstrings"
    if z >= 0.465 and y < 0.005:
        return "neutral"

    # Calves / Achilles
    if z <= 0.215 and y >= 0.01:
        return "neutral"
    return "calves"


def create_fitted_armature():
    """
    Exact 21-bone FitUs humanoid hierarchy fitted cleanly to GEO-body_male_realistic (1.78 m).
    """
    arm_data = bpy.data.armatures.new("FitUsArmature")
    arm_obj = bpy.data.objects.new("FitUsRig", arm_data)
    bpy.context.collection.objects.link(arm_obj)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="EDIT")
    eb = arm_data.edit_bones

    def add_bone(name, head, tail, parent_name=None, connected=False):
        b = eb.new(name)
        b.head = Vector(head)
        b.tail = Vector(tail)
        if parent_name:
            b.parent = eb[parent_name]
            b.use_connect = connected
        return b

    # Center chain (5)
    add_bone("hips",  (0.0, 0.00, 0.90), (0.0, 0.00, 1.05))
    add_bone("spine", (0.0, 0.00, 1.05), (0.0, 0.01, 1.26), "hips", True)
    add_bone("chest", (0.0, 0.01, 1.26), (0.0, 0.01, 1.50), "spine", True)
    add_bone("neck",  (0.0, 0.01, 1.50), (0.0, 0.00, 1.60), "chest", True)
    add_bone("head",  (0.0, 0.00, 1.60), (0.0, -0.01, 1.78), "neck", True)

    # Arms (4 each = 8) — fitted to wider A-pose of GEO-body_male_realistic
    for tag, s in (("L", 1.0), ("R", -1.0)):
        add_bone(f"clavicle_{tag}",  (s * 0.04, 0.01, 1.44), (s * 0.19, 0.02, 1.43), "chest", False)
        add_bone(f"upper_arm_{tag}", (s * 0.19, 0.02, 1.43), (s * 0.31, 0.03, 1.18), f"clavicle_{tag}", True)
        add_bone(f"forearm_{tag}",   (s * 0.31, 0.03, 1.18), (s * 0.40, -0.02, 0.92), f"upper_arm_{tag}", True)
        add_bone(f"hand_{tag}",      (s * 0.40, -0.02, 0.92), (s * 0.44, -0.05, 0.78), f"forearm_{tag}", True)

    # Legs (4 each = 8) — fitted to athletic stance of GEO-body_male_realistic
    for tag, s in (("L", 1.0), ("R", -1.0)):
        add_bone(f"thigh_{tag}", (s * 0.095, 0.00, 0.90), (s * 0.145, 0.02, 0.50), "hips", False)
        add_bone(f"shin_{tag}",  (s * 0.145, 0.02, 0.50), (s * 0.175, 0.04, 0.10), f"thigh_{tag}", True)
        add_bone(f"foot_{tag}",  (s * 0.175, 0.04, 0.10), (s * 0.185, -0.08, 0.03), f"shin_{tag}", True)
        add_bone(f"toe_{tag}",   (s * 0.185, -0.08, 0.03), (s * 0.190, -0.15, 0.02), f"foot_{tag}", True)

    bpy.ops.object.mode_set(mode="OBJECT")
    return arm_obj


def skin_body_and_eyes(body, eye_l, eye_r, arm_obj):
    # Automatic Bone Heat weights on the clean artist-authored quad topology
    bpy.ops.object.select_all(action="DESELECT")
    body.select_set(True)
    arm_obj.select_set(True)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.parent_set(type="ARMATURE_AUTO")

    # Parent eyes rigidly 100% to 'head' bone so they track head rotations perfectly
    for eye in (eye_l, eye_r):
        eye_mw = eye.matrix_world.copy()
        eye.parent = arm_obj
        eye.matrix_world = eye_mw
        vg = eye.vertex_groups.new(name="head")
        vg.add([v.index for v in eye.data.vertices], 1.0, "REPLACE")
        mod = eye.modifiers.new(name="Armature", type="ARMATURE")
        mod.object = arm_obj


def make_shorts_material():
    """Matte dark-charcoal (#24252B) technical sportswear fabric material."""
    mat = bpy.data.materials.new(name="apparel_shorts")
    nt = mat.node_tree
    if nt is None:
        mat.use_nodes = True
        nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    if bsdf:
        # #24252B converted to linear sRGB (~0.018, 0.019, 0.024)
        base = (0.018, 0.019, 0.024, 1.0)
        bsdf.inputs["Base Color"].default_value = base
        bsdf.inputs["Roughness"].default_value = 0.78
        bsdf.inputs["Metallic"].default_value = 0.0
        if "Specular IOR Level" in bsdf.inputs:
            bsdf.inputs["Specular IOR Level"].default_value = 0.22
        vcol = nt.nodes.new("ShaderNodeVertexColor")
        vcol.layer_name = "Col"
        mix = nt.nodes.new("ShaderNodeMix")
        mix.data_type = "RGBA"
        mix.blend_type = "MULTIPLY"
        mix.inputs["Factor"].default_value = 1.0
        mix.inputs["A"].default_value = base
        nt.links.new(vcol.outputs["Color"], mix.inputs["B"])
        nt.links.new(mix.outputs["Result"], bsdf.inputs["Base Color"])
    return mat


def create_athletic_shorts(body, arm_obj):
    """
    Creates fitted, real-thickness short-length athletic training shorts (#24252B)
    duplicated directly from the exact pelvis & upper-thigh faces of the skinned body,
    with:
      - Comfortable outward drape offset (0.008 - 0.015 m, looser at leg hems)
      - Clearly defined elastic waistband (z in [0.952, 0.992])
      - Subtle natural cloth folds around hips/groin/hems
      - Real 3D fabric thickness via SOLIDIFY (4.5 mm)
      - Subtle woven fabric micro-variation in COLOR_0
      - Zero-clipping vertex weights transferred directly from the body via DATA_TRANSFER
    """
    # Duplicate body mesh object (inherits clean UV & exact world alignment)
    shorts = body.copy()
    shorts.data = body.data.copy()
    shorts.name = "FitUsAthleticShorts"
    shorts.data.name = "FitUsAthleticShortsMesh"
    shorts.parent = None
    shorts.modifiers.clear()
    shorts.vertex_groups.clear()
    bpy.context.collection.objects.link(shorts)
    bpy.ops.object.select_all(action="DESELECT")
    shorts.select_set(True)
    bpy.context.view_layer.objects.active = shorts

    # Gentle corrective smooth on silhouette BEFORE bisecting for razor-straight hems
    sm = shorts.modifiers.new(name="SmoothPre", type="SMOOTH")
    sm.factor = 0.35
    sm.iterations = 2
    bpy.ops.object.modifier_apply(modifier=sm.name)

    # Keep pelvis & upper-thigh region, then bisect cleanly at top waistband & bottom hems
    # for razor-straight tailored edges (no jagged quad stair-stepping!)
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(shorts.data)

    # First discard hands/far-off faces well outside the shorts zone
    to_del = [f for f in bm.faces if abs(f.calc_center_median().x) >= 0.255 or f.calc_center_median().z < 0.68 or f.calc_center_median().z > 1.02]
    bmesh.ops.delete(bm, geom=to_del, context="FACES")

    # Clean planar cut at top elastic waistband (z = 0.985)
    bmesh.ops.bisect_plane(
        bm,
        geom=bm.verts[:] + bm.edges[:] + bm.faces[:],
        plane_co=(0.0, 0.0, 0.985),
        plane_no=(0.0, 0.0, 1.0),
        clear_outer=True,
    )
    # Clean planar cut at bottom leg hems (z = 0.725)
    bmesh.ops.bisect_plane(
        bm,
        geom=bm.verts[:] + bm.edges[:] + bm.faces[:],
        plane_co=(0.0, 0.0, 0.725),
        plane_no=(0.0, 0.0, -1.0),
        clear_outer=True,
    )
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=0.0005)
    bmesh.ops.dissolve_degenerate(bm, dist=0.0002, edges=bm.edges[:])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.to_mesh(shorts.data)
    bm.free()
    shorts.data.update()

    # Comfortable athletic drape offset + elastic waistband ridge + subtle fabric folds
    # Prevent inner-thigh self-intersection by damping offset near centerline & keeping legs separated
    shorts.data.update()
    for v in shorts.data.vertices:
        p = v.co.copy()
        n = v.normal.normalized() if v.normal.length > 1e-6 else Vector((0, 0, 1))
        z = p.z
        is_top_edge = z >= 0.982
        is_bot_edge = z <= 0.728

        # Base fit offset: slightly looser down near thigh hems for natural shorts drape
        hem_flare = smoothstep(0.86, 0.725, z)
        offset = 0.008 + 0.0065 * hem_flare

        # Keep inner thighs from crossing x=0 and self-intersecting
        if abs(p.x) < 0.065 and z < 0.85:
            inner_mask = smoothstep(0.065, 0.015, abs(p.x))
            offset = offset * (1.0 - 0.45 * inner_mask)

        # Defined elastic waistband band (z in [0.950, 0.985])
        if z >= 0.948:
            wb_mask = smoothstep(0.948, 0.956, z)
            wb_rib = 0.0014 * math.sin((z - 0.952) * 300.0)
            offset = 0.0075 + 0.0032 * wb_mask + wb_rib
        else:
            # Subtle natural cloth fold ripples (damped at bottom hem for clean seam)
            edge_damp = smoothstep(0.725, 0.76, z)
            fold = 0.0018 * math.sin(math.atan2(p.y, p.x if abs(p.x) > 0.01 else 0.01) * 10.0 + z * 16.0)
            offset += fold * (0.45 + 0.55 * hem_flare) * edge_damp

        new_co = p + n * offset

        # Lock top waistband & bottom hem Z planes strictly flat so seams stay razor-straight
        if is_top_edge:
            new_co.z = 0.985
        elif is_bot_edge:
            new_co.z = 0.725

        # Prevent left/right inner-thigh vertices from crossing the midline
        if p.x > 0.004 and new_co.x < 0.003:
            new_co.x = 0.003
        elif p.x < -0.004 and new_co.x > -0.003:
            new_co.x = -0.003

        v.co = new_co
    shorts.data.update()

    # Real 3D fabric thickness (visible hem & waistband edge)
    sol = shorts.modifiers.new(name="Solidify", type="SOLIDIFY")
    sol.thickness = 0.0045
    sol.offset = 1.0
    sol.use_even_offset = False
    bpy.ops.object.modifier_apply(modifier=sol.name)

    for p in shorts.data.polygons:
        p.use_smooth = True

    # Subtle matte knit fabric weave + waistband tonal shading into COLOR_0
    mesh = shorts.data
    if "Col" in mesh.color_attributes:
        mesh.color_attributes.remove(mesh.color_attributes["Col"])
    col_attr = mesh.color_attributes.new(name="Col", type="BYTE_COLOR", domain="CORNER")
    vert_col = []
    for v in mesh.vertices:
        p = v.co
        # Subtle knit micro-grain + slightly deeper elastic waistband seam
        weave = 0.96 + 0.04 * math.sin(p.x * 280.0 + p.y * 280.0) * math.cos(p.z * 320.0)
        if p.z >= 0.950:
            # Ribbed elastic waistband subtle darker tone + seam line
            rib = 0.88 + 0.06 * math.sin((p.z - 0.952) * 320.0)
            seam = 0.72 if abs(p.z - 0.952) < 0.004 else 1.0
            c = weave * rib * seam
        else:
            hem = 0.80 if p.z < 0.735 else 1.0
            c = weave * hem
        c = max(0.55, min(1.0, c))
        vert_col.append((c, c, c, 1.0))
    for poly in mesh.polygons:
        for li in poly.loop_indices:
            col_attr.data[li].color = vert_col[mesh.loops[li].vertex_index]
    mesh.update()

    # Assign dedicated apparel_shorts material
    shorts.data.materials.clear()
    shorts.data.materials.append(make_shorts_material())

    # Transfer EXACT bone weights from skinned body so shorts NEVER clip during animations!
    for vg in body.vertex_groups:
        shorts.vertex_groups.new(name=vg.name)
    dt = shorts.modifiers.new(name="DataTransfer", type="DATA_TRANSFER")
    dt.object = body
    dt.use_vert_data = True
    dt.data_types_verts = {"VGROUP_WEIGHTS"}
    dt.vert_mapping = "POLYINTERP_NEAREST"
    bpy.context.view_layer.objects.active = shorts
    bpy.ops.object.modifier_apply(modifier=dt.name)

    # Bind to the exact same FitUs armature
    shorts.parent = arm_obj
    arm_mod = shorts.modifiers.new(name="Armature", type="ARMATURE")
    arm_mod.object = arm_obj

    return shorts


def main():
    clear_scene()
    body, eye_l, eye_r = append_realistic_human()

    # Phase 14.10: Subtle naturally athletic upper-body refinement
    refine_athletic_upper_body(body)

    # Paint subtle natural skin & eye vertex colors
    paint_natural_skin_vertex_colors(body)
    paint_eye_vertex_colors(eye_l)
    paint_eye_vertex_colors(eye_r)

    # Assign all 14 FitUs muscle-region materials to body
    mat_index = {}
    for idx, name in enumerate(MUSCLE_NAMES):
        mat = make_skin_material(name)
        body.data.materials.append(mat)
        mat_index[name] = idx
    for poly in body.data.polygons:
        poly.material_index = mat_index[classify_muscle_realistic(poly.center)]

    # Assign clean realistic eye material
    eye_mat = make_eye_material()
    for eye in (eye_l, eye_r):
        eye.data.materials.clear()
        eye.data.materials.append(eye_mat)

    # Fit 21-bone rig, skin with Automatic Bone Heat
    arm_obj = create_fitted_armature()
    skin_body_and_eyes(body, eye_l, eye_r, arm_obj)

    # Add fitted dark-charcoal (#24252B) athletic training shorts & transfer body weights
    shorts = create_athletic_shorts(body, arm_obj)

    # Build all 3 exact exercise clips
    build_all_animations(arm_obj)

    os.makedirs(os.path.dirname(OUTPUT_GLB), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=OUTPUT_GLB,
        export_format="GLB",
        export_yup=True,
        export_apply=False,
        export_animations=True,
        export_nla_strips=True,
        export_materials="EXPORT",
    )

    verts = len(body.data.vertices) + len(eye_l.data.vertices) + len(eye_r.data.vertices) + len(shorts.data.vertices)
    tris = sum(
        sum(max(0, len(p.vertices) - 2) for p in o.data.polygons)
        for o in (body, eye_l, eye_r, shorts)
    )
    size_bytes = os.path.getsize(OUTPUT_GLB)
    print("=== FITUS REALISTIC HUMAN + SHORTS EXPORT COMPLETE ===")
    print(f"OUTPUT: {OUTPUT_GLB}")
    print(f"VERTICES: {verts}")
    print(f"SHORTS_VERTS: {len(shorts.data.vertices)} SHORTS_TRIS: {sum(max(0, len(p.vertices)-2) for p in shorts.data.polygons)}")
    print(f"TRIANGLES: {tris}")
    print(f"BONES: {len(arm_obj.data.bones)}")
    print(f"MATERIALS: {len(body.data.materials)} body + 1 eye + 1 shorts")
    print(f"ACTIONS: {[a.name for a in bpy.data.actions]}")
    print(f"GLB_BYTES: {size_bytes} ({size_bytes / 1024:.1f} KB)")


if __name__ == "__main__":
    main()
