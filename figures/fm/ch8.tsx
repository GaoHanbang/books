"use client";

import { useMemo, useReducer, useState } from "react";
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
  svgPoint,
  useRafLoop,
  usePrefersReducedMotion,
  useStageVisibility,
  clamp,
  lerp,
  mulberry32,
} from "../kit";

// ===========================================================================
// Fig 8.1 · Compressing a video without looking into the future
// ===========================================================================

type VaeMode = "causal3d" | "noncausal" | "spatial2d";

export function Fm8_1() {
  const [mode, setMode] = useState<VaeMode>("causal3d");
  const [frames, setFrames] = useState(33); // 1 + 4k
  const [res, setRes] = useState(256); // 256, 384, 512
  const [selLatT, setSelLatT] = useState(0); // 0..3 latent temporal slice
  const [selLatS, setSelLatS] = useState(1); // 0..3 spatial band

  // Raw frame indices t=0..12 shown in schematic (13 frames -> 4 latent slices in 3D, 9 shown in 2D)
  const rawCount = 13;
  const latSlicesCount = mode === "spatial2d" ? 9 : 4;
  const activeLatT = clamp(selLatT, 0, latSlicesCount - 1);

  // Compute exact receptive-field pixel frames & spatial bands for selected tubelet (activeLatT, selLatS)
  const rf = useMemo(() => {
    const sLo = Math.max(0, selLatS - 1);
    const sHi = Math.min(3, selLatS + 1);
    let tFrames: number[] = [];
    let leaksFuture = false;

    if (mode === "spatial2d") {
      tFrames = [activeLatT];
    } else if (mode === "causal3d") {
      if (activeLatT === 0) {
        tFrames = [0]; // strictly frame 0 isolated!
      } else {
        const start = 1 + (activeLatT - 1) * 4;
        tFrames = [Math.max(0, start - 1), start, start + 1, start + 2, start + 3];
      }
    } else {
      // Non-causal symmetric 3D kernel centered at block
      if (activeLatT === 0) {
        tFrames = [0, 1, 2, 3];
        leaksFuture = true;
      } else {
        const start = 1 + (activeLatT - 1) * 4;
        tFrames = [start - 1, start, start + 1, start + 2, start + 3, Math.min(12, start + 4)];
        leaksFuture = true;
      }
    }
    return { tFrames, sLo, sHi, leaksFuture };
  }, [activeLatT, mode, selLatS]);

  const prof = useMemo(() => {
    const patchSide = res / 16; // 8x8 VAE + 2x2 DiT patchify = 16x16 pixels/token
    const tokPerSlice = patchSide * patchSide;
    const slices2d = frames;
    const tokens2d = slices2d * tokPerSlice;
    const pairs2dM = (tokens2d * tokens2d) / 1e6;

    const slices3d = 1 + (frames - 1) / 4;
    const tokens3d = slices3d * tokPerSlice;
    const pairs3dM = (tokens3d * tokens3d) / 1e6;

    const activeTokens = mode === "spatial2d" ? tokens2d : tokens3d;
    const activePairsM = mode === "spatial2d" ? pairs2dM : pairs3dM;
    const speedup = pairs2dM / activePairsM;
    // Rough KV/activation VRAM (GB) for 28-layer DiT, d=2048, batch=1, bf16
    const vramGb = (activeTokens * 28 * 2048 * 4 * 2) / 1e9 + (activePairsM * 0.045);
    const gflops = (4 * 28 * activeTokens * activeTokens * 2048) / 1e9;
    return { slices2d, slices3d, tokens2d, tokens3d, pairs2dM, pairs3dM, activeTokens, activePairsM, speedup, vramGb, gflops };
  }, [frames, mode, res]);

  return (
    <Stage
      title="Fig 8.1 · Compressing a video without looking into the future"
      ariaLabel={`${frames} images of ${res} pixels become ${prof.activeTokens} tokens; the compression ${rf.leaksFuture ? "uses future images" : "uses only past images"}`}
      controls={
        <>
          <Tabs
            options={[
              { id: "causal3d" as VaeMode, label: "Past images only" },
              { id: "noncausal" as VaeMode, label: "Past and future" },
              { id: "spatial2d" as VaeMode, label: "Each image alone" },
            ]}
            value={mode}
            onChange={(m) => {
              setMode(m);
              setSelLatT(0);
            }}
          />
          <Slider
            label="images"
            min={9}
            max={49}
            step={8}
            value={frames}
            onChange={setFrames}
          />
          <Btn onClick={() => setRes((r) => (r === 256 ? 384 : r === 384 ? 512 : 256))}>
            Image size: {res} px
          </Btn>
        </>
      }
    >
      <Readout
        rows={[
          {
            label: "made from images",
            value: rf.leaksFuture ? "uses the future" : rf.tFrames.join(", "),
            color: rf.leaksFuture ? R.error : R.goal,
          },
          { label: "tokens", value: `${prof.activeTokens.toLocaleString()} (${res} px)`, color: R.signal },
          {
            label: "attention",
            value: `${prof.activePairsM.toFixed(1)} million pairs`,
            color: mode === "causal3d" ? R.goal : R.plan,
          },
        ]}
      />
      <Legend
        x={490}
        y={30}
        items={[
          { color: R.signal, label: "selected token" },
          { color: R.goal, label: "images it is made from" },
          { color: R.error, label: "images from the future", dash: true },
        ]}
      />

      {/* LEFT PANEL: Clickable Latent Tubelet Grid + Raw Spacetime Pixel Cone */}
      <g>
        <rect x={36} y={104} width={404} height={288} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.4} />
        <text x={238} y={124} textAnchor="middle" fontFamily={MONO} fontSize={12.5} fontWeight={600} fill={R.ink}>
          Which images does a token come from?
        </text>

        {/* Raw pixel tensor (T=13 x S=4) */}
        <text x={50} y={146} fontFamily={MONO} fontSize={12} fill={R.world}>video images</text>
        {Array.from({ length: 4 }, (_, s) =>
          Array.from({ length: rawCount }, (_, t) => {
            const inT = rf.tFrames.includes(t);
            const inS = s >= rf.sLo && s <= rf.sHi;
            const inCone = inT && inS;
            const isFutureLeak = rf.leaksFuture && inCone && ((activeLatT === 0 && t > 0) || (activeLatT > 0 && t > 1 + (activeLatT - 1) * 4 + 3));
            const px = 52 + t * 28;
            const py = 156 + s * 22;
            return (
              <g key={`raw-${t}-${s}`}>
                <rect
                  x={px}
                  y={py}
                  width={24}
                  height={18}
                  rx={2}
                  fill={isFutureLeak ? R.fillRed : inCone ? R.fillGreen : t === 0 ? R.fillBlue : "#e9ecf2"}
                  stroke={isFutureLeak ? R.error : inCone ? R.goal : t === 0 ? R.signal : R.line}
                  strokeWidth={inCone ? 1.8 : 0.9}
                />
                {s === 3 && (
                  <text x={px + 12} y={py + 31} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={t === 0 ? R.signal : R.world}>
                    {t}
                  </text>
                )}
              </g>
            );
          }),
        )}

        {/* Latent tensor row (clickable!) */}
        <text x={428} y={278} textAnchor="end" fontFamily={MONO} fontSize={12} fill={R.ink}>tokens (click one)</text>
        {Array.from({ length: 4 }, (_, s) =>
          Array.from({ length: latSlicesCount }, (_, lt) => {
            const colW = mode === "spatial2d" ? 36 : 80;
            const lx = 56 + lt * (colW + 8);
            const ly = 286 + s * 21;
            const isSel = lt === activeLatT && s === selLatS;
            return (
              <g
                key={`lat-${lt}-${s}`}
                onClick={() => {
                  setSelLatT(lt);
                  setSelLatS(s);
                }}
                style={{ cursor: "pointer" }}
              >
                <rect
                  x={lx}
                  y={ly}
                  width={colW}
                  height={17}
                  rx={2}
                  fill={isSel ? (rf.leaksFuture ? R.fillRed : R.fillBlue) : "#edf0f6"}
                  stroke={isSel ? (rf.leaksFuture ? R.error : R.signal) : R.line}
                  strokeWidth={isSel ? 2.2 : 1.1}
                />
                {s === 0 && (
                  <text x={lx + colW / 2} y={ly + 12} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={isSel ? 600 : 400} fill={isSel ? R.ink : R.world}>
                    z{lt}
                  </text>
                )}
              </g>
            );
          }),
        )}

        {/* Cone connector lines */}
        {rf.tFrames.length > 0 && (
          <>
            <line
              x1={52 + rf.tFrames[0] * 28}
              y1={156 + rf.sHi * 22 + 18}
              x2={56 + activeLatT * ((mode === "spatial2d" ? 36 : 80) + 8)}
              y2={286 + selLatS * 21}
              stroke={rf.leaksFuture ? R.error : R.goal}
              strokeWidth={1.6}
              strokeDasharray={rf.leaksFuture ? "4 3" : undefined}
            />
            <line
              x1={52 + rf.tFrames[rf.tFrames.length - 1] * 28 + 24}
              y1={156 + rf.sHi * 22 + 18}
              x2={56 + activeLatT * ((mode === "spatial2d" ? 36 : 80) + 8) + (mode === "spatial2d" ? 36 : 80)}
              y2={286 + selLatS * 21}
              stroke={rf.leaksFuture ? R.error : R.goal}
              strokeWidth={1.6}
              strokeDasharray={rf.leaksFuture ? "4 3" : undefined}
            />
          </>
        )}
      </g>

      {/* RIGHT PANEL: Live VRAM & Attention FLOPs Profiler */}
      <g>
        <rect x={452} y={104} width={232} height={288} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.4} />
        <text x={568} y={125} textAnchor="middle" fontFamily={MONO} fontSize={12.5} fontWeight={600} fill={R.ink}>
          How much work is it?
        </text>

        <text x={468} y={154} fontFamily={MONO} fontSize={12} fill={R.world}>
          each image alone: {prof.tokens2d.toLocaleString()} tokens
        </text>
        <rect x={468} y={162} width={198} height={16} rx={2} fill="#ffffff" />
        <rect x={468} y={162} width={clamp((prof.pairs2dM / 2500) * 198, 12, 198)} height={16} rx={2} fill={R.plan} />
        <text x={468} y={194} fontFamily={MONO} fontSize={12} fill={R.plan}>
          {prof.pairs2dM.toFixed(1)} million pairs
        </text>

        <text x={468} y={224} fontFamily={MONO} fontSize={12} fill={R.world}>
          groups of four: {prof.tokens3d.toLocaleString()} tokens
        </text>
        <rect x={468} y={232} width={198} height={16} rx={2} fill="#ffffff" />
        <rect x={468} y={232} width={clamp((prof.pairs3dM / 2500) * 198, 6, 198)} height={16} rx={2} fill={R.goal} />
        <text x={468} y={264} fontFamily={MONO} fontSize={12} fill={R.goal}>
          {prof.pairs3dM.toFixed(1)} million pairs
        </text>

        <rect x={468} y={282} width={198} height={94} rx={2} fill={rf.leaksFuture ? R.fillRed : R.fillBlue} stroke={rf.leaksFuture ? R.error : R.signal} strokeWidth={1.4} />
        <text x={567} y={304} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={600} fill={rf.leaksFuture ? R.error : R.signal}>
          {(prof.pairs2dM / prof.pairs3dM).toFixed(1)} times fewer pairs
        </text>
        <text x={567} y={325} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.ink}>
          {prof.gflops >= 1000 ? `${(prof.gflops / 1000).toFixed(1)} trillion operations` : `${prof.gflops.toFixed(0)} billion operations`}
        </text>
        <text x={567} y={346} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.ink}>
          {prof.vramGb.toFixed(2)} GB of memory
        </text>
        <text x={567} y={366} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={rf.leaksFuture ? R.error : R.goal}>
          {rf.leaksFuture ? "uses the future" : `${prof.slices2d} images → ${prof.slices3d} steps`}
        </text>
      </g>

      <text x={360} y={424} textAnchor="middle" fontFamily={MONO} fontSize={12.5} fill={R.world}>
        On a robot the first image is the present. Its token must not depend on images that do not exist yet.
      </text>
    </Stage>
  );
}

