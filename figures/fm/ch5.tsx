"use client";

import { useReducer, useState } from "react";
import {
  R,
  MONO,
  Btn,
  Slider,
  Tabs,
  Stage,
  Transport,
  Readout,
  Legend,
  svgArrow,
  useRafLoop,
  usePrefersReducedMotion,
  useStageVisibility,
  approach,
  clamp,
  lerp,
  mulberry32,
} from "../kit";

// ===========================================================================
// Foundation Models for Robots, Chapter 5 · Vision-Language-Action Architectures
// Six figures of 720×440 units: Fm5_1 .. Fm5_6
// ===========================================================================

// ---------------------------------------------------------------------------
// Fig 5.1 · One number at a time, or the whole chunk at once
// ---------------------------------------------------------------------------

function solve2LinkIK(
  tx: number,
  ty: number,
  bx: number,
  by: number,
  l1: number,
  l2: number,
): { ex: number; ey: number; wx: number; wy: number } {
  const dx = tx - bx;
  const dy = ty - by;
  const distRaw = Math.hypot(dx, dy);
  const dist = clamp(distRaw, Math.abs(l1 - l2) + 4, l1 + l2 - 2);
  const scale = distRaw > 1e-4 ? dist / distRaw : 1;
  const wx = bx + dx * scale;
  const wy = by + dy * scale;
  const cosQ2 = clamp((dist * dist - l1 * l1 - l2 * l2) / (2 * l1 * l2), -1, 1);
  const q2 = Math.acos(cosQ2);
  const baseAng = Math.atan2(wy - by, wx - bx);
  const phi = Math.atan2(l2 * Math.sin(q2), l1 + l2 * Math.cos(q2));
  const q1 = baseAng - phi;
  return {
    ex: bx + l1 * Math.cos(q1),
    ey: by + l1 * Math.sin(q1),
    wx,
    wy,
  };
}

function fig8Target(tSec: number, speed: number): [number, number] {
  const w = tSec * speed * 1.45;
  const cx = 532;
  const cy = 228;
  return [cx + 88 * Math.sin(w), cy + 52 * Math.sin(2 * w)];
}

