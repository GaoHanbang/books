"use client";

import { useMemo, useReducer, useRef, useState } from "react";
import {
  R,
  MONO,
  Btn,
  Slider,
  Tabs,
  Stage,
  Legend,
  Readout,
  Transport,
  Scene3D,
  useOrbit,
  useRafLoop,
  usePrefersReducedMotion,
  useStageVisibility,
  svgPoint,
  clamp,
  lerp,
  mulberry32,
  v3,
  quat,
  seg3,
  dot3,
  label3,
  grid3,
  box3,
  ring3,
  curve3,
  type V3,
  type Prim3D,
  type Camera3D,
} from "../kit";

// ===========================================================================
// Fig 4.1 · From noise to one of two actions
// Integrates 24 particles from N(0, 1) under curved VP-Cosine Diffusion vs
// straight Conditional Flow Matching using 1st-order Euler or 2nd-order Heun.
// ===========================================================================

type GenView41 = "both" | "flow" | "diff";
type Solver41 = "euler" | "heun";

const MODES_41 = [-0.95, 0.95];
const SIGMA_1 = 0.08;

const PARTICLES_41: number[] = (() => {
  const rnd = mulberry32(4101);
  const pts: number[] = [];
  for (let i = 0; i < 24; i++) {
    // Stratified Box-Muller samples across N(0, 1)
    const u = clamp((i + 0.5) / 24, 0.02, 0.98);
    const z = Math.sqrt(-2 * Math.log(1 - Math.abs(2 * u - 1) * 0.85)) * (u < 0.5 ? -1 : 1);
    const jitter = (rnd() - 0.5) * 0.08;
    pts.push(clamp(z * 0.72 + jitter, -1.38, 1.38));
  }
  return pts;
})();

function flowVelocity41(a: number, tau: number): number {
  const sigTauSq = (1 - tau) * (1 - tau) + tau * tau * SIGMA_1 * SIGMA_1;
  const ws = MODES_41.map((mu) =>
    Math.exp(-((a - tau * mu) ** 2) / (2 * Math.max(sigTauSq, 1e-4))),
  );
  const wSum = ws[0] + ws[1] || 1;
  let v = 0;
  for (let i = 0; i < 2; i++) {
    const mu = MODES_41[i];
    const vm = ((1 - tau) * (mu - a) + tau * SIGMA_1 * SIGMA_1 * a) / Math.max(sigTauSq, 1e-4);
    v += (ws[i] / wSum) * vm;
  }
  return v;
}

function diffusionVelocity41(a: number, tau: number): number {
  const th = (Math.PI / 2) * clamp(tau, 0.002, 0.998);
  const al = Math.sin(th);
  const sg = Math.cos(th);
  const dal = (Math.PI / 2) * Math.cos(th);
  const dsg = -(Math.PI / 2) * Math.sin(th);
  const varTau = al * al * SIGMA_1 * SIGMA_1 + sg * sg;
  const ws = MODES_41.map((mu) =>
    Math.exp(-((a - al * mu) ** 2) / (2 * Math.max(varTau, 1e-4))),
  );
  const wSum = ws[0] + ws[1] || 1;
  let v = 0;
  for (let i = 0; i < 2; i++) {
    const mu = MODES_41[i];
    const a1Hat = (al * SIGMA_1 * SIGMA_1 * a + sg * sg * mu) / Math.max(varTau, 1e-4);
    const a0Hat = (a - al * a1Hat) / Math.max(sg, 1e-3);
    v += (ws[i] / wSum) * (dal * a1Hat + dsg * a0Hat);
  }
  return v;
}

function integrateODE41(
  a0: number,
  K: number,
  solver: Solver41,
  velFn: (a: number, t: number) => number,
): [number, number][] {
  const pts: [number, number][] = [[0, a0]];
  let a = a0;
  const dt = 1 / K;
  for (let s = 0; s < K; s++) {
    const t = s * dt;
    const v1 = velFn(a, t);
    if (solver === "euler") {
      a = clamp(a + dt * v1, -1.7, 1.7);
    } else {
      const aPred = clamp(a + dt * v1, -1.7, 1.7);
      const v2 = velFn(aPred, Math.min(0.998, t + dt));
      a = clamp(a + 0.5 * dt * (v1 + v2), -1.7, 1.7);
    }
    pts.push([(s + 1) * dt, a]);
  }
  return pts;
}

