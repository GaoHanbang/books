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
// Chapter 1 · The learning loop
// Six interactive figures (rrl-1-1 .. rrl-1-6).
// ===========================================================================

function sampleNormal(rng: () => number): number {
  const u1 = Math.max(rng(), 1e-6);
  const u2 = rng();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

// ---------------------------------------------------------------------------
// Fig 1.1 · Touching a table: slow force commands or a fast inner loop
// ---------------------------------------------------------------------------
type ActionMode = "torque" | "pd" | "task";

interface ContactTrace {
  t: number;
  z: number;
  fn: number;
  tau: number;
}

export function Rrl1_1() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [delayMs, setDelayMs] = useState(60);
  const [kp, setKp] = useState(140);
  const [mode, setMode] = useState<ActionMode>("pd");
  const [playing, toggle] = useReducer((p) => !p, true);
  const [phase, setPhase] = useState(0.55);

  useRafLoop(
    (dt) => setPhase((p) => (p + dt * 0.28) % 1),
    { playing: playing && inView && !reduced },
  );

  // Simulate 1.6 s of 1 kHz sub-stepped arm descent into rigid table (z = 0)
  // Policy ticks at 50 Hz (every 20 substeps) with delay buffer d = round(delayMs / 20)
  const sim = useMemo(() => {
    const dt = 0.001; // 1 kHz inner physics
    const steps = 1600;
    const mEff = 1.2;
    const tableK = 3600;
    const tableB = 55;
    const policyEvery = 20; // 50 Hz
    const delayTicks = Math.round(delayMs / 20);
    const cmdHist: number[] = new Array(200).fill(0);

    let z = 0.24; // start 24 cm above table
    let vz = 0;
    let qDes = 0.24;
    let lastPolicyTick = 0;
    const trace: ContactTrace[] = [];
    const zHist: number[] = []; // height at every 1 ms step, read back with the delay
    let maxForce = 0;
    let bounces = 0;
    let inContactPrev = false;

    for (let i = 0; i < steps; i++) {
      const t = i * dt;
      // 50 Hz outer policy computes desired command from delayed observation
      if (i % policyEvery === 0) {
        const tick = Math.floor(i / policyEvery);
        const obsIdx = Math.max(0, i - delayTicks * policyEvery);
        const zObs = obsIdx === 0 ? 0.24 : zHist[obsIdx - 1];
        const vzObs = obsIdx < 2 ? 0 : (zHist[obsIdx - 1] - zHist[obsIdx - 2]) / dt;

        // Target is gentle zero-velocity touch at z = 0.004
        const err = 0.004 - zObs;
        let cmd = 0;
        if (mode === "torque") {
          cmd = clamp(kp * 0.45 * err - 14 * vzObs, -42, 42);
        } else if (mode === "pd") {
          cmd = clamp(zObs + clamp(err * 0.45 - 0.05 * vzObs, -0.06, 0.06), -0.04, 0.26);
        } else {
          // Task-space operational impedance with softer contact gain
          cmd = clamp(zObs + clamp(err * 0.38 - 0.06 * vzObs, -0.045, 0.045), -0.03, 0.26);
        }
        cmdHist[tick % cmdHist.length] = cmd;
        lastPolicyTick = tick;
      }

      const activeCmd = cmdHist[lastPolicyTick % cmdHist.length];
      let fCtrl = 0;
      if (mode === "torque") {
        // Direct 50 Hz torque held zero-order across the 20 ms tick
        fCtrl = activeCmd;
      } else if (mode === "pd") {
        // 1 kHz inner PD impedance loop tracks qDes
        qDes = activeCmd;
        const kd = 2 * Math.sqrt(kp * mEff) * 0.72;
        fCtrl = clamp(kp * (qDes - z) - kd * vz, -45, 45);
      } else {
        // Task-space compliant impedance (lower stiffness after contact proximity)
        qDes = activeCmd;
        const kTask = z < 0.015 ? kp * 0.62 : kp * 0.92;
        const kd = 2 * Math.sqrt(kTask * mEff) * 0.95;
        fCtrl = clamp(kTask * (qDes - z) - kd * vz, -45, 45);
      }

      // Unilateral tabletop contact penalty at z <= 0
      const pen = Math.max(0, -z);
      const fn = pen > 0 ? Math.max(0, tableK * pen - tableB * vz) : 0;
      const inContact = pen > 0.0005;
      if (inContact && !inContactPrev) bounces += 1;
      inContactPrev = inContact;
      if (fn > maxForce) maxForce = fn;

      // Gravity-compensated arm vertical dynamics
      const az = (fCtrl + fn) / mEff;
      vz += az * dt;
      z = clamp(z + vz * dt, -0.04, 0.28);
      zHist.push(z);

      if (i % 8 === 0) {
        trace.push({ t, z, fn, tau: fCtrl });
      }
    }

    const tailErr =
      trace
        .slice(-40)
        .reduce((acc, p) => acc + Math.abs(p.z - 0.004), 0) / 40;
    return { trace, maxForce, bounces, tailErr };
  }, [delayMs, kp, mode]);

  const activePhase = reduced ? 0.78 : phase;
  const idx = clamp(Math.floor(activePhase * (sim.trace.length - 1)), 0, sim.trace.length - 1);
  const cur = sim.trace[idx];

  // 2-link arm geometry on left panel (tabletop at y = 330)
  const baseX = 96;
  const baseY = 236;
  const L1 = 124;
  const L2 = 114;
  const tableY = 332;
  const tipX = 278;
  const tipY = clamp(tableY - cur.z * 520, 145, 344);
  const dx = tipX - baseX;
  const dy = tipY - baseY;
  const dist = clamp(Math.hypot(dx, dy), 25, L1 + L2 - 2);
  const ang = Math.atan2(dy, dx);
  const cosQ1 = clamp((L1 * L1 + dist * dist - L2 * L2) / (2 * L1 * dist), -1, 1);
  const q1 = ang - Math.acos(cosQ1);
  const elbowX = baseX + L1 * Math.cos(q1);
  const elbowY = baseY + L1 * Math.sin(q1);

  // Polyline builders for right-side plots
  const plotX = (t: number) => 410 + (t / 1.6) * 280;
  const zPath = sim.trace
    .map((p, i) => `${i === 0 ? "M" : "L"} ${plotX(p.t).toFixed(1)} ${(200 - p.z * 290).toFixed(1)}`)
    .join(" ");
  const fnPath = sim.trace
    .map((p, i) => `${i === 0 ? "M" : "L"} ${plotX(p.t).toFixed(1)} ${(368 - clamp(p.fn, 0, 155) * 0.56).toFixed(1)}`)
    .join(" ");
  const curPx = plotX(cur.t);

  return (
    <Stage
      innerRef={ref}
      title="Fig 1.1 · Touching a table: slow force commands or a fast inner loop"
      ariaLabel={`At ${delayMs} ms delay in ${mode} mode, peak contact force is ${sim.maxForce.toFixed(1)} N with ${sim.bounces} impacts`}
      controls={
        <>
          <Transport
            playing={playing}
            onPlay={toggle}
            onStep={() => setPhase((p) => (p + 0.08) % 1)}
            onReset={() => {
              setDelayMs(60);
              setKp(140);
              setMode("pd");
              setPhase(0.55);
            }}
          />
          <Tabs
            value={mode}
            onChange={setMode}
            options={[
              { id: "torque", label: "Direct force, 50 Hz" },
              { id: "pd", label: "Joint spring, 1 kHz" },
              { id: "task", label: "Hand spring, 1 kHz" },
            ]}
          />
          <Slider
            label="Delay"
            min={0}
            max={80}
            step={20}
            value={delayMs}
            onChange={setDelayMs}
            fmt={(v) => `${v} ms`}
          />
          <Slider
            label="Stiffness Kp"
            min={60}
            max={240}
            step={20}
            value={kp}
            onChange={setKp}
            fmt={(v) => `${v}`}
          />
        </>
      }
    >
      <Readout
        rows={[
          { label: "delay", value: `${Math.round(delayMs / 20)} ticks (${delayMs} ms)`, color: delayMs >= 40 && mode === "torque" ? R.error : R.ink },
          { label: "peak force", value: `${sim.maxForce.toFixed(1)} N`, color: sim.maxForce > 70 ? R.error : R.goal },
          { label: "hits, final error", value: `${sim.bounces} hits · ${(sim.tailErr * 100).toFixed(1)} cm`, color: sim.bounces > 2 ? R.error : R.signal },
        ]}
      />
      <Legend
        x={476}
        y={28}
        items={[
          { color: R.signal, label: "height of the hand" },
          { color: R.error, label: "contact force" },
          { color: R.goal, label: "table surface" },
        ]}
      />

      {/* Left Arm & Tabletop Arena */}
      <rect x={24} y={96} width={348} height={304} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.5} />
      <text x={38} y={116} fontFamily={MONO} fontSize={11.5} fill={R.world}>
        50 Hz policy → {mode === "torque" ? "force held for 20 ms" : "1 kHz spring loop"} → contact
      </text>

      {/* Rigid tabletop */}
      <rect x={44} y={tableY} width={308} height={42} rx={2} fill={R.line} stroke={R.world} strokeWidth={1.5} />
      <line x1={44} y1={tableY} x2={352} y2={tableY} stroke={R.goal} strokeWidth={2.2} strokeDasharray="5 4" />
      <text x={56} y={tableY + 26} fontFamily={MONO} fontSize={11.5} fill={R.ink}>
                Rigid table
      </text>

      {/* Base pedestal */}
      <rect x={baseX - 18} y={baseY - 12} width={36} height={108} rx={2} fill={R.world} opacity={0.22} />
      <circle cx={baseX} cy={baseY} r={10} fill={R.ink} />

      {/* 2-link manipulator */}
      <line x1={baseX} y1={baseY} x2={elbowX} y2={elbowY} stroke={R.ink} strokeWidth={9} strokeLinecap="round" />
      <line x1={elbowX} y1={elbowY} x2={tipX} y2={tipY} stroke={R.signal} strokeWidth={7} strokeLinecap="round" />
      <circle cx={elbowX} cy={elbowY} r={6.5} fill={R.card} stroke={R.ink} strokeWidth={2.5} />
      <circle cx={tipX} cy={tipY} r={7} fill={cur.fn > 5 ? R.error : R.goal} stroke={R.ink} strokeWidth={1.8} />

      {/* Spring indicator for inner 1 kHz PD loop */}
      {mode !== "torque" && (
        <g opacity={0.85}>
          <rect x={42} y={132} width={152} height={24} rx={2} fill={R.fillBlue} stroke={R.signal} strokeWidth={1} />
          <text x={50} y={148} fontFamily={MONO} fontSize={11} fill={R.signal}>
            1 kHz loop, Kp = {kp}
          </text>
        </g>
      )}

      {/* Contact normal force arrow */}
      {cur.fn > 2 &&
        svgArrow(
          tipX,
          tableY,
          tipX,
          tableY - clamp(cur.fn * 0.9, 14, 95),
          R.error,
          3,
          9,
        )}

      {/* Right Telemetry Plots */}
      <rect x={390} y={96} width={308} height={140} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.5} />
      <text x={406} y={115} fontFamily={MONO} fontSize={11.5} fill={R.world}>
        Height of the hand above the table
      </text>
      <line x1={410} y1={200} x2={690} y2={200} stroke={R.goal} strokeWidth={1.3} strokeDasharray="4 3" />
      <path d={zPath} fill="none" stroke={R.signal} strokeWidth={2.3} />
      <circle cx={curPx} cy={200 - cur.z * 290} r={4.5} fill={R.signal} />

      <rect x={390} y={248} width={308} height={152} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.5} />
      <text x={406} y={268} fontFamily={MONO} fontSize={11.5} fill={R.world}>
        Contact force
      </text>
      <line x1={410} y1={368} x2={690} y2={368} stroke={R.line} strokeWidth={1.2} />
      <path d={fnPath} fill="none" stroke={R.error} strokeWidth={2.3} />
      <circle cx={curPx} cy={368 - clamp(cur.fn, 0, 155) * 0.56} r={4.5} fill={R.error} />
      <line x1={curPx} y1={122} x2={curPx} y2={382} stroke={R.world} strokeWidth={1} strokeDasharray="3 3" opacity={0.45} />
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 1.2 · A policy as a cloud of likely actions (drag μ or a)
// ---------------------------------------------------------------------------
export function Rrl1_2() {
  const { ref } = useStageVisibility();
  const [mu, setMu] = useState({ x: 0.6, y: -0.4 });
  const [sample, setSample] = useState({ x: 1.5, y: 0.35 });
  const [logS1, setLogS1] = useState(-0.35);
  const [logS2, setLogS2] = useState(-0.1);
  const [squashed, setSquashed] = useState(false);
  const [dragging, setDragging] = useState<"mu" | "act" | null>(null);

  const s1 = Math.exp(logS1);
  const s2 = Math.exp(logS2);

  // Map action space [-3.2, 3.2]^2 <-> left stage box (x: 42..374, y: 88..400)
  const cx = 208;
  const cy = 244;
  const scale = 48; // px per torque unit
  const toStage = (ax: number, ay: number): [number, number] => [cx + ax * scale, cy - ay * scale];
  const fromStage = (px: number, py: number): [number, number] => [
    clamp((px - cx) / scale, -3.1, 3.1),
    clamp((cy - py) / scale, -3.1, 3.1),
  ];

  // Exact diagonal Gaussian log-prob & entropy
  const z1 = (sample.x - mu.x) / s1;
  const z2 = (sample.y - mu.y) / s2;
  const termZ1 = -0.5 * z1 * z1;
  const termZ2 = -0.5 * z2 * z2;
  const termNorm = -logS1 - logS2 - Math.log(2 * Math.PI);
  const rawLogP = termZ1 + termZ2 + termNorm;
  const uMax = 2.6;
  const squashJac = squashed
    ? -(
        Math.log(Math.max(1 - Math.pow(clamp(sample.x / uMax, -0.98, 0.98), 2), 1e-4)) +
        Math.log(Math.max(1 - Math.pow(clamp(sample.y / uMax, -0.98, 0.98), 2), 1e-4))
      )
    : 0;
  const totalLogP = rawLogP + squashJac;
  const entropy = 1 + Math.log(2 * Math.PI) + logS1 + logS2;

  // Deterministic cloud of 48 samples from N(mu, diag(s1^2, s2^2))
  const cloud = useMemo(() => {
    const rng = mulberry32(4201 + Math.round(logS1 * 100) + Math.round(logS2 * 100));
    const pts: { x: number; y: number }[] = [];
    for (let i = 0; i < 48; i++) {
      let ax = mu.x + s1 * sampleNormal(rng);
      let ay = mu.y + s2 * sampleNormal(rng);
      if (squashed) {
        ax = uMax * Math.tanh(ax / uMax);
        ay = uMax * Math.tanh(ay / uMax);
      }
      pts.push({ x: clamp(ax, -3.2, 3.2), y: clamp(ay, -3.2, 3.2) });
    }
    return pts;
  }, [mu.x, mu.y, s1, s2, logS1, logS2, squashed]);

  const [muPx, muPy] = toStage(mu.x, mu.y);
  const [actPx, actPy] = toStage(sample.x, sample.y);

  // Score gradient nabla_mu log pi(a | s) = (a - mu) / sigma^2
  const gX = clamp((sample.x - mu.x) / (s1 * s1), -3, 3);
  const gY = clamp((sample.y - mu.y) / (s2 * s2), -3, 3);

  // Marginal 1D curve path for DoF 1
  const margPath = Array.from({ length: 50 }, (_, i) => {
    const u = -3.0 + (i / 49) * 6.0;
    const pdf = Math.exp(-0.5 * Math.pow((u - mu.x) / s1, 2)) / (s1 * Math.sqrt(2 * Math.PI));
    const px = 414 + ((u + 3.0) / 6.0) * 260;
    const py = 382 - clamp(pdf, 0, 1.3) * 58;
    return `${i === 0 ? "M" : "L"} ${px.toFixed(1)} ${py.toFixed(1)}`;
  }).join(" ");

  return (
    <Stage
      innerRef={ref}
      title="Fig 1.2 · A policy as a cloud of likely actions (drag μ or a)"
      ariaLabel={`Mean (${mu.x.toFixed(2)}, ${mu.y.toFixed(2)}), action (${sample.x.toFixed(2)}, ${sample.y.toFixed(2)}), log pi = ${totalLogP.toFixed(2)} nats`}
      svgProps={{
        onPointerMove: (e) => {
          if (!dragging) return;
          const [px, py] = svgPoint(e);
          const [ax, ay] = fromStage(px, py);
          if (dragging === "mu") setMu({ x: ax, y: ay });
          else setSample({ x: ax, y: ay });
        },
        onPointerUp: () => setDragging(null),
      }}
      controls={
        <>
          <Slider
            label="log σ₁"
            min={-1.8}
            max={0.7}
            step={0.05}
            value={logS1}
            onChange={setLogS1}
            fmt={(v) => `${v.toFixed(2)} (σ=${Math.exp(v).toFixed(2)})`}
          />
          <Slider
            label="log σ₂"
            min={-1.8}
            max={0.7}
            step={0.05}
            value={logS2}
            onChange={setLogS2}
            fmt={(v) => `${v.toFixed(2)} (σ=${Math.exp(v).toFixed(2)})`}
          />
          <Btn active={squashed} onClick={() => setSquashed((s) => !s)}>
            {squashed ? "Motor limits: on" : "Motor limits: off"}
          </Btn>
          <Btn
            onClick={() => {
              setMu({ x: 0.6, y: -0.4 });
              setSample({ x: 1.5, y: 0.35 });
              setLogS1(-0.35);
              setLogS2(-0.1);
              setSquashed(false);
            }}
          >
                        Reset
          </Btn>
        </>
      }
    >
      <Readout
        rows={[
          { label: "log-probability", value: `${totalLogP.toFixed(3)} nats`, color: totalLogP < -5 ? R.error : R.signal },
          { label: "density", value: `${Math.exp(totalLogP).toFixed(4)}`, color: R.ink },
          { label: "entropy", value: `${entropy.toFixed(3)} nats`, color: R.goal },
        ]}
      />
      <Legend
        x={476}
        y={28}
        items={[
          { color: R.signal, label: "mean μ and 1, 2, 3 σ rings" },
          { color: R.goal, label: "tested action a" },
          { color: R.plan, label: "pull of a on the mean" },
        ]}
      />

      {/* Left 2D Action Plane */}
      <rect x={34} y={92} width={348} height={310} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.5} />
      <line x1={46} y1={cy} x2={370} y2={cy} stroke={R.line} strokeWidth={1} />
      <line x1={cx} y1={104} x2={cx} y2={394} stroke={R.line} strokeWidth={1} />
      <text x={338} y={cy - 6} fontFamily={MONO} fontSize={11} fill={R.world}>
        τ₁
      </text>
      <text x={cx + 6} y={114} fontFamily={MONO} fontSize={11} fill={R.world}>
        τ₂
      </text>

      {/* Torque limit / tanh squash boundary */}
      {squashed && (
        <rect
          x={cx - uMax * scale}
          y={cy - uMax * scale}
          width={2 * uMax * scale}
          height={2 * uMax * scale}
          fill="none"
          stroke={R.error}
          strokeWidth={1.6}
          strokeDasharray="5 4"
        />
      )}

      {/* 1-sigma, 2-sigma, 3-sigma axis-aligned ellipses */}
      {[3, 2, 1].map((k) => (
        <ellipse
          key={k}
          cx={muPx}
          cy={muPy}
          rx={k * s1 * scale}
          ry={k * s2 * scale}
          fill={k === 1 ? R.fillBlue : "none"}
          fillOpacity={0.35}
          stroke={R.signal}
          strokeWidth={k === 1 ? 2 : 1.2}
          strokeDasharray={k > 1 ? "4 3" : undefined}
          opacity={k === 3 ? 0.4 : 0.85}
        />
      ))}

      {/* 48 sample dots */}
      {cloud.map((pt, i) => {
        const [sx, sy] = toStage(pt.x, pt.y);
        return <circle key={i} cx={sx} cy={sy} r={2.8} fill={R.signal} opacity={0.42} />;
      })}

      {/* Score gradient arrow from mu toward a */}
      {svgArrow(muPx, muPy, clamp(muPx + gX * 26, 48, 368), clamp(muPy - gY * 26, 102, 390), R.plan, 2.6, 8)}

      {/* Draggable mean mu */}
      <g
        onPointerDown={(e) => {
          e.stopPropagation();
          setDragging("mu");
          (e.currentTarget as SVGGElement).setPointerCapture(e.pointerId);
        }}
        style={{ cursor: "grab" }}
      >
        <circle cx={muPx} cy={muPy} r={10} fill={R.signal} stroke="#fff" strokeWidth={2} />
        <text x={muPx + 13} y={muPy + 4} fontFamily={MONO} fontSize={12} fontWeight={700} fill={R.signal} stroke={R.card} strokeWidth={3} paintOrder="stroke">
          μ
        </text>
      </g>

      {/* Draggable test action a */}
      <g
        onPointerDown={(e) => {
          e.stopPropagation();
          setDragging("act");
          (e.currentTarget as SVGGElement).setPointerCapture(e.pointerId);
        }}
        style={{ cursor: "grab" }}
      >
        <circle cx={actPx} cy={actPy} r={9} fill={R.goal} stroke="#fff" strokeWidth={2} />
        <text x={actPx + 12} y={actPy + 4} fontFamily={MONO} fontSize={12} fontWeight={700} fill={R.goal} stroke={R.card} strokeWidth={3} paintOrder="stroke">
          a
        </text>
      </g>

      {/* Right Per-DoF Breakdown Card */}
      <rect x={396} y={92} width={302} height={192} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.5} />
      <text x={412} y={114} fontFamily={MONO} fontSize={11.5} fill={R.world}>
        Where the log-probability comes from
      </text>
      {[
        { k: "z₁ = (a₁ − μ₁)/σ₁", v: `${z1.toFixed(2)}  →  -½z₁² = ${termZ1.toFixed(3)}`, c: R.signal },
        { k: "z₂ = (a₂ − μ₂)/σ₂", v: `${z2.toFixed(2)}  →  -½z₂² = ${termZ2.toFixed(3)}`, c: R.signal },
        { k: "scale and constant", v: `${termNorm.toFixed(3)} nats`, c: R.ink },
        { k: "correction for limits", v: squashed ? `${squashJac.toFixed(3)} nats` : "0.000 (no limits)", c: squashed ? R.error : R.world },
        { k: "pull on the mean", v: `(${((sample.x - mu.x) / (s1 * s1)).toFixed(2)}, ${((sample.y - mu.y) / (s2 * s2)).toFixed(2)})`, c: R.plan },
      ].map((row, idx) => (
        <g key={row.k} transform={`translate(412 ${142 + idx * 27})`}>
          <text x={0} y={0} fontFamily={MONO} fontSize={11.5} fill={R.world}>
            {row.k}
          </text>
          <text x={136} y={0} fontFamily={MONO} fontSize={11.5} fontWeight={600} fill={row.c}>
            {row.v}
          </text>
        </g>
      ))}

      {/* Marginal 1D Density along DoF 1 */}
      <rect x={396} y={296} width={302} height={106} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.5} />
      <text x={412} y={316} fontFamily={MONO} fontSize={11} fill={R.world}>
        Joint 1 alone: density and tested action
      </text>
      <line x1={414} y1={382} x2={674} y2={382} stroke={R.line} strokeWidth={1.2} />
      <path d={margPath} fill="none" stroke={R.signal} strokeWidth={2.3} />
      <line
        x1={414 + ((sample.x + 3.0) / 6.0) * 260}
        y1={322}
        x2={414 + ((sample.x + 3.0) / 6.0) * 260}
        y2={382}
        stroke={R.goal}
        strokeWidth={2}
        strokeDasharray="4 3"
      />
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 1.4 · Swinging up a weak pendulum (click the map)
// ---------------------------------------------------------------------------
type HeatMode = "vstar" | "adv" | "policy";
type CtrlKind = "bellman" | "lqr";