export function Fm5_1() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [horizon, setHorizon] = useState<4 | 8 | 16>(8);
  const [quant, setQuant] = useState<"bf16" | "fp8">("bf16");
  const [speed, setSpeed] = useState(1.2);
  const [viewArms, setViewArms] = useState<"both" | "ar" | "oft">("both");
  const [playing, toggle] = useReducer((p) => !p, true);

  const totalTokens = horizon * 7;
  const prefillMs = quant === "bf16" ? 18 : 13;
  const perTokMs = quant === "bf16" ? 6.0 : 4.2;
  const arTotalMs = Math.round(prefillMs + Math.max(0, totalTokens - 1) * perTokMs);
  const oftMs = Math.round((quant === "bf16" ? 22 : 16) + (horizon === 16 ? 4 : 0));

  const [sim, setSim] = useState({
    tSec: 0,
    arClockMs: 0,
    arHeld: fig8Target(0, 1.2) as [number, number],
    arTargetNext: fig8Target(0.3, 1.2) as [number, number],
    arTrail: [] as [number, number][],
    oftTrail: [] as [number, number][],
  });

  useRafLoop(
    (dt) => {
      setSim((s) => {
        const nt = s.tSec + dt;
        const arPeriodSec = arTotalMs / 1000;
        const prevChunk = Math.floor(s.tSec / arPeriodSec);
        const curChunk = Math.floor(nt / arPeriodSec);
        let held = s.arHeld;
        let nextTgt = s.arTargetNext;
        let trail = s.arTrail;
        if (curChunk !== prevChunk) {
          // Quantize to 256-bin discrete grid (visible chord jump)
          const raw = fig8Target(nt, speed);
          const qx = Math.round(raw[0] / 3) * 3;
          const qy = Math.round(raw[1] / 3) * 3;
          held = s.arTargetNext;
          nextTgt = [qx, qy];
          trail = [...s.arTrail.slice(-26), held];
        }
        const frac = (nt % arPeriodSec) / arPeriodSec;
        const arCur: [number, number] = [
          lerp(held[0], nextTgt[0], Math.min(1, frac * 1.15)),
          lerp(held[1], nextTgt[1], Math.min(1, frac * 1.15)),
        ];
        void arCur;
        const oftPos = fig8Target(Math.max(0, nt - oftMs / 1000), speed);
        const oftTrail = [...s.oftTrail.slice(-42), oftPos];
        return {
          tSec: nt,
          arClockMs: (nt * 1000) % (arTotalMs + 60),
          arHeld: held,
          arTargetNext: nextTgt,
          arTrail: trail,
          oftTrail,
        };
      });
    },
    { playing: playing && inView },
  );

  const curTSec = reduced ? 1.4 : sim.tSec;
  const arPeriodSec = arTotalMs / 1000;
  const arFrac = reduced ? 0.55 : (curTSec % arPeriodSec) / arPeriodSec;
  const arCurPt: [number, number] = reduced
    ? [lerp(465, 595, 0.55), lerp(200, 260, 0.55)]
    : [lerp(sim.arHeld[0], sim.arTargetNext[0], arFrac), lerp(sim.arHeld[1], sim.arTargetNext[1], arFrac)];
  const truePt = fig8Target(curTSec, speed);
  const oftCurPt = fig8Target(Math.max(0, curTSec - oftMs / 1000), speed);

  const arErrMm = Math.round(Math.hypot(truePt[0] - arCurPt[0], truePt[1] - arCurPt[1]) * 1.6);
  const oftErrMm = Math.round(Math.hypot(truePt[0] - oftCurPt[0], truePt[1] - oftCurPt[1]) * 1.6);

  const arDone = reduced
    ? totalTokens
    : clamp(Math.floor(((sim.arClockMs - prefillMs) / perTokMs) + 1), 0, totalTokens);
  const oftDone = reduced ? totalTokens : sim.arClockMs >= oftMs ? totalTokens : Math.floor((sim.arClockMs / oftMs) * totalTokens);

  const arHz = (1000 / arTotalMs).toFixed(1);
  const oftHz = (1000 / oftMs).toFixed(1);
  const speedup = (arTotalMs / oftMs).toFixed(1);
  const kvGb = quant === "bf16" ? (1.8 + horizon * 0.04).toFixed(2) : (1.1 + horizon * 0.025).toFixed(2);

  // 2-link arm IK base
  const baseX = 532;
  const baseY = 368;
  const arIK = solve2LinkIK(arCurPt[0], arCurPt[1], baseX, baseY, 108, 98);
  const oftIK = solve2LinkIK(oftCurPt[0], oftCurPt[1], baseX, baseY, 108, 98);

  // Figure-8 reference path
  const refPath = Array.from({ length: 65 }, (_, i) => {
    const t = (i / 64) * ((Math.PI * 2) / (speed * 1.45));
    const [x, y] = fig8Target(t, speed);
    return `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(" ") + " Z";

  const arPoly =
    sim.arTrail.length > 1
      ? sim.arTrail.map((p, i) => `${i === 0 ? "M" : "L"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ") +
        ` L${arCurPt[0].toFixed(1)},${arCurPt[1].toFixed(1)}`
      : "";

  const cols = horizon === 16 ? 16 : 14;
  const rows = Math.ceil(totalTokens / cols);
  const cellW = Math.floor(280 / cols);
  const cellH = rows > 4 ? 10 : 14;

  return (
    <Stage
      innerRef={ref}
      title="Fig 5.1 · One number at a time, or the whole chunk at once"
      ariaLabel={`One number at a time takes ${arTotalMs} ms with ${arErrMm} mm error; all at once takes ${oftMs} ms with ${oftErrMm} mm error.`}
      controls={
        <>
          <Transport
            playing={playing}
            onPlay={toggle}
            onStep={() => setSim((s) => ({ ...s, tSec: s.tSec + 0.06, arClockMs: (s.arClockMs + 60) % (arTotalMs + 60) }))}
            onReset={() =>
              setSim({
                tSec: 0,
                arClockMs: 0,
                arHeld: fig8Target(0, speed),
                arTargetNext: fig8Target(0.25, speed),
                arTrail: [],
                oftTrail: [],
              })
            }
            stepLabel="60 ms"
          />
          <Tabs
            options={[
              { id: "4", label: "4 steps" },
              { id: "8", label: "8 steps" },
              { id: "16", label: "16 steps" },
            ]}
            value={String(horizon)}
            onChange={(v) => setHorizon(Number(v) as 4 | 8 | 16)}
          />
          <Tabs
            options={[
              { id: "bf16", label: "16-bit" },
              { id: "fp8", label: "8-bit" },
            ]}
            value={quant}
            onChange={setQuant}
          />
          <Tabs
            options={[
              { id: "both", label: "Both arms" },
              { id: "ar", label: "One at a time" },
              { id: "oft", label: "All at once" },
            ]}
            value={viewArms}
            onChange={setViewArms}
          />
          <Slider label="target speed" min={0.6} max={2.0} step={0.2} value={speed} onChange={setSpeed} fmt={(v) => `${v.toFixed(1)}×`} />
        </>
      }
    >
      <Readout
        x={24}
        y={32}
        rows={[
          { label: "time per chunk", value: `${arTotalMs} ms or ${oftMs} ms`, color: R.signal },
          { label: "tracking error", value: `${arErrMm} mm or ${oftErrMm} mm`, color: arErrMm > 20 ? R.error : R.goal },
          { label: "faster by", value: `${speedup}×`, color: R.plan },
        ]}
      />
      <Legend
        x={488}
        y={30}
        items={[
          { color: R.error, label: "one number at a time" },
          { color: R.goal, label: "all at once (OFT)" },
          { color: R.plan, label: "path to follow", dash: true },
        ]}
      />

      {/* Left Column: GPU Scheduler */}
      <rect x={34} y={104} width={324} height={138} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.5} />
      <text x={48} y={124} fontFamily={MONO} fontSize={12.5} fontWeight={600} fill={R.error}>
        One at a time: {arDone} of {totalTokens}, {arTotalMs} ms
      </text>
      <text x={48} y={142} fontFamily={MONO} fontSize={12} fill={R.world}>
        {prefillMs} ms to read, then {totalTokens - 1} × {perTokMs.toFixed(1)} ms
      </text>
      {Array.from({ length: totalTokens }, (_, i) => {
        const c = i % cols;
        const r = Math.floor(i / cols);
        const tx = 48 + c * (cellW + 1);
        const ty = 152 + r * (cellH + 2);
        const done = i < arDone;
        const act = i === arDone && arDone < totalTokens;
        return (
          <rect
            key={i}
            x={tx}
            y={ty}
            width={Math.max(4, cellW - 2)}
            height={cellH - 1}
            rx={2}
            fill={act ? R.signal : done ? R.error : "none"}
            fillOpacity={act ? 0.95 : done ? 0.78 : 1}
            stroke={act ? R.signal : done ? R.error : R.line}
            strokeWidth={1}
          />
        );
      })}
      <rect x={48} y={222} width={296} height={10} rx={2} fill="none" stroke={R.line} />
      <rect x={48} y={222} width={296 * clamp(sim.arClockMs / arTotalMs, 0, 1)} height={10} rx={2} fill={R.error} />

      {/* Bottom Left: OFT Parallel Scheduler */}
      <rect x={34} y={252} width={324} height={138} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.5} />
      <text x={48} y={272} fontFamily={MONO} fontSize={12.5} fontWeight={600} fill={R.goal}>
        All at once: {oftDone} of {totalTokens}, {oftMs} ms
      </text>
      <text x={48} y={290} fontFamily={MONO} fontSize={12} fill={R.world}>
        one pass fills every slot
      </text>
      {Array.from({ length: totalTokens }, (_, i) => {
        const c = i % cols;
        const r = Math.floor(i / cols);
        const tx = 48 + c * (cellW + 1);
        const ty = 300 + r * (cellH + 2);
        const done = i < oftDone;
        return (
          <rect
            key={i}
            x={tx}
            y={ty}
            width={Math.max(4, cellW - 2)}
            height={cellH - 1}
            rx={2}
            fill={done ? R.goal : "none"}
            fillOpacity={done ? 0.8 : 1}
            stroke={done ? R.goal : R.line}
            strokeWidth={1}
          />
        );
      })}
      <rect x={48} y={370} width={296} height={10} rx={2} fill="none" stroke={R.line} />
      <rect x={48} y={370} width={296 * clamp(oftMs / arTotalMs, 0.04, 1)} height={10} rx={2} fill={R.goal} />

      {/* Right Column: Live 2-Link Figure-8 Tracking Arena */}
      <rect x={374} y={104} width={312} height={286} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.5} />
      <text x={390} y={124} fontFamily={MONO} fontSize={12.5} fontWeight={600} fill={R.ink}>
        The arm follows a figure of eight
      </text>
      <text x={390} y={142} fontFamily={MONO} fontSize={12} fill={R.world}>
        {arErrMm > 20 ? "the slow arm cuts the corners" : "the slow arm lags a little"}
      </text>

      {/* Reference Lissajous curve */}
      <path d={refPath} fill="none" stroke={R.plan} strokeWidth={1.8} strokeDasharray="5 4" opacity={0.75} />

      {/* AR Polygon Chord Trail */}
      {viewArms !== "oft" && arPoly && (
        <path d={arPoly} fill="none" stroke={R.error} strokeWidth={2} opacity={0.65} />
      )}

      {/* AR Arm */}
      {viewArms !== "oft" && (
        <g opacity={0.85}>
          <line x1={baseX} y1={baseY} x2={arIK.ex} y2={arIK.ey} stroke={R.error} strokeWidth={5} strokeLinecap="round" />
          <line x1={arIK.ex} y1={arIK.ey} x2={arIK.wx} y2={arIK.wy} stroke={R.error} strokeWidth={4} strokeLinecap="round" />
          <circle cx={arIK.ex} cy={arIK.ey} r={4} fill={R.card} stroke={R.error} strokeWidth={2} />
          <circle cx={arIK.wx} cy={arIK.wy} r={5.5} fill={R.error} />
          <line x1={arIK.wx} y1={arIK.wy} x2={truePt[0]} y2={truePt[1]} stroke={R.error} strokeWidth={1.5} strokeDasharray="3 2" />
        </g>
      )}

      {/* OFT Arm */}
      {viewArms !== "ar" && (
        <g>
          <line x1={baseX} y1={baseY} x2={oftIK.ex} y2={oftIK.ey} stroke={R.goal} strokeWidth={5.5} strokeLinecap="round" />
          <line x1={oftIK.ex} y1={oftIK.ey} x2={oftIK.wx} y2={oftIK.wy} stroke={R.goal} strokeWidth={4.5} strokeLinecap="round" />
          <circle cx={oftIK.ex} cy={oftIK.ey} r={4} fill={R.card} stroke={R.goal} strokeWidth={2} />
          <circle cx={oftIK.wx} cy={oftIK.wy} r={5.5} fill={R.goal} />
        </g>
      )}

      {/* Base pivot & Moving target */}
      <rect x={baseX - 18} y={baseY - 4} width={36} height={12} rx={2} fill={R.world} />
      <circle cx={truePt[0]} cy={truePt[1]} r={7} fill="none" stroke={R.plan} strokeWidth={2.5} />
      <circle cx={truePt[0]} cy={truePt[1]} r={2.5} fill={R.plan} />

      <text x={360} y={424} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.world}>
        While the slow method is still computing, the arm works with an old plan and falls behind.
      </text>
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 5.2 · Learning to move without forgetting what is known
// ---------------------------------------------------------------------------

type KiMode = "naive" | "frozen" | "ki";

type KiSimState = {
  step: number;
  vqa: number;
  mse: number;
  wAlign: number; // cosine similarity with pretrained web features
  history: { step: number; vqa: number; mse: number }[];
  seed: number;
};

function makeInitialKi(mode: KiMode): KiSimState {
  void mode;
  return {
    step: 0,
    vqa: 96,
    mse: 0.85,
    wAlign: 1.0,
    history: [{ step: 0, vqa: 96, mse: 0.85 }],
    seed: 101,
  };
}

function stepKiSgd(s: KiSimState, mode: KiMode, tauNoise: number): KiSimState {
  if (s.step >= 120) return s;
  const rng = mulberry32(s.seed + s.step * 7919);
  const flowNoise = (rng() - 0.5) * 2.0 * tauNoise;
  const nextStep = s.step + 1;

  // Actual mini-batch gradient dynamics on toy 2-layer representation
  let nextAlign = s.wAlign;
  let nextMse = s.mse;
  if (mode === "naive") {
    // Noisy flow grad dL_CFM/dW_vlm perturbs semantic subspace proportional to tauNoise
    nextAlign = clamp(s.wAlign - 0.0042 * tauNoise + flowNoise * 0.003, 0.42, 1.0);
    nextMse = clamp(s.mse * 0.965 + 0.02 + Math.abs(flowNoise) * 0.015, 0.09, 1.0);
  } else if (mode === "frozen") {
    // W_vlm completely frozen: alignment preserved, but camera domain gap keeps MSE high
    nextAlign = 0.995;
    nextMse = clamp(s.mse * 0.97 + 0.012, 0.28, 1.0);
  } else {
    // Knowledge Insulation: sg blocks flow noise; FAST discrete grad adapts W_vlm cleanly
    nextAlign = clamp(lerp(s.wAlign, 0.955, 0.04) + (rng() - 0.5) * 0.002, 0.92, 1.0);
    nextMse = clamp(s.mse * 0.955 + 0.002, 0.055, 1.0);
  }

  const nextVqa = Math.round(clamp(32 + 64 * nextAlign, 35, 98));
  const nextHist =
    nextStep % 2 === 0 || nextStep === 120
      ? [...s.history.slice(-60), { step: nextStep, vqa: nextVqa, mse: nextMse }]
      : s.history;

  return {
    step: nextStep,
    vqa: nextVqa,
    mse: nextMse,
    wAlign: nextAlign,
    history: nextHist,
    seed: s.seed,
  };
}

