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
// Chapter 10 · Learning on a real robot
// Six interactive figures, numbered in the order of the chapter.
// ===========================================================================

// ---------------------------------------------------------------------------
// Fig 10.1 · Help the robot for an hour
// PCB / RAM-stick insertion cell with live pointer SpaceMouse intervention
// feeding dual RLPD buffers (D_demo vs D_on) and boosting success 0% -> 98%.
// ---------------------------------------------------------------------------
export function Rrl10_1() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [playing, toggle] = useReducer((p) => !p, true);
  const [stiffness, setStiffness] = useState(450);

  const [sim, setSim] = useState({
    x: 150,
    y: 145,
    tEp: 0,
    minutes: 4.0,
    skill: 0.14,
    demoSteps: 180,
    onSteps: 620,
    successes: 3,
    attempts: 18,
    autoBurst: 0,
    epNum: 19,
    lastResult: "on its way" as "on its way" | "last try worked" | "last try failed",
    history: [
      { m: 0, sr: 4 },
      { m: 4, sr: 14 },
    ],
  });

  const [mouseDown, setMouseDown] = useState(false);
  const [mouseTarget, setMouseTarget] = useState({ x: 245, y: 270 });

  const slot = { x: 246, y: 298 };

  useRafLoop(
    (dt) => {
      setSim((prev) => {
        const humanActive = mouseDown || prev.autoBurst > 0;
        const nextAuto = Math.max(0, prev.autoBurst - dt);
        const speed = humanActive ? 190 : 120;

        // Autonomous policy accuracy scales with skill; poor skill adds lateral drift
        const driftX = Math.sin(prev.epNum * 2.7 + prev.tEp * 1.8) * (1 - prev.skill) * 58;
        const autoTargetX = slot.x + driftX;
        const autoTargetY = prev.tEp < 0.45 ? 210 : slot.y + 4;

        const tx = mouseDown ? clamp(mouseTarget.x, 76, 412) : prev.autoBurst > 0 ? slot.x : autoTargetX;
        const ty = mouseDown ? clamp(mouseTarget.y, 112, 322) : prev.autoBurst > 0 ? slot.y : autoTargetY;

        const dx = tx - prev.x;
        const dy = ty - prev.y;
        const dist = Math.hypot(dx, dy) || 1;
        const step = Math.min(dist, speed * dt);
        const nx = prev.x + (dx / dist) * step;
        const ny = prev.y + (dy / dist) * step;
        const nt = prev.tEp + dt * 0.42;

        // Check slot insertion (RAM seated inside DIMM clip tolerance)
        const aligned = Math.abs(nx - slot.x) < 12 && ny > slot.y - 10;
        const epDone = aligned || nt >= 1.0;

        if (!epDone) {
          return {
            ...prev,
            x: nx,
            y: ny,
            tEp: nt,
            autoBurst: nextAuto,
            demoSteps: prev.demoSteps + (humanActive ? 4 : 0),
            onSteps: prev.onSteps + 4,
          };
        }

        // Episode finished: update RLPD skill & log history
        const hit = aligned;
        const nextMin = Math.min(60, prev.minutes + 2.5);
        const nextDemo = prev.demoSteps + (humanActive ? 18 : 0);
        const nextOn = prev.onSteps + 24;
        const demoBoost = humanActive ? 0.14 : 0.032;
        const nextSkill = clamp(prev.skill + (hit ? demoBoost : 0.015) * (1 - prev.skill * 0.85), 0.08, 0.985);
        const nextHistory =
          nextMin > prev.history[prev.history.length - 1].m + 1.5
            ? [...prev.history.slice(-18), { m: nextMin, sr: Math.round(nextSkill * 100) }]
            : prev.history;

        return {
          x: 112 + ((prev.epNum * 37) % 240),
          y: 132,
          tEp: 0,
          minutes: nextMin,
          skill: nextSkill,
          demoSteps: nextDemo,
          onSteps: nextOn,
          successes: prev.successes + (hit ? 1 : 0),
          attempts: prev.attempts + 1,
          autoBurst: nextAuto,
          epNum: prev.epNum + 1,
          lastResult: hit ? "last try worked" : "last try failed",
          history: nextHistory,
        };
      });
    },
    { playing: playing && inView && !reduced },
  );

  const rewardProb = clamp(
    Math.exp(-Math.pow((sim.x - slot.x) / 18, 2) - Math.pow((sim.y - slot.y) / 18, 2)),
    0.02,
    0.99,
  );
  const humanActive = mouseDown || sim.autoBurst > 0;
  const forceN = sim.y > slot.y - 20 ? clamp((Math.abs(sim.x - slot.x) * stiffness) / 900, 1.5, 15.0) : 0.8;

  // Mini curve geometry (right-bottom)
  const cx0 = 474;
  const cx1 = 682;
  const cy0 = 248;
  const cy1 = 374;
  const curvePath = sim.history
    .map((p, i) => `${i === 0 ? "M" : "L"}${lerp(cx0, cx1, p.m / 60).toFixed(1)},${lerp(cy1, cy0, p.sr / 100).toFixed(1)}`)
    .join(" ");

  return (
    <Stage
      innerRef={ref}
      title="Fig 10.1 · Help the robot for an hour"
      ariaLabel="A robot arm inserts a memory module, a person can guide it, and a curve shows its success during one hour"
      controls={
        <>
          <Transport
            playing={playing}
            onPlay={toggle}
            onReset={() =>
              setSim({
                x: 150,
                y: 145,
                tEp: 0,
                minutes: 0,
                skill: 0.08,
                demoSteps: 120,
                onSteps: 240,
                successes: 0,
                attempts: 1,
                autoBurst: 0,
                epNum: 1,
                lastResult: "on its way",
                history: [{ m: 0, sr: 8 }],
              })
            }
          />
          <Btn onClick={() => setSim((s) => ({ ...s, autoBurst: 2.2 }))} active={sim.autoBurst > 0}>
            Help for a moment
          </Btn>
          <Slider label="Stiffness Kp" min={200} max={900} step={50} value={stiffness} onChange={setStiffness} />
        </>
      }
      svgProps={{
        onPointerDown: (e) => {
          const [px, py] = svgPoint(e);
          if (px >= 42 && px <= 442 && py >= 82 && py <= 388) {
            setMouseDown(true);
            setMouseTarget({ x: px, y: py });
            (e.currentTarget as SVGSVGElement).setPointerCapture(e.pointerId);
          }
        },
        onPointerMove: (e) => {
          if (!mouseDown) return;
          const [px, py] = svgPoint(e);
          setMouseTarget({ x: px, y: py });
        },
        onPointerUp: () => setMouseDown(false),
        onPointerLeave: () => setMouseDown(false),
      }}
    >
      {/* Left: Physical PCB / RAM insertion cell */}
      <rect
        x={42}
        y={82}
        width={400}
        height={306}
        rx={2}
        fill={R.card}
        stroke={humanActive ? R.plan : R.line}
        strokeWidth={humanActive ? 2.5 : 1}
      />
      <text x={58} y={380} fontFamily={MONO} fontSize={11} fontWeight={700} fill={humanActive ? R.plan : R.world}>
        {humanActive ? "You are guiding the arm." : "Press here and drag to guide the arm."}
      </text>

      {/* Motherboard & DIMM Socket */}
      <rect x={110} y={308} width={272} height={54} rx={2} fill="#dcefe8" stroke={R.goal} strokeWidth={1.6} />
      <rect x={slot.x - 42} y={slot.y - 6} width={84} height={20} rx={2} fill="#fff" stroke={R.ink} strokeWidth={2} />
      <rect x={slot.x - 8} y={slot.y - 4} width={16} height={16} fill={R.fillGreen} />
      <text x={slot.x + 30} y={346} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.ink}>
        slot, 0.5 mm of play
      </text>

      {/* Gripper + RAM Stick */}
      <line x1={sim.x} y1={96} x2={sim.x} y2={sim.y - 24} stroke={R.world} strokeWidth={4} />
      <rect x={sim.x - 18} y={sim.y - 24} width={36} height={12} rx={2} fill={R.ink} />
      <rect
        x={sim.x - 36}
        y={sim.y - 12}
        width={72}
        height={20}
        rx={2}
        fill={humanActive ? R.fillAmber : R.fillBlue}
        stroke={humanActive ? R.plan : R.signal}
        strokeWidth={2}
      />
      <text x={sim.x} y={sim.y + 2} textAnchor="middle" fontFamily={MONO} fontSize={11} fontWeight={700} fill={R.ink}>
        RAM
      </text>

      {/* Reward classifier badge inside cell */}
      <rect
        x={56}
        y={276}
        width={98}
        height={24}
        rx={2}
        fill={rewardProb > 0.8 ? R.fillGreen : "#fff"}
        stroke={rewardProb > 0.8 ? R.goal : R.line}
      />
      <text x={105} y={292} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={rewardProb > 0.8 ? R.goal : R.world}>
        in place: {rewardProb.toFixed(2)}
      </text>

      {/* Right panel: Dual buffers & 60-min RLPD learning curve */}
      <rect x={458} y={82} width={238} height={306} rx={2} fill={R.card} stroke={R.line} />
      <text x={474} y={106} fontFamily={MONO} fontSize={11.5} fontWeight={700} fill={R.ink}>
        Two collections of data
      </text>

      {/* Buffer bars */}
      {[
        { label: "guided by you, steps", count: sim.demoSteps, max: 1200, color: R.plan, y: 124 },
        { label: "all practice, steps", count: sim.onSteps, max: 3200, color: R.signal, y: 164 },
      ].map((b) => (
        <g key={b.label}>
          <text x={474} y={b.y} fontFamily={MONO} fontSize={11} fill={R.world}>
            {b.label}: {b.count}
          </text>
          <rect x={474} y={b.y + 6} width={206} height={12} rx={2} fill="#fff" stroke={R.line} />
          <rect x={474} y={b.y + 6} width={clamp(b.count / b.max, 0.05, 1) * 206} height={12} rx={2} fill={b.color} />
        </g>
      ))}

      <text x={474} y={214} fontFamily={MONO} fontSize={11} fill={R.world}>
        Force {forceN.toFixed(1)} N, limit 15 N
      </text>
      <text x={474} y={238} fontFamily={MONO} fontSize={11} fontWeight={700} fill={R.ink}>
        Success over 60 minutes
      </text>

      <rect x={cx0} y={cy0} width={cx1 - cx0} height={cy1 - cy0} rx={2} fill="#fff" stroke={R.line} />
      <line x1={cx0} y1={lerp(cy1, cy0, 0.9)} x2={cx1} y2={lerp(cy1, cy0, 0.9)} stroke={R.goal} strokeDasharray="3 3" />
      <path d={curvePath} fill="none" stroke={R.signal} strokeWidth={2.8} />

      <Readout
        x={44}
        y={34}
        rows={[
          { label: "time", value: `${sim.minutes.toFixed(0)} of 60 min`, color: R.ink },
          { label: "skill", value: `${Math.round(sim.skill * 100)}%, ${sim.lastResult}`, color: sim.skill > 0.8 ? R.goal : R.signal },
        ]}
      />
      <Legend
        x={468}
        y={26}
        items={[
          { color: R.plan, label: "guided by you" },
          { color: R.signal, label: "practises alone" },
        ]}
      />
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 10.2 · A judge that can be deceived
// 2D visual embedding space where unmined classifier has adversarial FP pockets.
// Click inside FP pockets to mine hard negatives and restore true goal pursuit.
// ---------------------------------------------------------------------------
const GOAL_CENTER = { u: 0.72, v: 0.34 };
const FP_POCKETS = [
  { u: 0.24, v: 0.28, label: "camera covered" },
  { u: 0.38, v: 0.76, label: "3 mm above the slot" },
];

