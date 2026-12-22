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
// Chapter 12 · Safe, tested and ready for the robot
// Six interactive figures, numbered in the order of the chapter.
// ===========================================================================

function sampleNormal(rng: () => number): number {
  const u1 = Math.max(rng(), 1e-6);
  const u2 = rng();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

// ---------------------------------------------------------------------------
// Fig 12.1 · Keeping to a safety budget
// ---------------------------------------------------------------------------
type LagMode = "both" | "integral" | "pid";

export function Rrl12_1() {
  const [mode, setMode] = useState<LagMode>("both");
  const [kp, setKp] = useState(2);
  const [ki, setKi] = useState(0.3);
  const [kd, setKd] = useState(2);
  const [budget, setBudget] = useState(0.25);

  const sim = useMemo(() => {
    const T = 80;
    // The policy follows the weight slowly, and its cost is measured three rounds late
    const runCurve = (useP: number, useI: number, useD: number) => {
      let lam = 0;
      let integral = 0;
      let prevErr = 0;
      let x = 0.9; // boldness of the policy: more reward, but also more cost
      const jc: number[] = [];
      const lams: number[] = [];
      for (let t = 0; t < T; t++) {
        x = lerp(x, 1 / (1 + 1.35 * lam), 0.12);
        jc.push(0.62 * x * x);
        const err = jc[Math.max(0, t - 3)] - budget;
        integral = Math.max(0, integral + useI * err);
        const rise = t === 0 ? 0 : Math.max(0, err - prevErr);
        lam = Math.max(0, useP * err + integral + useD * rise);
        prevErr = err;
        lams.push(lam);
      }
      return { jc, lams };
    };

    const pidRun = runCurve(kp, ki, kd);
    const intRun = runCurve(0, ki, 0);

    const metrics = (run: { jc: number[] }) => {
      const late = run.jc.slice(30);
      return {
        over: Math.round((run.jc.filter((c) => c > 1.1 * budget).length / T) * 100),
        swing: Math.max(...late) - Math.min(...late),
        final: run.jc.slice(60).reduce((a, b) => a + b, 0) / 20,
      };
    };

    return {
      T,
      pidRun,
      intRun,
      pidM: metrics(pidRun),
      intM: metrics(intRun),
    };
  }, [kp, ki, kd, budget]);

  const toPoly = (arr: number[], x0: number, w: number, yBase: number, yScale: number) =>
    arr
      .map((v, i) => `${(x0 + (i / (arr.length - 1)) * w).toFixed(1)},${clamp(yBase - v * yScale, 55, 395).toFixed(1)}`)
      .join(" ");

  const showInt = mode === "integral" || mode === "both";
  const showPid = mode === "pid" || mode === "both";

  return (
    <Stage
      title="Fig 12.1 · Keeping to a safety budget"
      ariaLabel="The cost during training around a safety budget, and the weight of the cost"
      controls={
        <>
          <Tabs
            options={[
              { id: "both", label: "Both" },
              { id: "pid", label: "Three terms" },
              { id: "integral", label: "Memory only" },
            ]}
            value={mode}
            onChange={setMode}
          />
          <Slider label="Reaction KP" min={0} max={4} step={0.2} value={kp} onChange={setKp} fmt={(v) => v.toFixed(1)} />
          <Slider label="Memory KI" min={0.05} max={0.6} step={0.05} value={ki} onChange={setKi} fmt={(v) => v.toFixed(2)} />
          <Slider label="Trend KD" min={0} max={4} step={0.2} value={kd} onChange={setKd} fmt={(v) => v.toFixed(1)} />
          <Slider label="Budget" min={0.15} max={0.45} step={0.05} value={budget} onChange={setBudget} fmt={(v) => v.toFixed(2)} />
        </>
      }
    >
      {/* Top Plot: Cost J_C(t) & Reward J_R(t) */}
      <rect x={24} y={44} width={450} height={192} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.4} />
      <text x={38} y={64} fontFamily={MONO} fontSize={12} fill={R.world}>
        Cost during training
      </text>
      <line
        x1={42}
        y1={216 - budget * 220}
        x2={456}
        y2={216 - budget * 220}
        stroke={R.goal}
        strokeWidth={1.8}
        strokeDasharray="5 3"
      />
      <text x={454} y={210 - budget * 220} textAnchor="end" fontFamily={MONO} fontSize={11} fill={R.goal}>
                budget
      </text>

      {showInt && (
        <polyline
          fill="none"
          stroke={R.error}
          strokeWidth={2}
          strokeDasharray="4 3"
          points={toPoly(sim.intRun.jc, 42, 414, 216, 220)}
        />
      )}
      {showPid && (
        <polyline
          fill="none"
          stroke={R.signal}
          strokeWidth={2.5}
          points={toPoly(sim.pidRun.jc, 42, 414, 216, 220)}
        />
      )}

      {/* Bottom Plot: Multiplier lambda(t) */}
      <rect x={24} y={250} width={450} height={158} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.4} />
      <text x={38} y={270} fontFamily={MONO} fontSize={12} fill={R.world}>
        Weight λ of the cost
      </text>
      <line x1={42} y1={388} x2={456} y2={388} stroke={R.line} strokeWidth={1.2} />

      {showInt && (
        <polyline
          fill="none"
          stroke={R.error}
          strokeWidth={2}
          strokeDasharray="4 3"
          points={toPoly(sim.intRun.lams, 42, 414, 388, 72)}
        />
      )}
      {showPid && (
        <polyline
          fill="none"
          stroke={R.plan}
          strokeWidth={2.4}
          points={toPoly(sim.pidRun.lams, 42, 414, 388, 72)}
        />
      )}

      {/* Right Readout & Legend */}
      <rect x={490} y={44} width={206} height={364} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.4} />
      <Readout
        x={504}
        y={74}
        rows={[
          { label: "too high, 3 terms", value: `${sim.pidM.over}%`, color: R.signal },
          { label: "too high, memory", value: `${sim.intM.over}%`, color: R.error },
          { label: "swing, 3 terms", value: sim.pidM.swing.toFixed(2), color: R.signal },
          { label: "swing, memory", value: sim.intM.swing.toFixed(2), color: R.error },
          { label: "cost, 3 terms", value: sim.pidM.final.toFixed(2), color: R.signal },
        ]}
      />
      <Legend
        x={504}
        y={218}
        items={[
          { color: R.signal, label: "cost, three terms" },
          { color: R.plan, label: "weight, three terms" },
          { color: R.error, label: "memory only", dash: true },
          { color: R.goal, label: "budget", dash: true },
        ]}
      />
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 12.3 · A filter that changes as little as possible
// ---------------------------------------------------------------------------
type CbfState = {
  px: number;
  py: number;
  vx: number;
  vy: number;
  t: number;
  trail: [number, number][];
};