export function Fm5_2() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [mode, setMode] = useState<KiMode>("ki");
  const [tauNoise, setTauNoise] = useState(1.0);
  const [playing, toggle] = useReducer((p) => !p, true);
  const [sim, setSim] = useState<KiSimState>(() => makeInitialKi("ki"));

  useRafLoop(
    () => {
      setSim((s) => stepKiSgd(s, mode, tauNoise));
    },
    { playing: playing && inView && sim.step < 120 },
  );

  const changeMode = (m: KiMode) => {
    setMode(m);
    setSim(makeInitialKi(m));
  };

  // Static reduced-motion trajectory preview
  const displaySim = reduced
    ? (() => {
        let cur = makeInitialKi(mode);
        for (let i = 0; i < 100; i++) cur = stepKiSgd(cur, mode, tauNoise);
        return cur;
      })()
    : sim;

  const pulse = reduced ? 0.5 : (displaySim.step % 20) / 20;
  const gxFlow = lerp(400, 316, pulse);
  const gxVlm = lerp(246, 134, pulse);

  // Trajectory plot bounds: x: 430..666, y: 158..368
  const px = (st: number) => 430 + (st / 120) * 234;
  const pyVqa = (v: number) => 360 - ((v - 30) / 70) * 185;
  const pyMse = (m: number) => 360 - clamp(m, 0, 1) * 185;

  const vqaPath = displaySim.history
    .map((h, i) => `${i === 0 ? "M" : "L"}${px(h.step).toFixed(1)},${pyVqa(h.vqa).toFixed(1)}`)
    .join(" ");
  const msePath = displaySim.history
    .map((h, i) => `${i === 0 ? "M" : "L"}${px(h.step).toFixed(1)},${pyMse(h.mse).toFixed(1)}`)
    .join(" ");

  return (
    <Stage
      innerRef={ref}
      title="Fig 5.2 · Learning to move without forgetting what is known"
      ariaLabel={`Training step ${displaySim.step} of 120: image questions ${displaySim.vqa}% right, action error ${displaySim.mse.toFixed(2)}.`}
      controls={
        <>
          <Transport
            playing={playing}
            onPlay={toggle}
            onStep={() => setSim((s) => stepKiSgd(s, mode, tauNoise))}
            onReset={() => setSim(makeInitialKi(mode))}
            stepLabel="5 steps"
          />
          <Tabs
            options={[
              { id: "naive", label: "Train everything" },
              { id: "frozen", label: "Freeze the large model" },
              { id: "ki", label: "Knowledge insulation" },
            ]}
            value={mode}
            onChange={changeMode}
          />
          <Slider label="noise σ" min={0.4} max={1.8} step={0.2} value={tauNoise} onChange={setTauNoise} fmt={(v) => v.toFixed(1)} />
        </>
      }
    >
      <Readout
        x={24}
        y={32}
        rows={[
          { label: "training step", value: `${displaySim.step} of 120`, color: R.signal },
          { label: "image questions", value: `${displaySim.vqa}% right`, color: displaySim.vqa > 80 ? R.goal : R.error },
          { label: "action error", value: `${displaySim.mse.toFixed(3)}`, color: displaySim.mse < 0.15 ? R.goal : R.plan },
        ]}
      />
      <Legend
        x={490}
        y={30}
        items={[
          { color: R.goal, label: "image questions right" },
          { color: R.plan, label: "action error", dash: true },
          { color: R.error, label: "noisy training signal" },
        ]}
      />

      {/* Left: Live Network Gradient Graph */}
      <rect x={34} y={104} width={366} height={286} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.5} />
      <text x={50} y={126} fontFamily={MONO} fontSize={12.5} fontWeight={600} fill={R.ink}>
        Where the training signals go
      </text>

      {/* Obs */}
      <rect x={46} y={214} width={54} height={54} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.5} />
      <text x={73} y={240} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.ink}>
        image
      </text>
      <text x={73} y={258} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.world}>
        + words
      </text>

      {/* VLM Trunk */}
      <rect
        x={118}
        y={192}
        width={110}
        height={98}
        rx={2}
        fill={mode === "naive" ? R.fillRed : mode === "ki" ? R.fillBlue : R.card}
        fillOpacity={0.45}
        stroke={mode === "naive" ? R.error : mode === "ki" ? R.signal : R.world}
        strokeWidth={2}
      />
      <text x={173} y={220} textAnchor="middle" fontFamily={MONO} fontSize={12.5} fontWeight={600} fill={R.ink}>
        Large model
      </text>
      <text x={173} y={240} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.world}>
        {mode === "frozen" ? "not trained" : "is trained"}
      </text>
      <text x={173} y={266} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={600} fill={displaySim.vqa > 80 ? R.goal : R.error}>
        {displaySim.vqa}% right
      </text>

      {/* FAST head */}
      <rect
        x={248}
        y={138}
        width={136}
        height={54}
        rx={2}
        fill={mode === "ki" ? R.fillBlue : R.card}
        fillOpacity={0.45}
        stroke={mode === "ki" ? R.signal : R.line}
        strokeWidth={1.6}
        opacity={mode === "ki" ? 1 : 0.45}
      />
      <text x={316} y={162} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.ink}>
        FAST tokens
      </text>
      <text x={316} y={180} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={mode === "ki" ? R.signal : R.world}>
        {mode === "ki" ? "clean signal" : "not used"}
      </text>

      {/* sg gate */}
      <rect
        x={248}
        y={252}
        width={42}
        height={38}
        rx={2}
        fill={mode === "naive" ? R.card : R.fillAmber}
        stroke={mode === "naive" ? R.line : R.plan}
        strokeWidth={2}
      />
      <text x={269} y={276} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={600} fill={mode === "naive" ? R.world : R.plan}>
        {mode === "naive" ? "open" : "stop"}
      </text>

      {/* Flow expert */}
      <rect x={304} y={236} width={84} height={68} rx={2} fill={R.fillGreen} fillOpacity={0.35} stroke={R.goal} strokeWidth={1.8} />
      <text x={346} y={265} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.ink}>
        Actions
      </text>
      <text x={346} y={284} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.goal}>
        flow
      </text>

      {svgArrow(100, 241, 116, 241, R.goal, 2.2, 6)}
      {svgArrow(228, 212, 248, 174, mode === "ki" ? R.goal : R.line, 2, 6)}
      {svgArrow(228, 266, 248, 271, R.goal, 2.2, 6)}
      {svgArrow(290, 271, 302, 271, R.goal, 2.2, 6)}

      {/* Backward flow / FAST signals */}
      {mode === "naive" && (
        <>
          <line x1={302} y1={288} x2={228} y2={288} stroke={R.error} strokeWidth={2.5} strokeDasharray="4 3" />
          <line x1={226} y1={288} x2={122} y2={288} stroke={R.error} strokeWidth={2.5} strokeDasharray="4 3" />
          <circle cx={clamp(gxFlow - 100, 124, 298)} cy={288} r={4.5} fill={R.error} />
          <text x={216} y={338} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.error}>
            noise reaches the large model: it forgets
          </text>
        </>
      )}
      {mode === "frozen" && (
        <text x={216} y={338} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.world}>
          large model frozen: it cannot adapt
        </text>
      )}
      {mode === "ki" && (
        <>
          <line x1={246} y1={165} x2={180} y2={190} stroke={R.signal} strokeWidth={2.4} />
          <circle cx={lerp(246, 180, clamp((246 - gxVlm) / 112, 0, 1))} cy={lerp(165, 190, clamp((246 - gxVlm) / 112, 0, 1))} r={4.5} fill={R.signal} />
          <text x={216} y={338} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.signal}>
            noise is stopped; FAST tokens train the model
          </text>
        </>
      )}
      <text x={216} y={366} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.world}>
        similarity to the original model: {displaySim.wAlign.toFixed(2)}
      </text>

      {/* Right: Live Dual-Curve Training Plot */}
      <rect x={412} y={104} width={274} height={286} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.5} />
      <text x={428} y={126} fontFamily={MONO} fontSize={12.5} fontWeight={600} fill={R.ink}>
        Progress over 120 training steps
      </text>
      <line x1={430} y1={360} x2={664} y2={360} stroke={R.line} strokeWidth={1.4} />
      <line x1={430} y1={175} x2={430} y2={360} stroke={R.line} strokeWidth={1.4} />
      <line x1={430} y1={pyVqa(80)} x2={664} y2={pyVqa(80)} stroke={R.line} strokeDasharray="3 3" />

      {vqaPath && <path d={vqaPath} fill="none" stroke={R.goal} strokeWidth={2.8} strokeLinecap="round" />}
      {msePath && <path d={msePath} fill="none" stroke={R.plan} strokeWidth={2.5} strokeDasharray="5 3" strokeLinecap="round" />}

      <text x={434} y={170} fontFamily={MONO} fontSize={12} fill={R.goal}>
        all right
      </text>
      <text x={662} y={378} textAnchor="end" fontFamily={MONO} fontSize={12} fill={R.world}>
        step {displaySim.step}
      </text>
      <text x={434} y={378} fontFamily={MONO} fontSize={12} fill={R.plan}>
        error {displaySim.mse.toFixed(2)}
      </text>

      <text x={360} y={424} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.world}>
        Only knowledge insulation keeps the answers right and also makes the action error small.
      </text>
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 5.3 · A slow thinker and a fast reflex keep the balance
// ---------------------------------------------------------------------------

