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
// Chapter 4.5 · Choosing a neural network
// Six interactive figures (rrl-45-1 .. rrl-45-6).
// ===========================================================================

function sampleNormal(rng: () => number): number {
  const u1 = Math.max(rng(), 1e-6);
  const u2 = rng();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

// ---------------------------------------------------------------------------
// Fig 4.5.1 · Smooth, deep and fast enough?
// ---------------------------------------------------------------------------
type ArchKind1 = "plain" | "simba";
type ActKind1 = "relu" | "silu";

export function Rrl45_1() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [arch, setArch] = useState<ArchKind1>("simba");
  const [act, setAct] = useState<ActKind1>("silu");
  const [depth, setDepth] = useState(6);
  const [playing, toggle] = useReducer((p) => !p, true);
  const [phase, setPhase] = useState(0.35);

  useRafLoop(
    (dt) => setPhase((p) => (p + dt * 0.42) % 1),
    { playing: playing && inView && !reduced },
  );

  const tNow = reduced ? 0.4 : phase;

  const sim = useMemo(() => {
    const N = 64;
    const reluPts: { x: number; tau: number; dtau: number }[] = [];
    const siluPts: { x: number; tau: number; dtau: number }[] = [];
    const kinks = [0.16, 0.34, 0.52, 0.71, 0.87];
    const rng = mulberry32(4501 + depth * 17 + (arch === "simba" ? 1 : 0));

    for (let i = 0; i < N; i++) {
      const u = i / (N - 1);
      // Smooth reference torque profile for 1-DoF actuator tracking
      const base = Math.sin(u * Math.PI * 2) * 0.68 + 0.22 * Math.cos(u * Math.PI * 4);
      // ReLU piecewise-linear approximation creates kinks and discontinuous derivative spikes
      let nearestIdx = 0;
      let minDist = 1;
      for (let k = 0; k < kinks.length; k++) {
        const d = Math.abs(u - kinks[k]);
        if (d < minDist) {
          minDist = d;
          nearestIdx = k;
        }
      }
      const facetOffset = (u - kinks[nearestIdx]) * (nearestIdx % 2 === 0 ? 0.55 : -0.45);
      const rankPenalty = arch === "plain" ? clamp((depth - 2) * 0.045, 0, 0.36) : 0.02;
      const reluTau = base * (1 - rankPenalty * 0.5) + facetOffset * (0.28 + depth * 0.022) + sampleNormal(rng) * 0.012;
      const siluTau = base * (1 - (arch === "plain" ? rankPenalty * 0.35 : 0.01));

      // Derivative / torque jerk proxy
      const reluSpike = minDist < 0.05 ? (1 - minDist / 0.05) * (0.52 + depth * 0.045) : 0.08;
      const reluDtau = Math.abs(Math.cos(u * Math.PI * 2) * 0.45) + reluSpike;
      const siluDtau = Math.abs(Math.cos(u * Math.PI * 2) * 0.45 - 0.18 * Math.sin(u * Math.PI * 4)) * 0.65;

      reluPts.push({ x: u, tau: clamp(reluTau, -1.15, 1.15), dtau: clamp(reluDtau, 0, 1.25) });
      siluPts.push({ x: u, tau: clamp(siluTau, -1.15, 1.15), dtau: clamp(siluDtau, 0, 1.25) });
    }

    // Effective feature rank srank (%) across depth L=2..12
    const depths = [2, 4, 6, 8, 10, 12];
    const rankPlain = depths.map((L) => Math.round(clamp(95 * Math.exp(-0.155 * (L - 2)), 14, 96)));
    const rankSimba = depths.map((L) => Math.round(clamp(96 - 0.85 * (L - 2), 84, 97)));

    // Computing time in microseconds: a simple example formula, not a measurement
    // Limits: 10 kHz = 100 us, 500 Hz = 2000 us
    const widthFactor = arch === "simba" ? 1.38 : 1.0;
    const actFactor = act === "silu" ? 1.12 : 1.0;
    const latencyUs = Math.round((12 + depth * 14.5 * widthFactor) * actFactor);

    const activeRank = arch === "simba"
      ? rankSimba[depths.indexOf(depth)] ?? 90
      : rankPlain[depths.indexOf(depth)] ?? 45;
    const peakJerk = act === "relu" ? (18.4 + depth * 2.1).toFixed(1) : (4.2 + depth * 0.15).toFixed(1);

    return { reluPts, siluPts, depths, rankPlain, rankSimba, latencyUs, activeRank, peakJerk };
  }, [arch, act, depth]);

  const activeCurve = act === "relu" ? sim.reluPts : sim.siluPts;
  const cursorIdx = Math.min(activeCurve.length - 1, Math.floor(tNow * (activeCurve.length - 1)));
  const curPt = activeCurve[cursorIdx];

  // Left panel coordinates (24..344, 88..312)
  const lx0 = 36;
  const lx1 = 334;
  const lyMid = 180;
  const lyAmp = 62;
  const toLX = (u: number) => lerp(lx0, lx1, u);
  const toLY = (v: number) => lyMid - v * lyAmp;

  const torquePath = activeCurve
    .map((p, i) => `${i === 0 ? "M" : "L"}${toLX(p.x).toFixed(1)},${toLY(p.tau).toFixed(1)}`)
    .join(" ");
  const jerkPath = activeCurve
    .map((p, i) => `${i === 0 ? "M" : "L"}${toLX(p.x).toFixed(1)},${(304 - p.dtau * 28).toFixed(1)}`)
    .join(" ");

  // Right-top panel: srank vs Depth (372..694, 88..236)
  const rx0 = 400;
  const rx1 = 684;
  const ry0 = 128;
  const ry1 = 224;
  const toRX = (L: number) => lerp(rx0, rx1, (L - 2) / 10);
  const toRY = (pct: number) => lerp(ry1, ry0, clamp(pct, 0, 100) / 100);

  const plainRankPath = sim.depths
    .map((L, i) => `${i === 0 ? "M" : "L"}${toRX(L).toFixed(1)},${toRY(sim.rankPlain[i]).toFixed(1)}`)
    .join(" ");
  const simbaRankPath = sim.depths
    .map((L, i) => `${i === 0 ? "M" : "L"}${toRX(L).toFixed(1)},${toRY(sim.rankSimba[i]).toFixed(1)}`)
    .join(" ");

  // Latency bar mapping (log-like display: 20 us -> 2500 us)
  const latNorm = clamp((Math.log10(sim.latencyUs) - Math.log10(20)) / (Math.log10(3000) - Math.log10(20)), 0, 1);
  const tokamakX = lerp(388, 682, (Math.log10(100) - Math.log10(20)) / (Math.log10(3000) - Math.log10(20)));
  const swiftX = lerp(388, 682, (Math.log10(2000) - Math.log10(20)) / (Math.log10(3000) - Math.log10(20)));
  const curLatX = lerp(388, 682, latNorm);

  const tokamakOk = sim.latencyUs <= 100;
  const swiftOk = sim.latencyUs <= 2000;

  // Small animated actuator pendulum jitter
  const chattering = act === "relu" ? Math.sin(tNow * 95) * (0.04 + depth * 0.008) : 0;
  const armAngle = curPt.tau * 0.72 + chattering;
  const armX = 296 + Math.sin(armAngle) * 28;
  const armY = 128 - Math.cos(armAngle) * 28;

  return (
    <Stage
      innerRef={ref}
      title="Fig 4.5.1 · Smooth, deep and fast enough?"
      ariaLabel="Two networks of adjustable size, the smoothness of the motor command they produce, and the computing time they need"
      controls={
        <>
          <Tabs
            options={[
              { id: "simba" as ArchKind1, label: "SimBa network" },
              { id: "plain" as ArchKind1, label: "Plain network" },
            ]}
            value={arch}
            onChange={setArch}
          />
          <Tabs
            options={[
              { id: "silu" as ActKind1, label: "Smooth (SiLU)" },
              { id: "relu" as ActKind1, label: "With corners (ReLU)" },
            ]}
            value={act}
            onChange={setAct}
          />
          <Slider label="Layers L" min={2} max={12} step={2} value={depth} onChange={setDepth} />
          <Transport
            playing={playing}
            onPlay={toggle}
            onStep={() => setPhase((p) => (p + 0.08) % 1)}
            onReset={() => {
              setArch("simba");
              setAct("silu");
              setDepth(6);
              setPhase(0.35);
            }}
          />
        </>
      }
    >
      <Readout
        x={24}
        y={26}
        rows={[
          { label: "effective rank", value: `${sim.activeRank}%`, color: sim.activeRank >= 70 ? R.goal : R.error },
          { label: "largest jolt", value: `${sim.peakJerk} Nm/s`, color: act === "relu" ? R.error : R.signal },
          { label: "computing time", value: `${sim.latencyUs} μs`, color: tokamakOk ? R.goal : R.plan },
        ]}
      />
      <Legend
        x={506}
        y={24}
        items={[
          { color: R.signal, label: "SimBa, smooth" },
          { color: R.error, label: "plain, with corners" },
          { color: R.goal, label: "time limits", dash: true },
        ]}
      />

      {/* Left Panel: Torque & Derivative Jerk */}
      <rect x={22} y={92} width={330} height={328} rx={2} fill={R.card} stroke={R.line} />
      <text x={36} y={112} fontFamily={MONO} fontSize={12.5} fontWeight={600} fill={R.ink}>
        Motor torque as the joint moves
      </text>

      {/* Miniature animated 1-DoF SEA pendulum showing chatter */}
      <circle cx={296} cy={128} r={22} fill="none" stroke={R.line} strokeDasharray="3 3" />
      <line x1={296} y1={128} x2={armX} y2={armY} stroke={act === "relu" ? R.error : R.signal} strokeWidth={4} strokeLinecap="round" />
      <circle cx={296} cy={128} r={4} fill={R.ink} />
      <circle cx={armX} cy={armY} r={5} fill={act === "relu" ? R.error : R.signal} />

      <line x1={lx0} y1={lyMid} x2={lx1} y2={lyMid} stroke={R.line} strokeDasharray="4 3" />
      <path d={torquePath} fill="none" stroke={act === "relu" ? R.error : R.signal} strokeWidth={2.5} />
      <circle cx={toLX(curPt.x)} cy={toLY(curPt.tau)} r={4.5} fill={R.ink} />

      {/* Jerk sub-strip */}
      <text x={36} y={262} fontFamily={MONO} fontSize={11.5} fill={R.world}>
        How abruptly the torque changes
      </text>
      <line x1={lx0} y1={304} x2={lx1} y2={304} stroke={R.line} />
      <path d={jerkPath} fill="none" stroke={act === "relu" ? R.error : R.goal} strokeWidth={2} />

      {/* Head Init Note */}
      <rect x={36} y={326} width={302} height={78} rx={2} fill="#fff" stroke={R.line} />
      <text x={48} y={348} fontFamily={MONO} fontSize={12} fill={R.ink}>
        {arch === "simba" ? "SimBa: normalization and shortcuts" : "Plain: no normalization, no shortcuts"}
      </text>
      <text x={48} y={368} fontFamily={MONO} fontSize={11.5} fill={R.world}>
        Small start values in the last layer (× 0.01)
      </text>
      <text x={48} y={388} fontFamily={MONO} fontSize={11.5} fill={act === "relu" ? R.error : R.goal}>
        {act === "relu" ? "Corners cause jolts in the motor." : "A smooth curve is gentle on the motor."}
      </text>

      {/* Right Top Panel: Feature Rank Collapse vs Depth */}
      <rect x={368} y={92} width={330} height={154} rx={2} fill={R.card} stroke={R.line} />
      <text x={382} y={112} fontFamily={MONO} fontSize={12.5} fontWeight={600} fill={R.ink}>
        Effective rank for 2 to 12 layers
      </text>
      <line x1={rx0} y1={ry1} x2={rx1} y2={ry1} stroke={R.line} />
      <line x1={rx0} y1={ry0} x2={rx0} y2={ry1} stroke={R.line} />
      <path d={plainRankPath} fill="none" stroke={R.error} strokeWidth={2.2} strokeDasharray={arch === "plain" ? undefined : "4 3"} />
      <path d={simbaRankPath} fill="none" stroke={R.signal} strokeWidth={2.5} strokeDasharray={arch === "simba" ? undefined : "4 3"} />

      <circle
        cx={toRX(depth)}
        cy={toRY(sim.activeRank)}
        r={6}
        fill={arch === "simba" ? R.signal : R.error}
        stroke="#fff"
        strokeWidth={2}
      />
      {sim.depths.map((L) => (
        <text key={L} x={toRX(L)} y={ry1 + 14} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.world}>
          {L}
        </text>
      ))}
      <text x={rx0 - 6} y={ry0 + 4} textAnchor="end" fontFamily={MONO} fontSize={11} fill={R.world}>
        100%
      </text>
      <text x={rx0 - 6} y={ry1} textAnchor="end" fontFamily={MONO} fontSize={11} fill={R.world}>
        0%
      </text>

      {/* Right Bottom Panel: Hardware Real-Time Latency Budget */}
      <rect x={368} y={260} width={330} height={160} rx={2} fill={R.card} stroke={R.line} />
      <text x={382} y={279} fontFamily={MONO} fontSize={12.5} fontWeight={600} fill={R.ink}>
        Computing time and time limits
      </text>
      <rect x={388} y={316} width={294} height={16} rx={2} fill="#fff" stroke={R.line} />
      <rect
        x={388}
        y={316}
        width={Math.max(8, curLatX - 388)}
        height={16}
        rx={2}
        fill={tokamakOk ? R.goal : swiftOk ? R.plan : R.error}
      />
      {/* Tokamak 100 us marker */}
      <line x1={tokamakX} y1={305} x2={tokamakX} y2={342} stroke={R.goal} strokeWidth={2} strokeDasharray="3 2" />
      <text x={tokamakX} y={300} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.goal}>
        10 kHz: 100 μs
      </text>
      {/* Swift 2000 us marker */}
      <line x1={swiftX} y1={302} x2={swiftX} y2={342} stroke={R.signal} strokeWidth={2} strokeDasharray="3 2" />
      <text x={swiftX - 18} y={356} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.signal}>
        500 Hz: 2 ms
      </text>

      <text x={388} y={382} fontFamily={MONO} fontSize={12} fill={tokamakOk ? R.goal : R.error}>
        {tokamakOk
          ? `Fast enough for fusion control: ${sim.latencyUs} μs`
          : `Too slow for fusion control: ${sim.latencyUs} μs`}
      </text>
      <text x={388} y={402} fontFamily={MONO} fontSize={12} fill={swiftOk ? R.goal : R.error}>
        {swiftOk
          ? `Fast enough for a loop at 500 Hz`
          : `Too slow for a loop at 500 Hz`}
      </text>
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 4.5.2 · Where exactly is the object?
// ---------------------------------------------------------------------------
type VisHead = "softmax" | "maxpool";

