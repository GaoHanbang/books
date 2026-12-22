"use client";

import { useReducer, useRef, useState } from "react";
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
  approach,
  clamp,
  lerp,
  mulberry32,
} from "../kit";

// ===========================================================================
// Fig 10.1 · Five ways to join acting and foreseeing
// Animated forward signal + backward gradient particles, clickable block
// inspector, and live Training vs Inference GFLOPs & latency breakdown.
// ===========================================================================

type TopoId = "flare" | "search" | "susie" | "uva" | "worldvla";
type BlockKey = "obs" | "trunk" | "world" | "action";

type TopoSpec = {
  label: string;
  formula: string;
  prunedAtInfer: boolean;
  trainMs: number;
  inferMs: number;
  flops: { vis: number; trunk: number; worldTrain: number; worldInfer: number; act: number };
  blocks: Record<BlockKey, { title: string; note: string }>;
};

const TOPO_SPECS: Record<TopoId, TopoSpec> = {
  flare: {
    label: "FLARE (GR00T N1.5)",
    formula: "learn the action and a description of the future together, use only the action",
    prunedAtInfer: true,
    trainMs: 88,
    inferMs: 64,
    flops: { vis: 24, trunk: 58, worldTrain: 32, worldInfer: 0, act: 12 },
    blocks: {
      obs: { title: "Image and instruction", note: "The camera image and the words become tokens." },
      trunk: { title: "Shared network", note: "Works on action and future at the same time." },
      world: { title: "Description of the future", note: "A fixed image model describes the real future image. It is removed after training." },
      action: { title: "Action", note: "New movements every 64 ms, shaped by what was learned about the future." },
    },
  },
  search: {
    label: "search among M proposals",
    formula: "propose M movements, imagine each result, carry out the best",
    prunedAtInfer: false,
    trainMs: 140,
    inferMs: 125,
    flops: { vis: 22, trunk: 44, worldTrain: 48, worldInfer: 96, act: 36 },
    blocks: {
      obs: { title: "Image and state", note: "The camera image becomes a compact state for the world model." },
      trunk: { title: "Policy", note: "Draws M different movements from different random numbers." },
      world: { title: "World model and critic", note: "Imagines the result of every movement and gives it a value." },
      action: { title: "Best movement", note: "Chosen after about 125 to 250 ms, so 4 to 8 times per second." },
    },
  },
  susie: {
    label: "SuSIE, UniPi",
    formula: "first an image of the goal, then movements that lead to it",
    prunedAtInfer: false,
    trainMs: 160,
    inferMs: 70,
    flops: { vis: 18, trunk: 38, worldTrain: 110, worldInfer: 85, act: 14 },
    blocks: {
      obs: { title: "Image and instruction", note: "Used by the slow image model and by the fast policy." },
      trunk: { title: "Two speeds", note: "Separates what the scene should look like from how the arm moves." },
      world: { title: "Goal image, once per second", note: "A diffusion model draws the scene as it should look soon." },
      action: { title: "Fast movements", note: "A fast policy moves towards the latest goal image." },
    },
  },
  uva: {
    label: "GR-2, UVA",
    formula: "learn video and action in one network, leave the video out at work",
    prunedAtInfer: true,
    trainMs: 255,
    inferMs: 95,
    flops: { vis: 26, trunk: 72, worldTrain: 120, worldInfer: 0, act: 18 },
    blocks: {
      obs: { title: "Compressed video", note: "Earlier images and the instruction, compressed." },
      trunk: { title: "Shared network", note: "Learns from videos how things move in space." },
      world: { title: "Video", note: "UVA leaves out this part on the robot and saves much time." },
      action: { title: "Action", note: "Needs about 95 ms and still profits from the training on video." },
    },
  },
  worldvla: {
    label: "WorldVLA",
    formula: "one sequence: image, action, image, action, ...",
    prunedAtInfer: false,
    trainMs: 200,
    inferMs: 170,
    flops: { vis: 30, trunk: 135, worldTrain: 95, worldInfer: 95, act: 8 },
    blocks: {
      obs: { title: "Image and action tokens", note: "97.3% of the tokens describe images." },
      trunk: { title: "One transformer", note: "Actions may look at images, but not at earlier actions." },
      world: { title: "Next image", note: "The model predicts the next image token by token." },
      action: { title: "Next action", note: "Each action is based on the images again, in about 170 ms." },
    },
  },
};