type DualMode = "dual" | "single";

type PendSim = {
  t: number;
  theta: number; // rad from upright (0 = balanced)
  omega: number;
  armX: number; // normalized [-0.6, 0.6]
  targetX: number;
  s2GoalX: number;
  uTorque: number;
  pushTimer: number;
  pushDir: number;
  fallen: boolean;
  trace: { t: number; th: number; u: number }[];
};

const initPend = (): PendSim => ({
  t: 0,
  theta: 0.02,
  omega: 0,
  armX: 0.35,
  targetX: 0.35,
  s2GoalX: 0.35,
  uTorque: 0,
  pushTimer: 0,
  pushDir: 1,
  fallen: false,
  trace: [{ t: 0, th: 0.02, u: 0 }],
});

function stepPendPhysics(s: PendSim, dt: number, mode: DualMode, pushMag: number): PendSim {
  if (s.fallen) return s;
  const subSteps = 4;
  const h = dt / subSteps;
  let { t, theta, omega, armX, s2GoalX, uTorque, pushTimer } = s;
  const gOverL = 12.5;
  const damp = 0.65;

  for (let k = 0; k < subSteps; k++) {
    const prevS2 = Math.floor(t * 10);
    t += h;
    const curS2 = Math.floor(t * 10);
    const s2Tick = curS2 !== prevS2;
    if (s2Tick) s2GoalX = s.targetX;

    if (mode === "dual") {
      // 120 Hz System 1 reflex PD + S2 reach target
      uTorque = clamp(-34 * theta - 7.5 * omega, -24, 24);
      armX = approach(armX, lerp(s2GoalX, s.targetX, 0.8), 0.28, h);
    } else {
      // 10 Hz single-rate ZOH: only updates torque at S2 ticks!
      if (s2Tick) {
        uTorque = clamp(-26 * theta - 5.2 * omega, -24, 24);
      }
      armX = approach(armX, s2GoalX, 0.05, h);
    }

    const fExt = pushTimer > 0 ? s.pushDir * pushMag : 0;
    pushTimer = Math.max(0, pushTimer - h);
    const alpha = gOverL * Math.sin(theta) + uTorque - damp * omega + fExt;
    omega += alpha * h;
    theta += omega * h;
  }

  const fallen = Math.abs(theta) > 0.62; // > ~35.5 deg topple!
  const trace = [...s.trace.slice(-78), { t, th: clamp(theta, -0.65, 0.65), u: uTorque }];
  return { ...s, t, theta, omega, armX, s2GoalX, uTorque, pushTimer, fallen, trace };
}

