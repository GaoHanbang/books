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
// Foundation Models for Robots, Chapter 1 · Why robots needed foundation models
// Figures fm-1-1 to fm-1-6.
// ===========================================================================

// Shared 2-link planar inverse kinematics solver (elbow-up configuration)
function solve2LinkIK(
  baseX: number,
  baseY: number,
  targetX: number,
  targetY: number,
  L1: number,
  L2: number,
): { elbowX: number; elbowY: number; tipX: number; tipY: number; reachable: boolean } {
  const dx = targetX - baseX;
  const dy = targetY - baseY;
  const rawDist = Math.hypot(dx, dy);
  const maxReach = L1 + L2 - 2;
  const minReach = Math.abs(L1 - L2) + 4;
  const dist = clamp(rawDist, minReach, maxReach);
  const ang = Math.atan2(dy, dx);
  const cosQ1 = clamp((L1 * L1 + dist * dist - L2 * L2) / (2 * L1 * dist), -1, 1);
  // Elbow-up (negative y in SVG screen space)
  const q1 = ang - Math.acos(cosQ1);
  const elbowX = baseX + L1 * Math.cos(q1);
  const elbowY = baseY + L1 * Math.sin(q1);
  const tipX = baseX + dist * Math.cos(ang);
  const tipY = baseY + dist * Math.sin(ang);
  return { elbowX, elbowY, tipX, tipY, reachable: rawDist <= maxReach };
}

// Distance from point P to segment AB
function distPointToSeg(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const vx = bx - ax;
  const vy = by - ay;
  const len2 = vx * vx + vy * vy || 1e-6;
  const t = clamp(((px - ax) * vx + (py - ay) * vy) / len2, 0, 1);
  return Math.hypot(px - (ax + t * vx), py - (ay + t * vy));
}