const INITIAL_CBF: CbfState = {
  px: 95,
  py: 240,
  vx: 30,
  vy: 0,
  t: 0,
  trail: [[95, 240]],
};

export function Rrl12_2() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [shieldOn, setShieldOn] = useState(true);
  const [alphaGain, setAlphaGain] = useState(2.2);
  const [obsPos, setObsPos] = useState({ x: 265, y: 236 });
  const [draggingObs, setDraggingObs] = useState(false);
  const [playing, toggle] = useReducer((p) => !p, true);
  const [simState, setSimState] = useState<CbfState>(INITIAL_CBF);

  const goal = { x: 430, y: 235 };
  const safeR = 54;

  const stepPhysics = (s: CbfState, dt: number): CbfState => {
    const hDt = Math.min(dt, 0.03);
    // Nominal PD RL controller pulling toward goal
    const uNomX = clamp(1.8 * (goal.x - s.px) - 1.5 * s.vx, -260, 260);
    const uNomY = clamp(1.8 * (goal.y - s.py) - 1.5 * s.vy, -260, 260);

    // High-order CBF for 2nd-order integrator: h = ||p - o||^2 - R^2
    const dx = s.px - obsPos.x;
    const dy = s.py - obsPos.y;
    const h = dx * dx + dy * dy - safeR * safeR;
    const hDot = 2 * (dx * s.vx + dy * s.vy);
    const k1 = alphaGain;
    const k2 = alphaGain * 1.15;
    // Constraint: 2*dx*ux + 2*dy*uy >= -2*(vx^2+vy^2) - (k1+k2)*hDot - k1*k2*h
    const ax = 2 * dx;
    const ay = 2 * dy;
    const rhs = -2 * (s.vx * s.vx + s.vy * s.vy) - (k1 + k2) * hDot - k1 * k2 * h;
    const lhsNom = ax * uNomX + ay * uNomY;

    let ux = uNomX;
    let uy = uNomY;
    if (shieldOn && lhsNom < rhs) {
      const norm2 = ax * ax + ay * ay || 1;
      const mult = (rhs - lhsNom) / norm2;
      ux = uNomX + mult * ax;
      uy = uNomY + mult * ay;
    }

    let nx = s.px + s.vx * hDt + 0.5 * ux * hDt * hDt;
    let ny = s.py + s.vy * hDt + 0.5 * uy * hDt * hDt;
    let nvx = clamp(s.vx + ux * hDt, -190, 190);
    let nvy = clamp(s.vy + uy * hDt, -190, 190);

    // Reset loop seamlessly after reaching goal
    if (Math.hypot(nx - goal.x, ny - goal.y) < 16 && Math.hypot(nvx, nvy) < 25) {
      return { ...INITIAL_CBF, trail: [[INITIAL_CBF.px, INITIAL_CBF.py]] };
    }
    if (nx < 36 || nx > 468 || ny < 58 || ny > 398) {
      nx = clamp(nx, 36, 468);
      ny = clamp(ny, 58, 398);
      nvx *= -0.4;
      nvy *= -0.4;
    }

    const nextTrail = s.trail.length > 48 ? [...s.trail.slice(1), [nx, ny] as [number, number]] : [...s.trail, [nx, ny] as [number, number]];
    return { px: nx, py: ny, vx: nvx, vy: nvy, t: s.t + hDt, trail: nextTrail };
  };

  useRafLoop(
    (dt) => setSimState((prev) => stepPhysics(prev, dt)),
    { playing: playing && inView && !reduced },
  );

  // Instantaneous readout & half-space calculation for current simState
  const dx = simState.px - obsPos.x;
  const dy = simState.py - obsPos.y;
  const dist = Math.hypot(dx, dy);
  const hVal = dist * dist - safeR * safeR;
  const hDot = 2 * (dx * simState.vx + dy * simState.vy);
  const uNomX = clamp(1.8 * (goal.x - simState.px) - 1.5 * simState.vx, -260, 260);
  const uNomY = clamp(1.8 * (goal.y - simState.py) - 1.5 * simState.vy, -260, 260);
  const ax = 2 * dx;
  const ay = 2 * dy;
  const k1 = alphaGain;
  const k2 = alphaGain * 1.15;
  const rhs = -2 * (simState.vx * simState.vx + simState.vy * simState.vy) - (k1 + k2) * hDot - k1 * k2 * hVal;
  const lhsNom = ax * uNomX + ay * uNomY;
  const qpActive = shieldOn && lhsNom < rhs;
  let uStarX = uNomX;
  let uStarY = uNomY;
  if (qpActive) {
    const norm2 = ax * ax + ay * ay || 1;
    const mult = (rhs - lhsNom) / norm2;
    uStarX += mult * ax;
    uStarY += mult * ay;
  }
  const qpDelta = Math.hypot(uStarX - uNomX, uStarY - uNomY);
  const collided = dist < safeR - 2;

  return (
    <Stage
      innerRef={ref}
      title="Fig 12.3 · A filter that changes as little as possible"
      ariaLabel="A robot moves around an obstacle that can be moved, and arrows show its command before and after the filter"
      svgProps={{
        onPointerMove: (e) => {
          if (!draggingObs) return;
          const [sx, sy] = svgPoint(e);
          setObsPos({ x: clamp(sx, 130, 390), y: clamp(sy, 110, 350) });
        },
        onPointerUp: () => setDraggingObs(false),
        onPointerLeave: () => setDraggingObs(false),
      }}
      controls={
        <>
          <Btn onClick={() => setShieldOn((v) => !v)} active={shieldOn}>
            {shieldOn ? "Filter: on" : "Filter: off"}
          </Btn>
          <Slider
            label="Boldness α"
            min={0.8}
            max={4.5}
            step={0.2}
            value={alphaGain}
            onChange={setAlphaGain}
            fmt={(v) => v.toFixed(1)}
          />
          <Transport
            playing={playing}
            onPlay={toggle}
            onStep={() => setSimState((prev) => stepPhysics(prev, 0.03))}
            onReset={() => {
              setObsPos({ x: 265, y: 236 });
              setSimState(INITIAL_CBF);
            }}
          />
        </>
      }
    >
      {/* Left 2D Arena */}
      <rect x={24} y={46} width={452} height={362} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.4} />
      <text x={38} y={66} fontFamily={MONO} fontSize={12} fill={R.world}>
        Drag the obstacle into the way of the robot.
      </text>

      {/*         goal */}
      <circle cx={goal.x} cy={goal.y} r={18} fill={R.fillGreen} stroke={R.goal} strokeWidth={1.8} strokeDasharray="4 3" />
      <text x={goal.x} y={goal.y - 24} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.goal}>
                goal
      </text>

      {/* Safe Boundary Circle around Obstacle */}
      <g
        style={{ cursor: "move" }}
        onPointerDown={(e) => {
          e.stopPropagation();
          setDraggingObs(true);
        }}
      >
        <circle
          cx={obsPos.x}
          cy={obsPos.y}
          r={safeR}
          fill={R.fillRed}
          opacity={collided ? 0.85 : 0.45}
          stroke={R.error}
          strokeWidth={2}
          strokeDasharray="5 3"
        />
        <circle cx={obsPos.x} cy={obsPos.y} r={24} fill={R.error} opacity={0.85} />
        <text x={obsPos.x} y={obsPos.y + 37} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.ink}>
          obstacle
        </text>
      </g>

      {/* Robot Trail */}
      <polyline
        fill="none"
        stroke={collided ? R.error : R.signal}
        strokeWidth={2}
        opacity={0.7}
        points={simState.trail.map((p) => p.join(",")).join(" ")}
      />

      {/* Nominal RL vector u_RL & Projected CBF vector u* */}
      {svgArrow(
        simState.px,
        simState.py,
        clamp(simState.px + uNomX * 0.25, 34, 468),
        clamp(simState.py + uNomY * 0.25, 58, 398),
        R.plan,
        2.2,
        8,
      )}
      {shieldOn &&
        svgArrow(
          simState.px,
          simState.py,
          clamp(simState.px + uStarX * 0.25, 34, 468),
          clamp(simState.py + uStarY * 0.25, 58, 398),
          R.signal,
          2.8,
          9,
        )}

      {/* Robot Body */}
      <circle
        cx={simState.px}
        cy={simState.py}
        r={11}
        fill={collided ? R.error : qpActive ? R.fillAmber : R.fillBlue}
        stroke={collided ? R.error : R.signal}
        strokeWidth={2.2}
      />

      {/* Right Control Half-Space Visualizer & Telemetry */}
      <rect x={492} y={46} width={204} height={362} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.4} />
      <text x={506} y={66} fontFamily={MONO} fontSize={12} fill={R.world}>
        Allowed commands
      </text>

      {/* Local Control Space Half-Space diagram around center (594, 155) */}
      <circle cx={594} cy={155} r={54} fill={R.fillGreen} opacity={0.35} stroke={R.line} />
      {(() => {
        const nLen = Math.hypot(ax, ay) || 1;
        const nx = ax / nLen;
        const ny = ay / nLen;
        // Tangent vector perpendicular to normal
        const tx = -ny;
        const ty = nx;
        const shift = clamp((rhs / nLen) * 0.14, -42, 42);
        const cx = 594 + nx * shift;
        const cy = 155 + ny * shift;
        return (
          <g>
            <line
              x1={cx - tx * 52}
              y1={cy - ty * 52}
              x2={cx + tx * 52}
              y2={cy + ty * 52}
              stroke={R.error}
              strokeWidth={2}
              strokeDasharray="4 3"
            />
            {svgArrow(594, 155, 594 + clamp(uNomX * 0.18, -46, 46), 155 + clamp(uNomY * 0.18, -46, 46), R.plan, 2, 7)}
            {svgArrow(594, 155, 594 + clamp(uStarX * 0.18, -46, 46), 155 + clamp(uStarY * 0.18, -46, 46), R.signal, 2.5, 8)}
          </g>
        );
      })()}

      <Readout
        x={504}
        y={246}
        rows={[
          { label: "distance to circle", value: `${(dist - safeR).toFixed(1)} px`, color: collided ? R.error : R.goal },
          { label: "filter acts", value: qpActive ? "yes" : "no", color: qpActive ? R.plan : R.goal },
          { label: "change", value: qpDelta.toFixed(1), color: R.signal },
        ]}
      />
      <Legend
        x={504}
        y={346}
        items={[
          { color: R.signal, label: "after the filter" },
          { color: R.plan, label: "wish of the policy" },
        ]}
      />
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 12.2 · Braking in time
// ---------------------------------------------------------------------------
export function Rrl12_3() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [mu, setMu] = useState(0.28); // Surface friction (ice=0.18, dry=0.8)
  const [v0, setV0] = useState(4.2); // Approach velocity m/s
  const [dThresh, setDThresh] = useState(1.8); // Naive geometric shield threshold (m)
  const [epsRisk, setEpsRisk] = useState(0.25);
  const [playing, toggle] = useReducer((p) => !p, true);
  const [phase, setPhase] = useState(0.85);

  useRafLoop(
    (dt) => setPhase((p) => (p + dt * 0.35) % 1),
    { playing: playing && inView && !reduced },
  );

  const g = 9.81;
  const maxDecel = mu * g;
  const trueStopDist = (v0 * v0) / (2 * maxDecel);
  const possible = trueStopDist < 6; // the robot starts 6 m before the edge

  const sim = useMemo(() => {
    const startDist = 6.0; // 6 m from cliff edge (d=0 is cliff)
    const dt = 0.05;
    const simulate = (isRecoveryRL: boolean) => {
      let d = startDist;
      let v = v0;
      const pts: { t: number; d: number; v: number; braking: boolean }[] = [];
      let crashed = false;
      const margin = 1.0 + (1 - epsRisk) * 0.65; // Dynamic safety factor
      for (let i = 0; i < 65; i++) {
        const stopNeeded = (v * v) / (2 * maxDecel);
        const trigger = isRecoveryRL ? d <= stopNeeded * margin + 0.35 : d <= dThresh;
        const acc = trigger ? -maxDecel : 0; // Coast or max brake
        v = Math.max(0, v + acc * dt);
        d = d - v * dt;
        pts.push({ t: i * dt, d, v, braking: trigger });
        if (d <= 0 && v > 0.15) {
          crashed = true;
          break;
        }
        if (v <= 0.02) break;
      }
      return { pts, crashed, finalDist: Math.max(0, d) };
    };

    const naive = simulate(false);
    const rec = simulate(true);

    // Phase-plane braking boundary curve v(d) = sqrt(2 * mu * g * d)
    const boundary: [number, number][] = [];
    for (let i = 0; i <= 40; i++) {
      const dVal = (i / 40) * 6.0;
      const vSafe = Math.sqrt(2 * maxDecel * dVal);
      boundary.push([dVal, vSafe]);
    }
    return { naive, rec, boundary };
  }, [v0, dThresh, epsRisk, maxDecel]);

  const uAnim = reduced ? 0.92 : phase;
  const nIdx = Math.min(sim.naive.pts.length - 1, Math.floor(uAnim * (sim.naive.pts.length - 1)));
  const rIdx = Math.min(sim.rec.pts.length - 1, Math.floor(uAnim * (sim.rec.pts.length - 1)));
  const nCur = sim.naive.pts[nIdx];
  const rCur = sim.rec.pts[rIdx];

  const distToX = (d: number) => clamp(326 - (d / 6.0) * 280, 40, 355);

  // Phase plane mapping: x in [395..680] for d in [0..6], y in [365..95] for v in [0..6]
  const ppX = (d: number) => 406 + (clamp(d, 0, 6) / 6.0) * 274;
  const ppY = (v: number) => 365 - (clamp(v, 0, 6.2) / 6.2) * 260;

  return (
    <Stage
      innerRef={ref}
      title="Fig 12.2 · Braking in time"
      ariaLabel="Two robots drive towards an edge, one brakes at a fixed distance, the other in time"
      controls={
        <>
          <Slider label="Friction μ" min={0.15} max={0.85} step={0.05} value={mu} onChange={setMu} fmt={(v) => v.toFixed(2)} />
          <Slider label="Speed" min={2.0} max={5.5} step={0.2} value={v0} onChange={setV0} fmt={(v) => `${v.toFixed(1)} m/s`} />
          <Slider label="Fixed distance" min={0.8} max={3.5} step={0.2} value={dThresh} onChange={setDThresh} fmt={(v) => `${v.toFixed(1)} m`} />
          <Slider label="Accepted risk ε" min={0.1} max={0.5} step={0.05} value={epsRisk} onChange={setEpsRisk} fmt={(v) => v.toFixed(2)} />
          <Transport
            playing={playing}
            onPlay={toggle}
            onStep={() => setPhase((p) => (p + 0.12) % 1)}
            onReset={() => {
              setMu(0.28);
              setV0(4.2);
              setDThresh(1.8);
              setPhase(0.85);
            }}
          />
        </>
      }
    >
      {/* Left Physical Cliff Tracks */}
      <rect x={24} y={46} width={352} height={362} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.4} />
      <text x={38} y={66} fontFamily={MONO} fontSize={12} fill={R.world}>
        A slippery floor that ends at an edge
      </text>

      {/* Cliff drop zone at x > 326 */}
      <rect x={326} y={84} width={44} height={212} fill={R.fillRed} opacity={0.55} />
      <line x1={326} y1={84} x2={326} y2={296} stroke={R.error} strokeWidth={2.5} />
      <text x={348} y={102} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.error} fontWeight={600}>
                edge
      </text>

      {/* Naive threshold line */}
      <line
        x1={distToX(dThresh)}
        y1={96}
        x2={distToX(dThresh)}
        y2={175}
        stroke={R.error}
        strokeWidth={1.6}
        strokeDasharray="4 3"
      />

      {/* Track 1: Naive Geometric Threshold */}
      <line x1={42} y1={146} x2={326} y2={146} stroke={R.line} strokeWidth={4} />
      <circle
        cx={distToX(nCur.d)}
        cy={nCur.d <= 0 ? 168 : 134}
        r={11}
        fill={sim.naive.crashed && nCur.d <= 0.1 ? R.error : R.fillRed}
        stroke={R.error}
        strokeWidth={2}
      />
      <text x={44} y={114} fontFamily={MONO} fontSize={11.5} fill={R.error}>
        brakes at {dThresh.toFixed(1)} m: {sim.naive.crashed ? "falls" : "stops in time"}
      </text>

      {/* Track 2: Recovery RL Q_risk */}
      <line x1={42} y1={246} x2={326} y2={246} stroke={R.line} strokeWidth={4} />
      <circle
        cx={distToX(rCur.d)}
        cy={234}
        r={11}
        fill={rCur.braking ? R.fillGreen : R.fillBlue}
        stroke={rCur.braking ? R.goal : R.signal}
        strokeWidth={2.2}
      />
      <text x={44} y={212} fontFamily={MONO} fontSize={11.5} fill={R.signal}>
        learned warning: {!possible ? "too fast for these 6 m" : sim.rec.crashed ? "falls" : `stops ${sim.rec.finalDist.toFixed(2)} m before the edge`}
      </text>

      <Readout
        x={38}
        y={330}
        rows={[
          { label: "needed to stop", value: `${trueStopDist.toFixed(2)} m`, color: trueStopDist > dThresh ? R.error : R.goal },
          { label: "fixed distance", value: sim.naive.crashed ? "falls" : "stops in time", color: sim.naive.crashed ? R.error : R.goal },
          { label: "learned warning", value: !possible ? "6 m are not enough" : sim.rec.crashed ? "falls" : "stops in time", color: sim.rec.crashed ? R.error : R.goal },
        ]}
      />

      {/* Right Phase-Plane (d_cliff, velocity) */}
      <rect x={392} y={46} width={304} height={362} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.4} />
      <text x={406} y={66} fontFamily={MONO} fontSize={12} fill={R.world}>
        Speed at each distance
      </text>
      <line x1={406} y1={365} x2={680} y2={365} stroke={R.line} strokeWidth={1.4} />
      <line x1={406} y1={105} x2={406} y2={365} stroke={R.line} strokeWidth={1.4} />

      {/* Physics braking parabola */}
      <polyline
        fill="none"
        stroke={R.goal}
        strokeWidth={2.4}
        points={sim.boundary.map(([d, v]) => `${ppX(d).toFixed(1)},${ppY(v).toFixed(1)}`).join(" ")}
      />
      {/* Naive vertical threshold */}
      <line
        x1={ppX(dThresh)}
        y1={105}
        x2={ppX(dThresh)}
        y2={365}
        stroke={R.error}
        strokeWidth={1.8}
        strokeDasharray="4 3"
      />

      {/* Phase trajectories */}
      <polyline
        fill="none"
        stroke={R.error}
        strokeWidth={2}
        points={sim.naive.pts.map((p) => `${ppX(p.d).toFixed(1)},${ppY(p.v).toFixed(1)}`).join(" ")}
      />
      <polyline
        fill="none"
        stroke={R.signal}
        strokeWidth={2.4}
        points={sim.rec.pts.map((p) => `${ppX(p.d).toFixed(1)},${ppY(p.v).toFixed(1)}`).join(" ")}
      />
      <text x={540} y={388} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.world}>
        distance to the edge, 0 to 6 m
      </text>
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 12.4 · Is the new method really better?
// ---------------------------------------------------------------------------
export function Rrl12_4() {
  const [nSeeds, setNSeeds] = useState(5);
  const [outlierNoise, setOutlierNoise] = useState(0.3);
  const [draw, setDraw] = useState(0);
  const [view, setView] = useState<"rliable" | "ladder">("rliable");

  const stats = useMemo(() => {
    // Twenty runs of each method are drawn once; N says how many of them we have seen.
    // Now and then a run fails completely, for both methods alike.
    const rng = mulberry32(1204 + draw * 977);
    const pool = Array.from({ length: 20 }, () => {
      const one = (center: number) => {
        const z = sampleNormal(rng);
        const fails = rng() < 0.12;
        return clamp(center + z * (0.03 + 0.4 * outlierNoise) - (fails ? 1.2 * outlierNoise : 0), 0.05, 1);
      };
      return { old: one(0.6), ours: one(0.76) };
    }).slice(0, nSeeds);
    const baseScores = pool.map((p) => p.old);
    const oursScores = pool.map((p) => p.ours);

    const meanOf = (arr: number[]) => arr.reduce((a, b) => a + b, 0) / arr.length;
    const at = (sorted: number[], q: number) => sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))];
    const averages = (scores: number[]) => {
      const arr = [...scores].sort((a, b) => a - b);
      const n = arr.length;
      const lo = Math.floor(n * 0.25);
      return {
        mean: meanOf(arr),
        median: n % 2 === 1 ? arr[(n - 1) / 2] : 0.5 * (arr[n / 2 - 1] + arr[n / 2]),
        iqm: meanOf(arr.slice(lo, Math.max(lo + 1, Math.ceil(n * 0.75)))),
      };
    };
    // Bootstrap: 600 samples drawn from the runs with replacement; the middle 95% form the range
    const boot = (scores: number[]) =>
      Array.from({ length: 600 }, () => averages(scores.map(() => scores[Math.floor(rng() * scores.length)])));
    const range = (vals: number[]): [number, number] => {
      const sorted = [...vals].sort((a, b) => a - b);
      return [at(sorted, 0.025), at(sorted, 0.975)];
    };
    const bootOld = boot(baseScores);
    const bootNew = boot(oursScores);
    const kinds = (["mean", "median", "iqm"] as const).map((k) => ({
      k,
      old: averages(baseScores)[k],
      ours: averages(oursScores)[k],
      oldRange: range(bootOld.map((b) => b[k])),
      newRange: range(bootNew.map((b) => b[k])),
    }));
    const diff = averages(oursScores).iqm - averages(baseScores).iqm;
    const diffRange = range(bootNew.map((b, i) => b.iqm - bootOld[i].iqm));

    // Performance profiles P(X > tau) across tau in [0..1]
    const taus = Array.from({ length: 21 }).map((_, i) => i * 0.05);
    const profBase = taus.map((tau) => baseScores.filter((s) => s > tau).length / nSeeds);
    const profOurs = taus.map((tau) => oursScores.filter((s) => s > tau).length / nSeeds);

    return { kinds, diff, diffRange, profBase, profOurs };
  }, [nSeeds, outlierNoise, draw]);
  const signed = (v: number) => `${v < 0 ? "−" : "+"}${Math.abs(v).toFixed(2)}`;
  const clear = stats.diffRange[0] > 0;

  const ladderSteps = [
    { name: "1. A tiny task first", pass: true, detail: "Does the program learn to balance a pole, within a minute?" },
    { name: "2. Learn 16 examples by heart", pass: true, detail: "If the critic cannot do even this, the program has a mistake." },
    { name: "3. Repeat the training", pass: nSeeds >= 10, detail: `${nSeeds} repetitions. At least 10 are better.` },
    { name: "4. Look at the range of the difference", pass: clear, detail: `From ${signed(stats.diffRange[0])} to ${signed(stats.diffRange[1])}: ${clear ? "zero lies outside." : "zero lies inside, so nothing is decided yet."}` },
    { name: "5. Test on the real robot", pass: false, detail: "16 of 20 against 11 of 20: 25 points more, but the range goes from −4 to +49." },
  ];

  return (
    <Stage
      title="Fig 12.4 · Is the new method really better?"
      ariaLabel="Results of an old and a new method with ranges of uncertainty, and a checklist for experiments"
      controls={
        <>
          <Tabs
            options={[
              { id: "rliable", label: "Compare results" },
              { id: "ladder", label: "Checklist" },
            ]}
            value={view}
            onChange={setView}
          />
          <Slider label="Repetitions N" min={3} max={20} step={1} value={nSeeds} onChange={setNSeeds} />
          <Slider
            label="Chance"
            min={0.05}
            max={0.6}
            step={0.05}
            value={outlierNoise}
            onChange={setOutlierNoise}
            fmt={(v) => v.toFixed(2)}
          />
          <Btn onClick={() => setDraw((d) => d + 1)}>Repeat the study</Btn>
        </>
      }
    >
      {view === "rliable" ? (
        <>
          {/* Left: Mean vs Median vs IQM with 95% CIs */}
          <rect x={24} y={46} width={332} height={362} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.4} />
          <text x={38} y={66} fontFamily={MONO} fontSize={12} fill={R.world}>
            Three kinds of average, {nSeeds} repetitions
          </text>

          {stats.kinds.map((row, idx) => {
            const y = 112 + idx * 66;
            const sx = (v: number) => 120 + v * 210;
            return (
              <g key={row.k}>
                <text x={36} y={y + 18} fontFamily={MONO} fontSize={12} fill={R.ink}>
                  {row.k === "iqm" ? "middle half" : row.k}
                </text>
                <line x1={sx(row.oldRange[0])} y1={y + 6} x2={sx(row.oldRange[1])} y2={y + 6} stroke={R.world} strokeWidth={3} />
                <circle cx={sx(row.old)} cy={y + 6} r={5} fill={R.world} />
                <line x1={sx(row.newRange[0])} y1={y + 26} x2={sx(row.newRange[1])} y2={y + 26} stroke={R.signal} strokeWidth={3} />
                <circle cx={sx(row.ours)} cy={y + 26} r={5.5} fill={R.signal} />
              </g>
            );
          })}

          <Readout
            x={36}
            y={334}
            rows={[
              { label: "difference", value: signed(stats.diff), color: R.signal },
              { label: "its range", value: `${signed(stats.diffRange[0])} to ${signed(stats.diffRange[1])}`, color: clear ? R.goal : R.error },
              { label: "result", value: clear ? "new method is better" : "still open", color: clear ? R.goal : R.error },
            ]}
          />

          {/* Right: Performance Profile P(Score > tau) */}
          <rect x={372} y={46} width={324} height={362} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.4} />
          <text x={386} y={66} fontFamily={MONO} fontSize={12} fill={R.world}>
            Share of runs above each score
          </text>
          <line x1={402} y1={340} x2={676} y2={340} stroke={R.line} strokeWidth={1.4} />
          <line x1={402} y1={104} x2={402} y2={340} stroke={R.line} strokeWidth={1.4} />

          <polyline
            fill="none"
            stroke={R.world}
            strokeWidth={2.2}
            strokeDasharray="5 3"
            points={stats.profBase
              .map((p, i) => `${(402 + (i / 20) * 270).toFixed(1)},${(340 - p * 225).toFixed(1)}`)
              .join(" ")}
          />
          <polyline
            fill="none"
            stroke={R.signal}
            strokeWidth={2.6}
            points={stats.profOurs
              .map((p, i) => `${(402 + (i / 20) * 270).toFixed(1)},${(340 - p * 225).toFixed(1)}`)
              .join(" ")}
          />

          <text x={538} y={356} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.world}>
            score, 0 to 1
          </text>
          <Legend
            x={420}
            y={374}
            items={[
              { color: R.signal, label: "new method" },
              { color: R.world, label: "old method", dash: true },
            ]}
          />
        </>
      ) : (
        <>
          <rect x={24} y={46} width={672} height={362} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.4} />
          <text x={38} y={68} fontFamily={MONO} fontSize={12} fill={R.world}>
            Five checks before you believe a result (green: passed)
          </text>
          {ladderSteps.map((st, idx) => {
            const by = 88 + idx * 62;
            return (
              <g key={st.name}>
                <rect
                  x={38}
                  y={by}
                  width={644}
                  height={50}
                  rx={2}
                  fill={st.pass ? R.fillGreen : R.fillAmber}
                  opacity={0.42}
                  stroke={st.pass ? R.goal : R.plan}
                  strokeWidth={1.4}
                />
                <text x={52} y={by + 20} fontFamily={MONO} fontSize={12.5} fontWeight={600} fill={R.ink}>
                  {st.name}
                </text>
                <text x={52} y={by + 39} fontFamily={MONO} fontSize={11.5} fill={R.world}>
                  {st.detail}
                </text>
              </g>
            );
          })}
        </>
      )}
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 12.5 · When the network fails for a moment
// ---------------------------------------------------------------------------
type FaultType = "none" | "jitter" | "nan" | "runaway";

