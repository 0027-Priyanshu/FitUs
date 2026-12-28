"""
FitUs Original Realistic Anatomical 3D Exercise Character Generator (Blender 5.3.1 / bpy)
Phase 12.8 redesign: cohesive sculpted athletic male fitness instructor (~1.78 m),
~25,000-35,000 triangles with continuous anatomical musculature:
  - Pectoral plates with sternal separation & lower crease
  - Sculpted six-pack rectus abdominis, linea alba & obliques
  - Clavicles, neck SCM muscles, jawline, brow, nose & facial contours
  - Trapezius, latissimus dorsi V-taper, spinal furrow & erector spinae
  - Deltoid caps (anterior/lateral/posterior contour), biceps, triceps & tapered forearms
  - Sculpted glutes, quadriceps (rectus femoris, vastus lateralis & medialis), kneecap,
    hamstrings, gastrocnemius calves & Achilles tendon
  - Shaped hands & arched feet

Preserves:
  - 21-bone humanoid armature
  - 14 PBR materials ('neutral' + 13 exact FitUs muscle identifiers)
  - 3 exact skeletal animation Actions:
      * standard-push-up
      * jumping-jack
      * walking-lunge

Usage:
  /Applications/Blender.app/Contents/MacOS/Blender --background --python tools/blender/generate_fitus_character.py
  Optional env var FITUS_OUTPUT_GLB to write to a candidate path before promoting.
"""

import math
import os
import sys
import bpy
import bmesh
from mathutils import Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)
from generate_fitus_animations import build_all_animations
REPO_ROOT = os.path.abspath(os.path.join(SCRIPT_DIR, "..", ".."))
OUTPUT_GLB = os.environ.get(
    "FITUS_OUTPUT_GLB",
    os.path.join(REPO_ROOT, "frontend", "public", "models", "fitus-athlete.glb"),
)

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


def ease_in_out_cubic(t: float) -> float:
    t = max(0.0, min(1.0, t))
    return 4.0 * t * t * t if t < 0.5 else 1.0 - pow(-2.0 * t + 2.0, 3.0) / 2.0


def push_up_phase(t: float) -> float:
    """
    ACE Standard Push-Up phase distribution (0=top plank, 1=bottom chest near floor):
    - 0.00-0.10 (10%): Starting high plank
    - 0.10-0.40 (30%): Controlled lowering
    - 0.40-0.50 (10%): Bottom transition
    - 0.50-0.85 (35%): Controlled upward push
    - 0.85-1.00 (15%): Stable top position
    """
    if t < 0.10:
        return 0.0
    if t < 0.40:
        return ease_in_out_cubic((t - 0.10) / 0.30)
    if t < 0.50:
        return 1.0
    if t < 0.85:
        return 1.0 - ease_in_out_cubic((t - 0.50) / 0.35)
    return 0.0


def make_material(name: str):
    """
    Reference-faithful anatomical atlas material:
    White/ivory/light-cool-grey inactive surface multiplied by COLOR_0
    silky directional muscle-fiber striations & fascia/tendon separation shading.
    """
    mat = bpy.data.materials.new(name=name)
    nt = mat.node_tree
    if nt is None:
        mat.use_nodes = True
        nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    if bsdf:
        base = (0.86, 0.88, 0.91, 1.0) if name == "neutral" else (0.93, 0.95, 0.96, 1.0)
        bsdf.inputs["Base Color"].default_value = base
        bsdf.inputs["Roughness"].default_value = 0.54 if name == "neutral" else 0.46
        bsdf.inputs["Metallic"].default_value = 0.03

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