// Small Gaussian-like sample using Box-Muller from deterministic PRNG
function sampleNormal(rng: () => number): number {
  const u1 = Math.max(rng(), 1e-6);
  const u2 = rng();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

// ---------------------------------------------------------------------------
// Fig 1.1 · Five modules in a row against one closed loop
// ---------------------------------------------------------------------------
type PipeMode = "serial" | "unified" | "both";

const PIPE_STAGES = [
  { name: "1.Detect", baseErr: 0.02, slope: 0.48 },
  { name: "2.Pose6D", baseErr: 0.02, slope: 0.34 },
  { name: "3.TAMP", baseErr: 0.02, slope: 0.22 },
  { name: "4.Spline", baseErr: 0.02, slope: 0.16 },
  { name: "5.Track", baseErr: 0.02, slope: 0.12 },
];

export function Fm1_1() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [shift, setShift] = useState(0.25);
  const [mode, setMode] = useState<PipeMode>("both");
  const [playing, toggle] = useReducer((p) => !p, true);
  const [phase, setPhase] = useState(0.68);
  const [mug, setMug] = useState({ x: 332, y: 192 });
  const [occluder, setOccluder] = useState({ x: 232, y: 236 });
  const [dragging, setDragging] = useState<"mug" | "occ" | null>(null);

  useRafLoop(
    (dt) => setPhase((p) => (p + dt * 0.36) % 1),
    { playing: playing && inView && !reduced },
  );

  const t = reduced ? 0.85 : phase;
  const baseX = 96;
  const baseY = 344;
  const L1 = 152;
  const L2 = 138;
  const startTip = { x: 148, y: 204 };

  // Compute line-of-sight occlusion factor when occluder box sits near segment from camera/start to mug
  const losDist = distPointToSeg(occluder.x, occluder.y, 120, 128, mug.x, mug.y);
  const occPenalty = clamp(1 - losDist / 48, 0, 1) * 0.22;
  const effShift = clamp(shift + occPenalty, 0, 0.72);

  const stageErrs = PIPE_STAGES.map((s) => clamp(s.baseErr + effShift * s.slope, 0, 0.78));
  const serialSurvAnalytical = stageErrs.reduce((acc, e) => acc * (1 - e), 1);

  // Run 20 deterministic Monte Carlo trials for serial vs 20 Hz closed-loop VLA
  const mc = useMemo(() => {
    const rng = mulberry32(1017 + Math.round(shift * 100) + Math.round(mug.x) + Math.round(occluder.x));
    const serialTrials: {
      endX: number;
      endY: number;
      ctrlX: number;
      ctrlY: number;
      errCm: number;
      hitOcc: boolean;
      ok: boolean;
    }[] = [];
    const unifiedTrials: {
      endX: number;
      endY: number;
      ctrlX: number;
      ctrlY: number;
      errCm: number;
      hitOcc: boolean;
      ok: boolean;
    }[] = [];

    const binsSerial = [0, 0, 0]; // <1.5cm, 1.5..4cm, >4cm/crash
    const binsUnified = [0, 0, 0];

    for (let k = 0; k < 20; k++) {
      // Serial 5-stage error injection:
      const e1 = rng() < stageErrs[0] ? sampleNormal(rng) * (24 + effShift * 60) : sampleNormal(rng) * 3.5;
      const e2 = rng() < stageErrs[1] ? sampleNormal(rng) * (18 + effShift * 42) : sampleNormal(rng) * 2.5;
      const e3 = rng() < stageErrs[2] ? sampleNormal(rng) * 14 : sampleNormal(rng) * 1.5;
      const e4 = rng() < stageErrs[3] ? sampleNormal(rng) * 10 : sampleNormal(rng) * 1.2;
      const e5 = rng() < stageErrs[4] ? sampleNormal(rng) * 8 : sampleNormal(rng) * 1.0;

      const sEndX = clamp(mug.x + e1 * 0.8 + e2 * 0.6 + e5 * 0.4, 150, 382);
      const sEndY = clamp(mug.y + e1 * 0.5 - e2 * 0.7 + e3 * 0.5 + e4 * 0.4, 120, 360);
      // Open-loop midpoint bows straight toward naive line (or collides with occluder)
      const sCtrlX = (startTip.x + sEndX) / 2 + e3 * 0.7;
      const sCtrlY = (startTip.y + sEndY) / 2 + e4 * 0.7;

      // Check collision along quadratic bezier against occluder radius 22
      let sHitOcc = false;
      for (let s = 0.15; s <= 0.85; s += 0.15) {
        const bx = (1 - s) * (1 - s) * startTip.x + 2 * (1 - s) * s * sCtrlX + s * s * sEndX;
        const by = (1 - s) * (1 - s) * startTip.y + 2 * (1 - s) * s * sCtrlY + s * s * sEndY;
        if (Math.hypot(bx - occluder.x, by - occluder.y) < 23) sHitOcc = true;
      }
      const sDistPx = Math.hypot(sEndX - mug.x, sEndY - mug.y);
      const sErrCm = sHitOcc ? 7.5 : sDistPx * 0.14;
      const sOk = !sHitOcc && sErrCm < 1.8;
      if (sOk) binsSerial[0]++;
      else if (!sHitOcc && sErrCm < 4.0) binsSerial[1]++;
      else binsSerial[2]++;
      serialTrials.push({ endX: sEndX, endY: sEndY, ctrlX: sCtrlX, ctrlY: sCtrlY, errCm: sErrCm, hitOcc: sHitOcc, ok: sOk });

      // Unified 20 Hz closed-loop VLA: continuously re-queries visual features and bends around occluder
      const dirToOccX = (startTip.x + mug.x) / 2 - occluder.x;
      const dirToOccY = (startTip.y + mug.y) / 2 - occluder.y;
      const occNorm = Math.hypot(dirToOccX, dirToOccY) || 1;
      const pushMag = clamp(54 - occNorm, 0, 48);
      const uCtrlX = (startTip.x + mug.x) / 2 + (dirToOccX / occNorm) * pushMag + sampleNormal(rng) * 4;
      const uCtrlY = (startTip.y + mug.y) / 2 + (dirToOccY / occNorm) * pushMag - 18 + sampleNormal(rng) * 4;

      const resNoise = (0.35 + effShift * 1.45) * 4.2;
      const uEndX = clamp(mug.x + sampleNormal(rng) * resNoise, 150, 382);
      const uEndY = clamp(mug.y + sampleNormal(rng) * resNoise, 120, 360);
      let uHitOcc = false;
      for (let s = 0.2; s <= 0.8; s += 0.2) {
        const bx = (1 - s) * (1 - s) * startTip.x + 2 * (1 - s) * s * uCtrlX + s * s * uEndX;
        const by = (1 - s) * (1 - s) * startTip.y + 2 * (1 - s) * s * uCtrlY + s * s * uEndY;
        if (Math.hypot(bx - occluder.x, by - occluder.y) < 19) uHitOcc = true;
      }
      const uErrCm = uHitOcc ? 5.2 : Math.hypot(uEndX - mug.x, uEndY - mug.y) * 0.14;
      const uOk = !uHitOcc && uErrCm < 1.8;
      if (uOk) binsUnified[0]++;
      else if (!uHitOcc && uErrCm < 4.0) binsUnified[1]++;
      else binsUnified[2]++;
      unifiedTrials.push({ endX: uEndX, endY: uEndY, ctrlX: uCtrlX, ctrlY: uCtrlY, errCm: uErrCm, hitOcc: uHitOcc, ok: uOk });
    }

    const serialRate = (binsSerial[0] / 20) * 100;
    const unifiedRate = (binsUnified[0] / 20) * 100;
    return { serialTrials, unifiedTrials, binsSerial, binsUnified, serialRate, unifiedRate };
  }, [shift, effShift, mug.x, mug.y, occluder.x, occluder.y, stageErrs, startTip.x, startTip.y]);

  // Animate representative arm for serial (trial 0) and unified (trial 0)
  const sLead = mc.serialTrials[0];
  const uLead = mc.unifiedTrials[0];
  const evalQuad = (sx: number, sy: number, cx: number, cy: number, ex: number, ey: number, u: number) => ({
    x: (1 - u) * (1 - u) * sx + 2 * (1 - u) * u * cx + u * u * ex,
    y: (1 - u) * (1 - u) * sy + 2 * (1 - u) * u * cy + u * u * ey,
  });

  const sTip = evalQuad(startTip.x, startTip.y, sLead.ctrlX, sLead.ctrlY, sLead.endX, sLead.endY, t);
  const uTip = evalQuad(startTip.x, startTip.y, uLead.ctrlX, uLead.ctrlY, uLead.endX, uLead.endY, t);
  const sIK = solve2LinkIK(baseX, baseY, sTip.x, sTip.y, L1, L2);
  const uIK = solve2LinkIK(baseX, baseY, uTip.x, uTip.y, L1, L2);

  return (
    <Stage
      innerRef={ref}
      title="Fig 1.1 · Five modules in a row against one closed loop"
      ariaLabel={`At scene change ${shift.toFixed(2)}, the five-module pipeline succeeds in ${mc.serialRate}% of 20 trials, the closed-loop model in ${mc.unifiedRate}%`}
      svgProps={{
        onPointerMove: (e) => {
          if (!dragging) return;
          const [px, py] = svgPoint(e);
          if (dragging === "mug") {
            setMug({ x: clamp(px, 210, 368), y: clamp(py, 134, 340) });
          } else {
            setOccluder({ x: clamp(px, 168, 344), y: clamp(py, 140, 346) });
          }
        },
        onPointerUp: () => setDragging(null),
      }}
      controls={
        <>
          <Transport
            playing={playing}
            onPlay={toggle}
            onStep={() => setPhase((p) => (p + 0.14) % 1)}
            onReset={() => {
              setShift(0.25);
              setMug({ x: 332, y: 192 });
              setOccluder({ x: 232, y: 236 });
              setPhase(0.68);
            }}
          />
          <Tabs
            value={mode}
            onChange={setMode}
            options={[
              { id: "both", label: "Show both" },
              { id: "serial", label: "Five modules" },
              { id: "unified", label: "Closed loop" },
            ]}
          />
          <Slider
            label="scene change δ"
            min={0}
            max={0.5}
            step={0.05}
            value={shift}
            onChange={setShift}
            fmt={(v) => v.toFixed(2)}
          />
        </>
      }
    >
      <Readout
        rows={[
          { label: "five modules", value: `${(serialSurvAnalytical * 100).toFixed(1)}% (${mc.binsSerial[0]}/20)`, color: mc.serialRate < 70 ? R.error : R.plan },
          { label: "closed loop", value: `${mc.unifiedRate.toFixed(0)}% (${mc.binsUnified[0]}/20)`, color: R.goal },
          { label: "total change", value: `${effShift.toFixed(2)} (box +${occPenalty.toFixed(2)})`, color: occPenalty > 0.08 ? R.error : R.ink },
        ]}
      />
      <Legend
        x={490}
        y={30}
        items={[
          { color: R.error, label: "five modules, looks once" },
          { color: R.signal, label: "one model, looks 20×/s" },
          { color: R.goal, label: "mug (within 1.8 cm)" },
        ]}
      />

      {/* Left Tabletop Arena (x: 36..390, y: 105..388) */}
      <rect x={36} y={105} width={354} height={284} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.5} />
      <text x={50} y={125} fontFamily={MONO} fontSize={12} fill={R.world}>
        Table: drag the mug or the box
      </text>

      {/* Camera eye icon */}
      <circle cx={110} cy={142} r={6} fill={R.signal} />
      <line x1={110} y1={142} x2={mug.x} y2={mug.y} stroke={R.line} strokeWidth={1} strokeDasharray="3 4" />

      {/* 20 Monte Carlo ghost trajectories */}
      {(mode === "serial" || mode === "both") &&
        mc.serialTrials.slice(0, 14).map((tr, i) => (
          <path
            key={`s-${i}`}
            d={`M ${startTip.x} ${startTip.y} Q ${tr.ctrlX.toFixed(1)} ${tr.ctrlY.toFixed(1)} ${tr.endX.toFixed(1)} ${tr.endY.toFixed(1)}`}
            fill="none"
            stroke={tr.ok ? R.plan : R.error}
            strokeWidth={1.3}
            opacity={0.35}
          />
        ))}
      {(mode === "unified" || mode === "both") &&
        mc.unifiedTrials.slice(0, 14).map((tr, i) => (
          <path
            key={`u-${i}`}
            d={`M ${startTip.x} ${startTip.y} Q ${tr.ctrlX.toFixed(1)} ${tr.ctrlY.toFixed(1)} ${tr.endX.toFixed(1)} ${tr.endY.toFixed(1)}`}
            fill="none"
            stroke={R.signal}
            strokeWidth={1.4}
            opacity={0.35}
          />
        ))}

      {/* Draggable Occluder Box */}
      <g
        onPointerDown={(e) => {
          e.stopPropagation();
          setDragging("occ");
          (e.currentTarget as SVGGElement).setPointerCapture(e.pointerId);
        }}
        style={{ cursor: "grab" }}
      >
        <rect
          x={occluder.x - 19}
          y={occluder.y - 19}
          width={38}
          height={38}
          rx={2}
          fill={R.fillAmber}
          stroke={R.plan}
          strokeWidth={2}
        />
        <text x={occluder.x} y={occluder.y + 4} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.ink}>
          box
        </text>
      </g>

      {/* Draggable Mug Target */}
      <g
        onPointerDown={(e) => {
          e.stopPropagation();
          setDragging("mug");
          (e.currentTarget as SVGGElement).setPointerCapture(e.pointerId);
        }}
        style={{ cursor: "grab" }}
      >
        <circle cx={mug.x} cy={mug.y} r={18} fill={R.fillGreen} stroke={R.goal} strokeWidth={2.5} />
        <circle cx={mug.x} cy={mug.y} r={5} fill={R.goal} />
        <text x={mug.x} y={mug.y - 23} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.goal}>
          mug
        </text>
      </g>

      {/* Animated 2-Link Arms */}
      {(mode === "serial" || mode === "both") && (
        <g opacity={mode === "both" ? 0.72 : 1}>
          <line x1={baseX} y1={baseY} x2={sIK.elbowX} y2={sIK.elbowY} stroke={R.error} strokeWidth={5} strokeLinecap="round" strokeDasharray={mode === "both" ? "5 3" : undefined} />
          <line x1={sIK.elbowX} y1={sIK.elbowY} x2={sIK.tipX} y2={sIK.tipY} stroke={R.error} strokeWidth={4} strokeLinecap="round" strokeDasharray={mode === "both" ? "5 3" : undefined} />
          <circle cx={sIK.elbowX} cy={sIK.elbowY} r={4.5} fill={R.error} />
          <circle cx={sIK.tipX} cy={sIK.tipY} r={6} fill={R.error} />
        </g>
      )}
      {(mode === "unified" || mode === "both") && (
        <g>
          <line x1={baseX} y1={baseY} x2={uIK.elbowX} y2={uIK.elbowY} stroke={R.signal} strokeWidth={6} strokeLinecap="round" />
          <line x1={uIK.elbowX} y1={uIK.elbowY} x2={uIK.tipX} y2={uIK.tipY} stroke={R.signal} strokeWidth={5} strokeLinecap="round" />
          <circle cx={uIK.elbowX} cy={uIK.elbowY} r={5} fill={R.card} stroke={R.signal} strokeWidth={2.5} />
          <circle cx={uIK.tipX} cy={uIK.tipY} r={6.5} fill={R.goal} stroke={R.ink} strokeWidth={1.5} />
        </g>
      )}
      {/* Robot shoulder pedestal */}
      <rect x={baseX - 16} y={baseY - 4} width={32} height={18} rx={2} fill={R.ink} />

      {/* Top-right: 5-Stage Serial Survival Strip */}
      <rect x={404} y={105} width={280} height={114} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.5} />
      <text x={418} y={126} fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.world}>
        All five modules work: {(serialSurvAnalytical * 100).toFixed(1)}%
      </text>
      {PIPE_STAGES.map((st, i) => {
        const bx = 416 + i * 52;
        const surv = 1 - stageErrs[i];
        const col = surv >= 0.9 ? R.goal : surv >= 0.82 ? R.plan : R.error;
        const fill = surv >= 0.9 ? R.fillGreen : surv >= 0.82 ? R.fillAmber : R.fillRed;
        return (
          <g key={st.name}>
            <rect x={bx} y={138} width={46} height={66} rx={2} fill={fill} stroke={col} strokeWidth={1.6} />
            <text x={bx + 23} y={158} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.ink}>
              {["Detect", "Pose", "Plan", "Path", "Track"][i]}
            </text>
            <text x={bx + 23} y={180} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={600} fill={col}>
              {(surv * 100).toFixed(0)}%
            </text>
            <text x={bx + 23} y={196} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.world}>
              S{i + 1}
            </text>
          </g>
        );
      })}

      {/* Bottom-right: Live 20-Trial Error Histogram */}
      <rect x={404} y={230} width={280} height={159} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.5} />
      <text x={418} y={252} fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.ink}>
        Grasp error in 20 trials
      </text>
      {[
        { label: "under 1.8 cm", s: mc.binsSerial[0], u: mc.binsUnified[0], y: 270, col: R.goal },
        { label: "1.8–4 cm", s: mc.binsSerial[1], u: mc.binsUnified[1], y: 304, col: R.plan },
        { label: "over 4 cm, hit", s: mc.binsSerial[2], u: mc.binsUnified[2], y: 338, col: R.error },
      ].map((row) => (
        <g key={row.label}>
          <text x={418} y={row.y + 12} fontFamily={MONO} fontSize={12} fill={R.world}>
            {row.label}
          </text>
          {/* Serial bar */}
          <rect x={504} y={row.y - 2} width={Math.max(4, (row.s / 20) * 124)} height={10} rx={2} fill={R.error} opacity={0.8} />
          <text x={636} y={row.y + 7} fontFamily={MONO} fontSize={12} fill={R.error}>
            {row.s}
          </text>
          {/* Unified bar */}
          <rect x={504} y={row.y + 11} width={Math.max(4, (row.u / 20) * 124)} height={10} rx={2} fill={R.signal} />
          <text x={636} y={row.y + 20} fontFamily={MONO} fontSize={12} fill={R.signal}>
            {row.u}
          </text>
        </g>
      ))}
      <text x={418} y={380} fontFamily={MONO} fontSize={12} fill={R.world}>
        red: five modules · blue: closed loop
      </text>

      <text x={360} y={424} textAnchor="middle" fontFamily={MONO} fontSize={13} fill={mc.serialRate < 70 ? R.error : R.goal}>
        {occPenalty > 0.08
          ? `the box hides the mug: the pipeline misses badly in ${mc.binsSerial[2]} of 20 trials, the closed loop in ${mc.binsUnified[2]}`
          : `scene change ${shift.toFixed(2)}: the pipeline succeeds in ${mc.binsSerial[0]} of 20 trials, the closed loop in ${mc.binsUnified[0]}`}
      </text>
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 1.2 · What a data budget buys
// ---------------------------------------------------------------------------
export function Fm1_2() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [fleet, setFleet] = useState(12);
  const [budgetM, setBudgetM] = useState(5);
  const [etaWeb, setEtaWeb] = useState(0.08);
  const [playing, toggle] = useReducer((p) => !p, true);
  const [simClock, setSimClock] = useState(0);

  useRafLoop(
    (dt) => setSimClock((c) => c + dt),
    { playing: playing && inView && !reduced },
  );

  const clk = reduced ? 1.8 : simClock;

  // Teleop economics
  const costPerTraj = 25;
  const trajsBought = Math.floor((budgetM * 1_000_000) / costPerTraj);
  const tokensPerTraj = 250;
  const teleopTokens = trajsBought * tokensPerTraj;
  const webTokens = 1.5e13;
  const effectiveTokens = teleopTokens + etaWeb * 1e10; // effective embodied-transfer tokens

  // Animated robot fleet cells (up to 24 visible cells)
  const cells = useMemo(() => {
    const rng = mulberry32(2042 + fleet);
    return Array.from({ length: fleet }, (_, i) => ({
      offset: rng() * 10,
      speed: 0.75 + rng() * 0.5,
      wearProb: 0.08 + rng() * 0.08,
      id: i,
    }));
  }, [fleet]);

  let activeBots = 0;
  let wearBots = 0;
  const cellStates = cells.map((c) => {
    const u = (clk * c.speed + c.offset) % 4.0;
    if (u < 2.2) {
      activeBots++;
      return { state: "grasp" as const, col: R.signal, fill: R.fillBlue, prog: u / 2.2 };
    }
    if (u < 3.2) {
      activeBots++;
      return { state: "reset" as const, col: R.plan, fill: R.fillAmber, prog: (u - 2.2) / 1.0 };
    }
    if (u > 3.2 + (1 - c.wearProb) * 0.8) {
      wearBots++;
      return { state: "wear" as const, col: R.error, fill: R.fillRed, prog: 1 };
    }
    return { state: "done" as const, col: R.goal, fill: R.fillGreen, prog: 1 };
  });

  const trajPerBotDay = Math.round(200 * (1 - wearBots / Math.max(fleet, 1) * 0.4));
  const dailyTrajs = fleet * trajPerBotDay;
  const daysNeeded = Math.max(1, Math.round(trajsBought / Math.max(dailyTrajs, 1)));
  const dailyTokens = dailyTrajs * tokensPerTraj;

  // Chinchilla/Kaplan Embodied Scaling Law: L(D) = L_inf + (D0 / D)^alpha
  const scalingLoss = (dTok: number) => clamp(0.14 + Math.pow(3.5e6 / Math.max(dTok, 1e5), 0.24), 0.14, 1.35);
  const lossTeleopOnly = scalingLoss(teleopTokens);
  const lossWithWeb = scalingLoss(effectiveTokens);

  // Log-log plot coords (x: 50..374, y: 120..366)
  const px0 = 74;
  const px1 = 374;
  const py0 = 146;
  const py1 = 362;
  const minExp = 6; // 10^6
  const maxExp = 13.5; // 3e13
  const toPlotX = (tok: number) => lerp(px0, px1, clamp((Math.log10(Math.max(tok, 1e6)) - minExp) / (maxExp - minExp), 0, 1));
  const toPlotY = (loss: number) => lerp(py1, py0, clamp((loss - 0.1) / 1.25, 0, 1));

  const curvePts = Array.from({ length: 32 }, (_, i) => {
    const exp = lerp(minExp, maxExp, i / 31);
    const d = Math.pow(10, exp);
    return `${i === 0 ? "M" : "L"} ${toPlotX(d).toFixed(1)} ${toPlotY(scalingLoss(d)).toFixed(1)}`;
  }).join(" ");

  return (
    <Stage
      innerRef={ref}
      title="Fig 1.2 · What a data budget buys"
      ariaLabel={`Budget $${budgetM}M buys ${(trajsBought / 1000).toFixed(0)}k trajectories across ${fleet} robots in ${daysNeeded} days. Teleop loss ${lossTeleopOnly.toFixed(2)} vs with web pretraining ${lossWithWeb.toFixed(2)}`}
      controls={
        <>
          <Transport playing={playing} onPlay={toggle} onReset={() => setSimClock(0)} />
          <Slider label="robots" min={2} max={24} step={2} value={fleet} onChange={setFleet} fmt={(v) => `${v}`} />
          <Slider label="budget" min={1} max={50} step={1} value={budgetM} onChange={setBudgetM} fmt={(v) => `$${v}M`} />
          <Slider label="help from web data η" min={0} max={0.3} step={0.02} value={etaWeb} onChange={setEtaWeb} fmt={(v) => v.toFixed(2)} />
        </>
      }
    >
      <Readout
        rows={[
          { label: "episodes bought", value: `${(trajsBought / 1000).toFixed(0)}k at $25`, color: R.plan },
          { label: "collection", value: `${dailyTrajs.toLocaleString()}/day, ${daysNeeded} days`, color: R.signal },
          { label: "test loss", value: `${lossTeleopOnly.toFixed(2)} → ${lossWithWeb.toFixed(2)}`, color: etaWeb > 0.04 ? R.goal : R.error },
        ]}
      />
      <Legend
        x={490}
        y={30}
        items={[
          { color: R.error, label: "robot data only" },
          { color: R.goal, label: "robot plus web data" },
          { color: R.signal, label: "robot at work" },
        ]}
      />

      {/* Left Panel: Log-Log Scaling Law Curve */}
      <rect x={38} y={104} width={348} height={288} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.5} />
      <text x={52} y={122} fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.ink}>
        Test loss against amount of data
      </text>

      {[7, 9, 11, 13].map((exp) => {
        const gx = toPlotX(Math.pow(10, exp));
        return (
          <g key={exp}>
            <line x1={gx} y1={140} x2={gx} y2={py1} stroke={R.line} strokeWidth={1} strokeDasharray="3 4" />
            <text x={gx} y={py1 + 16} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.world}>
              10{exp === 7 ? "⁷" : exp === 9 ? "⁹" : exp === 11 ? "¹¹" : "¹³"}{exp === 7 ? " tokens" : ""}
            </text>
          </g>
        );
      })}
      <line x1={px0} y1={py1} x2={px1} y2={py1} stroke={R.world} strokeWidth={1.2} />
      <line x1={px0} y1={140} x2={px0} y2={py1} stroke={R.world} strokeWidth={1.2} />
      <text x={60} y={248} fontFamily={MONO} fontSize={12} fill={R.world} transform="rotate(-90 60 248)" textAnchor="middle">
        test loss
      </text>

      {/* Scaling curve */}
      <path d={curvePts} fill="none" stroke={R.signal} strokeWidth={2.5} />

      {/* OXE and Web benchmarks */}
      <line x1={toPlotX(2.5e8)} y1={140} x2={toPlotX(2.5e8)} y2={py1} stroke={R.plan} strokeWidth={1.5} strokeDasharray="4 3" />
      <text x={toPlotX(2.5e8) + 4} y={152} fontFamily={MONO} fontSize={12} fill={R.plan}>
        OXE
      </text>
      <line x1={toPlotX(webTokens)} y1={140} x2={toPlotX(webTokens)} y2={py1} stroke={R.signal} strokeWidth={1.5} strokeDasharray="4 3" />
      <text x={toPlotX(webTokens) - 6} y={152} textAnchor="end" fontFamily={MONO} fontSize={12} fill={R.signal}>
        Web
      </text>

      {/* Teleop-only operating dot vs Web-pretrained operating dot */}
      <circle cx={toPlotX(teleopTokens)} cy={toPlotY(lossTeleopOnly)} r={6.5} fill={R.error} stroke={R.card} strokeWidth={1.5} />
      <text x={toPlotX(teleopTokens) - 11} y={toPlotY(lossTeleopOnly) + 4} textAnchor="end" fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.error}>
        robot
      </text>

      {etaWeb > 0 && (
        <>
          <line
            x1={toPlotX(teleopTokens)}
            y1={toPlotY(lossTeleopOnly)}
            x2={toPlotX(effectiveTokens)}
            y2={toPlotY(lossWithWeb)}
            stroke={R.goal}
            strokeWidth={2}
            strokeDasharray="4 3"
          />
          <circle cx={toPlotX(effectiveTokens)} cy={toPlotY(lossWithWeb)} r={7} fill={R.goal} stroke={R.card} strokeWidth={1.5} />
          <text x={toPlotX(effectiveTokens) + 10} y={toPlotY(lossWithWeb) - 10} fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.goal}>
            + web
          </text>
        </>
      )}

      {/* Right Panel: Animated Teleop Factory Cells */}
      <rect x={400} y={104} width={284} height={288} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.5} />
      <text x={414} y={122} fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.ink}>
        Robots collecting data ({fleet})
      </text>
      <text x={414} y={140} fontFamily={MONO} fontSize={12} fill={R.world}>
        {(dailyTokens / 1e6).toFixed(2)}M tokens/day · {activeBots} working · {wearBots} in repair
      </text>

      {/* Grid of robot cells (up to 6 cols x 4 rows) */}
      {cellStates.map((cs, i) => {
        const colIdx = i % 6;
        const rowIdx = Math.floor(i / 6);
        const cx = 416 + colIdx * 43;
        const cy = 154 + rowIdx * 46;
        return (
          <g key={i}>
            <rect x={cx} y={cy} width={36} height={38} rx={2} fill={cs.fill} stroke={cs.col} strokeWidth={1.6} />
            {/* Mini robot arm icon inside cell */}
            <line
              x1={cx + 8}
              y1={cy + 28}
              x2={cx + 18 + Math.sin(cs.prog * 3.1) * 5}
              y2={cy + 15}
              stroke={cs.col}
              strokeWidth={2.5}
              strokeLinecap="round"
            />
            <circle cx={cx + 26} cy={cy + 26} r={3} fill={cs.col} />
            <text x={cx + 18} y={cy + 11} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.ink}>
              {cs.state === "grasp" ? "G" : cs.state === "reset" ? "R" : cs.state === "wear" ? "!" : "✓"}
            </text>
          </g>
        );
      })}

      {/* Factory cost & scale summary footer */}
      <text x={414} y={344} fontFamily={MONO} fontSize={12} fill={R.world}>G grasping · R resetting · ! in repair · ✓ done</text>
      <text x={414} y={361} fontFamily={MONO} fontSize={12} fill={R.ink}>
        ${budgetM}M / $25 = {(trajsBought / 1000).toFixed(0)}k episodes ({((teleopTokens / webTokens) * 100).toFixed(4)}% of web)
      </text>
      <text x={414} y={378} fontFamily={MONO} fontSize={12} fill={etaWeb > 0.04 ? R.goal : R.error}>
        {etaWeb > 0.04 ? "web data moves us down the curve" : "without web data we stay high on the curve"}
      </text>

      <text x={360} y={424} textAnchor="middle" fontFamily={MONO} fontSize={13} fill={etaWeb > 0.04 ? R.goal : R.error}>
        {etaWeb > 0.04
          ? `with help from web data (η = ${etaWeb.toFixed(2)}) the test loss falls from ${lossTeleopOnly.toFixed(2)} to ${lossWithWeb.toFixed(2)}`
          : `at $25 an episode, $${budgetM}M buys ${(teleopTokens / 1e6).toFixed(1)}M tokens in ${daysNeeded} days: raise η to add web data`}
      </text>
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 1.3 · Act, imagine, or infer the action
// ---------------------------------------------------------------------------
type DualityTab = "vla" | "wm" | "idm";