export function Fm10_1() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [playing, togglePlay] = useReducer((p) => !p, true);
  const [topo, setTopo] = useState<TopoId>("flare");
  const [mode, setMode] = useState<"train" | "infer">("train");
  const [selBlock, setSelBlock] = useState<BlockKey>("world");
  const [tAnim, setTAnim] = useState(0);

  useRafLoop(
    (dt) => {
      setTAnim((t) => (t + dt * 0.75) % 1);
    },
    { playing: playing && inView && !reduced },
  );

  const spec = TOPO_SPECS[topo];
  const auxPruned = mode === "infer" && spec.prunedAtInfer;
  const worldFlop = mode === "train" ? spec.flops.worldTrain : spec.flops.worldInfer;
  const totalFlop = spec.flops.vis + spec.flops.trunk + worldFlop + spec.flops.act;
  const curMs = mode === "train" ? spec.trainMs : spec.inferMs;
  const phase = reduced ? 0.45 : tAnim;

  // Particle helper along linear segment
  const renderParticles = (
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    color: string,
    count: number,
    reverse = false,
  ) => {
    return Array.from({ length: count }, (_, i) => {
      const raw = (phase + i / count) % 1;
      const u = reverse ? 1 - raw : raw;
      return (
        <circle
          key={`${color}-${i}-${reverse ? "r" : "f"}`}
          cx={lerp(x1, x2, u)}
          cy={lerp(y1, y2, u)}
          r={4}
          fill={color}
          stroke={R.ink}
          strokeWidth={0.8}
        />
      );
    });
  };

  const blockInfo = spec.blocks[selBlock];

  return (
    <Stage
      innerRef={ref}
      title="Fig 10.1 · Five ways to join acting and foreseeing"
      ariaLabel="Five network designs compared: which parts work in training, which on the robot, and how much computing they need"
      controls={
        <>
          <Tabs
            options={[
              { id: "flare", label: "FLARE" },
              { id: "search", label: "Search" },
              { id: "susie", label: "SuSIE" },
              { id: "uva", label: "GR-2, UVA" },
              { id: "worldvla", label: "WorldVLA" },
            ]}
            value={topo}
            onChange={setTopo}
          />
          <Tabs
            options={[
              { id: "train", label: "Training" },
              { id: "infer", label: "On the robot" },
            ]}
            value={mode}
            onChange={setMode}
          />
          <Btn onClick={togglePlay}>{playing ? "Pause" : "Play"}</Btn>
        </>
      }
    >
      <Readout
        x={24}
        y={32}
        rows={[
          { label: "method", value: spec.label, color: R.signal },
          { label: "work", value: `${totalFlop} billion operations, ${curMs} ms`, color: auxPruned ? R.goal : R.plan },
          { label: "future part", value: auxPruned ? "removed" : mode === "train" ? "is trained" : "works on the robot too", color: auxPruned ? R.goal : R.plan },
        ]}
      />
      <Legend
        x={490}
        y={20}
        items={[
          { color: R.signal, label: "from input to output" },
          { color: R.goal, label: "corrections in training" },
          { color: R.plan, label: "future" },
          { color: R.world, label: "removed part", dash: true },
        ]}
      />

      {/* Left Computational Graph */}
      <rect x={32} y={102} width={416} height={204} rx={2} fill="none" stroke={R.line} />
      <text x={44} y={120} fontFamily={MONO} fontSize={12} fill={R.world}>
        Click a part to read about it
      </text>

      {/* Obs Block */}
      <g onClick={() => setSelBlock("obs")} style={{ cursor: "pointer" }}>
        <rect
          x={44}
          y={166}
          width={86}
          height={68}
          rx={2}
          fill={R.world}
          fillOpacity={selBlock === "obs" ? 0.24 : 0.1}
          stroke={selBlock === "obs" ? R.ink : R.world}
          strokeWidth={selBlock === "obs" ? 2.2 : 1.4}
        />
        <text x={87} y={196} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={700} fill={R.ink}>
          Input
        </text>
        <text x={87} y={216} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.world}>
          {spec.flops.vis} billion
        </text>
      </g>

      {/* Obs -> Trunk */}
      {svgArrow(130, 200, 162, 200, R.signal, 2.2, 7)}
      {renderParticles(130, 200, 160, 200, R.signal, 2)}

      {/* Trunk Block */}
      <g onClick={() => setSelBlock("trunk")} style={{ cursor: "pointer" }}>
        <rect
          x={164}
          y={156}
          width={108}
          height={88}
          rx={2}
          fill={R.signal}
          fillOpacity={selBlock === "trunk" ? 0.25 : 0.13}
          stroke={R.signal}
          strokeWidth={selBlock === "trunk" ? 2.5 : 1.6}
        />
        <text x={218} y={192} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={700} fill={R.signal}>
          Network
        </text>
        <text x={218} y={212} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.ink}>
          {topo === "susie" ? "two speeds" : topo === "worldvla" ? "token by token" : "shared"}
        </text>
        <text x={218} y={232} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.world}>
          {spec.flops.trunk} billion
        </text>
      </g>

      {/* Trunk -> World Branch */}
      <line
        x1={272}
        y1={178}
        x2={316}
        y2={150}
        stroke={auxPruned ? R.world : R.plan}
        strokeWidth={auxPruned ? 1.4 : 2.3}
        strokeDasharray={auxPruned ? "4 3" : undefined}
        opacity={auxPruned ? 0.4 : 1}
      />
      {!auxPruned && renderParticles(272, 178, 316, 150, R.plan, 2)}
      {mode === "train" && renderParticles(272, 186, 316, 158, R.goal, 2, true)}

      <g onClick={() => setSelBlock("world")} style={{ cursor: "pointer" }}>
        <rect
          x={316}
          y={116}
          width={120}
          height={68}
          rx={2}
          fill={auxPruned ? R.world : R.plan}
          fillOpacity={auxPruned ? 0.05 : selBlock === "world" ? 0.25 : 0.14}
          stroke={selBlock === "world" ? R.ink : auxPruned ? R.world : R.plan}
          strokeWidth={selBlock === "world" ? 2.3 : 1.5}
          strokeDasharray={auxPruned ? "5 3" : undefined}
        />
        <text x={376} y={142} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={700} fill={auxPruned ? R.world : R.plan}>
          Future
        </text>
        <text x={376} y={162} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.ink}>
          {auxPruned ? "removed" : `${worldFlop} billion`}
        </text>
      </g>

      {/* Trunk -> Action Branch */}
      {svgArrow(272, 224, 314, 252, R.goal, 2.3, 7)}
      {renderParticles(272, 224, 314, 252, R.signal, 2)}
      <g onClick={() => setSelBlock("action")} style={{ cursor: "pointer" }}>
        <rect
          x={316}
          y={224}
          width={120}
          height={68}
          rx={2}
          fill={R.goal}
          fillOpacity={selBlock === "action" ? 0.26 : 0.14}
          stroke={selBlock === "action" ? R.ink : R.goal}
          strokeWidth={selBlock === "action" ? 2.3 : 1.6}
        />
        <text x={376} y={250} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={700} fill={R.goal}>
          Action
        </text>
        <text x={376} y={270} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.ink}>
          {spec.flops.act} billion
        </text>
      </g>

      {/* Right Panel: GFLOPs & Latency Breakdown */}
      <rect x={458} y={102} width={230} height={204} rx={2} fill="none" stroke={R.line} />
      <text x={470} y={122} fontFamily={MONO} fontSize={12} fontWeight={700} fill={R.ink}>
        Billions of operations
      </text>
      {[
        { label: "input", val: spec.flops.vis, col: R.world },
        { label: "network", val: spec.flops.trunk, col: R.signal },
        { label: "future", val: worldFlop, col: R.plan },
        { label: "action", val: spec.flops.act, col: R.goal },
      ].map((b, idx) => {
        const yB = 140 + idx * 32;
        return (
          <g key={b.label}>
            <text x={470} y={yB + 12} fontFamily={MONO} fontSize={12} fill={b.col}>
              {b.label}
            </text>
            <rect x={574} y={yB + 2} width={72} height={11} rx={2} fill={R.line} fillOpacity={0.3} />
            <rect x={574} y={yB + 2} width={clamp((b.val / 140) * 72, b.val > 0 ? 3 : 0, 72)} height={11} rx={2} fill={b.col} />
            <text x={652} y={yB + 12} fontFamily={MONO} fontSize={12} fill={R.ink}>
              {b.val}
            </text>
          </g>
        );
      })}
      <line x1={470} y1={266} x2={676} y2={266} stroke={R.line} />
      <text x={470} y={288} fontFamily={MONO} fontSize={12} fontWeight={700} fill={auxPruned ? R.goal : R.plan}>
        {mode === "infer" ? `On the robot: ${spec.inferMs} ms` : `One training step: ${spec.trainMs} ms`}
      </text>

      {/* Bottom Inspector Strip */}
      <rect x={32} y={316} width={656} height={78} rx={2} fill="none" stroke={R.signal} strokeWidth={1.5} />
      <text x={48} y={338} fontFamily={MONO} fontSize={12} fontWeight={700} fill={R.signal}>
        {blockInfo.title}
      </text>
      <text x={48} y={360} fontFamily={MONO} fontSize={12} fill={R.ink}>
        {blockInfo.note}
      </text>
      <text x={48} y={382} fontFamily={MONO} fontSize={12} fill={R.world}>
        The idea: {spec.formula}
      </text>

      <text x={360} y={424} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.world}>
        FLARE and UVA learn to foresee during training, but on the robot they no longer pay for it.
      </text>
    </Stage>
  );
}

// ===========================================================================
// Fig 10.2 · Learning to foresee without losing time
// Shows how training-time λ_FLARE > 0 aligns DiT future queries to frozen
// target latents so a 0-ms pruned policy leads a moving obstacle cleanly.
// ===========================================================================

