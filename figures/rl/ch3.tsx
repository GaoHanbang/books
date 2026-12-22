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
  clamp,
  lerp,
  mulberry32,
  Legend,
  Readout,
  Transport,
} from "../kit";

// ===========================================================================
// Chapter 3 · Learning from old experience
// Six interactive figures (rrl-3-1 .. rrl-3-6).
// ===========================================================================

function sampleNormal(rng: () => number): number {
  const u1 = Math.max(rng(), 1e-6);
  const u2 = rng();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

function softplus(x: number): number {
  if (x > 20) return x;
  if (x < -20) return Math.exp(x);
  return Math.log(1 + Math.exp(x));
}

// ---------------------------------------------------------------------------
// Fig 3.1 · An actor that trusts its critic too much
// ---------------------------------------------------------------------------
export function Rrl3_1() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [noise, setNoise] = useState(0.45);
  const [clipC, setClipC] = useState(0.32);
  const [useClipMin, setUseClipMin] = useState(true);
  const [useSmooth, setUseSmooth] = useState(true);
  const [useDelay, setUseDelay] = useState(true);
  const [playing, toggle] = useReducer((p) => !p, true);
  const [step, setStep] = useState(42);

  useRafLoop(
    (dt) => setStep((s) => (s + dt * 24) % 120),
    { playing: playing && inView && !reduced },
  );

  const tStep = reduced ? 85 : step;

  // True Q*(s, a) for a in [-1, 1]: safe broad optimum near a = -0.38, sharp cliff peak near a = +0.62
  const trueQ = (a: number) => {
    const safeBroad = 1.62 * Math.exp(-Math.pow((a + 0.38) / 0.36, 2));
    const narrowPeak = 1.42 * Math.exp(-Math.pow((a - 0.62) / 0.11, 2));
    const cliffDrop = a > 0.72 ? -1.4 * Math.pow((a - 0.72) / 0.28, 2) : 0;
    return safeBroad + narrowPeak + cliffDrop - 0.18 * a * a;
  };

  const curveData = useMemo(() => {
    const N = 81;
    const rng = mulberry32(3101 + Math.round(noise * 100));
    const pts: {
      a: number;
      qTrue: number;
      q1: number;
      q2: number;
      qMin: number;
      qSmooth: number;
    }[] = [];

    // Generate smooth correlated noise + sharp overestimation spike near cliff a = +0.66
    const raw1: number[] = [];
    const raw2: number[] = [];
    for (let i = 0; i < N; i++) {
      const a = -1 + (2 * i) / (N - 1);
      const spike = 0.85 * noise * Math.exp(-Math.pow((a - 0.66) / 0.09, 2));
      const bias = 0.24 * noise * (1 + 0.5 * Math.sin(a * 5.2));
      raw1.push(bias + spike + sampleNormal(rng) * noise * 0.22);
      raw2.push(bias * 0.75 + spike * 0.65 + sampleNormal(rng) * noise * 0.22);
    }

    // Light spatial smoothing on raw approximation error so curves look like MLP critics
    const filt = (arr: number[], idx: number) => {
      let s = 0;
      let w = 0;
      for (let k = -2; k <= 2; k++) {
        const j = clamp(idx + k, 0, N - 1);
        const wt = 3 - Math.abs(k);
        s += arr[j] * wt;
        w += wt;
      }
      return s / w;
    };

    for (let i = 0; i < N; i++) {
      const a = -1 + (2 * i) / (N - 1);
      const qt = trueQ(a);
      const q1 = qt + filt(raw1, i);
      const q2 = qt + filt(raw2, i);
      const qMin = useClipMin ? Math.min(q1, q2) : q1;
      pts.push({ a, qTrue: qt, q1, q2, qMin, qSmooth: qMin });
    }

    // Apply target policy smoothing convolution over clip [-clipC, +clipC]
    for (let i = 0; i < N; i++) {
      if (!useSmooth || clipC <= 0.02) {
        pts[i].qSmooth = pts[i].qMin;
        continue;
      }
      let acc = 0;
      let wtSum = 0;
      for (let j = 0; j < N; j++) {
        const da = pts[j].a - pts[i].a;
        if (Math.abs(da) <= clipC) {
          const wt = Math.exp(-Math.pow(da / (clipC * 0.55), 2));
          acc += pts[j].qMin * wt;
          wtSum += wt;
        }
      }
      pts[i].qSmooth = acc / (wtSum || 1);
    }

    // Find perceived argmax for DDPG (q1) and active config (qSmooth)
    let ddpgBest = pts[0];
    let activeBest = pts[0];
    for (const p of pts) {
      if (p.q1 > ddpgBest.q1) ddpgBest = p;
      if (p.qSmooth > activeBest.qSmooth) activeBest = p;
    }

    // Simulate 120 Bellman training steps for DDPG vs active TD3 configuration
    const hist: { k: number; ddpgEst: number; ddpgRet: number; td3Est: number; td3Ret: number }[] = [];
    let dEst = 0.4;
    let tEst = 0.4;
    const delayGain = useDelay ? 1.0 : 1.45;
    const clipMit = useClipMin ? 0.25 : 0.92;
    const smoothMit = useSmooth ? clamp(1 - clipC * 1.4, 0.35, 1) : 1.0;

    for (let k = 0; k <= 120; k += 4) {
      const prog = k / 120;
      const ddpgBias = noise * 1.85 * Math.pow(prog, 0.85);
      dEst = lerp(dEst, trueQ(ddpgBest.a) + ddpgBias, 0.18);
      const ddpgRet = lerp(0.15, trueQ(ddpgBest.a) - noise * 0.35, 1 - Math.exp(-prog * 3.1));

      const residualBias = noise * 0.35 * clipMit * smoothMit * delayGain;
      const targetRet = trueQ(activeBest.a) + (useDelay ? 0.05 : -0.18 * noise);
      tEst = lerp(tEst, targetRet + residualBias * (useClipMin ? -0.15 : 1.1), 0.22);
      const td3Ret = lerp(0.15, targetRet, 1 - Math.exp(-prog * (useDelay ? 3.5 : 2.3)));

      hist.push({
        k,
        ddpgEst: clamp(dEst, -0.3, 3.4),
        ddpgRet: clamp(ddpgRet, -0.3, 2.2),
        td3Est: clamp(tEst, -0.3, 3.4),
        td3Ret: clamp(td3Ret, -0.3, 2.2),
      });
    }

    return { pts, ddpgBest, activeBest, hist };
  }, [noise, clipC, useClipMin, useSmooth, useDelay]);

  // Coordinate mappers for left Q(s,a) plot
  const lx0 = 46;
  const lx1 = 418;
  const ly0 = 96;
  const ly1 = 388;
  const mapA = (a: number) => lerp(lx0, lx1, (a + 1) / 2);
  const mapQ = (q: number) => lerp(ly1, ly0, clamp((q + 0.5) / 3.4, 0, 1));

  // Coordinate mappers for right Bellman training curve
  const rx0 = 460;
  const rx1 = 696;
  const ry0 = 132;
  const ry1 = 388;
  const mapK = (k: number) => lerp(rx0, rx1, k / 120);
  const mapH = (v: number) => lerp(ry1, ry0, clamp((v + 0.3) / 3.5, 0, 1));

  const pathFrom = (fn: (p: (typeof curveData.pts)[0]) => number) =>
    curveData.pts.map((p, i) => `${i === 0 ? "M" : "L"}${mapA(p.a).toFixed(1)},${mapQ(fn(p)).toFixed(1)}`).join(" ");

  const activeTrickCount = (useClipMin ? 1 : 0) + (useSmooth ? 1 : 0) + (useDelay ? 1 : 0);
  const curIdx = clamp(Math.floor(tStep / 4), 0, curveData.hist.length - 1);
  const curH = curveData.hist[curIdx];
  const biasGap = curH.td3Est - curH.td3Ret;

  // Actor motion along Q surface
  const actorFrac = clamp(tStep / 90, 0, 1);
  const ddpgActorA = lerp(0.05, curveData.ddpgBest.a, actorFrac);
  const activeActorA = lerp(0.05, curveData.activeBest.a, actorFrac);

  return (
    <Stage
      innerRef={ref}
      title="Fig 3.1 · An actor that trusts its critic too much"
      ariaLabel={`DDPG estimated Q ${curH.ddpgEst.toFixed(2)} vs active TD3 config ${curH.td3Est.toFixed(2)} with ${activeTrickCount} tricks active`}
      controls={
        <>
          <Transport
            playing={playing}
            onPlay={toggle}
            onStep={() => setStep((s) => (s + 12) % 120)}
            onReset={() => {
              setNoise(0.45);
              setClipC(0.32);
              setUseClipMin(true);
              setUseSmooth(true);
              setUseDelay(true);
              setStep(42);
            }}
          />
          <Slider label="Noise" min={0.05} max={0.95} step={0.05} value={noise} onChange={setNoise} fmt={(v) => v.toFixed(2)} />
          <Slider label="Smoothing width c" min={0.0} max={0.55} step={0.05} value={clipC} onChange={setClipC} fmt={(v) => v.toFixed(2)} />
          <Btn active={useClipMin} onClick={() => setUseClipMin((v) => !v)}>Smaller of two critics</Btn>
          <Btn active={useSmooth} onClick={() => setUseSmooth((v) => !v)}>Smoothing</Btn>
          <Btn active={useDelay} onClick={() => setUseDelay((v) => !v)}>Slower actor</Btn>
        </>
      }
    >
      <Readout
        y={20}
        rows={[
                    { label: "remedies on", value: `${activeTrickCount} of 3`, color: activeTrickCount === 3 ? R.goal : R.plan },
          { label: "estimated value", value: curH.td3Est.toFixed(2), color: R.signal },
          { label: "true return", value: curH.td3Ret.toFixed(2), color: R.goal },
          { label: "overestimate", value: `${biasGap >= 0 ? "+" : ""}${biasGap.toFixed(2)}`, color: Math.abs(biasGap) > 0.35 ? R.error : R.goal },
        ]}
      />
      <Legend
        x={506}
        y={24}
        items={[
          { color: R.goal, label: "true value", dash: true },
          { color: R.error, label: "single critic (DDPG)", dash: true },
          { color: R.signal, label: "critic in use" },
          { color: R.plan, label: "second critic" },
        ]}
      />

      {/* Left Plot: Continuous Action Space Q(s, a) */}
      <rect x={lx0} y={ly0} width={lx1 - lx0} height={ly1 - ly0} rx={2} fill={R.card} stroke={R.line} />
      {[0, 1, 2].map((qv) => {
        const yy = mapQ(qv);
        return (
          <g key={qv}>
            <line x1={lx0} y1={yy} x2={lx1} y2={yy} stroke={R.line} strokeDasharray="3 3" />
            <text x={lx0 - 6} y={yy + 4} textAnchor="end" fontFamily={MONO} fontSize={11} fill={R.world}>
              {qv}
            </text>
          </g>
        );
      })}
      <text x={(lx0 + lx1) / 2} y={ly1 + 29} textAnchor="middle" fontFamily={MONO} fontSize={11.5} fill={R.world}>
        Action a, from −1 to +1
      </text>
      <text x={mapA(-0.38)} y={ly0 + 18} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.goal}>
                broad, safe peak
      </text>
      <text x={mapA(0.66)} y={ly0 + 18} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.error}>
                narrow peak, then a drop
      </text>

      {/* Smoothing window bracket around active actor */}
      {useSmooth && clipC > 0.02 && (
        <rect
          x={mapA(clamp(activeActorA - clipC, -1, 1))}
          y={ly0 + 2}
          width={Math.max(4, mapA(clamp(activeActorA + clipC, -1, 1)) - mapA(clamp(activeActorA - clipC, -1, 1)))}
          height={ly1 - ly0 - 4}
          fill={R.signal}
          opacity={0.09}
        />
      )}

      <path d={pathFrom((p) => p.q1)} fill="none" stroke={R.error} strokeWidth={1.6} strokeDasharray="4 3" opacity={0.85} />
      <path d={pathFrom((p) => p.q2)} fill="none" stroke={R.plan} strokeWidth={1.6} opacity={0.7} />
      <path d={pathFrom((p) => p.qTrue)} fill="none" stroke={R.goal} strokeWidth={2.2} strokeDasharray="5 3" />
      <path d={pathFrom((p) => p.qSmooth)} fill="none" stroke={R.signal} strokeWidth={2.8} />

      {/* Actor markers */}
      <circle cx={mapA(ddpgActorA)} cy={mapQ(trueQ(ddpgActorA))} r={5.5} fill={R.error} stroke={R.card} strokeWidth={1.5} />
      <text x={mapA(ddpgActorA)} y={mapQ(trueQ(ddpgActorA)) + 19} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.error} stroke={R.card} strokeWidth={3} paintOrder="stroke">
                DDPG
      </text>

      <circle cx={mapA(activeActorA)} cy={mapQ(trueQ(activeActorA))} r={6.5} fill={R.signal} stroke={R.card} strokeWidth={1.8} />
      <text x={mapA(activeActorA)} y={mapQ(trueQ(activeActorA)) + 20} textAnchor="middle" fontFamily={MONO} fontSize={11} fontWeight={700} fill={R.signal} stroke={R.card} strokeWidth={3} paintOrder="stroke">
                in use
      </text>

      {/* Action axis ticks & collision danger zone shading */}
      <rect x={mapA(0.72)} y={ly0 + 2} width={lx1 - mapA(0.72) - 2} height={ly1 - ly0 - 4} fill={R.fillRed} opacity={0.28} />
      {[-1, -0.5, 0, 0.5, 1].map((av) => (
        <g key={av}>
          <line x1={mapA(av)} y1={ly1} x2={mapA(av)} y2={ly1 + 4} stroke={R.world} />
          <text x={mapA(av)} y={ly1 + 13} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.world}>
            {av.toFixed(1)}
          </text>
        </g>
      ))}

      {/* Right Plot: Bellman Overestimation Over Training Steps */}
      <rect x={rx0} y={ry0} width={rx1 - rx0} height={ry1 - ry0} rx={2} fill={R.card} stroke={R.line} />
      {[0, 1, 2, 3].map((hv) => {
        const yy = mapH(hv);
        return (
          <g key={hv}>
            <line x1={rx0} y1={yy} x2={rx1} y2={yy} stroke={R.line} strokeDasharray="3 3" />
            <text x={rx0 - 5} y={yy + 3} textAnchor="end" fontFamily={MONO} fontSize={11} fill={R.world}>
              {hv}
            </text>
          </g>
        );
      })}
      {[0, 40, 80, 120].map((kv) => (
        <text key={kv} x={mapK(kv)} y={ry1 + 12} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.world}>
          {kv}k
        </text>
      ))}
      <text x={(rx0 + rx1) / 2} y={ry0 - 10} textAnchor="middle" fontFamily={MONO} fontSize={11.5} fill={R.ink}>
        Values after {Math.round(tStep)},000 updates
      </text>
      <text x={(rx0 + rx1) / 2} y={ry1 + 22} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.world}>
                Critic updates
      </text>

      <path
        d={curveData.hist.map((h, i) => `${i === 0 ? "M" : "L"}${mapK(h.k).toFixed(1)},${mapH(h.ddpgEst).toFixed(1)}`).join(" ")}
        fill="none"
        stroke={R.error}
        strokeWidth={1.8}
        strokeDasharray="4 3"
      />
      <path
        d={curveData.hist.map((h, i) => `${i === 0 ? "M" : "L"}${mapK(h.k).toFixed(1)},${mapH(h.td3Est).toFixed(1)}`).join(" ")}
        fill="none"
        stroke={R.signal}
        strokeWidth={2.4}
      />
      <path
        d={curveData.hist.map((h, i) => `${i === 0 ? "M" : "L"}${mapK(h.k).toFixed(1)},${mapH(h.td3Ret).toFixed(1)}`).join(" ")}
        fill="none"
        stroke={R.goal}
        strokeWidth={2.2}
        strokeDasharray="5 3"
      />

      <line x1={mapK(tStep)} y1={ry0} x2={mapK(tStep)} y2={ry1} stroke={R.ink} strokeWidth={1} strokeDasharray="2 3" opacity={0.5} />
      <circle cx={mapK(tStep)} cy={mapH(curH.ddpgEst)} r={4} fill={R.error} />
      <circle cx={mapK(tStep)} cy={mapH(curH.td3Est)} r={4.5} fill={R.signal} />
      <circle cx={mapK(tStep)} cy={mapH(curH.td3Ret)} r={4.5} fill={R.goal} />
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 3.2 · Squeezing random actions into the motor limits
// ---------------------------------------------------------------------------
export function Rrl3_2() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [mu, setMu] = useState(1.1);
  const [sigma, setSigma] = useState(0.85);
  const [includeJac, setIncludeJac] = useState(true);
  const [playing, toggle] = useReducer((p) => !p, true);
  const [phase, setPhase] = useState(0.4);

  useRafLoop(
    (dt) => setPhase((p) => (p + dt * 0.45) % 1),
    { playing: playing && inView && !reduced },
  );

  const pT = reduced ? 0.55 : phase;

  const sim = useMemo(() => {
    const rng = mulberry32(3209 + Math.round(mu * 100) + Math.round(sigma * 100));
    const samples: { xi: number; u: number; a: number }[] = [];
    for (let i = 0; i < 18; i++) {
      const xi = clamp(sampleNormal(rng), -2.4, 2.4);
      const u = mu + sigma * xi;
      const a = Math.tanh(u);
      samples.push({ xi, u, a });
    }

    // Density curves over a in [-0.985, 0.985]
    const bins = 95;
    const densityPts: { a: number; exact: number; naive: number }[] = [];
    let maxDens = 0.01;
    for (let i = 0; i < bins; i++) {
      const a = -0.982 + (1.964 * i) / (bins - 1);
      const u = Math.atanh(a);
      const gaussU = Math.exp(-0.5 * Math.pow((u - mu) / sigma, 2)) / (sigma * Math.sqrt(2 * Math.PI));
      const invJac = 1 / Math.max(1 - a * a, 0.018);
      const exact = gaussU * invJac;
      const naive = Math.exp(-0.5 * Math.pow((a - Math.tanh(mu)) / (sigma * 0.65), 2)) / (sigma * 0.65 * Math.sqrt(2 * Math.PI));
      maxDens = Math.max(maxDens, exact, naive);
      densityPts.push({ a, exact, naive });
    }

    // Monte Carlo entropy & boundary fraction + gradient comparison
    const Nmc = 400;
    let entAcc = 0;
    let pileCount = 0;
    let gradExact = 0;
    let gradNoJac = 0;
    // Toy reward landscape peaking smoothly at a* = 0.35
    const dQda = (a: number) => -3.2 * (a - 0.35);

    for (let i = 0; i < Nmc; i++) {
      const xi = sampleNormal(rng);
      const u = mu + sigma * xi;
      const a = Math.tanh(u);
      const da_du = 1 - a * a;
      const logGauss = -0.5 * Math.pow((u - mu) / sigma, 2) - Math.log(sigma * Math.sqrt(2 * Math.PI));
      const logJac = 2 * (Math.log(2) - u - softplus(-2 * u));
      const logPi = logGauss - (includeJac ? logJac : 0);
      entAcc += -logPi;
      if (Math.abs(a) > 0.92) pileCount++;

      // Pathwise gradient d/dmu [ Q(a) - alpha * logPi ], alpha = 0.25
      const alpha = 0.25;
      // logPi = logGauss - log(1 - tanh^2 u); logGauss is constant along the path, so
      // d(-alpha * logPi)/du = alpha * d log(1 - tanh^2 u)/du = -2 * alpha * tanh(u)
      const dLogJac_du = -2 * a;
      gradExact += dQda(a) * da_du + alpha * dLogJac_du;
      gradNoJac += dQda(a) * da_du;
    }

    return {
      samples,
      densityPts,
      maxDens: clamp(maxDens, 0.8, 5.5),
      entropy: entAcc / Nmc,
      pilePct: (pileCount / Nmc) * 100,
      gradExact: gradExact / Nmc,
      gradNoJac: gradNoJac / Nmc,
    };
  }, [mu, sigma, includeJac]);

  // Left panel: u -> a = tanh(u) squash curve
  const lx0 = 42;
  const lx1 = 336;
  const ly0 = 104;
  const ly1 = 382;
  const mapU = (u: number) => lerp(lx0, lx1, clamp((u + 4) / 8, 0, 1));
  const mapA_y = (a: number) => lerp(ly1, ly0, (a + 1) / 2);

  // Right-top panel: Warped density pi(a|s)
  const dx0 = 384;
  const dx1 = 696;
  const dy0 = 86;
  const dy1 = 248;
  const mapA_x = (a: number) => lerp(dx0, dx1, (a + 1) / 2);
  const mapP = (p: number) => lerp(dy1, dy0 + 16, clamp(p / sim.maxDens, 0, 1));

  // Right-bottom panel: Gradient & Jacobian comparison
  const gx0 = 384;
  const gx1 = 696;
  const gy0 = 274;
  const gy1 = 402;
  const activeGrad = includeJac ? sim.gradExact : sim.gradNoJac;

  return (
    <Stage
      innerRef={ref}
      title="Fig 3.2 · Squeezing random actions into the motor limits"
      ariaLabel={`At mu=${mu.toFixed(2)}, sigma=${sigma.toFixed(2)}, boundary piling ${sim.pilePct.toFixed(0)}% and entropy ${sim.entropy.toFixed(2)}`}
      controls={
        <>
          <Transport
            playing={playing}
            onPlay={toggle}
            onStep={() => setPhase((p) => (p + 0.12) % 1)}
            onReset={() => {
              setMu(1.1);
              setSigma(0.85);
              setIncludeJac(true);
              setPhase(0.4);
            }}
          />
          <Slider label="Mean μ" min={-2.2} max={2.2} step={0.1} value={mu} onChange={setMu} fmt={(v) => v.toFixed(1)} />
          <Slider label="Spread σ" min={0.25} max={1.8} step={0.05} value={sigma} onChange={setSigma} fmt={(v) => v.toFixed(2)} />
          <Btn active={includeJac} onClick={() => setIncludeJac((v) => !v)}>
            {includeJac ? "Correction: on" : "Correction: off"}
          </Btn>
        </>
      }
    >
      <Readout
        rows={[
          { label: "entropy", value: sim.entropy.toFixed(2), color: includeJac ? R.signal : R.error },
          { label: "near a limit", value: `${sim.pilePct.toFixed(0)}%`, color: sim.pilePct > 35 ? R.error : R.goal },
          { label: "slope for μ", value: `${activeGrad >= 0 ? "+" : ""}${activeGrad.toFixed(2)}`, color: includeJac ? R.goal : R.plan },
        ]}
      />
      <Legend
        x={510}
        y={24}
        items={[
          { color: R.signal, label: "corrected density" },
          { color: R.error, label: "without correction", dash: true },
          { color: R.plan, label: "samples and their bell curve" },
        ]}
      />

      {/* Left Panel: u = mu + sigma*xi -> a = tanh(u) */}
      <rect x={lx0} y={ly0} width={lx1 - lx0} height={ly1 - ly0} rx={2} fill={R.card} stroke={R.line} />
      <line x1={lx0} y1={mapA_y(0)} x2={lx1} y2={mapA_y(0)} stroke={R.line} />
      <line x1={mapU(0)} y1={ly0} x2={mapU(0)} y2={ly1} stroke={R.line} />
      <line x1={lx0} y1={mapA_y(1)} x2={lx1} y2={mapA_y(1)} stroke={R.error} strokeDasharray="3 3" opacity={0.5} />
      <line x1={lx0} y1={mapA_y(-1)} x2={lx1} y2={mapA_y(-1)} stroke={R.error} strokeDasharray="3 3" opacity={0.5} />
      <text x={lx0 + 6} y={mapA_y(1) + 12} fontFamily={MONO} fontSize={11} fill={R.error}>upper limit</text>
      <text x={lx0 + 6} y={mapA_y(-1) - 4} fontFamily={MONO} fontSize={11} fill={R.error}>lower limit</text>
      <text x={(lx0 + lx1) / 2} y={ly1 + 29} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.world}>
        Unlimited command u = μ + σξ
      </text>

      {/* Pre-squash Gaussian bell along bottom of left plot */}
      <path
        d={Array.from({ length: 65 }, (_, i) => {
          const u = -4 + (8 * i) / 64;
          const g = Math.exp(-0.5 * Math.pow((u - mu) / sigma, 2));
          return `${i === 0 ? "M" : "L"}${mapU(u).toFixed(1)},${(ly1 - g * 68).toFixed(1)}`;
        }).join(" ")}
        fill="none"
        stroke={R.plan}
        strokeWidth={2}
        opacity={0.75}
      />
      {/* u-axis ticks */}
      {[-4, -2, 0, 2, 4].map((uv) => (
        <g key={uv}>
          <line x1={mapU(uv)} y1={ly1} x2={mapU(uv)} y2={ly1 + 4} stroke={R.world} />
          <text x={mapU(uv)} y={ly1 + 12} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.world}>
            {uv}
          </text>
        </g>
      ))}
      <line x1={mapU(mu)} y1={ly0 + 16} x2={mapU(mu)} y2={ly1} stroke={R.plan} strokeDasharray="3 3" opacity={0.55} />
      <text x={mapU(mu)} y={ly0 + 12} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.ink}>
                μ = {mu.toFixed(1)}
      </text>

      {/* tanh curve */}
      <path
        d={Array.from({ length: 65 }, (_, i) => {
          const u = -4 + (8 * i) / 64;
          return `${i === 0 ? "M" : "L"}${mapU(u).toFixed(1)},${mapA_y(Math.tanh(u)).toFixed(1)}`;
        }).join(" ")}
        fill="none"
        stroke={R.ink}
        strokeWidth={2.2}
      />

      {/* Animated particles sliding from u up to tanh(u) and projecting to right wall */}
      {sim.samples.slice(0, 10).map((s, idx) => {
        const localT = (pT + idx * 0.1) % 1;
        const ux = mapU(s.u);
        const ay = mapA_y(s.a);
        const curY = lerp(ly1 - 8, ay, clamp(localT * 1.6, 0, 1));
        const curX = localT > 0.62 ? lerp(ux, lx1 - 6, (localT - 0.62) / 0.38) : ux;
        return (
          <g key={idx}>
            <line x1={ux} y1={ly1 - 6} x2={ux} y2={ay} stroke={R.plan} strokeWidth={1} opacity={0.22} />
            <circle cx={curX} cy={curY} r={3.6} fill={Math.abs(s.a) > 0.92 ? R.error : R.signal} />
          </g>
        );
      })}

      {/* Right-Top Panel: Squashed Density Curve */}
      <rect x={dx0} y={dy0} width={dx1 - dx0} height={dy1 - dy0} rx={2} fill={R.card} stroke={R.line} />
      <text x={dx0 + 10} y={dy0 + 16} fontFamily={MONO} fontSize={11} fill={R.ink}>
        Density of the limited command a
      </text>
      <path
        d={sim.densityPts.map((p, i) => `${i === 0 ? "M" : "L"}${mapA_x(p.a).toFixed(1)},${mapP(p.naive).toFixed(1)}`).join(" ")}
        fill="none"
        stroke={R.error}
        strokeWidth={1.8}
        strokeDasharray="4 3"
      />
      <path
        d={
          `M${mapA_x(-0.982)},${dy1} ` +
          sim.densityPts.map((p) => `L${mapA_x(p.a).toFixed(1)},${mapP(p.exact).toFixed(1)}`).join(" ") +
          ` L${mapA_x(0.982)},${dy1} Z`
        }
        fill={R.fillBlue}
        opacity={0.45}
      />
      <path
        d={sim.densityPts.map((p, i) => `${i === 0 ? "M" : "L"}${mapA_x(p.a).toFixed(1)},${mapP(p.exact).toFixed(1)}`).join(" ")}
        fill="none"
        stroke={R.signal}
        strokeWidth={2.6}
      />
      <text x={dx0 + 8} y={dy1 + 14} fontFamily={MONO} fontSize={11} fill={R.world}>a = −1</text>
      <text x={(dx0 + dx1) / 2} y={dy1 + 14} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.world}>0</text>
      <text x={dx1 - 8} y={dy1 + 14} textAnchor="end" fontFamily={MONO} fontSize={11} fill={R.world}>a = +1</text>

      {/* Right-Bottom Panel: Pathwise Gradient Comparison */}
      <rect x={gx0} y={gy0} width={gx1 - gx0} height={gy1 - gy0} rx={2} fill={R.card} stroke={R.line} />
      <text x={gx0 + 10} y={gy0 + 18} fontFamily={MONO} fontSize={11} fill={R.ink}>
        Slope that moves the mean μ
      </text>
      {/* Center zero line */}
      <line x1={(gx0 + gx1) / 2} y1={gy0 + 32} x2={(gx0 + gx1) / 2} y2={gy1 - 24} stroke={R.line} strokeWidth={1.5} />

      {/* Exact gradient bar */}
      <text x={gx0 + 12} y={gy0 + 50} fontFamily={MONO} fontSize={11} fill={R.signal}>Corrected</text>
      <rect
        x={sim.gradExact >= 0 ? (gx0 + gx1) / 2 : (gx0 + gx1) / 2 + clamp(sim.gradExact * 26, -120, 0)}
        y={gy0 + 38}
        width={Math.abs(clamp(sim.gradExact * 26, -120, 120))}
        height={16}
        rx={2}
        fill={R.signal}
      />
      <text x={gx1 - 10} y={gy0 + 50} textAnchor="end" fontFamily={MONO} fontSize={11} fill={R.signal}>
        {sim.gradExact.toFixed(2)}
      </text>

      {/* Missing Jacobian bar */}
      <text x={gx0 + 12} y={gy0 + 82} fontFamily={MONO} fontSize={11} fill={R.error}>Uncorrected</text>
      <rect
        x={sim.gradNoJac >= 0 ? (gx0 + gx1) / 2 : (gx0 + gx1) / 2 + clamp(sim.gradNoJac * 26, -120, 0)}
        y={gy0 + 70}
        width={Math.abs(clamp(sim.gradNoJac * 26, -120, 120))}
        height={16}
        rx={2}
        fill={R.error}
        opacity={includeJac ? 0.35 : 1}
      />
      <text x={gx1 - 10} y={gy0 + 82} textAnchor="end" fontFamily={MONO} fontSize={11} fill={R.error}>
        {sim.gradNoJac.toFixed(2)}
      </text>

      <text x={(gx0 + gx1) / 2} y={gy1 - 8} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.world}>
        {includeJac
          ? "The correction keeps the mean away from the limits."
          : "Nothing stops the mean from drifting to a limit."}
      </text>
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 3.3 · Keeping two routes open
// ---------------------------------------------------------------------------
type AlphaMode = "auto" | "high" | "low";