def paint_anatomical_atlas_vertex_colors(obj):
    """
    Synthesizes realistic grayscale anatomical muscle-fiber striations,
    tendon/fascia darkening, and ivory joint transitions into vertex color 'Col' (COLOR_0).
    Because glTF exports COLOR_0 natively and Three.js multiplies material.color * COLOR_0,
    EVERY muscle highlight (ivory, neon lime, yellow-lime) preserves full fiber detail!
    """
    mesh = obj.data
    if "Col" in mesh.color_attributes:
        mesh.color_attributes.remove(mesh.color_attributes["Col"])
    col_attr = mesh.color_attributes.new(name="Col", type="BYTE_COLOR", domain="CORNER")

    # Precompute per-vertex luminance (0.28 dark groove -> 1.00 ivory highlight)
    vert_val = [0.92] * len(mesh.vertices)
    for idx, v in enumerate(mesh.vertices):
        x, y, z = v.co.x, v.co.y, v.co.z
        ax = abs(x)
        front = smoothstep(0.02, -0.04, y)
        back = smoothstep(-0.02, 0.04, y)

        # Base ivory anatomical value
        val = 0.94

        # Directional muscle-fiber striations (high-frequency organic waves along real fiber direction)
        fiber = 0.0
        groove = 0.0

        # Head / neck / hands / feet (neutral subtle anatomical shading)
        if z >= 1.48:
            val = 0.88
            # Neck SCM cords & subtle facial shading
            if z < 1.58:
                scm_x = 0.016 + max(0.0, z - 1.49) * 0.48
                groove += 0.30 * front * gauss2(ax, z, scm_x - 0.014, 1.535, 0.008, 0.036)
                groove += 0.24 * front * gauss2(x, z, 0.0, 1.525, 0.011, 0.030)
            else:
                # Subtle eye-socket / jawline / brow / hair crown shading
                eye = gauss2(x, z, 0.028, 1.679, 0.013, 0.009) + gauss2(x, z, -0.028, 1.679, 0.013, 0.009)
                hair = smoothstep(1.705, 1.755, z) * smoothstep(-0.04, 0.03, y)
                jaw_shadow = gauss2(ax, z, 0.048, 1.608, 0.028, 0.010) * front
                groove += 0.28 * eye * front + 0.50 * hair + 0.18 * jaw_shadow
        elif z <= 0.09 or (ax > 0.34 and z < 0.86):
            # Hands & feet (ivory with subtle darker bone/tendon shading)
            val = 0.86
            groove += 0.14 * (0.5 + 0.5 * math.sin(ax * 260.0))
        elif ax > 0.195 and 0.86 <= z < 1.46:
            # --- ARMS: deltoids, biceps, triceps, forearms ---
            if z >= 1.32:
                # Fanning deltoid fibers + anterior/lateral/posterior separation
                ang = math.atan2(y, ax - 0.18)
                fiber = 0.09 * math.sin(ang * 16.0 + (z - 1.37) * 6.0)
                groove += 0.34 * gauss(z, 1.300, 0.010) * smoothstep(0.21, 0.25, ax)  # insertion V-notch
                groove += 0.24 * gauss(z, 1.365, 0.038) * front * gauss(ax, 0.205, 0.011)
                groove += 0.22 * gauss(z, 1.365, 0.038) * back * gauss(ax, 0.210, 0.012)
            elif z >= 1.09:
                # Longitudinal biceps & triceps fibers + lateral groove
                fiber = 0.10 * math.sin((ax - 0.26) * 180.0 + y * 95.0)
                groove += 0.36 * gauss(z, 1.225, 0.056) * gauss(y, 0.006, 0.009)  # biceps/triceps sep
                groove += 0.26 * gauss(z, 1.120, 0.012)  # elbow crease
            else:
                # Forearm flexors/extensors striations
                fiber = 0.09 * math.sin((ax - 0.35) * 200.0 + y * 110.0)
                groove += 0.20 * gauss(z, 0.995, 0.052) * gauss(y, -0.005, 0.009)
                groove += 0.22 * gauss(z, 0.875, 0.010)  # wrist fascia band
        elif z >= 0.93:
            # --- TORSO ---
            if front > 0.0:
                if z >= 1.255:
                    # Pectoralis major: fanning horizontal-diagonal muscle fibers
                    fan = math.atan2(z - 1.345, max(0.02, ax - 0.02))
                    fiber = 0.11 * math.sin(fan * 18.0 + (z - 1.33) * 12.0)
                    # Deep sternal cleft, lower pec shelf, deltopectoral groove
                    groove += 0.48 * gauss2(x, z, 0.0, 1.335, 0.010, 0.072)
                    groove += 0.44 * gauss2(ax, z, 0.095, 1.266, 0.068, 0.0085)
                    deltopec_x = 0.145 + (z - 1.28) * 0.18
                    groove += 0.40 * gauss(ax, deltopec_x, 0.010) * smoothstep(1.26, 1.30, z) * smoothstep(1.45, 1.41, z)
                    groove += 0.24 * gauss2(ax, z, 0.088, 1.438 - 0.05 * ax, 0.056, 0.007)
                elif ax < 0.075:
                    # Rectus abdominis (vertical fibers + crisp 6-pack fascia lines)
                    fiber = 0.11 * math.sin(ax * 320.0)
                    groove += 0.46 * gauss2(x, z, 0.0, 1.135, 0.007, 0.140)  # linea alba
                    groove += 0.36 * gauss2(ax, z, 0.070, 1.125, 0.008, 0.110)  # semilunaris
                    groove += 0.40 * (
                        gauss2(ax, z, 0.036, 1.182, 0.032, 0.0055)
                        + gauss2(ax, z, 0.036, 1.116, 0.032, 0.0055)
                        + gauss2(ax, z, 0.035, 1.050, 0.030, 0.0055)
                    )
                else:
                    # External obliques & serratus diagonal striations
                    fiber = 0.14 * math.sin((z - ax * 0.85) * 240.0)
                    for rz in (1.198, 1.226, 1.254):
                        groove += 0.28 * gauss2(ax, z, 0.126, rz, 0.022, 0.0055)
                    v_cut_z = 0.945 + 0.68 * max(0.0, ax - 0.028)
                    groove += 0.36 * gauss(z, v_cut_z, 0.009) * smoothstep(0.028, 0.058, ax)
            if back > 0.0:
                if z >= 1.28:
                    # Trapezius & upper back diagonal fanning fibers
                    fiber = 0.14 * math.sin((z + ax * 0.65) * 210.0)
                    groove += 0.44 * gauss2(x, z, 0.0, 1.355, 0.010, 0.095)
                    groove += 0.32 * gauss(ax, 0.090 - (z - 1.32) * 0.25, 0.010)
                    groove += 0.28 * gauss2(ax, z, 0.095, 1.305, 0.034, 0.008)
                elif z >= 1.06:
                    # Latissimus dorsi V-taper fanning fibers + spinal furrow
                    fiber = 0.15 * math.sin((z - ax * 1.1) * 220.0)
                    groove += 0.44 * gauss2(x, z, 0.0, 1.175, 0.011, 0.125)
                    groove += 0.28 * gauss2(ax, z, 0.068, 1.155, 0.010, 0.100)
                else:
                    # Lower back fascia / glute top border (clean ivory tendon diamond in back reference!)
                    val = 0.96
                    groove += 0.26 * gauss2(x, z, 0.0, 0.995, 0.010, 0.055)
                    groove += 0.22 * gauss2(ax, z, 0.062, 0.975, 0.048, 0.009)
        elif z >= 0.82:
            # --- GLUTES / PELVIS ---
            if back > 0.0:
                # Gluteus maximus radiating fibers + intergluteal cleft + lower crease
                ang = math.atan2(z - 0.905, max(0.01, ax - 0.03))
                fiber = 0.14 * math.sin(ang * 18.0 + ax * 80.0)
                groove += 0.50 * gauss2(x, z, 0.0, 0.905, 0.010, 0.070)
                groove += 0.38 * gauss2(ax, z, 0.072, 0.850, 0.054, 0.009)
            else:
                val = 0.92
                v_cut_z = 0.945 + 0.68 * max(0.0, ax - 0.028)
                groove += 0.34 * gauss(z, v_cut_z, 0.009)
        elif z >= 0.48:
            # --- THIGHS: quadriceps & hamstrings ---
            lx = ax - 0.103
            if front > 0.0:
                fiber = 0.10 * math.sin(lx * 210.0 + (z - 0.65) * 14.0)
                groove += 0.42 * gauss(z, 0.655, 0.105) * gauss(lx, 0.028, 0.008)  # RF-VL groove
                groove += 0.40 * gauss(z, 0.640, 0.098) * gauss(lx, -0.028, 0.008) # RF-VM groove
            else:
                fiber = 0.10 * math.sin(lx * 200.0)
                groove += 0.42 * gauss(z, 0.645, 0.100) * gauss(lx, 0.0, 0.0085)   # hamstring cleft
        else:
            # --- CALVES / SHINS / ACHILLES ---
            lx = ax - 0.103
            if back > 0.0:
                if z >= 0.22:
                    fiber = 0.10 * math.sin(lx * 210.0)
                    groove += 0.44 * gauss(z, 0.360, 0.052) * gauss(lx, 0.0, 0.0075)  # gastroc cleft
                    groove += 0.28 * gauss(z, 0.265, 0.012)  # soleus border
                else:
                    # Bright ivory Achilles tendon zone
                    val = 0.97
                    groove += 0.20 * gauss(z, 0.165, 0.048) * (gauss(lx, -0.022, 0.007) + gauss(lx, 0.022, 0.007))
            else:
                # Kneecap / patella & shin ivory bone highlights
                if z >= 0.42:
                    val = 0.96
                    groove += 0.24 * gauss(z, 0.445, 0.010) * gauss(lx, 0.0, 0.025)
                else:
                    fiber = 0.11 * math.sin(lx * 300.0)
                    groove += 0.24 * gauss(z, 0.285, 0.100) * gauss(lx, 0.014, 0.007)

        # Stronger sculptural groove/AO contrast (0.20 deep crease -> 0.98 ivory peak)
        lum = max(0.20, min(0.98, val - groove * 1.18 + fiber))
        vert_val[idx] = lum

    # Write per-loop BYTE_COLOR (sRGB neutral greyscale so material.color * COLOR_0 stays pure!)
    for poly in mesh.polygons:
        for loop_idx in poly.loop_indices:
            v_idx = mesh.loops[loop_idx].vertex_index
            c = vert_val[v_idx]
            col_attr.data[loop_idx].color = (c, c, c, 1.0)
    mesh.update()


def interpolate_rings(rings, subdivisions=1):
    """Linearly inserts intermediate rings for denser vertical anatomical resolution."""
    if subdivisions <= 0 or len(rings) < 2:
        return rings
    out = []
    for i in range(len(rings) - 1):
        a = rings[i]
        b = rings[i + 1]
        out.append(a)
        for s in range(1, subdivisions + 1):
            t = s / (subdivisions + 1)
            out.append(tuple(a[k] * (1.0 - t) + b[k] * t for k in range(len(a))))
    out.append(rings[-1])
    return out


def interpolate_limb_points(points, subdivisions=1):
    """Inserts intermediate centerline points along a limb tube."""
    if subdivisions <= 0 or len(points) < 2:
        return points
    out = []
    for i in range(len(points) - 1):
        pa, rxa, rya = points[i]
        pb, rxb, ryb = points[i + 1]
        out.append((pa, rxa, rya))
        for s in range(1, subdivisions + 1):
            t = s / (subdivisions + 1)
            out.append((pa.lerp(pb, t), rxa * (1.0 - t) + rxb * t, rya * (1.0 - t) + ryb * t))
    out.append(points[-1])
    return out


def closest_center_on_polyline(p: Vector, pts) -> Vector:
    best_pt = pts[0][0]
    best_d2 = (p - best_pt).length_squared
    for i in range(len(pts) - 1):
        a = pts[i][0]
        b = pts[i + 1][0]
        ab = b - a
        lsq = ab.length_squared
        t = 0.0 if lsq == 0.0 else max(0.0, min(1.0, (p - a).dot(ab) / lsq))
        c = a + ab * t
        d2 = (p - c).length_squared
        if d2 < best_d2:
            best_d2 = d2
            best_pt = c
    return best_pt


def add_lofted_tube(bm, rings, segs=36, cap_start=True, cap_end=True, deform_fn=None):
    """Creates a dense smooth elliptical tube from list of (cx, cy, cz, rx, ry) rings."""
    vert_rings = []
    for (cx, cy, cz, rx, ry) in rings:
        ring = []
        for i in range(segs):
            a = 2.0 * math.pi * i / segs
            p = Vector((cx + rx * math.cos(a), cy + ry * math.sin(a), cz))
            if deform_fn is not None:
                p = deform_fn(p, a, cz)
            ring.append(bm.verts.new(p))
        vert_rings.append(ring)

    for r in range(len(vert_rings) - 1):
        r0 = vert_rings[r]
        r1 = vert_rings[r + 1]
        for i in range(segs):
            ni = (i + 1) % segs
            bm.faces.new((r0[i], r0[ni], r1[ni], r1[i]))

    if cap_start and vert_rings:
        bm.faces.new(list(reversed(vert_rings[0])))
    if cap_end and vert_rings:
        bm.faces.new(vert_rings[-1])


