"use client";

import { useMemo, useReducer, useState } from "react";
import {
  R,
  MONO,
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
// Chapter 4 · Rewards and exploration
// Six interactive figures (rrl-4-1 .. rrl-4-6).
// ===========================================================================

function sampleNormal(rng: () => number): number {
  const u1 = Math.max(rng(), 1e-6);
  const u2 = rng();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

// ---------------------------------------------------------------------------
// Fig 4.1 · A helpful hint, or a loophole?
// ---------------------------------------------------------------------------
type ShapingMode = "nonpot" | "pbrs" | "sparse";

export function Rrl4_1() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [mode, setMode] = useState<ShapingMode>("pbrs");
  const [gamma, setGamma] = useState(0.96);
  const [playing, toggle] = useReducer((p) => !p, true);
  const [step, setStep] = useState(40);

  useRafLoop(
    (dt) => setStep((s) => (s + dt * 18) % 90),
    { playing: playing && inView && !reduced },
  );

  const tStep = reduced ? 60 : step;
  const maxT = 90;

  // 2-link arm base & puck goal in left workspace [28..388, 96..388]
  const baseX = 92;
  const baseY = 336;
  const startPuck = { x: 162, y: 274 };
  const goalPuck = { x: 326, y: 158 };

  const sim = useMemo(() => {
    const pts: {
      t: number;
      x: number;
      y: number;
      trueR: number;
      shapedR: number;
      cumShaped: number;
      cumTrue: number;
    }[] = [];

    let cumShaped = 0;
    let cumTrue = 0;
    const rng = mulberry32(4102 + Math.round(gamma * 100));

    for (let t = 0; t <= maxT; t++) {
      let x = startPuck.x;
      let y = startPuck.y;

      if (mode === "nonpot") {
        // Approaches near goal, then orbits around radius 42px to farm positive proximity reward forever
        if (t < 24) {
          const u = t / 24;
          x = lerp(startPuck.x, goalPuck.x - 42, u);
          y = lerp(startPuck.y, goalPuck.y + 18, u);
        } else {
          const ang = (t - 24) * 0.24;
          x = goalPuck.x + 42 * Math.cos(ang + Math.PI);
          y = goalPuck.y + 42 * Math.sin(ang + Math.PI);
        }
      } else if (mode === "pbrs") {
        // Exact PBRS preserves optimal policy: pushes puck smoothly straight into goal by t=36, then terminates
        const u = clamp(t / 36, 0, 1);
        const ease = 1 - Math.pow(1 - u, 2);
        x = lerp(startPuck.x, goalPuck.x, ease);
        y = lerp(startPuck.y, goalPuck.y, ease);
      } else {
        // Sparse only: noisy random drift failing to reach goal consistently
        const u = clamp(t / maxT, 0, 1);
        x = startPuck.x + 55 * Math.sin(u * 3.1) + sampleNormal(rng) * 3;
        y = startPuck.y - 45 * u + sampleNormal(rng) * 3;
      }

      const dist = Math.hypot(x - goalPuck.x, y - goalPuck.y) / 100;
      const prev = pts[pts.length - 1];
      const prevDist = prev ? Math.hypot(prev.x - goalPuck.x, prev.y - goalPuck.y) / 100 : dist;

      const reached = dist < 0.12;
      const trueR = reached && (!prev || Math.hypot(prev.x - goalPuck.x, prev.y - goalPuck.y) / 100 >= 0.12) ? 10.0 : -0.05;

      // Shaping term F
      let F = 0;
      if (mode === "nonpot") {
        // Buggy dense positive proximity bonus F(s) = +1.4 - 0.8*dist
        F = Math.max(0, 1.4 - 0.8 * dist);
      } else if (mode === "pbrs") {
        // Exact Ng-Harada-Russell PBRS: F(s,s') = gamma * Phi(s') - Phi(s), Phi(s) = -4*dist
        const phiNext = -4.0 * dist;
        const phiCurr = -4.0 * prevDist;
        F = gamma * phiNext - phiCurr;
      }

      const shapedR = trueR + F;
      const disc = Math.pow(gamma, t);
      cumShaped += disc * shapedR;
      cumTrue += disc * trueR;
      pts.push({ t, x, y, trueR, shapedR, cumShaped, cumTrue });
    }

    const snap = pts[clamp(Math.floor(tStep), 0, pts.length - 1)];
    const reachedGoal = pts.some((p) => Math.hypot(p.x - goalPuck.x, p.y - goalPuck.y) < 14);
    // Cycle integral over t=30..60
    const cycleDelta = pts[60].cumShaped - pts[30].cumShaped;

    return { pts, snap, reachedGoal, cycleDelta };
  }, [mode, gamma, tStep, startPuck.x, startPuck.y, goalPuck.x, goalPuck.y]);

  // Solve 2-link arm IK to reach current puck position
  const L1 = 152;
  const L2 = 148;
  const dx = sim.snap.x - baseX;
  const dy = sim.snap.y - baseY;
  const d = clamp(Math.hypot(dx, dy), 24, L1 + L2 - 2);
  const ang = Math.atan2(dy, dx);
  const cosQ = clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1);
  const q1 = ang - Math.acos(cosQ);
  const elbowX = baseX + L1 * Math.cos(q1);
  const elbowY = baseY + L1 * Math.sin(q1);

  // Right chart coordinates
  const rx0 = 414;
  const rx1 = 696;
  const ry0 = 104;
  const ry1 = 382;
  const mapT = (t: number) => lerp(rx0 + 8, rx1 - 8, t / maxT);
  const mapRet = (v: number) => lerp(ry1 - 16, ry0 + 26, clamp((v + 2) / 28, 0, 1));

  return (
    <Stage
      innerRef={ref}
      title="Fig 4.1 · A helpful hint, or a loophole?"
      ariaLabel={`Mode ${mode}: discounted shaped return ${sim.snap.cumShaped.toFixed(1)}, true task return ${sim.snap.cumTrue.toFixed(1)}, goal reached ${sim.reachedGoal}`}
      controls={
        <>
          <Transport
            playing={playing}
            onPlay={toggle}
            onStep={() => setStep((s) => (s + 8) % maxT)}
            onReset={() => {
              setMode("pbrs");
              setGamma(0.96);
              setStep(40);
            }}
          />
          <Tabs
            options={[
              { id: "nonpot", label: "Bonus for being near" },
              { id: "pbrs", label: "Bonus for getting nearer" },
              { id: "sparse", label: "Goal reward only" },
            ]}
            value={mode}
            onChange={setMode}
          />
          <Slider label="Discount γ" min={0.9} max={0.99} step={0.01} value={gamma} onChange={setGamma} fmt={(v) => v.toFixed(2)} />
        </>
      }
    >
      <Readout
        y={20}
        rows={[
          { label: "goal reached", value: sim.reachedGoal ? "yes" : "no", color: sim.reachedGoal ? R.goal : R.error },
          { label: "with bonus", value: sim.snap.cumShaped.toFixed(2), color: R.plan },
          { label: "real task only", value: sim.snap.cumTrue.toFixed(2), color: sim.snap.cumTrue > 1 ? R.goal : R.error },
          { label: "bonus, steps 30–60", value: `${sim.cycleDelta >= 0 ? "+" : ""}${sim.cycleDelta.toFixed(2)}`, color: sim.cycleDelta > 0.2 ? R.error : R.goal },
        ]}
      />
      <Legend
        x={506}
        y={24}
        items={[
          { color: R.plan, label: "reward with bonus" },
          { color: R.goal, label: "reward of the real task", dash: true },
          { color: R.signal, label: "path of the puck" },
        ]}
      />

      {/* Left Panel: 2-Link Arm & Puck Arena */}
      <rect x={28} y={102} width={362} height={286} rx={2} fill={R.card} stroke={R.line} />

      {/* Shaping potential contour rings around goal */}
      {[52, 38].map((rad) => (
        <circle key={rad} cx={goalPuck.x} cy={goalPuck.y} r={rad} fill="none" stroke={R.goal} strokeDasharray="3 4" opacity={0.28} />
      ))}
      <circle cx={goalPuck.x} cy={goalPuck.y} r={14} fill={R.fillGreen} stroke={R.goal} strokeWidth={2} />
      <text x={goalPuck.x} y={goalPuck.y - 22} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.goal}>
        goal (+10)
      </text>

      {/* Puck rollout path */}
      <path
        d={sim.pts.slice(0, Math.floor(tStep) + 1).map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ")}
        fill="none"
        stroke={mode === "nonpot" ? R.error : R.signal}
        strokeWidth={2.2}
        opacity={0.85}
      />

      {/* 2-Link Manipulator */}
      <line x1={baseX} y1={baseY} x2={elbowX} y2={elbowY} stroke={R.ink} strokeWidth={7} strokeLinecap="round" opacity={0.78} />
      <line x1={elbowX} y1={elbowY} x2={sim.snap.x} y2={sim.snap.y} stroke={R.signal} strokeWidth={5.5} strokeLinecap="round" />
      <circle cx={baseX} cy={baseY} r={7} fill={R.ink} />
      <circle cx={elbowX} cy={elbowY} r={5.5} fill={R.card} stroke={R.ink} strokeWidth={2} />

      {/* Puck */}
      <circle cx={sim.snap.x} cy={sim.snap.y} r={9} fill={mode === "nonpot" ? R.error : R.plan} stroke={R.card} strokeWidth={2} />
      <text x={209} y={376} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.world}>
        {mode === "nonpot"
          ? "The puck circles the goal and collects the bonus."
          : mode === "pbrs"
            ? "Circling gains nothing, so the puck goes to the goal."
            : "No hint: the puck wanders without direction."}
      </text>

      {/* Right Panel: Discounted Shaped vs True Return */}
      <rect x={rx0} y={ry0} width={rx1 - rx0} height={ry1 - ry0} rx={2} fill={R.card} stroke={R.line} />
      <text x={(rx0 + rx1) / 2} y={ry0 + 18} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.ink}>
        Reward collected so far (discounted)
      </text>
      <line x1={rx0} y1={mapRet(0)} x2={rx1} y2={mapRet(0)} stroke={R.line} />
      <path
        d={sim.pts.map((p, i) => `${i === 0 ? "M" : "L"}${mapT(p.t).toFixed(1)},${mapRet(p.cumShaped).toFixed(1)}`).join(" ")}
        fill="none"
        stroke={R.plan}
        strokeWidth={2.4}
      />
      <path
        d={sim.pts.map((p, i) => `${i === 0 ? "M" : "L"}${mapT(p.t).toFixed(1)},${mapRet(p.cumTrue).toFixed(1)}`).join(" ")}
        fill="none"
        stroke={R.goal}
        strokeWidth={2.2}
        strokeDasharray="5 3"
      />
      <line x1={mapT(tStep)} y1={ry0 + 26} x2={mapT(tStep)} y2={ry1 - 10} stroke={R.ink} strokeDasharray="2 3" opacity={0.5} />
      <circle cx={mapT(tStep)} cy={mapRet(sim.snap.cumShaped)} r={4.5} fill={R.plan} />
      <circle cx={mapT(tStep)} cy={mapRet(sim.snap.cumTrue)} r={4.5} fill={R.goal} />
      <text x={(rx0 + rx1) / 2} y={ry1 + 18} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.world}>
        Step of the attempt, 0 to 90
      </text>
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 4.2 · Accurate, smooth, gentle: weighing several wishes
// ---------------------------------------------------------------------------
type KernelKind = "gaussian" | "cauchy" | "linear";