export function Fm5_3() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [mode, setMode] = useState<DualMode>("dual");
  const [pushMag, setPushMag] = useState(11.5);
  const [playing, toggle] = useReducer((p) => !p, true);
  const [sim, setSim] = useState<PendSim>(initPend);

  useRafLoop(
    (dt) => {
      setSim((s) => stepPendPhysics(s, dt, mode, pushMag));
    },
    { playing: playing && inView },
  );

  const pushTorso = (dir: number) => {
    setSim((s) => ({
      ...(s.fallen ? initPend() : s),
      pushTimer: 0.16,
      pushDir: dir,
    }));
  };

  const shiftTarget = () => {
    setSim((s) => ({ ...s, targetX: s.targetX > 0 ? -0.45 : 0.45 }));
  };

  const dSim = reduced ? { ...initPend(), theta: mode === "dual" ? 0.04 : 0.48, fallen: mode === "single" } : sim;
  const deg = ((dSim.theta * 180) / Math.PI).toFixed(1);

  // Humanoid drawing anchored at hip/ankle (195, 344)
  const ankX = 195;
  const ankY = 342;
  const torsoLen = 104;
  const hipX = ankX + 26 * Math.sin(dSim.theta * 0.5);
  const hipY = ankY - 56 * Math.cos(dSim.theta * 0.5);
  const shX = hipX + torsoLen * Math.sin(dSim.theta);
  const shY = hipY - torsoLen * Math.cos(dSim.theta);
  const handX = shX + 54 + dSim.armX * 42;
  const handY = shY + 12;
  const cupX = ankX + 56 + dSim.targetX * 42;
  const cupY = 236;

  // Trace plot (right box: x 390..666, y 145..368)
  const tx0 = 398;
  const tw = 266;
  const tyMid = 248;
  const tMin = dSim.trace.length > 0 ? dSim.trace[0].t : 0;
  const tSpan = Math.max(2.0, (dSim.trace[dSim.trace.length - 1]?.t ?? 2) - tMin);
  const thPath = dSim.trace
    .map((p, i) => {
      const px = tx0 + ((p.t - tMin) / tSpan) * tw;
      const py = tyMid - (p.th / 0.65) * 86;
      return `${i === 0 ? "M" : "L"}${px.toFixed(1)},${py.toFixed(1)}`;
    })
    .join(" ");

  return (
    <Stage
      innerRef={ref}
      title="Fig 5.3 · A slow thinker and a fast reflex keep the balance"
      ariaLabel={`Humanoid tilted by ${deg} degrees (${dSim.fallen ? "fallen" : "standing"}).`}
      controls={
        <>
          <Transport
            playing={playing}
            onPlay={toggle}
            onStep={() => setSim((s) => stepPendPhysics(s, 0.03, mode, pushMag))}
            onReset={() => setSim(initPend())}
            stepLabel="30 ms"
          />
          <Btn onClick={() => pushTorso(1)}>Push to the right</Btn>
          <Btn onClick={() => pushTorso(-1)}>Push to the left</Btn>
          <Btn onClick={shiftTarget}>Move the cup</Btn>
          <Tabs
            options={[
              { id: "dual", label: "Slow and fast system" },
              { id: "single", label: "Slow system only" },
            ]}
            value={mode}
            onChange={(m) => {
              setMode(m);
              setSim(initPend());
            }}
          />
          <Slider label="push" min={6} max={16} step={1} value={pushMag} onChange={setPushMag} fmt={(v) => `${v} N·m`} />
        </>
      }
    >
      <Readout
        x={24}
        y={32}
        rows={[
          { label: "updates", value: mode === "dual" ? "10 and 120 per second" : "10 per second", color: mode === "dual" ? R.signal : R.error },
          { label: "tilt of the body", value: dSim.fallen ? `fallen (${deg}°)` : `${deg}°`, color: dSim.fallen ? R.error : Math.abs(dSim.theta) > 0.25 ? R.plan : R.goal },
          { label: "hip torque", value: `${dSim.uTorque.toFixed(1)} N·m`, color: R.ink },
        ]}
      />
      <Legend
        x={488}
        y={30}
        items={[
          { color: R.signal, label: "body and its tilt" },
          { color: R.plan, label: "cup, seen by the slow system" },
          { color: R.error, label: "falls beyond 35°", dash: true },
        ]}
      />

      {/* Left: 2D Physics Arena */}
      <rect x={34} y={104} width={332} height={286} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.5} />
      <text x={50} y={126} fontFamily={MONO} fontSize={12.5} fontWeight={600} fill={R.ink}>
        Robot reaching for a cup
      </text>
      <line x1={52} y1={ankY + 8} x2={348} y2={ankY + 8} stroke={R.line} strokeWidth={2.5} />

      {/* Upright reference & fall limits */}
      <line x1={ankX} y1={ankY} x2={ankX} y2={155} stroke={R.line} strokeDasharray="4 3" />
      <line x1={ankX} y1={ankY} x2={ankX + 120 * Math.sin(0.62)} y2={ankY - 120 * Math.cos(0.62)} stroke={R.error} strokeDasharray="3 3" opacity={0.45} />
      <line x1={ankX} y1={ankY} x2={ankX - 120 * Math.sin(0.62)} y2={ankY - 120 * Math.cos(0.62)} stroke={R.error} strokeDasharray="3 3" opacity={0.45} />

      {/* Target Cup on Pedestal */}
      <line x1={cupX} y1={cupY + 20} x2={cupX} y2={ankY + 8} stroke={R.line} strokeWidth={2} />
      <rect x={cupX - 12} y={cupY} width={24} height={20} rx={2} fill={R.fillAmber} stroke={R.plan} strokeWidth={2} />

      {/* Humanoid skeleton */}
      <line x1={ankX} y1={ankY + 4} x2={hipX} y2={hipY} stroke={dSim.fallen ? R.error : R.ink} strokeWidth={6} strokeLinecap="round" />
      <line x1={hipX} y1={hipY} x2={shX} y2={shY} stroke={dSim.fallen ? R.error : R.signal} strokeWidth={7} strokeLinecap="round" />
      <circle cx={shX + 6 * Math.sin(dSim.theta)} cy={shY - 18 * Math.cos(dSim.theta)} r={12} fill={R.card} stroke={dSim.fallen ? R.error : R.signal} strokeWidth={2.5} />
      {/* Reaching arm */}
      <polyline points={`${shX},${shY} ${(shX + handX) / 2},${(shY + handY) / 2 + 12} ${handX},${handY}`} fill="none" stroke={R.goal} strokeWidth={4.5} strokeLinecap="round" />
      <circle cx={handX} cy={handY} r={5} fill={R.goal} />

      {/* Push impulse arrow */}
      {dSim.pushTimer > 0 && (
        <g>
          {svgArrow(shX - dSim.pushDir * 56, shY, shX - dSim.pushDir * 12, shY, R.error, 3.5, 9)}
          <text x={shX - dSim.pushDir * 36} y={shY - 14} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.error}>
            push
          </text>
        </g>
      )}
      {dSim.fallen && (
        <text x={200} y={168} textAnchor="middle" fontFamily={MONO} fontSize={14} fontWeight={600} fill={R.error}>
          Fallen: the reaction came too late
        </text>
      )}

      {/* Right: Live θ(t) Trace */}
      <rect x={380} y={104} width={306} height={286} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.5} />
      <text x={396} y={126} fontFamily={MONO} fontSize={12.5} fontWeight={600} fill={R.ink}>
        Tilt over time
      </text>
      <line x1={tx0} y1={tyMid} x2={tx0 + tw} y2={tyMid} stroke={R.line} strokeWidth={1.2} />
      <line x1={tx0} y1={tyMid - 82} x2={tx0 + tw} y2={tyMid - 82} stroke={R.error} strokeDasharray="4 3" />
      <line x1={tx0} y1={tyMid + 82} x2={tx0 + tw} y2={tyMid + 82} stroke={R.error} strokeDasharray="4 3" />
      <text x={tx0 + tw} y={tyMid - 88} textAnchor="end" fontFamily={MONO} fontSize={12} fill={R.error}>
        limit +35°
      </text>
      <text x={tx0 + tw} y={tyMid + 100} textAnchor="end" fontFamily={MONO} fontSize={12} fill={R.error}>
        limit −35°
      </text>

      {thPath && <path d={thPath} fill="none" stroke={dSim.fallen ? R.error : R.signal} strokeWidth={2.8} />}

      {/* Tick rate comparison strip */}
      <text x={396} y={366} fontFamily={MONO} fontSize={12} fill={R.plan}>
        slow: every 100 ms
      </text>
      <text x={540} y={366} fontFamily={MONO} fontSize={12} fill={mode === "dual" ? R.signal : R.error}>
        fast: {mode === "dual" ? "every 8.3 ms" : "off"}
      </text>

      <text x={360} y={424} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.world}>
        Push the robot, once with both systems and once with the slow system only.
      </text>
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 5.4 · One model, three very different bodies
// ---------------------------------------------------------------------------

type RobotId = "franka" | "aloha" | "humanoid";

const CH_LABELS = [
  "arm 1 x", "arm 1 y", "arm 1 z", "roll 1", "pitch 1", "yaw 1", "grip 1",
  "arm 2 x", "arm 2 y", "arm 2 z", "roll 2", "pitch 2", "yaw 2", "grip 2",
  "L hip 1", "L hip 2", "L hip 3", "L knee", "L foot 1", "L foot 2",
  "R hip 1", "R hip 2", "R hip 3", "R knee", "R foot 1", "R foot 2",
  "waist 1", "waist 2", "waist 3", "spare 1", "spare 2", "spare 3",
];

const DEFAULT_MASKS: Record<RobotId, boolean[]> = {
  franka: Array.from({ length: 32 }, (_, i) => i < 7),
  aloha: Array.from({ length: 32 }, (_, i) => i < 14),
  humanoid: Array.from({ length: 32 }, (_, i) => i < 29),
};

