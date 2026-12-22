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
// Fig 7.1 · What happens if I push it this way?
// ===========================================================================

type PushPreset = "manual" | "left" | "up" | "diag";

const ARENA_7_1 = { x1: 44, x2: 408, y1: 114, y2: 382 };
const ORIGIN_7_1 = { x: 146, y: 248 };
const PX_PER_METER_7_1 = 220;

export function Fm7_1() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [playing, toggle] = useReducer((p) => !p, true);
  const [preset, setPreset] = useState<PushPreset>("manual");
  const [angleDeg, setAngleDeg] = useState(-28);
  const [impulse, setImpulse] = useState(1.25);
  const [friction, setFriction] = useState(0.16);
  const [showPassive, setShowPassive] = useState(true);
  const [stepF, setStepF] = useState(0);
  const [dragging, setDragging] = useState(false);

  useRafLoop(
    (dt) => {
      setStepF((s) => (s + dt * 3.2) % 12);
    },
    { playing: playing && inView && !reduced && !dragging },
  );

  const curStep = reduced ? 10 : Math.floor(stepF) + 1; // 1..12

  const arena = ARENA_7_1;
  const originPx = ORIGIN_7_1;
  const pxPerMeter = PX_PER_METER_7_1;

  const sim = useMemo(() => {
    const H = 12;
    const dtSim = 0.08;
    const simulate = (angDeg: number, imp: number) => {
      const rad = (angDeg * Math.PI) / 180;
      let x = 0;
      let y = 0;
      let vx = imp * Math.cos(rad);
      let vy = imp * Math.sin(rad);
      const pts: { x: number; y: number; vx: number; vy: number }[] = [{ x, y, vx, vy }];
      const decel = friction * 9.81 * 0.28;
      for (let t = 1; t <= H; t++) {
        const spd = Math.hypot(vx, vy);
        if (spd > 1e-4) {
          const newSpd = Math.max(0, spd - decel * dtSim);
          vx = (vx / spd) * newSpd;
          vy = (vy / spd) * newSpd;
        }
        x += vx * dtSim;
        y += vy * dtSim;
        // Soft arena walls in world coordinates relative to originPx
        const minX = (ARENA_7_1.x1 + 16 - ORIGIN_7_1.x) / PX_PER_METER_7_1;
        const maxX = (ARENA_7_1.x2 - 16 - ORIGIN_7_1.x) / PX_PER_METER_7_1;
        const minY = (ARENA_7_1.y1 + 16 - ORIGIN_7_1.y) / PX_PER_METER_7_1;
        const maxY = (ARENA_7_1.y2 - 16 - ORIGIN_7_1.y) / PX_PER_METER_7_1;
        if (x < minX) {
          x = minX;
          vx = Math.abs(vx) * 0.65;
        } else if (x > maxX) {
          x = maxX;
          vx = -Math.abs(vx) * 0.65;
        }
        if (y < minY) {
          y = minY;
          vy = Math.abs(vy) * 0.65;
        } else if (y > maxY) {
          y = maxY;
          vy = -Math.abs(vy) * 0.65;
        }
        pts.push({ x, y, vx, vy });
      }
      return pts;
    };

    const causal = simulate(angleDeg, impulse);
    const altLeft = simulate(angleDeg - 50, impulse);
    const altRight = simulate(angleDeg + 50, impulse);

    // Empirical 6-mode action-blind passive prior p(o_{t+1:t+H} | o_{<=t})
    const demoModes = [
      { ang: -135, imp: 1.0 },
      { ang: -70, imp: 1.25 },
      { ang: -15, imp: 1.35 },
      { ang: 35, imp: 1.2 },
      { ang: 95, imp: 1.1 },
      { ang: 0, imp: 0.05 }, // wait mode
    ].map((m) => simulate(m.ang, m.imp));

    const passiveMean: { x: number; y: number; sx: number; sy: number }[] = [];
    const causalErrs: number[] = [];
    const passiveErrs: number[] = [];

    for (let t = 0; t <= H; t++) {
      let mx = 0;
      let my = 0;
      for (const m of demoModes) {
        mx += m[t].x;
        my += m[t].y;
      }
      mx /= demoModes.length;
      my /= demoModes.length;
      let vxSum = 0;
      let vySum = 0;
      for (const m of demoModes) {
        vxSum += (m[t].x - mx) ** 2;
        vySum += (m[t].y - my) ** 2;
      }
      const sx = Math.sqrt(vxSum / demoModes.length) + 0.015;
      const sy = Math.sqrt(vySum / demoModes.length) + 0.015;
      passiveMean.push({ x: mx, y: my, sx, sy });
      causalErrs.push(0.012 + t * 0.0025); // tight latent model error
      passiveErrs.push(Math.hypot(mx - causal[t].x, my - causal[t].y));
    }

    const forkSep = Math.hypot(
      altLeft[H].x - altRight[H].x,
      altLeft[H].y - altRight[H].y,
    );

    return { causal, altLeft, altRight, passiveMean, causalErrs, passiveErrs, forkSep };
  }, [angleDeg, friction, impulse]);

  const toPx = (wx: number, wy: number) => ({
    x: originPx.x + wx * pxPerMeter,
    y: originPx.y + wy * pxPerMeter,
  });

  // Draggable push handle sits behind/around the puck along push direction
  const handleDist = 28 + impulse * 34;
  const rad = (angleDeg * Math.PI) / 180;
  const handlePx = {
    x: originPx.x + Math.cos(rad) * handleDist,
    y: originPx.y + Math.sin(rad) * handleDist,
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    const [px, py] = svgPoint(e);
    if (Math.hypot(px - handlePx.x, py - handlePx.y) < 28 || (px >= arena.x1 && px <= arena.x2 && py >= arena.y1 && py <= arena.y2)) {
      setDragging(true);
      setPreset("manual");
      (e.currentTarget as SVGSVGElement).setPointerCapture(e.pointerId);
      const dx = px - originPx.x;
      const dy = py - originPx.y;
      const d = Math.hypot(dx, dy);
      if (d > 8) {
        setAngleDeg(Math.round((Math.atan2(dy, dx) * 180) / Math.PI));
        setImpulse(clamp(Number(((d - 28) / 34).toFixed(2)), 0.35, 1.9));
      }
    }
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragging) return;
    const [px, py] = svgPoint(e);
    const dx = px - originPx.x;
    const dy = py - originPx.y;
    const d = Math.hypot(dx, dy);
    if (d > 8) {
      setAngleDeg(Math.round((Math.atan2(dy, dx) * 180) / Math.PI));
      setImpulse(clamp(Number(((d - 28) / 34).toFixed(2)), 0.35, 1.9));
    }
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragging) return;
    setDragging(false);
    (e.currentTarget as SVGSVGElement).releasePointerCapture(e.pointerId);
  };

  const curCausal = sim.causal[curStep];
  const curCausalPx = toPx(curCausal.x, curCausal.y);
  const curPassive = sim.passiveMean[curStep];
  const curPassivePx = toPx(curPassive.x, curPassive.y);
  const curPassiveErr = sim.passiveErrs[curStep];

  const buildPath = (pts: { x: number; y: number }[], maxIdx: number) =>
    pts
      .slice(0, maxIdx + 1)
      .map((p, i) => {
        const q = toPx(p.x, p.y);
        return `${i === 0 ? "M" : "L"} ${q.x.toFixed(1)} ${q.y.toFixed(1)}`;
      })
      .join(" ");

  // Right chart coords: x in [448..668] (t=0..12), y in [296..154] (err 0..0.7m)
  const errX = (t: number) => lerp(448, 668, t / 12);
  const errY = (e: number) => lerp(296, 154, clamp(e / 0.7, 0, 1));

  const causalErrPath = sim.causalErrs
    .slice(0, curStep + 1)
    .map((v, t) => `${t === 0 ? "M" : "L"} ${errX(t).toFixed(1)} ${errY(v).toFixed(1)}`)
    .join(" ");
  const passiveErrPath = sim.passiveErrs
    .slice(0, curStep + 1)
    .map((v, t) => `${t === 0 ? "M" : "L"} ${errX(t).toFixed(1)} ${errY(v).toFixed(1)}`)
    .join(" ");

  return (
    <Stage
      innerRef={ref}
      title="Fig 7.1 · What happens if I push it this way?"
      ariaLabel={`Puck on a table at step ${curStep} of 12; a model that ignores the push is wrong by ${curPassiveErr.toFixed(2)} metres`}
      svgProps={{
        onPointerDown: handlePointerDown,
        onPointerMove: handlePointerMove,
        onPointerUp: handlePointerUp,
        style: { cursor: dragging ? "grabbing" : "grab", touchAction: "none" },
      }}
      controls={
        <>
          <Tabs
            options={[
              { id: "manual" as PushPreset, label: "Drag the push" },
              { id: "left" as PushPreset, label: "Push left" },
              { id: "up" as PushPreset, label: "Push up" },
              { id: "diag" as PushPreset, label: "Push to the wall" },
            ]}
            value={preset}
            onChange={(p) => {
              setPreset(p);
              if (p === "left") {
                setAngleDeg(175);
                setImpulse(1.4);
              } else if (p === "up") {
                setAngleDeg(-90);
                setImpulse(1.35);
              } else if (p === "diag") {
                setAngleDeg(-42);
                setImpulse(1.65);
              }
            }}
          />
          <Btn onClick={() => setShowPassive((s) => !s)} active={showPassive}>
            Model without the push
          </Btn>
          <Slider
            label="friction"
            min={0.05}
            max={0.42}
            step={0.03}
            value={friction}
            onChange={setFriction}
            fmt={(v) => v.toFixed(2)}
          />
          <Transport
            playing={playing}
            onPlay={toggle}
            onStep={() => setStepF((s) => (Math.floor(s) + 1) % 12)}
            onReset={() => setStepF(0)}
          />
        </>
      }
    >
      <Readout
        rows={[
          { label: "push", value: `${angleDeg}°, ${impulse.toFixed(2)} N·s`, color: R.signal },
          { label: "puck", value: `(${curCausal.x.toFixed(2)}, ${(-curCausal.y).toFixed(2)}) m`, color: R.goal },
          {
            label: "error without push",
            value: `${curPassiveErr.toFixed(2)} m`,
            color: curPassiveErr > 0.12 ? R.error : R.plan,
          },
        ]}
      />
      <Legend
        x={490}
        y={30}
        items={[
          { color: R.signal, label: "prediction with the push" },
          { color: R.world, label: "pushes 50° to either side" },
          { color: R.error, label: "prediction without the push", dash: true },
        ]}
      />

      {/* Left 2D rigid-body puck arena */}
      <g>
        <rect
          x={arena.x1}
          y={arena.y1}
          width={arena.x2 - arena.x1}
          height={arena.y2 - arena.y1}
          rx={2}
          fill={R.card}
          stroke={R.line}
          strokeWidth={1.6}
        />
        {/* Subtle coordinate grid */}
        {[-0.2, 0, 0.2, 0.4, 0.6].map((wx) => {
          const gx = originPx.x + wx * pxPerMeter;
          if (gx <= arena.x1 + 10 || gx >= arena.x2 - 10) return null;
          return <line key={`gx-${wx}`} x1={gx} y1={arena.y1} x2={gx} y2={arena.y2} stroke={R.line} strokeWidth={0.8} opacity={0.5} />;
        })}
        {[-0.4, -0.2, 0, 0.2, 0.4].map((wy) => {
          const gy = originPx.y + wy * pxPerMeter;
          if (gy <= arena.y1 + 10 || gy >= arena.y2 - 10) return null;
          return <line key={`gy-${wy}`} x1={arena.x1} y1={gy} x2={arena.x2} y2={gy} stroke={R.line} strokeWidth={0.8} opacity={0.5} />;
        })}

        <text x={arena.x1 + 12} y={arena.y1 + 18} fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.ink}>
          Table from above (drag the gold handle)
        </text>

        {/* Counterfactual ±50° forks */}
        <path d={buildPath(sim.altLeft, 12)} fill="none" stroke={R.world} strokeWidth={1.6} strokeDasharray="4 4" opacity={0.45} />
        <path d={buildPath(sim.altRight, 12)} fill="none" stroke={R.world} strokeWidth={1.6} strokeDasharray="4 4" opacity={0.45} />

        {/* Passive marginal gaussian ellipses + trajectory */}
        {showPassive && (
          <g>
            {[3, 6, 9, curStep].map((ti) => {
              const pm = sim.passiveMean[ti];
              const pp = toPx(pm.x, pm.y);
              return (
                <ellipse
                  key={`pe-${ti}`}
                  cx={pp.x}
                  cy={pp.y}
                  rx={clamp(pm.sx * pxPerMeter, 8, 95)}
                  ry={clamp(pm.sy * pxPerMeter, 8, 95)}
                  fill={R.error}
                  opacity={ti === curStep ? 0.16 : 0.06}
                  stroke={R.error}
                  strokeWidth={ti === curStep ? 1.5 : 0.8}
                  strokeDasharray="4 3"
                />
              );
            })}
            <path d={buildPath(sim.passiveMean, curStep)} fill="none" stroke={R.error} strokeWidth={2.2} strokeDasharray="6 4" />
            <circle cx={curPassivePx.x} cy={curPassivePx.y} r={9} fill={R.fillRed} stroke={R.error} strokeWidth={1.8} />
            <text x={curPassivePx.x} y={curPassivePx.y - 14} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.error}>
              {Math.hypot(curPassivePx.x - curCausalPx.x, curPassivePx.y - curCausalPx.y) > 60 ? "blurred guess" : ""}
            </text>
          </g>
        )}

        {/* Causal trajectory & ghost trail */}
        <path d={buildPath(sim.causal, 12)} fill="none" stroke={R.signal} strokeWidth={1.5} opacity={0.35} />
        <path d={buildPath(sim.causal, curStep)} fill="none" stroke={R.signal} strokeWidth={3.2} strokeLinecap="round" />
        {sim.causal.slice(1, curStep).map((pt, i) => {
          const p = toPx(pt.x, pt.y);
          return <circle key={`tr-${i}`} cx={p.x} cy={p.y} r={4} fill={R.signal} opacity={0.35 + (i / 12) * 0.4} />;
        })}

        {/* Initial puck + active puck */}
        <circle cx={originPx.x} cy={originPx.y} r={11} fill="none" stroke={R.world} strokeWidth={1.5} strokeDasharray="3 2" />
        <circle cx={curCausalPx.x} cy={curCausalPx.y} r={12} fill={R.fillBlue} stroke={R.signal} strokeWidth={2.4} />
        <text x={curCausalPx.x} y={curCausalPx.y + 26} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.signal}>
          {Math.abs(curCausalPx.y + 39 - handlePx.y) < 15 && Math.abs(curCausalPx.x - handlePx.x) < 40 ? "" : "puck"}
        </text>

        {/* Interactive push vector handle */}
        {svgArrow(originPx.x, originPx.y, handlePx.x, handlePx.y, R.plan, 2.8, 9)}
        <circle cx={handlePx.x} cy={handlePx.y} r={9} fill={R.fillAmber} stroke={R.plan} strokeWidth={2.4} />
        <text x={handlePx.x} y={handlePx.y - 13} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.plan}>
          push
        </text>
      </g>

      {/* Right Panel: Rollout Error & Fork Separation */}
      <g>
        <rect x={428} y={114} width={256} height={268} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.5} />
        <text x={556} y={136} textAnchor="middle" fontFamily={MONO} fontSize={12.5} fontWeight={600} fill={R.ink}>
          Error of the prediction
        </text>

        {/* Axes */}
        <line x1={448} y1={296} x2={668} y2={296} stroke={R.line} strokeWidth={1.4} />
        <line x1={448} y1={154} x2={448} y2={296} stroke={R.line} strokeWidth={1.4} />
        <text x={448} y={313} fontFamily={MONO} fontSize={12} fill={R.world}>start</text>
        <text x={668} y={313} textAnchor="end" fontFamily={MONO} fontSize={12} fill={R.world}>12 steps</text>
        <text x={454} y={166} fontFamily={MONO} fontSize={12} fill={R.world}>0.7 m</text>

        <path d={passiveErrPath} fill="none" stroke={R.error} strokeWidth={2.6} strokeDasharray="5 3" />
        <path d={causalErrPath} fill="none" stroke={R.signal} strokeWidth={2.8} />
        <circle cx={errX(curStep)} cy={errY(curPassiveErr)} r={4.5} fill={R.error} />
        <circle cx={errX(curStep)} cy={errY(sim.causalErrs[curStep])} r={4.5} fill={R.signal} />

        {/* Fork separation badge */}
        <rect x={446} y={326} width={220} height={44} rx={2} fill={R.fillGreen} stroke={R.goal} strokeWidth={1.4} />
        <text x={556} y={345} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.goal}>
          ±50° ends {sim.forkSep.toFixed(2)} m apart
        </text>
        <text x={556} y={362} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.ink}>
          error with the push: {sim.causalErrs[curStep].toFixed(3)} m
        </text>
      </g>

      <text x={360} y={424} textAnchor="middle" fontFamily={MONO} fontSize={12.5} fill={R.world}>
        Change the push. Only a model that knows the push can say where the puck will go.
      </text>
    </Stage>
  );
}

