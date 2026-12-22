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
// Chapter 5 · From simulation to the real robot
// Six interactive figures (rrl-5-1 .. rrl-5-6).
// ===========================================================================

function gaussSample(rng: () => number): number {
  const u1 = Math.max(rng(), 1e-6);
  const u2 = rng();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

// ---------------------------------------------------------------------------
// Fig 5.1 · How hard is a simulated floor?
// ---------------------------------------------------------------------------
type SolverView = "both" | "mujoco" | "physx";

interface ContactStep {
  t: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  penMm: number;
  fn: number;
  ft: number;
}

function simulateContactRamp(
  mode: "mujoco" | "physx",
  solrefTc: number,
  pgsIters: number,
  mu: number,
): ContactStep[] {
  const dt = 0.005;
  const g = 9.81;
  const m = 10.0;
  const rampSlope = 0.28; // rad (~16 deg) downward ramp for x < 1.35, flat for x >= 1.35
  const steps: ContactStep[] = [];

  let x = 0.15;
  let y = 0.56; // drops slightly onto ramp
  let vx = 0.9;
  let vy = -0.35;

  const floorHeight = (px: number) => (px < 1.35 ? (1.35 - px) * Math.tan(rampSlope) : 0);
  const floorNormal = (px: number): [number, number] => {
    if (px < 1.35) {
      const s = Math.sin(rampSlope);
      const c = Math.cos(rampSlope);
      return [s, c];
    }
    return [0, 1];
  };

  // Effective stiffness/damping from MuJoCo solref vs PhysX PGS iter count
  const dr = 0.92;
  const kMujo = m / (dr * dr * solrefTc * solrefTc);
  const bMujo = (2 * m) / (dr * solrefTc);

  const pgsCompliance = 1 / (6 + pgsIters * 2.2);

  for (let i = 0; i < 160; i++) {
    const fh = floorHeight(x);
    const [nx, ny] = floorNormal(x);
    const tx = ny;
    const ty = -nx;

    // Signed gap along normal (approx vertical projected onto normal)
    const gap = (y - fh) * ny;
    let fn = 0;
    let ft = 0;
    let penMm = 0;

    if (gap < 0) {
      const pen = -gap;
      penMm = pen * 1000;
      const vn = vx * nx + vy * ny;
      const vt = vx * tx + vy * ty;

      if (mode === "mujoco") {
        // Convex soft-contact spring-damper (solref + solimp curve)
        const imp = clamp(0.88 + 0.08 * Math.min(pen / 0.01, 1), 0.5, 0.99);
        const fSpring = kMujo * imp * pen - bMujo * vn;
        fn = Math.max(0, fSpring);
        // Soft regularized tangential friction
        const ftReq = -m * (vt / (dt * 2.2));
        ft = clamp(ftReq, -mu * fn, mu * fn);
      } else {
        // PhysX PGS iterative LCP impulse + Baumgarte stabilization
        const baum = 0.25;
        const targetVn = Math.max(0, (-vn + (baum * pen) / dt) * (1 - pgsCompliance));
        const rawFn = (m * targetVn) / dt;
        // Multiple PGS iterations tighten impulse convergence on rigid contact
        const conv = 1 - Math.exp(-pgsIters / 4.2);
        fn = Math.max(0, rawFn * conv);
        // Pyramid friction clamp
        const ftReq = (-m * vt) / dt;
        const stickSlip = Math.abs(vt) < 0.04 ? 1.05 : 0.92;
        ft = clamp(ftReq * conv, -mu * fn * stickSlip, mu * fn * stickSlip);
        penMm = pen * 1000 * (0.45 + 0.55 * pgsCompliance);
      }
    }

    const ax = (fn * nx + ft * tx) / m;
    const ay = (fn * ny + ft * ty) / m - g;
    vx += ax * dt;
    vy += ay * dt;
    x += vx * dt;
    y += vy * dt;

    // Prevent tunneling below rigid ground in visual trace
    const minY = floorHeight(x) - (mode === "mujoco" ? 0.042 : 0.018);
    if (y < minY) {
      y = minY;
      if (vy < 0) vy *= -0.1;
    }

    steps.push({ t: i * dt, x, y, vx, vy, penMm, fn, ft });
  }
  return steps;
}

export function Rrl5_1() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [view, setView] = useState<SolverView>("both");
  const [solrefTc, setSolrefTc] = useState(0.025);
  const [pgsIters, setPgsIters] = useState(6);
  const [mu, setMu] = useState(0.45);
  const [playing, toggle] = useReducer((p) => !p, true);
  const [stepIdx, setStepIdx] = useState(85);
  const [acc, setAcc] = useState(0);

  const mujocoTrace = useMemo(
    () => simulateContactRamp("mujoco", solrefTc, pgsIters, mu),
    [solrefTc, pgsIters, mu],
  );
  const physxTrace = useMemo(
    () => simulateContactRamp("physx", solrefTc, pgsIters, mu),
    [solrefTc, pgsIters, mu],
  );

  useRafLoop(
    (dt) => {
      const nextAcc = acc + dt * 42;
      if (nextAcc >= 1) {
        const inc = Math.floor(nextAcc);
        setAcc(nextAcc - inc);
        setStepIdx((s) => (s + inc) % 160);
      } else {
        setAcc(nextAcc);
      }
    },
    { playing: playing && inView && !reduced },
  );

  const curIdx = reduced ? 90 : stepIdx;
  const mCur = mujocoTrace[curIdx];
  const pCur = physxTrace[curIdx];

  // World -> SVG map (left panel: x in 0..2.7 m, y in -0.08..0.75 m)
  const wx = (x: number) => 28 + (x / 2.65) * 352;
  const wy = (y: number) => 360 - (y / 0.72) * 235;

  const rampPts = `${wx(0)},${wy(1.35 * Math.tan(0.28))} ${wx(1.35)},${wy(0)} ${wx(2.65)},${wy(0)}`;

  // Telemetry panel (right side x: 410..698)
  const maxPen = Math.max(
    12,
    ...mujocoTrace.map((s) => s.penMm),
    ...physxTrace.map((s) => s.penMm),
  );
  const maxFn = Math.max(
    180,
    ...mujocoTrace.map((s) => s.fn),
    ...physxTrace.map((s) => s.fn),
  );

  const plotX = (i: number) => 420 + (i / 159) * 270;
  const penY = (mm: number) => 195 - (mm / maxPen) * 68;
  const fnY = (fn: number) => 365 - (fn / maxFn) * 95;

  const poly = (pts: ContactStep[], fn: (s: ContactStep) => number) =>
    pts.map((s, i) => `${plotX(i).toFixed(1)},${fn(s).toFixed(1)}`).join(" ");

  const mPeakPen = Math.max(...mujocoTrace.map((s) => s.penMm));
  const pPeakPen = Math.max(...physxTrace.map((s) => s.penMm));

  return (
    <Stage
      innerRef={ref}
      title="Fig 5.1 · How hard is a simulated floor?"
      ariaLabel="A block on a slope, simulated with a soft contact and with a hard contact"
      controls={
        <>
          <Tabs
            value={view}
            onChange={setView}
            options={[
              { id: "both", label: "Both" },
              { id: "mujoco", label: "Soft (MuJoCo)" },
              { id: "physx", label: "Hard (PhysX)" },
            ]}
          />
          <Slider
            label="Softness t_c"
            min={0.008}
            max={0.055}
            step={0.003}
            value={solrefTc}
            onChange={setSolrefTc}
            fmt={(v) => `${(v * 1000).toFixed(0)} ms`}
          />
          <Slider
            label="Solver passes"
            min={2}
            max={24}
            step={1}
            value={pgsIters}
            onChange={setPgsIters}
          />
          <Slider
            label="Friction μ"
            min={0.1}
            max={0.9}
            step={0.05}
            value={mu}
            onChange={setMu}
            fmt={(v) => v.toFixed(2)}
          />
          <Transport
            playing={playing}
            onPlay={toggle}
            onStep={() => setStepIdx((s) => (s + 4) % 160)}
            onReset={() => setStepIdx(0)}
          />
        </>
      }
    >
      <Readout
        rows={[
          { label: "deepest, soft", value: `${mPeakPen.toFixed(1)} mm`, color: R.signal },
          { label: "deepest, hard", value: `${pPeakPen.toFixed(1)} mm`, color: R.plan },
          { label: "friction μ", value: `${mu.toFixed(2)}`, color: R.goal },
        ]}
      />
      <Legend
        items={[
          { color: R.signal, label: "soft contact (MuJoCo)" },
          { color: R.plan, label: "hard contact (PhysX)", dash: true },
          { color: R.goal, label: "largest friction, soft" },
        ]}
      />

      {/* Left ramp & floor geometry */}
      <polygon
        points={`${rampPts} ${wx(2.65)},${wy(-0.08)} ${wx(0)},${wy(-0.08)}`}
        fill={R.card}
        stroke="none"
      />
      <polyline points={rampPts} fill="none" stroke={R.world} strokeWidth={2.5} />
      <text x={44} y={382} fontFamily={MONO} fontSize={11.5} fill={R.world}>
        10 kg block, 16° ramp (drawn steeper)
      </text>

      {/* Trajectory trails */}
      {(view === "both" || view === "mujoco") && (
        <polyline
          points={mujocoTrace
            .slice(0, curIdx + 1)
            .map((s) => `${wx(s.x).toFixed(1)},${wy(s.y).toFixed(1)}`)
            .join(" ")}
          fill="none"
          stroke={R.signal}
          strokeWidth={2}
          opacity={0.55}
        />
      )}
      {(view === "both" || view === "physx") && (
        <polyline
          points={physxTrace
            .slice(0, curIdx + 1)
            .map((s) => `${wx(s.x).toFixed(1)},${wy(s.y).toFixed(1)}`)
            .join(" ")}
          fill="none"
          stroke={R.plan}
          strokeWidth={2}
          strokeDasharray="4 3"
          opacity={0.75}
        />
      )}

      {/* Blocks + contact impulse vectors */}
      {(view === "both" || view === "physx") && (
        <g>
          <rect
            x={wx(pCur.x) - 13}
            y={wy(pCur.y) - 24}
            width={26}
            height={24}
            rx={2}
            fill={R.fillAmber}
            stroke={R.plan}
            strokeWidth={2}
            opacity={0.92}
          />
          {pCur.fn > 5 &&
            svgArrow(
              wx(pCur.x),
              wy(pCur.y),
              wx(pCur.x) - (pCur.ft / maxFn) * 38,
              wy(pCur.y) - (pCur.fn / maxFn) * 55,
              R.plan,
              2.2,
              7,
            )}
        </g>
      )}
      {(view === "both" || view === "mujoco") && (
        <g>
          <rect
            x={wx(mCur.x) - 13}
            y={wy(mCur.y) - 24}
            width={26}
            height={24}
            rx={2}
            fill={R.fillBlue}
            stroke={R.signal}
            strokeWidth={2}
            opacity={0.92}
          />
          {mCur.fn > 5 &&
            svgArrow(
              wx(mCur.x),
              wy(mCur.y),
              wx(mCur.x) - (mCur.ft / maxFn) * 38,
              wy(mCur.y) - (mCur.fn / maxFn) * 55,
              R.signal,
              2.2,
              7,
            )}
        </g>
      )}

      {/* Right telemetry plots */}
      <g>
        {/* Plot 1: Penetration depth */}
        <rect x={412} y={102} width={284} height={98} rx={2} fill={R.card} stroke={R.line} />
        <text x={422} y={118} fontFamily={MONO} fontSize={11.5} fill={R.ink}>
          Depth of penetration
        </text>
        <line x1={420} y1={195} x2={690} y2={195} stroke={R.line} />
        {(view === "both" || view === "mujoco") && (
          <polyline
            points={poly(mujocoTrace, (s) => penY(s.penMm))}
            fill="none"
            stroke={R.signal}
            strokeWidth={2}
          />
        )}
        {(view === "both" || view === "physx") && (
          <polyline
            points={poly(physxTrace, (s) => penY(s.penMm))}
            fill="none"
            stroke={R.plan}
            strokeWidth={2}
            strokeDasharray="4 3"
          />
        )}
        <line x1={plotX(curIdx)} y1={115} x2={plotX(curIdx)} y2={195} stroke={R.world} strokeDasharray="2 2" />

        {/* Plot 2: Normal & tangential stick-slip impulse */}
        <rect x={412} y={222} width={284} height={152} rx={2} fill={R.card} stroke={R.line} />
        <text x={422} y={239} fontFamily={MONO} fontSize={11.5} fill={R.ink}>
          Contact force
        </text>
        <line x1={420} y1={365} x2={690} y2={365} stroke={R.line} />
        {(view === "both" || view === "mujoco") && (
          <>
            <polyline
              points={poly(mujocoTrace, (s) => fnY(s.fn))}
              fill="none"
              stroke={R.signal}
              strokeWidth={2}
            />
            <polyline
              points={poly(mujocoTrace, (s) => fnY(mu * s.fn))}
              fill="none"
              stroke={R.goal}
              strokeWidth={1.5}
              strokeDasharray="3 3"
            />
          </>
        )}
        {(view === "both" || view === "physx") && (
          <polyline
            points={poly(physxTrace, (s) => fnY(s.fn))}
            fill="none"
            stroke={R.plan}
            strokeWidth={2}
            strokeDasharray="4 3"
          />
        )}
        <line x1={plotX(curIdx)} y1={244} x2={plotX(curIdx)} y2={365} stroke={R.world} strokeDasharray="2 2" />
        <text x={422} y={392} fontFamily={MONO} fontSize={11} fill={R.world}>
          Time {(curIdx * 0.005).toFixed(2)} s, speed {mCur.vx.toFixed(2)} m/s
        </text>
      </g>
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 5.2 · What a real motor can deliver
// ---------------------------------------------------------------------------
type ActMode = "ideal" | "real" | "actnet";

interface HopSample {
  h: number; // height of the body in m
  dq: number; // speed of the knee motor in rad/s
  cmd: number; // wanted torque in Nm
  tau: number; // delivered torque in Nm
}

const LEG = 0.3; // length of the stretched leg in m

// One jump of a 6 kg body on a leg. The leg waits, stretches as strongly as the motor allows,
// flies, and is caught again. The learned model is the real motor with small errors in its numbers.
function simulateHop(kind: ActMode, delayMs: number, busV: number, stiction: number): HopSample[] {
  const dt = 0.001;
  const mass = 6;
  const arm = 0.12; // lever between knee torque and leg force in m
  const tauPeak = 28;
  const learned = kind === "actnet";
  const noLoad = (busV / 48) * 22 * (learned ? 1.03 : 1);
  const corner = noLoad * 0.48;
  const stic = stiction * (learned ? 0.85 : 1);
  const delay = kind === "ideal" ? 0 : Math.round(delayMs * (learned ? 0.9 : 1));

  let y = 0.2;
  let v = 0;
  let inAir = false;
  let landed = false;
  const cmds: number[] = [];
  const out: HopSample[] = [];
  for (let i = 0; i < 800; i++) {
    const pushing = i >= 100 && !landed;
    const target = i < 100 ? 0.21 : landed ? 0.24 : 0.34;
    cmds.push(clamp((pushing ? 300 : 260) * (target - y) - (pushing ? 0 : 9) * v, -tauPeak, tauPeak));
    const cmd = cmds[Math.max(0, i - delay)];
    const dq = v / arm;
    let tau = cmd;
    if (kind !== "ideal") {
      const limit = cmd * dq < 0 ? tauPeak : tauPeak * clamp((noLoad - Math.abs(dq)) / (noLoad - corner), 0, 1);
      tau = clamp(cmd, -limit, limit);
      if (Math.abs(tau) < stic && Math.abs(dq) < 0.3) tau = 0;
      else tau -= Math.sign(dq || tau) * Math.min(0.35 * stic, Math.abs(tau));
    }
    const contact = y < LEG;
    if (!contact) inAir = true;
    else if (inAir) landed = true;
    const force = contact ? Math.max(0, tau / arm) : 0;
    v += (force / mass - 9.81) * dt;
    y += v * dt;
    if (y < 0.13) {
      y = 0.13;
      v = Math.max(0, v);
    }
    if (i % 5 === 0) out.push({ h: y, dq, cmd, tau: contact ? tau : 0 });
  }
  return out;
}

export function Rrl5_2() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [mode, setMode] = useState<ActMode>("real");
  const [delayMs, setDelayMs] = useState(15);
  const [busV, setBusV] = useState(48);
  const [stiction, setStiction] = useState(2.8);
  const [playing, toggle] = useReducer((p) => !p, true);
  const [idx, setIdx] = useState(52);
  const [acc, setAcc] = useState(0);

  const traces = useMemo(
    () => ({
      ideal: simulateHop("ideal", delayMs, busV, stiction),
      real: simulateHop("real", delayMs, busV, stiction),
      actnet: simulateHop("actnet", delayMs, busV, stiction),
    }),
    [delayMs, busV, stiction],
  );

  useRafLoop(
    (dt) => {
      const next = acc + dt * 40;
      if (next >= 1) {
        const inc = Math.floor(next);
        setAcc(next - inc);
        setIdx((i) => (i + inc) % 160);
      } else {
        setAcc(next);
      }
    },
    { playing: playing && inView && !reduced },
  );

  const k = reduced ? 52 : idx;
  const cur = traces[mode][k];
  const activeColor = mode === "ideal" ? R.goal : mode === "real" ? R.error : R.signal;

  // Hopper visualization (left x: 40..250)
  const floorY = 365;
  const lift = (h: number) => floorY - Math.max(0, h - LEG) * 380;
  const top = (h: number) => lift(h) - Math.min(h, LEG) * 400;
  const footY = lift(cur.h);
  const bodyY = top(cur.h);
  const kneeX = 145 + Math.sqrt(Math.max(0, 62 * 62 - Math.pow((footY - bodyY) * 0.5, 2))) * 0.65;
  const kneeY = (bodyY + footY) * 0.5;

  // BLDC torque-speed envelope (top right x: 300..692, y: 88..230)
  const omegaNoLoad = (busV / 48) * 22;
  const omegaCorner = omegaNoLoad * 0.48;
  const envX = (w: number) => 496 + clamp(w / 24, -1, 1) * 175;
  const envY = (tau: number) => 160 - clamp(tau / 34, -1, 1) * 56;
  const envPts = [
    `${envX(-22)},${envY(28)}`,
    `${envX(-omegaCorner)},${envY(28)}`,
    `${envX(omegaCorner)},${envY(28)}`,
    `${envX(omegaNoLoad)},${envY(0)}`,
    `${envX(22)},${envY(-28)}`,
    `${envX(omegaCorner)},${envY(-28)}`,
    `${envX(-omegaCorner)},${envY(-28)}`,
    `${envX(-omegaNoLoad)},${envY(0)}`,
  ].join(" ");

  // Height trace (bottom right x: 300..692, y: 256..388)
  const hx = (i: number) => 314 + (i / 159) * 365;
  const hy = (h: number) => 378 - ((h - 0.12) / 0.52) * 98;
  const hPoly = (t: HopSample[]) => t.map((p, i) => `${hx(i).toFixed(1)},${hy(p.h).toFixed(1)}`).join(" ");

  // Height of the jump: how far the foot leaves the floor
  const apex = (t: HopSample[]) => Math.max(0, ...t.map((p) => p.h - LEG));

  return (
    <Stage
      innerRef={ref}
      title="Fig 5.2 · What a real motor can deliver"
      ariaLabel="A jumping leg with an ideal motor, a real motor and a learned model of the motor"
      controls={
        <>
          <Tabs
            value={mode}
            onChange={setMode}
            options={[
              { id: "ideal", label: "Ideal motor" },
              { id: "real", label: "Real motor" },
              { id: "actnet", label: "Learned model" },
            ]}
          />
          <Slider
            label="Delay"
            min={0}
            max={25}
            step={5}
            value={delayMs}
            onChange={setDelayMs}
            fmt={(v) => `${v} ms`}
          />
          <Slider
            label="Voltage"
            min={24}
            max={54}
            step={2}
            value={busV}
            onChange={setBusV}
            fmt={(v) => `${v} V`}
          />
          <Slider
            label="Static friction"
            min={0}
            max={6}
            step={0.4}
            value={stiction}
            onChange={setStiction}
            fmt={(v) => `${v.toFixed(1)} Nm`}
          />
          <Transport
            playing={playing}
            onPlay={toggle}
            onStep={() => setIdx((i) => (i + 5) % 160)}
            onReset={() => setIdx(0)}
          />
        </>
      }
    >
      <Readout
        rows={[
          { label: "jump, ideal", value: `${(apex(traces.ideal) * 100).toFixed(1)} cm`, color: R.goal },
          { label: "jump, real", value: `${(apex(traces.real) * 100).toFixed(1)} cm`, color: R.error },
          { label: "jump, learned", value: `${(apex(traces.actnet) * 100).toFixed(1)} cm`, color: R.signal },
        ]}
      />
      <Legend
        items={[
          { color: R.goal, label: "ideal motor" },
          { color: R.error, label: "real motor", dash: true },
          { color: R.signal, label: "learned motor model" },
        ]}
      />

      {/* Left single-leg hopper */}
      <line x1={32} y1={floorY} x2={265} y2={floorY} stroke={R.world} strokeWidth={2.5} />
      <rect x={32} y={floorY} width={233} height={22} fill={R.card} />
      {/* Ideal ghost target height */}
      <line
        x1={78}
        y1={top(traces.ideal[k].h)}
        x2={212}
        y2={top(traces.ideal[k].h)}
        stroke={R.goal}
        strokeWidth={1.5}
        strokeDasharray="4 3"
      />
      <line x1={145} y1={bodyY} x2={kneeX} y2={kneeY} stroke={activeColor} strokeWidth={6} strokeLinecap="round" />
      <line x1={kneeX} y1={kneeY} x2={145} y2={footY} stroke={activeColor} strokeWidth={5} strokeLinecap="round" />
      <circle cx={kneeX} cy={kneeY} r={6} fill={R.ink} />
      <circle cx={145} cy={footY} r={6} fill={activeColor} />
      <rect
        x={113}
        y={bodyY - 18}
        width={64}
        height={28}
        rx={2}
        fill={R.card}
        stroke={activeColor}
        strokeWidth={2.5}
      />
      <text x={145} y={bodyY} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.ink}>
        {mode === "ideal" ? "ideal" : mode === "real" ? "real" : "learned"}
      </text>

      {/* Top-right BLDC Torque-Speed Envelope */}
      <rect x={294} y={84} width={404} height={154} rx={2} fill={R.card} stroke={R.line} />
      <text x={306} y={102} fontFamily={MONO} fontSize={11.5} fill={R.ink}>
        Possible torque (up) at each speed (across)
      </text>
      <line x1={314} y1={160} x2={678} y2={160} stroke={R.line} />
      <line x1={496} y1={104} x2={496} y2={224} stroke={R.line} />
      <polygon points={envPts} fill={R.fillBlue} fillOpacity={0.35} stroke={R.signal} strokeWidth={2} />
      {/* Stiction deadband */}
      <rect
        x={448}
        y={envY(stiction)}
        width={96}
        height={Math.max(2, envY(-stiction) - envY(stiction))}
        fill={R.error}
        fillOpacity={0.22}
      />
      {/* Commanded vs actual dot */}
      <circle cx={envX(cur.dq)} cy={envY(cur.cmd)} r={4.5} fill={R.plan} />
      <circle
        cx={envX(cur.dq)}
        cy={envY(cur.tau)}
        r={5.5}
        fill={activeColor}
      />
      <text x={306} y={230} fontFamily={MONO} fontSize={11} fill={R.world}>
        speed {cur.dq.toFixed(1)} rad/s, wanted {cur.cmd.toFixed(1)} Nm, delivered {cur.tau.toFixed(1)} Nm
      </text>

      {/* Bottom-right Height vs Time */}
      <rect x={294} y={252} width={404} height={140} rx={2} fill={R.card} stroke={R.line} />
      <text x={306} y={270} fontFamily={MONO} fontSize={11.5} fill={R.ink}>
        Height of the body over time
      </text>
      <polyline points={hPoly(traces.ideal)} fill="none" stroke={R.goal} strokeWidth={2} />
      <polyline
        points={hPoly(traces.real)}
        fill="none"
        stroke={R.error}
        strokeWidth={2}
        strokeDasharray="4 3"
      />
      <polyline points={hPoly(traces.actnet)} fill="none" stroke={R.signal} strokeWidth={2.2} />
      <line x1={hx(k)} y1={276} x2={hx(k)} y2={380} stroke={R.world} strokeDasharray="2 2" />
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 5.3 · Training for one world or for many
// ---------------------------------------------------------------------------
type DrPolicy = "narrow" | "memless" | "adr";

function evalDrScore(policy: DrPolicy, mass: number, mu: number, adrWidth: number, noise: number): number {
  const mNorm = (mass - 14) / 8; // -0.75..+1.25
  const muNorm = (mu - 0.65) / 0.55;
  const distNominal = Math.hypot(mNorm, muNorm);

  if (policy === "narrow") {
    // High peak agility near nominal (14 kg, mu=0.65), steep cliff outside
    const raw = 0.96 * Math.exp(-distNominal * distNominal * 4.2) - noise * 0.12;
    return clamp(raw, 0.05, 0.98);
  }
  if (policy === "memless") {
    // Survives wide band but caps peak agility (conservative crouch!)
    const wideFalloff = Math.exp(-Math.max(0, distNominal - 0.95) * 2.2);
    const raw = 0.64 * wideFalloff - noise * 0.08;
    return clamp(raw, 0.12, 0.68);
  }
  // History-conditioned ADR: expands box smoothly and adapts via belief state
  const boxRadius = 0.45 + adrWidth * 0.85;
  const outside = Math.max(0, Math.max(Math.abs(mNorm), Math.abs(muNorm)) - boxRadius);
  const adaptPenalty = 0.07 * distNominal + noise * 0.1;
  const raw = (0.94 - adaptPenalty) * Math.exp(-outside * outside * 4.5);
  return clamp(raw, 0.1, 0.96);
}

export function Rrl5_3() {
  const { ref } = useStageVisibility();
  const [policy, setPolicy] = useState<DrPolicy>("adr");
  const [adrWidth, setAdrWidth] = useState(0.8);
  const [noise, setNoise] = useState(0.15);
  const [probe, setProbe] = useState({ m: 19.5, mu: 0.25 });
  const [dragging, setDragging] = useState(false);

  const gridCols = 16;
  const gridRows = 12;
  const gx = 54;
  const gy = 98;
  const gw = 340;
  const gh = 264;
  const cw = gw / gridCols;
  const ch = gh / gridRows;

  const toStage = (m: number, mu: number): [number, number] => [
    gx + ((m - 8) / 16) * gw,
    gy + (1 - (mu - 0.1) / 1.1) * gh,
  ];
  const fromStage = (sx: number, sy: number) => ({
    m: clamp(8 + ((sx - gx) / gw) * 16, 8, 24),
    mu: clamp(0.1 + (1 - (sy - gy) / gh) * 1.1, 0.1, 1.2),
  });

  const cells = useMemo(() => {
    const arr: { x: number; y: number; score: number; fill: string }[] = [];
    for (let r = 0; r < gridRows; r++) {
      for (let c = 0; c < gridCols; c++) {
        const m = 8 + ((c + 0.5) / gridCols) * 16;
        const mu = 1.2 - ((r + 0.5) / gridRows) * 1.1;
        const sc = evalDrScore(policy, m, mu, adrWidth, noise);
        const fill =
          sc >= 0.72 ? R.goal : sc >= 0.45 ? R.plan : R.error;
        arr.push({ x: gx + c * cw, y: gy + r * ch, score: sc, fill });
      }
    }
    return arr;
  }, [policy, adrWidth, noise, cw, ch]);

  const narrowScore = evalDrScore("narrow", probe.m, probe.mu, adrWidth, noise);
  const memlessScore = evalDrScore("memless", probe.m, probe.mu, adrWidth, noise);
  const adrScore = evalDrScore("adr", probe.m, probe.mu, adrWidth, noise);
  const activeScore = policy === "narrow" ? narrowScore : policy === "memless" ? memlessScore : adrScore;

  // Training box bounds
  const boxRad = policy === "narrow" ? 0.35 : policy === "memless" ? 0.95 : 0.45 + adrWidth * 0.85;
  const mLo = clamp(14 - boxRad * 8, 8, 24);
  const mHi = clamp(14 + boxRad * 8, 8, 24);
  const muLo = clamp(0.65 - boxRad * 0.55, 0.1, 1.2);
  const muHi = clamp(0.65 + boxRad * 0.55, 0.1, 1.2);
  const [bx1, by2] = toStage(mLo, muLo);
  const [bx2, by1] = toStage(mHi, muHi);
  const [px, py] = toStage(probe.m, probe.mu);

  // Robot crouch visualization based on conservatism vs failure
  const crouchDrop = policy === "memless" ? 22 : activeScore < 0.4 ? 36 : 6;

  return (
    <Stage
      innerRef={ref}
      title="Fig 5.3 · Training for one world or for many"
      ariaLabel="A map of mass and friction that shows where policies trained with different variation succeed"
      svgProps={{
        onPointerMove: (e) => {
          if (!dragging) return;
          const [sx, sy] = svgPoint(e);
          setProbe(fromStage(sx, sy));
        },
        onPointerUp: () => setDragging(false),
      }}
      controls={
        <>
          <Tabs
            value={policy}
            onChange={setPolicy}
            options={[
              { id: "narrow", label: "Little variation" },
              { id: "memless", label: "Wide, no memory" },
              { id: "adr", label: "Wide, with memory" },
            ]}
          />
          <Slider
            label="Range of training"
            min={0.1}
            max={1.1}
            step={0.05}
            value={adrWidth}
            onChange={setAdrWidth}
            fmt={(v) => `${Math.round(v * 100)}%`}
          />
          <Slider
            label="Sensor noise"
            min={0}
            max={0.6}
            step={0.05}
            value={noise}
            onChange={setNoise}
            fmt={(v) => v.toFixed(2)}
          />
          <Btn onClick={() => setProbe({ m: 19.5, mu: 0.25 })}>Heavy and slippery</Btn>
        </>
      }
    >
      <Readout
        rows={[
          { label: "test: load, friction", value: `${probe.m.toFixed(1)} kg, ${probe.mu.toFixed(2)}`, color: R.ink },
          { label: "score", value: `${(activeScore * 100).toFixed(0)}%`, color: activeScore > 0.68 ? R.goal : R.error },
          { label: "trained loads", value: `${mLo.toFixed(1)}–${mHi.toFixed(1)} kg`, color: R.signal },
        ]}
      />
      <Legend
        items={[
          { color: R.goal, label: "agile, over 72%" },
          { color: R.plan, label: "cautious, 45–72%" },
          { color: R.error, label: "falls, under 45%" },
        ]}
      />

      {/* Heatmap cells */}
      {cells.map((c, idx) => (
        <rect
          key={idx}
          x={c.x}
          y={c.y}
          width={cw + 0.4}
          height={ch + 0.4}
          fill={c.fill}
          fillOpacity={0.35 + c.score * 0.48}
        />
      ))}
      <rect x={gx} y={gy} width={gw} height={gh} fill="none" stroke={R.world} strokeWidth={1.5} />

      {/* Training DR bounding box */}
      <rect
        x={bx1}
        y={by1}
        width={Math.max(4, bx2 - bx1)}
        height={Math.max(4, by2 - by1)}
        fill="none"
        stroke={R.ink}
        strokeWidth={2.2}
        strokeDasharray="6 4"
      />
      <text x={bx1 + 7} y={by1 + 16} fontFamily={MONO} fontSize={11} fill={R.ink}>
                trained range
      </text>

      {/* Axis labels */}
      <text x={gx + gw / 2} y={388} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.world}>
        Load m, 8 to 24 kg
      </text>
      <text
        x={24}
        y={gy + gh / 2}
        textAnchor="middle"
        fontFamily={MONO}
        fontSize={12}
        fill={R.world}
        transform={`rotate(-90 24 ${gy + gh / 2})`}
      >
        Friction μ, 0.1 to 1.2
      </text>

      {/* Draggable operating point */}
      <g
        style={{ cursor: "grab" }}
        onPointerDown={(e) => {
          e.stopPropagation();
          setDragging(true);
        }}
      >
        <circle cx={px} cy={py} r={11} fill="#fff" stroke={R.ink} strokeWidth={2.5} />
        <circle cx={px} cy={py} r={4.5} fill={R.signal} />
      </g>

      {/* Right panel: Gait posture + comparison bars */}
      <rect x={422} y={98} width={274} height={264} rx={2} fill={R.card} stroke={R.line} />
      <text x={438} y={120} fontFamily={MONO} fontSize={12} fill={R.ink}>
        With {probe.m.toFixed(1)} kg on a floor with μ = {probe.mu.toFixed(2)}
      </text>

      {/* Mini quadruped silhouette showing crouch/collapse/stride */}
      <line x1={444} y1={222} x2={674} y2={222} stroke={R.world} strokeWidth={2} />
      <g>
        <line x1={520} y1={182 + crouchDrop} x2={508} y2={222} stroke={R.ink} strokeWidth={4} strokeLinecap="round" />
        <line x1={598} y1={182 + crouchDrop} x2={610} y2={222} stroke={R.ink} strokeWidth={4} strokeLinecap="round" />
        <rect
          x={506}
          y={166 + crouchDrop}
          width={106}
          height={20}
          rx={2}
          fill={activeScore > 0.68 ? R.fillGreen : activeScore > 0.45 ? R.fillAmber : R.fillRed}
          stroke={activeScore > 0.68 ? R.goal : activeScore > 0.45 ? R.plan : R.error}
          strokeWidth={2}
        />
        <text x={559} y={242} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.world}>
          {policy === "memless"
            ? "low and slow, to be safe"
            : activeScore < 0.45
              ? "untrained conditions: it falls"
              : "walks upright"}
        </text>
      </g>

      {/* 3 comparison bars */}
      {[
        { label: "little", val: narrowScore, col: R.world, y: 266 },
        { label: "wide", val: memlessScore, col: R.plan, y: 298 },
        { label: "memory", val: adrScore, col: R.signal, y: 330 },
      ].map((b) => (
        <g key={b.label}>
          <text x={438} y={b.y + 12} fontFamily={MONO} fontSize={11.5} fill={R.ink}>
            {b.label}
          </text>
          <rect x={508} y={b.y} width={136} height={15} rx={2} fill="#fff" stroke={R.line} />
          <rect x={508} y={b.y} width={136 * b.val} height={15} rx={2} fill={b.col} />
          <text x={652} y={b.y + 12} fontFamily={MONO} fontSize={11} fill={R.ink}>
            {Math.round(b.val * 100)}%
          </text>
        </g>
      ))}
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 5.4 · Noticing ice within a few steps
// ---------------------------------------------------------------------------
type RmaMode = "rma" | "blind";

export function Rrl5_4() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [rmaMode, setRmaMode] = useState<RmaMode>("rma");
  const [winH, setWinH] = useState(40);
  const [adaptGain, setAdaptGain] = useState(0.18);
  const [playing, toggle] = useReducer((p) => !p, true);
  const [progress, setProgress] = useState(0.55);

  useRafLoop(
    (dt) => setProgress((p) => (p + dt * 0.14) % 1),
    { playing: playing && inView && !reduced },
  );

  const p = reduced ? 0.58 : progress;

  // 3 terrain zones along x in [0, 1]
  // 0..0.33: Dry concrete z* = (-0.6, -0.5)
  // 0.33..0.66: Ice (mu=0.15) z* = (0.75, -0.55)
  // 0.66..1.0: +6 kg payload z* = (0.2, 0.85)
  const trueLatent = (u: number): [number, number] => {
    if (u < 0.33) return [-0.6, -0.5];
    if (u < 0.66) return [0.75, -0.55];
    return [0.2, 0.85];
  };

  // Deterministic causal 1D CNN trajectory tracking z* over the 120-step episode
  const sim = useMemo(() => {
    const N = 120;
    const pts: {
      u: number;
      zTrue: [number, number];
      zHat: [number, number];
      mse: number;
      stability: number;
    }[] = [];
    let zx = -0.6;
    let zy = -0.5;
    const alpha = clamp(adaptGain * (50 / Math.max(12, winH)), 0.04, 0.45);
    const rng = mulberry32(4409);

    for (let i = 0; i < N; i++) {
      const u = i / (N - 1);
      const zt = trueLatent(u);
      if (rmaMode === "rma") {
        zx = lerp(zx, zt[0], alpha) + gaussSample(rng) * 0.018;
        zy = lerp(zy, zt[1], alpha) + gaussSample(rng) * 0.018;
      } else {
        zx = lerp(zx, -0.55, 0.05) + gaussSample(rng) * 0.025;
        zy = lerp(zy, -0.45, 0.05) + gaussSample(rng) * 0.025;
      }
      const mse = Math.pow(zx - zt[0], 2) + Math.pow(zy - zt[1], 2);
      const stability = clamp(1 - mse * 0.58, 0.12, 0.99);
      pts.push({ u, zTrue: zt, zHat: [zx, zy], mse, stability });
    }
    return pts;
  }, [rmaMode, winH, adaptGain]);

  const curStep = Math.min(sim.length - 1, Math.floor(p * sim.length));
  const cur = sim[curStep];

  // Track coordinates (left panel x: 30..410)
  const trackX = 32 + p * 360;
  const zoneLabel =
    p < 0.33 ? "dry floor" : p < 0.66 ? "ice" : "6 kg more load";
  const slipTilt = (1 - cur.stability) * (p >= 0.33 && p < 0.66 ? 18 : 10) * Math.sin(p * 48);
  const stride = Math.sin(p * 75) * 14 * cur.stability;

  // 2D Latent space (right panel cx=562, cy=196, r=105)
  const lx = (v: number) => 562 + clamp(v, -1.1, 1.1) * 95;
  const ly = (v: number) => 196 - clamp(v, -1.1, 1.1) * 85;

  // MSE sparkline (bottom right x: 438..692, y: 318..388)
  const mx = (i: number) => 444 + (i / (sim.length - 1)) * 240;
  const my = (mse: number) => 382 - clamp(mse / 2.2, 0, 1) * 52;

  return (
    <Stage
      innerRef={ref}
      title="Fig 5.4 · Noticing ice within a few steps"
      ariaLabel="A four-legged robot walks from dry floor to ice while its estimate of the ground follows the true value"
      controls={
        <>
          <Tabs
            value={rmaMode}
            onChange={setRmaMode}
            options={[
              { id: "rma", label: "With adaptation" },
              { id: "blind", label: "Without adaptation" },
            ]}
          />
          <Slider
            label="Memory H"
            min={15}
            max={75}
            step={5}
            value={winH}
            onChange={setWinH}
            fmt={(v) => `${v} steps`}
          />
          <Slider
            label="Speed of change"
            min={0.08}
            max={0.35}
            step={0.03}
            value={adaptGain}
            onChange={setAdaptGain}
            fmt={(v) => v.toFixed(2)}
          />
          <Btn
            onClick={() =>
              setProgress((pr) => (pr < 0.33 ? 0.38 : pr < 0.66 ? 0.72 : 0.08))
            }
          >
            Next zone
          </Btn>
          <Transport
            playing={playing}
            onPlay={toggle}
            onReset={() => setProgress(0.05)}
          />
        </>
      }
    >
      <Readout
        rows={[
          { label: "situation", value: zoneLabel, color: R.ink },
          { label: "error", value: cur.mse.toFixed(3), color: cur.mse < 0.15 ? R.goal : R.error },
          { label: "stability", value: `${Math.round(cur.stability * 100)}%`, color: cur.stability > 0.7 ? R.goal : R.error },
        ]}
      />
      <Legend
        items={[
          { color: R.goal, label: "true situation z*" },
          { color: R.signal, label: "robot's estimate" },
        ]}
      />

      {/* 3-Zone Floor Track */}
      <rect x={32} y={288} width={120} height={18} fill={R.card} stroke={R.line} />
      <rect x={152} y={288} width={120} height={18} fill={R.fillBlue} stroke={R.signal} />
      <rect x={272} y={288} width={126} height={18} fill={R.fillAmber} stroke={R.plan} />
      <text x={92} y={322} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.world}>
        dry, μ = 0.9
      </text>
      <text x={212} y={322} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.signal}>
        ice, μ = 0.15
      </text>
      <text x={335} y={322} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.ink}>
                6 kg more load
      </text>

      {/* Quadruped walking across terrain */}
      <g transform={`translate(${trackX}, 244) rotate(${slipTilt})`}>
        <line x1={-22} y1={10} x2={-22 - stride} y2={44} stroke={R.ink} strokeWidth={3.5} strokeLinecap="round" />
        <line x1={22} y1={10} x2={22 + stride} y2={44} stroke={R.ink} strokeWidth={3.5} strokeLinecap="round" />
        <rect
          x={-30}
          y={-6}
          width={60}
          height={18}
          rx={2}
          fill={cur.stability > 0.65 ? R.fillGreen : R.fillRed}
          stroke={cur.stability > 0.65 ? R.goal : R.error}
          strokeWidth={2}
        />
        {p >= 0.66 && (
          <rect x={-16} y={-22} width={32} height={15} rx={2} fill={R.plan} stroke={R.ink} strokeWidth={1.5} />
        )}
      </g>

      {/* Latent space diagram */}
      <rect x={432} y={88} width={264} height={212} rx={2} fill={R.card} stroke={R.line} />
      <text x={444} y={106} fontFamily={MONO} fontSize={11.5} fill={R.ink}>
        Map of situations (z₁, z₂)
      </text>
      <line x1={448} y1={196} x2={680} y2={196} stroke={R.line} />
      <line x1={562} y1={112} x2={562} y2={284} stroke={R.line} />

      {/* Regime cluster anchors */}
      {[
        { z: [-0.6, -0.5], txt: "dry" },
        { z: [0.75, -0.55], txt: "ice" },
        { z: [0.2, 0.85], txt: "load" },
      ].map((c) => (
        <g key={c.txt}>
          <circle cx={lx(c.z[0])} cy={ly(c.z[1])} r={16} fill="none" stroke={R.line} strokeDasharray="3 3" />
          <text x={lx(c.z[0]) + 21} y={ly(c.z[1]) + 4} fontFamily={MONO} fontSize={11} fill={R.world}>
            {c.txt}
          </text>
        </g>
      ))}

      {/* Adapter trajectory tail */}
      <polyline
        points={sim
          .slice(Math.max(0, curStep - 28), curStep + 1)
          .map((s) => `${lx(s.zHat[0]).toFixed(1)},${ly(s.zHat[1]).toFixed(1)}`)
          .join(" ")}
        fill="none"
        stroke={R.signal}
        strokeWidth={2.2}
      />
      {/* True z* diamond */}
      <polygon
        points={`${lx(cur.zTrue[0])},${ly(cur.zTrue[1]) - 8} ${lx(cur.zTrue[0]) + 8},${ly(cur.zTrue[1])} ${lx(cur.zTrue[0])},${ly(cur.zTrue[1]) + 8} ${lx(cur.zTrue[0]) - 8},${ly(cur.zTrue[1])}`}
        fill={R.goal}
      />
      {/* Current z_hat dot */}
      <circle cx={lx(cur.zHat[0])} cy={ly(cur.zHat[1])} r={6.5} fill={R.signal} stroke="#fff" strokeWidth={1.5} />

      {/* MSE sparkline */}
      <rect x={432} y={310} width={264} height={82} rx={2} fill={R.card} stroke={R.line} />
      <text x={444} y={326} fontFamily={MONO} fontSize={11} fill={R.ink}>
        Error of the estimate
      </text>
      <polyline
        points={sim.map((s, i) => `${mx(i).toFixed(1)},${my(s.mse).toFixed(1)}`).join(" ")}
        fill="none"
        stroke={R.error}
        strokeWidth={2}
      />
      <line x1={mx(curStep)} y1={330} x2={mx(curStep)} y2={384} stroke={R.ink} strokeDasharray="2 2" />
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 5.5 · How far should gradients reach?
// ---------------------------------------------------------------------------
type DiffMethod = "shac" | "bptt" | "ppo";
const CONTACT_IMPACTS = [11, 27, 43, 59];