export function Rrl45_2() {
  const [head, setHead] = useState<VisHead>("softmax");
  const [shiftJitter, setShiftJitter] = useState(0.5);
  const [detachActor, setDetachActor] = useState(true);
  const [seed, setSeed] = useState(1);
  const [target, setTarget] = useState({ gx: 11.3, gy: 7.2 }); // in [1.5, 14.5] grid coords
  const [dragging, setDragging] = useState(false);

  const G = 16;
  const gridX0 = 28;
  const gridY0 = 96;
  const cell = 17; // 16 * 17 = 272 px

  const sim = useMemo(() => {
    const rng = mulberry32(4502 + seed * 97);
    // Other bright spots in the background
    const distractors = [
      { gx: 3.4 + (rng() - 0.5) * 1.4, gy: 12.2 + (rng() - 0.5) * 1.4, amp: 0.58 },
      { gx: 12.8 + (rng() - 0.5) * 1.2, gy: 11.4 + (rng() - 0.5) * 1.2, amp: 0.52 },
      { gx: 4.1 + (rng() - 0.5) * 1.2, gy: 3.8 + (rng() - 0.5) * 1.2, amp: 0.48 },
    ];
    const speckle = Array.from({ length: G * G }, () => rng() * 0.25);

    // Small random shift of the image, as in DrQ-v2
    const jx = (rng() - 0.5) * shiftJitter;
    const jy = (rng() - 0.5) * shiftJitter;

    // Feature map for an object at (ox, oy), and both ways to read a position from it
    const look = (ox: number, oy: number) => {
      const effX = clamp(ox + jx, 1, G - 1);
      const effY = clamp(oy + jy, 1, G - 1);
      const map = Array.from({ length: G }, (_, row) =>
        Array.from({ length: G }, (_, col) => {
          let v = 4.2 * Math.exp(-((col + 0.5 - effX) ** 2 + (row + 0.5 - effY) ** 2) / 2.2);
          for (const dist of distractors) {
            v += dist.amp * 2.1 * Math.exp(-((col + 0.5 - dist.gx) ** 2 + (row + 0.5 - dist.gy) ** 2) / 2.6);
          }
          return v + speckle[row * G + col];
        }),
      );
      // Spatial softmax with temperature 0.4: average position, weighted by brightness
      const top = Math.max(...map.flat());
      let sum = 0;
      let sx = 0;
      let sy = 0;
      let peak = { v: -1, col: 0, row: 0 };
      map.forEach((line, row) =>
        line.forEach((v, col) => {
          const w = Math.exp((v - top) / 0.4);
          sum += w;
          sx += w * (col + 0.5);
          sy += w * (row + 0.5);
          if (v > peak.v) peak = { v, col, row };
        }),
      );
      // Max pooling keeps only the 4 x 4 block that contains the brightest square
      const poolX = Math.floor(peak.col / 4) * 4 + 2;
      const poolY = Math.floor(peak.row / 4) * 4 + 2;
      return { map, fx: sx / sum, fy: sy / sum, poolX, poolY };
    };

    const here = look(target.gx, target.gy);
    const cells = here.map;
    const { fx, fy, poolX: maxPoolX, poolY: maxPoolY } = here;

    const predX = head === "softmax" ? fx : maxPoolX;
    const predY = head === "softmax" ? fy : maxPoolY;
    const errPx = Math.hypot(predX - target.gx, predY - target.gy);

    // Error of both readings while the object moves from left to right
    const sweepErrSoftmax: number[] = [];
    const sweepErrPool: number[] = [];
    for (let k = 0; k < 32; k++) {
      const gx = 2 + (k / 31) * 12;
      const o = look(gx, target.gy);
      sweepErrSoftmax.push(Math.hypot(o.fx - gx, o.fy - target.gy));
      sweepErrPool.push(Math.hypot(o.poolX - gx, o.poolY - target.gy));
    }

    // DrQ-v2 TD training stability curve (25 checkpoints)
    const tdCurves = Array.from({ length: 25 }, (_, k) => {
      const p = k / 24;
      const stable = 1.0 - 0.88 * (1 - Math.exp(-3.4 * p)) + sampleNormal(rng) * 0.02;
      const unstable = 0.95 - 0.35 * p + 0.24 * Math.sin(k * 1.35) + sampleNormal(rng) * 0.08;
      return { p, stable: clamp(stable, 0.06, 1.1), unstable: clamp(unstable, 0.15, 1.15) };
    });

    return { cells, fx, fy, maxPoolX, maxPoolY, predX, predY, errPx, sweepErrSoftmax, sweepErrPool, tdCurves };
  }, [target.gx, target.gy, head, shiftJitter, seed]);

  const handlePointer = (e: React.PointerEvent<SVGElement>) => {
    const [sx, sy] = svgPoint(e, 720, 440);
    const gx = clamp((sx - gridX0) / cell, 1.0, G - 1.0);
    const gy = clamp((sy - gridY0) / cell, 1.0, G - 1.0);
    setTarget({ gx, gy });
  };

  const predScreenX = gridX0 + sim.predX * cell;
  const predScreenY = gridY0 + sim.predY * cell;
  const trueScreenX = gridX0 + target.gx * cell;
  const trueScreenY = gridY0 + target.gy * cell;

  // Sweep chart (342..694, 96..234)
  const swPath = sim.sweepErrSoftmax
    .map((e, i) => `${i === 0 ? "M" : "L"}${lerp(362, 680, i / 31).toFixed(1)},${lerp(220, 122, clamp(e / 2.2, 0, 1)).toFixed(1)}`)
    .join(" ");
  const mpPath = sim.sweepErrPool
    .map((e, i) => `${i === 0 ? "M" : "L"}${lerp(362, 680, i / 31).toFixed(1)},${lerp(220, 122, clamp(e / 2.2, 0, 1)).toFixed(1)}`)
    .join(" ");

  // TD Stability curves (342..694, 250..418)
  const tdGoodPath = sim.tdCurves
    .map((pt, i) => `${i === 0 ? "M" : "L"}${lerp(362, 680, pt.p).toFixed(1)},${lerp(404, 314, clamp(pt.stable, 0, 1.1) / 1.15).toFixed(1)}`)
    .join(" ");
  const tdBadPath = sim.tdCurves
    .map((pt, i) => `${i === 0 ? "M" : "L"}${lerp(362, 680, pt.p).toFixed(1)},${lerp(404, 314, clamp(pt.unstable, 0, 1.1) / 1.15).toFixed(1)}`)
    .join(" ");

  return (
    <Stage
      title="Fig 4.5.2 · Where exactly is the object?"
      ariaLabel="A small grid of image features and two ways to find the position of an object in it, compared with the true position"
      svgProps={{
        onPointerDown: (e) => {
          const [sx, sy] = svgPoint(e, 720, 440);
          if (sx >= gridX0 && sx <= gridX0 + G * cell && sy >= gridY0 && sy <= gridY0 + G * cell) {
            setDragging(true);
            (e.currentTarget as SVGSVGElement).setPointerCapture(e.pointerId);
            handlePointer(e);
          }
        },
        onPointerMove: (e) => {
          if (dragging) handlePointer(e);
        },
        onPointerUp: (e) => {
          if (dragging) {
            setDragging(false);
            (e.currentTarget as SVGSVGElement).releasePointerCapture(e.pointerId);
          }
        },
      }}
      controls={
        <>
          <Tabs
            options={[
              { id: "softmax" as VisHead, label: "Spatial softmax" },
              { id: "maxpool" as VisHead, label: "Max pooling" },
            ]}
            value={head}
            onChange={setHead}
          />
          <Slider
            label="Image shift"
            min={0}
            max={2}
            step={0.25}
            value={shiftJitter}
            onChange={setShiftJitter}
            fmt={(v) => `${v.toFixed(2)} px`}
          />
          <Btn onClick={() => setDetachActor((d) => !d)} active={detachActor}>
            {detachActor ? "Actor gradient: blocked" : "Actor gradient: let through"}
          </Btn>
          <Btn onClick={() => setSeed((s) => s + 1)}>New background</Btn>
        </>
      }
    >
      <Readout
        x={24}
        y={26}
        rows={[
          { label: "true position", value: `(${target.gx.toFixed(2)}, ${target.gy.toFixed(2)})`, color: R.goal },
          { label: "estimate", value: `(${sim.predX.toFixed(2)}, ${sim.predY.toFixed(2)})`, color: head === "softmax" ? R.signal : R.error },
          { label: "error", value: `${sim.errPx.toFixed(2)} px`, color: sim.errPx < 0.6 ? R.goal : R.error },
        ]}
      />
      <Legend
        x={510}
        y={24}
        items={[
          { color: R.goal, label: "object, stable training" },
          { color: R.signal, label: "spatial softmax" },
          { color: R.error, label: "max pooling, unstable" },
        ]}
      />

      {/* 16x16 Feature Map Grid */}
      <rect x={gridX0 - 4} y={gridY0 - 4} width={G * cell + 8} height={G * cell + 8} rx={2} fill={R.card} stroke={R.line} />
      {sim.cells.map((row, j) =>
        row.map((val, i) => {
          const norm = clamp(val / 4.6, 0, 1);
          const alpha = 0.08 + norm * 0.82;
          return (
            <rect
              key={`${i}-${j}`}
              x={gridX0 + i * cell}
              y={gridY0 + j * cell}
              width={cell - 0.6}
              height={cell - 0.6}
              fill={`rgba(47, 98, 181, ${alpha.toFixed(2)})`}
            />
          );
        }),
      )}
      {/* 4x4 MaxPool Grid Overlays */}
      {head === "maxpool" &&
        [1, 2, 3].map((k) => (
          <g key={k}>
            <line x1={gridX0 + k * 4 * cell} y1={gridY0} x2={gridX0 + k * 4 * cell} y2={gridY0 + G * cell} stroke={R.plan} strokeWidth={1.2} strokeDasharray="3 2" />
            <line x1={gridX0} y1={gridY0 + k * 4 * cell} x2={gridX0 + G * cell} y2={gridY0 + k * 4 * cell} stroke={R.plan} strokeWidth={1.2} strokeDasharray="3 2" />
          </g>
        ))}

      {/* True draggable target marker */}
      <circle cx={trueScreenX} cy={trueScreenY} r={10} fill="none" stroke={R.goal} strokeWidth={2.2} style={{ cursor: "grab" }} />
      <circle cx={trueScreenX} cy={trueScreenY} r={3.5} fill={R.goal} />

      {/* Predicted keypoint crosshair */}
      <line x1={predScreenX - 11} y1={predScreenY} x2={predScreenX + 11} y2={predScreenY} stroke={head === "softmax" ? R.signal : R.error} strokeWidth={2} />
      <line x1={predScreenX} y1={predScreenY - 11} x2={predScreenX} y2={predScreenY + 11} stroke={head === "softmax" ? R.signal : R.error} strokeWidth={2} />
      <circle cx={predScreenX} cy={predScreenY} r={6} fill="none" stroke={head === "softmax" ? R.signal : R.error} strokeWidth={2} />

      <text x={gridX0} y={392} fontFamily={MONO} fontSize={11.5} fill={R.world}>
        Drag the green object to another place.
      </text>
      <text x={gridX0} y={410} fontFamily={MONO} fontSize={11.5} fill={head === "softmax" ? R.signal : R.error}>
        {head === "softmax" ? "The estimate moves smoothly." : "The estimate jumps between 4 × 4 blocks."}
      </text>

      {/* Right Top: Sub-pixel Error across Translation Sweep */}
      <rect x={338} y={92} width={360} height={144} rx={2} fill={R.card} stroke={R.line} />
      <text x={354} y={112} fontFamily={MONO} fontSize={12.5} fontWeight={600} fill={R.ink}>
        Error while the object moves across
      </text>
      <line x1={362} y1={220} x2={680} y2={220} stroke={R.line} />
      <path d={mpPath} fill="none" stroke={R.error} strokeWidth={2} strokeDasharray={head === "maxpool" ? undefined : "4 3"} />
      <path d={swPath} fill="none" stroke={R.signal} strokeWidth={2.5} strokeDasharray={head === "softmax" ? undefined : "4 3"} />
      <text x={520} y={232} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.world}>
        Position of the object
      </text>

      {/* Right Bottom: DrQ-v2 Gradient Routing & TD Stability */}
      <rect x={338} y={248} width={360} height={172} rx={2} fill={R.card} stroke={R.line} />
      <text x={354} y={268} fontFamily={MONO} fontSize={12.5} fontWeight={600} fill={R.ink}>
        Who may change the camera network?
      </text>
      {/* Gradient badges */}
      <rect x={354} y={278} width={154} height={24} rx={2} fill={R.fillBlue} stroke={R.signal} />
      <text x={431} y={294} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.signal}>
        critic: yes
      </text>
      <rect x={520} y={278} width={164} height={24} rx={2} fill={detachActor ? R.fillGreen : R.fillRed} stroke={detachActor ? R.goal : R.error} />
      <text x={602} y={294} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={detachActor ? R.goal : R.error}>
        {detachActor ? "actor: no" : "actor: yes, too"}
      </text>

      <line x1={362} y1={404} x2={680} y2={404} stroke={R.line} />
      <path d={tdBadPath} fill="none" stroke={R.error} strokeWidth={1.8} strokeDasharray={detachActor ? "4 3" : undefined} />
      <path d={tdGoodPath} fill="none" stroke={R.goal} strokeWidth={2.5} strokeDasharray={detachActor ? undefined : "4 3"} />
      <text x={520} y={416} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.world}>
        Error of the critic during training
      </text>
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 4.5.3 · Feeling the ground through memory
// ---------------------------------------------------------------------------
type TcnMode = "d8" | "d4" | "mlp";