def add_limb_tube(bm, points, segs=22, deform_fn=None, side_sign=1.0):
    """Lofts a smooth tube along arbitrary 3D axis points: (Vector, rx, ry)."""
    vert_rings = []
    for idx, (pos, rx, ry) in enumerate(points):
        if idx == 0:
            tangent = (points[1][0] - pos).normalized()
        elif idx == len(points) - 1:
            tangent = (pos - points[idx - 1][0]).normalized()
        else:
            tangent = (points[idx + 1][0] - points[idx - 1][0]).normalized()

        ref = Vector((0, 1, 0)) if abs(tangent.y) < 0.9 else Vector((1, 0, 0))
        side = tangent.cross(ref).normalized()
        fwd = side.cross(tangent).normalized()

        ring = []
        for i in range(segs):
            a = 2.0 * math.pi * i / segs
            offset = side * (rx * math.cos(a)) + fwd * (ry * math.sin(a))
            p = pos + offset
            if deform_fn is not None:
                p = deform_fn(p, pos, side_sign)
            ring.append(bm.verts.new(p))
        vert_rings.append(ring)

    for r in range(len(vert_rings) - 1):
        r0 = vert_rings[r]
        r1 = vert_rings[r + 1]
        for i in range(segs):
            ni = (i + 1) % segs
            bm.faces.new((r0[i], r0[ni], r1[ni], r1[i]))

    bm.faces.new(list(reversed(vert_rings[0])))
    bm.faces.new(vert_rings[-1])


def sculpt_torso_head(p: Vector, _a: float, _cz: float) -> Vector:
    """Continuous anatomical sculpting on torso, neck & head (front is -Y)."""
    x, y, z = p.x, p.y, p.z
    ax = abs(x)
    front_mask = smoothstep(0.02, -0.04, y)
    back_mask = smoothstep(-0.02, 0.04, y)

    dx = 0.0
    dy = 0.0
    dz = 0.0

    # --- ANTERIOR TORSO (front is -Y, so forward bulge is dy < 0) ---
    if front_mask > 0.0:
        # Pectoralis major: twin curved plates with sternal gap & lower crease
        pec_lobe = gauss2(ax, z, 0.095, 1.335, 0.062, 0.052)
        pec_inner = gauss2(ax, z, 0.042, 1.320, 0.028, 0.040)
        sternum_groove = gauss2(x, z, 0.0, 1.335, 0.015, 0.062)
        pec_under_crease = gauss2(ax, z, 0.092, 1.268, 0.065, 0.013)
        dy -= front_mask * (0.024 * pec_lobe + 0.008 * pec_inner)
        dy += front_mask * (0.012 * sternum_groove + 0.010 * pec_under_crease)

        # Clavicle ridge (collarbone)
        clavicle = gauss2(ax, z, 0.088, 1.435 - 0.06 * ax, 0.056, 0.010)
        dy -= front_mask * 0.006 * clavicle

        # Rectus abdominis (6-pack columns + tendinous intersections + linea alba)
        abs_band = gauss2(ax, z, 0.040, 1.125, 0.026, 0.110)
        linea_alba = gauss2(x, z, 0.0, 1.135, 0.009, 0.130)
        ab_pack1 = gauss2(ax, z, 0.036, 1.212, 0.024, 0.024)
        ab_pack2 = gauss2(ax, z, 0.036, 1.148, 0.024, 0.024)
        ab_pack3 = gauss2(ax, z, 0.036, 1.084, 0.023, 0.024)
        ab_pack4 = gauss2(ax, z, 0.032, 1.015, 0.022, 0.030)
        ab_cut1 = gauss2(ax, z, 0.038, 1.180, 0.030, 0.007)
        ab_cut2 = gauss2(ax, z, 0.038, 1.116, 0.030, 0.007)
        ab_cut3 = gauss2(ax, z, 0.036, 1.052, 0.028, 0.007)
        semilunaris = gauss2(ax, z, 0.072, 1.125, 0.011, 0.105)
        dy -= front_mask * (0.007 * abs_band + 0.013 * (ab_pack1 + ab_pack2 + ab_pack3) + 0.009 * ab_pack4)
        dy += front_mask * (0.011 * linea_alba + 0.008 * (ab_cut1 + ab_cut2 + ab_cut3) + 0.007 * semilunaris)

        # Obliques & Adonis belt (V-taper framing waist)
        oblique = gauss2(ax, z, 0.115, 1.095, 0.032, 0.068)
        v_cut_z = 0.94 + 0.65 * max(0.0, ax - 0.03)
        v_cut = gauss(z, v_cut_z, 0.013) * smoothstep(0.03, 0.06, ax) * smoothstep(0.16, 0.11, ax)
        dx += (1.0 if x >= 0 else -1.0) * front_mask * 0.009 * oblique
        dy -= front_mask * 0.006 * oblique
        dy += front_mask * 0.007 * v_cut

        # Serratus anterior ripples along side ribs
        for rz in (1.205, 1.235, 1.265):
            serr = gauss2(ax, z, 0.135, rz, 0.020, 0.009)
            dy -= front_mask * 0.004 * serr
            dx += (1.0 if x >= 0 else -1.0) * front_mask * 0.003 * serr

    # --- POSTERIOR TORSO (back is +Y, so rearward bulge is dy > 0) ---
    if back_mask > 0.0:
        # Trapezius diamond (neck down to mid-back)
        traps_upper = gauss2(ax, z, 0.062, 1.445, 0.048, 0.036)
        traps_mid = gauss2(ax, z, 0.048, 1.365, 0.044, 0.056)
        dy += back_mask * (0.017 * traps_upper + 0.015 * traps_mid)
        dz += back_mask * 0.012 * traps_upper

        # Latissimus dorsi (V-taper wings flaring laterally)
        lat_wing = gauss2(ax, z, 0.132, 1.280, 0.045, 0.092)
        dx += (1.0 if x >= 0 else -1.0) * back_mask * 0.017 * lat_wing
        dy += back_mask * 0.016 * lat_wing

        # Scapular / rear upper back definition & spinal erector furrow
        scapula = gauss2(ax, z, 0.092, 1.340, 0.038, 0.048)
        spine_furrow = gauss2(x, z, 0.0, 1.240, 0.014, 0.175)
        erector = gauss2(ax, z, 0.038, 1.125, 0.024, 0.115)
        dy += back_mask * (0.014 * scapula + 0.012 * erector)
        dy -= back_mask * 0.015 * spine_furrow

        # Gluteus maximus (natural rounded mounds + intergluteal cleft + soft fold)
        glute = gauss2(ax, z, 0.076, 0.915, 0.058, 0.064)
        glute_cleft = gauss2(x, z, 0.0, 0.912, 0.013, 0.064)
        glute_fold = gauss2(ax, z, 0.072, 0.855, 0.056, 0.015)
        dy += back_mask * 0.022 * glute
        dy -= back_mask * (0.016 * glute_cleft + 0.009 * glute_fold)

    # --- NECK & HEAD SCULPTING (z: 1.48 - 1.78) ---
    if z >= 1.47:
        # Sternocleidomastoid (SCM) cords on front-side of neck
        scm_x = 0.016 + max(0.0, z - 1.49) * 0.48
        scm = gauss2(ax, z, scm_x, 1.535, 0.013, 0.036)
        dy -= front_mask * 0.005 * scm

        # Realistic head features (front is -Y)
        if front_mask > 0.0:
            # Defined jaw / chin
            chin = gauss2(x, z, 0.0, 1.602, 0.022, 0.017)
            jaw = gauss2(ax, z, 0.052, 1.622, 0.024, 0.018)
            # Cheekbones
            cheek = gauss2(ax, z, 0.044, 1.662, 0.020, 0.015)
            # Brow ridge
            brow = gauss2(ax, z, 0.028, 1.696, 0.026, 0.010)
            # Eye sockets (subtle recess)
            socket = gauss2(ax, z, 0.029, 1.680, 0.015, 0.011)
            # Nose bridge & tip
            nose_bridge = gauss2(x, z, 0.0, 1.674, 0.010, 0.020)
            nose_tip = gauss2(x, z, 0.0, 1.652, 0.011, 0.010)
            # Subtle mouth / lips plane
            lips = gauss2(x, z, 0.0, 1.628, 0.020, 0.008)

            dy -= front_mask * (
                0.018 * chin
                + 0.008 * jaw
                + 0.009 * cheek
                + 0.011 * brow
                + 0.011 * nose_bridge
                + 0.019 * nose_tip
                + 0.005 * lips
            )
            dy += front_mask * 0.009 * socket
            dx += (1.0 if x >= 0 else -1.0) * front_mask * 0.006 * jaw

        # Subtle ear forms on sides of head
        ear = gauss2(ax, z, 0.082, 1.672, 0.014, 0.022) * gauss(y, -0.002, 0.018)
        dx += (1.0 if x >= 0 else -1.0) * 0.011 * ear

        # Occipital curve at back of skull
        occ = gauss2(x, z, 0.0, 1.672, 0.055, 0.044)
        dy += back_mask * 0.012 * occ

    return Vector((x + dx, y + dy, z + dz))


