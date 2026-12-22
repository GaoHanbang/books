"use client";

import { useState } from "react";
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
// Fig 11.1 · Many places or many repetitions?
// ===========================================================================

const KITCHEN_THRESHOLDS: number[] = (() => {
  const rng = mulberry32(1101);
  const out: number[] = [];
  for (let i = 0; i < 120; i++) {
    // Harder kitchens sit toward the end; deterministic difficulty in [0.18, 0.94]
    const base = 0.22 + (i / 119) * 0.66;
    const jitter = (rng() - 0.5) * 0.14;
    out.push(clamp(base + jitter, 0.14, 0.94));
  }
  return out;
})();

function scalingMetrics(budgetN: number, scenes: number) {
  const n = clamp(budgetN, 200, 4000);
  const s = clamp(scenes, 1, Math.min(500, n));
  const repeats = n / s;
  const eInf = 0.08;
  const cS = 0.72;
  const alpha = 0.42;
  const cR = 0.16;
  const beta = 0.25;
  const oodErr = clamp(eInf + cS * Math.pow(s, -alpha) + cR * Math.pow(repeats, -beta), 0.05, 0.95);
  const seenErr = clamp(0.04 + 0.22 * Math.pow(repeats, -0.35), 0.04, 0.48);

  // Analytical Lagrange optimum S* for N = S * R
  const prefactor = Math.pow((alpha * cS) / (beta * cR), 1 / (alpha + beta));
  const optS = clamp(Math.round(prefactor * Math.pow(n, beta / (alpha + beta))), 2, 500);

  return {
    n,
    s,
    repeats,
    oodErr,
    unseenSuccess: 1 - oodErr,
    seenSuccess: 1 - seenErr,
    optS,
  };
}

export function Fm11_1() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [budgetN, setBudgetN] = useState(1000);
  const [scenes, setScenes] = useState(40);
  const [disp, setDisp] = useState({ n: 1000, s: 40 });

  useRafLoop(
    (dt) => {
      setDisp((cur) => ({
        n: approach(cur.n, budgetN, 0.2, dt),
        s: approach(cur.s, scenes, 0.2, dt),
      }));
    },
    { playing: inView && !reduced },
  );

  const curN = reduced ? budgetN : disp.n;
  const curS = reduced ? scenes : disp.s;
  const cur = scalingMetrics(curN, curS);
  const exact = scalingMetrics(budgetN, scenes);

  // Left plot: x: 74..376, y: 114..346
  const X0 = 74;
  const X1 = 376;
  const Y0 = 114;
  const Y1 = 346;
  const sToX = (s: number) => X0 + (Math.log(clamp(s, 1, 500)) / Math.log(500)) * (X1 - X0);
  const pToY = (p: number) => Y1 - clamp(p, 0, 1) * (Y1 - Y0);

  const curveSamples = 64;
  let seenPath = "";
  let unseenPath = "";
  for (let i = 0; i <= curveSamples; i++) {
    const sVal = Math.exp((i / curveSamples) * Math.log(500));
    const sc = scalingMetrics(curN, sVal);
    const x = sToX(sVal);
    seenPath += `${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${pToY(sc.seenSuccess).toFixed(1)} `;
    unseenPath += `${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${pToY(sc.unseenSuccess).toFixed(1)} `;
  }

  const cx = sToX(cur.s);
  const optX = sToX(exact.optS);
  const ySeenCur = pToY(cur.seenSuccess);
  const yUnseenCur = pToY(cur.unseenSuccess);
  const gapPct = Math.round((cur.seenSuccess - cur.unseenSuccess) * 100);

  // Right panel: 120-cell Unseen Kitchen Matrix (12 cols x 10 rows)
  const MX0 = 408;
  const MY0 = 142;
  const cols = 12;
  const cellW = 19;
  const cellH = 18;
  const cellGap = 3;
  const passCount = KITCHEN_THRESHOLDS.filter((th) => exact.unseenSuccess >= th).length;

  return (
    <Stage
      innerRef={ref}
      title="Fig 11.1 · Many places or many repetitions?"
      ariaLabel={`${budgetN} demonstrations in ${exact.s} places: success ${Math.round(exact.seenSuccess * 100)}% in known places and ${Math.round(exact.unseenSuccess * 100)}% in new ones, ${passCount} of 120 new kitchens`}
      controls={
        <>
          <Slider
            label="demonstrations N"
            min={200}
            max={4000}
            step={200}
            value={budgetN}
            onChange={setBudgetN}
            fmt={(v) => `${v}`}
          />
          <Slider
            label="places S"
            min={2}
            max={500}
            step={1}
            value={scenes}
            onChange={setScenes}
            fmt={(v) => `${v}`}
          />
          <Btn onClick={()=> setScenes(2)} active={scenes === 2}>
            Two places
          </Btn>
          <Btn onClick={()=> setScenes(exact.optS)} active={scenes === exact.optS}>
            Best number of places
          </Btn>
          <Btn
            onClick={() => {
              setBudgetN(1000);
              setScenes(40);
            }}
          >
            Reset
          </Btn>
        </>
      }
    >
      {/* Left panel card */}
      <rect x={36} y={102} width={354} height={286} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.2} />
      {[0.25, 0.5, 0.75, 1].map((p) => (
        <g key={p}>
          <line x1={X0} y1={pToY(p)} x2={X1} y2={pToY(p)} stroke={R.line} strokeWidth={1} opacity={0.4} />
          <text x={X0 - 7} y={pToY(p) + 4} textAnchor="end" fontFamily={MONO} fontSize={12} fill={R.world}>
            {Math.round(p * 100)}%
          </text>
        </g>
      ))}
      <line x1={X0} y1={Y0} x2={X0} y2={Y1} stroke={R.line} strokeWidth={1.8} />
      <line x1={X0} y1={Y1} x2={X1} y2={Y1} stroke={R.line} strokeWidth={1.8} />

      {[2, 10, 50, 250].map((tick) => {
        const tx = sToX(tick);
        return (
          <g key={tick}>
            <line x1={tx} y1={Y1} x2={tx} y2={Y1 + 5} stroke={R.line} strokeWidth={1.4} />
            <text x={tx} y={Y1 + 19} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.world}>
              {tick}
            </text>
          </g>
        );
      })}
      <text x={(X0 + X1) / 2} y={Y1 + 37} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.world}>
        number of places S
      </text>

      {/* Optimal S* marker */}
      <line x1={optX} y1={Y0 + 14} x2={optX} y2={Y1} stroke={R.plan} strokeWidth={1.4} strokeDasharray="3 3" />
      <text x={optX - 4} y={Y0 + 11} textAnchor="end" fontFamily={MONO} fontSize={12} fill={R.plan}>
        best: {exact.optS}
      </text>

      {/* Curves */}
      <path d={seenPath} fill="none" stroke={R.signal} strokeWidth={2.4} opacity={0.9} />
      <path d={unseenPath} fill="none" stroke={R.goal} strokeWidth={2.8} />

      {/* Gap & active cursor */}
      <line
        x1={cx}
        y1={Math.min(ySeenCur, yUnseenCur)}
        x2={cx}
        y2={Math.max(ySeenCur, yUnseenCur)}
        stroke={R.error}
        strokeWidth={2.4}
        strokeDasharray="4 3"
      />
      <circle cx={cx} cy={ySeenCur} r={5.5} fill={R.signal} stroke={R.card} strokeWidth={1.8} />
      <circle cx={cx} cy={yUnseenCur} r={5.5} fill={R.goal} stroke={R.card} strokeWidth={1.8} />
      <text
        x={cx + (cx > 290 ? -10 : 10)}
        y={(ySeenCur + yUnseenCur) / 2 + 4}
        textAnchor={cx > 290 ? "end" : "start"}
        fontFamily={MONO}
        fontSize={12}
        fontWeight={700}
        fill={R.error}
      >
        {gapPct} points
      </text>

      {/* Right panel: 120-Cell Unseen Kitchen Generalization Matrix */}
      <rect x={398} y={102} width={286} height={286} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.2} />
      <text x={541} y={126} textAnchor="middle" fontFamily={MONO} fontSize={12.5} fontWeight={700} fill={R.ink}>
        120 new kitchens
      </text>
      {KITCHEN_THRESHOLDS.map((th, i) => {
        const col = i % cols;
        const row = Math.floor(i / cols);
        const x = MX0 + col * (cellW + cellGap);
        const y = MY0 + row * (cellH + cellGap);
        const pass = cur.unseenSuccess >= th;
        const nearBoundary = Math.abs(cur.unseenSuccess - th) < 0.04;
        return (
          <rect
            key={i}
            x={x}
            y={y}
            width={cellW}
            height={cellH}
            rx={2}
            fill={pass ? R.fillGreen : R.fillRed}
            stroke={nearBoundary ? R.plan : pass ? R.goal : R.error}
            strokeWidth={nearBoundary ? 1.8 : 1}
            opacity={pass ? 0.92 : 0.72}
          />
        );
      })}
      <text x={541} y={372} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={600} fill={passCount >= 84 ? R.goal : R.error}>
        the robot succeeds in {passCount} of 120
      </text>

      <Readout
        rows={[
          { label: "per place", value: `${exact.repeats.toFixed(exact.repeats < 10 ? 1 : 0)} demonstrations` },
          { label: "known places", value: `${Math.round(exact.seenSuccess * 100)}%`, color: R.signal },
          { label: "new places", value: `${Math.round(exact.unseenSuccess * 100)}%`, color: R.goal },
        ]}
      />
      <Legend
        items={[
          { color: R.goal, label: "new places, success" },
          { color: R.signal, label: "known places" },
          { color: R.error, label: "difference, failure", dash: true },
        ]}
      />
      <text x={360} y={424} textAnchor="middle" fontFamily={MONO} fontSize={12.5} fill={R.world}>
        {reduced
          ? "Change the number of demonstrations and places."
          : exact.s <= 10
            ? "Many repetitions in few places: good results at home, poor results elsewhere."
            : "The same number of demonstrations in more places helps in kitchens the robot has never seen."}
      </text>
    </Stage>
  );
}