export function Rrl3_3() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [alphaMode, setAlphaMode] = useState<AlphaMode>("auto");
  const [targetH, setTargetH] = useState(-1.2);
  const [playing, toggle] = useReducer((p) => !p, true);
  const [epoch, setEpoch] = useState(40);

  useRafLoop(
    (dt) => setEpoch((e) => (e + dt * 22) % 150),
    { playing: playing && inView && !reduced },
  );

  const curEpoch = reduced ? 95 : epoch;

  const sim = useMemo(() => {
    // Dual ascent simulation over 150 epochs
    const hist: { ep: number; alpha: number; ent: number; topShare: number }[] = [];
    let alpha = alphaMode === "high" ? 0.85 : alphaMode === "low" ? 0.02 : 0.65;
    let ent = -0.2;

    for (let ep = 0; ep <= 150; ep += 3) {
      const targetEntropyFromAlpha = (a: number) => clamp(-2.6 + 2.4 * Math.log1p(a * 4.5), -2.8, 0.3);
      if (alphaMode === "auto") {
        // Dual gradient update: decrease alpha if ent > targetH, increase if ent < targetH
        const err = ent - targetH;
        alpha = clamp(alpha * Math.exp(-0.08 * err), 0.015, 1.2);
        ent = lerp(ent, targetEntropyFromAlpha(alpha), 0.22);
      } else {
        ent = lerp(ent, targetEntropyFromAlpha(alpha), 0.18);
      }
      // Probability split between upper wide passage and lower narrow passage
      const topShare = alpha > 0.14 ? clamp(0.5 + 0.18 * (0.3 - alpha), 0.38, 0.72) : 0.92;
      hist.push({ ep, alpha, ent, topShare });
    }

    const idx = clamp(Math.floor(curEpoch / 3), 0, hist.length - 1);
    const snap = hist[idx];

    // Generate 20 deterministic trajectories through the two-passage arena
    const rng = mulberry32(3311 + Math.round(targetH * 100) + (alphaMode === "auto" ? 1 : alphaMode === "high" ? 2 : 3));
    const rollouts: { path: [number, number][]; branch: "top" | "bot" | "stuck" }[] = [];
    const spread = clamp(0.18 + snap.alpha * 0.65, 0.08, 0.85);
    const topProb = alphaMode === "low" ? 0.08 : snap.topShare;

    for (let i = 0; i < 20; i++) {
      const chooseTop = rng() < topProb;
      const jitter = sampleNormal(rng) * spread * 14;
      // Arena coordinates: x in [48..372], y in [96..388]
      const sx = 54;
      const sy = 242;
      const gx = 360;
      const gy = 242;
      const wallHit = alphaMode === "low" && i % 4 === 0;
      if (wallHit) {
        rollouts.push({
          branch: "stuck",
          path: [
            [sx, sy],
            [128, sy + jitter * 0.4],
            [184, 240 + jitter * 0.3],
            [188, 242 + jitter * 0.25],
          ],
        });
      } else if (chooseTop) {
        rollouts.push({
          branch: "top",
          path: [
            [sx, sy],
            [124, lerp(sy, 146, 0.6) + jitter * 0.4],
            [212, 138 + jitter * 0.6],
            [298, lerp(146, gy, 0.5) + jitter * 0.4],
            [gx, gy + sampleNormal(rng) * 4],
          ],
        });
      } else {
        rollouts.push({
          branch: "bot",
          path: [
            [sx, sy],
            [124, lerp(sy, 338, 0.6) + jitter * 0.4],
            [212, 342 + jitter * 0.45],
            [298, lerp(338, gy, 0.5) + jitter * 0.35],
            [gx, gy + sampleNormal(rng) * 4],
          ],
        });
      }
    }

    return { hist, snap, rollouts };
  }, [alphaMode, targetH, curEpoch]);

  // Right panels: Entropy (top) and Alpha (bottom)
  const rx0 = 412;
  const rx1 = 696;
  const ey0 = 94;
  const ey1 = 230;
  const ay0 = 264;
  const ay1 = 388;
  const mapEp = (ep: number) => lerp(rx0, rx1, ep / 150);
  const mapEnt = (h: number) => lerp(ey1, ey0 + 12, clamp((h + 3.0) / 3.4, 0, 1));
  const mapAlpha = (a: number) => lerp(ay1, ay0 + 12, clamp(a / 1.2, 0, 1));

  const entPath = sim.hist.map((p, i) => `${i === 0 ? "M" : "L"}${mapEp(p.ep).toFixed(1)},${mapEnt(p.ent).toFixed(1)}`).join(" ");
  const alphaPath = sim.hist.map((p, i) => `${i === 0 ? "M" : "L"}${mapEp(p.ep).toFixed(1)},${mapAlpha(p.alpha).toFixed(1)}`).join(" ");

  const modeCount = sim.rollouts.some((r) => r.branch === "top") && sim.rollouts.some((r) => r.branch === "bot") ? 2 : 1;

  return (
    <Stage
      innerRef={ref}
      title="Fig 3.3 · Keeping two routes open"
      ariaLabel={`At epoch ${Math.round(curEpoch)}, alpha=${sim.snap.alpha.toFixed(2)}, entropy=${sim.snap.ent.toFixed(2)} vs target ${targetH.toFixed(1)}, ${modeCount} modes explored`}
      controls={
        <>
          <Transport
            playing={playing}
            onPlay={toggle}
            onStep={() => setEpoch((e) => (e + 15) % 150)}
            onReset={() => {
              setAlphaMode("auto");
              setTargetH(-1.2);
              setEpoch(40);
            }}
          />
          <Tabs
            options={[
              { id: "auto", label: "Automatic α" },
              { id: "high", label: "High α" },
              { id: "low", label: "Low α" },
            ]}
            value={alphaMode}
            onChange={setAlphaMode}
          />
          <Slider label="Target entropy" min={-2.6} max={-0.2} step={0.2} value={targetH} onChange={setTargetH} fmt={(v) => v.toFixed(1)} />
        </>
      }
    >
      <Readout
        y={20}
        rows={[
          { label: "temperature α", value: sim.snap.alpha.toFixed(3), color: R.plan },
          { label: "entropy", value: sim.snap.ent.toFixed(2), color: R.signal },
          { label: "target entropy", value: targetH.toFixed(1), color: R.goal },
          { label: "routes in use", value: `${modeCount} of 2`, color: modeCount === 2 ? R.goal : R.error },
        ]}
      />
      <Legend
        x={506}
        y={24}
        items={[
          { color: R.signal, label: "upper route" },
          { color: R.plan, label: "lower route" },
          { color: R.error, label: "blocked" },
        ]}
      />

      {/* Left Arena: 2D Robot & Dual Passages */}
      <rect x={28} y={96} width={358} height={292} rx={2} fill={R.card} stroke={R.line} />
      {/* Central obstacle wall & side pinch obstacles */}
      <rect x={188} y={176} width={44} height={132} rx={2} fill={R.world} opacity={0.42} stroke={R.world} />
      <rect x={188} y={96} width={44} height={20} rx={2} fill={R.world} opacity={0.32} />
      <rect x={188} y={362} width={44} height={26} rx={2} fill={R.world} opacity={0.32} />
      <text x={210} y={246} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.ink}>wall</text>
      <text x={210} y={132} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.signal}>wide gap</text>
      <text x={210} y={356} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.ink}>narrow gap</text>

      {/* Rollout trajectories */}
      {sim.rollouts.map((ro, idx) => {
        const col = ro.branch === "top" ? R.signal : ro.branch === "bot" ? R.plan : R.error;
        const dStr = ro.path
          .map((pt, i) => `${i === 0 ? "M" : "L"}${pt[0].toFixed(1)},${pt[1].toFixed(1)}`)
          .join(" ");
        return <path key={idx} d={dStr} fill="none" stroke={col} strokeWidth={1.6} opacity={0.58} />;
      })}

      {/* Start Robot & Goal */}
      <circle cx={54} cy={242} r={9} fill={R.signal} stroke={R.card} strokeWidth={2} />
      <text x={54} y={266} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.ink}>start</text>
      <circle cx={360} cy={242} r={10} fill={R.goal} opacity={0.25} stroke={R.goal} strokeWidth={2} />
      <circle cx={360} cy={242} r={4} fill={R.goal} />
      <text x={360} y={266} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.goal}>goal</text>

      {/* Inset Action Mode Distribution Compass at Decision Fork */}
      <g transform="translate(88 136)">
        <circle cx={0} cy={0} r={28} fill={R.card} stroke={R.line} opacity={0.92} />
        <text x={0} y={43} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.world}>choice</text>
        <path
          d={`M0,0 L${(18 * (0.4 + sim.snap.topShare * 0.6)).toFixed(1)},${(-22 * sim.snap.topShare).toFixed(1)}`}
          stroke={R.signal}
          strokeWidth={3}
          strokeLinecap="round"
        />
        {alphaMode !== "low" && (
          <path
            d={`M0,0 L${(18 * (0.4 + (1 - sim.snap.topShare) * 0.6)).toFixed(1)},${(22 * (1 - sim.snap.topShare)).toFixed(1)}`}
            stroke={R.plan}
            strokeWidth={3}
            strokeLinecap="round"
          />
        )}
        <circle cx={0} cy={0} r={3} fill={R.ink} />
      </g>

      {/* Right-Top: Policy Entropy vs Target Entropy */}
      <rect x={rx0} y={ey0} width={rx1 - rx0} height={ey1 - ey0} rx={2} fill={R.card} stroke={R.line} />
      {[-2.5, -1.5, -0.5].map((hv) => (
        <g key={hv}>
          <line x1={rx0} y1={mapEnt(hv)} x2={rx1} y2={mapEnt(hv)} stroke={R.line} strokeDasharray="2 3" />
          <text x={rx0 - 4} y={mapEnt(hv) + 3} textAnchor="end" fontFamily={MONO} fontSize={11} fill={R.world}>
            {hv}
          </text>
        </g>
      ))}
      <text x={rx0 + 10} y={ey0 + 16} fontFamily={MONO} fontSize={11} fill={R.ink}>
        Entropy (blue) and its target (dashed)
      </text>
      <line x1={rx0} y1={mapEnt(targetH)} x2={rx1} y2={mapEnt(targetH)} stroke={R.goal} strokeWidth={1.6} strokeDasharray="5 3" />
      <path d={entPath} fill="none" stroke={R.signal} strokeWidth={2.4} />
      <line x1={mapEp(curEpoch)} y1={ey0} x2={mapEp(curEpoch)} y2={ey1} stroke={R.ink} strokeDasharray="2 3" opacity={0.45} />
      <circle cx={mapEp(curEpoch)} cy={mapEnt(sim.snap.ent)} r={4.5} fill={R.signal} />

      {/* Right-Bottom: Dual Temperature alpha(t) */}
      <rect x={rx0} y={ay0} width={rx1 - rx0} height={ay1 - ay0} rx={2} fill={R.card} stroke={R.line} />
      <text x={rx0 + 10} y={ay0 + 16} fontFamily={MONO} fontSize={11} fill={R.ink}>
        Temperature α
      </text>
      <path d={alphaPath} fill="none" stroke={R.plan} strokeWidth={2.4} />
      <line x1={mapEp(curEpoch)} y1={ay0} x2={mapEp(curEpoch)} y2={ay1} stroke={R.ink} strokeDasharray="2 3" opacity={0.45} />
      <circle cx={mapEp(curEpoch)} cy={mapAlpha(sim.snap.alpha)} r={4.5} fill={R.plan} />
      <text x={(rx0 + rx1) / 2} y={ay1 + 18} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.world}>
        Training, 0 to 150 epochs
      </text>
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 3.4 · When a critic trains too much on too little data
// ---------------------------------------------------------------------------
type CriticArch = "vanilla" | "droq" | "crossq";