def sculpt_arm(p: Vector, center: Vector, side_sign: float) -> Vector:
    """Continuous sculpting for deltoid cap, biceps, triceps, forearms & hand."""
    rel = p - center
    z = p.z
    front_mask = smoothstep(0.015, -0.035, rel.y)
    back_mask = smoothstep(-0.015, 0.035, rel.y)
    out_dir = side_sign
    outer_mask = smoothstep(-0.01, 0.04, rel.x * out_dir)

    dx = 0.0
    dy = 0.0
    dz = 0.0

    # Deltoid cap (rounded 3-head shoulder curve)
    delt_lat = gauss(z, 1.375, 0.048) * outer_mask
    delt_ant = gauss(z, 1.368, 0.040) * front_mask
    delt_post = gauss(z, 1.368, 0.040) * back_mask
    dx += out_dir * 0.018 * delt_lat
    dy -= 0.011 * delt_ant
    dy += 0.011 * delt_post
    dz += 0.008 * delt_lat

    # Deltoid insertion notch into upper arm
    notch = gauss(z, 1.300, 0.016) * outer_mask
    dx -= out_dir * 0.005 * notch

    # Biceps peak (anterior mid upper arm)
    bicep = gauss(z, 1.225, 0.052) * front_mask
    dy -= 0.014 * bicep

    # Triceps horseshoe (posterior upper arm)
    tricep = gauss(z, 1.235, 0.056) * back_mask
    dy += 0.015 * tricep
    dx += out_dir * 0.005 * tricep

    # Forearm brachioradialis taper
    forearm_belly = gauss(z, 1.055, 0.048) * (0.65 * outer_mask + 0.55 * front_mask)
    dx += out_dir * 0.008 * forearm_belly
    dy -= 0.005 * forearm_belly

    # Elbow bony cue
    elbow = gauss(z, 1.120, 0.016) * back_mask
    dy += 0.005 * elbow

    # Sculpt thumb cue & finger ridge separation on hand
    if z < 0.86:
        hand_mask = smoothstep(0.86, 0.79, z)
        dy -= 0.004 * hand_mask * front_mask
        # Subtle finger channel grooves down palm/fingers
        if z < 0.815:
            f_wave = math.sin((rel.y + 0.025) * 180.0)
            dy -= 0.0018 * f_wave * smoothstep(0.815, 0.775, z)

    return Vector((p.x + dx, p.y + dy, p.z + dz))


def sculpt_leg(p: Vector, center: Vector, side_sign: float) -> Vector:
    """Continuous sculpting for quads, kneecap, hamstrings, calves & Achilles."""
    rel = p - center
    z = p.z
    front_mask = smoothstep(0.02, -0.04, rel.y)
    back_mask = smoothstep(-0.02, 0.04, rel.y)
    outer_mask = smoothstep(-0.01, 0.05, rel.x * side_sign)
    inner_mask = smoothstep(0.01, -0.05, rel.x * side_sign)

    dx = 0.0
    dy = 0.0
    dz = 0.0

    # Quadriceps: rectus femoris central ridge, vastus lateralis sweep, vastus medialis teardrop
    rf = gauss(z, 0.675, 0.115) * front_mask * gauss(rel.x, 0.0, 0.032)
    vl = gauss(z, 0.685, 0.105) * outer_mask
    vm = gauss(z, 0.555, 0.052) * inner_mask * front_mask
    quad_groove = gauss(z, 0.625, 0.095) * front_mask * gauss(rel.x * side_sign, -0.030, 0.012)
    dy -= 0.019 * rf + 0.008 * vm
    dy += 0.006 * quad_groove
    dx += side_sign * 0.017 * vl
    dx -= side_sign * 0.010 * vm

    # Patella (kneecap) subtle crisp plane
    knee = gauss(z, 0.468, 0.026) * front_mask * gauss(rel.x, 0.0, 0.026)
    dy -= 0.008 * knee

    # Hamstrings twin posterior ridge
    ham = gauss(z, 0.655, 0.110) * back_mask
    ham_groove = gauss(z, 0.635, 0.095) * back_mask * gauss(rel.x, 0.0, 0.011)
    dy += 0.018 * ham
    dy -= 0.007 * ham_groove

    # Gastrocnemius diamond twin heads (calves)
    calf_med = gauss(z, 0.355, 0.058) * back_mask * inner_mask
    calf_lat = gauss(z, 0.365, 0.056) * back_mask * outer_mask
    calf_cleft = gauss(z, 0.365, 0.048) * back_mask * gauss(rel.x, 0.0, 0.010)
    dy += 0.021 * (calf_med + calf_lat)
    dy -= 0.009 * calf_cleft
    dx += side_sign * 0.007 * calf_lat
    dx -= side_sign * 0.008 * calf_med

    # Achilles tendon narrowing above heel
    achilles_side = gauss(z, 0.160, 0.050) * back_mask * (outer_mask + inner_mask)
    dx *= 1.0 - 0.001 * achilles_side
    dy -= 0.004 * gauss(z, 0.145, 0.042) * (outer_mask + inner_mask)

    # Foot arch, rounded heel & subtle toe contour
    if z < 0.085 and p.y < -0.02:
        arch = gauss(p.y, -0.085, 0.028) * inner_mask
        dz += 0.006 * arch
        if p.y < -0.135:
            toe_wave = math.sin(rel.x * 230.0)
            dz += 0.0016 * toe_wave * smoothstep(-0.135, -0.17, p.y)

    return Vector((p.x + dx, p.y + dy, p.z + dz))


def classify_muscle(center: Vector) -> str:
    """
    Curved anatomical muscle-group boundaries (replaces flat horizontal cuts)
    preserving all 13 exact FitUs muscle identifiers + 'neutral'.
    """
    x, y, z = center.x, center.y, center.z
    ax = abs(x)

    # Head, neck, hands, feet
    if z >= 1.485 or z <= 0.088:
        return "neutral"
    if ax > 0.345 and z < 0.86:
        return "neutral"

    # Arms (A-pose offset outward from torso)
    if ax > 0.195 and 0.86 <= z < 1.46:
        # Rounded deltoid cap curves down laterally into the V-insertion notch
        delt_bottom = 1.315 - 0.025 * smoothstep(0.20, 0.27, ax)
        if z >= delt_bottom:
            return "shoulders"
        if z >= 1.095:
            return "biceps" if y < 0.004 else "triceps"
        return "forearms"

    # Torso (front is -Y in Blender before +Y-up glTF export)
    if z >= 0.94:
        if y < -0.014:
            # Lower pectoral arch curves smoothly upward toward the armpit
            pec_bottom = 1.258 + 0.038 * smoothstep(0.06, 0.19, ax)
            if z >= pec_bottom:
                return "chest"
            # Tapered rectus abdominis following natural V-taper waist
            abs_half_w = 0.068 + 0.008 * smoothstep(1.00, 1.22, z)
            if ax < abs_half_w:
                return "abs"
            return "obliques"
        else:
            # Trapezius diamond sweeping down the mid-spine
            trap_bottom = 1.225 + 0.72 * ax
            if z >= trap_bottom:
                return "upper-back"
            # Curved latissimus dorsi V-taper down toward lower back fascia
            lat_bottom = 1.055 + 0.055 * smoothstep(0.14, 0.0, ax)
            if z >= lat_bottom:
                return "lats"
            return "glutes"

    # Pelvis / Glutes (rounded iliac crest & lower gluteal fold)
    if z >= 0.832 + 0.02 * smoothstep(0.05, 0.15, ax):
        return "glutes" if y >= -0.018 else "quadriceps"

    # Thighs (quadriceps stop cleanly above rounded patella / kneecap)
    if z >= 0.502:
        return "quadriceps" if y < 0.0 else "hamstrings"
    if z >= 0.445 and y < -0.015:
        return "neutral"  # clean ivory patella / kneecap zone

    # Calves taper into clean ivory Achilles tendon zone above ankle
    if z <= 0.195 and y >= 0.0:
        return "neutral"
    return "calves"


