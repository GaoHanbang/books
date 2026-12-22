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
  clamp,
  lerp,
  mulberry32,
  Legend,
  Readout,
  Transport,
} from "../kit";

// ===========================================================================
// Chapter 9 · Learning from recordings
// Six interactive figures, numbered in the order of the chapter.
// ===========================================================================

function sampleNormal(rng: () => number): number {
  const u1 = Math.max(rng(), 1e-6);
  const u2 = rng();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

// ---------------------------------------------------------------------------
// Fig 9.1 · Two known paths, one new path
// Crossing demo bundles: A -> M -> B (R=0.2) and C -> M -> D (R=1.0).
// Bellman backups discover stitched path A -> M -> D without ever seeing it.
// ---------------------------------------------------------------------------
type StitchAlgo = "bc" | "rl";

const STITCH_NODES = {
  A: { x: 96, y: 122, label: "A (start)", r: 0.0 },
  C: { x: 360, y: 122, label: "C (second start)", r: 0.0 },
  M: { x: 228, y: 232, label: "M (crossing)", r: 0.0 },
  B: { x: 96, y: 356, label: "B (small reward)", r: 0.2 },
  D: { x: 360, y: 356, label: "D (large reward)", r: 1.0 },
} as const;

export function Rrl9_1() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [algo, setAlgo] = useState<StitchAlgo>("rl");
  const [gamma, setGamma] = useState(0.95);
  const [overlap, setOverlap] = useState(0.9);
  const [backupStep, setBackupStep] = useState(4);
  const [playing, toggle] = useReducer((p) => !p, true);
  const [rollPhase, setRollPhase] = useState(0.35);

  useRafLoop(
    (dt) => setRollPhase((p) => (p + dt * 0.42) % 1),
    { playing: playing && inView && !reduced },
  );

  // Deterministic noisy demo bundles A->M->B and C->M->D
  const bundles = useMemo(() => {
    const rng = mulberry32(9011);
    const makeBundle = (
      p0: { x: number; y: number },
      p1: { x: number; y: number },
      p2: { x: number; y: number },
      n: number,
    ) =>
      Array.from({ length: n }, () => {
        const jx1 = sampleNormal(rng) * 8;
        const jy1 = sampleNormal(rng) * 8;
        const jx2 = sampleNormal(rng) * 7;
        const jy2 = sampleNormal(rng) * 7;
        return [
          p0,
          { x: lerp(p0.x, p1.x, 0.5) + jx1, y: lerp(p0.y, p1.y, 0.5) + jy1 },
          { x: p1.x + jx2 * 0.5, y: p1.y + jy2 * 0.5 },
          { x: lerp(p1.x, p2.x, 0.5) + jx2, y: lerp(p1.y, p2.y, 0.5) + jy2 },
          p2,
        ];
      });
    return {
      amb: makeBundle(STITCH_NODES.A, STITCH_NODES.M, STITCH_NODES.B, 5),
      cmd: makeBundle(STITCH_NODES.C, STITCH_NODES.M, STITCH_NODES.D, 5),
    };
  }, []);

  // Run tabular/graph Bellman value backups up to `backupStep`
  const dp = useMemo(() => {
    // Values at A, C, M, B, D
    let vB = 0.2;
    let vD = 1.0;
    let vM_to_B = 0.0;
    let vM_to_D = 0.0;
    let vM = 0.0;
    let vA = 0.0;
    let vC = 0.0;
    // Coupling strength through M depends on state-overlap fidelity
    const bridge = clamp(overlap, 0, 1);

    for (let k = 0; k < backupStep; k++) {
      const nextMB = gamma * vB;
      const nextMD = gamma * vD;
      const nextM = algo === "rl" ? Math.max(nextMB, bridge * nextMD) : nextMB;
      const nextA = gamma * (algo === "rl" ? nextM : nextMB);
      const nextC = gamma * nextMD;
      vB = 0.2;
      vD = 1.0;
      vM_to_B = nextMB;
      vM_to_D = nextMD;
      vM = nextM;
      vA = nextA;
      vC = nextC;
    }

    const stitched = algo === "rl" && vM_to_D * bridge > vM_to_B && backupStep >= 2;
    return { vA, vC, vM, vB, vD, vM_to_B, vM_to_D, stitched };
  }, [algo, gamma, overlap, backupStep]);

  // Animated gripper rollout starting from A
  const t = reduced ? 0.72 : rollPhase;
  const endGoal = dp.stitched ? STITCH_NODES.D : STITCH_NODES.B;
  const armPos =
    t < 0.5
      ? {
          x: lerp(STITCH_NODES.A.x, STITCH_NODES.M.x, t * 2),
          y: lerp(STITCH_NODES.A.y, STITCH_NODES.M.y, t * 2),
        }
      : {
          x: lerp(STITCH_NODES.M.x, endGoal.x, (t - 0.5) * 2),
          y: lerp(STITCH_NODES.M.y, endGoal.y, (t - 0.5) * 2),
        };

  const bcReturnFromA = gamma * gamma * 0.2;
  const rlReturnFromA = dp.stitched ? gamma * gamma * 1.0 : bcReturnFromA;

  return (
    <Stage
      innerRef={ref}
      title="Fig 9.1 · Two known paths, one new path"
      ariaLabel="Two recorded paths on a table that share a point, and a new path made from their best parts"
      controls={
        <>
          <Tabs
            options={[
              { id: "rl", label: "Combine (offline RL)" },
              { id: "bc", label: "Imitate" },
            ]}
            value={algo}
            onChange={(v) => setAlgo(v)}
          />
          <Transport
            playing={playing}
            onPlay={toggle}
            onStep={() => setBackupStep((k) => (k >= 6 ? 0 : k + 1))}
            stepLabel="Step"
            onReset={() => {
              setBackupStep(4);
              setGamma(0.95);
              setOverlap(0.9);
            }}
          />
          <Slider label="Discount γ" min={0.75} max={0.99} step={0.01} value={gamma} onChange={setGamma} fmt={(v) => v.toFixed(2)} />
          <Slider label="Paths meet in M" min={0.1} max={1.0} step={0.05} value={overlap} onChange={setOverlap} fmt={(v) => v.toFixed(2)} />
        </>
      }
    >
      {/* Tabletop workspace */}
      <rect x={32} y={76} width={396} height={328} rx={2} fill={R.card} stroke={R.line} />
      <text x={228} y={98} textAnchor="middle" fontFamily={MONO} fontSize={11.5} fill={R.world}>
        No recording goes from A to D
      </text>

      {/* Bundle 1: A -> M -> B */}
      {bundles.amb.map((pts, i) => (
        <polyline
          key={`amb-${i}`}
          fill="none"
          stroke={R.signal}
          strokeOpacity={0.28}
          strokeWidth={2}
          points={pts.map((p) => `${p.x},${p.y}`).join(" ")}
        />
      ))}

      {/* Bundle 2: C -> M -> D */}
      {bundles.cmd.map((pts, i) => (
        <polyline
          key={`cmd-${i}`}
          fill="none"
          stroke={R.plan}
          strokeOpacity={0.32}
          strokeWidth={2}
          points={pts.map((p) => `${p.x},${p.y}`).join(" ")}
        />
      ))}

      {/* Hub overlap halo */}
      <circle
        cx={STITCH_NODES.M.x}
        cy={STITCH_NODES.M.y}
        r={18 + overlap * 18}
        fill={dp.stitched ? R.fillGreen : R.fillBlue}
        fillOpacity={0.45}
        stroke={dp.stitched ? R.goal : R.signal}
        strokeDasharray="4 3"
      />

      {/* Active stitched / BC policy path */}
      <polyline
        fill="none"
        stroke={dp.stitched ? R.goal : R.error}
        strokeWidth={3.5}
        strokeDasharray={dp.stitched ? undefined : "6 4"}
        points={`${STITCH_NODES.A.x},${STITCH_NODES.A.y} ${STITCH_NODES.M.x},${STITCH_NODES.M.y} ${endGoal.x},${endGoal.y}`}
      />
      {svgArrow(STITCH_NODES.M.x, STITCH_NODES.M.y, lerp(STITCH_NODES.M.x, endGoal.x, 0.72), lerp(STITCH_NODES.M.y, endGoal.y, 0.72), dp.stitched ? R.goal : R.error, 3, 9)}

      {/* Nodes */}
      {(
        [
          { k: "A", val: dp.vA, fill: R.fillBlue, stroke: R.signal },
          { k: "C", val: dp.vC, fill: R.fillAmber, stroke: R.plan },
          { k: "M", val: dp.vM, fill: R.card, stroke: R.ink },
          { k: "B", val: dp.vB, fill: R.fillRed, stroke: R.error },
          { k: "D", val: dp.vD, fill: R.fillGreen, stroke: R.goal },
        ] as const
      ).map(({ k, val, fill, stroke }) => {
        const n = STITCH_NODES[k];
        return (
          <g key={k}>
            <circle cx={n.x} cy={n.y} r={22} fill={fill} stroke={stroke} strokeWidth={2.2} />
            <text x={n.x} y={n.y - 3} textAnchor="middle" fontFamily={MONO} fontSize={12.5} fontWeight={700} fill={R.ink}>
              {k}
            </text>
            <text x={n.x} y={n.y + 12} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.world}>
              V={val.toFixed(2)}
            </text>
            <text x={n.x} y={n.y + 36} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.world}>
              {n.label.replace(`${k} `, "")}
            </text>
          </g>
        );
      })}

      {/* Animated robot gripper */}
      <g transform={`translate(${armPos.x} ${armPos.y})`}>
        <circle cx={0} cy={0} r={9} fill={dp.stitched ? R.goal : R.signal} stroke="#fff" strokeWidth={2} />
        <line x1={-6} y1={-10} x2={-6} y2={-3} stroke={R.ink} strokeWidth={2} />
        <line x1={6} y1={-10} x2={6} y2={-3} stroke={R.ink} strokeWidth={2} />
      </g>

      {/* Right telemetry panel */}
      <rect x={448} y={76} width={246} height={328} rx={2} fill={R.card} stroke={R.line} />
      <text x={466} y={102} fontFamily={MONO} fontSize={12} fontWeight={700} fill={R.ink}>
        Values passed backwards
      </text>
      <text x={466} y={124} fontFamily={MONO} fontSize={11.5} fill={R.world}>
        number of steps: {backupStep}
      </text>
      <text x={466} y={146} fontFamily={MONO} fontSize={11.5} fill={R.world}>
        from M to B: {dp.vM_to_B.toFixed(3)}
      </text>
      <text x={466} y={166} fontFamily={MONO} fontSize={11.5} fill={R.goal}>
        from M to D: {(dp.vM_to_D * overlap).toFixed(3)}
      </text>

      {/* Bar chart: BC vs Stitched Return from A */}
      <text x={466} y={204} fontFamily={MONO} fontSize={11.5} fontWeight={700} fill={R.ink}>
        Return when starting in A
      </text>
      {[
        { label: "imitation", val: bcReturnFromA, color: R.error, y: 222 },
        { label: "offline RL", val: rlReturnFromA, color: dp.stitched ? R.goal : R.error, y: 266 },
        { label: "best possible", val: gamma * gamma * 1.0, color: R.signal, y: 310 },
      ].map((b) => (
        <g key={b.label}>
          <text x={466} y={b.y} fontFamily={MONO} fontSize={11} fill={R.world}>
            {b.label}
          </text>
          <rect x={466} y={b.y + 6} width={170} height={14} rx={2} fill="#fff" stroke={R.line} />
          <rect x={466} y={b.y + 6} width={clamp(b.val, 0, 1) * 170} height={14} rx={2} fill={b.color} />
          <text x={644} y={b.y + 17} fontFamily={MONO} fontSize={11} fill={R.ink}>
            {b.val.toFixed(2)}
          </text>
        </g>
      ))}

      <rect
        x={466}
        y={356}
        width={210}
        height={32}
        rx={2}
        fill={dp.stitched ? R.fillGreen : R.fillRed}
        stroke={dp.stitched ? R.goal : R.error}
      />
      <text x={571} y={376} textAnchor="middle" fontFamily={MONO} fontSize={11.5} fontWeight={700} fill={dp.stitched ? R.goal : R.error}>
        {dp.stitched ? "New path: A, M, D" : algo === "bc" ? "Same path: A, M, B" : "Still the old path: A, M, B"}
      </text>

      <Readout
        rows={[
          { label: "method", value: algo === "rl" ? "offline RL" : "imitation", color: algo === "rl" ? R.goal : R.error },
          { label: "value of A", value: dp.vA.toFixed(3), color: R.signal },
        ]}
      />
      <Legend
        x={450}
        y={26}
        items={[
          { color: R.signal, label: "recorded: A, M, B (0.2)" },
          { color: R.plan, label: "recorded: C, M, D (1.0)" },
        ]}
      />
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 9.2 · Promises where nobody has been
// 1D continuous action Q-landscape over a ∈ [-1, 1] with finite data support.
// ---------------------------------------------------------------------------
type QMode = "cql" | "td3bc";