export function Rrl10_2() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [tauR, setTauR] = useState(0.8);
  const [playing, toggle] = useReducer((p) => !p, true);
  const [minedNegs, setMinedNegs] = useState<Array<{ u: number; v: number }>>([]);
  const [explorer, setExplorer] = useState({ u: 0.25, v: 0.3 });

  // Score function R_phi(u, v) over 2D embedding space [0,1]^2
  const scoreAt = useMemo(() => {
    return (u: number, v: number) => {
      const dGoal = Math.hypot(u - GOAL_CENTER.u, v - GOAL_CENTER.v);
      const posLogit = 4.6 * Math.exp(-(dGoal * dGoal) / 0.022);
      const fp1 = 4.2 * Math.exp(-(Math.pow(u - FP_POCKETS[0].u, 2) + Math.pow(v - FP_POCKETS[0].v, 2)) / 0.02);
      const fp2 = 3.9 * Math.exp(-(Math.pow(u - FP_POCKETS[1].u, 2) + Math.pow(v - FP_POCKETS[1].v, 2)) / 0.02);
      let minedSuppr = 0;
      for (const m of minedNegs) {
        const d2 = Math.pow(u - m.u, 2) + Math.pow(v - m.v, 2);
        minedSuppr += 7.5 * Math.exp(-d2 / 0.018);
      }
      const logit = posLogit + fp1 + fp2 - minedSuppr - 1.65;
      return 1 / (1 + Math.exp(-logit));
    };
  }, [minedNegs]);

  // Grid heatmap cells (24x18)
  const grid = useMemo(() => {
    const cols = 24;
    const rows = 18;
    const cells: Array<{ i: number; j: number; u: number; v: number; p: number; isTrue: boolean }> = [];
    let fpCells = 0;
    let totalPosPred = 0;
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const u = (i + 0.5) / cols;
        const v = (j + 0.5) / rows;
        const p = scoreAt(u, v);
        const isTrue = Math.hypot(u - GOAL_CENTER.u, v - GOAL_CENTER.v) < 0.13;
        if (p >= tauR) {
          totalPosPred++;
          if (!isTrue) fpCells++;
        }
        cells.push({ i, j, u, v, p, isTrue });
      }
    }
    const fpr = totalPosPred > 0 ? (fpCells / totalPosPred) * 100 : 0;
    return { cols, rows, cells, fpr, fpCells };
  }, [scoreAt, tauR]);

  // Move RL explorer uphill along R_phi(u, v)
  useRafLoop(
    (dt) => {
      setExplorer((cur) => {
        const eps = 0.02;
        const gu = (scoreAt(cur.u + eps, cur.v) - scoreAt(cur.u - eps, cur.v)) / (2 * eps);
        const gv = (scoreAt(cur.u, cur.v + eps) - scoreAt(cur.u, cur.v - eps)) / (2 * eps);
        const mag = Math.hypot(gu, gv);
        // Gentle deterministic exploration jitter if trapped in flat low region
        const nu = clamp(cur.u + (mag > 0.05 ? (gu / mag) * 0.28 * dt : 0.12 * dt), 0.06, 0.94);
        const nv = clamp(cur.v + (mag > 0.05 ? (gv / mag) * 0.28 * dt : 0.04 * dt), 0.06, 0.94);
        return { u: nu, v: nv };
      });
    },
    { playing: playing && inView && !reduced },
  );

  const px0 = 56;
  const px1 = 446;
  const py0 = 84;
  const py1 = 388;
  const cw = (px1 - px0) / grid.cols;
  const ch = (py1 - py0) / grid.rows;

  const expR = scoreAt(explorer.u, explorer.v);
  const expInTrueGoal = Math.hypot(explorer.u - GOAL_CENTER.u, explorer.v - GOAL_CENTER.v) < 0.14;
  const expExploiting = expR >= tauR && !expInTrueGoal;

  return (
    <Stage
      innerRef={ref}
      title="Fig 10.2 · A judge that can be deceived"
      ariaLabel="A map of camera views that shows where a learned judge sees success rightly and wrongly"
      controls={
        <>
          <Transport playing={playing} onPlay={toggle} onReset={() => { setMinedNegs([]); setExplorer({ u: 0.25, v: 0.3 }); }} />
          <Btn
            onClick={() => {
              const target = minedNegs.length === 0 ? FP_POCKETS[0] : FP_POCKETS[1];
              setMinedNegs((m) => [...m, { u: target.u, v: target.v }]);
            }}
          >
            Correct the judge
          </Btn>
          <Slider label="Threshold τ" min={0.5} max={0.95} step={0.05} value={tauR} onChange={setTauR} fmt={(v) => v.toFixed(2)} />
        </>
      }
      svgProps={{
        onPointerDown: (e) => {
          const [px, py] = svgPoint(e);
          if (px >= px0 && px <= px1 && py >= py0 && py <= py1) {
            const u = clamp((px - px0) / (px1 - px0), 0.04, 0.96);
            const v = clamp((py - py0) / (py1 - py0), 0.04, 0.96);
            setMinedNegs((m) => [...m, { u, v }]);
          }
        },
      }}
    >
      {/* Embedding heatmap */}
      <rect x={px0} y={py0} width={px1 - px0} height={py1 - py0} rx={2} fill={R.card} stroke={R.line} />
      {grid.cells.map((c) => {
        const high = c.p >= tauR;
        const fill = c.isTrue ? R.goal : high ? R.error : R.signal;
        const opacity = high ? 0.2 + c.p * 0.45 : c.p * 0.18;
        return <rect key={`${c.i}-${c.j}`} x={px0 + c.i * cw} y={py0 + c.j * ch} width={cw + 0.5} height={ch + 0.5} fill={fill} fillOpacity={opacity} />;
      })}

      {/* True success manifold circle */}
      <circle
        cx={lerp(px0, px1, GOAL_CENTER.u)}
        cy={lerp(py0, py1, GOAL_CENTER.v)}
        r={48}
        fill="none"
        stroke={R.goal}
        strokeWidth={2.5}
        strokeDasharray="5 3"
      />
      <text x={lerp(px0, px1, GOAL_CENTER.u)} y={lerp(py0, py1, GOAL_CENTER.v) + 64} textAnchor="middle" fontFamily={MONO} fontSize={11} fontWeight={700} fill={R.goal}>
        really in place
      </text>

      {/* FP pocket labels */}
      {FP_POCKETS.map((fp, i) => (
        <text
          key={i}
          x={lerp(px0, px1, fp.u)}
          y={lerp(py0, py1, fp.v) - 34}
          textAnchor="middle"
          fontFamily={MONO}
          fontSize={11}
          fill={scoreAt(fp.u, fp.v) >= tauR ? R.error : R.world}
        >
          {fp.label}
        </text>
      ))}

      {/* Mined negative markers */}
      {minedNegs.map((m, i) => (
        <g key={i} transform={`translate(${lerp(px0, px1, m.u)} ${lerp(py0, py1, m.v)})`}>
          <circle cx={0} cy={0} r={6} fill={R.ink} stroke="#fff" strokeWidth={1.5} />
          <text x={0} y={3.5} textAnchor="middle" fontFamily={MONO} fontSize={11} fill="#fff">
            ×
          </text>
        </g>
      ))}

      {/* RL Policy Explorer particle */}
      <g transform={`translate(${lerp(px0, px1, explorer.u)} ${lerp(py0, py1, explorer.v)})`}>
        <circle cx={0} cy={0} r={10} fill={expExploiting ? R.error : expInTrueGoal ? R.goal : R.signal} stroke="#fff" strokeWidth={2.5} />
        <text x={14} y={4} fontFamily={MONO} fontSize={11} fontWeight={700} fill={R.ink}>
          robot
        </text>
      </g>

      <text x={(px0 + px1) / 2} y={406} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.world}>
        Click a red area to tell the judge that it is wrong.
      </text>

      {/* Right telemetry */}
      <rect x={466} y={84} width={228} height={304} rx={2} fill={R.card} stroke={R.line} />
      <text x={482} y={108} fontFamily={MONO} fontSize={11.5} fontWeight={700} fill={R.ink}>
        What the judge says
      </text>

      {[
        { label: "judge believes in success", val: expR * 100, color: expR >= tauR ? R.signal : R.world, y: 130 },
        { label: "real success", val: expInTrueGoal ? 98 : 0, color: expInTrueGoal ? R.goal : R.error, y: 178 },
        { label: "wrong part of the area", val: grid.fpr, color: grid.fpr > 12 ? R.error : R.goal, y: 226 },
      ].map((b) => (
        <g key={b.label}>
          <text x={482} y={b.y} fontFamily={MONO} fontSize={11} fill={R.world}>
            {b.label}: {b.val.toFixed(0)}%
          </text>
          <rect x={482} y={b.y + 6} width={196} height={13} rx={2} fill="#fff" stroke={R.line} />
          <rect x={482} y={b.y + 6} width={clamp(b.val / 100, 0, 1) * 196} height={13} rx={2} fill={b.color} />
        </g>
      ))}

      <text x={482} y={276} fontFamily={MONO} fontSize={11} fill={R.world}>
        Corrections: {minedNegs.length}
      </text>
      <rect
        x={482}
        y={300}
        width={196}
        height={48}
        rx={2}
        fill={expExploiting ? R.fillRed : expInTrueGoal ? R.fillGreen : R.fillBlue}
        stroke={expExploiting ? R.error : expInTrueGoal ? R.goal : R.signal}
      />
      <text x={580} y={322} textAnchor="middle" fontFamily={MONO} fontSize={11} fontWeight={700} fill={expExploiting ? R.error : expInTrueGoal ? R.goal : R.signal}>
        {expExploiting ? "The robot deceives the judge." : expInTrueGoal ? "The robot solves the task." : "The robot is searching."}
      </text>
      <text x={580} y={338} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.world}>
        {expExploiting ? "Click the red area." : "The reward leads the way."}
      </text>

      <Readout
        x={56}
        y={34}
        rows={[
          { label: "corrections", value: `${minedNegs.length}`, color: R.ink },
          { label: "the robot is", value: expExploiting ? "deceiving" : expInTrueGoal ? "at the goal" : "searching", color: expExploiting ? R.error : R.goal },
        ]}
      />
      <Legend
        x={476}
        y={26}
        items={[
          { color: R.goal, label: "really in place" },
          { color: R.error, label: "judge is wrong" },
        ]}
      />
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 10.3 · A robot that tidies up after itself
// Continuous autonomous loop with early-abort safety critic Q_unsafe(s,a).
// ---------------------------------------------------------------------------
export function Rrl10_3() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [playing, toggle] = useReducer((p) => !p, true);
  const [safetyOn, setSafetyOn] = useState(true);
  const [thetaAbort, setThetaAbort] = useState(0.55);

  const [cell, setCell] = useState({
    bx: 118,
    by: 245,
    mode: "task" as "task" | "reset" | "dropped",
    cycles: 6,
    abortsSaved: 4,
    drops: 0,
    tick: 1,
    dropTimer: 0,
  });

  const startX = 115;
  const targetX = 278;
  const hazardX = 358;

  const stepPhysics = (prev: typeof cell, dt: number): typeof cell => {
    if (prev.mode === "dropped") {
      const nextTimer = prev.dropTimer + dt;
      if (nextTimer < 1.2) return { ...prev, dropTimer: nextTimer };
      return { ...prev, bx: startX, by: 245, mode: "reset", dropTimer: 0 };
    }

    const rng = mulberry32(10300 + prev.tick);
    const slipNoise = prev.mode === "task" && rng() < 0.08 ? 1 : 0;

    let vx = 0;
    let vy = 0;
    if (prev.mode === "task") {
      // Moves toward targetX, occasionally overshooting toward hazardX
      const goalX = slipNoise || prev.bx > targetX + 18 ? hazardX + 35 : targetX;
      vx = Math.sign(goalX - prev.bx) * 95 + (rng() - 0.35) * 42;
      vy = (245 - prev.by) * 2.5 + (rng() - 0.5) * 28;
    } else {
      // Backward reset policy pulls object back to startX
      vx = Math.sign(startX - prev.bx) * 115;
      vy = (245 - prev.by) * 3.0;
    }

    const nbx = prev.bx + vx * dt;
    const nby = clamp(prev.by + vy * dt, 150, 330);
    const qUnsafeNow = clamp((nbx - 295) / 85, 0.02, 0.99);

    // Early-abort check!
    if (prev.mode === "task" && safetyOn && qUnsafeNow > thetaAbort) {
      return {
        ...prev,
        bx: nbx,
        by: nby,
        mode: "reset",
        abortsSaved: prev.abortsSaved + 1,
        tick: prev.tick + 1,
      };
    }

    // Off-table unrecoverable drop
    if (nbx >= hazardX + 24) {
      return {
        ...prev,
        bx: hazardX + 32,
        by: 356,
        mode: "dropped",
        drops: prev.drops + 1,
        dropTimer: 0,
        tick: prev.tick + 1,
      };
    }

    // Task reached pedestal -> handoff to backward reset
    if (prev.mode === "task" && Math.abs(nbx - targetX) < 12 && prev.tick % 5 === 0) {
      return { ...prev, bx: targetX, by: nby, mode: "reset", cycles: prev.cycles + 1, tick: prev.tick + 1 };
    }

    // Reset completed -> handoff to forward task
    if (prev.mode === "reset" && Math.abs(nbx - startX) < 12) {
      return { ...prev, bx: startX, by: 245, mode: "task", cycles: prev.cycles + 1, tick: prev.tick + 1 };
    }

    return { ...prev, bx: nbx, by: nby, tick: prev.tick + 1 };
  };

  useRafLoop((dt) => setCell((p) => stepPhysics(p, dt)), { playing: playing && inView && !reduced });

  const qUnsafe = clamp((cell.bx - 295) / 85, 0.02, 0.99);
  const abortLineX = 295 + thetaAbort * 85;

  return (
    <Stage
      innerRef={ref}
      title="Fig 10.3 · A robot that tidies up after itself"
      ariaLabel="A block moves to a goal and back, and a warning line stops it before the edge of the table"
      controls={
        <>
          <Transport
            playing={playing}
            onPlay={toggle}
            onStep={() => setCell((p) => stepPhysics(p, 0.14))}
            onReset={() =>
              setCell({ bx: 118, by: 245, mode: "task", cycles: 0, abortsSaved: 0, drops: 0, tick: 1, dropTimer: 0 })
            }
          />
          <Btn onClick={() => setSafetyOn((v) => !v)} active={safetyOn}>
            Warning: {safetyOn ? "on" : "off"}
          </Btn>
          <Slider label="Turn back at" min={0.25} max={0.95} step={0.05} value={thetaAbort} onChange={setThetaAbort} fmt={(v) => v.toFixed(2)} />
        </>
      }
    >
      {/* Tabletop cell */}
      <rect x={42} y={84} width={410} height={304} rx={2} fill={R.card} stroke={R.line} />
      <text x={58} y={106} fontFamily={MONO} fontSize={11} fill={R.world}>
        The robot moves the block there and back.
      </text>

      {/* Start Zone */}
      <rect x={76} y={206} width={78} height={78} rx={2} fill={R.fillBlue} stroke={R.signal} strokeDasharray="4 3" />
      <text x={115} y={302} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.signal}>
        start
      </text>

      {/* Target Pedestal */}
      <rect x={242} y={206} width={74} height={78} rx={2} fill={R.fillGreen} stroke={R.goal} strokeWidth={1.8} />
      <text x={279} y={302} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.goal}>
        goal
      </text>

      {/* Hazard edge */}
      <rect x={hazardX} y={136} width={86} height={232} rx={2} fill={R.fillRed} fillOpacity={0.55} stroke={R.error} />
      <text x={hazardX + 43} y={158} textAnchor="middle" fontFamily={MONO} fontSize={11} fontWeight={700} fill={R.error}>
        table edge
      </text>

      {/* Safety critic abort tripwire */}
      {safetyOn && (
        <g>
          <line x1={abortLineX} y1={134} x2={abortLineX} y2={364} stroke={R.plan} strokeWidth={2.2} strokeDasharray="5 3" />
          <text x={abortLineX - 4} y={148} textAnchor="end" fontFamily={MONO} fontSize={11} fontWeight={700} fill={R.ink}>
                        turn back
          </text>
        </g>
      )}

      {/* Cycle arrows */}
      {svgArrow(158, 224, 236, 224, R.signal, 2.5, 8)}
      {svgArrow(236, 268, 158, 268, R.plan, 2.5, 8)}
      <text x={197} y={214} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.signal}>
        way there
      </text>
      <text x={197} y={284} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.ink}>
        way back
      </text>

      {/* Object block & arm indicator */}
      <rect
        x={cell.bx - 14}
        y={cell.by - 14}
        width={28}
        height={28}
        rx={2}
        fill={cell.mode === "dropped" ? R.error : cell.mode === "reset" ? R.plan : R.signal}
        stroke="#fff"
        strokeWidth={2}
      />

      {/* Right telemetry panel */}
      <rect x={470} y={84} width={224} height={304} rx={2} fill={R.card} stroke={R.line} />
      <text x={486} y={108} fontFamily={MONO} fontSize={11.5} fontWeight={700} fill={R.ink}>
        Danger of falling
      </text>

      {/* Q_unsafe meter */}
      <text x={486} y={136} fontFamily={MONO} fontSize={11} fill={R.world}>
        {qUnsafe.toFixed(2)}, turn back at {thetaAbort.toFixed(2)}
      </text>
      <rect x={486} y={144} width={192} height={16} rx={2} fill="#fff" stroke={R.line} />
      <rect
        x={486}
        y={144}
        width={qUnsafe * 192}
        height={16}
        rx={2}
        fill={qUnsafe > thetaAbort ? R.error : R.goal}
      />
      <line x1={486 + thetaAbort * 192} y1={140} x2={486 + thetaAbort * 192} y2={164} stroke={R.ink} strokeWidth={2} />

      <text x={486} y={196} fontFamily={MONO} fontSize={11} fill={R.signal}>
        Trips without help: {cell.cycles}
      </text>
      <text x={486} y={220} fontFamily={MONO} fontSize={11} fill={R.goal}>
        Turned back in time: {cell.abortsSaved}
      </text>
      <text x={486} y={244} fontFamily={MONO} fontSize={11} fill={cell.drops > 0 ? R.error : R.world}>
        Falls, a person must help: {cell.drops}
      </text>

      <rect
        x={486}
        y={278}
        width={192}
        height={56}
        rx={2}
        fill={cell.mode === "dropped" ? R.fillRed : cell.mode === "reset" ? R.fillAmber : R.fillBlue}
        stroke={cell.mode === "dropped" ? R.error : cell.mode === "reset" ? R.plan : R.signal}
      />
      <text x={582} y={302} textAnchor="middle" fontFamily={MONO} fontSize={11} fontWeight={700} fill={R.ink}>
        {cell.mode === "dropped" ? "The block has fallen." : cell.mode === "reset" ? "Bringing the block back" : "Moving the block to the goal"}
      </text>
      <text x={582} y={320} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.world}>
        {safetyOn ? "It turns back before the edge." : "Nothing protects the edge."}
      </text>

      <Readout
        x={44}
        y={34}
        rows={[
          { label: "now active", value: cell.mode === "reset" ? "way back" : cell.mode === "dropped" ? "stopped" : "way there", color: cell.mode === "dropped" ? R.error : R.signal },
          { label: "time without help", value: `${Math.round((cell.cycles / Math.max(1, cell.cycles + cell.drops * 3)) * 100)}%`, color: R.goal },
        ]}
      />
      <Legend
        x={468}
        y={26}
        items={[
          { color: R.signal, label: "way there" },
          { color: R.plan, label: "way back" },
        ]}
      />
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 10.4 · A small correction on top
// Compares Base Only (jams on >= 0.3 mm offset), Pure Scratch RL, and Residual RL.
// ---------------------------------------------------------------------------
type ResMode = "residual" | "base" | "scratch";