export function Rrl5_5() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [method, setMethod] = useState<DiffMethod>("shac");
  const [horizonH, setHorizonH] = useState(16);
  const [stiffness, setStiffness] = useState(0.55);
  const [playing, toggle] = useReducer((p) => !p, true);
  const [epoch, setEpoch] = useState(0.65);

  useRafLoop(
    (dt) => setEpoch((e) => (e + dt * 0.25) % 1),
    { playing: playing && inView && !reduced },
  );

  const ep = reduced ? 0.72 : epoch;

  // Size of the gradient after passing back through h steps: it grows a little in every step
  // and jumps at every impact. The whole path always has 64 steps.
  const gradLog = (h: number) => {
    const rho = 1.12 + stiffness * 0.42;
    const impacts = CONTACT_IMPACTS.filter((c) => c <= h).length;
    return clamp((impacts * 3.5 + h * 0.14) * Math.log10(rho), 0, 5.5);
  };
  const sweep = Array.from({ length: 61 }, (_, k) => ({ h: k + 4, g: gradLog(k + 4) }));

  // Learning curves (samples 0..1M)
  const curves = useMemo(() => {
    const pts: { s: number; shac: number; bptt: number; ppo: number }[] = [];
    for (let i = 0; i <= 24; i++) {
      const s = i / 24;
      const shacOptPenalty = Math.exp(-Math.pow((horizonH - 18) / 28, 2));
      const shac = 0.94 * shacOptPenalty * (1 - Math.exp(-s * 6.8));
      const bptt = clamp(0.42 * (1 - Math.exp(-s * 3.1)) - stiffness * 0.18 * s, 0.05, 0.52);
      const ppo = 0.88 * (1 - Math.exp(-s * 1.45));
      pts.push({ s, shac, bptt, ppo });
    }
    return pts;
  }, [horizonH, stiffness]);

  // Top timeline coordinates (x: 42..680, y: 105..198)
  const tx = (step: number) => 48 + (step / 64) * 624;
  const hEnd = tx(method === "shac" ? horizonH : 64);

  // Bottom-left gradient norm plot (x: 34..346, y: 220..390)
  const gx = (h: number) => 56 + ((h - 4) / 60) * 276;
  const gy = (logG: number) => 372 - (logG / 5.5) * 120;

  // Bottom-right sample efficiency plot (x: 374..686, y: 220..390)
  const lx = (s: number) => 396 + s * 272;
  const ly = (ret: number) => 372 - clamp(ret, 0, 1) * 120;

  return (
    <Stage
      innerRef={ref}
      title="Fig 5.5 · How far should gradients reach?"
      ariaLabel="Gradients through a simulation for short and long windows, compared with learning without gradients"
      controls={
        <>
          <Tabs
            value={method}
            onChange={setMethod}
            options={[
              { id: "shac", label: "Short window (SHAC)" },
              { id: "bptt", label: "Whole path (BPTT)" },
              { id: "ppo", label: "No gradients of physics (PPO)" },
            ]}
          />
          <Slider
            label="Window H"
            min={4}
            max={64}
            step={4}
            value={horizonH}
            onChange={setHorizonH}
            fmt={(v) => `${v} steps`}
          />
          <Slider
            label="Hardness of contact"
            min={0.1}
            max={1.0}
            step={0.1}
            value={stiffness}
            onChange={setStiffness}
            fmt={(v) => v.toFixed(1)}
          />
          <Transport
            playing={playing}
            onPlay={toggle}
            onReset={() => setEpoch(0.05)}
          />
        </>
      }
    >
      <Readout
        rows={[
          { label: "window H", value: `${horizonH} steps`, color: R.signal },
          { label: "gradient, BPTT", value: `10^${gradLog(64).toFixed(1)}`, color: R.error },
          { label: "gradient, SHAC", value: `10^${gradLog(horizonH).toFixed(1)}`, color: R.signal },
        ]}
      />
      <Legend
        items={[
          { color: R.signal, label: "SHAC" },
          { color: R.error, label: "BPTT", dash: true },
          { color: R.world, label: "PPO" },
        ]}
      />

      {/* Top trajectory & contact spikes */}
      <rect x={34} y={92} width={652} height={112} rx={2} fill={R.card} stroke={R.line} />
      <text x={48} y={110} fontFamily={MONO} fontSize={11.5} fill={R.ink}>
        Steps through which the gradient is computed, with foot impacts
      </text>
      <line x1={48} y1={164} x2={672} y2={164} stroke={R.line} strokeWidth={2} />

      {/* Steps that carry the gradient */}
      {method !== "ppo" && (
        <rect
          x={48}
          y={122}
          width={hEnd - 48}
          height={66}
          rx={2}
          fill={method === "bptt" ? R.fillRed : R.fillBlue}
          fillOpacity={0.55}
          stroke={method === "bptt" ? R.error : R.signal}
          strokeWidth={1.8}
        />
      )}

      {/* Contact impact spikes */}
      {CONTACT_IMPACTS.map((c) => (
        <g key={c}>
          <line x1={tx(c)} y1={124} x2={tx(c)} y2={176} stroke={R.plan} strokeWidth={2.5} />
          <polygon points={`${tx(c) - 5},126 ${tx(c) + 5},126 ${tx(c)},116`} fill={R.plan} />
          <text x={tx(c)} y={200} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.ink}>
            impact
          </text>
        </g>
      ))}

      {/* The critic closes the short window */}
      {method === "shac" && (
        <>
          <circle cx={hEnd} cy={156} r={9} fill={R.goal} stroke="#fff" strokeWidth={1.8} />
          <text x={Math.min(615, hEnd + 12)} y={159} fontFamily={MONO} fontSize={11.5} fill={R.goal} fontWeight={600}>
            critic
          </text>
        </>
      )}

      {/* Bottom-left: Gradient norm vs H */}
      <rect x={34} y={216} width={316} height={176} rx={2} fill={R.card} stroke={R.line} />
      <text x={48} y={236} fontFamily={MONO} fontSize={11.5} fill={R.ink}>
        Size of the gradient (powers of ten)
      </text>
      <polyline
        points={sweep.map((d) => `${gx(d.h).toFixed(1)},${gy(d.g).toFixed(1)}`).join(" ")}
        fill="none"
        stroke={R.world}
        strokeWidth={2}
      />
      <circle cx={gx(64)} cy={gy(gradLog(64))} r={5} fill={R.error} />
      <circle cx={gx(horizonH)} cy={gy(gradLog(horizonH))} r={5} fill={R.signal} />
      <text x={192} y={386} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.world}>
        Steps passed, 4 to 64
      </text>

      {/* Bottom-right: Sample efficiency */}
      <rect x={370} y={216} width={316} height={176} rx={2} fill={R.card} stroke={R.line} />
      <text x={384} y={236} fontFamily={MONO} fontSize={11.5} fill={R.ink}>
        Score during training
      </text>
      <polyline
        points={curves.map((d) => `${lx(d.s).toFixed(1)},${ly(d.shac).toFixed(1)}`).join(" ")}
        fill="none"
        stroke={R.signal}
        strokeWidth={2.5}
      />
      <polyline
        points={curves.map((d) => `${lx(d.s).toFixed(1)},${ly(d.bptt).toFixed(1)}`).join(" ")}
        fill="none"
        stroke={R.error}
        strokeWidth={2}
        strokeDasharray="4 3"
      />
      <polyline
        points={curves.map((d) => `${lx(d.s).toFixed(1)},${ly(d.ppo).toFixed(1)}`).join(" ")}
        fill="none"
        stroke={R.world}
        strokeWidth={2}
      />
      <line x1={lx(ep)} y1={246} x2={lx(ep)} y2={372} stroke={R.ink} strokeDasharray="2 2" />
      <text x={528} y={386} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.world}>
        Simulated steps, 0 to 1 million
      </text>
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 5.6 · Teaching the simulator about reality
// ---------------------------------------------------------------------------
interface SimOptParam {
  m: number;
  damp: number;
  rest: number;
}

