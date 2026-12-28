"""
FitUs Automated Exercise Animation Module (Blender 5.3.1 / bpy)
Phase 14.0 modular animation generator implementing evidence-based biomechanics:
  - standard-push-up (ACE): 10% plank | 30% lower | 10% hold | 35% press | 15% top
  - jumping-jack (NASM): 10% start | 25% out | 10% open | 25% in | 15% recover | 15% loop
  - walking-lunge (Rogue / Mayo Clinic): genuine forward travel across 2 alternating steps (1.12 m)

Called automatically by generate_fitus_character.py, or can be imported standalone.
"""

import math
import bpy
from mathutils import Vector

EXPECTED_CLIPS = ("standard-push-up", "jumping-jack", "walking-lunge")


def ease_in_out_cubic(t: float) -> float:
    t = max(0.0, min(1.0, t))
    return 4.0 * t * t * t if t < 0.5 else 1.0 - pow(-2.0 * t + 2.0, 3.0) / 2.0


def push_up_phase(t: float) -> float:
    """ACE push-up distribution (0=top plank, 1=bottom chest near floor)."""
    if t < 0.10:
        return 0.0
    if t < 0.40:
        return ease_in_out_cubic((t - 0.10) / 0.30)
    if t < 0.50:
        return 1.0
    if t < 0.85:
        return 1.0 - ease_in_out_cubic((t - 0.50) / 0.35)
    return 0.0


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


