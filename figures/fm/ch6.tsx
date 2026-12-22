"use client";

import { useReducer, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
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
  Scene3D,
  useOrbit,
  grid3,
  box3,
  seg3,
  dot3,
  label3,
  curve3,
  triad3,
  quat,
  type Camera3D,
  type Prim3D,
  type V3,
} from "../kit";

// ===========================================================================
// Foundation Models for Robots, Chapter 6 · Embodied Reasoning & Hierarchical Agents
// Six figures of 720×440 units: Fm6_1 .. Fm6_6
// ===========================================================================

// ---------------------------------------------------------------------------
// Fig 6.1 · Thinking in seven steps, from the task to the motion
// ---------------------------------------------------------------------------

type EcotTargetId = "red" | "blue" | "green";

export function Fm6_1() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [step, setStep] = useState(6);
  const [target, setTarget] = useState<EcotTargetId>("red");
  const [playing, toggle] = useReducer((p) => !p, true);
  const [objs, setObjs] = useState<Record<EcotTargetId, [number, number]>>({
    red: [462, 304],
    blue: [552, 268],
    green: [634, 314],
  });
  const [gripper, setGripper] = useState<[number, number]>([432, 174]);
  const dragObj = useRef<EcotTargetId | null>(null);

  const curTarget = objs[target];
  const goalGripX = curTarget[0];
  const goalGripY = curTarget[1] - 42;

  useRafLoop(
    (dt) => {
      if (step >= 6) {
        setGripper(([gx, gy]) => [
          approach(gx, goalGripX, 0.08, dt),
          approach(gy, goalGripY, 0.08, dt),
        ]);
      }
    },
    { playing: playing && inView },
  );

  const activeStep = reduced ? 6 : step;
  const gx = Math.round(reduced ? lerp(432, goalGripX, 0.6) : gripper[0]);
  const gy = Math.round(reduced ? lerp(174, goalGripY, 0.6) : gripper[1]);

  const dx = curTarget[0] - gx;
  const dy = curTarget[1] - 32 - gy;
  const moveText = `${dx > 12 ? "right, " : dx < -12 ? "left, " : ""}${dy > 12 ? "down" : dy < -12 ? "up" : "then grasp"}`;
  const targetName = target === "red" ? "red block" : target === "blue" ? "blue mug" : "green bowl";

  const bbox =
    target === "red"
      ? [Math.round(curTarget[0] - 26), Math.round(curTarget[1] - 24), Math.round(curTarget[0] + 26), Math.round(curTarget[1] + 24)]
      : target === "blue"
        ? [Math.round(curTarget[0] - 28), Math.round(curTarget[1] - 30), Math.round(curTarget[0] + 34), Math.round(curTarget[1] + 26)]
        : [Math.round(curTarget[0] - 30), Math.round(curTarget[1] - 18), Math.round(curTarget[0] + 30), Math.round(curTarget[1] + 20)];

  const rungs = [
    { key: "1. Task", txt: `Pick up ${targetName}` },
    { key: "2. Plan", txt: `Find, reach, grasp` },
    { key: "3. Subtask", txt: `Reach ${targetName}` },
    { key: "4. Move", txt: moveText },
    { key: "5. Gripper", txt: `at pixel [${gx}, ${gy}]` },
    { key: "6. Objects", txt: `box [${bbox[0]}, ${bbox[1]}, ${bbox[2]}, ${bbox[3]}]` },
    { key: "7. Action", txt: `[${(dx * 0.002).toFixed(2)}, ${(dy * 0.002).toFixed(2)}, open]` },
  ];

  const startDragObj = (id: EcotTargetId, e: ReactPointerEvent<SVGGElement>) => {
    e.stopPropagation();
    dragObj.current = id;
    (e.currentTarget as SVGGElement).ownerSVGElement?.setPointerCapture(e.pointerId);
  };

  const onMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (!dragObj.current) return;
    const [mx, my] = svgPoint(e);
    const id = dragObj.current;
    setObjs((prev) => ({
      ...prev,
      [id]: [clamp(mx, 424, 650), clamp(my, 210, 342)],
    }));
  };

  const onUp = (e: ReactPointerEvent<SVGSVGElement>) => {
    dragObj.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  return (
    <Stage
      innerRef={ref}
      title="Fig 6.1 · Thinking in seven steps, from the task to the motion"
      ariaLabel={`Step ${activeStep + 1} of 7; the robot thinks about the ${targetName}.`}
      svgProps={{ onPointerMove: onMove, onPointerUp: onUp, style: { background: "#ffffff", touchAction: "none" } }}
      controls={
        <>
          <Transport
            playing={playing}
            onPlay={toggle}
            onStep={() => setStep((s) => (s + 1) % 7)}
            onReset={() => {
              setStep(6);
              setGripper([432, 174]);
              setObjs({ red: [462, 304], blue: [552, 268], green: [634, 314] });
            }}
            stepLabel="Next step"
          />
          <Tabs
            options={[
              { id: "red", label: "Red block" },
              { id: "blue", label: "Blue mug" },
              { id: "green", label: "Green bowl" },
            ]}
            value={target}
            onChange={setTarget}
          />
        </>
      }
    >
      <Readout
        x={24}
        y={32}
        rows={[
          { label: "current step", value: rungs[activeStep].key, color: R.signal },
          { label: "goal", value: `${targetName} at [${curTarget[0].toFixed(0)}, ${curTarget[1].toFixed(0)}]`, color: R.plan },
          { label: "movement", value: `${(dx * 0.002).toFixed(2)} across, ${(dy * 0.002).toFixed(2)} down`, color: R.goal },
        ]}
      />
      <Legend
        x={488}
        y={30}
        items={[
          { color: R.signal, label: "position of the gripper" },
          { color: R.plan, label: "box around the object", dash: true },
          { color: R.goal, label: "movement" },
        ]}
      />

      {/* Left: 7-rung live token ladder */}
      {rungs.map((r, i) => {
        const ry = 104 + i * 41;
        const lit = i <= activeStep;
        const cur = i === activeStep;
        return (
          <g key={r.key} onClick={() => setStep(i)} style={{ cursor: "pointer" }}>
            <rect
              x={34}
              y={ry}
              width={340}
              height={35}
              rx={2}
              fill={cur ? R.fillBlue : lit ? R.card : "none"}
              stroke={cur ? R.signal : lit ? R.goal : R.line}
              strokeWidth={cur ? 2 : 1.2}
              opacity={lit ? 1 : 0.45}
            />
            <text x={44} y={ry + 22} fontFamily={MONO} fontSize={12} fontWeight={600} fill={cur ? R.signal : R.ink}>
              {r.key}
            </text>
            <text x={132} y={ry + 22} fontFamily={MONO} fontSize={12} fill={lit ? R.world : R.line}>
              {r.txt}
            </text>
          </g>
        );
      })}

      {/* Right: Interactive Camera Viewport */}
      <rect x={390} y={104} width={296} height={286} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.5} />
      <text x={406} y={126} fontFamily={MONO} fontSize={12.5} fontWeight={600} fill={R.ink}>
        Camera image (drag the objects)
      </text>
      <line x1={404} y1={356} x2={672} y2={356} stroke={R.line} strokeWidth={2} />

      {/* Draggable Red Block */}
      <g onPointerDown={(e) => startDragObj("red", e)} style={{ cursor: "grab" }}>
        <rect x={objs.red[0] - 21} y={objs.red[1] - 20} width={42} height={40} rx={2} fill={R.error} fillOpacity={0.85} />
        <text x={objs.red[0]} y={objs.red[1] + 34} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.world}>
          block
        </text>
      </g>

      {/* Draggable Blue Mug */}
      <g onPointerDown={(e) => startDragObj("blue", e)} style={{ cursor: "grab" }}>
        <rect x={objs.blue[0] - 21} y={objs.blue[1] - 24} width={42} height={46} rx={2} fill={R.signal} fillOpacity={0.85} />
        <path d={`M ${objs.blue[0] + 21} ${objs.blue[1] - 14} Q ${objs.blue[0] + 34} ${objs.blue[1] - 14} ${objs.blue[0] + 34} ${objs.blue[1]} Q ${objs.blue[0] + 34} ${objs.blue[1] + 14} ${objs.blue[0] + 21} ${objs.blue[1] + 14}`} fill="none" stroke={R.signal} strokeWidth={3.5} />
        <text x={objs.blue[0]} y={objs.blue[1] + 36} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.world}>
          mug
        </text>
      </g>

      {/* Draggable Green Bowl */}
      <g onPointerDown={(e) => startDragObj("green", e)} style={{ cursor: "grab" }}>
        <ellipse cx={objs.green[0]} cy={objs.green[1]} rx={26} ry={14} fill={R.goal} fillOpacity={0.82} />
        <text x={objs.green[0]} y={objs.green[1] + 28} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.world}>
          bowl
        </text>
      </g>

      {/* Animated Gripper */}
      <line x1={gx} y1={134} x2={gx} y2={gy - 10} stroke={R.world} strokeWidth={4.5} strokeLinecap="round" />
      <polyline points={`${gx - 11},${gy + 6} ${gx - 11},${gy - 10} ${gx + 11},${gy - 10} ${gx + 11},${gy + 6}`} fill="none" stroke={R.ink} strokeWidth={2.5} />
      {activeStep >= 4 && (
        <circle cx={gx} cy={gy} r={5} fill={R.signal} stroke={R.ink} strokeWidth={1.5} />
      )}

      {/* Grounded BBox */}
      {activeStep >= 5 && (
        <rect
          x={bbox[0]}
          y={bbox[1]}
          width={bbox[2] - bbox[0]}
          height={bbox[3] - bbox[1]}
          rx={2}
          fill="none"
          stroke={R.plan}
          strokeWidth={2.4}
          strokeDasharray="5 3"
        />
      )}

      {/* Action vector */}
      {activeStep >= 6 && Math.hypot(dx, dy) > 10 && svgArrow(gx, gy + 6, curTarget[0], curTarget[1] - 24, R.goal, 3, 9)}

      <text x={360} y={424} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.world}>
        Drag an object, or choose another goal: steps 4 to 7 change at once.
      </text>
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 6.2 · Thinking while the belt keeps moving
// ---------------------------------------------------------------------------