// ===========================================================================
// Fig 8.2 · The near future is clear, the far future still noise
// ===========================================================================

type DfMode = "pyramid" | "full" | "ar";

export function Fm8_2() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [playing, toggle] = useReducer((p) => !p, true);
  const [mode, setMode] = useState<DfMode>("pyramid");
  const [stepF, setStepF] = useState(0);
  const [slope, setSlope] = useState(0.28);

  useRafLoop(
    (dt) => {
      setStepF((s) => (s + dt * 1.15) % 6);
    },
    { playing: playing && inView && !reduced },
  );

  const curK = reduced ? 3 : Math.floor(stepF); // 0..5

  // Compute full 6 x 8 (k x t) noise schedule matrix
  const matrix = useMemo(() => {
    return Array.from({ length: 6 }, (_, k) =>
      Array.from({ length: 8 }, (_, t) => {
        if (t < 2) return 0; // clean context t=1,2
        const f = t - 2; // 0..5
        if (mode === "full") return clamp(1 - k * 0.2, 0, 1);
        if (mode === "ar") {
          if (f < k) return 0;
          if (f === k) return 0.35;
          return 1;
        }
        return clamp((f - k + 1.5) * slope, 0, 1);
      }),
    );
  }, [mode, slope]);

  // Simulate 16-step streaming drift error & latency for each mode
  const streamStats = useMemo(() => {
    const pts = Array.from({ length: 16 }, (_, t) => {
      const f = Math.max(0, t - 1);
      const arDrift = 0.015 * Math.pow(f, 1.52);
      const pyrDrift = 0.02 + 0.008 * f * (1 - clamp(slope - 0.15, 0, 0.25));
      const fullDrift = t > 7 ? 0.45 : 0.02 + 0.01 * f; // stalls past fixed clip window
      return { t: t + 1, arDrift, pyrDrift, fullDrift };
    });
    return pts;
  }, [slope]);

  const activeTaus = matrix[curK];
  const driftX = (t: number) => lerp(452, 666, (t - 1) / 15);
  const driftY = (d: number) => lerp(282, 148, clamp(d / 0.85, 0, 1));

  return (
    <Stage
      innerRef={ref}
      title="Fig 8.2 · The near future is clear, the far future still noise"
      ariaLabel={`Noise in eight images after ${curK} of 5 rounds`}
      controls={
        <>
          <Tabs
            options={[
              { id: "pyramid" as DfMode, label: "Less noise nearby" },
              { id: "full" as DfMode, label: "Same noise everywhere" },
              { id: "ar" as DfMode, label: "One image at a time" },
            ]}
            value={mode}
            onChange={(m) => {
              setMode(m);
              setStepF(0);
            }}
          />
          <Transport
            playing={playing}
            onPlay={toggle}
            onStep={() => setStepF((s) => (Math.floor(s) + 1) % 6)}
            onReset={() => setStepF(0)}
          />
          <Slider
            label="slope"
            min={0.18}
            max={0.42}
            step={0.04}
            value={slope}
            onChange={setSlope}
            fmt={(v) => v.toFixed(2)}
          />
        </>
      }
    >
      <Readout
        rows={[
          { label: "method", value: mode === "pyramid" ? "less noise nearby" : mode === "full" ? "same noise everywhere" : "one image at a time", color: R.signal },
          { label: "round", value: `${curK} of 5`, color: R.ink },
          {
            label: "long videos",
            value: mode === "pyramid" ? "stay stable" : mode === "full" ? "stop after each clip" : "errors grow",
            color: mode === "pyramid" ? R.goal : R.error,
          },
        ]}
      />
      <Legend
        x={490}
        y={30}
        items={[
          { color: R.goal, label: "clear (0)" },
          { color: R.plan, label: "partly noise" },
          { color: R.error, label: "pure noise (1)" },
        ]}
      />

      {/* TOP LEFT: Clickable (k x t) Noise Matrix */}
      <g>
        <rect x={36} y={104} width={388} height={164} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.4} />
        <text x={230} y={123} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.ink}>
          Noise in images t1 to t8 (click a round)
        </text>
        <text x={50} y={141} fontFamily={MONO} fontSize={12} fill={R.world}>round</text>
        {[1, 2, 3, 4, 5, 6, 7, 8].map((t) => (
          <text key={t} x={94 + (t - 1) * 39} y={141} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={t <= 2 ? R.signal : R.world}>
            t{t}
          </text>
        ))}

        {matrix.map((row, k) => {
          const isCur = k === curK;
          const ry = 148 + k * 19;
          return (
            <g key={k} onClick={() => setStepF(k)} style={{ cursor: "pointer" }}>
              {isCur && <rect x={44} y={ry - 1} width={372} height={18} rx={2} fill={R.fillBlue} opacity={0.45} />}
              <text x={54} y={ry + 12} fontFamily={MONO} fontSize={12} fontWeight={isCur ? 600 : 400} fill={isCur ? R.signal : R.world}>
                {k}
              </text>
              {row.map((tau, t) => {
                const col = tau === 0 ? R.goal : tau >= 0.95 ? R.error : R.plan;
                const fill = tau === 0 ? R.fillGreen : tau >= 0.95 ? R.fillRed : R.fillAmber;
                return (
                  <g key={t}>
                    <rect
                      x={78 + t * 39}
                      y={ry + 1}
                      width={33}
                      height={14}
                      rx={2}
                      fill={fill}
                      stroke={isCur ? col : R.line}
                      strokeWidth={isCur ? 1.4 : 0.7}
                    />
                    <text x={94 + t * 39} y={ry + 12} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.ink}>
                      {tau.toFixed(1)}
                    </text>
                  </g>
                );
              })}
            </g>
          );
        })}
      </g>

      {/* BOTTOM LEFT: Live Rolling-Horizon 2D Video Rollout */}
      <g>
        <rect x={36} y={276} width={388} height={116} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.4} />
        <text x={50} y={295} fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.ink}>
          The eight images after round {curK}
        </text>
        {activeTaus.map((tau, t) => {
          const cx = 66 + t * 44;
          const color = tau === 0 ? R.goal : tau >= 0.95 ? R.error : R.plan;
          // In AR mode, later frames drift vertically downward as errors compound
          const driftY = mode === "ar" && t >= 2 ? (t - 1) * 2.2 : 0;
          const puckX = cx - 8 + t * 1.3;
          const puckY = 344 - t * 1.4 + driftY;
          return (
            <g key={t}>
              <rect
                x={cx - 18}
                y={304}
                width={36}
                height={58}
                rx={2}
                fill={tau === 0 ? R.fillGreen : tau >= 0.95 ? R.fillRed : R.fillAmber}
                stroke={color}
                strokeWidth={1.6}
              />
              {/* True target ghost */}
              <circle cx={cx + t * 1.3} cy={346 - t * 1.4} r={3.5} fill="none" stroke={R.goal} strokeWidth={1.2} strokeDasharray="2 2" />
              {/* Predicted puck */}
              <rect
                x={puckX}
                y={puckY}
                width={10}
                height={10}
                rx={2}
                fill={R.signal}
                opacity={1 - tau * 0.78}
              />
              <text x={cx} y={379} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={color}>
                {tau.toFixed(1)}
              </text>
            </g>
          );
        })}
      </g>

      {/* RIGHT PANEL: Streaming Drift Error & Horizon Stability */}
      <g>
        <rect x={436} y={104} width={248} height={288} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.4} />
        <text x={560} y={125} textAnchor="middle" fontFamily={MONO} fontSize={12.5} fontWeight={600} fill={R.ink}>
          Error over 16 images
        </text>

        <line x1={452} y1={282} x2={666} y2={282} stroke={R.line} strokeWidth={1.4} />
        <line x1={452} y1={148} x2={452} y2={282} stroke={R.line} strokeWidth={1.4} />

        <path
          d={streamStats.map((s, i) => `${i === 0 ? "M" : "L"} ${driftX(s.t).toFixed(1)} ${driftY(s.arDrift).toFixed(1)}`).join(" ")}
          fill="none"
          stroke={R.error}
          strokeWidth={2.2}
          strokeDasharray="4 3"
        />
        <path
          d={streamStats.map((s, i) => `${i === 0 ? "M" : "L"} ${driftX(s.t).toFixed(1)} ${driftY(s.fullDrift).toFixed(1)}`).join(" ")}
          fill="none"
          stroke={R.plan}
          strokeWidth={2.2}
        />
        <path
          d={streamStats.map((s, i) => `${i === 0 ? "M" : "L"} ${driftX(s.t).toFixed(1)} ${driftY(s.pyrDrift).toFixed(1)}`).join(" ")}
          fill="none"
          stroke={R.goal}
          strokeWidth={3}
        />

        <text x={452} y={298} fontFamily={MONO} fontSize={12} fill={R.world}>image 1</text>
        <text x={666} y={298} textAnchor="end" fontFamily={MONO} fontSize={12} fill={R.world}>image 16</text>

        <rect x={452} y={314} width={216} height={64} rx={2} fill={mode === "pyramid" ? R.fillGreen : R.fillRed} stroke={mode === "pyramid" ? R.goal : R.error} strokeWidth={1.4} />
        <text x={560} y={336} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={600} fill={mode === "pyramid" ? R.goal : R.error}>
          {mode === "pyramid" ? "The error stays small" : mode === "full" ? "Stops after each clip" : "Errors are passed on"}
        </text>
        <text x={560} y={356} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.ink}>
          {mode === "pyramid" ? "clear past, noisy future" : mode === "full" ? "one noise level for all" : "and grow with every image"}
        </text>
      </g>

      <text x={360} y={424} textAnchor="middle" fontFamily={MONO} fontSize={12.5} fill={R.world}>
        In every round the images become clearer, first the near ones and then the far ones.
      </text>
    </Stage>
  );
}