// ===========================================================================
// Fig 11.2 · Learning the way back
// ===========================================================================

type PerturbEvent = { t: number; bump: number };
type CoachWindow = { tStart: number; tEnd: number };

const DEFAULT_PERTURBS: PerturbEvent[] = [{ t: 25, bump: 4.8 }];
const DEFAULT_COACHES: CoachWindow[] = [{ tStart: 27, tEnd: 56 }];
const SEED_OFFSETS = [0.35, -0.45, 0.55, -0.3];

function simulatePhaseRollouts(
  perturbs: PerturbEvent[],
  coaches: CoachWindow[],
  gamma: number,
  hgEnabled: boolean,
) {
  const steps = 40;
  const envelope: { t: number; env: number }[] = [];
  let envD = 1.1;

  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * 100;
    const prevT = ((i - 1) / steps) * 100;
    for (const p of perturbs) {
      if (i > 0 && p.t > prevT && p.t <= t) {
        envD += Math.abs(p.bump);
      }
    }
    const coached = hgEnabled && coaches.some((c) => t >= c.tStart && t <= c.tEnd);
    if (i > 0) {
      envD = coached ? Math.max(1.1, envD * gamma) : hgEnabled ? Math.max(1.1, envD * (0.94 + (gamma - 0.72) * 0.25)) : Math.min(8.2, envD * 1.045);
    }
    envelope.push({ t, env: clamp(envD, 1.0, 8.0) });
  }

  const trajs = SEED_OFFSETS.map((d0, sIdx) => {
    const rng = mulberry32(202 + sIdx * 41);
    const pts: { t: number; d: number; intervened: boolean }[] = [];
    let d = d0;
    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * 100;
      const prevT = ((i - 1) / steps) * 100;
      for (const p of perturbs) {
        if (i > 0 && p.t > prevT && p.t <= t) {
          d += sIdx === 0 ? p.bump : (sIdx % 2 === 0 ? 1 : -1) * Math.abs(p.bump) * (0.75 + rng() * 0.35);
        }
      }
      const jitter = (rng() - 0.5) * 0.28;
      const inCoach = hgEnabled && coaches.some((c) => t >= c.tStart && t <= c.tEnd);
      if (i > 0) {
        if (inCoach) {
          d = d * gamma + jitter * 0.4;
        } else if (hgEnabled && Math.abs(d) <= 2.4) {
          d = d * 0.9 + jitter * 0.35;
        } else if (Math.abs(d) > 1.2) {
          const sgn = d >= 0 ? 1 : -1;
          d = d * 1.06 + sgn * 0.14 + jitter;
        } else {
          d = d * 0.96 + jitter * 0.3;
        }
      }
      pts.push({
        t,
        d: clamp(d, -7.8, 7.8),
        intervened: inCoach && Math.abs(d) > 0.75,
      });
    }
    return pts;
  });

  return { envelope, trajs };
}

