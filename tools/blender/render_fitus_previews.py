"""
FitUs Automated Preview Renderer (Blender 5.3.1 / Cycles CPU)
Renders all 8+ mandatory visual QA views into tools/blender/renders/:
  1. front_neutral.png
  2. side_neutral.png
  3. back_neutral.png
  4. highlight_front.png
  5. highlight_back.png
  6. pushup_top.png / pushup_bottom.png
  7. jumping_jack_open.png
  8. walking_lunge_step1.png / walking_lunge_step2.png

Usage:
  /Applications/Blender.app/Contents/MacOS/Blender --background --python tools/blender/render_fitus_previews.py
  Optional env var FITUS_GLB_PATH to preview a candidate GLB before promoting.
"""

import os
import bpy
from mathutils import Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
REPO_ROOT = os.path.abspath(os.path.join(SCRIPT_DIR, "..", ".."))
GLB_PATH = os.environ.get(
    "FITUS_GLB_PATH",
    os.path.join(REPO_ROOT, "frontend", "public", "models", "fitus-athlete.glb"),
)
OUT_DIR = os.environ.get("FITUS_RENDERS_DIR", os.path.join(SCRIPT_DIR, "renders"))

LIME = (0.44, 0.90, 0.01)
LIME_SOFT = (0.66, 0.93, 0.18)
BODY_BASE = (0.40, 0.44, 0.51)
NEUTRAL_BASE = (0.28, 0.32, 0.39)


def setup_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=GLB_PATH)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 16
    scene.cycles.use_denoising = False
    scene.render.resolution_x = 420
    scene.render.resolution_y = 560
    scene.render.image_settings.file_format = "PNG"

    if scene.world is None:
        scene.world = bpy.data.worlds.new("World")
    bg = scene.world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs[0].default_value = (0.93, 0.94, 0.96, 1.0)
        bg.inputs[1].default_value = 0.55

    bpy.ops.mesh.primitive_plane_add(size=16, location=(0, 0, 0))
    floor = bpy.context.active_object
    fmat = bpy.data.materials.new("Floor")
    fmat.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.94, 0.95, 0.97, 1.0)
    fmat.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.92
    floor.data.materials.append(fmat)

    for loc, energy, size, col in [
        ((3.2, -3.4, 3.3), 300, 1.9, (1.0, 1.0, 1.0)),
        ((-3.6, -2.0, 1.7), 72, 2.8, (0.90, 0.94, 1.0)),
        ((-1.2, 3.8, 2.4), 145, 2.2, (0.95, 0.98, 1.0)),
    ]:
        ldata = bpy.data.lights.new("StudioLight", "AREA")
        ldata.energy = energy
        ldata.size = size
        ldata.color = col
        lobj = bpy.data.objects.new("StudioLight", ldata)
        lobj.location = Vector(loc)
        lobj.rotation_euler = (Vector((0, 0, 0.9)) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
        scene.collection.objects.link(lobj)

    cam_data = bpy.data.cameras.new("Cam")
    cam_data.lens = 42
    cam = bpy.data.objects.new("Cam", cam_data)
    scene.collection.objects.link(cam)
    scene.camera = cam
    return scene, cam


def set_atlas_colors(col_name, highlights=None):
    highlights = highlights or {}
    for mat in bpy.data.materials:
        if mat.name == "Floor":
            continue
        nt = mat.node_tree
        nt.nodes.clear()
        out = nt.nodes.new("ShaderNodeOutputMaterial")
        bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
        vc = nt.nodes.new("ShaderNodeVertexColor")
        vc.layer_name = col_name
        mx = nt.nodes.new("ShaderNodeMix")
        mx.data_type = "RGBA"
        mx.blend_type = "MULTIPLY"
        mx.inputs[0].default_value = 1.0
        base = highlights.get(mat.name, NEUTRAL_BASE if mat.name == "neutral" else BODY_BASE)
        mx.inputs[6].default_value = (*base, 1.0)
        bsdf.inputs["Roughness"].default_value = 0.50
        bsdf.inputs["Metallic"].default_value = 0.03
        nt.links.new(vc.outputs["Color"], mx.inputs[7])
        nt.links.new(mx.outputs[2], bsdf.inputs["Base Color"])
        nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])


def reset_rest(arm):
    arm.animation_data.action = None
    for pb in arm.pose.bones:
        pb.location = (0.0, 0.0, 0.0)
        pb.rotation_quaternion = (1.0, 0.0, 0.0, 0.0)
        pb.rotation_euler = (0.0, 0.0, 0.0)
        pb.scale = (1.0, 1.0, 1.0)