// ===========================================================================
// Fig 8.3 · The block has moved: follow the old film or make a new one?
// ===========================================================================

type ReplanMode = "closed" | "open";

export function Fm8_3() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [playing, toggle] = useReducer((p) => !p, true);
  const [replan, setReplan] = useState<ReplanMode>("closed");
  const [nudged, setNudged] = useState(true);
  const [stepF, setStepF] = useState(0);

  useRafLoop(
    (dt) => {
      setStepF((s) => (s + dt * 1.4) % 11);
    },
    { playing: playing && inView && !reduced },
  );

  const curT = reduced ? 8 : Math.floor(stepF); // 0..10

  // Simulate t=0..10 trajectory with optional block nudge at t=4 (+46px rightward)
  const sim = useMemo(() => {
    const nudgeT = 4;
    const blockShift = nudged ? 46 : 0;
    const initBlockX = 195;
    const initGripX = 115;

    const steps: {
      t: number;
      realBlockX: number;
      realBlockY: number;
      planBlockX: number;
      planBlockY: number;
      planGripX: number;
      planGripY: number;
      realGripX: number;
      realGripY: number;
      idmDx: number;
      idmDz: number;
      errPx: number;
    }[] = [];

    for (let t = 0; t <= 10; t++) {
      // Initial imagined video plan from t=0: gripper sweeps from 115->195 (t=0..5), closes & lifts (t=6..10)
      const reachFrac = clamp(t / 5, 0, 1);
      const liftFrac = clamp((t - 5) / 5, 0, 1);

      const planGripX = lerp(initGripX, initBlockX, reachFrac);
      const planGripY = t <= 5 ? lerp(252, 314, reachFrac) : lerp(314, 240, liftFrac);
      const planBlockX = initBlockX;
      const planBlockY = t <= 5 ? 320 : lerp(320, 246, liftFrac);

      // Actual block shifts at t >= nudgeT
      const shiftedBlockX = t >= nudgeT ? initBlockX + blockShift : initBlockX;

      let realGripX = planGripX;
      let realGripY = planGripY;
      const realBlockX = shiftedBlockX;
      let realBlockY = 320;
      let idmDx = t === 0 ? 0 : planGripX - steps[t - 1].planGripX;
      let idmDz = t === 0 ? 0 : -(planGripY - steps[t - 1].planGripY);

      if (replan === "open") {
        // Open-loop executes stale plan regardless of nudge -> misses block if nudged!
        if (!nudged && t > 5) realBlockY = planBlockY;
      } else {
        // Closed-loop replans at t=5 from observed shiftedBlockX!
        if (t >= 5) {
          const rFrac2 = clamp((t - 4) / 3, 0, 1);
          const lFrac2 = clamp((t - 7) / 3, 0, 1);
          realGripX = lerp(steps[4].realGripX, shiftedBlockX, rFrac2);
          realGripY = t <= 7 ? lerp(steps[4].realGripY, 314, rFrac2) : lerp(314, 244, lFrac2);
          realBlockY = t <= 7 ? 320 : lerp(320, 250, lFrac2);
          idmDx = realGripX - steps[t - 1].realGripX;
          idmDz = -(realGripY - steps[t - 1].realGripY);
        }
      }

      const errPx = Math.hypot(realGripX - realBlockX, (realGripY + 6) - realBlockY);
      steps.push({
        t,
        realBlockX,
        realBlockY,
        planBlockX,
        planBlockY,
        planGripX,
        planGripY,
        realGripX,
        realGripY,
        idmDx,
        idmDz,
        errPx,
      });
    }
    return steps;
  }, [nudged, replan]);

  const cur = sim[curT];
  const finalCaught = sim[10].realBlockY < 275;

  const errX = (t: number) => lerp(452, 668, t / 10);
  const errY = (e: number) => lerp(346, 212, clamp(e / 75, 0, 1));
  const errPath = sim
    .slice(0, curT + 1)
    .map((s, i) => `${i === 0 ? "M" : "L"} ${errX(s.t).toFixed(1)} ${errY(s.errPx).toFixed(1)}`)
    .join(" ");

  return (
    <Stage
      innerRef={ref}
      title="Fig 8.3 · The block has moved: follow the old film or make a new one?"
      ariaLabel={`Step ${curT} of 10, ${nudged ? "the block is pushed at step 4" : "the block stays in place"}, ${finalCaught ? "the grasp succeeds" : "the grasp misses"}`}
      controls={
        <>
          <Tabs
            options={[
              { id: "closed" as ReplanMode, label: "Plan again" },
              { id: "open" as ReplanMode, label: "Keep the first plan" },
            ]}
            value={replan}
            onChange={(m) => {
              setReplan(m);
              setStepF(0);
            }}
          />
          <Btn onClick={() => setNudged((n) => !n)} active={nudged}>
            Push the block at step 4
          </Btn>
          <Transport
            playing={playing}
            onPlay={toggle}
            onStep={() => setStepF((s) => (Math.floor(s) + 1) % 11)}
            onReset={() => setStepF(0)}
          />
        </>
      }
    >
      <Readout
        rows={[
          { label: "plan", value: replan === "closed" ? "renewed along the way" : "made once at the start", color: replan === "closed" ? R.goal : R.plan },
          { label: "step, movement", value: `${curT} of 10, ${(cur.idmDx * 0.002).toFixed(2)} m`, color: R.signal },
          {
            label: "result",
            value: finalCaught ? "grasps the block" : "grasps empty air",
            color: finalCaught ? R.goal : R.error,
          },
        ]}
      />
      <Legend
        x={490}
        y={30}
        items={[
          { color: R.signal, label: "imagined gripper", dash: true },
          { color: R.ink, label: "real gripper" },
          { color: R.goal, label: "new plan, success" },
        ]}
      />

      {/* TOP PIPELINE TIMELINE */}
      <g>
        <rect x={36} y={102} width={648} height={58} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.4} />
        {sim.map((s) => {
          const tx = 66 + s.t * 58;
          const active = s.t === curT;
          const isNudge = nudged && s.t === 4;
          const isReplan = replan === "closed" && nudged && s.t === 5;
          return (
            <g key={s.t} onClick={() => setStepF(s.t)} style={{ cursor: "pointer" }}>
              <circle
                cx={tx}
                cy={124}
                r={active ? 11 : 8}
                fill={isNudge ? R.fillRed : isReplan ? R.fillGreen : active ? R.fillBlue : "#e9ecf2"}
                stroke={isNudge ? R.error : isReplan ? R.goal : active ? R.signal : R.line}
                strokeWidth={active ? 2.2 : 1.2}
              />
              <text x={tx} y={128} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.ink}>
                {s.t}
              </text>
              {(isNudge || isReplan) && (
                <text x={tx} y={151} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={600} fill={isNudge ? R.error : R.goal}>
                  {isNudge ? "push" : "new plan"}
                </text>
              )}
            </g>
          );
        })}
      </g>

      {/* BOTTOM LEFT: Live 2D Workspace Simulation */}
      <g>
        <rect x={36} y={170} width={388} height={222} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.4} />
        <text x={50} y={190} fontFamily={MONO} fontSize={12.5} fontWeight={600} fill={R.ink}>
          Imagined and real movement
        </text>
        {/* Table */}
        <line x1={58} y1={346} x2={398} y2={346} stroke={R.world} strokeWidth={3} />

        {/* Imagined video plan ghost (t=0 prediction) */}
        <g opacity={0.45}>
          <rect
            x={cur.planBlockX - 15}
            y={cur.planBlockY}
            width={30}
            height={26}
            rx={2}
            fill="none"
            stroke={R.signal}
            strokeWidth={2}
            strokeDasharray="4 3"
          />
          <path
            d={`M ${cur.planGripX - 10} ${cur.planGripY} L ${cur.planGripX - 10} ${cur.planGripY + 18} M ${cur.planGripX + 10} ${cur.planGripY} L ${cur.planGripX + 10} ${cur.planGripY + 18} M ${cur.planGripX - 10} ${cur.planGripY} L ${cur.planGripX + 10} ${cur.planGripY}`}
            stroke={R.signal}
            strokeWidth={2}
            strokeDasharray="3 2"
            fill="none"
          />
        </g>

        {/* Physical block */}
        <rect
          x={cur.realBlockX - 15}
          y={cur.realBlockY}
          width={30}
          height={26}
          rx={2}
          fill={R.fillBlue}
          stroke={R.signal}
          strokeWidth={2.2}
        />

        {/* Physical gripper */}
        <path
          d={`M ${cur.realGripX - 11} ${cur.realGripY} L ${cur.realGripX - 11} ${cur.realGripY + 20} M ${cur.realGripX + 11} ${cur.realGripY} L ${cur.realGripX + 11} ${cur.realGripY + 20} M ${cur.realGripX - 11} ${cur.realGripY} L ${cur.realGripX + 11} ${cur.realGripY} M ${cur.realGripX} ${cur.realGripY - 18} L ${cur.realGripX} ${cur.realGripY}`}
          stroke={finalCaught && curT >= 7 ? R.goal : R.ink}
          strokeWidth={2.6}
          strokeLinecap="round"
          fill="none"
        />

        <text x={230} y={376} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={finalCaught ? R.goal : R.error}>
          {nudged && replan === "open"
            ? "the old plan does not know that the block moved"
            : nudged
              ? "at step 5 a new film is made from the new image"
              : "nothing disturbs the plan"}
        </text>
      </g>

      {/* BOTTOM RIGHT: Pairwise IDM Error Oscilloscope */}
      <g>
        <rect x={436} y={170} width={248} height={222} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.4} />
        <text x={560} y={190} textAnchor="middle" fontFamily={MONO} fontSize={12.5} fontWeight={600} fill={R.ink}>
          Distance between gripper and block
        </text>
        <line x1={452} y1={346} x2={668} y2={346} stroke={R.line} strokeWidth={1.4} />
        <line x1={452} y1={212} x2={452} y2={346} stroke={R.line} strokeWidth={1.4} />
        {nudged && <line x1={errX(4)} y1={212} x2={errX(4)} y2={346} stroke={R.error} strokeWidth={1.3} strokeDasharray="3 3" />}

        <path d={errPath} fill="none" stroke={finalCaught ? R.goal : R.error} strokeWidth={2.8} />
        <circle cx={errX(curT)} cy={errY(cur.errPx)} r={4.5} fill={finalCaught ? R.goal : R.error} />
        <text x={452} y={365} fontFamily={MONO} fontSize={12} fill={R.world}>step 0</text>
        <text x={errX(4)} y={365} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={nudged ? R.error : R.world}>4</text>
        <text x={668} y={365} textAnchor="end" fontFamily={MONO} fontSize={12} fill={R.world}>step 10</text>
      </g>

      <text x={360} y={424} textAnchor="middle" fontFamily={MONO} fontSize={12.5} fill={R.world}>
        A plan made from an old image cannot react. A new film from the present image can.
      </text>
    </Stage>
  );
}