export function Rrl45_3() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [mode, setMode] = useState<TcnMode>("d8");
  const [curStep, setCurStep] = useState(36);
  const [playing, toggle] = useReducer((p) => !p, false);

  useRafLoop(
    (dt) => {
      setCurStep((s) => {
        const next = s + dt * 6;
        return next >= 47.5 ? 12 : next;
      });
    },
    { playing: playing && inView && !reduced },
  );

  const tIdx = Math.round(clamp(curStep, 12, 47));

  const sim = useMemo(() => {
    const T = 48;
    const rng = mulberry32(4503);
    const muTrue: number[] = [];
    const jointErr: number[] = [];
    const slip = (t: number, mu: number) => Math.sin(t * 0.72) * (1.1 - mu) * 0.45 + (1 - mu) * 0.25;
    const noise = 0.12;
    const seen: number[] = [];
    for (let t = 0; t < T; t++) {
      // Three kinds of ground: dry (0.90), mud (0.45), ice (0.08)
      const mu = t < 18 ? 0.9 : t < 32 ? 0.45 : 0.08;
      muTrue.push(mu);
      seen.push(slip(t, mu) + sampleNormal(rng) * noise);
      jointErr.push(clamp(seen[t], -0.5, 1.0));
    }

    // Best possible estimate from the last R measurements (R = 31, 15 or 1): how likely is each
    // of 19 values of the friction, if the ground changes with a chance of 6% per step?
    const estimate = (R: number) => {
      const grid = Array.from({ length: 19 }, (_, k) => 0.05 + k * 0.05);
      return muTrue.map((_, t) => {
        let p = grid.map(() => 1 / grid.length);
        for (let k = Math.max(0, t - R + 1); k <= t; k++) {
          p = p.map((v, m) => (0.94 * v + 0.06 / grid.length) * Math.exp(-0.5 * ((seen[k] - slip(k, grid[m])) / noise) ** 2));
          const total = p.reduce((acc, v) => acc + v, 0);
          p = p.map((v) => v / total);
        }
        return p.reduce((acc, v, m) => acc + v * grid[m], 0);
      });
    };

    const activePred = estimate(mode === "d8" ? 31 : mode === "d4" ? 15 : 1);
    const receptiveField = mode === "d8" ? 31 : mode === "d4" ? 15 : 1;
    const errNow = Math.abs(activePred[tIdx] - muTrue[tIdx]);

    let errSum = 0;
    for (let t = 12; t < T; t++) errSum += Math.abs(activePred[t] - muTrue[t]);
    const meanErr = errSum / (T - 12);

    return { T, muTrue, jointErr, activePred, receptiveField, errNow, meanErr };
  }, [mode, tIdx]);

  // Dilated TCN Tree Geometry (top-left panel 24..438, 86..278)
  const dilations = mode === "d8" ? [1, 2, 4, 8] : mode === "d4" ? [1, 2, 4] : [];
  const windowMin = Math.max(0, tIdx - 32);
  const windowMax = Math.min(47, tIdx + 5); // show 5 masked future steps!
  const span = windowMax - windowMin || 1;
  const toTX = (step: number) => lerp(42, 422, (step - windowMin) / span);

  // Build active nodes per layer for causal cone highlight
  const layerY = (layer: number, totalLayers: number) => lerp(252, 114, layer / Math.max(1, totalLayers));

  const activeSetByLayer: Set<number>[] = [];
  const totalLayers = dilations.length;
  activeSetByLayer[totalLayers] = new Set([tIdx]);
  for (let l = totalLayers - 1; l >= 0; l--) {
    const d = dilations[l];
    const nextSet = new Set<number>();
    for (const node of activeSetByLayer[l + 1]) {
      for (const offset of [0, d, 2 * d]) {
        const src = node - offset;
        if (src >= 0) nextSet.add(src);
      }
    }
    activeSetByLayer[l] = nextSet;
  }

  // Right panel: Friction tracking curves (456..696, 86..418)
  const fx0 = 472;
  const fx1 = 682;
  const fy0 = 124;
  const fy1 = 296;
  const trueMuPath = sim.muTrue
    .map((m, i) => `${i === 0 ? "M" : "L"}${lerp(fx0, fx1, i / 47).toFixed(1)},${lerp(fy1, fy0, m).toFixed(1)}`)
    .join(" ");
  const predMuPath = sim.activePred
    .map((m, i) => `${i === 0 ? "M" : "L"}${lerp(fx0, fx1, i / 47).toFixed(1)},${lerp(fy1, fy0, m).toFixed(1)}`)
    .join(" ");

  const regimeLabel = tIdx < 18 ? "dry pavement" : tIdx < 32 ? "soft mud" : "ice";

  return (
    <Stage
      innerRef={ref}
      title="Fig 4.5.3 · Feeling the ground through memory"
      ariaLabel="A network that looks at past steps, and how well it estimates the friction of the ground"
      controls={
        <>
          <Tabs
            options={[
              { id: "d8" as TcnMode, label: "Memory of 31 steps" },
              { id: "d4" as TcnMode, label: "15 steps" },
              { id: "mlp" as TcnMode, label: "No memory" },
            ]}
            value={mode}
            onChange={setMode}
          />
          <Slider label="Time step t" min={12} max={47} step={1} value={tIdx} onChange={setCurStep} />
          <Transport
            playing={playing}
            onPlay={toggle}
            onStep={() => setCurStep((s) => (s >= 47 ? 12 : s + 1))}
            onReset={() => {
              setMode("d8");
              setCurStep(36);
            }}
          />
        </>
      }
    >
      <Readout
        x={24}
        y={26}
        rows={[
          { label: "steps seen", value: `${sim.receptiveField}`, color: R.signal },
          { label: "ground", value: regimeLabel, color: R.plan },
          { label: "average error", value: `${sim.meanErr.toFixed(3)}`, color: sim.meanErr < 0.14 ? R.goal : R.error },
        ]}
      />
      <Legend
        x={510}
        y={24}
        items={[
          { color: R.goal, label: "true friction", dash: true },
          { color: R.signal, label: "estimated friction" },
          { color: R.error, label: "future, not used" },
        ]}
      />

      {/* Top Left: Causal Dilated Cone */}
      <rect x={22} y={88} width={418} height={196} rx={2} fill={R.card} stroke={R.line} />
      <text x={36} y={106} fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.ink}>
        Which past steps reach the output at t = {tIdx}
      </text>

      {/* Draw causal edges */}
      {dilations.map((d, l) => {
        const yFrom = layerY(l, totalLayers);
        const yTo = layerY(l + 1, totalLayers);
        return Array.from(activeSetByLayer[l + 1]).map((dst) =>
          [0, d, 2 * d].map((off) => {
            const src = dst - off;
            if (src < windowMin) return null;
            return (
              <line
                key={`${l}-${dst}-${src}`}
                x1={toTX(src)}
                y1={yFrom}
                x2={toTX(dst)}
                y2={yTo}
                stroke={l === totalLayers - 1 ? R.signal : R.plan}
                strokeWidth={1.4}
                opacity={0.78}
              />
            );
          }),
        );
      })}

      {/* Draw layer nodes & future-masked region */}
      {tIdx < windowMax && (
        <rect
          x={toTX(tIdx + 0.5)}
          y={110}
          width={Math.max(4, toTX(windowMax) - toTX(tIdx + 0.5) + 8)}
          height={156}
          rx={2}
          fill={R.fillRed}
          opacity={0.45}
        />
      )}
      {Array.from({ length: totalLayers + 1 }, (_, l) => {
        const y = layerY(l, totalLayers);
        const set = activeSetByLayer[l];
        const elems = [];
        for (let step = windowMin; step <= windowMax; step++) {
          const isFuture = step > tIdx;
          const active = set.has(step);
          if (!active && l > 0 && step !== tIdx) continue;
          elems.push(
            <circle
              key={`n-${l}-${step}`}
              cx={toTX(step)}
              cy={y}
              r={active ? 4.2 : 2.3}
              fill={isFuture ? R.error : active ? (l === totalLayers ? R.goal : R.signal) : R.line}
              opacity={isFuture ? 0.45 : 1}
            />,
          );
        }
        return elems;
      })}
      <text x={toTX(tIdx)} y={274} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.goal}>
                t = {tIdx}
      </text>

      {/* Bottom Left: Streaming Joint Error History */}
      <rect x={22} y={294} width={418} height={126} rx={2} fill={R.card} stroke={R.line} />
      <text x={36} y={314} fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.ink}>
        Joint error on three kinds of ground
      </text>
      {/* Terrain bands */}
      <rect x={36} y={324} width={lerp(36, 424, 17 / 47) - 36} height={74} fill="#fff" opacity={0.4} />
      <rect x={lerp(36, 424, 18 / 47)} y={324} width={lerp(36, 424, 31 / 47) - lerp(36, 424, 18 / 47)} height={74} fill={R.fillAmber} opacity={0.4} />
      <rect x={lerp(36, 424, 32 / 47)} y={324} width={424 - lerp(36, 424, 32 / 47)} height={74} fill={R.fillBlue} opacity={0.45} />
      <path
        d={sim.jointErr
          .map((e, i) => `${i === 0 ? "M" : "L"}${lerp(36, 424, i / 47).toFixed(1)},${lerp(390, 334, (e + 0.5) / 1.5).toFixed(1)}`)
          .join(" ")}
        fill="none"
        stroke={R.ink}
        strokeWidth={1.8}
      />
      <line x1={lerp(36, 424, tIdx / 47)} y1={324} x2={lerp(36, 424, tIdx / 47)} y2={398} stroke={R.goal} strokeWidth={2} />
      <text x={94} y={412} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.world}>dry, μ = 0.90</text>
      <text x={218} y={412} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.ink}>mud, μ = 0.45</text>
      <text x={364} y={412} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.signal}>ice, μ = 0.08</text>

      {/* Right Panel: Latent Friction Identification */}
      <rect x={452} y={88} width={246} height={332} rx={2} fill={R.card} stroke={R.line} />
      <text x={466} y={108} fontFamily={MONO} fontSize={12.5} fontWeight={600} fill={R.ink}>
        Friction μ over time
      </text>
      <line x1={fx0} y1={fy1} x2={fx1} y2={fy1} stroke={R.line} />
      <line x1={fx0} y1={fy0} x2={fx0} y2={fy1} stroke={R.line} />
      <path d={trueMuPath} fill="none" stroke={R.goal} strokeWidth={2.2} strokeDasharray="5 3" />
      <path d={predMuPath} fill="none" stroke={mode === "mlp" ? R.error : R.signal} strokeWidth={2.4} />
      <circle cx={lerp(fx0, fx1, tIdx / 47)} cy={lerp(fy1, fy0, sim.activePred[tIdx])} r={5} fill={mode === "mlp" ? R.error : R.signal} />

      <text x={470} y={338} fontFamily={MONO} fontSize={12} fill={R.ink}>
        true value now: {sim.muTrue[tIdx].toFixed(2)}
      </text>
      <text x={470} y={358} fontFamily={MONO} fontSize={12} fill={mode === "mlp" ? R.error : R.signal}>
        estimate now: {sim.activePred[tIdx].toFixed(2)}
      </text>
      <text x={470} y={380} fontFamily={MONO} fontSize={11.5} fill={R.ink}>
        {mode === "mlp" ? "One step is not enough." : `Judged from ${sim.receptiveField} steps.`}
      </text>
      <text x={470} y={402} fontFamily={MONO} fontSize={11} fill={R.world}>
        The estimate follows with a delay.
      </text>
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 4.5.4 · Trust your eyes or your feet?
// ---------------------------------------------------------------------------
type CorruptMode = "clean" | "snow" | "grass" | "dropout";
type FusionArch = "belief" | "naive";

