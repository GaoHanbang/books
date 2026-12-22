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
  type V3,
  type Prim3D,
  type Camera3D,
  v3,
  quat,
  seg3,
  dot3,
  label3,
  grid3,
  box3,
  ring3,
  triad3,
  Scene3D,
  useOrbit,
} from "../kit";

// ===========================================================================
// Foundation Models for Robots, Chapter 2 · How a robot sees
// Figures fm-2-1 to fm-2-6.
// ===========================================================================

function sampleNormal(rng: () => number): number {
  const u1 = Math.max(rng(), 1e-6);
  const u2 = rng();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

// ---------------------------------------------------------------------------
// Fig 2.1 · More cameras, more tokens, more time
// ---------------------------------------------------------------------------
type ResOpt = "224" | "336" | "448";
type PatchOpt = "14" | "16";

const CAM_VIEWS = [
  { id: 0, name: "Overhead", x: 36, y: 120, objC: 3, objR: 2 },
  { id: 1, name: "Wrist L", x: 204, y: 120, objC: 2, objR: 3 },
  { id: 2, name: "Wrist R", x: 36, y: 256, objC: 4, objR: 3 },
  { id: 3, name: "Front", x: 204, y: 256, objC: 3, objR: 4 },
];

export function Fm2_1() {
  const { ref } = useStageVisibility();
  const [cams, setCams] = useState(3);
  const [res, setRes] = useState<ResOpt>("224");
  const [patch, setPatch] = useState<PatchOpt>("14");
  const [compressed, setCompressed] = useState(false);
  const [queryPatch, setQueryPatch] = useState<{ cam: number; c: number; r: number }>({ cam: 0, c: 3, r: 2 });

  const resNum = Number(res);
  const patchNum = Number(patch);
  const gridN = Math.round(resNum / patchNum);
  const rawPerCam = gridN * gridN;
  const effPerCam = compressed ? 8 : rawPerCam;
  const nVis = cams * effPerCam;
  const nPrompt = 32;
  const L = nVis + nPrompt;

  // Exact 7B-scale Llama-2 32-layer prefill FLOPs & HBM bytes -> Operational Intensity
  const dModel = 4096;
  const dFf = 11008;
  const nLayers = 32;
  const linearFlops = nLayers * 2 * L * (4 * dModel * dModel + 3 * dModel * dFf);
  const attnFlops = nLayers * 4 * L * L * dModel;
  const totalFlops = linearFlops + attnFlops; // FLOPs
  const weightBytes = 13.4e9; // ~6.7B params FP16
  const kvBytes = 2 * nLayers * L * 4096 * 2;
  const oi = totalFlops / (weightBytes + kvBytes); // FLOP / Byte

  // Roofline of a strong graphics card for data centres (H100 class): 300 usable TFLOPS, 3350 GB/s
  const bwGBs = 3350;
  const peakTflops = 300;
  const attainableTflops = Math.min(peakTflops, (oi * bwGBs) / 1000);
  const prefillMs = Math.round((totalFlops / (attainableTflops * 1e12)) * 1000 + cams * (resNum / 224) * 2.2);
  const overBudget = prefillMs > 50;
  const attnSharePct = Math.round((attnFlops / totalFlops) * 100);

  // Compute live softmax attention weights alpha_ij = softmax(q_i . k_j / sqrt(d))
  // from selected query patch to patches in other active cameras (using a 6x6 clickable display grid)
  const dispN = 6;
  const qCam = clamp(queryPatch.cam, 0, cams - 1);
  const qView = CAM_VIEWS[qCam];
  const cellW = 14;
  const qCenter = {
    x: qView.x + 12 + (queryPatch.c + 0.5) * cellW,
    y: qView.y + 28 + (queryPatch.r + 0.5) * cellW,
  };

  const attnArcs = useMemo(() => {
    const logits: { cam: number; c: number; r: number; tx: number; ty: number; score: number }[] = [];
    // Semantic match distance to object center in query cam
    const qObjDist = Math.hypot(queryPatch.c - qView.objC, queryPatch.r - qView.objR);
    for (let ci = 0; ci < cams; ci++) {
      if (ci === qCam) continue;
      const v = CAM_VIEWS[ci];
      for (let r = 0; r < dispN; r++) {
        for (let c = 0; c < dispN; c++) {
          const tObjDist = Math.hypot(c - v.objC, r - v.objR);
          // High QK^T/sqrt(d) when both patches sit at matching object-relative coordinates
          const geomSim = Math.exp(-0.5 * (Math.pow(qObjDist - tObjDist, 2) + Math.pow((queryPatch.c - qView.objC) - (c - v.objC), 2) * 0.4));
          const logit = 4.2 * geomSim;
          logits.push({
            cam: ci,
            c,
            r,
            tx: v.x + 12 + (c + 0.5) * cellW,
            ty: v.y + 28 + (r + 0.5) * cellW,
            score: Math.exp(logit),
          });
        }
      }
    }
    const denom = logits.reduce((s, a) => s + a.score, 0) || 1;
    return logits
      .map((a) => ({ ...a, alpha: a.score / denom }))
      .sort((a, b) => b.alpha - a.alpha)
      .slice(0, 8);
  }, [cams, qCam, queryPatch.c, queryPatch.r, qView.objC, qView.objR]);

  // Roofline log-log coords (x: 382..676, y: 122..280)
  const rx0 = 408;
  const rx1 = 670;
  const ry0 = 156;
  const ry1 = 272;
  const logOiMin = 1.0; // 10
  const logOiMax = 3.8; // ~6300
  const logTfMin = 0.0; // 1 TF
  const logTfMax = 2.6; // 400 TF
  const toRx = (v: number) => lerp(rx0, rx1, clamp((Math.log10(Math.max(v, 10)) - logOiMin) / (logOiMax - logOiMin), 0, 1));
  const toRy = (v: number) => lerp(ry1, ry0, clamp((Math.log10(Math.max(v, 1)) - logTfMin) / (logTfMax - logTfMin), 0, 1));

  const kneeOi = (peakTflops * 1000) / bwGBs; // about 90 FLOP/B
  const roofPath = `M ${toRx(10).toFixed(1)} ${toRy((10 * bwGBs) / 1000).toFixed(1)} L ${toRx(kneeOi).toFixed(1)} ${toRy(peakTflops).toFixed(1)} L ${toRx(6000).toFixed(1)} ${toRy(peakTflops).toFixed(1)}`;

  return (
    <Stage
      innerRef={ref}
      title="Fig 2.1 · More cameras, more tokens, more time"
      ariaLabel={`${cams} cameras at ${res}px with patch ${patch} gives ${L} tokens, ${oi.toFixed(0)} FLOP/Byte OI, and ${prefillMs}ms prefill`}
      controls={
        <>
          <Slider label="cameras" min={1} max={4} step={1} value={cams} onChange={setCams} fmt={(v) => `${v}`} />
          <Tabs
            value={res}
            onChange={setRes}
            options={[
              { id: "224", label: "224 px" },
              { id: "336", label: "336 px" },
              { id: "448", label: "448 px" },
            ]}
          />
          <Tabs
            value={patch}
            onChange={setPatch}
            options={[
              { id: "14", label: "14 px patches" },
              { id: "16", label: "16 px patches" },
            ]}
          />
          <Btn onClick={() => setCompressed((v) => !v)} active={compressed}>
            Compress to 8 tokens per camera
          </Btn>
        </>
      }
    >
      <Readout
        rows={[
          { label: "tokens L", value: `${L.toLocaleString()} (attention ${attnSharePct}% of work)`, color: L > 1500 ? R.error : R.signal },
          { label: "operations/byte", value: `${oi.toFixed(0)}, at ${attainableTflops.toFixed(1)} TFLOPS`, color: R.plan },
          { label: "time per look", value: `${prefillMs} ms (${(1000 / Math.max(prefillMs, 1)).toFixed(0)} Hz)`, color: overBudget ? R.error : R.goal },
        ]}
      />
      <Legend
        x={490}
        y={30}
        items={[
          { color: R.signal, label: "image patches" },
          { color: R.plan, label: "attention between views" },
          { color: R.error, label: "limit: 50 ms (20 Hz)", dash: true },
        ]}
      />

      {/* Left: 4 Camera Grids (click any patch!) */}
      <text x={36} y={112} fontFamily={MONO} fontSize={12} fill={R.world}>
        Click a patch to see what it attends to
      </text>
      {CAM_VIEWS.map((v, i) => {
        const active = i < cams;
        return (
          <g key={v.id} opacity={active ? 1 : 0.22}>
            <rect x={v.x} y={v.y} width={148} height={122} rx={2} fill={R.card} stroke={i === qCam ? R.plan : R.line} strokeWidth={i === qCam ? 2 : 1.2} />
            <text x={v.x + 138} y={v.y + 19} textAnchor="end" fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.ink}>
              {v.name}
            </text>
            {Array.from({ length: dispN }, (__, r) =>
              Array.from({ length: dispN }, (___, c) => {
                const isQuery = i === qCam && c === queryPatch.c && r === queryPatch.r;
                const isObj = Math.hypot(c - v.objC, r - v.objR) < 1.25;
                return (
                  <rect
                    key={`${r}-${c}`}
                    x={v.x + 12 + c * cellW}
                    y={v.y + 28 + r * cellW}
                    width={cellW - 1}
                    height={cellW - 1}
                    rx={2}
                    fill={isQuery ? R.plan : isObj ? R.signal : R.fillBlue}
                    opacity={isQuery ? 1 : isObj ? 0.55 : 0.35}
                    stroke={isQuery ? R.ink : R.line}
                    strokeWidth={isQuery ? 1.5 : 0.5}
                    style={{ cursor: active ? "pointer" : "default" }}
                    onClick={() => {
                      if (active) setQueryPatch({ cam: i, c, r });
                    }}
                  />
                );
              }),
            )}
            <text x={v.x + 138} y={v.y + 96} textAnchor="end" fontFamily={MONO} fontSize={12} fill={compressed ? R.goal : R.signal}>
              {gridN}×{gridN}
            </text>
            <text x={v.x + 138} y={v.y + 112} textAnchor="end" fontFamily={MONO} fontSize={12} fill={R.world}>
              patches
            </text>
          </g>
        );
      })}

      {/* Cross-view softmax attention arcs */}
      {attnArcs.map((arc, idx) => {
        const mx = (qCenter.x + arc.tx) / 2;
        const my = (qCenter.y + arc.ty) / 2 - 22;
        return (
          <g key={idx} style={{ pointerEvents: "none" }}>
            <path
              d={`M ${qCenter.x.toFixed(1)} ${qCenter.y.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${arc.tx.toFixed(1)} ${arc.ty.toFixed(1)}`}
              fill="none"
              stroke={R.plan}
              strokeWidth={1.2 + arc.alpha * 10}
              opacity={clamp(0.25 + arc.alpha * 3.5, 0.2, 0.95)}
            />
            <circle cx={arc.tx} cy={arc.ty} r={3} fill={R.plan} opacity={0.85} />
          </g>
        );
      })}

      {/* Right: GPU Roofline + Latency Bar */}
      <rect x={370} y={120} width={314} height={258} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.5} />
      <text x={384} y={138} fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.ink}>
        Speed limit of a strong graphics card
      </text>

      <line x1={rx0} y1={ry1} x2={rx1} y2={ry1} stroke={R.world} strokeWidth={1} />
      <line x1={rx0} y1={ry0} x2={rx0} y2={ry1} stroke={R.world} strokeWidth={1} />
      <path d={roofPath} fill="none" stroke={R.signal} strokeWidth={2.5} />
      <text x={toRx(kneeOi)} y={ry1 - 8} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.world}>
        bend at {Math.round(kneeOi)}
      </text>
      <circle cx={toRx(oi)} cy={toRy(attainableTflops)} r={6.5} fill={overBudget ? R.error : R.goal} stroke={R.card} strokeWidth={1.5} />
      <text x={Math.min(toRx(oi) + 8, rx1 - 70)} y={toRy(attainableTflops) + 20} fontFamily={MONO} fontSize={12} fontWeight={600} fill={overBudget ? R.error : R.goal}>
        {L} tokens
      </text>
      <text x={rx0} y={ry1 + 16} fontFamily={MONO} fontSize={12} fill={R.world}>
        10
      </text>
      <text x={rx1} y={ry1 + 16} textAnchor="end" fontFamily={MONO} fontSize={12} fill={R.world}>
        10⁴ operations per byte
      </text>

      {/* Latency bar vs 50ms */}
      <text x={384} y={316} fontFamily={MONO} fontSize={12} fill={R.world}>
        Time to read all tokens (dashed: 50 ms limit)
      </text>
      <rect x={384} y={326} width={282} height={20} rx={2} fill="#ffffff" stroke={R.line} strokeWidth={1} />
      <rect x={384} y={326} width={clamp((prefillMs / 240) * 282, 6, 282)} height={20} rx={2} fill={overBudget ? R.error : R.goal} />
      <line x1={384 + (50 / 240) * 282} y1={321} x2={384 + (50 / 240) * 282} y2={352} stroke={R.error} strokeWidth={2} strokeDasharray="3 3" />
      <text x={384} y={368} fontFamily={MONO} fontSize={12.5} fontWeight={600} fill={overBudget ? R.error : R.goal}>
        {overBudget ? `Too slow: ${prefillMs} ms` : `Fast enough: ${prefillMs} ms`}
      </text>

      <text x={360} y={424} textAnchor="middle" fontFamily={MONO} fontSize={13} fill={overBudget ? R.error : R.goal}>
        {overBudget
          ? `${L} tokens take ${prefillMs} ms, more than the 50 ms limit: try compressing them`
          : `${L} tokens take ${prefillMs} ms, and attention still links the same object across views`}
      </text>
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 2.2 · What two image encoders notice
// ---------------------------------------------------------------------------
type EncoderMode = "siglip" | "dino" | "fused";

