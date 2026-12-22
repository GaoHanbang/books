"use client";

import { useRef, useState } from "react";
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
// Fig 12.1 · The smaller error is not always the better robot
// ===========================================================================

function solveIK2Link(tx: number, ty: number, bx: number, by: number, l1: number, l2: number): [number, number] {
  const dx = tx - bx;
  const dy = ty - by;
  const d = clamp(Math.hypot(dx, dy), Math.abs(l1 - l2) + 4, l1 + l2 - 2);
  const baseAng = Math.atan2(dy, dx);
  const cosA = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1);
  // Elbow-up configuration
  const ang = baseAng - Math.acos(cosA);
  return [bx + l1 * Math.cos(ang), by + l1 * Math.sin(ang)];
}

export function Fm12_1() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [policy, setPolicy] = useState<"mlp" | "flow">("mlp");
  const [slotSepMm, setSlotSepMm] = useState(56);
  const [noiseMm, setNoiseMm] = useState(4);
  const [playing, setPlaying] = useState(true);
  const [simState, setSimState] = useState({ t: 0.72, branch: 1, ep: 0 });

  useRafLoop(
    (dt) => {
      setSimState((s) => {
        const next = s.t + dt * 0.44;
        if (next > 1.28) {
          return { t: 0, branch: -s.branch, ep: s.ep + 1 };
        }
        return { t: next, branch: s.branch, ep: s.ep };
      });
    },
    { playing: playing && inView && !reduced },
  );

  const prog = reduced ? 0.72 : clamp(simState.t, 0, 1);
  const branch = reduced ? 1 : simState.branch;

  // Arena coords: x: 38..398, y: 104..388
  const baseX = 96;
  const baseY = 336;
  const L1 = 136;
  const L2 = 128;

  const startWrist: [number, number] = [164, 240];
  const slotX = 332;
  const sepPx = slotSepMm * 0.85; // 30..90mm -> 25..76px
  const topSlotY = 240 - sepPx;
  const botSlotY = 240 + sepPx;
  const divX = 304;
  const divHalfH = 14;

  // Deterministic observation jitter
  const rng = mulberry32(1201 + simState.ep * 17 + Math.round(prog * 10));
  const noiseOffset = (rng() - 0.5) * noiseMm * 0.55;

  let wx: number;
  let wy: number;
  let crashed = false;
  let inserted = false;

  if (policy === "mlp") {
    // Conditional mean averages topSlotY and botSlotY => drives into y = 240 divider!
    const crashProg = 0.76;
    const pCap = Math.min(prog, crashProg);
    wx = lerp(startWrist[0], slotX, pCap);
    wy = 240 + noiseOffset * 0.35 * Math.sin(pCap * Math.PI);
    crashed = prog >= crashProg;
  } else {
    const targetY = branch > 0 ? topSlotY : botSlotY;
    wx = lerp(startWrist[0], slotX + 18, prog);
    const arc = Math.sin(prog * Math.PI * 0.5);
    wy = lerp(startWrist[1], targetY, arc) + noiseOffset * 0.45 * (1 - prog * 0.6);
    if (prog >= 0.85) inserted = true;
  }

  const [ex, ey] = solveIK2Link(wx, wy, baseX, baseY, L1, L2);

  // Offline MSE vs Closed-Loop Success math
  const delta = (slotSepMm / 100) * 0.65; // scaled velocity mode gap
  const noiseVar = (noiseMm / 100) * 0.35;
  const mlpMse = Number((0.25 * delta * delta + noiseVar * 0.1).toFixed(2));
  const flowMse = Number((0.5 * delta * delta + 0.06 + noiseVar * 0.25).toFixed(2));
  const offlineMse = policy === "mlp" ? mlpMse : flowMse;
  const closedLoop = policy === "mlp" ? (noiseMm >= 10 ? 12 : 0) : clamp(Math.round(98 - noiseMm * 0.6), 86, 98);
  const simplerEnv = clamp(closedLoop - 2, 0, 97);

  const barX = 424;
  const barW = 200;

  return (
    <Stage
      innerRef={ref}
      title="Fig 12.1 · The smaller error is not always the better robot"
      ariaLabel={`${policy === "mlp" ? "Averaging policy" : "Choosing policy"}: error on recorded data ${offlineMse.toFixed(2)}, success on the robot ${closedLoop}%`}
      controls={
        <>
          <Tabs
            options={[
              { id: "mlp", label: "Averaging policy" },
              { id: "flow", label: "Choosing policy" },
            ]}
            value={policy}
            onChange={(v) => {
              setPolicy(v);
              setSimState({ t: 0, branch: 1, ep: 0 });
            }}
          />
          <Slider
            label="distance of the slots"
            min={30}
            max={90}
            step={4}
            value={slotSepMm}
            onChange={setSlotSepMm}
            fmt={(v) => `${v} mm`}
          />
          <Slider
            label="camera error"
            min={0}
            max={14}
            step={2}
            value={noiseMm}
            onChange={setNoiseMm}
            fmt={(v) => `${v} mm`}
          />
          <Transport
            playing={playing}
            onPlay={() => setPlaying((p) => !p)}
            onStep={() => {
              setPlaying(false);
              setSimState((s) => ({
                t: s.t >= 1 ? 0.15 : clamp(s.t + 0.18, 0, 1),
                branch: s.branch,
                ep: s.ep,
              }));
            }}
            onReset={() => {
              setSlotSepMm(56);
              setNoiseMm(4);
              setSimState({ t: 0, branch: 1, ep: 0 });
              setPlaying(true);
            }}
          />
        </>
      }
    >
      {/* Left 2-link arm workspace */}
      <rect x={36} y={102} width={362} height={286} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.2} />
      <text x={217} y={376} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.world}>
        A peg can go into the upper or the lower slot.
      </text>

      {/* Valid multimodal paths */}
      <path
        d={`M ${startWrist[0]} ${startWrist[1]} Q 238 ${topSlotY} ${slotX + 18} ${topSlotY}`}
        fill="none"
        stroke={R.goal}
        strokeWidth={2}
        strokeDasharray="5 4"
        opacity={0.7}
      />
      <path
        d={`M ${startWrist[0]} ${startWrist[1]} Q 238 ${botSlotY} ${slotX + 18} ${botSlotY}`}
        fill="none"
        stroke={R.goal}
        strokeWidth={2}
        strokeDasharray="5 4"
        opacity={0.7}
      />
      <line
        x1={startWrist[0]}
        y1={startWrist[1]}
        x2={divX}
        y2={240}
        stroke={R.error}
        strokeWidth={2}
        strokeDasharray="4 4"
        opacity={policy === "mlp" ? 0.85 : 0.3}
      />

      {/* Double-slot fixture + center divider lip */}
      <rect x={divX} y={topSlotY - 22} width={76} height={14} rx={2} fill={R.line} />
      <rect x={divX} y={240 - divHalfH} width={76} height={divHalfH * 2} rx={2} fill={R.fillRed} stroke={R.error} strokeWidth={1.8} />
      <rect x={divX} y={botSlotY + 8} width={76} height={14} rx={2} fill={R.line} />
      <rect x={divX + 6} y={topSlotY - 8} width={62} height={16} rx={2} fill={R.fillGreen} opacity={0.5} />
      <rect x={divX + 6} y={botSlotY - 8} width={62} height={16} rx={2} fill={R.fillGreen} opacity={0.5} />
      <text x={divX + 38} y={244} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={700} fill={R.error}>
        wall
      </text>

      {/* 2-Link Robotic Arm */}
      <circle cx={baseX} cy={baseY} r={10} fill={R.ink} />
      <line x1={baseX} y1={baseY} x2={ex} y2={ey} stroke={R.world} strokeWidth={9} strokeLinecap="round" />
      <line x1={ex} y1={ey} x2={wx} y2={wy} stroke={R.signal} strokeWidth={7} strokeLinecap="round" />
      <circle cx={ex} cy={ey} r={6} fill={R.card} stroke={R.ink} strokeWidth={2} />

      {/* Peg held by end-effector */}
      <rect
        x={wx - 4}
        y={wy - 5}
        width={28}
        height={10}
        rx={2}
        fill={crashed ? R.error : inserted ? R.goal : R.plan}
        stroke={R.ink}
        strokeWidth={1.2}
      />
      <circle cx={wx} cy={wy} r={5} fill={crashed ? R.error : R.signal} stroke={R.card} strokeWidth={1.5} />

      {crashed && (
        <text x={wx - 6} y={wy - 18} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={700} fill={R.error}>
          collision
        </text>
      )}
      {inserted && (
        <text x={wx - 12} y={wy - 18} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={700} fill={R.goal}>
          inserted
        </text>
      )}

      {/* Right comparison panel */}
      <rect x={406} y={102} width={278} height={286} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.2} />
      <text x={545} y={128} textAnchor="middle" fontFamily={MONO} fontSize={12.5} fontWeight={700} fill={R.ink}>
        On paper and in reality
      </text>

      <text x={barX} y={160} fontFamily={MONO} fontSize={12} fill={R.world}>
        error on recorded data (MSE)
      </text>
      <rect x={barX} y={168} width={barW} height={20} rx={2} fill="#ffffff" stroke={R.line} strokeWidth={1} />
      <rect x={barX} y={168} width={clamp(offlineMse / 0.35, 0.05, 1) * barW} height={20} rx={2} fill={R.plan} opacity={0.88} />
      <text x={barX + barW + 8} y={182} fontFamily={MONO} fontSize={12} fontWeight={700} fill={R.plan}>
        {offlineMse.toFixed(2)}
      </text>

      <text x={barX} y={218} fontFamily={MONO} fontSize={12} fill={R.world}>
        success in simulation
      </text>
      <rect x={barX} y={226} width={barW} height={20} rx={2} fill="#ffffff" stroke={R.line} strokeWidth={1} />
      <rect x={barX} y={226} width={(simplerEnv / 100) * barW} height={20} rx={2} fill={R.signal} opacity={0.88} />
      <text x={barX + barW + 8} y={240} fontFamily={MONO} fontSize={12} fontWeight={700} fill={R.signal}>
        {simplerEnv}%
      </text>

      <text x={barX} y={276} fontFamily={MONO} fontSize={12} fill={R.world}>
        success on the robot
      </text>
      <rect x={barX} y={284} width={barW} height={20} rx={2} fill="#ffffff" stroke={R.line} strokeWidth={1} />
      <rect x={barX} y={284} width={(closedLoop / 100) * barW} height={20} rx={2} fill={closedLoop > 50 ? R.goal : R.error} opacity={0.88} />
      <text x={barX + barW + 8} y={298} fontFamily={MONO} fontSize={12} fontWeight={700} fill={closedLoop > 50 ? R.goal : R.error}>
        {closedLoop}%
      </text>

      <text x={545} y={340} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={600} fill={policy === "mlp" ? R.error : R.goal}>
        {policy === "mlp" ? "The average path hits the wall." : `It chooses the ${branch > 0 ? "upper" : "lower"} slot.`}
      </text>
      <text x={545} y={362} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.world}>
        error: averaging {mlpMse.toFixed(2)}, choosing {flowMse.toFixed(2)}
      </text>

      <Readout
        rows={[
          { label: "policy", value: policy === "mlp" ? "averages (MLP)" : "chooses (flow model)", color: R.signal },
          { label: "error on data", value: offlineMse.toFixed(2), color: R.plan },
          { label: "success", value: `${closedLoop}% (simulation ${simplerEnv}%)`, color: closedLoop > 50 ? R.goal : R.error },
        ]}
      />
      <Legend
        items={[
          { color: R.goal, label: "two good paths", dash: true },
          { color: R.error, label: "their average", dash: true },
          { color: R.signal, label: "robot arm" },
        ]}
      />
      <text x={360} y={424} textAnchor="middle" fontFamily={MONO} fontSize={12.5} fill={policy === "mlp" ? R.error : R.world}>
        {policy === "mlp"
            ? "The error on recorded data is smaller, but the robot drives into the wall."
            : "The error on recorded data is larger, but the robot reaches one of the two slots."}
      </text>
    </Stage>
  );
}