def build_part_object(name: str, bm, sculpt_fn):
    mesh = bpy.data.meshes.new(f"{name}Mesh")
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    for poly in mesh.polygons:
        poly.use_smooth = True

    # Subdivide FIRST so post-subdivision anatomical sculpting stays crisp & sharp
    subsurf = obj.modifiers.new(name="Subsurf", type="SUBSURF")
    subsurf.levels = 1
    subsurf.render_levels = 1
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier=subsurf.name)

    for v in obj.data.vertices:
        v.co = sculpt_fn(v.co)
    obj.data.update()
    return obj


def carve_high_detail_grooves(obj):
    """
    Post-remesh high-resolution anatomical carving pass.
    Runs on the fused watertight mesh (~50k-65k tris) to sharpen muscle separation
    grooves & anatomical planes without double-inflating base silhouettes.
    """
    for v in obj.data.vertices:
        p = v.co
        x, y, z = p.x, p.y, p.z
        ax = abs(x)
        sx = 1.0 if x >= 0.0 else -1.0
        front = smoothstep(0.02, -0.04, y)
        back = smoothstep(-0.02, 0.04, y)

        dx = 0.0
        dy = 0.0
        dz = 0.0

        # --- TORSO ANTERIOR (front is -Y) ---
        if 0.90 <= z <= 1.46 and ax < 0.21 and front > 0.0:
            # Sharp central sternum & lower pectoral shelf crease
            sternum = gauss2(x, z, 0.0, 1.335, 0.011, 0.068)
            pec_crease = gauss2(ax, z, 0.095, 1.268, 0.064, 0.0085)
            pec_mid = gauss2(ax, z, 0.092, 1.345, 0.050, 0.036)
            # Deltopectoral groove (separates chest plate from anterior deltoid)
            deltopec_x = 0.145 + (z - 1.28) * 0.18
            deltopec = gauss(ax, deltopec_x, 0.011) * smoothstep(1.27, 1.31, z) * smoothstep(1.45, 1.41, z)
            # Clavicle highlight ridge & hollow above
            clav = gauss2(ax, z, 0.088, 1.432 - 0.05 * ax, 0.052, 0.007)

            dy -= front * (0.013 * pec_mid + 0.006 * clav)
            dy += front * (0.016 * sternum + 0.016 * pec_crease + 0.012 * deltopec)

            # Six-pack rectus abdominis (crisp intersections + linea alba + semilunaris)
            linea = gauss2(x, z, 0.0, 1.135, 0.007, 0.135)
            semilun = gauss2(ax, z, 0.072, 1.125, 0.009, 0.105)
            ab_cuts = (
                gauss2(ax, z, 0.037, 1.182, 0.030, 0.0055)
                + gauss2(ax, z, 0.037, 1.116, 0.030, 0.0055)
                + gauss2(ax, z, 0.035, 1.050, 0.028, 0.0055)
            )
            ab_bellies = (
                gauss2(ax, z, 0.036, 1.215, 0.022, 0.020)
                + gauss2(ax, z, 0.036, 1.149, 0.022, 0.020)
                + gauss2(ax, z, 0.035, 1.083, 0.021, 0.020)
                + gauss2(ax, z, 0.031, 1.014, 0.020, 0.025)
            )
            v_cut_z = 0.945 + 0.68 * max(0.0, ax - 0.028)
            adonis = gauss(z, v_cut_z, 0.009) * smoothstep(0.028, 0.058, ax) * smoothstep(0.155, 0.105, ax)

            dy -= front * 0.012 * ab_bellies
            dy += front * (0.014 * linea + 0.011 * semilun + 0.012 * ab_cuts + 0.010 * adonis)

            # Serratus digitations along side ribs
            for rz in (1.200, 1.228, 1.256):
                serr = gauss2(ax, z, 0.128, rz, 0.018, 0.006)
                dy -= front * 0.005 * serr
                dx += sx * front * 0.003 * serr

        # --- TORSO POSTERIOR (back is +Y) ---
        if 0.84 <= z <= 1.48 and ax < 0.21 and back > 0.0:
            spine = gauss2(x, z, 0.0, 1.235, 0.011, 0.185)
            erector = gauss2(ax, z, 0.036, 1.135, 0.020, 0.110)
            trap_edge = gauss(ax, 0.088 - (z - 1.32) * 0.25, 0.010) * smoothstep(1.24, 1.30, z) * smoothstep(1.48, 1.44, z)
            scap_groove = gauss2(ax, z, 0.095, 1.305, 0.032, 0.008)
            glute_cleft = gauss2(x, z, 0.0, 0.910, 0.010, 0.068)
            glute_fold = gauss2(ax, z, 0.072, 0.854, 0.052, 0.009)
            dy += back * 0.012 * erector
            dy -= back * (0.019 * spine + 0.009 * trap_edge + 0.009 * scap_groove + 0.017 * glute_cleft + 0.011 * glute_fold)

        # --- ARMS (shoulders, biceps/triceps lateral groove, forearm ridges) ---
        if 0.86 <= z <= 1.44 and ax >= 0.18:
            # Deltoid insertion V-notch
            delt_v = gauss(z, 1.300, 0.010) * smoothstep(0.22, 0.26, ax)
            dx -= sx * 0.007 * delt_v
            # Anterior vs lateral deltoid separation line
            delt_ant_sep = gauss(z, 1.365, 0.036) * front * gauss(ax, 0.205, 0.012)
            dy += 0.006 * delt_ant_sep
            # Lateral biceps/triceps groove
            arm_lat_groove = gauss(z, 1.225, 0.048) * gauss(y, 0.006, 0.009)
            dx -= sx * 0.007 * arm_lat_groove
            # Biceps peak sharpen
            bicep = gauss(z, 1.225, 0.040) * front
            tricep = gauss(z, 1.235, 0.044) * back
            dy -= 0.007 * bicep
            dy += 0.008 * tricep

        # --- LEGS (quad grooves, VMO, patella, hamstrings, calf cleft) ---
        if 0.12 <= z <= 0.86:
            # Center X of nearest leg (~0.103)
            lx = ax - 0.103
            # Quad separations: rectus femoris flanked by vastus lateralis & medialis
            rf_out = gauss(z, 0.655, 0.100) * front * gauss(lx, 0.028, 0.0085)
            rf_in = gauss(z, 0.640, 0.095) * front * gauss(lx, -0.028, 0.0085)
            rf_peak = gauss(z, 0.665, 0.095) * front * gauss(lx, 0.0, 0.020)
            vmo_peak = gauss(z, 0.548, 0.040) * front * gauss(lx, -0.032, 0.018)
            patella = gauss(z, 0.468, 0.020) * front * gauss(lx, 0.0, 0.020)
            pat_tendon = gauss(z, 0.428, 0.022) * front * gauss(lx, 0.0, 0.012)
            dy -= 0.009 * rf_peak + 0.006 * vmo_peak + 0.006 * patella + 0.003 * pat_tendon
            dy += 0.009 * (rf_out + rf_in)

            # Hamstring central furrow
            ham_groove = gauss(z, 0.645, 0.095) * back * gauss(lx, 0.0, 0.0085)
            dy -= 0.009 * ham_groove

            # Gastrocnemius twin-head diamond cleft
            calf_cleft = gauss(z, 0.360, 0.048) * back * gauss(lx, 0.0, 0.008)
            calf_med = gauss(z, 0.352, 0.042) * back * gauss(lx, -0.026, 0.018)
            calf_lat = gauss(z, 0.365, 0.042) * back * gauss(lx, 0.026, 0.018)
            dy -= 0.012 * calf_cleft
            dy += 0.009 * (calf_med + calf_lat)

        # --- HEAD / FACE crisp refinement (z: 1.59 - 1.74) ---
        if 1.58 <= z <= 1.74 and front > 0.0:
            eye_l = gauss2(x, z, 0.028, 1.679, 0.012, 0.008)
            eye_r = gauss2(x, z, -0.028, 1.679, 0.012, 0.008)
            nose = gauss2(x, z, 0.0, 1.656, 0.008, 0.016)
            brow = gauss2(ax, z, 0.028, 1.696, 0.022, 0.006)
            mouth_line = gauss2(x, z, 0.0, 1.624, 0.018, 0.0035)
            dy += front * (0.0065 * (eye_l + eye_r) + 0.004 * mouth_line)
            dy -= front * (0.0075 * nose + 0.0055 * brow)

        v.co = Vector((x + dx, y + dy, z + dz))
    obj.data.update()