export function Rrl9_2() {
  const [alpha, setAlpha] = useState(1.5);
  const [oodSpike, setOodSpike] = useState(2.6);
  const [mode, setMode] = useState<QMode>("cql");

  const curve = useMemo(() => {
    const N = 61;
    const pts = Array.from({ length: N }, (_, i) => {
      const a = -1 + (2 * i) / (N - 1);
      // Behavior dataset density: main cluster near a=0.15, minor cluster near a=-0.65
      const piMain = Math.exp(-Math.pow((a - 0.14) / 0.22, 2));
      const piSub = 0.45 * Math.exp(-Math.pow((a + 0.65) / 0.14, 2));
      const piBeta = clamp(piMain + piSub, 0.005, 1.0);
      // Ground truth Q* peaks cleanly inside main support at a = 0.28
      const qTrue = 2.05 * Math.exp(-Math.pow((a - 0.28) / 0.34, 2)) - 0.35 * a * a;
      // Naive off-policy Q adds huge OOD bootstrapping error spike around a = 0.85
      const oodErr =
        oodSpike * 3.8 * Math.exp(-Math.pow((a - 0.86) / 0.14, 2)) +
        oodSpike * 1.4 * Math.exp(-Math.pow((a + 0.94) / 0.12, 2));
      const qNaive = qTrue + oodErr;
      return { a, piBeta, qTrue, qNaive };
    });

    // One cautious update of CQL: Q = Q_naive - alpha * (softmax(Q) / share of the data - 1).
    // For a given total L = log sum exp(Q), every action has one solution; L is found by halving an interval.
    const piSum = pts.reduce((acc, p) => acc + p.piBeta, 0);
    const halve = (lo: number, hi: number, tooHigh: (m: number) => boolean) => {
      for (let k = 0; k < 40; k++) {
        const m = (lo + hi) / 2;
        if (tooHigh(m)) hi = m;
        else lo = m;
      }
      return (lo + hi) / 2;
    };
    const solve = (L: number) =>
      pts.map((p) =>
        halve(-40, p.qNaive + alpha + 1, (q) => q + (alpha * Math.exp(q - L) * piSum) / p.piBeta > p.qNaive + alpha),
      );
    const logSumExp = (q: number[]) => Math.log(q.reduce((acc, v) => acc + Math.exp(v), 0));
    const qCql = solve(halve(-20, 40, (L) => logSumExp(solve(L)) < L));

    // TD3+BC: ordinary estimate minus a price for leaving the middle of the data
    const qTd3Bc = pts.map((p) => p.qNaive - alpha * 12 * Math.pow(p.a - 0.14, 2));

    let argTrue = 0;
    let argNaive = 0;
    let argCql = 0;
    let argTd3 = 0;
    for (let i = 1; i < N; i++) {
      if (pts[i].qTrue > pts[argTrue].qTrue) argTrue = i;
      if (pts[i].qNaive > pts[argNaive].qNaive) argNaive = i;
      if (qCql[i] > qCql[argCql]) argCql = i;
      if (qTd3Bc[i] > qTd3Bc[argTd3]) argTd3 = i;
    }

    return { pts, qCql, qTd3Bc, argTrue, argNaive, argCql, argTd3 };
  }, [alpha, oodSpike]);

  // Plot geometry
  const px0 = 70;
  const px1 = 670;
  const py0 = 90;
  const py1 = 380;
  const xMap = (a: number) => lerp(px0, px1, (a + 1) / 2);
  const yMap = (q: number) => lerp(py1, py0, clamp((q + 3.5) / 13.5, 0, 1));

  const activeQ = mode === "cql" ? curve.qCql : curve.qTd3Bc;
  const activeArg = mode === "cql" ? curve.argCql : curve.argTd3;
  const activeA = curve.pts[activeArg].a;
  const oodPeakNaive = curve.pts[curve.argNaive].qNaive;
  const safeCaptured = Math.abs(activeA - curve.pts[curve.argTrue].a) < 0.22;

  const toPath = (vals: number[]) =>
    vals.map((q, i) => `${i === 0 ? "M" : "L"}${xMap(curve.pts[i].a).toFixed(1)},${yMap(q).toFixed(1)}`).join(" ");

  return (
    <Stage
      title="Fig 9.2 · Promises where nobody has been"
      ariaLabel="Estimated values of actions, with recorded actions in the middle and false promises outside"
      controls={
        <>
          <Tabs
            options={[
              { id: "cql", label: "Cautious values (CQL)" },
              { id: "td3bc", label: "Stay near the data (TD3+BC)" },
            ]}
            value={mode}
            onChange={(v) => setMode(v)}
          />
          <Slider label="Caution α" min={0} max={2} step={0.05} value={alpha} onChange={setAlpha} fmt={(v) => v.toFixed(2)} />
          <Slider label="False promise" min={0.4} max={2.8} step={0.1} value={oodSpike} onChange={setOodSpike} fmt={(v) => v.toFixed(1)} />
        </>
      }
    >
      {/* Plot axes and OOD cliff shading */}
      <rect x={px0} y={py0} width={px1 - px0} height={py1 - py0} fill={R.card} stroke={R.line} />
      {/* OOD unsupported region */}
      <rect x={xMap(0.55)} y={py0} width={px1 - xMap(0.55)} height={py1 - py0} fill={R.fillRed} fillOpacity={0.35} />
      <text x={xMap(0.55) + 6} y={py0 + 20} fontFamily={MONO} fontSize={11} fill={R.error}>
        no data here
      </text>

      {/* Dataset support density band at bottom */}
      <path
        d={
          `M${px0},${py1} ` +
          curve.pts.map((p) => `L${xMap(p.a).toFixed(1)},${(py1 - p.piBeta * 54).toFixed(1)}`).join(" ") +
          ` L${px1},${py1} Z`
        }
        fill={R.fillBlue}
        fillOpacity={0.55}
      />
      <text x={xMap(0.14)} y={py1 - 10} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.signal}>
        amount of data
      </text>

      {/* Zero line */}
      <line x1={px0} y1={yMap(0)} x2={px1} y2={yMap(0)} stroke={R.line} strokeDasharray="3 3" />
      <text x={px0 - 8} y={yMap(0) + 4} textAnchor="end" fontFamily={MONO} fontSize={11} fill={R.world}>
        0
      </text>
      <text x={px0 - 8} y={yMap(5) + 4} textAnchor="end" fontFamily={MONO} fontSize={11} fill={R.world}>
        +5
      </text>
      <text x={px0 - 8} y={yMap(9) + 4} textAnchor="end" fontFamily={MONO} fontSize={11} fill={R.world}>
        +9
      </text>

      {/* Ground truth Q* */}
      <path d={toPath(curve.pts.map((p) => p.qTrue))} fill="none" stroke={R.goal} strokeWidth={2.2} strokeDasharray="5 4" />
      {/* Naive off-policy Q */}
      <path d={toPath(curve.pts.map((p) => p.qNaive))} fill="none" stroke={R.error} strokeWidth={2} strokeOpacity={0.65} />
      {/* Conservative / constrained Q */}
      <path d={toPath(activeQ)} fill="none" stroke={R.signal} strokeWidth={3.5} />

      {/* Argmax markers */}
      <circle cx={xMap(curve.pts[curve.argTrue].a)} cy={yMap(curve.pts[curve.argTrue].qTrue)} r={5.5} fill={R.goal} />
      <circle cx={xMap(curve.pts[curve.argNaive].a)} cy={yMap(curve.pts[curve.argNaive].qNaive)} r={5.5} fill={R.error} />
      <circle cx={xMap(activeA)} cy={yMap(activeQ[activeArg])} r={7} fill={R.signal} stroke="#fff" strokeWidth={2} />

      {/* Axis labels */}
      <text x={(px0 + px1) / 2} y={406} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.world}>
        action a, from -1 to 1
      </text>

      <Readout
        x={84}
        y={114}
        rows={[
          { label: "chosen action", value: activeA.toFixed(2), color: safeCaptured ? R.goal : R.error },
          { label: "best action", value: curve.pts[curve.argTrue].a.toFixed(2), color: R.goal },
          { label: "false peak", value: oodPeakNaive.toFixed(1), color: R.error },
          { label: "result", value: safeCaptured ? "good choice" : "misled", color: safeCaptured ? R.goal : R.error },
        ]}
      />
      <Legend
        x={472}
        y={24}
        items={[
          { color: R.signal, label: mode === "cql" ? "cautious estimate (CQL)" : "estimate near the data" },
          { color: R.error, label: "ordinary estimate" },
          { color: R.goal, label: "true value", dash: true },
        ]}
      />
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 9.3 · Listening more to good attempts
// Exact IRLS expectile solver over stochastic dataset returns + AWR weights.
// ---------------------------------------------------------------------------
type DatasetPreset = "bimodal" | "suboptimal" | "noisy";