// ===========================================================================
// Fig 12.2 · How many trials are enough?
// ===========================================================================

function wilsonCI(p: number, n: number) {
  const z = 1.96;
  const z2 = z * z;
  const denom = 1 + z2 / n;
  const center = (p + z2 / (2 * n)) / denom;
  const half = (z * Math.sqrt((p * (1 - p)) / n + z2 / (4 * n * n))) / denom;
  return {
    lo: clamp(center - half, 0, 1),
    hi: clamp(center + half, 0, 1),
  };
}

function normalCdf(x: number) {
  // Abramowitz & Stegun approximation
  const t = 1 / (1 + 0.2316419 * Math.abs(x));
  const d = 0.39894228 * Math.exp((-x * x) / 2);
  const p = d * t * (0.31938153 + t * (-0.35656378 + t * (1.78147794 + t * (-1.82125598 + t * 1.33027443))));
  return x >= 0 ? 1 - p : p;
}

function runMonteCarlo200(pA: number, pB: number, n: number, seed: number) {
  const rng = mulberry32(seed);
  const bins = Array.from({ length: 14 }, () => 0); // -35pp .. +35pp (5pp width)
  let sigWins = 0;
  let falseSota = 0;
  for (let lab = 0; lab < 200; lab++) {
    let kA = 0;
    let kB = 0;
    for (let i = 0; i < n; i++) {
      if (rng() < pA) kA++;
      if (rng() < pB) kB++;
    }
    const eA = kA / n;
    const eB = kB / n;
    const diff = eB - eA;
    const binIdx = clamp(Math.floor((diff + 0.35) / 0.05), 0, 13);
    bins[binIdx]++;
    const pPool = (eA + eB) / 2;
    const se = Math.sqrt(Math.max(1e-6, (2 * pPool * (1 - pPool)) / n));
    const z = (eB - eA) / se;
    if (z >= 1.96) sigWins++;
    if (diff >= 0.1 && pB <= pA) falseSota++;
    else if (pB <= pA && z >= 1.96) falseSota++;
  }
  return { bins, sigWins, falseSota };
}