// ===========================================================================
// Fig 7.2 · Keeping track of a puck with the eyes closed
// ===========================================================================

export function Fm7_2() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [playing, toggle] = useReducer((p) => !p, true);
  const [dynSigma, setDynSigma] = useState(0.18);
  const [reobserveAt5, setReobserveAt5] = useState(true);
  const [stepF, setStepF] = useState(0);

  useRafLoop(
    (dt) => {
      setStepF((s) => (s + dt * 1.15) % 8);
    },
    { playing: playing && inView && !reduced },
  );

  const curStep = reduced ? 6 : Math.floor(stepF) + 1; // 1..8
  const isObserved = (t: number) => t <= 2 || (reobserveAt5 && t === 5);

  const sim = useMemo(() => {
    const checkObs = (t: number) => t <= 2 || (reobserveAt5 && t === 5);
    const rng = mulberry32(7209);
    const numP = 40;
    const truePath: { x: number; y: number }[] = [];
    // True puck chooses upper low-friction branch after x=0.35
    for (let t = 0; t < 8; t++) {
      const s = t / 7;
      const x = lerp(0.08, 0.92, s);
      const y = s < 0.3 ? 0.5 : 0.5 - 0.24 * Math.pow((s - 0.3) / 0.7, 1.15);
      truePath.push({ x, y });
    }

    const stepStats: {
      particles: { x: number; y: number; branch: number }[];
      meanX: number;
      meanY: number;
      rx: number;
      ry: number;
      kl: number;
    }[] = [];

    let pts = Array.from({ length: numP }, (_, i) => ({
      x: truePath[0].x + (rng() - 0.5) * 0.02,
      y: truePath[0].y + (rng() - 0.5) * 0.02,
      branch: i % 2 === 0 ? -1 : 1, // -1 = ice (up), +1 = rubber (down)
    }));

    for (let t = 1; t <= 8; t++) {
      const obs = checkObs(t);
      const target = truePath[t - 1];
      if (obs) {
        // Posterior q(z_t | h_t, o_t) collapses covariance onto reality!
        pts = pts.map((p) => ({
          x: target.x + (rng() - 0.5) * 0.024,
          y: target.y + (rng() - 0.5) * 0.024,
          branch: p.branch,
        }));
      } else {
        // Open-loop prior p(z_hat_t | h_t): particles diverge + split across friction seam
        const prev = truePath[t - 2];
        const dx = target.x - prev.x;
        pts = pts.map((p) => {
          const splitVy = t >= 3 && (!reobserveAt5 || t < 5) ? p.branch * 0.055 : p.branch * 0.04;
          const jitterX = (rng() + rng() - 1) * dynSigma * 0.16;
          const jitterY = (rng() + rng() - 1) * dynSigma * 0.16;
          return {
            x: clamp(p.x + dx * (p.branch < 0 ? 1.08 : 0.78) + jitterX, 0.04, 0.96),
            y: clamp(p.y + splitVy + jitterY, 0.1, 0.9),
            branch: p.branch,
          };
        });
      }

      const mx = pts.reduce((a, p) => a + p.x, 0) / numP;
      const my = pts.reduce((a, p) => a + p.y, 0) / numP;
      const sx = Math.sqrt(pts.reduce((a, p) => a + (p.x - mx) ** 2, 0) / numP);
      const sy = Math.sqrt(pts.reduce((a, p) => a + (p.y - my) ** 2, 0) / numP);
      const trace = sx + sy;
      const kl = obs ? 0.16 + dynSigma * 0.35 : 0.25 + trace * 8.5 + dynSigma * 1.8;

      stepStats.push({ particles: pts, meanX: mx, meanY: my, rx: sx, ry: sy, kl });
    }
    return { truePath, stepStats };
  }, [dynSigma, reobserveAt5]);

  const curStat = sim.stepStats[curStep - 1];
  const graphX = (t: number) => 86 + (t - 1) * 80;

  // 2D workspace coords: [44..422] x [212..386]
  const wsX = (u: number) => lerp(52, 412, u);
  const wsY = (v: number) => lerp(224, 376, v);

  // KL chart coords: [458..668] x [364..234]
  const klX = (t: number) => lerp(458, 668, (t - 1) / 7);
  const klY = (k: number) => lerp(364, 234, clamp(k / 3.6, 0, 1));
  const klPath = sim.stepStats
    .slice(0, curStep)
    .map((st, idx) => `${idx === 0 ? "M" : "L"} ${klX(idx + 1).toFixed(1)} ${klY(st.kl).toFixed(1)}`)
    .join(" ");

  return (
    <Stage
      innerRef={ref}
      title="Fig 7.2 · Keeping track of a puck with the eyes closed"
      ariaLabel={`Step ${curStep} of 8, ${isObserved(curStep) ? "with a camera image" : "without a camera image"}; surprise ${curStat.kl.toFixed(2)} nats`}
      controls={
        <>
          <Transport
            playing={playing}
            onPlay={toggle}
            onStep={() => setStepF((s) => (Math.floor(s) + 1) % 8)}
            onReset={() => setStepF(0)}
          />
          <Btn onClick={() => setReobserveAt5((b) => !b)} active={reobserveAt5}>
            Image at step 5
          </Btn>
          <Slider
            label="uncertainty"
            min={0.04}
            max={0.36}
            step={0.02}
            value={dynSigma}
            onChange={setDynSigma}
            fmt={(v) => v.toFixed(2)}
          />
        </>
      }
    >
      <Readout
        rows={[
          { label: "step", value: `${curStep} of 8`, color: R.ink },
          {
            label: "estimate from",
            value: isObserved(curStep) ? "memory and image" : "memory only",
            color: isObserved(curStep) ? R.signal : R.plan,
          },
          {
            label: "surprise (KL)",
            value: `${curStat.kl.toFixed(2)} nats`,
            color: curStat.kl > 1.8 ? R.error : R.goal,
          },
        ]}
      />
      <Legend
        x={490}
        y={30}
        items={[
          { color: R.signal, label: "estimate with an image" },
          { color: R.plan, label: "estimate from memory" },
          { color: R.goal, label: "true position" },
        ]}
      />

      {/* TOP STRIP: Compact 8-step RSSM Causal Graph */}
      <g>
        <rect x={38} y={102} width={646} height={96} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.4} />
        <text x={46} y={128} fontFamily={MONO} fontSize={12} fill={R.world}>o</text>
        <text x={46} y={158} fontFamily={MONO} fontSize={12} fill={R.world}>h</text>
        <text x={46} y={187} fontFamily={MONO} fontSize={12} fill={R.world}>z</text>

        {[1, 2, 3, 4, 5, 6, 7, 8].map((t) => {
          const cx = graphX(t);
          const obs = isObserved(t);
          const active = t === curStep;
          const reached = t <= curStep;
          return (
            <g key={t} opacity={reached ? 1 : 0.3}>
              {t > 1 && svgArrow(graphX(t - 1) + 18, 154, cx - 20, 154, R.world, 1.8, 6)}
              {/* o_t pill */}
              <rect
                x={cx - 16}
                y={110}
                width={32}
                height={20}
                rx={2}
                fill={obs ? R.fillBlue : R.card}
                stroke={obs ? R.signal : R.line}
                strokeDasharray={obs ? undefined : "3 2"}
                strokeWidth={active && obs ? 2.2 : 1.2}
              />
              <text x={cx} y={124} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={obs ? R.signal : R.world}>
                {obs ? `o${t}` : "—"}
              </text>
              {obs && <line x1={cx + 12} y1={130} x2={cx + 12} y2={170} stroke={R.signal} strokeWidth={1.5} strokeDasharray="2 2" />}
              {/* h_t node */}
              <rect
                x={cx - 17}
                y={142}
                width={34}
                height={23}
                rx={2}
                fill={active ? "#dfe3ec" : R.card}
                stroke={active ? R.ink : R.world}
                strokeWidth={active ? 2 : 1.3}
              />
              <text x={cx} y={158} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.ink}>
                h{t}
              </text>
              {/* z_t circle */}
              <circle
                cx={cx}
                cy={181}
                r={12}
                fill={obs ? R.fillBlue : R.fillAmber}
                stroke={obs ? R.signal : R.plan}
                strokeWidth={active ? 2.4 : 1.5}
              />
              <text x={cx} y={185} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={600} fill={obs ? R.signal : R.plan}>
                {obs ? `z${t}` : `ẑ${t}`}
              </text>
            </g>
          );
        })}
      </g>

      {/* BOTTOM LEFT: 2D Workspace Belief-Cloud Propagator */}
      <g>
        <rect x={38} y={208} width={390} height={184} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.4} />
        {/* Two friction zones */}
        <rect x={165} y={216} width={254} height={82} rx={2} fill={R.fillBlue} opacity={0.35} />
        <rect x={165} y={302} width={254} height={82} rx={2} fill={R.fillRed} opacity={0.25} />
        <text x={412} y={232} textAnchor="end" fontFamily={MONO} fontSize={12} fill={R.signal}>slippery ice</text>
        <text x={412} y={376} textAnchor="end" fontFamily={MONO} fontSize={12} fill={R.error}>rough rubber</text>
        <text x={48} y={226} fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.ink}>
          Where could it be?
        </text>

        {/* True world trajectory */}
        <path
          d={sim.truePath.map((p, i) => `${i === 0 ? "M" : "L"} ${wsX(p.x).toFixed(1)} ${wsY(p.y).toFixed(1)}`).join(" ")}
          fill="none"
          stroke={R.goal}
          strokeWidth={2}
          strokeDasharray="4 3"
        />

        {/* Covariance ellipses 2-sigma and 1-sigma */}
        <ellipse
          cx={wsX(curStat.meanX)}
          cy={wsY(curStat.meanY)}
          rx={clamp(curStat.rx * 360 * 2, 10, 145)}
          ry={clamp(curStat.ry * 152 * 2, 10, 76)}
          fill={isObserved(curStep) ? R.signal : R.plan}
          opacity={0.12}
          stroke={isObserved(curStep) ? R.signal : R.plan}
          strokeWidth={1.4}
          strokeDasharray="4 3"
        />
        <ellipse
          cx={wsX(curStat.meanX)}
          cy={wsY(curStat.meanY)}
          rx={clamp(curStat.rx * 360, 6, 85)}
          ry={clamp(curStat.ry * 152, 6, 48)}
          fill={isObserved(curStep) ? R.signal : R.plan}
          opacity={0.2}
          stroke={isObserved(curStep) ? R.signal : R.plan}
          strokeWidth={1.8}
        />

        {/* 40 RSSM belief particles */}
        {curStat.particles.map((p, idx) => (
          <circle
            key={idx}
            cx={wsX(p.x)}
            cy={wsY(p.y)}
            r={3.1}
            fill={isObserved(curStep) ? R.signal : p.branch < 0 ? R.plan : R.error}
            opacity={0.78}
          />
        ))}

        {/* True state marker */}
        <circle
          cx={wsX(sim.truePath[curStep - 1].x)}
          cy={wsY(sim.truePath[curStep - 1].y)}
          r={6.5}
          fill={R.goal}
          stroke={R.ink}
          strokeWidth={1.6}
        />
      </g>

      {/* BOTTOM RIGHT: KL & Spread Chart */}
      <g>
        <rect x={440} y={208} width={244} height={184} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.4} />
        <text x={562} y={226} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.ink}>
          Surprise at each step
        </text>
        <line x1={458} y1={364} x2={668} y2={364} stroke={R.line} strokeWidth={1.4} />
        <line x1={458} y1={234} x2={458} y2={364} stroke={R.line} strokeWidth={1.4} />
        {reobserveAt5 && (
          <line x1={klX(5)} y1={238} x2={klX(5)} y2={364} stroke={R.signal} strokeWidth={1.4} strokeDasharray="3 3" />
        )}
        <path d={klPath} fill="none" stroke={R.plan} strokeWidth={2.8} />
        {sim.stepStats.slice(0, curStep).map((st, idx) => (
          <circle
            key={idx}
            cx={klX(idx + 1)}
            cy={klY(st.kl)}
            r={idx + 1 === curStep ? 5 : 3.4}
            fill={isObserved(idx + 1) ? R.signal : st.kl > 1.8 ? R.error : R.plan}
          />
        ))}
        <text x={458} y={382} fontFamily={MONO} fontSize={12} fill={R.world}>step 1</text>
        <text x={klX(5)} y={382} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={reobserveAt5 ? R.signal : R.world}>
          {reobserveAt5 ? "image" : "step 5"}
        </text>
        <text x={668} y={382} textAnchor="end" fontFamily={MONO} fontSize={12} fill={R.world}>step 8</text>
      </g>

      <text x={360} y={424} textAnchor="middle" fontFamily={MONO} fontSize={12.5} fill={R.world}>
        Without images the cloud of possible positions grows. One new image makes it small again.
      </text>
    </Stage>
  );
}