export function Rrl9_3() {
  const [tau, setTau] = useState(0.84);
  const [beta, setBeta] = useState(3.5);
  const [preset, setPreset] = useState<DatasetPreset>("bimodal");

  const data = useMemo(() => {
    const rng = mulberry32(preset === "bimodal" ? 9301 : preset === "suboptimal" ? 9302 : 9303);
    const pts = Array.from({ length: 36 }, (_, i) => {
      const xFrac = (i + 0.5) / 36;
      let y = 0;
      if (preset === "bimodal") {
        y = i % 3 === 0 ? 7.8 + sampleNormal(rng) * 0.7 : 2.3 + sampleNormal(rng) * 0.65;
      } else if (preset === "suboptimal") {
        y = i > 28 ? 8.4 + sampleNormal(rng) * 0.5 : 1.8 + sampleNormal(rng) * 0.8;
      } else {
        y = 4.6 + sampleNormal(rng) * 2.1;
      }
      y = clamp(y, 0.2, 9.8);
      return { xFrac, y };
    });

    // Exact IRLS solver for tau-expectile V_tau(s)
    let v = pts.reduce((s, p) => s + p.y, 0) / pts.length;
    const meanY = v;
    const maxY = Math.max(...pts.map((p) => p.y));
    for (let it = 0; it < 24; it++) {
      let num = 0;
      let den = 0;
      for (const p of pts) {
        const w = p.y < v ? 1 - tau : tau;
        num += w * p.y;
        den += w;
      }
      v = num / (den || 1);
    }

    // AWR weights exp(beta * (y_i - V_tau)) normalized
    const rawW = pts.map((p) => Math.exp(clamp(beta * (p.y - v), -12, 4.5)));
    const sumW = rawW.reduce((s, w) => s + w, 0) || 1;
    const normW = rawW.map((w) => w / sumW);
    const maxW = Math.max(...normW, 1e-6);
    const ess = 1 / normW.reduce((s, w) => s + w * w, 0);
    const essPct = (ess / pts.length) * 100;

    return { pts, v, meanY, maxY, normW, maxW, essPct };
  }, [tau, beta, preset]);

  const lx0 = 64;
  const lx1 = 440;
  const ly0 = 86;
  const ly1 = 382;
  const yMap = (val: number) => lerp(ly1, ly0, clamp(val / 10, 0, 1));
  const vy = yMap(data.v);
  const meany = yMap(data.meanY);

  // Right-top loss curve L2^tau(u) for u in [-3, 3]
  const rx0 = 482;
  const rx1 = 684;
  const rty0 = 98;
  const rty1 = 222;
  const uPath = Array.from({ length: 49 }, (_, i) => {
    const u = -3 + (6 * i) / 48;
    const w = u < 0 ? 1 - tau : tau;
    const loss = w * u * u;
    const px = lerp(rx0, rx1, (u + 3) / 6);
    const py = lerp(rty1, rty0, clamp(loss / 8.5, 0, 1));
    return `${i === 0 ? "M" : "L"}${px.toFixed(1)},${py.toFixed(1)}`;
  }).join(" ");

  return (
    <Stage
      title="Fig 9.3 · Listening more to good attempts"
      ariaLabel="Recorded results with a curve that leans towards the good ones, and the weights that follow from it"
      controls={
        <>
          <Tabs
            options={[
              { id: "bimodal", label: "Good and bad" },
              { id: "suboptimal", label: "Mostly bad" },
              { id: "noisy", label: "Very mixed" },
            ]}
            value={preset}
            onChange={(v) => setPreset(v)}
          />
          <Slider label="Level τ" min={0.5} max={0.98} step={0.02} value={tau} onChange={setTau} fmt={(v) => v.toFixed(2)} />
          <Slider label="Sharpness β" min={0.5} max={8.0} step={0.5} value={beta} onChange={setBeta} fmt={(v) => v.toFixed(1)} />
        </>
      }
    >
      {/* Left panel: Stochastic dataset returns & IRLS expectile fit */}
      <rect x={lx0} y={ly0} width={lx1 - lx0} height={ly1 - ly0} rx={2} fill={R.card} stroke={R.line} />
      <text x={lx0} y={ly0 - 8} fontFamily={MONO} fontSize={11} fill={R.world}>
        Results of 36 recorded actions
      </text>

      {/* Mean line (tau=0.5) */}
      <line x1={lx0} y1={meany} x2={lx1} y2={meany} stroke={R.world} strokeWidth={1.6} strokeDasharray="4 4" />

      {/* Residual stems + dataset scatter points */}
      {data.pts.map((p, i) => {
        const px = lerp(lx0 + 20, lx1 - 20, p.xFrac);
        const py = yMap(p.y);
        const above = p.y >= data.v;
        const w = above ? tau : 1 - tau;
        return (
          <g key={i}>
            <line
              x1={px}
              y1={vy}
              x2={px}
              y2={py}
              stroke={above ? R.goal : R.error}
              strokeOpacity={0.35 + w * 0.55}
              strokeWidth={1 + w * 3.5}
            />
            <circle cx={px} cy={py} r={4.2} fill={above ? R.goal : R.world} stroke="#fff" strokeWidth={1} />
          </g>
        );
      })}

      <text x={lx1 - 8} y={meany - 6} textAnchor="end" fontFamily={MONO} fontSize={11} fill={R.ink} stroke={R.card} strokeWidth={4} paintOrder="stroke">
        average {data.meanY.toFixed(2)}
      </text>

      {/* Expectile V_tau line */}
      <line x1={lx0} y1={vy} x2={lx1} y2={vy} stroke={R.signal} strokeWidth={3} />
      <rect x={lx0 + 10} y={vy - 22} width={78} height={18} rx={2} fill={R.fillBlue} stroke={R.signal} />
      <text x={lx0 + 16} y={vy - 9} fontFamily={MONO} fontSize={11} fontWeight={700} fill={R.signal}>
        value {data.v.toFixed(2)}
      </text>

      {/* Right-top: Asymmetric L2^tau loss shape */}
      <rect x={rx0} y={rty0} width={rx1 - rx0} height={rty1 - rty0} rx={2} fill={R.card} stroke={R.line} />
      <text x={rx0 + 10} y={rty0 + 16} fontFamily={MONO} fontSize={11} fill={R.world}>
        Loss: {(1 - tau).toFixed(2)} left, {tau.toFixed(2)} right
      </text>
      <line x1={(rx0 + rx1) / 2} y1={rty0 + 22} x2={(rx0 + rx1) / 2} y2={rty1} stroke={R.line} strokeDasharray="3 3" />
      <path d={uPath} fill="none" stroke={R.signal} strokeWidth={2.8} />

      {/* Right-bottom: AWR sample weights */}
      <rect x={rx0} y={240} width={rx1 - rx0} height={142} rx={2} fill={R.card} stroke={R.line} />
      <text x={rx0 + 10} y={258} fontFamily={MONO} fontSize={11} fill={R.world}>
        Weight of each action
      </text>
      {data.pts.map((p, i) => {
        const bw = (rx1 - rx0 - 20) / data.pts.length;
        const bx = rx0 + 10 + i * bw;
        const h = (data.normW[i] / data.maxW) * 96;
        return (
          <rect
            key={i}
            x={bx + 0.5}
            y={372 - h}
            width={Math.max(bw - 1.5, 2)}
            height={h}
            rx={1}
            fill={p.y >= data.v ? R.goal : R.world}
            fillOpacity={p.y >= data.v ? 0.9 : 0.35}
          />
        );
      })}

      <Readout
        x={68}
        y={34}
        rows={[
          { label: "value V", value: `${data.v.toFixed(2)}, best action ${data.maxY.toFixed(2)}`, color: R.signal },
          { label: "actions that count", value: `${data.essPct.toFixed(0)}%`, color: R.plan },
        ]}
      />
      <Legend
        x={476}
        y={26}
        items={[
          { color: R.goal, label: "better than the value" },
          { color: R.signal, label: "learned value V" },
        ]}
      />
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 9.4 · Forgetting when practice begins
// Shows t < 0 (offline) -> t = 0 handoff -> t > 0 (online fine-tuning).
// ---------------------------------------------------------------------------
type O2OFocus = "all" | "calql" | "cql";

export function Rrl9_4() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [alpha, setAlpha] = useState(2.2);
  const [focus, setFocus] = useState<O2OFocus>("all");
  const [playing, toggle] = useReducer((p) => !p, true);
  // progress in [-1, 1]: -1 = -100k offline, 0 = handoff,         goal =         goal00k online
  const [cursor, setCursor] = useState(0.35);

  useRafLoop(
    (dt) => setCursor((c) => (c + dt * 0.24 > 1 ? -0.6 : c + dt * 0.24)),
    { playing: playing && inView && !reduced },
  );

  const series = useMemo(() => {
    const N = 61;
    const pts = Array.from({ length: N }, (_, i) => {
      const s = -1 + (2 * i) / (N - 1); // [-1, 1]
      // Offline [-1..0]: all climb from 12% -> 64%
      const offBase = 12 + 52 * (1 - Math.exp(-3.2 * (s + 1)));
      // Uncalibrated CQL online dip depends heavily on pessimism alpha
      const dipDepth = clamp(16 + alpha * 14, 15, 56);
      const cqlSr =
        s <= 0
          ? offBase
          : clamp(64 - dipDepth * Math.exp(-Math.pow((s - 0.16) / 0.18, 2)) + 26 * (1 - Math.exp(-2.2 * s)) - (s < 0.2 ? dipDepth * 0.35 : 0), 8, 93);
      // IQL O2O: modest dip, moderate climb
      const iqlSr =
        s <= 0
          ? offBase * 0.98
          : clamp(63 - 8 * Math.exp(-Math.pow((s - 0.12) / 0.14, 2)) + 28 * (1 - Math.exp(-2.8 * s)), 10, 92);
      // Cal-QL: monotonic climb from 64% -> 96%
      const calSr =
        s <= 0
          ? offBase * 1.01
          : clamp(64.5 + 31.5 * (1 - Math.exp(-4.0 * s)), 10, 96.5);

      // Critic Q estimates relative to true V^ref = 6.4
      const vRef = 6.4;
      const qCql = s <= 0 ? vRef - alpha * 1.35 : lerp(vRef - alpha * 1.35, vRef + 1.8, clamp(s * 1.1, 0, 1));
      const qCal = Math.max(qCql, vRef) + (s > 0 ? 1.8 * (1 - Math.exp(-3 * s)) : 0);

      return { s, cqlSr, iqlSr, calSr, qCql, qCal, vRef };
    });
    return pts;
  }, [alpha]);

  const idx = clamp(Math.round(((cursor + 1) / 2) * (series.length - 1)), 0, series.length - 1);
  const cur = series[idx];

  const px0 = 64;
  const px1 = 446;
  const py0 = 86;
  const py1 = 382;
  const xMap = (s: number) => lerp(px0, px1, (s + 1) / 2);
  const yMap = (sr: number) => lerp(py1, py0, clamp(sr / 100, 0, 1));

  const pathFor = (fn: (p: (typeof series)[0]) => number) =>
    series.map((p, i) => `${i === 0 ? "M" : "L"}${xMap(p.s).toFixed(1)},${yMap(fn(p)).toFixed(1)}`).join(" ");

  const xZero = xMap(0);
  const gradShock = cur.s > 0 ? Math.max(0, (cur.vRef - cur.qCql) * 1.4) : 0;

  return (
    <Stage
      innerRef={ref}
      title="Fig 9.4 · Forgetting when practice begins"
      ariaLabel="Success before and after practice begins, for three methods"
      controls={
        <>
          <Transport
            playing={playing}
            onPlay={toggle}
            onStep={() => setCursor((c) => (c + 0.1 > 1 ? -0.4 : c + 0.1))}
            stepLabel="Step"
            onReset={() => setCursor(0.18)}
          />
          <Tabs
            options={[
              { id: "all", label: "All" },
              { id: "calql", label: "Cal-QL" },
              { id: "cql", label: "CQL" },
            ]}
            value={focus}
            onChange={(v) => setFocus(v)}
          />
          <Slider label="Pessimism α" min={0.5} max={4.0} step={0.1} value={alpha} onChange={setAlpha} fmt={(v) => v.toFixed(1)} />
        </>
      }
    >
      {/* Left plot: Offline -> Online SR curves */}
      <rect x={px0} y={py0} width={px1 - px0} height={py1 - py0} rx={2} fill={R.card} stroke={R.line} />
      <rect x={px0} y={py0} width={xZero - px0} height={py1 - py0} fill={R.fillAmber} fillOpacity={0.18} />
      <line x1={xZero} y1={py0} x2={xZero} y2={py1} stroke={R.ink} strokeWidth={1.8} strokeDasharray="5 4" />
      <text x={xZero - 8} y={py1 - 8} textAnchor="end" fontFamily={MONO} fontSize={11} fill={R.world}>
        recorded data only
      </text>
      <text x={xZero + 8} y={py1 - 8} textAnchor="start" fontFamily={MONO} fontSize={11} fill={R.signal}>
        practice begins
      </text>

      {/* Grid */}
      {[25, 50, 75].map((sr) => (
        <g key={sr}>
          <line x1={px0} y1={yMap(sr)} x2={px1} y2={yMap(sr)} stroke={R.line} strokeDasharray="2 3" />
          <text x={px0 - 6} y={yMap(sr) + 4} textAnchor="end" fontFamily={MONO} fontSize={11} fill={R.world}>
            {sr}%
          </text>
        </g>
      ))}

      {(focus === "all" || focus === "cql") && (
        <path d={pathFor((p) => p.cqlSr)} fill="none" stroke={R.error} strokeWidth={focus === "cql" ? 3.5 : 2.5} />
      )}
      {focus === "all" && (
        <path d={pathFor((p) => p.iqlSr)} fill="none" stroke={R.plan} strokeWidth={2.2} strokeDasharray="5 3" />
      )}
      {(focus === "all" || focus === "calql") && (
        <path d={pathFor((p) => p.calSr)} fill="none" stroke={R.signal} strokeWidth={3.5} />
      )}

      {/* Scrub cursor */}
      <line x1={xMap(cur.s)} y1={py0} x2={xMap(cur.s)} y2={py1} stroke={R.ink} strokeOpacity={0.35} />
      <circle cx={xMap(cur.s)} cy={yMap(cur.calSr)} r={5.5} fill={R.signal} stroke="#fff" strokeWidth={1.5} />
      <circle cx={xMap(cur.s)} cy={yMap(cur.cqlSr)} r={5.5} fill={R.error} stroke="#fff" strokeWidth={1.5} />

      <text x={(px0 + px1) / 2} y={404} textAnchor="middle" fontFamily={MONO} fontSize={11.5} fill={R.world}>
        Training steps: 100,000 before and after the start of practice
      </text>

      {/* Right panel: Q calibration gauge */}
      <rect x={468} y={86} width={228} height={296} rx={2} fill={R.card} stroke={R.line} />
      <text x={484} y={110} fontFamily={MONO} fontSize={11.5} fontWeight={700} fill={R.ink}>
        Estimated values
      </text>

      {/* Q bars vs V^ref */}
      {[
        { label: "recorded", val: cur.vRef, color: R.goal, x: 494 },
        { label: "CQL", val: cur.qCql, color: R.error, x: 562 },
        { label: "Cal-QL", val: cur.qCal, color: R.signal, x: 630 },
      ].map((b) => {
        const barH = clamp((b.val / 10) * 140, 6, 140);
        return (
          <g key={b.label}>
            <rect x={b.x} y={145} width={36} height={140} rx={2} fill="#fff" stroke={R.line} />
            <rect x={b.x} y={285 - barH} width={36} height={barH} rx={2} fill={b.color} />
            <text x={b.x + 18} y={302} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.world}>
              {b.label.split(" ")[0]}
            </text>
            <text x={b.x + 18} y={139} textAnchor="middle" fontFamily={MONO} fontSize={11} fontWeight={700} fill={b.color}>
              {b.val.toFixed(1)}
            </text>
          </g>
        );
      })}

      {/* Reference floor dashed line across bars */}
      <line x1={484} y1={285 - (cur.vRef / 10) * 140} x2={678} y2={285 - (cur.vRef / 10) * 140} stroke={R.goal} strokeDasharray="4 3" />

      <rect
        x={484}
        y={324}
        width={196}
        height={42}
        rx={2}
        fill={gradShock > 1.2 ? R.fillRed : R.fillGreen}
        stroke={gradShock > 1.2 ? R.error : R.goal}
      />
      <text x={582} y={343} textAnchor="middle" fontFamily={MONO} fontSize={11} fontWeight={700} fill={gradShock > 1.2 ? R.error : R.goal}>
        {gradShock > 1.2 ? "CQL estimates too low." : cur.s > 0 ? "CQL is no longer too low." : "Practice has not begun."}
      </text>
      <text x={582} y={358} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.world}>
        {`Cal-QL ${cur.calSr.toFixed(0)}% vs CQL ${cur.cqlSr.toFixed(0)}%`}
      </text>

      <Readout
        x={68}
        y={34}
        rows={[
          { label: "Cal-QL success", value: `${cur.calSr.toFixed(1)}%`, color: R.signal },
          { label: "CQL success", value: `${cur.cqlSr.toFixed(1)}%`, color: R.error },
        ]}
      />
      <Legend
        x={476}
        y={24}
        items={[
          { color: R.signal, label: "Cal-QL" },
          { color: R.plan, label: "IQL", dash: true },
          { color: R.error, label: "CQL" },
        ]}
      />
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 9.5 · Old and new data, half and half
// Interactive offline ratio rho_off, UTD G, Ensemble E, and LayerNorm toggle.
// ---------------------------------------------------------------------------
export function Rrl9_5() {
  const [rhoOff, setRhoOff] = useState(0.5);
  const [utd, setUtd] = useState(10);
  const [ensembleSize, setEnsembleSize] = useState(10);
  const [layerNorm, setLayerNorm] = useState(true);

  const sim = useMemo(() => {
    const N = 41;
    // Divergence risk rises when LayerNorm is OFF and UTD is high or Ensemble is small
    const instability = layerNorm ? 0 : Math.max(0, (utd - 4) * 0.14 - (ensembleSize - 2) * 0.04);
    const diverged = instability > 0.45;

    // Symmetric sampling peak near rhoOff = 0.5
    const mixQuality = Math.exp(-Math.pow((rhoOff - 0.5) / 0.34, 2));
    const speedFactor = (0.45 + 0.55 * (1 - Math.exp(-utd / 5))) * (0.72 + 0.28 * (ensembleSize / 10));
    const ceiling = rhoOff < 0.05 ? 14 : rhoOff > 0.95 ? 58 : 48 + 48 * mixQuality;

    const pts = Array.from({ length: N }, (_, i) => {
      const k = (i / (N - 1)) * 50; // 0..50k online steps
      const base = ceiling * (1 - Math.exp(-0.085 * speedFactor * k));
      const crash = diverged && k > 10 ? clamp(1 - (k - 10) * 0.06 * instability, 0.08, 1) : 1;
      const sr = clamp(base * crash, 0, 97);
      return { k, sr };
    });

    // Reference optimal RLPD (50/50, UTD=10, E=10, LN=ON)
    const refPts = Array.from({ length: N }, (_, i) => {
      const k = (i / (N - 1)) * 50;
      return { k, sr: 95.5 * (1 - Math.exp(-0.082 * k)) };
    });

    const finalSr = pts[pts.length - 1].sr;
    return { pts, refPts, diverged, finalSr };
  }, [rhoOff, utd, ensembleSize, layerNorm]);

  // Batch slot grid (8x4 = 32 slots)
  const offSlots = Math.round(rhoOff * 32);

  // Plot geometry (right)
  const px0 = 310;
  const px1 = 684;
  const py0 = 88;
  const py1 = 378;
  const xMap = (k: number) => lerp(px0, px1, k / 50);
  const yMap = (sr: number) => lerp(py1, py0, clamp(sr / 100, 0, 1));

  return (
    <Stage
      title="Fig 9.5 · Old and new data, half and half"
      ariaLabel="A batch mixed from old and new data, and the success that results during practice"
      controls={
        <>
          <Slider label="Old data" min={0} max={1} step={0.05} value={rhoOff} onChange={setRhoOff} fmt={(v) => `${Math.round(v * 100)}%`} />
          <Slider label="Updates per step G" min={1} max={20} step={1} value={utd} onChange={setUtd} />
          <Slider label="Critics E" min={2} max={10} step={2} value={ensembleSize} onChange={setEnsembleSize} />
          <Btn onClick={() => setLayerNorm((v) => !v)} active={layerNorm}>
            LayerNorm: {layerNorm ? "on" : "off"}
          </Btn>
        </>
      }
    >
      {/* Left: Architecture & symmetric batch diagram */}
      <rect x={36} y={88} width={246} height={290} rx={2} fill={R.card} stroke={R.line} />
      <text x={52} y={110} fontFamily={MONO} fontSize={11.5} fontWeight={700} fill={R.ink}>
        One batch of training data
      </text>

      {/* Dual buffers */}
      <rect x={52} y={124} width={96} height={38} rx={2} fill={R.fillAmber} stroke={R.plan} />
      <text x={100} y={142} textAnchor="middle" fontFamily={MONO} fontSize={11} fontWeight={700} fill={R.ink}>
        old: {Math.round(rhoOff * 100)}%
      </text>
      <text x={100} y={156} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.world}>
        recordings
      </text>

      <rect x={168} y={124} width={96} height={38} rx={2} fill={R.fillBlue} stroke={R.signal} />
      <text x={216} y={142} textAnchor="middle" fontFamily={MONO} fontSize={11} fontWeight={700} fill={R.signal}>
        new: {Math.round((1 - rhoOff) * 100)}%
      </text>
      <text x={216} y={156} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.world}>
        own practice
      </text>

      {/* 32 batch slot cells */}
      {Array.from({ length: 32 }, (_, idx) => {
        const col = idx % 8;
        const row = Math.floor(idx / 8);
        const isOff = idx < offSlots;
        return (
          <rect
            key={idx}
            x={54 + col * 26}
            y={178 + row * 16}
            width={22}
            height={12}
            rx={2}
            fill={isOff ? R.plan : R.signal}
            fillOpacity={0.85}
          />
        );
      })}

      {/* Critic ensemble */}
      <text x={52} y={266} fontFamily={MONO} fontSize={11} fontWeight={700} fill={R.ink}>
        {ensembleSize} critics, {utd} updates per step
      </text>
      {Array.from({ length: ensembleSize }, (_, e) => (
        <g key={e}>
          <rect
            x={52 + e * 21}
            y={278}
            width={17}
            height={36}
            rx={2}
            fill={layerNorm ? R.fillGreen : R.fillRed}
            stroke={layerNorm ? R.goal : R.error}
          />
          <text x={60.5 + e * 21} y={300} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.ink}>
            {e + 1}
          </text>
        </g>
      ))}
      <rect
        x={52}
        y={326}
        width={212}
        height={34}
        rx={2}
        fill={sim.diverged ? R.fillRed : R.fillGreen}
        stroke={sim.diverged ? R.error : R.goal}
      />
      <text x={158} y={347} textAnchor="middle" fontFamily={MONO} fontSize={11} fontWeight={700} fill={sim.diverged ? R.error : R.goal}>
        {sim.diverged ? "The critics become unstable." : layerNorm ? "Stable, thanks to LayerNorm" : "Stable only with few updates"}
      </text>

      {/* Right panel: Sparse insertion curve */}
      <rect x={px0} y={py0} width={px1 - px0} height={py1 - py0} rx={2} fill={R.card} stroke={R.line} />
      {[25, 50, 75].map((sr) => (
        <g key={sr}>
          <line x1={px0} y1={yMap(sr)} x2={px1} y2={yMap(sr)} stroke={R.line} strokeDasharray="2 3" />
          <text x={px0 - 6} y={yMap(sr) + 4} textAnchor="end" fontFamily={MONO} fontSize={11} fill={R.world}>
            {sr}%
          </text>
        </g>
      ))}

      {/* Reference RLPD curve */}
      <path
        d={sim.refPts.map((p, i) => `${i === 0 ? "M" : "L"}${xMap(p.k).toFixed(1)},${yMap(p.sr).toFixed(1)}`).join(" ")}
        fill="none"
        stroke={R.goal}
        strokeWidth={2}
        strokeDasharray="5 4"
      />
      {/* Active config curve */}
      <path
        d={sim.pts.map((p, i) => `${i === 0 ? "M" : "L"}${xMap(p.k).toFixed(1)},${yMap(p.sr).toFixed(1)}`).join(" ")}
        fill="none"
        stroke={sim.diverged ? R.error : R.signal}
        strokeWidth={3.5}
      />

      <text x={(px0 + px1) / 2} y={404} textAnchor="middle" fontFamily={MONO} fontSize={11.5} fill={R.world}>
        Practice on the robot, 0 to 50,000 steps
      </text>

      <Readout
        x={38}
        y={34}
        rows={[
          { label: "final success", value: `${sim.finalSr.toFixed(1)}%`, color: sim.diverged ? R.error : R.signal },
          { label: "critics", value: sim.diverged ? "unstable" : "stable", color: sim.diverged ? R.error : R.goal },
        ]}
      />
      <Legend
        x={448}
        y={26}
        items={[
          { color: R.signal, label: "your settings" },
          { color: R.goal, label: "recommended settings", dash: true },
        ]}
      />
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 9.6 · A guide who leaves earlier and earlier
// Frozen guide policy steers h steps into funnel; explorer learns H-h steps,
// retreating h: H -> 0 over epochs.
// ---------------------------------------------------------------------------
type JsrlMode = "auto" | "manual";