export function Fm12_2() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [trials, setTrials] = useState(25);
  const [pctA, setPctA] = useState(72);
  const [pctB, setPctB] = useState(84);
  const [mcSeed, setMcSeed] = useState(77);

  const pA = pctA / 100;
  const pB = pctB / 100;
  const rawA = wilsonCI(pA, trials);
  const rawB = wilsonCI(pB, trials);

  const [disp, setDisp] = useState({ a: pA, aLo: rawA.lo, aHi: rawA.hi, b: pB, bLo: rawB.lo, bHi: rawB.hi });

  useRafLoop(
    (dt) => {
      setDisp((d) => ({
        a: approach(d.a, pA, 0.22, dt),
        aLo: approach(d.aLo, rawA.lo, 0.22, dt),
        aHi: approach(d.aHi, rawA.hi, 0.22, dt),
        b: approach(d.b, pB, 0.22, dt),
        bLo: approach(d.bLo, rawB.lo, 0.22, dt),
        bHi: approach(d.bHi, rawB.hi, 0.22, dt),
      }));
    },
    { playing: inView && !reduced },
  );

  const d = reduced ? { a: pA, aLo: rawA.lo, aHi: rawA.hi, b: pB, bLo: rawB.lo, bHi: rawB.hi } : disp;

  const pPool = (pA + pB) / 2;
  const seDiff = Math.sqrt(Math.max(1e-6, (2 * pPool * (1 - pPool)) / trials));
  const zStat = Math.abs(pB - pA) / seDiff;
  const significant = zStat >= 1.96;

  // Monte Carlo 200-lab simulation
  const mc = runMonteCarlo200(pA, pB, trials, mcSeed);
  const maxBin = Math.max(1, ...mc.bins);

  // Statistical power at current effect size across N=10..200
  const powerAt = (nVal: number) => {
    const delta = Math.abs(pB - pA);
    if (delta < 0.005) return 0.05;
    const se = Math.sqrt(Math.max(1e-6, (pA * (1 - pA) + pB * (1 - pB)) / nVal));
    return clamp(1 - normalCdf(1.96 - delta / se), 0.05, 0.999);
  };
  const curPower = powerAt(trials);

  // Top-left Wilson CI plot: x: 96..392, y: 102..228
  const WX0 = 96;
  const WX1 = 392;
  const pToX = (p: number) => WX0 + clamp(p, 0, 1) * (WX1 - WX0);

  // Bottom-left Monte Carlo Histogram: x: 56..396, y: 242..388
  const HX0 = 56;
  const HX1 = 396;
  const HY1 = 362;
  const binW = (HX1 - HX0) / 14;

  // Right Power Curve: x: 444..672, y: 132..354
  const PX0 = 444;
  const PX1 = 672;
  const PY0 = 136;
  const PY1 = 354;
  const nToX = (n: number) => PX0 + ((n - 10) / 190) * (PX1 - PX0);
  const powToY = (pw: number) => PY1 - pw * (PY1 - PY0);
  let powPath = "";
  for (let i = 0; i <= 38; i++) {
    const nVal = 10 + i * 5;
    powPath += `${i === 0 ? "M" : "L"} ${nToX(nVal).toFixed(1)} ${powToY(powerAt(nVal)).toFixed(1)} `;
  }

  return (
    <Stage
      innerRef={ref}
      title="Fig 12.2 · How many trials are enough?"
      ariaLabel={`${trials} trials each, policy A ${pctA}%, policy B ${pctB}%: ${mc.sigWins} of 200 repeated tests show a clear difference, power ${Math.round(curPower * 100)}%`}
      controls={
        <>
          <Slider label="trials" min={10} max={180} step={5} value={trials} onChange={setTrials} fmt={(v) => `${v}`} />
          <Slider label="policy A" min={20} max={96} step={2} value={pctA} onChange={setPctA} fmt={(v) => `${v}%`} />
          <Slider label="policy B" min={20} max={96} step={2} value={pctB} onChange={setPctB} fmt={(v) => `${v}%`} />
          <Btn onClick={() => setMcSeed((s) => s + 1)}>Repeat the 200 tests</Btn>
          <Btn onClick={() => setTrials(20)} active={trials === 20}>
            20 trials
          </Btn>
          <Btn onClick={() => setTrials(100)} active={trials === 100}>
            100 trials
          </Btn>
        </>
      }
    >
      {/* Top-left Wilson CI panel */}
      <rect x={36} y={102} width={368} height={130} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.2} />
      {[0, 0.25, 0.5, 0.75, 1].map((p) => (
        <g key={p}>
          <line x1={pToX(p)} y1={116} x2={pToX(p)} y2={208} stroke={R.line} strokeWidth={1} opacity={0.35} />
          <text x={pToX(p) + (p === 1 ? 6 : 0)} y={224} textAnchor={p === 1 ? "end" : "middle"} fontFamily={MONO} fontSize={12} fill={R.world}>
            {Math.round(p * 100)}%
          </text>
        </g>
      ))}
      {Math.min(d.aHi, d.bHi) > Math.max(d.aLo, d.bLo) && (
        <rect
          x={pToX(Math.max(d.aLo, d.bLo))}
          y={116}
          width={pToX(Math.min(d.aHi, d.bHi)) - pToX(Math.max(d.aLo, d.bLo))}
          height={92}
          fill={R.fillRed}
          opacity={0.38}
        />
      )}
      <text x={44} y={144} fontFamily={MONO} fontSize={12} fontWeight={700} fill={R.plan}>
        A
      </text>
      <line x1={pToX(d.aLo)} y1={140} x2={pToX(d.aHi)} y2={140} stroke={R.plan} strokeWidth={5} strokeLinecap="round" opacity={0.45} />
      <circle cx={pToX(d.a)} cy={140} r={5.5} fill={R.plan} />
      <text x={clamp(pToX(d.a), 110, 340)} y={128} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.plan}>
        {Math.round(d.a * 100)}% (between {Math.round(d.aLo * 100)} and {Math.round(d.aHi * 100)})
      </text>

      <text x={44} y={188} fontFamily={MONO} fontSize={12} fontWeight={700} fill={R.signal}>
        B
      </text>
      <line x1={pToX(d.bLo)} y1={184} x2={pToX(d.bHi)} y2={184} stroke={R.signal} strokeWidth={5} strokeLinecap="round" opacity={0.45} />
      <circle cx={pToX(d.b)} cy={184} r={5.5} fill={R.signal} />
      <text x={clamp(pToX(d.b), 110, 340)} y={172} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.signal}>
        {Math.round(d.b * 100)}% (between {Math.round(d.bLo * 100)} and {Math.round(d.bHi * 100)})
      </text>

      {/* Bottom-left: 200-Lab Monte Carlo Histogram */}
      <rect x={36} y={240} width={368} height={148} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.2} />
      <text x={220} y={260} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={700} fill={R.ink}>
        The same test repeated 200 times: B minus A
      </text>
      {mc.bins.map((count, i) => {
        const x = HX0 + i * binW;
        const h = (count / maxBin) * 84;
        const binCenterPp = -32.5 + i * 5;
        const col = binCenterPp >= 0 ? R.signal : R.error;
        return (
          <rect
            key={i}
            x={x + 1.5}
            y={HY1 - h}
            width={binW - 3}
            height={Math.max(1.5, h)}
            rx={2}
            fill={col}
            opacity={0.82}
          />
        );
      })}
      <line x1={HX0 + 7 * binW} y1={270} x2={HX0 + 7 * binW} y2={HY1} stroke={R.ink} strokeWidth={1.4} strokeDasharray="3 3" />
      <text x={HX0 + 7 * binW} y={379} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.world}>
        no difference
      </text>

      {/* Right panel: Statistical Power Curve */}
      <rect x={412} y={102} width={272} height={286} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.2} />
      <text x={548} y={124} textAnchor="middle" fontFamily={MONO} fontSize={12.5} fontWeight={700} fill={R.ink}>
        Chance to notice the difference
      </text>
      <line x1={PX0} y1={powToY(0.8)} x2={PX1} y2={powToY(0.8)} stroke={R.goal} strokeWidth={1.5} strokeDasharray="4 3" />
      <line x1={PX0} y1={PY0} x2={PX0} y2={PY1} stroke={R.line} strokeWidth={1.6} />
      <line x1={PX0} y1={PY1} x2={PX1} y2={PY1} stroke={R.line} strokeWidth={1.6} />
      {[0.25, 0.5, 0.8, 1].map((pw) => (
        <text key={pw} x={PX0 - 6} y={powToY(pw) + 4} textAnchor="end" fontFamily={MONO} fontSize={12} fill={R.world}>
          {Math.round(pw * 100)}%
        </text>
      ))}
      <path d={powPath} fill="none" stroke={R.signal} strokeWidth={2.8} />
      <line x1={nToX(clamp(trials, 10, 200))} y1={PY0} x2={nToX(clamp(trials, 10, 200))} y2={PY1} stroke={R.plan} strokeWidth={1.5} strokeDasharray="3 3" />
      <circle cx={nToX(clamp(trials, 10, 200))} cy={powToY(curPower)} r={6} fill={curPower >= 0.8 ? R.goal : R.plan} stroke={R.card} strokeWidth={1.8} />
      <text x={548} y={376} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={curPower >= 0.8 ? R.goal : R.error}>
        {trials} trials: {Math.round(curPower * 100)}%
      </text>

      <Readout
        rows={[
          { label: "trials", value: `${trials} per policy` },
          { label: "B minus A", value: `${pctB - pctA >= 0 ? "+" : ""}${pctB - pctA} points (z = ${zStat.toFixed(2)})` },
          { label: "result", value: pctB <= pctA ? `B wins by chance: ${mc.falseSota} of 200` : significant ? "clear difference" : "could be chance", color: pctB <= pctA ? R.error : significant ? R.goal : R.error },
        ]}
      />
      <Legend
        items={[
          { color: R.plan, label: "policy A, 95% range" },
          { color: R.signal, label: "policy B, 95% range" },
          { color: R.goal, label: "usual goal: 80%", dash: true },
        ]}
      />
      <text x={360} y={424} textAnchor="middle" fontFamily={MONO} fontSize={12.5} fill={significant ? R.world : R.error}>
        {pctB <= pctA
            ? `B is not better, and yet it looks clearly better in ${mc.falseSota} of 200 tests.`
            : significant
              ? `With ${trials} trials, ${mc.sigWins} of 200 tests show a clear difference.`
              : `With so few trials, only ${mc.sigWins} of 200 tests show a clear difference.`}
      </text>
    </Stage>
  );
}