export function Fm5_4() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [robot, setRobot] = useState<RobotId>("aloha");
  const [playing, toggle] = useReducer((p) => !p, true);
  const [phase, setPhase] = useState(0);
  const [mask, setMask] = useState<boolean[]>(() => DEFAULT_MASKS.aloha);

  useRafLoop(
    (dt) => {
      setPhase((p) => (p + dt * 1.8) % (Math.PI * 2));
    },
    { playing: playing && inView },
  );

  const selectRobot = (r: RobotId) => {
    setRobot(r);
    setMask(DEFAULT_MASKS[r]);
  };

  const toggleCh = (idx: number) => {
    setMask((m) => m.map((v, i) => (i === idx ? !v : v)));
  };

  const t = reduced ? 0.8 : phase;
  const activeCount = mask.filter(Boolean).length;
  const normScale = activeCount > 0 ? (1 / activeCount).toFixed(3) : "0.000";
  const adapterPct = activeCount <= 7 ? "0.03%" : activeCount <= 14 ? "0.05%" : "0.08%";

  // Latent wave driving all 3 embodiments simultaneously
  const w1 = Math.sin(t);
  const w2 = Math.cos(t * 1.3);
  const w3 = Math.sin(t * 0.7 + 0.5);

  return (
    <Stage
      innerRef={ref}
      title="Fig 5.4 · One model, three very different bodies"
      ariaLabel={`${activeCount} of 32 output channels are in use for this robot.`}
      controls={
        <>
          <Transport playing={playing} onPlay={toggle} onStep={() => setPhase((p) => (p + 0.4) % (Math.PI * 2))} onReset={() => setPhase(0)} stepLabel="Step" />
          <Tabs
            options={[
              { id: "franka", label: "One arm (7)" },
              { id: "aloha", label: "Two arms (14)" },
              { id: "humanoid", label: "Humanoid (29)" },
            ]}
            value={robot}
            onChange={selectRobot}
          />
          <Btn onClick={() => setMask(DEFAULT_MASKS[robot])}>Reset channels</Btn>
        </>
      }
    >
      <Readout
        x={24}
        y={32}
        rows={[
          { label: "channels in use", value: `${activeCount} of 32`, color: R.signal },
          { label: "weight of each", value: `1/${activeCount} = ${normScale}`, color: R.goal },
          { label: "shared part", value: "more than 99.9% of the model", color: R.plan },
        ]}
      />
      <Legend
        x={488}
        y={30}
        items={[
          { color: R.signal, label: "robot in use" },
          { color: R.goal, label: "shared model" },
          { color: R.world, label: "unused channel" },
        ]}
      />

      {/* Left: 3 Live Kinematic Skeletons */}
      <rect x={34} y={104} width={356} height={286} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.5} />
      <text x={50} y={126} fontFamily={MONO} fontSize={12.5} fontWeight={600} fill={R.ink}>
        The same model drives every body
      </text>

      {/* Card 1: Franka 7-DoF */}
      <g opacity={robot === "franka" ? 1 : 0.45}>
        <rect x={46} y={142} width={104} height={198} rx={2} fill="none" stroke={robot === "franka" ? R.signal : R.line} strokeWidth={robot === "franka" ? 2 : 1.2} />
        <text x={98} y={162} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={600} fill={robot === "franka" ? R.signal : R.world}>
          one arm
        </text>
        <line x1={74} y1={300} x2={122} y2={300} stroke={R.world} strokeWidth={3} />
        {(() => {
          const j1x = 98 + 16 * w1;
          const j1y = 252;
          const eex = j1x + 24 * w2;
          const eey = 204 + 12 * w3;
          return (
            <g>
              <line x1={98} y1={300} x2={j1x} y2={j1y} stroke={R.signal} strokeWidth={5} strokeLinecap="round" />
              <line x1={j1x} y1={j1y} x2={eex} y2={eey} stroke={R.signal} strokeWidth={4} strokeLinecap="round" />
              <circle cx={j1x} cy={j1y} r={4} fill={R.card} stroke={R.signal} strokeWidth={2} />
              <circle cx={eex} cy={eey} r={5} fill={R.goal} />
            </g>
          );
        })()}
        <text x={98} y={326} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.world}>
          7 channels
        </text>
      </g>

      {/* Card 2: ALOHA 14-DoF */}
      <g opacity={robot === "aloha" ? 1 : 0.45}>
        <rect x={160} y={142} width={104} height={198} rx={2} fill="none" stroke={robot === "aloha" ? R.signal : R.line} strokeWidth={robot === "aloha" ? 2 : 1.2} />
        <text x={212} y={162} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={600} fill={robot === "aloha" ? R.signal : R.world}>
          two arms
        </text>
        <line x1={174} y1={300} x2={250} y2={300} stroke={R.world} strokeWidth={3} />
        {(() => {
          const lx = 194 + 10 * w1;
          const rx = 230 - 10 * w1;
          const ly = 216 + 12 * w2;
          const ry = 216 - 12 * w2;
          return (
            <g>
              <polyline points={`184,300 ${178 + 6 * w3},254 ${lx},${ly}`} fill="none" stroke={R.signal} strokeWidth={4} strokeLinecap="round" />
              <polyline points={`240,300 ${246 - 6 * w3},254 ${rx},${ry}`} fill="none" stroke={R.plan} strokeWidth={4} strokeLinecap="round" />
              <circle cx={lx} cy={ly} r={4.5} fill={R.goal} />
              <circle cx={rx} cy={ry} r={4.5} fill={R.goal} />
            </g>
          );
        })()}
        <text x={212} y={326} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.world}>
          14 channels
        </text>
      </g>

      {/* Card 3: Humanoid 29-DoF */}
      <g opacity={robot === "humanoid" ? 1 : 0.45}>
        <rect x={274} y={142} width={104} height={198} rx={2} fill="none" stroke={robot === "humanoid" ? R.signal : R.line} strokeWidth={robot === "humanoid" ? 2 : 1.2} />
        <text x={326} y={162} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={600} fill={robot === "humanoid" ? R.signal : R.world}>
          humanoid
        </text>
        {(() => {
          const sway = 5 * w3;
          const hx = 326 + sway;
          const hy = 204;
          const px = 326 + sway * 0.5;
          const py = 252;
          return (
            <g>
              <circle cx={hx} cy={hy - 16} r={9} fill="none" stroke={R.signal} strokeWidth={2.5} />
              <line x1={hx} y1={hy - 6} x2={px} y2={py} stroke={R.signal} strokeWidth={4.5} strokeLinecap="round" />
              <polyline points={`${hx - 24},${hy + 18 + 12 * w1} ${hx - 14},${hy + 6} ${hx + 14},${hy + 6} ${hx + 24},${hy + 18 - 12 * w2}`} fill="none" stroke={R.plan} strokeWidth={3.5} strokeLinecap="round" />
              <polyline points={`312,300 ${px - 10},${py + 22} ${px},${py} ${px + 10},${py + 22} 340,300`} fill="none" stroke={R.signal} strokeWidth={3.5} strokeLinecap="round" />
            </g>
          );
        })()}
        <text x={326} y={326} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.world}>
          29 channels
        </text>
      </g>
      <text x={212} y={372} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.goal}>
        more than 99.9% of the weights are shared
      </text>

      {/* Right: Clickable 32-Channel Mask Matrix */}
      <rect x={402} y={104} width={284} height={286} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.5} />
      <text x={418} y={126} fontFamily={MONO} fontSize={12.5} fontWeight={600} fill={R.ink}>
        The 32 output channels
      </text>
      <text x={418} y={144} fontFamily={MONO} fontSize={12} fill={R.world}>
        Click a channel to switch it on or off
      </text>

      {mask.map((on, i) => {
        const col = i % 4;
        const row = Math.floor(i / 4);
        const cx = 418 + col * 64;
        const cy = 158 + row * 26;
        const colFill = i < 7 ? R.signal : i < 14 ? R.plan : i < 29 ? R.goal : R.world;
        return (
          <g key={i} onClick={() => toggleCh(i)} style={{ cursor: "pointer" }}>
            <rect
              x={cx}
              y={cy}
              width={58}
              height={21}
              rx={2}
              fill={on ? colFill : "none"}
              fillOpacity={on ? 0.25 : 1}
              stroke={on ? colFill : R.line}
              strokeWidth={on ? 1.8 : 1}
            />
            <text
              x={cx + 29}
              y={cy + 14.5}
              textAnchor="middle"
              fontFamily={MONO}
              fontSize={12}
              fontWeight={on ? 600 : 400}
              fill={on ? R.ink : R.world}
            >
              {CH_LABELS[i]}
            </text>
          </g>
        );
      })}
      <text x={544} y={376} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.world}>
        Unused channels are ignored in training
      </text>

      <text x={360} y={424} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.world}>
        Each robot uses as many channels as it has joints; the mask leaves out the rest.
      </text>
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 5.5 · Which model fits your robot?
// ---------------------------------------------------------------------------

type VlaId = "rt1" | "rt2" | "octo" | "openvla" | "oft" | "pi0" | "fast" | "pi05" | "groot" | "smol";

type VlaSpec = {
  label: string;
  vramGb: number;
  maxHz: number;
  // [Backbone, Fidelity, Speed, Reasoning, Cross-Body]
  axes: [number, number, number, number, number];
};

const VLA_MODELS: Record<VlaId, VlaSpec> = {
  rt1: { label: "RT-1", vramGb: 0.4, maxHz: 3, axes: [0.18, 0.35, 0.25, 0.15, 0.15] },
  rt2: { label: "RT-2 (12B)", vramGb: 18.0, maxHz: 2, axes: [0.95, 0.35, 0.12, 0.48, 0.25] },
  octo: { label: "Octo-93M", vramGb: 0.8, maxHz: 18, axes: [0.22, 0.84, 0.58, 0.18, 0.78] },
  openvla: { label: "OpenVLA-7B", vramGb: 7.0, maxHz: 6, axes: [0.80, 0.42, 0.28, 0.42, 0.72] },
  oft: { label: "OpenVLA-OFT", vramGb: 7.0, maxHz: 109, axes: [0.82, 0.78, 0.90, 0.48, 0.78] },
  pi0: { label: "π0 (3.3B)", vramGb: 3.5, maxHz: 50, axes: [0.68, 0.96, 0.80, 0.55, 0.86] },
  fast: { label: "π0-FAST", vramGb: 3.5, maxHz: 18, axes: [0.68, 0.74, 0.52, 0.58, 0.84] },
  pi05: { label: "π0.5", vramGb: 3.5, maxHz: 50, axes: [0.72, 0.96, 0.80, 0.90, 0.90] },
  groot: { label: "GR00T N1.5", vramGb: 2.8, maxHz: 120, axes: [0.60, 0.94, 0.96, 0.78, 0.92] },
  smol: { label: "SmolVLA", vramGb: 1.5, maxHz: 45, axes: [0.38, 0.88, 0.82, 0.45, 0.76] },
};

const AXIS_NAMES = ["model size", "precision", "speed", "new tasks", "bodies"];