type AmortMode = "sync" | "amort" | "async";

export function Fm6_2() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [lr, setLr] = useState(90);
  const [strideK, setStrideK] = useState(8);
  const [beltSpeed, setBeltSpeed] = useState(1.1);
  const [mode, setMode] = useState<AmortMode>("async");
  const [playing, toggle] = useReducer((p) => !p, true);
  const [tMs, setTMs] = useState(420);

  const tReason = lr * 8;
  const tAct = 45;
  const effK = mode === "sync" ? 1 : strideK;
  const tAvg = mode === "async" ? tAct : tReason / effK + tAct;
  const effHz = 1000 / tAvg;

  useRafLoop(
    (dt) => {
      setTMs((prev) => (prev + dt * 420) % 1000);
    },
    { playing: playing && inView },
  );

  const curMs = reduced ? 680 : tMs;

  // Build deterministic compute timeline + belt trajectory over 0..1000 ms
  const blocks: { x0: number; x1: number; kind: "reason" | "act" }[] = [];
  const samples: { t: number; pos: number }[] = [];
  const mugAt = (ms: number) => clamp(0.12 + (ms / 1000) * 0.72 * beltSpeed, 0.1, 0.92);

  if (mode === "async") {
    for (let t = 0; t < 1000; t += tAct) {
      blocks.push({ x0: t, x1: Math.min(1000, t + tAct - 4), kind: "act" });
    }
    for (let t = 0; t <= 1000; t += 20) {
      samples.push({ t, pos: mugAt(Math.max(0, t - 22)) });
    }
  } else {
    let cur = 0;
    let stepIdx = 0;
    let heldPos = mugAt(0);
    samples.push({ t: 0, pos: heldPos });
    while (cur < 1000) {
      if (stepIdx % effK === 0) {
        const endR = Math.min(1000, cur + tReason);
        blocks.push({ x0: cur, x1: endR, kind: "reason" });
        samples.push({ t: endR, pos: heldPos });
        cur = endR;
      }
      if (cur >= 1000) break;
      const endA = Math.min(1000, cur + tAct);
      blocks.push({ x0: cur, x1: endA - 2, kind: "act" });
      heldPos = mugAt(cur);
      samples.push({ t: endA, pos: heldPos });
      cur = endA;
      stepIdx += 1;
    }
  }

  // Interpolate gripper position at curMs
  let gripNorm = samples[0]?.pos ?? 0.12;
  for (let i = 1; i < samples.length; i++) {
    if (curMs <= samples[i].t) {
      const span = Math.max(1, samples[i].t - samples[i - 1].t);
      const frac = (curMs - samples[i - 1].t) / span;
      gripNorm = lerp(samples[i - 1].pos, samples[i].pos, frac);
      break;
    }
    gripNorm = samples[i].pos;
  }

  const mugNorm = mugAt(curMs);
  const gapCm = Math.round(Math.abs(mugNorm - gripNorm) * 60);
  const caught = gapCm <= 5;

  const tx = (ms: number) => 56 + (ms / 1000) * 608;
  const beltX = (u: number) => 64 + u * 592;
  const playheadX = tx(curMs);

  return (
    <Stage
      innerRef={ref}
      title="Fig 6.2 · Thinking while the belt keeps moving"
      ariaLabel={`${effHz.toFixed(1)} movements per second; the mug is ${gapCm} cm away (${caught ? "caught" : "missed"}).`}
      controls={
        <>
          <Transport
            playing={playing}
            onPlay={toggle}
            onStep={() => setTMs((p) => (p + 50) % 1000)}
            onReset={() => setTMs(0)}
            stepLabel="50 ms"
          />
          <Tabs
            options={[
              { id: "sync", label: "Think every time" },
              { id: "amort", label: "Think now and then" },
              { id: "async", label: "Think in the background" },
            ]}
            value={mode}
            onChange={setMode}
          />
          <Slider label="thought" min={30} max={150} step={10} value={lr} onChange={setLr} fmt={(v) => `${v} tokens`} />
          <Slider label="reuse K" min={2} max={18} step={1} value={strideK} onChange={setStrideK} />
          <Slider label="belt" min={0.6} max={1.5} step={0.1} value={beltSpeed} onChange={setBeltSpeed} fmt={(v) => `${v.toFixed(1)}×`} />
        </>
      }
    >
      <Readout
        x={24}
        y={32}
        rows={[
          { label: "time to think", value: `${tReason} ms`, color: R.error },
          { label: "movements", value: `${effHz.toFixed(1)} per second`, color: effHz >= 15 ? R.goal : R.plan },
          { label: "mug", value: caught ? `caught (${gapCm} cm away)` : `missed by ${gapCm} cm`, color: caught ? R.goal : R.error },
        ]}
      />
      <Legend
        x={488}
        y={30}
        items={[
          { color: R.error, label: "thinking" },
          { color: R.signal, label: "moving" },
          { color: R.plan, label: "mug on the belt" },
        ]}
      />

      {/* Top lane: Compute Timeline */}
      <rect x={36} y={104} width={648} height={116} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.5} />
      <text x={54} y={124} fontFamily={MONO} fontSize={12.5} fontWeight={600} fill={R.ink}>
        One second of computing{mode === "async" ? ", thinking in the background" : `, one thought per ${effK} ${effK === 1 ? "step" : "steps"}`}
      </text>

      {mode === "async" && (
        <>
          <rect x={tx(0)} y={134} width={tx(Math.min(1000, tReason)) - tx(0)} height={22} rx={2} fill={R.error} fillOpacity={0.75} />
          <text x={tx(0) + 8} y={149} fontFamily={MONO} fontSize={12} fill={R.ink}>
            thinking ({tReason} ms)
          </text>
        </>
      )}

      {blocks.map((b, idx) => {
        const bx = tx(b.x0);
        const bw = Math.max(2, tx(b.x1) - bx);
        const by = mode === "async" ? 164 : 142;
        const bh = mode === "async" ? 30 : 48;
        return (
          <rect
            key={idx}
            x={bx}
            y={by}
            width={bw}
            height={bh}
            rx={2}
            fill={b.kind === "reason" ? R.error : R.signal}
            fillOpacity={b.kind === "reason" ? 0.85 : 0.9}
          />
        );
      })}
      <line x1={playheadX} y1={130} x2={playheadX} y2={208} stroke={R.ink} strokeWidth={2} strokeDasharray="4 3" />
      <text x={56} y={214} fontFamily={MONO} fontSize={12} fill={R.world}>
        0 ms
      </text>
      <text x={664} y={214} textAnchor="end" fontFamily={MONO} fontSize={12} fill={R.world}>
        1000 ms
      </text>

      {/* Bottom lane: Moving Conveyor-Belt Arena */}
      <rect x={36} y={232} width={648} height={158} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.5} />
      <text x={54} y={382} fontFamily={MONO} fontSize={12.5} fontWeight={600} fill={R.ink}>
        Gripper and mug
      </text>

      {/* Belt rollers */}
      <rect x={58} y={334} width={604} height={24} rx={2} fill="none" stroke={R.world} strokeWidth={2} />
      {Array.from({ length: 8 }, (_, i) => {
        const rx = 86 + i * 78;
        return <circle key={i} cx={rx} cy={346} r={6} fill="none" stroke={R.line} strokeWidth={1.6} />;
      })}

      {/* Moving Mug on belt */}
      <g transform={`translate(${beltX(mugNorm)}, 304)`}>
        <rect x={-16} y={0} width={32} height={30} rx={2} fill={R.fillAmber} stroke={R.plan} strokeWidth={2.2} />
        <path d="M 16 6 Q 26 6 26 15 Q 26 24 16 24" fill="none" stroke={R.plan} strokeWidth={3} />
        <text x={0} y={66} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.plan}>
          mug
        </text>
      </g>

      {/* Chasing Gripper */}
      <g transform={`translate(${beltX(gripNorm)}, 276)`}>
        <line x1={0} y1={-12} x2={0} y2={12} stroke={caught ? R.goal : R.signal} strokeWidth={4.5} />
        <polyline points="-12,24 -12,12 12,12 12,24" fill="none" stroke={caught ? R.goal : R.signal} strokeWidth={2.8} />
        <text x={0} y={-16} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={600} fill={caught ? R.goal : R.signal}>
          gripper
        </text>
      </g>

      {/* Gap error line */}
      {!caught && (
        <line
          x1={beltX(gripNorm)}
          y1={300}
          x2={beltX(mugNorm)}
          y2={300}
          stroke={R.error}
          strokeWidth={3.5}
          strokeDasharray="4 3"
        />
      )}

      <text x={360} y={424} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.world}>
        If the gripper waits for every thought, the mug moves on without it.
      </text>
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 6.3 · What would help, and what is possible?
// ---------------------------------------------------------------------------