// ===========================================================================
// Fig 12.3 · Making the model fast enough
// ===========================================================================

export function Fm12_3() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [kv, setKv] = useState(false);
  const [fp8, setFp8] = useState(false);
  const [distill, setDistill] = useState(false);
  const [ahead, setAhead] = useState(false);
  const [int4Expert, setInt4Expert] = useState(false);
  const [playing, setPlaying] = useState(true);
  const [phase, setPhase] = useState(0);

  const encMs = fp8 ? 9 : 18;
  // Computing in the background needs stored results, so it only counts together with the cache
  const background = kv && ahead;
  const vlmMs = background ? 2.2 : fp8 ? 34 : 95;
  const kSteps = distill ? 2 : 10;
  const perStepBase = kv ? 2.4 : 6.8;
  const perStepMs = int4Expert ? perStepBase * 0.72 : perStepBase;
  const expMs = Math.round(kSteps * perStepMs * 10) / 10;
  const commsMs = 4;
  const totalMs = Math.round((encMs + vlmMs + expMs + commsMs) * 10) / 10;
  const hz = 1000 / totalMs;
  const fmtMs = (ms: number) => (Number.isInteger(ms) && ms !== 20 ? String(ms) : ms.toFixed(1));

  const [disp, setDisp] = useState({ enc: encMs, vlm: vlmMs, exp: expMs, comms: commsMs, total: totalMs });

  useRafLoop(
    (dt) => {
      setDisp((d) => ({
        enc: approach(d.enc, encMs, 0.22, dt),
        vlm: approach(d.vlm, vlmMs, 0.22, dt),
        exp: approach(d.exp, expMs, 0.22, dt),
        comms: approach(d.comms, commsMs, 0.22, dt),
        total: approach(d.total, totalMs, 0.22, dt),
      }));
      setPhase((p) => (p + dt * 1.4) % (Math.PI * 2));
    },
    { playing: playing && inView && !reduced },
  );

  const cur = reduced ? { enc: encMs, vlm: vlmMs, exp: expMs, comms: commsMs, total: totalMs } : disp;
  const curPhase = reduced ? 0.8 : phase;

  // Top Waterfall: x: 162..662, y: 102..248
  const X0 = 162;
  const X1 = 662;
  const MAX_MS = 200;
  const msToW = (ms: number) => (clamp(ms, 0, MAX_MS) / MAX_MS) * (X1 - X0);

  const rows = [
    { label: "image encoder", ms: cur.enc, start: 0, col: R.signal, y: 112 },
    { label: background ? "stored results" : "large model", ms: cur.vlm, start: cur.enc, col: R.plan, y: 142 },
    { label: `movement, ${kSteps} steps`, ms: cur.exp, start: cur.enc + cur.vlm, col: int4Expert ? R.error : R.goal, y: 172 },
    { label: "total", ms: cur.total, start: 0, col: totalMs <= 22 && !int4Expert ? R.goal : R.error, y: 204 },
  ];

  // Bottom Oscilloscope: x: 76..662, y: 256..388
  const OX0 = 76;
  const OX1 = 662;
  const OMID = 336;
  const OAMP = 26;
  const nPts = 64;
  const phaseLag = (cur.total / 1000) * 7.2; // lag proportional to latency!
  const overshoot = clamp(1 + (cur.total - 20) / 180, 1, 1.55);

  let targetPath = "";
  let armPath = "";
  for (let i = 0; i <= nPts; i++) {
    const u = i / nPts;
    const x = OX0 + u * (OX1 - OX0);
    const theta = u * Math.PI * 3.4 + curPhase;
    const yTgt = OMID - OAMP * Math.sin(theta);
    const chatter = int4Expert ? 9 * Math.sin(u * Math.PI * 28 + curPhase * 5) : 0;
    const yArm = OMID - OAMP * overshoot * Math.sin(theta - phaseLag) + chatter;
    targetPath += `${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${yTgt.toFixed(1)} `;
    armPath += `${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${clamp(yArm, 286, 383).toFixed(1)} `;
  }

  const fastEnough = totalMs <= 22 && !int4Expert;

  return (
    <Stage
      innerRef={ref}
      title="Fig 12.3 · Making the model fast enough"
      ariaLabel={`One decision takes ${fmtMs(totalMs)} ms, ${hz.toFixed(1)} per second`}
      controls={
        <>
          <Btn
            onClick={() => {
              if (kv) setAhead(false);
              setKv(!kv);
            }}
            active={kv}
          >
            Keep results (KV cache)
          </Btn>
          <Btn onClick={() => setFp8((v) => !v)} active={fp8}>
            Shorter numbers (FP8)
          </Btn>
          <Btn onClick={() => setDistill((v) => !v)} active={distill}>
            2 steps, not 10
          </Btn>
          <Btn
            onClick={() => {
              if (!ahead) setKv(true);
              setAhead(!ahead);
            }}
            active={ahead}
          >
            Compute in the background
          </Btn>
          <Btn onClick={() => setInt4Expert((v) => !v)} active={int4Expert}>
            Round the movement too (INT4)
          </Btn>
          <Btn
            onClick={() => {
              setKv(true);
              setFp8(true);
              setDistill(true);
              setAhead(true);
              setInt4Expert(false);
            }}
          >
            Best combination
          </Btn>
          <Transport
            playing={playing}
            onPlay={() => setPlaying((p) => !p)}
            onStep={() => {
              setPlaying(false);
              setPhase((p) => (p + 0.35) % (Math.PI * 2));
            }}
            onReset={() => {
              setKv(false);
              setFp8(false);
              setDistill(false);
              setAhead(false);
              setInt4Expert(false);
              setPlaying(true);
            }}
          />
        </>
      }
    >
      {/* Top waterfall panel */}
      <rect x={36} y={102} width={648} height={144} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.2} />
      {[0, 20, 50, 100, 150, 200].map((ms) => (
        <g key={ms}>
          <line
            x1={X0 + msToW(ms)}
            y1={108}
            x2={X0 + msToW(ms)}
            y2={230}
            stroke={ms === 20 ? R.goal : R.line}
            strokeWidth={ms === 20 ? 1.8 : 1}
            strokeDasharray={ms === 20 ? "4 3" : undefined}
            opacity={ms === 20 ? 0.9 : 0.35}
          />
          <text x={X0 + msToW(ms)} y={242} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={ms === 20 ? R.goal : R.world}>
            {ms === 20 ? "20 ms" : `${ms}`}
          </text>
        </g>
      ))}
      {rows.map((r) => {
        const bx = X0 + msToW(r.start);
        const bw = Math.max(4, msToW(r.ms));
        return (
          <g key={r.label}>
            <text x={X0 - 8} y={r.y + 14} textAnchor="end" fontFamily={MONO} fontSize={12} fontWeight={r.label === "total" ? 700 : 400} fill={R.ink}>
              {r.label}
            </text>
            <rect x={bx} y={r.y} width={bw} height={20} rx={2} fill={r.col} opacity={0.86} />
            <text x={bx + bw <= X0 + msToW(20) && bx + bw + 40 > X0 + msToW(20) ? X0 + msToW(20) + 6 : bx + bw + 6} y={r.y + 14} fontFamily={MONO} fontSize={12} fontWeight={600} fill={r.col}>
              {r.ms < 10 ? (Math.round(r.ms * 10) / 10).toFixed(1).replace(/\.0$/, "") : r.label === "total" && totalMs === 20 && Math.abs(r.ms - 20) < 0.05 ? "20.0" : Math.round(r.ms)} ms
            </text>
          </g>
        );
      })}

      {/* Bottom Moving-Target Oscilloscope */}
      <rect x={36} y={256} width={648} height={132} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.2} />
      <text x={52} y={276} fontFamily={MONO} fontSize={12} fontWeight={700} fill={R.ink}>
        The arm follows a moving object
      </text>
      <text x={668} y={276} textAnchor="end" fontFamily={MONO} fontSize={12} fontWeight={600} fill={int4Expert ? R.error : fastEnough ? R.goal : R.plan}>
        {int4Expert ? "the arm trembles" : fastEnough ? "close behind" : "too late"}
      </text>
      <line x1={OX0} y1={OMID} x2={OX1} y2={OMID} stroke={R.line} strokeWidth={1} opacity={0.45} />
      <path d={targetPath} fill="none" stroke={R.goal} strokeWidth={2.2} strokeDasharray="5 4" />
      <path d={armPath} fill="none" stroke={int4Expert ? R.error : R.signal} strokeWidth={2.8} />

      <Readout
        rows={[
          { label: "one decision", value: `${fmtMs(totalMs)} ms (${hz.toFixed(1)} per second)`, color: fastEnough ? R.goal : R.error },
          { label: "number format", value: `${fp8 ? "FP8" : "BF16"}, movement ${int4Expert ? "INT4" : "BF16"}`, color: int4Expert ? R.error : R.signal },
          { label: "the arm", value: int4Expert ? "trembles" : fastEnough ? "follows closely" : "is too late", color: int4Expert ? R.error : fastEnough ? R.goal : R.plan },
        ]}
      />
      <Legend
        items={[
          { color: R.goal, label: "object", dash: true },
          { color: R.signal, label: "arm" },
          { color: R.error, label: "too slow, trembling" },
        ]}
      />
      <text x={360} y={424} textAnchor="middle" fontFamily={MONO} fontSize={12.5} fill={int4Expert ? R.error : fastEnough ? R.goal : R.world}>
        {int4Expert
            ? "Rounding the movement itself too strongly makes the arm tremble."
            : fastEnough
              ? "20 ms for each decision: the arm follows the object closely."
              : `${fmtMs(totalMs)} ms for each decision: the arm comes too late and swings too far.`}
      </text>
    </Stage>
  );
}