export function Rrl4_2() {
  const { ref } = useStageVisibility();
  const [kernel, setKernel] = useState<KernelKind>("cauchy");
  const [sigma, setSigma] = useState(0.25);
  const [wJerk, setWJerk] = useState(0.18);
  const [wTorque, setWTorque] = useState(0.06);
  const [aliveBonus, setAliveBonus] = useState(0.1);

  const sim = useMemo(() => {
    // A joint (0.02 s per step, 80 steps) follows a simple controller with three numbers:
    // the angle it aims at (g), its stiffness (kp) and how strongly it filters its command (al).
    // The learner starts almost at rest, tries small changes of these numbers and keeps a change
    // only if the weighted reward becomes larger.
    const N = 80;
    const dt = 0.02;
    const rng = mulberry32(4207);
    const noise = Array.from({ length: N }, () => (rng() - 0.5) * 0.12); // sensor noise in rad
    const kern = (e: number) =>
      kernel === "gaussian"
        ? Math.exp(-(e * e) / (sigma * sigma))
        : kernel === "cauchy"
          ? 1 / (1 + (e * e) / (sigma * sigma))
          : Math.max(0, 1 - Math.abs(e) / (sigma * 2.2));

    type Ctl = { g: number; kp: number; al: number };
    const roll = (c: Ctl) => {
      const kd = 1.2 * Math.sqrt(c.kp * 0.35);
      const trace: { t: number; q: number; tau: number }[] = [];
      let q = 0;
      let qDot = 0;
      let tau = 0;
      let alive = 1; // chance that the attempt has not ended yet; every movement carries a small risk
      let ret = 0;
      let jerk = 0;
      let err = 0;
      for (let i = 0; i < N; i++) {
        const want = clamp(2 * c.g + c.kp * (c.g - q - noise[i]) - kd * qDot, -12, 12);
        const next = tau + c.al * (want - tau);
        const change = next - tau;
        tau = next;
        qDot += ((tau - 1.4 * qDot - 2.0 * q) / 0.35) * dt;
        q += qDot * dt;
        const e = 1 - q;
        alive *= Math.exp(-0.2 * Math.abs(qDot) * dt);
        ret += alive * (kern(e) - wJerk * change * change - wTorque * (tau / 4) ** 2 + aliveBonus);
        jerk += change * change;
        if (i >= 10) err += Math.abs(e) / (N - 10);
        trace.push({ t: i * dt, q, tau });
      }
      return { trace, ret: ret / N, shake: Math.sqrt(jerk / N), err };
    };

    let ctl: Ctl = { g: 0.05, kp: 6, al: 0.6 };
    let best = roll(ctl);
    for (let n = 0; n < 120; n++) {
      let better: Ctl | null = null;
      for (const [dg, dk, da] of [[0.05, 0, 0], [-0.05, 0, 0], [0, 2, 0], [0, -2, 0], [0, 0, 0.1], [0, 0, -0.1]]) {
        const c = { g: clamp(ctl.g + dg, 0, 1.1), kp: clamp(ctl.kp + dk, 2, 40), al: clamp(ctl.al + da, 0.1, 1) };
        const r = roll(c);
        if (r.ret > best.ret + 1e-6) {
          best = r;
          better = c;
        }
      }
      if (!better) break;
      ctl = better;
    }
    const trace = best.trace;
    const freezeTrap = ctl.g < 0.1;

    // Strength of the torque changes at 16 frequencies up to 25 Hz (half of the 50 steps per second)
    const meanTau = trace.reduce((acc, p) => acc + p.tau, 0) / N;
    const bins = Array.from({ length: 16 }, (_, k) => {
      const freqIdx = Math.round((k + 1) * 2.5);
      let re = 0;
      let im = 0;
      for (let n = 0; n < N; n++) {
        const phi = (2 * Math.PI * freqIdx * n) / N;
        re += (trace[n].tau - meanTau) * Math.cos(phi);
        im -= (trace[n].tau - meanTau) * Math.sin(phi);
      }
      return { mag: Math.hypot(re, im) / N };
    });

    // Tracking kernel curve over error e in [-1.2, 1.2]
    const kCurve = Array.from({ length: 49 }, (_, idx) => {
      const e = -1.2 + (2.4 * idx) / 48;
      const r = kern(e);
      return { e, r };
    });

    const trackScore = 100 * clamp(1 - best.err, 0, 1);
    const chatterScore = best.shake;

    return { trace, bins, kCurve, freezeTrap, trackScore, chatterScore };
  }, [kernel, sigma, wJerk, wTorque, aliveBonus]);

  // Top-Left: Joint Step Response
  const tx0 = 36;
  const tx1 = 380;
  const ty0 = 96;
  const ty1 = 236;
  const mapT = (t: number) => lerp(tx0 + 8, tx1 - 8, t / 1.58);
  const mapQ = (q: number) => lerp(ty1 - 14, ty0 + 24, clamp((q + 0.1) / 1.4, 0, 1));

  // Bottom-Left: Torque Chatter FFT Spectrum
  const fx0 = 36;
  const fx1 = 380;
  const fy0 = 256;
  const fy1 = 392;

  // Right-Top: Tracking Kernel Shape
  const kx0 = 408;
  const kx1 = 696;
  const ky0 = 96;
  const ky1 = 236;

  // Right-Bottom: Pareto Tracking vs Energy/Chatter
  const px0 = 408;
  const px1 = 696;
  const py0 = 256;
  const py1 = 392;

  return (
    <Stage
      innerRef={ref}
      title="Fig 4.2 · Accurate, smooth, gentle: weighing several wishes"
      ariaLabel={`Kernel ${kernel} sigma=${sigma.toFixed(2)}, tracking ${sim.trackScore.toFixed(0)}%, chatter ${sim.chatterScore.toFixed(2)}, freezeTrap=${sim.freezeTrap}`}
      controls={
        <>
          <Tabs
            options={[
              { id: "gaussian", label: "Gaussian" },
              { id: "cauchy", label: "Cauchy" },
              { id: "linear", label: "Linear" },
            ]}
            value={kernel}
            onChange={setKernel}
          />
          <Slider label="Width σ" min={0.1} max={0.6} step={0.05} value={sigma} onChange={setSigma} fmt={(v) => v.toFixed(2)} />
          <Slider label="Smoothness" min={0.0} max={0.45} step={0.03} value={wJerk} onChange={setWJerk} fmt={(v) => v.toFixed(2)} />
          <Slider label="Low torque" min={0.0} max={0.25} step={0.02} value={wTorque} onChange={setWTorque} fmt={(v) => v.toFixed(2)} />
          <Slider label="Alive bonus" min={0.0} max={1.0} step={0.1} value={aliveBonus} onChange={setAliveBonus} fmt={(v) => v.toFixed(1)} />
        </>
      }
    >
      <Readout
        rows={[
          { label: "accuracy", value: `${sim.trackScore.toFixed(0)}%`, color: sim.trackScore > 75 ? R.goal : R.error },
          { label: "shaking", value: `${sim.chatterScore.toFixed(2)}`, color: sim.chatterScore > 0.8 ? R.error : R.goal },
          { label: "result", value: sim.freezeTrap ? "robot stays still" : sim.chatterScore > 0.8 ? "shaking joint" : "smooth", color: sim.freezeTrap || sim.chatterScore > 0.8 ? R.error : R.goal },
        ]}
      />
      <Legend
        x={506}
        y={24}
        items={[
          { color: R.signal, label: "joint angle" },
          { color: R.goal, label: "target angle", dash: true },
          { color: R.error, label: "too much shaking" },
        ]}
      />

      {/* Top-Left: Joint Step Response */}
      <rect x={tx0} y={ty0} width={tx1 - tx0} height={ty1 - ty0} rx={2} fill={R.card} stroke={R.line} />
      <text x={tx0 + 10} y={ty0 + 16} fontFamily={MONO} fontSize={11} fill={R.ink}>
        Joint angle over time (target 1.0 rad)
      </text>
      <line x1={tx0} y1={mapQ(1.0)} x2={tx1} y2={mapQ(1.0)} stroke={R.goal} strokeDasharray="4 3" />
      <path
        d={sim.trace.map((p, i) => `${i === 0 ? "M" : "L"}${mapT(p.t).toFixed(1)},${mapQ(p.q).toFixed(1)}`).join(" ")}
        fill="none"
        stroke={sim.freezeTrap ? R.error : R.signal}
        strokeWidth={2.4}
      />

      {/* Bottom-Left: Torque FFT Spectrum */}
      <rect x={fx0} y={fy0} width={fx1 - fx0} height={fy1 - fy0} rx={2} fill={R.card} stroke={R.line} />
      <text x={fx0 + 10} y={fy0 + 16} fontFamily={MONO} fontSize={11} fill={R.ink}>
        Changes of the motor torque, 1.6 to 25 Hz
      </text>
      {sim.bins.map((b, idx) => {
        const bx = lerp(fx0 + 18, fx1 - 22, idx / 15);
        const bh = clamp(b.mag * 260, 2, fy1 - fy0 - 34);
        const isHighFreq = idx >= 7;
        return (
          <rect
            key={idx}
            x={bx - 6}
            y={fy1 - 12 - bh}
            width={12}
            height={bh}
            rx={2}
            fill={isHighFreq && bh > 18 ? R.error : R.plan}
            opacity={0.85}
          />
        );
      })}

      {/* Right-Top: Tracking Kernel Shape */}
      <rect x={kx0} y={ky0} width={kx1 - kx0} height={ky1 - ky0} rx={2} fill={R.card} stroke={R.line} />
      <text x={kx0 + 10} y={ky0 + 16} fontFamily={MONO} fontSize={11} fill={R.ink}>
        Reward for each error e (σ = {sigma.toFixed(2)})
      </text>
      <path
        d={sim.kCurve.map((p, i) => `${i === 0 ? "M" : "L"}${lerp(kx0 + 14, kx1 - 14, (p.e + 1.2) / 2.4).toFixed(1)},${lerp(ky1 - 26, ky0 + 28, p.r).toFixed(1)}`).join(" ")}
        fill="none"
        stroke={R.goal}
        strokeWidth={2.5}
      />
      <text x={(kx0 + kx1) / 2} y={ky1 - 8} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.world}>
        e from −1.2 to +1.2
      </text>

      {/* Right-Bottom: Pareto Frontier */}
      <rect x={px0} y={py0} width={px1 - px0} height={py1 - py0} rx={2} fill={R.card} stroke={R.line} />
      <text x={px0 + 10} y={py0 + 16} fontFamily={MONO} fontSize={11} fill={R.ink}>
        Accuracy against shaking
      </text>
      <path
        d={`M${px0 + 28},${py0 + 36} Q${px0 + 72},${py1 - 32} ${px1 - 24},${py1 - 28}`}
        fill="none"
        stroke={R.line}
        strokeWidth={2}
        strokeDasharray="4 3"
      />
      <circle
        cx={lerp(px0 + 24, px1 - 24, sim.trackScore / 100)}
        cy={lerp(py1 - 30, py0 + 34, clamp(sim.chatterScore / 1.6, 0, 1))}
        r={7}
        fill={sim.freezeTrap || sim.chatterScore > 0.8 ? R.error : R.goal}
        stroke={R.card}
        strokeWidth={2}
      />
      <text x={(px0 + px1) / 2} y={py1 - 7} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.world}>
        Better accuracy to the right, less shaking below
      </text>
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 4.3 · A miss is a hit on another target
// ---------------------------------------------------------------------------
type HerStrat = "none" | "final" | "future" | "episode";