export function Rrl3_4() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [utd, setUtd] = useState<"1" | "5" | "20">("20");
  const [arch, setArch] = useState<CriticArch>("droq");
  const [resetEpoch, setResetEpoch] = useState<number | null>(null);
  const [playing, toggle] = useReducer((p) => !p, true);
  const [kStep, setKStep] = useState(55);

  useRafLoop(
    (dt) => setKStep((k) => (k + dt * 16) % 100),
    { playing: playing && inView && !reduced },
  );

  const curK = reduced ? 72 : kStep;
  const utdNum = Number(utd);

  const sim = useMemo(() => {
    const pts: {
      k: number;
      qErr: number;
      dormantPct: number;
      effRank: number;
      ret: number;
    }[] = [];

    for (let k = 0; k <= 100; k += 2) {
      const effectiveK = resetEpoch !== null && k >= resetEpoch ? k - resetEpoch : k;
      const frac = effectiveK / 100;
      const totalFrac = k / 100;

      // Dormant neuron accumulation grows sharply with UTD in vanilla MLP
      const baseDormancy =
        arch === "vanilla"
          ? clamp((0.12 + 0.036 * utdNum) * (1 - Math.exp(-frac * 3.8)), 0, 0.86)
          : arch === "droq"
            ? clamp(0.06 + 0.004 * utdNum * (1 - Math.exp(-frac * 2.5)), 0, 0.22)
            : clamp(0.04 + 0.0025 * utdNum * (1 - Math.exp(-frac * 2.2)), 0, 0.16);

      const effRank = Math.round(64 * (1 - baseDormancy * 0.82));

      // Q blowup under high UTD without LayerNorm/BatchRenorm
      const qErr =
        arch === "vanilla"
          ? utdNum === 20
            ? 0.25 + 2.85 * Math.pow(frac, 1.55)
            : utdNum === 5
              ? 0.22 + 0.95 * Math.pow(frac, 1.4)
              : 0.18 + 0.12 * Math.sin(frac * 4)
          : arch === "droq"
            ? clamp(0.24 - 0.14 * (1 - Math.exp(-frac * 4)) + 0.015 * utdNum * 0.3, 0.06, 0.5)
            : clamp(0.22 - 0.15 * (1 - Math.exp(-frac * 4.5)) + 0.01 * utdNum * 0.25, 0.05, 0.4);

      // Return: UTD=20 climbs rapidly when stabilized by DroQ/CrossQ, collapses in vanilla
      const speed = utdNum === 20 ? 5.6 : utdNum === 5 ? 2.7 : 1.1;
      const rawClimb = 1 - Math.exp(-totalFrac * speed);
      const collapsePenalty =
        arch === "vanilla" && utdNum >= 5 ? clamp((qErr - 0.8) * 0.34, 0, 0.72) : 0;
      const ret = clamp((arch === "crossq" ? 0.96 : 0.93) * rawClimb - collapsePenalty, 0.04, 0.98);

      pts.push({
        k,
        qErr: clamp(qErr, 0, 3.2),
        dormantPct: baseDormancy * 100,
        effRank,
        ret,
      });
    }

    const idx = clamp(Math.floor(curK / 2), 0, pts.length - 1);
    const snap = pts[idx];

    // 64-neuron grid status
    const rng = mulberry32(3402 + Math.round(snap.dormantPct) + (arch === "vanilla" ? 1 : arch === "droq" ? 2 : 3));
    const neurons = Array.from({ length: 64 }, () => {
      const dead = rng() * 100 < snap.dormantPct;
      const act = dead ? 0 : 0.25 + rng() * 0.75;
      return { dead, act };
    });

    return { pts, snap, neurons };
  }, [utdNum, arch, resetEpoch, curK]);

  // Right stacked telemetry charts: x in [360..696]
  const px0 = 360;
  const px1 = 696;
  const mapX = (k: number) => lerp(px0, px1, k / 100);
  const pathSub = (y0: number, y1: number, fn: (p: (typeof sim.pts)[0]) => number, maxV: number) =>
    sim.pts.map((p, i) => `${i === 0 ? "M" : "L"}${mapX(p.k).toFixed(1)},${lerp(y1, y0, clamp(fn(p) / maxV, 0, 1)).toFixed(1)}`).join(" ");

  return (
    <Stage
      innerRef={ref}
      title="Fig 3.4 · When a critic trains too much on too little data"
      ariaLabel={`At UTD=${utd}, ${arch} critic has ${sim.snap.dormantPct.toFixed(0)}% dormant neurons, effective rank ${sim.snap.effRank}/64, normalized return ${sim.snap.ret.toFixed(2)}`}
      controls={
        <>
          <Transport
            playing={playing}
            onPlay={toggle}
            onStep={() => setKStep((k) => (k + 10) % 100)}
            onReset={() => {
              setUtd("20");
              setArch("droq");
              setResetEpoch(null);
              setKStep(55);
            }}
          />
          <Tabs
            options={[
              { id: "1", label: "1 update per step" },
              { id: "5", label: "5" },
              { id: "20", label: "20" },
            ]}
            value={utd}
            onChange={setUtd}
          />
          <Tabs
            options={[
              { id: "vanilla", label: "Plain SAC" },
              { id: "droq", label: "DroQ" },
              { id: "crossq", label: "CrossQ" },
            ]}
            value={arch}
            onChange={setArch}
          />
          <Btn onClick={() => setResetEpoch(Math.round(curK))}>Reset the critic</Btn>
        </>
      }
    >
      <Readout
        rows={[
          { label: "inactive units", value: `${sim.snap.dormantPct.toFixed(0)}%`, color: sim.snap.dormantPct > 35 ? R.error : R.goal },
          { label: "effective rank", value: `${sim.snap.effRank} of 64`, color: R.signal },
          { label: "value error", value: sim.snap.qErr.toFixed(2), color: sim.snap.qErr > 1.0 ? R.error : R.goal },
          { label: "score", value: `${Math.round(sim.snap.ret * 100)}%`, color: R.goal },
        ]}
      />
      <Legend
        x={510}
        y={24}
        items={[
          { color: R.error, label: "value error, inactive units" },
          { color: R.signal, label: "active units" },
          { color: R.goal, label: "score" },
        ]}
      />

      {/* Left Panel: 8x8 Neuron Plasticity Grid */}
      <rect x={24} y={108} width={314} height={292} rx={2} fill={R.card} stroke={R.line} />
      <text x={181} y={125} textAnchor="middle" fontFamily={MONO} fontSize={11.5} fill={R.ink}>
        64 units inside the critic (red: inactive)
      </text>
      {sim.neurons.map((n, idx) => {
        const col = idx % 8;
        const row = Math.floor(idx / 8);
        const cx = 62 + col * 34;
        const cy = 145 + row * 28;
        return (
          <rect
            key={idx}
            x={cx - 12}
            y={cy - 10}
            width={24}
            height={20}
            rx={2}
            fill={n.dead ? R.fillRed : R.signal}
            opacity={n.dead ? 0.9 : 0.25 + n.act * 0.72}
            stroke={n.dead ? R.error : R.signal}
            strokeWidth={n.dead ? 1.4 : 0.8}
          />
        );
      })}
      {/* Effective Rank Gauge Bar inside Left Panel */}
      <rect x={54} y={377} width={254} height={6} rx={2} fill={R.line} opacity={0.5} />
      <rect
        x={54}
        y={377}
        width={(254 * sim.snap.effRank) / 64}
        height={6}
        rx={2}
        fill={sim.snap.effRank < 36 ? R.error : R.signal}
      />
      <text x={181} y={371} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.ink}>
        Effective rank: {sim.snap.effRank} of 64
      </text>
      <text x={181} y={396} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.world}>
        {arch === "vanilla"
          ? "No normalization: units can fall silent"
          : arch === "droq"
            ? "Normalization and dropout keep units active"
            : "Joint normalization, no target network"}
      </text>

      {/* Right Panel: 3 Stacked Curves */}
      {/* 1. Q Blowup */}
      <rect x={px0} y={84} width={px1 - px0} height={92} rx={2} fill={R.card} stroke={R.line} />
      <text x={px0 + 8} y={100} fontFamily={MONO} fontSize={11} fill={R.ink}>Value error</text>
      <path d={pathSub(104, 170, (p) => p.qErr, 3.2)} fill="none" stroke={R.error} strokeWidth={2.2} />

      {/* 2. Dormant Neurons % */}
      <rect x={px0} y={188} width={px1 - px0} height={92} rx={2} fill={R.card} stroke={R.line} />
      <text x={px0 + 8} y={204} fontFamily={MONO} fontSize={11} fill={R.ink}>Share of inactive units</text>
      <path d={pathSub(208, 274, (p) => p.dormantPct, 100)} fill="none" stroke={R.error} strokeWidth={2.2} />

      {/* 3. Eval Return */}
      <rect x={px0} y={292} width={px1 - px0} height={106} rx={2} fill={R.card} stroke={R.line} />
      <text x={px0 + 8} y={308} fontFamily={MONO} fontSize={11} fill={R.ink}>Score compared with an expert</text>
      <path d={pathSub(312, 390, (p) => p.ret, 1.0)} fill="none" stroke={R.goal} strokeWidth={2.4} />
      <text x={(px0 + px1) / 2} y={414} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.world}>
        Robot steps, 0 to 100,000
      </text>

      {/* Cursor line across all 3 charts */}
      <line x1={mapX(curK)} y1={84} x2={mapX(curK)} y2={398} stroke={R.ink} strokeDasharray="2 3" opacity={0.45} />
      {resetEpoch !== null && (
        <line x1={mapX(resetEpoch)} y1={84} x2={mapX(resetEpoch)} y2={398} stroke={R.signal} strokeWidth={1.6} strokeDasharray="4 2" />
      )}
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 3.5 · A memory of past experience
// ---------------------------------------------------------------------------
type ReplayMode = "uniform" | "per";