// ===========================================================================
// Fig 12.4 · A filter that keeps the robot away from danger
// ===========================================================================

export function Fm12_4() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [alpha, setAlpha] = useState(4.0);
  const [obsR, setObsR] = useState(48);
  const [obs, setObs] = useState<[number, number]>([252, 240]);
  const [playing, setPlaying] = useState(true);
  const [stepState, setStepState] = useState({ idx: 14, acc: 0 });
  const dragging = useRef(false);

  const N = 28;
  const start: [number, number] = [74, 276];
  const goal: [number, number] = [428, 224];
  const dtStep = 0.08;

  const nomPts: [number, number][] = [];
  const safePts: [number, number][] = [];
  const nomVels: [number, number][] = [];
  const safeVels: [number, number][] = [];
  const impVels: [number, number][] = [];
  const hTrace: number[] = [];

  let sx = start[0];
  let sy = start[1];
  for (let i = 0; i <= N; i++) {
    const frac = i / N;
    const nx = lerp(start[0], goal[0], frac);
    const ny = lerp(start[1], goal[1], frac) - 42 * Math.sin(frac * Math.PI);
    nomPts.push([nx, ny]);
    safePts.push([sx, sy]);

    const nextFrac = Math.min(1, (i + 1) / N);
    const tx = lerp(start[0], goal[0], nextFrac);
    const ty = lerp(start[1], goal[1], nextFrac) - 42 * Math.sin(nextFrac * Math.PI);
    const ux = (tx - sx) * 2.3;
    const uy = (ty - sy) * 2.3;
    nomVels.push([ux, uy]);

    const dx = sx - obs[0];
    const dy = sy - obs[1];
    const dist = Math.hypot(dx, dy) || 1;
    const h = dist - obsR;
    hTrace.push(h);
    const gx = dx / dist;
    const gy = dy / dist;
    const lhs = gx * ux + gy * uy + alpha * h;
    const lambda = lhs < 0 ? -lhs : 0;
    const fx = ux + lambda * gx;
    const fy = uy + lambda * gy;
    impVels.push([lambda * gx, lambda * gy]);
    safeVels.push([fx, fy]);
    if (i < N) {
      sx = clamp(sx + fx * dtStep, 54, 444);
      sy = clamp(sy + fy * dtStep, 114, 370);
    }
  }

  useRafLoop(
    (dt) => {
      setStepState((s) => {
        const nxt = s.acc + dt;
        if (nxt >= 0.16) {
          return { idx: (s.idx + 1) % (N + 1), acc: 0 };
        }
        return { idx: s.idx, acc: nxt };
      });
    },
    { playing: playing && inView && !reduced },
  );

  const curIdx = reduced ? 14 : stepState.idx;
  const curPos = safePts[curIdx];
  const curNomV = nomVels[curIdx];
  const curSafeV = safeVels[curIdx];
  const curImpV = impVels[curIdx];
  const curH = hTrace[curIdx];
  const lambdaMag = Math.hypot(curImpV[0], curImpV[1]);
  const activeShield = lambdaMag > 1.5;

  const vScale = 0.25;

  // Right rolling h(x(t)) chart: x: 486..670, y: 142..334
  const TX0 = 492;
  const TX1 = 670;
  const TY0 = 142;
  const TY1 = 334;
  const hToY = (h: number) => TY1 - ((clamp(h, -20, 140) + 20) / 160) * (TY1 - TY0);
  const idxToX = (i: number) => TX0 + (i / N) * (TX1 - TX0);
  const hPath = hTrace.map((h, i) => `${i === 0 ? "M" : "L"} ${idxToX(i).toFixed(1)} ${hToY(h).toFixed(1)}`).join(" ");

  return (
    <Stage
      innerRef={ref}
      title="Fig 12.4 · A filter that keeps the robot away from danger"
      ariaLabel={`Distance to the forbidden area ${(curH / 100).toFixed(2)} m; the filter changes the speed by ${(lambdaMag / 100).toFixed(2)} m/s`}
      svgProps={{
        onPointerDown: (e) => {
          const [px, py] = svgPoint(e);
          if (Math.hypot(px - obs[0], py - obs[1]) <= obsR + 22) {
            dragging.current = true;
            (e.currentTarget as SVGSVGElement).setPointerCapture(e.pointerId);
          }
        },
        onPointerMove: (e) => {
          if (!dragging.current) return;
          const [px, py] = svgPoint(e);
          setObs([clamp(px, 110, 400), clamp(py, 146, 336)]);
        },
        onPointerUp: (e) => {
          dragging.current = false;
          (e.currentTarget as SVGSVGElement).releasePointerCapture(e.pointerId);
        },
      }}
      controls={
        <>
          <Slider label="boldness α" min={1} max={10} step={0.5} value={alpha} onChange={setAlpha} fmt={(v) => v.toFixed(1)} />
          <Slider label="size of the area" min={26} max={68} step={4} value={obsR} onChange={setObsR} fmt={(v) => `${v}`} />
          <Transport
            playing={playing}
            onPlay={() => setPlaying((p) => !p)}
            onStep={() => {
              setPlaying(false);
              setStepState((s) => ({ idx: (s.idx + 1) % (N + 1), acc: 0 }));
            }}
            onReset={() => {
              setObs([252, 240]);
              setAlpha(4.0);
              setObsR(48);
              setStepState({ idx: 0, acc: 0 });
              setPlaying(true);
            }}
          />
        </>
      }
    >
      {/* Left 2D workspace */}
      <rect x={36} y={102} width={418} height={286} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.2} />
      <circle cx={obs[0]} cy={obs[1]} r={obsR} fill={R.fillRed} opacity={0.68} stroke={R.error} strokeWidth={2.2} style={{ cursor: "grab" }} />
      <text x={obs[0]} y={obs[1] + 4} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={700} fill={R.error}>
        forbidden
      </text>
      <text x={obs[0]} y={obs[1] + obsR + 15} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.world}>
        drag me
      </text>

      <path d={nomPts.map((p, i) => `${i === 0 ? "M" : "L"} ${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(" ")} fill="none" stroke={R.plan} strokeWidth={2} strokeDasharray="6 4" />
      <path d={safePts.map((p, i) => `${i === 0 ? "M" : "L"} ${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(" ")} fill="none" stroke={R.signal} strokeWidth={3} />

      <circle cx={start[0]} cy={start[1]} r={5.5} fill={R.world} />
      <circle cx={goal[0]} cy={goal[1]} r={10} fill={R.fillGreen} stroke={R.goal} strokeWidth={2} />
      <text x={goal[0]} y={goal[1] - 14} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.goal}>
        goal
      </text>

      {/* 3-vector KKT decomposition: u_VLA, lambda*grad_h, u* */}
      {svgArrow(curPos[0], curPos[1], curPos[0] + curNomV[0] * vScale, curPos[1] + curNomV[1] * vScale, R.plan, 2.2, 8)}
      {activeShield &&
        svgArrow(
          curPos[0] + curNomV[0] * vScale,
          curPos[1] + curNomV[1] * vScale,
          curPos[0] + curSafeV[0] * vScale,
          curPos[1] + curSafeV[1] * vScale,
          R.error,
          2.4,
          7,
        )}
      {svgArrow(curPos[0], curPos[1], curPos[0] + curSafeV[0] * vScale, curPos[1] + curSafeV[1] * vScale, R.signal, 3, 9)}
      <circle cx={curPos[0]} cy={curPos[1]} r={7.5} fill={activeShield ? R.plan : R.signal} stroke={R.card} strokeWidth={2} />

      {/* Right panel: Rolling h(x(t)) margin trace */}
      <rect x={464} y={102} width={220} height={286} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.2} />
      <text x={574} y={124} textAnchor="middle" fontFamily={MONO} fontSize={12.5} fontWeight={700} fill={R.ink}>
        Distance h over time
      </text>
      <rect x={TX0} y={hToY(0)} width={TX1 - TX0} height={TY1 - hToY(0)} fill={R.fillRed} opacity={0.45} />
      <line x1={TX0} y1={hToY(0)} x2={TX1} y2={hToY(0)} stroke={R.error} strokeWidth={1.8} strokeDasharray="4 3" />
      <text x={TX1 - 2} y={hToY(0) + 14} textAnchor="end" fontFamily={MONO} fontSize={12} fill={R.error}>
        contact
      </text>
      <line x1={TX0} y1={TY0} x2={TX0} y2={TY1} stroke={R.line} strokeWidth={1.5} />
      <path d={hPath} fill="none" stroke={R.signal} strokeWidth={2.6} />
      <circle cx={idxToX(curIdx)} cy={hToY(curH)} r={5.5} fill={activeShield ? R.plan : R.goal} stroke={R.card} strokeWidth={1.5} />
      <text x={574} y={362} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={600} fill={activeShield ? R.error : R.goal}>
        {activeShield ? `correction ${(lambdaMag / 100).toFixed(2)} m/s` : "no correction"}
      </text>
      <text x={574} y={379} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.world}>
        smallest distance {(Math.min(...hTrace) / 100).toFixed(2)} m
      </text>

      <Readout
        rows={[
          { label: "distance h", value: `${(curH / 100).toFixed(2)} m`, color: curH >= 0 ? R.goal : R.error },
          { label: "filter", value: activeShield ? "corrects the movement" : "changes nothing", color: activeShield ? R.plan : R.goal },
          { label: "correction", value: `${(lambdaMag / 100).toFixed(2)} m/s`, color: activeShield ? R.error : R.world },
        ]}
      />
      <Legend
        items={[
          { color: R.plan, label: "what the model wants", dash: true },
          { color: R.error, label: "correction by the filter" },
          { color: R.signal, label: "what the robot does" },
        ]}
      />
      <text x={360} y={424} textAnchor="middle" fontFamily={MONO} fontSize={12.5} fill={R.world}>
        {activeShield
            ? "The filter turns the movement just enough to pass around the forbidden area."
            : "The robot is far enough away. The model decides alone."}
      </text>
    </Stage>
  );
}