export function Rrl1_3() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [ctrl, setCtrl] = useState<CtrlKind>("bellman");
  const [heat, setHeat] = useState<HeatMode>("vstar");
  const [playing, toggle] = useReducer((p) => !p, true);
  // Pendulum state: th = 0 upright, th = Math.PI hanging down
  const [pend, setPend] = useState({ th: Math.PI * 0.92, w: 0.25 });

  // Underactuated pendulum parameters: tauMax < m*g*L -> must swing & pump!
  const gOverL = 9.81;
  const b = 0.08;
  const tauMax = 5.4;

  // Solve tabular Value Iteration on 31 x 31 grid over (theta in [-pi, pi], w in [-7, 7])
  const dp = useMemo(() => {
    const nTh = 31;
    const nW = 31;
    const wMax = 7.0;
    const dt = 0.08;
    const gamma = 0.96;
    const acts = [-tauMax, -tauMax * 0.5, 0, tauMax * 0.5, tauMax];

    const wrap = (a: number) => {
      let x = ((a + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
      if (x < -Math.PI) x += 2 * Math.PI;
      return x;
    };

    const stepRK4 = (th: number, w: number, u: number, h: number): [number, number] => {
      const f = (t0: number, w0: number): [number, number] => [w0, gOverL * Math.sin(t0) + u - b * w0];
      const [k1t, k1w] = f(th, w);
      const [k2t, k2w] = f(th + 0.5 * h * k1t, w + 0.5 * h * k1w);
      const [k3t, k3w] = f(th + 0.5 * h * k2t, w + 0.5 * h * k2w);
      const [k4t, k4w] = f(th + h * k3t, w + h * k3w);
      return [
        wrap(th + (h / 6) * (k1t + 2 * k2t + 2 * k3t + k4t)),
        clamp(w + (h / 6) * (k1w + 2 * k2w + 2 * k3w + k4w), -wMax, wMax),
      ];
    };

    const idx = (i: number, j: number) => i * nW + j;
    const thAt = (i: number) => -Math.PI + (i / (nTh - 1)) * 2 * Math.PI;
    const wAt = (j: number) => -wMax + (j / (nW - 1)) * 2 * wMax;

    let V = new Float32Array(nTh * nW);
    const piIdx = new Int8Array(nTh * nW);
    const advPlus = new Float32Array(nTh * nW);

    const sampleV = (th: number, w: number, arr: Float32Array) => {
      const u = clamp((th + Math.PI) / (2 * Math.PI), 0, 1) * (nTh - 1);
      const v = clamp((w + wMax) / (2 * wMax), 0, 1) * (nW - 1);
      const i0 = Math.min(Math.floor(u), nTh - 2);
      const j0 = Math.min(Math.floor(v), nW - 2);
      const fx = u - i0;
      const fy = v - j0;
      return lerp(
        lerp(arr[idx(i0, j0)], arr[idx(i0 + 1, j0)], fx),
        lerp(arr[idx(i0, j0 + 1)], arr[idx(i0 + 1, j0 + 1)], fx),
        fy,
      );
    };

    for (let sweep = 0; sweep < 52; sweep++) {
      const Vnext = new Float32Array(nTh * nW);
      for (let i = 0; i < nTh; i++) {
        const th = thAt(i);
        for (let j = 0; j < nW; j++) {
          const w = wAt(j);
          let bestQ = -1e9;
          let bestA = 2;
          for (let a = 0; a < acts.length; a++) {
            const u = acts[a];
            const [th2, w2] = stepRK4(th, w, u, dt);
            const rStep = Math.cos(th) - 0.04 * w * w - 0.008 * u * u;
            const q = rStep + gamma * sampleV(th2, w2, V);
            if (q > bestQ) {
              bestQ = q;
              bestA = a;
            }
          }
          Vnext[idx(i, j)] = bestQ;
          piIdx[idx(i, j)] = bestA;
        }
      }
      V = Vnext;
    }

    // Compute advantage of applying +tauMax vs V*(s)
    for (let i = 0; i < nTh; i++) {
      const th = thAt(i);
      for (let j = 0; j < nW; j++) {
        const w = wAt(j);
        const [th2, w2] = stepRK4(th, w, tauMax, dt);
        const qPlus = Math.cos(th) - 0.04 * w * w - 0.008 * tauMax * tauMax + gamma * sampleV(th2, w2, V);
        advPlus[idx(i, j)] = qPlus - V[idx(i, j)];
      }
    }

    return { nTh, nW, wMax, acts, V, piIdx, advPlus, sampleV, stepRK4 };
  }, []);

  const evalTorque = (th: number, w: number, mode: CtrlKind) => {
    if (mode === "lqr") {
      // Linearized PD/LQR around upright (0, 0) fails below separatrix
      return clamp(-18.5 * th - 5.2 * w, -tauMax, tauMax);
    }
    const u = clamp((th + Math.PI) / (2 * Math.PI), 0, 1) * (dp.nTh - 1);
    const v = clamp((w + dp.wMax) / (2 * dp.wMax), 0, 1) * (dp.nW - 1);
    const i = clamp(Math.round(u), 0, dp.nTh - 1);
    const j = clamp(Math.round(v), 0, dp.nW - 1);
    const coarseU = dp.acts[dp.piIdx[i * dp.nW + j]];
    // Blend with fine LQR near upright equilibrium for crisp stabilization
    if (Math.abs(th) < 0.35 && Math.abs(w) < 1.8) {
      return clamp(-18.5 * th - 5.2 * w, -tauMax, tauMax);
    }
    return coarseU;
  };

  useRafLoop(
    (dt) => {
      setPend((s) => {
        const h = Math.min(dt, 0.035);
        const u = evalTorque(s.th, s.w, ctrl);
        const [th2, w2] = dp.stepRK4(s.th, s.w, u, h);
        return { th: th2, w: w2 };
      });
    },
    { playing: playing && inView && !reduced },
  );

  const curU = evalTorque(pend.th, pend.w, ctrl);
  const curV = dp.sampleV(pend.th, pend.w, dp.V);
  const curAdv = dp.sampleV(pend.th, pend.w, dp.advPlus);

  // Pendulum canvas center
  const px0 = 175;
  const py0 = 246;
  const armLen = 96;
  const bobX = px0 + armLen * Math.sin(pend.th);
  const bobY = py0 - armLen * Math.cos(pend.th);

  // Phase portrait box (x: 366..692, y: 100..396)
  const gx = 366;
  const gy = 100;
  const gw = 326;
  const gh = 296;
  const cw = gw / dp.nTh;
  const ch = gh / dp.nW;

  const stateToGrid = (th: number, w: number): [number, number] => [
    gx + ((th + Math.PI) / (2 * Math.PI)) * gw,
    gy + (1 - (w + dp.wMax) / (2 * dp.wMax)) * gh,
  ];
  const [dotX, dotY] = stateToGrid(pend.th, pend.w);

  return (
    <Stage
      innerRef={ref}
      title="Fig 1.4 · Swinging up a weak pendulum (click the map)"
      ariaLabel={`Pendulum angle ${pend.th.toFixed(2)} rad, V*(s) = ${curV.toFixed(1)}, torque = ${curU.toFixed(1)} Nm`}
      svgProps={{
        onPointerDown: (e) => {
          const [sx, sy] = svgPoint(e);
          if (sx >= gx && sx <= gx + gw && sy >= gy && sy <= gy + gh) {
            const th = ((sx - gx) / gw) * 2 * Math.PI - Math.PI;
            const w = (1 - (sy - gy) / gh) * 2 * dp.wMax - dp.wMax;
            setPend({ th, w });
          }
        },
      }}
      controls={
        <>
          <Transport
            playing={playing}
            onPlay={toggle}
            onStep={() => {
              const u = evalTorque(pend.th, pend.w, ctrl);
              const [th2, w2] = dp.stepRK4(pend.th, pend.w, u, 0.05);
              setPend({ th: th2, w: w2 });
            }}
            onReset={() => setPend({ th: Math.PI * 0.92, w: 0.25 })}
          />
          <Tabs
            value={ctrl}
            onChange={setCtrl}
            options={[
              { id: "bellman", label: "Learned value" },
              { id: "lqr", label: "Local LQR rule" },
            ]}
          />
          <Tabs
            value={heat}
            onChange={setHeat}
            options={[
              { id: "vstar", label: "Value" },
              { id: "adv", label: "Advantage" },
              { id: "policy", label: "Torque" },
            ]}
          />
          <Btn onClick={() => setPend((s) => ({ ...s, w: clamp(s.w + 2.5, -6.8, 6.8) }))}>
                        Push
          </Btn>
        </>
      }
    >
      <Readout
        rows={[
          { label: "angle, speed", value: `(${pend.th.toFixed(2)} rad, ${pend.w.toFixed(2)})`, color: Math.abs(pend.th) < 0.25 ? R.goal : R.ink },
          { label: "value V*", value: `${curV.toFixed(2)}`, color: R.signal },
          { label: "gain of full torque", value: `${curAdv >= 0 ? "+" : ""}${curAdv.toFixed(2)}`, color: curAdv >= 0 ? R.goal : R.error },
        ]}
      />
      <Legend
        x={476}
        y={28}
        items={[
          { color: R.goal, label: "upright target" },
          { color: R.signal, label: "pendulum now" },
          { color: R.plan, label: "motor torque" },
        ]}
      />

      {/* Left Pendulum Arena */}
      <rect x={24} y={100} width={316} height={296} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.5} />
      <text x={40} y={120} fontFamily={MONO} fontSize={11.5} fill={R.world}>
        Motor limit {tauMax} N·m, gravity up to 9.8 N·m
      </text>
      <circle cx={px0} cy={py0} r={armLen} fill="none" stroke={R.line} strokeWidth={1.2} strokeDasharray="4 4" />
      {/* Upright goal tick */}
      <circle cx={px0} cy={py0 - armLen} r={6} fill={R.fillGreen} stroke={R.goal} strokeWidth={1.8} />
      {/* Arm rod & bob */}
      <line x1={px0} y1={py0} x2={bobX} y2={bobY} stroke={R.ink} strokeWidth={6} strokeLinecap="round" />
      <circle cx={px0} cy={py0} r={8} fill={R.world} />
      <circle cx={bobX} cy={bobY} r={14} fill={ctrl === "bellman" ? R.signal : R.error} stroke="#fff" strokeWidth={2} />
      {/* Torque vector */}
      {Math.abs(curU) > 0.3 &&
        svgArrow(
          bobX,
          bobY,
          bobX + Math.cos(pend.th) * curU * 7,
          bobY + Math.sin(pend.th) * curU * 7,
          R.plan,
          2.6,
          8,
        )}
      <text x={38} y={382} fontFamily={MONO} fontSize={11.5} fill={ctrl === "bellman" ? R.signal : R.error}>
        {ctrl === "bellman"
          ? "Swings back and forth to gain energy"
          : "Pushes straight up and stalls"}
      </text>

      {/* Right Phase-Portrait Heatmap */}
      <rect x={gx - 2} y={gy - 2} width={gw + 4} height={gh + 4} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.5} />
      {Array.from({ length: dp.nTh }, (_, i) =>
        Array.from({ length: dp.nW }, (__, j) => {
          const k = i * dp.nW + j;
          let fill: string = R.fillBlue;
          let op = 0.5;
          if (heat === "vstar") {
            const norm = clamp((dp.V[k] + 22) / 46, 0, 1);
            fill = norm > 0.55 ? R.goal : norm > 0.3 ? R.signal : R.error;
            op = 0.16 + 0.68 * Math.abs(norm - 0.4);
          } else if (heat === "adv") {
            const a = dp.advPlus[k];
            fill = a >= 0 ? R.goal : R.error;
            op = clamp(Math.abs(a) * 0.45, 0.08, 0.78);
          } else {
            const u = dp.acts[dp.piIdx[k]];
            fill = u > 0 ? R.signal : u < 0 ? R.plan : R.world;
            op = u === 0 ? 0.1 : clamp(Math.abs(u) / tauMax, 0.25, 0.72);
          }
          return (
            <rect
              key={`${i}-${j}`}
              x={gx + i * cw}
              y={gy + (dp.nW - 1 - j) * ch}
              width={cw + 0.4}
              height={ch + 0.4}
              fill={fill}
              opacity={op}
            />
          );
        }),
      )}
      {/* Upright equilibrium crosshair */}
      <circle cx={gx + gw / 2} cy={gy + gh / 2} r={6} fill="none" stroke={R.goal} strokeWidth={2} />
      {/* Live trajectory state dot */}
      <circle cx={dotX} cy={dotY} r={6.5} fill="#fff" stroke={R.ink} strokeWidth={2.5} />
      <text x={gx + 8} y={gy + gh - 8} fontFamily={MONO} fontSize={11} fill={R.ink}>
        Angle −π to π (across), speed (up): click to move
      </text>
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 1.3 · What happens to the value when the clock runs out
// ---------------------------------------------------------------------------
type DoneMode = "bootstrap" | "truncate";

export function Rrl1_4() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [gamma, setGamma] = useState(0.96);
  const [cutoffT, setCutoffT] = useState(40);
  const [inspectT, setInspectT] = useState(14);
  const [doneMode, setDoneMode] = useState<DoneMode>("bootstrap");
  const [playing, toggle] = useReducer((p) => !p, true);

  useRafLoop(
    (dt) => {
      setInspectT((t) => {
        const next = t + dt * 9;
        return next >= cutoffT ? 0 : next;
      });
    },
    { playing: playing && inView && !reduced },
  );

  const curStep = clamp(Math.floor(inspectT), 0, cutoffT - 1);

  // Constant healthy walking/balancing reward r_t = 1.0 per step until timeout T
  const data = useMemo(() => {
    const trueV = 1 / (1 - gamma);
    const vCurve: number[] = [];
    const rtgCurve: number[] = [];
    for (let t = 0; t < cutoffT; t++) {
      const rem = cutoffT - t;
      // Truncated naive return sets V(s_T) = 0 -> drops sharply to 1.0 near t = T-1
      const vTrunc = (1 - Math.pow(gamma, rem)) / (1 - gamma);
      rtgCurve.push(vTrunc);
      vCurve.push(doneMode === "bootstrap" ? trueV : vTrunc);
    }
    const biasAtEnd = trueV - 1.0;
    const effHorizon = 1 / (1 - gamma);
    return { trueV, vCurve, rtgCurve, biasAtEnd, effHorizon };
  }, [gamma, cutoffT, doneMode]);

  const xOf = (t: number) => 56 + (t / Math.max(cutoffT - 1, 1)) * 336;
  const yMax = Math.max(data.trueV * 1.15, 12);
  const yOf = (v: number) => 362 - clamp(v / yMax, 0, 1) * 204;

  const trueLineY = yOf(data.trueV);
  const truncPath = data.rtgCurve
    .map((v, t) => `${t === 0 ? "M" : "L"} ${xOf(t).toFixed(1)} ${yOf(v).toFixed(1)}`)
    .join(" ");

  // Discount weight curve gamma^(k) from curStep onward
  const weightPath = Array.from({ length: Math.min(cutoffT - curStep, 45) }, (_, k) => {
    const px = 434 + (k / 44) * 244;
    const py = 362 - Math.pow(gamma, k) * 100;
    return `${k === 0 ? "M" : "L"} ${px.toFixed(1)} ${py.toFixed(1)}`;
  }).join(" ");

  const curV = data.vCurve[curStep];
  const curRtg = data.rtgCurve[curStep];

  return (
    <Stage
      innerRef={ref}
      title="Fig 1.3 · What happens to the value when the clock runs out"
      ariaLabel={`At step t=${curStep} of T=${cutoffT} with gamma=${gamma}, true value=${data.trueV.toFixed(1)} vs naive done=True=${curRtg.toFixed(1)}`}
      controls={
        <>
          <Transport
            playing={playing}
            onPlay={toggle}
            onStep={() => setInspectT((t) => (Math.floor(t) + 1) % cutoffT)}
            onReset={() => {
              setGamma(0.96);
              setCutoffT(40);
              setInspectT(14);
              setDoneMode("bootstrap");
            }}
          />
          <Tabs
            value={doneMode}
            onChange={setDoneMode}
            options={[
              { id: "bootstrap", label: "Add future value" },
              { id: "truncate", label: "Treat as a fall" },
            ]}
          />
          <Slider
            label="Discount γ"
            min={0.85}
            max={0.99}
            step={0.01}
            value={gamma}
            onChange={setGamma}
            fmt={(v) => v.toFixed(2)}
          />
          <Slider
            label="Time limit T"
            min={20}
            max={70}
            step={5}
            value={cutoffT}
            onChange={(v) => {
              setCutoffT(v);
              setInspectT((t) => Math.min(t, v - 1));
            }}
          />
          <Slider
            label="Step t"
            min={0}
            max={cutoffT - 1}
            step={1}
            value={curStep}
            onChange={setInspectT}
          />
        </>
      }
    >
      <Readout
        rows={[
          { label: "true value", value: `${data.trueV.toFixed(2)} = 1/(1−γ)`, color: R.goal },
          { label: "critic target", value: `${curV.toFixed(2)}`, color: doneMode === "truncate" ? R.error : R.signal },
          { label: "error at the limit", value: doneMode === "truncate" ? `−${data.biasAtEnd.toFixed(1)}` : "0.0", color: doneMode === "truncate" ? R.error : R.goal },
        ]}
      />
      <Legend
        x={454}
        y={28}
        items={[
          { color: R.goal, label: "true continuing value" },
          { color: R.error, label: "value if time-out counts as a fall", dash: true },
          { color: R.signal, label: "current step t" },
        ]}
      />

      {/* Left Value vs Episode Step Plot */}
      <rect x={28} y={96} width={382} height={298} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.5} />
      <text x={44} y={118} fontFamily={MONO} fontSize={11.5} fill={R.world}>
        Estimated value at each step of the episode
      </text>
      <line x1={56} y1={362} x2={394} y2={362} stroke={R.line} strokeWidth={1.4} />
      <line x1={56} y1={trueLineY} x2={394} y2={trueLineY} stroke={R.goal} strokeWidth={2.2} />
      <path d={truncPath} fill="none" stroke={R.error} strokeWidth={2.4} strokeDasharray="6 4" />

      {/* Highlight inspected step t and future horizon [t..T] */}
      <rect
        x={xOf(curStep)}
        y={140}
        width={Math.max(2, xOf(cutoffT - 1) - xOf(curStep))}
        height={222}
        fill={R.fillBlue}
        opacity={0.28}
      />
      <line x1={xOf(curStep)} y1={140} x2={xOf(curStep)} y2={362} stroke={R.signal} strokeWidth={2} />
      <circle cx={xOf(curStep)} cy={yOf(curV)} r={6} fill={doneMode === "truncate" ? R.error : R.goal} stroke="#fff" strokeWidth={2} />

      <text x={56} y={382} fontFamily={MONO} fontSize={11} fill={R.world}>
        Dashed: future wrongly set to zero at the time limit
      </text>

      {/* Right Reward-to-Go & Discount Decay */}
      <rect x={422} y={96} width={276} height={116} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.5} />
      <text x={436} y={116} fontFamily={MONO} fontSize={11.5} fill={R.world}>
        Target for the last step
      </text>
      <text x={436} y={144} fontFamily={MONO} fontSize={12} fill={R.ink}>
        {doneMode === "bootstrap" ? "Time ran out, the robot still stands:" : "Time-out handled like a fall:"}
      </text>
      <text x={436} y={168} fontFamily={MONO} fontSize={12.5} fontWeight={700} fill={doneMode === "bootstrap" ? R.goal : R.error}>
        {doneMode === "bootstrap"
          ? `r + γ·V(next) = ${(1 + gamma * data.trueV).toFixed(2)}`
          : "r + γ·0 = 1.00 (far too low)"}
      </text>
      <text x={436} y={194} fontFamily={MONO} fontSize={11} fill={R.world}>
        Look-ahead 1/(1−γ) = {data.effHorizon.toFixed(1)} steps ({(data.effHorizon * 0.02).toFixed(2)} s at 50 Hz)
      </text>

      <rect x={422} y={224} width={276} height={170} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.5} />
      <text x={436} y={244} fontFamily={MONO} fontSize={11.5} fill={R.world}>
        Weight of each future reward
      </text>
      <line x1={434} y1={362} x2={682} y2={362} stroke={R.line} strokeWidth={1.2} />
      <path d={weightPath} fill="none" stroke={R.signal} strokeWidth={2.4} />
      <text x={436} y={382} fontFamily={MONO} fontSize={11} fill={R.signal}>
        Sum of rewards from step {curStep} to T: {curRtg.toFixed(2)}
      </text>
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 1.6 · Families of learning methods: data needed and time taken
// ---------------------------------------------------------------------------
type Regime = "gpu" | "real";