export function Fm4_1() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [steps, setSteps] = useState(4);
  const [view, setView] = useState<GenView41>("both");
  const [solver, setSolver] = useState<Solver41>("euler");
  const [progress, setProgress] = useState(1);
  const [playing, togglePlay] = useReducer((p) => !p, false);

  useRafLoop(
    (dt) => {
      if (!playing) return;
      setProgress((p) => {
        const nxt = p + dt * 0.42;
        return nxt > 1.08 ? 0 : nxt;
      });
    },
    { playing: playing && inView && !reduced },
  );

  const { flowPaths, diffPaths, flowErr, diffErr, quiverArrows } = useMemo(() => {
    const fp = PARTICLES_41.map((a0) => integrateODE41(a0, steps, solver, flowVelocity41));
    const dp = PARTICLES_41.map((a0) => integrateODE41(a0, steps, solver, diffusionVelocity41));
    const errOf = (paths: [number, number][][]) =>
      paths.reduce((acc, p) => {
        const end = p[p.length - 1][1];
        return acc + Math.min(Math.abs(end - MODES_41[0]), Math.abs(end - MODES_41[1]));
      }, 0) / paths.length;

    // 9 x 7 quiver arrows across (tau, a)
    const activeFn = view === "diff" ? diffusionVelocity41 : flowVelocity41;
    const qv: { t: number; a: number; v: number }[] = [];
    for (let it = 0; it < 9; it++) {
      const tau = 0.06 + (it / 8) * 0.88;
      for (let ia = 0; ia < 7; ia++) {
        const a = -1.2 + (ia / 6) * 2.4;
        qv.push({ t: tau, a, v: clamp(activeFn(a, tau), -2.4, 2.4) });
      }
    }

    return {
      flowPaths: fp,
      diffPaths: dp,
      flowErr: errOf(fp),
      diffErr: errOf(dp),
      quiverArrows: qv,
    };
  }, [steps, solver, view]);

  // Left plot: tau in [0..1] -> x in [62..474], a in [-1.45..1.45] -> y in [378..134]
  const tx = (t: number) => 62 + t * 412;
  const ay = (a: number) => 256 - clamp(a, -1.45, 1.45) * 82;
  const maxStepVis = Math.max(1, Math.round(clamp(progress, 0, 1) * steps));
  const nfe = solver === "euler" ? steps : Math.max(1, 2 * steps - 1);

  const renderPaths = (paths: [number, number][][], color: string, dashed: boolean) =>
    paths.map((pts, idx) => {
      const sub = pts.slice(0, maxStepVis + 1);
      const last = sub[sub.length - 1];
      return (
        <g key={`${dashed ? "d" : "f"}${idx}`}>
          <path
            d={sub.map(([t, a], i) => `${i === 0 ? "M" : "L"}${tx(t).toFixed(1)},${ay(a).toFixed(1)}`).join(" ")}
            fill="none"
            stroke={color}
            strokeWidth={1.6}
            strokeDasharray={dashed ? "5 3" : undefined}
            opacity={0.72}
          />
          <circle cx={tx(last[0])} cy={ay(last[1])} r={3} fill={color} />
        </g>
      );
    });

  return (
    <Stage
      innerRef={ref}
      title="Fig 4.1 · From noise to one of two actions"
      ariaLabel={`24 random points move to two targets in ${steps} steps; error with flow matching ${flowErr.toFixed(3)}, with diffusion ${diffErr.toFixed(3)}`}
      controls={
        <>
          <Transport
            playing={playing}
            onPlay={togglePlay}
            onStep={() => setProgress((p) => (p >= 1 ? 1 / steps : Math.min(1, p + 1 / steps)))}
            onReset={() => setProgress(1)}
          />
          <Slider label="steps" min={1} max={24} step={1} value={steps} onChange={setSteps} />
          <Tabs
            options={[
              { id: "euler", label: "Euler" },
              { id: "heun", label: "Heun" },
            ]}
            value={solver}
            onChange={setSolver}
          />
          <Tabs
            options={[
              { id: "both", label: "Both" },
              { id: "flow", label: "Flow" },
              { id: "diff", label: "Diffusion" },
            ]}
            value={view}
            onChange={setView}
          />
        </>
      }
    >
      <Readout
        x={24}
        y={32}
        rows={[
          { label: "network calls", value: `${nfe} (${solver === "euler" ? "Euler" : "Heun"})`, color: R.ink },
          { label: "error, flow", value: flowErr.toFixed(3), color: flowErr < 0.08 ? R.goal : R.plan },
          { label: "error, diffusion", value: diffErr.toFixed(3), color: diffErr < 0.08 ? R.goal : R.error },
        ]}
      />
      <Legend
        x={490}
        y={30}
        items={[
          { color: R.signal, label: "flow matching" },
          { color: R.plan, label: "diffusion", dash: true },
          { color: R.goal, label: "the two good actions" },
        ]}
      />

      {/* Left panel: Vector-field quiver + 24-particle integration */}
      <rect x={36} y={108} width={462} height={284} rx={2} fill={R.card} stroke={R.line} />
      <text x={48} y={126} fontFamily={MONO} fontSize={12} fill={R.world}>
        24 random starting points move to an action
      </text>
      <line x1={62} y1={256} x2={474} y2={256} stroke={R.line} strokeWidth={1.2} />

      {/* Quiver arrows */}
      {quiverArrows.map((q, i) => {
        const x1 = tx(q.t);
        const y1 = ay(q.a);
        const dx = 18;
        const dy = -q.v * 11;
        return (
          <line
            key={`qv${i}`}
            x1={x1}
            y1={y1}
            x2={x1 + dx}
            y2={y1 + dy}
            stroke={view === "diff" ? R.plan : R.signal}
            strokeWidth={1.2}
            opacity={0.28}
            strokeLinecap="round"
          />
        );
      })}

      {/* Target mode landing bands */}
      {MODES_41.map((mu, i) => (
        <circle key={`m${i}`} cx={tx(1)} cy={ay(mu)} r={9} fill={R.fillGreen} stroke={R.goal} strokeWidth={2} />
      ))}

      {(view === "both" || view === "diff") && renderPaths(diffPaths, R.plan, true)}
      {(view === "both" || view === "flow") && renderPaths(flowPaths, R.signal, false)}

      <text x={62} y={380} fontFamily={MONO} fontSize={12} fill={R.world}>
        τ = 0, noise
      </text>
      <text x={474} y={380} textAnchor="end" fontFamily={MONO} fontSize={12} fill={R.world}>
        τ = 1, action
      </text>

      {/* Right panel: Mode landing error comparison */}
      <rect x={510} y={108} width={176} height={284} rx={2} fill={R.card} stroke={R.line} />
      <text x={522} y={126} fontFamily={MONO} fontSize={12} fill={R.world}>
        Distance from target
      </text>

      {[
        { label: "Flow matching", err: flowErr, col: R.signal, y: 162 },
        { label: "Diffusion", err: diffErr, col: R.plan, y: 236 },
      ].map((b) => (
        <g key={b.label}>
          <text x={522} y={b.y} fontFamily={MONO} fontSize={12} fill={R.ink}>
            {b.label}
          </text>
          <rect x={522} y={b.y + 10} width={150} height={18} rx={2} fill="#ffffff" stroke={R.line} />
          <rect
            x={522}
            y={b.y + 10}
            width={clamp((b.err / 0.5) * 150, 4, 150)}
            height={18}
            rx={2}
            fill={b.err < 0.08 ? R.goal : b.col}
          />
          <text x={522} y={b.y + 44} fontFamily={MONO} fontSize={12} fill={b.err < 0.08 ? R.goal : R.error}>
            average {b.err.toFixed(3)}
          </text>
        </g>
      ))}

      <rect x={522} y={306} width={150} height={70} rx={2} fill="#ffffff" stroke={R.line} />
      <text x={530} y={326} fontFamily={MONO} fontSize={12} fill={R.world}>
        Error per step:
      </text>
      <text x={530} y={346} fontFamily={MONO} fontSize={12} fill={R.ink}>
        {solver === "euler" ? "first order (Euler)" : "second order (Heun)"}
      </text>
      <text x={530} y={365} fontFamily={MONO} fontSize={12} fill={R.goal}>
        {steps <= 4 ? "flow stays precise" : "both are precise"}
      </text>

      <text x={360} y={424} textAnchor="middle" fontFamily={MONO} fontSize={12.5} fill={R.world}>
        With few steps, the straight paths of flow matching land closer than the curved paths of diffusion.
      </text>
    </Stage>
  );
}

// ===========================================================================
// Fig 4.2 · Six random plans become six good ones
// 6 simultaneous denoising 3D chunks + per-step variance cloud + adjustable
// divider height + 3-DoF articulated arm executing the selected clean arc.
// ===========================================================================

const CHUNK_LEN_42 = 18;
const NUM_CHUNKS_42 = 6;

const NOISE_CHUNKS_42: V3[][] = (() => {
  const rnd = mulberry32(4202);
  const g = () => {
    const u = Math.max(rnd(), 1e-6);
    const v = rnd();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  };
  return Array.from({ length: NUM_CHUNKS_42 }, () =>
    Array.from({ length: CHUNK_LEN_42 }, () => [g() * 0.44, g() * 0.44, 0.42 + g() * 0.32]),
  );
})();

function makeCleanChunks42(divH: number): V3[][] {
  const peakZ = Math.max(0.32, divH + 0.16);
  return Array.from({ length: NUM_CHUNKS_42 }, (_, k) => {
    const sideSign = k % 2 === 0 ? 1 : -1;
    const latAmp = 0.16 + 0.08 * (k / NUM_CHUNKS_42);
    return Array.from({ length: CHUNK_LEN_42 }, (__, i) => {
      const u = i / (CHUNK_LEN_42 - 1);
      const x = lerp(-0.78, 0.82, u);
      const y = sideSign * latAmp * Math.sin(Math.PI * u) - 0.06;
      const z = 0.15 + peakZ * Math.sin(Math.PI * u);
      return [x, y, z];
    });
  });
}

// Analytical 3-DoF robot arm IK (base at [-0.88, -0.55, 0], shoulder yaw + L1 + L2)
function solve3DofArm(target: V3): { shoulder: V3; elbow: V3; wrist: V3 } {
  const base: V3 = [-0.72, -0.52, 0.0];
  const shoulder: V3 = [-0.72, -0.52, 0.28];
  const dx = target[0] - shoulder[0];
  const dy = target[1] - shoulder[1];
  const dz = target[2] - shoulder[2];
  const rHoriz = Math.hypot(dx, dy) || 1e-4;
  const dist = Math.min(Math.hypot(rHoriz, dz), 1.85);
  const L1 = 0.98;
  const L2 = 0.95;
  const cosQ2 = clamp((dist * dist - L1 * L1 - L2 * L2) / (2 * L1 * L2), -1, 1);
  const q2 = -Math.acos(cosQ2);
  const elev = Math.atan2(dz, rHoriz);
  const q1 = elev - Math.atan2(L2 * Math.sin(q2), L1 + L2 * Math.cos(q2));
  const ux = dx / rHoriz;
  const uy = dy / rHoriz;
  const elbow: V3 = [
    shoulder[0] + ux * (L1 * Math.cos(q1)),
    shoulder[1] + uy * (L1 * Math.cos(q1)),
    shoulder[2] + L1 * Math.sin(q1),
  ];
  // Base pedestal drawn via segments from base -> shoulder
  void base;
  return { shoulder, elbow, wrist: target };
}