// ===========================================================================
// Fig 12.5 · Holding without dropping or crushing
// ===========================================================================

type ObjId = "egg" | "mug" | "hammer";

const OBJ_DEFAULTS: Record<ObjId, { name: string; massKg: number; mu: number; fMax: number; blindForce: number }> = {
  egg: { name: "Raw egg", massKg: 0.06, mu: 0.35, fMax: 4.5, blindForce: 8.6 },
  mug: { name: "Soapy mug", massKg: 0.42, mu: 0.28, fMax: 12.0, blindForce: 4.2 },
  hammer: { name: "Heavy hammer", massKg: 1.15, mu: 0.55, fMax: 20.0, blindForce: 5.5 },
};

export function Fm12_5() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [obj, setObj] = useState<ObjId>("egg");
  const [mode, setMode] = useState<"vision" | "tactile">("tactile");
  const [massKg, setMassKg] = useState(0.06);
  const [mu, setMu] = useState(0.35);
  const [kp, setKp] = useState(1.0);
  const [playing, setPlaying] = useState(true);
  const [phase, setPhase] = useState(0.8);

  useRafLoop(
    (dt) => {
      setPhase((p) => {
        const nxt = p + dt * 0.45;
        return nxt > 1.25 ? 0 : nxt;
      });
    },
    { playing: playing && inView && !reduced },
  );

  const spec = OBJ_DEFAULTS[obj];
  const g = 9.81;
  // Coulomb 2-finger slip floor: F_min = m*g / (2*mu)
  const fMin = Number(((massKg * g) / (2 * mu)).toFixed(2));
  const fMax = spec.fMax;
  const feasible = fMin <= fMax;

  // Tactile controller targets safe interior point; vision uses blind fixed squeeze scaled by Kp
  const tacTarget = feasible ? clamp(fMin * 1.28, fMin + 0.35, fMax * 0.86) : fMax * 0.92;
  const targetF = mode === "vision" ? spec.blindForce * kp : tacTarget;

  const t = reduced ? 0.85 : clamp(phase, 0, 1);
  // Stiffness Kp speeds rise and adds slight overshoot in vision mode
  const rate = 2.8 + kp * 2.2;
  const curF = targetF * (1 - Math.exp(-t * rate));
  const ok = curF >= fMin && curF <= fMax;
  const crushed = curF > fMax;
  const slipped = t > 0.4 && curF < fMin;

  const gx = 192;
  const gy = 242;
  const jawGap = crushed ? 24 : 36;
  const objDropY = slipped ? (t - 0.4) * 95 : 0;

  // Right force corridor: x: 398..668, y: 128..350
  const CX0 = 408;
  const CX1 = 664;
  const CY0 = 128;
  const CY1 = 348;
  const maxAxisF = 24;
  const fToY = (f: number) => CY1 - (clamp(f, 0, maxAxisF) / maxAxisF) * (CY1 - CY0);
  const tToX = (u: number) => CX0 + u * (CX1 - CX0);

  let forceCurve = "";
  for (let i = 0; i <= 32; i++) {
    const u = (i / 32) * t;
    const fVal = targetF * (1 - Math.exp(-u * rate));
    forceCurve += `${i === 0 ? "M" : "L"} ${tToX(u).toFixed(1)} ${fToY(fVal).toFixed(1)} `;
  }

  return (
    <Stage
      innerRef={ref}
      title="Fig 12.5 · Holding without dropping or crushing"
      ariaLabel={`${spec.name}, ${massKg.toFixed(2)} kg, friction ${mu.toFixed(2)}: grip force ${curF.toFixed(1)} N, at least ${fMin.toFixed(1)} N needed, at most ${fMax.toFixed(1)} N allowed`}
      controls={
        <>
          <Tabs
            options={[
              { id: "egg", label: "Raw egg" },
              { id: "mug", label: "Soapy mug" },
              { id: "hammer", label: "Heavy hammer" },
            ]}
            value={obj}
            onChange={(v) => {
              setObj(v);
              setMassKg(OBJ_DEFAULTS[v].massKg);
              setMu(OBJ_DEFAULTS[v].mu);
              setPhase(0);
            }}
          />
          <Tabs
            options={[
              { id: "vision", label: "Only cameras" },
              { id: "tactile", label: "With touch" },
            ]}
            value={mode}
            onChange={(v) => {
              setMode(v);
              setPhase(0);
            }}
          />
          <Slider label="mass" min={0.05} max={1.5} step={0.05} value={massKg} onChange={setMassKg} fmt={(v) => `${v.toFixed(2)} kg`} />
          <Slider label="friction μ" min={0.12} max={0.8} step={0.04} value={mu} onChange={setMu} fmt={(v) => v.toFixed(2)} />
          <Slider label="stiffness" min={0.4} max={1.8} step={0.2} value={kp} onChange={setKp} fmt={(v) => `${v.toFixed(1)}×`} />
          <Transport
            playing={playing}
            onPlay={() => setPlaying((p) => !p)}
            onStep={() => {
              setPlaying(false);
              setPhase((p) => (p >= 1 ? 0.15 : clamp(p + 0.2, 0, 1)));
            }}
            onReset={() => {
              setObj("egg");
              setMode("tactile");
              setMassKg(OBJ_DEFAULTS.egg.massKg);
              setMu(OBJ_DEFAULTS.egg.mu);
              setKp(1.0);
              setPhase(0);
              setPlaying(true);
            }}
          />
        </>
      }
    >
      {/* Left gripper + object */}
      <rect x={36} y={102} width={312} height={286} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.2} />
      <text x={192} y={376} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.world}>
        {mode === "tactile" ? "feels when the object slips" : "always squeezes in the same way"}
      </text>

      {obj === "egg" ? (
        <ellipse
          cx={gx}
          cy={gy + objDropY}
          rx={crushed ? 21 : 28}
          ry={35}
          fill={crushed ? R.fillRed : R.fillAmber}
          stroke={crushed ? R.error : R.plan}
          strokeWidth={2.5}
        />
      ) : obj === "mug" ? (
        <rect
          x={gx - 28}
          y={gy - 30 + objDropY}
          width={56}
          height={64}
          rx={2}
          fill={slipped ? R.fillRed : R.fillBlue}
          stroke={slipped ? R.error : R.signal}
          strokeWidth={2.5}
        />
      ) : (
        <g transform={`translate(0 ${objDropY})`}>
          <rect x={gx - 10} y={gy - 36} width={20} height={82} rx={2} fill={R.fillAmber} stroke={R.plan} strokeWidth={2} />
          <rect x={gx - 38} y={gy - 52} width={76} height={24} rx={2} fill={R.world} stroke={R.ink} strokeWidth={2} />
        </g>
      )}

      <rect x={gx - jawGap - 16} y={gy - 26} width={14} height={54} rx={2} fill={R.ink} />
      <rect x={gx + jawGap + 2} y={gy - 26} width={14} height={54} rx={2} fill={R.ink} />
      {mode === "tactile" && (
        <>
          <rect x={gx - jawGap - 4} y={gy - 20} width={5} height={42} rx={2} fill={R.goal} />
          <rect x={gx + jawGap - 1} y={gy - 20} width={5} height={42} rx={2} fill={R.goal} />
        </>
      )}
      {crushed && (
        <path d={`M ${gx - 8} ${gy - 14} L ${gx + 4} ${gy} L ${gx - 6} ${gy + 16}`} fill="none" stroke={R.error} strokeWidth={2.2} />
      )}
      {(crushed || slipped) && (
        <text x={gx} y={132} textAnchor="middle" fontFamily={MONO} fontSize={12.5} fontWeight={700} fill={R.error}>
          {crushed ? "crushed" : "slips"}
        </text>
      )}
      {ok && t > 0.45 && (
        <text x={gx} y={132} textAnchor="middle" fontFamily={MONO} fontSize={12.5} fontWeight={700} fill={R.goal}>
          held safely
        </text>
      )}

      {/* Right: grip force corridor */}
      <rect x={358} y={102} width={326} height={286} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.2} />
      {feasible && (
        <rect
          x={CX0}
          y={fToY(fMax)}
          width={CX1 - CX0}
          height={Math.max(0, fToY(fMin) - fToY(fMax))}
          fill={R.fillGreen}
          opacity={0.42}
        />
      )}
      <line x1={CX0} y1={fToY(fMax)} x2={CX1} y2={fToY(fMax)} stroke={R.error} strokeWidth={2} strokeDasharray="5 4" />
      <line x1={CX0} y1={fToY(fMin)} x2={CX1} y2={fToY(fMin)} stroke={R.plan} strokeWidth={2} strokeDasharray="5 4" />
      <text x={CX1 - 4} y={fToY(fMax) + (feasible ? -6 : 15)} textAnchor="end" fontFamily={MONO} fontSize={12} fill={R.error}>
        breaks above {fMax.toFixed(1)} N
      </text>
      <text x={CX1 - 4} y={!feasible ? fToY(fMin) - 6 : fToY(fMin) + 15 > CY1 - 2 ? CY1 + 14 : fToY(fMin) + 15} textAnchor="end" fontFamily={MONO} fontSize={12} fill={R.plan}>
        slips below {fMin.toFixed(1)} N
      </text>

      <line x1={CX0} y1={CY0} x2={CX0} y2={CY1} stroke={R.line} strokeWidth={1.6} />
      <line x1={CX0} y1={CY1} x2={CX1} y2={CY1} stroke={R.line} strokeWidth={1.6} />
      <text x={CX0 - 6} y={CY0 + 6} textAnchor="end" fontFamily={MONO} fontSize={12} fill={R.world}>
        24 N
      </text>
      <text x={CX0 - 6} y={CY1 + 4} textAnchor="end" fontFamily={MONO} fontSize={12} fill={R.world}>
        0 N
      </text>
      <text x={(CX0 + CX1) / 2} y={376} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.world}>
        time
      </text>

      <path d={forceCurve} fill="none" stroke={ok ? R.signal : R.error} strokeWidth={3} />
      <circle cx={tToX(t)} cy={fToY(curF)} r={5.5} fill={ok ? R.signal : R.error} />

      <Readout
        rows={[
          { label: "object", value: `${spec.name}, ${massKg.toFixed(2)} kg` },
          { label: "safe force", value: feasible ? `${fMin.toFixed(1)} to ${fMax.toFixed(1)} N` : "none", color: feasible ? R.goal : R.error },
          { label: "grip force", value: `${curF.toFixed(1)} N${crushed ? ", too strong" : slipped ? ", too weak" : ""}`, color: ok ? R.goal : R.error },
        ]}
      />
      <Legend
        items={[
          { color: R.error, label: "object breaks", dash: true },
          { color: R.plan, label: "object slips", dash: true },
          { color: R.signal, label: "grip force" },
        ]}
      />
      <text x={360} y={424} textAnchor="middle" fontFamily={MONO} fontSize={12.5} fill={!feasible || !ok ? R.error : R.world}>
        {!feasible
            ? "Too heavy and too slippery: the force needed to hold the object would break it."
            : mode === "tactile"
              ? "The fingers feel the object and choose a force between slipping and breaking."
              : "A camera cannot see weight or friction, so the force is only a guess."}
      </text>
    </Stage>
  );
}