interface AlgoNode {
  id: string;
  name: string;
  branch: string;
  samplesExp: number; // log10 samples to solve manipulation/locomotion
  gpuMin: number;
  realHrs: number;
  rule: string;
  risk: string;
}

const ALGOS: AlgoNode[] = [
  {
    id: "ppo",
    name: "PPO",
    branch: "Policy optimization",
    samplesExp: 7.7,
    gpuMin: 4.5,
    realHrs: 680,
    rule: "maximize E[ min(r·A, clip(r, 1−ε, 1+ε)·A) ]",
    risk: "Safe in simulation; too slow and risky on a real robot",
  },
  {
    id: "sac",
    name: "SAC",
    branch: "Actor and critic",
    samplesExp: 5.5,
    gpuMin: 26,
    realHrs: 4.2,
    rule: "maximize E[ Q(s,a) − α log π(a|s) ], two critics",
    risk: "Good on real robots; can overrate its own actions",
  },
  {
    id: "td3",
    name: "TD3",
    branch: "Actor and critic",
    samplesExp: 5.7,
    gpuMin: 22,
    realHrs: 6.5,
    rule: "move μ(s) uphill on the smaller of two Q values",
    risk: "Smooth motor commands; sensitive to exploration noise",
  },
  {
    id: "dqn",
    name: "DQN",
    branch: "Q-learning",
    samplesExp: 6.3,
    gpuMin: 18,
    realHrs: 28,
    rule: "target = r + γ max Q(s′, a′)",
    risk: "Needs discrete actions; hard with many joints",
  },
  {
    id: "dreamer",
    name: "DreamerV3",
    branch: "Learned world model",
    samplesExp: 4.9,
    gpuMin: 38,
    realHrs: 1.4,
    rule: "train actor and critic inside a learned model",
    risk: "Needs little data; may imagine contacts wrongly",
  },
  {
    id: "cql",
    name: "CQL",
    branch: "Recorded data only",
    samplesExp: 4.7,
    gpuMin: 14,
    realHrs: 0.0,
    rule: "TD error + α( log Σ exp Q − E[Q on data] )",
    risk: "No robot risk; limited by what the data contain",
  },
  {
    id: "vla",
    name: "VLA + RL",
    branch: "Large pretrained policy",
    samplesExp: 4.3,
    gpuMin: 32,
    realHrs: 0.4,
    rule: "improve a pretrained policy, stay close to it",
    risk: "Starts from skills; small steps avoid forgetting",
  },
];