def ground_pose_to_floor(arm_obj, contact_bones, floor_z=0.02):
    """
    Pins the lowest world-space contact joint head/tail onto floor_z
    by transforming the world-Z offset into hips bone local space.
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
        hips_pb = arm_obj.pose.bones["hips"]
        world_delta = Vector((0.0, 0.0, floor_z - min_z))
        hips_pb.location += hips_pb.bone.matrix_local.to_3x3().inverted() @ world_delta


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
    phase = push_up_phase(t)
    plank_deg = 74.0 + 10.0 * phase
    pb["hips"].rotation_euler = (math.radians(plank_deg), 0.0, 0.0)
    pb["hips"].location = (0.0, -0.08 - 0.10 * phase, -0.46 - 0.19 * phase)
    pb["neck"].rotation_euler = (math.radians(-18.0 + 4.0 * phase), 0.0, 0.0)

    pb["clavicle_L"].rotation_euler = (0.0, 0.0, math.radians(-5.0 * phase))
    pb["clavicle_R"].rotation_euler = (0.0, 0.0, math.radians(5.0 * phase))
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
    pb["forearm_L"].rotation_euler = (math.radians(4.0 - 52.0 * phase), 0.0, math.radians(6.0 * phase))
    pb["forearm_R"].rotation_euler = (math.radians(4.0 - 52.0 * phase), 0.0, math.radians(-6.0 * phase))
    pb["hand_L"].rotation_euler = (math.radians(-58.0 + 10.0 * phase), 0.0, 0.0)
    pb["hand_R"].rotation_euler = (math.radians(-58.0 + 10.0 * phase), 0.0, 0.0)
    pb["foot_L"].rotation_euler = (math.radians(-42.0), 0.0, 0.0)
    pb["foot_R"].rotation_euler = (math.radians(-42.0), 0.0, 0.0)


def pose_jumping_jack(pb, t: float):
    if t < 0.10:
        open_p, knee_bend, air_z = 0.0, 0.0, 0.0
    elif t < 0.35:
        u = (t - 0.10) / 0.25
        open_p = ease_in_out_cubic(u)
        knee_bend = 0.15 * math.sin(math.pi * u)
        air_z = 0.11 * math.sin(math.pi * u)
    elif t < 0.45:
        open_p, knee_bend, air_z = 1.0, 0.35, 0.0
    elif t < 0.70:
        u = (t - 0.45) / 0.25
        open_p = 1.0 - ease_in_out_cubic(u)
        knee_bend = 0.15 * math.sin(math.pi * u)
        air_z = 0.10 * math.sin(math.pi * u)
    elif t < 0.85:
        u = (t - 0.70) / 0.15
        open_p = 0.0
        knee_bend = 0.45 * math.sin(math.pi * u)
        air_z = 0.0
    else:
        open_p, knee_bend, air_z = 0.0, 0.0, 0.0

    pb["hips"].location = pb["hips"].bone.matrix_local.to_3x3().inverted() @ Vector((0.0, 0.0, air_z))
    pb["spine"].rotation_euler = (math.radians(4.0 * knee_bend), 0.0, 0.0)
    pb["upper_arm_L"].rotation_euler = (0.0, 0.0, math.radians(-148.0 * open_p))
    pb["upper_arm_R"].rotation_euler = (0.0, 0.0, math.radians(148.0 * open_p))
    pb["forearm_L"].rotation_euler = (math.radians(-10.0 * open_p), 0.0, math.radians(-14.0 * open_p))
    pb["forearm_R"].rotation_euler = (math.radians(-10.0 * open_p), 0.0, math.radians(14.0 * open_p))
    pb["thigh_L"].rotation_euler = (math.radians(-14.0 * knee_bend), 0.0, math.radians(-24.0 * open_p))
    pb["thigh_R"].rotation_euler = (math.radians(-14.0 * knee_bend), 0.0, math.radians(24.0 * open_p))
    pb["shin_L"].rotation_euler = (math.radians(28.0 * knee_bend), 0.0, 0.0)
    pb["shin_R"].rotation_euler = (math.radians(28.0 * knee_bend), 0.0, 0.0)
    pb["foot_L"].rotation_euler = (math.radians(-14.0 * knee_bend), 0.0, math.radians(10.0 * open_p))
    pb["foot_R"].rotation_euler = (math.radians(-14.0 * knee_bend), 0.0, math.radians(-10.0 * open_p))


def pose_walking_lunge(pb, t: float):
    stride_len = 0.56
    if t < 0.5:
        u, lead_tag, rear_tag, arm_sign, base_fwd = t * 2.0, "L", "R", 1.0, 0.0
    else:
        u, lead_tag, rear_tag, arm_sign, base_fwd = (t - 0.5) * 2.0, "R", "L", -1.0, stride_len

    step_fwd = base_fwd + stride_len * ease_in_out_cubic(u)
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

    world_offset = Vector((0.0, -step_fwd, -0.30 * phase))
    pb["hips"].location = pb["hips"].bone.matrix_local.to_3x3().inverted() @ world_offset
    pb["spine"].rotation_euler = (math.radians(6.0 * phase), 0.0, 0.0)
    pb[f"thigh_{lead_tag}"].rotation_euler = (math.radians(-78.0 * phase), 0.0, 0.0)
    pb[f"shin_{lead_tag}"].rotation_euler = (math.radians(82.0 * phase), 0.0, 0.0)
    pb[f"foot_{lead_tag}"].rotation_euler = (math.radians(-4.0 * phase), 0.0, 0.0)
    pb[f"thigh_{rear_tag}"].rotation_euler = (math.radians(28.0 * phase), 0.0, 0.0)
    pb[f"shin_{rear_tag}"].rotation_euler = (math.radians(66.0 * phase), 0.0, 0.0)
    pb[f"foot_{rear_tag}"].rotation_euler = (math.radians(-52.0 * phase), 0.0, 0.0)
    pb["upper_arm_L"].rotation_euler = (math.radians(26.0 * phase * arm_sign), 0.0, math.radians(-6.0))
    pb["upper_arm_R"].rotation_euler = (math.radians(-26.0 * phase * arm_sign), 0.0, math.radians(6.0))
    pb["forearm_L"].rotation_euler = (math.radians(-22.0 * phase), 0.0, 0.0)
    pb["forearm_R"].rotation_euler = (math.radians(-22.0 * phase), 0.0, 0.0)


def build_all_animations(arm_obj):
    """Generates all 3 exact FitUs exercise animation Actions pushed to NLA tracks."""
    build_action(
        arm_obj,
        "standard-push-up",
        60,
        pose_standard_push_up,
        ground_fn=lambda arm, _t: ground_pose_to_floor(arm, ("toe_L", "toe_R", "hand_L", "hand_R"), 0.02),
    )
    build_action(
        arm_obj,
        "jumping-jack",
        48,
        pose_jumping_jack,
        ground_fn=lambda arm, t: ground_pose_to_floor(arm, ("foot_L", "foot_R", "toe_L", "toe_R"), 0.02)
        if (t <= 0.10 or (0.35 <= t <= 0.45) or t >= 0.70)
        else None,
    )
    build_action(
        arm_obj,
        "walking-lunge",
        72,
        pose_walking_lunge,
        ground_fn=lambda arm, _t: ground_pose_to_floor(arm, ("foot_L", "foot_R", "toe_L", "toe_R"), 0.02),
    )