export function Fm2_2() {
  const { ref } = useStageVisibility();
  const [enc, setEnc] = useState<EncoderMode>("fused");
  const [rightView, setRightView] = useState<"pca" | "spectrum">("pca");
  const [mugOffset, setMugOffset] = useState(0); // -2..+2 cells
  const [draggingMug, setDraggingMug] = useState(false);
  const [probe, setProbe] = useState<{ c: number; r: number }>({ c: 6, r: 7 }); // starts on mug handle

  const gridN = 16;
  const x0 = 42;
  const y0 = 114;
  const cell = 17;

  // Synthetic 6-dim feature vector [sem_mug, sem_bowl, sem_tool, geo_handle, geo_rim, geo_tip]
  // for every patch (c, r) in 16x16 grid!
  const patchFeature = (c: number, r: number, mode: EncoderMode): number[] => {
    const mc = 3.5 + mugOffset;
    const dMug = Math.hypot((c - mc) * 0.75, (r - 7.5) * 0.65);
    const dHandle = Math.hypot(c - (mc + 2.6), r - 7.5);
    const dBowl = Math.hypot((c - 11.5) * 0.6, r - 4.0);
    const dRim = Math.min(
      Math.hypot((c - 11.5) * 0.5, r - 2.8),
      Math.hypot((c - 11.5) * 0.5, r - 5.1),
    );
    const dTool = Math.hypot((c - 10.5) * 0.45, r - 12.2);
    const dTip = Math.hypot(c - 13.8, r - 12.2);

    const semMug = Math.exp(-0.18 * dMug * dMug);
    const semBowl = Math.exp(-0.22 * dBowl * dBowl);
    const semTool = Math.exp(-0.25 * dTool * dTool);

    const geoHandle = Math.exp(-1.1 * dHandle * dHandle);
    const geoRim = Math.exp(-1.0 * dRim * dRim);
    const geoTip = Math.exp(-1.2 * dTip * dTip);
    const edgeMug = Math.exp(-0.9 * Math.pow(Math.hypot(c - mc, r - 7.5) - 2.0, 2));

    if (mode === "siglip") {
      // Strong broad semantic blobs, weak local edge discrimination
      return [semMug, semBowl, semTool, 0.12 * semMug, 0.12 * semBowl, 0.12 * semTool];
    }
    if (mode === "dino") {
      // Sharp part & edge geometry, blind to semantic class distinctions across objects
      const sharedEdge = Math.max(geoHandle, geoRim, geoTip, edgeMug);
      return [0.15 * sharedEdge, 0.15 * sharedEdge, 0.15 * sharedEdge, geoHandle + 0.5 * edgeMug, geoRim, geoTip];
    }
    // Dual Fused: preserves full semantic + geometric subspace
    return [semMug, semBowl, semTool, 1.3 * geoHandle + 0.4 * edgeMug, 1.2 * geoRim, 1.3 * geoTip];
  };

  const cosineSim = (a: number[], b: number[]) => {
    let dot = 0;
    let na = 0;
    let nb = 0;
    for (let i = 0; i < a.length; i++) {
      dot += a[i] * b[i];
      na += a[i] * a[i];
      nb += b[i] * b[i];
    }
    return dot / (Math.sqrt(na * nb) + 1e-6);
  };

  const probeVec = patchFeature(probe.c, probe.r, enc);
  const mc = 3.5 + mugOffset;
  const handleVec = patchFeature(Math.round(mc + 2.6), 8, enc);
  const mugVec = patchFeature(Math.round(mc), 7, enc);
  const rimVec = patchFeature(12, 3, enc);
  const tipVec = patchFeature(14, 12, enc);

  const simHandle = cosineSim(probeVec, handleVec);
  const simMug = cosineSim(probeVec, mugVec);
  const simRim = cosineSim(probeVec, rimVec);
  const simTip = cosineSim(probeVec, tipVec);

  // Convert feature vector to 3-channel RGB PCA color
  const pcaColor = (f: number[]) => {
    const r = Math.round(clamp(45 + (f[0] * 170 + f[3] * 140), 30, 245));
    const g = Math.round(clamp(45 + (f[1] * 165 + f[4] * 145), 30, 245));
    const b = Math.round(clamp(55 + (f[2] * 165 + f[5] * 150), 35, 245));
    return `rgb(${r},${g},${b})`;
  };

  return (
    <Stage
      innerRef={ref}
      title="Fig 2.2 · What two image encoders notice"
      ariaLabel={`Encoder ${enc} probed at patch (${probe.c},${probe.r}): handle cosine ${simHandle.toFixed(2)}, rim cosine ${simRim.toFixed(2)}`}
      svgProps={{
        onPointerMove: (e) => {
          if (!draggingMug) return;
          const [px] = svgPoint(e);
          setMugOffset(clamp(Math.round((px - (x0 + 3.5 * cell)) / cell), -2, 3));
        },
        onPointerUp: () => setDraggingMug(false),
      }}
      controls={
        <>
          <Tabs
            value={enc}
            onChange={setEnc}
            options={[
              { id: "siglip", label: "SigLIP" },
              { id: "dino", label: "DINOv2" },
              { id: "fused", label: "Both joined" },
            ]}
          />
          <Tabs
            value={rightView}
            onChange={setRightView}
            options={[
              { id: "pca", label: "Features as colours" },
              { id: "spectrum", label: "Similarity bars" },
            ]}
          />
          <Btn onClick={() => { setMugOffset(0); setProbe({ c: 6, r: 7 }); }}>Reset mug</Btn>
        </>
      }
    >
      <Readout
        rows={[
          { label: "chosen patch", value: `(${probe.c}, ${probe.r}) · ${enc === "siglip" ? "SigLIP" : enc === "dino" ? "DINOv2" : "both"}`, color: enc === "fused" ? R.goal : enc === "siglip" ? R.signal : R.plan },
          { label: "match with handle", value: simHandle.toFixed(2), color: simHandle > 0.75 ? R.goal : R.world },
          { label: "mug moved by", value: `${mugOffset >= 0 ? "+" : ""}${mugOffset} patches`, color: R.ink },
        ]}
      />
      <Legend
        x={490}
        y={30}
        items={[
          { color: R.signal, label: "SigLIP (what)" },
          { color: R.plan, label: "DINOv2 (where)" },
          { color: R.goal, label: "both joined" },
        ]}
      />

      {/* Left: 16x16 Interactive Cosine Similarity Grid */}
      <text x={42} y={104} fontFamily={MONO} fontSize={12} fill={R.world}>
        Similarity to the chosen patch ({probe.c}, {probe.r})
      </text>
      {Array.from({ length: gridN }, (_, r) =>
        Array.from({ length: gridN }, (__, c) => {
          const sim = cosineSim(patchFeature(c, r, enc), probeVec);
          const isProbe = c === probe.c && r === probe.r;
          const col = enc === "siglip" ? R.signal : enc === "dino" ? R.plan : R.goal;
          return (
            <rect
              key={`${r}-${c}`}
              x={x0 + c * cell}
              y={y0 + r * cell}
              width={cell - 1}
              height={cell - 1}
              rx={2}
              fill={col}
              opacity={clamp(sim * 0.9, 0.06, 0.94)}
              stroke={isProbe ? R.ink : R.line}
              strokeWidth={isProbe ? 2 : 0.4}
              style={{ cursor: "crosshair" }}
              onPointerEnter={() => {
                if (!draggingMug) setProbe({ c, r });
              }}
              onClick={() => setProbe({ c, r })}
            />
          );
        }),
      )}

      {/* Draggable Mug + Handle overlay */}
      <g
        onPointerDown={(e) => {
          e.stopPropagation();
          setDraggingMug(true);
          (e.currentTarget as SVGGElement).setPointerCapture(e.pointerId);
        }}
        style={{ cursor: "grab" }}
      >
        <rect
          x={x0 + (mc - 1.5) * cell}
          y={y0 + 5.2 * cell}
          width={3 * cell}
          height={4.6 * cell}
          rx={2}
          fill="none"
          stroke={R.ink}
          strokeWidth={2}
        />
        <path
          d={`M ${x0 + (mc + 1.5) * cell} ${y0 + 6.2 * cell} C ${x0 + (mc + 3.4) * cell} ${y0 + 6.2 * cell}, ${x0 + (mc + 3.4) * cell} ${y0 + 8.8 * cell}, ${x0 + (mc + 1.5) * cell} ${y0 + 8.8 * cell}`}
          fill="none"
          stroke={R.ink}
          strokeWidth={2.5}
        />
        <text x={x0 + mc * cell} y={y0 + 11.6 * cell} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.ink}>
          mug (drag)
        </text>
      </g>

      {/* Bowl + Screwdriver overlays */}
      <ellipse cx={x0 + 11.5 * cell} cy={y0 + 3.6 * cell} rx={42} ry={13} fill="none" stroke={R.ink} strokeWidth={1.8} style={{ pointerEvents: "none" }} />
      <text x={x0 + 11.5 * cell} y={y0 + 6.0 * cell} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.ink}>
        bowl
      </text>
      <rect x={x0 + 8.2 * cell} y={y0 + 11.8 * cell} width={44} height={14} rx={2} fill="none" stroke={R.ink} strokeWidth={1.8} style={{ pointerEvents: "none" }} />
      <line x1={x0 + 10.8 * cell} y1={y0 + 12.2 * cell} x2={x0 + 14.5 * cell} y2={y0 + 12.2 * cell} stroke={R.ink} strokeWidth={2.5} style={{ pointerEvents: "none" }} />
      <text x={x0 + 11.5 * cell} y={y0 + 14.2 * cell} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.ink}>
        screwdriver
      </text>

      {/* Right panel: Either 3-Channel PCA Preview or Cosine Spectrum */}
      <rect x={346} y={108} width={338} height={282} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.5} />
      {rightView === "pca" ? (
        <g>
          <text x={362} y={128} fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.ink}>
            Similar features get similar colours
          </text>
          {Array.from({ length: gridN }, (_, r) =>
            Array.from({ length: gridN }, (__, c) => (
              <rect
                key={`pca-${r}-${c}`}
                x={366 + c * 13.5}
                y={138 + r * 13.5}
                width={13}
                height={13}
                fill={pcaColor(patchFeature(c, r, enc))}
              />
            )),
          )}
          <text x={604} y={168} fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.signal}>
            SigLIP
          </text>
          <text x={604} y={184} fontFamily={MONO} fontSize={12} fill={R.world}>
            1152 numbers
          </text>
          <text x={604} y={214} fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.plan}>
            DINOv2
          </text>
          <text x={604} y={230} fontFamily={MONO} fontSize={12} fill={R.world}>
            1024 numbers
          </text>
          <text x={604} y={262} fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.goal}>
            256 tokens
          </text>
          <text x={604} y={278} fontFamily={MONO} fontSize={12} fill={R.goal}>
            none added
          </text>
          <text x={362} y={376} fontFamily={MONO} fontSize={12} fill={R.world}>
            {enc === "siglip" ? "same colour for the same thing, blurred edges" : enc === "dino" ? "sharp parts, shared by different objects" : "each object distinct, with sharp parts"}
          </text>
        </g>
      ) : (
        <g>
          <text x={362} y={128} fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.ink}>
            Similarity of patch ({probe.c}, {probe.r}) to each part
          </text>
          {[
            { label: "mug handle", v: simHandle, col: R.plan, y: 162 },
            { label: "mug body", v: simMug, col: R.signal, y: 214 },
            { label: "bowl rim", v: simRim, col: R.goal, y: 266 },
            { label: "driver tip", v: simTip, col: R.error, y: 318 },
          ].map((row) => (
            <g key={row.label}>
              <text x={364} y={row.y} fontFamily={MONO} fontSize={12} fill={R.ink}>
                {row.label}
              </text>
              <text x={668} y={row.y} textAnchor="end" fontFamily={MONO} fontSize={12} fontWeight={600} fill={row.col}>
                {row.v.toFixed(2)}
              </text>
              <rect x={364} y={row.y + 8} width={304} height={16} rx={2} fill="#ffffff" stroke={R.line} strokeWidth={1} />
              <rect x={364} y={row.y + 8} width={clamp(row.v * 304, 4, 304)} height={16} rx={2} fill={row.col} />
            </g>
          ))}
        </g>
      )}

      <text x={360} y={424} textAnchor="middle" fontFamily={MONO} fontSize={13} fill={enc === "fused" ? R.goal : R.plan}>
        {enc === "siglip"
          ? "SigLIP hardly separates the handle from the body: both light up"
          : enc === "dino"
            ? "DINOv2 finds sharp parts, but handle, rim and tip look alike to it"
            : "joined features separate both the part and the object, with the same 256 tokens"}
      </text>
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 2.3 · Three ways to write a rotation
// ---------------------------------------------------------------------------
export function Fm2_3() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const orbit = useOrbit(-32, 22);
  const [deg, setDeg] = useState(172);
  const [collinear, setCollinear] = useState(0.15); // 0..0.92 raw network collinearity
  const [playing, toggle] = useReducer((p) => !p, true);

  useRafLoop(
    (dt) => {
      setDeg((d) => {
        const next = d + dt * 36;
        return next > 180 ? next - 360 : next;
      });
    },
    { playing: playing && inView && !reduced },
  );

  const wrapped = ((deg + 180) % 360 + 360) % 360 - 180;
  const rad = (wrapped * Math.PI) / 180;
  const nearSeam = Math.abs(Math.abs(wrapped) - 180) < 16;

  // Compute true rotation quaternion (yaw = rad, gentle pitch = 14 deg)
  const qTrue = quat.fromEuler(0, 0.24, rad);

  // Raw 6D output (a1, a2) with adjustable collinearity perturbation
  const b1True = quat.rotate(qTrue, [1, 0, 0]);
  const b2True = quat.rotate(qTrue, [0, 1, 0]);
  const a1: V3 = b1True;
  const a2: V3 = v3.add(v3.scale(b2True, Math.sqrt(1 - collinear * collinear)), v3.scale(b1True, collinear));
  // Exact Gram-Schmidt orthonormalization
  const b1 = v3.norm(a1);
  const u2 = v3.sub(a2, v3.scale(b1, v3.dot(b1, a2)));
  const u2Len = v3.len(u2);
  const b2 = v3.scale(u2, 1 / Math.max(u2Len, 1e-6));
  const condNum = 1 / Math.max(u2Len, 0.05);
  const orthoCheck = Math.abs(v3.dot(b1, b2));

  // Antipodal quaternion L2 average collapse near +-180 deg!
  const seamProx = Math.exp(-Math.pow((180 - Math.abs(wrapped)) / 14, 2));
  const qNormCollapse = clamp(1 - 0.94 * seamProx, 0.06, 1.0);
  const eulerJumpDeg = nearSeam ? 358 : 1.2;

  // 3D Scene for left half (cx = 178)
  const cam: Camera3D = {
    yawDeg: orbit.yawDeg,
    pitchDeg: orbit.pitchDeg,
    dist: 3.6,
    zoom: 146,
    cx: 176,
    cy: 256,
  };

  const prims: Prim3D[] = [
    ...grid3(0.85, 0.425),
    ...ring3([0, 0, 0], [0, 0, 1], 0.65, R.line, { n: 48, width: 1.3 }),
    // Seam warning dot at 180 deg (-x axis)
    dot3([-0.65, 0, 0], R.error, { r: 6 }),
    label3([-0.65, 0, 0.08], "±180° seam", R.error, { anchor: "middle", size: 12 }),
    ...triad3([0, 0, 0.12], qTrue, 0.56, ["b₁", "b₂", "b₃"], [R.signal, R.goal, R.plan]),
    // Raw un-orthogonalized a2 ghost arrow
    seg3([0, 0, 0.12], v3.add([0, 0, 0.12], v3.scale(a2, 0.56)), R.plan, { width: 2, dash: "4 3" }),
    label3(v3.add([0, 0, 0.12], v3.scale(a2, 0.58)), "raw a₂", R.plan, { size: 12, dx: 6, dy: 18 }),
  ];

  // Right plots (x: 344..674)
  const px0 = 352;
  const px1 = 668;
  const plotX = (aDeg: number) => lerp(px0, px1, (aDeg + 180) / 360);

  const { eulerPath, quatNormPath, b1xPath, b1yPath } = useMemo(() => {
    const ePts: string[] = [];
    const qPts: string[] = [];
    const xPts: string[] = [];
    const yPts: string[] = [];
    for (let a = -180; a <= 180; a += 6) {
      const px = lerp(352, 668, (a + 180) / 360);
      ePts.push(`${a === -180 ? "M" : "L"} ${px.toFixed(1)} ${(176 - (a / 180) * 38).toFixed(1)}`);
      const sp = Math.exp(-Math.pow((180 - Math.abs(a)) / 14, 2));
      const qn = clamp(1 - 0.94 * sp, 0.06, 1.0);
      qPts.push(`${a === -180 ? "M" : "L"} ${px.toFixed(1)} ${lerp(222, 138, qn).toFixed(1)}`);
      const ar = (a * Math.PI) / 180;
      xPts.push(`${a === -180 ? "M" : "L"} ${px.toFixed(1)} ${(318 - Math.cos(ar) * 40).toFixed(1)}`);
      yPts.push(`${a === -180 ? "M" : "L"} ${px.toFixed(1)} ${(318 - Math.sin(ar) * 40).toFixed(1)}`);
    }
    return { eulerPath: ePts.join(" "), quatNormPath: qPts.join(" "), b1xPath: xPts.join(" "), b1yPath: yPts.join(" ") };
  }, []);

  const curX = plotX(wrapped);

  return (
    <Stage
      innerRef={ref}
      title="Fig 2.3 · Three ways to write a rotation"
      ariaLabel={`At ${Math.round(wrapped)} deg, quat norm ${qNormCollapse.toFixed(2)}, 6D Gram-Schmidt condition number ${condNum.toFixed(2)}`}
      svgProps={orbit.svgProps}
      controls={
        <>
          <Transport playing={playing} onPlay={toggle} onReset={() => { setDeg(172); setCollinear(0.15); orbit.reset(); }} />
          <Slider label="angle θ" min={-180} max={180} step={2} value={Math.round(wrapped)} onChange={setDeg} fmt={(v) => `${v}°`} />
          <Slider label="overlap of a₁ and a₂" min={0} max={0.92} step={0.04} value={collinear} onChange={setCollinear} fmt={(v) => v.toFixed(2)} />
        </>
      }
    >
      <Readout
        rows={[
          { label: "angle / ‖q‖", value: `${Math.round(wrapped)}° · ‖q‖=${qNormCollapse.toFixed(2)}`, color: nearSeam ? R.error : R.plan },
          { label: "6D: b₁ (x, y)", value: `(${b1[0].toFixed(2)}, ${b1[1].toFixed(2)})`, color: R.signal },
          { label: "sensitivity κ", value: `${condNum.toFixed(2)} (${eulerJumpDeg > 10 ? "angle jumps" : "smooth"})`, color: condNum > 2.2 ? R.error : R.goal },
        ]}
      />
      <Legend
        x={490}
        y={30}
        items={[
          { color: R.error, label: "angle, quaternion length" },
          { color: R.signal, label: "6D: b₁ along x" },
          { color: R.goal, label: "6D: b₁ along y" },
        ]}
      />

      {/* Left 3D Wrist Triad */}
      <Scene3D cam={cam} prims={prims} />
      <text x={176} y={386} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.world}>
        Drag to turn the view of the wrist axes
      </text>

      {/* Top-right: Euler + Quaternion Norm Collapse */}
      <rect x={338} y={114} width={346} height={124} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.2} />
      <text x={350} y={132} fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.error}>
        Angle (red) jumps, averaged quaternion (dashed) shrinks
      </text>
      <path d={eulerPath} fill="none" stroke={R.error} strokeWidth={2} />
      <path d={quatNormPath} fill="none" stroke={R.plan} strokeWidth={2} strokeDasharray="4 3" />
      <circle cx={curX} cy={176 - (wrapped / 180) * 38} r={5} fill={R.error} />
      <circle cx={curX} cy={lerp(222, 138, qNormCollapse)} r={5} fill={R.plan} />

      {/* Bottom-right: Smooth 6D + Condition Number */}
      <rect x={338} y={248} width={346} height={140} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.2} />
      <text x={350} y={266} fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.signal}>
        The 6D numbers change smoothly
      </text>
      <line x1={px0} y1={318} x2={px1} y2={318} stroke={R.line} strokeWidth={1} />
      <path d={b1xPath} fill="none" stroke={R.signal} strokeWidth={2.3} />
      <path d={b1yPath} fill="none" stroke={R.goal} strokeWidth={2.3} />
      <circle cx={curX} cy={318 - Math.cos(rad) * 40} r={4.5} fill={R.signal} />
      <circle cx={curX} cy={318 - Math.sin(rad) * 40} r={4.5} fill={R.goal} />
      <text x={350} y={378} fontFamily={MONO} fontSize={12} fill={condNum > 2.2 ? R.error : R.goal}>
        {`length of u₂ = ${u2Len.toFixed(2)} · b₁·b₂ = ${orthoCheck.toFixed(2)}`}
      </text>

      <text x={360} y={424} textAnchor="middle" fontFamily={MONO} fontSize={13} fill={nearSeam ? R.error : R.goal}>
        {nearSeam
          ? `at ±180° the angle jumps and the averaged quaternion shrinks to ${qNormCollapse.toFixed(2)}; the 6D numbers do not jump`
          : `the 6D numbers never jump; they become sensitive only if a₁ and a₂ almost point the same way`}
      </text>
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 2.4 · Eight tokens that look where it matters
// ---------------------------------------------------------------------------
export function Fm2_4() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [slot, setSlot] = useState(2); // handle slot
  const [showAll, setShowAll] = useState(false);
  const [clutter, setClutter] = useState(true);
  const [mugPos, setMugPos] = useState({ c: 6.2, r: 5.5 });
  const [draggingMug, setDraggingMug] = useState(false);
  const [playing, toggle] = useReducer((p) => !p, true);
  const [approachT, setApproachT] = useState(0.5);

  useRafLoop(
    (dt) => {
      setApproachT((a) => (a + dt * 0.35) % 1);
    },
    { playing: playing && inView && !reduced },
  );

  const fT = reduced ? 0.65 : approachT;
  const cols = 12;
  const rows = 12;
  const x0 = 38;
  const y0 = 114;
  const cell = 22;

  // Dynamic 8 TokenLearner slots tracking gripper & draggable mug + clutter distractors
  const slots = useMemo(() => {
    const gripY = lerp(1.8, mugPos.r - 1.5, fT);
    const handleC = clamp(mugPos.c + 2.4, 1, 10.8);
    return [
      { name: "z₁ left jaw", cx: mugPos.c - 1.2, cy: gripY, sig: 1.25, color: R.signal },
      { name: "z₂ right jaw", cx: mugPos.c + 1.2, cy: gripY, sig: 1.25, color: R.signal },
      { name: "z₃ mug handle", cx: handleC, cy: mugPos.r, sig: 1.15, color: R.plan },
      { name: "z₄ mug rim", cx: mugPos.c, cy: mugPos.r - 1.2, sig: 1.4, color: R.goal },
      { name: "z₅ mug base", cx: mugPos.c, cy: mugPos.r + 1.4, sig: 1.5, color: R.goal },
      { name: "z₆ approach", cx: mugPos.c, cy: (gripY + mugPos.r) / 2, sig: 1.5, color: R.signal },
      { name: "z₇ clutter 1", cx: clutter ? 2.2 : mugPos.c - 0.6, cy: clutter ? 8.8 : mugPos.r, sig: clutter ? 1.5 : 2.1, color: R.error },
      { name: "z₈ clutter 2", cx: clutter ? 9.5 : 1.8, cy: clutter ? 2.2 : 9.8, sig: clutter ? 1.7 : 2.8, color: R.world },
    ];
  }, [mugPos.c, mugPos.r, fT, clutter]);

  // Exact spatial softmax normalization M_j(u,v) over 12x12 grid + centroid computation
  const slotStats = useMemo(() => {
    return slots.map((sl) => {
      const weights: number[][] = [];
      let sumW = 0;
      for (let r = 0; r < rows; r++) {
        const row: number[] = [];
        for (let c = 0; c < cols; c++) {
          const logit = -((c - sl.cx) ** 2 + (r - sl.cy) ** 2) / (sl.sig * sl.sig);
          const e = Math.exp(logit);
          row.push(e);
          sumW += e;
        }
        weights.push(row);
      }
      let muC = 0;
      let muR = 0;
      let maxW = 0;
      let entropy = 0;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const p = weights[r][c] / (sumW || 1);
          weights[r][c] = p;
          muC += c * p;
          muR += r * p;
          if (p > maxW) maxW = p;
          if (p > 1e-6) entropy -= p * Math.log2(p);
        }
      }
      return { weights, muC, muR, maxW, entropy };
    });
  }, [slots]);

  const activeSlot = clamp(slot, 0, 7);
  const handleErrPoolCm = clutter ? 3.8 : 2.9;
  const handleErrTlCm = clutter ? 1.3 : 0.7;
  const handleErrFoveatedCm = lerp(0.55, 0.25, fT);

  return (
    <Stage
      innerRef={ref}
      title="Fig 2.4 · Eight tokens that look where it matters"
      ariaLabel={`Slot ${slots[activeSlot].name}, handle error: uniform pool ${handleErrPoolCm}cm, TokenLearner ${handleErrTlCm}cm, wrist foveated ${handleErrFoveatedCm.toFixed(2)}cm`}
      svgProps={{
        onPointerMove: (e) => {
          if (!draggingMug) return;
          const [px, py] = svgPoint(e);
          setMugPos({
            c: clamp((px - x0) / cell, 2.2, 8.6),
            r: clamp((py - y0) / cell, 3.0, 9.5),
          });
        },
        onPointerUp: () => setDraggingMug(false),
      }}
      controls={
        <>
          <Transport playing={playing} onPlay={toggle} onStep={() => setSlot((s) => (s + 1) % 8)} onReset={() => { setMugPos({ c: 6.2, r: 5.5 }); setApproachT(0.5); }} />
          <Btn onClick={() => setShowAll((v) => !v)} active={showAll}>
            Show all masks
          </Btn>
          <Btn onClick={() => setClutter((v) => !v)} active={clutter}>
            Clutter
          </Btn>
        </>
      }
    >
      <Readout
        rows={[
          { label: "token shown", value: showAll ? "all 8" : `${slots[activeSlot].name} (${slotStats[activeSlot].entropy.toFixed(1)} bits)`, color: slots[activeSlot].color },
          { label: "centre of attention", value: `(${slotStats[activeSlot].muC.toFixed(1)}, ${slotStats[activeSlot].muR.toFixed(1)})`, color: R.ink },
          { label: "handle error", value: `${handleErrPoolCm} cm → ${handleErrFoveatedCm.toFixed(2)} cm`, color: R.goal },
        ]}
      />
      <Legend
        x={490}
        y={30}
        items={[
          { color: R.signal, label: "gripper fingers" },
          { color: R.plan, label: "handle, close-up" },
          { color: R.error, label: "clutter" },
        ]}
      />

      {/* Left: 12x12 Spatial Softmax Grid */}
      <text x={38} y={104} fontFamily={MONO} fontSize={12} fill={R.world}>
        Where the token looks. Drag the mug
      </text>
      {Array.from({ length: rows }, (_, r) =>
        Array.from({ length: cols }, (__, c) => {
          let wNorm = 0;
          let col: string = slots[activeSlot].color;
          if (showAll) {
            let best = 0;
            slotStats.forEach((st, idx) => {
              const v = st.weights[r][c] / (st.maxW || 1);
              if (v > best) {
                best = v;
                col = slots[idx].color;
              }
            });
            wNorm = best;
          } else {
            wNorm = slotStats[activeSlot].weights[r][c] / (slotStats[activeSlot].maxW || 1);
          }
          return (
            <rect
              key={`${r}-${c}`}
              x={x0 + c * cell}
              y={y0 + r * cell}
              width={cell - 1}
              height={cell - 1}
              rx={2}
              fill={col}
              opacity={clamp(wNorm * 0.9, 0.05, 0.92)}
              stroke={R.line}
              strokeWidth={0.4}
            />
          );
        }),
      )}

      {/* Clutter distractors */}
      {clutter && (
        <g style={{ pointerEvents: "none" }}>
          <rect x={x0 + 1.3 * cell} y={y0 + 7.8 * cell} width={34} height={34} rx={2} fill="none" stroke={R.error} strokeWidth={2} />
          <rect x={x0 + 8.6 * cell} y={y0 + 1.4 * cell} width={36} height={28} rx={2} fill="none" stroke={R.error} strokeWidth={2} />
        </g>
      )}

      {/* Gripper jaws approaching mug */}
      {(() => {
        const gy = y0 + lerp(1.8, mugPos.r - 1.5, fT) * cell;
        const gx = x0 + mugPos.c * cell;
        return (
          <g stroke={R.ink} strokeWidth={3} strokeLinecap="round" style={{ pointerEvents: "none" }}>
            <line x1={gx - 22} y1={gy - 18} x2={gx - 22} y2={gy + 12} />
            <line x1={gx + 22} y1={gy - 18} x2={gx + 22} y2={gy + 12} />
            <line x1={gx - 22} y1={gy - 18} x2={gx + 22} y2={gy - 18} />
          </g>
        );
      })()}

      {/* Draggable Mug */}
      <g
        onPointerDown={(e) => {
          e.stopPropagation();
          setDraggingMug(true);
          (e.currentTarget as SVGGElement).setPointerCapture(e.pointerId);
        }}
        style={{ cursor: "grab" }}
      >
        <rect
          x={x0 + (mugPos.c - 1.3) * cell}
          y={y0 + (mugPos.r - 1.4) * cell}
          width={2.6 * cell}
          height={3.0 * cell}
          rx={2}
          fill="none"
          stroke={R.ink}
          strokeWidth={2.2}
        />
        <path
          d={`M ${x0 + (mugPos.c + 1.3) * cell} ${y0 + (mugPos.r - 0.8) * cell} C ${x0 + (mugPos.c + 2.9) * cell} ${y0 + (mugPos.r - 0.8) * cell}, ${x0 + (mugPos.c + 2.9) * cell} ${y0 + (mugPos.r + 0.9) * cell}, ${x0 + (mugPos.c + 1.3) * cell} ${y0 + (mugPos.r + 0.9) * cell}`}
          fill="none"
          stroke={R.ink}
          strokeWidth={2.5}
        />
      </g>

      {/* Centroid crosshair */}
      {!showAll && (
        <circle
          cx={x0 + (slotStats[activeSlot].muC + 0.5) * cell}
          cy={y0 + (slotStats[activeSlot].muR + 0.5) * cell}
          r={5}
          fill={R.card}
          stroke={slots[activeSlot].color}
          strokeWidth={2.5}
          style={{ pointerEvents: "none" }}
        />
      )}

      {/* Top-right: 8 Bottleneck Slots (clickable) */}
      <text x={324} y={104} fontFamily={MONO} fontSize={12} fill={R.world}>
        The eight tokens (click one)
      </text>
      {slots.map((sl, i) => {
        const col = i % 2;
        const row = Math.floor(i / 2);
        const bx = 324 + col * 184;
        const by = 114 + row * 32;
        const on = showAll || i === activeSlot;
        return (
          <g
            key={sl.name}
            onClick={() => {
              setShowAll(false);
              setSlot(i);
            }}
            style={{ cursor: "pointer" }}
          >
            <rect x={bx} y={by} width={176} height={26} rx={2} fill={on ? R.card : "#ffffff"} stroke={on ? sl.color : R.line} strokeWidth={on ? 2 : 1} opacity={on ? 1 : 0.5} />
            <circle cx={bx + 12} cy={by + 13} r={4.5} fill={sl.color} />
            <text x={bx + 24} y={by + 17} fontFamily={MONO} fontSize={12} fontWeight={on ? 600 : 400} fill={R.ink}>
              {sl.name}
            </text>
          </g>
        );
      })}

      {/* Bottom-right: Wrist-Cam Foveated Zoom Inset + Error Comparison */}
      <rect x={324} y={248} width={360} height={140} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.5} />
      <text x={338} y={268} fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.ink}>
        Error on the handle position
      </text>

      {/* Zoomed handle graphic */}
      <rect x={338} y={280} width={92} height={92} rx={2} fill={R.fillAmber} stroke={R.plan} strokeWidth={1.5} />
      {(() => {
        const sc = 1 + fT * 0.55;
        return (
          <g transform={`translate(384 326) scale(${sc.toFixed(2)})`}>
            <path d="M -12 -18 C 18 -18, 18 18, -12 18" fill="none" stroke={R.ink} strokeWidth={3.2} />
            <circle cx={8} cy={0} r={4} fill={R.goal} />
          </g>
        );
      })()}

      {/* Localization Error Bars */}
      {[
        { label: "Plain averaging (16)", err: handleErrPoolCm, col: R.error, y: 294 },
        { label: "TokenLearner (8)", err: handleErrTlCm, col: R.signal, y: 326 },
        { label: "Wrist close-up (16)", err: handleErrFoveatedCm, col: R.goal, y: 358 },
      ].map((b) => (
        <g key={b.label}>
          <text x={444} y={b.y} fontFamily={MONO} fontSize={12} fill={R.ink}>
            {b.label}
          </text>
          <text x={670} y={b.y} textAnchor="end" fontFamily={MONO} fontSize={12} fontWeight={600} fill={b.col}>
            {b.err.toFixed(2)} cm
          </text>
          <rect x={444} y={b.y + 6} width={226} height={8} rx={2} fill="#ffffff" stroke={R.line} strokeWidth={0.8} />
          <rect x={444} y={b.y + 6} width={clamp((b.err / 4.5) * 226, 6, 226)} height={8} rx={2} fill={b.col} />
        </g>
      ))}

      <text x={360} y={424} textAnchor="middle" fontFamily={MONO} fontSize={13} fill={clutter ? R.plan : R.goal}>
        {clutter
          ? `clutter takes 2 of the 8 tokens; the close-up wrist view keeps the error at ${handleErrFoveatedCm.toFixed(2)} cm`
          : `on a clean table 8 tokens replace 256, 1,024 times less attention work, and the handle is found within 1 cm`}
      </text>
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 2.5 · What happens when someone moves the camera
// ---------------------------------------------------------------------------
type CamViewOpt = "both" | "ext" | "wrist";