export function Rrl12_5() {
  const [fault, setFault] = useState<FaultType>("jitter");
  const [jitterMs, setJitterMs] = useState(30);
  const [watchdogOn, setWatchdogOn] = useState(true);

  const trace = useMemo(() => {
    // One joint (0.03 kg m2) follows commands that arrive every 20 ms. Motor loop: 1,000 steps per second.
    const simulate = (guarded: boolean) => {
      const KP = 45;
      const KD = 2;
      const wish = (ms: number) => 0.3 * Math.sin(ms * 0.05);
      let q = 0;
      let dq = 0;
      let tau = 0;
      let cur = 0;
      let prev = 0;
      let tCmd = 0;
      let bad = false;
      const taus: number[] = [];
      for (let ms = 0; ms < 100; ms++) {
        const lateBy = fault === "jitter" && ms >= 40 && ms < 40 + jitterMs;
        let cmd: number | null = (ms % 20 === 0 && !lateBy) || (fault === "jitter" && ms === 40 + jitterMs) ? wish(ms) : null;
        if (ms === 40 && fault === "nan") cmd = Number.NaN;
        if (ms === 40 && fault === "runaway") cmd = 3.2;
        if (cmd !== null) {
          bad = guarded && !(Number.isFinite(cmd) && Math.abs(cmd) < 1.5);
          if (!bad) {
            prev = cur;
            cur = cmd;
            tCmd = ms;
          }
        }
        let u: number;
        if (guarded) {
          // Watchdog (invalid, or older than 40 ms): only damp. Otherwise fill in the steps between commands.
          const target = lerp(prev, cur, clamp((ms - tCmd) / 20, 0, 1));
          u = bad || ms - tCmd > 40 ? -KD * dq : KP * (target - q) - KD * dq;
          u = tau + clamp(clamp(u, -32, 32) - tau, -1.8, 1.8);
        } else {
          u = KP * (cur - q) - KD * dq;
          u = Number.isFinite(u) ? clamp(u, -32, 32) : 32; // example: the motor driver goes to its limit
        }
        tau = u;
        dq += ((tau - 0.2 * dq) / 0.03) * 0.001;
        q += dq * 0.001;
        taus.push(tau);
      }
      const jump = Math.max(...taus.slice(1).map((v, i) => Math.abs(v - taus[i])));
      return { taus, jump, peak: Math.max(...taus.map(Math.abs)) };
    };
    const raw = simulate(false);
    const safe = watchdogOn ? simulate(true) : raw;
    return { raw, safe };
  }, [fault, jitterMs, watchdogOn]);

  const toLine = (arr: number[], scale: number) =>
    arr.map((v, i) => `${(42 + i * 6.3).toFixed(1)},${clamp(242 - v * scale, 130, 354).toFixed(1)}`).join(" ");

  return (
    <Stage
      title="Fig 12.5 · When the network fails for a moment"
      ariaLabel="The torque of a motor during a fault of the network, with and without protection"
      controls={
        <>
          <Tabs
            options={[
              { id: "jitter", label: "Too late" },
              { id: "nan", label: "Not a number" },
              { id: "runaway", label: "Far too large" },
              { id: "none", label: "No fault" },
            ]}
            value={fault}
            onChange={setFault}
          />
          {fault === "jitter" && (
            <Slider label="Delay" min={5} max={45} step={1} value={jitterMs} onChange={setJitterMs} fmt={(v) => `${v} ms`} />
          )}
          <Btn onClick={() => setWatchdogOn((v) => !v)} active={watchdogOn}>
            {watchdogOn ? "Protection: on" : "Protection: off"}
          </Btn>
        </>
      }
    >
      {/* Architecture Strip */}
      <rect x={24} y={44} width={672} height={58} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.4} />
      <text x={38} y={66} fontFamily={MONO} fontSize={12} fill={R.signal} fontWeight={600}>
        network, 50 per second
      </text>
      {svgArrow(196, 62, 262, 62, R.world, 2, 7)}
      <text x={274} y={66} fontFamily={MONO} fontSize={12} fill={R.ink} fontWeight={600}>
        latest command
      </text>
      {svgArrow(368, 62, 492, 62, R.world, 2, 7)}
      <text x={500} y={66} fontFamily={MONO} fontSize={12} fill={R.goal} fontWeight={600}>
        motor loop, 1,000 per second
      </text>
      <text x={38} y={88} fontFamily={MONO} fontSize={11} fill={R.world}>
        {fault === "jitter" ? `After 40 ms the network is ${jitterMs} ms late.` : fault === "nan" ? "After 40 ms the network returns no valid number." : fault === "runaway" ? "After 40 ms the network asks for 3.2 rad." : "The network answers every 20 ms."}
      </text>

      {/* Live 100 ms Torque Oscilloscope */}
      <rect x={24} y={114} width={672} height={294} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.4} />
      <text x={38} y={134} fontFamily={MONO} fontSize={12} fill={R.world}>
        Torque of the motor during 100 ms
      </text>

      {/* Fault window shade */}
      {fault !== "none" && (
        <rect x={42 + 40 * 6.3} y={144} width={(fault === "jitter" ? jitterMs : 20) * 6.3} height={198} fill={R.fillRed} opacity={0.42} />
      )}
      <line x1={42} y1={242} x2={672} y2={242} stroke={R.line} strokeWidth={1.3} />

      <polyline fill="none" stroke={R.error} strokeWidth={2} strokeDasharray="4 3" points={toLine(trace.raw.taus, 2.9)} />
      <polyline fill="none" stroke={R.goal} strokeWidth={2.6} points={toLine(trace.safe.taus, 2.9)} />

      <Readout
        x={38}
        y={360}
        rows={[
          { label: "unprotected", value: `peak ${trace.raw.peak.toFixed(0)} Nm, jump ${trace.raw.jump.toFixed(1)} Nm per ms`, color: R.error },
          { label: "protected", value: watchdogOn ? `peak ${trace.safe.peak.toFixed(0)} Nm, jump ${trace.safe.jump.toFixed(1)} Nm per ms` : "switched off", color: R.goal },
        ]}
      />
      <Legend
        x={440}
        y={368}
        items={[
          { color: R.goal, label: watchdogOn ? "with protection" : "protection switched off" },
          { color: R.error, label: "without protection", dash: true },
        ]}
      />
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 12.6 · Put a system together
// ---------------------------------------------------------------------------
type Embodiment = "quadruped" | "bimanual" | "humanoid";
type Regime = "locomotion" | "multimodal" | "hri";
type Budget = "sim" | "offline" | "fleet";