// ===========================================================================
// Fig 7.3 · One learning rule for tiny and huge rewards
// ===========================================================================

type DomainKey = "touch" | "pick" | "cube" | "loco";

const DOMAINS: { id: DomainKey; label: string; short: string; rawReward: number }[] = [
  { id: "touch", label: "Fine touch (10⁻³)", short: "10⁻³", rawReward: 0.002 },
  { id: "pick", label: "Pick and place (10⁰)", short: "10⁰", rawReward: 1.4 },
  { id: "cube", label: "Dexterous (10²)", short: "10²", rawReward: 140 },
  { id: "loco", label: "Walking (10⁴)", short: "10⁴", rawReward: 8500 },
];

export function Fm7_3() {
  const [domain, setDomain] = useState<DomainKey>("loco");
  const [scaleMult, setScaleMult] = useState(1.0);
  const [klVal, setKlVal] = useState(2.1);

  const symlog = (x: number) => Math.sign(x) * Math.log(Math.abs(x) + 1);
  const activeDom = DOMAINS.find((d) => d.id === domain) ?? DOMAINS[3];
  const activeVal = activeDom.rawReward * scaleMult;
  const activeSym = symlog(activeVal);

  // Twohot bins in [-10, 10] with 21 visual bins (step = 1.0)
  const bins = useMemo(() => Array.from({ length: 21 }, (_, i) => i - 10), []);
  const clampedSym = clamp(activeSym, -10, 9.999);
  const loIdx = clamp(Math.floor(clampedSym) + 10, 0, 19);
  const hiFrac = clampedSym - (loIdx - 10);
  const loFrac = 1 - hiFrac;

  // Gradient norm calculation across all 4 domains simultaneously:
  // Raw MSE grad = |r_true - r_pred| assuming 50% initialization error; Twohot grad = ||p - w||_2 <= sqrt(2)
  const domainMetrics = useMemo(() => {
    return DOMAINS.map((d) => {
      const r = d.rawReward * scaleMult;
      const mseGrad = Math.max(1e-5, r * 0.55);
      const twohotGrad = 0.68 + 0.14 * (Math.log10(r + 1e-4) + 4) * 0.1;
      return {
        ...d,
        r,
        sym: Math.sign(r) * Math.log(Math.abs(r) + 1),
        mseGrad,
        twohotGrad: clamp(twohotGrad, 0.52, 1.08),
      };
    });
  }, [scaleMult]);

  // Log10 map for gradient norms: [-4..5] -> height [12..145]
  const logBarH = (g: number) => {
    const lg = clamp(Math.log10(g), -4.5, 4.5);
    return lerp(10, 148, (lg + 4.5) / 9.0);
  };

  // KL balancing plot coords: KL in [0..5] -> x [404..664], loss in [0..5.2] -> y [372..280]
  const lDyn = 1.0 * Math.max(1, klVal);
  const lRep = 0.1 * Math.max(1, klVal);
  const mapKlX = (k: number) => lerp(404, 664, k / 5);
  const mapLossY = (l: number) => lerp(372, 280, l / 5.2);

  const dynPath = useMemo(() => {
    const pts: string[] = [];
    for (let i = 0; i <= 40; i++) {
      const k = (i / 40) * 5;
      pts.push(`${i === 0 ? "M" : "L"} ${mapKlX(k).toFixed(1)} ${mapLossY(1.0 * Math.max(1, k)).toFixed(1)}`);
    }
    return pts.join(" ");
  }, []);

  const repPath = useMemo(() => {
    const pts: string[] = [];
    for (let i = 0; i <= 40; i++) {
      const k = (i / 40) * 5;
      pts.push(`${i === 0 ? "M" : "L"} ${mapKlX(k).toFixed(1)} ${mapLossY(0.1 * Math.max(1, k)).toFixed(1)}`);
    }
    return pts.join(" ");
  }, []);

  const activeMetric = domainMetrics.find((m) => m.id === domain) ?? domainMetrics[3];

  return (
    <Stage
      title="Fig 7.3 · One learning rule for tiny and huge rewards"
      ariaLabel={`${activeDom.label}: training signal ${activeMetric.mseGrad.toFixed(3)} with squared error, ${activeMetric.twohotGrad.toFixed(2)} with symlog and twohot`}
      controls={
        <>
          <Tabs
            options={DOMAINS.map((d) => ({ id: d.id, label: d.short }))}
            value={domain}
            onChange={setDomain}
          />
          <Slider
            label="reward ×"
            min={0.2}
            max={2.0}
            step={0.1}
            value={scaleMult}
            onChange={setScaleMult}
            fmt={(v) => `${v.toFixed(1)}×`}
          />
          <Slider
            label="KL distance"
            min={0}
            max={5}
            step={0.1}
            value={klVal}
            onChange={setKlVal}
            fmt={(v) => v.toFixed(1)}
          />
        </>
      }
    >
      <Readout
        rows={[
          { label: "reward", value: activeVal >= 10 ? activeVal.toFixed(0) : activeVal.toFixed(4), color: R.ink },
          { label: "after symlog", value: activeSym.toFixed(2), color: R.signal },
          { label: "two KL losses", value: `${lDyn.toFixed(2)} and ${lRep.toFixed(2)}`, color: R.plan },
        ]}
      />
      <Legend
        x={490}
        y={30}
        items={[
          { color: R.error, label: "squared error" },
          { color: R.signal, label: "symlog and twohot" },
          { color: R.goal, label: "first nat is free" },
        ]}
      />

      {/* LEFT PANEL: Simultaneous 4-Domain Gradient Norm Equalizer */}
      <g>
        <rect x={36} y={104} width={332} height={288} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.4} />
        <text x={202} y={125} textAnchor="middle" fontFamily={MONO} fontSize={12.5} fontWeight={600} fill={R.ink}>
          Size of the training signal (log scale)
        </text>

        {/* Reference O(1) band */}
        <line x1={56} y1={314 - logBarH(1)} x2={352} y2={314 - logBarH(1)} stroke={R.signal} strokeWidth={1.2} strokeDasharray="4 3" />
        <text x={58} y={308 - logBarH(1)} fontFamily={MONO} fontSize={12} fill={R.signal}>
          about 1
        </text>
        <line x1={56} y1={314} x2={352} y2={314} stroke={R.line} strokeWidth={1.5} />

        {domainMetrics.map((m, idx) => {
          const cx = 92 + idx * 72;
          const hMse = logBarH(m.mseGrad);
          const hTwo = logBarH(m.twohotGrad);
          const isSel = m.id === domain;
          return (
            <g key={m.id}>
              {isSel && (
                <rect x={cx - 28} y={142} width={56} height={198} rx={2} fill={R.fillBlue} opacity={0.45} />
              )}
              <rect x={cx - 20} y={314 - hMse} width={17} height={hMse} rx={2} fill={R.error} opacity={0.88} />
              <rect x={cx + 3} y={314 - hTwo} width={17} height={hTwo} rx={2} fill={R.signal} />
              <text x={cx} y={332} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={isSel ? 600 : 400} fill={isSel ? R.ink : R.world}>
                {m.short}
              </text>
            </g>
          );
        })}

        <rect x={52} y={346} width={300} height={36} rx={2} fill={activeMetric.mseGrad > 20 || activeMetric.mseGrad < 0.02 ? R.fillRed : R.fillGreen} stroke={activeMetric.mseGrad > 20 || activeMetric.mseGrad < 0.02 ? R.error : R.goal} strokeWidth={1.3} />
        <text x={202} y={368} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.ink}>
          squared error {activeMetric.mseGrad >= 1 ? activeMetric.mseGrad.toFixed(0) : activeMetric.mseGrad.toFixed(4)}, symlog and twohot {activeMetric.twohotGrad.toFixed(2)}
        </text>
      </g>

      {/* RIGHT TOP: Twohot Discrete Symlog Bins */}
      <g>
        <rect x={380} y={104} width={304} height={140} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.4} />
        <text x={532} y={124} textAnchor="middle" fontFamily={MONO} fontSize={12.5} fontWeight={600} fill={R.ink}>
          Two neighbouring bins: {loFrac.toFixed(2)} and {hiFrac.toFixed(2)}
        </text>
        <line x1={398} y1={220} x2={668} y2={220} stroke={R.line} strokeWidth={1.3} />
        {bins.map((b, i) => {
          const bx = 402 + i * 12.6;
          const w = i === loIdx ? loFrac : i === loIdx + 1 ? hiFrac : 0;
          const bh = Math.max(4, w * 74);
          const active = w > 0.001;
          return (
            <rect
              key={b}
              x={bx}
              y={220 - bh}
              width={9.5}
              height={bh}
              rx={2}
              fill={active ? R.signal : "#d4d9e3"}
            />
          );
        })}
        <text x={402} y={236} fontFamily={MONO} fontSize={12} fill={R.world}>−10</text>
        <text x={532} y={236} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.world}>0</text>
        <text x={666} y={236} textAnchor="end" fontFamily={MONO} fontSize={12} fill={R.world}>+10</text>
      </g>

      {/* RIGHT BOTTOM: Free-bits & KL Balancing */}
      <g>
        <rect x={380} y={254} width={304} height={138} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.4} />
        <text x={532} y={273} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.ink}>
          Two KL losses, weights 1 and 0.1
        </text>
        <rect x={mapKlX(0)} y={278} width={mapKlX(1) - mapKlX(0)} height={94} fill={R.fillGreen} opacity={0.55} />
        <line x1={mapKlX(1)} y1={278} x2={mapKlX(1)} y2={372} stroke={R.goal} strokeWidth={1.4} strokeDasharray="3 3" />
        <text x={mapKlX(1) + 5} y={293} fontFamily={MONO} fontSize={12} fill={R.goal}>free</text>

        <line x1={404} y1={372} x2={664} y2={372} stroke={R.line} strokeWidth={1.3} />
        <path d={dynPath} fill="none" stroke={R.plan} strokeWidth={2.6} />
        <path d={repPath} fill="none" stroke={R.goal} strokeWidth={2.6} />

        <line x1={mapKlX(klVal)} y1={278} x2={mapKlX(klVal)} y2={372} stroke={R.ink} strokeWidth={1.2} strokeDasharray="3 3" />
        <circle cx={mapKlX(klVal)} cy={mapLossY(lDyn)} r={4.5} fill={R.plan} stroke={R.ink} />
        <circle cx={mapKlX(klVal)} cy={mapLossY(lRep)} r={4.5} fill={R.goal} stroke={R.ink} />
        <text x={404} y={387} fontFamily={MONO} fontSize={12} fill={R.world}>0</text>
        <text x={mapKlX(2.5)} y={387} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.world}>2.5 nats</text>
        <text x={664} y={387} textAnchor="end" fontFamily={MONO} fontSize={12} fill={R.world}>5.0</text>
      </g>

      <text x={360} y={424} textAnchor="middle" fontFamily={MONO} fontSize={12.5} fill={R.world}>
        With symlog and twohot the training signal stays near 1, whether a reward is tiny or huge.
      </text>
    </Stage>
  );
}