export function Fm11_2() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [mode, setMode] = useState<"bc" | "hg">("hg");
  const [clickTool, setClickTool] = useState<"perturb" | "coach">("perturb");
  const [gamma, setGamma] = useState(0.72);
  const [perturbs, setPerturbs] = useState<PerturbEvent[]>(DEFAULT_PERTURBS);
  const [coaches, setCoaches] = useState<CoachWindow[]>(DEFAULT_COACHES);
  const [playing, setPlaying] = useState(true);
  const [prog, setProg] = useState(1);

  useRafLoop(
    (dt) => {
      setProg((p) => {
        const next = p + dt * 0.35;
        return next > 1.25 ? 0 : next;
      });
    },
    { playing: playing && inView && !reduced },
  );

  const X0 = 84;
  const X1 = 648;
  const YMID = 240;
  const YSCALE = 15.2;
  const tToX = (t: number) => X0 + (t / 100) * (X1 - X0);
  const dToY = (d: number) => YMID - d * YSCALE;
  const xToT = (x: number) => clamp(((x - X0) / (X1 - X0)) * 100, 6, 94);
  const yToD = (y: number) => clamp((YMID - y) / YSCALE, -6.8, 6.8);

  const { envelope, trajs } = simulatePhaseRollouts(perturbs, coaches, gamma, mode === "hg");
  const tLimit = reduced ? 1 : clamp(prog, 0, 1);
  const passCount = trajs.filter((pts) => Math.abs(pts[pts.length - 1].d) <= 1.5).length;
  const endOffset = Math.abs(trajs[0][trajs[0].length - 1].d);
  const inBasin = endOffset <= 1.5;

  const envTop = envelope.map((e, i) => `${i === 0 ? "M" : "L"} ${tToX(e.t).toFixed(1)} ${dToY(e.env).toFixed(1)}`).join(" ");
  const envBot = [...envelope].reverse().map((e) => `L ${tToX(e.t).toFixed(1)} ${dToY(-e.env).toFixed(1)}`).join(" ");

  return (
    <Stage
      innerRef={ref}
      title="Fig 11.2 · Learning the way back"
      ariaLabel={`${mode === "hg" ? "With human corrections" : "Imitation only"}: ${passCount} of 4 trials end inside the tolerance after ${perturbs.length} pushes`}
      svgProps={{
        onPointerDown: (e) => {
          const [px, py] = svgPoint(e);
          if (px < X0 || px > X1 || py < 112 || py > 368) return;
          const tClick = Math.round(xToT(px));
          const dClick = yToD(py);
          if (clickTool === "perturb") {
            const bump = Math.abs(dClick) < 0.8 ? (dClick >= 0 ? 2.5 : -2.5) : dClick;
            setPerturbs((prev) => [...prev.slice(-2), { t: tClick, bump }]);
            setProg(0);
          } else {
            setMode("hg");
            setCoaches((prev) => [
              ...prev.slice(-2),
              { tStart: clamp(tClick - 6, 4, 88), tEnd: clamp(tClick + 18, 12, 98) },
            ]);
            setProg(0);
          }
        },
        style: { cursor: "crosshair", touchAction: "none" },
      }}
      controls={
        <>
          <Tabs
            options={[
              { id: "hg", label: "With corrections" },
              { id: "bc", label: "Imitation only" },
            ]}
            value={mode}
            onChange={(v) => {
              setMode(v);
              setProg(0);
            }}
          />
          <Tabs
            options={[
              { id: "perturb", label: "Click adds a push" },
              { id: "coach", label: "Click adds human help" },
            ]}
            value={clickTool}
            onChange={setClickTool}
          />
          <Slider
            label="factor per step γ"
            min={0.66}
            max={0.94}
            step={0.02}
            value={gamma}
            onChange={setGamma}
            fmt={(v) => v.toFixed(2)}
          />
          <Transport
            playing={playing}
            onPlay={() => setPlaying((p) => !p)}
            onStep={() => {
              setPlaying(false);
              setProg((p) => (p >= 1 ? 0.1 : clamp(p + 0.15, 0, 1)));
            }}
            onReset={() => {
              setPerturbs(DEFAULT_PERTURBS);
              setCoaches(DEFAULT_COACHES);
              setGamma(0.72);
              setMode("hg");
              setProg(0);
              setPlaying(true);
            }}
          />
        </>
      }
    >
      {/* Background stage frame */}
      <rect x={X0} y={114} width={X1 - X0} height={252} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.2} />

      {/* Coaching windows */}
      {mode === "hg" &&
        coaches.map((c, idx) => (
          <g key={idx}>
            <rect
              x={tToX(c.tStart)}
              y={114}
              width={tToX(c.tEnd) - tToX(c.tStart)}
              height={252}
              fill={R.fillAmber}
              opacity={0.38}
            />
            <text x={(tToX(c.tStart) + tToX(c.tEnd)) / 2} y={130} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.plan}>
              human helps
            </text>
          </g>
        ))}

      {/* Dynamic Lyapunov envelope */}
      {mode === "hg" ? (
        <path d={`${envTop} ${envBot} Z`} fill={R.fillBlue} opacity={0.36} stroke={R.signal} strokeWidth={1.3} strokeDasharray="4 4" />
      ) : (
        <rect
          x={X0}
          y={dToY(1.2)}
          width={X1 - X0}
          height={dToY(-1.2) - dToY(1.2)}
          fill={R.fillGreen}
          opacity={0.35}
          stroke={R.goal}
          strokeWidth={1}
          strokeDasharray="3 3"
        />
      )}

      {/* Axes & Grasp Basin */}
      <line x1={X0} y1={YMID} x2={X1} y2={YMID} stroke={R.goal} strokeWidth={2} strokeDasharray="6 4" />
      <text x={X0 - 8} y={dToY(6) + 4} textAnchor="end" fontFamily={MONO} fontSize={12} fill={R.world}>
        +6 cm
      </text>
      <text x={X0 - 8} y={YMID + 4} textAnchor="end" fontFamily={MONO} fontSize={12} fill={R.goal}>
        0 cm
      </text>
      <text x={X0 - 8} y={dToY(-6) + 4} textAnchor="end" fontFamily={MONO} fontSize={12} fill={R.world}>
        -6 cm
      </text>
      <text x={(X0 + X1) / 2} y={386} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.world}>
        time to the right; click to add {clickTool === "perturb" ? "a push" : "human help"}
      </text>

      <rect x={X1 - 6} y={dToY(1.5)} width={12} height={dToY(-1.5) - dToY(1.5)} rx={2} fill={R.goal} opacity={0.8} />
      <text x={X1 - 12} y={dToY(1.5) - 7} textAnchor="end" fontFamily={MONO} fontSize={12} fill={R.goal}>
        tolerance ±1.5 cm
      </text>

      {/* Perturbation markers */}
      {perturbs.map((p, idx) => (
        <g key={idx}>
          <line x1={tToX(p.t)} y1={116} x2={tToX(p.t)} y2={364} stroke={R.error} strokeWidth={1.3} strokeDasharray="3 3" />
          <circle cx={tToX(p.t)} cy={dToY(p.bump)} r={4.5} fill={R.error} />
          <text x={tToX(p.t) + 12} y={dToY(p.bump) - 8} fontFamily={MONO} fontSize={12} fill={R.error}>
            {p.bump >= 0 ? "+" : ""}{p.bump.toFixed(1)} cm
          </text>
        </g>
      ))}

      {/* Trajectories */}
      {trajs.map((pts, idx) => {
        const maxIdx = Math.max(1, Math.floor(tLimit * (pts.length - 1)));
        const sliced = pts.slice(0, maxIdx + 1);
        const pathD = sliced
          .map((pt, j) => `${j === 0 ? "M" : "L"} ${tToX(pt.t).toFixed(1)} ${dToY(pt.d).toFixed(1)}`)
          .join(" ");
        const lastPt = sliced[sliced.length - 1];
        const col = mode === "hg" ? (Math.abs(pts[pts.length - 1].d) <= 1.5 ? R.signal : R.error) : Math.abs(lastPt.d) > 1.5 ? R.error : R.goal;
        return (
          <g key={idx}>
            <path d={pathD} fill="none" stroke={col} strokeWidth={idx === 0 ? 2.8 : 1.6} opacity={idx === 0 ? 1 : 0.65} />
            {mode === "hg" &&
              sliced.map((pt, j) => {
                if (!pt.intervened || j === 0) return null;
                const prev = sliced[j - 1];
                return (
                  <line
                    key={j}
                    x1={tToX(prev.t)}
                    y1={dToY(prev.d)}
                    x2={tToX(pt.t)}
                    y2={dToY(pt.d)}
                    stroke={R.plan}
                    strokeWidth={idx === 0 ? 4 : 2.2}
                    strokeLinecap="round"
                  />
                );
              })}
            <circle cx={tToX(lastPt.t)} cy={dToY(lastPt.d)} r={idx === 0 ? 5.5 : 3.5} fill={col} />
          </g>
        );
      })}

      <Readout
        rows={[
          { label: "training", value: mode === "hg" ? "with corrections (HG-DAgger)" : "imitation only", color: mode === "hg" ? R.signal : R.error },
          { label: "events", value: `${perturbs.length} pushed, ${coaches.length} helped`, color: R.plan },
          { label: "result", value: `${passCount} of 4 succeed (${endOffset.toFixed(1)} cm off)`, color: inBasin ? R.goal : R.error },
        ]}
      />
      <Legend
        items={[
          { color: R.signal, label: "robot" },
          { color: R.plan, label: "corrected by a human" },
          { color: R.error, label: "push, failure" },
        ]}
      />
      <text x={360} y={424} textAnchor="middle" fontFamily={MONO} fontSize={12.5} fill={inBasin ? R.world : R.error}>
        {reduced
          ? "Click into the figure to push the robot or to help it."
          : inBasin
            ? "After corrections the robot knows the way back: the error shrinks with every step."
            : "After the push the error grows, because no example shows the way back."}
      </text>
    </Stage>
  );
}

// ===========================================================================
// Fig 11.3 · Improving every small step of the generation
// ===========================================================================

const OUTER_T = 4;
const INNER_K = 5;

const BASE_RATIOS = [
  [1.04, 1.12, 1.34, 1.09, 1.03],
  [1.08, 1.26, 0.94, 1.11, 1.05],
  [0.97, 1.15, 1.42, 1.06, 1.02],
  [1.11, 1.04, 1.19, 1.28, 1.01],
];

const CLOUD_SEEDS = (() => {
  const rng = mulberry32(303);
  const pts: [number, number][] = [];
  for (let i = 0; i < 24; i++) {
    // Box-Muller deterministic Gaussian cloud
    const u1 = Math.max(1e-4, rng());
    const u2 = rng();
    const mag = Math.sqrt(-2 * Math.log(u1));
    pts.push([mag * Math.cos(2 * Math.PI * u2), mag * Math.sin(2 * Math.PI * u2)]);
  }
  return pts;
})();

