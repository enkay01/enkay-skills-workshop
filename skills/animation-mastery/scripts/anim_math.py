#!/usr/bin/env python3
"""Standalone stdlib math utilities for proxy-first animation and QA.

Subcommands:
  squash      Volume-preserving squash/stretch scale vector.
  spring      Critically damped SmoothDamp or underdamped spring-damper curve.
  rmf         Double-reflection Rotation Minimizing (Bishop) frames for 3D curves.
  fix-quats   Enforce quaternion double-cover sign continuity & flag pop spikes.
  spacing     Normalized timing/spacing chart with easing and 1s/2s/3s stepping.
"""
from __future__ import annotations

import argparse
import json
import math
import sys
from typing import List, Sequence, Tuple

Vec3 = Tuple[float, float, float]
Quat = Tuple[float, float, float, float]  # (w, x, y, z)


def v_add(a: Vec3, b: Vec3) -> Vec3:
    return (a[0] + b[0], a[1] + b[1], a[2] + b[2])


def v_sub(a: Vec3, b: Vec3) -> Vec3:
    return (a[0] - b[0], a[1] - b[1], a[2] - b[2])


def v_scale(a: Vec3, s: float) -> Vec3:
    return (a[0] * s, a[1] * s, a[2] * s)


def v_dot(a: Vec3, b: Vec3) -> float:
    return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]


def v_cross(a: Vec3, b: Vec3) -> Vec3:
    return (
        a[1] * b[2] - a[2] * b[1],
        a[2] * b[0] - a[0] * b[2],
        a[0] * b[1] - a[1] * b[0],
    )


def v_len(a: Vec3) -> float:
    return math.sqrt(v_dot(a, a))


def v_norm(a: Vec3, fallback: Vec3 = (0.0, 0.0, 1.0)) -> Vec3:
    length = v_len(a)
    if length < 1e-9:
        return fallback
    return (a[0] / length, a[1] / length, a[2] / length)


def squash_scale(primary: float, axis: str = "z") -> dict:
    """Return volume-preserving [sx, sy, sz] for a stretch ratio along axis."""
    if primary <= 0:
        raise ValueError("primary stretch factor must be > 0")
    perp = 1.0 / math.sqrt(primary)
    scales = {"x": perp, "y": perp, "z": perp}
    if axis not in scales:
        raise ValueError("axis must be x, y, or z")
    scales[axis] = primary
    out = [round(scales["x"], 6), round(scales["y"], 6), round(scales["z"], 6)]
    return {"axis": axis, "scale": out, "volume": round(out[0] * out[1] * out[2], 6)}


def smooth_damp_step(
    current: float, target: float, velocity: float, smooth_time: float, dt: float
) -> Tuple[float, float]:
    """Closed-form critically damped spring step (Thomas Lowe / Unity SmoothDamp)."""
    st = max(1e-4, smooth_time)
    omega = 2.0 / st
    h = omega * dt
    exp = 1.0 / (1.0 + h + 0.48 * h * h + 0.235 * h * h * h)
    change = current - target
    temp = (velocity + omega * change) * dt
    new_vel = (velocity - omega * temp) * exp
    new_pos = target + (change + temp) * exp
    return new_pos, new_vel


def simulate_spring(
    start: float,
    target: float,
    frames: int,
    fps: float,
    mode: str = "critical",
    smooth_time: float = 0.2,
    freq_hz: float = 3.0,
    zeta: float = 0.35,
    substeps: int = 8,
) -> List[dict]:
    dt = 1.0 / fps
    x = start
    v = 0.0
    rows = [{"frame": 1, "t": 0.0, "value": round(x, 6), "velocity": 0.0}]
    omega_n = 2.0 * math.pi * freq_hz
    for f in range(2, frames + 1):
        if mode == "critical":
            x, v = smooth_damp_step(x, target, v, smooth_time, dt)
        else:
            sdt = dt / substeps
            for _ in range(substeps):
                acc = -omega_n * omega_n * (x - target) - 2.0 * zeta * omega_n * v
                v += acc * sdt
                x += v * sdt
        rows.append(
            {"frame": f, "t": round((f - 1) * dt, 5), "value": round(x, 6), "velocity": round(v, 6)}
        )
    return rows