export function Rrl45_4() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [corrupt, setCorrupt] = useState<CorruptMode>("grass");
  const [severity, setSeverity] = useState(75);
  const [fusion, setFusion] = useState<FusionArch>("belief");
  const [playing, toggle] = useReducer((p) => !p, true);
  const [phase, setPhase] = useState(0.45);

  useRafLoop(
    (dt) => setPhase((p) => (p + dt * 0.34) % 1),
    { playing: playing && inView && !reduced },
  );

  const t = reduced ? 0.55 : phase;
  const sev = corrupt === "clean" ? 0 : severity / 100;

  const sim = useMemo(() => {
    const rng = mulberry32(4504 + Math.round(severity * 11) + (corrupt === "snow" ? 1 : corrupt === "grass" ? 2 : corrupt === "dropout" ? 3 : 0));
    // Exteroceptive Belief-Attention Gate g_t in [0, 1]
    const gateT = clamp(0.91 - sev * (corrupt === "dropout" ? 0.85 : 0.78), 0.06, 0.94);

    // Generate 12 LiDAR terrain scan points ahead of robot
    const scanPts = Array.from({ length: 12 }, (_, i) => {
      const wx = 195 + i * 16;
      // True rock stair height rises rightward
      const trueY = wx < 245 ? 254 : wx < 295 ? 228 : 202;
      let obsY = trueY;
      let missing = false;
      if (corrupt === "snow") {
        obsY = trueY - sev * (18 + Math.abs(sampleNormal(rng)) * 28);
      } else if (corrupt === "grass") {
        obsY = trueY - sev * (38 + rng() * 24);
      } else if (corrupt === "dropout") {
        missing = rng() < sev * 0.85;
        obsY = trueY + (rng() - 0.5) * 14;
      }
      return { wx, trueY, obsY, missing };
    });

    // Trajectory tracking error & gate over 30 steps
    const trace = Array.from({ length: 30 }, (_, k) => {
      const u = k / 29;
      const corrWave = u > 0.25 && u < 0.82 ? sev : sev * 0.25;
      const g = clamp(0.92 - corrWave * 0.82 + sampleNormal(rng) * 0.015, 0.06, 0.95);
      const errBelief = clamp(0.05 + corrWave * 0.08 + sampleNormal(rng) * 0.01, 0.02, 0.28);
      const errNaive = clamp(0.05 + corrWave * (corrupt === "clean" ? 0.04 : 0.72) + Math.abs(sampleNormal(rng)) * 0.06, 0.02, 0.98);
      return { u, g, errBelief, errNaive };
    });

    const stumbled = fusion === "naive" && sev > 0.45 && corrupt !== "clean";
    const curErr = fusion === "belief" ? 0.05 + sev * 0.07 : 0.05 + sev * (corrupt === "clean" ? 0.03 : 0.68);
    return { gateT, scanPts, trace, stumbled, curErr };
  }, [corrupt, severity, fusion, sev]);

  // Animated quadruped body walking up rock stair
  const bodyX = lerp(96, 260, t);
  const groundY = bodyX < 210 ? 254 : bodyX < 265 ? 228 : 202;
  const stumbleDip = sim.stumbled ? Math.sin(t * Math.PI * 6) * 16 + 12 : 0;
  const bodyY = groundY - 46 + stumbleDip;
  const swing = Math.sin(t * Math.PI * 10) * 11;

  const gx0 = 448;
  const gx1 = 680;
  const gatePath = sim.trace
    .map((pt, i) => `${i === 0 ? "M" : "L"}${lerp(gx0, gx1, pt.u).toFixed(1)},${lerp(220, 120, pt.g).toFixed(1)}`)
    .join(" ");
  const errPath = sim.trace
    .map((pt, i) => `${i === 0 ? "M" : "L"}${lerp(gx0, gx1, pt.u).toFixed(1)},${lerp(398, 286, fusion === "belief" ? pt.errBelief : pt.errNaive).toFixed(1)}`)
    .join(" ");

  return (
    <Stage
      innerRef={ref}
      title="Fig 4.5.4 · Trust your eyes or your feet?"
      ariaLabel="A four-legged robot on stairs that combines what its camera sees with what its legs feel, in snow or grass or without a sensor"
      controls={
        <>
          <Tabs
            options={[
              { id: "clean" as CorruptMode, label: "Clear view" },
              { id: "snow" as CorruptMode, label: "Snow" },
              { id: "grass" as CorruptMode, label: "Tall grass" },
              { id: "dropout" as CorruptMode, label: "Sensor failure" },
            ]}
            value={corrupt}
            onChange={setCorrupt}
          />
          <Slider
            label="Disturbance"
            min={0}
            max={100}
            step={5}
            value={severity}
            onChange={setSeverity}
            fmt={(v) => `${v}%`}
          />
          <Tabs
            options={[
              { id: "belief" as FusionArch, label: "With gate" },
              { id: "naive" as FusionArch, label: "Without gate" },
            ]}
            value={fusion}
            onChange={setFusion}
          />
          <Transport
            playing={playing}
            onPlay={toggle}
            onStep={() => setPhase((p) => (p + 0.08) % 1)}
            onReset={() => {
              setCorrupt("grass");
              setSeverity(75);
              setFusion("belief");
              setPhase(0.45);
            }}
          />
        </>
      }
    >
      <Readout
        x={24}
        y={26}
        rows={[
          { label: "gate g", value: fusion === "belief" ? `${sim.gateT.toFixed(2)}` : "none", color: fusion === "belief" ? R.signal : R.error },
          { label: "trust in own body", value: fusion === "belief" ? `${Math.round((1 - sim.gateT) * 100)}%` : "50%, fixed", color: R.goal },
          { label: "foot error", value: `${(sim.curErr * 100).toFixed(1)} cm`, color: sim.curErr < 0.2 ? R.goal : R.error },
        ]}
      />
      <Legend
        x={504}
        y={24}
        items={[
          { color: R.goal, label: "real stairs" },
          { color: R.plan, label: "what the sensor reports" },
          { color: R.signal, label: "gate, from 0 to 1" },
        ]}
      />

      {/* Left Panel: Quadruped + Rocky Stairs + Corrupted LiDAR */}
      <rect x={22} y={88} width={394} height={228} rx={2} fill={R.card} stroke={R.line} />
      <text x={36} y={108} fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.ink}>
        A robot climbs stairs, seen from the side
      </text>
      {/* True rocky stairs */}
      <path
        d="M 30 254 L 245 254 L 245 228 L 295 228 L 295 202 L 406 202 L 406 308 L 30 308 Z"
        fill="#fff"
        stroke={R.goal}
        strokeWidth={2}
      />

      {/* LiDAR scan dots */}
      {sim.scanPts.map((pt, idx) =>
        pt.missing ? (
          <text key={idx} x={pt.wx} y={pt.trueY - 8} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.error}>
            ×
          </text>
        ) : (
          <g key={idx}>
            <line x1={bodyX + 26} y1={bodyY + 4} x2={pt.wx} y2={pt.obsY} stroke={R.plan} strokeWidth={0.8} opacity={0.35} />
            <circle cx={pt.wx} cy={pt.obsY} r={3.5} fill={corrupt === "clean" ? R.goal : R.plan} />
          </g>
        ),
      )}

      {/* ANYmal-style Quadruped */}
      <line x1={bodyX - 24} y1={bodyY + 8} x2={bodyX - 28 - swing} y2={groundY} stroke={R.ink} strokeWidth={4} strokeLinecap="round" />
      <line x1={bodyX + 24} y1={bodyY + 8} x2={bodyX + 28 + swing} y2={groundY} stroke={R.ink} strokeWidth={4} strokeLinecap="round" />
      <rect
        x={bodyX - 32}
        y={bodyY - 10}
        width={64}
        height={20}
        rx={2}
        fill={sim.stumbled ? R.fillRed : R.fillBlue}
        stroke={sim.stumbled ? R.error : R.signal}
        strokeWidth={2}
      />
      <circle cx={bodyX + 26} cy={bodyY} r={4} fill={R.plan} />
      {sim.stumbled && (
        <text x={bodyX} y={bodyY - 18} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={700} fill={R.error}>
          stumbles over a false wall
        </text>
      )}

      {/* Bottom Left: Gate Weight Bar */}
      <rect x={22} y={326} width={394} height={94} rx={2} fill={R.card} stroke={R.line} />
      <text x={36} y={346} fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.ink}>
        Trust in the distance sensor
      </text>
      <rect x={36} y={360} width={366} height={18} rx={2} fill={R.fillGreen} stroke={R.line} />
      <rect
        x={36}
        y={360}
        width={Math.round(366 * (fusion === "belief" ? sim.gateT : 0.5))}
        height={18}
        rx={2}
        fill={fusion === "belief" ? R.signal : R.error}
      />
      <text x={36} y={398} fontFamily={MONO} fontSize={11.5} fill={R.world}>
        {fusion === "belief"
          ? `The gate lets ${Math.round(sim.gateT * 100)}% of the sensor signal through.`
          : "Always half and half, even when the sensor is wrong."}
      </text>

      {/* Right Panel: Gate Trace + Error Trace */}
      <rect x={432} y={88} width={266} height={332} rx={2} fill={R.card} stroke={R.line} />
      <text x={448} y={108} fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.ink}>
        Gate g over time
      </text>
      <line x1={gx0} y1={220} x2={gx1} y2={220} stroke={R.line} />
      <path d={gatePath} fill="none" stroke={R.signal} strokeWidth={2.4} />
      <line x1={gx0} y1={220 - 100 * 0.5} x2={gx1} y2={220 - 100 * 0.5} stroke={R.error} strokeDasharray="3 3" />

      <text x={448} y={266} fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.ink}>
        Error of the foot placement
      </text>
      <line x1={gx0} y1={398} x2={gx1} y2={398} stroke={R.line} />
      <path d={errPath} fill="none" stroke={fusion === "belief" ? R.goal : R.error} strokeWidth={2.4} />
      <text x={448} y={412} fontFamily={MONO} fontSize={11} fill={R.world}>
        {fusion === "belief" ? "Small errors, the robot keeps climbing." : "False obstacles make it trip."}
      </text>
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 4.5.5 · Remembering the moment of the push
// ---------------------------------------------------------------------------
type Event5 = "payload" | "slope" | "slip";
type Block5 = "gtrxl" | "postln";