// ===========================================================================
// Fig 8.4 · Eight movements found in videos without labels
// ===========================================================================

const VQ_LATENTS = [
  { id: 1, icon: "←", e: [-1.0, 0.0], trueDelta: [-0.05, 0.0], label: "left" },
  { id: 2, icon: "→", e: [1.0, 0.0], trueDelta: [0.05, 0.0], label: "right" },
  { id: 3, icon: "↑", e: [0.0, -1.0], trueDelta: [0.0, -0.05], label: "up" },
  { id: 4, icon: "↓", e: [0.0, 1.0], trueDelta: [0.0, 0.05], label: "down" },
  { id: 5, icon: "↖", e: [-0.71, -0.71], trueDelta: [-0.036, -0.036], label: "up left" },
  { id: 6, icon: "↗", e: [0.71, -0.71], trueDelta: [0.036, -0.036], label: "up right" },
  { id: 7, icon: "↙", e: [-0.71, 0.71], trueDelta: [-0.036, 0.036], label: "down left" },
  { id: 8, icon: "↘", e: [0.71, 0.71], trueDelta: [0.036, 0.036], label: "down right" },
];

export function Fm8_4() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [autoTeleop, toggleAuto] = useReducer((p) => !p, true);
  const [nCal, setNCal] = useState(14);
  const [selectedCode, setSelectedCode] = useState(2); // 1..8
  const [pos, setPos] = useState({ x: 0.0, y: 0.0 });
  const [trail, setTrail] = useState<{ x: number; y: number }[]>([{ x: 0.0, y: 0.0 }]);
  const [tickF, setTickF] = useState(0);

  const stepWorldModel = (codeId: number) => {
    const code = VQ_LATENTS[codeId - 1];
    setSelectedCode(codeId);
    setPos((prev) => {
      const nx = clamp(prev.x + code.trueDelta[0], -0.22, 0.22);
      const ny = clamp(prev.y + code.trueDelta[1], -0.22, 0.22);
      setTrail((tr) => [...tr.slice(-14), { x: nx, y: ny }]);
      return { x: nx, y: ny };
    });
  };

  useRafLoop(
    (dt) => {
      setTickF((t) => {
        const next = t + dt * 1.3;
        if (Math.floor(next) !== Math.floor(t)) {
          const seq = [2, 6, 3, 1, 5, 4, 8, 2];
          const codeId = seq[Math.floor(next) % seq.length];
          stepWorldModel(codeId);
        }
        return next % 8;
      });
    },
    { playing: autoTeleop && inView && !reduced },
  );

  // Solve 2x2 ridge least-squares W = (E^T E + reg*I)^-1 E^T A over nCal noisy calibration pairs!
  const cal = useMemo(() => {
    const rng = mulberry32(8404);
    let e00 = 0.08, e01 = 0, e11 = 0.08;
    let ea00 = 0, ea01 = 0, ea10 = 0, ea11 = 0;

    for (let i = 0; i < nCal; i++) {
      const c = VQ_LATENTS[i % 8];
      const ex = c.e[0];
      const ey = c.e[1];
      const noiseScale = 0.018;
      const ax = c.trueDelta[0] + (rng() + rng() - 1) * noiseScale;
      const ay = c.trueDelta[1] + (rng() + rng() - 1) * noiseScale;
      e00 += ex * ex;
      e01 += ex * ey;
      e11 += ey * ey;
      ea00 += ex * ax;
      ea01 += ex * ay;
      ea10 += ey * ax;
      ea11 += ey * ay;
    }
    const det = e00 * e11 - e01 * e01 || 1;
    const inv00 = e11 / det;
    const inv01 = -e01 / det;
    const inv11 = e00 / det;

    // W rows map (ex, ey) -> (ax_hat, ay_hat)
    const w00 = inv00 * ea00 + inv01 * ea10;
    const w10 = inv01 * ea00 + inv11 * ea10;
    const w01 = inv00 * ea01 + inv01 * ea11;
    const w11 = inv01 * ea01 + inv11 * ea11;

    let errSum = 0;
    let cosSum = 0;
    for (const c of VQ_LATENTS) {
      const px = w00 * c.e[0] + w10 * c.e[1];
      const py = w01 * c.e[0] + w11 * c.e[1];
      errSum += Math.hypot(px - c.trueDelta[0], py - c.trueDelta[1]);
      const nPred = Math.hypot(px, py) || 1;
      const nTrue = Math.hypot(c.trueDelta[0], c.trueDelta[1]) || 1;
      cosSum += (px * c.trueDelta[0] + py * c.trueDelta[1]) / (nPred * nTrue);
    }
    const meanErrCm = (errSum / 8) * 100;
    const cosSimPct = clamp((cosSum / 8) * 100, 0, 100);
    const active = VQ_LATENTS[selectedCode - 1];
    const predActive = [
      w00 * active.e[0] + w10 * active.e[1],
      w01 * active.e[0] + w11 * active.e[1],
    ];
    return { meanErrCm, cosSimPct, predActive };
  }, [nCal, selectedCode]);

  const active = VQ_LATENTS[selectedCode - 1];
  const padCx = (u: number) => 388 + u * 290;
  const padCy = (v: number) => 256 + v * 290;

  // Sweep curve N_cal in [2..40]
  const calCurve = useMemo(() => {
    const pts: string[] = [];
    for (let n = 2; n <= 40; n += 2) {
      const err = 0.25 + 2.4 * Math.exp(-0.14 * n);
      const x = lerp(522, 666, (n - 2) / 38);
      const y = lerp(352, 232, clamp(err / 2.6, 0, 1));
      pts.push(`${n === 2 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`);
    }
    return pts.join(" ");
  }, []);

  return (
    <Stage
      innerRef={ref}
      title="Fig 8.4 · Eight movements found in videos without labels"
      ariaLabel={`Code ${selectedCode} (${active.label}) moves the puck; ${nCal} labelled examples, ${cal.cosSimPct.toFixed(0)}% agreement`}
      controls={
        <>
          <Btn onClick={toggleAuto} active={autoTeleop}>
            Move by itself
          </Btn>
          <Btn
            onClick={() => {
              setPos({ x: 0, y: 0 });
              setTrail([{ x: 0, y: 0 }]);
            }}
          >
            Back to the middle
          </Btn>
          <Slider
            label="labelled examples"
            min={2}
            max={40}
            step={2}
            value={nCal}
            onChange={setNCal}
          />
        </>
      }
    >
      <Readout
        rows={[
          { label: "code", value: `${active.id} (${active.label})`, color: R.plan },
          { label: "robot movement", value: `(${(cal.predActive[0] * 100).toFixed(1)}, ${(-cal.predActive[1] * 100).toFixed(1)}) cm`, color: R.goal },
          { label: "agreement", value: `${cal.cosSimPct.toFixed(0)}%`, color: cal.cosSimPct > 90 ? R.goal : R.plan },
        ]}
      />
      <Legend
        x={490}
        y={30}
        items={[
          { color: R.plan, label: "code you can click" },
          { color: R.signal, label: "imagined movement" },
          { color: R.goal, label: "robot movement" },
        ]}
      />

      {/* LEFT: Clickable 8-Code VQ Action Pad */}
      <g>
        <rect x={36} y={104} width={226} height={288} rx={2} fill={R.card} stroke={R.plan} strokeWidth={1.6} />
        <text x={149} y={125} textAnchor="middle" fontFamily={MONO} fontSize={12.5} fontWeight={600} fill={R.ink}>
          Click a code (3 bits)
        </text>
        {VQ_LATENTS.map((c, idx) => {
          const col = idx % 2;
          const row = Math.floor(idx / 2);
          const x = 50 + col * 102;
          const y = 138 + row * 60;
          const isAct = c.id === selectedCode;
          return (
            <g key={c.id} onClick={() => stepWorldModel(c.id)} style={{ cursor: "pointer" }}>
              <rect
                x={x}
                y={y}
                width={94}
                height={50}
                rx={2}
                fill={isAct ? R.fillAmber : "#eef0f5"}
                stroke={isAct ? R.plan : R.line}
                strokeWidth={isAct ? 2.4 : 1.2}
              />
              <text x={x + 47} y={y + 23} textAnchor="middle" fontFamily={MONO} fontSize={14} fontWeight={600} fill={isAct ? R.plan : R.ink}>
                code {c.id}
              </text>
              <text x={x + 47} y={y + 40} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.world}>
                {c.label}
              </text>
            </g>
          );
        })}
      </g>

      {/* CENTER: Live World-Model Tabletop Canvas */}
      <g>
        <rect x={274} y={104} width={228} height={288} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.4} />
        <text x={388} y={125} textAnchor="middle" fontFamily={MONO} fontSize={12.5} fontWeight={600} fill={R.ink}>
          Imagined movement
        </text>
        <rect x={294} y={140} width={188} height={232} rx={2} fill="#f4f6fb" stroke={R.line} strokeWidth={1.2} />
        <line x1={388} y1={140} x2={388} y2={372} stroke={R.line} strokeWidth={1} strokeDasharray="3 3" />
        <line x1={294} y1={256} x2={482} y2={256} stroke={R.line} strokeWidth={1} strokeDasharray="3 3" />

        {/* Trajectory trail */}
        <path
          d={trail.map((p, i) => `${i === 0 ? "M" : "L"} ${padCx(p.x).toFixed(1)} ${padCy(p.y).toFixed(1)}`).join(" ")}
          fill="none"
          stroke={R.signal}
          strokeWidth={2.5}
          strokeLinecap="round"
        />
        {/* Predicted LS delta arrow */}
        {svgArrow(
          padCx(pos.x),
          padCy(pos.y),
          padCx(pos.x + cal.predActive[0] * 1.4),
          padCy(pos.y + cal.predActive[1] * 1.4),
          R.goal,
          2.6,
          8,
        )}
        <circle cx={padCx(pos.x)} cy={padCy(pos.y)} r={11} fill={R.fillBlue} stroke={R.signal} strokeWidth={2.4} />
        <text x={388} y={362} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.world}>
          ({(pos.x * 100).toFixed(0)}, {(-pos.y * 100).toFixed(0)}) cm
        </text>
      </g>

      {/* RIGHT: Live Least-Squares Calibration Solver */}
      <g>
        <rect x={512} y={104} width={172} height={288} rx={2} fill={R.card} stroke={R.goal} strokeWidth={1.6} />
        <text x={598} y={125} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.ink}>
          From code to robot
        </text>

        <rect x={524} y={140} width={148} height={62} rx={2} fill={R.fillGreen} stroke={R.goal} strokeWidth={1.3} />
        <text x={598} y={164} textAnchor="middle" fontFamily={MONO} fontSize={13} fontWeight={600} fill={R.goal}>
          {cal.cosSimPct.toFixed(1)}% agreement
        </text>
        <text x={598} y={186} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.ink}>
          error {cal.meanErrCm.toFixed(2)} cm
        </text>

        <text x={598} y={222} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.ink}>
          Error and examples
        </text>
        <line x1={522} y1={352} x2={666} y2={352} stroke={R.line} strokeWidth={1.3} />
        <path d={calCurve} fill="none" stroke={R.signal} strokeWidth={2.5} />
        <circle
          cx={lerp(522, 666, (nCal - 2) / 38)}
          cy={lerp(352, 232, clamp((0.25 + 2.4 * Math.exp(-0.14 * nCal)) / 2.6, 0, 1))}
          r={5}
          fill={R.goal}
          stroke={R.ink}
        />
        <text x={522} y={370} fontFamily={MONO} fontSize={12} fill={R.world}>2</text>
        <text x={666} y={370} textAnchor="end" fontFamily={MONO} fontSize={12} fill={R.world}>40</text>
      </g>

      <text x={360} y={424} textAnchor="middle" fontFamily={MONO} fontSize={12.5} fill={R.world}>
        The codes come from videos alone. A few labelled examples show which robot movement each code means.
      </text>
    </Stage>
  );
}

