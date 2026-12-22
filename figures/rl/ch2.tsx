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
  mulberry32,
  Legend,
  Readout,
  Transport,
} from "../kit";

// ===========================================================================
// Chapter 2 · Improving a policy step by step
// Six interactive figures (rrl-2-1 .. rrl-2-6).
// ===========================================================================

function sampleNormal(rng: () => number): number {
  const u1 = Math.max(rng(), 1e-6);
  const u2 = rng();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

// ---------------------------------------------------------------------------
// Fig 2.1 · Four ways to estimate the same gradient
// ---------------------------------------------------------------------------
type EstKind = "raw" | "rtg" | "base" | "gae";

export function Rrl2_1() {
  const { ref } = useStageVisibility();
  const [est, setEst] = useState<EstKind>("gae");
  const [lam, setLam] = useState(0.92);
  const [noise, setNoise] = useState(0.55);
  const [seed, setSeed] = useState(11);

  // Simulate 28 Monte Carlo policy gradient estimates on a 2D reaching task
  // True policy gradient direction points toward (1.0, 0.55)
  const mc = useMemo(() => {
    const rng = mulberry32(seed * 7919 + Math.round(noise * 100));
    const trueGx = 1.0;
    const trueGy = 0.55;
    const trueNorm = Math.hypot(trueGx, trueGy);

    const spreadByMode: Record<EstKind, number> = {
      raw: 2.35 * noise, // full R(tau) carries massive past-reward noise
      rtg: 1.45 * noise, // reward-to-go drops past terms via EGLP
      base: 0.78 * noise, // baseline V(s_t) centers weights
      gae: (0.28 + 0.52 * lam) * noise, // GAE(lambda) smoothly tunes bias-variance
    };
    // GAE(lambda=0) has slight critic bias when V != V^pi; lambda=1 is unbiased
    const biasByMode: Record<EstKind, number> = {
      raw: 0,
      rtg: 0,
      base: 0,
      gae: 0.28 * (1 - lam) * (1 - lam),
    };

    const spread = spreadByMode[est];
    const bias = biasByMode[est];

    const arrows: { gx: number; gy: number }[] = [];
    let sumX = 0;
    let sumY = 0;
    for (let i = 0; i < 28; i++) {
      const gx = trueGx * (1 - bias * 0.4) + bias * 0.25 + sampleNormal(rng) * spread;
      const gy = trueGy * (1 - bias * 0.4) - bias * 0.35 + sampleNormal(rng) * spread;
      arrows.push({ gx, gy });
      sumX += gx;
      sumY += gy;
    }

    const meanX = sumX / 28;
    const meanY = sumY / 28;
    const meanNorm = Math.hypot(meanX, meanY) || 1e-6;
    const cosErr = 1 - (meanX * trueGx + meanY * trueGy) / (meanNorm * trueNorm);
    const variance =
      arrows.reduce((acc, a) => acc + Math.pow(a.gx - meanX, 2) + Math.pow(a.gy - meanY, 2), 0) / 28;

    return { arrows, trueGx, trueGy, meanX, meanY, variance, cosErr, bias };
  }, [est, lam, noise, seed]);

  const cx = 200;
  const cy = 248;
  const pxScale = 64;

  // Bias-variance curve vs lambda in [0, 1] for right panel
  const lamPts = Array.from({ length: 30 }, (_, i) => i / 29);
  const varPath = lamPts
    .map((l, i) => {
      const v = Math.pow((0.28 + 0.52 * l) * noise, 2) * 2.0;
      const px = 422 + l * 250;
      const py = 264 - clamp(v, 0, 1.4) * 95;
      return `${i === 0 ? "M" : "L"} ${px.toFixed(1)} ${py.toFixed(1)}`;
    })
    .join(" ");
  const biasPath = lamPts
    .map((l, i) => {
      const b = 0.28 * (1 - l) * (1 - l) * 2.6;
      const px = 422 + l * 250;
      const py = 264 - clamp(b, 0, 1.4) * 95;
      return `${i === 0 ? "M" : "L"} ${px.toFixed(1)} ${py.toFixed(1)}`;
    })
    .join(" ");

  return (
    <Stage
      innerRef={ref}
      title="Fig 2.1 · Four ways to estimate the same gradient"
      ariaLabel={`Estimator ${est}: empirical variance ${mc.variance.toFixed(2)}, cosine error ${mc.cosErr.toFixed(3)}`}
      controls={
        <>
          <Tabs
            value={est}
            onChange={setEst}
            options={[
              { id: "raw", label: "Whole return" },
              { id: "rtg", label: "Reward-to-go" },
              { id: "base", label: "With baseline" },
              { id: "gae", label: "GAE" },
            ]}
          />
          <Slider
            label="GAE λ"
            min={0}
            max={1}
            step={0.04}
            value={lam}
            onChange={setLam}
            fmt={(v) => v.toFixed(2)}
          />
          <Slider
            label="Noise σ"
            min={0.25}
            max={1.0}
            step={0.05}
            value={noise}
            onChange={setNoise}
            fmt={(v) => v.toFixed(2)}
          />
          <Btn onClick={() => setSeed((s) => s + 1)}>New samples</Btn>
        </>
      }
    >
      <Readout
        rows={[
          { label: "estimator", value: { raw: "whole return", rtg: "reward-to-go", base: "with baseline", gae: "GAE" }[est], color: R.signal },
          { label: "variance", value: `${mc.variance.toFixed(3)}`, color: mc.variance > 1.2 ? R.error : R.goal },
          { label: "direction error", value: `${mc.cosErr.toFixed(4)}`, color: mc.cosErr > 0.15 ? R.error : R.ink },
        ]}
      />
      <Legend
        x={476}
        y={28}
        items={[
          { color: R.goal, label: "true gradient" },
          { color: R.signal, label: "28 separate estimates" },
          { color: R.plan, label: "their average" },
        ]}
      />

      {/* Left Gradient Arrow Cloud */}
      <rect x={24} y={96} width={354} height={304} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.5} />
      <text x={40} y={118} fontFamily={MONO} fontSize={11.5} fill={R.world}>
        28 estimates of the direction to improve
      </text>
      <line x1={40} y1={cy} x2={362} y2={cy} stroke={R.line} strokeWidth={1} />
      <line x1={cx} y1={132} x2={cx} y2={384} stroke={R.line} strokeWidth={1} />

      {mc.arrows.map((a, i) => (
        <line
          key={i}
          x1={cx}
          y1={cy}
          x2={clamp(cx + a.gx * pxScale, 36, 366)}
          y2={clamp(cy - a.gy * pxScale, 132, 388)}
          stroke={R.signal}
          strokeWidth={1.6}
          opacity={0.34}
        />
      ))}

      {/* True gradient & batch mean */}
      {svgArrow(cx, cy, cx + mc.trueGx * pxScale, cy - mc.trueGy * pxScale, R.goal, 3.2, 10)}
      {svgArrow(
        cx,
        cy,
        clamp(cx + mc.meanX * pxScale, 36, 366),
        clamp(cy - mc.meanY * pxScale, 132, 388),
        R.plan,
        2.6,
        9,
      )}

      {/* Right Bias-Variance Tradeoff */}
      <rect x={392} y={96} width={306} height={192} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.5} />
      <text x={408} y={118} fontFamily={MONO} fontSize={11.5} fill={R.world}>
        GAE: spread (blue) and bias (dashed)
      </text>
      <line x1={422} y1={264} x2={672} y2={264} stroke={R.line} strokeWidth={1.2} />
      <path d={varPath} fill="none" stroke={R.signal} strokeWidth={2.4} />
      <path d={biasPath} fill="none" stroke={R.error} strokeWidth={2.2} strokeDasharray="5 4" />
      <line x1={422 + lam * 250} y1={136} x2={422 + lam * 250} y2={264} stroke={R.ink} strokeWidth={1.6} />
      <text x={426} y={280} fontFamily={MONO} fontSize={11} fill={R.world}>
        λ = 0: steady, biased → λ = 1: noisy, unbiased
      </text>

      {/* Bottom EGLP Rule Card */}
      <rect x={392} y={300} width={306} height={100} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.5} />
      <text x={408} y={322} fontFamily={MONO} fontSize={11.5} fill={R.world}>
        Why the average does not change
      </text>
      <text x={408} y={348} fontFamily={MONO} fontSize={11.5} fontWeight={600} fill={R.ink}>
        E[ ∇log π(a|s) · (past rewards + V(s)) ] = 0
      </text>
      <text x={408} y={374} fontFamily={MONO} fontSize={11} fill={R.goal}>
        Past rewards and a baseline add no bias.
      </text>
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 2.2 · The same step can be small or far too large
// ---------------------------------------------------------------------------
export function Rrl2_2() {
  const { ref } = useStageVisibility();
  const [sigma0, setSigma0] = useState(0.22);
  const [vpgAlpha, setVpgAlpha] = useState(0.24);
  const [deltaKl, setDeltaKl] = useState(0.02);

  // Current point (mu_0 = 0, log_sigma_0 = ln(sigma0))
  const logS0 = Math.log(sigma0);
  // Policy gradient direction g = (g_mu, g_logS)
  const gMu = 1.6;
  const gLogS = -0.85;

  // VPG Euclidean step
  const vpgDMu = vpgAlpha * gMu;
  const vpgDLogS = vpgAlpha * gLogS;

  // Exact Gaussian Fisher diagonal: F_mu = 1 / sigma0^2, F_logS = 2
  const fMu = 1 / (sigma0 * sigma0);
  const fLogS = 2.0;
  // Natural gradient F^{-1} g
  const natMu = gMu / fMu;
  const natLogS = gLogS / fLogS;
  const quad = gMu * natMu + gLogS * natLogS;
  const scaleTrpo = Math.sqrt((2 * deltaKl) / Math.max(quad, 1e-8));
  const trpoDMu = scaleTrpo * natMu;
  const trpoDLogS = scaleTrpo * natLogS;

  // Exact KL(N(mu1, s1^2) || N(0, s0^2))
  const exactKL = (dMu: number, dLogS: number) => {
    const s1 = sigma0 * Math.exp(dLogS);
    return Math.log(sigma0 / s1) + (s1 * s1 + dMu * dMu) / (2 * sigma0 * sigma0) - 0.5;
  };
  const vpgKl = exactKL(vpgDMu, vpgDLogS);
  const trpoKl = exactKL(trpoDMu, trpoDLogS);

  // Map (dMu in [-0.7, 0.7], dLogS in [-0.7, 0.7]) to left plane (x: 28..384, y: 98..398)
  const cx = 188;
  const cy = 248;
  const mapX = (dm: number) => clamp(cx + dm * 240, 38, 376);
  const mapY = (dl: number) => clamp(cy - dl * 180, 108, 388);

  // Quadratic KL ellipse radii: dMu^2/(2*sigma0^2) + dLogS^2 = deltaKl
  const radMu = Math.sqrt(2 * deltaKl) * sigma0 * 240;
  const radLogS = Math.sqrt(deltaKl) * 180;

  // Action density curves on right panel (x: 416..676, y: 242)
  const xs = Array.from({ length: 65 }, (_, i) => -1.0 + (i / 64) * 2.4);
  const pdfPath = (mean: number, sig: number) =>
    xs
      .map((a, i) => {
        const p = Math.exp(-0.5 * Math.pow((a - mean) / sig, 2)) / (sig * Math.sqrt(2 * Math.PI));
        const px = 416 + ((a + 1.0) / 2.4) * 260;
        const py = 256 - clamp(p, 0, 2.8) * 44;
        return `${i === 0 ? "M" : "L"} ${px.toFixed(1)} ${py.toFixed(1)}`;
      })
      .join(" ");

  return (
    <Stage
      innerRef={ref}
      title="Fig 2.2 · The same step can be small or far too large"
      ariaLabel={`At sigma=${sigma0.toFixed(2)}, VPG KL=${vpgKl.toFixed(3)} vs TRPO KL=${trpoKl.toFixed(3)} (target delta=${deltaKl})`}
      controls={
        <>
          <Slider
            label="Spread σ₀"
            min={0.08}
            max={0.75}
            step={0.04}
            value={sigma0}
            onChange={setSigma0}
            fmt={(v) => v.toFixed(2)}
          />
          <Slider
            label="Plain step α"
            min={0.06}
            max={0.5}
            step={0.02}
            value={vpgAlpha}
            onChange={setVpgAlpha}
            fmt={(v) => v.toFixed(2)}
          />
          <Slider
            label="Limit δ"
            min={0.005}
            max={0.05}
            step={0.005}
            value={deltaKl}
            onChange={setDeltaKl}
            fmt={(v) => v.toFixed(3)}
          />
          <Btn
            onClick={() => {
              setSigma0(0.22);
              setVpgAlpha(0.24);
              setDeltaKl(0.02);
            }}
          >
                        Reset
          </Btn>
        </>
      }
    >
      <Readout
        rows={[
          { label: "sensitivity 1/σ₀²", value: fMu.toFixed(1), color: R.signal },
          { label: "KL, plain step", value: `${vpgKl.toFixed(3)} ${vpgKl > deltaKl * 2 ? "(far over the limit)" : ""}`, color: vpgKl > deltaKl * 1.5 ? R.error : R.plan },
          { label: "KL, TRPO step", value: `${trpoKl.toFixed(4)} ≤ δ`, color: R.goal },
        ]}
      />
      <Legend
        x={476}
        y={28}
        items={[
          { color: R.goal, label: "TRPO step" },
          { color: R.error, label: "plain gradient step" },
          { color: R.signal, label: "steps with KL = δ" },
        ]}
      />

      {/* Left (Δμ, Δlogσ) Parameter Plane */}
      <rect x={24} y={96} width={366} height={304} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.5} />
      <text x={38} y={118} fontFamily={MONO} fontSize={11.5} fill={R.world}>
        Change of mean (across) and of log σ (up)
      </text>
      <line x1={38} y1={cy} x2={376} y2={cy} stroke={R.line} strokeWidth={1} />
      <line x1={cx} y1={126} x2={cx} y2={388} stroke={R.line} strokeWidth={1} />

      {/* 2*delta and 1*delta Fisher ellipses */}
      <ellipse
        cx={cx}
        cy={cy}
        rx={radMu * 1.414}
        ry={radLogS * 1.414}
        fill="none"
        stroke={R.signal}
        strokeWidth={1.2}
        strokeDasharray="4 3"
        opacity={0.55}
      />
      <ellipse
        cx={cx}
        cy={cy}
        rx={radMu}
        ry={radLogS}
        fill={R.fillBlue}
        fillOpacity={0.35}
        stroke={R.signal}
        strokeWidth={2}
      />

      {/* VPG & TRPO arrows */}
      {svgArrow(cx, cy, mapX(vpgDMu), mapY(vpgDLogS), R.error, 2.8, 9)}
      {svgArrow(cx, cy, mapX(trpoDMu), mapY(trpoDLogS), R.goal, 3.0, 9)}
      <circle cx={cx} cy={cy} r={5} fill={R.ink} />

      <text x={38} y={388} fontFamily={MONO} fontSize={11} fill={R.world}>
        The ellipse gets narrower as σ₀ shrinks
      </text>

      {/* Right Action Distribution Shift */}
      <rect x={402} y={96} width={296} height={184} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.5} />
      <text x={416} y={118} fontFamily={MONO} fontSize={11.5} fill={R.world}>
        Actions before (dashed) and after
      </text>
      <line x1={416} y1={256} x2={676} y2={256} stroke={R.line} strokeWidth={1.2} />
      <path d={pdfPath(0, sigma0)} fill="none" stroke={R.world} strokeWidth={2} strokeDasharray="4 3" />
      <path d={pdfPath(vpgDMu, sigma0 * Math.exp(vpgDLogS))} fill="none" stroke={R.error} strokeWidth={2.2} />
      <path d={pdfPath(trpoDMu, sigma0 * Math.exp(trpoDLogS))} fill="none" stroke={R.goal} strokeWidth={2.5} />

      {/* Bottom Natural Gradient Formula */}
      <rect x={402} y={292} width={296} height={108} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.5} />
      <text x={416} y={314} fontFamily={MONO} fontSize={11.5} fill={R.world}>
        Change of the mean
      </text>
      <text x={416} y={342} fontFamily={MONO} fontSize={11.5} fill={R.signal}>
        TRPO {trpoDMu.toFixed(3)}, plain step {vpgDMu.toFixed(3)}
      </text>
      <text x={416} y={368} fontFamily={MONO} fontSize={11} fill={vpgKl > deltaKl * 1.5 ? R.error : R.goal}>
        {vpgKl > deltaKl * 1.5
          ? "The plain step leaves the safe region."
          : "The plain step is inside or close to it."}
      </text>
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 2.3 · How PPO stops pushing (click the plot)
// ---------------------------------------------------------------------------
export function Rrl2_3() {
  const { ref } = useStageVisibility();
  const [advSign, setAdvSign] = useState<"pos" | "neg">("pos");
  const [ratio, setRatio] = useState(1.28);
  const [eps, setEps] = useState(0.2);
  const [targetKl, setTargetKl] = useState(0.015);

  const A = advSign === "pos" ? 1.5 : -1.5;
  const clipR = clamp(ratio, 1 - eps, 1 + eps);
  const surrUnclipped = ratio * A;
  const surrClipped = clipR * A;
  const lClip = Math.min(surrUnclipped, surrClipped);
  const isSaturated = (A >= 0 && ratio > 1 + eps) || (A < 0 && ratio < 1 - eps);
  const gradScale = isSaturated ? 0 : A;
  const approxKl = ratio - 1 - Math.log(Math.max(ratio, 0.05));

  // Plot coordinates on left panel (x: 28..424, y: 98..396)
  const px0 = 56;
  const pw = 342;
  const mapX = (r: number) => px0 + ((r - 0.2) / 1.8) * pw;
  const mapY = (v: number) => 250 - v * 46;

  const rs = Array.from({ length: 90 }, (_, i) => 0.2 + (i / 89) * 1.8);
  const unclipPath = rs
    .map((r, i) => `${i === 0 ? "M" : "L"} ${mapX(r).toFixed(1)} ${clamp(mapY(r * A), 118, 384).toFixed(1)}`)
    .join(" ");
  const clipPath = rs
    .map((r, i) => {
      const val = Math.min(r * A, clamp(r, 1 - eps, 1 + eps) * A);
      return `${i === 0 ? "M" : "L"} ${mapX(r).toFixed(1)} ${clamp(mapY(val), 118, 384).toFixed(1)}`;
    })
    .join(" ");

  return (
    <Stage
      innerRef={ref}
      title="Fig 2.3 · How PPO stops pushing (click the plot)"
      ariaLabel={`Advantage A=${A}, ratio r=${ratio.toFixed(2)}, clip epsilon=${eps.toFixed(2)}, gradient active=${!isSaturated}`}
      svgProps={{
        onPointerDown: (e) => {
          const [sx] = svgPoint(e);
          if (sx >= px0 && sx <= px0 + pw) {
            setRatio(clamp(0.2 + ((sx - px0) / pw) * 1.8, 0.25, 1.95));
          }
        },
      }}
      controls={
        <>
          <Tabs
            value={advSign}
            onChange={setAdvSign}
            options={[
              { id: "pos", label: "Good action, A = +1.5" },
              { id: "neg", label: "Bad action, A = −1.5" },
            ]}
          />
          <Slider
            label="Ratio r"
            min={0.25}
            max={1.95}
            step={0.03}
            value={ratio}
            onChange={setRatio}
            fmt={(v) => v.toFixed(2)}
          />
          <Slider
            label="Clip ε"
            min={0.05}
            max={0.4}
            step={0.05}
            value={eps}
            onChange={setEps}
            fmt={(v) => v.toFixed(2)}
          />
          <Slider
            label="KL target"
            min={0.005}
            max={0.04}
            step={0.005}
            value={targetKl}
            onChange={setTargetKl}
            fmt={(v) => v.toFixed(3)}
          />
        </>
      }
    >
      <Readout
        rows={[
          { label: "objective", value: `${lClip.toFixed(3)} (limit ${(A >= 0 ? (1 + eps) * A : (1 - eps) * A).toFixed(2)})`, color: R.signal },
          { label: "slope", value: isSaturated ? "0.00 (no push)" : `${gradScale.toFixed(2)} (pushing)`, color: isSaturated ? R.plan : R.goal },
          { label: "KL estimate", value: `${approxKl.toFixed(4)} ${approxKl > 1.5 * targetKl ? "(too large, stop)" : "(fine)"}`, color: approxKl > 1.5 * targetKl ? R.error : R.ink },
        ]}
      />
      <Legend
        x={476}
        y={28}
        items={[
          { color: R.signal, label: "PPO objective" },
          { color: R.world, label: "without the clip", dash: true },
          { color: R.plan, label: "clip limits 1 ± ε", dash: true },
        ]}
      />

      {/* Left Surrogate Plot */}
      <rect x={24} y={96} width={394} height={304} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.5} />
      <text x={38} y={118} fontFamily={MONO} fontSize={11.5} fill={R.world}>
        Objective for each probability ratio r
      </text>

      {/* Saturation shaded band */}
      <rect
        x={A >= 0 ? mapX(1 + eps) : mapX(0.2)}
        y={128}
        width={A >= 0 ? mapX(2.0) - mapX(1 + eps) : mapX(1 - eps) - mapX(0.2)}
        height={254}
        fill={R.fillAmber}
        opacity={0.45}
      />
      <line x1={mapX(1 - eps)} y1={128} x2={mapX(1 - eps)} y2={382} stroke={R.plan} strokeWidth={1.3} strokeDasharray="4 3" />
      <line x1={mapX(1 + eps)} y1={128} x2={mapX(1 + eps)} y2={382} stroke={R.plan} strokeWidth={1.3} strokeDasharray="4 3" />
      <line x1={mapX(1.0)} y1={128} x2={mapX(1.0)} y2={382} stroke={R.line} strokeWidth={1.5} />
      <line x1={px0} y1={250} x2={px0 + pw} y2={250} stroke={R.line} strokeWidth={1.1} />

      <path d={unclipPath} fill="none" stroke={R.world} strokeWidth={1.8} strokeDasharray="5 4" />
      <path d={clipPath} fill="none" stroke={R.signal} strokeWidth={3} />
      <circle cx={mapX(ratio)} cy={clamp(mapY(lClip), 118, 384)} r={7} fill={isSaturated ? R.plan : R.goal} stroke="#fff" strokeWidth={2} />

      <text x={mapX(1.0) - 12} y={393} fontFamily={MONO} fontSize={11} fill={R.ink}>
                r = 1
      </text>

      {/* Right Minibatch Monitor */}
      <rect x={430} y={96} width={268} height={304} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.5} />
      <text x={444} y={118} fontFamily={MONO} fontSize={11.5} fill={R.world}>
        What the update does
      </text>
      <text x={444} y={150} fontFamily={MONO} fontSize={12} fontWeight={600} fill={R.ink}>
        {A >= 0 ? "Good action (A = +1.5)" : "Bad action (A = −1.5)"}
      </text>
      <text x={444} y={174} fontFamily={MONO} fontSize={11} fill={R.world}>
        {A >= 0
          ? ratio > 1 + eps
            ? "r is above 1 + ε: no further push."
            : "Makes the action more likely."
          : ratio < 1 - eps
            ? "r is below 1 − ε: no further push."
            : "Makes the action less likely."}
      </text>

      {/* KL progress bar */}
      <text x={444} y={222} fontFamily={MONO} fontSize={11.5} fill={R.world}>
        KL estimate (mark: 1.5 × target)
      </text>
      <rect x={444} y={234} width={236} height={18} rx={2} fill="#fff" stroke={R.line} />
      <rect
        x={444}
        y={234}
        width={clamp((approxKl / (targetKl * 3)) * 236, 4, 236)}
        height={18}
        rx={2}
        fill={approxKl > 1.5 * targetKl ? R.error : R.goal}
      />
      <line
        x1={444 + 0.5 * 236}
        y1={228}
        x2={444 + 0.5 * 236}
        y2={258}
        stroke={R.ink}
        strokeWidth={2}
      />
      <text x={444} y={276} fontFamily={MONO} fontSize={11} fill={approxKl > 1.5 * targetKl ? R.error : R.goal}>
        {approxKl > 1.5 * targetKl
          ? "Too large: stop this round early."
          : "Small enough: continue."}
      </text>

      <text x={444} y={322} fontFamily={MONO} fontSize={11} fill={R.world}>
        r·A = {surrUnclipped.toFixed(3)}
      </text>
      <text x={444} y={346} fontFamily={MONO} fontSize={11} fill={R.world}>
        clip(r)·A = {surrClipped.toFixed(3)}
      </text>
      <text x={444} y={370} fontFamily={MONO} fontSize={11.5} fontWeight={700} fill={R.signal}>
        smaller of the two = {lClip.toFixed(3)}
      </text>
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 2.4 · Many robots for a short time, or few for a long time
// ---------------------------------------------------------------------------
export function Rrl2_4() {
  const { ref } = useStageVisibility();
  const [nExp, setNExp] = useState(12); // 2^12 = 4096
  const [horizon, setHorizon] = useState(24);

  const nEnv = Math.pow(2, nExp);
  const batch = nEnv * horizon;
  const gammaLam = 0.99 * 0.95;
  const gaeTruncErr = Math.pow(gammaLam, horizon);
  const decorrelation = clamp(Math.log2(nEnv) / 13, 0.1, 1.0);
  // GPU simulation throughput saturates around 4096 envs (~165k sps), overhead below 256
  const throughput = 175000 * (nEnv / (nEnv + 380));
  const vramGb = 1.4 + (nEnv * 0.0018) + (batch * 0.000012);
  // Wall-clock minutes to reach 40M frames effective converged walking
  const effSamplePenalty = 1 + gaeTruncErr * 1.4 + (1 - decorrelation) * 1.6;
  const minsToWalk = (40_000_000 * effSamplePenalty) / throughput / 60;

  // Simulated reward curve over [0..24 min]
  const pts = Array.from({ length: 48 }, (_, i) => {
    const m = (i / 47) * 24;
    const progress = 1 - Math.exp(-m / Math.max(minsToWalk * 0.42, 0.8));
    const finalCap = clamp(1 - gaeTruncErr * 0.25, 0.65, 1.0);
    return { m, ret: progress * finalCap * 100 };
  });
  const curvePath = pts
    .map((p, i) => `${i === 0 ? "M" : "L"} ${(388 + (p.m / 24) * 290).toFixed(1)} ${(368 - p.ret * 1.78).toFixed(1)}`)
    .join(" ");

  const gridCols = Math.min(16, Math.max(4, Math.round(Math.sqrt(nEnv) / 2)));
  const gridRows = Math.min(8, Math.max(2, Math.round(nEnv / (gridCols * 64) + 2)));

  return (
    <Stage
      innerRef={ref}
      title="Fig 2.4 · Many robots for a short time, or few for a long time"
      ariaLabel={`N_env=${nEnv}, H=${horizon}, batch=${batch.toLocaleString()}, wall-clock=${minsToWalk.toFixed(1)} min`}
      controls={
        <>
          <Slider
            label="Robots"
            min={4}
            max={13}
            step={1}
            value={nExp}
            onChange={setNExp}
            fmt={(v) => Math.pow(2, v).toLocaleString("en-US")}
          />
          <Slider
            label="Steps per robot"
            min={8}
            max={128}
            step={4}
            value={horizon}
            onChange={setHorizon}
            fmt={(v) => `${v}`}
          />
          <Btn
            active={nExp === 12 && horizon === 24}
            onClick={() => {
              setNExp(12);
              setHorizon(24);
            }}
          >
                        4,096 × 24
          </Btn>
          <Btn
            active={nExp === 4 && horizon === 128}
            onClick={() => {
              setNExp(4);
              setHorizon(128);
            }}
          >
                        16 × 128
          </Btn>
        </>
      }
    >
      <Readout
        rows={[
          { label: "batch size", value: `${nEnv} × ${horizon} = ${batch.toLocaleString()}`, color: R.signal },
          { label: "cut-off part (γλ)^H", value: `${(gaeTruncErr * 100).toFixed(1)}%`, color: gaeTruncErr > 0.4 ? R.error : R.goal },
          { label: "time, memory", value: `${minsToWalk.toFixed(1)} min · ${vramGb.toFixed(1)} GB`, color: minsToWalk > 15 ? R.error : R.goal },
        ]}
      />
      <Legend
        x={476}
        y={28}
        items={[
          { color: R.signal, label: "simulated robots" },
          { color: R.goal, label: "walking score" },
          { color: R.plan, label: "graphics memory used" },
        ]}
      />

      {/* Left GPU Parallel Robots Matrix */}
      <rect x={24} y={96} width={324} height={304} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.5} />
      <text x={38} y={118} fontFamily={MONO} fontSize={11.5} fill={R.world}>
        {nEnv.toLocaleString("en-US")} robots, {horizon} steps each
      </text>
      {Array.from({ length: gridRows }, (_, rIdx) =>
        Array.from({ length: gridCols }, (__, cIdx) => {
          const w = 276 / gridCols;
          const h = 152 / gridRows;
          return (
            <rect
              key={`${rIdx}-${cIdx}`}
              x={44 + cIdx * w + 1.5}
              y={132 + rIdx * h + 1.5}
              width={Math.max(4, w - 3)}
              height={Math.max(4, h - 3)}
              rx={2}
              fill={R.signal}
              opacity={0.25 + 0.65 * decorrelation * (((rIdx * 7 + cIdx * 3) % 5) / 5)}
            />
          );
        }),
      )}

      {/* Horizon bar & VRAM meter */}
      <text x={44} y={310} fontFamily={MONO} fontSize={11} fill={R.world}>
        Variety of the data: {(decorrelation * 100).toFixed(0)}%
      </text>
      <rect x={44} y={320} width={276} height={12} rx={2} fill="#fff" stroke={R.line} />
      <rect x={44} y={320} width={276 * decorrelation} height={12} rx={2} fill={R.goal} />

      <text x={44} y={356} fontFamily={MONO} fontSize={11} fill={R.world}>
        {(throughput / 1000).toFixed(1)}k steps per second, {vramGb.toFixed(1)} of 24 GB memory
      </text>
      <rect x={44} y={366} width={276} height={12} rx={2} fill="#fff" stroke={R.line} />
      <rect
        x={44}
        y={366}
        width={clamp((vramGb / 24) * 276, 8, 276)}
        height={12}
        rx={2}
        fill={vramGb > 20 ? R.error : R.plan}
      />

      {/* Right Wall-Clock Convergence Plot */}
      <rect x={362} y={96} width={336} height={304} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.5} />
      <text x={378} y={118} fontFamily={MONO} fontSize={11.5} fill={R.world}>
        Walking score over 24 minutes of training
      </text>
      <line x1={388} y1={368} x2={678} y2={368} stroke={R.line} strokeWidth={1.3} />
      <line x1={388} y1={170} x2={388} y2={368} stroke={R.line} strokeWidth={1.3} />
      <line x1={388} y1={190} x2={678} y2={190} stroke={R.goal} strokeWidth={1.2} strokeDasharray="4 4" opacity={0.5} />
      <path d={curvePath} fill="none" stroke={R.goal} strokeWidth={3} />
      <text x={392} y={386} fontFamily={MONO} fontSize={11} fill={R.world}>
        0 to 24 minutes; dashed line: full score
      </text>
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 2.5 · A teacher that sees more than the robot
// ---------------------------------------------------------------------------
type CriticMode = "sym" | "asym";

