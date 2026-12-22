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
} from "../kit";

// ===========================================================================
// Chapter 11 · Practice for large policies
// Six interactive figures, numbered in the order of the chapter.
// ===========================================================================

function sampleNormal(rng: () => number): number {
  const u1 = Math.max(rng(), 1e-6);
  const u2 = rng();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

function drawTBlock(
  cx: number,
  cy: number,
  angleRad: number,
  fill: string,
  stroke: string,
  opacity = 1,
  dashed = false,
) {
  const deg = (angleRad * 180) / Math.PI;
  return (
    <g
      transform={`translate(${cx} ${cy}) rotate(${deg})`}
      opacity={opacity}
    >
      {/* Horizontal crossbar */}
      <rect
        x={-22}
        y={-14}
        width={44}
        height={13}
        rx={2}
        fill={fill}
        stroke={stroke}
        strokeWidth={1.8}
        strokeDasharray={dashed ? "4 3" : undefined}
      />
      {/* Vertical stem */}
      <rect
        x={-7}
        y={-1}
        width={14}
        height={24}
        rx={2}
        fill={fill}
        stroke={stroke}
        strokeWidth={1.8}
        strokeDasharray={dashed ? "4 3" : undefined}
      />
    </g>
  );
}

// ---------------------------------------------------------------------------
// Fig 11.1 · Left, right, or straight into the obstacle
// ---------------------------------------------------------------------------
type PolicyFamily = "gaussian" | "diff_bc" | "diff_rl" | "all";

export function Rrl11_1() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [policyMode, setPolicyMode] = useState<PolicyFamily>("all");
  const [obsX, setObsX] = useState(245); // starts 20 units to the right of the middle
  const [beta, setBeta] = useState(2.2); // RL advantage sharpening
  const [playing, toggle] = useReducer((p) => !p, true);
  const [phase, setPhase] = useState(0.72);
  const [draggingObs, setDraggingObs] = useState(false);

  useRafLoop(
    (dt) => setPhase((p) => (p + dt * 0.38) % 1),
    { playing: playing && inView && !reduced },
  );

  const t = reduced ? 0.88 : phase;
  const start = { x: 225, y: 360 };
  const goal = { x: 225, y: 88 };
  const obs = { x: obsX, y: 224, r: 30 };

  // Left and right corridor clearance biases optimal split probability
  const leftClear = clamp((obs.x - 70) / 155, 0.2, 1.5);
  const rightClear = clamp((380 - obs.x) / 155, 0.2, 1.5);
  const pLeft = leftClear / (leftClear + rightClear);

  // Compute simulated 16-trial rollouts per family
  const sim = useMemo(() => {
    const rng = mulberry32(1101 + Math.round(obsX) + Math.round(beta * 10));
    const buildBranchPath = (side: -1 | 1, jitter: number, spread: number) => {
      const pts: [number, number][] = [];
      // The curve passes the obstacle at half of the distance between start and control point
      const apexX = 2 * (obs.x + side * (obs.r + spread)) - (start.x + goal.x) / 2;
      for (let i = 0; i <= 24; i++) {
        const u = i / 24;
        const x =
          (1 - u) * (1 - u) * start.x +
          2 * (1 - u) * u * (apexX + jitter * 18) +
          u * u * (goal.x + jitter * 6);
        const y =
          (1 - u) * (1 - u) * start.y +
          2 * (1 - u) * u * obs.y +
          u * u * goal.y;
        pts.push([x, y]);
      }
      return pts;
    };

    const hitObstacle = (pts: [number, number][]) =>
      pts.some(([px, py]) => Math.hypot(px - obs.x, py - obs.y) < obs.r + 12);

    const gaussPaths: { pts: [number, number][]; crash: boolean }[] = [];
    const bcPaths: { pts: [number, number][]; crash: boolean }[] = [];
    const rlPaths: { pts: [number, number][]; crash: boolean }[] = [];

    for (let i = 0; i < 12; i++) {
      // Unimodal Gaussian averages left (-1) and right (+1) -> straight up into obstacle!
      const meanOffset = (1 - pLeft) * 42 - pLeft * 42;
      const gJitter = sampleNormal(rng) * (0.55 / Math.sqrt(Math.max(beta, 0.5)));
      const gPts: [number, number][] = [];
      for (let s = 0; s <= 24; s++) {
        const u = s / 24;
        const x = lerp(start.x, goal.x, u) + Math.sin(u * Math.PI) * (meanOffset + gJitter * 26);
        const y = lerp(start.y, goal.y, u);
        gPts.push([x, y]);
      }
      gaussPaths.push({ pts: gPts, crash: hitObstacle(gPts) });

      // Diffusion BC: multimodal, broader dispersion (occasional boundary grazing)
      const bcSide: -1 | 1 = rng() < pLeft ? -1 : 1;
      const bcJ = sampleNormal(rng) * 0.72;
      const bPts = buildBranchPath(bcSide, bcJ, 21);
      bcPaths.push({ pts: bPts, crash: hitObstacle(bPts) });

      // Diffusion/Flow RL: sharpens high-advantage corridors away from obstacle
      const rlSide: -1 | 1 = rng() < (pLeft > 0.5 ? clamp(pLeft + 0.14 * (beta - 1), 0.1, 0.95) : clamp(pLeft - 0.14 * (beta - 1), 0.05, 0.9)) ? -1 : 1;
      const rlJ = sampleNormal(rng) * (0.36 / Math.sqrt(beta));
      const rPts = buildBranchPath(rlSide, rlJ, 30);
      rlPaths.push({ pts: rPts, crash: hitObstacle(rPts) });
    }

    const rate = (arr: { crash: boolean }[]) =>
      Math.round((arr.filter((x) => !x.crash).length / arr.length) * 100);

    return {
      gaussPaths,
      bcPaths,
      rlPaths,
      gaussSucc: rate(gaussPaths),
      bcSucc: rate(bcPaths),
      rlSucc: rate(rlPaths),
    };
  }, [obsX, beta, pLeft, obs.x, obs.y, obs.r, start.x, start.y, goal.x, goal.y]);

  const samplePathAt = (pts: [number, number][], u: number) => {
    const idx = clamp(Math.floor(u * (pts.length - 1)), 0, pts.length - 2);
    const frac = u * (pts.length - 1) - idx;
    return [lerp(pts[idx][0], pts[idx + 1][0], frac), lerp(pts[idx][1], pts[idx + 1][1], frac)] as const;
  };

  // Marginal action-x density p(a_x | s) on right subplot (x: 455..695, baseY: 365)
  const densityCurves = useMemo(() => {
    const xs: number[] = [];
    for (let i = 0; i <= 80; i++) xs.push(-1.5 + (3 * i) / 80);
    const gaussStd = clamp(0.45 / Math.sqrt(beta), 0.16, 0.65);
    const gaussMean = (1 - 2 * pLeft) * 0.42;
    const gVals = xs.map(
      (x) => Math.exp(-0.5 * Math.pow((x - gaussMean) / gaussStd, 2)) / (gaussStd * 2.5),
    );
    const bcStd = 0.28;
    const bVals = xs.map(
      (x) =>
        pLeft * Math.exp(-0.5 * Math.pow((x + 0.82) / bcStd, 2)) +
        (1 - pLeft) * Math.exp(-0.5 * Math.pow((x - 0.82) / bcStd, 2)),
    );
    const rlStd = clamp(0.24 / Math.sqrt(beta), 0.09, 0.28);
    const wL = pLeft > 0.5 ? clamp(pLeft + 0.15 * (beta - 1), 0.1, 0.96) : clamp(pLeft - 0.15 * (beta - 1), 0.04, 0.9);
    const rVals = xs.map(
      (x) =>
        0.92 *
        (wL * Math.exp(-0.5 * Math.pow((x + 0.92) / rlStd, 2)) +
          (1 - wL) * Math.exp(-0.5 * Math.pow((x - 0.92) / rlStd, 2))),
    );
    const toPath = (vals: number[], maxH: number) =>
      vals
        .map((v, i) => {
          const px = 460 + (i / 80) * 230;
          const py = 356 - clamp(v * 0.72, 0, 1.05) * maxH;
          return `${i === 0 ? "M" : "L"}${px.toFixed(1)},${py.toFixed(1)}`;
        })
        .join(" ");
    return {
      gaussPath: toPath(gVals, 125),
      bcPath: toPath(bVals, 125),
      rlPath: toPath(rVals, 125),
    };
  }, [beta, pLeft]);

  const showG = policyMode === "gaussian" || policyMode === "all";
  const showBC = policyMode === "diff_bc" || policyMode === "all";
  const showRL = policyMode === "diff_rl" || policyMode === "all";

  const gBlock = samplePathAt(sim.gaussPaths[0].pts, t);
  const rlBlock = samplePathAt(sim.rlPaths[0].pts, t);

  return (
    <Stage
      innerRef={ref}
      title="Fig 11.1 · Left, right, or straight into the obstacle"
      ariaLabel="A block is pushed around an obstacle by three policies, and a curve shows how often each direction is chosen"
      svgProps={{
        onPointerMove: (e) => {
          if (!draggingObs) return;
          const [sx] = svgPoint(e);
          setObsX(clamp(sx, 115, 335));
        },
        onPointerUp: () => setDraggingObs(false),
        onPointerLeave: () => setDraggingObs(false),
      }}
      controls={
        <>
          <Tabs
            options={[
              { id: "all", label: "All" },
              { id: "gaussian", label: "One bell curve" },
              { id: "diff_bc", label: "Imitation" },
              { id: "diff_rl", label: "After practice" },
            ]}
            value={policyMode}
            onChange={setPolicyMode}
          />
          <Slider
            label="Obstacle"
            min={115}
            max={335}
            step={5}
            value={obsX}
            onChange={setObsX}
            fmt={(v) => `${v - 225 >= 0 ? "+" : ""}${v - 225}`}
          />
          <Slider
            label="Practice β"
            min={0.6}
            max={4.0}
            step={0.2}
            value={beta}
            onChange={setBeta}
            fmt={(v) => v.toFixed(1)}
          />
          <Transport
            playing={playing}
            onPlay={toggle}
            onStep={() => setPhase((p) => (p + 0.12) % 1)}
            onReset={() => {
              setObsX(245);
              setBeta(2.2);
              setPhase(0.72);
            }}
          />
        </>
      }
    >
      {/* Left Tabletop Arena */}
      <rect
        x={30}
        y={48}
        width={390}
        height={356}
        rx={2}
        fill={R.card}
        stroke={R.line}
        strokeWidth={1.5}
      />
      <text x={44} y={392} fontFamily={MONO} fontSize={12} fill={R.world}>
        Drag the obstacle to the side.
      </text>

      {/* Target T outline */}
      {drawTBlock(goal.x, goal.y, 0, R.fillGreen, R.goal, 0.9, true)}
      <text x={goal.x + 28} y={goal.y + 4} fontFamily={MONO} fontSize={11.5} fill={R.goal}>
        goal
      </text>

      {/* Trajectories */}
      {showBC &&
        sim.bcPaths.map((tr, i) => (
          <polyline
            key={`bc-${i}`}
            fill="none"
            stroke={R.plan}
            strokeWidth={1.4}
            strokeDasharray="4 3"
            opacity={0.42}
            points={tr.pts.map((p) => p.join(",")).join(" ")}
          />
        ))}
      {showG &&
        sim.gaussPaths.map((tr, i) => (
          <polyline
            key={`g-${i}`}
            fill="none"
            stroke={R.error}
            strokeWidth={1.7}
            opacity={0.52}
            points={tr.pts.map((p) => p.join(",")).join(" ")}
          />
        ))}
      {showRL &&
        sim.rlPaths.map((tr, i) => (
          <polyline
            key={`rl-${i}`}
            fill="none"
            stroke={R.signal}
            strokeWidth={1.9}
            opacity={0.68}
            points={tr.pts.map((p) => p.join(",")).join(" ")}
          />
        ))}

      {/* Draggable Obstacle */}
      <g
        style={{ cursor: "ew-resize" }}
        onPointerDown={(e) => {
          e.stopPropagation();
          setDraggingObs(true);
        }}
      >
        <circle
          cx={obs.x}
          cy={obs.y}
          r={obs.r}
          fill={R.fillRed}
          stroke={R.error}
          strokeWidth={2}
        />
        <text
          x={obs.x}
          y={obs.y + 4}
          textAnchor="middle"
          fontFamily={MONO}
          fontSize={12}
          fontWeight={600}
          fill={R.error}
        >
                    obstacle
        </text>
      </g>

      {/* Animated T-blocks */}
      {showG && drawTBlock(gBlock[0], gBlock[1], (t - 0.5) * 0.35, R.fillRed, R.error, 0.92)}
      {showRL && drawTBlock(rlBlock[0], rlBlock[1], 0, R.fillBlue, R.signal, 0.95)}

      {/* Right Subplot: Action Marginal p(a_x | s) */}
      <rect
        x={442}
        y={184}
        width={260}
        height={220}
        rx={2}
        fill={R.card}
        stroke={R.line}
        strokeWidth={1.5}
      />
      <text x={456} y={206} fontFamily={MONO} fontSize={12} fill={R.world}>
        How often each direction is chosen
      </text>
      {/* Collision danger band at a_x = 0 */}
      <rect x={553} y={222} width={44} height={134} fill={R.fillRed} opacity={0.48} />
      <line x1={456} y1={356} x2={692} y2={356} stroke={R.line} strokeWidth={1.5} />
      <text x={464} y={376} fontFamily={MONO} fontSize={11} fill={R.world}>
        left
      </text>
      <text x={575} y={376} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.error}>
        obstacle
      </text>
      <text x={688} y={376} textAnchor="end" fontFamily={MONO} fontSize={11} fill={R.world}>
        right
      </text>

      {showBC && (
        <path
          d={densityCurves.bcPath}
          fill="none"
          stroke={R.plan}
          strokeWidth={2}
          strokeDasharray="5 3"
        />
      )}
      {showG && (
        <path d={densityCurves.gaussPath} fill="none" stroke={R.error} strokeWidth={2.3} />
      )}
      {showRL && (
        <path d={densityCurves.rlPath} fill="none" stroke={R.signal} strokeWidth={2.6} />
      )}

      <Readout
        x={444}
        y={64}
        rows={[
          { label: "one bell curve", value: `${sim.gaussSucc}% get past`, color: R.error },
          { label: "imitation", value: `${sim.bcSucc}% get past`, color: R.plan },
          { label: "after practice", value: `${sim.rlSucc}% get past`, color: R.signal },
        ]}
      />
      <Legend
        x={444}
        y={132}
        items={[
          { color: R.signal, label: "diffusion after practice" },
          { color: R.plan, label: "diffusion, imitation only", dash: true },
          { color: R.error, label: "one bell curve" },
        ]}
      />
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 11.2 · Training only the last steps
// ---------------------------------------------------------------------------
export function Rrl11_2() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [kFt, setKFt] = useState(6); // Fine-tuned tail steps
  const [sigmaMin, setSigmaMin] = useState(0.08);
  const [stepIdx, setStepIdx] = useState(14); // 0..20 (from k=20 down to k=0)
  const [playing, toggle] = useReducer((p) => !p, true);

  const K = 20;

  useRafLoop(
    (dt) => {
      setStepIdx((prev) => {
        const next = prev + dt * 4.5;
        return next >= K + 0.99 ? 0 : next;
      });
    },
    { playing: playing && inView && !reduced },
  );

  const curStep = Math.floor(reduced ? 16 : stepIdx);
  const kDen = K - curStep; // Denoising index k = 20 down to 0
  const inFtZone = kDen <= kFt && kDen > 0;

  // Compute deterministic particle evolution and per-step Gaussian PPO ratios
  const data = useMemo(() => {
    const rng = mulberry32(1102 + kFt * 31 + Math.round(sigmaMin * 100));
    const nPts = 28;
    const particles: { x0: number; y0: number; mode: -1 | 1; shift: number }[] = [];
    for (let i = 0; i < nPts; i++) {
      particles.push({
        x0: sampleNormal(rng) * 0.9,
        y0: sampleNormal(rng) * 0.9,
        mode: i % 2 === 0 ? -1 : 1,
        shift: sampleNormal(rng) * 0.16,
      });
    }

    const ratios: { k: number; r: number; clipped: number; grad: boolean; sigma: number }[] = [];
    const phi = (z: number) => 1 / (1 + Math.exp(-1.702 * z)); // normal distribution, close approximation
    for (let k = K; k >= 1; k--) {
      const grad = k <= kFt;
      const baseSigma = 0.03 + 0.45 * Math.pow(k / K, 1.5);
      const effSigma = grad ? Math.max(baseSigma, sigmaMin) : baseSigma;
      // The same small change of the mean weighs more when there is little noise.
      // Bars show a typical movement, one standard deviation to either side.
      const d = grad ? 0.015 / effSigma : 0;
      const ratio = grad ? Math.exp((k % 2 === 1 ? 1 : -1) * d - (d * d) / 2) : 1;
      const clipped = grad ? 1 - phi((Math.log(1.2) + (d * d) / 2) / d) + phi((Math.log(0.8) + (d * d) / 2) / d) : 0;
      ratios.push({ k, r: ratio, clipped, sigma: effSigma, grad });
    }
    return { particles, ratios };
  }, [kFt, sigmaMin]);

  const progress = curStep / K;
  const memory = Math.round(((3.2 + kFt * 1.15) / (3.2 + K * 1.15)) * 100); // example: fixed part plus a part per trained step
  const clipFraction = Math.round((data.ratios.reduce((acc, x) => acc + x.clipped, 0) / Math.max(kFt, 1)) * 100);
  const curInfo = data.ratios.find((x) => x.k === Math.max(kDen, 1)) ?? data.ratios[0];

  return (
    <Stage
      innerRef={ref}
      title="Fig 11.2 · Training only the last steps"
      ariaLabel="Noise becomes a movement in twenty steps, and bars show how much training changes each of the last steps"
      controls={
        <>
          <Slider
            label="Trained steps"
            min={1}
            max={16}
            step={1}
            value={kFt}
            onChange={setKFt}
            fmt={(v) => `${v} of ${K}`}
          />
          <Slider
            label="Least noise"
            min={0.02}
            max={0.25}
            step={0.01}
            value={sigmaMin}
            onChange={setSigmaMin}
            fmt={(v) => v.toFixed(2)}
          />
          <Slider
            label="Step k"
            min={0}
            max={K}
            step={1}
            value={kDen}
            onChange={(v) => setStepIdx(K - v)}
            fmt={(v) => `${v}`}
          />
          <Transport
            playing={playing}
            onPlay={toggle}
            onStep={() => setStepIdx((p) => (Math.floor(p) + 1) % (K + 1))}
            onReset={() => {
              setKFt(6);
              setSigmaMin(0.08);
              setStepIdx(14);
            }}
          />
        </>
      }
    >
      {/* Top Outer MDP Strip */}
      <rect
        x={24}
        y={44}
        width={672}
        height={62}
        rx={2}
        fill={R.card}
        stroke={R.line}
        strokeWidth={1.4}
      />
      <text x={38} y={64} fontFamily={MONO} fontSize={12} fill={R.world}>
        From noise (k = {K}) to a movement (k = 0). Gold steps are trained.
      </text>
      {Array.from({ length: K + 1 }).map((_, idx) => {
        const k = K - idx;
        const x = 44 + idx * 31.2;
        const active = k === kDen;
        const ft = k <= kFt && k > 0;
        return (
          <g key={k}>
            <circle
              cx={x}
              cy={83}
              r={active ? 7.5 : 5}
              fill={active ? R.signal : ft ? R.fillAmber : R.line}
              stroke={active ? R.ink : ft ? R.plan : R.world}
              strokeWidth={active ? 2 : 1.2}
            />
            {idx % 4 === 0 && (
              <text
                x={x}
                y={102.5}
                textAnchor="middle"
                fontFamily={MONO}
                fontSize={11}
                fill={ft ? R.plan : R.world}
              >
                {k}
              </text>
            )}
          </g>
        );
      })}

      {/* Left: 2D Denoising Particle Evolution */}
      <rect
        x={24}
        y={120}
        width={318}
        height={292}
        rx={2}
        fill={R.card}
        stroke={R.line}
        strokeWidth={1.4}
      />
      <text x={38} y={142} fontFamily={MONO} fontSize={12} fill={R.world}>
        Step {kDen}: {inFtZone ? "trained" : kDen === 0 ? "finished movement" : "unchanged"}
      </text>
      {/* Mode targets */}
      <circle cx={126} cy={220} r={24} fill={R.fillGreen} opacity={0.4} stroke={R.goal} strokeDasharray="4 3" />
      <circle cx={240} cy={320} r={24} fill={R.fillGreen} opacity={0.4} stroke={R.goal} strokeDasharray="4 3" />
      {/* Current Gaussian transition ball */}
      {kDen > 0 && (
        <circle
          cx={126}
          cy={220}
          r={clamp(curInfo.sigma * 110, 8, 58)}
          fill="none"
          stroke={inFtZone ? R.plan : R.world}
          strokeWidth={1.6}
          strokeDasharray="3 3"
        />
      )}
      <clipPath id="rrl11-2-panel">
        <rect x={25} y={150} width={316} height={261} />
      </clipPath>
      <g clipPath="url(#rrl11-2-panel)">
      {data.particles.map((pt, idx) => {
        const tx = pt.mode === -1 ? 126 : 240;
        const ty = pt.mode === -1 ? 220 : 320;
        const startX = 183 + pt.x0 * 78;
        const startY = 270 + pt.y0 * 78;
        const u = Math.pow(progress, 0.85);
        const jitter = (1 - u) * 0.8 + (inFtZone ? curInfo.sigma * 0.65 : 0);
        const px = lerp(startX, tx + pt.shift * (24 + jitter * 60), u);
        const py = lerp(startY, ty + pt.shift * (24 + jitter * 60), u);
        return (
          <circle
            key={idx}
            cx={px}
            cy={py}
            r={4.2}
            fill={inFtZone ? R.plan : kDen === 0 ? R.goal : R.signal}
            opacity={0.85}
          />
        );
      })}
      </g>

      {/* Right: Per-step PPO Log-Ratio & Clipping Band */}
      <rect
        x={358}
        y={120}
        width={338}
        height={292}
        rx={2}
        fill={R.card}
        stroke={R.line}
        strokeWidth={1.4}
      />
      <text x={374} y={142} fontFamily={MONO} fontSize={12} fill={R.world}>
        Change of the policy at each step
      </text>
      {/* Clip band */}
      <rect x={374} y={244} width={306} height={44} fill={R.fillBlue} opacity={0.45} />
      <line x1={374} y1={266} x2={680} y2={266} stroke={R.world} strokeDasharray="4 3" />
      <text x={692} y={248} fontFamily={MONO} fontSize={11} fill={R.signal} textAnchor="end">
                1.2
      </text>
      <text x={692} y={292} fontFamily={MONO} fontSize={11} fill={R.signal} textAnchor="end">
                0.8
      </text>

      {data.ratios.map((item, idx) => {
        const bx = 382 + idx * 14.8;
        const yVal = 266 - (item.r - 1) * 110;
        const clipped = item.r > 1.2 || item.r < 0.8;
        const isCur = item.k === kDen;
        return (
          <g key={item.k}>
            <line
              x1={bx}
              y1={266}
              x2={bx}
              y2={clamp(yVal, 200, 336)}
              stroke={item.grad ? (clipped ? R.error : R.plan) : R.line}
              strokeWidth={isCur ? 5 : 3}
            />
            <circle
              cx={bx}
              cy={clamp(yVal, 200, 336)}
              r={isCur ? 4.5 : 2.8}
              fill={item.grad ? (clipped ? R.error : R.plan) : R.world}
            />
          </g>
        );
      })}

      <Readout
        x={374}
        y={354}
        rows={[
          { label: "memory", value: `${memory}% of all 20 steps`, color: R.signal },
          { label: "changed too much", value: `${clipFraction}% of the samples`, color: clipFraction > 20 ? R.error : R.goal },
          { label: "least noise σ", value: `${sigmaMin.toFixed(2)}`, color: R.plan },
        ]}
      />
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 11.3 · A fast student on a leash
// ---------------------------------------------------------------------------
export function Rrl11_3() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [alpha, setAlpha] = useState(2.4); // Flow-anchor distillation weight
  const [oodBias, setOodBias] = useState(1.6); // Critic overestimation peak off-manifold
  const [odeSteps, setOdeSteps] = useState<1 | 4 | 16>(16);
  const [playing, toggle] = useReducer((p) => !p, true);
  const [epoch, setEpoch] = useState(0.8);

  useRafLoop(
    (dt) => setEpoch((e) => (e + dt * 0.22) % 1),
    { playing: playing && inView && !reduced },
  );

  const gradProg = reduced ? 0.92 : Math.min(1, 0.2 + epoch * 0.95);

  // Actions of the recordings lie on a curve. The critic is right near this curve, but it does not know
  // that actions far away from it fail, and it promises too much at the top.
  const world = useMemo(() => {
    const curveY = (a1: number) => 0.45 * Math.sin((a1 / 0.85) * 2.2) - 0.15;
    const peak = (a1: number, a2: number) => 1.35 * Math.exp(-3 * ((a1 - 0.72) ** 2 + (a2 - 0.28) ** 2));
    const real = (a1: number, a2: number) => peak(a1, a2) - 1.1 * Math.max(0, Math.abs(a2 - curveY(a1)) - 0.18);
    const believed = (a1: number, a2: number) =>
      peak(a1, a2) + oodBias * 1.7 * Math.exp(-1.6 * ((a1 - 0.25) ** 2 + (a2 - 0.92) ** 2));

    // Students climb the critic's estimate; the leash pulls them back to the teacher's action
    const train = (leash: number, steps: number) => {
      const lr = 0.08;
      const e = 0.02;
      const samples = Array.from({ length: 18 }, (_, i) => {
        const a1 = (-0.95 + (1.9 * i) / 17) * 0.85;
        // With few steps the teacher's flow ends nearer to the average of the recordings
        const fx = a1 * (1 - 1 / odeSteps);
        const fy = lerp(curveY(a1), -0.15, 1 / odeSteps);
        let sx = fx;
        let sy = fy;
        for (let n = 0; n < steps; n++) {
          const g1 = (believed(sx + e, sy) - believed(sx - e, sy)) / (2 * e);
          const g2 = (believed(sx, sy + e) - believed(sx, sy - e)) / (2 * e);
          sx = clamp((sx + lr * g1 + 2 * lr * leash * fx) / (1 + 2 * lr * leash), -1.2, 1.2);
          sy = clamp((sy + lr * g2 + 2 * lr * leash * fy) / (1 + 2 * lr * leash), -1.2, 1.2);
        }
        return { fx, fy, sx, sy };
      });
      const mean = (q: (a1: number, a2: number) => number) => samples.reduce((acc, p) => acc + q(p.sx, p.sy), 0) / samples.length;
      return { samples, avgQTrue: mean(real), avgQHat: mean(believed) };
    };
    const manifoldPts = Array.from({ length: 41 }, (_, i): [number, number] => {
      const a1 = (-1 + i / 20) * 0.85;
      return [a1, curveY(a1)];
    });
    const sweep = Array.from({ length: 41 }, (_, i) => train(i / 4, 60).avgQTrue);
    return { train, manifoldPts, sweep };
  }, [oodBias, odeSteps]);

  const sim = { ...world.train(alpha, Math.round(gradProg * 60)), manifoldPts: world.manifoldPts };

  // Map [-1.2, 1.2]^2 -> SVG left panel [40..390] x [60..395]
  const toSvg = (a1: number, a2: number): [number, number] => [
    215 + a1 * 135,
    245 - a2 * 130,
  ];
  const oodCenter = toSvg(0.25, 0.92);
  const truePeak = toSvg(0.72, 0.28);

  // Right panel: real value after training, for every leash from 0 to 10
  const sweepCurve = world.sweep
    .map((v, i) => `${i === 0 ? "M" : "L"}${(448 + (i / 40) * 235).toFixed(1)},${(368 - (clamp(v, 0, 1.2) / 1.2) * 145).toFixed(1)}`)
    .join(" ");

  const curMarkerX = 448 + (clamp(alpha, 0, 10) / 10) * 235;

  return (
    <Stage
      innerRef={ref}
      title="Fig 11.3 · A fast student on a leash"
      ariaLabel="Actions of a fast student and a slow teacher, a false promise of the critic, and the effect of the leash"
      controls={
        <>
          <Slider
            label="Leash α"
            min={0}
            max={10}
            step={0.2}
            value={alpha}
            onChange={setAlpha}
            fmt={(v) => v.toFixed(1)}
          />
          <Slider
            label="Error of critic"
            min={0}
            max={2.0}
            step={0.1}
            value={oodBias}
            onChange={setOodBias}
            fmt={(v) => v.toFixed(1)}
          />
          <Tabs
            options={[
              { id: "1", label: "Teacher: 1 step" },
              { id: "4", label: "4 steps" },
              { id: "16", label: "16 steps" },
            ]}
            value={String(odeSteps)}
            onChange={(v) => setOdeSteps(Number(v) as 1 | 4 | 16)}
          />
          <Transport
            playing={playing}
            onPlay={toggle}
            onStep={() => setEpoch((e) => (e + 0.15) % 1)}
            onReset={() => {
              setAlpha(2.4);
              setOodBias(1.6);
              setEpoch(0.8);
            }}
          />
        </>
      }
    >
      {/* Left 2D Action Manifold */}
      <rect
        x={24}
        y={46}
        width={384}
        height={362}
        rx={2}
        fill={R.card}
        stroke={R.line}
        strokeWidth={1.4}
      />
      <text x={38} y={66} fontFamily={MONO} fontSize={12} fill={R.world}>
        Each point is an action.
      </text>

      {/* OOD Hallucination Peak */}
      <circle
        cx={oodCenter[0]}
        cy={oodCenter[1]}
        r={42}
        fill={R.fillRed}
        opacity={0.35 + oodBias * 0.25}
        stroke={R.error}
        strokeDasharray="4 3"
      />
      <text
        x={oodCenter[0]}
        y={oodCenter[1] - 4}
        textAnchor="middle"
        fontFamily={MONO}
        fontSize={11}
        fill={R.error}
        fontWeight={600}
      >
                promised,
      </text>
      <text
        x={oodCenter[0]}
        y={oodCenter[1] + 11}
        textAnchor="middle"
        fontFamily={MONO}
        fontSize={11}
        fill={R.error}
      >
                not real
      </text>

      {/* True Q Peak on manifold */}
      <circle
        cx={truePeak[0]}
        cy={truePeak[1]}
        r={34}
        fill={R.fillGreen}
        opacity={0.55}
        stroke={R.goal}
        strokeWidth={1.6}
      />
      <text
        x={truePeak[0] - 10}
        y={truePeak[1] - 41}
        textAnchor="start"
        fontFamily={MONO}
        fontSize={11}
        fill={R.goal}
        fontWeight={600}
      >
                really best
      </text>

      {/* Expert Flow Manifold Ribbon */}
      <polyline
        fill="none"
        stroke={R.fillBlue}
        strokeWidth={24}
        strokeLinecap="round"
        opacity={0.75}
        points={sim.manifoldPts.map(([a, b]) => toSvg(a, b).join(",")).join(" ")}
      />
      <polyline
        fill="none"
        stroke={R.plan}
        strokeWidth={2.2}
        strokeDasharray="5 3"
        points={sim.manifoldPts.map(([a, b]) => toSvg(a, b).join(",")).join(" ")}
      />

      {/* Anchor tethers + 1-step student samples */}
      {sim.samples.map((p, idx) => {
        const [fx, fy] = toSvg(p.fx, p.fy);
        const [sx, sy] = toSvg(p.sx, p.sy);
        return (
          <g key={idx}>
            <line x1={fx} y1={fy} x2={sx} y2={sy} stroke={R.world} strokeWidth={1} opacity={0.55} />
            <circle cx={fx} cy={fy} r={2.8} fill={R.plan} opacity={0.7} />
            <circle cx={sx} cy={sy} r={4.5} fill={R.signal} stroke={R.card} strokeWidth={1} />
          </g>
        );
      })}

      {/* Right Panel: Alpha Sweep Curve */}
      <rect
        x={424}
        y={178}
        width={274}
        height={230}
        rx={2}
        fill={R.card}
        stroke={R.line}
        strokeWidth={1.4}
      />
      <text x={440} y={198} fontFamily={MONO} fontSize={12} fill={R.world}>
        Real value for each leash α
      </text>
      <line x1={448} y1={372} x2={685} y2={372} stroke={R.line} strokeWidth={1.4} />
      <path d={sweepCurve} fill="none" stroke={R.signal} strokeWidth={2.5} />
      <line x1={curMarkerX} y1={212} x2={curMarkerX} y2={372} stroke={R.plan} strokeWidth={2} strokeDasharray="4 3" />
      <text x={450} y={390} fontFamily={MONO} fontSize={11} fill={R.error}>
        no leash
      </text>
      <text x={682} y={390} fontFamily={MONO} fontSize={11} fill={R.world} textAnchor="end">
        imitation only
      </text>

      <Readout
        x={426}
        y={62}
        rows={[
          { label: "real value", value: sim.avgQTrue.toFixed(2), color: sim.avgQTrue > 0.35 ? R.goal : R.error },
          { label: "critic believes", value: sim.avgQHat.toFixed(2), color: R.plan },
          { label: "steps per action", value: `1, teacher ${odeSteps}`, color: R.signal },
        ]}
      />
      <Legend
        x={426}
        y={128}
        items={[
          { color: R.signal, label: "student, one step" },
          { color: R.plan, label: "teacher, from recordings", dash: true },
        ]}
      />
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 11.4 · Steering towards the good attempts
// ---------------------------------------------------------------------------
export function Rrl11_4() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [cfgW, setCfgW] = useState(2.5);
  const [epsThresh, setEpsThresh] = useState(0.1);
  const [playing, toggle] = useReducer((p) => !p, true);
  const [flowT, setFlowT] = useState(0.65);

  useRafLoop(
    (dt) => setFlowT((t) => (t + dt * 0.42) % 1),
    { playing: playing && inView && !reduced },
  );

  const tauFlow = reduced ? 0.85 : flowT;

  // 201-bin distributional value critic p_psi(tau | o_t), drawn as 40 bars
  const dist = useMemo(() => {
    const bars: { x: number; p: number; good: boolean }[] = [];
    let sum = 0;
    for (let i = 0; i < 40; i++) {
      const tau = (i + 0.5) / 40;
      // Bimodal completion time: clean fast mode around 0.24, slow fumble mode around 0.68
      const p =
        0.62 * Math.exp(-0.5 * Math.pow((tau - 0.24) / 0.08, 2)) +
        0.38 * Math.exp(-0.5 * Math.pow((tau - 0.68) / 0.13, 2));
      sum += p;
      bars.push({ x: tau, p, good: false });
    }
    let expectedTau = 0;
    for (const b of bars) {
      b.p /= sum;
      expectedTau += b.x * b.p;
    }
    const cutoff = clamp(expectedTau - epsThresh, 0.08, 0.85);
    for (const b of bars) b.good = b.x <= cutoff;
    return { bars, expectedTau, cutoff };
  }, [epsThresh]);

  // Exact flow from noise to two kinds of recorded movements, 62% fast and 38% slow.
  // v_all is the velocity without a mark, v_good the one for the fast movements.
  const cfgSim = useMemo(() => {
    const rng = mulberry32(1104);
    const cx = 490;
    const cy = 240;
    const S0 = 38; // width of the noise
    const S1 = 16; // width of each group of movements
    const fast: [number, number] = [620 - cx, 155 - cy];
    const slow: [number, number] = [485 - cx, 325 - cy];
    const len = Math.hypot(fast[0] - slow[0], fast[1] - slow[1]);
    const steps = 40;
    let past = 0;
    let good = 0;
    const particles = Array.from({ length: 24 }, () => {
      const x: [number, number] = [sampleNormal(rng) * S0, sampleNormal(rng) * S0];
      const pts: [number, number][] = [[x[0] + cx, x[1] + cy]];
      for (let k = 0; k < steps; k++) {
        const t = k / steps;
        const variance = (1 - t) ** 2 * S0 * S0 + t * t * S1 * S1;
        const gain = (t * S1 * S1 - (1 - t) * S0 * S0) / variance;
        const fit = (m: [number, number]) => -((x[0] - t * m[0]) ** 2 + (x[1] - t * m[1]) ** 2) / (2 * variance);
        const pFast = 1 / (1 + (0.38 / 0.62) * Math.exp(clamp(fit(slow) - fit(fast), -60, 60)));
        const v = [0, 1].map((j) => {
          const vGood = fast[j] + gain * (x[j] - t * fast[j]);
          const vSlow = slow[j] + gain * (x[j] - t * slow[j]);
          const vAll = pFast * vGood + (1 - pFast) * vSlow;
          return vAll + cfgW * (vGood - vAll);
        });
        x[0] += v[0] / steps;
        x[1] += v[1] / steps;
        pts.push([x[0] + cx, x[1] + cy]);
      }
      past += ((x[0] - fast[0]) * (fast[0] - slow[0]) + (x[1] - fast[1]) * (fast[1] - slow[1])) / len / S1 / 24;
      if (Math.hypot(x[0] - fast[0], x[1] - fast[1]) < 2.5 * S1) good++;
      return { pts };
    });
    return { particles, past, good };
  }, [cfgW]);

  const oodWarning = cfgSim.past > 1;

  return (
    <Stage
      innerRef={ref}
      title="Fig 11.4 · Steering towards the good attempts"
      ariaLabel="A distribution of the remaining time, and movements steered from the average towards good attempts"
      controls={
        <>
          <Slider
            label="Guidance w"
            min={0}
            max={6.0}
            step={0.25}
            value={cfgW}
            onChange={setCfgW}
            fmt={(v) => v.toFixed(2)}
          />
          <Slider
            label="Margin ε"
            min={-0.1}
            max={0.35}
            step={0.05}
            value={epsThresh}
            onChange={setEpsThresh}
            fmt={(v) => v.toFixed(2)}
          />
          <Transport
            playing={playing}
            onPlay={toggle}
            onStep={() => setFlowT((t) => (t + 0.14) % 1)}
            onReset={() => {
              setCfgW(2.5);
              setEpsThresh(0.1);
              setFlowT(0.65);
            }}
          />
        </>
      }
    >
      {/* Left: 201-bin Time-to-Completion Critic */}
      <rect
        x={24}
        y={46}
        width={344}
        height={362}
        rx={2}
        fill={R.card}
        stroke={R.line}
        strokeWidth={1.4}
      />
      <text x={38} y={66} fontFamily={MONO} fontSize={12} fill={R.world}>
        How long will it still take?
      </text>
      <line x1={42} y1={286} x2={352} y2={286} stroke={R.line} strokeWidth={1.5} />

      {dist.bars.map((b, idx) => {
        const bx = 46 + idx * 7.6;
        const bh = b.p * 2400;
        return (
          <rect
            key={idx}
            x={bx}
            y={286 - bh}
            width={6}
            height={bh}
            rx={1}
            fill={b.good ? R.goal : R.world}
            opacity={b.good ? 0.85 : 0.45}
          />
        );
      })}
      {/* Expected V(o_t) & Cutoff */}
      <line
        x1={46 + dist.expectedTau * 304}
        y1={120}
        x2={46 + dist.expectedTau * 304}
        y2={292}
        stroke={R.plan}
        strokeWidth={2}
        strokeDasharray="4 3"
      />
      <text
        x={46 + dist.expectedTau * 304}
        y={114}
        textAnchor="middle"
        fontFamily={MONO}
        fontSize={11}
        fill={R.ink}
      >
                average
      </text>
      <line
        x1={46 + dist.cutoff * 304}
        y1={138}
        x2={46 + dist.cutoff * 304}
        y2={292}
        stroke={R.goal}
        strokeWidth={2.2}
      />
      <text
        x={46 + dist.cutoff * 304}
        y={308}
        textAnchor="middle"
        fontFamily={MONO}
        fontSize={11}
        fill={R.goal}
      >
                good if shorter
      </text>

      <Readout
        x={38}
        y={340}
        rows={[
          { label: "near the good", value: `${cfgSim.good} of 24`, color: R.goal },
          {
            label: "movement",
            value: oodWarning ? "beyond the recordings" : cfgW >= 1 ? "like the good" : "good and slow mixed",
            color: oodWarning ? R.error : R.signal,
          },
          { label: "marked as good", value: `${Math.round(dist.bars.filter((b) => b.good).reduce((a, b) => a + b.p, 0) * 100)}%`, color: R.plan },
        ]}
      />

      {/* Right: CFG Flow Vector Field */}
      <rect
        x={384}
        y={46}
        width={312}
        height={362}
        rx={2}
        fill={R.card}
        stroke={R.line}
        strokeWidth={1.4}
      />
      <text x={398} y={66} fontFamily={MONO} fontSize={12} fill={R.world}>
        From noise to a movement
      </text>

      {/* Slow vs Fast modes */}
      <circle cx={485} cy={325} r={26} fill={R.fillRed} opacity={0.5} stroke={R.error} strokeDasharray="4 3" />
      <text x={485} y={366} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.error}>
        slow and hesitant
      </text>

      <circle cx={620} cy={155} r={26} fill={R.fillGreen} opacity={0.55} stroke={R.goal} strokeWidth={1.8} />
      <text x={690} y={200} textAnchor="end" fontFamily={MONO} fontSize={11} fill={R.goal} fontWeight={600}>
        fast and clean
      </text>

      {/* Flow streamlines & animated particles */}
      <clipPath id="rrl11-4-panel">
        <rect x={385} y={76} width={310} height={331} />
      </clipPath>
      {cfgSim.particles.map((p, idx) => {
        const sIdx = Math.min(p.pts.length - 1, Math.floor(tauFlow * (p.pts.length - 1)));
        const cur = p.pts[sIdx];
        return (
          <g key={idx}>
            <polyline
              clipPath="url(#rrl11-4-panel)"
              fill="none"
              stroke={oodWarning ? R.error : R.signal}
              strokeWidth={1.4}
              opacity={0.45}
              points={p.pts.map((pt) => pt.join(",")).join(" ")}
            />
            <circle
              cx={clamp(cur[0], 396, 684)}
              cy={clamp(cur[1], 80, 396)}
              r={4.2}
              fill={oodWarning ? R.error : R.signal}
            />
          </g>
        );
      })}
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 11.5 · When a plan is interrupted
// ---------------------------------------------------------------------------
export function Rrl11_5() {
  const [hc, setHc] = useState(12);
  const [intStep, setIntStep] = useState(5);
  const [hasInterrupt, setHasInterrupt] = useState(true);
  const [gamma, setGamma] = useState(0.96);

  const effectiveM = hasInterrupt ? Math.min(intStep, hc) : hc;

  // Compute TD target bias & variance metrics across H_c
  const metrics = useMemo(() => {
    // True trajectory reward: +0.08/step while unperturbed, -0.35 after un-interrupted stale chunk drift
    const naiveSteps = hc;
    let naiveReturn = 0;
    let truncReturn = 0;
    for (let j = 0; j < naiveSteps; j++) {
      const rj = hasInterrupt && j >= intStep ? -0.32 : 0.11;
      naiveReturn += Math.pow(gamma, j) * rj;
    }
    naiveReturn += Math.pow(gamma, naiveSteps) * (hasInterrupt ? 0.18 : 0.72);

    for (let j = 0; j < effectiveM; j++) {
      truncReturn += Math.pow(gamma, j) * 0.11;
    }
    truncReturn += Math.pow(gamma, effectiveM) * 0.72;

    const tdBias = Math.abs(naiveReturn - truncReturn);
    const bellmanContract = Math.pow(gamma, effectiveM);
    return {
      naiveReturn,
      truncReturn,
      tdBias,
      bellmanContract,
    };
  }, [hc, intStep, hasInterrupt, gamma, effectiveM]);

  const maxH = 24;
  return (
    <Stage
      title="Fig 11.5 · When a plan is interrupted"
      ariaLabel="A plan of several steps that is interrupted, and three estimates of its worth"
      controls={
        <>
          <Slider
            label="Planned steps"
            min={4}
            max={24}
            step={2}
            value={hc}
            onChange={(v) => {
              setHc(v);
              if (intStep > v) setIntStep(Math.max(1, v - 1));
            }}
          />
          <Slider
            label="Stopped after"
            min={1}
            max={hc}
            step={1}
            value={intStep}
            onChange={setIntStep}
          />
          <Slider
            label="γ"
            min={0.9}
            max={0.99}
            step={0.01}
            value={gamma}
            onChange={setGamma}
            fmt={(v) => v.toFixed(2)}
          />
          <Btn onClick={() => setHasInterrupt((v) => !v)} active={hasInterrupt}>
            {hasInterrupt ? "Interruption: on" : "Interruption: off"}
          </Btn>
        </>
      }
    >
      {/* Top Timeline Grid */}
      <rect
        x={24}
        y={44}
        width={672}
        height={178}
        rx={2}
        fill={R.card}
        stroke={R.line}
        strokeWidth={1.4}
      />
      <text x={38} y={64} fontFamily={MONO} fontSize={12} fill={R.world}>
        {hc} steps planned, {effectiveM} carried out
      </text>

      {/* Step nodes */}
      {Array.from({ length: maxH + 1 }).map((_, j) => {
        const x = 44 + j * 26.2;
        const inChunk = j <= hc;
        const stale = hasInterrupt && j > effectiveM && j <= hc;
        const isInt = hasInterrupt && j === effectiveM;
        const isEnd = j === hc;
        return (
          <g key={j} opacity={inChunk ? 1 : 0.25}>
            {j < maxH && (
              <line
                x1={x}
                y1={116}
                x2={x + 26.2}
                y2={116}
                stroke={stale ? R.error : j < effectiveM ? R.signal : R.line}
                strokeWidth={stale ? 2.5 : 3}
                strokeDasharray={stale ? "4 3" : undefined}
              />
            )}
            <circle
              cx={x}
              cy={116}
              r={isInt || isEnd || j === 0 ? 7 : 4.5}
              fill={
                j === 0
                  ? R.ink
                  : isInt
                    ? R.goal
                    : stale
                      ? R.fillRed
                      : isEnd
                        ? R.plan
                        : R.fillBlue
              }
              stroke={stale ? R.error : isInt ? R.goal : R.signal}
              strokeWidth={1.8}
            />
            {j % 4 === 0 && inChunk && (
              <text x={x} y={138} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.world}>
                t+{j}
              </text>
            )}
          </g>
        );
      })}

      {/* Interrupt Marker */}
      {hasInterrupt && (
        <g>
          <line
            x1={44 + effectiveM * 26.2}
            y1={82}
            x2={44 + effectiveM * 26.2}
            y2={166}
            stroke={R.goal}
            strokeWidth={2}
            strokeDasharray="4 2"
          />
          <text
            x={clamp(44 + effectiveM * 26.2, 74, 646)}
            y={184}
            textAnchor="middle"
            fontFamily={MONO}
            fontSize={11}
            fill={R.goal}
            fontWeight={600}
          >
            new plan
          </text>
        </g>
      )}
      {hasInterrupt && effectiveM < hc && (
        <text
          x={clamp(44 + ((effectiveM + hc) / 2) * 26.2, 104, 616)}
          y={77}
          textAnchor="middle"
          fontFamily={MONO}
          fontSize={11}
          fill={R.error}
        >
          planned, but never done
        </text>
      )}

      {/* Bottom Comparison Bars */}
      <rect
        x={24}
        y={238}
        width={672}
        height={170}
        rx={2}
        fill={R.card}
        stroke={R.line}
        strokeWidth={1.4}
      />
      <text x={38} y={260} fontFamily={MONO} fontSize={12} fill={R.world}>
        What the plan seems to be worth
      </text>

      {[
        {
          label: "looks 1 step ahead",
          val: 0.11 + gamma * 0.72,
          contraction: gamma,
          color: R.world,
          y: 286,
        },
        {
          label: `counts all ${hc} planned steps`,
          val: metrics.naiveReturn,
          contraction: Math.pow(gamma, hc),
          color: hasInterrupt && effectiveM < hc ? R.error : R.plan,
          y: 324,
        },
        {
          label: effectiveM === 1 ? "counts the 1 step carried out" : `counts the ${effectiveM} steps carried out`,
          val: metrics.truncReturn,
          contraction: metrics.bellmanContract,
          color: R.goal,
          y: 362,
        },
      ].map((row) => {
        const w = clamp(((row.val + 1.2) / 2.8) * 230, 8, 250);
        return (
          <g key={row.label}>
            <text x={40} y={row.y + 5} fontFamily={MONO} fontSize={12} fill={R.ink}>
              {row.label}
            </text>
            <rect x={275} y={row.y - 9} width={250} height={18} rx={2} fill={R.line} opacity={0.35} />
            <rect x={275} y={row.y - 9} width={w} height={18} rx={2} fill={row.color} opacity={0.85} />
            <text x={538} y={row.y + 5} fontFamily={MONO} fontSize={12} fill={row.color} fontWeight={600}>
              {`${row.val.toFixed(2)}, later weight ${row.contraction.toFixed(2)}`}
            </text>
          </g>
        );
      })}
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 11.6 · A language model writes the reward
// ---------------------------------------------------------------------------
export function Rrl11_6() {
  const [gen, setGen] = useState(3); // 1..5
  const [task, setTask] = useState<"pen" | "peg">("pen");
  const [reflectionOn, setReflectionOn] = useState(true);

  const tournament = useMemo(() => {
    const gens: {
      g: number;
      workers: { id: number; score: number; wVel: number; wDrop: number; wSmooth: number }[];
      bestScore: number;
      feedback: string;
    }[] = [];

    const humanScore = task === "pen" ? 0.64 : 0.71;
    const fbPen = [
      "The hand holds the pen still. Give more reward for turning.",
      "The pen falls in 46% of the attempts. Make falling more costly.",
      "The pen turns too fast and slips away. Balance speed and contact.",
      "Half turns work. Ask for smoother movements to reach full turns.",
      "The pen keeps turning without falling, better than with the human reward.",
    ];
    const fbPeg = [
      "The peg stops above the hole. Reward a position closer to its centre.",
      "It pushes too hard and gets stuck. Make sudden forces costly.",
      "It finds the edge of the hole. Reward searching in a spiral and going deeper.",
      "It succeeds in 88% of the attempts. Ask for a straighter peg near the bottom.",
      "The peg goes in quickly and gently, also in tighter holes.",
    ];

    for (let g = 1; g <= 5; g++) {
      const rng = mulberry32(1106 + g * 97 + (task === "pen" ? 0 : 500) + (reflectionOn ? 0 : 999));
      const base = reflectionOn
        ? 0.24 + 0.14 * g + (task === "peg" ? 0.04 : 0)
        : 0.24 + 0.05 * g;
      const workers = Array.from({ length: 16 }).map((_, id) => {
        const s = clamp(base + sampleNormal(rng) * (reflectionOn ? 0.11 : 0.14), 0.05, 0.96);
        return {
          id,
          score: s,
          wVel: Number((0.4 + g * (reflectionOn ? 0.28 : 0.08) + rng() * 0.3).toFixed(2)),
          wDrop: Number((0.2 + g * (reflectionOn ? 0.35 : 0.05) + rng() * 0.2).toFixed(2)),
          wSmooth: Number((0.1 + g * 0.12 + rng() * 0.15).toFixed(2)),
        };
      });
      const bestScore = Math.max(...workers.map((w) => w.score));
      gens.push({
        g,
        workers,
        bestScore,
        feedback: reflectionOn
          ? (task === "pen" ? fbPen : fbPeg)[g - 1]
          : "Without looking at the results, the proposals hardly get better.",
      });
    }
    return { gens, humanScore };
  }, [task, reflectionOn]);

  const cur = tournament.gens[gen - 1];
  const bestWorker = cur.workers.reduce((a, b) => (b.score > a.score ? b : a), cur.workers[0]);

  return (
    <Stage
      title="Fig 11.6 · A language model writes the reward"
      ariaLabel="Sixteen proposed rewards with their scores, and the best score in each of five rounds"
      controls={
        <>
          <Slider label="Round" min={1} max={5} step={1} value={gen} onChange={setGen} fmt={(v) => `${v} of 5`} />
          <Tabs
            options={[
              { id: "pen", label: "Spin a pen" },
              { id: "peg", label: "Insert a peg" },
            ]}
            value={task}
            onChange={setTask}
          />
          <Btn onClick={() => setReflectionOn((v) => !v)} active={reflectionOn}>
            {reflectionOn ? "Learns from results" : "Changes at random"}
          </Btn>
        </>
      }
    >
      {/* Left: 16 Parallel Worker Grid */}
      <rect
        x={24}
        y={46}
        width={338}
        height={244}
        rx={2}
        fill={R.card}
        stroke={R.line}
        strokeWidth={1.4}
      />
      <text x={38} y={66} fontFamily={MONO} fontSize={12} fill={R.world}>
        16 proposals in round {gen}
      </text>

      {cur.workers.map((w, idx) => {
        const col = idx % 4;
        const row = Math.floor(idx / 4);
        const bx = 38 + col * 80;
        const by = 80 + row * 50;
        const isBest = w.id === bestWorker.id;
        const beatsHuman = w.score >= tournament.humanScore;
        return (
          <g key={w.id}>
            <rect
              x={bx}
              y={by}
              width={70}
              height={40}
              rx={2}
              fill={isBest ? R.fillGreen : beatsHuman ? R.fillBlue : R.card}
              stroke={isBest ? R.goal : beatsHuman ? R.signal : R.line}
              strokeWidth={isBest ? 2.2 : 1.2}
            />
            <text x={bx + 6} y={by + 15} fontFamily={MONO} fontSize={11} fill={R.world}>
                            {w.id + 1}
            </text>
            <text
              x={bx + 35}
              y={by + 31}
              textAnchor="middle"
              fontFamily={MONO}
              fontSize={12.5}
              fontWeight={600}
              fill={isBest ? R.goal : beatsHuman ? R.signal : R.ink}
            >
              {w.score.toFixed(2)}
            </text>
          </g>
        );
      })}

      {/* Right: Evolutionary Fitness Curve */}
      <rect
        x={378}
        y={46}
        width={318}
        height={244}
        rx={2}
        fill={R.card}
        stroke={R.line}
        strokeWidth={1.4}
      />
      <text x={394} y={66} fontFamily={MONO} fontSize={12} fill={R.world}>
        Best proposal of each round
      </text>
      {/* Human baseline */}
      <line
        x1={404}
        y1={258 - tournament.humanScore * 165}
        x2={676}
        y2={258 - tournament.humanScore * 165}
        stroke={R.plan}
        strokeWidth={1.8}
        strokeDasharray="5 3"
      />
      <text
        x={682}
        y={84}
        textAnchor="end"
        fontFamily={MONO}
        fontSize={11}
        fill={R.ink}
      >
        dashed: written by a person ({tournament.humanScore.toFixed(2)})
      </text>

      <polyline
        fill="none"
        stroke={reflectionOn ? R.goal : R.error}
        strokeWidth={2.5}
        points={tournament.gens
          .map((gObj, idx) => `${420 + idx * 60},${258 - gObj.bestScore * 165}`)
          .join(" ")}
      />
      {tournament.gens.map((gObj, idx) => {
        const cx = 420 + idx * 60;
        const cy = 258 - gObj.bestScore * 165;
        return (
          <g key={gObj.g}>
            <circle
              cx={cx}
              cy={cy}
              r={gObj.g === gen ? 6.5 : 4}
              fill={gObj.g === gen ? R.signal : reflectionOn ? R.goal : R.error}
              stroke={R.card}
              strokeWidth={1.5}
            />
            <text x={cx} y={276} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.world}>
                            {gObj.g}
            </text>
          </g>
        );
      })}

      {/* Bottom Reflection Diagnostic Panel */}
      <rect
        x={24}
        y={304}
        width={672}
        height={104}
        rx={2}
        fill={R.card}
        stroke={R.line}
        strokeWidth={1.4}
      />
      <text x={38} y={326} fontFamily={MONO} fontSize={12} fill={R.world}>
        What the language model learns from round {gen} (best proposal: {bestWorker.id + 1})
      </text>
      <text x={38} y={352} fontFamily={MONO} fontSize={12.5} fill={R.ink}>
        {cur.feedback}
      </text>
      <text x={38} y={380} fontFamily={MONO} fontSize={12} fill={R.signal}>
        {`reward = ${bestWorker.wVel.toFixed(2)} × speed − ${bestWorker.wDrop.toFixed(2)} × dropping − ${bestWorker.wSmooth.toFixed(2)} × jerky torque, score ${cur.bestScore.toFixed(2)}`}
      </text>
    </Stage>
  );
}