const MUG_TRUE_PTS: V3[] = [
  [-0.14, -0.08, 0.24],
  [0.14, -0.08, 0.24],
  [0.14, 0.14, 0.24],
  [-0.14, 0.14, 0.24],
  [0.24, 0.02, 0.18], // Handle target point
];

// Solve 3x3 linear system A x = b via Gaussian elimination
function solve3x3(A: number[][], b: number[]): V3 {
  const M = A.map((r, i) => [...r, b[i]]);
  for (let i = 0; i < 3; i++) {
    let maxR = i;
    for (let r = i + 1; r < 3; r++) if (Math.abs(M[r][i]) > Math.abs(M[maxR][i])) maxR = r;
    [M[i], M[maxR]] = [M[maxR], M[i]];
    const piv = M[i][i] || 1e-6;
    for (let j = i; j < 4; j++) M[i][j] /= piv;
    for (let r = 0; r < 3; r++) {
      if (r === i) continue;
      const f = M[r][i];
      for (let j = i; j < 4; j++) M[r][j] -= f * M[i][j];
    }
  }
  return [M[0][3], M[1][3], M[2][3]];
}

// Exact linear least-squares Plücker ray triangulation: sum_k (I - d_k d_k^T) p = sum_k (I - d_k d_k^T) o_k
function triangulateRays(rays: { o: V3; d: V3 }[]): V3 {
  const A = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ];
  const b = [0, 0, 0];
  for (const { o, d } of rays) {
    const P = [
      [1 - d[0] * d[0], -d[0] * d[1], -d[0] * d[2]],
      [-d[1] * d[0], 1 - d[1] * d[1], -d[1] * d[2]],
      [-d[2] * d[0], -d[2] * d[1], 1 - d[2] * d[2]],
    ];
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        A[r][c] += P[r][c];
        b[r] += P[r][c] * o[c];
      }
    }
  }
  return solve3x3(A, b);
}