export function Rrl45_5() {
  const [event, setEvent] = useState<Event5>("payload");
  const [block, setBlock] = useState<Block5>("gtrxl");
  const [queryStep, setQueryStep] = useState(12);

  const K = 16;
  const shockIdx = event === "payload" ? 5 : event === "slope" ? 6 : 8;

  const sim = useMemo(() => {
    const rng = mulberry32(4505 + shockIdx * 13);
    // 16x16 causal self-attention weights
    const attn: number[][] = [];
    for (let q = 0; q < K; q++) {
      const row: number[] = Array(K).fill(0);
      const logits: number[] = [];
      for (let k = 0; k <= q; k++) {
        // Tokens attend strongly to recent token and strongly spike on the dynamics-change impulse token!
        const recency = -0.22 * (q - k);
        const impulseBoost = q >= shockIdx && k === shockIdx ? 2.6 : q >= shockIdx && k === shockIdx + 1 ? 1.15 : 0;
        logits.push(recency + impulseBoost + (rng() - 0.5) * 0.15);
      }
      const m = Math.max(...logits);
      const exps = logits.map((v) => Math.exp(v - m));
      const sum = exps.reduce((a, b) => a + b, 0);
      for (let k = 0; k <= q; k++) row[k] = exps[k] / sum;
      attn.push(row);
    }

    // In-context adaptation tracking error across tokens 0..15
    const errAdapt: number[] = [];
    const errStatic: number[] = [];
    for (let k = 0; k < K; k++) {
      if (k < shockIdx) {
        errAdapt.push(0.08 + sampleNormal(rng) * 0.01);
        errStatic.push(0.08 + sampleNormal(rng) * 0.01);
      } else {
        const dt = k - shockIdx;
        errAdapt.push(clamp(0.08 + 0.72 * Math.exp(-0.58 * dt), 0.06, 0.9));
        errStatic.push(clamp(0.76 + sampleNormal(rng) * 0.04, 0.55, 0.95));
      }
    }

    // Online RL gradient stability: GTrXL Pre-LN+GRU vs Post-LN Vanilla
    const trainCurves = Array.from({ length: 24 }, (_, i) => {
      const u = i / 23;
      const gtrxl = clamp(1.1 + 0.12 * Math.sin(u * 6) + sampleNormal(rng) * 0.04, 0.7, 1.5);
      const postln = clamp(1.2 + (u > 0.25 ? 2.4 * Math.abs(Math.sin(i * 1.4)) + u * 1.8 : 0.3), 0.8, 5.2);
      return { u, gtrxl, postln };
    });

    return { attn, errAdapt, errStatic, trainCurves };
  }, [shockIdx]);

  const cell = 16.5; // 16 * 16.5 = 264 px
  const matX0 = 36;
  const matY0 = 108;

  const adaptPath = sim.errAdapt
    .map((e, i) => `${i === 0 ? "M" : "L"}${lerp(386, 680, i / 15).toFixed(1)},${lerp(222, 120, e).toFixed(1)}`)
    .join(" ");
  const staticPath = sim.errStatic
    .map((e, i) => `${i === 0 ? "M" : "L"}${lerp(386, 680, i / 15).toFixed(1)},${lerp(222, 120, e).toFixed(1)}`)
    .join(" ");

  const gtrxlPath = sim.trainCurves
    .map((c, i) => `${i === 0 ? "M" : "L"}${lerp(386, 680, c.u).toFixed(1)},${lerp(402, 290, c.gtrxl / 5.4).toFixed(1)}`)
    .join(" ");
  const postlnPath = sim.trainCurves
    .map((c, i) => `${i === 0 ? "M" : "L"}${lerp(386, 680, c.u).toFixed(1)},${lerp(402, 290, c.postln / 5.4).toFixed(1)}`)
    .join(" ");

  const shockAttnWeight = sim.attn[queryStep][shockIdx] ?? 0;

  return (
    <Stage
      title="Fig 4.5.5 · Remembering the moment of the push"
      ariaLabel="A grid that shows which past moments a transformer pays attention to after a push"
      controls={
        <>
          <Tabs
            options={[
              { id: "payload" as Event5, label: "4 kg load" },
              { id: "slope" as Event5, label: "12° ramp" },
              { id: "slip" as Event5, label: "Patch of ice" },
            ]}
            value={event}
            onChange={setEvent}
          />
          <Tabs
            options={[
              { id: "gtrxl" as Block5, label: "Gated network" },
              { id: "postln" as Block5, label: "Standard network" },
            ]}
            value={block}
            onChange={setBlock}
          />
          <Slider label="Present step q" min={4} max={15} step={1} value={queryStep} onChange={setQueryStep} />
        </>
      }
    >
      <Readout
        x={24}
        y={26}
        rows={[
          { label: "disturbance at", value: `step ${shockIdx}`, color: R.plan },
          { label: "attention to it", value: `${(shockAttnWeight * 100).toFixed(1)}%`, color: R.signal },
          { label: "gradient size", value: block === "gtrxl" ? "1.12" : "4.38", color: block === "gtrxl" ? R.goal : R.error },
        ]}
      />
      <Legend
        x={500}
        y={24}
        items={[
          { color: R.signal, label: "attention" },
          { color: R.plan, label: "step of the disturbance" },
          { color: R.error, label: "future, or no adaptation" },
        ]}
      />

      {/* Left Panel: 16x16 Causal Self-Attention Heatmap */}
      <rect x={22} y={84} width={324} height={336} rx={2} fill={R.card} stroke={R.line} />
      <text x={36} y={100} fontFamily={MONO} fontSize={11.5} fontWeight={600} fill={R.ink}>
        Which past step does each step look at?
      </text>

      {sim.attn.map((row, q) =>
        row.map((w, k) => {
          const masked = k > q;
          const isQueryRow = q === queryStep;
          const fill = masked
            ? "rgba(168, 50, 74, 0.08)"
            : k === shockIdx && q >= shockIdx
              ? `rgba(184, 130, 31, ${clamp(0.18 + w * 1.4, 0, 0.95).toFixed(2)})`
              : `rgba(47, 98, 181, ${clamp(0.06 + w * 1.6, 0, 0.95).toFixed(2)})`;
          return (
            <rect
              key={`${q}-${k}`}
              x={matX0 + k * cell}
              y={matY0 + q * cell}
              width={cell - 0.8}
              height={cell - 0.8}
              fill={fill}
              stroke={isQueryRow ? R.ink : "none"}
              strokeWidth={isQueryRow ? 0.9 : 0}
            />
          );
        }),
      )}
      <text x={matX0 + shockIdx * cell + cell / 2} y={matY0 + K * cell + 14} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.ink}>
        step {shockIdx}
      </text>
      <text x={matX0} y={matY0 + K * cell + 30} fontFamily={MONO} fontSize={11} fill={R.world}>
        Outlined row: the present step, q = {queryStep}
      </text>

      {/* Right Top: Zero-Shot In-Context Adaptation Error */}
      <rect x={362} y={84} width={336} height={156} rx={2} fill={R.card} stroke={R.line} />
      <text x={378} y={104} fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.ink}>
        Speed error after the disturbance
      </text>
      <line x1={386} y1={222} x2={680} y2={222} stroke={R.line} />
      <line x1={lerp(386, 680, shockIdx / 15)} y1={116} x2={lerp(386, 680, shockIdx / 15)} y2={222} stroke={R.plan} strokeDasharray="3 2" />
      <path d={staticPath} fill="none" stroke={R.error} strokeWidth={1.8} strokeDasharray="4 3" />
      <path d={adaptPath} fill="none" stroke={R.signal} strokeWidth={2.5} />
      <circle cx={lerp(386, 680, queryStep / 15)} cy={lerp(222, 120, sim.errAdapt[queryStep])} r={4.5} fill={R.ink} />
      <text x={534} y={235} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.world}>
        Steps 0 to 15
      </text>

      {/* Right Bottom: GTrXL vs Post-LN Gradient Norm */}
      <rect x={362} y={252} width={336} height={168} rx={2} fill={R.card} stroke={R.line} />
      <text x={378} y={272} fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.ink}>
        Size of the gradients during training
      </text>
      <line x1={386} y1={402} x2={680} y2={402} stroke={R.line} />
      <path d={postlnPath} fill="none" stroke={R.error} strokeWidth={2} strokeDasharray={block === "postln" ? undefined : "4 3"} />
      <path d={gtrxlPath} fill="none" stroke={R.goal} strokeWidth={2.5} strokeDasharray={block === "gtrxl" ? undefined : "4 3"} />
      <text x={386} y={415} fontFamily={MONO} fontSize={11} fill={block === "gtrxl" ? R.goal : R.error}>
        {block === "gtrxl"
          ? "With gates the training stays calm."
          : "The standard network trains unsteadily."}
      </text>
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 4.5.6 · One network for different bodies
// ---------------------------------------------------------------------------
type MorphKind = "quad4" | "dmg3" | "hex6" | "biped";

