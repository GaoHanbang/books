"use client";

import { useMemo, useReducer, useState } from "react";
import {
  R,
  MONO,
  Btn,
  Slider,
  Tabs,
  Stage,
  useRafLoop,
  usePrefersReducedMotion,
  useStageVisibility,
  svgArrow,
  svgPoint,
  clamp,
  lerp,
  mulberry32,
  Legend,
  Readout,
  Transport,
  type V3,
  type Prim3D,
  type Camera3D,
  v3,
  quat,
  seg3,
  dot3,
  label3,
  grid3,
  box3,
  triad3,
  Scene3D,
  useOrbit,
} from "../kit";

// ===========================================================================
// Chapter 8 · Hands that feel
// Six interactive figures, numbered in the order of the chapter.
// ===========================================================================

// ---------------------------------------------------------------------------
// Fig 8.1 · When does a grasp hold?
// ---------------------------------------------------------------------------
type ShapeKind = "block" | "triangle" | "pentagon";

const POLY_VERTS: Record<ShapeKind, [number, number][]> = {
  block: [
    [-0.9, -0.7],
    [0.9, -0.7],
    [0.9, 0.7],
    [-0.9, 0.7],
  ],
  triangle: [
    [-0.95, -0.72],
    [0.95, -0.72],
    [0.0, 0.98],
  ],
  pentagon: [
    [-0.7, -0.82],
    [0.7, -0.82],
    [1.02, 0.15],
    [0.0, 0.96],
    [-1.02, 0.15],
  ],
};

type ContactGeom = {
  px: number;
  py: number;
  nx: number; // inward unit normal
  ny: number;
  tx: number;
  ty: number;
};

function samplePerimeter(verts: [number, number][], s: number): ContactGeom {
  const n = verts.length;
  const lens: number[] = [];
  let total = 0;
  for (let i = 0; i < n; i++) {
    const a = verts[i];
    const b = verts[(i + 1) % n];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    lens.push(l);
    total += l;
  }
  let target = (((s % 1) + 1) % 1) * total;
  for (let i = 0; i < n; i++) {
    if (target <= lens[i] || i === n - 1) {
      const u = clamp(target / (lens[i] || 1), 0, 1);
      const a = verts[i];
      const b = verts[(i + 1) % n];
      const px = lerp(a[0], b[0], u);
      const py = lerp(a[1], b[1], u);
      // CCW polygon -> inward normal points left of edge (a -> b): (-dy, dx)
      const dx = (b[0] - a[0]) / (lens[i] || 1);
      const dy = (b[1] - a[1]) / (lens[i] || 1);
      return { px, py, nx: -dy, ny: dx, tx: dx, ty: dy };
    }
    target -= lens[i];
  }
  return { px: 0, py: 0, nx: 0, ny: 1, tx: 1, ty: 0 };
}

function projectToPerimeter(verts: [number, number][], qx: number, qy: number): number {
  const n = verts.length;
  let total = 0;
  const lens: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = verts[i];
    const b = verts[(i + 1) % n];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    lens.push(l);
    total += l;
  }
  let bestDist = Infinity;
  let bestS = 0;
  let acc = 0;
  for (let i = 0; i < n; i++) {
    const a = verts[i];
    const b = verts[(i + 1) % n];
    const vx = b[0] - a[0];
    const vy = b[1] - a[1];
    const l2 = vx * vx + vy * vy || 1e-6;
    const u = clamp(((qx - a[0]) * vx + (qy - a[1]) * vy) / l2, 0, 1);
    const cx = a[0] + u * vx;
    const cy = a[1] + u * vy;
    const d = Math.hypot(qx - cx, qy - cy);
    if (d < bestDist) {
      bestDist = d;
      bestS = (acc + u * lens[i]) / total;
    }
    acc += lens[i];
  }
  return bestS;
}

// 2D convex hull (Andrew's monotone chain) for projected (fx, tau_z) visualization
function convexHull2D(pts: [number, number][]): [number, number][] {
  if (pts.length <= 2) return pts;
  const sorted = [...pts].sort((a, b) => (a[0] !== b[0] ? a[0] - b[0] : a[1] - b[1]));
  const cross = (o: [number, number], a: [number, number], b: [number, number]) =>
    (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower: [number, number][] = [];
  for (const p of sorted) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) {
      lower.pop();
    }
    lower.push(p);
  }
  const upper: [number, number][] = [];
  for (let i = sorted.length - 1; i >= 0; i--) {
    const p = sorted[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) {
      upper.pop();
    }
    upper.push(p);
  }
  lower.pop();
  upper.pop();
  return [...lower, ...upper];
}

// Exact 3D Ferrari-Canny radius for 4..6 generator wrenches in (fx, fy, tau_z)
function ferrariCannyRadius(wrenches: V3[]): { closure: boolean; radius: number } {
  const m = wrenches.length;
  if (m < 4) return { closure: false, radius: -1 };
  let minDist = Infinity;
  let facets = 0;
  for (let i = 0; i < m; i++) {
    for (let j = i + 1; j < m; j++) {
      for (let k = j + 1; k < m; k++) {
        const a = wrenches[i];
        const b = wrenches[j];
        const c = wrenches[k];
        const n = v3.cross(v3.sub(b, a), v3.sub(c, a));
        const nLen = v3.len(n);
        if (nLen < 1e-6) continue;
        let hasPos = false;
        let hasNeg = false;
        for (let p = 0; p < m; p++) {
          if (p === i || p === j || p === k) continue;
          const side = v3.dot(n, v3.sub(wrenches[p], a));
          if (side > 1e-5) hasPos = true;
          if (side < -1e-5) hasNeg = true;
        }
        if (hasPos && hasNeg) continue; // interior plane, not outer facet
        facets += 1;
        // Orient n inward toward the remaining points
        const inward = hasNeg ? v3.scale(n, -1 / nLen) : v3.scale(n, 1 / nLen);
        // Signed distance from origin to plane along inward normal: >0 if origin is inside
        const dOrigin = v3.dot(inward, v3.scale(a, -1));
        if (dOrigin < minDist) minDist = dOrigin;
      }
    }
  }
  if (facets < 4 || !Number.isFinite(minDist)) return { closure: false, radius: -0.5 };
  return { closure: minDist > 0.01, radius: minDist };
}