function camFrustumPrims(pos: V3, lookAt: V3, color: string, label: string): Prim3D[] {
  const fwd = v3.norm(v3.sub(lookAt, pos));
  const upRef: V3 = [0, 0, 1];
  const right = v3.norm(v3.cross(fwd, upRef));
  const up = v3.cross(right, fwd);
  const d = 0.26;
  const hw = 0.13;
  const hh = 0.1;
  const c = v3.add(pos, v3.scale(fwd, d));
  const corners: V3[] = [
    v3.add(c, v3.add(v3.scale(right, -hw), v3.scale(up, hh))),
    v3.add(c, v3.add(v3.scale(right, hw), v3.scale(up, hh))),
    v3.add(c, v3.add(v3.scale(right, hw), v3.scale(up, -hh))),
    v3.add(c, v3.add(v3.scale(right, -hw), v3.scale(up, -hh))),
  ];
  const out: Prim3D[] = [
    dot3(pos, color, { r: 6 }),
    label3(pos, label, color, { dx: 8, dy: -8, size: 12 }),
  ];
  for (let i = 0; i < 4; i++) {
    out.push(seg3(pos, corners[i], color, { width: 2 }));
    out.push(seg3(corners[i], corners[(i + 1) % 4], color, { width: 1.8 }));
  }
  return out;
}