export function Rrl12_6() {
  const [embodiment, setEmbodiment] = useState<Embodiment>("bimanual");
  const [regime, setRegime] = useState<Regime>("multimodal");
  const [budget, setBudget] = useState<Budget>("offline");

  const arch = useMemo(() => {
    const actor =
      regime === "multimodal"
        ? budget === "fleet"
          ? "large model with RECAP"
          : budget === "offline"
            ? "Flow Q-Learning (FQL)"
            : "DPPO, last 6 steps"
        : embodiment === "humanoid"
          ? "PPO, teacher and student"
          : "PPO with mirrored data";

    const reward =
      budget === "sim"
        ? "written by a model (Eureka)"
        : budget === "fleet"
          ? "estimate of remaining time"
          : "progress in images (VIP)";

    const safety =
      regime === "hri"
        ? "barrier filter and budget"
        : embodiment === "quadruped"
          ? "learned warning"
          : "barrier filter, force limit";

    const rtos =
      budget === "fleet"
        ? "50 Hz, motors at 1 kHz"
        : "500 Hz, motors at 1 kHz";

    const evalSuite = "10 repetitions or more";

    const latencyMs =
      actor.includes("RECAP") ? 18.4 : actor.includes("DPPO") ? 11.2 : actor.includes("FQL") ? 1.8 : 1.1;
    const successEst = clamp(
      76 +
        (regime === "multimodal" && (actor.includes("FQL") || actor.includes("DPPO") || actor.includes("RECAP")) ? 14 : 6) +
        (budget === "fleet" ? 5 : budget === "sim" ? 4 : 2),
      65,
      97,
    );
    const violRate = safety.includes("barrier") ? 0.3 : 1.4;

    return { actor, reward, safety, rtos, evalSuite, latencyMs, successEst, violRate };
  }, [embodiment, regime, budget]);

  const boxes = [
    { step: "1. Reward", val: arch.reward, ch: "Chapters 4 and 11", x: 36, y: 84, color: R.plan },
    { step: "2. Learning method", val: arch.actor, ch: regime === "multimodal" ? "Chapter 11" : "Chapters 2 and 7", x: 256, y: 84, color: R.signal },
    { step: "3. Safety", val: arch.safety, ch: "Chapter 12", x: 476, y: 84, color: R.goal },
    { step: "4. On the robot", val: arch.rtos, ch: "Chapter 12", x: 140, y: 214, color: R.signal },
    { step: "5. Test", val: arch.evalSuite, ch: "Chapter 12", x: 390, y: 214, color: R.plan },
  ];

  return (
    <Stage
      title="Fig 12.6 · Put a system together"
      ariaLabel="Five boxes that name a reward, a learning method, a safety measure, a motor loop and a test for the chosen robot"
      controls={
        <>
          <Tabs
            options={[
              { id: "quadruped", label: "Four legs" },
              { id: "bimanual", label: "Two arms" },
              { id: "humanoid", label: "Humanoid" },
            ]}
            value={embodiment}
            onChange={setEmbodiment}
          />
          <Tabs
            options={[
              { id: "locomotion", label: "Walk" },
              { id: "multimodal", label: "Handle objects" },
              { id: "hri", label: "Work near people" },
            ]}
            value={regime}
            onChange={setRegime}
          />
          <Tabs
            options={[
              { id: "sim", label: "Simulation" },
              { id: "offline", label: "Recordings, then practice" },
              { id: "fleet", label: "Many robots" },
            ]}
            value={budget}
            onChange={setBudget}
          />
        </>
      }
    >
      <rect x={24} y={44} width={672} height={364} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.4} />
      <text x={38} y={64} fontFamily={MONO} fontSize={12} fill={R.world}>
        A possible combination for your choice
      </text>

      {svgArrow(232, 126, 256, 126, R.world, 2, 7)}
      {svgArrow(452, 126, 476, 126, R.world, 2, 7)}
      {svgArrow(568, 168, 250, 214, R.world, 2, 7)}
      {svgArrow(336, 256, 390, 256, R.world, 2, 7)}

      {boxes.map((b) => (
        <g key={b.step}>
          <rect x={b.x} y={b.y} width={196} height={84} rx={2} fill={R.card} stroke={b.color} strokeWidth={1.8} />
          <text x={b.x + 10} y={b.y + 20} fontFamily={MONO} fontSize={11} fill={R.world}>
            {b.step}
          </text>
          <text x={b.x + 10} y={b.y + 44} fontFamily={MONO} fontSize={11.5} fontWeight={600} fill={b.color}>
            {b.val}
          </text>
          <text x={b.x + 10} y={b.y + 68} fontFamily={MONO} fontSize={11} fill={R.world}>
            {b.ch}
          </text>
        </g>
      ))}

      {/* Bottom Scorecard */}
      <line x1={38} y1={322} x2={682} y2={322} stroke={R.line} strokeWidth={1.2} />
      <Readout
        x={38}
        y={348}
        rows={[
          { label: "time per action", value: `${arch.latencyMs.toFixed(1)} ms, invented`, color: R.signal },
          { label: "success", value: `about ${arch.successEst}%, invented`, color: R.goal },
        ]}
      />
      <Readout
        x={370}
        y={348}
        rows={[
          { label: "limits broken", value: `${arch.violRate.toFixed(1)}%, invented`, color: arch.violRate < 0.5 ? R.goal : R.plan },
          { label: "motor loop", value: "1,000 per second", color: R.ink },
        ]}
      />
    </Stage>
  );
}