export function Rrl8_1() {
  const { ref } = useStageVisibility();
  const [shape, setShape] = useState<ShapeKind>("block");
  const [numFingers, setNumFingers] = useState<2 | 3>(3);
  const [mu, setMu] = useState(0.45);
  const [fingerS, setFingerS] = useState<[number, number, number]>([0.36, 0.87, 0.61]);
  const [dragIdx, setDragIdx] = useState<number | null>(null);

  const verts = POLY_VERTS[shape];
  const objCx = 205;
  const objCy = 264;
  const objScale = 92;
  const toStage = (x: number, y: number): [number, number] => [objCx + x * objScale, objCy - y * objScale];

  const activeIndices = numFingers === 2 ? [0, 1] : [0, 1, 2];
  const contacts = activeIndices.map((idx) => samplePerimeter(verts, fingerS[idx]));

  // Build primitive wrenches w = (fx, fy, tau_z) for each friction cone edge
  const wrenches3D: V3[] = [];
  const wrenches2D: [number, number][] = [];
  contacts.forEach((c) => {
    for (const sign of [-1, 1]) {
      const fx = c.nx + sign * mu * c.tx;
      const fy = c.ny + sign * mu * c.ty;
      const norm = Math.hypot(fx, fy) || 1;
      const ux = fx / norm;
      const uy = fy / norm;
      const tz = c.px * uy - c.py * ux;
      wrenches3D.push([ux, uy, tz]);
      wrenches2D.push([ux, tz]);
    }
  });

  const { closure, radius } = ferrariCannyRadius(wrenches3D);
  const hull2D = convexHull2D(wrenches2D);

  // Right Wrench Space coordinates (cx=554, cy=268, scale=96)
  const wCx = 554;
  const wCy = 268;
  const wScale = 86;
  const wToPt = (fx: number, tz: number): [number, number] => [wCx + fx * wScale, wCy - tz * wScale];

  return (
    <Stage
      innerRef={ref}
      title="Fig 8.1 · When does a grasp hold?"
      ariaLabel={`${numFingers}-finger grasp on ${shape} with friction ${mu.toFixed(2)}: ${closure ? "Force Closure" : "No Force Closure"}, radius ${radius.toFixed(3)}`}
      svgProps={{
        onPointerMove: (e) => {
          if (dragIdx === null) return;
          const [px, py] = svgPoint(e);
          const qx = (px - objCx) / objScale;
          const qy = -(py - objCy) / objScale;
          const sNew = projectToPerimeter(verts, qx, qy);
          setFingerS((prev) => {
            const next: [number, number, number] = [...prev];
            next[dragIdx] = sNew;
            return next;
          });
        },
        onPointerUp: () => setDragIdx(null),
      }}
      controls={
        <>
          <Tabs
            value={shape}
            onChange={(sh) => {
              setShape(sh);
              setFingerS(sh === "block" ? [0.36, 0.87, 0.61] : sh === "triangle" ? [0.16, 0.5, 0.83] : [0.1, 0.45, 0.78]);
            }}
            options={[
              { id: "block", label: "Block" },
              { id: "triangle", label: "Triangle" },
              { id: "pentagon", label: "Pentagon" },
            ]}
          />
          <Tabs
            value={String(numFingers)}
            onChange={(v) => setNumFingers(v === "2" ? 2 : 3)}
            options={[
              { id: "2", label: "2 fingers" },
              { id: "3", label: "3 fingers" },
            ]}
          />
          <Slider label="Friction μ" min={0.1} max={1.0} step={0.05} value={mu} onChange={setMu} fmt={(v) => v.toFixed(2)} />
          <Btn
            onClick={() => {
              setFingerS(shape === "block" ? [0.36, 0.87, 0.61] : shape === "triangle" ? [0.16, 0.5, 0.83] : [0.1, 0.45, 0.78]);
              setMu(0.45);
            }}
          >
            Reset
          </Btn>
        </>
      }
    >
      {/* Left Object & Friction Cones */}
      <rect x={20} y={114} width={376} height={294} rx={2} fill={R.card} stroke={R.line} />
      <polygon
        points={verts.map(([vx, vy]) => toStage(vx, vy).join(",")).join(" ")}
        fill="#fff"
        stroke={R.ink}
        strokeWidth={2.5}
        strokeLinejoin="round"
      />

      {contacts.map((c, idx) => {
        const [sx, sy] = toStage(c.px, c.py);
        const coneLen = 0.68;
        const e1 = toStage(c.px + (c.nx + mu * c.tx) * coneLen, c.py + (c.ny + mu * c.ty) * coneLen);
        const e2 = toStage(c.px + (c.nx - mu * c.tx) * coneLen, c.py + (c.ny - mu * c.ty) * coneLen);
        const tipN = toStage(c.px + c.nx * 0.52, c.py + c.ny * 0.52);
        return (
          <g key={idx}>
            <polygon
              points={`${sx},${sy} ${e1[0]},${e1[1]} ${e2[0]},${e2[1]}`}
              fill={closure ? R.fillGreen : R.fillRed}
              opacity={0.55}
              stroke={closure ? R.goal : R.error}
              strokeWidth={1.2}
            />
            {svgArrow(sx, sy, tipN[0], tipN[1], R.signal, 2.2, 7)}
            <g
              style={{ cursor: "grab" }}
              onPointerDown={(e) => {
                e.stopPropagation();
                setDragIdx(activeIndices[idx]);
              }}
            >
              <circle cx={sx} cy={sy} r={16} fill="transparent" />
              <circle cx={sx} cy={sy} r={8} fill={R.signal} stroke={R.card} strokeWidth={2} />
              <text x={sx - c.nx * 18} y={sy + c.ny * 18 + 4} textAnchor="middle" fontFamily={MONO} fontSize={11} fontWeight={700} fill={R.ink}>
                {idx + 1}
              </text>
            </g>
          </g>
        );
      })}

      <circle cx={objCx} cy={objCy} r={3.5} fill={R.world} />
      <text x={objCx + 7} y={objCy + 4} fontFamily={MONO} fontSize={11} fill={R.ink} stroke={R.card} strokeWidth={3} paintOrder="stroke">
        center
      </text>

      {/* Right Wrench Space Convex Hull */}
      <rect x={410} y={114} width={288} height={294} rx={2} fill={R.card} stroke={R.line} />
      <text x={424} y={134} fontFamily={MONO} fontSize={11.5} fill={R.world}>
        What the fingers can push and turn
      </text>
      <line x1={426} y1={wCy} x2={682} y2={wCy} stroke={R.line} strokeWidth={1.2} />
      <line x1={wCx} y1={146} x2={wCx} y2={388} stroke={R.line} strokeWidth={1.2} />

      {hull2D.length >= 3 && (
        <polygon
          points={hull2D.map(([fx, tz]) => wToPt(fx, tz).join(",")).join(" ")}
          fill={closure ? R.fillGreen : R.fillRed}
          opacity={0.58}
          stroke={closure ? R.goal : R.error}
          strokeWidth={2}
        />
      )}
      {wrenches2D.map(([fx, tz], i) => {
        const [wx, wy] = wToPt(fx, tz);
        return <circle key={i} cx={wx} cy={wy} r={3.5} fill={R.signal} />;
      })}

      {/* Inscribed Ferrari-Canny circle around origin */}
      {closure && radius > 0.01 && (
        <circle
          cx={wCx}
          cy={wCy}
          r={clamp(radius * wScale, 2, 110)}
          fill="none"
          stroke={R.goal}
          strokeWidth={2}
          strokeDasharray="4 3"
        />
      )}
      <circle cx={wCx} cy={wCy} r={4.5} fill={closure ? R.goal : R.error} stroke={R.card} strokeWidth={1.5} />
      <text x={wCx + 18} y={wCy - 12} fontFamily={MONO} fontSize={11} fontWeight={700} fill={closure ? R.goal : R.error}>
        0
      </text>

      <text x={554} y={398} textAnchor="middle" fontFamily={MONO} fontSize={11} fontWeight={700} fill={closure ? R.goal : R.error}>
        {closure ? "The zero point is inside: it holds." : "The zero point is outside: it slips."}
      </text>

      <Readout
        x={24}
        y={28}
        rows={[
          { label: "fingers", value: `${numFingers}`, color: R.ink },
          { label: "the grasp", value: closure ? "holds" : "slips", color: closure ? R.goal : R.error },
          { label: "safety r_ε", value: radius.toFixed(3), color: closure ? R.goal : R.error },
        ]}
      />
      <Legend
        x={446}
        y={28}
        items={[
          { color: R.signal, label: "finger and push" },
          { color: R.goal, label: "possible forces, holds" },
          { color: R.error, label: "possible forces, slips" },
        ]}
      />
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 8.2 · Turning a cube with three fingers
// ---------------------------------------------------------------------------
type HandMode = "teacher" | "hora" | "no_rma";

export function Rrl8_2() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const orbit = useOrbit(-32, 24);
  const [mode, setMode] = useState<HandMode>("hora");
  const [massShift, setMassShift] = useState(0.45); // 0..1 shift
  const [targetIdx, setTargetIdx] = useState(0);
  const [playing, toggle] = useReducer((p) => !p, true);
  const [simT, setSimT] = useState(0.42);

  const TARGET_QUATS = useMemo(
    () => [
      quat.fromEuler(0.45, 0.72, 0.95),
      quat.fromEuler(-0.62, 0.35, -1.1),
      quat.fromEuler(1.15, -0.55, 0.48),
    ],
    [],
  );

  useRafLoop(
    (dt) => {
      setSimT((t) => t + dt);
    },
    { playing: playing && inView && !reduced },
  );

  const qGoal = TARGET_QUATS[targetIdx];
  const cycleT = simT % 6.0;
  // Share of the turn that is done after t seconds, and the angle that remains
  const progressAt = (m: HandMode, t: number) => {
    if (m === "teacher") return clamp(1 - Math.exp(-t * 1.4), 0, 0.985);
    // The student first needs a moment to feel weight and friction
    if (m === "hora") return clamp(1 - Math.exp(-Math.max(0, t - 0.35 * massShift) * 1.2), 0, 0.96);
    return clamp((0.62 - 0.36 * massShift) * (1 - Math.exp(-t * 1.6)) + 0.06 * Math.sin(t * 3.1), 0, 0.85);
  };
  const cubeAt = (m: HandMode, t: number) => {
    const turned = quat.slerp(quat.id, qGoal, progressAt(m, t));
    if (m !== "no_rma") return turned;
    return quat.mul(quat.fromEuler(0.28 * massShift * Math.sin(t * 4.2), 0.22 * massShift * Math.sin(t * 3.5), 0), turned);
  };
  const angleTo = (q: typeof qGoal) =>
    (2 * Math.acos(clamp(Math.abs(q[0] * qGoal[0] + q[1] * qGoal[1] + q[2] * qGoal[2] + q[3] * qGoal[3]), 0, 1)) * 180) / Math.PI;
  const qCur = cubeAt(mode, cycleT);
  const geoErrDeg = angleTo(qCur);

  const cam: Camera3D = {
    yawDeg: orbit.yawDeg,
    pitchDeg: orbit.pitchDeg,
    dist: 3.2,
    zoom: 185,
    cx: 204,
    cy: 268,
    target: [0, 0, 0.25],
  };

  // Finger gaiting: 3 fingers spaced 120 deg; each takes 1/3 cycle to lift & reposition
  const gaitPhase = (simT * 0.55) % 1;
  const activeRepositionIdx = Math.floor(gaitPhase * 3);
  const cubeCenter: V3 = [0, 0, 0.42];
  const fingerPrims: Prim3D[] = [];

  for (let i = 0; i < 3; i++) {
    const baseAng = (i * 2 * Math.PI) / 3 + 0.2;
    const isRegrasp = i === activeRepositionIdx && geoErrDeg > 6;
    const localU = (gaitPhase * 3) % 1;
    const swingAng = isRegrasp ? Math.sin(localU * Math.PI) * 0.35 : 0;
    const radLift = isRegrasp ? Math.sin(localU * Math.PI) * 0.18 : 0;
    const ang = baseAng + swingAng;

    const baseKnuckle: V3 = [0.27 * Math.cos(baseAng), 0.27 * Math.sin(baseAng), 0.08];
    const midJoint: V3 = [(0.36 + radLift * 0.6) * Math.cos(ang), (0.36 + radLift * 0.6) * Math.sin(ang), 0.29 + radLift * 0.4];
    const tipRadius = 0.21 + radLift;
    const tipZ = 0.42 + (isRegrasp ? 0.08 * Math.sin(localU * Math.PI) : 0);
    const tip: V3 = [tipRadius * Math.cos(ang), tipRadius * Math.sin(ang), tipZ];

    const fColor = isRegrasp ? R.plan : R.signal;
    fingerPrims.push(
      seg3([0, 0, 0.06], baseKnuckle, R.world, { width: 3 }),
      seg3(baseKnuckle, midJoint, fColor, { width: 4 }),
      seg3(midJoint, tip, fColor, { width: 3.4 }),
      dot3(baseKnuckle, R.ink, { r: 3 }),
      dot3(midJoint, fColor, { r: 3.2 }),
      dot3(tip, isRegrasp ? R.plan : R.goal, { r: 4.5 }),
    );
  }

  const prims: Prim3D[] = [
    ...grid3(0.75, 0.25),
    ...box3([0, 0, 0.04], quat.id, 0.36, 0.36, 0.06, R.world),
    ...box3(cubeCenter, qCur, 0.28, 0.28, 0.28, R.ink),
    ...triad3(cubeCenter, qCur, 0.28, ["x", "y", "z"], [R.error, R.goal, R.signal]),
    ...triad3([0.8, -0.62, 0.62], qGoal, 0.16, null, [R.error, R.goal, R.signal]),
    label3([0.8, -0.62, 0.88], "goal", R.goal, { anchor: "middle", size: 11 }),
    ...fingerPrims,
  ];

  // Remaining angle over 6 seconds, the same model as in the 3D view (x: 438..680, y: 146..248)
  const errPath = (m: HandMode) =>
    Array.from({ length: 61 }, (_, i) => {
      const err = angleTo(cubeAt(m, i / 10));
      return `${i === 0 ? "M" : "L"} ${lerp(440, 680, i / 60).toFixed(1)} ${lerp(246, 146, clamp(err / 115, 0, 1)).toFixed(1)}`;
    }).join(" ");
  const errPaths = { teacher: errPath("teacher"), hora: errPath("hora"), no_rma: errPath("no_rma") };

  return (
    <Stage
      innerRef={ref}
      title="Fig 8.2 · Turning a cube with three fingers"
      ariaLabel={`3D hand in ${mode} mode with mass/friction shift ${Math.round(massShift * 100)}%: geodesic error ${geoErrDeg.toFixed(1)} deg`}
      svgProps={orbit.svgProps}
      controls={
        <>
          <Tabs
            value={mode}
            onChange={setMode}
            options={[
              { id: "hora", label: "Student (Hora)" },
              { id: "teacher", label: "Teacher" },
              { id: "no_rma", label: "No adaptation" },
            ]}
          />
          <Slider label="Change of weight, grip" min={0} max={1} step={0.05} value={massShift} onChange={setMassShift} fmt={(v) => `${Math.round(v * 100)}%`} />
          <Btn
            onClick={() => {
              setTargetIdx((i) => (i + 1) % TARGET_QUATS.length);
              setSimT(0);
            }}
          >
            Next goal
          </Btn>
          <Transport
            playing={playing}
            onPlay={toggle}
            onStep={() => setSimT((t) => t + 0.15)}
            onReset={() => {
              setSimT(0);
              orbit.reset();
            }}
          />
        </>
      }
    >
      <rect x={20} y={114} width={384} height={294} rx={2} fill={R.card} stroke={R.line} />
      <clipPath id="rrl82-clip">
        <rect x={20} y={114} width={384} height={294} rx={2} />
      </clipPath>
      <g clipPath="url(#rrl82-clip)">
        <Scene3D cam={cam} prims={prims} />
      </g>

      {/* Right Top: Geodesic Error Plot */}
      <rect x={418} y={114} width={280} height={152} rx={2} fill={R.card} stroke={R.line} />
      <text x={432} y={134} fontFamily={MONO} fontSize={11.5} fill={R.world}>
        Angle still to turn, over time
      </text>
      <line x1={440} y1={246} x2={680} y2={246} stroke={R.line} strokeWidth={1.2} />
      <path d={errPaths.teacher} fill="none" stroke={R.goal} strokeWidth={mode === "teacher" ? 2.8 : 1.4} opacity={mode === "teacher" ? 1 : 0.45} />
      <path d={errPaths.hora} fill="none" stroke={R.signal} strokeWidth={mode === "hora" ? 2.8 : 1.4} opacity={mode === "hora" ? 1 : 0.45} />
      <path d={errPaths.no_rma} fill="none" stroke={R.error} strokeWidth={mode === "no_rma" ? 2.8 : 1.4} opacity={mode === "no_rma" ? 1 : 0.45} />
      <line x1={lerp(440, 680, cycleT / 6)} y1={144} x2={lerp(440, 680, cycleT / 6)} y2={248} stroke={R.ink} strokeWidth={1.2} opacity={0.6} />

      {/* Right Bottom: Finger Gaiting Contact Schedule */}
      <rect x={418} y={276} width={280} height={132} rx={2} fill={R.card} stroke={R.line} />
      <text x={432} y={296} fontFamily={MONO} fontSize={11.5} fill={R.world}>
        When each finger lets go (gold)
      </text>
      {[0, 1, 2].map((fIdx) => {
        const y = 312 + fIdx * 28;
        const rep = fIdx === activeRepositionIdx && geoErrDeg > 6;
        return (
          <g key={fIdx}>
            <text x={432} y={y + 12} fontFamily={MONO} fontSize={11} fontWeight={600} fill={rep ? R.plan : R.goal}>
              Finger {fIdx + 1}
            </text>
            <rect x={504} y={y + 1} width={174} height={14} rx={2} fill="#fff" stroke={R.line} />
            <rect
              x={504 + (fIdx / 3) * 174}
              y={y + 2}
              width={174 / 3}
              height={12}
              rx={2}
              fill={R.plan}
              opacity={0.78}
            />
          </g>
        );
      })}
      <line x1={504 + gaitPhase * 174} y1={308} x2={504 + gaitPhase * 174} y2={394} stroke={R.ink} strokeWidth={1.8} />

      <Readout
        x={24}
        y={28}
        rows={[
          { label: "policy", value: mode === "teacher" ? "teacher" : mode === "hora" ? "student" : "no adaptation", color: mode === "no_rma" ? R.error : R.signal },
          { label: "angle still to turn", value: `${geoErrDeg.toFixed(1)}°`, color: geoErrDeg < 12 ? R.goal : R.error },
          { label: "finger moving", value: geoErrDeg > 6 ? `finger ${activeRepositionIdx + 1}` : "none", color: R.plan },
        ]}
      />
      <Legend
        x={448}
        y={28}
        items={[
          { color: R.goal, label: "teacher" },
          { color: R.signal, label: "student, holding finger" },
          { color: R.error, label: "no adaptation" },
        ]}
      />
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 8.3 · A stiff arm and a soft arm
// ---------------------------------------------------------------------------
type ImpMode = "var_imp" | "stiff";

export function Rrl8_3() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [mode, setMode] = useState<ImpMode>("var_imp");
  const [visErrMm, setVisErrMm] = useState(2.6);
  const [u, setU] = useState(0.55);
  const [playing, toggle] = useReducer((p) => !p, true);

  useRafLoop(
    (dt) => {
      setU((p) => (p + dt * 0.32) % 1);
    },
    { playing: playing && inView && !reduced },
  );

  // Simulate insertion profile over u in [0, 1]
  const evalStep = useMemo(() => {
    return (t: number) => {
      const absErr = Math.abs(visErrMm);
      const jammedAtRim = mode === "stiff" && absErr > 0.45;
      if (jammedAtRim) {
        const z = clamp(t * 2.4, 0, 0.36); // stops at chamfer rim!
        const x = visErrMm;
        const kp = 1500;
        const force = t < 0.15 ? 2 : clamp(14 + (absErr * 16) * clamp((t - 0.15) * 4, 0, 1), 4, 58);
        return { z, x, kp, force, status: force > 45 ? "stuck" : "at the rim" };
      }
      // Variable impedance: chamfer contact -> drop Kp -> slide to 0 -> stiffen axial Z -> seat!
      const contactPhase = clamp((t - 0.18) / 0.38, 0, 1);
      const seatPhase = clamp((t - 0.52) / 0.4, 0, 1);
      const x = lerp(visErrMm, 0, Math.pow(contactPhase, 0.85));
      const z = t < 0.18 ? t * 1.8 : 0.32 + seatPhase * 0.68;
      const kp = t < 0.18 ? 650 : t < 0.56 ? 140 : lerp(140, 1100, seatPhase);
      const force = t < 0.18 ? 1.2 : t < 0.56 ? 3.5 + absErr * 2.1 : 6.0 + seatPhase * 4.2;
      return { z, x, kp, force, status: seatPhase > 0.85 ? "in place" : "searching" };
    };
  }, [mode, visErrMm]);

  const cur = evalStep(u);

  const { forcePath, kpPath } = useMemo(() => {
    const fPts: string[] = [];
    const kPts: string[] = [];
    for (let i = 0; i <= 50; i++) {
      const t = i / 50;
      const s = evalStep(t);
      const px = lerp(438, 682, t);
      fPts.push(`${i === 0 ? "M" : "L"} ${px.toFixed(1)} ${lerp(244, 146, clamp(s.force / 60, 0, 1)).toFixed(1)}`);
      kPts.push(`${i === 0 ? "M" : "L"} ${px.toFixed(1)} ${lerp(386, 304, clamp(s.kp / 1600, 0, 1)).toFixed(1)}`);
    }
    return { forcePath: fPts.join(" "), kpPath: kPts.join(" ") };
  }, [evalStep]);

  // Macro cutaway coordinates (socket centered at x = 212, rim y = 264, floor y = 368)
  const holeCx = 212;
  const rimY = 264;
  const floorY = 368;
  const pxScale = 16; // 16 px per mm -> 0.2 mm clearance is visible cleanly!
  const pegX = holeCx + cur.x * pxScale;
  const pegBotY = lerp(196, floorY - 6, cur.z);
  const pegW = 72; // 12.0 mm scaled visually around bore 76px (gap = 2px each side)

  return (
    <Stage
      innerRef={ref}
      title="Fig 8.3 · A stiff arm and a soft arm"
      ariaLabel={`${mode} assembly with ${visErrMm.toFixed(1)} mm visual error: peak force ${cur.force.toFixed(1)} N, status ${cur.status}`}
      controls={
        <>
          <Tabs
            value={mode}
            onChange={setMode}
            options={[
              { id: "var_imp", label: "Changes its stiffness" },
              { id: "stiff", label: "Always stiff" },
            ]}
          />
          <Slider label="Camera error" min={-3.0} max={3.0} step={0.2} value={visErrMm} onChange={setVisErrMm} fmt={(v) => `${v >= 0 ? "+" : ""}${v.toFixed(1)} mm`} />
          <Transport playing={playing} onPlay={toggle} onStep={() => setU((p) => (p + 0.05) % 1)} onReset={() => setU(0.1)} />
        </>
      }
    >
      {/* Left Macro Cutaway */}
      <rect x={20} y={114} width={384} height={294} rx={2} fill={R.card} stroke={R.line} />
      {/* Socket walls with 45 deg chamfer */}
      <polygon
        points={`114,244 156,244 174,264 174,368 250,368 250,264 268,244 310,244 310,392 114,392`}
        fill="#fff"
        stroke={R.ink}
        strokeWidth={2}
      />
      <text x={212} y={384} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.world}>
        hole with 0.2 mm of play
      </text>

      <clipPath id="rrl83-clip">
        <rect x={22} y={116} width={380} height={290} />
      </clipPath>
      <g clipPath="url(#rrl83-clip)">
      {/* Peg */}
      <rect
        x={pegX - pegW / 2}
        y={pegBotY - 118}
        width={pegW}
        height={118}
        rx={2}
        fill={cur.force > 45 ? R.fillRed : R.fillBlue}
        stroke={cur.force > 45 ? R.error : R.signal}
        strokeWidth={2.5}
      />
      {/* Variable compliance spring indicator inside wrist */}
      <line x1={pegX} y1={118} x2={pegX} y2={pegBotY - 118} stroke={R.plan} strokeWidth={clamp(cur.kp / 260, 1.5, 6)} strokeDasharray="4 3" />
      </g>
      {cur.force > 20 && (
        <text x={212} y={404} textAnchor="middle" fontFamily={MONO} fontSize={13} fontWeight={700} fill={R.error}>
          The peg is stuck on the rim.
        </text>
      )}
      {cur.status === "in place" && (
        <text x={212} y={404} textAnchor="middle" fontFamily={MONO} fontSize={13} fontWeight={700} fill={R.goal}>
          The peg is in place.
        </text>
      )}

      {/* Right Top: Contact Force */}
      <rect x={418} y={114} width={280} height={148} rx={2} fill={R.card} stroke={R.line} />
      <text x={432} y={134} fontFamily={MONO} fontSize={11.5} fill={R.world}>
        Force over time, limit 45 N
      </text>
      <line x1={438} y1={244} x2={682} y2={244} stroke={R.line} strokeWidth={1.2} />
      <line x1={438} y1={lerp(244, 146, 45 / 60)} x2={682} y2={lerp(244, 146, 45 / 60)} stroke={R.error} strokeWidth={1.3} strokeDasharray="4 3" />
      <path d={forcePath} fill="none" stroke={mode === "stiff" && Math.abs(visErrMm) > 0.45 ? R.error : R.signal} strokeWidth={2.6} />
      <circle cx={lerp(438, 682, u)} cy={lerp(244, 146, clamp(cur.force / 60, 0, 1))} r={4.5} fill={R.ink} />

      {/* Right Bottom: Learned Stiffness Kp */}
      <rect x={418} y={272} width={280} height={136} rx={2} fill={R.card} stroke={R.line} />
      <text x={432} y={292} fontFamily={MONO} fontSize={11.5} fill={R.world}>
        Stiffness over time
      </text>
      <line x1={438} y1={386} x2={682} y2={386} stroke={R.line} strokeWidth={1.2} />
      <path d={kpPath} fill="none" stroke={R.plan} strokeWidth={2.6} />
      <circle cx={lerp(438, 682, u)} cy={lerp(386, 304, clamp(cur.kp / 1600, 0, 1))} r={4.5} fill={R.plan} />

      <Readout
        x={24}
        y={28}
        rows={[
          { label: "force", value: `${cur.force.toFixed(1)} N`, color: cur.force > 45 ? R.error : R.goal },
          { label: "stiffness Kp", value: `${Math.round(cur.kp)} N/m`, color: R.plan },
          { label: "the peg is", value: cur.status, color: cur.force > 45 ? R.error : R.signal },
        ]}
      />
      <Legend
        x={448}
        y={28}
        items={[
          { color: R.signal, label: "peg, force" },
          { color: R.plan, label: "stiffness" },
          { color: R.error, label: "limit of 45 N", dash: true },
        ]}
      />
      <line x1={174} y1={rimY} x2={174} y2={rimY} stroke="none" />
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 8.4 · No walking through walls
// ---------------------------------------------------------------------------
type SapuMode = "sapu" | "soft_sdf" | "hard";

export function Rrl8_4() {
  const { ref } = useStageVisibility();
  const [mode, setMode] = useState<SapuMode>("sapu");
  const [epochPct, setEpochPct] = useState(65);
  const [beta, setBeta] = useState(1400);

  const p = epochPct / 100;
  // Penetration depth (mm): Soft SDF stays high (~1.9 mm), Hard contact stays ~0 but fails to discover socket early, SAPU anneals from 1.7mm -> 0.08mm
  const penMm =
    mode === "soft_sdf"
      ? 1.9 - 0.15 * p
      : mode === "hard"
        ? 0.05
        : 1.75 * Math.exp(-3.1 * p) + 0.05;
  const sapuWeight = mode === "sapu" ? Math.exp((-beta * (penMm * 0.001))) : mode === "soft_sdf" ? 1.0 : 1.0;

  const evalSuccess = (m: SapuMode, ep: number) => {
    if (m === "hard") return 8 + 14 * ep; // stuck outside bore
    if (m === "soft_sdf") return 18 + 12 * ep * (1 - 0.4 * ep); // fails sim-to-real transfer!
    return 14 + 81 * (1 / (1 + Math.exp(-9 * (ep - 0.45))));
  };
  const realSuccess = evalSuccess(mode, p);

  const { penPath, succPath } = useMemo(() => {
    const pPts: string[] = [];
    const sPts: string[] = [];
    for (let i = 0; i <= 40; i++) {
      const ep = i / 40;
      const pm = mode === "soft_sdf" ? 1.9 - 0.15 * ep : mode === "hard" ? 0.05 : 1.75 * Math.exp(-3.1 * ep) + 0.05;
      const su = evalSuccess(mode, ep);
      const px = lerp(438, 682, ep);
      pPts.push(`${i === 0 ? "M" : "L"} ${px.toFixed(1)} ${lerp(244, 146, clamp(pm / 2.2, 0, 1)).toFixed(1)}`);
      sPts.push(`${i === 0 ? "M" : "L"} ${px.toFixed(1)} ${lerp(386, 294, clamp(su / 100, 0, 1)).toFixed(1)}`);
    }
    return { penPath: pPts.join(" "), succPath: sPts.join(" ") };
  }, [mode]);

  // Visual peg overlap inside socket wall
  const pegOffsetX = mode === "hard" ? -42 : penMm * 14;
  const pegDepthY = mode === "hard" ? 246 : lerp(272, 358, p);

  return (
    <Stage
      innerRef={ref}
      title="Fig 8.4 · No walking through walls"
      ariaLabel={`${mode} at ${epochPct}% curriculum: SDF penetration ${penMm.toFixed(2)} mm, SAPU weight ${sapuWeight.toFixed(2)}, real transfer ${realSuccess.toFixed(0)}%`}
      controls={
        <>
          <Tabs
            value={mode}
            onChange={setMode}
            options={[
              { id: "sapu", label: "Weighted (SAPU)" },
              { id: "soft_sdf", label: "Soft walls" },
              { id: "hard", label: "Hard walls" },
            ]}
          />
          <Slider label="Progress" min={0} max={100} step={5} value={epochPct} onChange={setEpochPct} fmt={(v) => `${v}%`} />
          <Slider label="Strictness β" min={500} max={2500} step={100} value={beta} onChange={setBeta} />
        </>
      }
    >
      {/* Left SDF Field & Peg Overlap */}
      <rect x={20} y={114} width={384} height={294} rx={2} fill={R.card} stroke={R.line} />
      {/* SDF contour rings around socket */}
      {[28, 18, 9].map((pad, idx) => (
        <rect
          key={pad}
          x={168 - pad}
          y={254 - pad * 0.5}
          width={88 + pad * 2}
          height={122 + pad}
          rx={2}
          fill="none"
          stroke={R.signal}
          strokeWidth={1}
          strokeDasharray="3 3"
          opacity={0.25 + idx * 0.15}
        />
      ))}

      {/* Socket */}
      <polygon
        points={`116,254 168,254 168,366 256,366 256,254 308,254 308,392 116,392`}
        fill="#fff"
        stroke={R.ink}
        strokeWidth={2.5}
      />

      {/* Peg */}
      <rect
        x={174 + pegOffsetX}
        y={pegDepthY - 110}
        width={76}
        height={110}
        rx={2}
        fill={R.fillBlue}
        stroke={R.signal}
        strokeWidth={2.2}
      />

      {/* Highlighted interpenetration overlap on right wall */}
      {pegOffsetX > 6 && (
        <rect
          x={256}
          y={Math.max(254, pegDepthY - 110)}
          width={pegOffsetX - 6}
          height={Math.max(0, Math.min(366, pegDepthY) - Math.max(254, pegDepthY - 110))}
          fill={R.error}
          opacity={0.55}
        />
      )}
      <text x={212} y={404} textAnchor="middle" fontFamily={MONO} fontSize={11.5} fill={penMm > 0.4 ? R.error : R.goal}>
        {penMm > 0.4 ? `${penMm.toFixed(2)} mm inside the wall` : `Only ${penMm.toFixed(2)} mm inside the wall`}
      </text>

      {/* Right Top: SDF Penetration */}
      <rect x={418} y={114} width={280} height={148} rx={2} fill={R.card} stroke={R.line} />
      <text x={432} y={134} fontFamily={MONO} fontSize={11.5} fill={R.world}>
        Depth inside the wall
      </text>
      <line x1={438} y1={244} x2={682} y2={244} stroke={R.line} strokeWidth={1.2} />
      <path d={penPath} fill="none" stroke={R.error} strokeWidth={2.5} />
      <circle cx={lerp(438, 682, p)} cy={lerp(244, 146, clamp(penMm / 2.2, 0, 1))} r={4.5} fill={R.error} />

      {/* Right Bottom: Real Transfer Success */}
      <rect x={418} y={272} width={280} height={136} rx={2} fill={R.card} stroke={R.line} />
      <text x={432} y={292} fontFamily={MONO} fontSize={11.5} fill={R.world}>
        Success on the real robot
      </text>
      <line x1={438} y1={386} x2={682} y2={386} stroke={R.line} strokeWidth={1.2} />
      <path d={succPath} fill="none" stroke={R.goal} strokeWidth={2.5} />
      <circle cx={lerp(438, 682, p)} cy={lerp(386, 294, clamp(realSuccess / 100, 0, 1))} r={4.5} fill={R.goal} />

      <Readout
        x={24}
        y={28}
        rows={[
          { label: "inside the wall", value: `${penMm.toFixed(2)} mm`, color: penMm > 0.4 ? R.error : R.goal },
          { label: "weight of step", value: sapuWeight.toFixed(2), color: R.plan },
          { label: "real success", value: `${realSuccess.toFixed(0)}%`, color: realSuccess > 70 ? R.goal : R.error },
        ]}
      />
      <Legend
        x={448}
        y={28}
        items={[
          { color: R.signal, label: "peg" },
          { color: R.error, label: "inside the wall" },
          { color: R.goal, label: "success in reality" },
        ]}
      />
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 8.5 · Not too tight, not too loose
// ---------------------------------------------------------------------------
type TactileMode = "visuotactile" | "high_grip" | "low_grip";

export function Rrl8_5() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [mode, setMode] = useState<TactileMode>("visuotactile");
  const [mu, setMu] = useState(0.28);
  const [fCrush, setFCrush] = useState(14.5);
  const [phase, setPhase] = useState(0.45);
  const [playing, toggle] = useReducer((p) => !p, true);

  useRafLoop(
    (dt) => {
      setPhase((p) => (p + dt * 0.42) % 1);
    },
    { playing: playing && inView && !reduced },
  );

  // 0.45 kg fragile cylinder -> mg = 4.41 N -> two-jaw pinch fMin = mg / (2*mu)
  const mg = 4.41;
  const fMin = mg / (2 * mu);
  const fSafeTarget = Math.min(fCrush - 0.8, fMin * 1.18);

  const fnCur =
    mode === "high_grip"
      ? 21.0
      : mode === "low_grip"
        ? 5.2
        : phase < 0.25
          ? lerp(4.8, fMin * 1.05, phase / 0.25)
          : lerp(fMin * 1.05, fSafeTarget, clamp((phase - 0.25) / 0.35, 0, 1));

  const slipping = fnCur < fMin;
  const crushed = fnCur > fCrush;
  const shearMag = clamp(fMin / Math.max(fnCur, 1.5), 0.15, 1.35);

  // Left cylinder lift height & jaw squeeze
  const liftY = slipping ? 292 + clamp((phase - 0.2) * 38, 0, 44) : 254 - Math.sin(phase * Math.PI) * 28;
  const cylRx = crushed ? 24 : 30;
  const jawGap = cylRx + 3;

  // 7x7 GelSight marker grid (center panel: x 222..386, y 160..324)
  const gridOriginX = 244;
  const gridOriginY = 178;
  const gridStep = 20;

  return (
    <Stage
      innerRef={ref}
      title="Fig 8.5 · Not too tight, not too loose"
      ariaLabel={`${mode} grip at friction ${mu.toFixed(2)}: normal force ${fnCur.toFixed(1)} N, safe corridor [${fMin.toFixed(1)}, ${fCrush.toFixed(1)}] N`}
      controls={
        <>
          <Tabs
            value={mode}
            onChange={setMode}
            options={[
              { id: "visuotactile", label: "Feels the slip" },
              { id: "high_grip", label: "Always 21 N" },
              { id: "low_grip", label: "Always 5.2 N" },
            ]}
          />
          <Slider label="Friction μ" min={0.16} max={0.55} step={0.02} value={mu} onChange={setMu} fmt={(v) => v.toFixed(2)} />
          <Slider label="Breaks at" min={10} max={24} step={0.5} value={fCrush} onChange={setFCrush} fmt={(v) => `${v.toFixed(1)} N`} />
          <Transport playing={playing} onPlay={toggle} onStep={() => setPhase((p) => (p + 0.06) % 1)} onReset={() => setPhase(0.1)} />
        </>
      }
    >
      {/* Left Gripper + Fragile Cylinder */}
      <rect x={20} y={114} width={174} height={294} rx={2} fill={R.card} stroke={R.line} />
      <rect
        x={107 - cylRx}
        y={liftY}
        width={cylRx * 2}
        height={82}
        rx={2}
        fill={crushed ? R.fillRed : slipping ? R.fillAmber : R.fillBlue}
        stroke={crushed ? R.error : slipping ? R.plan : R.signal}
        strokeWidth={2.5}
      />
      <rect x={107 - jawGap - 14} y={248} width={14} height={58} rx={2} fill={R.ink} />
      <rect x={107 + jawGap} y={248} width={14} height={58} rx={2} fill={R.ink} />
      <text x={107} y={136} textAnchor="middle" fontFamily={MONO} fontSize={11} fontWeight={700} fill={crushed ? R.error : slipping ? R.plan : R.goal}>
        {crushed ? "crushed" : slipping ? "slips down" : "held safely"}
      </text>

      {/* Center GelSight 7x7 Optical Shear Pad */}
      <rect x={204} y={114} width={200} height={294} rx={2} fill={R.card} stroke={R.line} />
      <text x={304} y={136} textAnchor="middle" fontFamily={MONO} fontSize={11.5} fill={R.world}>
        What the fingertip feels
      </text>
      <rect x={224} y={154} width={160} height={164} rx={2} fill="#fff" stroke={R.ink} strokeWidth={1.8} />
      {Array.from({ length: 7 }).map((_, rIdx) =>
        Array.from({ length: 7 }).map((__, cIdx) => {
          const mx = gridOriginX + cIdx * gridStep;
          const my = gridOriginY + rIdx * gridStep;
          // Annular Cattaneo-Mindlin micro-slip grows radially from center (3, 3)
          const rad = Math.hypot(cIdx - 3, rIdx - 3) / 4.25;
          const ux = (cIdx - 3) * 1.1 * shearMag * rad;
          const uy = (3.5 + 8.5 * rad) * shearMag;
          const col = shearMag > 0.95 ? R.error : shearMag > 0.72 ? R.plan : R.signal;
          return (
            <g key={`${rIdx}-${cIdx}`}>
              <circle cx={mx} cy={my} r={1.8} fill={R.world} opacity={0.5} />
              <line x1={mx} y1={my} x2={mx + ux} y2={my + uy} stroke={col} strokeWidth={1.6} strokeLinecap="round" />
            </g>
          );
        }),
      )}
      <text x={304} y={346} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.world}>
        Sign of slipping: {shearMag.toFixed(2)}
      </text>
      <text x={304} y={368} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={slipping || crushed ? R.error : R.goal}>
        {crushed ? "The fingers press too hard." : shearMag > 0.92 ? "Press a little harder." : "The object is held."}
      </text>

      {/* Right Safe Force Corridor Plot */}
      <rect x={414} y={114} width={284} height={294} rx={2} fill={R.card} stroke={R.line} />
      <text x={428} y={136} fontFamily={MONO} fontSize={11.5} fill={R.world}>
        Force of the fingers over time
      </text>
      {/* Vertical force axis 0..25 N across y: 376 -> 158 */}
      <rect
        x={448}
        y={lerp(376, 158, clamp(fCrush / 25, 0, 1))}
        width={228}
        height={Math.max(4, lerp(376, 158, clamp(fMin / 25, 0, 1)) - lerp(376, 158, clamp(fCrush / 25, 0, 1)))}
        fill={R.fillGreen}
        opacity={0.75}
      />
      <line x1={448} y1={lerp(376, 158, clamp(fCrush / 25, 0, 1))} x2={676} y2={lerp(376, 158, clamp(fCrush / 25, 0, 1))} stroke={R.error} strokeWidth={1.6} strokeDasharray="4 3" />
      <line x1={448} y1={lerp(376, 158, clamp(fMin / 25, 0, 1))} x2={676} y2={lerp(376, 158, clamp(fMin / 25, 0, 1))} stroke={R.plan} strokeWidth={1.6} strokeDasharray="4 3" />

      {/* Live Fn bar / indicator */}
      <line x1={448} y1={lerp(376, 158, clamp(fnCur / 25, 0, 1))} x2={676} y2={lerp(376, 158, clamp(fnCur / 25, 0, 1))} stroke={crushed ? R.error : slipping ? R.plan : R.signal} strokeWidth={3} />
      <circle cx={lerp(448, 676, phase)} cy={lerp(376, 158, clamp(fnCur / 25, 0, 1))} r={5.5} fill={R.ink} stroke={R.card} strokeWidth={1.5} />

      <text x={452} y={lerp(376, 158, clamp(fCrush / 25, 0, 1)) - 6} fontFamily={MONO} fontSize={11} fill={R.error}>
        breaks at {fCrush.toFixed(1)} N
      </text>
      <text x={452} y={lerp(376, 158, clamp(fMin / 25, 0, 1)) + 13} fontFamily={MONO} fontSize={11} fill={R.ink}>
        slips below {fMin.toFixed(1)} N
      </text>

      <Readout
        x={24}
        y={28}
        rows={[
          { label: "force", value: `${fnCur.toFixed(1)} N`, color: crushed ? R.error : slipping ? R.plan : R.signal },
          { label: "safe range", value: `${fMin.toFixed(1)} to ${fCrush.toFixed(1)} N`, color: R.goal },
          { label: "the object is", value: crushed ? "crushed" : slipping ? "slipping" : "held", color: crushed ? R.error : slipping ? R.plan : R.goal },
        ]}
      />
      <Legend
        x={448}
        y={28}
        items={[
          { color: R.goal, label: "safe range" },
          { color: R.signal, label: "force of the fingers" },
          { color: R.error, label: "too much" },
        ]}
      />
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 8.6 · Eight learners copy from the best
// ---------------------------------------------------------------------------
type WorkerGen = {
  score: number[];
  wRot: number[];
  entropy: number[];
  replacedFrom: (number | null)[];
};

function buildDexPbtHistory(mutScale: number): WorkerGen[] {
  const rng = mulberry32(8061 + Math.round(mutScale * 100));
  const nWorkers = 8;
  const nGens = 13;
  const workers: WorkerGen[] = Array.from({ length: nWorkers }, (_, w) => ({
    score: [4 + w * 0.7],
    wRot: [Number((0.25 + (w / 7) * 0.65).toFixed(2))],
    entropy: [Number((0.015 - (w / 14) * 0.01).toFixed(4))],
    replacedFrom: [null],
  }));

  for (let g = 1; g < nGens; g++) {
    // Advance each worker's score based on current wRot & entropy appropriateness for stage g
    const idealWRot = lerp(0.35, 1.35, g / (nGens - 1));
    const idealEnt = lerp(0.014, 0.0012, g / (nGens - 1));

    const nextScores = workers.map((wk) => {
      const prev = wk.score[g - 1];
      const wR = wk.wRot[g - 1];
      const ent = wk.entropy[g - 1];
      const fit = Math.exp(-2.2 * Math.pow(wR - idealWRot, 2)) * Math.exp(-3200 * Math.pow(ent - idealEnt, 2));
      const gain = (1.8 + 8.4 * fit) * (0.85 + 0.3 * rng());
      return clamp(prev + gain, 2, 100);
    });

    // Rank workers and apply tournament replacement to bottom 2 from top 2 after gen 2
    const order = nextScores.map((s, idx) => ({ s, idx })).sort((a, b) => a.s - b.s);
    for (let w = 0; w < nWorkers; w++) {
      workers[w].score.push(nextScores[w]);
      workers[w].wRot.push(workers[w].wRot[g - 1]);
      workers[w].entropy.push(workers[w].entropy[g - 1]);
      workers[w].replacedFrom.push(null);
    }
    if (g >= 2 && g < nGens - 1) {
      for (let k = 0; k < 2; k++) {
        const loser = order[k].idx;
        const donor = order[nWorkers - 1 - k].idx;
        if (nextScores[donor] - nextScores[loser] > 5) {
          workers[loser].score[g] = nextScores[donor] - 1.2;
          const multR = rng() > 0.4 ? 1 + mutScale * 0.35 : 1 - mutScale * 0.25;
          const multE = rng() > 0.35 ? 1 - mutScale * 0.32 : 1 + mutScale * 0.2;
          workers[loser].wRot[g] = Number(clamp(workers[donor].wRot[g] * multR, 0.2, 1.8).toFixed(2));
          workers[loser].entropy[g] = Number(clamp(workers[donor].entropy[g] * multE, 0.0006, 0.02).toFixed(4));
          workers[loser].replacedFrom[g] = donor;
        }
      }
    }
  }
  return workers;
}

export function Rrl8_6() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [gen, setGen] = useState(10);
  const [mutScale, setMutScale] = useState(0.75);
  const [selectedW, setSelectedW] = useState(0);
  const [playing, toggle] = useReducer((p) => !p, true);

  const history = useMemo(() => buildDexPbtHistory(mutScale), [mutScale]);

  useRafLoop(
    (dt) => {
      setGen((g) => {
        const next = g + dt * 1.4;
        return next > 12 ? 0 : next;
      });
    },
    { playing: playing && inView && !reduced },
  );

  const curGenIdx = clamp(Math.floor(gen), 0, 12);
  const ppoPlateau = (g: number) => 4 + 44 * (1 - Math.exp(-g * 0.45));

  // Best lineage at current gen
  let bestIdx = 0;
  let bestScore = -1;
  history.forEach((w, i) => {
    if (w.score[curGenIdx] > bestScore) {
      bestScore = w.score[curGenIdx];
      bestIdx = i;
    }
  });

  const sel = history[selectedW];
  const plotX = (g: number) => lerp(46, 408, g / 12);
  const plotY = (s: number) => lerp(374, 142, clamp(s / 100, 0, 1));

  const plateauPath = Array.from({ length: 13 }, (_, g) => `${g === 0 ? "M" : "L"} ${plotX(g).toFixed(1)} ${plotY(ppoPlateau(g)).toFixed(1)}`).join(" ");

  return (
    <Stage
      innerRef={ref}
      title="Fig 8.6 · Eight learners copy from the best"
      ariaLabel={`DexPBT at generation ${curGenIdx}: best worker W${bestIdx + 1} score ${bestScore.toFixed(1)}, fixed PPO plateau ${ppoPlateau(curGenIdx).toFixed(1)}`}
      controls={
        <>
          <Slider label="Size of changes" min={0.2} max={1.2} step={0.1} value={mutScale} onChange={setMutScale} fmt={(v) => `${v.toFixed(1)}×`} />
          <Transport
            playing={playing}
            onPlay={toggle}
            onStep={() => setGen((g) => (Math.floor(g) + 1) % 13)}
            stepLabel="Step"
            onReset={() => setGen(0)}
          />
        </>
      }
    >
      {/* Left Plot: 8 Population Lineages */}
      <rect x={20} y={114} width={412} height={294} rx={2} fill={R.card} stroke={R.line} />
      <text x={34} y={134} fontFamily={MONO} fontSize={11.5} fill={R.world}>
        Score of the eight learners
      </text>
      <line x1={46} y1={374} x2={408} y2={374} stroke={R.line} strokeWidth={1.2} />
      <line x1={46} y1={142} x2={46} y2={374} stroke={R.line} strokeWidth={1.2} />

      {/* Fixed PPO plateau baseline */}
      <path d={plateauPath} fill="none" stroke={R.error} strokeWidth={2} strokeDasharray="5 4" />

      {/* 8 Worker Curves + Tournament Arrows */}
      {history.map((wk, wIdx) => {
        const isSel = wIdx === selectedW;
        const isBest = wIdx === bestIdx;
        const path = wk.score
          .slice(0, curGenIdx + 1)
          .map((s, g) => `${g === 0 ? "M" : "L"} ${plotX(g).toFixed(1)} ${plotY(s).toFixed(1)}`)
          .join(" ");
        const col = isBest ? R.goal : isSel ? R.signal : R.world;
        return (
          <g key={wIdx}>
            <path
              d={path}
              fill="none"
              stroke={col}
              strokeWidth={isBest || isSel ? 2.8 : 1.3}
              opacity={isBest || isSel ? 1 : 0.45}
            />
            {wk.replacedFrom.slice(0, curGenIdx + 1).map((donor, g) => {
              if (donor === null) return null;
              const x = plotX(g);
              const yFrom = plotY(history[donor].score[g]);
              const yTo = plotY(wk.score[g]);
              return (
                <g key={g} opacity={0.75}>
                  {svgArrow(x, yFrom, x, yTo + 4, R.plan, 1.5, 5)}
                </g>
              );
            })}
          </g>
        );
      })}
      <line x1={plotX(curGenIdx)} y1={140} x2={plotX(curGenIdx)} y2={376} stroke={R.ink} strokeWidth={1.2} opacity={0.45} />
      <text x={227} y={396} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.world}>
        generation 0 to 12 (gold: copies a better learner)
      </text>

      {/* Right Panel: Clickable Worker Roster + Selected Hyperparameters */}
      <rect x={444} y={114} width={254} height={294} rx={2} fill={R.card} stroke={R.line} />
      <text x={458} y={134} fontFamily={MONO} fontSize={11.5} fill={R.world}>
        Generation {curGenIdx}: select a learner
      </text>
      {history.map((wk, wIdx) => {
        const y = 148 + wIdx * 23;
        const isSel = wIdx === selectedW;
        const sc = wk.score[curGenIdx];
        const rep = wk.replacedFrom[curGenIdx] !== null;
        return (
          <g key={wIdx} style={{ cursor: "pointer" }} onClick={() => setSelectedW(wIdx)}>
            <rect
              x={456}
              y={y}
              width={230}
              height={19}
              rx={2}
              fill={isSel ? R.fillBlue : "#fff"}
              stroke={isSel ? R.signal : R.line}
            />
            <text x={464} y={y + 13} fontFamily={MONO} fontSize={11} fontWeight={600} fill={wIdx === bestIdx ? R.goal : R.ink}>
                      {wIdx + 1}
            </text>
            <rect x={496} y={y + 5} width={110 * clamp(sc / 100, 0, 1)} height={8} rx={2} fill={wIdx === bestIdx ? R.goal : R.signal} opacity={0.85} />
            <text x={614} y={y + 13} fontFamily={MONO} fontSize={11} fill={R.ink}>
              {sc.toFixed(0)}{rep ? ", copied" : ""}
            </text>
          </g>
        );
      })}

      {/* Selected Worker Hyperparameter Card */}
      <rect x={456} y={338} width={230} height={60} rx={2} fill="#fff" stroke={R.line} />
      <text x={466} y={356} fontFamily={MONO} fontSize={11} fontWeight={700} fill={R.signal}>
        Learner {selectedW + 1}
      </text>
      <text x={466} y={373} fontFamily={MONO} fontSize={11} fill={R.ink}>
        reward {sel.wRot[curGenIdx].toFixed(2)}, exploration {sel.entropy[curGenIdx].toFixed(4)}
      </text>
      <text x={466} y={389} fontFamily={MONO} fontSize={11} fill={R.world}>
        {sel.replacedFrom[curGenIdx] !== null ? `copied from learner ${sel.replacedFrom[curGenIdx]! + 1}` : "continues on its own"}
      </text>

      <Readout
        x={24}
        y={28}
        rows={[
          { label: "generation", value: `${curGenIdx} of 12`, color: R.ink },
          { label: "best learner", value: `${bestIdx + 1}, score ${bestScore.toFixed(0)}`, color: R.goal },
          { label: "single learner", value: `score ${ppoPlateau(curGenIdx).toFixed(0)}`, color: R.error },
        ]}
      />
      <Legend
        x={448}
        y={28}
        items={[
          { color: R.goal, label: "best learner" },
          { color: R.plan, label: "copied and changed" },
          { color: R.error, label: "one learner, fixed settings", dash: true },
        ]}
      />
    </Stage>
  );
}