export function Fm4_2() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const orbit = useOrbit(-32, 24);
  const [tau, setTau] = useState(0.85);
  const [divH, setDivH] = useState(0.38);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [playing, togglePlay] = useReducer((p) => !p, false);

  useRafLoop(
    (dt) => {
      if (!playing) return;
      setTau((t) => {
        const nxt = t + dt * 0.28;
        return nxt > 1.0 ? 0.0 : nxt;
      });
    },
    { playing: playing && inView && !reduced },
  );

  const cam: Camera3D = {
    yawDeg: orbit.yawDeg,
    pitchDeg: orbit.pitchDeg,
    dist: 4.1,
    fov: 5.5,
    zoom: 168,
    cx: 360,
    cy: 266,
    target: [0, -0.08, 0.28],
  };

  const { chunksTau, meanSpread, armPose } = useMemo(() => {
    const cleans = makeCleanChunks42(divH);
    const cur = cleans.map((clean, k) =>
      clean.map((c, i) => v3.lerp(NOISE_CHUNKS_42[k][i], c, tau)),
    );

    // Per-step variance spread across the 6 chunks
    let spreadSum = 0;
    for (let i = 0; i < CHUNK_LEN_42; i++) {
      let mx = 0;
      let my = 0;
      let mz = 0;
      for (let k = 0; k < NUM_CHUNKS_42; k++) {
        mx += cur[k][i][0];
        my += cur[k][i][1];
        mz += cur[k][i][2];
      }
      mx /= NUM_CHUNKS_42;
      my /= NUM_CHUNKS_42;
      mz /= NUM_CHUNKS_42;
      for (let k = 0; k < NUM_CHUNKS_42; k++) {
        spreadSum += v3.len(v3.sub(cur[k][i], [mx, my, mz]));
      }
    }

    const sel = cur[selectedIdx];
    const tipIdx = Math.min(CHUNK_LEN_42 - 1, Math.round(tau * (CHUNK_LEN_42 - 1)));
    const arm = solve3DofArm(sel[tipIdx]);

    return {
      chunksTau: cur,
      meanSpread: spreadSum / (CHUNK_LEN_42 * NUM_CHUNKS_42),
      armPose: arm,
    };
  }, [tau, divH, selectedIdx]);

  const prims: Prim3D[] = useMemo(() => {
    const out: Prim3D[] = [];
    out.push(...grid3(1.1, 0.36, R.line));

    // Adjustable central divider obstacle
    out.push(...box3([0, -0.06, divH / 2], quat.id, 0.14, 0.56, divH, R.error));
    out.push(label3([0, -0.06, divH + 0.08], `divider`, R.error, { anchor: "middle", size: 12 }));

    // Target mug ring
    out.push(...ring3([0.82, -0.06, 0.14], [0, 0, 1], 0.12, R.goal));
    out.push(dot3([0.82, -0.06, 0.15], R.goal, { r: 4.5 }));
    out.push(label3([0.82, -0.06, 0.30], "mug", R.goal, { anchor: "middle", size: 12 }));

    // 5 background denoising chunks + variance dots
    chunksTau.forEach((pts, k) => {
      const isSel = k === selectedIdx;
      for (let i = 0; i < CHUNK_LEN_42 - 1; i++) {
        out.push(
          seg3(pts[i], pts[i + 1], isSel ? R.signal : R.plan, {
            width: isSel ? 3.2 : 1.4,
            opacity: isSel ? 0.95 : 0.38,
          }),
        );
      }
      if (!isSel) {
        out.push(dot3(pts[CHUNK_LEN_42 - 1], R.plan, { r: 2.6 }));
      }
    });

    // Articulated 3-DoF Robot Arm executing selected chunk
    const baseFoot: V3 = [-0.72, -0.52, 0.0];
    out.push(seg3(baseFoot, armPose.shoulder, R.world, { width: 5 }));
    out.push(seg3(armPose.shoulder, armPose.elbow, R.ink, { width: 4.5 }));
    out.push(seg3(armPose.elbow, armPose.wrist, R.signal, { width: 3.6 }));
    out.push(dot3(armPose.shoulder, R.ink, { r: 4.5 }));
    out.push(dot3(armPose.elbow, R.plan, { r: 4 }));
    out.push(dot3(armPose.wrist, R.goal, { r: 4.5 }));

    // Gripper fork
    const tip = armPose.wrist;
    out.push(...curve3((t) => [tip[0] + 0.06 * Math.cos(t * Math.PI), tip[1] + 0.06, tip[2] + 0.05 * Math.sin(t * Math.PI)], R.plan, { n: 8, width: 2.2 }));
    out.push(...curve3((t) => [tip[0] + 0.06 * Math.cos(t * Math.PI), tip[1] - 0.06, tip[2] + 0.05 * Math.sin(t * Math.PI)], R.plan, { n: 8, width: 2.2 }));

    return out;
  }, [chunksTau, selectedIdx, divH, armPose]);

  return (
    <Stage
      innerRef={ref}
      title="Fig 4.2 · Six random plans become six good ones"
      ariaLabel={`Six plans for an arm at flow time ${tau.toFixed(2)}, divider height ${divH.toFixed(2)} metres`}
      svgProps={orbit.svgProps}
      controls={
        <>
          <Transport
            playing={playing}
            onPlay={togglePlay}
            onStep={() => setTau((t) => (t >= 0.99 ? 0 : Math.min(1, +(t + 0.1).toFixed(2))))}
            onReset={() => setTau(0)}
          />
          <Slider label="flow τ" min={0} max={1} step={0.02} value={tau} onChange={setTau} fmt={(v) => v.toFixed(2)} />
          <Slider label="divider" min={0.18} max={0.62} step={0.04} value={divH} onChange={setDivH} fmt={(v) => `${v.toFixed(2)} m`} />
          <Btn onClick={() => setSelectedIdx((s) => (s + 1) % NUM_CHUNKS_42)}>Show next plan</Btn>
          <Btn onClick={orbit.reset}>Reset view</Btn>
        </>
      }
    >
      <Readout
        x={24}
        y={32}
        rows={[
          { label: "flow time τ", value: tau.toFixed(2), color: R.signal },
          { label: "spread of plans", value: `${meanSpread.toFixed(2)} m`, color: meanSpread < 0.16 ? R.goal : R.plan },
          { label: "plan shown", value: `${selectedIdx + 1} (${selectedIdx % 2 === 0 ? "one side" : "other side"})`, color: R.ink },
        ]}
      />
      <Legend
        x={490}
        y={30}
        items={[
          { color: R.signal, label: "plan of the arm" },
          { color: R.plan, label: "five other plans" },
          { color: R.error, label: "divider" },
        ]}
      />

      <Scene3D cam={cam} prims={prims} />

      <text x={360} y={424} textAnchor="middle" fontFamily={MONO} fontSize={12.5} fill={R.world}>
        At τ = 0 all plans are noise. At τ = 1 each goes round the divider on one side. Drag to look around.
      </text>
    </Stage>
  );
}

// ===========================================================================
// Fig 4.3 · Which moments of the flow to practise most
// Samples quadrature points from τ = s * (1 - Beta(α, β)), solves a real 4x4
// weighted least-squares velocity predictor, and measures true 4-step rollout.
// ===========================================================================

// Solve 4x4 linear system Ax = b via partial-pivoting Gaussian elimination
function solve4x4(A: number[][], b: number[]): number[] {
  const M = A.map((row, i) => [...row, b[i]]);
  for (let col = 0; col < 4; col++) {
    let piv = col;
    for (let r = col + 1; r < 4; r++) {
      if (Math.abs(M[r][col]) > Math.abs(M[piv][col])) piv = r;
    }
    const tmp = M[col];
    M[col] = M[piv];
    M[piv] = tmp;
    const diag = Math.abs(M[col][col]) < 1e-8 ? 1e-8 : M[col][col];
    for (let r = col + 1; r < 4; r++) {
      const f = M[r][col] / diag;
      for (let c = col; c < 5; c++) M[r][c] -= f * M[col][c];
    }
  }
  const x = [0, 0, 0, 0];
  for (let i = 3; i >= 0; i--) {
    let s = M[i][4];
    for (let j = i + 1; j < 4; j++) s -= M[i][j] * x[j];
    x[i] = s / (Math.abs(M[i][i]) < 1e-8 ? 1e-8 : M[i][i]);
  }
  return x;
}

// Basis features for approximating bimodal 1D flow velocity v(a, tau)
function flowBasis(a: number, tau: number): [number, number, number, number] {
  return [
    Math.tanh(2.2 * a) * (1 - 0.35 * tau),
    a * (1 - tau),
    Math.tanh(2.2 * a) * tau,
    -a * tau,
  ];
}