// ===========================================================================
// Fig 12.6 · All parts working together
// ===========================================================================

type PerturbationId = "none" | "glare" | "obstacle" | "hand" | "slip";

const STACK_NODES = [
  { id: "enc", x: 46, y: 112, w: 190, h: 58, title: "1. Senses", sub: "cameras, touch, joints", rate: "50 Hz", col: R.signal },
  { id: "s2", x: 265, y: 112, w: 190, h: 58, title: "2. Slow thinking", sub: "plans, notices surprises", rate: "8 Hz", col: R.plan },
  { id: "s1", x: 484, y: 112, w: 190, h: 58, title: "3. Fast movement", sub: "short action sequences", rate: "50 Hz", col: R.signal },
  { id: "cbf", x: 484, y: 194, w: 190, h: 58, title: "4. Safety filter", sub: "distance and force", rate: "1 kHz", col: R.error },
  { id: "bot", x: 265, y: 194, w: 190, h: 58, title: "5. Robot", sub: "arm and gripper", rate: "moves", col: R.goal },
  { id: "recap", x: 46, y: 194, w: 190, h: 58, title: "6. Learning", sub: "labels every attempt", rate: "later", col: R.goal },
] as const;

const PERTURB_META: Record<
  PerturbationId,
  { label: string; activeNodes: string[]; summary: string; recapTag: string; wmSpike: number; cbfSpike: number; slipSpike: number }