def build_character_mesh():
    parts = []

    # High-resolution torso + neck + head (height ~1.78m, facing -Y in Blender -> +Z in glTF)
    torso_rings = interpolate_rings([
        (0.0,  0.000, 0.835, 0.148, 0.100),  # Lower pelvis
        (0.0,  0.004, 0.885, 0.165, 0.114),  # Mid glutes
        (0.0,  0.002, 0.935, 0.162, 0.112),  # Upper glutes / hip
        (0.0,  0.000, 0.995, 0.146, 0.098),  # Iliac crest / Adonis belt
        (0.0, -0.006, 1.065, 0.136, 0.093),  # Lower waist / abs
        (0.0, -0.009, 1.135, 0.140, 0.096),  # Mid abs / obliques
        (0.0, -0.011, 1.205, 0.156, 0.106),  # Lower ribcage / serratus
        (0.0, -0.016, 1.270, 0.180, 0.118),  # Lower pec / mid lats
        (0.0, -0.020, 1.335, 0.198, 0.125),  # Mid chest / lat flare
        (0.0, -0.014, 1.395, 0.205, 0.118),  # Upper chest / upper back
        (0.0, -0.004, 1.445, 0.172, 0.100),  # Clavicles / traps slope
        (0.0,  0.000, 1.486, 0.098, 0.078),  # Base of neck / traps merge
        (0.0,  0.000, 1.522, 0.066, 0.066),  # Lower neck
        (0.0, -0.002, 1.568, 0.058, 0.060),  # Upper neck
        (0.0, -0.008, 1.602, 0.062, 0.075),  # Chin / jaw base
        (0.0, -0.012, 1.638, 0.076, 0.088),  # Mid jaw / cheeks
        (0.0, -0.011, 1.682, 0.082, 0.096),  # Eyes / brow
        (0.0, -0.005, 1.728, 0.078, 0.092),  # Forehead
        (0.0,  0.000, 1.762, 0.058, 0.068),  # Upper cranium
        (0.0,  0.000, 1.782, 0.022, 0.026),  # Crown
    ], subdivisions=1)
    bm_torso = bmesh.new()
    add_lofted_tube(bm_torso, torso_rings, segs=34)
    parts.append(build_part_object("TorsoHead", bm_torso, lambda p: sculpt_torso_head(p, 0.0, p.z)))

    # Arms (athletic A-pose anchored cleanly inside shoulder girdle)
    for tag, side in (("L", 1.0), ("R", -1.0)):
        arm_pts = [
            (Vector((side * 0.155, 0.000, 1.402)), 0.060, 0.062),  # Shoulder anchor
            (Vector((side * 0.215, 0.002, 1.375)), 0.069, 0.070),  # Deltoid cap
            (Vector((side * 0.252, 0.005, 1.300)), 0.055, 0.058),  # Deltoid insertion
            (Vector((side * 0.278, 0.008, 1.225)), 0.053, 0.057),  # Biceps/triceps peak
            (Vector((side * 0.302, 0.010, 1.150)), 0.044, 0.047),  # Lower upper arm
            (Vector((side * 0.315, 0.012, 1.115)), 0.041, 0.043),  # Elbow
            (Vector((side * 0.338, -0.002, 1.050)), 0.043, 0.042), # Forearm belly
            (Vector((side * 0.360, -0.012, 0.965)), 0.036, 0.034), # Mid forearm
            (Vector((side * 0.380, -0.020, 0.875)), 0.028, 0.025), # Wrist
            (Vector((side * 0.388, -0.022, 0.825)), 0.035, 0.020), # Palm
            (Vector((side * 0.392, -0.023, 0.772)), 0.031, 0.016), # Fingers taper
        ]
        bm_arm = bmesh.new()
        add_limb_tube(bm_arm, interpolate_limb_points(arm_pts, subdivisions=1), segs=18)
        parts.append(
            build_part_object(
                f"Arm_{tag}",
                bm_arm,
                lambda p, pts=arm_pts, s=side: sculpt_arm(p, closest_center_on_polyline(p, pts), s),
            )
        )

    # Legs (athletic stance anchored cleanly inside pelvis)
    for tag, side in (("L", 1.0), ("R", -1.0)):
        leg_pts = [
            (Vector((side * 0.092, 0.000, 0.900)), 0.090, 0.094), # Hip anchor
            (Vector((side * 0.098, 0.000, 0.790)), 0.088, 0.092), # Upper quad/ham
            (Vector((side * 0.102, -0.002, 0.680)), 0.084, 0.088),# Quad/ham peak
            (Vector((side * 0.103, 0.000, 0.560)), 0.068, 0.070), # Lower thigh / VMO
            (Vector((side * 0.104, 0.008, 0.468)), 0.053, 0.056), # Knee / patella
            (Vector((side * 0.104, 0.016, 0.380)), 0.058, 0.062), # Upper calf
            (Vector((side * 0.104, 0.018, 0.320)), 0.056, 0.059), # Mid calf taper
            (Vector((side * 0.104, 0.014, 0.220)), 0.043, 0.046), # Lower calf / Achilles
            (Vector((side * 0.104, 0.010, 0.115)), 0.038, 0.042), # Ankle
            (Vector((side * 0.104, 0.004, 0.068)), 0.042, 0.052), # Lower ankle / heel transition
            (Vector((side * 0.104, -0.018, 0.038)), 0.044, 0.044),# Heel / arch
            (Vector((side * 0.104, -0.088, 0.030)), 0.045, 0.032),# Midfoot arch
            (Vector((side * 0.104, -0.148, 0.022)), 0.047, 0.024),# Forefoot ball
            (Vector((side * 0.104, -0.178, 0.018)), 0.040, 0.017),# Toe box
        ]
        bm_leg = bmesh.new()
        add_limb_tube(bm_leg, interpolate_limb_points(leg_pts, subdivisions=1), segs=20)
        parts.append(
            build_part_object(
                f"Leg_{tag}",
                bm_leg,
                lambda p, pts=leg_pts, s=side: sculpt_leg(p, closest_center_on_polyline(p, pts), s),
            )
        )

    # Join subtle thumb volumes fused cleanly inside palms before remesh
    for tag, side in (("L", 1.0), ("R", -1.0)):
        bm_thumb = bmesh.new()
        thumb_pts = [
            (Vector((side * 0.376, -0.032, 0.848)), 0.014, 0.013),
            (Vector((side * 0.368, -0.052, 0.822)), 0.011, 0.011),
            (Vector((side * 0.366, -0.064, 0.798)), 0.009, 0.009),
        ]
        add_limb_tube(bm_thumb, thumb_pts, segs=10)
        parts.append(build_part_object(f"Thumb_{tag}", bm_thumb, lambda p: p))

    # Join all sculpted anatomical parts into one base volume, then Voxel Remesh
    bpy.ops.object.select_all(action="DESELECT")
    for part in parts:
        part.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()

    obj = bpy.context.view_layer.objects.active
    obj.name = "FitUsAthlete"
    obj.data.name = "FitUsAthleteMesh"

    # High-res watertight fusion (keeps hands/thumbs, feet, facial features & muscle contours crisp)
    remesh = obj.modifiers.new(name="Remesh", type="REMESH")
    remesh.mode = "VOXEL"
    remesh.voxel_size = 0.0080
    remesh.use_smooth_shade = True
    bpy.ops.object.modifier_apply(modifier=remesh.name)

    # Minimal corrective smooth removes voxel stair-stepping while keeping sharp muscles
    smooth = obj.modifiers.new(name="Smooth", type="SMOOTH")
    smooth.factor = 0.28
    smooth.iterations = 2
    bpy.ops.object.modifier_apply(modifier=smooth.name)

    # Cap cleanly around ~82k triangles for crisp studio realism on Apple Silicon 8GB
    current_tris = sum(max(0, len(p.vertices) - 2) for p in obj.data.polygons)
    if current_tris > 88000:
        dec = obj.modifiers.new(name="Decimate", type="DECIMATE")
        dec.ratio = 82000.0 / float(current_tris)
        bpy.ops.object.modifier_apply(modifier=dec.name)

    # High-resolution post-remesh anatomical carving pass for crisp individual muscle separation
    carve_high_detail_grooves(obj)

    # Synthesize multiplicative anatomical muscle-fiber striations & fascia map (COLOR_0)
    paint_anatomical_atlas_vertex_colors(obj)

    mesh = obj.data
    for poly in mesh.polygons:
        poly.use_smooth = True

    # Recalculate outward normals cleanly
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode="OBJECT")

    # Attach all 14 named PBR materials
    mat_index = {}
    for idx, name in enumerate(MUSCLE_NAMES):
        mat = make_material(name)
        mesh.materials.append(mat)
        mat_index[name] = idx

    for poly in mesh.polygons:
        m_name = classify_muscle(poly.center)
        poly.material_index = mat_index[m_name]

    return obj