export function Fm4_3() {
  const [alpha, setAlpha] = useState(1.5);
  const [beta, setBeta] = useState(1.0);
  const [inverted, setInverted] = useState(false);
  const s = 0.999;

  const {
    pdfPts,
    quadTaus,
    lowMass,
    highMass,
    coarseL2,
    fineL2,
    rolloutSuccess,
  } = useMemo(() => {
    const N = 120;
    const raw: { tau: number; pdf: number }[] = [];
    let area = 0;
    for (let i = 0; i <= N; i++) {
      const tau = 0.002 + ((0.998 - 0.002) * i) / N;
      const x = inverted ? clamp(tau / s, 1e-4, 1 - 1e-4) : clamp(1 - tau / s, 1e-4, 1 - 1e-4);
      const val = Math.pow(x, alpha - 1) * Math.pow(1 - x, beta - 1);
      raw.push({ tau, pdf: val });
      if (i > 0) area += 0.5 * (raw[i - 1].pdf + val) * (raw[i].tau - raw[i - 1].tau);
    }
    const norm = raw.map((r) => ({ tau: r.tau, pdf: r.pdf / Math.max(area, 1e-6) }));

    // Build CDF for deterministic quantile sampling of 32 quadrature points
    const cdf: number[] = [0];
    for (let i = 1; i < norm.length; i++) {
      cdf.push(cdf[i - 1] + 0.5 * (norm[i - 1].pdf + norm[i].pdf) * (norm[i].tau - norm[i - 1].tau));
    }
    const tot = cdf[cdf.length - 1] || 1;
    const taus: number[] = [];
    const M = 32;
    for (let k = 0; k < M; k++) {
      const u = ((k + 0.5) / M) * tot;
      let idx = 0;
      while (idx < cdf.length - 1 && cdf[idx] < u) idx++;
      taus.push(norm[idx].tau);
    }

    let low = 0;
    let high = 0;
    for (let i = 1; i < norm.length; i++) {
      const dt = norm[i].tau - norm[i - 1].tau;
      const m = 0.5 * (norm[i - 1].pdf + norm[i].pdf) * dt;
      const tMid = 0.5 * (norm[i - 1].tau + norm[i].tau);
      if (tMid < 0.35) low += m;
      else if (tMid >= 0.7) high += m;
    }

    // Fit 4-basis velocity field v_hat(a, tau) via ridge least-squares on samples drawn from p(tau)
    const rnd = mulberry32(4303);
    const XtX = Array.from({ length: 4 }, () => [0, 0, 0, 0]);
    const Xty = [0, 0, 0, 0];
    for (let i = 0; i < 4; i++) XtX[i][i] = 0.08;

    for (const tauQ of taus) {
      for (let j = 0; j < 5; j++) {
        const a = (rnd() - 0.5) * 2.2;
        const yTrue = flowVelocity41(a, tauQ);
        const phi = flowBasis(a, tauQ);
        for (let r = 0; r < 4; r++) {
          Xty[r] += phi[r] * yTrue;
          for (let c = 0; c < 4; c++) {
            XtX[r][c] += phi[r] * phi[c];
          }
        }
      }
    }
    const w = solve4x4(XtX, Xty);
    const predV = (a: number, tau: number) => {
      const phi = flowBasis(a, tau);
      return w[0] * phi[0] + w[1] * phi[1] + w[2] * phi[2] + w[3] * phi[3];
    };

    // Evaluate true L2 field errors in coarse (tau < 0.35) vs fine (tau >= 0.70) regimes
    const evalErr = (tLo: number, tHi: number) => {
      let sq = 0;
      let cnt = 0;
      for (let it = 0; it < 6; it++) {
        const t = lerp(tLo, tHi, it / 5);
        for (let ia = 0; ia < 9; ia++) {
          const a = -1.1 + (ia / 8) * 2.2;
          const e = predV(a, t) - flowVelocity41(a, t);
          sq += e * e;
          cnt++;
        }
      }
      return Math.sqrt(sq / cnt);
    };

    const cErr = evalErr(0.05, 0.32);
    const fErr = evalErr(0.72, 0.95);

    // Run real 4-step Euler rollout across 16 particles using the learned field!
    let hits = 0;
    const nTest = 16;
    for (let p = 0; p < nTest; p++) {
      let a = -1.1 + (p / (nTest - 1)) * 2.2;
      if (Math.abs(a) < 0.08) a = p % 2 === 0 ? 0.12 : -0.12;
      for (let st = 0; st < 4; st++) {
        a += 0.25 * predV(a, st * 0.25);
      }
      const distToMode = Math.min(Math.abs(a - 0.95), Math.abs(a + 0.95));
      if (distToMode < 0.22) hits++;
    }

    return {
      pdfPts: norm,
      quadTaus: taus,
      lowMass: low,
      highMass: high,
      coarseL2: cErr,
      fineL2: fErr,
      rolloutSuccess: (hits / nTest) * 100,
    };
  }, [alpha, beta, inverted]);

  const tx = (t: number) => 58 + t * 368;
  const maxPdf = Math.max(2.2, ...pdfPts.map((p) => p.pdf));
  const py = (p: number) => 348 - (clamp(p, 0, maxPdf) / maxPdf) * 195;

  return (
    <Stage
      title="Fig 4.3 · Which moments of the flow to practise most"
      ariaLabel={`Practice schedule with alpha ${alpha.toFixed(1)} and beta ${beta.toFixed(1)}, error at the start of the flow ${coarseL2.toFixed(3)}, success with 4 steps ${rolloutSuccess.toFixed(0)} percent`}
      controls={
        <>
          <Btn
            onClick={() => { setInverted(false); setAlpha(1.5); setBeta(1.0); }}
            active={!inverted && Math.abs(alpha - 1.5) < 0.05 && Math.abs(beta - 1.0) < 0.05}
          >
            As in π₀
          </Btn>
          <Btn
            onClick={() => { setInverted(false); setAlpha(1.0); setBeta(1.0); }}
            active={!inverted && Math.abs(alpha - 1.0) < 0.05 && Math.abs(beta - 1.0) < 0.05}
          >
            Uniform
          </Btn>
          <Btn onClick={() => setInverted((v) => !v)} active={inverted}>
            Reversed
          </Btn>
          <Slider label="α" min={0.5} max={3.0} step={0.1} value={alpha} onChange={setAlpha} fmt={(v) => v.toFixed(1)} />
          <Slider label="β" min={0.5} max={3.0} step={0.1} value={beta} onChange={setBeta} fmt={(v) => v.toFixed(1)} />
        </>
      }
    >
      <Readout
        x={24}
        y={32}
        rows={[
          { label: "practice at start", value: `${Math.round(lowMass * 100)}%`, color: lowMass >= 0.4 ? R.goal : R.plan },
          { label: "error at start", value: coarseL2.toFixed(3), color: coarseL2 < 0.25 ? R.goal : R.error },
          { label: "4-step success", value: `${rolloutSuccess.toFixed(0)}%`, color: rolloutSuccess >= 80 ? R.goal : R.error },
        ]}
      />
      <Legend
        x={490}
        y={30}
        items={[
          { color: R.signal, label: "how often τ is practised" },
          { color: R.plan, label: "32 practice points" },
          { color: R.goal, label: "start of flow, τ < 0.35" },
        ]}
      />

      {/* Left panel: Density & quadrature samples */}
      <rect x={36} y={108} width={410} height={284} rx={2} fill={R.card} stroke={R.line} />
      <text x={48} y={126} fontFamily={MONO} fontSize={12} fill={R.world}>
        How often each moment τ is practised
      </text>
      <rect x={tx(0)} y={142} width={tx(0.35) - tx(0)} height={206} fill={R.goal} opacity={0.08} />
      <line x1={58} y1={348} x2={426} y2={348} stroke={R.line} strokeWidth={1.4} />
      <line x1={tx(0)} y1={py(1)} x2={tx(1)} y2={py(1)} stroke={R.world} strokeDasharray="5 4" />
      <path
        d={pdfPts.map((p, i) => `${i === 0 ? "M" : "L"}${tx(p.tau).toFixed(1)},${py(p.pdf).toFixed(1)}`).join(" ")}
        fill="none"
        stroke={R.signal}
        strokeWidth={3}
      />
      {quadTaus.map((qt, i) => (
        <line key={`qt${i}`} x1={tx(qt)} y1={344} x2={tx(qt)} y2={358} stroke={R.plan} strokeWidth={2} opacity={0.85} />
      ))}
      <text x={58} y={378} fontFamily={MONO} fontSize={12} fill={R.world}>
        τ = 0, noise
      </text>
      <text x={426} y={378} textAnchor="end" fontFamily={MONO} fontSize={12} fill={R.world}>
        τ = 1, action
      </text>

      {/* Right panel: Measured Least-Squares Field Fit & 4-Step Rollout Telemetry */}
      <rect x={460} y={108} width={226} height={284} rx={2} fill={R.card} stroke={R.line} />
      <text x={472} y={126} fontFamily={MONO} fontSize={12} fill={R.world}>
        What the model learned
      </text>

      {[
        { label: "Error, start (τ < 0.35)", val: coarseL2, max: 1.5, col: coarseL2 < 0.25 ? R.goal : R.error, y: 158 },
        { label: "Error, end (τ > 0.70)", val: fineL2, max: 1.5, col: fineL2 < 0.25 ? R.goal : R.plan, y: 214 },
        { label: "Success in 4 steps", val: rolloutSuccess / 100, max: 1.0, col: rolloutSuccess >= 80 ? R.goal : R.error, y: 270, isPct: true },
      ].map((b) => (
        <g key={b.label}>
          <text x={474} y={b.y} fontFamily={MONO} fontSize={12} fill={R.ink}>
            {b.label}
          </text>
          <rect x={474} y={b.y + 8} width={196} height={16} rx={2} fill="#ffffff" stroke={R.line} />
          <rect
            x={474}
            y={b.y + 8}
            width={clamp((b.val / b.max) * 196, 4, 196)}
            height={16}
            rx={2}
            fill={b.col}
          />
          <text x={666} y={b.y} textAnchor="end" fontFamily={MONO} fontSize={12} fill={b.col}>
            {b.isPct ? `${(b.val * 100).toFixed(0)}%` : b.val.toFixed(3)}
          </text>
        </g>
      ))}

      <rect x={474} y={318} width={196} height={58} rx={2} fill="#ffffff" stroke={R.line} />
      <text x={484} y={338} fontFamily={MONO} fontSize={12} fill={R.world}>
        practice: {Math.round(lowMass * 100)}% start, {Math.round(highMass * 100)}% end
      </text>
      <text x={484} y={360} fontFamily={MONO} fontSize={12} fill={inverted ? R.error : R.goal}>
        {lowMass < 0.3 ? "too little at the start" : lowMass < 0.4 ? "evenly spread" : "more at the start"}
      </text>

      <text x={360} y={424} textAnchor="middle" fontFamily={MONO} fontSize={12.5} fill={R.world}>
        The choice between left and right is made early in the flow, so π₀ practises small τ more often.
      </text>
    </Stage>
  );
}