export function Rrl2_5() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [criticMode, setCriticMode] = useState<CriticMode>("asym");
  const [privSpread, setPrivSpread] = useState(0.75);
  const [obsNoise, setObsNoise] = useState(0.35);
  const [playing, toggle] = useReducer((p) => !p, true);
  const [phase, setPhase] = useState(0.4);

  useRafLoop(
    (dt) => setPhase((p) => (p + dt * 0.45) % 1),
    { playing: playing && inView && !reduced },
  );

  // 36 simulated rollout evaluations across hidden payload + friction states
  const data = useMemo(() => {
    const rng = mulberry32(9001 + Math.round(privSpread * 100) + Math.round(obsNoise * 100));
    const pts: { rTrue: number; vPred: number; ice: boolean }[] = [];
    for (let i = 0; i < 36; i++) {
      const baseState = (rng() - 0.5) * 4.0;
      const hiddenEnv = (rng() - 0.5) * 4.2 * privSpread;
      const rTrue = baseState + hiddenEnv + sampleNormal(rng) * 0.22;
      // Symmetric critic V(o) cannot observe hiddenEnv -> huge residual!
      // Asymmetric critic V(s_priv) observes hiddenEnv cleanly -> tight diagonal!
      const vPred =
        criticMode === "sym"
          ? baseState + sampleNormal(rng) * obsNoise * 0.7
          : baseState + hiddenEnv + sampleNormal(rng) * 0.2;
      pts.push({ rTrue, vPred, ice: hiddenEnv < -0.6 });
    }
    const meanR = pts.reduce((a, p) => a + p.rTrue, 0) / pts.length;
    const varR = pts.reduce((a, p) => a + Math.pow(p.rTrue - meanR, 2), 0) / pts.length;
    const mse = pts.reduce((a, p) => a + Math.pow(p.rTrue - p.vPred, 2), 0) / pts.length;
    const expVar = 1 - mse / Math.max(varR, 1e-4);
    return { pts, mse, expVar };
  }, [criticMode, privSpread, obsNoise]);

  const mapX = (v: number) => clamp(404 + ((v + 4.5) / 9.0) * 268, 396, 682);
  const mapY = (v: number) => clamp(370 - ((v + 4.5) / 9.0) * 238, 128, 378);

  const walkT = reduced ? 0.45 : phase;
  const robotX = 56 + walkT * 240;
  const onIce = robotX > 165 && robotX < 255;

  return (
    <Stage
      innerRef={ref}
      title="Fig 2.5 · A teacher that sees more than the robot"
      ariaLabel={`${criticMode} critic explained variance ${(data.expVar * 100).toFixed(0)}%, residual MSE ${data.mse.toFixed(2)}`}
      controls={
        <>
          <Transport
            playing={playing}
            onPlay={toggle}
            onStep={() => setPhase((p) => (p + 0.1) % 1)}
            onReset={() => {
              setCriticMode("asym");
              setPrivSpread(0.75);
              setObsNoise(0.35);
            }}
          />
          <Tabs
            value={criticMode}
            onChange={setCriticMode}
            options={[
              { id: "asym", label: "Critic sees everything" },
              { id: "sym", label: "Critic sees sensors only" },
            ]}
          />
          <Slider
            label="Hidden differences"
            min={0.1}
            max={1.0}
            step={0.1}
            value={privSpread}
            onChange={setPrivSpread}
            fmt={(v) => `${(v * 100).toFixed(0)}%`}
          />
          <Slider
            label="Sensor noise"
            min={0.1}
            max={0.8}
            step={0.1}
            value={obsNoise}
            onChange={setObsNoise}
            fmt={(v) => v.toFixed(1)}
          />
        </>
      }
    >
      <Readout
        rows={[
          { label: "critic input", value: criticMode === "asym" ? "sensors, friction, load" : "sensors only", color: criticMode === "asym" ? R.goal : R.error },
          { label: "mean squared error", value: `${data.mse.toFixed(3)}`, color: data.mse > 0.8 ? R.error : R.goal },
          { label: "explained variance", value: `${(data.expVar * 100).toFixed(1)}%`, color: data.expVar > 0.8 ? R.goal : R.plan },
        ]}
      />
      <Legend
        x={476}
        y={28}
        items={[
          { color: R.goal, label: "perfect prediction" },
          { color: R.signal, label: "normal ground" },
          { color: R.error, label: "hidden ice or heavy load" },
        ]}
      />

      {/* Left Robot Crossing Terrain with Hidden Friction/Payload */}
      <rect x={24} y={96} width={332} height={304} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.5} />
      <text x={38} y={118} fontFamily={MONO} fontSize={11.5} fill={R.world}>
        Training in simulation
      </text>

      {/* Floor + hidden ice patch */}
      <rect x={40} y={326} width={300} height={18} rx={2} fill={R.line} stroke={R.world} />
      <rect x={165} y={326} width={90} height={18} rx={2} fill={R.fillRed} stroke={R.error} strokeWidth={1.5} />
      <text x={173} y={360} fontFamily={MONO} fontSize={11} fill={R.world}>
        hidden ice (μ = 0.15)
      </text>

      {/* Stepping quadruped body + legs + hidden payload */}
      <g transform={`translate(${robotX} ${onIce ? 278 : 272})`}>
        <rect x={-24} y={0} width={48} height={16} rx={2} fill={R.ink} />
        <rect x={-18} y={-17} width={36} height={16} rx={2} fill={R.error} />
        <text x={0} y={-5} textAnchor="middle" fontFamily={MONO} fontSize={11} fill="#fff">
          load
        </text>
        <line x1={-16} y1={16} x2={-18 + Math.sin(walkT * 18) * 9} y2={52} stroke={R.ink} strokeWidth={4.5} strokeLinecap="round" />
        <line x1={16} y1={16} x2={18 - Math.sin(walkT * 18) * 9} y2={52} stroke={R.ink} strokeWidth={4.5} strokeLinecap="round" />
      </g>

      <rect x={38} y={136} width={304} height={64} rx={2} fill="#fff" stroke={R.line} />
      <text x={50} y={158} fontFamily={MONO} fontSize={11} fill={R.ink}>
        Actor: uses the robot’s own sensors
      </text>
      <text x={50} y={182} fontFamily={MONO} fontSize={11} fontWeight={600} fill={criticMode === "asym" ? R.goal : R.error}>
        {criticMode === "asym"
          ? "Critic: knows friction and load, training only"
          : "Critic: cannot see friction or load"}
      </text>

      {/* Right Value vs Return Calibration Scatter */}
      <rect x={370} y={96} width={328} height={304} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.5} />
      <text x={384} y={118} fontFamily={MONO} fontSize={11.5} fill={R.world}>
        Actual return (up), predicted return (across)
      </text>
      <line x1={396} y1={374} x2={682} y2={132} stroke={R.goal} strokeWidth={1.8} strokeDasharray="5 4" />
      {data.pts.map((p, i) => (
        <circle
          key={i}
          cx={mapX(p.vPred)}
          cy={mapY(p.rTrue)}
          r={4.5}
          fill={p.ice ? R.error : R.signal}
          opacity={0.78}
        />
      ))}
      <text x={450} y={389} fontFamily={MONO} fontSize={11} fill={R.world}>
        The closer to the line, the better.
      </text>
    </Stage>
  );
}

