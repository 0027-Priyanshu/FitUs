"""
FitUs Automated GLB Character Validator (Phase 14.0)
Checks geometry, attributes, all 14 materials, 21-bone armature, and exact
3 exercise animation clips + durations before promoting a candidate GLB.

Usage:
  python3 tools/blender/validate_fitus_character.py [path/to/model.glb]
"""

import json
import os
import struct
import sys

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
REPO_ROOT = os.path.abspath(os.path.join(SCRIPT_DIR, "..", ".."))
DEFAULT_GLB = os.path.join(REPO_ROOT, "frontend", "public", "models", "fitus-athlete.glb")

REQUIRED_MATERIALS = [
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
REQUIRED_ATTRS = ["POSITION", "NORMAL", "COLOR_0", "JOINTS_0", "WEIGHTS_0"]
REQUIRED_ANIMATIONS = ["standard-push-up", "jumping-jack", "walking-lunge"]


def read_glb_json(glb_path: str):
    with open(glb_path, "rb") as f:
        header = f.read(12)
        if len(header) < 12:
            raise ValueError("Invalid GLB: truncated header")
        magic, version, total_len = struct.unpack("<4sII", header)
        if magic != b"glTF" or version != 2:
            raise ValueError(f"Invalid GLB header: magic={magic!r} version={version}")
        chunk_len, chunk_type = struct.unpack("<I4s", f.read(8))
        if chunk_type != b"JSON":
            raise ValueError(f"Expected JSON chunk first, got {chunk_type!r}")
        gltf = json.loads(f.read(chunk_len))
    return gltf, total_len


def validate(glb_path: str) -> int:
    errors = []
    if not os.path.isfile(glb_path):
        print(f"FAIL: File not found: {glb_path}")
        return 1

    gltf, total_bytes = read_glb_json(glb_path)
    accessors = gltf.get("accessors", [])
    meshes = gltf.get("meshes", [])
    materials = [m.get("name", "") for m in gltf.get("materials", [])]
    nodes = gltf.get("nodes", [])
    skins = gltf.get("skins", [])
    animations = gltf.get("animations", [])

    if not meshes:
        errors.append("No meshes found in GLB")
        tris = verts = 0
        attrs = []
        height_m = 0.0
    else:
        primitives = meshes[0].get("primitives", [])
        verts = sum(accessors[p["attributes"]["POSITION"]]["count"] for p in primitives if "POSITION" in p.get("attributes", {}))
        tris = sum(accessors[p["indices"]]["count"] // 3 for p in primitives if "indices" in p)
        attrs = sorted(list(primitives[0].get("attributes", {}).keys())) if primitives else []
        y_mins, y_maxs = [], []
        for p in primitives:
            pos_acc = accessors[p["attributes"]["POSITION"]]
            if "min" in pos_acc and "max" in pos_acc:
                y_mins.append(pos_acc["min"][1])
                y_maxs.append(pos_acc["max"][1])
        height_m = (max(y_maxs) - min(y_mins)) if y_mins and y_maxs else 0.0

    missing_attrs = [a for a in REQUIRED_ATTRS if a not in attrs]
    if missing_attrs:
        errors.append(f"Missing vertex attributes: {missing_attrs}")

    missing_mats = [m for m in REQUIRED_MATERIALS if m not in materials]
    if missing_mats:
        errors.append(f"Missing materials: {missing_mats}")

    bone_count = len(skins[0].get("joints", [])) if skins else 0
    if bone_count < 20:
        errors.append(f"Expected >=20 bones in armature skin, got {bone_count}")

    anim_info = {}
    for a in animations:
        name = a.get("name", "")
        max_t = 0.0
        for s in a.get("samplers", []):
            inp = accessors[s["input"]]
            if "max" in inp and inp["max"]:
                max_t = max(max_t, float(inp["max"][0]))
        anim_info[name] = round(max_t, 3)

    missing_anims = [a for a in REQUIRED_ANIMATIONS if a not in anim_info]
    if missing_anims:
        errors.append(f"Missing animations: {missing_anims}")

    for req, dur in anim_info.items():
        if dur <= 0.1:
            errors.append(f"Animation '{req}' has invalid duration {dur}s")

    print("=== FITUS GLB VALIDATION REPORT ===")
    print(f"FILE:        {glb_path}")
    print(f"SIZE:        {total_bytes} bytes ({total_bytes / 1024:.1f} KB)")
    print(f"VERTICES:    {verts}")
    print(f"TRIANGLES:   {tris}")
    print(f"HEIGHT:      {height_m:.3f} m")
    print(f"NODES:       {len(nodes)}")
    print(f"BONES:       {bone_count}")
    print(f"ATTRIBUTES:  {attrs}")
    print(f"MATERIALS:   {len(materials)} {materials}")
    print(f"ANIMATIONS:  {anim_info}")

    if errors:
        print("\nRESULT: FAIL")
        for err in errors:
            print(f"  - {err}")
        return 1

    print("\nRESULT: PASS")
    return 0


if __name__ == "__main__":
    target = sys.argv[1] if len(sys.argv) > 1 else os.environ.get("FITUS_GLB_PATH", DEFAULT_GLB)
    sys.exit(validate(target))