// ===========================================================================
// Fig 4.4 · Compute the large model once, reuse it
// Hover or click any query token (Img1, Img2, Lang, Prop, Act1..Act4) to view
// live cross-attention weights, KV-cache memory footprint, and GFLOP waterfall.
// ===========================================================================

type MaskMode = "mot" | "causal" | "cross";

const TOKENS_44 = [
  { name: "Image 1", group: 0, toks: 256 },
  { name: "Image 2", group: 0, toks: 256 },
  { name: "Words", group: 0, toks: 32 },
  { name: "Body", group: 1, toks: 4 },
  { name: "Act 1", group: 2, toks: 12 },
  { name: "Act 2", group: 2, toks: 12 },
  { name: "Act 3", group: 2, toks: 12 },
  { name: "Act 4", group: 2, toks: 14 },
];

function canAttend44(qIdx: number, kIdx: number, maskMode: MaskMode): boolean {
  const qg = TOKENS_44[qIdx].group;
  const kg = TOKENS_44[kIdx].group;
  if (maskMode === "causal") {
    return kIdx <= qIdx || (qg === 0 && kg === 0) || (qg === 2 && kg === 2);
  }
  if (maskMode === "mot") {
    if (qg === 0) return kg === 0;
    if (qg === 1) return kg <= 1;
    return true;
  }
  if (qg === 0) return kg === 0;
  if (qg === 1) return kg === 1;
  return kg === 0 || kg === 2;
}

export function Fm4_4() {
  const [maskMode, setMaskMode] = useState<MaskMode>("mot");
  const [odeSteps, setOdeSteps] = useState(10);
  const [selectedRow, setSelectedRow] = useState(4); // Act1 default

  // Compute realistic normalized attention weights for selected query row
  const rowWeights = useMemo(() => {
    const raw: number[] = TOKENS_44.map((_, c) => {
      if (!canAttend44(selectedRow, c, maskMode)) return 0;
      const qg = TOKENS_44[selectedRow].group;
      const kg = TOKENS_44[c].group;
      if (qg === 2 && kg === 0) return c === 2 ? 0.24 : 0.28; // action attends strongly to visual/lang
      if (qg === 2 && kg === 1) return 0.16;
      if (qg === 2 && kg === 2) return c === selectedRow ? 0.18 : 0.08;
      return c === selectedRow ? 0.45 : 0.25;
    });
    const sum = raw.reduce<number>((s, v) => s + v, 0) || 1;
    return raw.map((v) => v / sum);
  }, [selectedRow, maskMode]);

  const kvCached = maskMode !== "causal";
  const vlmGflopsOnce = 3070;
  const expertGflopsStep = 30;
  const totalGflops = kvCached
    ? vlmGflopsOnce + odeSteps * expertGflopsStep
    : odeSteps * (vlmGflopsOnce + expertGflopsStep);
  const naiveGflops = odeSteps * (vlmGflopsOnce + expertGflopsStep);
  // PaliGemma: 18 layers x 544 tokens x 2 (K,V) x one 256-wide key/value head x 2 bytes
  const kvCacheMb = kvCached ? Math.round((18 * 544 * 2 * 256 * 2) / 1e6) : 0;

  const gx = 96;
  const gy = 148;
  const cell = 28;

  return (
    <Stage
      title="Fig 4.4 · Compute the large model once, reuse it"
      ariaLabel={`Which token may look at which, with ${odeSteps} flow steps and ${(totalGflops / 1000).toFixed(2)} trillion operations`}
      controls={
        <>
          <Tabs
            options={[
              { id: "mot", label: "Large model once (π₀)" },
              { id: "causal", label: "Repeat everything" },
              { id: "cross", label: "Look across only" },
            ]}
            value={maskMode}
            onChange={setMaskMode}
          />
          <Slider label="flow steps" min={1} max={16} step={1} value={odeSteps} onChange={setOdeSteps} />
        </>
      }
    >
      <Readout
        x={24}
        y={32}
        rows={[
          { label: "memory reused", value: kvCached ? `${kvCacheMb} MB` : "none", color: kvCached ? R.goal : R.error },
          { label: "total work", value: `${(totalGflops / 1000).toFixed(2)} trillion operations`, color: totalGflops < 5000 ? R.goal : R.error },
          { label: "less work by", value: `${(naiveGflops / totalGflops).toFixed(1)}×`, color: R.signal },
        ]}
      />
      <Legend
        x={490}
        y={30}
        items={[
          { color: R.signal, label: "images and words" },
          { color: R.plan, label: "state of the body" },
          { color: R.goal, label: "actions" },
        ]}
      />

      {/* Left panel: 8x8 clickable token-level attention grid */}
      <rect x={36} y={108} width={306} height={284} rx={2} fill={R.card} stroke={R.line} />
      <text x={48} y={126} fontFamily={MONO} fontSize={12} fill={R.world}>
        Row looks at column ({TOKENS_44[selectedRow].name})
      </text>

      {TOKENS_44.map((t, i) => {
        const col = t.group === 0 ? R.signal : t.group === 1 ? R.plan : R.goal;
        return (
          <g key={`tl${i}`} style={{ cursor: "pointer" }} onClick={() => setSelectedRow(i)}>
            <text
              x={gx + i * cell + cell / 2}
              y={gy - 5}
              textAnchor="middle"
              fontFamily={MONO}
              fontSize={12}
              fill={col}
            >
              {["I1", "I2", "W", "B", "A1", "A2", "A3", "A4"][i]}
            </text>
            <text
              x={gx - 6}
              y={gy + i * cell + cell / 2 + 4}
              textAnchor="end"
              fontFamily={MONO}
              fontSize={12}
              fontWeight={selectedRow === i ? 700 : 400}
              fill={col}
            >
              {t.name}
            </text>
          </g>
        );
      })}

      {TOKENS_44.map((qt, r) =>
        TOKENS_44.map((_, c) => {
          const ok = canAttend44(r, c, maskMode);
          const col = qt.group === 0 ? R.signal : qt.group === 1 ? R.plan : R.goal;
          const isSelRow = r === selectedRow;
          return (
            <g
              key={`c${r}-${c}`}
              style={{ cursor: "pointer" }}
              onClick={() => setSelectedRow(r)}
              onMouseEnter={() => setSelectedRow(r)}
            >
              <rect
                x={gx + c * cell + 1.2}
                y={gy + r * cell + 1.2}
                width={cell - 2.4}
                height={cell - 2.4}
                rx={2}
                fill={ok ? col : "#ffffff"}
                opacity={ok ? (isSelRow ? 0.95 : 0.65) : 0.35}
                stroke={isSelRow ? R.ink : R.line}
                strokeWidth={isSelRow ? 1.5 : 0.8}
              />
            </g>
          );
        }),
      )}

      {/* Right panel: Query Attention Profile + Per-Step GFLOP Waterfall */}
      <rect x={356} y={108} width={330} height={284} rx={2} fill={R.card} stroke={R.line} />
      <text x={368} y={126} fontFamily={MONO} fontSize={12} fill={R.world}>
        How much {TOKENS_44[selectedRow].name} looks at each token
      </text>

      {/* Attention weights bar profile */}
      {TOKENS_44.map((kt, c) => {
        const w = rowWeights[c];
        const bx = 372 + c * 38;
        const bh = w * 88;
        const col = kt.group === 0 ? R.signal : kt.group === 1 ? R.plan : R.goal;
        return (
          <g key={`aw${c}`}>
            <rect x={bx} y={214 - bh} width={24} height={Math.max(2, bh)} rx={2} fill={col} opacity={w > 0 ? 0.88 : 0.2} />
            <text x={bx + 12} y={228} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.world}>
              {["I1", "I2", "W", "B", "A1", "A2", "A3", "A4"][c]}
            </text>
          </g>
        );
      })}

      {/* Per-step GFLOP waterfall across ODE steps */}
      <text x={368} y={256} fontFamily={MONO} fontSize={12} fill={R.world}>
        Work per pass: large model (L), then {odeSteps} flow steps
      </text>
      <rect x={368} y={266} width={304} height={112} rx={2} fill="#ffffff" stroke={R.line} />

      {Array.from({ length: Math.min(odeSteps + 1, 9) }, (_, s) => {
        const isVlm = s === 0 || !kvCached;
        const tf = isVlm ? 3.07 : 0.03;
        const bx = 380 + s * 32;
        const bh = clamp((tf / 3.2) * 62, 4, 62);
        return (
          <g key={`wf${s}`}>
            <rect x={bx} y={352 - bh} width={22} height={bh} rx={2} fill={isVlm ? R.signal : R.goal} />
            <text x={bx + 11} y={368} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.world}>
              {s === 0 ? "L" : `${s}`}
            </text>
          </g>
        );
      })}

      <text x={360} y={424} textAnchor="middle" fontFamily={MONO} fontSize={12.5} fill={R.world}>
        Images and words never look at the actions, so the large model needs to run only once per chunk.
      </text>
    </Stage>
  );
}