function simArmResponse(p: SimOptParam): number[] {
  const dt = 0.02;
  const pts: number[] = [];
  let q = 0.0;
  let dq = 3.2;
  for (let i = 0; i < 45; i++) {
    const torque = 14.0 * Math.cos(i * dt * 4.5);
    const ddq = (torque - p.damp * dq - 9.81 * p.m * 0.28 * Math.sin(q)) / (p.m * 0.35);
    dq += ddq * dt;
    q += dq * dt;
    if (q > 1.15) {
      q = 1.15;
      dq = -dq * p.rest;
    }
    pts.push(q);
  }
  return pts;
}

export function Rrl5_6() {
  const { ref } = useStageVisibility();
  const [twinSeed, setTwinSeed] = useState(1);
  const [probeIter, setProbeIter] = useState(1); // 0..3 probes executed
  const [klTrust, setKlTrust] = useState(0.55);

  const trueParam = useMemo<SimOptParam>(() => {
    const rng = mulberry32(8200 + twinSeed * 137);
    return {
      m: Number((1.4 + rng() * 1.4).toFixed(2)),
      damp: Number((0.45 + rng() * 0.75).toFixed(2)),
      rest: Number((0.25 + rng() * 0.45).toFixed(2)),
    };
  }, [twinSeed]);

  const realTrace = useMemo(() => simArmResponse(trueParam), [trueParam]);

  // Compute posterior Gaussian (mean, std) after `probeIter` SimOpt Bayesian updates
  const posterior = useMemo(() => {
    let mean: SimOptParam = { m: 2.1, damp: 0.8, rest: 0.5 };
    let std: SimOptParam = { m: 0.72, damp: 0.44, rest: 0.28 };
    const rng = mulberry32(9901 + twinSeed * 53);

    for (let it = 0; it < probeIter; it++) {
      // Sample 24 particles and weight by trajectory discrepancy against realTrace
      const particles: { p: SimOptParam; w: number }[] = [];
      for (let j = 0; j < 24; j++) {
        const cand: SimOptParam = {
          m: clamp(mean.m + gaussSample(rng) * std.m, 0.8, 3.4),
          damp: clamp(mean.damp + gaussSample(rng) * std.damp, 0.15, 1.5),
          rest: clamp(mean.rest + gaussSample(rng) * std.rest, 0.05, 0.9),
        };
        const tr = simArmResponse(cand);
        const mse = tr.reduce((acc, q, k) => acc + Math.pow(q - realTrace[k], 2), 0) / tr.length;
        const w = Math.exp(-mse * (10 + klTrust * 22));
        particles.push({ p: cand, w });
      }
      const wSum = particles.reduce((a, b) => a + b.w, 0) || 1;
      const newMean = {
        m: particles.reduce((a, b) => a + b.p.m * b.w, 0) / wSum,
        damp: particles.reduce((a, b) => a + b.p.damp * b.w, 0) / wSum,
        rest: particles.reduce((a, b) => a + b.p.rest * b.w, 0) / wSum,
      };
      const stepBlend = clamp(0.45 + klTrust * 0.4, 0.35, 0.88);
      mean = {
        m: lerp(mean.m, newMean.m, stepBlend),
        damp: lerp(mean.damp, newMean.damp, stepBlend),
        rest: lerp(mean.rest, newMean.rest, stepBlend),
      };
      std = {
        m: Math.max(0.08, std.m * (1 - 0.38 * stepBlend)),
        damp: Math.max(0.06, std.damp * (1 - 0.38 * stepBlend)),
        rest: Math.max(0.04, std.rest * (1 - 0.38 * stepBlend)),
      };
    }

    const drawnParticles: SimOptParam[] = [];
    for (let j = 0; j < 18; j++) {
      drawnParticles.push({
        m: clamp(mean.m + gaussSample(rng) * std.m, 0.8, 3.4),
        damp: clamp(mean.damp + gaussSample(rng) * std.damp, 0.15, 1.5),
        rest: clamp(mean.rest + gaussSample(rng) * std.rest, 0.05, 0.9),
      });
    }
    return { mean, std, drawnParticles };
  }, [probeIter, klTrust, realTrace, twinSeed]);

  const meanTrace = useMemo(() => simArmResponse(posterior.mean), [posterior.mean]);
  const particleTraces = useMemo(
    () => posterior.drawnParticles.map((p) => simArmResponse(p)),
    [posterior.drawnParticles],
  );

  // Left trajectory chart (x: 34..382, y: 98..388)
  const tx = (i: number) => 46 + (i / 44) * 322;
  const ty = (q: number) => 356 - clamp((q + 0.1) / 1.35, 0, 1) * 218;

  // Right posterior particle cloud (x: 404..686, y: 98..288)
  const px = (m: number) => 420 + ((m - 0.8) / 2.6) * 246;
  const py = (d: number) => 272 - ((d - 0.15) / 1.35) * 144;

  const meanErr = Math.sqrt(
    meanTrace.reduce((acc, q, k) => acc + Math.pow(q - realTrace[k], 2), 0) / meanTrace.length,
  );

  return (
    <Stage
      innerRef={ref}
      title="Fig 5.6 · Teaching the simulator about reality"
      ariaLabel="Estimates of mass, damping and bounce that move towards the real values after a few experiments"
      controls={
        <>
          <Btn
            active={probeIter < 3}
            onClick={() => setProbeIter((i) => (i >= 3 ? 0 : i + 1))}
          >
            {probeIter >= 3 ? "Start again" : `Run test ${probeIter + 1} of 3`}
          </Btn>
          <Slider
            label="Largest change"
            min={0.2}
            max={0.95}
            step={0.05}
            value={klTrust}
            onChange={setKlTrust}
            fmt={(v) => v.toFixed(2)}
          />
          <Btn onClick={() => { setTwinSeed((s) => s + 1); setProbeIter(0); }}>
            New robot
          </Btn>
          <Btn onClick={() => setProbeIter(0)}>Reset</Btn>
        </>
      }
    >
      <Readout
        rows={[
          { label: "tests on the robot", value: `${probeIter} of 3`, color: R.ink },
          { label: "remaining error", value: `${meanErr.toFixed(3)} rad`, color: meanErr < 0.06 ? R.goal : R.plan },
          { label: "mass, damping", value: `${posterior.mean.m.toFixed(2)} kg, ${posterior.mean.damp.toFixed(2)}`, color: R.signal },
        ]}
      />
      <Legend
        items={[
          { color: R.goal, label: "real robot" },
          { color: R.signal, label: "candidate simulations" },
          { color: R.plan, label: "average of the candidates", dash: true },
        ]}
      />

      {/* Left Trajectory Matching */}
      <rect x={34} y={92} width={350} height={298} rx={2} fill={R.card} stroke={R.line} />
      <text x={48} y={112} fontFamily={MONO} fontSize={11.5} fill={R.ink}>
        Joint angle during a test movement
      </text>
      {particleTraces.map((tr, j) => (
        <polyline
          key={j}
          points={tr.map((q, i) => `${tx(i).toFixed(1)},${ty(q).toFixed(1)}`).join(" ")}
          fill="none"
          stroke={R.signal}
          strokeWidth={1.2}
          opacity={0.32}
        />
      ))}
      <polyline
        points={realTrace.map((q, i) => `${tx(i).toFixed(1)},${ty(q).toFixed(1)}`).join(" ")}
        fill="none"
        stroke={R.goal}
        strokeWidth={3}
      />
      <polyline
        points={meanTrace.map((q, i) => `${tx(i).toFixed(1)},${ty(q).toFixed(1)}`).join(" ")}
        fill="none"
        stroke={R.plan}
        strokeWidth={2.2}
        strokeDasharray="5 3"
      />
      <text x={209} y={378} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.world}>
        Time, 0 to 0.9 s
      </text>

      {/* Right Posterior Belief over (m, damp) */}
      <rect x={402} y={92} width={286} height={206} rx={2} fill={R.card} stroke={R.line} />
      <text x={416} y={112} fontFamily={MONO} fontSize={11.5} fill={R.ink}>
        Mass and damping of the candidates
      </text>
      <ellipse
        cx={px(posterior.mean.m)}
        cy={py(posterior.mean.damp)}
        rx={(posterior.std.m / 2.6) * 246 * 1.4}
        ry={(posterior.std.damp / 1.35) * 144 * 1.4}
        fill={R.fillBlue}
        fillOpacity={0.35}
        stroke={R.signal}
        strokeDasharray="4 3"
      />
      {posterior.drawnParticles.map((pt, j) => (
        <circle key={j} cx={px(pt.m)} cy={py(pt.damp)} r={3.5} fill={R.signal} opacity={0.75} />
      ))}
      {/* True hidden star */}
      <circle cx={px(trueParam.m)} cy={py(trueParam.damp)} r={6.5} fill={R.goal} stroke="#fff" strokeWidth={1.5} />
      <text x={545} y={290} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.world}>
        Mass m across, damping c up
      </text>

      {/* Bottom-right Restitution bar */}
      <rect x={402} y={310} width={286} height={80} rx={2} fill={R.card} stroke={R.line} />
      <text x={416} y={330} fontFamily={MONO} fontSize={11.5} fill={R.ink}>
        Bounciness: true {trueParam.rest.toFixed(2)}, estimated {posterior.mean.rest.toFixed(2)} ± {posterior.std.rest.toFixed(2)}
      </text>
      <line x1={420} y1={362} x2={668} y2={362} stroke={R.line} strokeWidth={4} strokeLinecap="round" />
      <rect
        x={420 + clamp((posterior.mean.rest - posterior.std.rest) / 0.9, 0, 1) * 248}
        y={355}
        width={Math.max(8, ((2 * posterior.std.rest) / 0.9) * 248)}
        height={14}
        rx={2}
        fill={R.signal}
        opacity={0.45}
      />
      <circle cx={420 + (trueParam.rest / 0.9) * 248} cy={362} r={5.5} fill={R.goal} />
      <circle cx={420 + (posterior.mean.rest / 0.9) * 248} cy={362} r={4.5} fill={R.plan} />
    </Stage>
  );
}