export function Fm11_3() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [mode, setMode] = useState<"dppo" | "naive">("dppo");
  const [eps, setEps] = useState(0.2);
  const [rlStep, setRlStep] = useState(4);
  const [playing, setPlaying] = useState(true);
  const [stepState, setStepState] = useState({ cursor: 2, acc: 0 });

  const totalCells = OUTER_T * INNER_K;

  useRafLoop(
    (dt) => {
      setStepState((s) => {
        const next = s.acc + dt;
        if (next >= 0.5) {
          return { cursor: (s.cursor + 1) % totalCells, acc: 0 };
        }
        return { cursor: s.cursor, acc: next };
      });
    },
    { playing: playing && inView && !reduced && mode === "dppo" },
  );

  const activeIdx = reduced ? 7 : stepState.cursor;
  const activeT = Math.floor(activeIdx / INNER_K);
  const activeKIdx = activeIdx % INNER_K; // 0 => k=5, 4 => k=1
  const kNum = INNER_K - activeKIdx;
  const rawRatio = BASE_RATIOS[activeT][activeKIdx];
  const clippedRatio = clamp(rawRatio, 1 - eps, 1 + eps);
  const adv = 1.8;
  const isClipped = Math.abs(rawRatio - clippedRatio) > 1e-6;

  // Left panel: T x K grid (x: 42..362, y: 108..374)
  const colXs = [108, 180, 252, 324];
  const rowYs = [138, 186, 234, 282, 330]; // k=5..1

  // Right panel: 2D Gaussian Denoising Distribution (x: 382..680, y: 108..374)
  const RX0 = 382;
  const RY0 = 108;
  const RW = 298;
  const RH = 266;
  const cx2d = RX0 + RW / 2;
  const cy2d = RY0 + RH / 2;

  // Map denoising step k=5..0 and RL iteration 0..8
  const rlAlpha = rlStep / 8;
  const kFrac = (INNER_K - kNum + 1) / INNER_K; // 0.2 at k=5 -> 1.0 at k=1
  // Pre-RL (rlAlpha=0) drifts dangerously near obstacle (x=+22, y=-18); RL steers to safe goal (x=+64, y=+48)
  const sftTarget: [number, number] = [cx2d + 16, cy2d - 16];
  const rlTarget: [number, number] = [cx2d + 68, cy2d + 54];
  const finalMeanX = lerp(sftTarget[0], rlTarget[0], rlAlpha);
  const finalMeanY = lerp(sftTarget[1], rlTarget[1], rlAlpha);
  const curMeanX = lerp(cx2d - 42, finalMeanX, kFrac);
  const curMeanY = lerp(cy2d - 36, finalMeanY, kFrac);
  const sigmaPx = lerp(42, 11, kFrac) * (1 - 0.15 * rlAlpha);

  // Obstacle center and Safe goal center inside right panel
  const obsPos: [number, number] = [cx2d + 8, cy2d - 22];
  const goalPos: [number, number] = [cx2d + 72, cy2d + 56];
  const inObstacleCount = CLOUD_SEEDS.filter(([nx, ny]) => {
    const px = curMeanX + nx * sigmaPx;
    const py = curMeanY + ny * sigmaPx;
    return Math.hypot(px - obsPos[0], py - obsPos[1]) < 32;
  }).length;

  return (
    <Stage
      innerRef={ref}
      title="Fig 11.3 · Improving every small step of the generation"
      ariaLabel={`Movement ${activeT}, denoising step ${kNum}: ratio ${rawRatio.toFixed(2)}, limited to ${clippedRatio.toFixed(2)}; ${inObstacleCount} of 24 samples hit the obstacle after ${rlStep} of 8 rounds`}
      controls={
        <>
          <Tabs
            options={[
              { id: "dppo", label: "Step by step (DPPO)" },
              { id: "naive", label: "All at once" },
            ]}
            value={mode}
            onChange={setMode}
          />
          <Slider
            label="training round"
            min={0}
            max={8}
            step={1}
            value={rlStep}
            onChange={setRlStep}
            fmt={(v) => `${v} of 8`}
          />
          <Slider
            label="limit ε"
            min={0.1}
            max={0.3}
            step={0.05}
            value={eps}
            onChange={setEps}
            fmt={(v) => v.toFixed(2)}
          />
          <Transport
            playing={playing}
            onPlay={() => setPlaying((p) => !p)}
            onStep={() => {
              setPlaying(false);
              setStepState((s) => ({ cursor: (s.cursor + 1) % totalCells, acc: 0 }));
            }}
            onReset={() => {
              setStepState({ cursor: 0, acc: 0 });
              setRlStep(4);
              setEps(0.2);
              setMode("dppo");
              setPlaying(true);
            }}
          />
        </>
      }
    >
      {/* Left panel card */}
      <rect x={36} y={104} width={332} height={284} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.2} />
      {rowYs.map((y, idx) => (
        <text key={idx} x={68} y={y + 4} textAnchor="end" fontFamily={MONO} fontSize={12} fill={R.world}>
          k={INNER_K - idx}
        </text>
      ))}
      {[0, 1, 2].map((t) => (
        <g key={t}>{svgArrow(colXs[t] + 29, 358, colXs[t + 1] - 29, 358, R.goal, 2, 7)}</g>
      ))}
      <text x={216} y={376} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.goal}>
        movements of the robot, one after another
      </text>

      {colXs.map((cx, t) => (
        <g key={t}>
          <text x={cx} y={120} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.ink}>
            t={t}
          </text>
          {rowYs.map((ry, kIdx) => {
            const cellIdx = t * INNER_K + kIdx;
            const isActive = mode === "dppo" && t === activeT && kIdx === activeKIdx;
            const ratio = BASE_RATIOS[t][kIdx];
            const ratioClipped = Math.abs(ratio - clamp(ratio, 1 - eps, 1 + eps)) > 1e-6;
            const fillCol =
              mode === "naive"
                ? R.fillRed
                : isActive
                  ? ratioClipped
                    ? R.fillAmber
                    : R.fillBlue
                  : "#ffffff";
            const strokeCol =
              mode === "naive"
                ? R.error
                : isActive
                  ? ratioClipped
                    ? R.plan
                    : R.signal
                  : R.line;
            return (
              <g
                key={kIdx}
                onClick={() => {
                  setPlaying(false);
                  setStepState({ cursor: cellIdx, acc: 0 });
                }}
                style={{ cursor: "pointer" }}
              >
                {kIdx < INNER_K - 1 && (
                  <line
                    x1={cx}
                    y1={ry + 14}
                    x2={cx}
                    y2={rowYs[kIdx + 1] - 14}
                    stroke={mode === "naive" ? R.error : isActive ? R.signal : R.line}
                    strokeWidth={1.6}
                    strokeDasharray={mode === "naive" ? "3 3" : undefined}
                  />
                )}
                <rect
                  x={cx - 28}
                  y={ry - 14}
                  width={56}
                  height={28}
                  rx={2}
                  fill={fillCol}
                  stroke={strokeCol}
                  strokeWidth={isActive ? 2.4 : 1.2}
                />
                <text
                  x={cx}
                  y={ry + 4}
                  textAnchor="middle"
                  fontFamily={MONO}
                  fontSize={12}
                  fontWeight={isActive ? 700 : 400}
                  fill={mode === "naive" ? R.error : isActive ? R.ink : R.world}
                >
                  {mode === "naive" ? "?" : ratio.toFixed(2)}
                </text>
              </g>
            );
          })}
        </g>
      ))}

      {/* Right panel: Live 2D Gaussian Denoising Chain */}
      <rect x={RX0} y={104} width={RW} height={284} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.2} />
      <text x={cx2d} y={124} textAnchor="middle" fontFamily={MONO} fontSize={12.5} fontWeight={700} fill={R.ink}>
        24 samples at step k={kNum}
      </text>

      {/* Failure obstacle & Safe grasp goal */}
      <circle cx={obsPos[0]} cy={obsPos[1]} r={32} fill={R.fillRed} opacity={0.65} stroke={R.error} strokeWidth={2} />
      <text x={obsPos[0] + 8} y={obsPos[1] - 38} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={700} fill={R.error}>
        collision
      </text>
      <circle cx={goalPos[0]} cy={goalPos[1]} r={26} fill={R.fillGreen} opacity={0.7} stroke={R.goal} strokeWidth={2} />
      <text x={goalPos[0]} y={goalPos[1] + 42} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={700} fill={R.goal}>
        grasp
      </text>

      {/* Denoising mean path from noise to current step */}
      <line
        x1={cx2d - 42}
        y1={cy2d - 36}
        x2={curMeanX}
        y2={curMeanY}
        stroke={R.signal}
        strokeWidth={2}
        strokeDasharray="4 3"
      />
      <circle cx={cx2d - 42} cy={cy2d - 36} r={4} fill={R.world} />
      <text x={cx2d - 62} y={cy2d - 46} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.world}>
        noise
      </text>

      {/* Policy-gradient steering vector when RL > 0 */}
      {rlStep > 0 && svgArrow(sftTarget[0], sftTarget[1], rlTarget[0] - 8, rlTarget[1] - 8, R.plan, 2, 7)}

      {/* Gaussian 1-sigma & 1.8-sigma contours */}
      <circle
        cx={curMeanX}
        cy={curMeanY}
        r={sigmaPx * 1.65}
        fill={R.fillBlue}
        opacity={0.22}
        stroke={R.signal}
        strokeWidth={1.3}
        strokeDasharray="4 3"
      />
      <circle
        cx={curMeanX}
        cy={curMeanY}
        r={sigmaPx}
        fill="none"
        stroke={R.signal}
        strokeWidth={2}
      />

      {/* Denoised action particles */}
      {CLOUD_SEEDS.map(([nx, ny], i) => {
        const px = clamp(curMeanX + nx * sigmaPx, RX0 + 10, RX0 + RW - 10);
        const py = clamp(curMeanY + ny * sigmaPx, RY0 + 26, RY0 + RH - 10);
        const hitObs = Math.hypot(px - obsPos[0], py - obsPos[1]) < 32;
        return (
          <circle
            key={i}
            cx={px}
            cy={py}
            r={3.2}
            fill={hitObs ? R.error : R.signal}
            opacity={0.85}
          />
        );
      })}
      <circle cx={curMeanX} cy={curMeanY} r={5.5} fill={R.ink} stroke={R.card} strokeWidth={1.5} />

      <text x={cx2d} y={376} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={inObstacleCount > 3 ? R.error : R.goal}>
        {inObstacleCount} of 24 samples would collide
      </text>

      {/* Naive overlay banner */}
      {mode === "naive" && (
        <g>
          <rect x={80} y={208} width={560} height={54} rx={2} fill={R.card} stroke={R.error} strokeWidth={2} />
          <text x={360} y={232} textAnchor="middle" fontFamily={MONO} fontSize={13} fontWeight={700} fill={R.error}>
            The probability of the finished movement cannot be computed.
          </text>
          <text x={360} y={251} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.world}>
            Step by step it can: each small step is a simple normal distribution.
          </text>
        </g>
      )}

      <Readout
        rows={[
          { label: "chosen step", value: mode === "dppo" ? `movement t=${activeT}, step k=${kNum}` : "none" },
          { label: "new : old", value: mode === "dppo" ? (isClipped ? `${rawRatio.toFixed(2)}, limited to ${clippedRatio.toFixed(2)}` : rawRatio.toFixed(2)) : "unknown", color: mode === "dppo" ? (isClipped ? R.plan : R.signal) : R.error },
          { label: "gain", value: mode === "dppo" ? `+${(clippedRatio * adv).toFixed(2)}` : "unknown", color: isClipped ? R.plan : R.goal },
        ]}
      />
      <Legend
        items={[
          { color: R.signal, label: "samples" },
          { color: R.plan, label: "direction of learning" },
          { color: R.error, label: "collision" },
        ]}
      />
      <text x={360} y={424} textAnchor="middle" fontFamily={MONO} fontSize={12.5} fill={mode === "naive" ? R.error : R.world}>
        {reduced
          ? "Click a cell or change the training round."
          : mode === "naive"
            ? "Too many different paths lead from the noise to the same movement."
            : "For each small step the ratio of new to old probability is known. Training moves the samples away from the obstacle."}
      </text>
    </Stage>
  );
}