// ---------------------------------------------------------------------------
// Fig 2.6 · Small safeguards that keep PPO stable
// ---------------------------------------------------------------------------
type LrSchedule = "adaptive" | "fixed";

export function Rrl2_6() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [lrMode, setLrMode] = useState<LrSchedule>("adaptive");
  const [advNorm, setAdvNorm] = useState(true);
  const [gradClip, setGradClip] = useState(true);
  const [klTarget, setKlTarget] = useState(0.015);
  const [playing, toggle] = useReducer((p) => !p, true);
  const [iter, setIter] = useState(44);

  useRafLoop(
    (dt) => setIter((k) => (k + dt * 7.5) % 60),
    { playing: playing && inView && !reduced },
  );

  // Simulate 60 PPO iterations with Rudin adaptive KL LR controller
  const run = useMemo(() => {
    const rng = mulberry32(31415);
    let lr = 1e-3;
    let perf = 12;
    const history: { k: number; perf: number; kl: number; lr: number }[] = [];

    for (let k = 0; k < 60; k++) {
      // Unnormalized advantages or missing grad clip inject occasional step spikes
      const noiseScale = (advNorm ? 1.0 : 2.3) * (gradClip ? 1.0 : 1.75);
      const rawStep = (lr / 1e-3) * 0.014 * noiseScale * (0.85 + 0.35 * rng());
      const kl = clamp(rawStep * (1.1 - 0.3 * (perf / 100)), 0.002, 0.09);

      if (kl > 0.042) {
        // Trust region violated -> policy performance collapses!
        perf = clamp(perf - (kl - 0.035) * 420, 5, 100);
      } else {
        perf = clamp(perf + (100 - perf) * (0.08 + 0.04 * (advNorm ? 1 : 0.4)) * (kl / 0.015), 5, 98.5);
      }

      if (lrMode === "adaptive") {
        if (kl > klTarget * 2.0) lr = Math.max(lr / 1.5, 1e-5);
        else if (kl < klTarget * 0.5) lr = Math.min(lr * 1.5, 5e-3);
      }
      history.push({ k, perf, kl, lr });
    }
    return history;
  }, [lrMode, advNorm, gradClip, klTarget]);

  const kCur = clamp(Math.floor(reduced ? 50 : iter), 0, 59);
  const cur = run[kCur];

  const pxL = (k: number) => 46 + (k / 59) * 308;
  const pyPerf = (p: number) => 368 - (p / 100) * 222;
  const perfPath = run
    .map((pt, i) => `${i === 0 ? "M" : "L"} ${pxL(pt.k).toFixed(1)} ${pyPerf(pt.perf).toFixed(1)}`)
    .join(" ");

  const pxR = (k: number) => 404 + (k / 59) * 276;
  const klPath = run
    .map((pt, i) => `${i === 0 ? "M" : "L"} ${pxR(pt.k).toFixed(1)} ${(224 - clamp(pt.kl / 0.06, 0, 1) * 86).toFixed(1)}`)
    .join(" ");
  const lrPath = run
    .map((pt, i) => {
      const logLr = (Math.log10(pt.lr) + 5) / 2.7; // [-5..-2.3] -> [0..1]
      return `${i === 0 ? "M" : "L"} ${pxR(pt.k).toFixed(1)} ${(374 - clamp(logLr, 0, 1) * 90).toFixed(1)}`;
    })
    .join(" ");

  return (
    <Stage
      innerRef={ref}
      title="Fig 2.6 · Small safeguards that keep PPO stable"
      ariaLabel={`Iteration ${kCur + 1}: return=${cur.perf.toFixed(1)}%, approx_kl=${cur.kl.toFixed(4)}, lr=${cur.lr.toExponential(1)}`}
      controls={
        <>
          <Transport
            playing={playing}
            onPlay={toggle}
            onStep={() => setIter((k) => (Math.floor(k) + 3) % 60)}
            onReset={() => {
              setLrMode("adaptive");
              setAdvNorm(true);
              setGradClip(true);
              setKlTarget(0.015);
              setIter(44);
            }}
          />
          <Tabs
            value={lrMode}
            onChange={setLrMode}
            options={[
              { id: "adaptive", label: "Adaptive step" },
              { id: "fixed", label: "Fixed step" },
            ]}
          />
          <Btn active={advNorm} onClick={() => setAdvNorm((v) => !v)}>
            Rescale advantages: {advNorm ? "on" : "off"}
          </Btn>
          <Btn active={gradClip} onClick={() => setGradClip((v) => !v)}>
            Limit gradients: {gradClip ? "on" : "off"}
          </Btn>
          <Slider
            label="KL target"
            min={0.005}
            max={0.03}
            step={0.005}
            value={klTarget}
            onChange={setKlTarget}
            fmt={(v) => v.toFixed(3)}
          />
        </>
      }
    >
      <Readout
        rows={[
          { label: "update", value: `${kCur + 1} of 60, score ${cur.perf.toFixed(1)}%`, color: cur.perf > 80 ? R.goal : R.error },
          { label: "KL estimate", value: `${cur.kl.toFixed(4)} (target ${klTarget.toFixed(3)})`, color: cur.kl > klTarget * 2 ? R.error : R.signal },
          { label: "learning rate", value: `${cur.lr.toExponential(2)}`, color: R.plan },
        ]}
      />
      <Legend
        x={476}
        y={28}
        items={[
          { color: R.goal, label: "score" },
          { color: R.signal, label: "size of each update (KL)" },
          { color: R.plan, label: "learning rate" },
        ]}
      />

      {/* Left Episode Return Plot */}
      <rect x={24} y={96} width={346} height={304} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.5} />
      <text x={38} y={118} fontFamily={MONO} fontSize={11.5} fill={R.world}>
        Score over 60 updates
      </text>
      <line x1={46} y1={368} x2={354} y2={368} stroke={R.line} strokeWidth={1.3} />
      <line x1={46} y1={146} x2={46} y2={368} stroke={R.line} strokeWidth={1.3} />
      <path d={perfPath} fill="none" stroke={R.goal} strokeWidth={2.8} />
      <circle cx={pxL(cur.k)} cy={pyPerf(cur.perf)} r={6} fill={R.goal} stroke="#fff" strokeWidth={2} />

      {/* Right Top: KL Monitor */}
      <rect x={384} y={96} width={314} height={144} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.5} />
      <text x={398} y={118} fontFamily={MONO} fontSize={11.5} fill={R.world}>
        Size of each update (dashed: 2 × target)
      </text>
      <line
        x1={404}
        y1={224 - clamp((klTarget * 2) / 0.06, 0, 1) * 86}
        x2={680}
        y2={224 - clamp((klTarget * 2) / 0.06, 0, 1) * 86}
        stroke={R.error}
        strokeWidth={1.4}
        strokeDasharray="4 3"
      />
      <line x1={404} y1={224} x2={680} y2={224} stroke={R.line} strokeWidth={1.2} />
      <path d={klPath} fill="none" stroke={R.signal} strokeWidth={2.3} />
      <circle cx={pxR(cur.k)} cy={224 - clamp(cur.kl / 0.06, 0, 1) * 86} r={5} fill={R.signal} />

      {/* Right Bottom: Adaptive LR */}
      <rect x={384} y={252} width={314} height={148} rx={2} fill={R.card} stroke={R.line} strokeWidth={1.5} />
      <text x={398} y={272} fontFamily={MONO} fontSize={11.5} fill={R.world}>
        Learning rate (log scale, 0.00001 to 0.005)
      </text>
      <line x1={404} y1={374} x2={680} y2={374} stroke={R.line} strokeWidth={1.2} />
      <path d={lrPath} fill="none" stroke={R.plan} strokeWidth={2.4} />
      <circle
        cx={pxR(cur.k)}
        cy={374 - clamp((Math.log10(cur.lr) + 5) / 2.7, 0, 1) * 90}
        r={5}
        fill={R.plan}
      />
    </Stage>
  );
}