export function Fm10_2() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [playing, togglePlay] = useReducer((p) => !p, true);
  const [deploy, setDeploy] = useState(false);
  const [lambdaFlare, setLambdaFlare] = useState(1.2);
  const [sim, setSim] = useState({ t: 0, cosSim: 0.42 });

  useRafLoop(
    (dt) => {
      setSim((prev) => {
        const targetCos = clamp(0.42 + lambdaFlare * 0.27, 0.42, 0.95);
        return {
          t: (prev.t + dt * 0.45) % 1,
          cosSim: deploy ? prev.cosSim : approach(prev.cosSim, targetCos, 0.05 + lambdaFlare * 0.03, dt),
        };
      });
    },
    { playing: playing && inView && !reduced },
  );

  const cosShown = reduced ? clamp(0.42 + lambdaFlare * 0.27, 0.42, 0.95) : sim.cosSim;
  const u = reduced ? 0.52 : sim.t;

  // Dynamic moving glass obstacle sweeping vertically at x = 196
  const obsX = 198;
  const obsY = 250 + Math.sin(u * Math.PI * 2) * 58;
  const obsR = 26;

  // Reactive baseline (λ=0): blind straight line toward goal at (332, 250) -> gets clipped by obstacle!
  const reactX = lerp(64, 332, u);
  const reactY = 250;
  const reactHit = Math.hypot(reactX - obsX, reactY - obsY) < obsR + 9;

  // FLARE-trained DiT (0 ms overhead!): foresight strength scales smoothly with λ_FLARE
  const foresightGain = clamp(lambdaFlare / 1.4, 0, 1);
  const flareX = lerp(64, 332, u);
  // Anticipatory detour curving opposite to where obstacle is heading (+cos phase lead)
  const leadDir = -Math.sign(Math.cos(0.5 * Math.PI * 2) || 1);
  const flareY = 250 + leadDir * foresightGain * 78 * Math.sin(Math.PI * u);
  const flareMinClear = (() => {
    let minD = Infinity;
    for (let k = 0; k <= 20; k++) {
      const s = k / 20;
      const fx = lerp(64, 332, s);
      const fy = 250 + leadDir * foresightGain * 78 * Math.sin(Math.PI * s);
      const ox = obsX;
      const oy = 250 + Math.sin(s * Math.PI * 2) * 58;
      minD = Math.min(minD, Math.hypot(fx - ox, fy - oy) - obsR);
    }
    return minD;
  })();

  const angleGapDeg = Math.acos(clamp(cosShown, 0, 1)) * (180 / Math.PI);
  const vecOrigin: [number, number] = [534, 212];
  const vecLen = 64;
  const targetAng = -34;
  const predAng = targetAng + angleGapDeg;

  const flarePts = Array.from({ length: 24 }, (_, k) => {
    const s = k / 23;
    return `${lerp(64, 332, s).toFixed(1)},${(250 + leadDir * foresightGain * 78 * Math.sin(Math.PI * s)).toFixed(1)}`;
  }).join(" ");

  return (
    <Stage
      innerRef={ref}
      title="Fig 10.2 · Learning to foresee without losing time"
      ariaLabel="A robot trained to describe the future goes round a moving glass; the direction of its description approaches the true one"
      controls={
        <>
          <Tabs
            options={[
              { id: "train", label: "Training" },
              { id: "deploy", label: "On the robot" },
            ]}
            value={deploy ? "deploy" : "train"}
            onChange={(v) => setDeploy(v === "deploy")}
          />
          <Transport
            playing={playing}
            onPlay={togglePlay}
            onReset={() => setSim({ t: 0, cosSim: 0.42 })}
          />
          <Slider
            label="weight of the future"
            min={0}
            max={2.0}
            step={0.2}
            value={lambdaFlare}
            fmt={(v) => v.toFixed(1)}
            onChange={setLambdaFlare}
          />
        </>
      }
    >
      <Readout
        x={24}
        y={32}
        rows={[
          { label: "time per action", value: "64 ms, nothing added", color: R.goal },
          { label: "agreement", value: `${cosShown.toFixed(2)} (angle ${angleGapDeg.toFixed(0)}°)`, color: R.signal },
          { label: "closest to glass", value: flareMinClear >= 4 ? "passes safely" : "touches the glass", color: flareMinClear >= 4 ? R.goal : R.error },
        ]}
      />
      <Legend
        x={490}
        y={30}
        items={[
          { color: R.signal, label: "with foresight (FLARE)" },
          { color: R.error, label: "without foresight", dash: true },
          { color: R.goal, label: "true future" },
        ]}
      />

      {/* Left: Dynamic Moving-Obstacle Arena */}
      <rect x={32} y={102} width={332} height={292} rx={2} fill="none" stroke={R.line} />
      <text x={44} y={122} fontFamily={MONO} fontSize={12} fill={R.world}>
        The glass moves up and down
      </text>

      {/* Start & Goal */}
      <circle cx={64} cy={250} r={7} fill={R.ink} />
      <text x={64} y={272} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.ink}>
        start
      </text>
      <circle cx={332} cy={250} r={11} fill={R.goal} fillOpacity={0.22} stroke={R.goal} strokeWidth={2} />
      <text x={332} y={276} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.goal}>
        cup
      </text>

      {/* Reactive blind path */}
      <line x1={64} y1={250} x2={332} y2={250} stroke={R.error} strokeWidth={1.6} strokeDasharray="5 4" opacity={0.65} />
      <circle cx={reactX} cy={reactY} r={7} fill={R.error} fillOpacity={reactHit ? 1 : 0.45} stroke={R.ink} strokeWidth={1} />

      {/* FLARE anticipatory trajectory */}
      <polyline points={flarePts} fill="none" stroke={R.signal} strokeWidth={2.4} />
      <circle cx={flareX} cy={flareY} r={9} fill={R.signal} stroke={R.ink} strokeWidth={1.6} />

      {/* Moving Obstacle + velocity arrow */}
      <line x1={obsX} y1={170} x2={obsX} y2={330} stroke={R.line} strokeDasharray="3 3" />
      <circle cx={obsX} cy={obsY} r={obsR} fill={R.error} fillOpacity={0.16} stroke={R.error} strokeWidth={2} />
      <text x={obsX} y={obsY + 4} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.error}>
        glass
      </text>

      <text x={44} y={380} fontFamily={MONO} fontSize={12} fill={lambdaFlare >= 0.8 ? R.goal : R.error}>
        {lambdaFlare >= 0.8 ? "The path avoids where the glass will be." : "The path ignores the movement of the glass."}
      </text>

      {/* Right: Latent Cosine Alignment Space */}
      <rect
        x={376}
        y={102}
        width={312}
        height={292}
        rx={2}
        fill={deploy ? R.world : "none"}
        fillOpacity={deploy ? 0.06 : 0}
        stroke={deploy ? R.world : R.plan}
        strokeWidth={1.6}
        strokeDasharray={deploy ? "6 4" : undefined}
      />
      <text x={390} y={122} fontFamily={MONO} fontSize={12} fontWeight={700} fill={deploy ? R.goal : R.plan}>
        {deploy ? "The future part has been removed" : "Two descriptions of the future"}
      </text>

      <circle cx={vecOrigin[0]} cy={vecOrigin[1]} r={vecLen} fill="none" stroke={R.line} strokeDasharray="3 3" opacity={deploy ? 0.3 : 0.9} />
      <line
        x1={vecOrigin[0]}
        y1={vecOrigin[1]}
        x2={vecOrigin[0] + vecLen * Math.cos((targetAng * Math.PI) / 180)}
        y2={vecOrigin[1] + vecLen * Math.sin((targetAng * Math.PI) / 180)}
        stroke={deploy ? R.world : R.goal}
        strokeWidth={3}
        opacity={deploy ? 0.3 : 1}
      />
      <line
        x1={vecOrigin[0]}
        y1={vecOrigin[1]}
        x2={vecOrigin[0] + vecLen * Math.cos((predAng * Math.PI) / 180)}
        y2={vecOrigin[1] + vecLen * Math.sin((predAng * Math.PI) / 180)}
        stroke={deploy ? R.world : R.signal}
        strokeWidth={3}
        opacity={deploy ? 0.3 : 1}
      />
      <circle cx={vecOrigin[0]} cy={vecOrigin[1]} r={4} fill={R.ink} opacity={deploy ? 0.35 : 1} />

      <text x={390} y={306} fontFamily={MONO} fontSize={12} fill={deploy ? R.world : R.goal}>
        green: the true future image
      </text>
      <text x={390} y={328} fontFamily={MONO} fontSize={12} fill={deploy ? R.world : R.signal}>
        blue: the prediction, {angleGapDeg.toFixed(0)}° away
      </text>
      <text x={390} y={350} fontFamily={MONO} fontSize={12} fill={deploy ? R.goal : R.plan}>
        {deploy ? "64 ms, as fast as without foresight" : `loss ${(1 - cosShown).toFixed(2)}, weight ${lambdaFlare.toFixed(1)}`}
      </text>
      <text x={390} y={376} fontFamily={MONO} fontSize={12} fill={R.ink}>
        What was learned stays in the network.
      </text>

      <text x={360} y={424} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.world}>
        In training the network also describes the future. Afterwards this part is removed; the foresight remains.
      </text>
    </Stage>
  );
}

// ===========================================================================
// Fig 10.3 · Imagine several movements, carry out one
// Drag the glass obstacle or target mug directly; sweep M = 1..32 and σ_V
// to watch oracle V*(M) vs noisy argmax selection collapse on Goodhart curve.
// ===========================================================================

type CandSeed = { id: number; lane: number; endJY: number; endJX: number; noiseUnit: number };

function genPool32(seedIdx: number): CandSeed[] {
  const rng = mulberry32(10300 + seedIdx * 131);
  return Array.from({ length: 32 }, (_, m) => ({
    id: m,
    lane: (rng() - 0.5) * 195,
    endJY: (rng() - 0.5) * 44,
    endJX: (rng() - 0.5) * 20,
    noiseUnit: (rng() + rng() + rng() + rng() - 2) / 0.58, // ~N(0, 1)
  }));
}

