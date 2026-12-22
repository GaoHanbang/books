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
  type Poly3D,
  type Camera3D,
  v3,
  quat,
  seg3,
  dot3,
  label3,
  grid3,
  box3,
  Scene3D,
  useOrbit,
} from "../kit";

// ===========================================================================
// Chapter 7 · Robots that walk
// Six interactive figures, numbered in the order of the chapter.
// ===========================================================================

const poly3 = (pts: V3[], fill: string, o: Partial<Poly3D> = {}): Poly3D => ({
  kind: "poly",
  pts,
  fill,
  ...o,
});

function sampleNormal(rng: () => number): number {
  const u1 = Math.max(rng(), 1e-6);
  const u2 = rng();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

// ---------------------------------------------------------------------------
// Fig 7.1 · A push, and a step to catch it
// ---------------------------------------------------------------------------
type LipmCtrl = "ankle" | "rl_step";

type LipmState = {
  x: number; // world CoM x (m)
  xd: number; // world CoM dx/dt (m/s)
  footX: number; // stance foot center x (m)
  stepPhase: number; // 0 = double/single stance, (0,1) = swing step active
  stepStartX: number;
  stepTargetX: number;
  steps: number;
  fallen: boolean;
  lastPushN: number;
  pushFlash: number;
  trail: { dx: number; vNorm: number }[];
};

const INITIAL_LIPM: LipmState = {
  x: 0.0,
  xd: 0.0,
  footX: 0.0,
  stepPhase: 0,
  stepStartX: 0.0,
  stepTargetX: 0.0,
  steps: 0,
  fallen: false,
  lastPushN: 0,
  pushFlash: 0,
  trail: [{ dx: 0, vNorm: 0 }],
};

export function Rrl7_1() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [comZ, setComZ] = useState(0.9);
  const [ctrl, setCtrl] = useState<LipmCtrl>("rl_step");
  const [playing, toggle] = useReducer((p) => !p, true);
  const [sim, setSim] = useState<LipmState>(INITIAL_LIPM);
  const [dragForceX, setDragForceX] = useState<number | null>(null);

  const g = 9.81;
  const omega0 = Math.sqrt(g / comZ);
  const footHeel = -0.11;
  const footToe = 0.13;

  const stepPhysics = (s: LipmState, dt: number, mode: LipmCtrl): LipmState => {
    if (s.fallen) return { ...s, pushFlash: Math.max(0, s.pushFlash - dt * 2.5) };
    let { x, xd, footX, stepPhase, stepStartX, stepTargetX, steps } = s;
    let fallen = false;
    const sub = 4;
    const h = dt / sub;
    for (let i = 0; i < sub; i++) {
      const xi = x + xd / omega0;
      const errXi = xi - footX;
      if (mode === "rl_step" && stepPhase === 0 && (errXi > footToe + 0.015 || errXi < footHeel - 0.015)) {
        stepPhase = 0.001;
        stepStartX = footX;
        stepTargetX = clamp(xi + 0.02 * Math.sign(xd), footX - 0.65, footX + 0.65);
      }
      if (stepPhase > 0) {
        stepPhase += h / 0.27;
        if (stepPhase >= 1) {
          footX = stepTargetX;
          stepPhase = 0;
          steps += 1;
        }
      }
      const xCop = clamp(xi, footX + footHeel, footX + footToe);
      const xdd = omega0 * omega0 * (x - xCop) - 0.08 * xd;
      xd += xdd * h;
      x += xd * h;
      // Gentle centering recenter when stable inside foot
      if (stepPhase === 0 && Math.abs(x - footX) < 0.04 && Math.abs(xd) < 0.03) {
        xd *= 0.96;
      }
      if (Math.abs(x - footX) > 0.68) {
        fallen = true;
        break;
      }
    }
    const vNorm = xd / omega0;
    const trail = [...s.trail, { dx: x - footX, vNorm }].slice(-48);
    return {
      x,
      xd,
      footX,
      stepPhase,
      stepStartX,
      stepTargetX,
      steps,
      fallen,
      lastPushN: s.lastPushN,
      pushFlash: Math.max(0, s.pushFlash - dt * 2.2),
      trail,
    };
  };

  useRafLoop(
    (dt) => {
      setSim((s) => stepPhysics(s, dt, ctrl));
    },
    { playing: playing && inView && !reduced },
  );

  const applyImpulse = (forceN: number) => {
    const dv = (forceN * 0.19) / 52; // impulse over 0.19s on 52kg biped
    setSim((s) => {
      if (s.fallen) {
        return {
          ...INITIAL_LIPM,
          xd: dv,
          lastPushN: forceN,
          pushFlash: 1,
          trail: [{ dx: 0, vNorm: dv / omega0 }],
        };
      }
      return {
        ...s,
        xd: clamp(s.xd + dv, -2.4, 2.4),
        lastPushN: forceN,
        pushFlash: 1,
      };
    });
  };

  const resetAll = () => {
    setSim(INITIAL_LIPM);
    setDragForceX(null);
  };

  // World-to-stage mapping centered smoothly on current foot/CoM camera window
  const camCenter = Math.round(sim.footX * 2) / 2;
  const wx = (worldM: number) => 215 + (worldM - camCenter) * 185;
  const groundY = 356;
  const comPx = wx(sim.x);
  const comPy = groundY - comZ * 172;
  const footPx = wx(sim.footX);
  const xiWorld = sim.x + sim.xd / omega0;
  const xiPx = wx(xiWorld);
  const xCopWorld = clamp(xiWorld, sim.footX + footHeel, sim.footX + footToe);
  const copPx = wx(xCopWorld);
  const xiOutside = xiWorld > sim.footX + footToe || xiWorld < sim.footX + footHeel;

  // Swing foot position
  const swingWorldX =
    sim.stepPhase > 0
      ? lerp(sim.stepStartX, sim.stepTargetX, sim.stepPhase)
      : sim.footX - 0.04;
  const swingLift = sim.stepPhase > 0 ? Math.sin(sim.stepPhase * Math.PI) * 34 : 0;
  const swingPx = wx(swingWorldX);
  const swingPy = groundY - swingLift;

  // Knee hint for 2-link sagittal legs
  const kneePos = (hipX: number, hipY: number, ankleX: number, ankleY: number) => {
    const mx = (hipX + ankleX) * 0.5;
    const my = (hipY + ankleY) * 0.5;
    const dist = Math.hypot(ankleX - hipX, ankleY - hipY);
    const bend = clamp(Math.sqrt(Math.max(0, 170 * 170 - dist * dist * 0.25)) * 0.24, 4, 26);
    return { x: mx + bend, y: my };
  };
  const hipX = comPx;
  const hipY = comPy + 18;
  const kStance = kneePos(hipX, hipY, footPx, groundY);
  const kSwing = kneePos(hipX, hipY, swingPx, swingPy);

  // Right-side phase portrait mapping (x: 446..686, y: 126..366)
  const ppCx = 566;
  const ppCy = 246;
  const ppScale = 165; // px per m
  const ppPt = (dx: number, vNorm: number) => ({
    x: clamp(ppCx + dx * ppScale, 446, 686),
    y: clamp(ppCy - vNorm * ppScale, 126, 366),
  });
  const curPP = ppPt(sim.x - sim.footX, sim.xd / omega0);
  const trailPath = sim.trail
    .map((pt, i) => {
      const p = ppPt(pt.dx, pt.vNorm);
      return `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
    })
    .join(" ");

  // Capture corridor polygon: footHeel <= dx + vNorm <= footToe
  const corrTopLeft = ppPt(footHeel - 0.65, 0.65);
  const corrTopRight = ppPt(footToe - 0.65, 0.65);
  const corrBotRight = ppPt(footToe + 0.65, -0.65);
  const corrBotLeft = ppPt(footHeel + 0.65, -0.65);

  return (
    <Stage
      innerRef={ref}
      title="Fig 7.1 · A push, and a step to catch it"
      ariaLabel={`LIPM biped in ${ctrl} mode: CoM offset ${(sim.x - sim.footX).toFixed(2)} m, Capture Point ${(xiWorld - sim.footX).toFixed(2)} m, steps taken ${sim.steps}`}
      svgProps={{
        onPointerMove: (e) => {
          if (dragForceX === null) return;
          const [px] = svgPoint(e);
          setDragForceX(clamp((px - comPx) * 2.4, -260, 260));
        },
        onPointerUp: () => {
          if (dragForceX !== null && Math.abs(dragForceX) > 15) {
            applyImpulse(Math.round(dragForceX));
          }
          setDragForceX(null);
        },
      }}
      controls={
        <>
          <Tabs
            value={ctrl}
            onChange={(m) => {
              setCtrl(m);
              resetAll();
            }}
            options={[
              { id: "rl_step", label: "May take a step" },
              { id: "ankle", label: "Feet stay in place" },
            ]}
          />
          <Slider label="Height z₀" min={0.65} max={1.15} step={0.05} value={comZ} onChange={setComZ} fmt={(v) => `${v.toFixed(2)} m`} />
          <Btn onClick={() => applyImpulse(-150)}>Push −150 N</Btn>
          <Btn onClick={() => applyImpulse(140)}>Push +140 N</Btn>
          <Btn onClick={() => applyImpulse(230)}>Push +230 N</Btn>
          <Transport
            playing={playing}
            onPlay={toggle}
            onStep={() => setSim((s) => stepPhysics(s, 0.03, ctrl))}
            onReset={resetAll}
          />
        </>
      }
    >
      {/* Left Simulation Arena */}
      <rect x={20} y={114} width={402} height={292} rx={2} fill={R.card} stroke={R.line} />
      <line x1={26} y1={groundY} x2={416} y2={groundY} stroke={R.world} strokeWidth={2} />
      {[-1.0, -0.5, 0, 0.5, 1.0].map((tick) => {
        const tx = wx(camCenter + tick);
        if (tx < 34 || tx > 410) return null;
        return (
          <g key={tick}>
            <line x1={tx} y1={groundY} x2={tx} y2={groundY + 7} stroke={R.line} strokeWidth={1.5} />
            <text x={tx} y={groundY + 21} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.world}>
              {(camCenter + tick).toFixed(1)}m
            </text>
          </g>
        );
      })}

      {/* Support Polygon Bar */}
      <rect
        x={wx(sim.footX + footHeel)}
        y={groundY - 6}
        width={(footToe - footHeel) * 185}
        height={10}
        rx={2}
        fill={R.fillGreen}
        stroke={R.goal}
        strokeWidth={1.5}
      />

      {/* Swing target ghost */}
      {sim.stepPhase > 0 && (
        <g opacity={0.75}>
          <circle cx={wx(sim.stepTargetX)} cy={groundY} r={5} fill="none" stroke={R.plan} strokeWidth={2} strokeDasharray="3 2" />
          <text x={wx(sim.stepTargetX)} y={groundY + 34} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.ink}>
            next step
          </text>
        </g>
      )}

      {/* Biped Skeleton */}
      <g opacity={sim.fallen ? 0.55 : 1}>
        {/* Swing leg */}
        <polyline
          points={`${hipX},${hipY} ${kSwing.x},${kSwing.y} ${swingPx},${swingPy}`}
          fill="none"
          stroke={R.world}
          strokeWidth={4}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <line x1={swingPx - 14} y1={swingPy} x2={swingPx + 18} y2={swingPy} stroke={R.world} strokeWidth={4} strokeLinecap="round" />

        {/* Stance leg */}
        <polyline
          points={`${hipX},${hipY} ${kStance.x},${kStance.y} ${footPx},${groundY}`}
          fill="none"
          stroke={R.ink}
          strokeWidth={5}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <line x1={wx(sim.footX + footHeel)} y1={groundY} x2={wx(sim.footX + footToe)} y2={groundY} stroke={R.ink} strokeWidth={5} strokeLinecap="round" />

        {/* Torso + head */}
        <line x1={hipX} y1={hipY} x2={comPx + clamp(sim.xd * 8, -14, 14)} y2={comPy - 34} stroke={R.ink} strokeWidth={8} strokeLinecap="round" />
        <circle cx={comPx + clamp(sim.xd * 10, -16, 16)} cy={comPy - 48} r={12} fill={R.card} stroke={R.ink} strokeWidth={3} />

        {/* CoM vertical drop + dot */}
        <line x1={comPx} y1={comPy} x2={comPx} y2={groundY} stroke={R.signal} strokeWidth={1.5} strokeDasharray="4 3" />
        <circle cx={comPx} cy={comPy} r={7.5} fill={R.signal} stroke={R.card} strokeWidth={2} />

        {/* Interactive Push Handle */}
        <circle
          cx={comPx}
          cy={comPy - 16}
          r={13}
          fill="transparent"
          style={{ cursor: "ew-resize" }}
          onPointerDown={(e) => {
            e.stopPropagation();
            setDragForceX(0);
          }}
        />
      </g>

      {/* Active Push Arrow (from drag or recent impulse) */}
      {dragForceX !== null && Math.abs(dragForceX) > 4 && (
        <g>
          {svgArrow(comPx, comPy - 18, comPx + clamp(dragForceX / 2.4, -100, 100), comPy - 18, R.error, 3, 9)}
          <text x={comPx + clamp(dragForceX / 2.4, -100, 100)} y={comPy - 28} textAnchor="middle" fontFamily={MONO} fontSize={11.5} fill={R.error}>
            {Math.round(dragForceX)} N
          </text>
        </g>
      )}
      {dragForceX === null && sim.pushFlash > 0.05 && (
        <g opacity={sim.pushFlash}>
          {svgArrow(
            comPx - Math.sign(sim.lastPushN) * 68,
            comPy - 18,
            comPx - Math.sign(sim.lastPushN) * 12,
            comPy - 18,
            R.error,
            3.5,
            10,
          )}
          <text x={comPx - Math.sign(sim.lastPushN) * 44} y={comPy - 30} textAnchor="middle" fontFamily={MONO} fontSize={11.5} fill={R.error}>
            {sim.lastPushN > 0 ? `+${sim.lastPushN}` : sim.lastPushN} N
          </text>
        </g>
      )}

      {/* CoP & Capture Point Markers on Ground */}
      <polygon points={`${copPx},${groundY - 12} ${copPx + 6},${groundY - 5} ${copPx},${groundY + 2} ${copPx - 6},${groundY - 5}`} fill={R.plan} />
      <g transform={`translate(${clamp(xiPx, 30, 412)} ${groundY})`}>
        <line x1={-6} y1={-6} x2={6} y2={6} stroke={xiOutside ? R.error : R.goal} strokeWidth={2.5} />
        <line x1={-6} y1={6} x2={6} y2={-6} stroke={xiOutside ? R.error : R.goal} strokeWidth={2.5} />
        <text x={0} y={-14} textAnchor="middle" fontFamily={MONO} fontSize={11} fontWeight={700} fill={xiOutside ? R.error : R.goal}>
          ξ
        </text>
      </g>

      {sim.fallen && (
        <text x={221} y={162} textAnchor="middle" fontFamily={MONO} fontSize={15} fontWeight={700} fill={R.error}>
          The robot falls over.
        </text>
      )}

      {/* Right Panel: Phase Portrait (x - x_foot, xdot/w0) */}
      <rect x={436} y={114} width={262} height={292} rx={2} fill={R.card} stroke={R.line} />
      <text x={450} y={134} fontFamily={MONO} fontSize={11.5} fill={R.world}>
        Position (right) and speed (up)
      </text>
      <clipPath id="rrl71-clip">
        <rect x={446} y={140} width={240} height={226} rx={2} />
      </clipPath>
      <g clipPath="url(#rrl71-clip)">
        <polygon
          points={`${corrTopLeft.x},${corrTopLeft.y} ${corrTopRight.x},${corrTopRight.y} ${corrBotRight.x},${corrBotRight.y} ${corrBotLeft.x},${corrBotLeft.y}`}
          fill={R.fillGreen}
          opacity={0.75}
        />
        <line x1={446} y1={ppCy} x2={686} y2={ppCy} stroke={R.line} strokeWidth={1} />
        <line x1={ppCx} y1={140} x2={ppCx} y2={366} stroke={R.line} strokeWidth={1} />
        {/* Support polygon vertical bounds */}
        <line x1={ppCx + footHeel * ppScale} y1={140} x2={ppCx + footHeel * ppScale} y2={366} stroke={R.plan} strokeDasharray="3 3" strokeWidth={1.2} />
        <line x1={ppCx + footToe * ppScale} y1={140} x2={ppCx + footToe * ppScale} y2={366} stroke={R.plan} strokeDasharray="3 3" strokeWidth={1.2} />
        <path d={trailPath} fill="none" stroke={R.signal} strokeWidth={2} opacity={0.85} />
        <circle cx={curPP.x} cy={curPP.y} r={5.5} fill={xiOutside ? R.error : R.signal} stroke={R.card} strokeWidth={1.5} />
      </g>
      <text x={566} y={388} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.world}>
        green: can stop without a step
      </text>

      <Readout
        x={24}
        y={28}
        rows={[
          { label: "ω₀ = √(g/z₀)", value: `${omega0.toFixed(2)} rad/s`, color: R.ink },
          { label: "ξ from the foot", value: `${(xiWorld - sim.footX).toFixed(3)} m`, color: xiOutside ? R.error : R.goal },
          { label: "steps, state", value: `${sim.steps} · ${sim.fallen ? "fallen" : sim.stepPhase > 0 ? "stepping" : "stands"}`, color: sim.fallen ? R.error : R.signal },
        ]}
      />
      <Legend
        x={448}
        y={28}
        items={[
          { color: R.signal, label: "center of mass" },
          { color: R.plan, label: "center of pressure" },
          { color: R.error, label: "capture point ξ" },
        ]}
      />
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 7.2 · Four legs, four rhythms
// ---------------------------------------------------------------------------
type GaitId = "walk" | "trot" | "pace" | "bound";

const GAIT_SPECS: Record<
  GaitId,
  { label: string; offsets: [number, number, number, number]; duty: number; optSpeed: number }
> = {
  walk: { label: "Walk", offsets: [0, 0.5, 0.25, 0.75], duty: 0.74, optSpeed: 0.55 },
  trot: { label: "Trot", offsets: [0, 0.5, 0.5, 0], duty: 0.5, optSpeed: 1.45 },
  pace: { label: "Pace", offsets: [0, 0.5, 0, 0.5], duty: 0.52, optSpeed: 1.8 },
  bound: { label: "Bound", offsets: [0, 0, 0.5, 0.5], duty: 0.42, optSpeed: 2.55 },
};

const LEG_NAMES = ["FL", "FR", "RL", "RR"] as const;
const HIP_POS: V3[] = [
  [0.29, 0.16, 0],
  [0.29, -0.16, 0],
  [-0.29, 0.16, 0],
  [-0.29, -0.16, 0],
];

function cotCurve(gait: GaitId, speed: number): number {
  const s = GAIT_SPECS[gait];
  const base = gait === "walk" ? 0.24 : gait === "trot" ? 0.28 : gait === "pace" ? 0.34 : 0.36;
  const spread = gait === "walk" ? 0.48 : gait === "trot" ? 0.85 : gait === "pace" ? 0.95 : 1.05;
  const diff = (speed - s.optSpeed) / spread;
  return base + 0.32 * diff * diff + 0.04 / Math.max(speed, 0.35);
}

export function Rrl7_2() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const orbit = useOrbit(-36, 22);
  const [gait, setGait] = useState<GaitId>("trot");
  const [speed, setSpeed] = useState(1.4);
  const [phase, setPhase] = useState(0.18);
  const [playing, toggle] = useReducer((p) => !p, true);

  const spec = GAIT_SPECS[gait];
  const freq = 0.85 + speed * 0.65;

  useRafLoop(
    (dt) => {
      setPhase((p) => (p + dt * freq) % 1);
    },
    { playing: playing && inView && !reduced },
  );

  const pitchOsc = gait === "bound" ? 0.18 * Math.sin(phase * Math.PI * 2) : 0.025 * Math.sin(phase * Math.PI * 4);
  const zBody = 0.38 + (gait === "bound" ? 0.035 * Math.cos(phase * Math.PI * 2) : 0.012 * Math.sin(phase * Math.PI * 4));
  const bodyQ = quat.fromEuler(0, pitchOsc, 0);
  const strideAmp = clamp(0.08 + speed * 0.085, 0.08, 0.28);

  const cam: Camera3D = {
    yawDeg: orbit.yawDeg,
    pitchDeg: orbit.pitchDeg,
    dist: 3.4,
    zoom: 175,
    cx: 205,
    cy: 268,
    target: [0, 0, 0.18],
  };

  // Compute 4 leg configurations + support polygon
  const legPhases = spec.offsets.map((off) => (phase + off) % 1);
  const groundedFeet: V3[] = [];
  const legPrims: Prim3D[] = [];

  legPhases.forEach((phi, i) => {
    const stance = phi < spec.duty;
    const hipWorld = v3.add([0, 0, zBody], quat.rotate(bodyQ, HIP_POS[i]));
    let xOff = 0;
    let zFoot = 0;
    if (stance) {
      const s = phi / spec.duty;
      xOff = lerp(strideAmp, -strideAmp, s);
      zFoot = 0;
    } else {
      const s = (phi - spec.duty) / (1 - spec.duty);
      xOff = lerp(-strideAmp, strideAmp, s);
      zFoot = Math.sin(s * Math.PI) * (0.085 + speed * 0.02);
    }
    const footWorld: V3 = [HIP_POS[i][0] + xOff, HIP_POS[i][1] * 1.08, zFoot];
    if (stance) groundedFeet.push([footWorld[0], footWorld[1], 0.004]);

    // 2-link sagittal knee bend (thigh L1=0.22, shin L2=0.22)
    const dx = footWorld[0] - hipWorld[0];
    const dz = footWorld[2] - hipWorld[2];
    const dist = clamp(Math.hypot(dx, dz), 0.14, 0.42);
    const L = 0.22;
    const hKnee = Math.sqrt(Math.max(0.001, L * L - (dist * 0.5) * (dist * 0.5)));
    const mid: V3 = v3.lerp(hipWorld, footWorld, 0.5);
    const dirX = -dz / dist;
    const dirZ = dx / dist;
    const kneeSign = i < 2 ? -1 : 1; // front knees bend backward, rear knees forward/backward style
    const kneeWorld: V3 = [mid[0] + kneeSign * hKnee * dirX, mid[1], mid[2] + kneeSign * hKnee * dirZ];

    const col = stance ? R.signal : R.plan;
    legPrims.push(
      seg3(hipWorld, kneeWorld, col, { width: 3.4 }),
      seg3(kneeWorld, footWorld, col, { width: 3.0 }),
      dot3(hipWorld, R.ink, { r: 3.2 }),
      dot3(kneeWorld, col, { r: 3 }),
      dot3(footWorld, stance ? R.goal : R.plan, { r: stance ? 5 : 3.8 }),
    );
  });

  // Order grounded feet counter-clockwise around origin for clean polygon
  const sortedFeet = [...groundedFeet].sort((a, b) => Math.atan2(a[1], a[0]) - Math.atan2(b[1], b[0]));
  const supportPrims: Prim3D[] =
    sortedFeet.length >= 3
      ? [poly3(sortedFeet, R.fillGreen, { opacity: 0.72, stroke: R.goal })]
      : sortedFeet.length === 2
        ? [seg3(sortedFeet[0], sortedFeet[1], R.goal, { width: 4 })]
        : [];

  const headPos = v3.add([0, 0, zBody], quat.rotate(bodyQ, [0.38, 0, 0.09]));
  const prims: Prim3D[] = [
    ...grid3(0.9, 0.3),
    ...supportPrims,
    ...box3([0, 0, zBody], bodyQ, 0.64, 0.28, 0.12, R.ink),
    ...box3(headPos, bodyQ, 0.16, 0.14, 0.1, R.signal),
    seg3([0, 0, zBody], [0, 0, 0], R.signal, { dash: "4 3", width: 1.6 }),
    dot3([0, 0, 0], R.signal, { r: 4 }),
    label3([0.38, 0, zBody + 0.18], "front", R.world, { size: 11 }),
    ...legPrims,
  ];

  // Cost of Transport chart paths (x: 446..686, y: 256..396)
  const cotPaths = useMemo(() => {
    const out: Record<GaitId, string> = { walk: "", trot: "", pace: "", bound: "" };
    (["walk", "trot", "pace", "bound"] as GaitId[]).forEach((gId) => {
      const pts: string[] = [];
      for (let i = 0; i <= 36; i++) {
        const sp = lerp(0.3, 3.0, i / 36);
        const c = cotCurve(gId, sp);
        const px = lerp(452, 682, (sp - 0.3) / 2.7);
        const py = lerp(392, 266, clamp((c - 0.18) / 0.85, 0, 1));
        pts.push(`${i === 0 ? "M" : "L"} ${px.toFixed(1)} ${py.toFixed(1)}`);
      }
      out[gId] = pts.join(" ");
    });
    return out;
  }, []);

  const curCot = cotCurve(gait, speed);
  const curCotPx = lerp(452, 682, (speed - 0.3) / 2.7);
  const curCotPy = lerp(392, 266, clamp((curCot - 0.18) / 0.85, 0, 1));

  return (
    <Stage
      innerRef={ref}
      title="Fig 7.2 · Four legs, four rhythms"
      ariaLabel={`3D quadruped in ${spec.label} gait at ${speed.toFixed(1)} m/s, Cost of Transport ${curCot.toFixed(2)}`}
      svgProps={orbit.svgProps}
      controls={
        <>
          <Tabs
            value={gait}
            onChange={setGait}
            options={[
              { id: "walk", label: "Walk" },
              { id: "trot", label: "Trot" },
              { id: "pace", label: "Pace" },
              { id: "bound", label: "Bound" },
            ]}
          />
          <Slider label="Speed v" min={0.3} max={3.0} step={0.05} value={speed} onChange={setSpeed} fmt={(v) => `${v.toFixed(2)} m/s`} />
          <Transport
            playing={playing}
            onPlay={toggle}
            onStep={() => setPhase((p) => (p + 0.05) % 1)}
            onReset={() => {
              setPhase(0.18);
              orbit.reset();
            }}
          />
        </>
      }
    >
      <rect x={20} y={114} width={384} height={296} rx={2} fill={R.card} stroke={R.line} />
      <clipPath id="rrl72-clip">
        <rect x={20} y={114} width={384} height={294} rx={2} />
      </clipPath>
      <g clipPath="url(#rrl72-clip)">
        <Scene3D cam={cam} prims={prims} />
      </g>

      {/* Right-top Hildebrand Contact Bars */}
      <rect x={418} y={114} width={280} height={116} rx={2} fill={R.card} stroke={R.line} />
      <text x={432} y={134} fontFamily={MONO} fontSize={11.5} fill={R.world}>
        Foot on the ground (blue), over one cycle
      </text>
      {LEG_NAMES.map((ln, i) => {
        const off = spec.offsets[i];
        const barX = 466;
        const barW = 214;
        const barY = 148 + i * 19;
        const start1 = (1 - off) % 1;
        const stanceEnd = start1 + spec.duty;
        const active = legPhases[i] < spec.duty;
        return (
          <g key={ln}>
            <text x={432} y={barY + 10} fontFamily={MONO} fontSize={11} fontWeight={600} fill={active ? R.signal : R.plan}>
              {ln}
            </text>
            <rect x={barX} y={barY} width={barW} height={12} rx={2} fill="#fff" stroke={R.line} />
            {stanceEnd <= 1 ? (
              <rect x={barX + start1 * barW} y={barY + 1} width={spec.duty * barW} height={10} rx={2} fill={R.signal} opacity={0.82} />
            ) : (
              <>
                <rect x={barX + start1 * barW} y={barY + 1} width={(1 - start1) * barW} height={10} rx={2} fill={R.signal} opacity={0.82} />
                <rect x={barX} y={barY + 1} width={(stanceEnd - 1) * barW} height={10} rx={2} fill={R.signal} opacity={0.82} />
              </>
            )}
          </g>
        );
      })}
      <line x1={466 + phase * 214} y1={144} x2={466 + phase * 214} y2={224} stroke={R.error} strokeWidth={2} />

      {/* Right-bottom CoT Curve */}
      <rect x={418} y={240} width={280} height={170} rx={2} fill={R.card} stroke={R.line} />
      <text x={432} y={256} fontFamily={MONO} fontSize={11.5} fill={R.world}>
        Cost of transport for each gait
      </text>
      <line x1={452} y1={392} x2={682} y2={392} stroke={R.line} strokeWidth={1.2} />
      <line x1={452} y1={266} x2={452} y2={392} stroke={R.line} strokeWidth={1.2} />
      {(["walk", "trot", "pace", "bound"] as GaitId[]).map((gId) => {
        const isSel = gId === gait;
        const col = gId === "walk" ? R.goal : gId === "trot" ? R.signal : gId === "pace" ? R.plan : R.error;
        return (
          <path
            key={gId}
            d={cotPaths[gId]}
            fill="none"
            stroke={col}
            strokeWidth={isSel ? 3 : 1.5}
            opacity={isSel ? 1 : 0.45}
            strokeDasharray={isSel ? undefined : "4 3"}
          />
        );
      })}
      <circle cx={curCotPx} cy={curCotPy} r={5.5} fill={R.ink} stroke={R.card} strokeWidth={1.5} />
      <text x={567} y={405} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.world}>
        speed v from 0.3 to 3.0 m/s
      </text>

      <Readout
        x={24}
        y={28}
        rows={[
          { label: "gait, duty r", value: `${spec.label.toLowerCase()}, ${spec.duty.toFixed(2)}`, color: R.ink },
          { label: "feet on ground", value: `${groundedFeet.length} of 4`, color: groundedFeet.length >= 2 ? R.goal : R.plan },
          { label: "cost of transport", value: curCot.toFixed(2), color: R.signal },
        ]}
      />
      <Legend
        x={434}
        y={28}
        items={[
          { color: R.signal, label: "leg on the ground" },
          { color: R.plan, label: "leg in the air" },
          { color: R.goal, label: "area of support" },
        ]}
      />
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 7.3 · Feeling the way, or seeing it
// ---------------------------------------------------------------------------
type TerrainKind = "gaps" | "hurdles" | "stairs" | "mixed";
type ParkourMode = "blind" | "parkour";

function terrainHeightAt(xMod: number, kind: TerrainKind): number {
  if (kind === "gaps") {
    return xMod > 1.8 && xMod < 2.24 ? -0.45 : 0;
  }
  if (kind === "hurdles") {
    return xMod > 1.9 && xMod < 2.08 ? 0.25 : 0;
  }
  if (kind === "stairs") {
    if (xMod > 1.4 && xMod < 1.85) return 0.11;
    if (xMod >= 1.85 && xMod < 2.3) return 0.22;
    if (xMod >= 2.3 && xMod < 2.75) return 0.11;
    return 0;
  }
  // mixed
  if (xMod > 1.25 && xMod < 1.42) return 0.21;
  if (xMod > 2.35 && xMod < 2.77) return -0.45;
  if (xMod > 3.55 && xMod < 4.0) return 0.14;
  return 0;
}

export function Rrl7_3() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [terrain, setTerrain] = useState<TerrainKind>("mixed");
  const [mode, setMode] = useState<ParkourMode>("parkour");
  const [cmdSpeed, setCmdSpeed] = useState(1.55);
  const [playing, toggle] = useReducer((p) => !p, true);
  const [sim, setSim] = useState({
    wx: 0.3,
    bodyZ: 0.36,
    vz: 0,
    pitch: 0,
    stumbleT: 0,
    stumbles: 0,
    falls: 0,
    lastHitX: -10,
    clearance: 0.08,
  });

  const period = 4.8;

  const advance = (s: typeof sim, dt: number) => {
    const { wx, bodyZ, vz, pitch, stumbleT, stumbles, falls, lastHitX } = s;
    const hHere = Math.max(0, terrainHeightAt(wx % period, terrain));
    const hAheadShort = terrainHeightAt((wx + 0.38) % period, terrain);
    const hAheadFar = terrainHeightAt((wx + 0.72) % period, terrain);
    const obstacleAhead = Math.max(hAheadShort, hAheadFar);
    const gapAhead = hAheadShort < -0.1 || terrainHeightAt((wx + 0.24) % period, terrain) < -0.1;

    let nextVx = cmdSpeed;
    let nextVz = vz;
    let nextZ = bodyZ;
    let nextPitch = pitch;
    let nextStumbleT = Math.max(0, stumbleT - dt);
    let nextStumbles = stumbles;
    let nextFalls = falls;
    let nextLastHitX = lastHitX;

    if (mode === "parkour") {
      // Proactive egocentric scan leap over hurdles/gaps
      const desiredZ =
        gapAhead || obstacleAhead > 0.14
          ? Math.max(hHere, obstacleAhead) + 0.44
          : hHere + 0.36;
      nextVz += ((desiredZ - nextZ) * 26 - nextVz * 6.5) * dt;
      nextZ += nextVz * dt;
      nextPitch = lerp(nextPitch, clamp((obstacleAhead - hHere) * -0.9, -0.35, 0.25), clamp(dt * 8, 0, 1));
    } else {
      // Blind mode: no lookahead! Trigger stumble reflex upon contact
      const hToe = terrainHeightAt((wx + 0.24) % period, terrain);
      const shinHit = hToe > nextZ - 0.26 && wx - lastHitX > 0.45;
      const steppedInGap = hToe < -0.2 && nextZ < 0.38 && wx - lastHitX > 0.45;
      if (shinHit || steppedInGap) {
        nextStumbleT = 0.26;
        nextStumbles += 1;
        nextLastHitX = wx;
        nextVz = steppedInGap ? -1.4 : 1.35;
        if (steppedInGap || (hToe > 0.19 && cmdSpeed > 1.35)) {
          nextFalls += 1;
          nextVx = cmdSpeed * 0.35;
        }
      }
      const targetZ = hHere + 0.36 + (nextStumbleT > 0 ? 0.08 : 0);
      nextVz += ((targetZ - nextZ) * 18 - nextVz * 6.2) * dt;
      nextZ += nextVz * dt;
      nextPitch = lerp(nextPitch, nextStumbleT > 0 ? 0.26 : 0, clamp(dt * 10, 0, 1));
    }

    const minClear = nextZ - 0.32 - Math.max(0, terrainHeightAt((wx + 0.2) % period, terrain));
    return {
      wx: wx + nextVx * dt,
      bodyZ: clamp(nextZ, 0.18, 0.92),
      vz: nextVz,
      pitch: nextPitch,
      stumbleT: nextStumbleT,
      stumbles: nextStumbles,
      falls: nextFalls,
      lastHitX: nextLastHitX,
      clearance: minClear,
    };
  };

  useRafLoop(
    (dt) => {
      setSim((s) => advance(s, dt));
    },
    { playing: playing && inView && !reduced },
  );

  // Build scrolling terrain polygon across view x in [24..696]
  const camX = sim.wx - 1.5;
  const toSx = (xWorld: number) => 24 + ((xWorld - camX) / 4.2) * 672;
  const groundY = 344;
  const toSy = (zWorld: number) => groundY - zWorld * 165;

  const terrainPoly = useMemo(() => {
    const pts: string[] = [];
    const n = 140;
    for (let i = 0; i <= n; i++) {
      const xW = camX + (i / n) * 4.2;
      const xm = ((xW % period) + period) % period;
      const h = terrainHeightAt(xm, terrain);
      const sx = 24 + ((xW - camX) / 4.2) * 672;
      const sy = groundY - h * 165;
      pts.push(`${sx.toFixed(1)},${sy.toFixed(1)}`);
    }
    pts.push(`696,396`, `24,396`);
    return pts.join(" ");
  }, [camX, terrain]);

  // Quadruped body & 4 legs in 2D sagittal view
  const bx = toSx(sim.wx);
  const by = toSy(sim.bodyZ);
  const cp = Math.cos(sim.pitch);
  const sp = Math.sin(sim.pitch);
  const rotPt = (lx: number, lz: number) => ({
    x: bx + (lx * cp - lz * sp) * 160,
    y: by - (lx * sp + lz * cp) * 165,
  });

  const rearHip = rotPt(-0.24, 0);
  const frontHip = rotPt(0.24, 0);
  const headPt = rotPt(0.36, 0.07);

  // Height-scan rays (only rendered in parkour mode)
  const scanRays =
    mode === "parkour"
      ? [0.28, 0.42, 0.56, 0.72, 0.88, 1.05, 1.24].map((d) => {
          const txW = sim.wx + d;
          const xm = ((txW % period) + period) % period;
          const th = Math.max(-0.25, terrainHeightAt(xm, terrain));
          return { x: toSx(txW), y: toSy(th), isObs: th > 0.05 || th < -0.1 };
        })
      : [];

  const legCycle = sim.wx * 5.2;
  const drawLeg = (hip: { x: number; y: number }, phaseOff: number, isFront: boolean) => {
    const ph = legCycle + phaseOff;
    const footWorldX = sim.wx + (isFront ? 0.24 : -0.24) + Math.sin(ph) * 0.14;
    const xm = ((footWorldX % period) + period) % period;
    const gnd = Math.max(-0.08, terrainHeightAt(xm, terrain));
    const lift = Math.max(0, Math.cos(ph)) * 0.12 + (isFront && sim.stumbleT > 0 ? 0.14 : 0);
    const fx = toSx(footWorldX);
    const fy = Math.min(toSy(gnd + lift), hip.y + 72);
    const mx = (hip.x + fx) * 0.5 + (isFront ? -8 : 8);
    const my = (hip.y + fy) * 0.5;
    return (
      <g key={`${isFront}-${phaseOff}`}>
        <polyline
          points={`${hip.x},${hip.y} ${mx},${my} ${fx},${fy}`}
          fill="none"
          stroke={isFront && sim.stumbleT > 0 ? R.error : R.ink}
          strokeWidth={4}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx={fx} cy={fy} r={3.5} fill={mode === "parkour" ? R.signal : R.plan} />
      </g>
    );
  };

  return (
    <Stage
      innerRef={ref}
      title="Fig 7.3 · Feeling the way, or seeing it"
      ariaLabel={`Quadruped traversing ${terrain} in ${mode} mode at ${cmdSpeed.toFixed(2)} m/s: ${sim.stumbles} stumbles, ${sim.falls} falls`}
      controls={
        <>
          <Tabs
            value={mode}
            onChange={setMode}
            options={[
              { id: "parkour", label: "With camera" },
              { id: "blind", label: "Without camera" },
            ]}
          />
          <Tabs
            value={terrain}
            onChange={setTerrain}
            options={[
              { id: "mixed", label: "Mixed" },
              { id: "gaps", label: "Gaps" },
              { id: "hurdles", label: "Hurdles" },
              { id: "stairs", label: "Stairs" },
            ]}
          />
          <Slider label="Speed" min={0.8} max={2.4} step={0.1} value={cmdSpeed} onChange={setCmdSpeed} fmt={(v) => `${v.toFixed(1)} m/s`} />
          <Transport
            playing={playing}
            onPlay={toggle}
            onStep={() => setSim((s) => advance(s, 0.03))}
            onReset={() =>
              setSim({
                wx: 0.3,
                bodyZ: 0.36,
                vz: 0,
                pitch: 0,
                stumbleT: 0,
                stumbles: 0,
                falls: 0,
                lastHitX: -10,
                clearance: 0.08,
              })
            }
          />
        </>
      }
    >
      <rect x={20} y={114} width={680} height={290} rx={2} fill={R.card} stroke={R.line} />
      <clipPath id="rrl73-clip">
        <rect x={22} y={116} width={676} height={286} rx={2} />
      </clipPath>

      <g clipPath="url(#rrl73-clip)">
        {/* Terrain fill */}
        <polygon points={terrainPoly} fill="#fff" stroke={R.world} strokeWidth={2} />

        {/* Height-scan depth rays */}
        {scanRays.map((ray, i) => (
          <g key={i}>
            <line
              x1={headPt.x}
              y1={headPt.y}
              x2={ray.x}
              y2={ray.y}
              stroke={ray.isObs ? R.plan : R.signal}
              strokeWidth={1.3}
              strokeDasharray="3 2"
              opacity={0.75}
            />
            <circle cx={ray.x} cy={ray.y} r={3.5} fill={ray.isObs ? R.plan : R.signal} />
          </g>
        ))}

        {/* Quadruped legs + torso */}
        {drawLeg(rearHip, 0, false)}
        {drawLeg(rearHip, Math.PI, false)}
        {drawLeg(frontHip, Math.PI, true)}
        {drawLeg(frontHip, 0, true)}

        <line x1={rearHip.x} y1={rearHip.y} x2={frontHip.x} y2={frontHip.y} stroke={R.ink} strokeWidth={11} strokeLinecap="round" />
        <circle cx={headPt.x} cy={headPt.y} r={8.5} fill={mode === "parkour" ? R.signal : R.plan} stroke={R.ink} strokeWidth={2} />

        {sim.stumbleT > 0 && mode === "blind" && (
          <text x={frontHip.x + 28} y={frontHip.y - 26} fontFamily={MONO} fontSize={12} fontWeight={700} fill={R.error}>
            stumbles
          </text>
        )}
      </g>

      <Readout
        x={24}
        y={28}
        rows={[
          { label: "the robot", value: mode === "parkour" ? "sees the ground" : "only feels it", color: mode === "parkour" ? R.signal : R.plan },
          { label: "room below leg", value: `${(sim.clearance * 100).toFixed(1)} cm`, color: sim.clearance < 0.02 ? R.error : R.goal },
          { label: "stumbles, falls", value: `${sim.stumbles}, ${sim.falls}`, color: sim.falls > 0 ? R.error : R.ink },
        ]}
      />
      <Legend
        x={476}
        y={28}
        items={[
          { color: R.signal, label: "camera ray, flat ground" },
          { color: R.plan, label: "camera ray, obstacle" },
          { color: R.error, label: "leg hits something" },
        ]}
      />
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 7.4 · Copying a movement, or its style
// ---------------------------------------------------------------------------
type AmpMode = "amp" | "rigid";

export function Rrl7_4() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [mode, setMode] = useState<AmpMode>("amp");
  const [target, setTarget] = useState({ x: 318, y: 184 });
  const [dragging, setDragging] = useState(false);
  const [phase, setPhase] = useState(0);
  const [playing, toggle] = useReducer((p) => !p, true);

  useRafLoop(
    (dt) => {
      setPhase((p) => (p + dt * 1.45) % (Math.PI * 2));
    },
    { playing: playing && inView && !reduced },
  );

  // Mocap reference wrist sits at a fixed nominal cyclic trajectory around (245, 232)
  const baseHipX = mode === "amp" ? lerp(175, clamp(target.x - 105, 110, 240), 0.72) : 172;
  const stride = Math.sin(phase);
  const hipY = 268 + Math.abs(stride) * 4;
  const shoulderX = baseHipX + (mode === "amp" ? clamp((target.x - baseHipX) * 0.14, -14, 24) : 4);
  const shoulderY = hipY - 76;

  // Nominal mocap wrist pose
  const mocapWrist = { x: 245 + stride * 26, y: 230 + Math.cos(phase) * 14 };

  // Actual wrist & knee angles under AMP vs Rigid L2 tracking conflict
  const targetDist = Math.hypot(target.x - mocapWrist.x, target.y - mocapWrist.y);
  const actualWrist =
    mode === "amp"
      ? { x: target.x, y: target.y }
      : { x: lerp(mocapWrist.x, target.x, 0.42), y: lerp(mocapWrist.y, target.y, 0.42) };

  const elbowX = (shoulderX + actualWrist.x) * 0.5 - 12;
  const elbowY = (shoulderY + actualWrist.y) * 0.5 + (mode === "rigid" ? -18 : 16);

  // Legs
  const footF = { x: baseHipX + 24 + stride * 34, y: 368 - Math.max(0, Math.sin(phase)) * 18 };
  const footB = { x: baseHipX - 24 - stride * 34, y: 368 - Math.max(0, -Math.sin(phase)) * 18 };
  const kneeF = { x: (baseHipX + footF.x) * 0.5 + 14, y: (hipY + footF.y) * 0.5 };
  const kneeB = { x: (baseHipX + footB.x) * 0.5 + 14, y: (hipY + footB.y) * 0.5 };

  // Simulated LS-GAN discriminator score D_phi(s_t, s_{t+1}) in [-1, 1]
  const conflict = clamp(targetDist / 130, 0, 1);
  const dScore = mode === "amp" ? clamp(0.92 - 0.16 * conflict, -1, 1) : clamp(0.65 - 1.35 * conflict, -1, 1);
  const rStyle = Math.max(0, 1 - 0.25 * Math.pow(dScore - 1, 2));
  const reachErr = Math.hypot(target.x - actualWrist.x, target.y - actualWrist.y);
  const rTask = Math.exp(-reachErr / 48);
  const totalReward = 0.65 * rTask + 0.35 * rStyle;

  // Deterministic mocap transition manifold points
  const mocapCloud = useMemo(() => {
    const rng = mulberry32(7041);
    return Array.from({ length: 34 }, () => ({
      x: 560 + sampleNormal(rng) * 32,
      y: 312 + sampleNormal(rng) * 20,
    }));
  }, []);

  const polManifoldX = mode === "amp" ? 560 + Math.cos(phase) * 28 : 560 + conflict * 88 + Math.cos(phase) * 14;
  const polManifoldY = mode === "amp" ? 312 + Math.sin(phase) * 18 : 312 - conflict * 46 + Math.sin(phase) * 12;

  return (
    <Stage
      innerRef={ref}
      title="Fig 7.4 · Copying a movement, or its style"
      ariaLabel={`${mode} policy reaching target: discriminator D=${dScore.toFixed(2)}, style reward=${rStyle.toFixed(2)}, task reward=${rTask.toFixed(2)}`}
      svgProps={{
        onPointerMove: (e) => {
          if (!dragging) return;
          const [px, py] = svgPoint(e);
          setTarget({ x: clamp(px, 140, 382), y: clamp(py, 138, 336) });
        },
        onPointerUp: () => setDragging(false),
      }}
      controls={
        <>
          <Tabs
            value={mode}
            onChange={setMode}
            options={[
              { id: "amp", label: "Learn the style (AMP)" },
              { id: "rigid", label: "Copy every pose" },
            ]}
          />
          <Btn onClick={() => setTarget({ x: 344, y: 158 })}>Goal high up</Btn>
          <Btn onClick={() => setTarget({ x: 245, y: 230 })}>Goal near the recording</Btn>
          <Transport
            playing={playing}
            onPlay={toggle}
            onStep={() => setPhase((p) => (p + 0.25) % (Math.PI * 2))}
            onReset={() => {
              setTarget({ x: 318, y: 184 });
              setPhase(0);
            }}
          />
        </>
      }
    >
      {/* Left Humanoid Arena */}
      <rect x={20} y={114} width={384} height={294} rx={2} fill={R.card} stroke={R.line} />
      <line x1={32} y1={368} x2={392} y2={368} stroke={R.world} strokeWidth={2} />

      {/* Ghost mocap wrist target */}
      <circle cx={mocapWrist.x} cy={mocapWrist.y} r={5} fill="none" stroke={R.plan} strokeWidth={1.8} strokeDasharray="3 2" />
      {mode === "rigid" && (
        <line x1={mocapWrist.x} y1={mocapWrist.y} x2={actualWrist.x} y2={actualWrist.y} stroke={R.error} strokeWidth={1.8} strokeDasharray="4 3" />
      )}

      {/* Humanoid skeleton */}
      <polyline points={`${baseHipX},${hipY} ${kneeB.x},${kneeB.y} ${footB.x},${footB.y}`} fill="none" stroke={R.world} strokeWidth={4.5} strokeLinecap="round" strokeLinejoin="round" />
      <polyline points={`${baseHipX},${hipY} ${kneeF.x},${kneeF.y} ${footF.x},${footF.y}`} fill="none" stroke={R.ink} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
      <line x1={baseHipX} y1={hipY} x2={shoulderX} y2={shoulderY} stroke={R.ink} strokeWidth={8} strokeLinecap="round" />
      <circle cx={shoulderX + 3} cy={shoulderY - 18} r={12} fill={R.card} stroke={R.ink} strokeWidth={3} />
      <polyline
        points={`${shoulderX},${shoulderY} ${elbowX},${elbowY} ${actualWrist.x},${actualWrist.y}`}
        fill="none"
        stroke={mode === "amp" ? R.signal : R.error}
        strokeWidth={4.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx={actualWrist.x} cy={actualWrist.y} r={5} fill={mode === "amp" ? R.signal : R.error} />

      {/* Draggable Goal */}
      <g
        style={{ cursor: "grab" }}
        onPointerDown={(e) => {
          e.stopPropagation();
          setDragging(true);
        }}
      >
        <circle cx={target.x} cy={target.y} r={16} fill="transparent" />
        <circle cx={target.x} cy={target.y} r={8.5} fill={R.fillGreen} stroke={R.goal} strokeWidth={2.5} />
        <text x={target.x} y={target.y - 13} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.goal}>
          goal
        </text>
      </g>

      {/* Right Panel: Discriminator Gauge + Manifold */}
      <rect x={418} y={114} width={280} height={114} rx={2} fill={R.card} stroke={R.line} />
      <text x={432} y={134} fontFamily={MONO} fontSize={11.5} fill={R.world}>
        Judgement and rewards
      </text>
      {[
        { label: "judge D", val: (dScore + 1) * 0.5, text: dScore.toFixed(2), col: dScore > 0 ? R.goal : R.error },
        { label: "style", val: rStyle, text: rStyle.toFixed(2), col: R.signal },
        { label: "task", val: rTask, text: rTask.toFixed(2), col: R.goal },
      ].map((b, idx) => (
        <g key={b.label} transform={`translate(432 ${148 + idx * 24})`}>
          <text x={0} y={11} fontFamily={MONO} fontSize={11} fill={R.world}>
            {b.label}
          </text>
          <rect x={82} y={2} width={128} height={11} rx={2} fill="#fff" stroke={R.line} />
          <rect x={82} y={2} width={128 * clamp(b.val, 0, 1)} height={11} rx={2} fill={b.col} opacity={0.85} />
          <text x={218} y={11} fontFamily={MONO} fontSize={11} fontWeight={600} fill={R.ink}>
            {b.text}
          </text>
        </g>
      ))}

      {/* Manifold Scatter */}
      <rect x={418} y={238} width={280} height={170} rx={2} fill={R.card} stroke={R.line} />
      <text x={432} y={258} fontFamily={MONO} fontSize={11.5} fill={R.world}>
        Recorded human movements (green)
      </text>
      <ellipse cx={560} cy={322} rx={72} ry={44} fill={R.fillGreen} opacity={0.45} stroke={R.goal} strokeDasharray="4 3" />
      {mocapCloud.map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y + 10} r={2.4} fill={R.goal} opacity={0.55} />
      ))}
      <circle cx={clamp(polManifoldX, 434, 684)} cy={clamp(polManifoldY + 10, 274, 392)} r={6} fill={mode === "amp" ? R.signal : R.error} stroke={R.card} strokeWidth={1.8} />
      <text x={558} y={396} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.world}>
        The other point is the robot.
      </text>

      <Readout
        x={24}
        y={28}
        rows={[
          { label: "total reward", value: totalReward.toFixed(2), color: R.ink },
          { label: "distance to goal", value: `${(reachErr * 0.8).toFixed(1)} cm`, color: reachErr < 12 ? R.goal : R.error },
          { label: "style reward", value: `${Math.round(rStyle * 100)}%`, color: rStyle > 0.7 ? R.signal : R.error },
        ]}
      />
      <Legend
        x={436}
        y={28}
        items={[
          { color: R.goal, label: "goal, recordings" },
          { color: R.signal, label: "learns the style" },
          { color: R.plan, label: "copies the pose", dash: true },
        ]}
      />
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 7.5 · Carrying a box uphill
// ---------------------------------------------------------------------------
type WbCtrl = "wholebody" | "decoupled";

export function Rrl7_5() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [ctrl, setCtrl] = useState<WbCtrl>("wholebody");
  const [slopeDeg, setSlopeDeg] = useState(8);
  const [boxMass, setBoxMass] = useState(8);
  const [armReach, setArmReach] = useState(0.44);
  const [walkPhase, setWalkPhase] = useState(0.3);
  const [playing, toggle] = useReducer((p) => !p, true);

  useRafLoop(
    (dt) => {
      setWalkPhase((p) => (p + dt * 2.1) % (Math.PI * 2));
    },
    { playing: playing && inView && !reduced },
  );

  const bodyMass = 52;
  const slopeRad = (slopeDeg * Math.PI) / 180;
  // Distances forward from the ankle in m; the foot reaches from -0.09 to +0.12
  const boxWorldX = armReach + 0.04;
  // Separate controllers: the legs balance the robot without knowing about the box, and 80% of the slope.
  // Whole body: it leans back until the common center of mass is near the middle of the foot.
  const bodyComX =
    ctrl === "wholebody"
      ? clamp(0.02 - (boxMass * (boxWorldX - 0.02)) / bodyMass, -0.12, 0.02)
      : 0.02 + 0.9 * Math.sin(0.2 * slopeRad);
  const totalComX = (bodyMass * bodyComX + boxMass * boxWorldX) / (bodyMass + boxMass);
  const leanFwd = Math.asin((bodyComX - 0.02) / 0.9);
  const leanBackDeg = (-leanFwd * 180) / Math.PI;
  const kneeSquat = ctrl === "wholebody" ? 0.08 + clamp(boxMass * 0.008, 0, 0.1) : 0.03;
  const zmpMargin = 0.12 - totalComX;
  const tipping = totalComX > 0.12;

  // The slope falls to the right; the figure turns around its ankle
  const pivX = 208;
  const pivY = 350;
  const PX = 150;
  const tilt = leanFwd + (tipping ? 0.22 : 0);
  const toStage = (lx: number, lz: number) => ({
    x: pivX + (lx * Math.cos(tilt) + lz * Math.sin(tilt)) * PX,
    y: pivY - (lz * Math.cos(tilt) - lx * Math.sin(tilt)) * PX,
  });

  const stride = Math.sin(walkPhase) * 0.11;
  const ankle = toStage(0, 0.02);
  const knee = toStage(0.05 + kneeSquat * 0.5, 0.42 - kneeSquat * 0.4);
  const hip = toStage(-kneeSquat * 0.3, 0.82 - kneeSquat);
  const swingFoot = {
    x: pivX + stride * PX,
    y: pivY + (stride * Math.tan(slopeRad) - Math.max(0, Math.cos(walkPhase)) * 0.07 - 0.02) * PX,
  };
  const swingKnee = { x: (hip.x + swingFoot.x) / 2 + 9, y: (hip.y + swingFoot.y) / 2 };
  const shoulder = toStage(-kneeSquat * 0.1, 1.32 - kneeSquat);
  const hand = toStage(armReach, 1.1 - kneeSquat);
  const elbow = { x: (shoulder.x + hand.x) / 2 - 4, y: (shoulder.y + hand.y) / 2 + 12 };
  const comPt = { x: pivX + totalComX * PX, y: pivY - 0.88 * PX };
  const comProj = { x: comPt.x, y: pivY + totalComX * Math.tan(slopeRad) * PX };

  // Ramp and stance foot
  const onRamp = (d: number) => ({ x: pivX + d * Math.cos(slopeRad), y: pivY + d * Math.sin(slopeRad) });
  const rampL = onRamp(-180);
  const rampR = onRamp(186);
  const heel = onRamp(-0.09 * PX);
  const toe = onRamp(0.12 * PX);

  // Torque load estimates (Nm)
  const ankleTorque = Math.abs(totalComX * (bodyMass + boxMass) * 9.81);
  const hipTorque = Math.abs(boxMass * boxWorldX * 9.81 * (1));

  return (
    <Stage
      innerRef={ref}
      title="Fig 7.5 · Carrying a box downhill"
      ariaLabel={`A humanoid carries a box of ${boxMass} kg down a slope of ${slopeDeg}°: ${tipping ? "it tips over" : "it keeps its balance"}`}
      controls={
        <>
          <Tabs
            value={ctrl}
            onChange={setCtrl}
            options={[
              { id: "wholebody", label: "Whole body together" },
              { id: "decoupled", label: "Arms and legs separate" },
            ]}
          />
          <Slider label="Slope" min={0} max={15} step={1} value={slopeDeg} onChange={setSlopeDeg} fmt={(v) => `${v}°`} />
          <Slider label="Box" min={0} max={12} step={1} value={boxMass} onChange={setBoxMass} fmt={(v) => `${v} kg`} />
          <Slider label="Reach" min={0.2} max={0.55} step={0.04} value={armReach} onChange={setArmReach} fmt={(v) => `${v.toFixed(2)} m`} />
          <Transport
            playing={playing}
            onPlay={toggle}
            onReset={() => {
              setSlopeDeg(8);
              setBoxMass(8);
              setArmReach(0.44);
            }}
          />
        </>
      }
    >
      {/* Left Ramp Arena */}
      <rect x={20} y={114} width={388} height={294} rx={2} fill={R.card} stroke={R.line} />
      <clipPath id="rrl75-clip">
        <rect x={22} y={116} width={384} height={290} rx={2} />
      </clipPath>
      <g clipPath="url(#rrl75-clip)">
        <line x1={rampL.x} y1={rampL.y} x2={rampR.x} y2={rampR.y} stroke={R.world} strokeWidth={3} />
        <line x1={heel.x} y1={heel.y - 3} x2={toe.x} y2={toe.y - 3} stroke={R.ink} strokeWidth={6} />

        {/* Humanoid links */}
        <polyline points={`${hip.x},${hip.y} ${swingKnee.x},${swingKnee.y} ${swingFoot.x},${swingFoot.y}`} fill="none" stroke={R.world} strokeWidth={4.5} strokeLinecap="round" strokeLinejoin="round" />
        <polyline points={`${hip.x},${hip.y} ${knee.x},${knee.y} ${ankle.x},${ankle.y}`} fill="none" stroke={R.ink} strokeWidth={5.5} strokeLinecap="round" strokeLinejoin="round" />
        <line x1={hip.x} y1={hip.y} x2={shoulder.x} y2={shoulder.y} stroke={R.ink} strokeWidth={8.5} strokeLinecap="round" />
        <circle cx={shoulder.x} cy={shoulder.y - 20} r={11.5} fill={R.card} stroke={R.ink} strokeWidth={3} />

        {/* Arm + payload box */}
        <polyline points={`${shoulder.x},${shoulder.y} ${elbow.x},${elbow.y} ${hand.x},${hand.y}`} fill="none" stroke={R.signal} strokeWidth={4.5} strokeLinecap="round" strokeLinejoin="round" />
        {boxMass > 0 && (
          <g>
            <rect
              x={hand.x - 14}
              y={hand.y - 16}
              width={28}
              height={28}
              rx={2}
              fill={R.fillAmber}
              stroke={R.plan}
              strokeWidth={2}
            />
            <text x={hand.x} y={hand.y + 2} textAnchor="middle" fontFamily={MONO} fontSize={11} fontWeight={700} fill={R.ink}>
              {boxMass}kg
            </text>
          </g>
        )}

        {/* CoM drop */}
        <line x1={comPt.x} y1={comPt.y} x2={comProj.x} y2={comProj.y} stroke={tipping ? R.error : R.goal} strokeWidth={1.6} strokeDasharray="4 3" />
        <circle cx={comPt.x} cy={comPt.y} r={7} fill={tipping ? R.error : R.goal} stroke={R.card} strokeWidth={1.8} />
      </g>

      {tipping && (
        <text x={36} y={398} fontFamily={MONO} fontSize={13.5} fontWeight={700} fill={R.error}>
          The robot tips forward.
        </text>
      )}

      {/* Right Panel: Support Polygon Margin + Joint Torque */}
      <rect x={422} y={114} width={276} height={138} rx={2} fill={R.card} stroke={R.line} />
      <text x={436} y={134} fontFamily={MONO} fontSize={11.5} fill={R.world}>
        Center of mass above the foot
      </text>
      {/* Bar mapping [-0.14, +0.24] */}
      <rect x={442} y={162} width={236} height={18} rx={2} fill="#fff" stroke={R.line} />
      {/* Safe polygon zone */}
      <rect
        x={442 + ((-0.09 + 0.14) / 0.38) * 236}
        y={162}
        width={((0.12 - -0.09) / 0.38) * 236}
        height={18}
        fill={R.fillGreen}
        stroke={R.goal}
      />
      {/* Body CoM vs Total CoM dots */}
      <circle cx={442 + (clamp(bodyComX + 0.14, 0, 0.38) / 0.38) * 236} cy={171} r={5} fill={R.signal} />
      <circle cx={442 + (clamp(totalComX + 0.14, 0, 0.38) / 0.38) * 236} cy={171} r={6.5} fill={tipping ? R.error : R.ink} stroke={R.card} strokeWidth={1.5} />
      <text x={442} y={204} fontFamily={MONO} fontSize={11} fill={R.world}>
        without box {(bodyComX * 100).toFixed(1)} cm, with box {(totalComX * 100).toFixed(1)} cm
      </text>
      <text x={442} y={224} fontFamily={MONO} fontSize={11} fontWeight={600} fill={tipping ? R.error : R.goal}>
        {zmpMargin >= 0 ? `${(zmpMargin * 100).toFixed(1)} cm left before the toes` : `${(-zmpMargin * 100).toFixed(1)} cm beyond the toes`}
      </text>

      <rect x={422} y={262} width={276} height={146} rx={2} fill={R.card} stroke={R.line} />
      <text x={436} y={282} fontFamily={MONO} fontSize={11.5} fill={R.world}>
        Effort of the joints
      </text>
      {[
        { name: "Ankle", val: ankleTorque, max: 110 },
        { name: "Hip and back", val: hipTorque, max: 90 },
        { name: "Leaning back", val: Math.max(0, leanBackDeg), max: 10, unit: "°" },
      ].map((t, i) => (
        <g key={t.name} transform={`translate(436 ${300 + i * 32})`}>
          <text x={0} y={11} fontFamily={MONO} fontSize={11} fill={R.world}>
            {t.name}
          </text>
          <rect x={92} y={1} width={118} height={12} rx={2} fill="#fff" stroke={R.line} />
          <rect
            x={92}
            y={1}
            width={118 * clamp(t.val / t.max, 0, 1)}
            height={12}
            rx={2}
            fill={t.val > t.max * 0.8 ? R.error : R.signal}
          />
          <text x={216} y={11} fontFamily={MONO} fontSize={11} fill={R.ink}>
            {t.val.toFixed(1)} {t.unit ?? "Nm"}
          </text>
        </g>
      ))}

      <Readout
        x={24}
        y={28}
        rows={[
          { label: "total mass", value: `${bodyMass + boxMass} kg`, color: R.ink },
          { label: "leans back", value: `${Math.max(0, leanBackDeg).toFixed(1)}°`, color: R.signal },
          { label: "state", value: tipping ? "tips over" : "balanced", color: tipping ? R.error : R.goal },
        ]}
      />
      <Legend
        x={448}
        y={28}
        items={[
          { color: R.goal, label: "center of mass" },
          { color: R.plan, label: "box" },
          { color: R.error, label: "tips over" },
        ]}
      />
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 7.6 · Teaching the simulator to be more real
// ---------------------------------------------------------------------------
type AsapSkill = "jump" | "kick";
type AsapView = "all" | "raw" | "asap";

export function Rrl7_6() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [skill, setSkill] = useState<AsapSkill>("jump");
  const [view, setView] = useState<AsapView>("all");
  const [mismatch, setMismatch] = useState(0.55);
  const [tCycle, setTCycle] = useState(0.52);
  const [playing, toggle] = useReducer((p) => !p, true);

  useRafLoop(
    (dt) => {
      setTCycle((p) => (p + dt * 0.42) % 1);
    },
    { playing: playing && inView && !reduced },
  );

  // Analytical skill trajectory functions at normalized phase u in [0, 1]
  const evalCurves = useMemo(() => {
    return (u: number) => {
      const nominal =
        skill === "jump"
          ? Math.max(0, Math.sin(clamp((u - 0.18) / 0.64, 0, 1) * Math.PI)) * 0.52
          : Math.max(0, Math.sin(clamp((u - 0.15) / 0.7, 0, 1) * Math.PI)) * 0.92;
      const rawReal = nominal * (1 - 0.56 * mismatch) - 0.04 * mismatch * Math.sin(u * Math.PI * 3);
      // ASAP delta-action residual recovers 92% of mismatch lag
      const deltaA = (skill === "jump" ? 0.85 : 0.95) * mismatch * Math.sin(clamp((u - 0.1) / 0.75, 0, 1) * Math.PI);
      const asapAligned = nominal * (1 - 0.08 * mismatch) + 0.015 * Math.sin(u * Math.PI * 2);
      return { nominal, rawReal: Math.max(0, rawReal), asapAligned: Math.max(0, asapAligned), deltaA };
    };
  }, [skill, mismatch]);

  const cur = evalCurves(tCycle);

  // Plot paths (x: 432..684)
  const { nomPath, rawPath, asapPath, deltaPath } = useMemo(() => {
    const nPts: string[] = [];
    const rPts: string[] = [];
    const aPts: string[] = [];
    const dPts: string[] = [];
    for (let i = 0; i <= 50; i++) {
      const u = i / 50;
      const c = evalCurves(u);
      const px = lerp(438, 682, u);
      const scaleY = skill === "jump" ? 0.58 : 1.0;
      nPts.push(`${i === 0 ? "M" : "L"} ${px.toFixed(1)} ${lerp(246, 146, c.nominal / scaleY).toFixed(1)}`);
      rPts.push(`${i === 0 ? "M" : "L"} ${px.toFixed(1)} ${lerp(246, 146, c.rawReal / scaleY).toFixed(1)}`);
      aPts.push(`${i === 0 ? "M" : "L"} ${px.toFixed(1)} ${lerp(246, 146, c.asapAligned / scaleY).toFixed(1)}`);
      dPts.push(`${i === 0 ? "M" : "L"} ${px.toFixed(1)} ${lerp(382, 300, clamp(c.deltaA / 0.95, 0, 1)).toFixed(1)}`);
    }
    return {
      nomPath: nPts.join(" "),
      rawPath: rPts.join(" "),
      asapPath: aPts.join(" "),
      deltaPath: dPts.join(" "),
    };
  }, [evalCurves, skill]);

  // Helper to render humanoid pose for a given apex/kick amplitude
  const renderHumanoid = (xCenter: number, val: number, color: string, dashed = false) => {
    const groundY = 368;
    const baseLift = skill === "jump" ? val * 145 : 0;
    const hipY = groundY - 82 - baseLift;
    const shY = hipY - 66;
    const kickAng = skill === "kick" ? val * 1.45 : 0;
    const kickFootX = xCenter + 10 + Math.sin(kickAng) * 76;
    const kickFootY = hipY + Math.cos(kickAng) * 76;
    const stanceFootY = groundY - baseLift;

    return (
      <g opacity={dashed ? 0.45 : 0.95}>
        {/* Stance leg */}
        <line
          x1={xCenter - 8}
          y1={hipY}
          x2={xCenter - 10}
          y2={stanceFootY}
          stroke={color}
          strokeWidth={4.5}
          strokeDasharray={dashed ? "4 3" : undefined}
          strokeLinecap="round"
        />
        {/* Active leg (jump tuck or high kick) */}
        <line
          x1={xCenter + 8}
          y1={hipY}
          x2={skill === "jump" ? xCenter + 14 : kickFootX}
          y2={skill === "jump" ? stanceFootY - val * 22 : kickFootY}
          stroke={color}
          strokeWidth={4.5}
          strokeDasharray={dashed ? "4 3" : undefined}
          strokeLinecap="round"
        />
        {/* Torso & head */}
        <line
          x1={xCenter}
          y1={hipY}
          x2={xCenter - (skill === "kick" ? val * 18 : 0)}
          y2={shY}
          stroke={color}
          strokeWidth={7}
          strokeDasharray={dashed ? "4 3" : undefined}
          strokeLinecap="round"
        />
        <circle
          cx={xCenter - (skill === "kick" ? val * 20 : 0)}
          cy={shY - 16}
          r={10.5}
          fill={R.card}
          stroke={color}
          strokeWidth={2.5}
        />
      </g>
    );
  };

  const rmseRaw = mismatch * (skill === "jump" ? 18.4 : 26.2);
  const rmseAsap = mismatch * (skill === "jump" ? 2.4 : 3.6);

  return (
    <Stage
      innerRef={ref}
      title="Fig 7.6 · Teaching the simulator to be more real"
      ariaLabel={`ASAP ${skill} alignment at mismatch ${mismatch.toFixed(2)}: Raw RMSE ${rmseRaw.toFixed(1)} cm vs ASAP ${rmseAsap.toFixed(1)} cm`}
      controls={
        <>
          <Tabs
            value={skill}
            onChange={setSkill}
            options={[
              { id: "jump", label: "Jump" },
              { id: "kick", label: "Kick" },
            ]}
          />
          <Tabs
            value={view}
            onChange={setView}
            options={[
              { id: "all", label: "Both" },
              { id: "raw", label: "Without correction" },
              { id: "asap", label: "With correction" },
            ]}
          />
          <Slider label="Difference to reality" min={0.1} max={0.9} step={0.05} value={mismatch} onChange={setMismatch} fmt={(v) => `${Math.round(v * 100)}%`} />
          <Transport
            playing={playing}
            onPlay={toggle}
            onStep={() => setTCycle((p) => (p + 0.04) % 1)}
            onReset={() => setTCycle(0.5)}
          />
        </>
      }
    >
      {/* Left Humanoid Comparison */}
      <rect x={20} y={114} width={384} height={294} rx={2} fill={R.card} stroke={R.line} />
      <line x1={32} y1={368} x2={392} y2={368} stroke={R.world} strokeWidth={2} />

      {/* Target apex bar */}
      <line
        x1={70}
        y1={skill === "jump" ? 368 - 0.52 * 145 : 220}
        x2={350}
        y2={skill === "jump" ? 368 - 0.52 * 145 : 220}
        stroke={R.goal}
        strokeWidth={1.2}
        strokeDasharray="5 4"
      />
      <text x={354} y={skill === "jump" ? 296 : 216} fontFamily={MONO} fontSize={11} fill={R.goal}>
        target
      </text>

      {renderHumanoid(138, cur.nominal, R.goal, true)}
      {(view === "all" || view === "raw") && renderHumanoid(138, cur.rawReal, R.error, false)}
      {(view === "all" || view === "asap") && renderHumanoid(282, cur.asapAligned, R.signal, false)}

      <text x={138} y={392} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.error}>
        without correction
      </text>
      <text x={282} y={392} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.signal}>
        with correction
      </text>

      {/* Right Top: Height/Kick Tracking Curve */}
      <rect x={418} y={114} width={280} height={148} rx={2} fill={R.card} stroke={R.line} />
      <text x={432} y={134} fontFamily={MONO} fontSize={11.5} fill={R.world}>
        {skill === "jump" ? "Height of the jump over time" : "Height of the foot over time"}
      </text>
      <line x1={438} y1={246} x2={682} y2={246} stroke={R.line} strokeWidth={1.2} />
      <path d={nomPath} fill="none" stroke={R.goal} strokeWidth={2} strokeDasharray="5 3" />
      {(view === "all" || view === "raw") && <path d={rawPath} fill="none" stroke={R.error} strokeWidth={2.5} />}
      {(view === "all" || view === "asap") && <path d={asapPath} fill="none" stroke={R.signal} strokeWidth={2.5} />}
      <line x1={lerp(438, 682, tCycle)} y1={142} x2={lerp(438, 682, tCycle)} y2={248} stroke={R.ink} strokeWidth={1.3} opacity={0.5} />

      {/* Right Bottom: Delta-Action Residual Magnitude */}
      <rect x={418} y={272} width={280} height={136} rx={2} fill={R.card} stroke={R.line} />
      <text x={432} y={292} fontFamily={MONO} fontSize={11.5} fill={R.world}>
        Size of the learned correction
      </text>
      <line x1={438} y1={382} x2={682} y2={382} stroke={R.line} strokeWidth={1.2} />
      <path d={deltaPath} fill="none" stroke={R.plan} strokeWidth={2.6} />
      <circle cx={lerp(438, 682, tCycle)} cy={lerp(382, 300, clamp(cur.deltaA / 0.95, 0, 1))} r={4.5} fill={R.plan} stroke={R.card} strokeWidth={1.5} />
      <text x={560} y={399} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.world}>
        time
      </text>

      <Readout
        x={24}
        y={28}
        rows={[
          { label: "error without", value: `${rmseRaw.toFixed(1)} cm`, color: R.error },
          { label: "error with", value: `${rmseAsap.toFixed(1)} cm`, color: R.signal },
          { label: "correction now", value: `${(cur.deltaA * 18).toFixed(1)} Nm`, color: R.plan },
        ]}
      />
      <Legend
        x={448}
        y={28}
        items={[
          { color: R.goal, label: "movement in simulation", dash: true },
          { color: R.error, label: "real robot, no correction" },
          { color: R.signal, label: "real robot, corrected" },
        ]}
      />
    </Stage>
  );
}