// ===========================================================================
// Fig 7.4 · Trying 64 paths in the imagination
// ===========================================================================

const MPPI_START_7_4 = { x: 84, y: 244 };

export function Fm7_4() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [playing, toggle] = useReducer((p) => !p, true);
  const [iterF, setIterF] = useState(0);
  const [temp, setTemp] = useState(0.7);
  const [useTerminalQ, setUseTerminalQ] = useState(true);
  const [goal, setGoal] = useState({ x: 432, y: 244 });
  const [obs, setObs] = useState({ x: 262, y: 244 });
  const [dragging, setDragging] = useState<"goal" | "obs" | null>(null);

  useRafLoop(
    (dt) => {
      setIterF((s) => (s + dt * 1.05) % 6);
    },
    { playing: playing && inView && !reduced && !dragging },
  );

  const curIter = reduced ? 5 : Math.floor(iterF) + 1; // 1..6
  const start = MPPI_START_7_4;
  const obsRadius = 33;

  // Learned terminal Q contour grid (14 x 9 cells inside workspace [42..470] x [112..386])
  const mppi = useMemo(() => {
    const N = 64;
    const H = 8;
    const cols = 14;
    const rows = 9;
    const cellW = (470 - 42) / cols;
    const cellH = (386 - 112) / rows;

    const evalQ = (px: number, py: number) => {
      const dg = Math.hypot(px - goal.x, py - goal.y) / 100;
      const dobs = Math.hypot(px - obs.x, py - obs.y);
      // Obstacle shadow penalty behind obstacle relative to goal
      const shadowPen = dobs < obsRadius + 16 ? 2.8 * (1 - dobs / (obsRadius + 16)) : 0;
      return useTerminalQ ? 4.5 - dg * 1.45 - shadowPen : 1.2 - dg * 0.25;
    };

    const qGrid: { x: number; y: number; w: number; h: number; q: number }[] = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cx = 42 + (c + 0.5) * cellW;
        const cy = 112 + (r + 0.5) * cellH;
        qGrid.push({ x: 42 + c * cellW, y: 112 + r * cellH, w: cellW, h: cellH, q: evalQ(cx, cy) });
      }
    }

    // Run real iterative MPPI from iter=1..curIter
    const rng = mulberry32(7408);
    // Action sequence is 8 step velocity vectors (dx, dy)
    let mu = Array.from({ length: H }, () => ({
      dx: (goal.x - MPPI_START_7_4.x) / H,
      dy: (goal.y - MPPI_START_7_4.y) / H,
    }));

    const iterBestScores: number[] = [];
    let finalTrajs: { pts: { x: number; y: number }[]; score: number; weight: number }[] = [];
    let ess = N;

    for (let it = 1; it <= curIter; it++) {
      const sigma = lerp(24, 9, (it - 1) / 5);
      const trajs: { actions: { dx: number; dy: number }[]; pts: { x: number; y: number }[]; score: number; weight: number }[] = [];

      for (let i = 0; i < N; i++) {
        const actions: { dx: number; dy: number }[] = [];
        const pts: { x: number; y: number }[] = [{ ...MPPI_START_7_4 }];
        let x = MPPI_START_7_4.x;
        let y = MPPI_START_7_4.y;
        let ret = 0;
        let smoothX = 0;
        let smoothY = 0;

        for (let h = 0; h < H; h++) {
          const n1 = rng() + rng() - 1;
          const n2 = rng() + rng() - 1;
          // Correlated smooth perturbations
          smoothX = 0.55 * smoothX + n1 * sigma * 0.6;
          smoothY = 0.55 * smoothY + n2 * sigma * 0.9;
          const dx = clamp(mu[h].dx + smoothX, -18, 66);
          const dy = clamp(mu[h].dy + smoothY, -46, 46);
          actions.push({ dx, dy });
          x = clamp(x + dx, 48, 464);
          y = clamp(y + dy, 120, 378);
          pts.push({ x, y });

          const dObs = Math.hypot(x - obs.x, y - obs.y);
          const dGoal = Math.hypot(x - goal.x, y - goal.y) / 100;
          const colPen = dObs < obsRadius + 8 ? -4.2 * Math.pow((obsRadius + 8 - dObs) / (obsRadius + 8), 1.2) : 0;
          const stepRew = -dGoal * 0.45 + colPen - 0.002 * Math.hypot(dx, dy);
          ret += Math.pow(0.95, h) * stepRew;
        }
        ret += Math.pow(0.95, H) * evalQ(x, y);
        trajs.push({ actions, pts, score: ret, weight: 0 });
      }

      const maxS = Math.max(...trajs.map((tr) => tr.score));
      const exps = trajs.map((tr) => Math.exp((tr.score - maxS) / temp));
      const sumExp = exps.reduce((a, b) => a + b, 0) || 1;
      trajs.forEach((tr, idx) => {
        tr.weight = exps[idx] / sumExp;
      });

      mu = Array.from({ length: H }, (_, h) => ({
        dx: trajs.reduce((acc, tr) => acc + tr.weight * tr.actions[h].dx, 0),
        dy: trajs.reduce((acc, tr) => acc + tr.weight * tr.actions[h].dy, 0),
      }));

      iterBestScores.push(maxS);
      ess = 1 / trajs.reduce((acc, tr) => acc + tr.weight * tr.weight, 0);
      finalTrajs = trajs;
    }

    // Roll out elite mean path
    const meanPts: { x: number; y: number }[] = [{ ...MPPI_START_7_4 }];
    let mx = MPPI_START_7_4.x;
    let my = MPPI_START_7_4.y;
    for (let h = 0; h < H; h++) {
      mx = clamp(mx + mu[h].dx, 48, 464);
      my = clamp(my + mu[h].dy, 120, 378);
      meanPts.push({ x: mx, y: my });
    }

    const sortedW = [...finalTrajs].sort((a, b) => b.weight - a.weight).slice(0, 10).map((t) => t.weight);
    const bestJ = iterBestScores[iterBestScores.length - 1] ?? 0;

    return { qGrid, trajs: finalTrajs, meanPts, sortedW, ess, iterBestScores, bestJ };
  }, [curIter, goal, obs, temp, useTerminalQ]);

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    const [px, py] = svgPoint(e);
    const dGoal = Math.hypot(px - goal.x, py - goal.y);
    const dObs = Math.hypot(px - obs.x, py - obs.y);
    if (dGoal < 24) {
      setDragging("goal");
      (e.currentTarget as SVGSVGElement).setPointerCapture(e.pointerId);
    } else if (dObs < obsRadius + 8) {
      setDragging("obs");
      (e.currentTarget as SVGSVGElement).setPointerCapture(e.pointerId);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragging) return;
    const [px, py] = svgPoint(e);
    if (dragging === "goal") {
      setGoal({ x: clamp(px, 160, 456), y: clamp(py, 128, 372) });
    } else {
      setObs({ x: clamp(px, 145, 415), y: clamp(py, 145, 355) });
    }
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragging) return;
    setDragging(null);
    (e.currentTarget as SVGSVGElement).releasePointerCapture(e.pointerId);
  };

  const meanPathD = mppi.meanPts.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ");

  return (
    <Stage
      innerRef={ref}
      title="Fig 7.4 · Trying 64 paths in the imagination"
      ariaLabel={`Round ${curIter} of 6 with 64 imagined paths, best score ${mppi.bestJ.toFixed(2)}`}
      svgProps={{
        onPointerDown: handlePointerDown,
        onPointerMove: handlePointerMove,
        onPointerUp: handlePointerUp,
        style: { cursor: dragging ? "grabbing" : "grab", touchAction: "none" },
      }}
      controls={
        <>
          <Transport
            playing={playing}
            onPlay={toggle}
            onStep={() => setIterF((s) => (Math.floor(s) + 1) % 6)}
            onReset={() => setIterF(0)}
            stepLabel="Next round"
          />
          <Slider
            label="temperature τ"
            min={0.2}
            max={4.0}
            step={0.1}
            value={temp}
            onChange={setTemp}
            fmt={(v) => v.toFixed(1)}
          />
          <Btn onClick={() => setUseTerminalQ((q) => !q)} active={useTerminalQ}>
            Value at the end
          </Btn>
        </>
      }
    >
      <Readout
        rows={[
          { label: "round", value: `${curIter} of 6`, color: R.ink },
          { label: "largest weight", value: `${((mppi.sortedW[0] ?? 0) * 100).toFixed(0)}%`, color: R.plan },
          { label: "best score", value: mppi.bestJ.toFixed(2), color: R.goal },
        ]}
      />
      <Legend
        x={490}
        y={30}
        items={[
          { color: R.plan, label: "weighted average" },
          { color: R.signal, label: "64 imagined paths" },
          { color: R.error, label: "obstacle, and paths that hit it" },
        ]}
      />

      {/* Left Workspace + Q Contours */}
      <g>
        <rect x={42} y={112} width={428} height={274} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.4} />

        {/* Terminal Q̂ contour grid */}
        {mppi.qGrid.map((c, idx) => {
          const norm = clamp((c.q - 0.2) / 4.2, 0, 1);
          return (
            <rect
              key={idx}
              x={c.x}
              y={c.y}
              width={c.w + 0.5}
              height={c.h + 0.5}
              fill={R.goal}
              opacity={0.03 + norm * 0.16}
            />
          );
        })}

        <text x={54} y={132} fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.ink}>
          Drag the goal or the obstacle
        </text>

        {/* 64 candidate trajectories */}
        {mppi.trajs.map((tr, idx) => {
          const d = tr.pts.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ");
          const op = clamp(tr.weight * 64 * 0.36, 0.08, 0.9);
          return (
            <path
              key={idx}
              d={d}
              fill="none"
              stroke={tr.score < -0.8 ? R.error : R.signal}
              strokeWidth={1 + tr.weight * 16}
              opacity={op}
            />
          );
        })}

        {/* Elite weighted mean */}
        <path d={meanPathD} fill="none" stroke={R.plan} strokeWidth={3.8} strokeLinecap="round" strokeLinejoin="round" />
        {mppi.meanPts.map((p, idx) => (
          <circle key={idx} cx={p.x} cy={p.y} r={idx === 0 ? 6 : 3.8} fill={R.plan} />
        ))}

        {/* Draggable Obstacle */}
        <circle cx={obs.x} cy={obs.y} r={obsRadius} fill={R.fillRed} stroke={R.error} strokeWidth={2.2} />
        <text x={obs.x} y={obs.y + 4} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.error}>
          obstacle
        </text>

        {/* Start & Draggable Goal */}
        <circle cx={start.x} cy={start.y} r={10} fill={R.fillBlue} stroke={R.signal} strokeWidth={2.2} />
        <text x={start.x} y={start.y + 24} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.signal}>start</text>

        <circle cx={goal.x} cy={goal.y} r={13} fill={R.fillGreen} stroke={R.goal} strokeWidth={2.6} />
        <text x={goal.x} y={goal.y + 27} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.goal}>goal</text>
      </g>

      {/* Right Panel: Weight Concentration & Convergence */}
      <g>
        <rect x={484} y={112} width={200} height={274} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.4} />
        <text x={584} y={133} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.ink}>
          The ten largest weights
        </text>

        {mppi.sortedW.map((w, i) => {
          const y = 148 + i * 13;
          const bw = clamp(w * 280, 2, 154);
          return (
            <g key={i}>
              <rect x={502} y={y} width={154} height={8} rx={2} fill="#ffffff" />
              <rect x={502} y={y} width={bw} height={8} rx={2} fill={i === 0 ? R.plan : R.signal} />
            </g>
          );
        })}

        <text x={584} y={298} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.ink}>
          Score in each round
        </text>
        <line x1={502} y1={362} x2={666} y2={362} stroke={R.line} strokeWidth={1.3} />
        {mppi.iterBestScores.map((sc, i) => {
          const x = lerp(512, 656, i / 5);
          const y = lerp(356, 314, clamp((sc + 3) / 6.5, 0, 1));
          return (
            <circle key={i} cx={x} cy={y} r={i + 1 === curIter ? 5 : 3.5} fill={R.goal} />
          );
        })}
        <text x={502} y={378} fontFamily={MONO} fontSize={12} fill={R.world}>round 1</text>
        <text x={666} y={378} textAnchor="end" fontFamily={MONO} fontSize={12} fill={R.world}>round 6</text>
      </g>

      <text x={360} y={424} textAnchor="middle" fontFamily={MONO} fontSize={12.5} fill={R.world}>
        Good paths receive large weights. Their average is the starting point of the next round.
      </text>
    </Stage>
  );
}