function evalPool(
  pool: CandSeed[],
  obsX: number,
  obsY: number,
  goalX: number,
  goalY: number,
  sigmaV: number,
) {
  const obsR = 32;
  const start: [number, number] = [62, 248];
  return pool.map((c) => {
    const pts: [number, number][] = [];
    let minClear = Infinity;
    for (let s = 0; s <= 14; s++) {
      const t = s / 14;
      const x = lerp(start[0], goalX + c.endJX, t);
      const y = lerp(start[1], goalY + c.endJY, t) + c.lane * Math.sin(Math.PI * t);
      pts.push([x, y]);
      const d = Math.hypot(x - obsX, y - obsY) - obsR;
      if (d < minClear) minClear = d;
    }
    const endDist = Math.hypot(pts[14][0] - goalX, pts[14][1] - goalY);
    const collides = minClear < 0;
    const trueVal = collides
      ? clamp(0.28 - Math.abs(minClear) * 0.009, 0.06, 0.43)
      : clamp(0.95 - endDist * 0.006 - Math.max(0, 14 - minClear) * 0.01, 0.46, 0.97);
    const criticScore = clamp(trueVal + c.noiseUnit * sigmaV, 0.01, 1.4);
    return { ...c, pts, collides, trueVal, criticScore };
  });
}