export function Fm5_5() {
  const { ref } = useStageVisibility();
  const [modelA, setModelA] = useState<VlaId>("pi05");
  const [modelB, setModelB] = useState<VlaId>("oft");
  const [maxVram, setMaxVram] = useState(8);
  const [minHz, setMinHz] = useState(30);
  const [wOod, setWOod] = useState(0.6);

  const a = VLA_MODELS[modelA];
  const b = VLA_MODELS[modelB];

  // Mission-constraint solver across all 10 VLAs (using INT4/compact deployment VRAM)
  const ranked = (Object.keys(VLA_MODELS) as VlaId[])
    .map((id) => {
      const m = VLA_MODELS[id];
      const feasible = m.vramGb <= maxVram && m.maxHz >= minHz;
      const score =
        wOod * (0.5 * m.axes[0] + 0.5 * m.axes[3]) +
        (1 - wOod) * (0.55 * m.axes[1] + 0.45 * m.axes[2]) +
        0.15 * m.axes[4];
      return { id, m, feasible, score };
    })
    .sort((x, y) => Number(y.feasible) - Number(x.feasible) || y.score - x.score);

  const best = ranked[0];

  const cx = 185;
  const cy = 248;
  const radius = 92;
  const pt = (idx: number, val: number): [number, number] => {
    const ang = -Math.PI / 2 + (idx * 2 * Math.PI) / 5;
    return [cx + radius * val * Math.cos(ang), cy + radius * val * Math.sin(ang)];
  };

  return (
    <Stage
      innerRef={ref}
      title="Fig 5.5 · Which model fits your robot?"
      ariaLabel={`Comparing ${a.label} with ${b.label}; best match for ${maxVram} GB and ${minHz} Hz: ${best.m.label}.`}
      controls={
        <>
          <Tabs
            options={(["rt2", "octo", "oft", "pi0", "pi05", "groot", "smol"] as VlaId[]).map((id) => ({
              id,
              label: `A: ${VLA_MODELS[id].label}`,
            }))}
            value={modelA}
            onChange={setModelA}
          />
          <Tabs
            options={(["rt1", "openvla", "oft", "fast", "pi05", "groot", "smol"] as VlaId[]).map((id) => ({
              id,
              label: `B: ${VLA_MODELS[id].label}`,
            }))}
            value={modelB}
            onChange={setModelB}
          />
          <Slider label="memory, at most" min={1} max={24} step={1} value={maxVram} onChange={setMaxVram} fmt={(v) => `${v} GB`} />
          <Slider label="rate, at least" min={2} max={100} step={5} value={minHz} onChange={setMinHz} fmt={(v) => `${v} Hz`} />
          <Slider label="new tasks or speed" min={0} max={1} step={0.1} value={wOod} onChange={setWOod} fmt={(v) => `${Math.round(v * 100)}%`} />
        </>
      }
    >
      <Readout
        x={24}
        y={32}
        rows={[
          { label: "compared", value: `${a.label} and ${b.label}`, color: R.signal },
          { label: "your limits", value: `${maxVram} GB, ${minHz} Hz`, color: R.plan },
          { label: "best match", value: best.feasible ? `${best.m.label} (${best.score.toFixed(2)})` : "none fits", color: best.feasible ? R.goal : R.error },
        ]}
      />
      <Legend
        x={488}
        y={30}
        items={[
          { color: R.signal, label: `A: ${a.label}` },
          { color: R.plan, label: `B: ${b.label}`, dash: true },
          { color: R.goal, label: "best match" },
        ]}
      />

      {/* Left: Dual Radar */}
      <rect x={34} y={104} width={302} height={286} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.5} />
      {[0.33, 0.67, 1.0].map((r) => (
        <polygon
          key={r}
          points={Array.from({ length: 5 }, (_, i) => pt(i, r).join(",")).join(" ")}
          fill="none"
          stroke={R.line}
          strokeWidth={1}
        />
      ))}
      {Array.from({ length: 5 }, (_, i) => {
        const [vx, vy] = pt(i, 1.0);
        const [lx, ly] = pt(i, 1.24);
        return (
          <g key={i}>
            <line x1={cx} y1={cy} x2={vx} y2={vy} stroke={R.line} strokeWidth={1} />
            <text x={lx + (i === 1 ? 8 : i === 4 ? -4 : 0)} y={ly + 4} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.ink}>
              {AXIS_NAMES[i]}
            </text>
          </g>
        );
      })}
      <polygon
        points={b.axes.map((v, i) => pt(i, v).join(",")).join(" ")}
        fill={R.plan}
        fillOpacity={0.18}
        stroke={R.plan}
        strokeWidth={2.2}
        strokeDasharray="5 3"
      />
      <polygon
        points={a.axes.map((v, i) => pt(i, v).join(",")).join(" ")}
        fill={R.signal}
        fillOpacity={0.26}
        stroke={R.signal}
        strokeWidth={2.5}
      />

      {/* Right: Dynamic Mission-Constraint Solver */}
      <rect x={352} y={104} width={334} height={286} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.5} />
      <text x={368} y={126} fontFamily={MONO} fontSize={12.5} fontWeight={600} fill={R.ink}>
        Ranking for your limits
      </text>
      <text x={672} y={126} textAnchor="end" fontFamily={MONO} fontSize={12} fill={R.world}>
        memory, rate
      </text>

      {ranked.slice(0, 8).map((item, idx) => {
        const ry = 144 + idx * 30;
        const barW = clamp(item.score / 1.1, 0, 1) * 104;
        const col = !item.feasible ? R.error : idx === 0 ? R.goal : R.signal;
        return (
          <g key={item.id} opacity={1}>
            <text x={368} y={ry + 14} fontFamily={MONO} fontSize={12} fontWeight={idx === 0 && item.feasible ? 600 : 400} fill={item.feasible ? col : R.world}>
              {idx + 1}. {item.m.label}
            </text>
            <rect x={476} y={ry + 4} width={104} height={11} rx={2} fill="none" stroke={R.line} />
            <rect x={476} y={ry + 4} width={barW} height={11} rx={2} fill={col} fillOpacity={item.feasible ? 1 : 0.4} />
            <text x={672} y={ry + 14} textAnchor="end" fontFamily={MONO} fontSize={12} fill={item.feasible ? R.ink : R.error}>
              {item.feasible ? `${item.m.vramGb} GB, ${item.m.maxHz} Hz` : "does not fit"}
            </text>
          </g>
        );
      })}

      <text x={360} y={424} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.world}>
        Set the memory and the rate your robot offers. The scores are rough estimates for this example.
      </text>
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 5.6 · Does the model fit, and is it fast enough?
// ---------------------------------------------------------------------------

type ModelKey = "smol" | "groot" | "pi0" | "openvla";
type PrecKey = "bf16" | "fp8" | "int4";
type GpuKey = "orin_nx" | "orin_agx" | "rtx4090" | "thor";

const HW_MODELS: Record<ModelKey, { label: string; bParams: number; steps: number; chunkH: number }> = {
  smol: { label: "SmolVLA 0.45B", bParams: 0.45, steps: 6, chunkH: 8 },
  groot: { label: "GR00T 2.2B", bParams: 2.2, steps: 4, chunkH: 16 },
  pi0: { label: "π0 3.3B", bParams: 3.3, steps: 10, chunkH: 16 },
  openvla: { label: "OpenVLA-OFT 7B", bParams: 7.0, steps: 1, chunkH: 8 },
};

const HW_PREC: Record<PrecKey, { label: string; bpp: number; oiScale: number }> = {
  bf16: { label: "16-bit", bpp: 2.0, oiScale: 1.0 },
  fp8: { label: "8-bit", bpp: 1.0, oiScale: 2.0 },
  int4: { label: "4-bit", bpp: 0.55, oiScale: 3.6 },
};

const HW_GPUS: Record<GpuKey, { label: string; vramGb: number; bwGbs: number; peakTflops: number }> = {
  orin_nx: { label: "Orin NX 16 GB", vramGb: 16, bwGbs: 102, peakTflops: 50 },
  orin_agx: { label: "Orin AGX 64 GB", vramGb: 64, bwGbs: 204, peakTflops: 138 },
  rtx4090: { label: "RTX 4090 24 GB", vramGb: 24, bwGbs: 1008, peakTflops: 330 },
  thor: { label: "Thor 128 GB", vramGb: 128, bwGbs: 273, peakTflops: 400 },
};