def render_view(scene, cam, pos, target, filename):
    cam.location = Vector(pos)
    cam.rotation_euler = (Vector(target) - cam.location).to_track_quat("-Z", "Y").to_euler()
    scene.render.filepath = os.path.join(OUT_DIR, filename)
    bpy.ops.render.render(write_still=True)


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    scene, cam = setup_scene()
    mesh_obj = [o for o in bpy.data.objects if o.type == "MESH" and o.name != "Plane"][0]
    col_name = list(mesh_obj.data.color_attributes.keys())[0]
    arm = [o for o in bpy.data.objects if o.type == "ARMATURE"][0]

    # Neutral standing views
    reset_rest(arm)
    set_atlas_colors(col_name)
    render_view(scene, cam, (0.0, -3.55, 0.98), (0.0, 0.0, 0.88), "front_neutral.png")
    render_view(scene, cam, (3.55, 0.0, 0.98), (0.0, 0.0, 0.88), "side_neutral.png")
    render_view(scene, cam, (0.0, 3.55, 0.98), (0.0, 0.0, 0.88), "back_neutral.png")

    # Muscle-highlighted front & back views
    set_atlas_colors(col_name, {
        "chest": LIME, "abs": LIME, "obliques": LIME_SOFT, "shoulders": LIME,
        "biceps": LIME, "triceps": LIME_SOFT, "forearms": LIME_SOFT,
        "lats": LIME, "glutes": LIME, "quadriceps": LIME, "hamstrings": LIME, "calves": LIME_SOFT,
    })
    render_view(scene, cam, (0.0, -3.55, 0.98), (0.0, 0.0, 0.88), "highlight_front.png")
    render_view(scene, cam, (0.0, 3.55, 0.98), (0.0, 0.0, 0.88), "highlight_back.png")

    # Exercise movement frames
    exercise_shots = [
        ("standard-push-up", 4, (3.1, -0.8, 0.85), (0.0, 0.0, 0.30), {"chest": LIME, "shoulders": LIME_SOFT, "triceps": LIME_SOFT}, "pushup_top.png"),
        ("standard-push-up", 16, (3.1, -0.8, 0.85), (0.0, 0.0, 0.30), {"chest": LIME, "shoulders": LIME_SOFT, "triceps": LIME_SOFT}, "pushup_mid_lower.png"),
        ("standard-push-up", 27, (3.1, -0.8, 0.85), (0.0, 0.0, 0.30), {"chest": LIME, "shoulders": LIME_SOFT, "triceps": LIME_SOFT}, "pushup_bottom.png"),
        ("jumping-jack", 10, (0.0, -4.1, 1.05), (0.0, 0.0, 0.92), {"shoulders": LIME, "calves": LIME, "quadriceps": LIME_SOFT, "glutes": LIME_SOFT}, "jumping_jack_takeoff.png"),
        ("jumping-jack", 19, (0.0, -4.1, 1.05), (0.0, 0.0, 0.92), {"shoulders": LIME, "calves": LIME, "quadriceps": LIME_SOFT, "glutes": LIME_SOFT}, "jumping_jack_open.png"),
        ("walking-lunge", 19, (4.2, -0.55, 0.95), (0.0, -0.55, 0.72), {"quadriceps": LIME, "glutes": LIME, "hamstrings": LIME_SOFT, "calves": LIME_SOFT}, "walking_lunge_step1.png"),
        ("walking-lunge", 36, (4.2, -0.55, 0.95), (0.0, -0.55, 0.72), {"quadriceps": LIME, "glutes": LIME, "hamstrings": LIME_SOFT, "calves": LIME_SOFT}, "walking_lunge_transition.png"),
        ("walking-lunge", 55, (4.2, -0.55, 0.95), (0.0, -0.55, 0.72), {"quadriceps": LIME, "glutes": LIME, "hamstrings": LIME_SOFT, "calves": LIME_SOFT}, "walking_lunge_step2.png"),
    ]
    for clip_name, frame, pos, tgt, hl, fname in exercise_shots:
        reset_rest(arm)
        set_atlas_colors(col_name, hl)
        arm.animation_data.action = bpy.data.actions[clip_name]
        scene.frame_set(frame)
        render_view(scene, cam, pos, tgt, fname)

    print(f"=== PREVIEWS RENDERED TO {OUT_DIR} ===")


if __name__ == "__main__":
    main()