const MORPH_SPECS: Record<
  MorphKind,
  { name: string; labels: string[]; coords: [number, number][]; damaged?: number }
> = {
  quad4: {
    name: "four legs",
    labels: ["FL", "FR", "RL", "RR"],
    coords: [
      [130, 148],
      [230, 148],
      [130, 266],
      [230, 266],
    ],
  },
  dmg3: {
    name: "one leg lost",
    labels: ["FL", "FR", "RL", "RR"],
    coords: [
      [130, 148],
      [230, 148],
      [130, 266],
      [230, 266],
    ],
    damaged: 3,
  },
  hex6: {
    name: "six legs",
    labels: ["FL", "FR", "ML", "MR", "RL", "RR"],
    coords: [
      [126, 134],
      [234, 134],
      [114, 206],
      [246, 206],
      [126, 278],
      [234, 278],
    ],
  },
  biped: {
    name: "two legs",
    labels: ["Torso", "L-Arm", "R-Arm", "L-Leg", "R-Leg"],
    coords: [
      [180, 146],
      [120, 180],
      [240, 180],
      [148, 268],
      [212, 268],
    ],
  },
};

const RATE_TARGETS = [
  { hz: 10000, label: "10 kHz, 0.1 ms" },
  { hz: 500, label: "500 Hz, 2 ms" },
  { hz: 100, label: "100 Hz, 10 ms" },
  { hz: 50, label: "50 Hz, 20 ms" },
];