export function Rrl4_3() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [strat, setStrat] = useState<HerStrat>("future");
  const [kFuture, setKFuture] = useState(4);
  const [playing, toggle] = useReducer((p) => !p, true);
  const [epoch, setEpoch] = useState(25);

  useRafLoop(
    (dt) => setEpoch((e) => (e + dt * 12) % 50),
    { playing: playing && inView && !reduced },
  );

  const curEp = reduced ? 36 : epoch;

  const sim = useMemo(() => {
    const rng = mulberry32(4305 + kFuture);
    const start = { x: 86, y: 318 };
    const goal = { x: 332, y: 142 };

    // 5 failed rollouts that missed goal but reached distinct achieved points
    const rollouts = Array.from({ length: 5 }, (_, rIdx) => {
      const ang = -0.78 + (rIdx - 2) * 0.24;
      const len = 135 + rIdx * 16;
      const pts: { x: number; y: number }[] = [];
      for (let t = 0; t <= 8; t++) {
        const u = t / 8;
        pts.push({
          x: start.x + len * u * Math.cos(ang) + sampleNormal(rng) * 3,
          y: start.y + len * u * Math.sin(ang) + sampleNormal(rng) * 3,
        });
      }
      return pts;
    });

    // Selected rollout & transition t=3 for relabeling demonstration
    const focusR = rollouts[2];
    const tFocus = 3;
    const relabeledTargets: { x: number; y: number }[] = [];
    if (strat === "final") {
      relabeledTargets.push(focusR[focusR.length - 1]);
    } else if (strat === "future") {
      for (let k = 0; k < Math.min(kFuture, 4); k++) {
        relabeledTargets.push(focusR[Math.min(focusR.length - 1, tFocus + 1 + k)]);
      }
    } else if (strat === "episode") {
      relabeledTargets.push(rollouts[0][5], rollouts[1][7], rollouts[4][6]);
    }

    // 8x8 Goal-Conditioned Value Heatmap V(s0, g) over workspace
    const heat: { gx: number; gy: number; v: number }[] = [];
    const epFrac = curEp / 50;
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const gx = 0.08 + (c / 7) * 0.84;
        const gy = 0.08 + (r / 7) * 0.84;
        const distFromAchieved = Math.hypot(gx - 0.55, gy - 0.45);
        let v = -1.0;
        if (strat === "none") {
          v = -0.96;
        } else if (strat === "final") {
          v = clamp(-0.92 + epFrac * 0.85 * Math.exp(-Math.pow(distFromAchieved / 0.25, 2)), -1, 0);
        } else if (strat === "future") {
          v = clamp(-0.88 + epFrac * 0.95 * Math.exp(-Math.pow(distFromAchieved / (0.32 + 0.05 * kFuture), 2)), -1, 0);
        } else {
          v = clamp(-0.9 + epFrac * 0.65 * Math.exp(-Math.pow(distFromAchieved / 0.3, 2)), -1, 0);
        }
        heat.push({ gx, gy, v });
      }
    }

    // Success curve over 50 epochs
    const succCurve = Array.from({ length: 26 }, (_, i) => {
      const e = i * 2;
      const f = e / 50;
      const succ =
        strat === "none"
          ? 0.02
          : strat === "final"
            ? 0.72 * (1 - Math.exp(-f * 3.1))
            : strat === "future"
              ? (0.91 + 0.015 * kFuture) * (1 - Math.exp(-f * (3.6 + 0.4 * kFuture)))
              : 0.54 * (1 - Math.exp(-f * 2.4));
      return { e, succ: clamp(succ, 0, 0.98) };
    });

    const curSucc = succCurve[clamp(Math.floor(curEp / 2), 0, succCurve.length - 1)].succ;
    const positiveRatio =
      strat === "none" ? 0 : strat === "final" ? 12 : strat === "future" ? 12 * kFuture : 22;

    return { start, goal, rollouts, focusR, tFocus, relabeledTargets, heat, succCurve, curSucc, positiveRatio };
  }, [strat, kFuture, curEp]);

  // Right-top: 8x8 Q-value grid
  const hx0 = 420;
  const hy0 = 98;
  const hSize = 152;
  const cellW = hSize / 8;

  // Right-bottom: Success rate chart
  const sx0 = 420;
  const sx1 = 696;
  const sy0 = 282;
  const sy1 = 388;

  return (
    <Stage
      innerRef={ref}
      title="Fig 4.3 · A miss is a hit on another target"
      ariaLabel={`HER strategy ${strat}, positive transition ratio ${sim.positiveRatio}%, success rate ${(sim.curSucc * 100).toFixed(0)}%`}
      controls={
        <>
          <Transport
            playing={playing}
            onPlay={toggle}
            onStep={() => setEpoch((e) => (e + 5) % 50)}
            onReset={() => {
              setStrat("future");
              setKFuture(4);
              setEpoch(25);
            }}
          />
          <Tabs
            options={[
              { id: "none", label: "No relabeling" },
              { id: "final", label: "Final" },
              { id: "future", label: "Future" },
              { id: "episode", label: "Episode" },
            ]}
            value={strat}
            onChange={setStrat}
          />
          <Slider label="New goals per step k" min={1} max={8} step={1} value={kFuture} onChange={setKFuture} />
        </>
      }
    >
      <Readout
        rows={[
          { label: "steps that count", value: `${sim.positiveRatio}%`, color: sim.positiveRatio > 0 ? R.goal : R.error },
          { label: "success rate", value: `${(sim.curSucc * 100).toFixed(0)}%`, color: sim.curSucc > 0.6 ? R.goal : R.error },
          { label: "epoch", value: `${Math.round(curEp)} of 50`, color: R.signal },
        ]}
      />
      <Legend
        x={506}
        y={24}
        items={[
          { color: R.error, label: "missed attempt" },
          { color: R.goal, label: "goal, new goals" },
          { color: R.signal, label: "step being relabeled" },
        ]}
      />

      {/* Left Arena: Planar Pusher Rollouts & Relabeling Arcs */}
      <rect x={28} y={98} width={368} height={290} rx={2} fill={R.card} stroke={R.line} />
      {sim.rollouts.map((ro, idx) => (
        <g key={idx}>
          <path
            d={ro.map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ")}
            fill="none"
            stroke={idx === 2 ? R.signal : R.error}
            strokeWidth={idx === 2 ? 2.4 : 1.5}
            opacity={idx === 2 ? 0.95 : 0.45}
          />
          <circle cx={ro[ro.length - 1].x} cy={ro[ro.length - 1].y} r={4} fill={R.plan} opacity={0.85} />
        </g>
      ))}

      {/* Relabeling arrows from s_t to virtual goal g' */}
      {sim.relabeledTargets.map((gt, idx) => {
        const sPt = sim.focusR[sim.tFocus];
        return (
          <g key={idx}>
            {svgArrow(sPt.x, sPt.y, gt.x, gt.y, R.goal, 1.8, 6)}
            <circle cx={gt.x} cy={gt.y} r={6} fill="none" stroke={R.goal} strokeWidth={2} />
          </g>
        );
      })}

      {/* Start and Desired Goal */}
      <circle cx={sim.start.x} cy={sim.start.y} r={8} fill={R.ink} />
      <text x={sim.start.x} y={sim.start.y + 18} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.ink}>start</text>
      <circle cx={sim.focusR[sim.tFocus].x} cy={sim.focusR[sim.tFocus].y} r={5.5} fill={R.signal} stroke={R.card} strokeWidth={1.5} />
      <circle cx={sim.goal.x} cy={sim.goal.y} r={12} fill={R.fillGreen} stroke={R.goal} strokeWidth={2} />
      <text x={sim.goal.x} y={sim.goal.y - 16} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.goal}>
        intended goal
      </text>
      <text x={212} y={376} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.world}>
        {strat === "none" ? "Every step earns −1. Nothing to learn from." : "Places the puck did reach become new goals."}
      </text>

      {/* Right-Top: Goal-Conditioned Value Heatmap V(s0, g) */}
      <rect x={hx0} y={hy0} width={276} height={172} rx={2} fill={R.card} stroke={R.line} />
      <text x={hx0 + 10} y={hy0 + 16} fontFamily={MONO} fontSize={11} fill={R.ink}>
        Value of each goal (green: reachable)
      </text>
      {sim.heat.map((h, idx) => {
        const col = idx % 8;
        const row = Math.floor(idx / 8);
        const normV = clamp((h.v + 1) / 1, 0, 1);
        return (
          <rect
            key={idx}
            x={hx0 + 62 + col * cellW}
            y={hy0 + 22 + row * (cellW * 0.9)}
            width={cellW - 2}
            height={cellW * 0.9 - 2}
            rx={2}
            fill={normV > 0.35 ? R.goal : R.error}
            opacity={0.18 + normV * 0.78}
          />
        );
      })}

      {/* Right-Bottom: Task Success Rate Curve */}
      <rect x={sx0} y={sy0} width={sx1 - sx0} height={sy1 - sy0} rx={2} fill={R.card} stroke={R.line} />
      <text x={sx0 + 10} y={sy0 + 16} fontFamily={MONO} fontSize={11} fill={R.ink}>
        Success rate over 50 epochs
      </text>
      <path
        d={sim.succCurve.map((p, i) => `${i === 0 ? "M" : "L"}${lerp(sx0 + 10, sx1 - 10, p.e / 50).toFixed(1)},${lerp(sy1 - 10, sy0 + 26, p.succ).toFixed(1)}`).join(" ")}
        fill="none"
        stroke={strat === "none" ? R.error : R.goal}
        strokeWidth={2.4}
      />
      <circle cx={lerp(sx0 + 10, sx1 - 10, curEp / 50)} cy={lerp(sy1 - 10, sy0 + 26, sim.curSucc)} r={4.5} fill={R.signal} />
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 4.4 · Levels of difficulty for walking robots
// ---------------------------------------------------------------------------
type CurrMode = "adaptive" | "fixed" | "nodemote";