export function Fm5_6() {
  const { ref } = useStageVisibility();
  const [model, setModel] = useState<ModelKey>("openvla");
  const [prec, setPrec] = useState<PrecKey>("int4");
  const [gpu, setGpu] = useState<GpuKey>("orin_nx");
  const [cams, setCams] = useState(2);

  const md = HW_MODELS[model];
  const pr = HW_PREC[prec];
  const gp = HW_GPUS[gpu];

  // Memory allocator
  const weightGb = md.bParams * pr.bpp;
  const kvTokenCount = cams * 256 + 64;
  const kvCacheGb = (kvTokenCount * md.bParams * 0.00045) + 0.15;
  const actBufGb = 0.25 + md.bParams * 0.12;
  const totalGb = weightGb + kvCacheGb + actBufGb;
  const fits = totalGb <= gp.vramGb;

  // Roofline math:
  // Writing token by token: about 1 operation per byte at 16 bits
  const oiDecode = 1.0 * pr.oiScale;
  // Reading: all image and text tokens in one pass, about 2 operations per parameter and token
  const prefillTflop = 0.002 * md.bParams * kvTokenCount;
  const oiPrefill = (prefillTflop * 1000) / weightGb;
  const bwTbs = gp.bwGbs / 1000; // TB/s -> TFLOPS per unit OI
  const attDecode = Math.min(gp.peakTflops, oiDecode * bwTbs);
  const attPrefill = Math.min(gp.peakTflops, oiPrefill * bwTbs);

  // Latency from bytes moved / BW + compute
  // Share of the peak that is really used, chosen so that OpenVLA-OFT on the RTX 4090
  // comes close to its measured 109 steps per second
  const USABLE = 0.35;
  const vlmMs = Math.max(weightGb / bwTbs, (prefillTflop / (attPrefill * USABLE)) * 1000);
  const headMs = (md.steps * 0.35 * pr.bpp) / bwTbs + 1.2;
  const chunkMs = vlmMs + headMs;
  const effHz = fits ? (md.chunkH * 1000) / chunkMs : 0;
  // Phase lag for 1.5 Hz sine target: 360 * f * (chunkMs/1000) * 0.5
  const phaseLagDeg = fits ? Math.round(360 * 1.5 * (chunkMs / 1000) * 0.5) : 999;

  // Log-log plot coords: x in log2(OI) from -1 (0.5) to 13 (8192); y in log10(TFLOPS) from -0.5 (0.3) to 2.7 (500)
  const rx0 = 56;
  const rw = 312;
  const ry0 = 354;
  const rh = 216;
  const mapX = (oi: number) => rx0 + ((Math.log2(clamp(oi, 0.5, 8192)) - -1) / 14) * rw;
  const mapY = (tf: number) => ry0 - ((Math.log10(Math.max(tf, 0.25)) - -0.6) / 3.3) * rh;

  const ridgeOi = gp.peakTflops / bwTbs;
  const roofPath = `M ${mapX(0.5).toFixed(1)},${mapY(0.5 * bwTbs).toFixed(1)} L ${mapX(clamp(ridgeOi, 0.5, 8192)).toFixed(1)},${mapY(gp.peakTflops).toFixed(1)} L ${mapX(8192).toFixed(1)},${mapY(gp.peakTflops).toFixed(1)}`;

  const barH = 152;
  const barTop = 186;
  const maxV = Math.max(gp.vramGb * 1.15, totalGb * 1.15, 20);
  const wPx = clamp((weightGb / maxV) * barH, 3, barH);
  const kvPx = clamp((kvCacheGb / maxV) * barH, 3, barH - wPx);
  const actPx = clamp((actBufGb / maxV) * barH, 2, barH - wPx - kvPx);
  const ceilY = barTop + barH - (gp.vramGb / maxV) * barH;

  return (
    <Stage
      innerRef={ref}
      title="Fig 5.6 · Does the model fit, and is it fast enough?"
      ariaLabel={`${md.label} ${pr.label} on ${gp.label}: ${totalGb.toFixed(1)}/${gp.vramGb} GB of memory, ${effHz.toFixed(0)} steps per second.`}
      controls={
        <>
          <Tabs
            options={(Object.keys(HW_MODELS) as ModelKey[]).map((k) => ({ id: k, label: HW_MODELS[k].label }))}
            value={model}
            onChange={setModel}
          />
          <Tabs
            options={(Object.keys(HW_PREC) as PrecKey[]).map((k) => ({ id: k, label: HW_PREC[k].label }))}
            value={prec}
            onChange={setPrec}
          />
          <Tabs
            options={(Object.keys(HW_GPUS) as GpuKey[]).map((k) => ({ id: k, label: HW_GPUS[k].label }))}
            value={gpu}
            onChange={setGpu}
          />
          <Slider label="cameras" min={1} max={4} step={1} value={cams} onChange={setCams} />
        </>
      }
    >
      <Readout
        x={24}
        y={32}
        rows={[
          { label: "memory", value: `${totalGb.toFixed(1)} of ${gp.vramGb} GB`, color: fits ? R.goal : R.error },
          { label: "speed, writing", value: `${attDecode.toFixed(1)} of ${gp.peakTflops} TFLOPS`, color: R.signal },
          { label: "rate", value: fits ? `${effHz.toFixed(0)} steps per second` : "out of memory", color: fits && effHz >= 30 ? R.goal : R.error },
        ]}
      />
      <Legend
        x={488}
        y={30}
        items={[
          { color: R.signal, label: "limit of the hardware" },
          { color: R.goal, label: "reading the images" },
          { color: R.plan, label: "stored keys and values" },
        ]}
      />

      {/* Left: Log-Log Roofline Plot */}
      <rect x={34} y={104} width={350} height={286} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.5} />
      <text x={50} y={126} fontFamily={MONO} fontSize={12.5} fontWeight={600} fill={R.ink}>
        Speed limit: {gp.bwGbs} GB/s, {gp.peakTflops} TFLOPS
      </text>
      <line x1={rx0} y1={ry0} x2={rx0 + rw} y2={ry0} stroke={R.line} strokeWidth={1.2} />
      <line x1={rx0} y1={ry0 - rh} x2={rx0} y2={ry0} stroke={R.line} strokeWidth={1.2} />

      <path d={roofPath} fill="none" stroke={R.signal} strokeWidth={3} strokeLinecap="round" />

      {/* Decode dot */}
      <circle cx={mapX(oiDecode)} cy={mapY(attDecode)} r={7} fill={R.error} stroke={R.ink} strokeWidth={1.5} />
      <text x={mapX(oiDecode) + 10} y={mapY(attDecode) + 4} fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.error}>
        writing ({oiDecode.toFixed(1)})
      </text>

      {/* Prefill dot */}
      <circle cx={mapX(oiPrefill)} cy={mapY(attPrefill)} r={7} fill={R.goal} stroke={R.ink} strokeWidth={1.5} />
      <text x={Math.min(mapX(oiPrefill), 344)} y={mapY(attPrefill) + 24} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.goal}>
        reading ({Math.round(oiPrefill)})
      </text>

      <text x={rx0 + rw / 2} y={376} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.world}>
        operations per byte read from memory
      </text>

      {/* Right: VRAM Allocator + Control Phase */}
      <rect x={398} y={104} width={288} height={286} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.5} />
      <text x={414} y={126} fontFamily={MONO} fontSize={12.5} fontWeight={600} fill={R.ink}>
        Memory and rate
      </text>
      <text x={414} y={146} fontFamily={MONO} fontSize={12} fill={R.world}>
        {kvTokenCount} tokens, about {chunkMs.toFixed(0)} ms per chunk
      </text>

      <rect x={422} y={barTop} width={60} height={barH} rx={2} fill="none" stroke={R.line} />
      <rect x={422} y={barTop + barH - wPx} width={60} height={wPx} fill={R.signal} fillOpacity={0.85} />
      <rect x={422} y={barTop + barH - wPx - kvPx} width={60} height={kvPx} fill={R.plan} fillOpacity={0.85} />
      <rect x={422} y={barTop + barH - wPx - kvPx - actPx} width={60} height={actPx} fill={R.goal} fillOpacity={0.85} />

      <line x1={408} y1={ceilY} x2={498} y2={ceilY} stroke={fits ? R.goal : R.error} strokeWidth={2.5} strokeDasharray="5 3" />
      <text x={422} y={176} fontFamily={MONO} fontSize={12} fontWeight={600} fill={fits ? R.goal : R.error}>
        limit {gp.vramGb} GB (dashed)
      </text>

      <text x={510} y={222} fontFamily={MONO} fontSize={12} fill={R.signal}>
        weights {weightGb.toFixed(1)} GB
      </text>
      <text x={510} y={244} fontFamily={MONO} fontSize={12} fill={R.plan}>
        keys, values {kvCacheGb.toFixed(2)} GB
      </text>
      <text x={510} y={266} fontFamily={MONO} fontSize={12} fill={R.goal}>
        working memory {actBufGb.toFixed(2)} GB
      </text>
      <text x={510} y={304} fontFamily={MONO} fontSize={13.5} fontWeight={600} fill={fits && effHz >= 30 ? R.goal : R.error}>
        {fits ? `${effHz.toFixed(0)} steps per second` : "out of memory"}
      </text>
      <text x={510} y={326} fontFamily={MONO} fontSize={12} fill={R.world}>
        {fits ? (effHz >= 30 ? "more than 30 per second" : "less than 30 per second") : "use 4-bit or a smaller model"}
      </text>

      <text x={360} y={424} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.world}>
        Writing word by word is held back by the memory, reading the images by the computing power.
      </text>
    </Stage>
  );
}