export function Rrl1_5() {
  const { ref } = useStageVisibility();
  const [regime, setRegime] = useState<Regime>("gpu");
  const [selectedId, setSelectedId] = useState("ppo");
  const sel = ALGOS.find((a) => a.id === selectedId) ?? ALGOS[0];

  // Log-log scatter coordinates on right panel (x: 342..696, y: 98..304)
  const px0 = 342;
  const py0 = 98;
  const pw = 354;
  const ph = 204;

  const mapX = (exp: number) => px0 + 34 + ((exp - 4.0) / 4.2) * (pw - 56);
  const mapY = (a: AlgoNode) => {
    const val = regime === "gpu" ? Math.max(a.gpuMin, 1) : Math.max(a.realHrs, 0.15);
    const logVal = Math.log10(val);
    const [lo, hi] = regime === "gpu" ? [0.2, 2.0] : [-1.0, 3.0];
    return py0 + ph - 26 - clamp((logVal - lo) / (hi - lo), 0, 1) * (ph - 48);
  };

  return (
    <Stage
      innerRef={ref}
      title="Fig 1.6 · Families of learning methods: data needed and time taken"
      ariaLabel={`Selected ${sel.name} (${sel.branch}), ${regime === "gpu" ? `${sel.gpuMin} min on GPU sim` : `${sel.realHrs} hrs on real robot`}`}
      controls={
        <>
          <Tabs
            value={regime}
            onChange={setRegime}
            options={[
              { id: "gpu", label: "4,096 simulated robots" },
              { id: "real", label: "One real robot (20 Hz)" },
            ]}
          />
          <div className="tabs">
            {ALGOS.map((a) => (
              <Btn key={a.id} active={a.id === selectedId} onClick={() => setSelectedId(a.id)}>
                {a.name}
              </Btn>
            ))}
          </div>
        </>
      }
    >
      <Readout
        rows={[
          { label: "method", value: `${sel.name} · ${sel.branch}`, color: R.signal },
          { label: "steps needed", value: `about ${Number((10 ** sel.samplesExp).toPrecision(1)).toLocaleString("en-US")}`, color: R.ink },
          { label: regime === "gpu" ? "simulation time" : "robot time", value: regime === "gpu" ? `${sel.gpuMin.toFixed(1)} min` : sel.realHrs === 0 ? "0 h (recorded data)" : `${sel.realHrs.toFixed(1)} h`, color: regime === "real" && sel.realHrs > 20 ? R.error : R.goal },
        ]}
      />
      <Legend
        x={476}
        y={28}
        items={[
                    { color: R.signal, label: "selected method" },
                    { color: R.world, label: "other methods" },
        ]}
      />

      {/* Left Clickable Taxonomy List */}
      <rect x={24} y={98} width={302} height={304} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.5} />
      <text x={38} y={118} fontFamily={MONO} fontSize={11.5} fill={R.world}>
        Methods (click one)
      </text>
      {ALGOS.map((a, idx) => {
        const y = 132 + idx * 37;
        const active = a.id === selectedId;
        return (
          <g key={a.id} onClick={() => setSelectedId(a.id)} style={{ cursor: "pointer" }}>
            <rect
              x={36}
              y={y}
              width={278}
              height={31}
              rx={2}
              fill={active ? R.fillBlue : "#fff"}
              stroke={active ? R.signal : R.line}
              strokeWidth={active ? 2 : 1}
            />
            <circle cx={52} cy={y + 15.5} r={5} fill={active ? R.signal : R.world} />
            <text x={66} y={y + 19.5} fontFamily={MONO} fontSize={12} fontWeight={700} fill={R.ink}>
              {a.name}
            </text>
            <text x={144} y={y + 19.5} fontFamily={MONO} fontSize={11} fill={R.world}>
              {a.branch}
            </text>
          </g>
        );
      })}

      {/* Right Log-Log Pareto Chart */}
      <rect x={px0} y={py0} width={pw} height={ph} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.5} />
      <text x={px0 + 14} y={py0 + 20} fontFamily={MONO} fontSize={11.5} fill={R.world}>
        {regime === "gpu" ? "Minutes of simulation" : "Hours on the robot"} (log scale, up)
      </text>
      <line x1={px0 + 30} y1={py0 + ph - 26} x2={px0 + pw - 14} y2={py0 + ph - 26} stroke={R.line} strokeWidth={1.3} />
      <line x1={px0 + 30} y1={py0 + 32} x2={px0 + 30} y2={py0 + ph - 26} stroke={R.line} strokeWidth={1.3} />
      <text x={px0 + 140} y={py0 + ph - 8} fontFamily={MONO} fontSize={11} fill={R.world}>
        Steps needed, 10⁴ to 10⁸ (log scale) →
      </text>

      {ALGOS.map((a) => {
        const cx = mapX(a.samplesExp);
        const cy = mapY(a);
        const active = a.id === selectedId;
        return (
          <g key={a.id} onClick={() => setSelectedId(a.id)} style={{ cursor: "pointer" }}>
            <circle
              cx={cx}
              cy={cy}
              r={active ? 9 : 6.5}
                            fill={active ? R.signal : R.world}
              stroke="#fff"
              strokeWidth={active ? 2.2 : 1.3}
              opacity={active ? 1 : 0.78}
            />
            <text
              x={cx + (a.samplesExp > 7 ? -34 : a.id === "sac" ? -10 : a.id === "vla" ? 0 : 11)}
                            y={cy + (a.id === "td3" ? 9 : a.id === "vla" ? -13 : 4)}
              fontFamily={MONO}
              fontSize={11}
                            textAnchor={a.id === "sac" ? "end" : a.id === "vla" ? "middle" : "start"}
              fontWeight={active ? 700 : 500}
              fill={active ? R.ink : R.world}
            >
              {a.name}
            </text>
          </g>
        );
      })}

      {/* Bottom Selected Details Card */}
      <rect x={342} y={314} width={354} height={88} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.5} />
      <text x={356} y={335} fontFamily={MONO} fontSize={11} fill={R.world}>
        Update rule and what to watch for
      </text>
      <text x={356} y={358} fontFamily={MONO} fontSize={11.5} fontWeight={600} fill={R.signal}>
        {sel.rule}
      </text>
      <text x={356} y={382} fontFamily={MONO} fontSize={11} fill={R.ink}>
        {sel.risk}
      </text>
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 1.5 · Contact makes a cliff; random trials smooth it
// ---------------------------------------------------------------------------
type SmoothMode = "both" | "bptt" | "pg";