export function Rrl4_4() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [currMode, setCurrMode] = useState<CurrMode>("adaptive");
  const [promoThresh, setPromoThresh] = useState(0.8);
  const [playing, toggle] = useReducer((p) => !p, true);
  const [iter, setIter] = useState(32);

  useRafLoop(
    (dt) => setIter((t) => (t + dt * 10) % 80),
    { playing: playing && inView && !reduced },
  );

  const curIter = reduced ? 50 : iter;

  // All three rules are simulated with the same 36 robots; the chart shows how well they
  // would manage the hardest square after each iteration.
  const runs = useMemo(() => {
    const run = (mode: CurrMode) => {
      const rng = mulberry32(4409 + Math.round(promoThresh * 100));
      const agents = Array.from({ length: 36 }, (_, i) => ({
        col: mode === "fixed" ? 5 : i % 2,
        row: mode === "fixed" ? 5 : Math.floor(i / 18),
        skill: 0.2 + 0.12 * (i % 5),
      }));
      const hist: { cells: number[]; avgLvl: number; hard: number }[] = [];
      for (let t = 0; t <= 80; t++) {
        const cells = Array.from({ length: 36 }, () => 0);
        for (const ag of agents) cells[ag.row * 6 + ag.col]++;
        hist.push({
          cells,
          avgLvl: agents.reduce((sum, ag) => sum + ag.col + ag.row, 0) / 36,
          hard: agents.reduce((sum, ag) => sum + clamp(ag.skill - 0.65, 0, 1), 0) / 36,
        });
        for (const ag of agents) {
          const difficulty = (ag.col + ag.row) / 10;
          const trav = clamp(ag.skill - difficulty * 0.65 + (rng() - 0.5) * 0.14, 0, 1);
          // Much is learned where the robot succeeds sometimes, little where it always fails or always succeeds
          const gain = trav > 0.42 && trav < 0.92 ? 0.024 : trav > 0.1 ? 0.007 : 0.001;
          ag.skill = clamp(ag.skill + gain, 0, 1.6);
          if (mode === "fixed") continue;
          if (trav >= promoThresh) {
            if (ag.col <= ag.row && ag.col < 5) ag.col++;
            else if (ag.row < 5) ag.row++;
          } else if (mode === "adaptive" && trav < 0.5) {
            if (ag.col >= ag.row && ag.col > 0) ag.col--;
            else if (ag.row > 0) ag.row--;
          }
        }
      }
      return hist;
    };
    return { adaptive: run("adaptive"), fixed: run("fixed"), nodemote: run("nodemote") };
  }, [promoThresh]);

  const hist = runs[currMode];
  const now = hist[clamp(Math.floor(curIter), 0, 80)];

  // Left 6x6 Matrix coords
  const gx0 = 64;
  const gy0 = 112;
  const cellW = 54;
  const cellH = 44;

  // Right chart coords
  const rx0 = 420;
  const rx1 = 696;
  const ry0 = 112;
  const ry1 = 380;

  return (
    <Stage
      innerRef={ref}
      title="Fig 4.4 · Levels of difficulty for walking robots"
      ariaLabel={`Curriculum mode ${currMode}, average level ${now.avgLvl.toFixed(1)} of 10, success on the hardest ground ${(now.hard * 100).toFixed(0)}%`}
      controls={
        <>
          <Transport
            playing={playing}
            onPlay={toggle}
            onStep={() => setIter((t) => (t + 6) % 80)}
            onReset={() => {
              setCurrMode("adaptive");
              setPromoThresh(0.8);
              setIter(32);
            }}
          />
          <Tabs
            options={[
              { id: "adaptive", label: "Up and down" },
              { id: "fixed", label: "Hardest only" },
              { id: "nodemote", label: "Only up" },
            ]}
            value={currMode}
            onChange={setCurrMode}
          />
          <Slider label="Level up from" min={0.6} max={0.9} step={0.05} value={promoThresh} onChange={setPromoThresh} fmt={(v) => `${Math.round(v * 100)}%`} />
        </>
      }
    >
      <Readout
        rows={[
          { label: "average level", value: `${now.avgLvl.toFixed(1)} of 10${currMode === "fixed" ? ", placed there" : ""}`, color: R.signal },
          { label: "hardest ground", value: `${(now.hard * 100).toFixed(0)}% success`, color: now.hard > 0.3 ? R.goal : R.error },
          { label: "iteration", value: `${Math.round(curIter)} of 80`, color: R.ink },
        ]}
      />
      <Legend
        x={506}
        y={24}
        items={[
          { color: R.goal, label: "success, chosen rule" },
          { color: R.error, label: "success, hardest only", dash: true },
          { color: R.signal, label: "squares with robots" },
        ]}
      />

      {/* Left: 6x6 Matrix */}
      <text x={gx0 + cellW * 3} y={gy0 - 8} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.ink}>
        Stair height, 4 to 24 cm
      </text>
      {Array.from({ length: 6 }, (_, r) =>
        Array.from({ length: 6 }, (_, c) => {
          const x = gx0 + c * cellW;
          const y = gy0 + (5 - r) * cellH; // row 5 at top
          const cnt = now.cells[r * 6 + c];
          const diff = (r + c) / 10;
          return (
            <g key={`${r}-${c}`}>
              <rect
                x={x + 2}
                y={y + 2}
                width={cellW - 4}
                height={cellH - 4}
                rx={2}
                fill={cnt > 0 ? (diff > 0.7 ? R.fillGreen : R.fillBlue) : R.card}
                stroke={cnt > 0 ? R.signal : R.line}
                strokeWidth={cnt > 0 ? 1.5 : 1}
              />
              <text x={x + cellW / 2} y={y + cellH / 2 + 4} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={600} fill={cnt > 0 ? R.ink : R.world}>
                {cnt > 0 ? `${cnt}` : ""}
              </text>
            </g>
          );
        }),
      )}
      <text x={gx0 - 12} y={gy0 + cellH * 3} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.world} transform={`rotate(-90 ${gx0 - 16} ${gy0 + cellH * 3})`}>
        Roughness, 0 to 8 cm
      </text>

      {/* Right: Mean Curriculum Level Progression */}
      <rect x={rx0} y={ry0} width={rx1 - rx0} height={ry1 - ry0} rx={2} fill={R.card} stroke={R.line} />
      <text x={(rx0 + rx1) / 2} y={ry0 + 18} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.ink}>
        Success on the hardest ground
      </text>
      <path
        d={hist.map((p, i) => `${i === 0 ? "M" : "L"}${lerp(rx0 + 12, rx1 - 12, i / 80).toFixed(1)},${lerp(ry1 - 16, ry0 + 34, p.hard).toFixed(1)}`).join(" ")}
        fill="none"
        stroke={R.goal}
        strokeWidth={2.5}
      />
      <path
        d={runs.fixed.map((p, i) => `${i === 0 ? "M" : "L"}${lerp(rx0 + 12, rx1 - 12, i / 80).toFixed(1)},${lerp(ry1 - 16, ry0 + 34, p.hard).toFixed(1)}`).join(" ")}
        fill="none"
        stroke={R.error}
        strokeWidth={1.6}
        strokeDasharray="4 3"
      />
      <circle
        cx={lerp(rx0 + 12, rx1 - 12, curIter / 80)}
        cy={lerp(ry1 - 16, ry0 + 34, now.hard)}
        r={5}
        fill={R.signal}
      />
      <text x={(rx0 + rx1) / 2} y={ry1 + 18} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.world}>
        Training iterations, 0 to 80
      </text>
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 4.5 · Start at the goal and work backwards
// ---------------------------------------------------------------------------
type FunnelMode = "reverse" | "forward" | "unchecked";

