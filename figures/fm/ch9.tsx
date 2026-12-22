"use client";

import { useReducer, useRef, useState } from "react";
import {
  R,
  MONO,
  Btn,
  Slider,
  Tabs,
  Stage,
  Transport,
  Readout,
  Legend,
  svgArrow,
  svgPoint,
  useRafLoop,
  usePrefersReducedMotion,
  useStageVisibility,
  clamp,
  lerp,
  mulberry32,
  type V3,
  type Quat,
  type Prim3D,
  type Camera3D,
  v3,
  quat,
  project,
  groundDrag,
  seg3,
  dot3,
  label3,
  grid3,
  box3,
  ring3,
  Scene3D,
  useOrbit,
} from "../kit";

const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;

// Build a 3x3 rotation matrix (row-major) from a unit quaternion (w, x, y, z)
function mat3FromQuat(q: Quat): number[][] {
  const [w, x, y, z] = q;
  return [
    [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
    [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
    [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)],
  ];
}

function mulMat3(A: number[][], B: number[][]): number[][] {
  const out = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ];
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      out[i][j] = A[i][0] * B[0][j] + A[i][1] * B[1][j] + A[i][2] * B[2][j];
    }
  }
  return out;
}

function transpose3(A: number[][]): number[][] {
  return [
    [A[0][0], A[1][0], A[2][0]],
    [A[0][1], A[1][1], A[2][1]],
    [A[0][2], A[1][2], A[2][2]],
  ];
}

// ===========================================================================
// Fig 9.1 · A scene made of soft ellipsoids
// True 3D ellipsoids with interactive camera-ray slicer computing exact
// Σ' = J W Σ Wᵀ Jᵀ 2D ellipses and continuous transmittance T(s).
// ===========================================================================

type Splat3DCfg = {
  id: number;
  name: string;
  pos: V3;
  yawDeg: number;
  pitchDeg: number;
  sx: number;
  sy: number;
  sz: number;
  alpha: number;
  color: string;
  rgb: [number, number, number];
};

const INIT_SPLATS_3D: Splat3DCfg[] = [
  {
    id: 0,
    name: "G1 Front",
    pos: [-0.26, -0.32, 0.34],
    yawDeg: 22,
    pitchDeg: -16,
    sx: 0.24,
    sy: 0.13,
    sz: 0.16,
    alpha: 0.62,
    color: R.signal,
    rgb: [0.2, 0.5, 0.95],
  },
  {
    id: 1,
    name: "G2 Mid",
    pos: [0.02, 0.04, 0.28],
    yawDeg: -28,
    pitchDeg: 24,
    sx: 0.28,
    sy: 0.12,
    sz: 0.18,
    alpha: 0.54,
    color: R.plan,
    rgb: [0.9, 0.55, 0.15],
  },
  {
    id: 2,
    name: "G3 Back",
    pos: [0.3, 0.36, 0.24],
    yawDeg: 14,
    pitchDeg: 10,
    sx: 0.25,
    sy: 0.15,
    sz: 0.2,
    alpha: 0.8,
    color: R.goal,
    rgb: [0.2, 0.8, 0.45],
  },
  {
    id: 3,
    name: "G4 Side",
    pos: [-0.34, 0.28, 0.14],
    yawDeg: 45,
    pitchDeg: -8,
    sx: 0.22,
    sy: 0.11,
    sz: 0.1,
    alpha: 0.48,
    color: R.world,
    rgb: [0.55, 0.6, 0.68],
  },
];

// Build camera world-to-cam rotation matrix consistent with shared.tsx project()
function camViewRot(yawDeg: number, pitchDeg: number): number[][] {
  const ya = rad(yawDeg);
  const pa = rad(pitchDeg);
  // x_cam = x*cos(ya) - y*sin(ya)
  // y_cam (up) = z*cos(pa) + (x*sin(ya) + y*cos(ya))*sin(pa)
  // z_cam (depth into scene) = -y_rot*cos(pa) + z*sin(pa)
  const cy = Math.cos(ya);
  const sy = Math.sin(ya);
  const cp = Math.cos(pa);
  const sp = Math.sin(pa);
  return [
    [cy, -sy, 0],
    [sy * sp, cy * sp, cp],
    [-sy * cp, -cy * cp, sp],
  ];
}