// ===========================================================================
// Fig 11.5 · Learning from good and bad attempts
// ===========================================================================

function recapIterationData(iter: number, task: "espresso" | "box") {
  const N = 24;
  const finishFrac = lerp(task === "espresso" ? 0.94 : 0.9, task === "espresso" ? 0.5 : 0.54, iter / 5);
  const successPct = Math.round(lerp(task === "espresso" ? 73 : 76, task === "espresso" ? 96 : 97, Math.pow(iter / 5, 0.85)));
  const speedMul = Number((0.94 / finishFrac).toFixed(2));
  const vExp: number[] = [];
  const gReal: number[] = [];
  for (let i = 0; i < N; i++) {
    const frac = i / (N - 1);
    const v = clamp(-0.88 * (1 - frac * 0.95) + iter * 0.035 - 0.06, -1, -0.02);
    let g: number;
    if (iter === 0) {
      // SFT baseline hesitates in the middle
      g = clamp(v - 0.14 - (i >= 7 && i <= 15 ? 0.12 : 0), -1, 0);
    } else {
      g = frac >= finishFrac ? 0 : clamp(-(finishFrac - frac) * (1.05 - iter * 0.04), -1, 0);
    }
    vExp.push(v);
    gReal.push(g);
  }
  return { vExp, gReal, finishFrac, successPct, speedMul };
}

export function Fm11_5() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [iter, setIter] = useState(3);
  const [task, setTask] = useState<"espresso" | "box">("espresso");
  const [eps, setEps] = useState(0.05);
  const [playing, setPlaying] = useState(true);
  const [playState, setPlayState] = useState({ stepIdx: 8, acc: 0 });

  const data = recapIterationData(iter, task);
  const N = data.vExp.length;

  useRafLoop(
    (dt) => {
      setPlayState((s) => {
        const nxt = s.acc + dt;
        if (nxt >= 0.34) {
          return { stepIdx: (s.stepIdx + 1) % N, acc: 0 };
        }
        return { stepIdx: s.stepIdx, acc: nxt };
      });
    },
    { playing: playing && inView && !reduced },
  );

  const idx = reduced ? 8 : playState.stepIdx;
  const vCur = data.vExp[idx];
  const gCur = data.gReal[idx];
  const adv = gCur - vCur;
  const isOpt = adv > eps;

  // Left plot: x: 74..446, y: 114..242
  const X0 = 74;
  const X1 = 446;
  const Y0 = 114;
  const Y1 = 242;
  const idxToX = (i: number) => X0 + (i / (N - 1)) * (X1 - X0);
  const valToY = (v: number) => Y0 + -v * (Y1 - Y0);

  const vPath = data.vExp.map((v, i) => `${i === 0 ? "M" : "L"} ${idxToX(i).toFixed(1)} ${valToY(v).toFixed(1)}`).join(" ");
  const gPath = data.gReal.map((g, i) => `${i === 0 ? "M" : "L"} ${idxToX(i).toFixed(1)} ${valToY(g).toFixed(1)}`).join(" ");

  // Distributional critic histogram bins [-0.95 .. -0.05] (10 bins)
  const bins = Array.from({ length: 10 }, (_, b) => -0.95 + b * 0.1);
  const sigma = lerp(0.16, 0.08, iter / 5);
  const probs = bins.map((b) => Math.exp(-((b - vCur) ** 2) / (2 * sigma * sigma)));
  const pSum = probs.reduce((a, b) => a + b, 0) || 1;

  // Cycle-time race bar progress
  const tFrac = idx / (N - 1);
  const sftDoneFrac = clamp(tFrac / 0.94, 0, 1);
  const recapDoneFrac = clamp(tFrac / data.finishFrac, 0, 1);

  return (
    <Stage
      innerRef={ref}
      title="Fig 11.5 · Learning from good and bad attempts"
      ariaLabel={`After round ${iter} of 5: success ${data.successPct}%, speed ${data.speedMul} times. At step ${idx} the critic expected ${vCur.toFixed(2)}, the attempt reached ${gCur.toFixed(2)}, label ${isOpt ? 1 : 0}`}
      svgProps={{
        onPointerDown: (e) => {
          const [px, py] = svgPoint(e);
          if (px >= X0 && px <= X1 && py >= Y0 && py <= 302) {
            const newIdx = Math.round(clamp((px - X0) / (X1 - X0), 0, 1) * (N - 1));
            setPlaying(false);
            setPlayState({ stepIdx: newIdx, acc: 0 });
          }
        },
      }}
      controls={
        <>
          <Tabs
            options={[
              { id: "espresso", label: "Espresso" },
              { id: "box", label: "Box assembly" },
            ]}
            value={task}
            onChange={setTask}
          />
          <Slider
            label="round"
            min={0}
            max={5}
            step={1}
            value={iter}
            onChange={setIter}
            fmt={(v) => `${v} of 5`}
          />
          <Slider
            label="limit ε"
            min={-0.05}
            max={0.15}
            step={0.02}
            value={eps}
            onChange={setEps}
            fmt={(v) => v.toFixed(2)}
          />
          <Transport
            playing={playing}
            onPlay={() => setPlaying((p) => !p)}
            onStep={() => {
              setPlaying(false);
              setPlayState((s) => ({ stepIdx: (s.stepIdx + 1) % N, acc: 0 }));
            }}
            onReset={() => {
              setIter(3);
              setEps(0.05);
              setPlayState({ stepIdx: 0, acc: 0 });
              setPlaying(true);
            }}
          />
        </>
      }
    >
      {/* Top-left chart frame */}
      <rect x={36} y={102} width={422} height={204} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.2} />
      {[0, -0.5, -1].map((v) => (
        <g key={v}>
          <line x1={X0} y1={valToY(v)} x2={X1} y2={valToY(v)} stroke={R.line} strokeWidth={1} opacity={0.38} />
          <text x={X0 - 7} y={valToY(v) + 4} textAnchor="end" fontFamily={MONO} fontSize={12} fill={R.world}>
            {v.toFixed(1)}
          </text>
        </g>
      ))}
      <line x1={X0} y1={Y0} x2={X0} y2={Y1} stroke={R.line} strokeWidth={1.8} />
      <line x1={X0} y1={Y1} x2={X1} y2={Y1} stroke={R.line} strokeWidth={1.8} />

      <path d={vPath} fill="none" stroke={R.signal} strokeWidth={2.4} strokeDasharray="5 4" />
      <path d={gPath} fill="none" stroke={iter === 0 ? R.error : R.goal} strokeWidth={2.8} />
      <line x1={idxToX(idx)} y1={Y0} x2={idxToX(idx)} y2={Y1} stroke={R.ink} strokeWidth={1.4} strokeDasharray="3 3" />
      <circle cx={idxToX(idx)} cy={valToY(vCur)} r={5} fill={R.signal} />
      <circle cx={idxToX(idx)} cy={valToY(gCur)} r={5} fill={isOpt ? R.goal : R.error} />

      {/* I_t conditioning token strip */}
      <text x={X0} y={261} fontFamily={MONO} fontSize={12} fill={R.world}>
        label for each step: 1 = better than expected (click to choose a step)
      </text>
      {data.vExp.map((v, i) => {
        const a = data.gReal[i] - v;
        const opt = a > eps;
        const bw = (X1 - X0) / N - 2;
        const bx = idxToX(i) - bw / 2;
        return (
          <g key={i}>
            <rect
              x={bx}
              y={270}
              width={bw}
              height={24}
              rx={2}
              fill={opt ? R.fillGreen : R.fillRed}
              stroke={i === idx ? R.ink : opt ? R.goal : R.error}
              strokeWidth={i === idx ? 2 : 0.9}
            />
            <text x={bx + bw / 2} y={286} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={600} fill={opt ? R.goal : R.error}>
              {opt ? "1" : "0"}
            </text>
          </g>
        );
      })}

      {/* Bottom-left: Cycle-time Speedup Race */}
      <rect x={36} y={314} width={422} height={74} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.2} />
      <text x={50} y={335} fontFamily={MONO} fontSize={12} fill={R.world}>
        imitation only: {recapIterationData(0, task).successPct}%
      </text>
      <rect x={218} y={323} width={222} height={15} rx={2} fill="#ffffff" stroke={R.line} strokeWidth={1} />
      <rect x={218} y={323} width={sftDoneFrac * 222} height={15} rx={2} fill={R.error} opacity={0.75} />

      <text x={50} y={368} fontFamily={MONO} fontSize={12} fontWeight={700} fill={R.goal}>
        round {iter}: {data.successPct}%, {data.speedMul.toFixed(2)}× as fast
      </text>
      <rect x={218} y={356} width={222} height={15} rx={2} fill="#ffffff" stroke={R.line} strokeWidth={1} />
      <rect x={218} y={356} width={recapDoneFrac * 222} height={15} rx={2} fill={R.goal} opacity={0.88} />

      {/* Right panel: Distributional Steps-to-Completion Critic p_ψ(V|o_t) */}
      <rect x={468} y={102} width={216} height={286} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.2} />
      <text x={576} y={124} textAnchor="middle" fontFamily={MONO} fontSize={12.5} fontWeight={700} fill={R.ink}>
        What the critic expects
      </text>
      {bins.map((b, bi) => {
        const p = probs[bi] / pSum;
        const by = 142 + bi * 21;
        const barW = clamp(p * 185, 2, 114);
        const isRealBin = Math.abs(b - gCur) < 0.055;
        return (
          <g key={b}>
            <text x={516} y={by + 12} textAnchor="end" fontFamily={MONO} fontSize={12} fill={isRealBin ? R.goal : R.world}>
              {b.toFixed(2)}
            </text>
            <rect
              x={522}
              y={by + 1}
              width={barW}
              height={14}
              rx={2}
              fill={isRealBin ? R.goal : R.signal}
              opacity={0.85}
            />
          </g>
        );
      })}
      <text x={576} y={372} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={700} fill={isOpt ? R.goal : R.error}>
        {isOpt ? `better than expected` : `not better than expected`}
      </text>

      <Readout
        rows={[
          { label: "success, speed", value: `${data.successPct}%, ${data.speedMul.toFixed(2)}×`, color: iter > 0 ? R.goal : R.error },
          { label: "advantage", value: `${adv >= 0 ? "+" : ""}${adv.toFixed(2)} (reached ${gCur.toFixed(2)})`, color: isOpt ? R.goal : R.error },
          { label: "label", value: isOpt ? "1, good example" : "0, example to avoid", color: isOpt ? R.goal : R.error },
        ]}
      />
      <Legend
        items={[
          { color: R.signal, label: "expected by the critic", dash: true },
          { color: R.goal, label: "reached, good (1)" },
          { color: R.error, label: "reached, poor (0)" },
        ]}
      />
      <text x={360} y={424} textAnchor="middle" fontFamily={MONO} fontSize={12.5} fill={R.world}>
        {reduced
          ? "Change the round, or click into the curve."
          : "All attempts are used for training. Their labels tell the policy which ones to imitate."}
      </text>
    </Stage>
  );
}