export function Fm6_3() {
  const { ref } = useStageVisibility();
  const [base, setBase] = useState<[number, number]>([202, 241]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [spongePresent, setSpongePresent] = useState(true);
  const [mopHeavy, setMopHeavy] = useState(true);
  const [lidStuck, setLidStuck] = useState(true);
  const dragging = useRef(false);

  const reachRadius = 115; // arm reach in px (~1.15 m)
  const reachScore = (obj: [number, number]) => {
    const d = Math.hypot(base[0] - obj[0], base[1] - obj[1]);
    return clamp(1 - Math.max(0, d - reachRadius * 0.55) / (reachRadius * 0.7), 0.03, 0.96);
  };

  const mopPos: [number, number] = [284, 336];
  const drawerPos: [number, number] = [108, 332];
  const spongePos: [number, number] = [242, 184];
  const jarPos: [number, number] = [108, 184];

  const skills = [
    {
      name: "pick up the mop",
      pLlm: 0.5,
      vAff: mopHeavy ? 0.02 : reachScore(mopPos),
      reason: mopHeavy ? "too heavy" : reachScore(mopPos) > 0.5 ? "in reach" : "move base closer",
    },
    {
      name: "take the towel",
      pLlm: 0.28,
      vAff: drawerOpen ? reachScore(drawerPos) : 0.05,
      reason: drawerOpen ? (reachScore(drawerPos) > 0.5 ? "drawer open" : "too far") : "drawer shut",
    },
    {
      name: "pick up the sponge",
      pLlm: 0.15,
      vAff: spongePresent ? reachScore(spongePos) : 0.01,
      reason: spongePresent ? (reachScore(spongePos) > 0.5 ? "in reach" : "out of reach") : "missing",
    },
    {
      name: "open the jar",
      pLlm: 0.07,
      vAff: lidStuck ? 0.06 : reachScore(jarPos),
      reason: lidStuck ? "lid jammed" : reachScore(jarPos) > 0.5 ? "lid loose" : "out of reach",
    },
  ].map((s) => ({ ...s, score: s.pLlm * s.vAff }));

  const best = skills.reduce((a, b) => (b.score > a.score ? b : a), skills[0]);

  const onDown = (e: ReactPointerEvent<SVGGElement>) => {
    e.stopPropagation();
    dragging.current = true;
    (e.currentTarget as SVGGElement).ownerSVGElement?.setPointerCapture(e.pointerId);
  };
  const onMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (!dragging.current) return;
    const [mx, my] = svgPoint(e);
    setBase([clamp(mx, 72, 294), clamp(my, 152, 354)]);
  };
  const onUp = (e: ReactPointerEvent<SVGSVGElement>) => {
    dragging.current = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  return (
    <Stage
      innerRef={ref}
      title="Fig 6.3 · What would help, and what is possible?"
      ariaLabel={`The robot chooses: ${best.name} (${best.score.toFixed(3)}).`}
      svgProps={{ onPointerMove: onMove, onPointerUp: onUp, style: { background: "#ffffff", touchAction: "none" } }}
      controls={
        <>
          <Btn onClick={() => setDrawerOpen((v) => !v)} active={drawerOpen}>
            Drawer open
          </Btn>
          <Btn onClick={() => setSpongePresent((v) => !v)} active={spongePresent}>
            Sponge there
          </Btn>
          <Btn onClick={() => setMopHeavy((v) => !v)} active={!mopHeavy}>
            Light mop
          </Btn>
          <Btn onClick={() => setLidStuck((v) => !v)} active={!lidStuck}>
            Loose lid
          </Btn>
          <Btn onClick={() => setBase([202, 241])}>Reset position</Btn>
        </>
      }
    >
      <Readout
        x={24}
        y={32}
        rows={[
          { label: "request", value: "\"I spilled my drink, can you help?\"", color: R.plan },
          { label: "choice", value: `${best.name} (${best.score.toFixed(3)})`, color: R.goal },
          { label: "robot", value: `drag it closer to an object`, color: R.signal },
        ]}
      />
      <Legend
        x={488}
        y={30}
        items={[
          { color: R.plan, label: "helpful (language) p" },
          { color: R.signal, label: "possible (robot) V" },
          { color: R.goal, label: "chosen: largest p × V" },
        ]}
      />

      {/* Left: Top-Down Kitchen Floor + Draggable Robot */}
      <rect x={34} y={104} width={296} height={286} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.5} />
      <text x={50} y={126} fontFamily={MONO} fontSize={12.5} fontWeight={600} fill={R.ink}>
        Kitchen from above
      </text>

      {/* Reachability envelope around mobile base */}
      <circle cx={base[0]} cy={base[1]} r={reachRadius} fill={R.signal} fillOpacity={0.08} stroke={R.signal} strokeDasharray="5 3" />

      {/* Jar */}
      <circle cx={jarPos[0]} cy={jarPos[1]} r={16} fill={lidStuck ? R.fillRed : R.fillGreen} stroke={lidStuck ? R.error : R.goal} strokeWidth={2} />
      <text x={jarPos[0]} y={jarPos[1] + 30} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.ink}>
        jar
      </text>

      {/* Sponge */}
      <rect
        x={spongePos[0] - 20}
        y={spongePos[1] - 12}
        width={40}
        height={24}
        rx={2}
        fill={spongePresent ? R.plan : "none"}
        fillOpacity={0.85}
        stroke={spongePresent ? R.plan : R.error}
        strokeDasharray={spongePresent ? undefined : "3 3"}
      />
      <text x={spongePos[0]} y={spongePos[1] + 28} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.ink}>
        {spongePresent ? "sponge" : "none"}
      </text>

      {/* Drawer */}
      <rect
        x={drawerPos[0] - 32}
        y={drawerPos[1] - 16}
        width={64}
        height={32}
        rx={2}
        fill={drawerOpen ? R.fillGreen : R.card}
        stroke={drawerOpen ? R.goal : R.world}
        strokeWidth={2}
      />
      <text x={drawerPos[0]} y={drawerPos[1] + 32} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.ink}>
        {drawerOpen ? "towel" : "drawer"}
      </text>

      {/* Mop */}
      <circle cx={mopPos[0]} cy={mopPos[1]} r={16} fill={mopHeavy ? R.fillRed : R.fillGreen} stroke={mopHeavy ? R.error : R.goal} strokeWidth={2} />
      <text x={mopPos[0]} y={mopPos[1] + 32} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={mopHeavy ? R.error : R.goal}>
        {mopHeavy ? "mop, 18 kg" : "mop, 2 kg"}
      </text>

      {/* Draggable Mobile Base */}
      <g onPointerDown={onDown} style={{ cursor: "grab" }}>
        <rect x={base[0] - 20} y={base[1] - 20} width={40} height={40} rx={2} fill={R.fillBlue} stroke={R.signal} strokeWidth={2.5} />
        <circle cx={base[0]} cy={base[1]} r={6} fill={R.signal} />
        <text x={base[0]} y={base[1] + 34} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.signal}>
          robot
        </text>
      </g>

      {/* Right: 4-Skill Continuous Scoring Cards */}
      {skills.map((s, i) => {
        const cy = 104 + i * 72;
        const win = s.name === best.name;
        return (
          <g key={s.name}>
            <rect
              x={344}
              y={cy}
              width={342}
              height={64}
              rx={2}
              fill={win ? R.fillGreen : R.card}
              fillOpacity={win ? 0.3 : 1}
              stroke={win ? R.goal : R.line}
              strokeWidth={win ? 2.2 : 1.3}
            />
            <text x={358} y={cy + 21} fontFamily={MONO} fontSize={12.5} fontWeight={600} fill={R.ink}>
              {s.name}
            </text>
            <text x={674} y={cy + 21} textAnchor="end" fontFamily={MONO} fontSize={12.5} fontWeight={600} fill={win ? R.goal : R.world}>
              {win ? s.score.toFixed(3) : s.score.toFixed(3)}
            </text>

            <text x={358} y={cy + 42} fontFamily={MONO} fontSize={12} fill={R.plan}>
              p = {s.pLlm.toFixed(2)}
            </text>
            <rect x={416} y={cy + 33} width={76} height={9} rx={2} fill="none" stroke={R.line} />
            <rect x={416} y={cy + 33} width={76 * s.pLlm} height={9} rx={2} fill={R.plan} />

            <text x={502} y={cy + 42} fontFamily={MONO} fontSize={12} fill={R.signal}>
              V = {s.vAff.toFixed(2)}
            </text>
            <rect x={556} y={cy + 33} width={76} height={9} rx={2} fill="none" stroke={R.line} />
            <rect x={556} y={cy + 33} width={76 * s.vAff} height={9} rx={2} fill={R.signal} />

            <text x={674} y={cy + 56} textAnchor="end" fontFamily={MONO} fontSize={12} fill={R.world}>
              {s.reason}
            </text>
          </g>
        );
      })}

      <text x={360} y={424} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.world}>
        Drag the robot or change the situation. An action must be both helpful and possible.
      </text>
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 6.4 · A flat image hides the glass in between
// ---------------------------------------------------------------------------