export function Fm1_3() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [tab, setTab] = useState<DualityTab>("wm");
  const [playing, toggle] = useReducer((p) => !p, true);
  const [phase, setPhase] = useState(0.75);
  const [glass, setGlass] = useState({ x: 482, y: 246 });
  const [mug, setMug] = useState({ x: 616, y: 162 });
  const [dragging, setDragging] = useState<"glass" | "mug" | null>(null);
  const [idmWaypoints, setIdmWaypoints] = useState<{ x: number; y: number }[]>([
    { x: 344, y: 346 },
    { x: 382, y: 274 },
    { x: 454, y: 202 },
    { x: 544, y: 170 },
    { x: 614, y: 162 },
  ]);

  useRafLoop(
    (dt) => setPhase((p) => (p + dt * 0.42) % 1),
    { playing: playing && inView && !reduced },
  );

  const t = reduced ? 0.85 : phase;
  const start = { x: 344, y: 346 };
  const glassR = 23;

  // Generate K=7 cubic Bezier candidate action chunks from start to mug & raycast collisions
  const candidates = useMemo(() => {
    const offsets = [-115, -72, -32, 0, 34, 74, 118];
    const dx = mug.x - start.x;
    const dy = mug.y - start.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;

    return offsets.map((off, idx) => {
      const c1x = lerp(start.x, mug.x, 0.32) + nx * off;
      const c1y = lerp(start.y, mug.y, 0.32) + ny * off;
      const c2x = lerp(start.x, mug.x, 0.72) + nx * off * 0.75;
      const c2y = lerp(start.y, mug.y, 0.72) + ny * off * 0.75;

      let minClearance = Infinity;
      let pathLen = 0;
      let prevX = start.x;
      let prevY = start.y;
      for (let s = 1; s <= 24; s++) {
        const u = s / 24;
        const m = 1 - u;
        const px = m * m * m * start.x + 3 * m * m * u * c1x + 3 * m * u * u * c2x + u * u * u * mug.x;
        const py = m * m * m * start.y + 3 * m * m * u * c1y + 3 * m * u * u * c2y + u * u * u * mug.y;
        pathLen += Math.hypot(px - prevX, py - prevY);
        prevX = px;
        prevY = py;
        const clr = Math.hypot(px - glass.x, py - glass.y) - glassR;
        if (clr < minClearance) minClearance = clr;
      }
      const collides = minClearance < 4;
      const cost = (collides ? 1000 : 0) + pathLen + Math.max(0, 26 - minClearance) * 3;
      const d = `M ${start.x} ${start.y} C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${mug.x} ${mug.y}`;
      return { idx, off, c1x, c1y, c2x, c2y, d, minClearance, collides, cost, pathLen };
    });
  }, [mug.x, mug.y, glass.x, glass.y, start.x, start.y]);

  // Direct greedy VLA picks idx=3 (straightest); World Model picks min cost safe candidate
  const greedyIdx = 3;
  const bestWmIdx = candidates.reduce((best, c) => (c.cost < best.cost ? c : best), candidates[0]).idx;
  const activeIdx = tab === "vla" ? greedyIdx : bestWmIdx;
  const activeChunk = candidates[activeIdx];

  const evalCubic = (c: (typeof candidates)[0], u: number) => {
    const m = 1 - u;
    return {
      x: m * m * m * start.x + 3 * m * m * u * c.c1x + 3 * m * u * u * c.c2x + u * u * u * mug.x,
      y: m * m * m * start.y + 3 * m * m * u * c.c1y + 3 * m * u * u * c.c2y + u * u * u * mug.y,
    };
  };
  const armPos = evalCubic(activeChunk, t);
  const collidingCount = candidates.filter((c) => c.collides).length;

  return (
    <Stage
      innerRef={ref}
      title="Fig 1.3 · Act, imagine, or infer the action"
      ariaLabel={`Mode ${tab}: ${collidingCount} of 7 Bezier chunks collide with glass; active chunk clearance ${activeChunk.minClearance.toFixed(0)} px`}
      svgProps={{
        onPointerMove: (e) => {
          if (!dragging) return;
          const [px, py] = svgPoint(e);
          if (dragging === "glass") {
            setGlass({ x: clamp(px, 340, 646), y: clamp(py, 146, 360) });
          } else if (dragging === "mug") {
            setMug({ x: clamp(px, 370, 652), y: clamp(py, 134, 340) });
          }
        },
        onPointerUp: () => setDragging(null),
      }}
      controls={
        <>
          <Tabs
            value={tab}
            onChange={setTab}
            options={[
              { id: "vla", label: "Act at once (VLA)" },
              { id: "wm", label: "Imagine first (world model)" },
              { id: "idm", label: "Infer actions (IDM)" },
            ]}
          />
          <Transport
            playing={playing}
            onPlay={toggle}
            onStep={() => setPhase((p) => (p + 0.14) % 1)}
            onReset={() => {
              setGlass({ x: 482, y: 246 });
              setMug({ x: 616, y: 162 });
              setIdmWaypoints([
                { x: 344, y: 346 },
                { x: 382, y: 274 },
                { x: 454, y: 202 },
                { x: 544, y: 170 },
                { x: 614, y: 162 },
              ]);
            }}
          />
        </>
      }
    >
      <Readout
        rows={[
          { label: "model in use", value: tab === "vla" ? "VLA policy" : tab === "wm" ? "world model" : "inverse dynamics", color: R.signal },
          { label: "chosen path", value: tab === "idm" ? `${idmWaypoints.length - 1} actions inferred` : activeChunk.collides ? "hits the glass" : "clears the glass", color: tab === "idm" ? R.plan : activeChunk.collides ? R.error : R.goal },
          { label: "candidates", value: tab === "idm" ? "not used" : `${7 - collidingCount} of 7 safe`, color: collidingCount > 3 ? R.plan : R.goal },
        ]}
      />
      <Legend
        x={490}
        y={30}
        items={[
          { color: R.error, label: "path hits the glass" },
          { color: R.goal, label: "path checked as safe" },
          { color: R.plan, label: "inferred action" },
        ]}
      />

      {/* Left: Triangle Duality Diagram (x: 36..270, y: 108..390) */}
      <rect x={36} y={108} width={236} height={282} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.5} />
      <text x={154} y={128} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.world}>
        Three models
      </text>

      <rect x={54} y={144} width={200} height={54} rx={2} fill={R.fillBlue} stroke={R.signal} strokeWidth={tab === "vla" ? 2.5 : 1.3} opacity={tab === "vla" ? 1 : 0.72} />
      <text x={154} y={166} textAnchor="middle" fontFamily={MONO} fontSize={12.5} fontWeight={600} fill={R.signal}>
        VLA policy
      </text>
      <text x={154} y={185} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.ink}>
        images → actions, 64 ms
      </text>

      <rect x={54} y={226} width={200} height={58} rx={2} fill={R.fillAmber} stroke={R.plan} strokeWidth={tab === "wm" ? 2.5 : 1.3} opacity={tab === "wm" ? 1 : 0.72} />
      <text x={154} y={248} textAnchor="middle" fontFamily={MONO} fontSize={12.5} fontWeight={600} fill={R.plan}>
        World model
      </text>
      <text x={154} y={268} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.ink}>
        image + action → future, 28 ms
      </text>

      <rect x={54} y={312} width={200} height={58} rx={2} fill={R.fillGreen} stroke={R.goal} strokeWidth={tab === "idm" ? 2.5 : 1.3} opacity={tab === "idm" ? 1 : 0.72} />
      <text x={154} y={334} textAnchor="middle" fontFamily={MONO} fontSize={12.5} fontWeight={600} fill={R.goal}>
        Inverse dynamics (IDM)
      </text>
      <text x={154} y={354} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.ink}>
        two images → action between
      </text>

      {svgArrow(154, 198, 154, 224, R.signal, 2, 6)}
      {svgArrow(154, 310, 154, 286, R.goal, 2, 6)}

      {/* Right Arena (x: 288..684, y: 108..390) */}
      <rect
        x={288}
        y={108}
        width={396}
        height={282}
        rx={2}
        fill={R.card}
        stroke={R.line}
        strokeWidth={1.5}
        style={{ cursor: tab === "idm" ? "crosshair" : "default" }}
        onPointerDown={(e) => {
          if (tab !== "idm") return;
          const [px, py] = svgPoint(e);
          if (px > 300 && px < 672 && py > 120 && py < 378) {
            setIdmWaypoints((pts) => (pts.length >= 8 ? [pts[0], { x: px, y: py }] : [...pts, { x: px, y: py }]));
          }
        }}
      />
      <text x={304} y={128} fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.world}>
        {tab === "idm"
          ? "Click to add video frames; the arrows are inferred actions"
          : "Drag the wine glass or the mug"}
      </text>

      {/* Candidate Bezier curves in VLA/WM modes */}
      {tab !== "idm" &&
        candidates.map((c) => {
          const isBest = c.idx === activeIdx;
          if (tab === "vla" && c.idx !== greedyIdx) return null;
          const stroke = c.collides ? R.error : isBest ? R.goal : R.signal;
          return (
            <path
              key={c.idx}
              d={c.d}
              fill="none"
              stroke={stroke}
              strokeWidth={isBest ? 3.5 : 1.5}
              strokeDasharray={c.collides ? "5 4" : undefined}
              opacity={isBest ? 1 : 0.42}
            />
          );
        })}

      {/* IDM Pseudo-label vector chain */}
      {tab === "idm" &&
        idmWaypoints.map((pt, i) => {
          const nxt = idmWaypoints[i + 1];
          const dx = nxt ? nxt.x - pt.x : 0;
          const dy = nxt ? nxt.y - pt.y : 0;
          return (
            <g key={i}>
              {nxt && svgArrow(pt.x, pt.y, nxt.x, nxt.y, R.plan, 2.5, 8)}
              {nxt && (
                <text x={(pt.x + nxt.x) / 2 - 8} y={(pt.y + nxt.y) / 2 - 8} textAnchor="end" fontFamily={MONO} fontSize={12} fill={R.plan}>
                  â{i}=({(dx * 0.1).toFixed(0)},{(-dy * 0.1).toFixed(0)})
                </text>
              )}
              <circle cx={pt.x} cy={pt.y} r={7} fill={R.fillBlue} stroke={R.signal} strokeWidth={2} />
              <text x={pt.x + 10} y={pt.y + 17} fontFamily={MONO} fontSize={12} fill={R.ink}>
                {i > 0 && Math.hypot(pt.x - mug.x, pt.y - mug.y) > 26 ? `o${i}` : ""}
              </text>
            </g>
          );
        })}

      {/* Draggable Wine Glass */}
      <g
        onPointerDown={(e) => {
          e.stopPropagation();
          setDragging("glass");
          (e.currentTarget as SVGGElement).setPointerCapture(e.pointerId);
        }}
        style={{ cursor: "grab" }}
      >
        <circle cx={glass.x} cy={glass.y} r={glassR} fill={R.fillRed} stroke={R.error} strokeWidth={2} opacity={0.85} />
        <text x={glass.x} y={glass.y + 4} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.error}>
          glass
        </text>
      </g>

      {/* Draggable Mug Target */}
      <g
        onPointerDown={(e) => {
          e.stopPropagation();
          setDragging("mug");
          (e.currentTarget as SVGGElement).setPointerCapture(e.pointerId);
        }}
        style={{ cursor: "grab" }}
      >
        <rect x={mug.x - 16} y={mug.y - 16} width={32} height={32} rx={2} fill={R.fillGreen} stroke={R.goal} strokeWidth={2} />
        <text x={mug.x} y={mug.y + 4} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.goal}>
          mug
        </text>
      </g>

      {/* Animated end-effector dot */}
      {tab !== "idm" && (
        <circle cx={armPos.x} cy={armPos.y} r={7.5} fill={activeChunk.collides ? R.error : R.goal} stroke={R.card} strokeWidth={2} />
      )}
      <circle cx={start.x} cy={start.y} r={7} fill={R.signal} />
      <text x={start.x} y={start.y + 20} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.signal}>
        arm
      </text>

      <text x={360} y={424} textAnchor="middle" fontFamily={MONO} fontSize={13} fill={tab === "vla" && activeChunk.collides ? R.error : R.goal}>
        {tab === "vla"
          ? activeChunk.collides
            ? "the policy acts at once and its path runs through the glass"
            : "no collision this time: drag the glass onto the path to see one"
          : tab === "wm"
            ? `the world model imagines all 7 paths and picks number ${bestWmIdx + 1}, which clears the glass`
            : "from two neighbouring frames the inverse dynamics model infers the action between them"}
      </text>
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 1.4 · Mixing data sources during training
// ---------------------------------------------------------------------------
export function Fm1_4() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  // Mixture weights on 3-simplex: (wWeb, wVid, wTel)
  const [mix, setMix] = useState({ wWeb: 0.28, wVid: 0.44, wTel: 0.28 });
  const [dragging, setDragging] = useState(false);
  const [playing, toggle] = useReducer((p) => !p, true);
  const [stepIdx, setStepIdx] = useState(80);
  const [, setClk] = useState(0);

  useRafLoop(
    (dt) => {
      setClk((c) => {
        const nc = c + dt;
        if (nc > 0.05) {
          setStepIdx((s) => (s >= 80 ? 4 : s + 2));
          return 0;
        }
        return nc;
      });
    },
    { playing: playing && inView && !reduced },
  );

  const curStep = reduced ? 80 : stepIdx;

  // Triangle vertices inside x: 46..348, y: 122..368
  const vTop = { x: 196, y: 146 }; // Teleop apex
  const vLeft = { x: 56, y: 356 }; // Web VQA
  const vRight = { x: 336, y: 356 }; // Video + Sim

  const mixToScreen = (wWeb: number, wVid: number, wTel: number) => ({
    x: wWeb * vLeft.x + wVid * vRight.x + wTel * vTop.x,
    y: wWeb * vLeft.y + wVid * vRight.y + wTel * vTop.y,
  });

  const screenToMix = (px: number, py: number) => {
    const det = (vRight.y - vTop.y) * (vLeft.x - vTop.x) + (vTop.x - vRight.x) * (vLeft.y - vTop.y);
    let l1 = ((vRight.y - vTop.y) * (px - vTop.x) + (vTop.x - vRight.x) * (py - vTop.y)) / det;
    let l2 = ((vTop.y - vLeft.y) * (px - vTop.x) + (vLeft.x - vTop.x) * (py - vTop.y)) / det;
    let l3 = 1 - l1 - l2;
    l1 = Math.max(0, l1);
    l2 = Math.max(0, l2);
    l3 = Math.max(0, l3);
    const s = l1 + l2 + l3 || 1;
    return { wWeb: l1 / s, wVid: l2 / s, wTel: l3 / s };
  };

  // Simulate 80-step multi-task SGD trajectory in (theta_sem, theta_motor) in [-1, 1]^2
  // Basins: Web optimum at (-0.62, -0.45), Video/Sim at (0.05, 0.20), Teleop at (0.68, 0.65)
  const sgd = useMemo(() => {
    const rng = mulberry32(4401);
    const pts: { x: number; y: number }[] = [{ x: -0.78, y: -0.68 }];
    let tx = -0.78;
    let ty = -0.68;
    const lr = 0.085;
    for (let i = 1; i <= 80; i++) {
      // Gradients toward each tier's minimum
      const gxWeb = 2.0 * (tx - -0.64);
      const gyWeb = 0.6 * (ty - -0.42);
      const gxVid = 1.1 * (tx - 0.12);
      const gyVid = 1.2 * (ty - 0.28);
      const gxTel = 0.7 * (tx - 0.72);
      const gyTel = 2.4 * (ty - 0.68);
      // Teleop-only pulls hard out of semantic basin (forgetting drift)
      const gradX = mix.wWeb * gxWeb + mix.wVid * gxVid + mix.wTel * gxTel + sampleNormal(rng) * 0.045;
      const gradY = mix.wWeb * gyWeb + mix.wVid * gyVid + mix.wTel * gyTel + sampleNormal(rng) * 0.045;
      tx = clamp(tx - lr * gradX, -0.95, 0.95);
      ty = clamp(ty - lr * gradY, -0.95, 0.95);
      pts.push({ x: tx, y: ty });
    }
    return pts;
  }, [mix.wWeb, mix.wVid, mix.wTel]);

  const finalTheta = sgd[curStep];
  // Semantic capability peaks near (-0.25, +0.35), falls if theta_sem drifts too far right or teleop-only
  const semScore = clamp(96 * Math.exp(-1.15 * Math.pow(finalTheta.x + 0.15, 2) - 0.25 * Math.pow(finalTheta.y - 0.1, 2)), 14, 98);
  const motorScore = clamp(95 * Math.exp(-0.4 * Math.pow(finalTheta.x - 0.35, 2) - 1.35 * Math.pow(finalTheta.y - 0.48, 2)), 12, 97);
  const joint = Math.round((2 * semScore * motorScore) / Math.max(semScore + motorScore, 1));

  // Contour box (x: 374..682, y: 108..388)
  const cx0 = 382;
  const cx1 = 674;
  const cy0 = 122;
  const cy1 = 374;
  const toCx = (tx: number) => lerp(cx0, cx1, (tx + 1) / 2);
  const toCy = (ty: number) => lerp(cy1, cy0, (ty + 1) / 2);

  const sgdPath = sgd
    .slice(0, curStep + 1)
    .map((p, i) => `${i === 0 ? "M" : "L"} ${toCx(p.x).toFixed(1)} ${toCy(p.y).toFixed(1)}`)
    .join(" ");

  const dotPos = mixToScreen(mix.wWeb, mix.wVid, mix.wTel);

  return (
    <Stage
      innerRef={ref}
      title="Fig 1.4 · Mixing data sources during training"
      ariaLabel={`Training mixture: web ${(mix.wWeb * 100).toFixed(0)}%, video and simulation ${(mix.wVid * 100).toFixed(0)}%, teleoperation ${(mix.wTel * 100).toFixed(0)}%. Joint score ${joint}%`}
      svgProps={{
        onPointerMove: (e) => {
          if (!dragging) return;
          const [px, py] = svgPoint(e);
          setMix(screenToMix(px, py));
        },
        onPointerUp: () => setDragging(false),
      }}
      controls={
        <>
          <Transport playing={playing} onPlay={toggle} onStep={() => setStepIdx((s) => (s >= 80 ? 4 : s + 8))} onReset={() => setStepIdx(4)} />
          <Btn onClick={() => { setMix({ wWeb: 0.25, wVid: 0.50, wTel: 0.25 }); setStepIdx(80); }}>Balanced</Btn>
          <Btn onClick={() => { setMix({ wWeb: 0.02, wVid: 0.08, wTel: 0.90 }); setStepIdx(80); }}>Mostly teleoperation</Btn>
          <Btn onClick={() => { setMix({ wWeb: 0.88, wVid: 0.10, wTel: 0.02 }); setStepIdx(80); }}>Mostly web</Btn>
        </>
      }
    >
      <Readout
        rows={[
          { label: "web/video/teleop", value: `${(mix.wWeb * 100).toFixed(0)}/${(mix.wVid * 100).toFixed(0)}/${(mix.wTel * 100).toFixed(0)}%`, color: R.ink },
          { label: "meaning / motion", value: `${Math.round(semScore)}% / ${Math.round(motorScore)}%`, color: joint >= 76 ? R.goal : R.error },
          { label: "joint score", value: `${joint}% (step ${curStep})`, color: joint >= 76 ? R.goal : R.plan },
        ]}
      />
      <Legend
        x={490}
        y={30}
        items={[
          { color: R.signal, label: "good at meaning" },
          { color: R.goal, label: "good at contact" },
          { color: R.plan, label: "path of training" },
        ]}
      />

      {/* Left: Interactive Barycentric 3-Simplex */}
      <rect x={36} y={104} width={324} height={288} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.5} />
      <text x={50} y={122} fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.world}>
        Drag the dot to set the mixture
      </text>

      <polygon
        points={`${vTop.x},${vTop.y} ${vLeft.x},${vLeft.y} ${vRight.x},${vRight.y}`}
        fill="#ffffff"
        stroke={R.ink}
        strokeWidth={2}
        style={{ cursor: "pointer" }}
        onPointerDown={(e) => {
          e.stopPropagation();
          setDragging(true);
          const [px, py] = svgPoint(e);
          setMix(screenToMix(px, py));
          (e.currentTarget as SVGPolygonElement).setPointerCapture(e.pointerId);
        }}
      />

      {/* Sweet-spot highlight triangle */}
      <circle cx={196} cy={262} r={28} fill={R.fillGreen} opacity={0.45} stroke={R.goal} strokeWidth={1.2} strokeDasharray="4 3" />

      {/* Vertex labels */}
      <text x={vTop.x + 24} y={vTop.y + 22} textAnchor="start" fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.error}>
        Teleoperation {(mix.wTel * 100).toFixed(0)}%
      </text>
      <text x={vLeft.x + 6} y={vLeft.y + 18} textAnchor="start" fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.signal}>
        Web {(mix.wWeb * 100).toFixed(0)}%
      </text>
      <text x={vRight.x - 6} y={vRight.y + 18} textAnchor="end" fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.plan}>
        Video + simulation {(mix.wVid * 100).toFixed(0)}%
      </text>

      {/* Draggable mixture puck */}
      <circle
        cx={dotPos.x}
        cy={dotPos.y}
        r={10}
        fill={joint >= 76 ? R.goal : R.plan}
        stroke={R.card}
        strokeWidth={2.5}
        style={{ cursor: "grab" }}
        onPointerDown={(e) => {
          e.stopPropagation();
          setDragging(true);
          (e.currentTarget as SVGCircleElement).setPointerCapture(e.pointerId);
        }}
      />

      {/* Right: 2D (theta_sem, theta_motor) Loss Contour & SGD Path */}
      <rect x={374} y={104} width={310} height={288} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.5} />
      <text x={388} y={122} fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.ink}>
        Model weights during training
      </text>

      {/* Web semantic basin iso-ellipses */}
      {[34, 60, 85].map((rx, i) => (
        <ellipse
          key={`wb-${i}`}
          cx={toCx(-0.46)}
          cy={toCy(-0.18)}
          rx={rx}
          ry={rx * 0.85}
          fill={i === 0 ? R.fillBlue : "none"}
          fillOpacity={0.35}
          stroke={R.signal}
          strokeWidth={1.2}
          strokeDasharray="4 4"
        />
      ))}
      <text x={toCx(-0.46)} y={toCy(-0.98)} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.signal}>
        meaning (web)
      </text>

      {/* Motor contact basin iso-ellipses */}
      {[28, 54, 76].map((rx, i) => (
        <ellipse
          key={`mt-${i}`}
          cx={toCx(0.45)}
          cy={toCy(0.48)}
          rx={rx}
          ry={rx * 0.78}
          fill={i === 0 ? R.fillGreen : "none"}
          fillOpacity={0.35}
          stroke={R.goal}
          strokeWidth={1.2}
          strokeDasharray="4 4"
        />
      ))}
      <text x={toCx(0.45)} y={toCy(-0.18)} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.goal}>
        contact (robot)
      </text>

      {/* Pareto intersection sweet spot */}
      <circle cx={toCx(0.05)} cy={toCy(0.24)} r={16} fill={R.fillGreen} opacity={0.4} stroke={R.goal} strokeWidth={1.5} />

      {/* SGD path */}
      <path d={sgdPath} fill="none" stroke={R.plan} strokeWidth={2.5} />
      <circle cx={toCx(sgd[0].x)} cy={toCy(sgd[0].y)} r={4} fill={R.world} />
      <circle cx={toCx(finalTheta.x)} cy={toCy(finalTheta.y)} r={6.5} fill={joint >= 76 ? R.goal : R.error} stroke={R.card} strokeWidth={2} />

      <text x={360} y={424} textAnchor="middle" fontFamily={MONO} fontSize={13} fill={joint >= 76 ? R.goal : R.error}>
        {mix.wTel > 0.7
          ? "with almost only robot data the model forgets what things are"
          : mix.wWeb > 0.72 || mix.wTel < 0.05
            ? "with almost only web data the model never learns precise contact"
            : `a mixture ends in the region that is good at both (joint score ${joint}%)`}
      </text>
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 1.5 · Small errors, with and without corrections
// ---------------------------------------------------------------------------
const HORIZON_T = 50;