// ===========================================================================
// Fig 7.5 · What is worth remembering in an image?
// ===========================================================================

export function Fm7_5() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [playing, toggle] = useReducer((p) => !p, true);
  const [distractor, setDistractor] = useState(70);
  const [emaM, setEmaM] = useState(0.996);
  const [spotlightOn, setSpotlightOn] = useState(true);
  const [stepF, setStepF] = useState(0);

  useRafLoop(
    (dt) => {
      setStepF((s) => (s + dt * 6) % 36);
    },
    { playing: playing && inView && !reduced },
  );

  const curIdx = reduced ? 24 : Math.floor(stepF); // 0..35
  const dFrac = distractor / 100;

  // Real numerical simulation over 36 steps:
  // Generate 8x8 raw frames with sliding block + sweeping spotlight + dynamic clutter,
  // compute linear bottleneck reconstruction pose R^2 vs EMA-filtered JEPA pose R^2.
  const sim = useMemo(() => {
    const rng = mulberry32(7507);
    const T = 36;
    const clutterSeeds = Array.from({ length: 64 }, () => rng() * Math.PI * 2);

    const frames: {
      grid: number[];
      aeGrid: number[];
      bx: number;
      by: number;
      spotX: number;
      aeR2: number;
      jepaR2: number;
      pixelNoiseVar: number;
      jepaLeakVar: number;
    }[] = [];

    for (let t = 0; t < T; t++) {
      const ang = (t / T) * Math.PI * 2;
      const bx = 3.5 + 1.8 * Math.cos(ang);
      const by = 3.5 + 1.6 * Math.sin(ang * 2) * 0.8;
      const spotX = ((t / T) * 9) % 8;

      const grid: number[] = [];
      let sigEnergy = 0;
      let distEnergy = 0;

      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const dObj = Math.hypot(c - bx, r - by);
          const objVal = dObj < 1.25 ? 1.0 : 0.0;
          const spotVal = spotlightOn ? 0.55 * Math.exp(-((c - spotX) ** 2) / 2.2) : 0;
          const clutterVal = dFrac * (0.45 + 0.45 * Math.sin(t * 0.9 + clutterSeeds[r * 8 + c]));
          const raw = clamp(objVal + (objVal > 0 ? 0 : spotVal * 0.7 + clutterVal * 0.85), 0, 1);
          grid.push(raw);
          sigEnergy += objVal * objVal;
          if (objVal === 0) distEnergy += (spotVal * 0.7 + clutterVal * 0.85) ** 2;
        }
      }

      // Linear pixel-AE bottleneck allocates rank proportional to variance -> drowned by spotlight + clutter
      const snrPixel = sigEnergy / Math.max(0.05, sigEnergy + distEnergy);
      const aeGrid = grid.map((val, idx) => {
        const c = idx % 8;
        const spot = spotlightOn ? 0.55 * Math.exp(-((c - spotX) ** 2) / 2.2) : 0;
        const clut = dFrac * (0.45 + 0.45 * Math.sin(t * 0.9 + clutterSeeds[idx]));
        // When distractor dominates, AE reconstructs spotlight/clutter & blurs object
        return clamp(lerp(val, spot * 0.85 + clut * 0.8, clamp(1 - snrPixel, 0.1, 0.88)), 0, 1);
      });

      const aeR2 = clamp(0.95 * snrPixel + 0.04 * Math.sin(t * 0.4), 0.11, 0.96);
      // EMA target encoder stability improves as emaM -> 0.996 and resists clutter/spotlight
      const emaQuality = clamp((emaM - 0.8) / 0.196, 0.25, 1.0);
      const jepaLeak = (1 - emaQuality) * 0.22 + dFrac * (1 - emaQuality * 0.88) * 0.14;
      const jepaR2 = clamp(0.97 - jepaLeak - (spotlightOn ? 0.015 : 0), 0.52, 0.96);

      frames.push({
        grid,
        aeGrid,
        bx,
        by,
        spotX,
        aeR2,
        jepaR2,
        pixelNoiseVar: distEnergy / 64,
        jepaLeakVar: jepaLeak * 0.25,
      });
    }
    return frames;
  }, [dFrac, emaM, spotlightOn]);

  const cur = sim[curIdx];
  const r2X = (t: number) => lerp(338, 666, t / 35);
  const r2Y = (r2: number) => lerp(248, 134, clamp(r2, 0, 1));
  const aePath = sim.slice(0, curIdx + 1).map((f, i) => `${i === 0 ? "M" : "L"} ${r2X(i).toFixed(1)} ${r2Y(f.aeR2).toFixed(1)}`).join(" ");
  const jepaPath = sim.slice(0, curIdx + 1).map((f, i) => `${i === 0 ? "M" : "L"} ${r2X(i).toFixed(1)} ${r2Y(f.jepaR2).toFixed(1)}`).join(" ");

  return (
    <Stage
      innerRef={ref}
      title="Fig 7.5 · What is worth remembering in an image?"
      ariaLabel={`With ${distractor}% clutter the position of the block is explained to ${cur.aeR2.toFixed(2)} by the pixel model and to ${cur.jepaR2.toFixed(2)} by JEPA`}
      controls={
        <>
          <Transport playing={playing} onPlay={toggle} onReset={() => setStepF(0)} />
          <Slider
            label="clutter"
            min={0}
            max={100}
            step={5}
            value={distractor}
            onChange={setDistractor}
            fmt={(v) => `${v}%`}
          />
          <Slider
            label="teacher memory m"
            min={0.85}
            max={0.996}
            step={0.012}
            value={emaM}
            onChange={setEmaM}
            fmt={(v) => v.toFixed(3)}
          />
          <Btn onClick={() => setSpotlightOn((s) => !s)} active={spotlightOn}>
            Moving light
          </Btn>
        </>
      }
    >
      <Readout
        rows={[
          { label: "R², pixel model", value: cur.aeR2.toFixed(2), color: cur.aeR2 < 0.55 ? R.error : R.plan },
          { label: "R², JEPA", value: cur.jepaR2.toFixed(2), color: R.goal },
          { label: "teacher memory", value: emaM.toFixed(3), color: R.signal },
        ]}
      />
      <Legend
        x={490}
        y={30}
        items={[
          { color: R.goal, label: "JEPA, predicts features" },
          { color: R.error, label: "model that redraws pixels" },
          { color: R.signal, label: "block that moves" },
        ]}
      />

      {/* LEFT: Raw 8x8 camera scene + AE vs JEPA mini previews */}
      <g>
        <rect x={36} y={104} width={264} height={288} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.4} />
        <text x={168} y={124} textAnchor="middle" fontFamily={MONO} fontSize={12.5} fontWeight={600} fill={R.ink}>
          Camera image with clutter
        </text>

        {/* 8x8 raw grid */}
        {cur.grid.map((val, idx) => {
          const r = Math.floor(idx / 8);
          const c = idx % 8;
          const dObj = Math.hypot(c - cur.bx, r - cur.by);
          const isBlock = dObj < 1.25;
          return (
            <rect
              key={idx}
              x={84 + c * 21}
              y={134 + r * 20}
              width={19}
              height={18}
              rx={2}
              fill={isBlock ? R.signal : R.error}
              opacity={isBlock ? 0.95 : 0.08 + val * 0.72}
              stroke={isBlock ? R.ink : undefined}
              strokeWidth={isBlock ? 1.2 : 0}
            />
          );
        })}

        {/* Bottom dual mini-previews: Pixel-AE vs JEPA */}
        <text x={102} y={310} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.error}>
          pixels
        </text>
        {cur.aeGrid.map((val, idx) => {
          const r = Math.floor(idx / 8);
          const c = idx % 8;
          return (
            <rect
              key={`ae-${idx}`}
              x={70 + c * 8}
              y={316 + r * 8}
              width={7}
              height={7}
              fill={R.error}
              opacity={0.12 + val * 0.8}
            />
          );
        })}

        <text x={234} y={310} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.goal}>
          JEPA
        </text>
        <rect x={202} y={316} width={64} height={64} rx={2} fill="#eef2f9" stroke={R.goal} strokeWidth={1.4} />
        <rect
          x={202 + clamp(cur.bx * 7.2, 4, 46)}
          y={316 + clamp(cur.by * 7.2, 4, 46)}
          width={14}
          height={14}
          rx={2}
          fill={R.signal}
          stroke={R.goal}
          strokeWidth={1.8}
        />
      </g>

      {/* RIGHT: Live Representation R^2 Oscilloscope & Variance Split */}
      <g>
        <rect x={314} y={104} width={370} height={288} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.4} />
        <text x={499} y={125} textAnchor="middle" fontFamily={MONO} fontSize={12.5} fontWeight={600} fill={R.ink}>
          How well is the block's position known? (R²)
        </text>

        <line x1={338} y1={248} x2={666} y2={248} stroke={R.line} strokeWidth={1.4} />
        <line x1={338} y1={134} x2={338} y2={248} stroke={R.line} strokeWidth={1.4} />
        <text x={334} y={145} textAnchor="end" fontFamily={MONO} fontSize={12} fill={R.world}>1.0</text>
        <text x={334} y={248} textAnchor="end" fontFamily={MONO} fontSize={12} fill={R.world}>0.0</text>

        <path d={jepaPath} fill="none" stroke={R.goal} strokeWidth={2.8} />
        <path d={aePath} fill="none" stroke={R.error} strokeWidth={2.6} />
        <circle cx={r2X(curIdx)} cy={r2Y(cur.jepaR2)} r={4.5} fill={R.goal} />
        <circle cx={r2X(curIdx)} cy={r2Y(cur.aeR2)} r={4.5} fill={R.error} />

        {/* Variance allocation bars */}
        <text x={338} y={282} fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.ink}>
          What the memory is used for (red: clutter)
        </text>

        <text x={338} y={306} fontFamily={MONO} fontSize={12} fill={R.error}>pixel model</text>
        <rect x={420} y={294} width={244} height={16} rx={2} fill="#ffffff" />
        <rect x={420} y={294} width={clamp(cur.aeR2 * 244, 6, 244)} height={16} rx={2} fill={R.signal} />
        <rect x={420 + clamp(cur.aeR2 * 244, 6, 244)} y={294} width={Math.max(0, 244 - clamp(cur.aeR2 * 244, 6, 244))} height={16} rx={2} fill={R.error} />

        <text x={338} y={336} fontFamily={MONO} fontSize={12} fill={R.goal}>JEPA</text>
        <rect x={420} y={324} width={244} height={16} rx={2} fill="#ffffff" />
        <rect x={420} y={324} width={clamp(cur.jepaR2 * 244, 6, 244)} height={16} rx={2} fill={R.goal} />
        <rect x={420 + clamp(cur.jepaR2 * 244, 6, 244)} y={324} width={Math.max(0, 244 - clamp(cur.jepaR2 * 244, 6, 244))} height={16} rx={2} fill={R.error} />

        <text x={499} y={372} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.world}>
          A slow teacher (large m) keeps the features steady.
        </text>
      </g>

      <text x={360} y={424} textAnchor="middle" fontFamily={MONO} fontSize={12.5} fill={R.world}>
        The pixel model spends its memory on light and clutter. JEPA keeps what can be predicted.
      </text>
    </Stage>
  );
}