def rotation_minimizing_frames(points: Sequence[Vec3], up_hint: Vec3 = (0.0, 0.0, 1.0)) -> List[dict]:
    """Compute Rotation Minimizing (Bishop) frames via Wang et al. double reflection."""
    n = len(points)
    if n < 2:
        raise ValueError("need at least 2 points")
    tangents: List[Vec3] = []
    for i in range(n):
        if i == 0:
            t = v_sub(points[1], points[0])
        elif i == n - 1:
            t = v_sub(points[-1], points[-2])
        else:
            t = v_sub(points[i + 1], points[i - 1])
        tangents.append(v_norm(t, (0.0, 1.0, 0.0)))

    t0 = tangents[0]
    hint = up_hint if abs(v_dot(t0, v_norm(up_hint))) < 0.95 else (1.0, 0.0, 0.0)
    r0 = v_norm(v_cross(hint, t0))
    s0 = v_norm(v_cross(t0, r0))
    frames = [{"point": list(points[0]), "tangent": list(t0), "right": list(r0), "up": list(s0)}]

    ri = r0
    ti = t0
    for i in range(n - 1):
        v1 = v_sub(points[i + 1], points[i])
        c1 = v_dot(v1, v1)
        if c1 < 1e-12:
            ri_next = ri
            ti_next = tangents[i + 1]
        else:
            r_l = v_sub(ri, v_scale(v1, 2.0 * v_dot(v1, ri) / c1))
            t_l = v_sub(ti, v_scale(v1, 2.0 * v_dot(v1, ti) / c1))
            ti_next = tangents[i + 1]
            v2 = v_sub(ti_next, t_l)
            c2 = v_dot(v2, v2)
            if c2 < 1e-12:
                ri_next = v_norm(r_l)
            else:
                ri_next = v_norm(v_sub(r_l, v_scale(v2, 2.0 * v_dot(v2, r_l) / c2)))
        si_next = v_norm(v_cross(ti_next, ri_next))
        frames.append(
            {
                "point": [round(x, 6) for x in points[i + 1]],
                "tangent": [round(x, 6) for x in ti_next],
                "right": [round(x, 6) for x in ri_next],
                "up": [round(x, 6) for x in si_next],
            }
        )
        ri, ti = ri_next, ti_next
    return frames


def fix_quaternions(quats: Sequence[Quat], max_deg_per_frame: float = 45.0) -> dict:
    """Enforce q*q_prev >= 0 continuity and detect angular velocity pop spikes."""
    if not quats:
        return {"quats": [], "flips_fixed": 0, "spikes": []}
    normed = []
    for q in quats:
        length = math.sqrt(sum(c * c for c in q))
        if length < 1e-9:
            normed.append((1.0, 0.0, 0.0, 0.0))
        else:
            normed.append(tuple(c / length for c in q))
    fixed: List[Quat] = [normed[0]]
    flips = 0
    spikes = []
    for i in range(1, len(normed)):
        prev = fixed[-1]
        cur = normed[i]
        dot = sum(a * b for a, b in zip(prev, cur))
        if dot < 0.0:
            cur = tuple(-c for c in cur)
            dot = -dot
            flips += 1
        angle_deg = math.degrees(2.0 * math.acos(max(-1.0, min(1.0, dot))))
        if angle_deg > max_deg_per_frame:
            spikes.append({"frame_index": i, "angle_deg": round(angle_deg, 3)})
        fixed.append(cur)
    return {
        "quats": [[round(c, 6) for c in q] for q in fixed],
        "flips_fixed": flips,
        "spikes": spikes,
    }