export function Rrl4_5() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [fMode, setFMode] = useState<FunnelMode>("reverse");
  const [clearance, setClearance] = useState(0.3);
  const [playing, toggle] = useReducer((p) => !p, true);
  const [stageK, setStageK] = useState(30);

  useRafLoop(
    (dt) => setStageK((k) => (k + dt * 10) % 60),
    { playing: playing && inView && !reduced },
  );

  const curK = reduced ? 42 : stageK;

  const sim = useMemo(() => {
    const rng = mulberry32(4512 + Math.round(clearance * 100) + (fMode === "reverse" ? 1 : fMode === "forward" ? 2 : 3));
    const hist: { k: number; resetRad: number; localSucc: number; fullSucc: number }[] = [];
    let rad = fMode === "forward" ? 1.0 : 0.12;

    for (let k = 0; k <= 60; k++) {
      const tolBoost = clamp((clearance - 0.15) / 0.45, 0, 1) * 0.14;
      let localSucc = 0.02;
      if (fMode === "reverse") {
        localSucc = clamp(0.92 - rad * 0.22 + tolBoost + 0.06 * Math.sin(k * 0.25), 0.55, 0.98);
        if (localSucc >= 0.75) {
          rad = clamp(rad + 0.024, 0.12, 1.0);
        }
      } else if (fMode === "unchecked") {
        rad = clamp(0.12 + k * 0.025, 0.12, 1.0);
        localSucc = clamp(0.86 - rad * 0.62 + tolBoost, 0.12, 0.9);
      } else {
        rad = 1.0;
        localSucc = clamp(0.02 + tolBoost * 0.25 + (k / 60) * 0.05, 0.01, 0.12);
      }
      const fullSucc = fMode === "reverse" ? clamp(rad * localSucc * 0.98, 0, 0.96) : localSucc;
      hist.push({ k, resetRad: rad, localSucc, fullSucc });
    }

    const snap = hist[clamp(Math.floor(curK), 0, hist.length - 1)];

    // Sample 12 peg initial poses around current curriculum center
    const holeX = 204;
    const holeTopY = 266;
    const pegCenterY = lerp(holeTopY + 34, 154, snap.resetRad);
    const pegSpreadX = lerp(8, 74, snap.resetRad);
    const pegs = Array.from({ length: 12 }, () => {
      const px = holeX + sampleNormal(rng) * pegSpreadX * 0.55;
      const py = pegCenterY + sampleNormal(rng) * 14;
      const ok = fMode === "reverse" ? Math.abs(px - holeX) < 38 + clearance * 35 : rng() < snap.localSucc;
      return { px, py, ok };
    });

    return { hist, snap, holeX, holeTopY, pegCenterY, pegSpreadX, pegs };
  }, [fMode, clearance, curK]);

  const rx0 = 408;
  const rx1 = 696;
  const ry0 = 104;
  const ry1 = 382;

  return (
    <Stage
      innerRef={ref}
      title="Fig 4.5 · Start at the goal and work backwards"
      ariaLabel={`Funnel mode ${fMode}, reset radius ${sim.snap.resetRad.toFixed(2)}, local success ${(sim.snap.localSucc * 100).toFixed(0)}%, full task ${(sim.snap.fullSucc * 100).toFixed(0)}%`}
      controls={
        <>
          <Transport
            playing={playing}
            onPlay={toggle}
            onStep={() => setStageK((k) => (k + 6) % 60)}
            onReset={() => {
              setFMode("reverse");
              setClearance(0.3);
              setStageK(30);
            }}
          />
          <Tabs
            options={[
              { id: "reverse", label: "Backwards, with check" },
              { id: "forward", label: "From far away" },
              { id: "unchecked", label: "Backwards, no check" },
            ]}
            value={fMode}
            onChange={setFMode}
          />
          <Slider label="Clearance" min={0.15} max={0.6} step={0.05} value={clearance} onChange={setClearance} fmt={(v) => `${v.toFixed(2)} mm`} />
        </>
      }
    >
      <Readout
        rows={[
          { label: "start area", value: `${(sim.snap.resetRad * 100).toFixed(0)}%`, color: R.signal },
          { label: "success from here", value: `${(sim.snap.localSucc * 100).toFixed(0)}%`, color: sim.snap.localSucc >= 0.75 ? R.goal : R.error },
          { label: "full task", value: `${(sim.snap.fullSucc * 100).toFixed(0)}%`, color: sim.snap.fullSucc > 0.7 ? R.goal : R.error },
        ]}
      />
      <Legend
        x={506}
        y={24}
        items={[
          { color: R.goal, label: "success, full task" },
          { color: R.signal, label: "success, present start area" },
          { color: R.plan, label: "start area" },
        ]}
      />

      {/* Left: Chamfered Peg-in-Hole Cross-Section */}
      <rect x={28} y={102} width={356} height={286} rx={2} fill={R.card} stroke={R.line} />
      {/* Socket walls with chamfers */}
      <polygon points="84,266 170,266 184,284 184,358 84,358" fill={R.world} opacity={0.35} stroke={R.world} />
      <polygon points="324,266 238,266 224,284 224,358 324,358" fill={R.world} opacity={0.35} stroke={R.world} />
      <rect x={184} y={284} width={40} height={74} fill={R.fillGreen} opacity={0.45} />
      <text x={204} y={374} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.goal}>
        hole, clearance {clearance.toFixed(2)} mm
      </text>

      {/* Expanding Reset Covariance Ellipse */}
      <ellipse
        cx={sim.holeX}
        cy={sim.pegCenterY}
        rx={sim.pegSpreadX}
        ry={lerp(18, 42, sim.snap.resetRad)}
        fill={R.fillAmber}
        opacity={0.45}
        stroke={R.plan}
        strokeWidth={2}
        strokeDasharray="5 3"
      />

      {/* Sampled Peg Trajectories */}
      {sim.pegs.map((p, idx) => (
        <g key={idx}>
          <line
            x1={p.px}
            y1={p.py}
            x2={p.ok ? sim.holeX : clamp(p.px, 120, 288)}
            y2={p.ok ? 328 : 262}
            stroke={p.ok ? R.goal : R.error}
            strokeWidth={1.6}
            opacity={0.62}
          />
          <circle cx={p.px} cy={p.py} r={3.5} fill={p.ok ? R.signal : R.error} />
        </g>
      ))}

      {/* Right: Funnel Rate Curves */}
      <rect x={rx0} y={ry0} width={rx1 - rx0} height={ry1 - ry0} rx={2} fill={R.card} stroke={R.line} />
      <text x={(rx0 + rx1) / 2} y={ry0 + 18} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.ink}>
        Success rate during training
      </text>
      <line x1={rx0} y1={lerp(ry1 - 16, ry0 + 34, 0.75)} x2={rx1} y2={lerp(ry1 - 16, ry0 + 34, 0.75)} stroke={R.plan} strokeDasharray="4 3" />
      <text x={rx0 + 8} y={lerp(ry1 - 16, ry0 + 34, 0.75) + 15} fontFamily={MONO} fontSize={11} fill={R.ink}>
                75%
      </text>
      <path
        d={sim.hist.map((p, i) => `${i === 0 ? "M" : "L"}${lerp(rx0 + 12, rx1 - 12, p.k / 60).toFixed(1)},${lerp(ry1 - 16, ry0 + 34, p.localSucc).toFixed(1)}`).join(" ")}
        fill="none"
        stroke={R.signal}
        strokeWidth={2}
      />
      <path
        d={sim.hist.map((p, i) => `${i === 0 ? "M" : "L"}${lerp(rx0 + 12, rx1 - 12, p.k / 60).toFixed(1)},${lerp(ry1 - 16, ry0 + 34, p.fullSucc).toFixed(1)}`).join(" ")}
        fill="none"
        stroke={R.goal}
        strokeWidth={2.5}
      />
      <line x1={lerp(rx0 + 12, rx1 - 12, curK / 60)} y1={ry0 + 30} x2={lerp(rx0 + 12, rx1 - 12, curK / 60)} y2={ry1 - 12} stroke={R.ink} strokeDasharray="2 3" opacity={0.5} />
      <text x={(rx0 + rx1) / 2} y={ry1 + 18} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.world}>
        Training stage k, 0 to 60
      </text>
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 4.6 · A curious robot and a flickering screen
// ---------------------------------------------------------------------------
type ExpMethod = "rnd" | "icm" | "none";