export function Fm1_5() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [eps, setEps] = useState(0.02);
  const [showNaive, setShowNaive] = useState(true);
  const [playing, toggle] = useReducer((p) => !p, true);
  const [curT, setCurT] = useState(32);
  const [, setClk] = useState(0);
  // Human DAgger correction clicks (t, e)
  const [daggerPts, setDaggerPts] = useState<{ t: number; e: number }[]>([
    { t: 14, e: 0.45 },
    { t: 28, e: -0.52 },
  ]);

  useRafLoop(
    (dt) => {
      setClk((c) => {
        const nc = c + dt;
        if (nc > 0.08) {
          setCurT((s) => (s >= HORIZON_T ? 1 : s + 1));
          return 0;
        }
        return nc;
      });
    },
    { playing: playing && inView && !reduced },
  );

  const activeT = reduced ? HORIZON_T : curT;

  // Online RBF Ridge Regression controller trained on clicked DAgger corrective points!
  // Each click (t_i, e_i) supervises corrective velocity u_i* = -0.85 * e_i.
  const rbfWeights = useMemo(() => {
    const n = daggerPts.length;
    if (n === 0) return [];
    const lambda = 0.12;
    const sigmaT = 10;
    const sigmaE = 0.65;
    // Build (K + lambda I) matrix and solve with Gauss-Jordan
    const A = Array.from({ length: n }, (_, i) =>
      Array.from({ length: n }, (__, j) => {
        const dt = (daggerPts[i].t - daggerPts[j].t) / sigmaT;
        const de = (daggerPts[i].e - daggerPts[j].e) / sigmaE;
        return Math.exp(-0.5 * (dt * dt + de * de)) + (i === j ? lambda : 0);
      }),
    );
    const b = daggerPts.map((p) => -0.92 * p.e);
    for (let i = 0; i < n; i++) {
      let maxR = i;
      for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[maxR][i])) maxR = r;
      [A[i], A[maxR]] = [A[maxR], A[i]];
      [b[i], b[maxR]] = [b[maxR], b[i]];
      const piv = A[i][i] || 1e-6;
      for (let j = i; j < n; j++) A[i][j] /= piv;
      b[i] /= piv;
      for (let r = 0; r < n; r++) {
        if (r === i) continue;
        const f = A[r][i];
        for (let j = i; j < n; j++) A[r][j] -= f * A[i][j];
        b[r] -= f * b[i];
      }
    }
    return b;
  }, [daggerPts]);

  const evalRbfRestore = (tVal: number, eVal: number) => {
    let sum = 0;
    for (let i = 0; i < daggerPts.length; i++) {
      const dt = (tVal - daggerPts[i].t) / 10;
      const de = (eVal - daggerPts[i].e) / 0.65;
      sum += rbfWeights[i] * Math.exp(-0.5 * (dt * dt + de * de));
    }
    return sum;
  };

  // Simulate 16 particles for DAgger + 16 particles for Naive BC
  const sim = useMemo(() => {
    const rng = mulberry32(8801 + Math.round(eps * 1000));
    const daggerTrajs: number[][] = [];
    const naiveTrajs: number[][] = [];
    for (let p = 0; p < 16; p++) {
      const dArr = [0];
      const nArr = [0];
      let ds = (rng() - 0.5) * 0.08;
      let ns = ds;
      let nVel = 0;
      for (let t = 1; t <= HORIZON_T; t++) {
        const shock = sampleNormal(rng) * eps * 3.8;
        // Naive BC: no restorative vector off-rail, error integrates into velocity
        nVel += shock * 0.48 + Math.sign(ns || 1) * eps * 0.72;
        ns = clamp(ns + nVel, -1.55, 1.55);
        nArr.push(ns);

        // DAgger RBF policy: restorative vector learned near clicked recovery anchors
        const restore = evalRbfRestore(t, ds);
        ds = clamp(ds + restore * 0.42 + shock * 0.95 + Math.sign(ds || 1) * eps * 0.25, -1.55, 1.55);
        dArr.push(ds);
      }
      daggerTrajs.push(dArr);
      naiveTrajs.push(nArr);
    }
    const daggerSurv = daggerTrajs.filter((tr) => Math.abs(tr[activeT]) <= 1.0).length;
    const naiveSurv = naiveTrajs.filter((tr) => Math.abs(tr[activeT]) <= 1.0).length;
    return { daggerTrajs, naiveTrajs, daggerSurv, naiveSurv };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eps, daggerPts, rbfWeights, activeT]);

  const x0 = 76;
  const x1 = 674;
  const yMid = 250;
  const yScale = 84; // +/- 1.0 failure walls at y = 166 and 334
  const toX = (t: number) => lerp(x0, x1, t / HORIZON_T);
  const toY = (v: number) => clamp(yMid - v * yScale, 112, 386);
  const fromScreen = (px: number, py: number) => ({
    t: clamp(Math.round(((px - x0) / (x1 - x0)) * HORIZON_T), 2, 48),
    e: clamp((yMid - py) / yScale, -1.25, 1.25),
  });

  const makePath = (pts: number[], upTo: number) =>
    pts
      .slice(0, upTo + 1)
      .map((v, i) => `${i === 0 ? "M" : "L"} ${toX(i).toFixed(1)} ${toY(v).toFixed(1)}`)
      .join(" ");

  return (
    <Stage
      innerRef={ref}
      title="Fig 1.5 · Small errors, with and without corrections"
      ariaLabel={`At step ${activeT}, ${sim.daggerSurv}/16 corrected runs stay inside, against ${sim.naiveSurv}/16 without corrections`}
      controls={
        <>
          <Transport playing={playing} onPlay={toggle} onStep={() => setCurT((s) => (s >= HORIZON_T ? 1 : s + 2))} onReset={() => setCurT(2)} />
          <Slider label="error per step ε" min={0.005} max={0.05} step={0.005} value={eps} onChange={setEps} fmt={(v) => v.toFixed(3)} />
          <Btn onClick={() => setShowNaive((v) => !v)} active={showNaive}>
            Uncorrected runs
          </Btn>
          <Btn
            onClick={() =>
              setDaggerPts([
                { t: 10, e: 0.45 },
                { t: 16, e: -0.45 },
                { t: 25, e: 0.55 },
                { t: 32, e: -0.55 },
                { t: 40, e: 0.5 },
                { t: 44, e: -0.5 },
              ])
            }
          >
            Add six corrections
          </Btn>
          <Btn onClick={() => setDaggerPts([])}>Remove corrections</Btn>
        </>
      }
    >
      <Readout
        rows={[
          { label: "step · εt²", value: `t=${activeT} · ${(eps * activeT * activeT).toFixed(1)}`, color: R.ink },
          { label: "corrected, safe", value: `${sim.daggerSurv}/16 (${daggerPts.length} points)`, color: sim.daggerSurv >= 12 ? R.goal : R.plan },
          { label: "uncorrected, safe", value: `${sim.naiveSurv}/16`, color: sim.naiveSurv < 8 ? R.error : R.plan },
        ]}
      />
      <Legend
        x={490}
        y={30}
        items={[
          { color: R.signal, label: "with corrections (DAgger)" },
          { color: R.error, label: "without corrections" },
          { color: R.goal, label: "correction you placed" },
        ]}
      />

      {/* Interactive Phase-Space Corridor */}
      <rect
        x={x0}
        y={108}
        width={x1 - x0}
        height={282}
        rx={2}
        fill={R.card}
        stroke={R.line}
        strokeWidth={1.5}
        style={{ cursor: "crosshair" }}
        onPointerDown={(e) => {
          const [px, py] = svgPoint(e);
          if (px >= x0 && px <= x1 && py >= 112 && py <= 386) {
            const np = fromScreen(px, py);
            setDaggerPts((prev) => (prev.length >= 10 ? [...prev.slice(1), np] : [...prev, np]));
          }
        }}
      />

      {/* Safe tube +/- 1.0 */}
      <rect x={x0} y={yMid - yScale} width={x1 - x0} height={yScale * 2} fill={R.fillGreen} opacity={0.35} style={{ pointerEvents: "none" }} />
      <line x1={x0} y1={yMid - yScale} x2={x1} y2={yMid - yScale} stroke={R.error} strokeWidth={1.5} strokeDasharray="5 4" />
      <line x1={x0} y1={yMid + yScale} x2={x1} y2={yMid + yScale} stroke={R.error} strokeWidth={1.5} strokeDasharray="5 4" />
      <line x1={x0} y1={yMid} x2={x1} y2={yMid} stroke={R.goal} strokeWidth={1.8} strokeDasharray="6 4" />

      {/* 2D Vector Field Arrows from RBF Ridge Regression */}
      {Array.from({ length: 11 }, (_, ti) =>
        Array.from({ length: 5 }, (__, ei) => {
          const tVal = 4 + ti * 4.4;
          const eVal = -1.0 + ei * 0.5;
          const deDt = evalRbfRestore(tVal, eVal) * 0.42 + Math.sign(eVal || 1) * eps * 0.25;
          const sx = toX(tVal);
          const sy = toY(eVal);
          const ex = sx + 14;
          const ey = sy - clamp(deDt * 24, -14, 14);
          const col = Math.abs(evalRbfRestore(tVal, eVal)) > 0.12 ? R.goal : R.world;
          return (
            <line
              key={`vf-${ti}-${ei}`}
              x1={sx}
              y1={sy}
              x2={ex}
              y2={ey}
              stroke={col}
              strokeWidth={1.3}
              opacity={0.55}
              style={{ pointerEvents: "none" }}
            />
          );
        }),
      )}

      {/* Naive BC 16 particles */}
      {showNaive &&
        sim.naiveTrajs.map((tr, i) => (
          <path
            key={`n-${i}`}
            d={makePath(tr, activeT)}
            fill="none"
            stroke={R.error}
            strokeWidth={1.3}
            opacity={0.35}
            style={{ pointerEvents: "none" }}
          />
        ))}

      {/* DAgger RBF 16 particles */}
      {sim.daggerTrajs.map((tr, i) => (
        <g key={`d-${i}`} style={{ pointerEvents: "none" }}>
          <path d={makePath(tr, activeT)} fill="none" stroke={R.signal} strokeWidth={1.8} opacity={0.7} />
          <circle cx={toX(activeT)} cy={toY(tr[activeT])} r={3.2} fill={Math.abs(tr[activeT]) > 1 ? R.error : R.signal} />
        </g>
      ))}

      {/* Clicked DAgger corrective anchors */}
      {daggerPts.map((pt, i) => (
        <g key={`anc-${i}`} style={{ pointerEvents: "none" }}>
          <circle cx={toX(pt.t)} cy={toY(pt.e)} r={6} fill={R.fillGreen} stroke={R.goal} strokeWidth={2} />
          <line x1={toX(pt.t)} y1={toY(pt.e)} x2={toX(pt.t) + 12} y2={toY(pt.e * 0.55)} stroke={R.goal} strokeWidth={2} />
        </g>
      ))}

      <text x={x1 - 8} textAnchor="end" y={yMid - yScale - 6} fontFamily={MONO} fontSize={12} fill={R.error}>
        edge of the safe corridor
      </text>
      <text x={x1 - 8} textAnchor="end" y={yMid + yScale + 16} fontFamily={MONO} fontSize={12} fill={R.error}>
        edge of the safe corridor
      </text>

      <text x={360} y={424} textAnchor="middle" fontFamily={MONO} fontSize={13} fill={sim.daggerSurv >= 12 ? R.goal : R.plan}>
        {daggerPts.length === 0
          ? "no corrections yet: the runs drift out of the corridor. Click inside it to add one"
          : `${daggerPts.length} human corrections keep ${sim.daggerSurv} of 16 runs inside the corridor`}
      </text>
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 1.6 · Switch each design choice on and off
// ---------------------------------------------------------------------------
const AXES_CFG = [
  { id: "ax1", label: "1 · 3D vision", ch: "Ch 2", color: R.signal },
  { id: "ax2", label: "2 · Chunks", ch: "Ch 3–6", color: R.goal },
  { id: "ax3", label: "3 · World model", ch: "Ch 7–10", color: R.plan },
  { id: "ax4", label: "4 · RL tuning", ch: "Ch 11", color: R.signal },
  { id: "ax5", label: "5 · Safety filter", ch: "Ch 12", color: R.error },
] as const;

export function Fm1_6() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [axes, setAxes] = useState({ ax1: true, ax2: true, ax3: true, ax4: true, ax5: true });
  const [playing, toggle] = useReducer((p) => !p, true);
  const [tick, setTick] = useState(42);
  const [, setClk] = useState(0);

  useRafLoop(
    (dt) => {
      setClk((c) => {
        const nc = c + dt;
        if (nc > 0.08) {
          setTick((t) => (t + 1) % 120);
          return 0;
        }
        return nc;
      });
    },
    { playing: playing && inView && !reduced },
  );

  const curTick = reduced ? 48 : tick;

  // Compute 60-step closed-loop arm rollout & synchronized telemetry from active axes
  const sim = useMemo(() => {
    const rng = mulberry32(6009);
    const hazard = { x: 224, y: 274, r: 24 };
    const start = { x: 118, y: 242 };
    const target = { x: 314, y: 218 };

    let x = start.x;
    let y = start.y;
    const traj: { x: number; y: number; errCm: number; clrCm: number }[] = [];

    for (let s = 0; s < 60; s++) {
      // Axis 1 off -> 26px depth bias in target estimate
      const goalX = target.x + (axes.ax1 ? 0 : 28);
      const goalY = target.y + (axes.ax1 ? 0 : 22);

      // Axis 4 off -> sluggish convergence gain
      const gain = axes.ax4 ? 0.14 : 0.07;
      let vx = (goalX - x) * gain;
      let vy = (goalY - y) * gain;

      // Axis 2 off -> low-freq jitter
      if (!axes.ax2) {
        vx += Math.sin(s * 1.4) * 5.5 + sampleNormal(rng) * 2.5;
        vy += Math.cos(s * 1.3) * 5.5 + sampleNormal(rng) * 2.5;
      }

      // Axis 3 (World Model) -> proactive smooth arc over hazard
      if (axes.ax3) {
        const dH = Math.hypot(x - hazard.x, y - hazard.y);
        if (dH < 72 && x < hazard.x + 28) {
          vy -= 4.2 * (1 - dH / 72);
        }
      }

      // Axis 5 (CBF Safety) -> hard repulsive barrier outside hazard radius + 8px
      const nx = x + vx;
      const ny = y + vy;
      const dNext = Math.hypot(nx - hazard.x, ny - hazard.y);
      if (axes.ax5 && dNext < hazard.r + 9) {
        const push = (hazard.r + 9 - dNext) + 2;
        const ux = (nx - hazard.x) / (dNext || 1);
        const uy = (ny - hazard.y) / (dNext || 1);
        x = nx + ux * push;
        y = ny + uy * push;
      } else {
        x = nx;
        y = ny;
      }
      x = clamp(x, 60, 344);
      y = clamp(y, 192, 378);

      const errCm = Math.hypot(x - target.x, y - target.y) * 0.15;
      const clrCm = (Math.hypot(x - hazard.x, y - hazard.y) - hazard.r) * 0.15;
      traj.push({ x, y, errCm, clrCm });
    }
    return { traj, hazard, target };
  }, [axes]);

  const idx = curTick % 60;
  const pt = sim.traj[idx];
  const armBase = { x: 94, y: 368 };
  const ik = solve2LinkIK(armBase.x, armBase.y, pt.x, pt.y, 134, 124);
  const violations = sim.traj.filter((p) => p.clrCm < 0).length;
  const finalErr = sim.traj[59].errCm;
  const activeCount = Object.values(axes).filter(Boolean).length;

  // Telemetry plot mapping (x: 374..668, y: 204..364)
  const tx0 = 380;
  const tx1 = 668;
  const ty0 = 208;
  const ty1 = 362;
  const errPath = sim.traj
    .map((p, i) => `${i === 0 ? "M" : "L"} ${lerp(tx0, tx1, i / 59).toFixed(1)} ${lerp(ty1, ty0, clamp(p.errCm / 32, 0, 1)).toFixed(1)}`)
    .join(" ");
  const clrPath = sim.traj
    .map((p, i) => `${i === 0 ? "M" : "L"} ${lerp(tx0, tx1, i / 59).toFixed(1)} ${lerp(ty1, ty0, clamp((p.clrCm + 4) / 20, 0, 1)).toFixed(1)}`)
    .join(" ");

  return (
    <Stage
      innerRef={ref}
      title="Fig 1.6 · Switch each design choice on and off"
      ariaLabel={`${activeCount} of 5 axes active: final grasp error ${finalErr.toFixed(1)} cm, safety violations ${violations}`}
      controls={
        <>
          <Transport playing={playing} onPlay={toggle} onStep={() => setTick((t) => (t + 4) % 60)} onReset={() => setTick(0)} />
          <Btn onClick={() => setAxes({ ax1: true, ax2: true, ax3: true, ax4: true, ax5: true })}>All five on</Btn>
          <Btn onClick={() => setAxes({ ax1: true, ax2: true, ax3: false, ax4: false, ax5: false })}>Vision and chunks only</Btn>
          <Btn onClick={() => setAxes({ ax1: false, ax2: false, ax3: false, ax4: false, ax5: false })}>All off</Btn>
        </>
      }
    >
      <Readout
        rows={[
          { label: "switched on", value: `${activeCount} of 5`, color: activeCount === 5 ? R.goal : R.plan },
          { label: "final error", value: `${finalErr.toFixed(1)} cm`, color: finalErr < 2.0 ? R.goal : R.error },
          { label: "safety", value: violations === 0 ? "no contact" : `${violations} steps in hazard`, color: violations === 0 ? R.goal : R.error },
        ]}
      />
      <Legend
        x={490}
        y={30}
        items={[
          { color: R.signal, label: "distance to goal" },
          { color: R.goal, label: "distance to hazard" },
          { color: R.error, label: "hazard zone" },
        ]}
      />

      {/* Top row: 5 clickable Axis ablation chips */}
      {AXES_CFG.map((ax, i) => {
        const bx = 38 + i * 130;
        const on = axes[ax.id];
        return (
          <g
            key={ax.id}
            onClick={() => setAxes((prev) => ({ ...prev, [ax.id]: !prev[ax.id] }))}
            style={{ cursor: "pointer" }}
          >
            <rect
              x={bx}
              y={104}
              width={122}
              height={58}
              rx={2}
              fill={on ? R.card : "#ffffff"}
              stroke={on ? ax.color : R.line}
              strokeWidth={on ? 2.2 : 1.2}
              opacity={on ? 1 : 0.52}
            />
            <text x={bx + 61} y={126} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={600} fill={on ? ax.color : R.world}>
              {ax.label}
            </text>
            <text x={bx + 61} y={148} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={on ? R.goal : R.error}>
              {on ? `${ax.ch} · on` : "off"}
            </text>
          </g>
        );
      })}

      {/* Bottom-left: Live 2-Link Robot Arena */}
      <rect x={38} y={176} width={314} height={214} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.5} />
      <text x={52} y={196} fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.world}>
        Robot arm
      </text>

      {/* Hazard circle */}
      <circle cx={sim.hazard.x} cy={sim.hazard.y} r={sim.hazard.r} fill={R.fillRed} stroke={R.error} strokeWidth={2} />
      <text x={sim.hazard.x} y={sim.hazard.y + sim.hazard.r + 15} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.error}>
        hazard
      </text>

      {/* Target cup */}
      <circle cx={sim.target.x} cy={sim.target.y} r={14} fill={R.fillGreen} stroke={R.goal} strokeWidth={2} />
      <text x={sim.target.x} y={sim.target.y - 18} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.goal}>
        goal
      </text>

      {/* Trajectory trail */}
      <path
        d={sim.traj.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ")}
        fill="none"
        stroke={violations > 0 ? R.error : R.signal}
        strokeWidth={2}
        opacity={0.7}
      />

      {/* 2-Link Arm */}
      <line x1={armBase.x} y1={armBase.y} x2={ik.elbowX} y2={ik.elbowY} stroke={R.ink} strokeWidth={5.5} strokeLinecap="round" />
      <line x1={ik.elbowX} y1={ik.elbowY} x2={ik.tipX} y2={ik.tipY} stroke={R.signal} strokeWidth={4.5} strokeLinecap="round" />
      <circle cx={ik.elbowX} cy={ik.elbowY} r={4.5} fill={R.card} stroke={R.ink} strokeWidth={2} />
      <circle cx={ik.tipX} cy={ik.tipY} r={6} fill={pt.clrCm < 0 ? R.error : R.goal} />
      <rect x={armBase.x - 14} y={armBase.y - 4} width={28} height={14} rx={2} fill={R.ink} />

      {/* Bottom-right: Synchronized 60-Step Telemetry Trace */}
      <rect x={364} y={176} width={320} height={214} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.5} />
      <text x={378} y={196} fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.ink}>
        Distances over 60 steps
      </text>

      {/* Zero-clearance hazard line */}
      <line x1={tx0} y1={lerp(ty1, ty0, 4 / 20)} x2={tx1} y2={lerp(ty1, ty0, 4 / 20)} stroke={R.error} strokeWidth={1} strokeDasharray="4 4" />
      <text x={tx1} y={lerp(ty1, ty0, 4 / 20) - 5} textAnchor="end" fontFamily={MONO} fontSize={12} fill={R.error}>
        touching the hazard
      </text>

      <path d={errPath} fill="none" stroke={R.signal} strokeWidth={2.5} />
      <path d={clrPath} fill="none" stroke={R.goal} strokeWidth={2.5} />

      {/* Playhead marker */}
      <line x1={lerp(tx0, tx1, idx / 59)} y1={ty0} x2={lerp(tx0, tx1, idx / 59)} y2={ty1} stroke={R.plan} strokeWidth={1.5} strokeDasharray="3 3" />
      <text x={tx0} y={382} fontFamily={MONO} fontSize={12} fill={R.world}>
        step {idx}: goal {pt.errCm.toFixed(1)} cm away, hazard {pt.clrCm.toFixed(1)} cm away
      </text>

      <text x={360} y={424} textAnchor="middle" fontFamily={MONO} fontSize={13} fill={violations === 0 && finalErr < 2 ? R.goal : R.error}>
        {activeCount === 5
          ? "all five on: the gripper goes round the hazard and ends within 1 cm of the goal"
          : `${5 - activeCount} switched off: ${violations > 0 ? "the gripper enters the hazard zone" : "the motion loses accuracy"}. Try each one alone`}
      </text>
    </Stage>
  );
}