def create_armature():
    """Preserves exact 21-bone FitUs humanoid armature hierarchy."""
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
    add_bone("hips",  (0.0, 0.0, 0.88), (0.0, 0.0, 1.02))
    add_bone("spine", (0.0, 0.0, 1.02), (0.0, 0.0, 1.24), "hips", True)
    add_bone("chest", (0.0, 0.0, 1.24), (0.0, 0.0, 1.48), "spine", True)
    add_bone("neck",  (0.0, 0.0, 1.48), (0.0, 0.0, 1.59), "chest", True)
    add_bone("head",  (0.0, 0.0, 1.59), (0.0, 0.0, 1.78), "neck", True)

    # Arms (4 each = 8)
    for tag, s in (("L", 1.0), ("R", -1.0)):
        add_bone(f"clavicle_{tag}",  (s * 0.04, 0.0, 1.42), (s * 0.20, 0.0, 1.40), "chest", False)
        add_bone(f"upper_arm_{tag}", (s * 0.20, 0.0, 1.40), (s * 0.31, 0.01, 1.12), f"clavicle_{tag}", True)
        add_bone(f"forearm_{tag}",   (s * 0.31, 0.01, 1.12), (s * 0.38, -0.02, 0.87), f"upper_arm_{tag}", True)
        add_bone(f"hand_{tag}",      (s * 0.38, -0.02, 0.87), (s * 0.39, -0.02, 0.77), f"forearm_{tag}", True)

    # Legs (4 each = 8)
    for tag, s in (("L", 1.0), ("R", -1.0)):
        add_bone(f"thigh_{tag}", (s * 0.10, 0.0, 0.88), (s * 0.104, 0.01, 0.46), "hips", False)
        add_bone(f"shin_{tag}",  (s * 0.104, 0.01, 0.46), (s * 0.104, 0.01, 0.08), f"thigh_{tag}", True)
        add_bone(f"foot_{tag}",  (s * 0.104, 0.01, 0.08), (s * 0.104, -0.10, 0.03), f"shin_{tag}", True)
        add_bone(f"toe_{tag}",   (s * 0.104, -0.10, 0.03), (s * 0.104, -0.16, 0.03), f"foot_{tag}", True)

    bpy.ops.object.mode_set(mode="OBJECT")
    return arm_obj


def point_to_segment_dist(p: Vector, a: Vector, b: Vector) -> float:
    ab = b - a
    len_sq = ab.length_squared
    if len_sq == 0.0:
        return (p - a).length
    t = max(0.0, min(1.0, (p - a).dot(ab) / len_sq))
    proj = a + ab * t
    return (p - proj).length


def assign_procedural_weights(mesh_obj, arm_obj):
    bones = arm_obj.data.bones
    groups = {b.name: mesh_obj.vertex_groups.new(name=b.name) for b in bones}

    for v in mesh_obj.data.vertices:
        p = v.co
        dists = []
        for b in bones:
            d = point_to_segment_dist(p, b.head_local, b.tail_local)
            # Smooth anatomical isolation (no hard cutoff steps that create creases!)
            is_arm_bone = "clavicle" in b.name or "arm" in b.name or "hand" in b.name
            is_leg_bone = "thigh" in b.name or "shin" in b.name or "foot" in b.name or "toe" in b.name
            if is_arm_bone:
                # Gently push arm weights off torso/hips/thighs
                d += 1.6 * smoothstep(0.24, 0.14, abs(p.x)) * smoothstep(1.36, 1.18, p.z)
                d += 0.5 * smoothstep(0.20, 0.13, abs(p.x))
            if is_leg_bone:
                d += 1.6 * smoothstep(0.92, 1.08, p.z)
                d += 1.4 * smoothstep(0.20, 0.28, abs(p.x))
            if b.name in ("spine", "chest", "hips"):
                d += 1.2 * smoothstep(0.18, 0.28, abs(p.x))
            # Smooth left/right separation
            if b.name.endswith("_L"):
                d += 0.8 * smoothstep(0.02, -0.05, p.x)
            if b.name.endswith("_R"):
                d += 0.8 * smoothstep(-0.02, 0.05, p.x)
            dists.append((d, b.name))

        dists.sort(key=lambda x: x[0])
        # Smooth 3-bone blend for natural joint deformation
        top = dists[:3]
        raw_w = [1.0 / max(0.0001, d * d + 0.0008) for d, _ in top]
        total = sum(raw_w)
        for (_, bname), w in zip(top, raw_w):
            nw = w / total
            if nw >= 0.06:
                groups[bname].add([v.index], nw, "REPLACE")

    mesh_obj.parent = arm_obj
    mod = mesh_obj.modifiers.new(name="Armature", type="ARMATURE")
    mod.object = arm_obj


def reset_pose(arm_obj):
    for pb in arm_obj.pose.bones:
        pb.rotation_mode = "XYZ"
        pb.rotation_euler = (0.0, 0.0, 0.0)
        pb.location = (0.0, 0.0, 0.0)


def key_all(arm_obj, frame: int):
    for pb in arm_obj.pose.bones:
        pb.keyframe_insert(data_path="rotation_euler", frame=frame)
        if pb.name == "hips":
            pb.keyframe_insert(data_path="location", frame=frame)


def ground_pose_to_floor(arm_obj, contact_bones, floor_z=0.0):
    """
    Pins the lowest world-space contact joint tail/head cleanly onto floor_z (0.0)
    so planted feet & toes never float or sink beneath the studio floor plane.
    """
    bpy.context.view_layer.update()
    mw = arm_obj.matrix_world
    min_z = None
    for bname in contact_bones:
        pb = arm_obj.pose.bones.get(bname)
        if pb is None:
            continue
        for pt in (mw @ pb.head, mw @ pb.tail):
            if min_z is None or pt.z < min_z:
                min_z = pt.z
    if min_z is not None:
        # Transform exact world-Z offset into hips bone local space (independent of bone roll!)
        hips_pb = arm_obj.pose.bones["hips"]
        world_delta = Vector((0.0, 0.0, floor_z - min_z))
        local_delta = hips_pb.bone.matrix_local.to_3x3().inverted() @ world_delta
        hips_pb.location += local_delta


def build_action(arm_obj, name: str, total_frames: int, pose_fn, ground_fn=None):
    action = bpy.data.actions.new(name=name)
    arm_obj.animation_data_create()
    arm_obj.animation_data.action = action

    for f in range(1, total_frames + 1):
        t = (f - 1) / max(1, total_frames - 1)
        reset_pose(arm_obj)
        pose_fn(arm_obj.pose.bones, t)
        if ground_fn is not None:
            ground_fn(arm_obj, t)
        key_all(arm_obj, f)

    track = arm_obj.animation_data.nla_tracks.new()
    track.name = name
    track.strips.new(name, 1, action)
    arm_obj.animation_data.action = None
    return action


def pose_standard_push_up(pb, t: float):
    """
    Biomechanically grounded push-up:
    - Rigid straight plank from head to heels (no sagging/piking)
    - Upper arms straight down at top, angling back ~45° at bottom
    - Forearms stay near-vertical supporting body weight (no limp/inverted wrists!)
    - Smooth deceleration at bottom & brief top/bottom dwell
    """
    phase = push_up_phase(t)
    plank_deg = 74.0 + 10.0 * phase
    pb["hips"].rotation_euler = (math.radians(plank_deg), 0.0, 0.0)
    pb["hips"].location = (0.0, -0.08 - 0.10 * phase, -0.46 - 0.19 * phase)
    pb["neck"].rotation_euler = (math.radians(-18.0 + 4.0 * phase), 0.0, 0.0)

    pb["clavicle_L"].rotation_euler = (0.0, 0.0, math.radians(-5.0 * phase))
    pb["clavicle_R"].rotation_euler = (0.0, 0.0, math.radians(5.0 * phase))
    # Upper arm: straight down at top (~-82°), angled cleanly back (~-34°) at bottom
    pb["upper_arm_L"].rotation_euler = (
        math.radians(-82.0 + 48.0 * phase),
        0.0,
        math.radians(-14.0 - 18.0 * phase),
    )
    pb["upper_arm_R"].rotation_euler = (
        math.radians(-82.0 + 48.0 * phase),
        0.0,
        math.radians(14.0 + 18.0 * phase),
    )
    # Forearm bends forward to remain perpendicular to floor over planted palms
    pb["forearm_L"].rotation_euler = (math.radians(4.0 - 52.0 * phase), 0.0, math.radians(6.0 * phase))
    pb["forearm_R"].rotation_euler = (math.radians(4.0 - 52.0 * phase), 0.0, math.radians(-6.0 * phase))
    # Keep palms angled forward/flat relative to forearm
    pb["hand_L"].rotation_euler = (math.radians(-58.0 + 10.0 * phase), 0.0, 0.0)
    pb["hand_R"].rotation_euler = (math.radians(-58.0 + 10.0 * phase), 0.0, 0.0)
    # Flex toes so balls of feet anchor cleanly on floor
    pb["foot_L"].rotation_euler = (math.radians(-42.0), 0.0, 0.0)
    pb["foot_R"].rotation_euler = (math.radians(-42.0), 0.0, 0.0)