export function Rrl3_5() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [rho, setRho] = useState(0.995);
  const [nStep, setNStep] = useState(3);
  const [replayMode, setReplayMode] = useState<ReplayMode>("per");
  const [playing, toggle] = useReducer((p) => !p, true);
  const [tick, setTick] = useState(24);

  useRafLoop(
    (dt) => setTick((t) => (t + dt * 10) % 64),
    { playing: playing && inView && !reduced },
  );

  const curTick = reduced ? 36 : tick;
  const writeIdx = Math.floor(curTick) % 32;

  const sim = useMemo(() => {
    const rng = mulberry32(3508 + writeIdx + Math.round(rho * 1000) + nStep);
    const slots = Array.from({ length: 32 }, (_, i) => {
      const age = (writeIdx - i + 32) % 32; // 0 = freshest, 31 = stalest
      const tdErr = clamp(0.15 + 0.85 * Math.exp(-age * 0.08) + rng() * 0.45, 0.1, 1.4);
      const weight = replayMode === "per" ? Math.pow(tdErr, 0.6) : 1;
      return { i, age, tdErr, weight, sampled: false };
    });

    // Mark         6 picked slots deterministically proportional to weight
    const totalW = slots.reduce((s, x) => s + x.weight, 0);
    for (let s = 0; s < 6; s++) {
      let r = rng() * totalW;
      for (const sl of slots) {
        r -= sl.weight;
        if (r <= 0) {
          sl.sampled = true;
          break;
        }
      }
    }

    // Target network Polyak tracking curve: online Q_phi tracks sinusoidal target; Q_targ lags via rho
    const polyakPts: { t: number; qOnline: number; qTarg: number }[] = [];
    let qTarg = 0.2;
    const oneMinusRho = clamp(1 - rho, 0.001, 0.25);
    // Effective update rate scaled for 64-step visualization
    const alphaTarg = clamp(oneMinusRho * 16, 0.02, 0.92);
    for (let t = 0; t <= 64; t++) {
      const qOnline =
        0.5 +
        0.34 * Math.sin(t * 0.18) +
        (oneMinusRho > 0.08 ? 0.14 * Math.sin(t * 0.72) : 0); // oscillation if rho too low
      qTarg = rho * qTarg + (1 - rho) * qOnline;
      const qVisTarg = lerp(t === 0 ? 0.2 : polyakPts[t - 1].qTarg, qOnline, alphaTarg);
      polyakPts.push({ t, qOnline, qTarg: qVisTarg });
    }

    // n-step bias-variance curves for n in 1..10
    const nCurve = Array.from({ length: 10 }, (_, idx) => {
      const n = idx + 1;
      const variance = 0.78 * Math.exp(-0.28 * (n - 1)) + 0.08;
      const offPolicyBias = 0.04 * Math.pow(n - 1, 1.38);
      const mse = variance + offPolicyBias;
      return { n, variance, offPolicyBias, mse };
    });

    const curN = nCurve[clamp(nStep - 1, 0, 9)];
    const avgSampleAge =
      slots.filter((s) => s.sampled).reduce((a, b) => a + b.age, 0) /
      Math.max(1, slots.filter((s) => s.sampled).length);

    return { slots, polyakPts, nCurve, curN, avgSampleAge };
  }, [writeIdx, rho, nStep, replayMode]);

  // Polyak chart coords
  const px0 = 40;
  const px1 = 338;
  const py0 = 296;
  const py1 = 398;

  // n-step chart coords
  const nx0 = 380;
  const nx1 = 696;
  const ny0 = 112;
  const ny1 = 382;
  const mapN = (n: number) => lerp(nx0 + 18, nx1 - 16, (n - 1) / 9);
  const mapE = (e: number) => lerp(ny1 - 12, ny0 + 18, clamp(e / 1.4, 0, 1));

  return (
    <Stage
      innerRef={ref}
      title="Fig 3.5 · A memory of past experience"
      ariaLabel={`Polyak rho=${rho.toFixed(3)}, n-step=${nStep}, replay mode ${replayMode}, total MSE ${sim.curN.mse.toFixed(2)}`}
      controls={
        <>
          <Transport
            playing={playing}
            onPlay={toggle}
            onStep={() => setTick((t) => (t + 4) % 64)}
            onReset={() => {
              setRho(0.995);
              setNStep(3);
              setReplayMode("per");
              setTick(24);
            }}
          />
          <Slider label="Averaging ρ" min={0.85} max={0.999} step={0.005} value={rho} onChange={setRho} fmt={(v) => v.toFixed(3)} />
          <Slider label="Look-ahead n" min={1} max={10} step={1} value={nStep} onChange={setNStep} />
          <Tabs
            options={[
              { id: "uniform", label: "All equally" },
              { id: "per", label: "Surprising ones first" },
            ]}
            value={replayMode}
            onChange={setReplayMode}
          />
        </>
      }
    >
      <Readout
        rows={[
          { label: "1 - ρ", value: (1 - rho).toFixed(3), color: R.plan },
          { label: "average age", value: `${sim.avgSampleAge.toFixed(1)} places`, color: R.signal },
          { label: "total error", value: sim.curN.mse.toFixed(2), color: sim.curN.mse > 0.72 ? R.error : R.goal },
        ]}
      />
      <Legend
        x={510}
        y={24}
        items={[
          { color: R.signal, label: "noise; critic" },
          { color: R.error, label: "bias from old actions" },
          { color: R.goal, label: "total error; slow copy" },
        ]}
      />

      {/* Top-Left: Circular Replay Buffer Ring */}
      <rect x={24} y={96} width={330} height={180} rx={2} fill={R.card} stroke={R.line} />
      <text x={189} y={114} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.ink}>
        Ring memory (blue circle: next place to write)
      </text>
      {sim.slots.map((sl) => {
        const ang = (sl.i / 32) * Math.PI * 2 - Math.PI / 2;
        const rRing = 56;
        const cx = 189 + rRing * Math.cos(ang);
        const cy = 194 + rRing * Math.sin(ang);
        const col = sl.age < 8 ? R.goal : sl.age < 20 ? R.plan : R.error;
        return (
          <g key={sl.i}>
            <circle
              cx={cx}
              cy={cy}
              r={sl.sampled ? 6.5 : 4.2}
              fill={col}
              opacity={sl.sampled ? 1 : 0.42}
              stroke={sl.sampled ? R.ink : "none"}
              strokeWidth={1.6}
            />
            {sl.i === writeIdx && (
              <circle cx={cx} cy={cy} r={9} fill="none" stroke={R.signal} strokeWidth={2} />
            )}
          </g>
        );
      })}
      <text x={189} y={191} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.ink}>
        {replayMode === "per" ? "by surprise" : "by chance"}
      </text>
      <text x={189} y={206} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.world}>
                6 picked
      </text>
      {/* Age Legend inside buffer card */}
      <circle cx={48} cy={262} r={4} fill={R.goal} />
      <text x={56} y={266} fontFamily={MONO} fontSize={11} fill={R.world}>fresh</text>
      <circle cx={102} cy={262} r={4} fill={R.plan} />
      <text x={110} y={266} fontFamily={MONO} fontSize={11} fill={R.world}>older</text>
      <circle cx={146} cy={262} r={4} fill={R.error} />
      <text x={154} y={266} fontFamily={MONO} fontSize={11} fill={R.world}>oldest</text>
      <text x={338} y={266} textAnchor="end" fontFamily={MONO} fontSize={11} fill={R.signal}>
        weight = (N·P)^(−β)
      </text>

      {/* Bottom-Left: Polyak Target Lag */}
      <rect x={px0 - 16} y={py0 - 10} width={330} height={122} rx={2} fill={R.card} stroke={R.line} />
      <text x={189} y={py0 + 6} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.ink}>
        Critic (blue) and its slow copy (green)
      </text>
      <path
        d={sim.polyakPts.map((p, i) => `${i === 0 ? "M" : "L"}${lerp(px0, px1, p.t / 64).toFixed(1)},${lerp(py1 - 8, py0 + 18, p.qOnline).toFixed(1)}`).join(" ")}
        fill="none"
        stroke={R.signal}
        strokeWidth={1.8}
        opacity={0.75}
      />
      <path
        d={sim.polyakPts.map((p, i) => `${i === 0 ? "M" : "L"}${lerp(px0, px1, p.t / 64).toFixed(1)},${lerp(py1 - 8, py0 + 18, p.qTarg).toFixed(1)}`).join(" ")}
        fill="none"
        stroke={R.goal}
        strokeWidth={2.4}
      />

      {/* Right Panel: n-Step Off-Policy Bias-Variance Tradeoff */}
      <rect x={nx0} y={ny0} width={nx1 - nx0} height={ny1 - ny0} rx={2} fill={R.card} stroke={R.line} />
      <text x={(nx0 + nx1) / 2} y={ny0 + 18} textAnchor="middle" fontFamily={MONO} fontSize={11.5} fill={R.ink}>
        Error for each look-ahead n
      </text>
      <path
        d={sim.nCurve.map((p, i) => `${i === 0 ? "M" : "L"}${mapN(p.n).toFixed(1)},${mapE(p.variance).toFixed(1)}`).join(" ")}
        fill="none"
        stroke={R.signal}
        strokeWidth={2.1}
        strokeDasharray="4 3"
      />
      <path
        d={sim.nCurve.map((p, i) => `${i === 0 ? "M" : "L"}${mapN(p.n).toFixed(1)},${mapE(p.offPolicyBias).toFixed(1)}`).join(" ")}
        fill="none"
        stroke={R.error}
        strokeWidth={2.1}
        strokeDasharray="4 3"
      />
      <path
        d={sim.nCurve.map((p, i) => `${i === 0 ? "M" : "L"}${mapN(p.n).toFixed(1)},${mapE(p.mse).toFixed(1)}`).join(" ")}
        fill="none"
        stroke={R.goal}
        strokeWidth={2.8}
      />
      <line x1={mapN(nStep)} y1={ny0 + 26} x2={mapN(nStep)} y2={ny1 - 8} stroke={R.ink} strokeDasharray="2 3" opacity={0.55} />
      <circle cx={mapN(nStep)} cy={mapE(sim.curN.mse)} r={5.5} fill={R.goal} stroke={R.card} strokeWidth={1.5} />
      <circle cx={mapN(nStep)} cy={mapE(sim.curN.offPolicyBias)} r={4} fill={R.error} />
      <circle cx={mapN(nStep)} cy={mapE(sim.curN.variance)} r={4} fill={R.signal} />
      {[1, 3, 5, 7, 10].map((nv) => (
        <text key={nv} x={mapN(nv)} y={ny1 + 16} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.world}>
                      {nv}
        </text>
      ))}
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 3.6 · Few steps or cheap steps: which trains faster?
// ---------------------------------------------------------------------------
type HardwarePreset = "real" | "cpu16" | "gpu8192";