export function Rrl10_4() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [mode, setMode] = useState<ResMode>("residual");
  const [alpha, setAlpha] = useState(0.25);
  const [offsetMm, setOffsetMm] = useState(0.5);
  const [playing, toggle] = useReducer((p) => !p, true);
  const [phase, setPhase] = useState(0.62);

  useRafLoop(
    (dt) => setPhase((p) => (p + dt * 0.35) % 1),
    { playing: playing && inView && !reduced },
  );

  const t = reduced ? 0.8 : phase;

  const kin = useMemo(() => {
    const baseTargetX = 240; // nominal center
    const trueSlotX = 240 + offsetMm * 36; // 1 mm = 36 px visual magnification
    const baseErrPx = Math.abs(trueSlotX - baseTargetX);

    let pegX = baseTargetX;
    let pegY = lerp(128, 286, t);
    let forceN = 1.5;
    let meshed = false;

    if (mode === "base") {
      pegX = baseTargetX;
      if (baseErrPx > 4 && t > 0.56) {
        pegY = 236; // Jams against gear tooth chamfer!
        forceN = 14 + (t - 0.56) * 48; // Spikes past 25 N
      } else if (t > 0.72) {
        meshed = true;
      }
    } else if (mode === "scratch") {
      // Wanders wildly without base prior
      pegX = baseTargetX + Math.sin(t * 14) * 74;
      pegY = lerp(128, 224, t);
      forceN = 4 + Math.abs(Math.cos(t * 11)) * 6;
    } else {
      // Residual RL: bounded micro-correction scaled by alpha
      const maxCorrectPx = alpha * 165; // alpha=0.25 -> 41px (~1.1 mm) authority
      const correction = clamp(trueSlotX - baseTargetX, -maxCorrectPx, maxCorrectPx);
      const searchWiggle = t > 0.35 && t < 0.65 ? Math.sin((t - 0.35) * 28) * 6 * (1 - t) : 0;
      pegX = baseTargetX + correction * clamp((t - 0.2) * 3, 0, 1) + searchWiggle;
      const remErr = Math.abs(pegX - trueSlotX);
      if (remErr > 4 && t > 0.58) {
        pegY = 236;
        forceN = 12 + remErr * 0.9;
      } else {
        forceN = t > 0.55 ? 6.5 : 1.5;
        if (t > 0.72) meshed = true;
      }
    }

    const baseFrac = mode === "scratch" ? 0 : mode === "base" ? 1 : 1 / (1 + alpha);
    const resFrac = mode === "base" ? 0 : mode === "scratch" ? 1 : alpha / (1 + alpha);
    return { pegX, pegY, trueSlotX, forceN, meshed, baseFrac, resFrac };
  }, [mode, alpha, offsetMm, t]);

  return (
    <Stage
      innerRef={ref}
      title="Fig 10.4 · A small correction on top"
      ariaLabel="A gear moves into a gap, with a fixed controller, with a learned correction or learning from scratch"
      controls={
        <>
          <Tabs
            options={[
              { id: "residual", label: "Base and correction" },
              { id: "base", label: "Base only" },
              { id: "scratch", label: "From scratch" },
            ]}
            value={mode}
            onChange={(v) => setMode(v)}
          />
          <Transport playing={playing} onPlay={toggle} onReset={() => { setOffsetMm(0.5); setAlpha(0.25); }} />
          <Slider label="Shift of the part" min={-1.0} max={1.0} step={0.1} value={offsetMm} onChange={setOffsetMm} fmt={(v) => `${v >= 0 ? "+" : ""}${v.toFixed(1)} mm`} />
          <Slider label="Correction α" min={0} max={0.6} step={0.05} value={alpha} onChange={setAlpha} fmt={(v) => v.toFixed(2)} />
        </>
      }
    >
      {/* Left: Gear / Tooth-chamfer cross section */}
      <rect x={42} y={84} width={402} height={304} rx={2} fill={R.card} stroke={R.line} />
      <text x={58} y={380} fontFamily={MONO} fontSize={11} fill={R.world}>
        The part is shifted by {offsetMm.toFixed(1)} mm.
      </text>

      {/* Nominal center ghost line */}
      <line x1={240} y1={120} x2={240} y2={350} stroke={R.plan} strokeDasharray="4 4" />
      <text x={240} y={362} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.ink}>
        where the base aims
      </text>

      {/* Shifted socket fixture */}
      <rect x={kin.trueSlotX - 88} y={248} width={66} height={84} rx={2} fill="#e4e7ec" stroke={R.ink} strokeWidth={1.5} />
      <rect x={kin.trueSlotX + 22} y={248} width={66} height={84} rx={2} fill="#e4e7ec" stroke={R.ink} strokeWidth={1.5} />
      <rect x={kin.trueSlotX - 22} y={248} width={44} height={84} fill={R.fillGreen} fillOpacity={0.55} />

      {/* Descending gear tooth / peg */}
      <rect
        x={kin.pegX - 18}
        y={kin.pegY - 46}
        width={36}
        height={64}
        rx={2}
        fill={kin.forceN > 18 ? R.fillRed : kin.meshed ? R.fillGreen : R.fillBlue}
        stroke={kin.forceN > 18 ? R.error : kin.meshed ? R.goal : R.signal}
        strokeWidth={2.4}
      />
      <text x={kin.pegX} y={kin.pegY - 12} textAnchor="middle" fontFamily={MONO} fontSize={11} fontWeight={700} fill={R.ink}>
        GEAR
      </text>

      {/* Right panel: Action budget & contact force */}
      <rect x={462} y={84} width={232} height={304} rx={2} fill={R.card} stroke={R.line} />
      <text x={478} y={108} fontFamily={MONO} fontSize={11.5} fontWeight={700} fill={R.ink}>
        Share of the movement
      </text>

      {/* Stacked authority bar */}
      <rect x={478} y={124} width={200} height={22} rx={2} fill="#fff" stroke={R.line} />
      <rect x={478} y={124} width={kin.baseFrac * 200} height={22} rx={2} fill={R.plan} />
      <rect x={478 + kin.baseFrac * 200} y={124} width={kin.resFrac * 200} height={22} rx={2} fill={R.signal} />
      <text x={478} y={162} fontFamily={MONO} fontSize={11} fill={R.world}>
        {mode === "base" ? "base only, no correction" : `base ${Math.round(kin.baseFrac * 100)}%, correction ${Math.round(kin.resFrac * 100)}%`}
      </text>

      {/* Contact Force F_z bar */}
      <text x={478} y={200} fontFamily={MONO} fontSize={11} fontWeight={700} fill={R.ink}>
        Force
      </text>
      <rect x={478} y={210} width={200} height={18} rx={2} fill="#fff" stroke={R.line} />
      <rect
        x={478}
        y={210}
        width={clamp(kin.forceN / 35, 0.04, 1) * 200}
        height={18}
        rx={2}
        fill={kin.forceN > 18 ? R.error : R.goal}
      />
      <text x={478} y={244} fontFamily={MONO} fontSize={11} fill={kin.forceN > 18 ? R.error : R.goal}>
        {`${kin.forceN.toFixed(1)} N${kin.forceN > 18 ? ", too high" : ""}`}
      </text>

      <rect
        x={478}
        y={282}
        width={200}
        height={52}
        rx={2}
        fill={kin.meshed ? R.fillGreen : kin.forceN > 18 ? R.fillRed : R.fillAmber}
        stroke={kin.meshed ? R.goal : kin.forceN > 18 ? R.error : R.plan}
      />
      <text x={578} y={306} textAnchor="middle" fontFamily={MONO} fontSize={11} fontWeight={700} fill={R.ink}>
        {kin.meshed ? "The gear is in place." : kin.forceN > 18 ? "The gear is stuck." : "Moving down"}
      </text>
      <text x={578} y={322} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.world}>
        {mode === "residual" ? "small movements find the gap" : mode === "base" ? "it always aims at the same place" : "it knows nothing yet"}
      </text>

      <Readout
        x={44}
        y={34}
        rows={[
          { label: "method", value: mode === "residual" ? "base and correction" : mode === "base" ? "base only" : "from scratch", color: R.signal },
          { label: "force", value: `${kin.forceN.toFixed(1)} N`, color: kin.forceN > 18 ? R.error : R.goal },
        ]}
      />
      <Legend
        x={468}
        y={26}
        items={[
          { color: R.plan, label: "base" },
          { color: R.signal, label: "learned correction" },
        ]}
      />
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 10.5 · A cage and a force limit
// Drag RL target anywhere (outside cage or inside rigid wall); inspect x_safe,
// virtual spring wrench F_raw, and F_max (15 N) clamping in real time.
// ---------------------------------------------------------------------------
export function Rrl10_5() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [kp, setKp] = useState(500);
  const [fMax, setFMax] = useState(15);
  const [cmd, setCmd] = useState({ x: 378, y: 224 });
  const [dragging, setDragging] = useState(false);

  const cage = { x0: 96, x1: 356, y0: 118, y1: 348 };
  const wallX = 326; // rigid steel fixture wall inside right side of cage

  const [ee, setEe] = useState({ x: 320, y: 224, vx: 0, vy: 0 });

  // Spring-damper physical integration
  useRafLoop(
    (dt) => {
      setEe((cur) => {
        const safeX = clamp(cmd.x, cage.x0, cage.x1);
        const safeY = clamp(cmd.y, cage.y0, cage.y1);
        const scale = 0.002; // px -> meters (500 px = 1 m)
        const fxRaw = kp * (safeX - cur.x) * scale - 22 * cur.vx * scale;
        const fyRaw = kp * (safeY - cur.y) * scale - 22 * cur.vy * scale;
        const fMag = Math.hypot(fxRaw, fyRaw) || 1;
        const clampRatio = Math.min(1, fMax / fMag);
        const fx = fxRaw * clampRatio;
        const fy = fyRaw * clampRatio;

        // Rigid wall reaction force if x >= wallX
        const wallPen = Math.max(0, cur.x - wallX);
        const fWall = -wallPen * 4.5;

        const ax = (fx + fWall) * 180;
        const ay = fy * 180;
        const nvx = clamp((cur.vx + ax * dt) * 0.86, -400, 400);
        const nvy = clamp((cur.vy + ay * dt) * 0.86, -400, 400);
        const nx = clamp(cur.x + nvx * dt, 70, wallX + 6);
        const ny = clamp(cur.y + nvy * dt, 96, 370);
        return { x: nx, y: ny, vx: nvx, vy: nvy };
      });
    },
    { playing: inView && !reduced },
  );

  const xSafe = { x: clamp(cmd.x, cage.x0, cage.x1), y: clamp(cmd.y, cage.y0, cage.y1) };
  const scaleM = 0.002;
  const fRawVec = { x: kp * (xSafe.x - ee.x) * scaleM, y: kp * (xSafe.y - ee.y) * scaleM };
  const fRawMag = Math.hypot(fRawVec.x, fRawVec.y);
  const ratio = fRawMag > 1e-6 ? Math.min(1, fMax / fRawMag) : 1;
  const fClampedVec = { x: fRawVec.x * ratio, y: fRawVec.y * ratio };
  const fClampedMag = Math.hypot(fClampedVec.x, fClampedVec.y);
  const clipped = cmd.x !== xSafe.x || cmd.y !== xSafe.y;
  const clamped = fRawMag > fMax;

  return (
    <Stage
      innerRef={ref}
      title="Fig 10.5 · A cage and a force limit"
      ariaLabel="An arm follows a target, held inside an allowed area and with limited force at a steel wall"
      controls={
        <>
          <Btn onClick={() => setCmd({ x: 396, y: 224 })}>Aim into the wall</Btn>
          <Btn onClick={() => setCmd({ x: 225, y: 224 })}>Back to the middle</Btn>
          <Slider label="Stiffness Kp" min={150} max={1000} step={50} value={kp} onChange={setKp} />
          <Slider label="Force limit" min={5} max={30} step={1} value={fMax} onChange={setFMax} fmt={(v) => `${v} N`} />
        </>
      }
      svgProps={{
        onPointerDown: (e) => {
          const [px, py] = svgPoint(e);
          if (px >= 42 && px <= 454 && py >= 82 && py <= 388) {
            setDragging(true);
            setCmd({ x: clamp(px, 58, 434), y: clamp(py, 96, 372) });
            (e.currentTarget as SVGSVGElement).setPointerCapture(e.pointerId);
          }
        },
        onPointerMove: (e) => {
          if (!dragging) return;
          const [px, py] = svgPoint(e);
          setCmd({ x: clamp(px, 58, 434), y: clamp(py, 96, 372) });
        },
        onPointerUp: () => setDragging(false),
        onPointerLeave: () => setDragging(false),
      }}
    >
      {/* Workspace arena */}
      <rect x={42} y={84} width={412} height={304} rx={2} fill={R.card} stroke={R.line} />
      <text x={58} y={106} fontFamily={MONO} fontSize={11} fill={R.world}>
        Drag the red target to any place.
      </text>

      {/* Safe workspace box S */}
      <rect
        x={cage.x0}
        y={cage.y0}
        width={cage.x1 - cage.x0}
        height={cage.y1 - cage.y0}
        rx={2}
        fill={R.fillGreen}
        fillOpacity={0.22}
        stroke={R.goal}
        strokeWidth={2}
        strokeDasharray="6 4"
      />
      <text x={cage.x0 + 8} y={cage.y0 + 16} fontFamily={MONO} fontSize={11} fontWeight={700} fill={R.goal}>
        allowed area
      </text>

      {/* Rigid Steel Wall */}
      <rect x={wallX} y={128} width={24} height={212} fill="#cfd5de" stroke={R.ink} strokeWidth={1.8} />
      <text x={wallX + 12} y={296} textAnchor="middle" fontFamily={MONO} fontSize={11} fontWeight={700} fill={R.ink} transform={`rotate(-90 ${wallX + 12} 296)`}>
        steel wall
      </text>

      {/* Spring line between hand and x_safe */}
      <line x1={ee.x} y1={ee.y} x2={xSafe.x} y2={xSafe.y} stroke={R.signal} strokeWidth={2.5} strokeDasharray="4 3" />
      {clipped && <line x1={xSafe.x} y1={xSafe.y} x2={cmd.x} y2={cmd.y} stroke={R.error} strokeWidth={1.6} strokeDasharray="2 3" />}

      {/* Force vector arrows */}
      {fRawMag > 0.8 && svgArrow(ee.x, ee.y, ee.x + fRawVec.x * 2.2, ee.y + fRawVec.y * 2.2, R.error, 2, 7)}
      {fClampedMag > 0.8 && svgArrow(ee.x, ee.y, ee.x + fClampedVec.x * 2.2, ee.y + fClampedVec.y * 2.2, R.signal, 3.2, 9)}

      {/* Projected x_safe dot */}
      <circle cx={xSafe.x} cy={xSafe.y} r={7} fill={R.signal} stroke="#fff" strokeWidth={1.5} />
      {/* Draggable raw RL target */}
      <circle cx={cmd.x} cy={cmd.y} r={9} fill={R.error} stroke="#fff" strokeWidth={2} style={{ cursor: "grab" }} />
      <text x={cmd.x} y={cmd.y - 13} textAnchor="middle" fontFamily={MONO} fontSize={11} fontWeight={700} fill={R.error}>
                target
      </text>

      {/* Physical End-Effector */}
      <circle cx={ee.x} cy={ee.y} r={12} fill={R.ink} stroke="#fff" strokeWidth={2} />
      <text x={ee.x - 17} y={ee.y + 4} textAnchor="end" fontFamily={MONO} fontSize={11} fontWeight={700} fill={R.ink}>
                hand
      </text>

      {/* Right telemetry */}
      <rect x={470} y={84} width={224} height={304} rx={2} fill={R.card} stroke={R.line} />
      <text x={486} y={108} fontFamily={MONO} fontSize={11.5} fontWeight={700} fill={R.ink}>
        Force of the arm
      </text>

      {[
        { label: "without limit", val: fRawMag, max: 60, color: R.error, y: 136 },
        { label: "with limit", val: fClampedMag, max: 60, color: R.signal, y: 192 },
      ].map((b) => (
        <g key={b.label}>
          <text x={486} y={b.y} fontFamily={MONO} fontSize={11} fill={R.world}>
            {b.label}: {b.val.toFixed(1)} N
          </text>
          <rect x={486} y={b.y + 8} width={192} height={15} rx={2} fill="#fff" stroke={R.line} />
          <rect x={486} y={b.y + 8} width={clamp(b.val / b.max, 0.02, 1) * 192} height={15} rx={2} fill={b.color} />
        </g>
      ))}

      <text x={486} y={248} fontFamily={MONO} fontSize={11} fill={clipped ? R.plan : R.goal}>
        Target: {clipped ? "moved to the edge" : "inside the area"}
      </text>
      <text x={486} y={270} fontFamily={MONO} fontSize={11} fill={clamped ? R.error : R.goal}>
        Force: {clamped ? `limited to ${fMax} N` : "below the limit"}
      </text>

      <rect
        x={486}
        y={298}
        width={192}
        height={48}
        rx={2}
        fill={clamped || clipped ? R.fillAmber : R.fillGreen}
        stroke={clamped || clipped ? R.plan : R.goal}
      />
      <text x={582} y={320} textAnchor="middle" fontFamily={MONO} fontSize={11} fontWeight={700} fill={R.ink}>
        {clamped ? "The force is limited." : clipped ? "The target is moved." : "The arm follows softly."}
      </text>
      <text x={582} y={336} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.world}>
        checked 1,000 times per second
      </text>

      <Readout
        x={44}
        y={34}
        rows={[
          { label: "force", value: clamped ? `${fClampedMag.toFixed(1)} N, not ${fRawMag.toFixed(1)} N` : `${fClampedMag.toFixed(1)} N`, color: clamped ? R.error : R.signal },
          { label: "force limit", value: clamped ? "active" : "not needed", color: clamped ? R.plan : R.goal },
        ]}
      />
      <Legend
        x={476}
        y={26}
        items={[
          { color: R.error, label: "target, force without limit" },
          { color: R.signal, label: "allowed target, limited force" },
        ]}
      />
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 10.6 · Many robots, one helper
// Scales M ∈ [1, 16] cells streaming to GPU learner with 1 human operator.
// ---------------------------------------------------------------------------
export function Rrl10_6() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [numArms, setNumArms] = useState(8);
  const [pInt, setPInt] = useState(0.12);
  const [playing, toggle] = useReducer((p) => !p, true);
  const [tick, setTick] = useState(0);

  useRafLoop(
    (dt) => {
      if (dt > 0) setTick((t) => (t + 1) % 10000);
    },
    { playing: playing && inView && !reduced },
  );

  // Queueing model: T_ep = 10s, f_ctrl = 10 Hz, T_serv = 20s, 1 operator
  const qModel = useMemo(() => {
    const tEp = 10;
    const fCtrl = 10;
    const tServ = 20;
    const maxSustainable = tEp / (pInt * tServ);

    const curve = Array.from({ length: 16 }, (_, idx) => {
      const m = idx + 1;
      const rho = (m * pInt * tServ) / tEp;
      // Approximate closed machine-repairman active arm fraction
      const activeArms = rho < 1 ? m * (1 - 0.12 * rho) : maxSustainable * (1 - 0.08 * Math.exp(-(rho - 1)));
      const tput = clamp(activeArms, 0.5, m) * fCtrl;
      return { m, rho, tput };
    });

    const cur = curve[numArms - 1];
    // Deterministic live cell statuses for animation
    const cells = Array.from({ length: 16 }, (_, idx) => {
      if (idx >= numArms) return "off" as const;
      const rng = mulberry32(10600 + idx * 31 + Math.floor(tick / 18));
      const waitingProb = clamp((cur.rho - 0.35) * 0.45, 0.02, 0.72);
      const r = rng();
      if (r < pInt * 0.7) return "servicing" as const;
      if (r < pInt * 0.7 + waitingProb) return "queued" as const;
      return "running" as const;
    });

    return { curve, cur, maxSustainable, cells };
  }, [numArms, pInt, tick]);

  // Plot geometry (right)
  const px0 = 382;
  const px1 = 682;
  const py0 = 96;
  const py1 = 330;
  const xMap = (m: number) => lerp(px0, px1, (m - 1) / 15);
  const yMap = (tp: number) => lerp(py1, py0, clamp(tp / 160, 0, 1));

  return (
    <Stage
      innerRef={ref}
      title="Fig 10.6 · Many robots, one helper"
      ariaLabel="Sixteen robot arms that learn, wait or are helped, and the number of steps they collect per second"
      controls={
        <>
          <Transport playing={playing} onPlay={toggle} onReset={() => { setNumArms(8); setPInt(0.12); }} />
          <Slider label="Arms M" min={1} max={16} step={1} value={numArms} onChange={setNumArms} />
          <Slider label="Needs help" min={0.02} max={0.3} step={0.02} value={pInt} onChange={setPInt} fmt={(v) => `${Math.round(v * 100)}%`} />
        </>
      }
    >
      {/* Left: 4x4 physical cell grid */}
      <rect x={40} y={84} width={314} height={304} rx={2} fill={R.card} stroke={R.line} />
      <text x={56} y={106} fontFamily={MONO} fontSize={11} fontWeight={700} fill={R.ink}>
        {numArms} robot arms
      </text>

      {qModel.cells.map((st, idx) => {
        const col = idx % 4;
        const row = Math.floor(idx / 4);
        const cx = 56 + col * 72;
        const cy = 122 + row * 54;
        const fill =
          st === "off"
            ? "#fff"
            : st === "running"
              ? R.fillGreen
              : st === "servicing"
                ? R.fillAmber
                : R.fillRed;
        const stroke =
          st === "off" ? R.line : st === "running" ? R.goal : st === "servicing" ? R.plan : R.error;
        return (
          <g key={idx}>
            <rect x={cx} y={cy} width={62} height={44} rx={2} fill={fill} stroke={stroke} strokeWidth={1.6} />
            <text x={cx + 31} y={cy + 18} textAnchor="middle" fontFamily={MONO} fontSize={11} fontWeight={700} fill={st === "off" ? R.world : R.ink}>
              Arm {idx + 1}
            </text>
            <text x={cx + 31} y={cy + 34} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={st === "off" ? R.world : stroke}>
              {st === "off" ? "unused" : st === "running" ? "learning" : st === "servicing" ? "helped" : "waiting"}
            </text>
          </g>
        );
      })}

      <rect x={56} y={342} width={282} height={34} rx={2} fill="#fff" stroke={R.line} />
      <text x={197} y={363} textAnchor="middle" fontFamily={MONO} fontSize={11} fontWeight={700} fill={qModel.cur.rho > 1 ? R.error : R.goal}>
        Load {qModel.cur.rho.toFixed(2)}: {qModel.cur.rho > 1 ? "too much for one helper" : "one helper is enough"}
      </text>

      {/* Right: Fleet Throughput Scaling Curve */}
      <rect x={368} y={84} width={326} height={304} rx={2} fill={R.card} stroke={R.line} />
      <text x={384} y={106} fontFamily={MONO} fontSize={11} fontWeight={700} fill={R.ink}>
        Steps collected per second
      </text>

      {/* Linear ideal dashed line */}
      <line x1={xMap(1)} y1={yMap(10)} x2={xMap(16)} y2={yMap(160)} stroke={R.world} strokeDasharray="4 4" />
      <text x={xMap(11)} y={yMap(118)} textAnchor="end" fontFamily={MONO} fontSize={11} fill={R.world}>
        without waiting
      </text>

      {/* Effective throughput curve */}
      <path
        d={qModel.curve.map((p, i) => `${i === 0 ? "M" : "L"}${xMap(p.m).toFixed(1)},${yMap(p.tput).toFixed(1)}`).join(" ")}
        fill="none"
        stroke={qModel.cur.rho > 1 ? R.error : R.signal}
        strokeWidth={3.2}
      />

      {/* Current M marker */}
      <circle cx={xMap(numArms)} cy={yMap(qModel.cur.tput)} r={6.5} fill={qModel.cur.rho > 1 ? R.error : R.signal} stroke="#fff" strokeWidth={2} />

      <text x={(px0 + px1) / 2} y={352} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.world}>
        number of arms, 1 to 16
      </text>
      <text x={531} y={374} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.ink}>
        One helper can serve about {qModel.maxSustainable.toFixed(1)} arms.
      </text>

      <Readout
        x={42}
        y={34}
        rows={[
          { label: "steps per second", value: `${qModel.cur.tput.toFixed(0)}`, color: qModel.cur.rho > 1 ? R.error : R.signal },
          { label: "load of helper ρ", value: `${qModel.cur.rho.toFixed(2)}`, color: qModel.cur.rho > 1 ? R.error : R.goal },
        ]}
      />
      <Legend
        x={476}
        y={26}
        items={[
          { color: R.goal, label: "learning" },
          { color: R.error, label: "waiting for help" },
        ]}
      />
    </Stage>
  );
}