// ===========================================================================
// Fig 4.5 · Steering round obstacles without new training
// Drag two obstacles; analytical barrier gradients -λ∇C_obs superpose onto
// the live 2D flow quiver field across denoising steps τ ∈ [0, 1].
// ===========================================================================

const START_45: [number, number] = [68, 250];
const GOAL_45: [number, number] = [444, 250];

export function Fm4_5() {
  const [lambda, setLambda] = useState(0.4);
  const [obs1, setObs1] = useState<[number, number]>([215, 244]);
  const [obs2, setObs2] = useState<[number, number]>([320, 260]);
  const dragIdx = useRef<1 | 2 | null>(null);

  const obsR = 24;
  const safeR = 46;
  const N = 16;

  const { guidedStages, unguidedPath, quiverField, physCost, minClearance, maxBend } = useMemo(() => {
    const base: [number, number][] = Array.from({ length: N + 1 }, (_, i) => {
      const u = i / N;
      return [lerp(START_45[0], GOAL_45[0], u), lerp(START_45[1], GOAL_45[1], u)];
    });

    const obsList = [obs1, obs2];
    const pts: [number, number][] = base.map(([x, y]) => [x, y]);
    const stages: [number, number][][] = [];
    const K = 16;
    const dt = 0.24;

    for (let step = 0; step < K; step++) {
      for (let i = 1; i < N; i++) {
        const lapX = 0.5 * (pts[i - 1][0] + pts[i + 1][0]) - pts[i][0];
        const lapY = 0.5 * (pts[i - 1][1] + pts[i + 1][1]) - pts[i][1];
        let gx = 0;
        let gy = 0;
        for (const obs of obsList) {
          const dx = pts[i][0] - obs[0];
          const dy = pts[i][1] - obs[1];
          const d = Math.hypot(dx, dy) || 1e-4;
          if (d < safeR + 24) {
            const pen = safeR + 24 - d;
            const nudgeY = Math.abs(dy) < 2 ? (obs[1] >= 250 ? -1 : 1) : dy / d;
            gx -= pen * (dx / d) * 0.4;
            gy -= pen * nudgeY * 1.1;
          }
        }
        pts[i][0] = clamp(pts[i][0] + dt * (0.42 * lapX - lambda * gx), 52, 464);
        pts[i][1] = clamp(pts[i][1] + dt * (0.42 * lapY - lambda * gy), 134, 376);
      }
      if (step === 3 || step === 7 || step === 15) {
        stages.push(pts.map(([x, y]) => [x, y]));
      }
    }

    // Guided 2D quiver grid over workspace [64..450] x [148..362]
    const qv: { x: number; y: number; vx: number; vy: number; pushed: boolean }[] = [];
    for (let ix = 0; ix < 9; ix++) {
      for (let iy = 0; iy < 5; iy++) {
        const x = 72 + ix * 46;
        const y = 158 + iy * 46;
        // Base flow pushes gently toward goal +x
        let vx = 12;
        let vy = (250 - y) * 0.08;
        let pushed = false;
        for (const obs of obsList) {
          const dx = x - obs[0];
          const dy = y - obs[1];
          const d = Math.hypot(dx, dy) || 1e-4;
          if (d < safeR + 28) {
            const pen = safeR + 28 - d;
            vx += lambda * pen * (dx / d) * 0.35;
            vy += lambda * pen * (dy / d) * 0.55;
            pushed = true;
          }
        }
        const m = Math.hypot(vx, vy) || 1;
        const sc = clamp(m, 6, 22) / m;
        qv.push({ x, y, vx: vx * sc, vy: vy * sc, pushed });
      }
    }

    let cost = 0;
    let minC = Infinity;
    let bend = 0;
    for (let i = 0; i < pts.length; i++) {
      const [x, y] = pts[i];
      for (const obs of obsList) {
        const d = Math.hypot(x - obs[0], y - obs[1]);
        minC = Math.min(minC, d - obsR);
        if (d < safeR) cost += 0.5 * ((safeR - d) / 18) ** 2;
      }
      if (i > 0 && i < pts.length - 1) {
        const dd = Math.hypot(
          pts[i + 1][0] - 2 * pts[i][0] + pts[i - 1][0],
          pts[i + 1][1] - 2 * pts[i][1] + pts[i - 1][1],
        );
        bend = Math.max(bend, dd);
      }
    }

    return {
      guidedStages: stages,
      unguidedPath: base,
      quiverField: qv,
      physCost: cost,
      minClearance: minC,
      maxBend: bend,
    };
  }, [lambda, obs1, obs2]);

  const safe = minClearance > 0;
  const finalPath = guidedStages[guidedStages.length - 1];

  return (
    <Stage
      title="Fig 4.5 · Steering round obstacles without new training"
      ariaLabel={`A path steered round 2 obstacles with strength ${lambda.toFixed(1)}`}
      svgProps={{
        onPointerDown: (e) => {
          const [sx, sy] = svgPoint(e);
          if (Math.hypot(sx - obs1[0], sy - obs1[1]) <= obsR + 14) {
            dragIdx.current = 1;
            (e.currentTarget as SVGSVGElement).setPointerCapture(e.pointerId);
          } else if (Math.hypot(sx - obs2[0], sy - obs2[1]) <= obsR + 14) {
            dragIdx.current = 2;
            (e.currentTarget as SVGSVGElement).setPointerCapture(e.pointerId);
          }
        },
        onPointerMove: (e) => {
          if (!dragIdx.current) return;
          const [sx, sy] = svgPoint(e);
          const nx = clamp(sx, 120, 410);
          const ny = clamp(sy, 165, 345);
          if (dragIdx.current === 1) setObs1([nx, ny]);
          else setObs2([nx, ny]);
        },
        onPointerUp: (e) => {
          if (!dragIdx.current) return;
          dragIdx.current = null;
          (e.currentTarget as SVGSVGElement).releasePointerCapture(e.pointerId);
        },
      }}
      controls={
        <>
          <Slider label="steering λ" min={0} max={2.4} step={0.1} value={lambda} onChange={setLambda} fmt={(v) => v.toFixed(1)} />
          <Btn onClick={() => { setObs1([215, 244]); setObs2([320, 260]); }}>Reset obstacles</Btn>
        </>
      }
    >
      <Readout
        x={24}
        y={32}
        rows={[
          { label: "steering λ", value: lambda.toFixed(1), color: R.plan },
          { label: "penalty", value: physCost.toFixed(2), color: physCost < 0.15 ? R.goal : R.error },
          {
            label: "path",
            value: safe ? "passes both" : "hits an obstacle",
            color: safe ? R.goal : R.error,
          },
        ]}
      />
      <Legend
        x={490}
        y={30}
        items={[
          { color: R.world, label: "path without steering", dash: true },
          { color: R.signal, label: "steered path" },
          { color: R.error, label: "obstacles (drag them)" },
        ]}
      />

      {/* Left panel: Potential field + guided ODE trajectory */}
      <rect x={36} y={108} width={440} height={284} rx={2} fill={R.card} stroke={R.line} />
      <text x={48} y={126} fontFamily={MONO} fontSize={12} fill={R.world}>
        Drag the obstacles
      </text>

      {/* Guided quiver field */}
      {quiverField.map((q, i) => (
        <line
          key={`qf${i}`}
          x1={q.x}
          y1={q.y}
          x2={q.x + q.vx}
          y2={q.y + q.vy}
          stroke={q.pushed ? R.plan : R.world}
          strokeWidth={q.pushed ? 1.6 : 1.1}
          opacity={q.pushed ? 0.65 : 0.28}
          strokeLinecap="round"
        />
      ))}

      {/* Safety halos */}
      {[obs1, obs2].map((o, idx) => (
        <circle key={`sh${idx}`} cx={o[0]} cy={o[1]} r={safeR} fill="none" stroke={R.error} strokeDasharray="4 4" opacity={0.45} />
      ))}

      {/* Intermediate flow stages (faint) + unguided */}
      <path
        d={unguidedPath.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x},${y}`).join(" ")}
        fill="none"
        stroke={R.world}
        strokeWidth={2}
        strokeDasharray="5 4"
        opacity={0.55}
      />
      {guidedStages.slice(0, -1).map((st, idx) => (
        <path
          key={`gs${idx}`}
          d={st.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ")}
          fill="none"
          stroke={R.signal}
          strokeWidth={1.3}
          opacity={0.28}
        />
      ))}

      {/* Final guided trajectory */}
      <path
        d={finalPath.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ")}
        fill="none"
        stroke={safe ? R.signal : R.error}
        strokeWidth={3.6}
        strokeLinecap="round"
      />

      {/* Obstacles */}
      {[
        { o: obs1, lbl: "1" },
        { o: obs2, lbl: "2" },
      ].map(({ o, lbl }) => (
        <g key={lbl} style={{ cursor: "grab" }}>
          <circle cx={o[0]} cy={o[1]} r={obsR} fill={R.fillRed} stroke={R.error} strokeWidth={2.5} />
          <text x={o[0]} y={o[1] + 4} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.error}>
            {lbl}
          </text>
        </g>
      ))}
      <circle cx={START_45[0]} cy={START_45[1]} r={6} fill={R.ink} />
      <circle cx={GOAL_45[0]} cy={GOAL_45[1]} r={7} fill={R.goal} />

      {/* Right panel: Guidance telemetry & off-manifold warning */}
      <rect x={490} y={108} width={196} height={284} rx={2} fill={R.card} stroke={R.line} />
      <text x={502} y={126} fontFamily={MONO} fontSize={12} fill={R.world}>
        Safe, but also smooth?
      </text>

      {[
        { label: "Obstacle penalty", val: physCost, max: 2.0, col: physCost < 0.15 ? R.goal : R.error, y: 162 },
        { label: "Sharpest bend", val: maxBend, max: 50, col: maxBend > 30 ? R.error : R.signal, y: 228 },
      ].map((m) => (
        <g key={m.label}>
          <text x={504} y={m.y} fontFamily={MONO} fontSize={12} fill={R.ink}>
            {m.label}
          </text>
          <rect x={504} y={m.y + 8} width={168} height={16} rx={2} fill="#ffffff" stroke={R.line} />
          <rect x={504} y={m.y + 8} width={clamp((m.val / m.max) * 168, 4, 168)} height={16} rx={2} fill={m.col} />
          <text x={670} y={m.y} textAnchor="end" fontFamily={MONO} fontSize={12} fill={m.col}>
            {m.val.toFixed(2)}
          </text>
        </g>
      ))}

      <rect x={504} y={294} width={168} height={82} rx={2} fill="#ffffff" stroke={R.line} />
      <text x={514} y={316} fontFamily={MONO} fontSize={12} fill={R.world}>
        Balance:
      </text>
      <text x={514} y={338} fontFamily={MONO} fontSize={12} fill={!safe ? R.error : maxBend > 30 ? R.plan : R.goal}>
        {!safe ? "λ too small: collision" : maxBend > 30 ? "λ large: sharp bend" : "smooth and safe"}
      </text>
      <text x={514} y={360} fontFamily={MONO} fontSize={12} fill={R.world}>
        no new training
      </text>

      <text x={360} y={424} textAnchor="middle" fontFamily={MONO} fontSize={12.5} fill={R.world}>
        A penalty near each obstacle bends the path. Too much steering gives sharp corners.
      </text>
    </Stage>
  );
}

// ===========================================================================
// Fig 4.6 · Joining two plans while the computer is busy
// Live 2D Lissajous tracker with adjustable GPU delay δ_inf, plotting spatial
// tracking error, chunk-boundary velocity jump Δv, and RTC weights w_h.
// ===========================================================================

type HandoffMode = "rtc" | "naive" | "stop";

function figure8Point(t: number, shift: number): [number, number] {
  const th = (t / 24) * Math.PI * 1.8;
  return [0.78 * Math.sin(th), 0.56 * Math.sin(2 * th) + shift];
}

export function Fm4_6() {
  const [latencyMs, setLatencyMs] = useState(100);
  const [mode, setMode] = useState<HandoffMode>("rtc");

  const dtMs = 20; // 50 Hz
  const dSteps = Math.max(1, Math.round(latencyMs / dtMs));
  const totalSteps = 24;
  const reqStep = 6;
  const handoffT = reqStep + dSteps;
  const tauS = 2.2;

  const { chunk1Pts, chunk2Pts, execPts, velJumps, rtcWeights, meanErr, peakJump, stallMs } = useMemo(() => {
    const c1 = Array.from({ length: totalSteps + 1 }, (_, t) => figure8Point(t, 0));
    // Chunk 2 sees a shifted figure-8 target (+0.32 y offset after moving table)
    const c2 = Array.from({ length: totalSteps + 1 }, (_, t) => figure8Point(t, 0.34));

    const exec: [number, number][] = [];
    for (let t = 0; t <= totalSteps; t++) {
      if (mode === "stop") {
        if (t <= reqStep) exec.push(c1[t]);
        else if (t < handoffT) exec.push(c1[reqStep]); // stalled while GPU thinks
        else exec.push(c2[Math.max(0, t - dSteps)]);
      } else if (mode === "naive") {
        exec.push(t < handoffT ? c1[t] : c2[t]);
      } else {
        // RTC: frozen prefix [reqStep..handoffT], soft-masked exponential decay thereafter
        if (t <= handoffT) exec.push(c1[t]);
        else {
          const w = Math.exp(-(t - handoffT) / tauS);
          exec.push([lerp(c2[t][0], c1[t][0], w), lerp(c2[t][1], c1[t][1], w)]);
        }
      }
    }

    const jumps: number[] = [0];
    let maxJ = 0;
    let errSum = 0;
    for (let t = 1; t < exec.length; t++) {
      // Size of the change of the velocity vector from one step to the next
      const dv =
        t >= 2
          ? Math.hypot(exec[t][0] - 2 * exec[t - 1][0] + exec[t - 2][0], exec[t][1] - 2 * exec[t - 1][1] + exec[t - 2][1])
          : 0;
      jumps.push(dv);
      maxJ = Math.max(maxJ, dv);
      const ref = t < reqStep ? c1[t] : c2[t];
      errSum += Math.hypot(exec[t][0] - ref[0], exec[t][1] - ref[1]);
    }

    const weights = Array.from({ length: 12 }, (_, h) => {
      if (h < dSteps) return 1.0;
      return Math.exp(-(h - dSteps) / tauS);
    });

    return {
      chunk1Pts: c1,
      chunk2Pts: c2,
      execPts: exec,
      velJumps: jumps,
      rtcWeights: weights,
      meanErr: errSum / totalSteps,
      peakJump: maxJ,
      stallMs: mode === "stop" ? latencyMs : 0,
    };
  }, [latencyMs, mode, dSteps, handoffT]);

  // Left panel: 2D Figure-8 workspace x:[36..412], y:[108..392]
  const fx = (x: number) => 224 + x * 185;
  const fy = (y: number) => 266 - y * 115;

  // Top-right panel: Velocity jump Δv oscilloscope x:[424..686], y:[108..236]
  const jx = (t: number) => 436 + (t / totalSteps) * 236;
  const jy = (v: number) => 222 - clamp(v, 0, 0.62) * 134;

  return (
    <Stage
      title="Fig 4.6 · Joining two plans while the computer is busy"
      ariaLabel={`Following a figure of eight with ${latencyMs} milliseconds of computing time, largest jump of the velocity ${peakJump.toFixed(3)}`}
      controls={
        <>
          <Tabs
            options={[
              { id: "rtc", label: "Real-time chunking" },
              { id: "naive", label: "Switch abruptly" },
              { id: "stop", label: "Stop and wait" },
            ]}
            value={mode}
            onChange={setMode}
          />
          <Slider
            label="computing time"
            min={20}
            max={180}
            step={20}
            value={latencyMs}
            onChange={setLatencyMs}
            fmt={(v) => `${v} ms`}
          />
        </>
      }
    >
      <Readout
        x={24}
        y={32}
        rows={[
          { label: "computing time", value: `${latencyMs} ms (${dSteps} steps)`, color: R.plan },
          { label: "waiting / error", value: `${stallMs} ms / ${meanErr.toFixed(2)} m`, color: stallMs > 0 ? R.error : R.signal },
          { label: "velocity jump", value: peakJump.toFixed(3), color: peakJump > 0.3 ? R.error : R.goal },
        ]}
      />
      <Legend
        x={490}
        y={30}
        items={[
          { color: R.world, label: "plan 1", dash: true },
          { color: R.goal, label: "plan 2, target moved", dash: true },
          { color: peakJump > 0.3 || stallMs > 0 ? R.error : R.signal, label: "path of the arm" },
        ]}
      />

      {/* Left panel: 2D Figure-8 trajectory workspace */}
      <rect x={36} y={108} width={376} height={284} rx={2} fill={R.card} stroke={R.line} />
      <text x={48} y={126} fontFamily={MONO} fontSize={12} fill={R.world}>
        Figure of eight; new plan at step {handoffT}
      </text>

      <path
        d={chunk1Pts.map(([x, y], i) => `${i === 0 ? "M" : "L"}${fx(x).toFixed(1)},${fy(y).toFixed(1)}`).join(" ")}
        fill="none"
        stroke={R.world}
        strokeWidth={1.8}
        strokeDasharray="4 4"
        opacity={0.7}
      />
      <path
        d={chunk2Pts.slice(reqStep).map(([x, y], i) => `${i === 0 ? "M" : "L"}${fx(x).toFixed(1)},${fy(y).toFixed(1)}`).join(" ")}
        fill="none"
        stroke={R.goal}
        strokeWidth={1.8}
        strokeDasharray="5 3"
        opacity={0.75}
      />
      <path
        d={execPts.map(([x, y], i) => `${i === 0 ? "M" : "L"}${fx(x).toFixed(1)},${fy(y).toFixed(1)}`).join(" ")}
        fill="none"
        stroke={peakJump > 0.3 || stallMs > 0 ? R.error : R.signal}
        strokeWidth={3.4}
        strokeLinecap="round"
      />
      <circle cx={fx(execPts[reqStep][0])} cy={fy(execPts[reqStep][1])} r={4.5} fill={R.plan} />
      <circle cx={fx(execPts[Math.min(handoffT, totalSteps)][0])} cy={fy(execPts[Math.min(handoffT, totalSteps)][1])} r={5.5} fill={peakJump > 0.3 ? R.error : R.goal} />
      <text x={48} y={378} fontFamily={MONO} fontSize={12} fill={mode === "rtc" ? R.goal : R.error}>
        {mode === "rtc"
          ? `the first ${dSteps} steps follow plan 1, then plan 2 takes over`
          : mode === "stop"
            ? `the arm stands still for ${latencyMs} ms`
            : "the arm jumps from plan 1 to plan 2"}
      </text>

      {/* Top-Right: Boundary velocity jump Δv trace */}
      <rect x={424} y={108} width={262} height={130} rx={2} fill={R.card} stroke={R.line} />
      <text x={436} y={126} fontFamily={MONO} fontSize={12} fill={R.world}>
        Jump of the velocity at each step
      </text>
      <line x1={436} y1={222} x2={672} y2={222} stroke={R.line} />
      <line x1={jx(Math.min(handoffT, totalSteps))} y1={136} x2={jx(Math.min(handoffT, totalSteps))} y2={224} stroke={R.plan} strokeDasharray="3 3" />
      <path
        d={velJumps.map((v, t) => `${t === 0 ? "M" : "L"}${jx(t).toFixed(1)},${jy(v).toFixed(1)}`).join(" ")}
        fill="none"
        stroke={peakJump > 0.3 ? R.error : R.signal}
        strokeWidth={2.4}
      />

      {/* Bottom-Right: RTC Soft-Mask Weights w_h */}
      <rect x={424} y={246} width={262} height={146} rx={2} fill={R.card} stroke={R.line} />
      <text x={436} y={264} fontFamily={MONO} fontSize={12} fill={R.world}>
        {mode === "rtc" ? "How closely plan 2 follows plan 1" : "Used only with real-time chunking"}
      </text>
      {rtcWeights.map((w, h) => {
        const bx = 436 + h * 20;
        const bh = w * 86;
        const isFrozen = h < dSteps;
        return (
          <g key={`rw${h}`}>
            <rect
              x={bx}
              y={366 - bh}
              width={14}
              height={Math.max(2, bh)}
              rx={2}
              fill={isFrozen ? R.plan : R.signal}
              opacity={isFrozen ? 0.9 : 0.72}
            />
            <text x={bx + 7} y={382} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.world}>
              {h}
            </text>
          </g>
        );
      })}

      <text x={360} y={424} textAnchor="middle" fontFamily={MONO} fontSize={12.5} fill={R.world}>
        Gold: steps already under way, held to the old plan. Blue: a gradual change to the new plan.
      </text>
    </Stage>
  );
}