def eval_ease(u: float, curve: str) -> float:
    u = max(0.0, min(1.0, u))
    if curve == "linear":
        return u
    if curve == "ease-in":
        return u * u * u
    if curve == "ease-out":
        t = 1.0 - u
        return 1.0 - t * t * t
    if curve == "ease-in-out":
        return 4.0 * u * u * u if u < 0.5 else 1.0 - math.pow(-2.0 * u + 2.0, 3) / 2.0
    if curve == "overshoot":
        c1 = 1.70158
        c3 = c1 + 1.0
        return 1.0 + c3 * math.pow(u - 1.0, 3) + c1 * math.pow(u - 1.0, 2)
    if curve == "snap":
        return 1.0 - math.pow(1.0 - u, 5)
    raise ValueError(f"unknown curve: {curve}")


def spacing_chart(frames: int, curve: str, step: int = 1) -> List[dict]:
    if frames < 2:
        raise ValueError("frames must be >= 2")
    rows = []
    for i in range(frames):
        held_i = (i // step) * step
        u = held_i / (frames - 1)
        val = eval_ease(u, curve)
        rows.append({"frame": i + 1, "source_frame": held_i + 1, "u": round(u, 5), "value": round(val, 6)})
    return rows


def main(argv: Sequence[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Standalone animation math utilities")
    sub = parser.add_subparsers(dest="cmd", required=True)

    p_sq = sub.add_parser("squash", help="Volume-preserving squash/stretch vector")
    p_sq.add_argument("--primary", type=float, required=True)
    p_sq.add_argument("--axis", choices=["x", "y", "z"], default="z")

    p_sp = sub.add_parser("spring", help="Generate critically damped or underdamped curve")
    p_sp.add_argument("--start", type=float, default=0.0)
    p_sp.add_argument("--target", type=float, default=1.0)
    p_sp.add_argument("--frames", type=int, default=24)
    p_sp.add_argument("--fps", type=float, default=24.0)
    p_sp.add_argument("--mode", choices=["critical", "underdamped"], default="critical")
    p_sp.add_argument("--smooth-time", type=float, default=0.2)
    p_sp.add_argument("--freq-hz", type=float, default=3.0)
    p_sp.add_argument("--zeta", type=float, default=0.35)

    p_rmf = sub.add_parser("rmf", help="Bishop Rotation Minimizing Frames from JSON points")
    p_rmf.add_argument("--points", required=True, help="JSON array of [x,y,z] points")

    p_q = sub.add_parser("fix-quats", help="Fix quaternion double-cover flips and flag spikes")
    p_q.add_argument("--quats", required=True, help="JSON array of [w,x,y,z] quaternions")
    p_q.add_argument("--max-deg", type=float, default=45.0)

    p_sc = sub.add_parser("spacing", help="Timing/spacing chart with easing and 1s/2s/3s")
    p_sc.add_argument("--frames", type=int, default=16)
    p_sc.add_argument(
        "--curve",
        choices=["linear", "ease-in", "ease-out", "ease-in-out", "overshoot", "snap"],
        default="ease-in-out",
    )
    p_sc.add_argument("--step", type=int, default=1, help="1=ones, 2=twos, 3=threes")

    args = parser.parse_args(argv)
    if args.cmd == "squash":
        out = squash_scale(args.primary, args.axis)
    elif args.cmd == "spring":
        out = simulate_spring(
            args.start, args.target, args.frames, args.fps, args.mode, args.smooth_time, args.freq_hz, args.zeta
        )
    elif args.cmd == "rmf":
        pts = [tuple(float(v) for v in p) for p in json.loads(args.points)]
        out = rotation_minimizing_frames(pts)
    elif args.cmd == "fix-quats":
        qs = [tuple(float(v) for v in q) for q in json.loads(args.quats)]
        out = fix_quaternions(qs, args.max_deg)
    else:
        out = spacing_chart(args.frames, args.curve, args.step)

    print(json.dumps(out, indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