export function Rrl3_6() {
  const [preset, setPreset] = useState<HardwarePreset>("real");
  const [nEnvExp, setNEnvExp] = useState(0); // log2(N_env) in [0..13] -> 1..8192
  const [tGradMs, setTGradMs] = useState(3.2);

  const applyPreset = (p: HardwarePreset) => {
    setPreset(p);
    if (p === "real") {
      setNEnvExp(0);
      setTGradMs(3.2);
    } else if (p === "cpu16") {
      setNEnvExp(4);
      setTGradMs(2.4);
    } else {
      setNEnvExp(13);
      setTGradMs(1.8);
    }
  };

  const nEnv = Math.round(Math.pow(2, nEnvExp));
  // Effective wall-clock time per env transition: real robot ~50ms/step, CPU sim ~2.5ms, GPU sim ~0.4ms batched
  const baseEnvMs = preset === "real" ? 50 : preset === "cpu16" ? 3.0 : 4.5;
  const effEnvMs = nEnv === 1 ? baseEnvMs : baseEnvMs / Math.pow(nEnv, 0.78);

  const sim = useMemo(() => {
    // Steps needed to reach 85% success:
    // PPO makes 320 updates per batch, and one batch holds max(2048, 24 * N) steps:
    // more robots fill a larger batch, so fewer updates fall on each step.
    const ppoUtd = (n: number) => 320 / Math.max(2048, 24 * n);
    const algos = [
      { id: "PPO", label: "PPO", color: R.error, stepsK: 2400, utd: ppoUtd },
      { id: "SAC", label: "SAC", color: R.plan, stepsK: 280, utd: () => 1 },
      { id: "DroQ", label: "DroQ", color: R.signal, stepsK: 48, utd: () => 20 },
      { id: "CrossQ", label: "CrossQ", color: R.goal, stepsK: 42, utd: () => 1 },
    ];

    const bars = algos.map((al) => {
      const totalEnvMin = (al.stepsK * 1000 * effEnvMs) / 60000;
      const totalGradMin = (al.stepsK * 1000 * al.utd(nEnv) * tGradMs) / 60000;
      const totalMin = totalEnvMin + totalGradMin;
      return { ...al, totalEnvMin, totalGradMin, totalMin };
    });

    const winner = bars.reduce((best, cur) => (cur.totalMin < best.totalMin ? cur : best), bars[0]);

    // Crossover curves vs log2(N_env) in [0..13]
    const crossCurves = algos.map((al) => ({
      ...al,
      pts: Array.from({ length: 14 }, (_, e) => {
        const ne = Math.pow(2, e);
        const eMs = ne === 1 ? baseEnvMs : baseEnvMs / Math.pow(ne, 0.78);
        const totMin = (al.stepsK * 1000 * (eMs + al.utd(ne) * tGradMs)) / 60000;
        return { e, logMin: Math.log10(Math.max(totMin, 0.05)) };
      }),
    }));

    return { bars, winner, crossCurves };
  }, [nEnv, effEnvMs, tGradMs, baseEnvMs]);

  // Left panel: Crossover Curves log10(minutes to 85% success) vs log2(N_env)
  const lx0 = 48;
  const lx1 = 414;
  const ly0 = 104;
  const ly1 = 382;
  const mapE = (e: number) => lerp(lx0 + 10, lx1 - 10, e / 13);
  const mapLogM = (lm: number) => lerp(ly1 - 12, ly0 + 16, clamp((lm + 1.2) / 4.2, 0, 1)); // ~0.06 min to ~1000 min

  // Right panel: Wall-Clock Breakdown Bars
  const rx0 = 438;
  const rx1 = 696;
  const ry0 = 104;
  const ry1 = 382;
  const maxBarMin = Math.max(...sim.bars.map((b) => b.totalMin), 1);

  return (
    <Stage
      title="Fig 3.6 · Few steps or cheap steps: which trains faster?"
      ariaLabel={`At N_env=${nEnv} and t_grad=${tGradMs.toFixed(1)}ms, fastest wall-clock algorithm is ${sim.winner.label} at ${sim.winner.totalMin.toFixed(1)} min`}
      controls={
        <>
          <Tabs
            options={[
              { id: "real", label: "1 real arm" },
              { id: "cpu16", label: "16 simulations" },
              { id: "gpu8192", label: "8,192 simulations" },
            ]}
            value={preset}
            onChange={applyPreset}
          />
          <Slider label="Robots" min={0} max={13} step={1} value={nEnvExp} onChange={setNEnvExp} fmt={(v) => `${Math.pow(2, v)}`} />
          <Slider label="Time per update (ms)" min={0.4} max={8.0} step={0.2} value={tGradMs} onChange={setTGradMs} fmt={(v) => v.toFixed(1)} />
        </>
      }
    >
      <Readout
        rows={[
          { label: "robots", value: nEnv.toLocaleString("en-US"), color: R.signal },
          { label: "time per step", value: `${effEnvMs.toFixed(effEnvMs < 0.1 ? 4 : 2)} ms`, color: R.plan },
          { label: "fastest here", value: sim.winner.id, color: sim.winner.color },
        ]}
      />
      <Legend
        x={506}
        y={24}
        items={[
          { color: R.error, label: "PPO" },
          { color: R.plan, label: "SAC" },
          { color: R.signal, label: "DroQ" },
          { color: R.goal, label: "CrossQ" },
        ]}
      />

      {/* Left: Wall-Clock Crossover Log-Log Plot */}
      <rect x={lx0} y={ly0} width={lx1 - lx0} height={ly1 - ly0} rx={2} fill={R.card} stroke={R.line} />
      <text x={(lx0 + lx1) / 2} y={ly0 + 18} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.ink}>
        Time to reach 85% success (log scale)
      </text>
      {[-1, 0, 1, 2, 3].map((lm) => {
        const yy = mapLogM(lm);
        const lbl = lm === -1 ? "6 s" : lm === 0 ? "1 min" : lm === 1 ? "10 min" : lm === 2 ? "1.6 h" : "16 h";
        return (
          <g key={lm}>
            <line x1={lx0} y1={yy} x2={lx1} y2={yy} stroke={R.line} strokeDasharray="3 3" />
            <text x={lx0 - 5} y={yy + 4} textAnchor="end" fontFamily={MONO} fontSize={11} fill={R.world}>{lbl}</text>
          </g>
        );
      })}
      {[0, 4, 8, 13].map((e) => (
        <text key={e} x={mapE(e)} y={ly1 + 16} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.world}>
          {Math.pow(2, e)}
        </text>
      ))}
      <text x={(lx0 + lx1) / 2} y={ly1 + 32} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.world}>
        Robots running in parallel (log scale)
      </text>

      {sim.crossCurves.map((c) => (
        <path
          key={c.id}
          d={c.pts.map((p, i) => `${i === 0 ? "M" : "L"}${mapE(p.e).toFixed(1)},${mapLogM(p.logMin).toFixed(1)}`).join(" ")}
          fill="none"
          stroke={c.color}
          strokeWidth={2.4}
        />
      ))}
      <line x1={mapE(nEnvExp)} y1={ly0 + 24} x2={mapE(nEnvExp)} y2={ly1} stroke={R.ink} strokeWidth={1.6} strokeDasharray="4 3" />

      {/* Right: Breakdown Bars (Env vs Grad Time) */}
      <rect x={rx0} y={ry0} width={rx1 - rx0} height={ry1 - ry0} rx={2} fill={R.card} stroke={R.line} />
      <text x={(rx0 + rx1) / 2} y={ry0 + 18} textAnchor="middle" fontFamily={MONO} fontSize={11} fill={R.ink}>
        Where the time goes
      </text>
      {sim.bars.map((b, i) => {
        const yTop = ry0 + 44 + i * 58;
        const maxW = rx1 - rx0 - 36;
        const envW = clamp((b.totalEnvMin / maxBarMin) * maxW, 0, maxW);
        const gradW = clamp((b.totalGradMin / maxBarMin) * maxW, 0, maxW - envW);
        const fmtT = b.totalMin < 1 ? `${(b.totalMin * 60).toFixed(0)} s` : b.totalMin < 120 ? `${b.totalMin.toFixed(1)} min` : `${(b.totalMin / 60).toFixed(1)} h`;
        return (
          <g key={b.id}>
            <text x={rx0 + 14} y={yTop} fontFamily={MONO} fontSize={11} fontWeight={600} fill={b.color}>
              {b.id}, {b.stepsK.toLocaleString("en-US")},000 steps
            </text>
            <text x={rx1 - 14} y={yTop} textAnchor="end" fontFamily={MONO} fontSize={11} fill={R.ink}>
              {fmtT}
            </text>
            <rect x={rx0 + 14} y={yTop + 8} width={maxW} height={18} rx={2} fill={R.line} opacity={0.35} />
            <rect x={rx0 + 14} y={yTop + 8} width={Math.max(2, envW)} height={18} rx={2} fill={R.world} opacity={0.6} />
            <rect x={rx0 + 14 + Math.max(2, envW)} y={yTop + 8} width={gradW} height={18} rx={2} fill={R.ink} />
          </g>
        );
      })}
      <text x={rx0 + 14} y={ry1 - 12} fontFamily={MONO} fontSize={11} fill={R.world}>
        Grey: robot steps. Black: network updates.
      </text>
      
    </Stage>
  );
}
