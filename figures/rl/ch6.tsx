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
  svgPoint,
  clamp,
  lerp,
  mulberry32,
  Legend,
  Readout,
  Transport,
} from "../kit";

// ===========================================================================
// Chapter 6 · Learning a model of the world
// Six interactive figures (rrl-6-1 .. rrl-6-6), numbered in the order of the chapter.
// ===========================================================================

function gaussSample(rng: () => number): number {
  const u1 = Math.max(rng(), 1e-6);
  const u2 = rng();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

// ---------------------------------------------------------------------------
// Fig 6.1 · How far can you trust your imagination?
// ---------------------------------------------------------------------------
type RolloutMode = "branched" | "full";
const MBPO_ANCHORS = [2, 6, 10, 14];

export function Rrl6_1() {
  const { ref } = useStageVisibility();
  const [mode, setMode] = useState<RolloutMode>("branched");
  const [epsM, setEpsM] = useState(0.02);
  const [epsPi, setEpsPi] = useState(0.18);
  const [branchK, setBranchK] = useState(6);

  // Error from old data plus error of the model, the formula of the text with example constants
  const gamma = 0.9;

  const curve = useMemo(() => {
    const arr: { k: number; bias: number; modelErr: number; total: number }[] = [];
    for (let k = 1; k <= 20; k++) {
      const bias = 1.8 * Math.pow(gamma, k) * epsPi;
      const modelErr = 0.9 * epsM * k;
      arr.push({ k, bias, modelErr, total: bias + modelErr });
    }
    return arr;
  }, [epsM, epsPi]);

  const optimal = useMemo(
    () => curve.reduce((best, cur) => (cur.total < best.total ? cur : best), curve[0]),
    [curve],
  );

  // Spatial rollout fan on left panel (x: 34..374, y: 96..388)
  const truePath = useMemo(() => {
    const pts: [number, number][] = [];
    for (let i = 0; i <= 20; i++) {
      const u = i / 20;
      const x = 52 + u * 298;
      const y = 264 - Math.sin(u * Math.PI * 1.15) * 76 - u * 30;
      pts.push([x, y]);
    }
    return pts;
  }, []);

  // Full H=20 unroll particles from s_0
  const fullFan = useMemo(() => {
    const rng = mulberry32(6101 + Math.round(epsM * 1000));
    const paths: [number, number][][] = [];
    for (let p = 0; p < 10; p++) {
      const driftDir = (p - 4.5) * 0.42 + gaussSample(rng) * 0.25;
      const pts: [number, number][] = [];
      for (let i = 0; i <= 20; i++) {
        const [tx, ty] = truePath[i];
        const quadErr = epsM * i * i * 3.5 * driftDir;
        pts.push([tx, clamp(ty + quadErr, 106, 378)]);
      }
      paths.push(pts);
    }
    return paths;
  }, [epsM, truePath]);

  // MBPO k-step branches starting from anchor indices [2, 6, 10, 14]
  const branches = useMemo(() => {
    const rng = mulberry32(6199 + Math.round(epsM * 1000) + branchK);
    const out: [number, number][][] = [];
    for (const a of MBPO_ANCHORS) {
      for (let p = 0; p < 4; p++) {
        const dir = (p - 1.5) * 0.55 + gaussSample(rng) * 0.2;
        const pts: [number, number][] = [];
        const maxStep = Math.min(20 - a, branchK);
        for (let step = 0; step <= maxStep; step++) {
          const [tx, ty] = truePath[a + step];
          const err = epsM * step * step * 3.5 * dir;
          pts.push([tx, clamp(ty + err, 106, 378)]);
        }
        out.push(pts);
      }
    }
    return out;
  }, [epsM, branchK, truePath]);

  // Right chart coords (x: 400..690, y: 102..386)
  const cx = (k: number) => 416 + ((k - 1) / 19) * 256;
  const maxErr = Math.max(0.4, ...curve.map((d) => d.total));
  const cy = (e: number) => 360 - clamp(e / maxErr, 0, 1) * 214;
  const curPoint = curve[branchK - 1];

  return (
    <Stage
      innerRef={ref}
      title="Fig 6.1 · How far can you trust your imagination?"
      ariaLabel="Long imagined paths drift away from reality, short ones that begin at real states stay close to it"
      controls={
        <>
          <Tabs
            value={mode}
            onChange={setMode}
            options={[
              { id: "branched", label: "Short branches" },
              { id: "full", label: "All 20 steps at once" },
            ]}
          />
          <Slider
            label="Model error ε_m"
            min={0.01}
            max={0.08}
            step={0.005}
            value={epsM}
            onChange={setEpsM}
            fmt={(v) => v.toFixed(3)}
          />
          <Slider
            label="Policy change ε_π"
            min={0.04}
            max={0.4}
            step={0.02}
            value={epsPi}
            onChange={setEpsPi}
            fmt={(v) => v.toFixed(2)}
          />
          <Slider
            label="Length k"
            min={1}
            max={20}
            step={1}
            value={branchK}
            onChange={setBranchK}
            fmt={(v) => `${v} steps`}
          />
          <Btn onClick={() => setBranchK(optimal.k)}>Use best length: {optimal.k}</Btn>
        </>
      }
    >
      <Readout
        rows={[
          { label: "best length", value: `${optimal.k}`, color: R.goal },
          { label: "chosen length", value: `${branchK}`, color: R.signal },
          { label: "possible error", value: curPoint.total.toFixed(3), color: curPoint.total > optimal.total * 1.35 ? R.error : R.ink },
        ]}
      />
      <Legend
        items={[
          { color: R.goal, label: "real movement" },
          { color: R.signal, label: "short branches, total error" },
          { color: R.error, label: "long imagination, model error", dash: true },
        ]}
      />

      {/* Left Rollout Manifold */}
      <rect x={34} y={92} width={346} height={298} rx={2} fill={R.card} stroke={R.line} />
      <text x={48} y={112} fontFamily={MONO} fontSize={11.5} fill={R.ink}>
        {mode === "branched"
          ? `Imagined from real states, ${branchK} steps each`
          : "Imagined from the start, 20 steps"}
      </text>

      {mode === "full" &&
        fullFan.map((pts, j) => (
          <polyline
            key={j}
            points={pts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ")}
            fill="none"
            stroke={R.error}
            strokeWidth={1.6}
            strokeDasharray="4 3"
            opacity={0.7}
          />
        ))}

      {/* True manifold & replay anchors */}
      <polyline
        points={truePath.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ")}
        fill="none"
        stroke={R.goal}
        strokeWidth={3}
      />
      {mode === "branched" &&
        branches.map((pts, j) => (
          <polyline
            key={j}
            points={pts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ")}
            fill="none"
            stroke={R.signal}
            strokeWidth={1.4}
            opacity={0.95}
          />
        ))}

      {MBPO_ANCHORS.map((a) => (
        <circle
          key={a}
          cx={truePath[a][0]}
          cy={truePath[a][1]}
          r={5.5}
          fill={R.goal}
          stroke="#fff"
          strokeWidth={1.5}
        />
      ))}
      <text x={207} y={378} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.world}>
        Time (green points: real, stored states)
      </text>

      {/* Right Return Error Bound Plot */}
      <rect x={396} y={92} width={296} height={298} rx={2} fill={R.card} stroke={R.line} />
      <text x={410} y={112} fontFamily={MONO} fontSize={11.5} fill={R.ink}>
        Possible error for each length k
      </text>
      {/* Policy shift bias curve */}
      <polyline
        points={curve.map((d) => `${cx(d.k).toFixed(1)},${cy(d.bias).toFixed(1)}`).join(" ")}
        fill="none"
        stroke={R.plan}
        strokeWidth={1.8}
        strokeDasharray="3 3"
      />
      {/* Model error growth curve */}
      <polyline
        points={curve.map((d) => `${cx(d.k).toFixed(1)},${cy(d.modelErr).toFixed(1)}`).join(" ")}
        fill="none"
        stroke={R.error}
        strokeWidth={1.8}
        strokeDasharray="4 3"
      />
      {/* Total U-shaped bound */}
      <polyline
        points={curve.map((d) => `${cx(d.k).toFixed(1)},${cy(d.total).toFixed(1)}`).join(" ")}
        fill="none"
        stroke={R.signal}
        strokeWidth={2.8}
      />
      {/* Optimal k* marker */}
      <line x1={cx(optimal.k)} y1={134} x2={cx(optimal.k)} y2={360} stroke={R.goal} strokeDasharray="3 3" />
      <circle cx={cx(optimal.k)} cy={cy(optimal.total)} r={6} fill={R.goal} />
      {/* Active branch k marker */}
      <circle cx={cx(branchK)} cy={cy(curPoint.total)} r={5.5} fill={R.signal} stroke="#fff" strokeWidth={1.5} />
      <text x={544} y={378} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.world}>
        Length k from 1 to 20, best {optimal.k}
      </text>
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 6.2 · Imagining many paths, choosing one
// ---------------------------------------------------------------------------
type PlannerAlgo = "mppi" | "cem";
const PETS_START = { x: 64, y: 242 };
const PETS_GOAL = { x: 404, y: 242 };

export function Rrl6_2() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [algo, setAlgo] = useState<PlannerAlgo>("mppi");
  const [uncAware, setUncAware] = useState(true);
  const [lambda, setLambda] = useState(0.85);
  const [epistemicNoise, setEpistemicNoise] = useState(0.55);
  const [obs, setObs] = useState({ x: 230, y: 212 });
  const [dragging, setDragging] = useState(false);
  const [playing, toggle] = useReducer((p) => !p, true);
  const [tick, setTick] = useState(0.5);

  useRafLoop(
    (dt) => setTick((t) => (t + dt * 0.45) % 1),
    { playing: playing && inView && !reduced },
  );

  const start = PETS_START;
  const goal = PETS_GOAL;
  const obsR = 38;

  // Deterministic 5-model ensemble planning rollouts
  const plan = useMemo(() => {
    const K = 22;
    const H = 9;
    const rng = mulberry32(6201 + Math.round(obs.x) * 7 + Math.round(obs.y) * 13);

    const candidates: {
      pts: [number, number][];
      cost: number;
      epistemic: number;
      aleatoric: number;
      collides: boolean;
    }[] = [];

    for (let k = 0; k < K; k++) {
      // Sample steering curvature passing above, through, or below obstacle
      const curveAmp = lerp(-118, 118, k / (K - 1)) + gaussSample(rng) * 8;
      const pts: [number, number][] = [[PETS_START.x, PETS_START.y]];
      let minObsDist = 999;
      let epistemicAcc = 0;

      for (let h = 1; h <= H; h++) {
        const u = h / H;
        const px = lerp(PETS_START.x, PETS_GOAL.x, u);
        const py = lerp(PETS_START.y, PETS_GOAL.y, u) + Math.sin(u * Math.PI) * curveAmp;
        pts.push([px, clamp(py, 104, 380)]);
        const dObs = Math.hypot(px - obs.x, py - obs.y);
        if (dObs < minObsDist) minObsDist = dObs;
        // Epistemic uncertainty spikes near unvisited obstacle boundary
        epistemicAcc += Math.exp(-Math.pow((dObs - obsR) / 26, 2)) * epistemicNoise;
      }

      const collides = minObsDist < obsR + 7;
      const aleatoric = 0.22;
      const pathLenCost = Math.abs(curveAmp) * 0.015;
      const obsPenalty = collides ? 8.5 : Math.max(0, (obsR + 24 - minObsDist) * 0.14);
      const uncPenalty = uncAware ? epistemicAcc * 0.95 : 0;
      const cost = pathLenCost + obsPenalty + uncPenalty;
      candidates.push({ pts, cost, epistemic: epistemicAcc / H, aleatoric, collides });
    }

    // Compute weights: MPPI softmax vs CEM top-E elite indicator
    const minC = Math.min(...candidates.map((c) => c.cost));
    let weights: number[];
    if (algo === "mppi") {
      const raw = candidates.map((c) => Math.exp(-(c.cost - minC) / Math.max(0.15, lambda)));
      const s = raw.reduce((a, b) => a + b, 0) || 1;
      weights = raw.map((w) => w / s);
    } else {
      const sorted = [...candidates.map((c, idx) => ({ c: c.cost, idx }))].sort((a, b) => a.c - b.c);
      const eliteSet = new Set(sorted.slice(0, 5).map((e) => e.idx));
      weights = candidates.map((_, idx) => (eliteSet.has(idx) ? 1 / 5 : 0));
    }

    // Weighted average plan (MPPI / CEM mean)
    const meanPts: [number, number][] = [];
    for (let h = 0; h <= H; h++) {
      let mx = 0;
      let my = 0;
      for (let k = 0; k < K; k++) {
        mx += weights[k] * candidates[k].pts[h][0];
        my += weights[k] * candidates[k].pts[h][1];
      }
      meanPts.push([mx, my]);
    }

    // Best single rollout epistemic / aleatoric metrics
    const bestIdx = weights.indexOf(Math.max(...weights));
    // Does the average plan itself touch the obstacle?
    let gap = Infinity;
    for (let h = 1; h <= H; h++) {
      for (let q = 0; q <= 8; q++) {
        const x = lerp(meanPts[h - 1][0], meanPts[h][0], q / 8);
        const y = lerp(meanPts[h - 1][1], meanPts[h][1], q / 8);
        gap = Math.min(gap, Math.hypot(x - obs.x, y - obs.y));
      }
    }
    return { candidates, weights, meanPts, best: candidates[bestIdx], hits: gap < obsR };
  }, [algo, uncAware, lambda, epistemicNoise, obs.x, obs.y]);

  const animIdx = Math.min(plan.meanPts.length - 1, Math.floor((reduced ? 0.5 : tick) * plan.meanPts.length));
  const curPos = plan.meanPts[animIdx];

  return (
    <Stage
      innerRef={ref}
      title="Fig 6.2 · Imagining many paths, choosing one"
      ariaLabel="A planner imagines many paths around an obstacle that can be moved, and chooses one"
      svgProps={{
        onPointerMove: (e) => {
          if (!dragging) return;
          const [sx, sy] = svgPoint(e);
          setObs({ x: clamp(sx, 115, 365), y: clamp(sy, 140, 345) });
        },
        onPointerUp: () => setDragging(false),
      }}
      controls={
        <>
          <Tabs
            value={algo}
            onChange={setAlgo}
            options={[
              { id: "mppi", label: "Weighted (MPPI)" },
              { id: "cem", label: "Best five (CEM)" },
            ]}
          />
          <Btn active={uncAware} onClick={() => setUncAware((u) => !u)}>
            {uncAware ? "Uncertainty: considered" : "Uncertainty: ignored"}
          </Btn>
          <Slider
            label="Temperature λ"
            min={0.2}
            max={2.4}
            step={0.1}
            value={lambda}
            onChange={setLambda}
            fmt={(v) => v.toFixed(1)}
          />
          <Slider
            label="Uncertainty"
            min={0.1}
            max={1.0}
            step={0.1}
            value={epistemicNoise}
            onChange={setEpistemicNoise}
            fmt={(v) => v.toFixed(1)}
          />
          <Transport playing={playing} onPlay={toggle} onReset={() => setObs({ x: 230, y: 212 })} />
        </>
      }
    >
      <Readout
        rows={[
          { label: "planner", value: algo.toUpperCase(), color: R.ink },
          {
            label: "average plan",
            value: plan.hits ? "through the obstacle" : "passes the obstacle",
            color: plan.hits ? R.error : R.goal,
          },
          { label: "lack of data", value: plan.best.epistemic.toFixed(2), color: R.plan },
        ]}
      />
      <Legend
        items={[
          { color: R.signal, label: "average plan" },
          { color: R.plan, label: "imagined paths that count" },
          { color: R.error, label: "collision, unknown zone" },
        ]}
      />

      {/* Left 2D Planning Workspace */}
      <rect x={34} y={92} width={402} height={298} rx={2} fill={R.card} stroke={R.line} />
      <text x={48} y={382} fontFamily={MONO} fontSize={11.5} fill={R.ink}>
        Drag the obstacle to another place.
      </text>

      {/* Candidate trajectories */}
      {plan.candidates.map((c, k) => {
        const w = plan.weights[k];
        const col = c.collides ? R.error : w > 0.05 ? R.plan : R.world;
        return (
          <polyline
            key={k}
            points={c.pts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ")}
            fill="none"
            stroke={col}
            strokeWidth={w > 0.05 ? 1.5 + w * 8 : 1}
            opacity={c.collides ? 0.28 : 0.25 + w * 2.5}
          />
        );
      })}

      {/* Mean planned path */}
      <polyline
        points={plan.meanPts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ")}
        fill="none"
        stroke={R.signal}
        strokeWidth={3.5}
      />

      {/* Epistemic uncertainty halo around draggable obstacle */}
      <circle
        cx={obs.x}
        cy={obs.y}
        r={obsR + 18 * epistemicNoise}
        fill={R.error}
        fillOpacity={uncAware ? 0.14 : 0.06}
        stroke={R.error}
        strokeDasharray="4 3"
      />
      <circle
        cx={obs.x}
        cy={obs.y}
        r={obsR}
        fill={R.fillRed}
        stroke={R.error}
        strokeWidth={2.2}
        style={{ cursor: "grab" }}
        onPointerDown={(e) => {
          e.stopPropagation();
          setDragging(true);
        }}
      />
      <text x={obs.x} y={obs.y + 4} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.error}>
        obstacle
      </text>

      {/* Start, Goal, and Animated Robot */}
      <circle cx={start.x} cy={start.y} r={6} fill={R.ink} />
      <circle cx={goal.x} cy={goal.y} r={9} fill={R.goal} />
      <circle cx={curPos[0]} cy={curPos[1]} r={8} fill={R.signal} stroke="#fff" strokeWidth={2} />

      {/* Right Weight Distribution + Variance Decomposition */}
      <rect x={452} y={92} width={240} height={298} rx={2} fill={R.card} stroke={R.line} />
      <text x={466} y={112} fontFamily={MONO} fontSize={11.5} fill={R.ink}>
        Weight of each of the 22 paths
      </text>
      {plan.weights.map((w, k) => {
        const bx = 468 + k * 9.5;
        const bh = clamp(w * 260, 2, 118);
        return (
          <rect
            key={k}
            x={bx}
            y={254 - bh}
            width={7}
            height={bh}
            rx={1.5}
            fill={plan.candidates[k].collides ? R.error : w > 0.01 ? R.signal : R.line}
          />
        );
      })}
      <line x1={466} y1={254} x2={678} y2={254} stroke={R.line} />
      <text x={466} y={282} fontFamily={MONO} fontSize={11} fill={R.ink}>
        Noise (grey) and lack of data (gold)
      </text>
      <rect x={466} y={294} width={210} height={18} rx={2} fill="#fff" stroke={R.line} />
      <rect x={466} y={294} width={clamp(plan.best.aleatoric * 120, 4, 90)} height={18} rx={2} fill={R.world} />
      <rect
        x={466 + clamp(plan.best.aleatoric * 120, 4, 90)}
        y={294}
        width={clamp(plan.best.epistemic * 110, 4, 115)}
        height={18}
        rx={2}
        fill={R.plan}
      />
      <text x={466} y={336} fontFamily={MONO} fontSize={11} fill={R.world}>
        {algo === "mppi"
          ? "Cheaper paths count more."
          : "Only the five best paths count."}
      </text>
      <text x={466} y={356} fontFamily={MONO} fontSize={11} fill={uncAware ? R.goal : R.error}>
        {uncAware
          ? "Paths near the unknown zone cost more."
          : "The unknown zone costs nothing extra."}
      </text>
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 6.5 · Out of the dead end
// ---------------------------------------------------------------------------
type TdMode = "tdmpc2" | "no_q";

function pointHitsUWall(x: number, y: number): boolean {
  // U-shaped cul-de-sac centered around x=230, y=240 blocking direct path to goal (378, 240)
  // Back wall: x in [250, 266], y in [165, 315]
  // Top wing: x in [165, 266], y in [165, 181]
  // Bottom wing: x in [165, 266], y in [299, 315]
  if (x >= 246 && x <= 270 && y >= 161 && y <= 319) return true;
  if (x >= 162 && x <= 270 && y >= 161 && y <= 184) return true;
  if (x >= 162 && x <= 270 && y >= 296 && y <= 319) return true;
  return false;
}

function globalQValue(x: number, y: number, goalX: number, goalY: number): number {
  // Smooth learned TD Q-value representing true shortest-path distance around the U-wings!
  const insidePocket = x >= 152 && x <= 254 && y >= 178 && y <= 302;
  if (insidePocket) {
    // True shortest path must go left past x=148, then above/below wings to goal
    const dExit = Math.abs(x - 144) + Math.min(Math.abs(y - 146), Math.abs(y - 334));
    const dFromWing = Math.hypot(goalX - 144, goalY - (y < 240 ? 146 : 334));
    return -(dExit + dFromWing) / 140;
  }
  if (x < 268 && y > 152 && y < 328) {
    const clearY = y < 240 ? 142 : 338;
    const dAround = Math.abs(y - clearY) + Math.hypot(goalX - x, goalY - clearY);
    return -dAround / 140;
  }
  return -Math.hypot(goalX - x, goalY - y) / 140;
}

const TD_START = { x: 186, y: 240 };
const TD_GOAL = { x: 378, y: 240 };

export function Rrl6_3() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [mode, setMode] = useState<TdMode>("tdmpc2");
  const [horizonH, setHorizonH] = useState(5);
  const [qWeight, setQWeight] = useState(1.0);
  const [playing, toggle] = useReducer((p) => !p, true);
  const [stepIdx, setStepIdx] = useState(22);
  const [acc, setAcc] = useState(0);

  const goal = TD_GOAL;

  // Roll out closed-loop MPPI agent inside the U-shaped cul-de-sac
  const sim = useMemo(() => {
    const traj: { x: number; y: number; fan: [number, number][][]; rewardSum: number; termQ: number }[] = [];
    let rx = TD_START.x;
    let ry = TD_START.y;
    const rng = mulberry32(6307);

    for (let t = 0; t < 48; t++) {
      // Sample 14 local MPPI heading angles
      const fan: [number, number][][] = [];
      let bestScore = -1e9;
      let bestDir: [number, number] = [0, 0];
      let bestRew = 0;
      let bestQ = 0;

      for (let k = 0; k < 16; k++) {
        const ang = (k / 16) * Math.PI * 2 + gaussSample(rng) * 0.08;
        let px = rx;
        let py = ry;
        const pts: [number, number][] = [[px, py]];
        let rAcc = 0;
        let hit = false;
        let disc = 1.0;

        for (let h = 0; h < horizonH; h++) {
          const nx = clamp(px + Math.cos(ang) * 14, 48, 412);
          const ny = clamp(py + Math.sin(ang) * 14, 108, 374);
          if (pointHitsUWall(nx, ny)) {
            hit = true;
            rAcc -= 1.2 * disc;
          } else {
            px = nx;
            py = ny;
            rAcc += -disc * (Math.hypot(TD_GOAL.x - px, TD_GOAL.y - py) / 220);
          }
          pts.push([px, py]);
          disc *= 0.96;
        }
        const termQ =
          mode === "tdmpc2"
            ? qWeight * disc * globalQValue(px, py, TD_GOAL.x, TD_GOAL.y) * 5.2
            : 0;
        const total = rAcc + termQ - (hit ? 0.5 : 0);
        fan.push(pts);
        if (total > bestScore) {
          bestScore = total;
          bestDir = [Math.cos(ang), Math.sin(ang)];
          bestRew = rAcc;
          bestQ = termQ;
        }
      }

      traj.push({ x: rx, y: ry, fan, rewardSum: bestRew, termQ: bestQ });
      const nx = clamp(rx + bestDir[0] * 11, 48, 412);
      const ny = clamp(ry + bestDir[1] * 11, 108, 374);
      if (!pointHitsUWall(nx, ny)) {
        rx = nx;
        ry = ny;
      }
      if (Math.hypot(TD_GOAL.x - rx, TD_GOAL.y - ry) < 14) {
        // Stay at goal
        for (let rest = t + 1; rest < 48; rest++) {
          traj.push({ x: rx, y: ry, fan, rewardSum: 0, termQ: 0 });
        }
        break;
      }
    }
    return traj;
  }, [mode, horizonH, qWeight]);

  useRafLoop(
    (dt) => {
      const next = acc + dt * 10;
      if (next >= 1) {
        const inc = Math.floor(next);
        setAcc(next - inc);
        setStepIdx((s) => (s + inc) % sim.length);
      } else {
        setAcc(next);
      }
    },
    { playing: playing && inView && !reduced },
  );

  const k = Math.min(sim.length - 1, reduced ? sim.length - 1 : stepIdx);
  const cur = sim[k];
  const escaped = Math.hypot(goal.x - sim[sim.length - 1].x, goal.y - sim[sim.length - 1].y) < 28;

  return (
    <Stage
      innerRef={ref}
      title="Fig 6.5 · Out of the dead end"
      ariaLabel="A robot in a dead end, planning with and without an estimate of the far future"
      controls={
        <>
          <Tabs
            value={mode}
            onChange={setMode}
            options={[
              { id: "tdmpc2", label: "Planning with a critic" },
              { id: "no_q", label: "Planning alone" },
            ]}
          />
          <Slider
            label="Look-ahead H"
            min={2}
            max={9}
            step={1}
            value={horizonH}
            onChange={setHorizonH}
            fmt={(v) => `${v} steps`}
          />
          <Slider
            label="Weight of the critic"
            min={0.2}
            max={1.8}
            step={0.2}
            value={qWeight}
            onChange={setQWeight}
            fmt={(v) => v.toFixed(1)}
          />
          <Transport
            playing={playing}
            onPlay={toggle}
            onStep={() => setStepIdx((s) => (s + 2) % sim.length)}
            onReset={() => setStepIdx(0)}
          />
        </>
      }
    >
      <Readout
        rows={[
          { label: "planner", value: mode === "tdmpc2" ? "with critic" : "alone", color: mode === "tdmpc2" ? R.signal : R.error },
          { label: "result", value: escaped ? "reaches the goal" : "stuck", color: escaped ? R.goal : R.error },
          { label: "look-ahead", value: `${horizonH} steps`, color: R.ink },
        ]}
      />
      <Legend
        items={[
          { color: R.signal, label: "path of the robot" },
          { color: R.plan, label: "imagined next steps" },
          { color: R.goal, label: "goal, critic's estimate" },
        ]}
      />

      {/* Left U-Trap Maze */}
      <rect x={34} y={92} width={394} height={298} rx={2} fill={R.card} stroke={R.line} />
      <text x={48} y={112} fontFamily={MONO} fontSize={11.5} fill={R.ink}>
        A wall in the shape of a U, seen from above
      </text>

      {/* U-wall obstacles */}
      <rect x={248} y={163} width={20} height={154} rx={2} fill={R.world} />
      <rect x={164} y={163} width={104} height={20} rx={2} fill={R.world} />
      <rect x={164} y={297} width={104} height={20} rx={2} fill={R.world} />

      {/* H-step MPPI candidate fan */}
      {cur.fan.map((pts, j) => (
        <polyline
          key={j}
          points={pts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ")}
          fill="none"
          stroke={R.plan}
          strokeWidth={1.3}
          opacity={0.45}
        />
      ))}

      {/* Executed trajectory */}
      <polyline
        points={sim
          .slice(0, k + 1)
          .map((s) => `${s.x.toFixed(1)},${s.y.toFixed(1)}`)
          .join(" ")}
        fill="none"
        stroke={mode === "tdmpc2" ? R.signal : R.error}
        strokeWidth={3}
      />

      <circle cx={goal.x} cy={goal.y} r={10} fill={R.goal} />
      <text x={goal.x} y={goal.y + 24} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.goal}>
        goal
      </text>
      <circle cx={cur.x} cy={cur.y} r={8} fill={mode === "tdmpc2" ? R.signal : R.error} stroke="#fff" strokeWidth={2} />

      {/* Right Horizon Value Decomposition */}
      <rect x={444} y={92} width={248} height={298} rx={2} fill={R.card} stroke={R.line} />
      <text x={458} y={112} fontFamily={MONO} fontSize={11.5} fill={R.ink}>
        What counts at step {k}
      </text>
      <text x={458} y={144} fontFamily={MONO} fontSize={11} fill={R.ink}>
        Rewards within the look-ahead: {cur.rewardSum.toFixed(2)}
      </text>
      <rect x={458} y={154} width={216} height={16} rx={2} fill="#fff" stroke={R.line} />
      <rect
        x={458}
        y={154}
        width={clamp(Math.abs(cur.rewardSum) * 28, 4, 214)}
        height={16}
        rx={2}
        fill={R.plan}
      />

      <text x={458} y={202} fontFamily={MONO} fontSize={11} fill={R.goal}>
        Critic's estimate beyond it: {cur.termQ.toFixed(2)}
      </text>
      <rect x={458} y={212} width={216} height={16} rx={2} fill="#fff" stroke={R.line} />
      <rect
        x={458}
        y={212}
        width={clamp(Math.abs(cur.termQ) * 18, 2, 214)}
        height={16}
        rx={2}
        fill={R.goal}
      />

      <text x={458} y={266} fontFamily={MONO} fontSize={11} fill={R.ink}>
        What happens
      </text>
      <text x={458} y={288} fontFamily={MONO} fontSize={11} fill={R.world}>
        {mode === "tdmpc2"
          ? "The look-ahead is short,"
          : "The look-ahead ends at the wall,"}
      </text>
      <text x={458} y={308} fontFamily={MONO} fontSize={11} fill={R.world}>
        {mode === "tdmpc2"
          ? "but the critic knows the way,"
          : "and going back costs reward,"}
      </text>
      <text x={458} y={328} fontFamily={MONO} fontSize={11} fill={mode === "tdmpc2" ? R.goal : R.error}>
        {mode === "tdmpc2"
          ? "so the robot turns back first."
          : "so the robot stays inside."}
      </text>
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 6.4 · Fifteen steps in a dream
// ---------------------------------------------------------------------------
type ScaleView = "symlog" | "linear";

const symlog = (x: number) => Math.sign(x) * Math.log(Math.abs(x) + 1);

export function Rrl6_4() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [scaleMode, setScaleMode] = useState<ScaleView>("symlog");
  const [scaleExp, setScaleExp] = useState(2); // 10^-2 .. 10^4
  const [lam, setLam] = useState(0.95);
  const [playing, toggle] = useReducer((p) => !p, true);
  const [activeTau, setActiveTau] = useState(7);
  const [acc, setAcc] = useState(0);

  useRafLoop(
    (dt) => {
      const next = acc + dt * 5;
      if (next >= 1) {
        const inc = Math.floor(next);
        setAcc(next - inc);
        setActiveTau((s) => (s + inc) % 15);
      } else {
        setAcc(next);
      }
    },
    { playing: playing && inView && !reduced },
  );

  const curTau = reduced ? 7 : activeTau;
  const rewardScale = Math.pow(10, scaleExp);

  // 15-step imagined trajectory & TD(lambda) targets
  const imag = useMemo(() => {
    const rng = mulberry32(6402);
    const rawR = Array.from({ length: 15 }, (_, t) => (0.25 + 0.75 * (t / 14) + rng() * 0.2) * rewardScale);
    const vLam = new Array(15).fill(0);
    vLam[14] = rawR[14];
    for (let t = 13; t >= 0; t--) {
      const vBoot = rawR[t] * (15 - t) * 0.65;
      vLam[t] = rawR[t] + 0.99 * ((1 - lam) * vBoot + lam * vLam[t + 1]);
    }
    return { rawR, vLam };
  }, [rewardScale, lam]);

  const targetVal = imag.vLam[curTau];
  const squashedTarget = scaleMode === "symlog" ? symlog(targetVal) : targetVal;
  // Slope of the squared error if the critic's estimate is 20% too low
  const gradRaw = Math.abs(0.2 * targetVal);
  const gradSym = Math.abs(symlog(targetVal) - symlog(0.8 * targetVal));
  const gradMag = scaleMode === "symlog" ? gradSym : gradRaw;
  const gradNote = (g: number) => `${g >= 100 ? g.toExponential(1) : g.toPrecision(2)}${g > 10 ? ", too large" : g < 0.02 ? ", small" : ""}`;
  const gradBar = (g: number) => clamp(((Math.log10(g) + 3) / 8) * 274, 4, 274);

  // Bottom-left scaling curve (x: 34..364, y: 222..390)
  const sx = (xVal: number) => 56 + ((xVal + 4) / 8) * 286; // log-like axis or linear slice
  const sy = (yNorm: number) => 310 - clamp(yNorm, -1, 1) * 62;

  const curvePts = useMemo(() => {
    const pts: string[] = [];
    for (let i = 0; i <= 40; i++) {
      const u = -4 + (i / 40) * 8;
      const xRaw = Math.sign(u) * (Math.pow(10, Math.abs(u)) - 1);
      const yOut = scaleMode === "symlog" ? symlog(xRaw) / symlog(10000) : clamp(xRaw / 10000, -1, 1);
      pts.push(`${sx(u).toFixed(1)},${sy(yOut).toFixed(1)}`);
    }
    return pts.join(" ");
  }, [scaleMode]);

  return (
    <Stage
      innerRef={ref}
      title="Fig 6.4 · Fifteen steps in a dream"
      ariaLabel="Fifteen imagined steps of a compact world model, with predicted states and rewards"
      controls={
        <>
          <Tabs
            value={scaleMode}
            onChange={setScaleMode}
            options={[
              { id: "symlog", label: "Compressed (symlog)" },
              { id: "linear", label: "Uncompressed" },
            ]}
          />
          <Slider
            label="Size of rewards"
            min={-2}
            max={4}
            step={1}
            value={scaleExp}
            onChange={setScaleExp}
            fmt={(v) => `10^${v}`}
          />
          <Slider
            label="Mixing λ"
            min={0.5}
            max={0.99}
            step={0.05}
            value={lam}
            onChange={setLam}
            fmt={(v) => v.toFixed(2)}
          />
          <Transport
            playing={playing}
            onPlay={toggle}
            onStep={() => setActiveTau((s) => (s + 1) % 15)}
            onReset={() => setActiveTau(0)}
          />
        </>
      }
    >
      <Readout
        rows={[
          { label: "imagined step", value: `${curTau} of 14`, color: R.signal },
          { label: "value", value: targetVal.toExponential(1), color: R.plan },
          { label: "what critic learns", value: scaleMode === "symlog" ? squashedTarget.toFixed(2) : targetVal.toExponential(1), color: scaleMode === "symlog" ? R.goal : R.error },
        ]}
      />
      <Legend
        items={[
          { color: R.signal, label: "imagined states" },
          { color: R.goal, label: "values, passed back" },
        ]}
      />

      {/* Top RSSM 15-step Imagination Unroll */}
      <rect x={34} y={92} width={658} height={118} rx={2} fill={R.card} stroke={R.line} />
      <text x={48} y={110} fontFamily={MONO} fontSize={11.5} fill={R.ink}>
        Imagined states z0 to z14
      </text>
      {Array.from({ length: 15 }, (_, t) => {
        const bx = 54 + t * 42;
        const active = t === curTau;
        return (
          <g key={t}>
            {t < 14 && (
              <line x1={bx + 26} y1={144} x2={bx + 42} y2={144} stroke={R.signal} strokeWidth={2} />
            )}
            <rect
              x={bx}
              y={128}
              width={26}
              height={32}
              rx={2}
              fill={active ? R.signal : t < curTau ? R.fillBlue : "#fff"}
              stroke={active ? R.ink : R.signal}
              strokeWidth={active ? 2 : 1.4}
            />
            <text
              x={bx + 13}
              y={148}
              textAnchor="middle"
              fontFamily={MONO}
              fontSize={11}
              fill={active ? "#fff" : R.ink}
            >
              z{t}
            </text>
            {/* Backward lambda-return flow arrow */}
            {t > 0 && (
              <line x1={bx + 4} y1={182} x2={bx - 16} y2={182} stroke={R.goal} strokeWidth={1.6} />
            )}
            <circle cx={bx + 13} cy={182} r={3.5} fill={R.goal} />
          </g>
        );
      })}
      <text x={48} y={200} fontFamily={MONO} fontSize={11} fill={R.goal}>
        The values are computed from the last step back to the first.
      </text>

      {/* Bottom-left Symlog vs Linear curve */}
      <rect x={34} y={222} width={332} height={168} rx={2} fill={R.card} stroke={R.line} />
      <text x={48} y={240} fontFamily={MONO} fontSize={11.5} fill={R.ink}>
        {scaleMode === "symlog" ? "symlog(x) = sign(x)·ln(|x|+1)" : "Without compression"}
      </text>
      <line x1={52} y1={310} x2={346} y2={310} stroke={R.line} />
      <line x1={199} y1={248} x2={199} y2={372} stroke={R.line} />
      <polyline
        points={curvePts}
        fill="none"
        stroke={scaleMode === "symlog" ? R.goal : R.error}
        strokeWidth={2.5}
      />
      <text x={199} y={382} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.world}>
        Input from −10⁴ to +10⁴ (logarithmic)
      </text>

      {/* Bottom-right: gradient with and without compression, bars from 0.001 to 100,000 */}
      <rect x={382} y={222} width={310} height={168} rx={2} fill={R.card} stroke={R.line} />
      <text x={396} y={240} fontFamily={MONO} fontSize={11.5} fill={R.ink}>
        Correction if the critic is 20% too low
      </text>
      {[
        { name: "with compression", g: gradSym, y: 272, on: scaleMode === "symlog", color: R.goal },
        { name: "without compression", g: gradRaw, y: 322, on: scaleMode !== "symlog", color: R.error },
      ].map((b) => (
        <g key={b.name}>
          <text x={396} y={b.y} fontFamily={MONO} fontSize={11} fontWeight={b.on ? 700 : 400} fill={b.color}>
            {b.name}: {gradNote(b.g)}
          </text>
          <rect x={396} y={b.y + 8} width={274} height={12} rx={2} fill="#fff" stroke={R.line} />
          <rect x={396} y={b.y + 8} width={gradBar(b.g)} height={12} rx={2} fill={b.color} opacity={b.on ? 1 : 0.4} />
        </g>
      ))}
      <text x={396} y={372} fontFamily={MONO} fontSize={11} fill={R.world}>
        Bars from 0.001 to 100,000 (logarithmic)
      </text>
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 6.3 · Too good to be true
// ---------------------------------------------------------------------------
function evalMopoLandscape(a: number, beta: number, oodGap: number) {
  const trueR = 1.35 * Math.exp(-Math.pow((a - 0.22) / 0.48, 2)) - 0.18 * a * a;
  const dataDensity =
    Math.exp(-Math.pow((a - 0.1) / 0.42, 2)) * (1 - oodGap * 0.25);
  const u = clamp((1 - dataDensity) * 1.45, 0.02, 1.45);
  const hallucination = 2.65 * Math.exp(-Math.pow((a - 1.32) / 0.28, 2)) * (0.45 + oodGap * 0.75);
  const modelR = trueR * dataDensity + (1 - dataDensity) * (hallucination - 0.2);
  const mopoR = modelR - beta * u;
  return { trueR, modelR, mopoR, u, dataDensity };
}

export function Rrl6_5() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [beta, setBeta] = useState(1.1);
  const [oodGap, setOodGap] = useState(0.55);
  const [playing, toggle] = useReducer((p) => !p, true);
  const [optStep, setOptStep] = useState(50);
  const [acc, setAcc] = useState(0);

  // The policy tries actions from left to right and keeps the one with the highest cautious reward
  const optTrace = useMemo(() => {
    const pts: number[] = [];
    let best = -0.5;
    for (let i = 0; i <= 44; i++) {
      const a = -0.5 + i * 0.05;
      if (evalMopoLandscape(a, beta, oodGap).mopoR > evalMopoLandscape(best, beta, oodGap).mopoR) best = a;
      pts.push(best);
    }
    for (let i = 0; i < 24; i++) pts.push(best); // hold the final choice
    return pts;
  }, [beta, oodGap]);

  useRafLoop(
    (dt) => {
      const next = acc + dt * 8;
      if (next >= 1) {
        const inc = Math.floor(next);
        setAcc(next - inc);
        setOptStep((s) => (s + inc) % optTrace.length);
      } else {
        setAcc(next);
      }
    },
    { playing: playing && inView && !reduced },
  );

  const k = Math.min(optTrace.length - 1, reduced ? optTrace.length - 1 : optStep);
  const aCur = optTrace[k];
  const vals = evalMopoLandscape(aCur, beta, oodGap);

  // Plot geometry (x: 42..452, y: 98..388)
  const px = (a: number) => 52 + ((a + 0.6) / 2.4) * 388;
  const py = (v: number) => 274 - clamp(v, -1.2, 2.4) * 58;

  const samples = useMemo(() => {
    const arr: { a: number; trueR: number; modelR: number; mopoR: number; u: number }[] = [];
    for (let i = 0; i <= 60; i++) {
      const a = -0.6 + (i / 60) * 2.4;
      const e = evalMopoLandscape(a, beta, oodGap);
      arr.push({ a, ...e });
    }
    return arr;
  }, [beta, oodGap]);

  const inDelusion = aCur > 0.85;

  return (
    <Stage
      innerRef={ref}
      title="Fig 6.3 · Too good to be true"
      ariaLabel="A learned model promises too much where there is no data, and a penalty for uncertainty removes the false promise"
      controls={
        <>
          <Slider
            label="Caution β"
            min={0}
            max={2.4}
            step={0.1}
            value={beta}
            onChange={setBeta}
            fmt={(v) => v.toFixed(1)}
          />
          <Slider
            label="Size of false peak"
            min={0.1}
            max={1.0}
            step={0.1}
            value={oodGap}
            onChange={setOodGap}
            fmt={(v) => v.toFixed(1)}
          />
          <Transport
            playing={playing}
            onPlay={toggle}
            onStep={() => setOptStep((s) => (s + 2) % optTrace.length)}
            onReset={() => setOptStep(0)}
          />
        </>
      }
    >
      <Readout
        rows={[
          { label: "best action so far", value: aCur.toFixed(2), color: inDelusion ? R.error : R.signal },
          { label: "true reward", value: vals.trueR.toFixed(2), color: vals.trueR > 0.8 ? R.goal : R.error },
          { label: "cautious reward", value: vals.mopoR.toFixed(2), color: R.signal },
        ]}
      />
      <Legend
        items={[
          { color: R.goal, label: "true reward" },
          { color: R.error, label: "what the model believes", dash: true },
          { color: R.signal, label: "belief minus caution" },
        ]}
      />

      {/* Landscape chart */}
      <rect x={34} y={92} width={422} height={298} rx={2} fill={R.card} stroke={R.line} />
      <text x={48} y={112} fontFamily={MONO} fontSize={11.5} fill={R.ink}>
        Reward for each action a
      </text>
      <line x1={48} y1={274} x2={444} y2={274} stroke={R.line} />

      {/* Replay buffer tick marks along bottom */}
      {[-0.25, -0.14, -0.05, 0.04, 0.12, 0.21, 0.29, 0.38, 0.46].map((da, idx) => (
        <line key={idx} x1={px(da)} y1={352} x2={px(da)} y2={366} stroke={R.goal} strokeWidth={2.5} />
      ))}
      <text x={px(0.1)} y={379} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.goal}>
                real data
      </text>
      <text x={px(1.32)} y={379} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.error}>
        no data here
      </text>

      {/* True return */}
      <polyline
        points={samples.map((s) => `${px(s.a).toFixed(1)},${py(s.trueR).toFixed(1)}`).join(" ")}
        fill="none"
        stroke={R.goal}
        strokeWidth={2.5}
      />
      {/* Optimistic unpenalized model */}
      <polyline
        points={samples.map((s) => `${px(s.a).toFixed(1)},${py(s.modelR).toFixed(1)}`).join(" ")}
        fill="none"
        stroke={R.error}
        strokeWidth={2.2}
        strokeDasharray="4 3"
      />
      {/* MOPO penalized objective */}
      <polyline
        points={samples.map((s) => `${px(s.a).toFixed(1)},${py(s.mopoR).toFixed(1)}`).join(" ")}
        fill="none"
        stroke={R.signal}
        strokeWidth={3}
      />

      {/* Current optimizer particle */}
      <circle
        cx={px(aCur)}
        cy={py(vals.mopoR)}
        r={7.5}
        fill={inDelusion ? R.error : R.signal}
        stroke="#fff"
        strokeWidth={2}
      />

      {/* Right Diagnostic Readout Card */}
      <rect x={470} y={92} width={222} height={298} rx={2} fill={R.card} stroke={R.line} />
      <text x={484} y={114} fontFamily={MONO} fontSize={11.5} fill={R.ink}>
        At a = {aCur.toFixed(2)}
      </text>
      <text x={484} y={150} fontFamily={MONO} fontSize={11} fill={R.error}>
        model believes: {vals.modelR.toFixed(2)}
      </text>
      <text x={484} y={178} fontFamily={MONO} fontSize={11} fill={R.ink}>
        minus caution: {(-beta * vals.u).toFixed(2)}
      </text>
      <text x={484} y={206} fontFamily={MONO} fontSize={11} fill={R.signal}>
        cautious reward: {vals.mopoR.toFixed(2)}
      </text>
      <text x={484} y={234} fontFamily={MONO} fontSize={11} fill={R.goal}>
        true reward: {vals.trueR.toFixed(2)}
      </text>

      <rect
        x={484}
        y={260}
        width={194}
        height={88}
        rx={2}
        fill={inDelusion ? R.fillRed : R.fillGreen}
        stroke={inDelusion ? R.error : R.goal}
      />
      <text x={496} y={284} fontFamily={MONO} fontSize={11.5} fill={inDelusion ? R.error : R.goal} fontWeight={600}>
        {inDelusion ? "A false peak" : "Close to real data"}
      </text>
      <text x={496} y={306} fontFamily={MONO} fontSize={11} fill={R.ink}>
        {inDelusion
          ? "The model promises a"
          : "Here the model has seen"}
      </text>
      <text x={496} y={324} fontFamily={MONO} fontSize={11} fill={R.ink}>
        {inDelusion ? "reward that is not there." : "examples."}
      </text>
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 6.6 · Time to think, time to practise
// ---------------------------------------------------------------------------
type HardwareTarget = "orin" | "gpu" | "cpu";

export function Rrl6_6() {
  const { ref } = useStageVisibility();
  const [hw, setHw] = useState<HardwareTarget>("orin");
  const [mppiIters, setMppiIters] = useState(6);
  const [dof, setDof] = useState(12);

  const hwMul = hw === "gpu" ? 0.42 : hw === "orin" ? 1.0 : 2.8;
  const dofMul = 0.7 + (dof / 12) * 0.3;

  const algos = useMemo(() => {
    const tdMs = (1.6 + mppiIters * 0.78) * hwMul * dofMul;
    const petsMs = (3.5 + mppiIters * 2.4) * hwMul * dofMul;
    const dreamerMs = 3.2 * hwMul * (0.85 + dof * 0.015);
    const mbpoMs = 0.85 * hwMul;
    const sacMs = 0.75 * hwMul;
    return [
      { name: "SAC, no model", ms: sacMs, hrs: 48, col: R.world },
      { name: "MBPO", ms: mbpoMs, hrs: 6.5, col: R.plan },
      { name: "PETS", ms: petsMs, hrs: 2.2, col: R.error },
      { name: "DreamerV3", ms: dreamerMs, hrs: 1.4, col: R.goal },
      { name: "TD-MPC2", ms: tdMs, hrs: 1.1, col: R.signal },
    ];
  }, [hwMul, dofMul, mppiIters, dof]);

  const tdAlgo = algos[4];
  const drAlgo = algos[3];

  // Scatter coords (x: 48..410 latency 0..30 ms, y: 108..364 log10 hours 0.5..60 hrs)
  const lx = (ms: number) => 58 + (clamp(ms, 0, 28) / 28) * 342;
  const hy = (hrs: number) => 358 - (Math.log10(clamp(hrs, 0.6, 65)) / Math.log10(65)) * 228;

  const budget20 = lx(20);
  const budget5 = lx(5);

  return (
    <Stage
      innerRef={ref}
      title="Fig 6.6 · Time to think, time to practise"
      ariaLabel="Computing time per action and hours of practice for five methods"
      controls={
        <>
          <Tabs
            value={hw}
            onChange={setHw}
            options={[
              { id: "orin", label: "Small robot computer" },
              { id: "gpu", label: "Strong graphics card" },
              { id: "cpu", label: "Processor only" },
            ]}
          />
          <Slider
            label="Planning rounds"
            min={2}
            max={12}
            step={1}
            value={mppiIters}
            onChange={setMppiIters}
          />
          <Slider
            label="Joints"
            min={6}
            max={24}
            step={2}
            value={dof}
            onChange={setDof}
            fmt={(v) => `${v}`}
          />
          <Btn onClick={() => { setHw("orin"); setMppiIters(6); setDof(12); }}>
            Reset
          </Btn>
        </>
      }
    >
      <Readout
        rows={[
          { label: "time limit", value: "20.0 ms", color: R.error },
          { label: "TD-MPC2 needs", value: `${tdAlgo.ms.toFixed(1)} ms`, color: tdAlgo.ms <= 20 ? R.signal : R.error },
          { label: "DreamerV3 needs", value: `${drAlgo.ms.toFixed(1)} ms`, color: drAlgo.ms <= 20 ? R.goal : R.error },
        ]}
      />
      <Legend
        items={[
          { color: R.signal, label: "TD-MPC2" },
          { color: R.goal, label: "DreamerV3" },
          { color: R.error, label: "limit of 20 ms (50 Hz)", dash: true },
        ]}
      />

      {/* Left Pareto Scatter */}
      <rect x={34} y={92} width={382} height={298} rx={2} fill={R.card} stroke={R.line} />
      <text x={48} y={112} fontFamily={MONO} fontSize={11.5} fill={R.ink}>
        Hours on the robot (up, logarithmic)
      </text>

      {/* 5 ms and 20 ms budget lines */}
      <line x1={budget5} y1={122} x2={budget5} y2={364} stroke={R.goal} strokeDasharray="3 3" />
      <text x={budget5 + 4} y={136} fontFamily={MONO} fontSize={11} fill={R.goal}>
        5 ms, 200 Hz
      </text>
      <line x1={budget20} y1={122} x2={budget20} y2={364} stroke={R.error} strokeWidth={2} strokeDasharray="5 3" />
      <text x={budget20 - 4} y={136} textAnchor="end" fontFamily={MONO} fontSize={11} fill={R.error}>
        20 ms, 50 Hz
      </text>

      {algos.map((a) => {
        const cx = lx(a.ms);
        const cy = hy(a.hrs);
        const over = a.ms > 20;
        return (
          <g key={a.name}>
            <circle cx={cx} cy={cy} r={8.5} fill={a.col} stroke={over ? R.error : "#fff"} strokeWidth={2} />
            <text
              x={cx > 280 ? cx - 12 : cx + 12}
              y={cy + 4}
              textAnchor={cx > 280 ? "end" : "start"}
              fontFamily={MONO}
              fontSize={11}
              fill={R.ink}
              stroke={R.card}
              strokeWidth={4}
              paintOrder="stroke"
            >
              {a.name.split(",")[0]}, {a.hrs} h
            </text>
          </g>
        );
      })}
      <text x={225} y={379} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.world}>
        Computing time per command, 0 to 28 ms
      </text>

      {/* Right Tick Budget Breakdown */}
      <rect x={432} y={92} width={260} height={298} rx={2} fill={R.card} stroke={R.line} />
      <text x={446} y={112} fontFamily={MONO} fontSize={11.5} fill={R.ink}>
        Computing time per command
      </text>
      {algos.map((a, idx) => {
        const by = 138 + idx * 46;
        const bw = clamp((a.ms / 24) * 212, 4, 224);
        const over = a.ms > 20;
        return (
          <g key={a.name}>
            <text x={446} y={by} fontFamily={MONO} fontSize={11} fill={R.ink}>
              {a.name}: {a.ms.toFixed(1)} ms
            </text>
            <rect x={446} y={by + 7} width={224} height={15} rx={2} fill="#fff" stroke={R.line} />
            <rect x={446} y={by + 7} width={bw} height={15} rx={2} fill={over ? R.error : a.col} />
            {/* 20ms tick line */}
            <line x1={446 + (20 / 24) * 212} y1={by + 5} x2={446 + (20 / 24) * 212} y2={by + 24} stroke={R.error} strokeWidth={1.5} />
          </g>
        );
      })}
      <text x={446} y={376} fontFamily={MONO} fontSize={11} fill={R.world}>
        Red mark: limit of 20 ms
      </text>
    </Stage>
  );
}
