#!/usr/bin/env python3
"""Audit a GLB for character-pipeline readiness using only the Python standard library.

Usage:
  python3 glb_audit.py model.glb [--json]

Reports geometry, attributes, textures, skins, animations, morph targets and warnings.
This inspects the GLB JSON chunk and accessor counts. It does not replace a visual check.
"""
from __future__ import annotations

import argparse
import json
import struct
import sys
from pathlib import Path


def read_glb(path: Path) -> tuple[dict, int]:
    with path.open("rb") as handle:
        magic, version, total = struct.unpack("<4sII", handle.read(12))
        if magic != b"glTF":
            raise ValueError(f"Not a GLB file: {path}")
        if version != 2:
            raise ValueError(f"Unsupported GLB version {version}: {path}")
        chunk_len, chunk_type = struct.unpack("<I4s", handle.read(8))
        if chunk_type != b"JSON":
            raise ValueError("First GLB chunk is not JSON")
        return json.loads(handle.read(chunk_len).decode("utf-8")), total


def audit(path: Path) -> dict:
    data, total_bytes = read_glb(path)
    accessors = data.get("accessors") or []
    meshes = data.get("meshes") or []
    nodes = data.get("nodes") or []
    skins = data.get("skins") or []
    animations = data.get("animations") or []
    materials = data.get("materials") or []
    textures = data.get("textures") or []
    images = data.get("images") or []

    triangles = 0
    vertices = 0
    primitives = 0
    attributes: set[str] = set()
    morph_targets = 0
    for mesh in meshes:
        for prim in mesh.get("primitives") or []:
            primitives += 1
            attrs = prim.get("attributes") or {}
            attributes.update(attrs.keys())
            pos_idx = attrs.get("POSITION")
            if isinstance(pos_idx, int) and pos_idx < len(accessors):
                vertices += int(accessors[pos_idx].get("count") or 0)
            if prim.get("mode", 4) == 4:
                if isinstance(prim.get("indices"), int) and prim["indices"] < len(accessors):
                    triangles += int(accessors[prim["indices"]].get("count") or 0) // 3
                elif isinstance(pos_idx, int) and pos_idx < len(accessors):
                    triangles += int(accessors[pos_idx].get("count") or 0) // 3
            morph_targets += len(prim.get("targets") or [])

    joints = max((len(skin.get("joints") or []) for skin in skins), default=0)
    animation_rows = []
    max_time = 0.0
    for anim in animations:
        channels = anim.get("channels") or []
        times = []
        for sampler in anim.get("samplers") or []:
            inp = sampler.get("input")
            if isinstance(inp, int) and inp < len(accessors):
                acc = accessors[inp]
                if isinstance(acc.get("max"), list) and acc["max"]:
                    try:
                        times.append(float(acc["max"][0]))
                    except (TypeError, ValueError):
                        pass
        dur = max(times) if times else None
        if dur is not None:
            max_time = max(max_time, dur)
        animation_rows.append({
            "name": anim.get("name") or "(unnamed)",
            "channels": len(channels),
            "duration_sec": round(dur, 3) if dur is not None else None,
        })

    warnings = []
    has_uv = any(a.startswith("TEXCOORD_") for a in attributes)
    has_color = any(a.startswith("COLOR_") for a in attributes)
    has_joints = any(a.startswith("JOINTS_") for a in attributes)
    has_weights = any(a.startswith("WEIGHTS_") for a in attributes)
    has_tangent = "TANGENT" in attributes
    if not meshes:
        warnings.append("No mesh data")
    if has_color and not has_uv and not textures:
        warnings.append("Vertex colours with no UV map or texture: bake colour to a texture before heavy retopology or real-time export")
    if has_color and has_uv and not textures:
        warnings.append("Vertex colours and UVs but no texture: viewers may ignore COLOR_0 after export")
    if triangles > 500_000:
        warnings.append(f"Heavy mesh for real-time or browser use ({triangles:,} triangles): build a render LOD and a 30k-80k runtime LOD")
    if animations and not skins and not any("translation" in str(ch.get("path")) or "rotation" in str(ch.get("path")) for a in animations for ch in (a.get("channels") or [])):
        warnings.append("Animations exist without a skin or node transforms")
    if skins and not (has_joints and has_weights):
        warnings.append("Skin exists but JOINTS_0/WEIGHTS_0 are missing from mesh primitives")
    if animations and not skins:
        warnings.append("Animated without a skin: check whether rigid node animation was intended")
    if any(img.get("uri") for img in images):
        warnings.append("GLB references external image URIs: pack or copy textures for transport")
    if textures and not has_uv:
        warnings.append("Textures exist but mesh primitives have no TEXCOORD_0")
    if any((mat.get("normalTexture") is not None) for mat in materials) and not has_tangent:
        warnings.append("Normal maps without TANGENT: glTF will derive tangents at load time, which can vary by viewer")

    return {
        "file": str(path),
        "bytes": total_bytes,
        "generator": (data.get("asset") or {}).get("generator"),
        "meshes": len(meshes),
        "primitives": primitives,
        "triangles": triangles,
        "vertices": vertices,
        "attributes": sorted(attributes),
        "materials": len(materials),
        "textures": len(textures),
        "images": len(images),
        "nodes": len(nodes),
        "skins": len(skins),
        "skin_joints": joints,
        "morph_targets": morph_targets,
        "animations": animation_rows,
        "max_animation_sec": round(max_time, 3) if animations else 0.0,
        "flags": {
            "has_uv": has_uv,
            "has_vertex_color": has_color,
            "has_skin_attributes": has_joints and has_weights,
            "has_texture": bool(textures),
            "has_animation": bool(animations),
        },
        "warnings": warnings,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Audit a GLB for character-pipeline readiness.")
    parser.add_argument("glb", type=Path)
    parser.add_argument("--json", action="store_true", help="Print JSON instead of prose")
    args = parser.parse_args()
    try:
        report = audit(args.glb)
    except Exception as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 1
    if args.json:
        print(json.dumps(report, indent=2))
        return 0
    print(f"{report['file']}  ({report['bytes'] / 1_000_000:.2f} MB)")
    print(f"meshes {report['meshes']}  primitives {report['primitives']}  triangles {report['triangles']:,}  vertices {report['vertices']:,}")
    print(f"materials {report['materials']}  textures {report['textures']}  skins {report['skins']}  joints {report['skin_joints']}  morph targets {report['morph_targets']}")
    print("attributes:", ", ".join(report["attributes"]) or "none")
    if report["animations"]:
        for anim in report["animations"]:
            print(f"animation: {anim['name']}  channels {anim['channels']}  duration {anim['duration_sec']} s")
    else:
        print("animations: none")
    if report["warnings"]:
        print("warnings:")
        for warning in report["warnings"]:
            print("  -", warning)
    else:
        print("warnings: none")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())