// ===========================================================================
// Fig 11.4 · Improving without leaving known ground
// ===========================================================================

function qFields2D(ax: number, ay: number) {
  // Two valid flow-prior modes in [-1, 1]^2
  const d1 = (ax + 0.48) ** 2 + (ay - 0.34) ** 2;
  const d2 = (ax - 0.45) ** 2 + (ay + 0.36) ** 2;
  const prior = Math.exp(-d1 / 0.055) + 0.78 * Math.exp(-d2 / 0.06);

  // True Q*: safe peaks around Mode 1 (+4.6) and Mode 2 (+3.3), crash in top-right OOD region (-3.5)
  const dOod = (ax - 0.72) ** 2 + (ay - 0.68) ** 2;
  const qTrue =
    4.6 * Math.exp(-d1 / 0.11) +
    3.3 * Math.exp(-d2 / 0.11) -
    7.8 * Math.exp(-dOod / 0.12);

  // Learned Q_hat: matches in-support, adds a false OOD peak (+4.9) at (0.72, 0.68)!
  const qHat = qTrue + 12.7 * Math.exp(-dOod / 0.05);

  // Distance squared to nearest flow mode
  const nearest = d1 <= d2 ? [-0.48, 0.34] : [0.45, -0.36];
  const dist2 = (ax - nearest[0]) ** 2 + (ay - nearest[1]) ** 2;

  return { prior, qTrue, qHat, dist2 };
}

const FLOW_PARTICLES = (() => {
  const rng = mulberry32(505);
  const pts: { x: number; y: number; mode: 1 | 2 }[] = [];
  for (let i = 0; i < 36; i++) {
    const mode = i < 20 ? 1 : 2;
    const cx = mode === 1 ? -0.48 : 0.45;
    const cy = mode === 1 ? 0.34 : -0.36;
    const u1 = Math.max(1e-4, rng());
    const u2 = rng();
    const r = 0.14 * Math.sqrt(-2 * Math.log(u1));
    const th = 2 * Math.PI * u2;
    pts.push({
      x: clamp(cx + r * Math.cos(th), -0.95, 0.95),
      y: clamp(cy + r * Math.sin(th), -0.95, 0.95),
      mode,
    });
  }
  return pts;
})();

function heatColor(qVal: number) {
  // Map qVal in [-3, 9.5] to soft blue/amber/red fill
  if (qVal > 5.5) return R.fillRed;
  if (qVal > 2.5) return R.fillGreen;
  if (qVal > 0.5) return R.fillBlue;
  return "#ffffff";
}