export function Rrl1_6() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [sigma, setSigma] = useState(0.41);
  const [stiff, setStiff] = useState(4);
  const [viewMode, setViewMode] = useState<SmoothMode>("both");
  const [playing, toggle] = useReducer((p) => !p, true);
  const [stepNum, setStepNum] = useState(0);

  useRafLoop(
    (dt) => setStepNum((s) => (s + dt * 5.5) % 40),
    { playing: playing && inView && !reduced },
  );

  // Non-smooth contact return landscape R(theta) over theta in [-1.2, 1.2]
  // For theta < 0: finger misses table -> flat zero reward R(theta) = 0 (zero BPTT gradient!)
  // At theta = 0: unilateral contact threshold phi=0 -> sharp jump & stiff bounce valley
  // Optimal gentle grasp target sits at theta* = 0.42
  const evalR = (th: number) => {
    if (th < 0) return 0;
    const bouncePenalty = stiff * 0.14 * Math.exp(-Math.pow((th - 0.08) / 0.09, 2));
    const graspGoal = 1.8 * Math.exp(-Math.pow((th - 0.48) / 0.24, 2));
    const overload = th > 0.72 ? -3.5 * Math.pow(th - 0.72, 2) : 0;
    return graspGoal - bouncePenalty - 0.35 + overload;
  };

  // Analytic finite-difference derivative dR/dtheta (shatters across phi=0)
  const evalBpttGrad = (th: number) => {
    const eps = 0.005;
    return clamp((evalR(th + eps) - evalR(th - eps)) / (2 * eps), -18, 18);
  };

  // Gaussian-convolved smoothed objective J_sigma(theta) = E[R(theta + sigma * xi)]
  const evalSmooth = (th: number) => {
    let sum = 0;
    let grad = 0;
    const nPts = 25;
    for (let k = 0; k < nPts; k++) {
      const z = -3 + (k / (nPts - 1)) * 6;
      const w = Math.exp(-0.5 * z * z);
      const val = evalR(th + sigma * z);
      sum += w * val;
      grad += w * val * (z / sigma);
    }
    const norm = 6 / (nPts - 1) / Math.sqrt(2 * Math.PI);
    return { val: sum * norm, grad: grad * norm };
  };

  // Run 40 gradient-ascent steps from theta_0 = -0.35 (on the air side!)
  const opt = useMemo(() => {
    let thBptt = -0.35;
    let thPg = -0.35;
    const bpttTraj: number[] = [thBptt];
    const pgTraj: number[] = [thPg];
    for (let i = 0; i < 40; i++) {
      const gB = evalBpttGrad(thBptt);
      thBptt = clamp(thBptt + 0.04 * gB, -1.1, 1.1);
      bpttTraj.push(thBptt);

      const { grad } = evalSmooth(thPg);
      thPg = clamp(thPg + 0.06 * grad, -1.1, 1.1);
      pgTraj.push(thPg);
    }
    return { bpttTraj, pgTraj };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sigma, stiff]);

  const kCur = clamp(Math.floor(reduced ? 30 : stepNum), 0, 39);
  const thB = opt.bpttTraj[kCur];
  const thP = opt.pgTraj[kCur];

  // Plot coordinates (right panel x: 342..696, y: 98..394)
  const px0 = 342;
  const pw = 354;
  const mapX = (th: number) => px0 + 22 + ((th + 1.0) / 2.2) * (pw - 44);
  const mapY = (v: number) => 270 - v * 58;

  const xs = Array.from({ length: 110 }, (_, i) => -1.0 + (i / 109) * 2.2);
  const rawPath = xs
    .map((x, i) => `${i === 0 ? "M" : "L"} ${mapX(x).toFixed(1)} ${clamp(mapY(evalR(x)), 112, 386).toFixed(1)}`)
    .join(" ");
  const smoothPath = xs
    .map((x, i) => `${i === 0 ? "M" : "L"} ${mapX(x).toFixed(1)} ${clamp(mapY(evalSmooth(x).val), 112, 386).toFixed(1)}`)
    .join(" ");

  // Complementarity corner visual on left panel (x: 24..326, y: 98..394)
  const gapPhi = clamp(0.48 - thP, 0, 0.9);
  const lamN = thP > 0 ? clamp(thP * stiff * 0.35, 0, 14) : 0;

  return (
    <Stage
      innerRef={ref}
      title="Fig 1.5 · Contact makes a cliff; random trials smooth it"
      ariaLabel={`At sigma=${sigma.toFixed(2)}, BPTT stalls at theta=${thB.toFixed(2)} while Policy Gradient climbs to theta=${thP.toFixed(2)}`}
      controls={
        <>
          <Transport
            playing={playing}
            onPlay={toggle}
            onStep={() => setStepNum((s) => (s + 4) % 40)}
            onReset={() => {
              setSigma(0.41);
              setStiff(4);
              setViewMode("both");
              setStepNum(0);
            }}
          />
          <Tabs
            value={viewMode}
            onChange={setViewMode}
            options={[
              { id: "both", label: "Both" },
              { id: "bptt", label: "Exact slope" },
              { id: "pg", label: "Random trials" },
            ]}
          />
          <Slider
            label="Noise σ"
            min={0.05}
            max={0.55}
            step={0.03}
            value={sigma}
            onChange={setSigma}
            fmt={(v) => v.toFixed(2)}
          />
          <Slider
            label="Impact strength"
            min={4}
            max={26}
            step={2}
            value={stiff}
            onChange={setStiff}
          />
        </>
      }
    >
      <Readout
        rows={[
          { label: "exact slope at θ", value: `${thB.toFixed(2)} (slope ${evalBpttGrad(thB).toFixed(2)})`, color: R.error },
          { label: "random trials at θ", value: `${thP.toFixed(2)} (mean reward ${evalSmooth(thP).val.toFixed(2)})`, color: R.signal },
          { label: "gap φ, force λ", value: `${gapPhi.toFixed(2)}, ${lamN.toFixed(1)}`, color: R.goal },
        ]}
      />
      <Legend
        x={476}
        y={28}
        items={[
          { color: R.error, label: "reward R(θ) without noise" },
          { color: R.signal, label: "average reward with noise" },
          { color: R.world, label: "contact begins", dash: true },
        ]}
      />

      {/* Left Signorini-Fichera Complementarity & Finger Gap */}
      <rect x={24} y={98} width={304} height={298} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.5} />
      <text x={38} y={118} fontFamily={MONO} fontSize={11.5} fill={R.world}>
        Gap φ (across) and force λ (up): one is zero
      </text>
      {/* L-shaped complementarity axes */}
      <line x1={74} y1={228} x2={292} y2={228} stroke={R.goal} strokeWidth={4} />
      <line x1={74} y1={134} x2={74} y2={228} stroke={R.error} strokeWidth={4} />
      <text x={186} y={244} fontFamily={MONO} fontSize={11} fill={R.goal}>
        in the air: λ = 0
      </text>
      <text x={82} y={150} fontFamily={MONO} fontSize={11} fill={R.error}>
        touching: φ = 0
      </text>
      <circle
        cx={74 + (gapPhi / 0.9) * 195}
        cy={228 - (lamN / 14) * 82}
        r={7}
        fill={lamN > 0 ? R.error : R.signal}
        stroke="#fff"
        strokeWidth={2}
      />

      {/* Finger & table schematic */}
      <rect x={46} y={346} width={260} height={26} rx={2} fill={R.line} stroke={R.world} strokeWidth={1.5} />
      <rect x={154} y={346 - 42 - gapPhi * 62} width={44} height={42} rx={2} fill={R.signal} opacity={0.85} />
      <text x={54} y={386} fontFamily={MONO} fontSize={11} fill={R.world}>
        Start in the air at θ = −0.35: the slope is 0
      </text>

      {/* Right Return & Smoothed Surrogate Curves */}
      <rect x={px0} y={98} width={pw} height={298} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.5} />
      <text x={px0 + 14} y={118} fontFamily={MONO} fontSize={11.5} fill={R.world}>
        Reward for each policy setting θ
      </text>
      <line x1={mapX(0)} y1={126} x2={mapX(0)} y2={384} stroke={R.world} strokeWidth={1.6} strokeDasharray="5 4" />
      <line x1={px0 + 18} y1={270} x2={px0 + pw - 18} y2={270} stroke={R.line} strokeWidth={1.1} />

      {(viewMode === "both" || viewMode === "bptt") && (
        <>
          <path d={rawPath} fill="none" stroke={R.error} strokeWidth={2.2} />
          <circle cx={mapX(thB)} cy={clamp(mapY(evalR(thB)), 112, 386)} r={7} fill={R.error} stroke="#fff" strokeWidth={2} />
        </>
      )}
      {(viewMode === "both" || viewMode === "pg") && (
        <>
          <path d={smoothPath} fill="none" stroke={R.signal} strokeWidth={2.6} />
          <circle cx={mapX(thP)} cy={clamp(mapY(evalSmooth(thP).val), 112, 386)} r={7} fill={R.signal} stroke="#fff" strokeWidth={2} />
        </>
      )}
      <text x={mapX(0) - 7} y={142} textAnchor="end" fontFamily={MONO} fontSize={11} fill={R.world}>
                contact begins
      </text>
      <text x={mapX(0.48)} y={164} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.world}>
                best setting θ*
      </text>
    </Stage>
  );
}