export function Rrl9_6() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const H = 20;
  const [mode, setMode] = useState<JsrlMode>("auto");
  const [manualH, setManualH] = useState(12);
  const [epoch, setEpoch] = useState(4);
  const [playing, toggle] = useReducer((p) => !p, true);
  const [rollT, setRollT] = useState(0.5);

  useRafLoop(
    (dt) => {
      setRollT((p) => {
        const next = p + dt * 0.45;
        if (next >= 1 && mode === "auto") {
          setEpoch((ep) => (ep >= 10 ? 0 : ep + 1));
        }
        return next % 1;
      });
    },
    { playing: playing && inView && !reduced },
  );

  // Auto curriculum steps h from 18 down to 0 over 10 epochs
  const activeH = mode === "auto" ? Math.max(0, 18 - epoch * 2) : manualH;

  // Compute 20-step trajectory waypoints in corridor (x: 68..660, y: 92..218)
  const traj = useMemo(() => {
    const startX = 82;
    const goalX = 636;
    const midY = 156;
    const pts = Array.from({ length: H + 1 }, (_, step) => {
      const frac = step / H;
      const x = lerp(startX, goalX, frac);
      // Guide follows slightly conservative S-curve that stops short by ~12% near goal unless explorer takes over
      const guideY = midY - Math.sin(frac * Math.PI) * 26;
      // Explorer quality depends on remaining steps (H - activeH): if too many steps at once without curriculum, explores noisy curve
      const expNoise = mode === "manual" && activeH < 6 ? Math.sin(step * 1.4) * (18 - activeH * 2.5) : Math.sin(step * 0.9) * 5;
      const y = step <= activeH ? guideY : lerp(guideY, midY + expNoise, clamp((step - activeH) / 4, 0, 1));
      return { step, x, y };
    });
    // Probability of discovering sparse         goal goal scales with remaining explorer horizon (H - activeH)
    const exploreLen = H - activeH;
    const curriculumBoost = mode === "auto" ? 0.96 : Math.pow(0.84, Math.max(0, exploreLen - 4));
    const successProb = clamp(activeH === H ? 0.18 : curriculumBoost, 0.03, 0.98);
    return { pts, exploreLen, successProb };
  }, [activeH, mode]);

  const t = reduced ? 0.78 : rollT;
  const curIdx = clamp(Math.floor(t * H), 0, H - 1);
  const curFrac = t * H - curIdx;
  const headX = lerp(traj.pts[curIdx].x, traj.pts[curIdx + 1].x, curFrac);
  const headY = lerp(traj.pts[curIdx].y, traj.pts[curIdx + 1].y, curFrac);
  const inExplore = curIdx >= activeH;

  // Bottom curriculum retreat bar chart (11 stages)
  const stages = Array.from({ length: 11 }, (_, k) => ({
    ep: k,
    h: Math.max(0, 18 - k * 2),
  }));

  return (
    <Stage
      innerRef={ref}
      title="Fig 9.6 · A guide who leaves earlier and earlier"
      ariaLabel="A guide leads the robot along the first part of the path, and the robot does the rest by itself"
      controls={
        <>
          <Tabs
            options={[
              { id: "auto", label: "Step by step" },
              { id: "manual", label: "Choose h yourself" },
            ]}
            value={mode}
            onChange={(v) => setMode(v)}
          />
          {mode === "manual" ? (
            <Slider label="Guide leaves at h" min={0} max={20} step={1} value={manualH} onChange={setManualH} />
          ) : (
            <Transport
              playing={playing}
              onPlay={toggle}
              onStep={() => setEpoch((e) => (e >= 10 ? 0 : e + 1))}
              stepLabel="Step"
              onReset={() => setEpoch(0)}
            />
          )}
        </>
      }
    >
      {/* Top rollout corridor */}
      <rect x={44} y={76} width={634} height={154} rx={2} fill={R.card} stroke={R.line} />
      <text x={60} y={96} fontFamily={MONO} fontSize={11} fill={R.world}>
        A task of 20 steps
      </text>

      {/* Funnel / Goal socket */}
      <rect x={614} y={132} width={44} height={48} rx={2} fill={R.fillGreen} stroke={R.goal} strokeWidth={2} />
      <text x={636} y={126} textAnchor="middle" fontFamily={MONO} fontSize={11} fontWeight={700} fill={R.goal}>
                goal
      </text>

      {/* Guide segment (0..h) */}
      {activeH > 0 && (
        <polyline
          fill="none"
          stroke={R.plan}
          strokeWidth={3.2}
          points={traj.pts
            .slice(0, activeH + 1)
            .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
            .join(" ")}
        />
      )}

      {/* Explorer segment (h..H) */}
      {activeH < H && (
        <polyline
          fill="none"
          stroke={R.signal}
          strokeWidth={3.2}
          strokeDasharray="6 3"
          points={traj.pts
            .slice(activeH)
            .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
            .join(" ")}
        />
      )}

      {/* Handoff vertical gate */}
      <line
        x1={traj.pts[activeH].x}
        y1={104}
        x2={traj.pts[activeH].x}
        y2={216}
        stroke={R.ink}
        strokeWidth={1.8}
        strokeDasharray="4 3"
      />
      <circle cx={traj.pts[activeH].x} cy={traj.pts[activeH].y} r={6} fill={R.ink} />
      <text x={traj.pts[activeH].x + 7} y={214} fontFamily={MONO} fontSize={11} fontWeight={700} fill={R.ink}>
                h = {activeH}
      </text>

      {/* Live arm end-effector */}
      <circle cx={headX} cy={headY} r={8.5} fill={inExplore ? R.signal : R.plan} stroke="#fff" strokeWidth={2} />

      {/* Bottom panel: Curriculum retreat schedule */}
      <rect x={44} y={248} width={634} height={146} rx={2} fill={R.card} stroke={R.line} />
      <text x={60} y={270} fontFamily={MONO} fontSize={11} fontWeight={700} fill={R.ink}>
        Steps of the guide (gold) and of the learner (blue) during training
      </text>

      {stages.map((st, i) => {
        const bx = 66 + i * 54;
        const totalH = 84;
        const guideH = (st.h / H) * totalH;
        const expH = totalH - guideH;
        const isCurrent = mode === "auto" ? i === epoch : Math.abs(st.h - activeH) <= 1;
        return (
          <g key={st.ep}>
            {/* Explorer portion on top */}
            <rect x={bx} y={288} width={34} height={expH} fill={R.signal} fillOpacity={isCurrent ? 0.95 : 0.45} rx={2} />
            {/* Guide portion below */}
            <rect x={bx} y={288 + expH} width={34} height={guideH} fill={R.plan} fillOpacity={isCurrent ? 0.95 : 0.45} rx={2} />
            {isCurrent && <rect x={bx - 2} y={286} width={38} height={totalH + 4} fill="none" stroke={R.ink} strokeWidth={2} rx={2} />}
            <text x={bx + 17} y={386} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={isCurrent ? R.ink : R.world}>
                            {st.h}
            </text>
          </g>
        );
      })}

      <Readout
        x={44}
        y={34}
        rows={[
          { label: "now in control", value: inExplore ? "learner" : "guide", color: inExplore ? R.signal : R.plan },
          { label: "chance of success", value: `${(traj.successProb * 100).toFixed(0)}%`, color: traj.successProb > 0.6 ? R.goal : R.error },
        ]}
      />
      <Legend
        x={474}
        y={26}
        items={[
          { color: R.plan, label: "guide" },
          { color: R.signal, label: "learner", dash: true },
        ]}
      />
    </Stage>
  );
}