export function Fm6_4() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const orbit = useOrbit(-38, 26);
  const [mode, setMode] = useState<"steered" | "naive2d">("steered");
  const [liftZ, setLiftZ] = useState(0.66);
  const [detourY, setDetourY] = useState(0.28);
  const [playing, toggle] = useReducer((p) => !p, true);
  const [prog, setProg] = useState(0.45);

  useRafLoop(
    (dt) => {
      setProg((p) => (p + dt * 0.35) % 1);
    },
    { playing: playing && inView },
  );

  const pStart: V3 = [-0.65, -0.35, 0.16];
  const pGoal: V3 = [0.65, 0.35, 0.16];
  const obsCenter: V3 = [0, 0, 0.22];
  const obsTopZ = 0.44;
  const obsRadius = 0.16;

  const w1: V3 = [-0.22, detourY * 0.85, liftZ];
  const w2: V3 = [0.22, detourY, liftZ];

  const evalPath = (t: number): V3 => {
    if (mode === "naive2d") {
      return [lerp(pStart[0], pGoal[0], t), lerp(pStart[1], pGoal[1], t), lerp(pStart[2], pGoal[2], t)];
    }
    const u = 1 - t;
    return [
      u ** 3 * pStart[0] + 3 * u ** 2 * t * w1[0] + 3 * u * t ** 2 * w2[0] + t ** 3 * pGoal[0],
      u ** 3 * pStart[1] + 3 * u ** 2 * t * w1[1] + 3 * u * t ** 2 * w2[1] + t ** 3 * pGoal[1],
      u ** 3 * pStart[2] + 3 * u ** 2 * t * w1[2] + 3 * u * t ** 2 * w2[2] + t ** 3 * pGoal[2],
    ];
  };

  let minClearM = Infinity;
  for (let i = 0; i <= 40; i++) {
    const pt = evalPath(i / 40);
    const dXY = Math.hypot(pt[0] - obsCenter[0], pt[1] - obsCenter[1]);
    if (dXY < obsRadius + 0.08) {
      minClearM = Math.min(minClearM, pt[2] - obsTopZ);
    } else {
      minClearM = Math.min(minClearM, dXY - obsRadius);
    }
  }
  const clearCm = minClearM * 40; // scaled cm
  const clear = clearCm > 0.5;

  const tGrip = reduced ? 0.48 : prog;
  const curGrip = evalPath(tGrip);

  const cam: Camera3D = {
    yawDeg: orbit.yawDeg,
    pitchDeg: orbit.pitchDeg,
    dist: 4.5,
    fov: 5,
    zoom: 165,
    cx: 232,
    cy: 268,
    target: [0, 0, 0.2],
  };

  const prims: Prim3D[] = [
    ...grid3(0.9, 0.3, R.line),
    ...triad3([-0.82, -0.78, 0.02], quat.id, 0.22, ["x", "y", "z"]),
    // Tall obstacle glass wireframe
    ...box3(obsCenter, quat.id, 0.24, 0.24, 0.44, R.error),
    label3([0, 0, 0], "glass", R.error, { anchor: "middle", dy: 30 }),
    // Start & Goal markers
    dot3(pStart, R.signal, { r: 6 }),
    label3(pStart, "start", R.signal, { dx: -12, dy: 16, anchor: "middle" }),
    ...box3([pGoal[0], pGoal[1], 0.1], quat.id, 0.16, 0.16, 0.2, R.goal),
    label3(pGoal, "mug", R.goal, { dx: 14, dy: -8 }),
    // Trajectory curve
    ...curve3(evalPath, clear ? R.signal : R.error, { n: 40, width: 3.5 }),
    // Active gripper
    dot3(curGrip, clear ? R.goal : R.error, { r: 7, stroke: R.ink }),
    seg3([curGrip[0], curGrip[1], curGrip[2] + 0.22], curGrip, R.world, { width: 3 }),
  ];

  if (mode === "steered") {
    prims.push(dot3(w1, R.plan, { r: 5.5 }), dot3(w2, R.plan, { r: 5.5 }));
    prims.push(seg3(pStart, w1, R.plan, { dash: "3 3", width: 1.3 }));
    prims.push(seg3(w1, w2, R.plan, { dash: "3 3", width: 1.3 }));
    prims.push(seg3(w2, pGoal, R.plan, { dash: "3 3", width: 1.3 }));
  }

  // Synchronized 2D camera projection inset (right box: x 462..684, y 112..386)
  const insetX = (pt: V3) => 573 + pt[0] * 118;
  const insetY = (pt: V3) => 228 - pt[2] * 135 + pt[1] * 24;
  const insetPath = Array.from({ length: 32 }, (_, i) => {
    const p = evalPath(i / 31);
    return `${i === 0 ? "M" : "L"}${insetX(p).toFixed(1)},${insetY(p).toFixed(1)}`;
  }).join(" ");

  return (
    <Stage
      innerRef={ref}
      title="Fig 6.4 · A flat image hides the glass in between"
      ariaLabel={`Path of the gripper with ${clearCm.toFixed(1)} cm distance to the glass.`}
      svgProps={orbit.svgProps}
      controls={
        <>
          <Transport playing={playing} onPlay={toggle} onStep={() => setProg((p) => (p + 0.1) % 1)} onReset={() => { setProg(0); orbit.reset(); }} stepLabel="Step" />
          <Tabs
            options={[
              { id: "steered", label: "Plan in 3D" },
              { id: "naive2d", label: "Straight line" },
            ]}
            value={mode}
            onChange={setMode}
          />
          <Slider label="height" min={0.18} max={0.82} step={0.04} value={liftZ} onChange={setLiftZ} fmt={(v) => `${Math.round(v * 40)} cm`} />
          <Slider label="detour" min={-0.4} max={0.45} step={0.05} value={detourY} onChange={setDetourY} fmt={(v) => `${Math.round(v * 40)} cm`} />
        </>
      }
    >
      <Readout
        x={24}
        y={32}
        rows={[
          { label: "view", value: "drag to turn", color: R.signal },
          { label: "distance to glass", value: `${clearCm >= 0 ? "+" : ""}${clearCm.toFixed(1)} cm`, color: clear ? R.goal : R.error },
          { label: "result", value: clear ? "passes the glass" : "hits the glass", color: clear ? R.goal : R.error },
        ]}
      />
      <Legend
        x={488}
        y={30}
        items={[
          { color: R.signal, label: "planned path" },
          { color: R.plan, label: "points you can move" },
          { color: R.error, label: "glass" },
        ]}
      />

      {/* 3D Orbitable Scene */}
      <rect x={34} y={104} width={410} height={286} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.5} />
      <Scene3D cam={cam} prims={prims} />

      {/* Synchronized 2D Camera Projection + VQ-VAE Depth Tokens */}
      <rect x={456} y={104} width={230} height={286} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.5} />
      <text x={472} y={126} fontFamily={MONO} fontSize={12.5} fontWeight={600} fill={R.ink}>
        What the camera sees
      </text>
      <rect x={472} y={138} width={198} height={134} rx={2} fill="#ffffff" stroke={R.line} />
      {/* Obstacle silhouette in 2D cam */}
      <rect x={insetX(obsCenter) - 18} y={insetY([0, 0, obsTopZ])} width={36} height={insetY([0, 0, 0]) - insetY([0, 0, obsTopZ])} rx={2} fill={R.fillRed} stroke={R.error} strokeWidth={1.6} />
      <path d={insetPath} fill="none" stroke={clear ? R.signal : R.error} strokeWidth={2.8} />
      <circle cx={insetX(curGrip)} cy={insetY(curGrip)} r={4.5} fill={R.goal} />

      {/* Depth token strip */}
      <text x={472} y={294} fontFamily={MONO} fontSize={12} fill={R.world}>
        1. Depth (red: something near)
      </text>
      {Array.from({ length: 8 }, (_, i) => {
        const val = i === 3 || i === 4 ? 0.85 : 0.25 + (i % 3) * 0.12;
        return (
          <rect
            key={i}
            x={472 + i * 25}
            y={304}
            width={21}
            height={18}
            rx={2}
            fill={val > 0.6 ? R.error : R.signal}
            fillOpacity={val}
          />
        );
      })}
      <text x={472} y={346} fontFamily={MONO} fontSize={12} fill={R.plan}>
        2. Path: {mode === "steered" ? "two points" : "no points"}
      </text>
      <text x={472} y={368} fontFamily={MONO} fontSize={12} fontWeight={600} fill={clear ? R.goal : R.error}>
        {clear ? "3. Action: free to move" : "3. Action: would hit the glass"}
      </text>

      <text x={360} y={424} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.world}>
        In the flat image the path may look free. Raise it or move it aside until it passes the glass.
      </text>
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 6.5 · Pouring tea by keeping a few points in place
// ---------------------------------------------------------------------------