export function Fm9_1() {
  const { ref } = useStageVisibility();
  const orbit = useOrbit(-32, 22);
  const [sel, setSel] = useState<number>(0);
  const [splats, setSplats] = useState<Splat3DCfg[]>(INIT_SPLATS_3D);
  const [rayOffset, setRayOffset] = useState<number>(0);
  const [focalPx, setFocalPx] = useState<number>(170);

  const cur = splats[sel];
  const updateCur = (patch: Partial<Splat3DCfg>) => {
    setSplats((prev) => prev.map((s) => (s.id === sel ? { ...s, ...patch } : s)));
  };

  const cam: Camera3D = {
    yawDeg: orbit.yawDeg,
    pitchDeg: orbit.pitchDeg,
    dist: 4.5,
    fov: 5,
    zoom: 168,
    cx: 222,
    cy: 262,
    target: [0, 0, 0.22],
  };

  // Compute exact 3D covariance, camera-space center, and EWA 2D covariance Σ' = J W Σ Wᵀ Jᵀ
  const W = camViewRot(orbit.yawDeg, orbit.pitchDeg);
  const target: V3 = [0, 0, 0.22];

  // Probe ray passes through table center offset orthogonally by rayOffset
  const ya = rad(orbit.yawDeg);
  const rightVec: V3 = [Math.cos(ya), -Math.sin(ya), 0];
  const fwdVec: V3 = [-Math.sin(ya), -Math.cos(ya), 0];
  const rayCenter: V3 = v3.add(target, v3.scale(rightVec, rayOffset));
  const rayStart: V3 = v3.sub(rayCenter, v3.scale(fwdVec, 1.05));
  const rayEnd: V3 = v3.add(rayCenter, v3.scale(fwdVec, 1.05));

  type ProjectedSplat = Splat3DCfg & {
    depth: number;
    u: number;
    v: number;
    r1: number;
    r2: number;
    phiDeg: number;
    rayAlpha: number;
    sRay: number;
  };

  const projected: ProjectedSplat[] = splats.map((s) => {
    const qRot = quat.mul(
      quat.fromAxisAngle([0, 0, 1], rad(s.yawDeg)),
      quat.fromAxisAngle([0, 1, 0], rad(s.pitchDeg)),
    );
    const Rmat = mat3FromQuat(qRot);
    const S2 = [
      [s.sx * s.sx, 0, 0],
      [0, s.sy * s.sy, 0],
      [0, 0, s.sz * s.sz],
    ];
    const SigmaW = mulMat3(mulMat3(Rmat, S2), transpose3(Rmat));
    const SigmaC = mulMat3(mulMat3(W, SigmaW), transpose3(W));

    // Camera-space center relative to camera at dist 4.5 along -z_cam
    const rel = v3.sub(s.pos, target);
    const tx = W[0][0] * rel[0] + W[0][1] * rel[1] + W[0][2] * rel[2];
    const ty = W[1][0] * rel[0] + W[1][1] * rel[1] + W[1][2] * rel[2];
    const tz = 4.5 + (W[2][0] * rel[0] + W[2][1] * rel[1] + W[2][2] * rel[2]);
    const tzSafe = Math.max(tz, 1.2);

    // 2x3 EWA Jacobian J
    const j00 = focalPx / tzSafe;
    const j02 = (-focalPx * tx) / (tzSafe * tzSafe);
    const j11 = focalPx / tzSafe;
    const j12 = (-focalPx * ty) / (tzSafe * tzSafe);

    // Compute 2x2 Sigma' = J * SigmaC * J^T
    const a00 = j00 * (SigmaC[0][0] * j00 + SigmaC[0][2] * j02) + j02 * (SigmaC[2][0] * j00 + SigmaC[2][2] * j02);
    const a01 = j00 * (SigmaC[0][1] * j11 + SigmaC[0][2] * j12) + j02 * (SigmaC[2][1] * j11 + SigmaC[2][2] * j12);
    const a11 = j11 * (SigmaC[1][1] * j11 + SigmaC[1][2] * j12) + j12 * (SigmaC[2][1] * j11 + SigmaC[2][2] * j12);

    // Eigenvalues of 2x2 symmetric [[a00, a01], [a01, a11]]
    const tr = a00 + a11;
    const diff = a00 - a11;
    const disc = Math.sqrt(diff * diff + 4 * a01 * a01);
    const lam1 = Math.max((tr + disc) * 0.5, 4);
    const lam2 = Math.max((tr - disc) * 0.5, 4);
    const phiDeg = 0.5 * deg(Math.atan2(2 * a01, diff));

    // Evaluate Gaussian density at the probe ray pixel (rayU = rayOffset * focalPx / 4.5, rayV = 0)
    const uPx = (focalPx * tx) / tzSafe;
    const vPx = (-focalPx * ty) / tzSafe;
    const probeU = (focalPx * rayOffset) / 4.5;
    const du = probeU - uPx;
    const dv = 0 - vPx;
    const det = Math.max(a00 * a11 - a01 * a01, 1);
    const inv00 = a11 / det;
    const inv01 = -a01 / det;
    const inv11 = a00 / det;
    const mahal = du * du * inv00 + 2 * du * dv * inv01 + dv * dv * inv11;
    const gEval = Math.exp(-0.5 * clamp(mahal, 0, 12));
    const rayAlpha = clamp(s.alpha * gEval, 0, 0.99);

    const sRay = clamp((tzSafe - 3.3) / 2.2, 0.08, 0.92);
    return {
      ...s,
      depth: tzSafe,
      u: uPx,
      v: vPx,
      r1: clamp(Math.sqrt(lam1) * 1.45, 7, 46),
      r2: clamp(Math.sqrt(lam2) * 1.45, 5, 38),
      phiDeg,
      rayAlpha,
      sRay,
    };
  });

  // Sort front-to-back by depth along view ray
  const sorted = [...projected].sort((a, b) => a.depth - b.depth);
  const composited = sorted.reduce<{
    items: (ProjectedSplat & { tIn: number; w: number; tOut: number })[];
    T: number;
  }>(
    (acc, s) => {
      const tIn = acc.T;
      const w = tIn * s.rayAlpha;
      const tOut = tIn * (1 - s.rayAlpha);
      return {
        items: [...acc.items, { ...s, tIn, w, tOut }],
        T: tOut,
      };
    },
    { items: [], T: 1.0 },
  );
  const compItems = composited.items;
  const tBg = composited.T;

  const blendR = compItems.reduce((acc, s) => acc + s.w * s.rgb[0], 0);
  const blendG = compItems.reduce((acc, s) => acc + s.w * s.rgb[1], 0);
  const blendB = compItems.reduce((acc, s) => acc + s.w * s.rgb[2], 0);
  const hexColor = `rgb(${Math.round(clamp(blendR, 0, 1) * 255)}, ${Math.round(clamp(blendG, 0, 1) * 255)}, ${Math.round(clamp(blendB, 0, 1) * 255)})`;

  // Build 3D wireframe primitives for Scene3D
  const prims: Prim3D[] = [...grid3(0.75, 0.25, R.line)];
  for (const s of splats) {
    const qRot = quat.mul(
      quat.fromAxisAngle([0, 0, 1], rad(s.yawDeg)),
      quat.fromAxisAngle([0, 1, 0], rad(s.pitchDeg)),
    );
    const axX = quat.rotate(qRot, [1, 0, 0]);
    const axY = quat.rotate(qRot, [0, 1, 0]);
    const axZ = quat.rotate(qRot, [0, 0, 1]);
    const isSel = s.id === sel;
    // 3 orthogonal principal wireframe rings scaled by (sx, sy, sz)
    const nSeg = 22;
    const pushEllipse = (uAxis: V3, vAxis: V3, ru: number, rv: number, op: number) => {
      for (let i = 0; i < nSeg; i++) {
        const a0 = (i / nSeg) * Math.PI * 2;
        const a1 = ((i + 1) / nSeg) * Math.PI * 2;
        const p0 = v3.add(s.pos, v3.add(v3.scale(uAxis, ru * Math.cos(a0)), v3.scale(vAxis, rv * Math.sin(a0))));
        const p1 = v3.add(s.pos, v3.add(v3.scale(uAxis, ru * Math.cos(a1)), v3.scale(vAxis, rv * Math.sin(a1))));
        prims.push(seg3(p0, p1, s.color, { width: isSel ? 2.1 : 1.3, opacity: op }));
      }
    };
    pushEllipse(axX, axY, s.sx, s.sy, isSel ? 0.95 : 0.65);
    pushEllipse(axX, axZ, s.sx, s.sz, isSel ? 0.85 : 0.45);
    pushEllipse(axY, axZ, s.sy, s.sz, isSel ? 0.85 : 0.45);
    prims.push(dot3(s.pos, s.color, { r: isSel ? 4.5 : 3.2, stroke: isSel ? R.ink : undefined }));
    prims.push(label3(s.pos, `G${s.id + 1}`, s.color, { dx: 8, dy: -8, size: 12 }));
  }

  // Probe ray through 3D cloud
  prims.push(seg3(rayStart, rayEnd, R.ink, { width: 2.2, dash: "5 3" }));
  prims.push(dot3(rayStart, R.ink, { r: 4.5 }));
  prims.push(label3(rayStart, "line of sight", R.ink, { anchor: "middle", dx: 0, dy: -10, size: 12 }));

  // Build continuous T(s) curve for middle-right panel (x: 452..670, y: 256..312)
  const tCurveSamples = 40;
  const tCurvePts: [number, number][] = [];
  for (let i = 0; i <= tCurveSamples; i++) {
    const sPos = i / tCurveSamples;
    let tVal = 1.0;
    for (const sp of compItems) {
      // Smooth cumulative step via sigmoid around sRay
      const sig = 1 / (1 + Math.exp(-(sPos - sp.sRay) * 26));
      tVal *= 1 - sp.rayAlpha * sig;
    }
    tCurvePts.push([lerp(452, 670, sPos), lerp(312, 256, tVal)]);
  }
  const tPathD = tCurvePts.map((p, idx) => `${idx === 0 ? "M" : "L"} ${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(" ");

  return (
    <Stage
      innerRef={ref}
      title="Fig 9.1 · A scene made of soft ellipsoids"
      ariaLabel="Four soft ellipsoids in space, their flat images on the screen, and the light left along one line of sight"
      svgProps={orbit.svgProps}
      controls={
        <>
          <Tabs
            options={splats.map((s) => ({ id: String(s.id), label: `G${s.id + 1}` }))}
            value={String(sel)}
            onChange={(v) => setSel(Number(v))}
          />
          <Slider
            label="length"
            min={0.12}
            max={0.42}
            step={0.02}
            value={cur.sx}
            fmt={(v) => v.toFixed(2)}
            onChange={(v) => updateCur({ sx: v })}
          />
          <Slider
            label="opacity"
            min={0.1}
            max={0.95}
            step={0.05}
            value={cur.alpha}
            fmt={(v) => v.toFixed(2)}
            onChange={(v) => updateCur({ alpha: v })}
          />
          <Slider
            label="line of sight"
            min={-0.42}
            max={0.42}
            step={0.03}
            value={rayOffset}
            fmt={(v) => `${v >= 0 ? "+" : ""}${v.toFixed(2)}`}
            onChange={setRayOffset}
          />
          <Slider
            label="zoom of camera"
            min={110}
            max={230}
            step={10}
            value={focalPx}
            fmt={(v) => `${v} px`}
            onChange={setFocalPx}
          />
          <Btn
            onClick={() => {
              orbit.reset();
              setSplats(INIT_SPLATS_3D);
              setSel(0);
              setRayOffset(0);
              setFocalPx(170);
            }}
          >
            Reset
          </Btn>
        </>
      }
    >
      <Readout
        x={24}
        y={32}
        rows={[
          { label: "front to back", value: compItems.map((s) => `G${s.id + 1}`).join(" → "), color: R.signal },
          { label: "light left at end", value: `${(tBg * 100).toFixed(1)}%`, color: R.world },
          { label: "colour of the pixel", value: `(${blendR.toFixed(2)}, ${blendG.toFixed(2)}, ${blendB.toFixed(2)})`, color: R.ink },
        ]}
      />
      <Legend
        x={490}
        y={20}
        items={[
          { color: R.signal, label: "ellipsoid G1" },
          { color: R.plan, label: "ellipsoid G2" },
          { color: R.goal, label: "ellipsoid G3" },
          { color: R.world, label: "ellipsoid G4" },
        ]}
      />

      {/* Left 3D Stage Frame */}
      <rect x={32} y={102} width={392} height={292} rx={2} fill="none" stroke={R.line} />
      <text x={46} y={122} fontFamily={MONO} fontSize={12} fill={R.world}>
        Four ellipsoids (drag to turn)
      </text>
      <Scene3D cam={cam} prims={prims} />

      {/* Right Top: Exact EWA 2D projected ellipses */}
      <rect x={436} y={102} width={252} height={122} rx={2} fill="none" stroke={R.line} />
      <text x={448} y={120} fontFamily={MONO} fontSize={12} fill={R.world}>
        As the camera sees them
      </text>
      <g>
        {compItems
          .slice()
          .reverse()
          .map((s) => {
            const sx2d = 562 + clamp(s.u * 1.1, -92, 92);
            const sy2d = 172 + clamp(s.v * 0.75, -36, 36);
            const isSel = s.id === sel;
            return (
              <g
                key={s.id}
                transform={`translate(${sx2d.toFixed(1)} ${sy2d.toFixed(1)}) rotate(${s.phiDeg.toFixed(1)})`}
                onClick={() => setSel(s.id)}
                style={{ cursor: "pointer" }}
              >
                <ellipse
                  cx={0}
                  cy={0}
                  rx={clamp(s.r1 * 0.72, 6, 34)}
                  ry={clamp(s.r2 * 0.72, 5, 24)}
                  fill={s.color}
                  fillOpacity={0.18 + s.alpha * 0.45}
                  stroke={s.color}
                  strokeWidth={isSel ? 2.2 : 1.2}
                />
              </g>
            );
          })}
        {/* Probe pixel crosshair */}
        {(() => {
          const px = 562 + clamp(((focalPx * rayOffset) / 4.5) * 1.1, -92, 92);
          return (
            <g>
              <circle cx={px} cy={172} r={5} fill="none" stroke={R.ink} strokeWidth={1.8} />
              <line x1={px - 9} y1={172} x2={px + 9} y2={172} stroke={R.ink} strokeWidth={1.3} />
              <line x1={px} y1={163} x2={px} y2={181} stroke={R.ink} strokeWidth={1.3} />
            </g>
          );
        })()}
      </g>

      {/* Right Middle: Continuous Transmittance T(s) */}
      <rect x={436} y={230} width={252} height={96} rx={2} fill="none" stroke={R.line} />
      <text x={448} y={248} fontFamily={MONO} fontSize={12} fill={R.world}>
        Light left along the line of sight
      </text>
      <line x1={452} y1={312} x2={670} y2={312} stroke={R.line} />
      <line x1={452} y1={256} x2={452} y2={312} stroke={R.line} />
      <path d={tPathD} fill="none" stroke={R.signal} strokeWidth={2.2} />
      {compItems.map((s) => (
        <circle
          key={s.id}
          cx={lerp(452, 670, s.sRay)}
          cy={lerp(312, 256, s.tOut)}
          r={3.8}
          fill={s.color}
          stroke={R.ink}
          strokeWidth={0.8}
        />
      ))}

      {/* Right Bottom: Weights w_i + Swatch */}
      <rect x={436} y={332} width={252} height={62} rx={2} fill="none" stroke={R.line} />
      <rect x={446} y={342} width={42} height={42} rx={2} fill={hexColor} stroke={R.ink} strokeWidth={1.4} />
      {compItems.map((s, idx) => (
        <g key={s.id}>
          <text x={498} y={350 + idx * 13} fontFamily={MONO} fontSize={12} fill={s.color} fontWeight={600}>
            G{s.id + 1} share {(s.w * 100).toFixed(0)}%
          </text>
          <rect x={578} y={342 + idx * 13} width={96} height={8} rx={2} fill={R.line} fillOpacity={0.35} />
          <rect x={578} y={342 + idx * 13} width={clamp(s.w * 96, 1, 96)} height={8} rx={2} fill={s.color} />
        </g>
      ))}

      <text x={360} y={424} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.world}>
        Ellipsoids in front take most of the light. Those behind them contribute less, even when they are opaque.
      </text>
    </Stage>
  );
}

// ===========================================================================
// Fig 9.2 · A scanned robot arm that can move
// Drag the 3D target on the table (or run Auto Grasp Mug) to drive analytical
// 3-DoF IK, skinning 3DGS ellipsoids and watertight collision proxies.
// ===========================================================================

type LinkSplat = { p: V3; rx: number; ry: number; nrm: V3 };

const UPPER_SPLATS: LinkSplat[] = [
  { p: [0.1, 0, 0], rx: 0.08, ry: 0.06, nrm: [0, 1, 0] },
  { p: [0.23, 0.02, 0.01], rx: 0.085, ry: 0.065, nrm: [0.3, 1, 0] },
  { p: [0.36, -0.02, -0.01], rx: 0.08, ry: 0.06, nrm: [-0.2, 0.8, 0.4] },
  { p: [0.48, 0, 0], rx: 0.072, ry: 0.058, nrm: [0, 0.6, 0.8] },
];

const FORE_SPLATS: LinkSplat[] = [
  { p: [0.09, 0, 0], rx: 0.07, ry: 0.055, nrm: [0, 1, 0] },
  { p: [0.21, 0.015, 0], rx: 0.072, ry: 0.056, nrm: [0.2, 0.9, 0.3] },
  { p: [0.33, -0.015, 0.01], rx: 0.068, ry: 0.052, nrm: [0, 0.7, 0.7] },
  { p: [0.44, 0, 0], rx: 0.062, ry: 0.05, nrm: [0, 1, 0] },
];

function solveArmIK(target: V3, basePos: V3, L1: number, L2: number) {
  const dx = target[0] - basePos[0];
  const dy = target[1] - basePos[1];
  const yaw = Math.atan2(dy, dx);
  const rPlanar = Math.max(Math.hypot(dx, dy) - 0.08, 0.08); // subtract gripper extension
  const h = target[2] - basePos[2];
  const dRaw = Math.hypot(rPlanar, h);
  const d = clamp(dRaw, 0.14, L1 + L2 - 0.01);
  const cosElbow = clamp((d * d - L1 * L1 - L2 * L2) / (2 * L1 * L2), -0.99, 0.99);
  // Elbow-up configuration
  const qElbow = -Math.acos(cosElbow);
  const alpha = Math.atan2(h, rPlanar);
  const beta = Math.atan2(L2 * Math.sin(-qElbow), L1 + L2 * Math.cos(qElbow));
  const qShoulder = alpha + beta;
  return { yaw, qShoulder, qElbow, reachable: dRaw <= L1 + L2 - 0.005 };
}

export function Fm9_2() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [yawDeg, setYawDeg] = useState(-36);
  const [pitchDeg, setPitchDeg] = useState(24);
  const [targetPt, setTargetPt] = useState<V3>([0.56, 0.18, 0.24]);
  const [grip, setGrip] = useState(0.085);
  const [showMesh, setShowMesh] = useState(true);
  const [graspPhase, setGraspPhase] = useState<"idle" | "auto">("idle");
  const [graspT, setGraspT] = useState(0);

  const mugInit: V3 = [0.68, 0.22, 0.13];

  useRafLoop(
    (dt) => {
      if (graspPhase !== "auto") return;
      setGraspT((prev) => {
        const next = prev + dt * 0.42;
        if (next >= 1.0) {
          setGraspPhase("idle");
          return 1.0;
        }
        return next;
      });
    },
    { playing: graspPhase === "auto" && inView && !reduced },
  );

  // Compute active target & gripper state during Auto Grasp sequence
  const effTarget: V3 = (() => {
    if (graspPhase === "idle" && graspT === 0) return targetPt;
    if (graspT < 0.35) {
      const u = graspT / 0.35;
      return v3.lerp(targetPt, [mugInit[0] - 0.04, mugInit[1], 0.24], u);
    }
    if (graspT < 0.65) {
      const u = (graspT - 0.35) / 0.3;
      return v3.lerp([mugInit[0] - 0.04, mugInit[1], 0.24], [mugInit[0], mugInit[1], 0.13], u);
    }
    const u = (graspT - 0.65) / 0.35;
    return v3.lerp([mugInit[0], mugInit[1], 0.13], [mugInit[0] - 0.08, mugInit[1] - 0.16, 0.42], u);
  })();

  const effGrip = graspT > 0.55 ? 0.045 : grip;
  const mugLifted = graspT > 0.65;

  const cam: Camera3D = {
    yawDeg,
    pitchDeg,
    dist: 4.8,
    fov: 5,
    zoom: 160,
    cx: 256,
    cy: 274,
    target: [0.28, 0.04, 0.24],
  };

  // Drag state stored strictly inside event handlers (never read/written during render)
  const dragRef = useRef<{ mode: "target" | "orbit"; sx: number; sy: number } | null>(null);

  const svgProps: React.SVGProps<SVGSVGElement> = {
    onPointerDown: (e) => {
      const [sx, sy] = svgPoint(e);
      const pProj = project(cam, effTarget);
      const distPx = Math.hypot(sx - pProj.x, sy - pProj.y);
      const hitTarget = distPx < 24 && graspPhase === "idle" && graspT === 0;
      dragRef.current = { mode: hitTarget ? "target" : "orbit", sx, sy };
      (e.currentTarget as SVGSVGElement).setPointerCapture(e.pointerId);
    },
    onPointerMove: (e) => {
      if (!dragRef.current) return;
      const [sx, sy] = svgPoint(e);
      const dsx = sx - dragRef.current.sx;
      const dsy = sy - dragRef.current.sy;
      dragRef.current.sx = sx;
      dragRef.current.sy = sy;
      if (dragRef.current.mode === "target") {
        setTargetPt((prev) => {
          const moved = groundDrag(cam, prev, dsx, dsy);
          return [clamp(moved[0], 0.2, 0.92), clamp(moved[1], -0.65, 0.65), prev[2]];
        });
      } else {
        setYawDeg((v) => v + dsx * 0.45);
        setPitchDeg((v) => clamp(v + dsy * 0.45, -5, 80));
      }
    },
    onPointerUp: (e) => {
      dragRef.current = null;
      (e.currentTarget as SVGSVGElement).releasePointerCapture(e.pointerId);
    },
    style: { background: "#ffffff", cursor: "grab", touchAction: "none" },
  };

  const basePos: V3 = [0, 0, 0.14];
  const L1 = 0.56;
  const L2 = 0.50;
  const ik = solveArmIK(effTarget, basePos, L1, L2);

  const qYaw = quat.fromAxisAngle([0, 0, 1], ik.yaw);
  const rLink1 = quat.mul(qYaw, quat.fromAxisAngle([0, -1, 0], ik.qShoulder));
  const rLink2 = quat.mul(qYaw, quat.fromAxisAngle([0, -1, 0], ik.qShoulder + ik.qElbow));

  const elbowPos = v3.add(basePos, quat.rotate(rLink1, [L1, 0, 0]));
  const wristPos = v3.add(elbowPos, quat.rotate(rLink2, [L2, 0, 0]));
  const eePos = v3.add(wristPos, quat.rotate(qYaw, [0.08, 0, 0]));

  const prims: Prim3D[] = [...grid3(0.75, 0.25, R.line)];

  // Skeleton bones
  prims.push(seg3([0, 0, 0], basePos, R.world, { width: 4.5 }));
  prims.push(seg3(basePos, elbowPos, R.signal, { width: 3.2 }));
  prims.push(seg3(elbowPos, wristPos, R.signal, { width: 3.0 }));
  prims.push(dot3(basePos, R.ink, { r: 5 }));
  prims.push(dot3(elbowPos, R.ink, { r: 4.5 }));
  prims.push(dot3(wristPos, R.plan, { r: 4 }));

  // Link-bound Gaussians transformed by SE(3)
  for (const s of UPPER_SPLATS) {
    const wp = v3.add(basePos, quat.rotate(rLink1, s.p));
    const wn = quat.rotate(rLink1, s.nrm);
    prims.push(...ring3(wp, wn, s.rx, R.signal, { n: 20, width: 1.4, opacity: 0.78 }));
    prims.push(dot3(wp, R.signal, { r: 2.6 }));
  }
  for (const s of FORE_SPLATS) {
    const wp = v3.add(elbowPos, quat.rotate(rLink2, s.p));
    const wn = quat.rotate(rLink2, s.nrm);
    prims.push(...ring3(wp, wn, s.rx, R.signal, { n: 20, width: 1.4, opacity: 0.78 }));
    prims.push(dot3(wp, R.signal, { r: 2.6 }));
  }

  // Parallel-jaw gripper splats
  const jawL = v3.add(wristPos, quat.rotate(qYaw, [0.09, effGrip, 0]));
  const jawR = v3.add(wristPos, quat.rotate(qYaw, [0.09, -effGrip, 0]));
  prims.push(seg3(wristPos, jawL, R.plan, { width: 2.6 }));
  prims.push(seg3(wristPos, jawR, R.plan, { width: 2.6 }));
  prims.push(...ring3(jawL, quat.rotate(qYaw, [0, 1, 0]), 0.036, R.plan, { n: 16, width: 1.5 }));
  prims.push(...ring3(jawR, quat.rotate(qYaw, [0, 1, 0]), 0.036, R.plan, { n: 16, width: 1.5 }));

  // Optional watertight collision proxy meshes
  if (showMesh) {
    const mid1 = v3.add(basePos, quat.rotate(rLink1, [L1 * 0.5, 0, 0]));
    const mid2 = v3.add(elbowPos, quat.rotate(rLink2, [L2 * 0.5, 0, 0]));
    prims.push(...box3(mid1, rLink1, L1 * 0.88, 0.11, 0.11, R.world));
    prims.push(...box3(mid2, rLink2, L2 * 0.88, 0.09, 0.09, R.world));
  }

  // Mug splats (attached to gripper if lifted, otherwise resting on table)
  const mugCenter: V3 = mugLifted ? [eePos[0], eePos[1], eePos[2] - 0.01] : mugInit;
  const mugRot: Quat = mugLifted ? qYaw : quat.id;
  for (let i = 0; i < 4; i++) {
    const off = quat.rotate(mugRot, [0, 0, -0.09 + i * 0.055]);
    prims.push(...ring3(v3.add(mugCenter, off), quat.rotate(mugRot, [0, 0, 1]), 0.088, R.goal, { n: 22, width: 1.8 }));
  }
  const handlePos = v3.add(mugCenter, quat.rotate(mugRot, [-0.105, 0, 0]));
  prims.push(...ring3(handlePos, quat.rotate(mugRot, [0, 1, 0]), 0.044, R.plan, { n: 18, width: 2 }));
  if (showMesh) {
    prims.push(...box3(mugCenter, mugRot, 0.18, 0.18, 0.2, R.goal));
  }

  // Draggable 3D target handle
  prims.push(seg3([effTarget[0], effTarget[1], 0], effTarget, R.error, { width: 1.2, dash: "3 3" }));
  prims.push(dot3(effTarget, R.error, { r: 6.5, stroke: R.ink }));
  prims.push(label3(effTarget, "target", R.error, { dx: 10, dy: -8, size: 12 }));
  prims.push(label3([mugCenter[0], mugCenter[1], mugCenter[2] - 0.13], mugLifted ? "mug (grasped)" : "mug", R.goal, { dx: 0, dy: 16, size: 12, anchor: "middle" }));

  const ikErr = v3.len(v3.sub(eePos, effTarget));

  return (
    <Stage
      innerRef={ref}
      title="Fig 9.2 · A scanned robot arm that can move"
      ariaLabel="A robot arm made of soft ellipsoids follows a target; closed shapes for collisions move with it"
      svgProps={svgProps}
      controls={
        <>
          <Slider
            label="target height"
            min={0.08}
            max={0.62}
            step={0.02}
            value={targetPt[2]}
            fmt={(v) => `${v.toFixed(2)} m`}
            onChange={(v) => setTargetPt((p) => [p[0], p[1], v])}
          />
          <Slider
            label="gripper opening"
            min={0.03}
            max={0.14}
            step={0.01}
            value={grip}
            fmt={(v) => `${(v * 200).toFixed(0)} mm`}
            onChange={setGrip}
          />
          <Btn active={showMesh} onClick={() => setShowMesh((m) => !m)}>
            Collision shapes
          </Btn>
          <Btn
            active={graspPhase === "auto" || mugLifted}
            onClick={() => {
              setGraspT(0);
              setGraspPhase("auto");
            }}
          >
            Grasp the mug
          </Btn>
          <Btn
            onClick={() => {
              setYawDeg(-36);
              setPitchDeg(24);
              setTargetPt([0.56, 0.18, 0.24]);
              setGrip(0.085);
              setGraspPhase("idle");
              setGraspT(0);
            }}
          >
            Reset
          </Btn>
        </>
      }
    >
      <Readout
        x={24}
        y={32}
        rows={[
          { label: "joint angles", value: `${deg(ik.yaw).toFixed(0)}°, ${deg(ik.qShoulder).toFixed(0)}°, ${deg(ik.qElbow).toFixed(0)}°`, color: R.signal },
          { label: "distance to target", value: `${(ikErr * 100).toFixed(1)} cm ${ik.reachable ? "" : "(out of reach)"}`, color: ik.reachable ? R.goal : R.error },
          { label: "mug", value: mugLifted ? "moves with the gripper" : "stands on the table", color: mugLifted ? R.goal : R.world },
        ]}
      />
      <Legend
        x={490}
        y={20}
        items={[
          { color: R.signal, label: "ellipsoids of the arm" },
          { color: R.error, label: "target (drag it)" },
          { color: R.goal, label: "ellipsoids of the mug" },
          { color: R.world, label: "collision shapes", dash: true },
        ]}
      />

      <rect x={32} y={102} width={442} height={292} rx={2} fill="none" stroke={R.line} />
      <text x={46} y={122} fontFamily={MONO} fontSize={12} fill={R.world}>
        Drag the red target, or drag beside it to turn
      </text>
      <Scene3D cam={cam} prims={prims} />

      {/* Right Telemetry Panel */}
      <rect x={484} y={102} width={204} height={292} rx={2} fill="none" stroke={R.line} />
      <text x={498} y={126} fontFamily={MONO} fontSize={12.5} fontWeight={700} fill={R.signal}>
        What moves together
      </text>
      <text x={498} y={150} fontFamily={MONO} fontSize={12} fill={R.ink}>
        Each ellipsoid belongs
      </text>
      <text x={498} y={170} fontFamily={MONO} fontSize={12} fill={R.ink}>
        to one part of the robot.
      </text>

      <line x1={498} y1={186} x2={674} y2={186} stroke={R.line} />
      <text x={498} y={208} fontFamily={MONO} fontSize={12} fill={R.world}>
        position of the gripper
      </text>
      <text x={498} y={228} fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.ink}>
        ({eePos[0].toFixed(2)}, {eePos[1].toFixed(2)}, {eePos[2].toFixed(2)}) m
      </text>
      <text x={498} y={254} fontFamily={MONO} fontSize={12} fill={R.world}>
        ellipsoids
      </text>
      <text x={498} y={274} fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.signal}>
        {UPPER_SPLATS.length + FORE_SPLATS.length + 2} on the arm, 4 on the mug
      </text>
      <text x={498} y={300} fontFamily={MONO} fontSize={12} fill={R.world}>
        collisions
      </text>
      <text x={498} y={320} fontFamily={MONO} fontSize={12} fontWeight={600} fill={showMesh ? R.goal : R.error}>
        {showMesh ? "closed shapes in use" : "only soft ellipsoids"}
      </text>
      <text x={498} y={352} fontFamily={MONO} fontSize={12} fill={R.world}>
        {showMesh ? "The gripper can hold the mug." : "Fingers would pass through."}
      </text>
      <text x={498} y={372} fontFamily={MONO} fontSize={12} fill={R.world}>
        {mugLifted ? "The mug follows the hand." : "Try the button Grasp the mug."}
      </text>

      <text x={360} y={424} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.world}>
        The ellipsoids give the picture, the closed shapes give the contacts. Both follow the same joints.
      </text>
    </Stage>
  );
}

// ===========================================================================
// Fig 9.3 · Where should the robot look next?
// Score 8 candidate camera viewpoints by G(v) = c · G_I(v) + G_S(v, q) over
// a 3D open-vocabulary SigLIP/DINOv2 splat scene.
// ===========================================================================

type SemQueryId = "mug_handle" | "laptop_keys" | "spray_nozzle";

type SemGaussian3D = {
  p: V3;
  r: number;
  part: string;
  scores: Record<SemQueryId, number>;
};

const SEM_SPLATS_3D: SemGaussian3D[] = (() => {
  const rng = mulberry32(9301);
  const out: SemGaussian3D[] = [];
  const pushCluster3 = (
    c: V3,
    spread: V3,
    n: number,
    part: string,
    base: Record<SemQueryId, number>,
  ) => {
    for (let i = 0; i < n; i++) {
      const jit = (rng() - 0.5) * 0.14;
      out.push({
        p: [
          c[0] + (rng() - 0.5) * spread[0],
          c[1] + (rng() - 0.5) * spread[1],
          c[2] + (rng() - 0.5) * spread[2],
        ],
        r: 0.036 + rng() * 0.022,
        part,
        scores: {
          mug_handle: clamp(base.mug_handle + jit, 0.05, 0.98),
          laptop_keys: clamp(base.laptop_keys + jit, 0.05, 0.98),
          spray_nozzle: clamp(base.spray_nozzle + jit, 0.05, 0.98),
        },
      });
    }
  };

  // Ceramic Mug + Handle on left-front
  pushCluster3([-0.46, -0.18, 0.12], [0.14, 0.14, 0.18], 10, "mug body", { mug_handle: 0.44, laptop_keys: 0.1, spray_nozzle: 0.14 });
  pushCluster3([-0.32, -0.22, 0.14], [0.06, 0.08, 0.12], 8, "mug handle", { mug_handle: 0.91, laptop_keys: 0.11, spray_nozzle: 0.21 });

  // Laptop Screen + Keyboard in center-back
  pushCluster3([0.02, 0.26, 0.22], [0.34, 0.06, 0.18], 10, "laptop screen", { mug_handle: 0.1, laptop_keys: 0.45, spray_nozzle: 0.12 });
  pushCluster3([0.02, 0.02, 0.04], [0.34, 0.22, 0.03], 12, "laptop keyboard", { mug_handle: 0.12, laptop_keys: 0.92, spray_nozzle: 0.14 });

  // Spray Bottle + Nozzle on right
  pushCluster3([0.48, -0.06, 0.16], [0.14, 0.14, 0.22], 10, "bottle body", { mug_handle: 0.18, laptop_keys: 0.11, spray_nozzle: 0.42 });
  pushCluster3([0.46, -0.12, 0.34], [0.1, 0.08, 0.08], 8, "spray nozzle", { mug_handle: 0.2, laptop_keys: 0.12, spray_nozzle: 0.93 });

  return out;
})();

const QUERY_LABELS: Record<SemQueryId, string> = {
  mug_handle: '"mug handle"',
  laptop_keys: '"laptop keyboard"',
  spray_nozzle: '"spray nozzle"',
};

const CANDIDATE_VIEWS: { id: number; pos: V3; dir: V3 }[] = Array.from({ length: 8 }, (_, k) => {
  const ang = (k / 8) * Math.PI * 2 - Math.PI * 0.75;
  const pos: V3 = [1.05 * Math.cos(ang), 1.05 * Math.sin(ang), 0.72];
  const dir = v3.norm(v3.sub([0, 0, 0.14], pos));
  return { id: k, pos, dir };
});

export function Fm9_3() {
  const { ref } = useStageVisibility();
  const orbit = useOrbit(-38, 28);
  const [query, setQuery] = useState<SemQueryId>("mug_handle");
  const [tau, setTau] = useState(0.6);
  const [exploreC, setExploreC] = useState(0.8);
  const [visited, setVisited] = useState<number[]>([0]);

  const cam: Camera3D = {
    yawDeg: orbit.yawDeg,
    pitchDeg: orbit.pitchDeg,
    dist: 4.8,
    fov: 5,
    zoom: 138,
    cx: 244,
    cy: 282,
    target: [0, 0, 0.16],
  };

  // Compute centroid of matched Gaussians for query >= tau
  const matched = SEM_SPLATS_3D.filter((g) => g.scores[query] >= tau);
  const targetCentroid: V3 = matched.length
    ? v3.scale(
        matched.reduce<V3>((acc, g) => v3.add(acc, g.p), [0, 0, 0]),
        1 / matched.length,
      )
    : [0, 0, 0.15];

  // Score all 8 candidate viewpoints with VISTA objective: c * G_I + G_S
  const viewScores = CANDIDATE_VIEWS.map((cv) => {
    let maxCos = -1;
    for (const vid of visited) {
      const d = v3.dot(CANDIDATE_VIEWS[vid].dir, cv.dir);
      if (d > maxCos) maxCos = d;
    }
    const gI = (1 - maxCos) / 2;
    const toCentroid = v3.norm(v3.sub(targetCentroid, cv.pos));
    const align = clamp((v3.dot(cv.dir, toCentroid) + 1) / 2, 0.2, 1);
    const meanHitScore = matched.length
      ? matched.reduce((s, g) => s + g.scores[query], 0) / matched.length
      : 0.15;
    // Also favor viewpoints close to the queried object side
    const prox = clamp(1.3 - v3.len(v3.sub(cv.pos, targetCentroid)) * 0.45, 0.25, 1.0);
    const gS = meanHitScore * align * prox;
    const total = exploreC * gI + gS;
    const isVisited = visited.includes(cv.id);
    return { ...cv, gI, gS, total, isVisited };
  });

  const bestNBV = viewScores
    .filter((v) => !v.isVisited)
    .reduce((best, cur) => (cur.total > best.total ? cur : best), viewScores[0]);

  const curCam = CANDIDATE_VIEWS[visited[visited.length - 1]];

  // Build 3D scene primitives
  const prims: Prim3D[] = [...grid3(0.85, 0.28, R.line)];

  for (const g of SEM_SPLATS_3D) {
    const s = g.scores[query];
    const hit = s >= tau;
    prims.push(
      dot3(g.p, hit ? R.plan : R.world, {
        r: hit ? 5.2 : 3.0,
        stroke: hit ? R.ink : undefined,
      }),
    );
  }

  // Highlight matched centroid
  if (matched.length > 0) {
    prims.push(...ring3(targetCentroid, [0, 0, 1], 0.13, R.goal, { n: 24, width: 2.2 }));
    prims.push(label3(targetCentroid, "found", R.goal, { dx: 12, dy: -6, size: 12 }));
  }

  // Draw candidate viewpoints and NBV ray
  for (const vs of viewScores) {
    const isBest = vs.id === bestNBV.id;
    const isCur = vs.id === curCam.id;
    const col = isCur ? R.ink : isBest ? R.goal : vs.isVisited ? R.world : R.signal;
    prims.push(dot3(vs.pos, col, { r: isBest || isCur ? 6 : 4, stroke: isBest ? R.ink : undefined }));
    prims.push(label3(vs.pos, `V${vs.id + 1}`, col, { dx: 7, dy: -5, size: 12 }));
    if (isBest) {
      prims.push(seg3(vs.pos, targetCentroid, R.goal, { width: 2, dash: "5 3" }));
      prims.push(seg3(curCam.pos, vs.pos, R.signal, { width: 2 }));
    }
  }

  // Object labels in 3D
  prims.push(label3([-0.46, -0.2, -0.02], "mug", R.world, { anchor: "middle", dy: 16, size: 12 }));
  prims.push(label3([0.02, 0.08, -0.02], "laptop", R.world, { anchor: "middle", dy: 30, size: 12 }));
  prims.push(label3([0.48, -0.08, -0.02], "spray", R.world, { anchor: "middle", size: 12 }));

  const stepVista = () => {
    if (visited.length >= 8) {
      setVisited([0]);
      setExploreC(0.8);
      return;
    }
    setVisited((prev) => [...prev, bestNBV.id]);
    setExploreC((c) => Number(clamp(c * 0.72, 0.12, 1.2).toFixed(2)));
  };

  return (
    <Stage
      innerRef={ref}
      title="Fig 9.3 · Where should the robot look next?"
      ariaLabel="A robot searches for an object by name and chooses among eight camera positions"
      svgProps={orbit.svgProps}
      controls={
        <>
          <Tabs
            options={[
              { id: "mug_handle", label: "mug handle" },
              { id: "laptop_keys", label: "laptop keyboard" },
              { id: "spray_nozzle", label: "spray nozzle" },
            ]}
            value={query}
            onChange={setQuery}
          />
          <Slider
            label="limit for a match"
            min={0.25}
            max={0.9}
            step={0.05}
            value={tau}
            fmt={(v) => v.toFixed(2)}
            onChange={setTau}
          />
          <Slider
            label="curiosity c"
            min={0.1}
            max={1.2}
            step={0.1}
            value={exploreC}
            fmt={(v) => v.toFixed(1)}
            onChange={setExploreC}
          />
          <Btn active onClick={stepVista}>
            {visited.length >= 8 ? "Start again" : `Go to V${bestNBV.id + 1}`}
          </Btn>
        </>
      }
    >
      <Readout
        x={24}
        y={32}
        rows={[
          { label: "searching for", value: QUERY_LABELS[query], color: R.signal },
          { label: "matching points", value: `${matched.length} of ${SEM_SPLATS_3D.length}`, color: matched.length > 0 ? R.goal : R.error },
          { label: "next position", value: `V${bestNBV.id + 1} (value ${bestNBV.total.toFixed(2)})`, color: R.goal },
        ]}
      />
      <Legend
        x={490}
        y={30}
        items={[
          { color: R.plan, label: "fits the question" },
          { color: R.signal, label: "new view" },
          { color: R.goal, label: "best next position" },
        ]}
      />

      <rect x={32} y={102} width={424} height={292} rx={2} fill="none" stroke={R.line} />
      <text x={46} y={122} fontFamily={MONO} fontSize={12} fill={R.world}>
        Drag to turn. Visited: {visited.map((v) => `V${v + 1}`).join(", ")}
      </text>
      <Scene3D cam={cam} prims={prims} />

      {/* Right Panel: VISTA Viewpoint Gain Leaderboard */}
      <rect x={468} y={102} width={220} height={292} rx={2} fill="none" stroke={R.line} />
      <text x={480} y={124} fontFamily={MONO} fontSize={12} fontWeight={700} fill={R.ink}>
        Value of each position
      </text>

      {viewScores.map((vs, idx) => {
        const yRow = 142 + idx * 30;
        const isBest = vs.id === bestNBV.id;
        const isCur = vs.id === curCam.id;
        const wI = clamp(exploreC * vs.gI * 72, 0, 96);
        const wS = clamp(vs.gS * 72, 0, 96);
        return (
          <g
            key={vs.id}
            onClick={() => {
              if (!vs.isVisited) setVisited((prev) => [...prev, vs.id]);
            }}
            style={{ cursor: "pointer" }}
          >
            <text
              x={480}
              y={yRow + 13}
              fontFamily={MONO}
              fontSize={12}
              fontWeight={isBest ? 700 : 400}
              fill={isBest ? R.goal : isCur ? R.ink : vs.isVisited ? R.world : R.ink}
            >
              V{vs.id + 1}{isBest ? "*" : ""}
            </text>
            <rect x={516} y={yRow + 2} width={118} height={14} rx={2} fill={R.line} fillOpacity={0.3} />
            <rect
              x={516}
              y={yRow + 2}
              width={wI}
              height={14}
              rx={2}
              fill={R.signal}
              fillOpacity={vs.isVisited ? 0.25 : 0.85}
            />
            <rect
              x={516 + wI}
              y={yRow + 2}
              width={wS}
              height={14}
              rx={2}
              fill={R.plan}
              fillOpacity={vs.isVisited ? 0.25 : 0.9}
            />
            <text x={642} y={yRow + 13} fontFamily={MONO} fontSize={12} fill={isBest ? R.goal : R.world}>
              {vs.isVisited ? "seen" : vs.total.toFixed(2)}
            </text>
          </g>
        );
      })}

      <text x={360} y={424} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.world}>
        At first new views count most. Later the robot goes where the object it searches for can be seen best.
      </text>
    </Stage>
  );
}

// ===========================================================================
// Fig 9.4 · Pushing shows what a camera cannot see
// Click anywhere along the T-block or hammer to apply a physical impulse;
// 2D rigid-body physics (Δv, Δω) updates a 100-particle filter over (μ, CoM).
// ===========================================================================

type PhysPresetId = "topHeavy" | "bottomHeavy" | "slickHammer";

type PhysPreset = {
  label: string;
  shape: "T" | "hammer";
  trueCom: number; // normalized [-1, +1] (+1 = top)
  trueMu: number;
  vlmCom: number;
  vlmMu: number;
  vlmSigCom: number;
  vlmSigMu: number;
};

const PHYS_PRESETS: Record<PhysPresetId, PhysPreset> = {
  topHeavy: { label: "T-block, heavy top", shape: "T", trueCom: 0.65, trueMu: 0.36, vlmCom: 0.1, vlmMu: 0.42, vlmSigCom: 0.34, vlmSigMu: 0.14 },
  bottomHeavy: { label: "T-block, heavy foot", shape: "T", trueCom: -0.58, trueMu: 0.44, vlmCom: -0.15, vlmMu: 0.4, vlmSigCom: 0.32, vlmSigMu: 0.14 },
  slickHammer: { label: "smooth hammer", shape: "hammer", trueCom: 0.72, trueMu: 0.18, vlmCom: 0.25, vlmMu: 0.44, vlmSigCom: 0.34, vlmSigMu: 0.16 },
};

type Particle = { com: number; mu: number; w: number };

function initParticles(cfg: PhysPreset): Particle[] {
  const rng = mulberry32(9400 + Math.round(cfg.trueCom * 100));
  const out: Particle[] = [];
  for (let i = 0; i < 100; i++) {
    // Box-Muller approx via sum of 4 uniforms
    const n1 = (rng() + rng() + rng() + rng() - 2) * 0.85;
    const n2 = (rng() + rng() + rng() + rng() - 2) * 0.85;
    const com = clamp(cfg.vlmCom + n1 * cfg.vlmSigCom * 1.4, -0.95, 0.95);
    const mu = clamp(cfg.vlmMu + n2 * cfg.vlmSigMu * 1.4, 0.08, 0.62);
    out.push({ com, mu, w: 0.01 });
  }
  return out;
}

export function Fm9_4() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [preset, setPreset] = useState<PhysPresetId>("topHeavy");
  const cfg = PHYS_PRESETS[preset];

  const [body, setBody] = useState({
    x: 130,
    y: 248,
    rotDeg: 0,
    vx: 0,
    omega: 0,
    lastHitY: 0,
    flash: 0,
    pokes: 0,
  });
  const [particles, setParticles] = useState<Particle[]>(() => initParticles(PHYS_PRESETS.topHeavy));
  const [hoverY, setHoverY] = useState<number | null>(null);

  useRafLoop(
    (dt) => {
      setBody((prev) => {
        if (Math.abs(prev.vx) < 0.4 && Math.abs(prev.omega) < 0.4 && prev.flash <= 0.02) {
          return prev;
        }
        const decelLin = cfg.trueMu * 280 * dt;
        const decelAng = cfg.trueMu * 240 * dt;
        const nextVx = Math.abs(prev.vx) <= decelLin ? 0 : prev.vx - Math.sign(prev.vx) * decelLin;
        const nextOm = Math.abs(prev.omega) <= decelAng ? 0 : prev.omega - Math.sign(prev.omega) * decelAng;
        const nextX = clamp(prev.x + prev.vx * dt, 78, 336);
        const nextRot = clamp(prev.rotDeg + prev.omega * dt, -72, 72);
        return {
          ...prev,
          x: nextX,
          rotDeg: nextRot,
          vx: nextX >= 335 ? 0 : nextVx,
          omega: nextOm,
          flash: Math.max(0, prev.flash - dt * 2.5),
        };
      });
    },
    { playing: inView && !reduced },
  );

  // Trigger a physical impulse at normalized vertical offset yNorm in [-1, +1] (+1 = top)
  const applyPoke = (yNormRaw: number) => {
    const yNorm = clamp(yNormRaw, -0.95, 0.95);
    // True 2D rigid-body impulse response: Δv ~ 1/mu_drag, Δω ~ (yHit - trueCom)
    const obsSlide = clamp(92 / (0.28 + cfg.trueMu), 80, 220);
    const obsSpin = (cfg.trueCom - yNorm) * 145;

    setBody((prev) => ({
      ...prev,
      x: prev.x > 290 ? 130 : prev.x,
      rotDeg: prev.x > 290 ? 0 : prev.rotDeg,
      vx: obsSlide,
      omega: obsSpin,
      lastHitY: yNorm,
      flash: 1.0,
      pokes: prev.pokes + 1,
    }));

    // Bayesian particle filter likelihood update
    setParticles((prev) => {
      const updated = prev.map((pt) => {
        const predSlide = clamp(92 / (0.28 + pt.mu), 80, 220);
        const predSpin = (pt.com - yNorm) * 145;
        const errSlide = (predSlide - obsSlide) / 26;
        const errSpin = (predSpin - obsSpin) / 24;
        const likelihood = Math.exp(-0.5 * (errSlide * errSlide + errSpin * errSpin)) + 1e-4;
        return { ...pt, w: pt.w * likelihood };
      });
      const sumW = updated.reduce((s, p) => s + p.w, 0) || 1;
      const norm = updated.map((p) => ({ ...p, w: p.w / sumW }));
      // Effective sample size check for deterministic jitter resampling
      const ess = 1 / norm.reduce((s, p) => s + p.w * p.w, 0);
      if (ess < 28) {
        const rng = mulberry32(9450 + body.pokes * 17);
        const cdf: number[] = [];
        let acc = 0;
        for (const p of norm) {
          acc += p.w;
          cdf.push(acc);
        }
        const resampled: Particle[] = [];
        const step = 1 / 100;
        const u0 = rng() * step;
        let j = 0;
        for (let i = 0; i < 100; i++) {
          const u = u0 + i * step;
          while (j < 99 && u > cdf[j]) j++;
          resampled.push({
            com: clamp(norm[j].com + (rng() - 0.5) * 0.05, -0.95, 0.95),
            mu: clamp(norm[j].mu + (rng() - 0.5) * 0.025, 0.08, 0.62),
            w: 0.01,
          });
        }
        return resampled;
      }
      return norm;
    });
  };

  // Weighted posterior mean & std of the 100 particles
  const postCom = particles.reduce((s, p) => s + p.w * p.com, 0);
  const postMu = particles.reduce((s, p) => s + p.w * p.mu, 0);
  const postVarCom = Math.max(particles.reduce((s, p) => s + p.w * (p.com - postCom) ** 2, 0), 0.002);
  const postVarMu = Math.max(particles.reduce((s, p) => s + p.w * (p.mu - postMu) ** 2, 0), 0.0004);
  const postSigCom = Math.sqrt(postVarCom);
  const postSigMu = Math.sqrt(postVarMu);

  // Plot mapping for right panel (x: 416..672, y: 126..360)
  const mapMu = (mu: number) => lerp(420, 670, clamp((mu - 0.06) / 0.58, 0, 1));
  const mapCom = (c: number) => lerp(352, 134, clamp((c + 1) / 2, 0, 1));
  const rxScale = (sMu: number) => clamp((sMu / 0.58) * 250 * 1.6, 7, 110);
  const ryScale = (sCom: number) => clamp((sCom / 2.0) * 218 * 1.6, 7, 100);

  const resetAll = (nextPreset: PhysPresetId) => {
    const nextCfg = PHYS_PRESETS[nextPreset];
    setPreset(nextPreset);
    setBody({ x: 130, y: 248, rotDeg: 0, vx: 0, omega: 0, lastHitY: 0, flash: 0, pokes: 0 });
    setParticles(initParticles(nextCfg));
  };

  const shownX = reduced ? 196 : body.x;
  const shownRot = reduced ? (cfg.trueCom - 0.1) * -28 : body.rotDeg;

  return (
    <Stage
      innerRef={ref}
      title="Fig 9.4 · Pushing shows what a camera cannot see"
      ariaLabel="Pushing a block changes 100 guesses about its centre of mass and its friction"
      controls={
        <>
          <Tabs
            options={[
              { id: "topHeavy", label: "Heavy top" },
              { id: "bottomHeavy", label: "Heavy foot" },
              { id: "slickHammer", label: "Smooth hammer" },
            ]}
            value={preset}
            onChange={resetAll}
          />
          <Btn onClick={() => applyPoke(-0.45)}>
            Push the lower part
          </Btn>
          <Btn onClick={() => applyPoke(0.45)}>
            Push the upper part
          </Btn>
          <Btn onClick={() => resetAll(preset)}>Reset</Btn>
        </>
      }
    >
      <Readout
        x={24}
        y={32}
        rows={[
          { label: "pushes", value: `${body.pokes}`, color: R.signal },
          { label: "truth (hidden)", value: `centre ${cfg.trueCom >= 0 ? "+" : ""}${cfg.trueCom.toFixed(2)}, friction ${cfg.trueMu.toFixed(2)}`, color: R.error },
          { label: "estimate", value: `centre ${postCom >= 0 ? "+" : ""}${postCom.toFixed(2)}, friction ${postMu.toFixed(2)}`, color: R.goal },
        ]}
      />
      <Legend
        x={490}
        y={28}
        items={[
          { color: R.plan, label: "guess from the picture", dash: true },
          { color: R.signal, label: "100 possible answers" },
          { color: R.goal, label: "estimate" },
          { color: R.error, label: "truth" },
        ]}
      />

      {/* Left Panel: Clickable Rigid-Body Table */}
      <rect
        x={32}
        y={102}
        width={354}
        height={292}
        rx={2}
        fill="transparent"
        stroke={R.line}
        style={{ cursor: "crosshair" }}
        onPointerMove={(e) => {
          const [, sy] = svgPoint(e);
          const yNorm = clamp((248 - sy) / 56, -0.95, 0.95);
          setHoverY(yNorm);
        }}
        onPointerLeave={() => setHoverY(null)}
        onPointerDown={(e) => {
          const [, sy] = svgPoint(e);
          const yNorm = clamp((248 - sy) / 56, -0.95, 0.95);
          applyPoke(yNorm);
        }}
      />
      <text x={46} y={122} fontFamily={MONO} fontSize={12} fill={R.world} pointerEvents="none">
        Click at any height to push the object
      </text>

      {/* Rigid body (T-block or Hammer) */}
      <g transform={`translate(${shownX.toFixed(1)} 248) rotate(${shownRot.toFixed(1)})`} pointerEvents="none">
        {cfg.shape === "T" ? (
          <path
            d="M -44 -56 L 44 -56 L 44 -26 L 15 -26 L 15 56 L -15 56 L -15 -26 L -44 -26 Z"
            fill={R.signal}
            fillOpacity={0.16}
            stroke={R.ink}
            strokeWidth={2}
          />
        ) : (
          <path
            d="M -48 -58 L 48 -58 L 48 -24 L 10 -24 L 10 58 L -10 58 L -10 -24 L -48 -24 Z"
            fill={R.plan}
            fillOpacity={0.18}
            stroke={R.ink}
            strokeWidth={2}
          />
        )}
        {/* True CoM */}
        <circle cx={0} cy={-cfg.trueCom * 50} r={5} fill={R.error} />
        {/* Posterior CoM */}
        <circle cx={0} cy={-postCom * 50} r={6} fill="none" stroke={R.goal} strokeWidth={2.4} />
      </g>

      {/* Hover aim indicator */}
      {hoverY !== null && (
        <g pointerEvents="none" opacity={0.75}>
          {svgArrow(shownX - 68, 248 - hoverY * 56, shownX - 24, 248 - hoverY * 56, R.signal, 2.5, 8)}
        </g>
      )}
      {body.flash > 0.05 && (
        <circle
          cx={shownX - 18}
          cy={248 - body.lastHitY * 56}
          r={8 + (1 - body.flash) * 14}
          fill="none"
          stroke={R.plan}
          strokeWidth={2.2}
          opacity={body.flash}
          pointerEvents="none"
        />
      )}

      <text x={46} y={380} fontFamily={MONO} fontSize={12} fill={R.world} pointerEvents="none">
        {body.pokes === 0
          ? "Not touched yet: only the guess from the picture"
          : `Last push at height ${body.lastHitY >= 0 ? "+" : ""}${body.lastHitY.toFixed(2)}, uncertainty ${postSigCom.toFixed(2)}`}
      </text>

      {/* Right Panel: 100-Particle Posterior in (μ, CoM) */}
      <rect x={398} y={102} width={290} height={292} rx={2} fill="none" stroke={R.line} />
      <text x={412} y={122} fontFamily={MONO} fontSize={12} fill={R.world}>
        Centre of mass (up) and friction (right)
      </text>
      <line x1={420} y1={243} x2={670} y2={243} stroke={R.line} strokeDasharray="3 3" />
      <text x={545} y={382} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.world}>
        friction, 0.08 to 0.62
      </text>
      <text x={404} y={142} fontFamily={MONO} fontSize={12} fill={R.world}>
        +1
      </text>
      <text x={404} y={356} fontFamily={MONO} fontSize={12} fill={R.world}>
        -1
      </text>

      {/* VLM Prior Ellipse */}
      <ellipse
        cx={mapMu(cfg.vlmMu)}
        cy={mapCom(cfg.vlmCom)}
        rx={rxScale(cfg.vlmSigMu)}
        ry={ryScale(cfg.vlmSigCom)}
        fill={R.plan}
        fillOpacity={0.12}
        stroke={R.plan}
        strokeWidth={1.8}
        strokeDasharray="5 3"
      />

      {/* 100 Weighted Particles */}
      {particles.map((pt, idx) => (
        <circle
          key={idx}
          cx={mapMu(pt.mu)}
          cy={mapCom(pt.com)}
          r={clamp(1.8 + pt.w * 75, 1.8, 5.2)}
          fill={R.signal}
          fillOpacity={clamp(0.25 + pt.w * 12, 0.25, 0.92)}
        />
      ))}

      {/* Posterior 1-σ Ellipse */}
      <ellipse
        cx={mapMu(postMu)}
        cy={mapCom(postCom)}
        rx={rxScale(postSigMu)}
        ry={ryScale(postSigCom)}
        fill={R.goal}
        fillOpacity={0.22}
        stroke={R.goal}
        strokeWidth={2.4}
      />

      {/* Hidden Truth */}
      <circle cx={mapMu(cfg.trueMu)} cy={mapCom(cfg.trueCom)} r={5.5} fill={R.error} stroke={R.ink} strokeWidth={1} />
      <text x={mapMu(cfg.trueMu) + 8} y={mapCom(cfg.trueCom) - 7} fontFamily={MONO} fontSize={12} fontWeight={700} fill={R.error}>
        truth
      </text>

      <text x={360} y={424} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.world}>
        A push beside the centre of mass makes the object turn. The turn shows where the mass is.
      </text>
    </Stage>
  );
}

// ===========================================================================
// Fig 9.5 · From a phone film to a trained robot
// Live sliders for RGB-D scan views, active Phys2Real pokes, parallel GPU
// worlds (64..4096), and Cosmos DR drive coupled mini-simulations.
// ===========================================================================

const R2S_MINI_POINTS = (() => {
  const rng = mulberry32(9501);
  return Array.from({ length: 44 }, (_, i) => ({
    x: 52 + (i % 11) * 16 + (rng() - 0.5) * 6,
    y: 280 + Math.floor(i / 11) * 20 + (rng() - 0.5) * 6,
    rx: 6 + rng() * 4,
    ry: 4 + rng() * 3,
    minViews: 10 + Math.floor(rng() * 88),
  }));
})();

export function Fm9_5() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [playing, togglePlay] = useReducer((p) => !p, true);
  const [scanViews, setScanViews] = useState(64);
  const [pokes, setPokes] = useState(3);
  const [gpuPower, setGpuPower] = useState(12); // 2^6=64 .. 2^12=4096
  const [cosmosDR, setCosmosDR] = useState(70);
  const [phase, setPhase] = useState(0);

  useRafLoop(
    (dt) => {
      setPhase((p) => (p + dt * 0.75) % 5);
    },
    { playing: playing && inView && !reduced },
  );

  const gpuEnvs = Math.pow(2, gpuPower);
  const stepsPerSec = gpuEnvs * 60;
  const minsTo50M = 50_000_000 / (stepsPerSec * 60);

  // Fidelity & real-world transfer model
  const geomQuality = clamp((scanViews - 10) / 85, 0.18, 0.99);
  const physQuality = pokes === 0 ? 0.38 : clamp(0.45 + pokes * 0.13, 0.45, 0.98);
  const rlQuality = clamp((gpuPower - 5) / 7, 0.35, 1.0);
  const visQuality = clamp(0.48 + (cosmosDR / 100) * 0.5, 0.48, 0.98);
  const realSuccess = Math.round(geomQuality * physQuality * rlQuality * visQuality * 100);
  const psnr = (21.5 + geomQuality * 11.8).toFixed(1);

  const activeStage = reduced ? 2 : Math.floor(phase);
  const stageLabels = [
    { name: "1. Film", metric: `${scanViews} images`, col: R.world },
    { name: "2. Rebuild", metric: `${psnr} dB`, col: R.signal },
    { name: "3. Push", metric: `${pokes} pushes`, col: R.plan },
    { name: "4. Practise", metric: `${gpuEnvs} copies`, col: R.goal },
    { name: "5. Real robot", metric: `${realSuccess}% success`, col: R.signal },
  ];

  // Predicted transfer curve over 0..5 RL minutes
  const curvePts = Array.from({ length: 16 }, (_, i) => {
    const mins = (i / 15) * 5;
    const progress = 1 - Math.exp(-mins / Math.max(minsTo50M * 0.35, 0.35));
    const val = realSuccess * progress;
    return [lerp(496, 672, i / 15), lerp(374, 266, val / 100)];
  });
  const curveD = curvePts.map((p, i) => `${i === 0 ? "M" : "L"} ${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(" ");

  return (
    <Stage
      innerRef={ref}
      title="Fig 9.5 · From a phone film to a trained robot"
      ariaLabel="Five steps from filming a scene to a robot trained in simulation, with four settings that change the success"
      controls={
        <>
          <Transport
            playing={playing}
            onPlay={togglePlay}
            onStep={() => setPhase((p) => (Math.floor(p) + 1) % 5)}
            onReset={() => {
              setScanViews(64);
              setPokes(3);
              setGpuPower(12);
              setCosmosDR(70);
            }}
            stepLabel="Step"
          />
          <Slider label="images" min={12} max={120} step={8} value={scanViews} onChange={setScanViews} />
          <Slider label="pushes" min={0} max={5} step={1} value={pokes} onChange={setPokes} />
          <Slider
            label="copies of the scene"
            min={6}
            max={12}
            step={1}
            value={gpuPower}
            fmt={(v) => `${Math.pow(2, v)}`}
            onChange={setGpuPower}
          />
          <Slider label="varied appearance" min={0} max={100} step={10} value={cosmosDR} fmt={(v) => `${v}%`} onChange={setCosmosDR} />
        </>
      }
    >
      <Readout
        x={24}
        y={32}
        rows={[
          { label: "practice steps", value: `${(stepsPerSec / 1000).toFixed(1)} thousand per second`, color: R.goal },
          { label: "real robot", value: `${realSuccess}% success expected`, color: realSuccess >= 70 ? R.goal : realSuccess >= 45 ? R.plan : R.error },
        ]}
      />
      <Legend
        x={490}
        y={30}
        items={[
          { color: R.signal, label: "shape and picture" },
          { color: R.plan, label: "mass, friction, light" },
          { color: R.goal, label: "practice" },
        ]}
      />

      {/* Top Strip: 5 Pipeline Nodes */}
      {stageLabels.map((st, idx) => {
        const x = 36 + idx * 132;
        const isAct = idx === activeStage;
        return (
          <g key={st.name} onClick={() => setPhase(idx)} style={{ cursor: "pointer" }}>
            <rect
              x={x}
              y={104}
              width={112}
              height={68}
              rx={2}
              fill={st.col}
              fillOpacity={isAct ? 0.22 : 0.08}
              stroke={st.col}
              strokeWidth={isAct ? 2.4 : 1.3}
            />
            <text x={x + 56} y={132} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={700} fill={R.ink}>
              {st.name}
            </text>
            <text x={x + 56} y={154} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={st.col}>
              {st.metric}
            </text>
            {idx < 4 && svgArrow(x + 112, 138, x + 130, 138, R.signal, 2, 7)}
          </g>
        );
      })}

      {/* Feedback loop */}
      <path d="M 620 172 Q 488 214 356 174" fill="none" stroke={R.plan} strokeWidth={1.8} strokeDasharray="5 3" />
      <text x={488} y={208} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.plan}>
        errors on the real robot improve the estimates
      </text>

      {/* Bottom 3 Coupled Live Mini-Simulations */}
      {/* Box 1: 3DGS + Watertight Mesh Reconstruction */}
      <rect x={36} y={226} width={206} height={166} rx={2} fill="none" stroke={R.line} />
      <text x={48} y={248} fontFamily={MONO} fontSize={12} fontWeight={700} fill={R.signal}>
        Surface of the scene
      </text>
      {R2S_MINI_POINTS.map((pt, i) => {
        const covered = scanViews >= pt.minViews;
        return (
          <ellipse
            key={i}
            cx={pt.x}
            cy={pt.y}
            rx={pt.rx}
            ry={pt.ry}
            fill={covered ? R.signal : R.error}
            fillOpacity={covered ? 0.5 : 0.14}
            stroke={covered ? R.signal : R.error}
            strokeDasharray={covered ? undefined : "2 2"}
          />
        );
      })}
      <text x={48} y={380} fontFamily={MONO} fontSize={12} fill={geomQuality > 0.7 ? R.goal : R.error}>
        {geomQuality > 0.7 ? "closed surface" : "too few images: holes"}
      </text>

      {/* Box 2: 4,096x GPU Envs + Cosmos Re-texturing */}
      <rect x={254} y={226} width={214} height={166} rx={2} fill="none" stroke={R.line} />
      <text x={266} y={248} fontFamily={MONO} fontSize={12} fontWeight={700} fill={R.goal}>
        {gpuEnvs} copies practise at once
      </text>
      {Array.from({ length: 12 }, (_, idx) => {
        const col = idx % 4;
        const row = Math.floor(idx / 4);
        const activeEnvs = Math.round(((gpuPower - 5) / 7) * 12);
        const on = idx < activeEnvs;
        const gx = 272 + col * 46;
        const gy = 266 + row * 32;
        const swing = on && !reduced ? Math.sin((phase * 3 + idx * 0.7) * Math.PI) * 8 : 0;
        const tint = cosmosDR > 30 ? (idx % 3 === 0 ? R.plan : idx % 3 === 1 ? R.signal : R.goal) : R.world;
        return (
          <g key={idx} opacity={on ? 1 : 0.2}>
            <rect x={gx} y={gy} width={36} height={24} rx={2} fill={tint} fillOpacity={0.14} stroke={tint} />
            <line x1={gx + 8} y1={gy + 18} x2={gx + 22 + swing * 0.5} y2={gy + 8} stroke={R.ink} strokeWidth={2} />
          </g>
        );
      })}
      <text x={266} y={380} fontFamily={MONO} fontSize={12} fill={cosmosDR >= 40 ? R.plan : R.world}>
        {cosmosDR < 40 ? "learns one kind of light" : "many kinds of light"}
      </text>

      {/* Box 3: Real-World Transfer Curve */}
      <rect x={480} y={226} width={206} height={166} rx={2} fill="none" stroke={R.line} />
      <text x={492} y={248} fontFamily={MONO} fontSize={12} fontWeight={700} fill={R.ink}>
        Success on the real robot
      </text>
      <line x1={496} y1={374} x2={672} y2={374} stroke={R.line} />
      <line x1={496} y1={264} x2={496} y2={374} stroke={R.line} />
      <path d={curveD} fill="none" stroke={realSuccess >= 70 ? R.goal : R.plan} strokeWidth={2.5} />
      <text x={584} y={388} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.world}>
        0 to 5 minutes of practice
      </text>

      <text x={360} y={424} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.world}>
        The success is a product of all four settings: one weak step holds back the whole chain.
      </text>
    </Stage>
  );
}