def pose_jumping_jack(pb, t: float):
    """
    NASM Jumping Jack phase distribution:
    - 0.00-0.10 (10%): Starting standing position
    - 0.10-0.35 (25%): Outward jump (coordinated arms overhead & feet wide)
    - 0.35-0.45 (10%): Open overhead position (soft knee landing absorption)
    - 0.45-0.70 (25%): Inward return jump
    - 0.70-0.85 (15%): Soft landing & knee recovery
    - 0.85-1.00 (15%): Upright repeat transition
    """
    if t < 0.10:
        open_p = 0.0
        knee_bend = 0.0
        air_z = 0.0
    elif t < 0.35:
        u = (t - 0.10) / 0.25
        open_p = ease_in_out_cubic(u)
        knee_bend = 0.15 * math.sin(math.pi * u)
        air_z = 0.11 * math.sin(math.pi * u)
    elif t < 0.45:
        open_p = 1.0
        knee_bend = 0.35  # soft athletic knee absorption in wide landing stance
        air_z = 0.0
    elif t < 0.70:
        u = (t - 0.45) / 0.25
        open_p = 1.0 - ease_in_out_cubic(u)
        knee_bend = 0.15 * math.sin(math.pi * u)
        air_z = 0.10 * math.sin(math.pi * u)
    elif t < 0.85:
        u = (t - 0.70) / 0.15
        open_p = 0.0
        knee_bend = 0.45 * math.sin(math.pi * u)  # soft landing & recovery
        air_z = 0.0
    else:
        open_p = 0.0
        knee_bend = 0.0
        air_z = 0.0

    # Translate vertically in hips bone local space (independent of bone roll!)
    hips_local = pb["hips"].bone.matrix_local.to_3x3().inverted() @ Vector((0.0, 0.0, air_z))
    pb["hips"].location = hips_local
    pb["spine"].rotation_euler = (math.radians(4.0 * knee_bend), 0.0, 0.0)
    # Coordinated lateral arm raise overhead with natural soft elbow bend
    pb["upper_arm_L"].rotation_euler = (0.0, 0.0, math.radians(-148.0 * open_p))
    pb["upper_arm_R"].rotation_euler = (0.0, 0.0, math.radians(148.0 * open_p))
    pb["forearm_L"].rotation_euler = (math.radians(-10.0 * open_p), 0.0, math.radians(-14.0 * open_p))
    pb["forearm_R"].rotation_euler = (math.radians(-10.0 * open_p), 0.0, math.radians(14.0 * open_p))
    # Simultaneous leg abduction beyond shoulder width with soft knees
    pb["thigh_L"].rotation_euler = (math.radians(-14.0 * knee_bend), 0.0, math.radians(-24.0 * open_p))
    pb["thigh_R"].rotation_euler = (math.radians(-14.0 * knee_bend), 0.0, math.radians(24.0 * open_p))
    pb["shin_L"].rotation_euler = (math.radians(28.0 * knee_bend), 0.0, 0.0)
    pb["shin_R"].rotation_euler = (math.radians(28.0 * knee_bend), 0.0, 0.0)
    pb["foot_L"].rotation_euler = (math.radians(-14.0 * knee_bend), 0.0, math.radians(10.0 * open_p))
    pb["foot_R"].rotation_euler = (math.radians(-14.0 * knee_bend), 0.0, math.radians(-10.0 * open_p))


def pose_walking_lunge(pb, t: float):
    """
    Rogue Fitness & Mayo Clinic Walking Lunge (TWO alternating FORWARD steps!):
    - Genuine forward travel in world -Y (Blender forward) -> 0.56 m per step, 1.12 m total
    - Step 1 (0.00-0.50): Left foot steps forward, plants flat, lowers to ~90°/90°, pushes through
    - Step 2 (0.50-1.00): Right foot steps forward, plants flat, lowers to ~90°/90°, pushes through
    - Front foot stays flat, rear heel lifts naturally on flexed toes, upright braced torso
    """
    stride_len = 0.56
    if t < 0.5:
        u = t * 2.0
        lead_tag, rear_tag = "L", "R"
        arm_sign = 1.0
        base_fwd = 0.0
    else:
        u = (t - 0.5) * 2.0
        lead_tag, rear_tag = "R", "L"
        arm_sign = -1.0
        base_fwd = stride_len

    # Forward weight shift progresses smoothly through the stride
    step_fwd = base_fwd + stride_len * ease_in_out_cubic(u)

    # Lowering depth: step out -> lower to 90/90 -> brief bottom stability -> push up & step through
    if u < 0.12:
        phase = 0.0
    elif u < 0.44:
        phase = ease_in_out_cubic((u - 0.12) / 0.32)
    elif u < 0.56:
        phase = 1.0
    elif u < 0.88:
        phase = 1.0 - ease_in_out_cubic((u - 0.56) / 0.32)
    else:
        phase = 0.0

    # Apply genuine world forward travel (-Y) and vertical drop (-Z) into hips local space
    world_offset = Vector((0.0, -step_fwd, -0.30 * phase))
    pb["hips"].location = pb["hips"].bone.matrix_local.to_3x3().inverted() @ world_offset
    pb["spine"].rotation_euler = (math.radians(6.0 * phase), 0.0, 0.0)
    # Lead leg steps forward ~90° hip/knee, foot counter-rotates to stay FLAT on floor
    pb[f"thigh_{lead_tag}"].rotation_euler = (math.radians(-78.0 * phase), 0.0, 0.0)
    pb[f"shin_{lead_tag}"].rotation_euler = (math.radians(82.0 * phase), 0.0, 0.0)
    pb[f"foot_{lead_tag}"].rotation_euler = (math.radians(-4.0 * phase), 0.0, 0.0)
    # Rear leg trails back & lowers knee toward floor, rear heel lifted on ball of foot
    pb[f"thigh_{rear_tag}"].rotation_euler = (math.radians(28.0 * phase), 0.0, 0.0)
    pb[f"shin_{rear_tag}"].rotation_euler = (math.radians(66.0 * phase), 0.0, 0.0)
    pb[f"foot_{rear_tag}"].rotation_euler = (math.radians(-52.0 * phase), 0.0, 0.0)
    # Natural athletic counter-swing arms with soft elbow bend
    pb["upper_arm_L"].rotation_euler = (math.radians(26.0 * phase * arm_sign), 0.0, math.radians(-6.0))
    pb["upper_arm_R"].rotation_euler = (math.radians(-26.0 * phase * arm_sign), 0.0, math.radians(6.0))
    pb["forearm_L"].rotation_euler = (math.radians(-22.0 * phase), 0.0, 0.0)
    pb["forearm_R"].rotation_euler = (math.radians(-22.0 * phase), 0.0, 0.0)


def main():
    clear_scene()
    mesh_obj = build_character_mesh()
    arm_obj = create_armature()
    assign_procedural_weights(mesh_obj, arm_obj)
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

    verts = len(mesh_obj.data.vertices)
    tris = sum(max(0, len(p.vertices) - 2) for p in mesh_obj.data.polygons)
    bones = len(arm_obj.data.bones)
    size_bytes = os.path.getsize(OUTPUT_GLB)
    actions = [a.name for a in bpy.data.actions]

    print("=== FITUS CHARACTER V2 EXPORT COMPLETE ===")
    print(f"OUTPUT: {OUTPUT_GLB}")
    print(f"VERTICES: {verts}")
    print(f"TRIANGLES: {tris}")
    print(f"BONES: {bones}")
    print(f"MATERIALS: {[m.name for m in mesh_obj.data.materials]}")
    print(f"ACTIONS: {actions}")
    print(f"GLB_BYTES: {size_bytes} ({size_bytes / 1024:.1f} KB)")


if __name__ == "__main__":
    main()