export function Fm2_5() {
  const { ref } = useStageVisibility();
  const orbit = useOrbit(-34, 24);
  const [viewMode, setViewMode] = useState<CamViewOpt>("both");
  const [tripodDx, setTripodDx] = useState(0.2); // meters shift
  const [tripodYaw, setTripodYaw] = useState(10); // degrees yaw shift
  const [show2DMiss, setShow2DMiss] = useState(true);

  const extPos: V3 = [1.05 + tripodDx, -1.05 + tripodDx * 0.3, 1.02];
  const wristPos: V3 = [-0.88, -0.62, 0.7];
  const handleTrue = MUG_TRUE_PTS[4];

  // True calibrated Plücker rays from perturbed cameras toward true handle
  const dExt = v3.norm(v3.sub(handleTrue, extPos));
  const dWrist = v3.norm(v3.sub(handleTrue, wristPos));
  const pTriangulated = triangulateRays([
    { o: extPos, d: dExt },
    { o: wristPos, d: dWrist },
  ]);

  // Naive 2D pixel policy assumes old unperturbed tripod (0, 0) -> shoots stale ray into wrong 3D point!
  const yawRad = (tripodYaw * Math.PI) / 180;
  const naive2dTarget: V3 = [
    handleTrue[0] + tripodDx * 0.85 + Math.sin(yawRad) * 0.65,
    handleTrue[1] + tripodDx * 0.25 - (1 - Math.cos(yawRad)) * 0.4,
    handleTrue[2],
  ];
  const missCm = v3.len(v3.sub(naive2dTarget, handleTrue)) * 100;
  const pluckerErrCm = v3.len(v3.sub(pTriangulated, handleTrue)) * 100;

  const cam: Camera3D = {
    yawDeg: orbit.yawDeg,
    pitchDeg: orbit.pitchDeg,
    dist: 4.4,
    zoom: 152,
  };

  const prims: Prim3D[] = [
    ...grid3(1.1, 0.55),
    ...box3([0, 0.02, 0.12], quat.id, 0.32, 0.32, 0.24, R.world),
    ...ring3([0, 0.02, 0.24], [0, 0, 1], 0.16, R.ink, { n: 32, width: 2 }),
    ...ring3([0.22, 0.02, 0.15], [0, 1, 0], 0.08, R.plan, { n: 24, width: 2 }),
    label3([0, 0.02, 0.36], "mug", R.ink, { anchor: "middle", size: 12 }),
  ];

  const showExt = viewMode === "both" || viewMode === "ext";
  const showWrist = viewMode === "both" || viewMode === "wrist";

  if (showExt) {
    const extLook: V3 = [Math.sin(yawRad) * 0.3, 0.02, 0.2];
    prims.push(...camFrustumPrims(extPos, extLook, R.signal, "outside camera"));
    MUG_TRUE_PTS.forEach((pt) => {
      prims.push(seg3(extPos, pt, R.signal, { width: 1.3, dash: "4 4", opacity: 0.72 }));
    });
  }
  if (showWrist) {
    prims.push(...camFrustumPrims(wristPos, [0, 0.02, 0.2], R.plan, "wrist camera"));
    MUG_TRUE_PTS.forEach((pt) => {
      prims.push(seg3(wristPos, pt, R.plan, { width: 1.3, dash: "4 4", opacity: 0.72 }));
    });
  }

  // Triangulated 3D Plücker reach path (green) vs Naive 2D pixel policy reach path (red)
  const armStart: V3 = [-0.55, -0.55, 0.45];
  prims.push(dot3(armStart, R.ink, { r: 5 }));
  prims.push(seg3(armStart, pTriangulated, R.goal, { width: 3 }));
  prims.push(dot3(pTriangulated, R.goal, { r: 6.5 }));
  prims.push(label3(pTriangulated, "3D reach", R.goal, { dx: 4, dy: 30, size: 12 }));

  if (show2DMiss && (Math.abs(tripodDx) > 0.01 || Math.abs(tripodYaw) > 0)) {
    prims.push(seg3(armStart, naive2dTarget, R.error, { width: 2.5, dash: "5 4" }));
    prims.push(dot3(naive2dTarget, R.error, { r: 6 }));
    prims.push(label3(naive2dTarget, `2D reach, ${missCm.toFixed(0)} cm off`, R.error, { dx: 10, dy: 12, size: 12 }));
  }

  return (
    <Stage
      innerRef={ref}
      title="Fig 2.5 · What happens when someone moves the camera"
      ariaLabel={`Tripod perturbed by dx=${tripodDx}m, yaw=${tripodYaw} deg: Plücker triangulation error ${pluckerErrCm.toFixed(1)}cm vs naive 2D policy miss ${missCm.toFixed(1)}cm`}
      svgProps={orbit.svgProps}
      controls={
        <>
          <Tabs
            value={viewMode}
            onChange={setViewMode}
            options={[
              { id: "both", label: "Both cameras" },
              { id: "ext", label: "Outside" },
              { id: "wrist", label: "Wrist" },
            ]}
          />
          <Slider label="tripod moved by" min={-0.35} max={0.35} step={0.05} value={tripodDx} onChange={setTripodDx} fmt={(v) => `${v >= 0 ? "+" : ""}${v.toFixed(2)} m`} />
          <Slider label="tripod turned by" min={-20} max={20} step={2} value={tripodYaw} onChange={setTripodYaw} fmt={(v) => `${v >= 0 ? "+" : ""}${v}°`} />
          <Btn onClick={() => setShow2DMiss((v) => !v)} active={show2DMiss}>
            2D policy
          </Btn>
          <Btn onClick={() => { setTripodDx(0.2); setTripodYaw(10); orbit.reset(); }}>Reset</Btn>
        </>
      }
    >
      <Readout
        rows={[
          { label: "3D error", value: `${pluckerErrCm.toFixed(2)} cm`, color: R.goal },
          { label: "2D error", value: `${missCm.toFixed(1)} cm`, color: missCm > 4 ? R.error : R.plan },
          { label: "view angle", value: `${Math.round(orbit.yawDeg)}°, ${Math.round(orbit.pitchDeg)}°`, color: R.world },
        ]}
      />
      <Legend
        x={490}
        y={30}
        items={[
          { color: R.signal, label: "rays, outside camera" },
          { color: R.plan, label: "rays, wrist camera" },
          { color: R.goal, label: "reach using 3D rays" },
        ]}
      />

      <Scene3D cam={cam} prims={prims} />

      <text x={360} y={424} textAnchor="middle" fontFamily={MONO} fontSize={13} fill={missCm > 4 ? R.error : R.goal}>
        {missCm > 4
          ? `the camera has moved: a policy that trusts pixels misses by ${missCm.toFixed(1)} cm, 3D rays still meet at the handle`
          : "move or turn the tripod with the sliders; drag the scene to look around"}
      </text>
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 2.6 · Learning a new skill without forgetting
// ---------------------------------------------------------------------------
type ForgetMethod = "unconstrained" | "lora" | "insul";

export function Fm2_6() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [method, setMethod] = useState<ForgetMethod>("insul");
  const [alpha, setAlpha] = useState(0.2);
  const [loraRank, setLoraRank] = useState(16);
  const [playing, toggle] = useReducer((p) => !p, true);
  const [stepK, setStepK] = useState(50);
  const [, setClk] = useState(0);

  useRafLoop(
    (dt) => {
      setClk((c) => {
        const nc = c + dt;
        if (nc > 0.06) {
          setStepK((k) => (k >= 50 ? 2 : k + 1));
          return 0;
        }
        return nc;
      });
    },
    { playing: playing && inView && !reduced },
  );

  const curK = reduced ? 50 : stepK;

  // Simulate 50-step SGD trajectory in (theta_1, theta_2) in [-1, 1]^2
  // Web-VQA basin centered at (-0.42, -0.18), Robot-Contact valley centered at (+0.52, +0.44)
  // Overlap sweet spot near (-0.12, +0.18)
  const sim = useMemo(() => {
    const rng = mulberry32(2601 + loraRank * 7 + Math.round(alpha * 100));
    const pts: { t1: number; t2: number; grasp: number; ret: number }[] = [];
    let t1 = -0.44;
    let t2 = -0.18;

    for (let k = 0; k <= 50; k++) {
      const grasp = clamp(96 * Math.exp(-0.55 * Math.pow(t1 - 0.35, 2) - 0.65 * Math.pow(t2 - 0.36, 2)), 20, 96);
      const ret = clamp(96 * Math.exp(-1.55 * Math.pow(t1 + 0.32, 2) - 1.15 * Math.pow(t2 + 0.08, 2)), 15, 96);
      pts.push({ t1, t2, grasp, ret });

      // Gradients:
      const gRobot1 = 1.6 * (t1 - 0.62);
      const gRobot2 = 1.8 * (t2 - 0.56);
      const gWeb1 = 1.8 * (t1 + 0.42);
      const gWeb2 = 1.4 * (t2 + 0.18);

      let step1 = 0;
      let step2 = 0;
      const noise1 = sampleNormal(rng) * 0.018;
      const noise2 = sampleNormal(rng) * 0.018;

      if (method === "unconstrained") {
        step1 = -0.065 * ((1 - alpha) * gRobot1 + alpha * 1.4 * gWeb1) + noise1;
        step2 = -0.065 * ((1 - alpha) * gRobot2 + alpha * 1.4 * gWeb2) + noise2;
      } else if (method === "lora") {
        // Rank-r LoRA restricts step along constrained low-rank subspace angle (with radius bound)
        const rankScale = clamp(loraRank / 32, 0.25, 1.0);
        const raw1 = -0.055 * ((1 - alpha) * gRobot1 + alpha * 1.5 * gWeb1);
        const raw2 = -0.055 * ((1 - alpha) * gRobot2 + alpha * 1.5 * gWeb2);
        // Project onto rank-r diagonal manifold + norm cap
        step1 = raw1 * 0.48 * rankScale + noise1 * 0.4;
        step2 = raw2 * 0.72 * rankScale + noise2 * 0.4;
      } else {
        // Knowledge Insulation: stop-gradient blocks continuous robot noise from warping t1 (semantic axis)
        // while allowing discrete/co-training adaptation in t2 (viewpoint/affordance alignment)
        step1 = -0.045 * (alpha * 1.6 * gWeb1 + 0.14 * gRobot1) + noise1 * 0.25;
        step2 = -0.058 * (0.65 * gRobot2 + alpha * 1.2 * gWeb2) + noise2 * 0.3;
      }
      t1 = clamp(t1 + step1, -0.92, 0.92);
      t2 = clamp(t2 + step2, -0.92, 0.92);
    }
    return pts;
  }, [method, alpha, loraRank]);

  const cur = sim[curK];
  const forgetting = cur.ret < 62;

  // Left: 2D Loss Landscape Contour (x: 40..366, y: 114..384)
  const lx0 = 46;
  const lx1 = 362;
  const ly0 = 124;
  const ly1 = 376;
  const toLx = (v: number) => lerp(lx0, lx1, (v + 1) / 2);
  const toLy = (v: number) => lerp(ly1, ly0, (v + 1) / 2);

  const sgdPath = sim
    .slice(0, curK + 1)
    .map((p, i) => `${i === 0 ? "M" : "L"} ${toLx(p.t1).toFixed(1)} ${toLy(p.t2).toFixed(1)}`)
    .join(" ");

  // Right: Training Curves (x: 392..674, y: 132..362)
  const cx0 = 408;
  const cx1 = 670;
  const cyTop = 132;
  const cyBot = 358;
  const toCx = (k: number) => lerp(cx0, cx1, k / 50);
  const toCy = (pct: number) => lerp(cyBot, cyTop, clamp(pct, 0, 100) / 100);

  const graspPath = sim
    .slice(0, curK + 1)
    .map((p, i) => `${i === 0 ? "M" : "L"} ${toCx(i).toFixed(1)} ${toCy(p.grasp).toFixed(1)}`)
    .join(" ");
  const retPath = sim
    .slice(0, curK + 1)
    .map((p, i) => `${i === 0 ? "M" : "L"} ${toCx(i).toFixed(1)} ${toCy(p.ret).toFixed(1)}`)
    .join(" ");

  return (
    <Stage
      innerRef={ref}
      title="Fig 2.6 · Learning a new skill without forgetting"
      ariaLabel={`Method ${method}, step ${curK}k, alpha ${alpha}: grasp ${Math.round(cur.grasp)}%, web concepts ${Math.round(cur.ret)}%`}
      controls={
        <>
          <Transport playing={playing} onPlay={toggle} onStep={() => setStepK((k) => (k >= 50 ? 2 : k + 5))} onReset={() => setStepK(2)} />
          <Tabs
            value={method}
            onChange={setMethod}
            options={[
              { id: "unconstrained", label: "Train everything" },
              { id: "lora", label: "LoRA (rank r)" },
              { id: "insul", label: "Insulated" },
            ]}
          />
          <Slider label="share of web data α" min={0} max={0.4} step={0.05} value={alpha} onChange={setAlpha} fmt={(v) => v.toFixed(2)} />
          <Slider label="LoRA rank" min={4} max={64} step={4} value={loraRank} onChange={setLoraRank} fmt={(v) => `${v}`} />
        </>
      }
    >
      <Readout
        rows={[
          { label: "training step", value: `${curK}k · ${method === "insul" ? "insulated" : method === "lora" ? "LoRA" : "everything"}`, color: R.ink },
          { label: "grasp success", value: `${Math.round(cur.grasp)}%`, color: R.goal },
          { label: "web concepts kept", value: `${Math.round(cur.ret)}%`, color: forgetting ? R.error : R.signal },
        ]}
      />
      <Legend
        x={490}
        y={30}
        items={[
          { color: R.signal, label: "web concepts " },
          { color: R.goal, label: "robot grasping" },
          { color: R.plan, label: "path of training" },
        ]}
      />

      {/* Left: 2D Loss Landscape Contour */}
      <rect x={38} y={108} width={332} height={280} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.5} />
      <text x={52} y={126} fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.ink}>
        Model weights during training
      </text>

      {/* Web VQA Basin contours */}
      {[28, 54, 82].map((rx, i) => (
        <ellipse
          key={`wb-${i}`}
          cx={toLx(-0.36)}
          cy={toLy(-0.12)}
          rx={rx}
          ry={rx * 0.9}
          fill={i === 0 ? R.fillBlue : "none"}
          fillOpacity={0.35}
          stroke={R.signal}
          strokeWidth={1.2}
          strokeDasharray="4 4"
        />
      ))}
      <text x={toLx(-0.46)} y={toLy(-0.86)} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.signal}>
        good at web concepts
      </text>

      {/* Robot Grasp Valley contours */}
      {[28, 54, 82].map((rx, i) => (
        <ellipse
          key={`rb-${i}`}
          cx={toLx(0.46)}
          cy={toLy(0.42)}
          rx={rx}
          ry={rx * 0.78}
          fill={i === 0 ? R.fillGreen : "none"}
          fillOpacity={0.35}
          stroke={R.goal}
          strokeWidth={1.2}
          strokeDasharray="4 4"
        />
      ))}
      <text x={toLx(0.5)} y={toLy(-0.3)} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.goal}>
        good at grasping
      </text>

      {/* LoRA rank subspace indicator line */}
      {method === "lora" && (
        <line
          x1={toLx(-0.7)}
          y1={toLy(-0.55)}
          x2={toLx(0.35)}
          y2={toLy(0.75)}
          stroke={R.plan}
          strokeWidth={1.5}
          strokeDasharray="3 3"
          opacity={0.6}
        />
      )}

      {/* SGD path */}
      <path d={sgdPath} fill="none" stroke={R.plan} strokeWidth={2.5} />
      <circle cx={toLx(sim[0].t1)} cy={toLy(sim[0].t2)} r={4.5} fill={R.signal} />
      <circle cx={toLx(cur.t1)} cy={toLy(cur.t2)} r={6.5} fill={forgetting ? R.error : R.goal} stroke={R.card} strokeWidth={2} />

      {/* Right: Coupled Training Curves */}
      <rect x={382} y={108} width={302} height={280} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.5} />
      <text x={396} y={126} fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.ink}>
        Grasping and web concepts, in %
      </text>

      {[25, 50, 75].map((pct) => {
        const gy = toCy(pct);
        return (
          <g key={pct}>
            <line x1={cx0} y1={gy} x2={cx1} y2={gy} stroke={R.line} strokeWidth={1} strokeDasharray="3 4" />
            <text x={cx0 - 4} y={gy + 4} textAnchor="end" fontFamily={MONO} fontSize={12} fill={R.world}>
              {pct}
            </text>
          </g>
        );
      })}
      <path d={graspPath} fill="none" stroke={R.goal} strokeWidth={2.8} />
      <path d={retPath} fill="none" stroke={forgetting ? R.error : R.signal} strokeWidth={2.8} />
      <circle cx={toCx(curK)} cy={toCy(cur.grasp)} r={5.5} fill={R.goal} />
      <circle cx={toCx(curK)} cy={toCy(cur.ret)} r={5.5} fill={forgetting ? R.error : R.signal} />
      <text x={cx0} y={378} fontFamily={MONO} fontSize={12} fill={R.world}>
        0
      </text>
      <text x={cx1} y={378} textAnchor="end" fontFamily={MONO} fontSize={12} fill={R.world}>
        50,000 steps
      </text>

      <text x={360} y={424} textAnchor="middle" fontFamily={MONO} fontSize={13} fill={forgetting ? R.error : R.goal}>
        {forgetting
          ? "the model learns to grasp but forgets what it knew from the web"
          : method === "insul"
            ? "with insulation and some web data the model learns to grasp and keeps its web knowledge"
            : `LoRA of rank ${loraRank} limits how far the weights can move, so most web knowledge stays`}
      </text>
    </Stage>
  );
}