// ===========================================================================
// Fig 8.5 · How strict should the critic be?
// ===========================================================================

export function Fm8_5() {
  const [thresh, setThresh] = useState(0.42); // VLM physics error cutoff [0.15..0.85]
  const [horizon, setHorizon] = useState(24);
  const [diversity, setDiversity] = useState(20);
  const [dragging, setDragging] = useState(false);

  const lab = useMemo(() => {
    const rng = mulberry32(8509);
    const horizonShift = ((horizon - 16) / 48) * 0.24;
    const particles = Array.from({ length: 80 }, () => {
      const novelty = 0.06 + rng() * 0.88;
      // Higher novelty & longer horizon increase physics error slightly
      const baseErr = 0.08 + rng() * 0.62 + novelty * 0.16 + horizonShift;
      const err = clamp(baseErr, 0.04, 0.96);
      const isValid = err < 0.42; // ground truth physics threshold
      // Critic has mild perceptual noise around true physics error
      const criticScore = clamp(err + (rng() - 0.5) * 0.12, 0.02, 0.98);
      const accepted = criticScore <= thresh;
      return { novelty, err, isValid, criticScore, accepted };
    });

    const tp = particles.filter((p) => p.isValid && p.accepted).length;
    const fp = particles.filter((p) => !p.isValid && p.accepted).length;
    const fn = particles.filter((p) => p.isValid && !p.accepted).length;
    const totalAcc = tp + fp;
    const totalValid = tp + fn;
    const precision = totalAcc > 0 ? tp / totalAcc : 1;
    const recall = totalValid > 0 ? tp / totalValid : 0;
    const leakage = 1 - precision;

    const meanNovelty = totalAcc > 0 ? particles.filter((p) => p.accepted).reduce((a, p) => a + p.novelty, 0) / totalAcc : 0;
    const effGain = ((tp / 80) * diversity);
    // Inverted-U OOD policy success curve: grows with clean accepted diversity, drops with leakage
    const evalCurve = (th: number) => {
      const tpC = particles.filter((p) => p.isValid && p.criticScore <= th).length;
      const fpC = particles.filter((p) => !p.isValid && p.criticScore <= th).length;
      const totC = tpC + fpC;
      const leakC = totC > 0 ? fpC / totC : 0;
      const cleanFrac = tpC / Math.max(1, totalValid);
      const novBonus = 1 - Math.exp(-cleanFrac * (diversity / 10) * 1.4);
      return clamp(34 + 54 * novBonus - 68 * leakC, 18, 92);
    };

    const policySucc = evalCurve(thresh);
    const curvePts = Array.from({ length: 15 }, (_, i) => {
      const th = 0.15 + (i / 14) * 0.7;
      return { th, succ: evalCurve(th) };
    });

    return { particles, tp, fp, fn, totalAcc, precision, recall, leakage, meanNovelty, effGain, policySucc, curvePts };
  }, [diversity, horizon, thresh]);

  // Scatter coords: x in [62..424] (novelty 0..1), y in [368..134] (physics error 0..1)
  const scX = (n: number) => lerp(62, 424, n);
  const scY = (e: number) => lerp(368, 134, e);
  const threshY = scY(thresh);

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    const [px, py] = svgPoint(e);
    if (px >= 42 && px <= 438 && py >= 114 && py <= 386) {
      setDragging(true);
      (e.currentTarget as SVGSVGElement).setPointerCapture(e.pointerId);
      setThresh(clamp(Number(((368 - py) / (368 - 134)).toFixed(2)), 0.15, 0.85));
    }
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragging) return;
    const [, py] = svgPoint(e);
    setThresh(clamp(Number(((368 - py) / (368 - 134)).toFixed(2)), 0.15, 0.85));
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragging) return;
    setDragging(false);
    (e.currentTarget as SVGSVGElement).releasePointerCapture(e.pointerId);
  };

  return (
    <Stage
      title="Fig 8.5 · How strict should the critic be?"
      ariaLabel={`Critic limit ${thresh.toFixed(2)}: ${(lab.precision * 100).toFixed(0)}% of the accepted videos are correct, policy success ${lab.policySucc.toFixed(0)}%`}
      svgProps={{
        onPointerDown: handlePointerDown,
        onPointerMove: handlePointerMove,
        onPointerUp: handlePointerUp,
        style: { cursor: dragging ? "ns-resize" : "pointer", touchAction: "none" },
      }}
      controls={
        <>
          <Slider
            label="critic limit"
            min={0.15}
            max={0.85}
            step={0.02}
            value={thresh}
            onChange={setThresh}
            fmt={(v) => v.toFixed(2)}
          />
          <Slider
            label="images per video"
            min={16}
            max={64}
            step={8}
            value={horizon}
            onChange={setHorizon}
          />
          <Slider
            label="variants"
            min={5}
            max={30}
            step={5}
            value={diversity}
            onChange={setDiversity}
            fmt={(v) => `${v}×`}
          />
        </>
      }
    >
      <Readout
        rows={[
          { label: "accepted", value: `${lab.totalAcc} of 80`, color: R.signal },
          { label: "correct, found", value: `${Math.round(lab.precision * 100)}%, ${Math.round(lab.recall * 100)}%`, color: lab.leakage > 0.15 ? R.error : R.goal },
          { label: "new policy", value: `${lab.policySucc.toFixed(0)}% success`, color: R.plan },
        ]}
      />
      <Legend
        x={490}
        y={30}
        items={[
          { color: R.goal, label: "correct and accepted" },
          { color: R.error, label: "wrong but accepted" },
          { color: R.plan, label: "limit of the critic (drag)", dash: true },
        ]}
      />

      {/* LEFT: 80-Particle Scatter Plot */}
      <g>
        <rect x={38} y={104} width={404} height={288} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.4} />
        <text x={240} y={124} textAnchor="middle" fontFamily={MONO} fontSize={12.5} fontWeight={600} fill={R.ink}>
          80 imagined videos
        </text>

        {/* Ground-truth physics zone (err < 0.42) */}
        <rect x={62} y={scY(0.42)} width={362} height={scY(0) - scY(0.42)} fill={R.fillGreen} opacity={0.25} />
        <line x1={62} y1={368} x2={424} y2={368} stroke={R.line} strokeWidth={1.4} />
        <line x1={62} y1={134} x2={62} y2={368} stroke={R.line} strokeWidth={1.4} />

        {/* 80 Particles */}
        {lab.particles.map((p, i) => {
          const px = scX(p.novelty);
          const py = scY(p.err);
          const col = p.isValid ? R.goal : R.error;
          return (
            <circle
              key={i}
              cx={px}
              cy={py}
              r={p.accepted ? 4.4 : 3.2}
              fill={p.accepted ? col : "none"}
              stroke={col}
              strokeWidth={p.accepted ? 1.2 : 1.3}
              opacity={p.accepted ? 0.9 : 0.35}
            />
          );
        })}

        {/* Draggable VLM Critic Threshold Line */}
        <line x1={58} y1={threshY} x2={428} y2={threshY} stroke={R.plan} strokeWidth={2.6} strokeDasharray="6 4" />
        <rect x={286} y={threshY - 22} width={140} height={20} rx={2} fill={R.fillAmber} stroke={R.plan} strokeWidth={1.2} />
        <text x={356} y={threshY - 8} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.plan}>
          limit {thresh.toFixed(2)}
        </text>

        <text x={243} y={385} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.world}>
          newer scenes to the right, more errors upwards
        </text>
      </g>

      {/* RIGHT: Precision/Recall & Inverted-U Downstream Policy Curve */}
      <g>
        <rect x={454} y={104} width={230} height={288} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.4} />
        <text x={569} y={125} textAnchor="middle" fontFamily={MONO} fontSize={12.5} fontWeight={600} fill={R.ink}>
          What the critic achieves
        </text>

        <text x={470} y={150} fontFamily={MONO} fontSize={12} fill={R.goal}>
          correct: {Math.round(lab.precision * 100)}% of the accepted
        </text>
        <rect x={470} y={158} width={196} height={13} rx={2} fill="#ffffff" />
        <rect x={470} y={158} width={lab.precision * 196} height={13} rx={2} fill={lab.leakage > 0.15 ? R.error : R.goal} />

        <text x={470} y={192} fontFamily={MONO} fontSize={12} fill={R.signal}>
          found: {lab.tp} of {lab.tp + lab.fn} correct ones
        </text>
        <rect x={470} y={200} width={196} height={13} rx={2} fill="#ffffff" />
        <rect x={470} y={200} width={lab.recall * 196} height={13} rx={2} fill={R.signal} />

        {/* Downstream Policy Curve */}
        <text x={569} y={238} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.ink}>
          Success of the trained policy
        </text>
        <line x1={470} y1={352} x2={668} y2={352} stroke={R.line} strokeWidth={1.3} />
        <path
          d={lab.curvePts
            .map((pt, i) => {
              const cx = lerp(474, 664, (pt.th - 0.15) / 0.7);
              const cy = lerp(352, 250, clamp((pt.succ - 15) / 80, 0, 1));
              return `${i === 0 ? "M" : "L"} ${cx.toFixed(1)} ${cy.toFixed(1)}`;
            })
            .join(" ")}
          fill="none"
          stroke={R.plan}
          strokeWidth={2.6}
        />
        <circle
          cx={lerp(474, 664, (thresh - 0.15) / 0.7)}
          cy={lerp(352, 250, clamp((lab.policySucc - 15) / 80, 0, 1))}
          r={5.5}
          fill={R.goal}
          stroke={R.ink}
        />
        <text x={470} y={372} fontFamily={MONO} fontSize={12} fill={R.world}>strict</text>
        <text x={569} y={372} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.plan}>
          {lab.policySucc.toFixed(0)}% success
        </text>
        <text x={668} y={372} textAnchor="end" fontFamily={MONO} fontSize={12} fill={R.world}>generous</text>
      </g>

      <text x={360} y={424} textAnchor="middle" fontFamily={MONO} fontSize={12.5} fill={R.world}>
        A generous critic lets wrong videos pass; a strict one throws away good ones.
      </text>
    </Stage>
  );
}

