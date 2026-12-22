import type { Mat4 } from "@/lib/solvers";
import { rotToQuat } from "@/lib/solvers";
import {
  R,
  seg3,
  ring3,
  triad3,
  type Prim3D,
  type Quat,
  type V3,
} from "../kit";

/** Extract origin position r and unit quaternion q from a 4x4 SE(3) matrix. */
export function poseToRQ(g: Mat4): { r: V3; q: Quat } {
  return {
    r: [g[0][3], g[1][3], g[2][3]],
    q: rotToQuat(g),
  };
}

/** Local x-axis direction of a cross-section pose (rod centerline tangent). */
export function poseTangent(g: Mat4): V3 {
  return [g[0][0], g[1][0], g[2][0]];
}

/** Transform a local cross-section offset [0, dy, dz] to world 3D point. */
export function localOffset(g: Mat4, d: V3): V3 {
  return [
    g[0][3] + g[0][0] * d[0] + g[0][1] * d[1] + g[0][2] * d[2],
    g[1][3] + g[1][0] * d[0] + g[1][1] * d[1] + g[1][2] * d[2],
    g[2][3] + g[2][0] * d[0] + g[2][1] * d[1] + g[2][2] * d[2],
  ];
}

/**
 * A round rod drawn with `Scene3D` primitives:
 *   - centerline backbone
 *   - cross-section circular rings (orthogonal to local e1)
 *   - 4 longitudinal surface ribs (they make the twist visible)
 *   - optional base/tip/highlighted cross-section frame triads
 */
export function buildRodTube3D(
  poses: Mat4[],
  radiusFn: (idx: number, t: number) => number,
  options: {
    color?: string;
    ringColor?: string;
    ribColor?: string;
    ringStride?: number;
    ribs?: number;
    showTriads?: number[];
    triadLen?: number;
    opacity?: number;
    centerWidth?: number;
  } = {},
): Prim3D[] {
  const {
    color = R.signal,
    ringColor = R.signal,
    ribColor = R.signal,
    ringStride = 2,
    ribs = 4,
    showTriads = [0, poses.length - 1],
    triadLen = 0.14,
    opacity = 0.9,
    centerWidth = 2.6,
  } = options;

  const prims: Prim3D[] = [];
  const n = poses.length;
  if (n < 2) return prims;

  // Centerline segments
  for (let i = 0; i < n - 1; i++) {
    const a = poseToRQ(poses[i]).r;
    const b = poseToRQ(poses[i + 1]).r;
    prims.push(seg3(a, b, color, { width: centerWidth, opacity }));
  }

  // Cross-section rings + longitudinal torsion ribs
  const ribPts: V3[][] = Array.from({ length: ribs }, () => []);
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const rad = radiusFn(i, t);
    const { r } = poseToRQ(poses[i]);
    const normal = poseTangent(poses[i]);
    if (i % ringStride === 0 || i === n - 1) {
      prims.push(
        ...ring3(r, normal, rad, ringColor, {
          n: 18,
          width: 1.0,
          opacity: opacity * 0.55,
        }),
      );
    }
    for (let b = 0; b < ribs; b++) {
      const ang = (b * Math.PI * 2) / ribs;
      ribPts[b].push(localOffset(poses[i], [0, rad * Math.cos(ang), rad * Math.sin(ang)]));
    }
  }
  for (let b = 0; b < ribs; b++) {
    // The first rib is gold, so that the twist can be followed by eye.
    const rc = b === 0 ? R.plan : ribColor;
    const rw = b === 0 ? 2.4 : 0.8;
    for (let i = 0; i < n - 1; i++) {
      prims.push(seg3(ribPts[b][i], ribPts[b][i + 1], rc, { width: rw, opacity: opacity * (b === 0 ? 1 : 0.4) }));
    }
  }

  // Selected local frame triads
  for (const idx of showTriads) {
    if (idx < 0 || idx >= n) continue;
    const { r, q } = poseToRQ(poses[idx]);
    const isEnd = idx === 0 || idx === n - 1;
    prims.push(
      ...triad3(
        r,
        q,
        triadLen,
        isEnd ? ["e₁", "e₂", "e₃"] : null,
        [R.error, R.goal, R.signal],
      ),
    );
  }
  return prims;
}

/** A rigid cylinder between two poses: one collision slice. */
export function buildCylinderProxy3D(
  gA: Mat4,
  gB: Mat4,
  radius: number,
  color: string = R.plan,
  opacity = 0.65,
): Prim3D[] {
  const { r: a } = poseToRQ(gA);
  const { r: b } = poseToRQ(gB);
  const axis: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const len = Math.hypot(axis[0], axis[1], axis[2]);
  if (len < 1e-6) return [];
  const nrm: V3 = [axis[0] / len, axis[1] / len, axis[2] / len];
  const ref: V3 = Math.abs(nrm[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
  // u = normalize(ref x nrm)
  const ux = ref[1] * nrm[2] - ref[2] * nrm[1];
  const uy = ref[2] * nrm[0] - ref[0] * nrm[2];
  const uz = ref[0] * nrm[1] - ref[1] * nrm[0];
  const ul = Math.hypot(ux, uy, uz) || 1;
  const u: V3 = [ux / ul, uy / ul, uz / ul];
  const w: V3 = [
    nrm[1] * u[2] - nrm[2] * u[1],
    nrm[2] * u[0] - nrm[0] * u[2],
    nrm[0] * u[1] - nrm[1] * u[0],
  ];
  const prims: Prim3D[] = [
    ...ring3(a, nrm, radius, color, { n: 20, width: 1.5, opacity }),
    ...ring3(b, nrm, radius, color, { n: 20, width: 1.5, opacity }),
  ];
  for (let k = 0; k < 6; k++) {
    const ang = (k * Math.PI * 2) / 6;
    const off: V3 = [
      radius * (Math.cos(ang) * u[0] + Math.sin(ang) * w[0]),
      radius * (Math.cos(ang) * u[1] + Math.sin(ang) * w[1]),
      radius * (Math.cos(ang) * u[2] + Math.sin(ang) * w[2]),
    ];
    prims.push(
      seg3(
        [a[0] + off[0], a[1] + off[1], a[2] + off[2]],
        [b[0] + off[0], b[1] + off[1], b[2] + off[2]],
        color,
        { width: 1.1, opacity: opacity * 0.8 },
      ),
    );
  }
  return prims;
}

/** Floor grid over a chosen patch of the plane z = 0. */
export function floor3(xs: [number, number], ys: [number, number], step: number): Prim3D[] {
  const count = ([lo, hi]: [number, number]) => Math.round((hi - lo) / step) + 1;
  return [
    ...Array.from({ length: count(xs) }, (_, i) => xs[0] + i * step).map((x) =>
      seg3([x, ys[0], 0], [x, ys[1], 0], R.line, { width: 1 }),
    ),
    ...Array.from({ length: count(ys) }, (_, i) => ys[0] + i * step).map((y) =>
      seg3([xs[0], y, 0], [xs[1], y, 0], R.line, { width: 1 }),
    ),
  ];
}