export function Rrl45_6() {
  const [morph, setMorph] = useState<MorphKind>("dmg3");
  const [rateIdx, setRateIdx] = useState(3);
  const [withVision, setWithVision] = useState(false);

  const spec = MORPH_SPECS[morph];
  const J = spec.labels.length;
  const rate = RATE_TARGETS[rateIdx];

  const sim = useMemo(() => {
    const rng = mulberry32(4506 + J * 29 + (spec.damaged ?? -1) * 7);
    const mat: number[][] = [];
    for (let i = 0; i < J; i++) {
      const row: number[] = [];
      let sum = 0;
      for (let j = 0; j < J; j++) {
        if (spec.damaged === i || spec.damaged === j) {
          row.push(0.01);
          sum += 0.01;
          continue;
        }
        const dx = spec.coords[i][0] - spec.coords[j][0];
        const dy = spec.coords[i][1] - spec.coords[j][1];
        const dist = Math.hypot(dx, dy);
        // Contralateral / diagonal gait coupling plus self-attention
        const w = i === j ? 1.4 : Math.exp(-dist / 165) * (0.85 + rng() * 0.25) + (spec.damaged !== undefined && i === 1 && j === 2 ? 0.95 : 0);
        row.push(w);
        sum += w;
      }
      mat.push(row.map((v) => v / sum));
    }

    // Architecture recommendation engine matching Table in Sec 6
    let recArch = "";
    let recLat = "";
    let recNote = "";
    if (rate.hz >= 5000) {
      recArch = "Small smooth network (MLP), 3 layers of 128";
      recLat = "Example: 0.04 ms per command.";
      recNote = "At this rate only a small network fits.";
    } else if (withVision && rate.hz >= 400) {
      recArch = "Shallow camera network with spatial softmax";
      recLat = "Example: 1.4 ms per command.";
      recNote = "It turns the picture into a few exact points.";
    } else if (rate.hz >= 400) {
      recArch = "Normalized network with shortcuts (SimBa)";
      recLat = "Example: 0.6 ms per command.";
      recNote = morph === "quad4" ? "A transformer would be too slow here." : "Too fast for a transformer: train one network per body.";
    } else if (withVision) {
      recArch = "Gated network for camera and body sensors";
      recLat = "Example: 3.8 ms per command.";
      recNote = "It can ignore a sensor that is wrong.";
    } else if (morph !== "quad4") {
      recArch = "Transformer with one token per limb";
      recLat = "Example: 5.2 ms per command.";
      recNote = "It works with any number of limbs.";
    } else {
      recArch = "Network with a memory of recent steps";
      recLat = "Example: 1.8 ms per command.";
      recNote = "It can feel friction and soft ground.";
    }

    return { mat, recArch, recLat, recNote };
  }, [J, spec.coords, spec.damaged, rate.hz, withVision, morph]);

  // Matrix geometry (top-right: 382..688, 92..324)
  const matSize = 186;
  const mCell = matSize / J;
  const mx0 = 436;
  const my0 = 122;

  return (
    <Stage
      title="Fig 4.5.6 · One network for different bodies"
      ariaLabel="One network that exchanges messages between the limbs of robots with two, three, four or six legs"
      controls={
        <>
          <Tabs
            options={[
              { id: "quad4" as MorphKind, label: "Four legs" },
              { id: "dmg3" as MorphKind, label: "One leg lost" },
              { id: "hex6" as MorphKind, label: "Six legs" },
              { id: "biped" as MorphKind, label: "Two legs" },
            ]}
            value={morph}
            onChange={setMorph}
          />
          <Slider
            label="Commands per second"
            min={0}
            max={3}
            step={1}
            value={rateIdx}
            onChange={setRateIdx}
            fmt={(v) => RATE_TARGETS[v].label}
          />
          <Btn onClick={() => setWithVision((v) => !v)} active={withVision}>
            {withVision ? "Camera: on" : "Camera: off"}
          </Btn>
        </>
      }
    >
      <Readout
        x={24}
        y={26}
        rows={[
          { label: "body", value: spec.name, color: R.signal },
          { label: "working limbs", value: `${spec.damaged !== undefined ? J - 1 : J} of ${J}`, color: spec.damaged !== undefined ? R.plan : R.goal },
          { label: "rate", value: rate.label, color: R.ink },
        ]}
      />
      <Legend
        x={506}
        y={24}
        items={[
          { color: R.signal, label: "working limb, attention" },
          { color: R.error, label: "lost limb" },
        ]}
      />

      {/* Left Panel: Kinematic Limb Graph */}
      <rect x={22} y={88} width={316} height={240} rx={2} fill={R.card} stroke={R.line} />
      <text x={36} y={108} fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.ink}>
        Limbs and how strongly they attend
      </text>
      {/* Chassis link */}
      <rect x={156} y={162} width={48} height={92} rx={2} fill="#fff" stroke={R.line} strokeWidth={2} />

      {/* Graph attention arcs */}
      {spec.coords.map((a, i) =>
        spec.coords.map((b, j) => {
          if (j <= i) return null;
          const w = (sim.mat[i][j] + sim.mat[j][i]) * 0.5;
          const dead = spec.damaged === i || spec.damaged === j;
          return (
            <line
              key={`edge-${i}-${j}`}
              x1={a[0]}
              y1={a[1]}
              x2={b[0]}
              y2={b[1]}
              stroke={dead ? R.error : R.signal}
              strokeWidth={dead ? 1 : 1.2 + w * 8}
              strokeDasharray={dead ? "3 3" : undefined}
              opacity={dead ? 0.35 : clamp(0.25 + w * 1.4, 0.25, 0.92)}
            />
          );
        }),
      )}

      {/* Limb token nodes */}
      {spec.coords.map(([x, y], i) => {
        const dead = spec.damaged === i;
        return (
          <g key={i}>
            <circle
              cx={x}
              cy={y}
              r={16}
              fill={dead ? R.fillRed : R.fillBlue}
              stroke={dead ? R.error : R.signal}
              strokeWidth={2.2}
            />
            <text x={x} y={y + 4} textAnchor="middle" fontFamily={MONO} fontSize={11} fontWeight={600} fill={dead ? R.error : R.ink}>
              {spec.labels[i]}
            </text>
          </g>
        );
      })}

      {/* Right Panel: J x J Self-Attention Matrix */}
      <rect x={354} y={88} width={344} height={240} rx={2} fill={R.card} stroke={R.line} />
      <text x={370} y={108} fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.ink}>
        The same attention as a table
      </text>
      {sim.mat.map((row, i) =>
        row.map((val, j) => {
          const dead = spec.damaged === i || spec.damaged === j;
          return (
            <rect
              key={`m-${i}-${j}`}
              x={mx0 + j * mCell}
              y={my0 + i * mCell}
              width={mCell - 1.5}
              height={mCell - 1.5}
              rx={2}
              fill={dead ? "rgba(168, 50, 74, 0.16)" : `rgba(47, 98, 181, ${clamp(0.1 + val * 1.35, 0.1, 0.95).toFixed(2)})`}
            />
          );
        }),
      )}
      {spec.labels.map((lbl, i) => (
        <g key={`lbl-${i}`}>
          <text x={mx0 - 8} y={my0 + i * mCell + mCell / 2 + 4} textAnchor="end" fontFamily={MONO} fontSize={11} fill={spec.damaged === i ? R.error : R.world}>
            {lbl}
          </text>
          <text x={mx0 + i * mCell + mCell / 2} y={my0 + matSize + 13} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={spec.damaged === i ? R.error : R.world}>
            {lbl}
          </text>
        </g>
      ))}

      {/* Bottom Panel: Architecture Recommendation Card */}
      <rect x={22} y={338} width={676} height={84} rx={2} fill={R.card} stroke={R.line} />
      <text x={38} y={360} fontFamily={MONO} fontSize={12} fill={R.world}>
        Suggested network for {rate.label}, {withVision ? "with camera" : "without camera"}, {spec.name}:
      </text>
      <text x={38} y={384} fontFamily={MONO} fontSize={14} fontWeight={700} fill={R.signal}>
        {sim.recArch}
      </text>
      <text x={38} y={406} fontFamily={MONO} fontSize={11.5} fill={R.goal}>
        {sim.recLat} {sim.recNote}
      </text>
      
    </Stage>
  );
}