export function Rrl4_6() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [method, setMethod] = useState<ExpMethod>("rnd");
  const [tvNoise, setTvNoise] = useState(0.85);
  const [playing, toggle] = useReducer((p) => !p, true);
  const [ep, setEp] = useState(40);

  useRafLoop(
    (dt) => setEp((e) => (e + dt * 14) % 100),
    { playing: playing && inView && !reduced },
  );

  const curEp = reduced ? 72 : ep;

  const sim = useMemo(() => {
    const rng = mulberry32(4607 + Math.round(tvNoise * 100) + (method === "rnd" ? 1 : method === "icm" ? 2 : 3));
    const hist: { e: number; rIntTV: number; rIntNovel: number; coverage: number }[] = [];

    for (let e = 0; e <= 100; e += 2) {
      const f = e / 100;
      const rIntTV =
        method === "icm"
          ? clamp(0.15 + tvNoise * 0.85, 0.1, 1.0) // irreducible forward dynamics error!
          : method === "rnd"
            ? clamp(0.85 * Math.exp(-f * 4.2) + tvNoise * 0.06, 0.04, 1.0) // RND memorizes deterministic f_rand(s)
            : 0;

      const rIntNovel =
        method === "rnd"
          ? clamp(0.9 * Math.exp(-Math.max(0, f - 0.25) * 2.8), 0.1, 0.95)
          : method === "icm"
            ? 0.88 // never leaves TV room to decay novel room!
            : 0;

      const coverage =
        method === "rnd"
          ? clamp(0.28 + 0.68 * (1 - Math.exp(-f * 3.4)), 0, 0.98)
          : method === "icm"
            ? clamp(0.28 + 0.34 * (1 - Math.exp(-f * 3.0)) - tvNoise * 0.22, 0.22, 0.65)
            : clamp(0.28 + 0.18 * (1 - Math.exp(-f * 1.4)), 0, 0.48);

      hist.push({ e, rIntTV, rIntNovel, coverage });
    }

    const snap = hist[clamp(Math.floor(curEp / 2), 0, hist.length - 1)];

    // Generate 16 robot position samples inside the 4-room map
    // Rooms: Start (bottom-left), Hallway (center), Noisy TV (top-left), Novel Goal (top-right)
    const dots: { x: number; y: number; room: string }[] = [];
    for (let i = 0; i < 18; i++) {
      const u = rng();
      if (method === "icm" && u < 0.72 * tvNoise + 0.15) {
        dots.push({ x: 88 + rng() * 90, y: 120 + rng() * 82, room: "tv" });
      } else if (method === "rnd" && u < snap.coverage * 0.68) {
        dots.push({ x: 238 + rng() * 116, y: 120 + rng() * 92, room: "novel" });
      } else if (u < 0.65) {
        dots.push({ x: 88 + rng() * 140, y: 262 + rng() * 88, room: "start" });
      } else {
        dots.push({ x: 185 + rng() * 55, y: 185 + rng() * 90, room: "hall" });
      }
    }

    const foundTreasure = method === "rnd" && curEp > 26;

    return { hist, snap, dots, foundTreasure };
  }, [method, tvNoise, curEp]);

  const rx0 = 414;
  const rx1 = 696;
  const ry0 = 104;
  const ry1 = 382;

  return (
    <Stage
      innerRef={ref}
      title="Fig 4.6 · A curious robot and a flickering screen"
      ariaLabel={`Exploration method ${method}, TV intrinsic bonus ${sim.snap.rIntTV.toFixed(2)}, room coverage ${(sim.snap.coverage * 100).toFixed(0)}%, treasure found ${sim.foundTreasure}`}
      controls={
        <>
          <Transport
            playing={playing}
            onPlay={toggle}
            onStep={() => setEp((e) => (e + 8) % 100)}
            onReset={() => {
              setMethod("rnd");
              setTvNoise(0.85);
              setEp(40);
            }}
          />
          <Tabs
            options={[
              { id: "rnd", label: "Random network (RND)" },
              { id: "icm", label: "Prediction error (ICM)" },
              { id: "none", label: "No curiosity" },
            ]}
            value={method}
            onChange={setMethod}
          />
          <Slider label="Flicker" min={0.0} max={1.0} step={0.1} value={tvNoise} onChange={setTvNoise} fmt={(v) => v.toFixed(1)} />
        </>
      }
    >
      <Readout
        rows={[
          { label: "bonus at the TV", value: sim.snap.rIntTV.toFixed(2), color: sim.snap.rIntTV > 0.45 ? R.error : R.goal },
          { label: "area explored", value: `${(sim.snap.coverage * 100).toFixed(0)}%`, color: R.signal },
          { label: "treasure found", value: sim.foundTreasure ? "yes" : "no", color: sim.foundTreasure ? R.goal : R.error },
        ]}
      />
      <Legend
        x={506}
        y={24}
        items={[
          { color: R.error, label: "bonus at the TV" },
          { color: R.goal, label: "area explored" },
          { color: R.signal, label: "places visited" },
        ]}
      />

      {/* Left: 4-Room Exploration Arena */}
      <rect x={28} y={102} width={362} height={286} rx={2} fill={R.card} stroke={R.line} />
      {/* Walls dividing rooms with doorways */}
      <line x1={212} y1={102} x2={212} y2={208} stroke={R.world} strokeWidth={5} />
      <line x1={212} y1={256} x2={212} y2={388} stroke={R.world} strokeWidth={5} />
      <line x1={28} y1={236} x2={132} y2={236} stroke={R.world} strokeWidth={5} />
      <line x1={182} y1={236} x2={390} y2={236} stroke={R.world} strokeWidth={5} />

      {/* Room labels */}
      <text x={118} y={120} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.error}>room with the TV</text>
      <rect x={68} y={136} width={28} height={22} rx={2} fill={R.fillRed} stroke={R.error} strokeWidth={1.5} />
      <text x={82} y={151} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.error}>TV</text>

      <text x={302} y={120} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.goal}>room with the treasure</text>
      <circle cx={336} cy={156} r={10} fill={R.fillGreen} stroke={R.goal} strokeWidth={2} />
      <text x={352} y={160} textAnchor="start" fontFamily={MONO} fontSize={11} fill={R.goal}>+10</text>

      <text x={118} y={374} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.world}>start</text>

      {/* Robot visit scatter */}
      {sim.dots.map((d, idx) => (
        <circle
          key={idx}
          cx={d.x}
          cy={d.y}
          r={4.2}
          fill={d.room === "tv" && method === "icm" ? R.error : d.room === "novel" ? R.goal : R.signal}
          opacity={0.78}
        />
      ))}

      {/* Right: Intrinsic Bonus Decay & Coverage Curves */}
      <rect x={rx0} y={ry0} width={rx1 - rx0} height={ry1 - ry0} rx={2} fill={R.card} stroke={R.line} />
      <text x={(rx0 + rx1) / 2} y={ry0 + 18} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.ink}>
        Bonus and explored area
      </text>
      <path
        d={sim.hist.map((p, i) => `${i === 0 ? "M" : "L"}${lerp(rx0 + 12, rx1 - 12, p.e / 100).toFixed(1)},${lerp(ry1 - 16, ry0 + 34, p.rIntTV).toFixed(1)}`).join(" ")}
        fill="none"
        stroke={R.error}
        strokeWidth={2.2}
      />
      <path
        d={sim.hist.map((p, i) => `${i === 0 ? "M" : "L"}${lerp(rx0 + 12, rx1 - 12, p.e / 100).toFixed(1)},${lerp(ry1 - 16, ry0 + 34, p.coverage).toFixed(1)}`).join(" ")}
        fill="none"
        stroke={R.goal}
        strokeWidth={2.5}
      />
      <line x1={lerp(rx0 + 12, rx1 - 12, curEp / 100)} y1={ry0 + 30} x2={lerp(rx0 + 12, rx1 - 12, curEp / 100)} y2={ry1 - 12} stroke={R.ink} strokeDasharray="2 3" opacity={0.5} />
      <text x={(rx0 + rx1) / 2} y={ry1 + 18} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.world}>
        Attempts, 0 to 100
      </text>
    </Stage>
  );
}