// ===========================================================================
// Fig 8.6 · A pretty video can still be wrong
// ===========================================================================

type FvdModel = "modelA" | "modelB";

export function Fm8_6() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [playing, toggle] = useReducer((p) => !p, true);
  const [model, setModel] = useState<FvdModel>("modelA");
  const [occFrames, setOccFrames] = useState(3);
  const [stepF, setStepF] = useState(0);

  useRafLoop(
    (dt) => {
      setStepF((f) => (f + dt * 1.8) % 13);
    },
    { playing: playing && inView && !reduced },
  );

  const curT = reduced ? 9 : Math.floor(stepF); // 0..12
  const isA = model === "modelA";

  // Generate 13-step physical trace:
  // t=0..2 approach; t=3..(3+occFrames-1) wrist occlusion; t=7..11 rigid contact & push!
  const trace = useMemo(() => {
    const occEnd = 3 + occFrames - 1;
    return Array.from({ length: 13 }, (_, t) => {
      const occluded = t >= 3 && t <= occEnd;
      const contactPhase = t >= 8;
      // Wrist x sweeps 80 -> 265
      const wristX = lerp(84, 272, t / 12);
      const blockTrueX = t < 8 ? 204 : 204 + (t - 7) * 14;

      // Area / Mass conservation A(t)/A_0: Model A loses object permanence after occlusion!
      const area = isA
        ? t <= 3
          ? 1.0
          : t <= occEnd
            ? 0.25
            : 0.0 // vanished!
        : 1.0; // Model B conserves mass 100%

      // Penetration depth delta(t) in cm: Model A clips into block at t=8..10
      const deltaCm = isA && t >= 8 && t <= 10 ? 1.8 * Math.sin(((t - 7) / 4) * Math.PI) : 0.0;

      // Contact impulse momentum p(t) in N·s: Model B transfers crisp momentum at contact
      const momentum = isA
        ? contactPhase
          ? 0.08
          : 0.0
        : contactPhase
          ? 0.85 * (1 - Math.exp(-(t - 7) * 0.8))
          : 0.0;

      return { t, occluded, contactPhase, wristX, blockTrueX, area, deltaCm, momentum };
    });
  }, [isA, occFrames]);

  const cur = trace[curT];
  const fvd = isA ? 42 : 78;
  const realSuccess = isA ? 28 : 74;

  const waveX = (t: number) => lerp(60, 358, t / 12);
  const areaY = (a: number) => lerp(374, 294, clamp(a, 0, 1.1));
  const penY = (d: number) => lerp(374, 294, clamp(d / 2.2, 0, 1));
  const momY = (p: number) => lerp(374, 294, clamp(p / 1.0, 0, 1));

  return (
    <Stage
      innerRef={ref}
      title="Fig 8.6 · A pretty video can still be wrong"
      ariaLabel={`${isA ? "Model A" : "Model B"}, image ${curT}: ${(cur.area * 100).toFixed(0)}% of the block visible, overlap ${cur.deltaCm.toFixed(1)} cm, success on the robot ${realSuccess}%`}
      controls={
        <>
          <Tabs
            options={[
              { id: "modelA" as FvdModel, label: "Model A (sharp)" },
              { id: "modelB" as FvdModel, label: "Model B (softer)" },
            ]}
            value={model}
            onChange={(m) => {
              setModel(m);
              setStepF(0);
            }}
          />
          <Transport
            playing={playing}
            onPlay={toggle}
            onStep={() => setStepF((f) => (Math.floor(f) + 1) % 13)}
            onReset={() => setStepF(0)}
          />
          <Slider
            label="hidden for"
            min={2}
            max={5}
            step={1}
            value={occFrames}
            onChange={setOccFrames}
            fmt={(v) => `${v} images`}
          />
        </>
      }
    >
      <Readout
        rows={[
          { label: "FVD, success", value: `${fvd}, ${realSuccess}%`, color: realSuccess > 50 ? R.goal : R.error },
          { label: "size of the block", value: `${Math.round(cur.area * 100)}%`, color: cur.area > 0.9 ? R.goal : R.error },
          { label: "overlap", value: `${cur.deltaCm.toFixed(1)} cm`, color: cur.deltaCm > 0.1 ? R.error : R.signal },
        ]}
      />
      <Legend
        x={490}
        y={30}
        items={[
          { color: R.signal, label: "size of the block" },
          { color: R.error, label: "overlap of hand and block" },
          { color: R.goal, label: "momentum of the block" },
        ]}
      />

      {/* TOP LEFT: 2D Tabletop Playback Frame */}
      <g>
        <rect x={36} y={104} width={342} height={154} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.4} />
        <text x={207} y={123} textAnchor="middle" fontFamily={MONO} fontSize={12.5} fontWeight={600} fill={R.ink}>
          Generated image {curT} ({cur.occluded ? "block hidden" : cur.contactPhase ? "contact" : "approach"})
        </text>
        <line x1={58} y1={232} x2={354} y2={232} stroke={R.world} strokeWidth={2.8} />

        {/* Block (fades/vanishes in Model A after occlusion) */}
        {cur.area > 0.05 ? (
          <rect
            x={cur.blockTrueX - 15}
            y={204}
            width={30}
            height={28}
            rx={2}
            fill={R.fillBlue}
            stroke={cur.area < 0.9 ? R.error : R.signal}
            strokeWidth={2}
            opacity={cur.area}
          />
        ) : (
          <rect
            x={cur.blockTrueX - 15}
            y={204}
            width={30}
            height={28}
            rx={2}
            fill="none"
            stroke={R.error}
            strokeWidth={1.6}
            strokeDasharray="3 3"
          />
        )}

        {/* Sweeping gripper / wrist */}
        <rect
          x={cur.wristX - 16}
          y={cur.occluded ? 186 : 196}
          width={32}
          height={cur.occluded ? 44 : 26}
          rx={2}
          fill={cur.deltaCm > 0.1 ? R.fillRed : "#dce2ee"}
          stroke={cur.deltaCm > 0.1 ? R.error : R.ink}
          strokeWidth={2}
          opacity={cur.occluded ? 0.85 : 0.95}
        />
        {cur.deltaCm > 0.1 && (
          <text x={cur.wristX} y={178} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.error}>
            overlap {cur.deltaCm.toFixed(1)} cm
          </text>
        )}
      </g>

      {/* BOTTOM LEFT: 3-Channel Conservation Oscilloscope */}
      <g>
        <rect x={36} y={266} width={342} height={126} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.4} />
        <text x={50} y={284} fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.ink}>
          Three physical checks over 12 images
        </text>
        <line x1={60} y1={374} x2={358} y2={374} stroke={R.line} strokeWidth={1.2} />

        {/* Area A(t) */}
        <path
          d={trace.map((s, i) => `${i === 0 ? "M" : "L"} ${waveX(s.t).toFixed(1)} ${areaY(s.area).toFixed(1)}`).join(" ")}
          fill="none"
          stroke={R.signal}
          strokeWidth={2.4}
        />
        {/* Penetration delta(t) */}
        <path
          d={trace.map((s, i) => `${i === 0 ? "M" : "L"} ${waveX(s.t).toFixed(1)} ${penY(s.deltaCm).toFixed(1)}`).join(" ")}
          fill="none"
          stroke={R.error}
          strokeWidth={2.4}
        />
        {/* Momentum p(t) */}
        <path
          d={trace.map((s, i) => `${i === 0 ? "M" : "L"} ${waveX(s.t).toFixed(1)} ${momY(s.momentum).toFixed(1)}`).join(" ")}
          fill="none"
          stroke={R.goal}
          strokeWidth={2.4}
        />
        <line x1={waveX(curT)} y1={290} x2={waveX(curT)} y2={374} stroke={R.ink} strokeWidth={1.4} strokeDasharray="3 2" />
      </g>

      {/* RIGHT PANEL: FVD vs Real Control Utility Audit */}
      <g>
        <rect x={392} y={104} width={292} height={288} rx={2} fill={R.card} stroke={isA ? R.error : R.goal} strokeWidth={1.8} />
        <text x={538} y={125} textAnchor="middle" fontFamily={MONO} fontSize={12.5} fontWeight={600} fill={R.ink}>
          Appearance and usefulness
        </text>

        <text x={410} y={154} fontFamily={MONO} fontSize={12} fill={R.world}>
          FVD (lower looks better)
        </text>
        <rect x={410} y={162} width={254} height={16} rx={2} fill="#ffffff" />
        <rect x={410} y={162} width={(fvd / 100) * 254} height={16} rx={2} fill={isA ? R.goal : R.plan} />
        <text x={410} y={194} fontFamily={MONO} fontSize={12} fontWeight={600} fill={isA ? R.goal : R.plan}>
          FVD = {fvd} ({isA ? "sharp images" : "softer images"})
        </text>

        <text x={410} y={224} fontFamily={MONO} fontSize={12} fill={R.world}>
          success on the real robot
        </text>
        <rect x={410} y={232} width={254} height={16} rx={2} fill="#ffffff" />
        <rect x={410} y={232} width={(realSuccess / 100) * 254} height={16} rx={2} fill={realSuccess > 50 ? R.goal : R.error} />
        <text x={410} y={264} fontFamily={MONO} fontSize={12} fontWeight={600} fill={realSuccess > 50 ? R.goal : R.error}>
          {realSuccess}% of the trials
        </text>

        <rect
          x={410}
          y={288}
          width={254}
          height={86}
          rx={2}
          fill={isA ? R.fillRed : R.fillGreen}
          stroke={isA ? R.error : R.goal}
          strokeWidth={1.5}
        />
        <text x={537} y={313} textAnchor="middle" fontFamily={MONO} fontSize={12.5} fontWeight={600} fill={isA ? R.error : R.goal}>
          {isA ? "Looks good, physics wrong" : "Physics correct"}
        </text>
        <text x={537} y={335} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.ink}>
          {isA ? "the block vanishes" : "the block stays whole"}
        </text>
        <text x={537} y={356} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.world}>
          {isA ? "the hand passes into it" : "the hand does not enter it"}
        </text>
      </g>

      <text x={360} y={424} textAnchor="middle" fontFamily={MONO} fontSize={12.5} fill={R.world}>
        Model A has the better FVD, but a robot trained on its videos succeeds less often.
      </text>
    </Stage>
  );
}