export function Fm11_4() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [alpha, setAlpha] = useState(5.0);
  const [dispPos, setDispPos] = useState<[number, number]>([-0.46, 0.33]);

  // Grid search 2D FQL optimum
  let bestX = -0.48;
  let bestY = 0.34;
  let bestObj = -Infinity;
  const gridN = 32;
  for (let ix = 0; ix <= gridN; ix++) {
    for (let iy = 0; iy <= gridN; iy++) {
      const ax = lerp(-0.95, 0.95, ix / gridN);
      const ay = lerp(-0.95, 0.95, iy / gridN);
      const { qHat, dist2 } = qFields2D(ax, ay);
      const obj = qHat - alpha * dist2;
      if (obj > bestObj) {
        bestObj = obj;
        bestX = ax;
        bestY = ay;
      }
    }
  }

  useRafLoop(
    (dt) => {
      setDispPos(([cx, cy]) => [approach(cx, bestX, 0.22, dt), approach(cy, bestY, 0.22, dt)]);
    },
    { playing: inView && !reduced },
  );

  const curPos: [number, number] = reduced ? [bestX, bestY] : dispPos;
  const selStats = qFields2D(curPos[0], curPos[1]);
  const isOod = curPos[0] > 0.25 && curPos[1] > 0.2;

  // Left panel: 2D Heatmap (x: 54..382, y: 114..366)
  const HX0 = 54;
  const HX1 = 382;
  const HY0 = 114;
  const HY1 = 366;
  const aToPx = (ax: number) => HX0 + ((ax + 1) / 2) * (HX1 - HX0);
  const aToPy = (ay: number) => HY1 - ((ay + 1) / 2) * (HY1 - HY0);

  const cols = 16;
  const rows = 12;
  const cw = (HX1 - HX0) / cols;
  const ch = (HY1 - HY0) / rows;

  // Right panel: 1D diagonal slice from Mode 1 (-0.48, 0.34) through OOD (0.72, 0.68)
  const SX0 = 428;
  const SX1 = 668;
  const SY0 = 136;
  const SY1 = 334;
  const sToX = (u: number) => SX0 + u * (SX1 - SX0);
  const qToY = (q: number) => SY1 - ((clamp(q, -4, 10) + 4) / 14) * (SY1 - SY0);

  let qTruePath = "";
  let qHatPath = "";
  let fqlPath = "";
  const sliceSamples = 48;
  for (let i = 0; i <= sliceSamples; i++) {
    const u = i / sliceSamples;
    const ax = lerp(-0.85, 0.95, u);
    const ay = lerp(0.24, 0.74, u);
    const { qTrue, qHat, dist2 } = qFields2D(ax, ay);
    const fqlV = qHat - alpha * dist2;
    const x = sToX(u);
    qTruePath += `${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${qToY(qTrue).toFixed(1)} `;
    qHatPath += `${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${qToY(qHat).toFixed(1)} `;
    fqlPath += `${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${qToY(fqlV).toFixed(1)} `;
  }

  // Move flow particles smoothly toward FQL actor step
  const pullWeight = clamp(1 / (1 + alpha * 0.45), 0.05, 0.95);

  return (
    <Stage
      innerRef={ref}
      title="Fig 11.4 · Improving without leaving known ground"
      ariaLabel={`With anchor ${alpha.toFixed(1)} the chosen action has the estimated value ${selStats.qHat.toFixed(1)} and the true value ${selStats.qTrue.toFixed(1)}; it is ${isOod ? "far from all examples and fails" : "close to known examples"}`}
      controls={
        <>
          <Slider
            label="anchor α"
            min={0}
            max={10}
            step={0.5}
            value={alpha}
            onChange={setAlpha}
            fmt={(v) => v.toFixed(1)}
          />
          <Btn onClick={()=> setAlpha(0)} active={alpha === 0}>
            No anchor
          </Btn>
          <Btn onClick={()=> setAlpha(5)} active={alpha === 5}>
            With anchor
          </Btn>
          <Btn onClick={()=> setAlpha(5)}>Reset</Btn>
        </>
      }
    >
      {/* Left 2D Heatmap */}
      <rect x={36} y={102} width={362} height={286} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.2} />
      {Array.from({ length: cols }).map((_, ix) =>
        Array.from({ length: rows }).map((__, iy) => {
          const ax = lerp(-1, 1, (ix + 0.5) / cols);
          const ay = lerp(1, -1, (iy + 0.5) / rows);
          const { qHat } = qFields2D(ax, ay);
          return (
            <rect
              key={`${ix}-${iy}`}
              x={HX0 + ix * cw}
              y={HY0 + iy * ch}
              width={cw + 0.5}
              height={ch + 0.5}
              fill={heatColor(qHat)}
              opacity={0.78}
            />
          );
        }),
      )}
      <rect x={HX0} y={HY0} width={HX1 - HX0} height={HY1 - HY0} fill="none" stroke={R.line} strokeWidth={1.5} />

      {/* Labels on 2D map */}
      <text x={aToPx(-0.48)} y={aToPy(0.34) - 40} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={700} fill={R.goal}>
        good grasp (4.6)
      </text>
      <text x={aToPx(0.45)} y={aToPy(-0.36) + 60} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.goal}>
        second grasp (3.3)
      </text>
      <circle cx={aToPx(0.72)} cy={aToPy(0.68)} r={24} fill="none" stroke={R.error} strokeWidth={2} strokeDasharray="4 3" />
      <text x={aToPx(0.72) - 4} y={aToPy(0.68) - 28} textAnchor="end" fontFamily={MONO} fontSize={12} fontWeight={700} fill={R.error}>
        wrong estimate ({qFields2D(0.72, 0.68).qHat.toFixed(1)})
      </text>

      {/* Flow-prior particles + FQL one-step actor particles */}
      {FLOW_PARTICLES.map((p, i) => {
        const tx = lerp(p.x, bestX, isOod ? pullWeight : 0.25);
        const ty = lerp(p.y, bestY, isOod ? pullWeight : 0.25);
        return (
          <g key={i}>
            <circle cx={aToPx(p.x)} cy={aToPy(p.y)} r={2.6} fill={R.world} opacity={0.55} />
            <circle cx={aToPx(tx)} cy={aToPy(ty)} r={3.2} fill={isOod ? R.error : R.signal} opacity={0.85} />
          </g>
        );
      })}

      {/* Selected action crosshair */}
      <circle cx={aToPx(curPos[0])} cy={aToPy(curPos[1])} r={8} fill="none" stroke={isOod ? R.error : R.ink} strokeWidth={2.5} />
      <circle cx={aToPx(curPos[0])} cy={aToPy(curPos[1])} r={3.5} fill={isOod ? R.error : R.signal} />
      <text x={(HX0 + HX1) / 2} y={383} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.world}>
        possible actions; grey: known, blue: learned
      </text>

      {/* Right panel: 1D cross-section slice */}
      <rect x={406} y={102} width={278} height={286} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.2} />
      <text x={545} y={124} textAnchor="middle" fontFamily={MONO} fontSize={12.5} fontWeight={700} fill={R.ink}>
        Value from the good grasp to the error
      </text>
      <line x1={SX0} y1={qToY(0)} x2={SX1} y2={qToY(0)} stroke={R.line} strokeWidth={1.2} strokeDasharray="3 3" />
      <line x1={SX0} y1={SY0} x2={SX0} y2={SY1} stroke={R.line} strokeWidth={1.6} />
      <line x1={SX0} y1={SY1} x2={SX1} y2={SY1} stroke={R.line} strokeWidth={1.6} />
      {[-3, 0, 4, 8].map((q) => (
        <text key={q} x={SX0 - 6} y={qToY(q) + 4} textAnchor="end" fontFamily={MONO} fontSize={12} fill={R.world}>
          {q}
        </text>
      ))}
      <path d={qTruePath} fill="none" stroke={R.goal} strokeWidth={2.3} strokeDasharray="5 4" />
      <path d={qHatPath} fill="none" stroke={R.error} strokeWidth={2.2} />
      <path d={fqlPath} fill="none" stroke={R.signal} strokeWidth={2.8} />

      <text x={545} y={356} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={700} fill={isOod ? R.error : R.goal}>
        {isOod ? `fails: true value ${selStats.qTrue.toFixed(1)}` : `works: true value ${selStats.qTrue.toFixed(1)}`}
      </text>
      <text x={545} y={376} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.world}>
        penalty for the distance: {(alpha * selStats.dist2).toFixed(2)}
      </text>

      <Readout
        rows={[
          { label: "anchor α", value: `${alpha.toFixed(1)} (${isOod ? "too weak" : "holds"})`, color: isOod ? R.error : R.goal },
          { label: "critic says", value: selStats.qHat.toFixed(1), color: R.error },
          { label: "true value", value: selStats.qTrue.toFixed(1), color: isOod ? R.error : R.goal },
        ]}
      />
      <Legend
        items={[
          { color: R.error, label: "critic" },
          { color: R.goal, label: "true value", dash: true },
          { color: R.signal, label: "critic minus penalty" },
        ]}
      />
      <text x={360} y={424} textAnchor="middle" fontFamily={MONO} fontSize={12.5} fill={isOod ? R.error : R.world}>
        {reduced
          ? "Change the anchor and see which action is chosen."
          : isOod
            ? "Without an anchor the policy believes the critic where nobody has ever tried anything."
            : "The anchor keeps the policy close to actions that were demonstrated."}
      </text>
    </Stage>
  );
}

// ===========================================================================
// Fig 11.6 · Three stages of training
// ===========================================================================

const BOT_SEEDS = [0.12, 0.28, 0.44, 0.62, 0.78, 0.91];