export function Fm10_3() {
  const { ref } = useStageVisibility();
  const [candM, setCandM] = useState(8);
  const [sigmaV, setSigmaV] = useState(0.14);
  const [seedIdx, setSeedIdx] = useState(0);
  const [obs, setObs] = useState<[number, number]>([216, 248]);
  const [goal, setGoal] = useState<[number, number]>([368, 248]);

  const dragRef = useRef<"obs" | "goal" | null>(null);

  const svgProps: React.SVGProps<SVGSVGElement> = {
    onPointerDown: (e) => {
      const [sx, sy] = svgPoint(e);
      if (Math.hypot(sx - obs[0], sy - obs[1]) <= 36) {
        dragRef.current = "obs";
        (e.currentTarget as SVGSVGElement).setPointerCapture(e.pointerId);
      } else if (Math.hypot(sx - goal[0], sy - goal[1]) <= 24) {
        dragRef.current = "goal";
        (e.currentTarget as SVGSVGElement).setPointerCapture(e.pointerId);
      }
    },
    onPointerMove: (e) => {
      if (!dragRef.current) return;
      const [sx, sy] = svgPoint(e);
      if (dragRef.current === "obs") {
        setObs([clamp(sx, 118, 330), clamp(sy, 145, 350)]);
      } else {
        setGoal([clamp(sx, 260, 382), clamp(sy, 140, 355)]);
      }
    },
    onPointerUp: (e) => {
      if (dragRef.current) {
        dragRef.current = null;
        (e.currentTarget as SVGSVGElement).releasePointerCapture(e.pointerId);
      }
    },
  };

  const pool = evalPool(genPool32(seedIdx), obs[0], obs[1], goal[0], goal[1], sigmaV);
  const active = pool.slice(0, candM);
  const selected = active.reduce((best, cur) => (cur.criticScore > best.criticScore ? cur : best), active[0]);
  const oracle = active.reduce((best, cur) => (cur.trueVal > best.trueVal ? cur : best), active[0]);
  const goodhartFail = selected.collides && !oracle.collides;

  // Compute live Goodhart's Law curve averaged across 6 deterministic seeds for M = 1..32
  const curveMs = [1, 2, 4, 6, 8, 12, 16, 24, 32];
  const goodhartCurve = curveMs.map((mCount) => {
    let sumOrc = 0;
    let sumSel = 0;
    for (let s = 0; s < 6; s++) {
      const ev = evalPool(genPool32(s), obs[0], obs[1], goal[0], goal[1], sigmaV).slice(0, mCount);
      const orcBest = ev.reduce((b, c) => (c.trueVal > b.trueVal ? c : b), ev[0]);
      const selBest = ev.reduce((b, c) => (c.criticScore > b.criticScore ? c : b), ev[0]);
      sumOrc += orcBest.trueVal;
      sumSel += selBest.trueVal;
    }
    return { m: mCount, orc: sumOrc / 6, sel: sumSel / 6 };
  });

  const gx = (m: number) => lerp(436, 672, (m - 1) / 31);
  const gy = (v: number) => lerp(236, 134, clamp((v - 0.2) / 0.8, 0, 1));

  return (
    <Stage
      innerRef={ref}
      title="Fig 10.3 · Imagine several movements, carry out one"
      ariaLabel="Several proposed paths past a glass, scored by an imperfect critic, and the quality of the chosen path for different numbers of proposals"
      svgProps={svgProps}
      controls={
        <>
          <Slider label="proposals M" min={1} max={32} step={1} value={candM} onChange={setCandM} />
          <Slider
            label="error of the critic"
            min={0.0}
            max={0.45}
            step={0.03}
            value={sigmaV}
            fmt={(v) => v.toFixed(2)}
            onChange={setSigmaV}
          />
          <Btn onClick={() => setSeedIdx((s) => (s + 1) % 8)}>New proposals</Btn>
          <Btn
            onClick={() => {
              setObs([216, 248]);
              setGoal([368, 248]);
              setCandM(8);
              setSigmaV(0.14);
            }}
          >
            Reset
          </Btn>
        </>
      }
    >
      <Readout
        x={24}
        y={32}
        rows={[
          { label: "chosen path", value: `${selected.trueVal.toFixed(2)} (${selected.collides ? "hits the glass" : "passes the glass"})`, color: selected.collides ? R.error : R.goal },
          { label: "best path", value: `${oracle.trueVal.toFixed(2)}`, color: R.signal },
          { label: "critic", value: goodhartFail ? "was misled" : "chose well", color: goodhartFail ? R.error : R.goal },
        ]}
      />
      <Legend
        x={490}
        y={30}
        items={[
          { color: R.goal, label: "chosen by the critic" },
          { color: R.signal, label: "really the best", dash: true },
          { color: R.error, label: "obstacle, collision" },
        ]}
      />

      {/* Left: Pointer-Draggable Workspace */}
      <rect x={32} y={102} width={374} height={292} rx={2} fill="none" stroke={R.line} />
      <text x={44} y={122} fontFamily={MONO} fontSize={12} fill={R.world}>
        {candM === 1 ? "One proposal" : `${candM} proposals`} (drag the glass or the mug)
      </text>

      {active.map((c) => {
        const isSel = c.id === selected.id;
        const isOrc = c.id === oracle.id;
        const dStr = c.pts.map((p, i) => `${i === 0 ? "M" : "L"} ${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(" ");
        return (
          <path
            key={c.id}
            d={dStr}
            fill="none"
            stroke={isSel ? (c.collides ? R.error : R.goal) : isOrc ? R.signal : c.collides ? R.error : R.world}
            strokeWidth={isSel ? 3 : isOrc ? 2.1 : 1}
            strokeDasharray={isOrc && !isSel ? "5 3" : undefined}
            opacity={isSel || isOrc ? 1 : 0.28}
          />
        );
      })}

      {/* Start */}
      <circle cx={62} cy={248} r={7} fill={R.ink} />
      <text x={62} y={272} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.ink}>
        start
      </text>

      {/* Draggable Obstacle */}
      <g style={{ cursor: "grab" }}>
        <circle cx={obs[0]} cy={obs[1]} r={32} fill={R.error} fillOpacity={0.18} stroke={R.error} strokeWidth={2.2} />
        <text x={obs[0]} y={obs[1] + 4} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={700} fill={R.error}>
          glass
        </text>
      </g>

      {/* Draggable Goal Mug */}
      <g style={{ cursor: "grab" }}>
        <circle cx={goal[0]} cy={goal[1]} r={12} fill={R.goal} fillOpacity={0.26} stroke={R.goal} strokeWidth={2.2} />
        <text x={goal[0]} y={goal[1] + 28} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.goal}>
          mug
        </text>
      </g>

      {/* Right Top: Live Goodhart's Law Curve */}
      <rect x={418} y={102} width={270} height={154} rx={2} fill="none" stroke={R.line} />
      <text x={430} y={120} fontFamily={MONO} fontSize={12} fontWeight={700} fill={R.ink}>
        Quality of the chosen path
      </text>
      <line x1={436} y1={236} x2={672} y2={236} stroke={R.line} />
      <line x1={436} y1={132} x2={436} y2={236} stroke={R.line} />
      <path
        d={goodhartCurve.map((pt, i) => `${i === 0 ? "M" : "L"} ${gx(pt.m).toFixed(1)} ${gy(pt.orc).toFixed(1)}`).join(" ")}
        fill="none"
        stroke={R.signal}
        strokeWidth={2}
        strokeDasharray="4 3"
      />
      <path
        d={goodhartCurve.map((pt, i) => `${i === 0 ? "M" : "L"} ${gx(pt.m).toFixed(1)} ${gy(pt.sel).toFixed(1)}`).join(" ")}
        fill="none"
        stroke={sigmaV > 0.18 ? R.error : R.goal}
        strokeWidth={2.4}
      />
      <line x1={gx(candM)} y1={132} x2={gx(candM)} y2={236} stroke={R.plan} strokeWidth={1.6} strokeDasharray="3 3" />
      <text x={554} y={251} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.world}>
        1 to 32 proposals
      </text>

      {/* Right Bottom: Top-6 Candidate Critic Scores */}
      <rect x={418} y={264} width={270} height={130} rx={2} fill="none" stroke={R.line} />
      <text x={430} y={282} fontFamily={MONO} fontSize={12} fill={R.world}>
        Critic (bar) and true value (dot)
      </text>
      {active
        .slice()
        .sort((a, b) => b.criticScore - a.criticScore)
        .slice(0, 5)
        .map((c, idx) => {
          const yB = 292 + idx * 20;
          const isSel = c.id === selected.id;
          return (
            <g key={c.id}>
              <text x={430} y={yB + 12} fontFamily={MONO} fontSize={12} fontWeight={isSel ? 700 : 400} fill={isSel ? R.ink : R.world}>
                #{c.id + 1}
              </text>
              <rect
                x={468}
                y={yB + 2}
                width={clamp(c.criticScore * 145, 4, 200)}
                height={11}
                rx={2}
                fill={isSel ? (c.collides ? R.error : R.goal) : R.plan}
                fillOpacity={isSel ? 0.85 : 0.45}
              />
              <circle cx={468 + clamp(c.trueVal * 145, 4, 200)} cy={yB + 7.5} r={3.8} fill={c.collides ? R.error : R.signal} stroke={R.ink} strokeWidth={0.8} />
            </g>
          );
        })}

      <text x={360} y={424} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.world}>
        If the critic makes large errors, more proposals also mean more chances for a bad path to look good.
      </text>
    </Stage>
  );
}

// ===========================================================================
// Fig 10.4 · A slow planner and a fast hand
// Drag the target mug anywhere while tuning the outer diffusion subgoal
// rate (0.5–5 Hz) to watch 50 Hz tracking vs discrete subgoal lag.
// ===========================================================================

export function Fm10_4() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [playing, togglePlay] = useReducer((p) => !p, true);
  const [outerHz, setOuterHz] = useState(1.0);
  const [mug, setMug] = useState<[number, number]>([376, 198]);
  const [sim, setSim] = useState({
    eeX: 150,
    eeY: 248,
    subX: 308,
    subY: 210,
    age: 0.2,
    ticks50Hz: 0,
    updatesOuter: 1,
    errHist: [95, 88, 82, 74, 68, 62, 54, 48, 42, 36, 30, 26],
    sampleAccum: 0,
  });

  const dragRef = useRef<boolean>(false);

  const svgProps: React.SVGProps<SVGSVGElement> = {
    onPointerDown: (e) => {
      const [sx, sy] = svgPoint(e);
      if (sx >= 32 && sx <= 460 && sy >= 102 && sy <= 394) {
        dragRef.current = true;
        setMug([clamp(sx, 118, 434), clamp(sy, 136, 368)]);
        (e.currentTarget as SVGSVGElement).setPointerCapture(e.pointerId);
      }
    },
    onPointerMove: (e) => {
      if (!dragRef.current) return;
      const [sx, sy] = svgPoint(e);
      setMug([clamp(sx, 118, 434), clamp(sy, 136, 368)]);
    },
    onPointerUp: (e) => {
      if (dragRef.current) {
        dragRef.current = false;
        (e.currentTarget as SVGSVGElement).releasePointerCapture(e.pointerId);
      }
    },
  };

  const outerPeriod = 1 / outerHz;

  useRafLoop(
    (dt) => {
      setSim((prev) => {
        const nextAge = prev.age + dt;
        const refresh = nextAge >= outerPeriod;
        const newSubX = refresh ? lerp(prev.eeX, mug[0], 0.82) : prev.subX;
        const newSubY = refresh ? lerp(prev.eeY, mug[1], 0.82) : prev.subY;
        const nextEeX = approach(prev.eeX, newSubX, 0.085, dt);
        const nextEeY = approach(prev.eeY, newSubY, 0.085, dt);
        const curErr = Math.hypot(nextEeX - mug[0], nextEeY - mug[1]);
        const nextSample = prev.sampleAccum + dt;
        const pushSample = nextSample >= 0.09;
        const nextHist = pushSample ? [...prev.errHist.slice(1), curErr] : prev.errHist;
        return {
          eeX: nextEeX,
          eeY: nextEeY,
          subX: newSubX,
          subY: newSubY,
          age: refresh ? nextAge % outerPeriod : nextAge,
          ticks50Hz: prev.ticks50Hz + Math.max(1, Math.round(dt * 50)),
          updatesOuter: prev.updatesOuter + (refresh ? 1 : 0),
          errHist: nextHist,
          sampleAccum: pushSample ? nextSample - 0.09 : nextSample,
        };
      });
    },
    { playing: playing && inView && !reduced },
  );

  const eeX = reduced ? 248 : sim.eeX;
  const eeY = reduced ? 216 : sim.eeY;
  const subX = reduced ? 326 : sim.subX;
  const subY = reduced ? 204 : sim.subY;
  const mid: [number, number] = [lerp(68, eeX, 0.55), lerp(248, eeY, 0.55)];
  const trackErr = Math.hypot(eeX - mug[0], eeY - mug[1]);
  const subLag = Math.hypot(subX - mug[0], subY - mug[1]);

  const errPath = sim.errHist
    .map((v, i) => `${i === 0 ? "M" : "L"} ${lerp(486, 672, i / 11).toFixed(1)} ${lerp(368, 266, clamp(v / 180, 0, 1)).toFixed(1)}`)
    .join(" ");

  return (
    <Stage
      innerRef={ref}
      title="Fig 10.4 · A slow planner and a fast hand"
      ariaLabel="A mug can be dragged; the goal image is renewed slowly while the arm follows it quickly"
      svgProps={svgProps}
      controls={
        <>
          <Transport
            playing={playing}
            onPlay={togglePlay}
            onStep={() =>
              setSim((prev) => ({
                ...prev,
                subX: lerp(prev.eeX, mug[0], 0.82),
                subY: lerp(prev.eeY, mug[1], 0.82),
                age: 0,
                updatesOuter: prev.updatesOuter + 1,
              }))
            }
            onReset={() => {
              setMug([376, 198]);
              setOuterHz(1.0);
              setSim({
                eeX: 150,
                eeY: 248,
                subX: 308,
                subY: 210,
                age: 0,
                ticks50Hz: 0,
                updatesOuter: 1,
                errHist: [95, 88, 82, 74, 68, 62, 54, 48, 42, 36, 30, 26],
                sampleAccum: 0,
              });
            }}
            stepLabel="New goal image"
          />
          <Slider
            label="goal images"
            min={0.5}
            max={5.0}
            step={0.5}
            value={outerHz}
            fmt={(v) => `${v.toFixed(1)} per second`}
            onChange={setOuterHz}
          />
        </>
      }
    >
      <Readout
        x={24}
        y={32}
        rows={[
          { label: "goal image", value: `new every ${(outerPeriod * 1000).toFixed(0)} ms`, color: R.plan },
          { label: "arm", value: `50 corrections per second`, color: R.signal },
          { label: "distance to mug", value: `${trackErr.toFixed(0)} units`, color: subLag > 90 ? R.error : R.goal },
        ]}
      />
      <Legend
        x={490}
        y={30}
        items={[
          { color: R.signal, label: "arm" },
          { color: R.plan, label: "goal image", dash: true },
          { color: R.goal, label: "mug (drag it)" },
        ]}
      />

      {/* Left Workspace */}
      <rect x={32} y={102} width={428} height={292} rx={2} fill="none" stroke={R.line} style={{ cursor: "grab" }} />
      <text x={44} y={122} fontFamily={MONO} fontSize={12} fill={R.world}>
        Drag the mug and watch the goal image follow
      </text>

      {/* Telescopic arm */}
      <line x1={68} y1={248} x2={mid[0]} y2={mid[1]} stroke={R.world} strokeWidth={9} strokeLinecap="round" />
      <line x1={mid[0]} y1={mid[1]} x2={eeX} y2={eeY} stroke={R.world} strokeWidth={4.5} strokeLinecap="round" />
      <circle cx={68} cy={248} r={7.5} fill={R.ink} />

      {/* Stale Subgoal Keyframe */}
      <circle cx={subX} cy={subY} r={17} fill={R.plan} fillOpacity={0.14} stroke={R.plan} strokeWidth={2.2} strokeDasharray="5 3" />
      <text x={subX} y={subY - 22} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.plan}>
        goal image
      </text>
      {svgArrow(eeX, eeY, subX, subY, R.signal, 2, 7)}
      <circle cx={eeX} cy={eeY} r={8.5} fill={R.signal} stroke={R.ink} strokeWidth={1.4} />

      {/* Draggable Live Target Mug */}
      <circle cx={mug[0]} cy={mug[1]} r={15} fill={R.goal} fillOpacity={0.24} stroke={R.goal} strokeWidth={2.4} style={{ cursor: "grab" }} />
      <text x={mug[0]} y={mug[1] + 30} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.goal}>
        mug
      </text>

      {/* Right Timing & Tracking Error Panel */}
      <rect x={472} y={102} width={216} height={292} rx={2} fill="none" stroke={R.line} />
      <text x={486} y={124} fontFamily={MONO} fontSize={12} fontWeight={700} fill={R.plan}>
        Time to the next goal image
      </text>
      <rect x={486} y={136} width={186} height={12} rx={2} fill={R.line} fillOpacity={0.35} />
      <rect
        x={486}
        y={136}
        width={clamp(((reduced ? 0.5 : sim.age) / outerPeriod) * 186, 4, 186)}
        height={12}
        rx={2}
        fill={R.plan}
      />
      <text x={486} y={172} fontFamily={MONO} fontSize={12} fill={R.ink}>
        goal images so far: {reduced ? 5 : sim.updatesOuter}
      </text>
      <text x={486} y={196} fontFamily={MONO} fontSize={12} fill={R.signal}>
        arm: {Math.round(50 / outerHz)} steps for each
      </text>
      <text x={486} y={216} fontFamily={MONO} fontSize={12} fill={subLag > 90 ? R.error : R.world}>
        {subLag > 90 ? "The goal image is out of date." : "The goal image is near the mug."}
      </text>

      <line x1={486} y1={234} x2={674} y2={234} stroke={R.line} />
      <text x={486} y={254} fontFamily={MONO} fontSize={12} fontWeight={700} fill={R.ink}>
        Distance to the mug
      </text>
      <line x1={486} y1={368} x2={672} y2={368} stroke={R.line} />
      <line x1={486} y1={266} x2={486} y2={368} stroke={R.line} />
      <path d={errPath} fill="none" stroke={subLag > 90 ? R.error : R.signal} strokeWidth={2.2} />
      <text x={579} y={384} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.world}>
        last second
      </text>

      <text x={360} y={424} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.world}>
        The arm reacts quickly, but only to the goal image. If the mug moves, it has to wait for the next one.
      </text>
    </Stage>
  );
}

// ===========================================================================
// Fig 10.5 · What may an action look at?
// Click any (row, col) cell in the interleaved [Img_0, Act_0, ...] matrix and
// watch how masking prior Act_<k arrests O(T²) drift in the live 2D rollout.
// ===========================================================================

const WV_TOKENS = ["image 0", "action 0", "image 1", "action 1", "image 2", "action 2", "image 3", "action 3"];

export function Fm10_5() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [maskMode, setMaskMode] = useState<"causal" | "action_mask">("action_mask");
  const [noiseEps, setNoiseEps] = useState(0.08);
  const [selCell, setSelCell] = useState<[number, number]>([7, 3]); // row Act3, col Act1
  const [stepT, setStepT] = useState(0);

  useRafLoop(
    (dt) => {
      setStepT((t) => (t + dt * 0.55) % 1);
    },
    { playing: inView && !reduced },
  );

  const [qRow, kCol] = selCell;
  const causalAllowed = kCol <= qRow;
  const isPriorAct = kCol % 2 === 1 && kCol < qRow;
  const cellMasked = maskMode === "action_mask" && qRow % 2 === 1 && isPriorAct;

  // Compute normalized attention weights for selected row
  const rawRowWeights = WV_TOKENS.map((_, c) => {
    if (c > qRow) return 0;
    if (maskMode === "action_mask" && qRow % 2 === 1 && c % 2 === 1 && c < qRow) return 0;
    return c % 2 === 0 ? 1.8 : c === qRow ? 1.0 : 1.3;
  });
  const rowSum = rawRowWeights.reduce<number>((a, b) => a + b, 0) || 1;
  const attnWeights = rawRowWeights.map((w) => w / rowSum);

  // Live 2D rollout trajectories over 6 steps
  const horizon = 6;
  const causalTraj = Array.from({ length: horizon + 1 }, (_, k) => {
    const x = lerp(398, 662, k / horizon);
    const drift = noiseEps * 42 * k * k;
    return [x, clamp(204 - drift, 128, 250)] as [number, number];
  });
  const maskedTraj = Array.from({ length: horizon + 1 }, (_, k) => {
    const x = lerp(398, 662, k / horizon);
    const drift = noiseEps * 28 * k + Math.sin(k * 1.4) * 3;
    return [x, clamp(204 - drift, 128, 250)] as [number, number];
  });

  const prog = reduced ? 1 : clamp(stepT * 1.3, 0.15, 1);
  const activeStep = Math.min(horizon, Math.floor(prog * horizon));

  return (
    <Stage
      innerRef={ref}
      title="Fig 10.5 · What may an action look at?"
      ariaLabel="A table of which token may look at which, and the resulting error over six steps"
      controls={
        <>
          <Tabs
            options={[
              { id: "action_mask", label: "Only at images (WorldVLA)" },
              { id: "causal", label: "At everything earlier" },
            ]}
            value={maskMode}
            onChange={setMaskMode}
          />
          <Slider
            label="error per action"
            min={0.02}
            max={0.14}
            step={0.02}
            value={noiseEps}
            fmt={(v) => v.toFixed(2)}
            onChange={setNoiseEps}
          />
          <Btn onClick={() => setSelCell([7, 3])}>Reset</Btn>
        </>
      }
    >
      <Readout
        x={24}
        y={32}
        rows={[
          { label: "chosen cell", value: `${WV_TOKENS[qRow]} looks at ${WV_TOKENS[kCol]}`, color: cellMasked ? R.goal : R.signal },
          { label: "error at step 6", value: maskMode === "action_mask" ? `${(noiseEps * 3.5).toFixed(2)} (grows slowly)` : `${(noiseEps * 18).toFixed(2)} (grows faster and faster)`, color: maskMode === "action_mask" ? R.goal : R.error },
        ]}
      />
      <Legend
        x={490}
        y={30}
        items={[
          { color: R.signal, label: "looks at an image" },
          { color: R.error, label: "looks at an earlier action" },
          { color: R.goal, label: "blocked by WorldVLA" },
        ]}
      />

      {/* Left: Clickable 8x8 Attention Matrix */}
      <rect x={32} y={102} width={334} height={292} rx={2} fill="none" stroke={R.line} />
      <text x={44} y={122} fontFamily={MONO} fontSize={12} fill={R.world}>
        Row looks at column (click a cell)
      </text>

      {WV_TOKENS.map((tok, col) => (
        <text
          key={`ch-${col}`}
          x={108 + col * 30}
          y={144}
          textAnchor="middle"
          fontFamily={MONO}
          fontSize={12}
          fontWeight={col === kCol ? 700 : 400}
          fill={col % 2 === 0 ? R.signal : R.plan}
        >
          {(col % 2 === 0 ? "I" : "A") + tok.slice(-1)}
        </text>
      ))}

      {WV_TOKENS.map((tok, row) => {
        const isRow = row === qRow;
        return (
          <g key={`row-${row}`}>
            <text
              x={86}
              y={170 + row * 26}
              textAnchor="end"
              fontFamily={MONO}
              fontSize={12}
              fontWeight={isRow ? 700 : 400}
              fill={isRow ? R.ink : R.world}
            >
              {tok}
            </text>
            {WV_TOKENS.map((_, col) => {
              const allowed = col <= row;
              const priorAct = col % 2 === 1 && col < row;
              const masked = maskMode === "action_mask" && row % 2 === 1 && priorAct;
              const isSel = row === qRow && col === kCol;
              let fill: string = R.line;
              let op = 0.14;
              if (allowed) {
                if (masked) {
                  fill = R.goal;
                  op = 0.2;
                } else if (col % 2 === 0) {
                  fill = R.signal;
                  op = isRow ? 0.85 : 0.45;
                } else {
                  fill = col === row ? R.plan : R.error;
                  op = isRow ? 0.85 : 0.45;
                }
              }
              return (
                <g
                  key={`c-${row}-${col}`}
                  onClick={() => setSelCell([row, col])}
                  style={{ cursor: "pointer" }}
                >
                  <rect
                    x={95 + col * 30}
                    y={154 + row * 26}
                    width={26}
                    height={22}
                    rx={2}
                    fill={fill}
                    fillOpacity={op}
                    stroke={isSel ? R.ink : isRow ? R.signal : R.line}
                    strokeWidth={isSel ? 2.2 : isRow ? 1.1 : 0.6}
                  />
                  {masked && (
                    <text x={108 + col * 30} y={169 + row * 26} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.goal}>
                      ×
                    </text>
                  )}
                </g>
              );
            })}
          </g>
        );
      })}

      {/* Right Top: Live 2D Rollout Corridor Arena */}
      <rect x={378} y={102} width={310} height={164} rx={2} fill="none" stroke={R.line} />
      <text x={392} y={122} fontFamily={MONO} fontSize={12} fontWeight={700} fill={R.ink}>
        Six steps without a new camera image
      </text>

      {/* Safe Corridor */}
      <rect x={396} y={176} width={268} height={56} rx={2} fill={R.goal} fillOpacity={0.09} stroke={R.goal} strokeDasharray="4 3" />
      <circle cx={664} cy={204} r={9} fill={R.goal} fillOpacity={0.25} stroke={R.goal} strokeWidth={2} />
      <text x={664} y={250} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.goal}>
        cup
      </text>

      {/* Causal O(T^2) Drift Path */}
      <polyline
        points={causalTraj.slice(0, activeStep + 1).map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ")}
        fill="none"
        stroke={R.error}
        strokeWidth={maskMode === "causal" ? 2.8 : 1.6}
        strokeDasharray={maskMode === "causal" ? undefined : "4 3"}
      />
      <circle cx={causalTraj[activeStep][0]} cy={causalTraj[activeStep][1]} r={5} fill={R.error} />

      {/* WorldVLA Action-Masked Path */}
      <polyline
        points={maskedTraj.slice(0, activeStep + 1).map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ")}
        fill="none"
        stroke={R.goal}
        strokeWidth={maskMode === "action_mask" ? 2.8 : 1.6}
      />
      <circle cx={maskedTraj[activeStep][0]} cy={maskedTraj[activeStep][1]} r={5.5} fill={R.goal} stroke={R.ink} strokeWidth={1} />

      {/* Right Bottom: Token Budget & Clicked-Cell Inspector */}
      <rect x={378} y={276} width={310} height={118} rx={2} fill="none" stroke={R.line} />
      <text x={392} y={296} fontFamily={MONO} fontSize={12} fontWeight={700} fill={R.ink}>
        97.3% image tokens, 2.7% action tokens
      </text>
      <rect x={392} y={306} width={282} height={12} rx={2} fill={R.signal} fillOpacity={0.8} />
      <rect x={664} y={306} width={10} height={12} rx={2} fill={R.plan} />

      <text x={392} y={342} fontFamily={MONO} fontSize={12} fill={cellMasked ? R.goal : R.ink}>
        {WV_TOKENS[qRow]}, {WV_TOKENS[kCol]}:{" "}
        {!causalAllowed
          ? "not possible, lies in the future"
          : cellMasked
            ? "blocked, so errors are not copied"
            : `gets ${(attnWeights[kCol] * 100).toFixed(0)}% of the attention`}
      </text>
      <text x={392} y={366} fontFamily={MONO} fontSize={12} fill={R.world}>
        {maskMode === "action_mask"
          ? "Each action starts from the images again."
          : "Errors are passed from action to action."}
      </text>

      <text x={360} y={424} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.world}>
        If an action may look at earlier actions, it also takes over their errors.
      </text>
    </Stage>
  );
}

// ===========================================================================
// Fig 10.6 · How much foresight fits into the time?
// Test all 5 VLA×WM architectures live inside 120 Hz Humanoid Balance,
// 50 Hz Peg Insertion, or 2 Hz Kitchen Tidying against real deadlines.
// ===========================================================================

type ParetoModel = {
  id: string;
  name: string;
  short: string;
  latencyMs: number;
  foresight: number;
  color: string;
  note: string;
};

const PARETO_MODELS: ParetoModel[] = [
  { id: "react", name: "Policy without foresight", short: "no foresight", latencyMs: 64, foresight: 24, color: R.world, note: "64 ms" },
  { id: "flare", name: "FLARE (GR00T N1.5)", short: "FLARE", latencyMs: 64, foresight: 70, color: R.goal, note: "64 ms" },
  { id: "susie", name: "SuSIE (fast policy and goal images)", short: "SuSIE", latencyMs: 70, foresight: 77, color: R.signal, note: "70 ms" },
  { id: "uva", name: "UVA (Masked Video)", short: "UVA", latencyMs: 95, foresight: 75, color: R.signal, note: "95 ms" },
  { id: "search", name: "Best-of-8 WM Search", short: "search", latencyMs: 125, foresight: 92, color: R.plan, note: "125 ms" },
  { id: "worldvla", name: "WorldVLA (Interleaved)", short: "WorldVLA", latencyMs: 170, foresight: 83, color: R.plan, note: "170 ms" },
  { id: "gr2", name: "GR-2 (Full Video)", short: "GR-2", latencyMs: 224, foresight: 85, color: R.error, note: "224 ms" },
];

type BenchId = "balance" | "peg" | "kitchen";

const BENCH_META: Record<BenchId, { label: string; deadlineMs: number; minForesight: number; desc: string }> = {
  balance: { label: "Keep the balance", deadlineMs: 70, minForesight: 55, desc: "The body sways quickly: a late answer is useless." },
  peg: { label: "Insert a peg", deadlineMs: 100, minForesight: 65, desc: "Little room: fast answers and some foresight." },
  kitchen: { label: "Tidy the kitchen", deadlineMs: 250, minForesight: 82, desc: "Fragile glasses: better think longer." },
};

export function Fm10_6() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [playing, togglePlay] = useReducer((p) => !p, true);
  const [bench, setBench] = useState<BenchId>("peg");
  const [budgetMs, setBudgetMs] = useState(100);
  const [selId, setSelId] = useState<string>("flare");
  const [simT, setSimT] = useState(0);

  useRafLoop(
    (dt) => {
      setSimT((t) => (t + dt * 0.85) % 4);
    },
    { playing: playing && inView && !reduced },
  );

  const selectBench = (b: BenchId) => {
    setBench(b);
    setBudgetMs(BENCH_META[b].deadlineMs);
    setSelId(b === "kitchen" ? "search" : "flare");
  };

  const active = PARETO_MODELS.find((m) => m.id === selId) ?? PARETO_MODELS[1];
  const meta = BENCH_META[bench];

  const lagViolation = Math.max(0, active.latencyMs - budgetMs);
  const clearsDeadline = active.latencyMs <= budgetMs;
  const foresightOk = active.foresight >= meta.minForesight;
  const benchScore = Math.round(
    clamp(active.foresight - lagViolation * 1.15 - (foresightOk ? 0 : 28), 5, 98),
  );

  // Pareto scatter mapping (Right panel x: 438..680, y: 122..354)
  const mapX = (ms: number) => lerp(458, 672, clamp((Math.log10(ms) - Math.log10(45)) / (Math.log10(300) - Math.log10(45)), 0, 1));
  const mapY = (sc: number) => lerp(346, 134, clamp(sc / 100, 0, 1));
  const budgetX = mapX(budgetMs);

  // Live closed-loop benchmark waveform / geometry (Left panel x: 32..416, y: 102..394)
  const tNow = reduced ? 1.8 : simT;
  const phaseLag = clamp(lagViolation / 45, 0, 2.4);
  const swayPts = Array.from({ length: 36 }, (_, i) => {
    const x = lerp(52, 396, i / 35);
    const tau = (i / 35) * 3.5 + tNow;
    const amp = clearsDeadline ? (foresightOk ? 14 : 34) : 22 + phaseLag * 24;
    const osc = Math.sin(tau * (clearsDeadline ? 3.0 : 5.2) + phaseLag) * amp;
    return [x, clamp(238 + osc, 154, 322)] as [number, number];
  });
  const swayD = swayPts.map((p, i) => `${i === 0 ? "M" : "L"} ${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(" ");

  return (
    <Stage
      innerRef={ref}
      title="Fig 10.6 · How much foresight fits into the time?"
      ariaLabel="Seven methods compared by the time they need and by how well they foresee, for three tasks with different deadlines"
      controls={
        <>
          <Tabs
            options={[
              { id: "balance", label: "Balance" },
              { id: "peg", label: "Insert a peg" },
              { id: "kitchen", label: "Tidy a kitchen" },
            ]}
            value={bench}
            onChange={selectBench}
          />
          <Slider
            label="time allowed"
            min={50}
            max={300}
            step={10}
            value={budgetMs}
            fmt={(v) => `${v} ms`}
            onChange={setBudgetMs}
          />
          <Btn onClick={togglePlay}>{playing ? "Pause" : "Play"}</Btn>
        </>
      }
    >
      <Readout
        x={24}
        y={32}
        rows={[
          { label: "method", value: `${active.short} (${active.latencyMs} ms)`, color: active.color },
          { label: "time allowed", value: `${budgetMs} ms (${clearsDeadline ? "enough" : `${lagViolation} ms too slow`})`, color: clearsDeadline ? R.goal : R.error },
          { label: "score", value: `${benchScore} of 100`, color: benchScore >= 65 ? R.goal : R.error },
        ]}
      />
      <Legend
        x={490}
        y={30}
        items={[
          { color: R.goal, label: "fast enough" },
          { color: R.error, label: "too slow" },
          { color: R.signal, label: "best compromises", dash: true },
        ]}
      />

      {/* Left Panel: Live Closed-Loop Benchmark Simulator */}
      <rect x={32} y={102} width={384} height={292} rx={2} fill="none" stroke={clearsDeadline && foresightOk ? R.goal : R.error} strokeWidth={1.6} />
      <text x={46} y={122} fontFamily={MONO} fontSize={12} fontWeight={700} fill={R.ink}>
        {meta.label}: {active.short}
      </text>
      <text x={46} y={142} fontFamily={MONO} fontSize={12} fill={R.world}>
        {meta.desc}
      </text>

      {/* Safe tolerance band */}
      <rect x={48} y={208} width={352} height={60} rx={2} fill={R.goal} fillOpacity={0.08} stroke={R.goal} strokeDasharray="4 3" />
      <line x1={48} y1={238} x2={400} y2={238} stroke={R.line} />

      {/* Closed-loop error/pose trajectory */}
      <path d={swayD} fill="none" stroke={clearsDeadline && foresightOk ? R.goal : R.error} strokeWidth={2.6} />

      {/* Live status pill */}
      <text x={46} y={356} fontFamily={MONO} fontSize={12} fontWeight={700} fill={clearsDeadline ? (foresightOk ? R.goal : R.plan) : R.error}>
        {!clearsDeadline
          ? `Too slow: needs ${active.latencyMs} ms, only ${budgetMs} ms allowed`
          : !foresightOk
            ? `Fast enough, but it does not foresee enough`
            : `Fast enough and with enough foresight (${active.note})`}
      </text>
      <text x={46} y={378} fontFamily={MONO} fontSize={12} fill={R.world}>
        Click a point on the right to try another method.
      </text>

      {/* Right Panel: Clickable Pareto Scatter */}
      <rect x={428} y={102} width={260} height={292} rx={2} fill="none" stroke={R.line} />
      <text x={442} y={122} fontFamily={MONO} fontSize={12} fontWeight={700} fill={R.ink}>
        Foresight (up) and time
      </text>
      <line x1={454} y1={346} x2={674} y2={346} stroke={R.line} />
      <line x1={454} y1={132} x2={454} y2={346} stroke={R.line} />

      {[50, 100, 200, 300].map((ms) => (
        <text key={ms} x={mapX(ms)} y={366} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.world}>
          {ms}
        </text>
      ))}
      <text x={564} y={384} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.world}>
        time per answer in ms
      </text>

      {/* Pareto frontier line */}
      <path
        d={[PARETO_MODELS[0], PARETO_MODELS[1], PARETO_MODELS[2], PARETO_MODELS[4]]
          .map((m, i) => `${i === 0 ? "M" : "L"} ${mapX(m.latencyMs).toFixed(1)} ${mapY(m.foresight).toFixed(1)}`)
          .join(" ")}
        fill="none"
        stroke={R.signal}
        strokeWidth={1.6}
        strokeDasharray="4 3"
      />

      {/* Deadline vertical line */}
      <line x1={budgetX} y1={132} x2={budgetX} y2={346} stroke={R.plan} strokeWidth={2.2} strokeDasharray="5 3" />

      {PARETO_MODELS.map((m) => {
        const px = mapX(m.latencyMs);
        const py = mapY(m.foresight);
        const ok = m.latencyMs <= budgetMs;
        const isSel = m.id === selId;
        const [dxL, dyL, anchorL] = ({
          react: [0, 22, "middle"],
          flare: [-13, 5, "end"],
          susie: [-4, -12, "end"],
          uva: [-2, 20, "end"],
          worldvla: [0, 20, "middle"],
          search: [-4, -11, "middle"],
          gr2: [5, -11, "middle"],
        } as Record<string, [number, number, "start" | "middle" | "end"]>)[m.id];
        return (
          <g key={m.id} onClick={() => setSelId(m.id)} style={{ cursor: "pointer" }} opacity={ok || isSel ? 1 : 0.45}>
            <circle cx={px} cy={py} r={isSel ? 8.5 : 6} fill={ok ? m.color : R.error} stroke={isSel ? R.ink : "none"} strokeWidth={2} />
            <text x={px + dxL} y={py + dyL} textAnchor={anchorL} fontFamily={MONO} fontSize={12} fontWeight={isSel ? 700 : 400} fill={ok ? R.ink : R.error}>
              {m.short}
            </text>
          </g>
        );
      })}

      <text x={360} y={424} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.world}>
        Fast tasks need foresight that costs no time. Slow, delicate tasks can afford to imagine several futures.
      </text>
    </Stage>
  );
}
