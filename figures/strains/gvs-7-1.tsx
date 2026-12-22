"use client";

import { useMemo, useState } from "react";
import {
  buildStrainBasis,
  computeStiffnessMatrix,
} from "@/lib/solvers";
import { R, Slider, Stage, svgArrow } from "../kit";
import { Panel, Row, Txt, type FigureLang } from "./parts";

/*
 * Fig 7.1: speculative sketch, not a result of the three papers. A small contact force on a
 * straight arm with two cables; which of the resulting shape changes do the cables register?
 */
export function GvsSpeculativeObserver({ lang = "zh" }: { lang?: FigureLang } = {}) {
  const en = lang === "en";
  const [sContact, setSContact] = useState(0.65);
  const [fAngleDeg, setFAngleDeg] = useState(90);
  const [fMag, setFMag] = useState(1.5);
  const L = 0.75;

  const res = useMemo(() => {
    // 2 Legendre bending modes + 1 axial stretch mode (illustrative parameters)
    const counts: [number, number, number, number, number, number] = [0, 0, 2, 1, 0, 0];
    const { Phi } = buildStrainBasis("legendre", counts, L);
    const sig: [number, number, number, number, number, number] = [1, 1, 0.35, 120, 1, 1];
    const K = computeStiffnessMatrix("legendre", counts, L, sig);
    const xC = sContact * L;
    const fx = fMag * Math.cos((fAngleDeg * Math.PI) / 180);
    const fy = fMag * Math.sin((fAngleDeg * Math.PI) / 180);

    // Simplified straight-reference planar Jacobian at X = xC:
    // J_tip_y = int_0^xC (xC - s) * Phi_kz(s) ds,  J_tip_x = int_0^xC Phi_px(s) ds
    const jx = [0, 0, 0];
    const jy = [0, 0, 0];
    const ns = 40;
    const ds = xC / ns;
    for (let i = 0; i < ns; i++) {
      const s = (i + 0.5) * ds;
      const P = Phi(s);
      for (let m = 0; m < 3; m++) {
        jy[m] += ds * (xC - s) * P[2][m];
        jx[m] += ds * P[3][m];
      }
    }
    const Qext = [0, 1, 2].map((m) => jx[m] * fx + jy[m] * fy);
    // K is diagonal, so dq = Qext / K_ii
    const dq = [0, 1, 2].map((m) => Qext[m] / K[m][m]);
    // Two cables at 0.01 m on either side of the axis: shortening of each cable.
    const dY = 0.01;
    const b1 = [0, 0, 0];
    const b2 = [0, 0, 0];
    for (let i = 0; i < 40; i++) {
      const s = ((i + 0.5) * L) / 40;
      const P = Phi(s);
      for (let m = 0; m < 3; m++) {
        b1[m] += (L / 40) * (-dY * P[2][m] + P[3][m]);
        b2[m] += (L / 40) * (+dY * P[2][m] + P[3][m]);
      }
    }
    const dl1 = -(b1[0] * dq[0] + b1[1] * dq[1] + b1[2] * dq[2]);
    const dl2 = -(b2[0] * dq[0] + b2[1] * dq[1] + b2[2] * dq[2]);
    // Two cables at a constant distance from the axis do not register mode 1 (S-shaped bending).
    const obsRatio = Math.hypot(dq[0], dq[2]) / Math.max(Math.hypot(dq[0], dq[1], dq[2]), 1e-9);
    return { fx, fy, xC, dq, dl1, dl2, obsRatio };
  }, [sContact, fAngleDeg, fMag]);

  const mx = (x: number) => 90 + x * 640;
  const y0 = 172;
  const cx = mx(res.xC);
  const n = (v: number, digits: number) => (Math.abs(v) < 0.5 * 10 ** -digits ? 0 : v).toFixed(digits).replace("-", "−");
  const values = en
    ? [
        ["Even bending", n(res.dq[0], 3), "changes the cable lengths"],
        ["S-shaped bending", n(res.dq[1], 3), "leaves both lengths unchanged"],
        ["Stretch", n(res.dq[2], 4), "changes the cable lengths"],
      ]
    : [
        ["均匀弯曲", n(res.dq[0], 3), "会改变绳长"],
        ["S 形弯曲", n(res.dq[1], 3), "两根绳长都不变"],
        ["伸长", n(res.dq[2], 4), "会改变绳长"],
      ];

  return (
    <Stage
      title={en ? "Fig 7.1 · Which touches could two cables feel? (speculative)" : "图 7.1 · 两根绳索能感觉到哪些接触？（推测性示意）"}
      ariaLabel={
        en
          ? "Speculative sketch of a straight arm with two cables and a contact force, with the shape changes the cables can and cannot register"
          : "推测性示意：带两根绳索的直臂受到接触力，以及绳索能与不能感知的形状变化"
      }
      controls={
        <>
          <Slider label={en ? "Contact at X/L" : "接触位置 X/L"} min={0.15} max={1.0} step={0.05} value={sContact} onChange={setSContact} fmt={(v) => v.toFixed(2)} />
          <Slider label={en ? "Direction" : "力的方向"} min={0} max={180} step={5} value={fAngleDeg} onChange={setFAngleDeg} fmt={(v) => `${v}°`} />
          <Slider label={en ? "Force" : "力的大小"} min={0.2} max={3.0} step={0.2} value={fMag} onChange={setFMag} fmt={(v) => `${v.toFixed(1)} N`} />
        </>
      }
    >
      <rect x={24} y={20} width={672} height={34} rx={2} fill={R.fillAmber} stroke={R.plan} />
      <Txt x={360} y={41} bold anchor="middle">
        {en
          ? "Speculative toy model with made-up parameters. Not a result of the three papers."
          : "推测性的玩具模型，参数为示意值，不是三篇论文的结论。"}
      </Txt>

      {/* Arm and its two cables; the distance between them is exaggerated. */}
      <rect x={76} y={y0 - 44} width={14} height={88} fill={R.world} />
      <line x1={mx(0)} x2={mx(L)} y1={y0} y2={y0} stroke={R.line} strokeWidth={24} />
      {[-1, 1].map((side) => (
        <g key={side}>
          <line x1={mx(0)} x2={mx(L)} y1={y0 + 20 * side} y2={y0 + 20 * side} stroke={R.signal} strokeWidth={2} />
          <circle cx={mx(L)} cy={y0 + 20 * side} r={3.5} fill={R.signal} />
          <Txt x={mx(L) + 12} y={y0 + 20 * side + 4}>
            {side < 0 ? (en ? "Cable 1" : "绳索 1") : en ? "Cable 2" : "绳索 2"}
          </Txt>
        </g>
      ))}
      {svgArrow(cx, y0, cx + res.fx * 24, y0 - res.fy * 24, R.error, 3.2, 11)}
      <circle cx={cx} cy={y0} r={5.5} fill={R.error} />
      <Txt x={cx} y={y0 + 41} anchor="middle">{en ? "contact" : "接触点"}</Txt>

      <Panel x={24} y={236} w={420} h={138} title={en ? "Change of shape caused by the contact" : "接触引起的形状变化"}>
        {values.map(([label, value, effect], i) => (
          <g key={label}>
            <Txt x={38} y={286 + 24 * i} color={R.world}>{label}</Txt>
            <Txt x={212} y={286 + 24 * i} bold anchor="end">{value}</Txt>
            <Txt x={232} y={286 + 24 * i}>{effect}</Txt>
          </g>
        ))}
        <Txt x={38} y={360} size={11} color={R.world}>{en ? "weights of the three shapes (linear estimate)" : "三个模态的权重（线性估计）"}</Txt>
      </Panel>
      <Panel x={460} y={236} w={236} h={138} title={en ? "What the cables register" : "绳索感知到的变化"}>
        <Row x={474} y={286} w={208} label={en ? "Cable 1 shortens by" : "绳索 1 缩短"} value={`${n(res.dl1 * 1000, 2)} mm`} />
        <Row x={474} y={310} w={208} label={en ? "Cable 2 shortens by" : "绳索 2 缩短"} value={`${n(res.dl2 * 1000, 2)} mm`} />
        <Row x={474} y={334} w={208} label={en ? "Visible part" : "可感知部分"} value={`${(res.obsRatio * 100).toFixed(1)}%`} />
        <Txt x={474} y={360} size={11} color={R.world}>{en ? "of the change of shape" : "占全部形状变化的比例"}</Txt>
      </Panel>
      <Txt x={24} y={402} color={R.world}>
        {en
          ? "A push that mainly causes S-shaped bending is almost invisible from the base of the arm."
          : "如果推力主要引起 S 形弯曲，从臂的根部几乎察觉不到。"}
      </Txt>
    </Stage>
  );
}

export function GvsSpeculativeObserverEn() {
  return <GvsSpeculativeObserver lang="en" />;
}