function stageLifecycleStats(s1: number, s2: number, s3: number) {
  const total = Math.max(1, s1 + s2 + s3);
  const f1 = s1 / total;
  const f2 = s2 / total;
  const f3 = s3 / total;

  // OOD generalization requires Stage 1 pretraining (saturates ~88%)
  const gen = clamp(22 + 72 * (1 - Math.exp(-f1 * 4.8)) + 8 * f3, 18, 94);
  // SFT baseline competence requires both S1 > 0 and S2 > 0
  const sftCap = f1 < 0.08 ? 28 : clamp(38 + 48 * (1 - Math.exp(-f2 * 4.5)), 25, 84);
  // RECAP RL breaks the 84% imitation ceiling only if S2 gives a support manifold (> 0.12)
  const rlBoost = f2 < 0.12 ? 0 : 16 * (1 - Math.exp(-f3 * 5.2));
  const succ = clamp(sftCap + rlBoost, 18, 97);
  // Cycle speed jumps from 1.0x up to ~2.05x via Stage 3 RECAP advantage conditioning
  const speed = f2 < 0.12 ? 42 : clamp(48 + 50 * (1 - Math.exp(-f3 * 4.2)), 42, 98);
  const speedMul = Number((0.95 + (speed - 45) * 0.021).toFixed(2));

  let diagnosis = "All three stages work together.";
  if (f1 < 0.12) diagnosis = "Too little pretraining: the robot fails in new places.";
  else if (f2 < 0.12) diagnosis = "No task training: the robot never succeeds and has nothing to learn from.";
  else if (f3 < 0.1) diagnosis = "No practice of its own: the robot stays at the level and speed of its teachers.";

  return { f1, f2, f3, gen, succ, speed, speedMul, diagnosis };
}

export function Fm11_6() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [s1, setS1] = useState(35);
  const [s2, setS2] = useState(30);
  const [s3, setS3] = useState(35);
  const [playing, setPlaying] = useState(true);
  const [tCycle, setTCycle] = useState(0.7);
  const [disp, setDisp] = useState({ gen: 82, succ: 95, speed: 88 });

  const stats = stageLifecycleStats(s1, s2, s3);

  useRafLoop(
    (dt) => {
      setDisp((d) => ({
        gen: approach(d.gen, stats.gen, 0.18, dt),
        succ: approach(d.succ, stats.succ, 0.18, dt),
        speed: approach(d.speed, stats.speed, 0.18, dt),
      }));
      setTCycle((c) => (c + dt * 0.28 * stats.speedMul) % 1);
    },
    { playing: playing && inView && !reduced },
  );

  const vals = reduced ? stats : disp;
  const curCycle = reduced ? 0.72 : tCycle;
  const stages = [
    { id: "s1", name: "1. Pretraining", sub: `${Math.round(stats.f1 * 100)}%, many places`, x: 48, col: R.signal },
    { id: "s2", name: "2. Task training", sub: `${Math.round(stats.f2 * 100)}%, demonstrations`, x: 266, col: R.plan },
    { id: "s3", name: "3. Practice", sub: `${Math.round(stats.f3 * 100)}%, own attempts`, x: 484, col: R.goal },
  ];

  const passBots = BOT_SEEDS.filter((th) => stats.succ / 100 >= th).length;

  return (
    <Stage
      innerRef={ref}
      title="Fig 11.6 · Three stages of training"
      ariaLabel={`${Math.round(stats.f1 * 100)}% pretraining, ${Math.round(stats.f2 * 100)}% task training, ${Math.round(stats.f3 * 100)}% practice: success ${Math.round(stats.succ)}%, speed ${stats.speedMul} times`}
      controls={
        <>
          <Slider label="pretraining" min={0} max={80} step={5} value={s1} onChange={setS1} fmt={(v) => `${v}`} />
          <Slider label="task training" min={0} max={80} step={5} value={s2} onChange={setS2} fmt={(v) => `${v}`} />
          <Slider label="practice" min={0} max={80} step={5} value={s3} onChange={setS3} fmt={(v) => `${v}`} />
          <Btn
            onClick={() => {
              setS1(45);
              setS2(55);
              setS3(0);
            }}
          >
            No practice
          </Btn>
          <Btn
            onClick={() => {
              setS1(35);
              setS2(30);
              setS3(35);
            }}
          >
            Balanced
          </Btn>
          <Transport
            playing={playing}
            onPlay={() => setPlaying((p) => !p)}
            onStep={() => {
              setPlaying(false);
              setTCycle((c) => (c + 0.16) % 1);
            }}
            onReset={() => {
              setS1(35);
              setS2(30);
              setS3(35);
              setPlaying(true);
            }}
          />
        </>
      }
    >
      {/* Top 3-stage flow */}
      {stages.map((st, i) => (
        <g key={st.id}>
          {i < 2 && svgArrow(st.x + 188, 134, stages[i + 1].x - 4, 134, st.col, 2.5, 8)}
          {i < 2 && !reduced && (
            <circle cx={lerp(st.x + 190, stages[i + 1].x - 8, curCycle)} cy={134} r={3.8} fill={st.col} />
          )}
          <rect x={st.x} y={104} width={186} height={60} rx={2} fill={R.card} stroke={st.col} strokeWidth={2} />
          <text x={st.x + 93} y={128} textAnchor="middle" fontFamily={MONO} fontSize={12.5} fontWeight={700} fill={R.ink}>
            {st.name}
          </text>
          <text x={st.x + 93} y={150} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={st.col}>
            {st.sub}
          </text>
        </g>
      ))}

      {/* Bottom-left: Live 6-Robot Autonomous Rollout Fleet */}
      <rect x={48} y={184} width={316} height={204} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.2} />
      <text x={206} y={206} textAnchor="middle" fontFamily={MONO} fontSize={12.5} fontWeight={700} fill={R.ink}>
        Six robots at work
      </text>
      {BOT_SEEDS.map((th, i) => {
        const y = 224 + i * 25;
        const ok = stats.succ / 100 >= th;
        const prog = ok ? curCycle : Math.min(curCycle, 0.58);
        const barW = 186;
        return (
          <g key={i}>
            <text x={62} y={y + 12} fontFamily={MONO} fontSize={12} fill={R.world}>
              robot {i + 1}
            </text>
            <rect x={112} y={y} width={barW} height={15} rx={2} fill="#ffffff" stroke={R.line} strokeWidth={1} />
            <rect
              x={112}
              y={y}
              width={prog * barW}
              height={15}
              rx={2}
              fill={ok ? (stats.f3 >= 0.15 ? R.goal : R.signal) : R.error}
              opacity={0.85}
            />
            <text x={306} y={y + 12} fontFamily={MONO} fontSize={12} fontWeight={600} fill={ok ? R.goal : R.error}>
              {ok ? "done" : "failed"}
            </text>
          </g>
        );
      })}

      {/* Bottom-right: Metric Bars */}
      <rect x={378} y={184} width={294} height={204} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.2} />
      <text x={525} y={206} textAnchor="middle" fontFamily={MONO} fontSize={12.5} fontWeight={700} fill={R.ink}>
        What the robot can do
      </text>
      {[
        { label: "success in new places", v: vals.gen, col: R.signal, y: 226 },
        { label: "success in the task", v: vals.succ, col: R.goal, y: 278 },
        { label: "speed (100 = fastest)", v: vals.speed, col: R.plan, y: 330 },
      ].map((b) => (
        <g key={b.label}>
          <text x={396} y={b.y} fontFamily={MONO} fontSize={12} fill={R.ink}>
            {b.label}
          </text>
          <text x={656} y={b.y} textAnchor="end" fontFamily={MONO} fontSize={12} fontWeight={700} fill={b.col}>
            {Math.round(b.v)}
          </text>
          <rect x={396} y={b.y + 8} width={260} height={18} rx={2} fill="#ffffff" stroke={R.line} strokeWidth={1} />
          <rect x={396} y={b.y + 8} width={(clamp(b.v, 0, 100) / 100) * 260} height={18} rx={2} fill={b.col} opacity={0.88} />
        </g>
      ))}

      <Readout
        rows={[
          { label: "effort", value: `${Math.round(stats.f1 * 100)}/${Math.round(stats.f2 * 100)}/${Math.round(stats.f3 * 100)}%`, color: R.signal },
          { label: "success", value: `${Math.round(stats.succ)}%`, color: stats.succ >= 85 ? R.goal : R.error },
          { label: "speed", value: `${stats.speedMul.toFixed(2)}× imitation`, color: R.plan },
        ]}
      />
      <Legend
        items={[
          { color: R.signal, label: "pretraining" },
          { color: R.plan, label: "task training" },
          { color: R.goal, label: "practice" },
        ]}
      />
      <text x={360} y={424} textAnchor="middle" fontFamily={MONO} fontSize={12.5} fill={stats.succ >= 85 ? R.world : R.error}>
        {reduced ? "Change the effort for the three stages." : stats.diagnosis}
      </text>
    </Stage>
  );
}