export function Fm6_5() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [stageMode, setStageMode] = useState<"hover" | "pour">("pour");
  const [playing, toggle] = useReducer((p) => !p, true);
  const [mug, setMug] = useState<[number, number]>([362, 294]);
  const [bottle, setBottle] = useState<[number, number]>([254, 246]);
  const [pose, setPose] = useState<{ x: number; y: number; th: number }>({ x: 185, y: 190, th: 5 });
  const dragWhich = useRef<"mug" | "bottle" | null>(null);

  const tgtOffset: [number, number] = stageMode === "hover" ? [-10, -56] : [-6, -24];
  const tgtTh = stageMode === "hover" ? 6 : 45;
  const goalX = mug[0] + tgtOffset[0];
  const goalY = mug[1] + tgtOffset[1];
  const rSafe = 68;

  const evalCostAndGrad = (x: number, y: number, th: number) => {
    const gxPos = 2 * (x - goalX) * 0.01;
    const gyPos = 2 * (y - goalY) * 0.01;
    const dxB = x - bottle[0];
    const dyB = y - bottle[1];
    const dB = Math.max(1, Math.hypot(dxB, dyB));
    const pen = Math.max(0, rSafe - dB);
    const wCol = 0.095;
    const gxCol = pen > 0 ? (-2 * wCol * pen * dxB) / dB : 0;
    const gyCol = pen > 0 ? (-2 * wCol * pen * dyB) / dB : 0;
    const phiPos = ((x - goalX) * 0.1) ** 2 + ((y - goalY) * 0.1) ** 2;
    const phiCol = wCol * (pen * 0.1) ** 2 * 10;
    const phiTilt = ((th - tgtTh) * 0.017) ** 2;
    return {
      gx: gxPos + gxCol,
      gy: gyPos + gyCol,
      phiPos,
      phiCol,
      phiTilt,
      total: phiPos + phiCol + phiTilt,
      pen,
    };
  };

  useRafLoop(
    (dt) => {
      setPose((p) => {
        const { gx, gy } = evalCostAndGrad(p.x, p.y, p.th);
        const lr = 240 * dt;
        const nx = clamp(p.x - lr * gx, 76, 444);
        const ny = clamp(p.y - lr * gy, 134, 344);
        const nth = approach(p.th, tgtTh, 0.14, dt);
        return { x: nx, y: ny, th: nth };
      });
    },
    { playing: playing && inView },
  );

  const cur = reduced ? { x: goalX, y: goalY, th: tgtTh } : pose;
  const info = evalCostAndGrad(cur.x, cur.y, cur.th);
  const resCm = Math.hypot((cur.x - goalX) * 0.1, (cur.y - goalY) * 0.1);
  const gradMag = Math.hypot(info.gx, info.gy);

  const startDragItem = (which: "mug" | "bottle", e: ReactPointerEvent<SVGGElement>) => {
    e.stopPropagation();
    dragWhich.current = which;
    (e.currentTarget as SVGGElement).ownerSVGElement?.setPointerCapture(e.pointerId);
  };
  const onMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (!dragWhich.current) return;
    const [mx, my] = svgPoint(e);
    if (dragWhich.current === "mug") setMug([clamp(mx, 140, 428), clamp(my, 190, 348)]);
    else setBottle([clamp(mx, 110, 428), clamp(my, 150, 348)]);
  };
  const onUp = (e: ReactPointerEvent<SVGSVGElement>) => {
    dragWhich.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  return (
    <Stage
      innerRef={ref}
      title="Fig 6.5 · Pouring tea by keeping a few points in place"
      ariaLabel={`The spout is ${resCm.toFixed(1)} cm from its target; bottle cost ${info.phiCol.toFixed(2)}.`}
      svgProps={{ onPointerMove: onMove, onPointerUp: onUp, style: { background: "#ffffff", touchAction: "none" } }}
      controls={
        <>
          <Transport
            playing={playing}
            onPlay={toggle}
            onStep={() =>
              setPose((p) => {
                const { gx, gy } = evalCostAndGrad(p.x, p.y, p.th);
                return { x: clamp(p.x - 10 * gx, 76, 444), y: clamp(p.y - 10 * gy, 134, 344), th: approach(p.th, tgtTh, 0.3, 0.05) };
              })
            }
            onReset={() => {
              setMug([362, 294]);
              setBottle([254, 246]);
              setPose({ x: 140, y: 185, th: 5 });
            }}
            stepLabel="Step"
          />
          <Tabs
            options={[
              { id: "hover", label: "1. Move above the mug" },
              { id: "pour", label: "2. Pour at 45°" },
            ]}
            value={stageMode}
            onChange={setStageMode}
          />
        </>
      }
    >
      <Readout
        x={24}
        y={32}
        rows={[
          { label: "total cost", value: info.total.toFixed(2), color: R.signal },
          { label: "spout", value: `${resCm.toFixed(1)} cm away, tilt ${Math.round(cur.th)}°`, color: resCm < 1.2 ? R.goal : R.plan },
          { label: "bottle", value: info.pen > 0 ? `too close (${info.phiCol.toFixed(2)})` : "far enough", color: info.pen > 0 ? R.error : R.goal },
        ]}
      />
      <Legend
        x={488}
        y={30}
        items={[
          { color: R.goal, label: "rim of the mug (drag)" },
          { color: R.error, label: "bottle (drag)" },
          { color: R.plan, label: "lines of equal cost", dash: true },
        ]}
      />

      {/* Left: Interactive SE(3) Field */}
      <rect x={34} y={104} width={434} height={286} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.5} />

      {/* Cost contours around goal */}
      {[26, 54, 86].map((r, i) => (
        <circle key={r} cx={goalX} cy={goalY} r={r} fill="none" stroke={R.plan} strokeWidth={1.2} strokeDasharray="5 4" opacity={0.75 - i * 0.2} />
      ))}

      {/* Repulsion safety ring around bottle */}
      <circle cx={bottle[0]} cy={bottle[1]} r={rSafe} fill={R.error} fillOpacity={info.pen > 0 ? 0.14 : 0.05} stroke={R.error} strokeDasharray="4 3" opacity={0.65} />

      {/* Draggable Obstacle Bottle */}
      <g onPointerDown={(e) => startDragItem("bottle", e)} style={{ cursor: "grab" }}>
        <rect x={bottle[0] - 14} y={bottle[1] - 28} width={28} height={56} rx={2} fill={R.fillRed} stroke={R.error} strokeWidth={2} />
        <text x={bottle[0]} y={bottle[1] + 44} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.error}>
          bottle
        </text>
      </g>

      {/* Draggable Target Mug */}
      <g onPointerDown={(e) => startDragItem("mug", e)} style={{ cursor: "grab" }}>
        <rect x={mug[0] - 22} y={mug[1]} width={44} height={46} rx={2} fill={R.fillGreen} fillOpacity={0.65} stroke={R.goal} strokeWidth={2.2} />
        <circle cx={mug[0]} cy={mug[1]} r={5.5} fill={R.goal} />
        <text x={mug[0]} y={mug[1] + 62} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.goal}>
          mug
        </text>
      </g>

      {/* Pouring liquid arc when aligned in pour stage */}
      {stageMode === "pour" && resCm < 2.2 && (
        <path
          d={`M ${cur.x} ${cur.y} Q ${(cur.x + mug[0]) / 2} ${cur.y + 6} ${mug[0]} ${mug[1] + 6}`}
          fill="none"
          stroke={R.signal}
          strokeWidth={3}
          strokeDasharray="4 3"
        />
      )}

      {/* Articulated Teapot + Spout */}
      <g transform={`translate(${cur.x}, ${cur.y}) rotate(${cur.th})`}>
        <rect x={-52} y={-20} width={48} height={38} rx={2} fill={R.fillBlue} stroke={R.signal} strokeWidth={2.2} />
        <line x1={-4} y1={-4} x2={0} y2={0} stroke={R.signal} strokeWidth={6} strokeLinecap="round" />
      </g>
      <circle cx={cur.x} cy={cur.y} r={5.5} fill={R.signal} stroke={R.ink} strokeWidth={1.5} />

      {/* Gradient descent step arrow */}
      {gradMag > 0.08 && svgArrow(cur.x, cur.y, cur.x - info.gx * 26, cur.y - info.gy * 26, R.plan, 2.5, 8)}

      {/* Right: Live Cost Terms */}
      <rect x={482} y={104} width={204} height={286} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.5} />
      <text x={584} y={128} textAnchor="middle" fontFamily={MONO} fontSize={12.5} fontWeight={600} fill={R.ink}>
        Three costs
      </text>
      <line x1={498} y1={140} x2={670} y2={140} stroke={R.line} />

      <text x={498} y={168} fontFamily={MONO} fontSize={12} fill={R.world}>
        1. spout to rim
      </text>
      <text x={498} y={190} fontFamily={MONO} fontSize={13} fontWeight={600} fill={R.signal}>
        {info.phiPos.toFixed(2)} cm²
      </text>

      <text x={498} y={226} fontFamily={MONO} fontSize={12} fill={R.world}>
        2. tilt, target {tgtTh}°
      </text>
      <text x={498} y={248} fontFamily={MONO} fontSize={13} fontWeight={600} fill={R.plan}>
        {info.phiTilt.toFixed(3)} rad²
      </text>

      <text x={498} y={284} fontFamily={MONO} fontSize={12} fill={R.world}>
        3. distance to bottle
      </text>
      <text x={498} y={306} fontFamily={MONO} fontSize={13} fontWeight={600} fill={info.pen > 0 ? R.error : R.goal}>
        {info.phiCol.toFixed(2)}
      </text>

      <line x1={498} y1={326} x2={670} y2={326} stroke={R.line} />
      <text x={498} y={350} fontFamily={MONO} fontSize={12} fill={R.world}>
        total
      </text>
      <text x={498} y={372} fontFamily={MONO} fontSize={15} fontWeight={600} fill={info.total < 0.3 ? R.goal : R.plan}>
        {info.total.toFixed(2)}
      </text>

      <text x={360} y={424} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.world}>
        Drag the mug or the bottle. The program moves the teapot to where the total cost is smallest.
      </text>
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 6.6 · The door does not open: time to think again
// ---------------------------------------------------------------------------