> = {
  none: {
    label: "All is normal",
    activeNodes: ["enc", "s1", "bot"],
    summary: "The fast part moves the robot. The safety filter has nothing to do.",
    recapTag: "1, quick and smooth",
    wmSpike: 0.14,
    cbfSpike: 0.02,
    slipSpike: 0.1,
  },
  glare: {
    label: "Poor light",
    activeNodes: ["enc", "s2", "s1", "recap"],
    summary: "The images are unexpected. The slow part looks again, and the filter becomes more careful.",
    recapTag: "0, slow",
    wmSpike: 0.88,
    cbfSpike: 0.25,
    slipSpike: 0.16,
  },
  obstacle: {
    label: "Moving obstacle",
    activeNodes: ["enc", "s2", "s1", "cbf", "bot"],
    summary: "The safety filter bends the path around the moving obstacle.",
    recapTag: "1, safe detour",
    wmSpike: 0.56,
    cbfSpike: 0.84,
    slipSpike: 0.14,
  },
  hand: {
    label: "A hand appears",
    activeNodes: ["enc", "cbf", "bot", "recap"],
    summary: "A human hand comes close. The safety filter stops the approach.",
    recapTag: "1, safe stop",
    wmSpike: 0.72,
    cbfSpike: 0.96,
    slipSpike: 0.12,
  },
  slip: {
    label: "Slippery object",
    activeNodes: ["enc", "s1", "cbf", "bot", "recap"],
    summary: "The fingertips feel the object slip, and the gripper holds it more firmly.",
    recapTag: "1, saved the object",
    wmSpike: 0.34,
    cbfSpike: 0.22,
    slipSpike: 0.92,
  },
};

export function Fm12_6() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [perturb, setPerturb] = useState<PerturbationId>("none");
  const [playing, setPlaying] = useState(true);
  const [tick, setTick] = useState(0.5);

  useRafLoop(
    (dt) => {
      setTick((t) => (t + dt * 0.65) % 10);
    },
    { playing: playing && inView && !reduced },
  );

  const meta = PERTURB_META[perturb];
  const curT = reduced ? 2.5 : tick;

  // Build 3 live scrolling oscilloscope traces in bottom telemetry console (y: 268..388)
  const TX0 = 176;
  const TX1 = 660;
  const nSamples = 40;
  const buildWave = (amp: number, freq: number, baseY: number) => {
    let path = "";
    for (let i = 0; i <= nSamples; i++) {
      const u = i / nSamples;
      const x = TX0 + u * (TX1 - TX0);
      const pulseEnv = Math.exp(-(((u - 0.68) * 4.5) ** 2));
      const val = amp * (0.35 + 0.65 * pulseEnv) * (0.7 + 0.3 * Math.sin(u * freq + curT * 4.2));
      const y = baseY - clamp(val, 0, 1) * 24;
      path += `${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)} `;
    }
    return path;
  };

  return (
    <Stage
      innerRef={ref}
      title="Fig 12.6 · All parts working together"
      ariaLabel={`${meta.label}: ${meta.summary} Label for training: ${meta.recapTag}`}
      controls={
        <>
          <Tabs
            options={[
              { id: "none", label: "All is normal" },
              { id: "glare", label: "Poor light" },
              { id: "obstacle", label: "Moving obstacle" },
              { id: "hand", label: "A hand appears" },
              { id: "slip", label: "Slippery object" },
            ]}
            value={perturb}
            onChange={setPerturb}
          />
          <Transport
            playing={playing}
            onPlay={() => setPlaying((p) => !p)}
            onStep={() => {
              setPlaying(false);
              setTick((t) => (t + 0.4) % 10);
            }}
            onReset={() => {
              setPerturb("none");
              setTick(0.5);
              setPlaying(true);
            }}
          />
        </>
      }
    >
      {/* Arrows clockwise + 50Hz KV bypass */}
      {svgArrow(238, 141, 263, 141, meta.activeNodes.includes("s2") ? R.plan : R.line, 2.2, 7)}
      {svgArrow(457, 141, 482, 141, R.signal, 2.2, 7)}
      {svgArrow(579, 172, 579, 192, R.error, 2.2, 7)}
      {svgArrow(482, 223, 457, 223, R.goal, 2.2, 7)}
      {svgArrow(263, 223, 238, 223, meta.activeNodes.includes("recap") ? R.goal : R.line, 2.2, 7)}
      {svgArrow(141, 192, 141, 172, R.signal, 2.2, 7)}
      <path d="M 141 110 Q 360 92 579 110" fill="none" stroke={R.signal} strokeWidth={1.8} strokeDasharray="4 3" />

      {/* 6 Stack Modules */}
      {STACK_NODES.map((n) => {
        const active = meta.activeNodes.includes(n.id);
        return (
          <g key={n.id}>
            <rect
              x={n.x}
              y={n.y}
              width={n.w}
              height={n.h}
              rx={2}
              fill={active ? R.fillBlue : R.card}
              stroke={active ? n.col : R.line}
              strokeWidth={active ? 2.4 : 1.2}
              opacity={active ? 1 : 0.48}
            />
            <text x={n.x + n.w / 2} y={n.y + 21} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={700} fill={R.ink}>
              {n.title}
            </text>
            <text x={n.x + n.w / 2} y={n.y + 39} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.world}>
              {n.sub}
            </text>
            <text x={n.x + n.w / 2} y={n.y + 53} textAnchor="middle" fontFamily={MONO} fontSize={12} fontWeight={600} fill={n.col}>
              {n.rate}
            </text>
          </g>
        );
      })}

      {/* Bottom Live Telemetry Oscilloscope Console */}
      <rect x={36} y={266} width={648} height={122} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.2} />
      {[
        { label: "surprise", y: 298, amp: meta.wmSpike, freq: 10, col: R.plan },
        { label: "filter corrects", y: 334, amp: meta.cbfSpike, freq: 14, col: R.error },
        { label: "slipping", y: 370, amp: meta.slipSpike, freq: 18, col: R.signal },
      ].map((tr) => (
        <g key={tr.label}>
          <text x={TX0 - 12} y={tr.y - 4} textAnchor="end" fontFamily={MONO} fontSize={12} fontWeight={600} fill={tr.col}>
            {tr.label}
          </text>
          <line x1={TX0} y1={tr.y} x2={TX1} y2={tr.y} stroke={R.line} strokeWidth={1} opacity={0.45} />
          <path d={buildWave(tr.amp, tr.freq, tr.y)} fill="none" stroke={tr.col} strokeWidth={2.4} />
        </g>
      ))}

      <Readout
        rows={[
          { label: "situation", value: meta.label, color: perturb === "none" ? R.goal : R.error },
          { label: "training label", value: meta.recapTag, color: perturb === "glare" ? R.plan : R.goal },
          { label: "strength", value: `filter ${(meta.cbfSpike * 100).toFixed(0)}%, surprise ${(meta.wmSpike * 100).toFixed(0)}%`, color: R.signal },
        ]}
      />
      <Legend
        items={[
          { color: R.signal, label: "movement and touch" },
          { color: R.plan, label: "slow thinking" },
          { color: R.error, label: "safety filter" },
        ]}
      />
      <text x={360} y={424} textAnchor="middle" fontFamily={MONO} fontSize={12.5} fill={perturb === "none" ? R.world : R.ink}>
        {meta.summary}
      </text>
    </Stage>
  );
}