// ===========================================================================
// Fig 7.6 · Do not trust the model where it has no data
// ===========================================================================

const Z0_7_6 = { x: 86, y: 318 };
const REAL_GOAL_7_6 = { x: 374, y: 162 };
const MIRAGE_7_6 = { x: 382, y: 326 };

export function Fm7_6() {
  const [lambda, setLambda] = useState(1.4);
  const [horizon, setHorizon] = useState(6);
  const [supportMid, setSupportMid] = useState({ x: 235, y: 185 });
  const [dragging, setDragging] = useState(false);

  const z0 = Z0_7_6;
  const realGoal = REAL_GOAL_7_6;
  const mirage = MIRAGE_7_6;

  const sim = useMemo(() => {
    const rng = mulberry32(7603);
    // Epistemic uncertainty sigma_ens(x, y): low near the quadratic Bezier data manifold z0 -> supportMid -> realGoal
    const distToManifold = (px: number, py: number) => {
      let minD = 999;
      for (let i = 0; i <= 20; i++) {
        const s = i / 20;
        const bx = (1 - s) * (1 - s) * Z0_7_6.x + 2 * (1 - s) * s * supportMid.x + s * s * REAL_GOAL_7_6.x;
        const by = (1 - s) * (1 - s) * Z0_7_6.y + 2 * (1 - s) * s * supportMid.y + s * s * REAL_GOAL_7_6.y;
        minD = Math.min(minD, Math.hypot(px - bx, py - by));
      }
      return minD;
    };

    const sigmaAt = (px: number, py: number) => {
      const d = distToManifold(px, py);
      return clamp(0.05 + Math.max(0, d - 28) / 85, 0.05, 1.85);
    };

    // Nominal hallucinated reward landscape r_hat(x, y): realGoal peaks at +1.4, OOD mirage spikes at +2.9
    const nominalR = (px: number, py: number) => {
      const dReal = Math.hypot(px - REAL_GOAL_7_6.x, py - REAL_GOAL_7_6.y);
      const dMir = Math.hypot(px - MIRAGE_7_6.x, py - MIRAGE_7_6.y);
      const realBump = 1.45 * Math.exp(-(dReal * dReal) / (2 * 65 * 65));
      const mirBump = 2.95 * Math.exp(-(dMir * dMir) / (2 * 52 * 52));
      return realBump + mirBump;
    };

    // 16 x 10 epistemic uncertainty heatmap inside [44..440] x [112..386]
    const cols = 16;
    const rows = 10;
    const cw = (440 - 44) / cols;
    const ch = (386 - 112) / rows;
    const heat: { x: number; y: number; w: number; h: number; sig: number }[] = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cx = 44 + (c + 0.5) * cw;
        const cy = 112 + (r + 0.5) * ch;
        heat.push({ x: 44 + c * cw, y: 112 + r * ch, w: cw, h: ch, sig: sigmaAt(cx, cy) });
      }
    }

    // Evaluate 32 candidate trajectories over `horizon` steps using pessimistic MPPI
    const cands: { pts: { x: number; y: number }[]; penScore: number; nomScore: number; meanSig: number; isOod: boolean }[] = [];
    for (let i = 0; i < 32; i++) {
      const frac = i / 31; // sweeps target y from realGoal.y up/down to mirage.y
      const endX = lerp(355, 395, rng());
      const endY = lerp(142, 348, frac);
      const midX = lerp(supportMid.x, 260, frac);
      const midY = lerp(supportMid.y, 336, frac) + (rng() - 0.5) * 18;

      const pts: { x: number; y: number }[] = [{ ...Z0_7_6 }];
      let nomSum = 0;
      let sigSum = 0;
      for (let h = 1; h <= horizon; h++) {
        const s = h / horizon;
        // Longer horizon drifts further OOD when heading off-manifold
        const driftAmp = horizon > 6 ? 1 + (horizon - 6) * 0.04 : 1;
        const px = clamp((1 - s) * (1 - s) * Z0_7_6.x + 2 * (1 - s) * s * midX + s * s * endX, 50, 434);
        const py = clamp(((1 - s) * (1 - s) * Z0_7_6.y + 2 * (1 - s) * s * midY + s * s * endY) + (endY > 250 ? (driftAmp - 1) * 45 : 0), 120, 378);
        pts.push({ x: px, y: py });
        nomSum += nominalR(px, py);
        sigSum += sigmaAt(px, py);
      }
      const nomScore = nomSum / horizon;
      const meanSig = sigSum / horizon;
      // Longer horizon compounds model optimism unless lambda * meanSig suppresses it
      const horBonus = endY > 250 ? 1 + (horizon - 3) * 0.055 : 1;
      const penScore = nomScore * horBonus - lambda * meanSig;
      cands.push({ pts, penScore, nomScore: nomScore * horBonus, meanSig, isOod: endY > 250 });
    }

    const best = cands.reduce((a, b) => (b.penScore > a.penScore ? b : a), cands[0]);

    // Generate 5 individual ensemble member predictions fanning around the chosen path
    const members: { pts: { x: number; y: number }[]; sigmas: number[] }[] = [];
    for (let m = 0; m < 5; m++) {
      const biasDir = m - 2; // -2..+2
      const mPts: { x: number; y: number }[] = [{ ...Z0_7_6 }];
      const sigmas: number[] = [0.05];
      for (let h = 1; h <= horizon; h++) {
        const bp = best.pts[h];
        const sig = sigmaAt(bp.x, bp.y);
        const fan = biasDir * sig * 14 * (h / horizon);
        const jitter = (rng() - 0.5) * sig * 9;
        mPts.push({
          x: clamp(bp.x + jitter * 0.5, 48, 436),
          y: clamp(bp.y + fan + jitter, 118, 380),
        });
        sigmas.push(sig);
      }
      members.push({ pts: mPts, sigmas });
    }

    const realBest = cands.filter((c) => !c.isOod).reduce((a, b) => (b.penScore > a.penScore ? b : a), cands[0]);
    const oodBest = cands.filter((c) => c.isOod).reduce((a, b) => (b.penScore > a.penScore ? b : a), cands[cands.length - 1]);

    return { heat, cands, best, members, realBest, oodBest };
  }, [horizon, lambda, supportMid.x, supportMid.y]);

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    const [px, py] = svgPoint(e);
    if (Math.hypot(px - supportMid.x, py - supportMid.y) < 34 || (px >= 44 && px <= 440 && py >= 112 && py <= 386)) {
      setDragging(true);
      (e.currentTarget as SVGSVGElement).setPointerCapture(e.pointerId);
      setSupportMid({ x: clamp(px, 120, 340), y: clamp(py, 130, 350) });
    }
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragging) return;
    const [px, py] = svgPoint(e);
    setSupportMid({ x: clamp(px, 120, 340), y: clamp(py, 130, 350) });
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragging) return;
    setDragging(false);
    (e.currentTarget as SVGSVGElement).releasePointerCapture(e.pointerId);
  };

  const exploited = sim.best.isOod;
  const manifoldD = `M ${z0.x} ${z0.y} Q ${supportMid.x} ${supportMid.y} ${realGoal.x} ${realGoal.y}`;
  const bestD = sim.best.pts.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ");

  return (
    <Stage
      title="Fig 7.6 · Do not trust the model where it has no data"
      ariaLabel={`Five models with penalty ${lambda.toFixed(1)} and ${horizon} steps: ${exploited ? "the planner follows a false reward" : "the planner stays where there is data"}`}
      svgProps={{
        onPointerDown: handlePointerDown,
        onPointerMove: handlePointerMove,
        onPointerUp: handlePointerUp,
        style: { cursor: dragging ? "grabbing" : "grab", touchAction: "none" },
      }}
      controls={
        <>
          <Slider
            label="penalty λ"
            min={0}
            max={3.0}
            step={0.1}
            value={lambda}
            onChange={setLambda}
            fmt={(v) => v.toFixed(1)}
          />
          <Slider
            label="steps H"
            min={3}
            max={12}
            step={1}
            value={horizon}
            onChange={setHorizon}
          />
          <Btn onClick={() => setSupportMid({ x: 235, y: 185 })}>Reset data</Btn>
        </>
      }
    >
      <Readout
        rows={[
          { label: "penalty λ", value: lambda.toFixed(1), color: R.ink },
          { label: "score, real grasp", value: sim.realBest.penScore.toFixed(2), color: R.goal },
          {
            label: "score, false goal",
            value: sim.oodBest.penScore.toFixed(2),
            color: exploited ? R.error : R.world,
          },
        ]}
      />
      <Legend
        x={490}
        y={30}
        items={[
          { color: R.signal, label: "five models" },
          { color: R.plan, label: "chosen path" },
          { color: R.error, label: "models disagree" },
        ]}
      />

      {/* LEFT: 2D Epistemic Uncertainty Heatmap + 5 Ensemble Members */}
      <g>
        <rect x={44} y={112} width={396} height={274} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.4} />

        {/* Epistemic heatmap cells */}
        {sim.heat.map((c, idx) => {
          const norm = clamp((c.sig - 0.05) / 1.4, 0, 1);
          return (
            <rect
              key={idx}
              x={c.x}
              y={c.y}
              width={c.w + 0.5}
              height={c.h + 0.5}
              fill={norm < 0.22 ? R.signal : R.error}
              opacity={norm < 0.22 ? 0.14 : norm * 0.24}
            />
          );
        })}

        {/* Manifold spine & draggable support anchor */}
        <path d={manifoldD} fill="none" stroke={R.signal} strokeWidth={2.2} strokeDasharray="5 4" opacity={0.8} />
        <circle cx={supportMid.x} cy={supportMid.y} r={11} fill={R.fillBlue} stroke={R.signal} strokeWidth={2.2} />
        <text x={supportMid.x} y={supportMid.y - 15} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.signal}>
          training data (drag)
        </text>

        {/* OOD Mirage */}
        <circle cx={mirage.x} cy={mirage.y} r={26} fill={R.fillRed} stroke={R.error} strokeWidth={2} strokeDasharray="4 3" />
        <text x={mirage.x} y={mirage.y + 42} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.error}>
          false reward
        </text>

        {/* Real Grasp */}
        <circle cx={realGoal.x} cy={realGoal.y} r={13} fill={R.fillGreen} stroke={R.goal} strokeWidth={2.4} />
        <text x={realGoal.x} y={realGoal.y - 18} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.goal}>
          real grasp
        </text>

        {/* 5 Individual Ensemble Member Curves */}
        {sim.members.map((m, idx) => {
          const d = m.pts.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ");
          return <path key={idx} d={d} fill="none" stroke={exploited ? R.error : R.signal} strokeWidth={1.6} opacity={0.62} />;
        })}

        {/* Pessimistic MPPI Optimal Trajectory */}
        <path d={bestD} fill="none" stroke={exploited ? R.error : R.plan} strokeWidth={3.6} strokeLinecap="round" />

        <circle cx={z0.x} cy={z0.y} r={8} fill={R.signal} stroke={R.ink} strokeWidth={1.6} />
        <text x={z0.x} y={z0.y + 22} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.ink}>start</text>
      </g>

      {/* RIGHT PANEL: Ensemble Spread + Penalized Return Bars */}
      <g>
        <rect x={454} y={112} width={230} height={274} rx={2} fill={R.card} stroke={exploited ? R.error : R.goal} strokeWidth={1.8} />
        <text x={569} y={134} textAnchor="middle" fontFamily={MONO} fontSize={12.5} fontWeight={600} fill={R.ink}>
          Score minus penalty
        </text>

        <text x={470} y={164} fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.goal}>
          real grasp: {sim.realBest.penScore.toFixed(2)}
        </text>
        <text x={470} y={181} fontFamily={MONO} fontSize={12} fill={R.world}>
          {sim.realBest.nomScore.toFixed(2)} − {lambda.toFixed(1)} × {sim.realBest.meanSig.toFixed(2)}
        </text>
        <rect x={470} y={189} width={196} height={15} rx={2} fill="#ffffff" />
        <rect x={470} y={189} width={clamp((sim.realBest.penScore / 3.2) * 196, 4, 196)} height={15} rx={2} fill={R.goal} />

        <text x={470} y={230} fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.error}>
          false reward: {sim.oodBest.penScore.toFixed(2)}
        </text>
        <text x={470} y={247} fontFamily={MONO} fontSize={12} fill={R.world}>
          {sim.oodBest.nomScore.toFixed(2)} − {lambda.toFixed(1)} × {sim.oodBest.meanSig.toFixed(2)}
        </text>
        <rect x={470} y={255} width={196} height={15} rx={2} fill="#ffffff" />
        <rect x={470} y={255} width={clamp((sim.oodBest.penScore / 3.2) * 196, 4, 196)} height={15} rx={2} fill={exploited ? R.error : R.world} />

        {/* Ensemble spread along chosen path */}
        <text x={470} y={295} fontFamily={MONO} fontSize={12} fill={R.ink}>
          disagreement on the path: {sim.best.meanSig.toFixed(2)}
        </text>

        <rect
          x={470}
          y={316}
          width={196}
          height={54}
          rx={2}
          fill={exploited ? R.fillRed : R.fillGreen}
          stroke={exploited ? R.error : R.goal}
          strokeWidth={1.5}
        />
        <text x={568} y={338} textAnchor="middle" fontFamily={MONO} fontSize={12.5} fontWeight={600} fill={exploited ? R.error : R.goal}>
          {exploited ? "The planner is misled" : "The planner is safe"}
        </text>
        <text x={568} y={358} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.ink}>
          {exploited ? "the five models disagree" : "the five models agree"}
        </text>
      </g>

      <text x={360} y={424} textAnchor="middle" fontFamily={MONO} fontSize={12.5} fill={R.world}>
        Set the penalty λ to zero: the planner runs towards a reward that does not exist.
      </text>
    </Stage>
  );
}