type HiddenState = "latched" | "jammed" | "unlocked";

export function Fm6_6() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [hidden, setHidden] = useState<HiddenState>("latched");
  const [mode, setMode] = useState<"interleaved" | "open">("interleaved");
  const [epsThresh, setEpsThresh] = useState(0.72);
  const [playing, toggle] = useReducer((p) => !p, true);
  const [tick, setTick] = useState(0);

  useRafLoop(
    (dt) => {
      setTick((t) => (t + dt * 2.4) % 10);
    },
    { playing: playing && inView },
  );

  const curT = reduced ? 6.5 : tick;

  // The pull starts at tPull. A blocked door makes force and belief rise; once the belief
  // passes the threshold, the interleaved robot thinks (0.3 s) and then frees the door.
  const tPull = mode === "interleaved" ? 0.3 : 0;
  const beliefSlope = hidden === "latched" ? 0.5 : 0.42;
  const tTrip = tPull + (epsThresh - 0.15) / beliefSlope;
  const tAct = tTrip + 0.3;
  const tOpen = tAct + (hidden === "latched" ? 2.0 : 2.8);

  // Deterministic tactile force F_z(t) and Bayesian posterior b_t(locked) across t in [0..10]
  const samples = Array.from({ length: 41 }, (_, i) => {
    const t = (i / 40) * 10;
    let fz = 2.0;
    let bLock = 0.12;
    if (hidden === "unlocked") {
      fz = t >= tPull && t < tPull + 2 ? 4.2 + 0.6 * Math.sin(t * 2) : 1.8;
      bLock = clamp(0.12 - t * 0.015, 0.03, 0.2);
    } else if (hidden === "latched") {
      const unlatched = mode === "interleaved" && t >= tAct + 0.6;
      fz = t < tPull ? 2.0 : unlatched ? 3.8 : clamp(2.0 + (t - tPull) * 11, 2, 22);
      bLock = t < tPull ? 0.15 : unlatched ? 0.08 : clamp(0.15 + (t - tPull) * beliefSlope, 0.15, 0.97);
    } else {
      // jammed hinge: high force even after latch check
      const rerouted = mode === "interleaved" && t >= tAct + 0.9;
      fz = t < tPull ? 2.0 : rerouted ? 6.5 : clamp(2.0 + (t - tPull) * 9, 2, 20);
      bLock = t < tPull ? 0.15 : rerouted ? 0.22 : clamp(0.15 + (t - tPull) * beliefSlope, 0.15, 0.94);
    }
    return { t, fz, bLock };
  });

  const curIdx = clamp(Math.floor((curT / 10) * 40), 0, 40);
  const curSample = samples[curIdx];
  const tripped = curSample.bLock >= epsThresh;
  const recovered =
    mode === "interleaved" &&
    ((hidden === "unlocked" && curT > tPull + 2) || (hidden !== "unlocked" && curT >= tOpen));
  const crashed = mode === "open" && hidden !== "unlocked" && curT >= 2.0;

  // Trace plot coords: x 376..668, y 142..248
  const fx = (t: number) => 380 + (t / 10) * 284;
  const fyForce = (f: number) => 244 - (f / 24) * 90;
  const fyBelief = (b: number) => 244 - b * 90;

  const forcePath = samples.map((s, i) => `${i === 0 ? "M" : "L"}${fx(s.t).toFixed(1)},${fyForce(s.fz).toFixed(1)}`).join(" ");
  const beliefPath = samples.map((s, i) => `${i === 0 ? "M" : "L"}${fx(s.t).toFixed(1)},${fyBelief(s.bLock).toFixed(1)}`).join(" ");

  const nodes =
    mode === "interleaved"
      ? [
          { tag: "Think", desc: "pull the handle", tOn: 0, ok: true },
          { tag: "Pull", desc: `${curSample.fz.toFixed(0)} N`, tOn: tPull, ok: hidden === "unlocked" || recovered },
          { tag: "Think again", desc: hidden === "unlocked" ? "all fine" : "door is blocked", tOn: hidden === "unlocked" ? tPull + 1.2 : tTrip, ok: true },
          { tag: "Act", desc: hidden === "latched" ? "slide the latch" : hidden === "jammed" ? "lift the hinge" : "open", tOn: hidden === "unlocked" ? tPull + 1.5 : tAct, ok: true },
          { tag: "Result", desc: "door is open", tOn: hidden === "unlocked" ? tPull + 2 : tOpen, ok: true },
        ]
      : [
          { tag: "Plan", desc: "four fixed steps", tOn: 0, ok: true },
          { tag: "Pull", desc: `${curSample.fz.toFixed(0)} N`, tOn: tPull, ok: hidden === "unlocked" },
          { tag: "Reach in", desc: hidden === "unlocked" ? "inside" : "hits the door", tOn: 2.0, ok: hidden === "unlocked" },
          { tag: "Grasp", desc: hidden === "unlocked" ? "mug held" : "nothing there", tOn: 4.0, ok: hidden === "unlocked" },
          { tag: "Result", desc: hidden === "unlocked" ? "done" : "failed", tOn: 8.0, ok: hidden === "unlocked" },
        ];

  return (
    <Stage
      innerRef={ref}
      title="Fig 6.6 · The door does not open: time to think again"
      ariaLabel={`Pulling with ${curSample.fz.toFixed(1)} N; the robot is ${(curSample.bLock * 100).toFixed(0)}% sure that the door is blocked.`}
      controls={
        <>
          <Transport playing={playing} onPlay={toggle} onStep={() => setTick((t) => (t + 1.0) % 10)} onReset={() => setTick(0)} stepLabel="1.0 s" />
          <Tabs
            options={[
              { id: "interleaved", label: "Think along the way" },
              { id: "open", label: "Plan only once" },
            ]}
            value={mode}
            onChange={setMode}
          />
          <Tabs
            options={[
              { id: "latched", label: "Hidden latch" },
              { id: "jammed", label: "Jammed hinge" },
              { id: "unlocked", label: "Not locked" },
            ]}
            value={hidden}
            onChange={setHidden}
          />
          <Slider label="threshold" min={0.4} max={0.9} step={0.05} value={epsThresh} onChange={setEpsThresh} fmt={(v) => `${Math.round(v * 100)}%`} />
        </>
      }
    >
      <Readout
        x={24}
        y={32}
        rows={[
          { label: "force", value: `${curSample.fz.toFixed(1)} N`, color: curSample.fz > 12 ? R.error : R.signal },
          { label: "door is blocked", value: `${Math.round(curSample.bLock * 100)}% sure`, color: tripped ? R.error : R.goal },
          { label: "result", value: recovered ? "door is open" : crashed ? "failed" : "under way", color: recovered ? R.goal : crashed ? R.error : R.plan },
        ]}
      />
      <Legend
        x={488}
        y={30}
        items={[
          { color: R.error, label: "force on the handle" },
          { color: R.plan, label: "belief: door is blocked" },
          { color: R.goal, label: "threshold for thinking again", dash: true },
        ]}
      />

      {/* Top Left: Cabinet Physics */}
      <rect x={34} y={104} width={310} height={154} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.5} />
      <text x={50} y={124} fontFamily={MONO} fontSize={12.5} fontWeight={600} fill={R.ink}>
        Cabinet from above
      </text>
      <rect x={110} y={144} width={118} height={84} rx={2} fill="none" stroke={R.line} strokeWidth={2} />
      <rect x={156} y={184} width={26} height={32} rx={2} fill={R.goal} fillOpacity={recovered || (hidden === "unlocked" && curT > tPull + 2) ? 0.9 : 0.25} />
      <rect
        x={recovered || (hidden === "unlocked" && curT > tPull + 2) ? 56 : 114}
        y={148}
        width={recovered || (hidden === "unlocked" && curT > tPull + 2) ? 54 : 110}
        height={76}
        rx={2}
        fill={crashed ? R.fillRed : recovered ? R.fillGreen : R.card}
        stroke={crashed ? R.error : recovered ? R.goal : R.world}
        strokeWidth={2}
      />
      {hidden !== "unlocked" && (
        <rect
          x={recovered ? 112 : 154}
          y={138}
          width={30}
          height={10}
          rx={2}
          fill={recovered ? R.goal : R.error}
        />
      )}
      <circle cx={crashed ? 218 : recovered ? 86 : 244} cy={186} r={10} fill={crashed ? R.error : R.signal} />
      <text x={286} y={188} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={600} fill={curSample.fz > 12 ? R.error : R.ink}>
        {curSample.fz.toFixed(0)} N
      </text>

      {/* Top Right: Live Force + Posterior Belief Trace */}
      <rect x={358} y={104} width={328} height={154} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.5} />
      <text x={374} y={124} fontFamily={MONO} fontSize={12.5} fontWeight={600} fill={R.ink}>
        Force and belief over time
      </text>
      <line x1={380} y1={244} x2={664} y2={244} stroke={R.line} />
      <line x1={380} y1={fyBelief(epsThresh)} x2={664} y2={fyBelief(epsThresh)} stroke={R.goal} strokeDasharray="4 3" />
      <path d={forcePath} fill="none" stroke={R.error} strokeWidth={2.2} />
      <path d={beliefPath} fill="none" stroke={R.plan} strokeWidth={2.4} />
      <line x1={fx(curT)} y1={138} x2={fx(curT)} y2={244} stroke={R.ink} strokeWidth={1.8} strokeDasharray="3 2" />

      {/* Bottom: Interleaved Execution Tree */}
      {nodes.map((n, i) => {
        const bx = 34 + i * 132;
        const lit = curT >= n.tOn;
        const col = n.tag.startsWith("Think") ? R.plan : n.ok ? R.goal : R.error;
        return (
          <g key={n.tag}>
            <rect
              x={bx}
              y={272}
              width={124}
              height={118}
              rx={2}
              fill={lit ? R.card : "none"}
              stroke={lit ? col : R.line}
              strokeWidth={lit ? 2 : 1.2}
              opacity={lit ? 1 : 0.42}
            />
            <text x={bx + 62} y={300} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={600} fill={lit ? col : R.world}>
              {n.tag}
            </text>
            <text x={bx + 62} y={336} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.ink}>
              {n.desc}
            </text>
            <text x={bx + 62} y={370} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.world}>
              {n.tOn.toFixed(1)} s
            </text>
          </g>
        );
      })}

      <text x={360} y={424} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.world}>
        A strong pull without movement is a surprise. A robot that thinks along the way changes its plan.
      </text>
    </Stage>
  );
}