// ===========================================================================
// Fig 9.6 · Which imagined world for which task?
// Multi-objective exploration of CAD+DR, 3DGS+Phys2Real, Latent JEPA, Video DiT.
// ===========================================================================

type BackendSpec = {
  id: "cad" | "splat" | "jepa" | "video";
  name: string;
  short: string;
  color: string;
  contact: number;
  visual: number;
  speed: number;
  consist3d: number;
  spec: string;
};

const BACKENDS: BackendSpec[] = [
  { id: "cad", name: "classical simulator", short: "classical", color: R.world, contact: 95, visual: 36, speed: 98, consist3d: 96, spec: "over 200,000 steps per second" },
  { id: "splat", name: "scanned twin", short: "scanned twin", color: R.goal, contact: 88, visual: 90, speed: 74, consist3d: 94, spec: "120 images per second" },
  { id: "jepa", name: "compact model", short: "compact", color: R.signal, contact: 54, visual: 22, speed: 84, consist3d: 48, spec: "10 ms per prediction" },
  { id: "video", name: "video model", short: "video", color: R.plan, contact: 32, visual: 96, speed: 18, consist3d: 42, spec: "300 ms per clip" },
];

type TaskPresetId = "insertion" | "tabletop" | "mpc" | "synth";

export function Fm9_6() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [preset, setPreset] = useState<TaskPresetId>("tabletop");
  const [wContact, setWContact] = useState(8);
  const [wVisual, setWVisual] = useState(8);
  const [wSpeed, setWSpeed] = useState(6);
  const [previewId, setPreviewId] = useState<BackendSpec["id"] | null>(null);
  const [rollT, setRollT] = useState(0);

  useRafLoop(
    (dt) => {
      setRollT((t) => (t + dt * 0.55) % 1);
    },
    { playing: inView && !reduced },
  );

  const applyPreset = (p: TaskPresetId) => {
    setPreset(p);
    setPreviewId(null);
    if (p === "insertion") {
      setWContact(10);
      setWVisual(2);
      setWSpeed(9);
    } else if (p === "tabletop") {
      setWContact(8);
      setWVisual(8);
      setWSpeed(6);
    } else if (p === "mpc") {
      setWContact(5);
      setWVisual(1);
      setWSpeed(10);
    } else {
      setWContact(2);
      setWVisual(10);
      setWSpeed(2);
    }
  };

  const denom = Math.max(wContact + wVisual + wSpeed, 1);
  const scored = BACKENDS.map((b) => ({
    ...b,
    score: (wContact * b.contact + wVisual * b.visual + wSpeed * b.speed) / denom,
    fidelity: (b.contact + b.visual) * 0.5,
  }));
  const winner = scored.reduce((best, cur) => (cur.score > best.score ? cur : best), scored[0]);
  const active = scored.find((b) => b.id === previewId) ?? winner;

  // Pareto frontier scatter (Left box: x 36..244, y 106..390)
  const pxSpeed = (sp: number) => lerp(56, 232, sp / 100);
  const pyFid = (f: number) => lerp(360, 140, f / 100);

  // 4-axis Radar chart (Center box: cx=360, cy=252, radius=80)
  const radCx = 360;
  const radCy = 252;
  const radR = 58;
  const axes = [
    { label: "contact", ang: -Math.PI / 2, key: "contact" as const },
    { label: "looks", ang: 0, key: "visual" as const },
    { label: "speed", ang: Math.PI / 2, key: "speed" as const },
    { label: "3D", ang: Math.PI, key: "consist3d" as const },
  ];

  const tSim = reduced ? 0.65 : rollT;
  const armX = lerp(502, 616, tSim);
  const clipPen = active.id === "video" ? Math.sin(tSim * Math.PI) * 14 : 0;

  return (
    <Stage
      innerRef={ref}
      title="Fig 9.6 · Which imagined world for which task?"
      ariaLabel="Four kinds of simulated worlds compared by contact, appearance, speed and geometry"
      controls={
        <>
          <Tabs
            options={[
              { id: "insertion", label: "Insert a peg" },
              { id: "tabletop", label: "Work on a table" },
              { id: "mpc", label: "Plan quickly" },
              { id: "synth", label: "Produce videos" },
            ]}
            value={preset}
            onChange={applyPreset}
          />
          <Slider label="contact" min={0} max={10} step={1} value={wContact} onChange={setWContact} />
          <Slider label="appearance" min={0} max={10} step={1} value={wVisual} onChange={setWVisual} />
          <Slider label="speed" min={0} max={10} step={1} value={wSpeed} onChange={setWSpeed} />
        </>
      }
    >
      <Readout
        x={24}
        y={32}
        rows={[
          { label: "best choice", value: `${winner.name} (${winner.score.toFixed(0)} of 100)`, color: winner.color },
          { label: "shown here", value: active.name, color: active.color },
        ]}
      />
      <Legend
        x={490}
        y={20}
        items={[
          { color: R.goal, label: "scanned twin" },
          { color: R.world, label: "classical simulator" },
          { color: R.signal, label: "compact model" },
          { color: R.plan, label: "video model" },
        ]}
      />

      {/* Left: Pareto Frontier Scatter */}
      <rect x={32} y={104} width={216} height={290} rx={2} fill="none" stroke={R.line} />
      <text x={44} y={124} fontFamily={MONO} fontSize={12} fontWeight={700} fill={R.ink}>
        Speed and realism
      </text>
      <line x1={52} y1={360} x2={236} y2={360} stroke={R.line} />
      <line x1={52} y1={138} x2={52} y2={360} stroke={R.line} />
      <text x={144} y={380} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.world}>
        faster to the right
      </text>

      {/* Non-dominated frontier (Video -> 3DGS -> CAD) */}
      <path
        d={`M ${pxSpeed(BACKENDS[3].speed)} ${pyFid((BACKENDS[3].contact + BACKENDS[3].visual) / 2)} L ${pxSpeed(BACKENDS[1].speed)} ${pyFid((BACKENDS[1].contact + BACKENDS[1].visual) / 2)} L ${pxSpeed(BACKENDS[0].speed)} ${pyFid((BACKENDS[0].contact + BACKENDS[0].visual) / 2)}`}
        fill="none"
        stroke={R.signal}
        strokeWidth={1.6}
        strokeDasharray="4 3"
      />
      {scored.map((b) => {
        const cx = pxSpeed(b.speed);
        const cy = pyFid(b.fidelity);
        const isAct = b.id === active.id;
        return (
          <g key={b.id} onClick={() => setPreviewId(b.id)} style={{ cursor: "pointer" }}>
            <circle cx={cx} cy={cy} r={isAct ? 8.5 : 6} fill={b.color} stroke={isAct ? R.ink : "none"} strokeWidth={2} />
            <text x={cx} y={b.id === "video" || b.id === "cad" ? cy + 22 : cy - 13} textAnchor={b.speed > 90 ? "end" : "middle"} fontFamily={MONO} fontSize={12} fontWeight={isAct ? 700 : 500} fill={b.color}>
              {b.short}
            </text>
          </g>
        );
      })}

      {/* Center: 4-Axis Radar Chart */}
      <rect x={256} y={104} width={210} height={290} rx={2} fill="none" stroke={R.line} />
      <text x={268} y={124} fontFamily={MONO} fontSize={12} fontWeight={700} fill={R.ink}>
        Four strengths
      </text>
      {[0.4, 0.7, 1.0].map((frac, i) => (
        <polygon
          key={i}
          points={axes.map((a) => `${(radCx + Math.cos(a.ang) * radR * frac).toFixed(1)},${(radCy + Math.sin(a.ang) * radR * frac).toFixed(1)}`).join(" ")}
          fill="none"
          stroke={R.line}
          strokeDasharray={i < 2 ? "3 3" : undefined}
        />
      ))}
      {axes.map((a) => {
        const lx = radCx + Math.cos(a.ang) * (radR + 18);
        const ly = radCy + Math.sin(a.ang) * (radR + 14) + 4;
        return (
          <g key={a.label}>
            <line x1={radCx} y1={radCy} x2={radCx + Math.cos(a.ang) * radR} y2={radCy + Math.sin(a.ang) * radR} stroke={R.line} />
            <text x={lx} y={ly} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.world}>
              {a.label}
            </text>
          </g>
        );
      })}
      {scored.map((b) => {
        const isAct = b.id === active.id;
        const pts = axes
          .map((a) => {
            const rLen = (b[a.key] / 100) * radR;
            return `${(radCx + Math.cos(a.ang) * rLen).toFixed(1)},${(radCy + Math.sin(a.ang) * rLen).toFixed(1)}`;
          })
          .join(" ");
        return (
          <polygon
            key={b.id}
            points={pts}
            fill={b.color}
            fillOpacity={isAct ? 0.28 : 0.06}
            stroke={b.color}
            strokeWidth={isAct ? 2.4 : 1.1}
          />
        );
      })}

      {/* Right: Live Rollout Preview */}
      <rect x={474} y={104} width={214} height={290} rx={2} fill="none" stroke={active.color} strokeWidth={1.8} />
      <text x={488} y={126} fontFamily={MONO} fontSize={12} fontWeight={700} fill={active.color}>
        Example: {active.name}
      </text>
      <text x={488} y={146} fontFamily={MONO} fontSize={12} fill={R.world}>
        {active.spec}
      </text>

      {/* Mini cup & gripper rollout */}
      <line x1={492} y1={314} x2={670} y2={314} stroke={R.line} strokeWidth={2} />
      {active.id === "jepa" ? (
        // Latent embedding dots instead of pixels
        <>
          {[0, 1, 2, 3, 4].map((k) => (
            <circle
              key={k}
              cx={510 + k * 34}
              cy={246 + Math.sin(k + tSim * 6) * 14}
              r={k === 4 ? 9 : 6}
              fill={R.signal}
              fillOpacity={0.25 + k * 0.16}
              stroke={R.signal}
            />
          ))}
          <text x={581} y={294} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.signal}>
            predicts numbers, no images
          </text>
        </>
      ) : (
        <>
          {/* Mug target */}
          <rect
            x={608}
            y={260}
            width={34}
            height={52}
            rx={2}
            fill={active.id === "cad" ? R.world : R.goal}
            fillOpacity={active.id === "cad" ? 0.25 : 0.35}
            stroke={active.id === "cad" ? R.world : R.goal}
            strokeDasharray={active.id === "splat" ? "3 2" : undefined}
            strokeWidth={2}
          />
          {/* Gripper approaching */}
          <line x1={496} y1={220} x2={armX + clipPen} y2={276} stroke={active.color} strokeWidth={4} strokeLinecap="round" />
          <circle cx={armX + clipPen} cy={276} r={7} fill={active.color} stroke={R.ink} />
          {active.id === "video" && (
            <text x={581} y={336} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.error}>
              the hand passes into the mug
            </text>
          )}
          {active.id === "splat" && (
            <text x={581} y={336} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.goal}>
              real appearance, clean contact
            </text>
          )}
          {active.id === "cad" && (
            <text x={581} y={336} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.world}>
              clean contact, artificial look
            </text>
          )}
        </>
      )}

      <text x={488} y={376} fontFamily={MONO} fontSize={12} fill={R.ink}>
        Value for this task: {active.score.toFixed(0)} of 100
      </text>

      <text x={360} y={424} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.world}>
        No world is best at everything. Click a point to compare its strengths.
      </text>
    </Stage>
  );
}
