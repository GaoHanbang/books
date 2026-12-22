"use client";

import { useMemo, useState } from "react";
import { adse3, matVec, reconstructRigidChain, reconstructRodMagnus, type Vec6 } from "@/lib/solvers";
import { Btn, Legend, R, Scene3D, Slider, Stage, dot3, seg3, triad3, useOrbit, type Prim3D } from "../kit";
import { Panel, Row, Txt, resetView, type FigureLang } from "./parts";
import { floor3, poseToRQ } from "./rod3d";

/*
 * Fig 1.1: a chain of N rigid links beside the continuous rod it approaches, and the
 * terms of the compatibility equation at one chosen section.
 */
export function GvsRigidToCosserat({ lang = "zh" }: { lang?: FigureLang } = {}) {
  const en = lang === "en";
  const [N, setN] = useState(8);
  const [kBend, setKBend] = useState(2.2);
  const [kTwist, setKTwist] = useState(1.2);
  const [sInspect, setSInspect] = useState(0.65);
  const orbit = useOrbit(-38, 22);
  const L = 1.0;

  const data = useMemo(() => {
    const xiFn = (x: number): Vec6 => {
      const s = x / L;
      return [kTwist, 0.35 * Math.sin(Math.PI * s) * kTwist, kBend * (1 - 0.5 * s), 1, 0, 0];
    };
    const cont = reconstructRodMagnus(xiFn, L, 40);
    // Bending angle of each link, taken at the middle of its stretch of rod.
    const jointAngles: number[] = [];
    const dl = L / N;
    for (let i = 0; i < N; i++) {
      const xm = (i + 0.5) * dl;
      jointAngles.push(xiFn(xm)[2] * dl);
    }
    const chain = reconstructRigidChain(jointAngles, L);
    // The chain is planar, so its tip error is measured against the rod without twist.
    const planarCont = reconstructRodMagnus((x) => [0, 0, kBend * (1 - 0.5 * (x / L)), 1, 0, 0], L, 40);
    const tipP = planarCont.poses[planarCont.poses.length - 1];
    const tipC = chain.pts[chain.pts.length - 1];
    const tipErr = Math.hypot(tipC[0] - tipP[0][3], tipC[1] - tipP[1][3]);

    // Compatibility terms at X = sInspect * L when kBend grows by 1 rad/m per second.
    const idx = Math.min(Math.round(sInspect * 40), 40);
    const gX = cont.poses[idx];
    const xiX = xiFn(sInspect * L);
    const xiDot: Vec6 = [0, 0, 1 - 0.5 * sInspect, 0, 0, 0];
    // Simplified estimate of the section velocity in its own frame.
    const etaApprox: Vec6 = [0, 0, sInspect * (1 - 0.25 * sInspect), 0, 0.5 * sInspect * sInspect, 0];
    const adXiEta = matVec(adse3(xiX), etaApprox);
    return { cont, chain, tipErr, gX, xiX, xiDot, adXiEta };
  }, [N, kBend, kTwist, sInspect]);

  const prims = useMemo<Prim3D[]>(() => {
    const out: Prim3D[] = [...floor3([-0.2, 1], [-0.4, 0.6], 0.2)];
    for (let i = 0; i < data.cont.poses.length - 1; i++) {
      out.push(seg3(poseToRQ(data.cont.poses[i]).r, poseToRQ(data.cont.poses[i + 1]).r, R.signal, { width: 4 }));
    }
    for (let i = 0; i < data.chain.pts.length - 1; i++) {
      out.push(seg3(data.chain.pts[i], data.chain.pts[i + 1], R.plan, { width: 2.4, dash: "5 3" }));
      out.push(dot3(data.chain.pts[i], R.plan, { r: 3.2 }));
    }
    const { r, q } = poseToRQ(data.gX);
    out.push(...triad3(r, q, 0.2, ["e₁", "e₂", "e₃"], [R.error, R.goal, R.signal]));
    return out;
  }, [data]);

  const cam = {
    yawDeg: orbit.yawDeg,
    pitchDeg: orbit.pitchDeg,
    dist: 2.6,
    zoom: 315,
    cx: 236,
    cy: 280,
    target: [0.4, 0.2, 0.05] as const,
  };
  const n2 = (v: number) => (Math.abs(v) < 0.005 ? "0.00" : v.toFixed(2).replace("-", "−"));
  const n1 = (v: number) => v.toFixed(1).replace("-", "−");

  return (
    <Stage
      title={
        en
          ? "Fig 1.1 · From a rigid chain to a flexible rod (drag to turn the view)"
          : "图 1.1 · 从刚体链到柔性杆（拖动可旋转视角）"
      }
      ariaLabel={
        en
          ? "3D view of a chain of rigid links next to the continuous rod it approaches"
          : "刚体连杆链与它所逼近的连续杆的三维对比"
      }
      svgProps={orbit.svgProps}
      controls={
        <>
          <Slider label={en ? "Links" : "连杆数"} min={2} max={36} step={1} value={N} onChange={setN} />
          <Slider label={en ? "Bending k₃" : "弯曲 k₃"} min={-2.5} max={3.5} step={0.1} value={kBend} onChange={setKBend} fmt={n1} />
          <Slider label={en ? "Twist k₁" : "扭转 k₁"} min={0} max={3.0} step={0.1} value={kTwist} onChange={setKTwist} fmt={n1} />
          <Slider label={en ? "Section X/L" : "截面 X/L"} min={0} max={1} step={0.05} value={sInspect} onChange={setSInspect} fmt={(v) => v.toFixed(2)} />
          <Btn onClick={orbit.reset}>{resetView(lang)}</Btn>
        </>
      }
    >
      <Scene3D cam={cam} prims={prims} />
      <Legend
        x={24}
        y={32}
        items={[
          { color: R.signal, label: en ? "Continuous rod, bent and twisted" : "连续杆（弯曲加扭转）" },
          { color: R.plan, label: en ? `Chain of ${N} rigid links, bent only` : `${N} 节刚体链（只弯曲）`, dash: true },
        ]}
      />
      <Txt x={24} y={82}>
        {en
          ? `Tip of the chain is ${(data.tipErr * 1000).toFixed(1)} mm from the untwisted rod`
          : `链的末端与无扭转的杆相差 ${(data.tipErr * 1000).toFixed(1)} mm`}
      </Txt>

      <Panel x={456} y={24} w={248} h={212} title={en ? `At the section X/L = ${sInspect.toFixed(2)}` : `截面 X/L = ${sInspect.toFixed(2)} 处`}>
        <Row x={470} y={72} w={220} label={en ? "Position (m)" : "位置 (m)"} value={`${n2(data.gX[0][3])}, ${n2(data.gX[1][3])}, ${n2(data.gX[2][3])}`} />
        <Row x={470} y={94} w={220} label={en ? "Rates k₁, k₂, k₃" : "弯扭率 k₁, k₂, k₃"} value={`${n1(data.xiX[0])}, ${n1(data.xiX[1])}, ${n1(data.xiX[2])}`} />
        <line x1={470} x2={690} y1={106} y2={106} stroke={R.line} />
        <Txt x={470} y={126}>{"η′ = dξ/dt − ad_{ξ} η"}</Txt>
        <Row x={470} y={148} w={220} label={en ? "dk₃/dt" : "dk₃/dt"} value={`${n2(data.xiDot[2])} rad/(m·s)`} />
        <Row x={470} y={170} w={220} label={en ? "Correction, ω₁, ω₂" : "修正项 ω₁, ω₂"} value={`${n2(-data.adXiEta[0])}, ${n2(-data.adXiEta[1])}`} />
        <Row x={470} y={192} w={220} label={en ? "Correction, v₁, v₂" : "修正项 v₁, v₂"} value={`${n2(-data.adXiEta[3])}, ${n2(-data.adXiEta[4])}`} />
        <Txt x={470} y={218} size={11} color={R.world}>
          {en ? "with a simplified estimate of η" : "其中 η 取简化估计值"}
        </Txt>
      </Panel>
      <Txt x={456} y={260} color={R.world}>
        {kTwist > 0
          ? en ? "Twist and bending do not commute:" : "扭转与弯曲的次序不能交换："
          : en ? "Without twist, the correction to" : "没有扭转时，"}
      </Txt>
      <Txt x={456} y={278} color={R.world}>
        {kTwist > 0
          ? en ? "the ω₁, ω₂ correction is not zero." : "ω₁、ω₂ 的修正项不为零。"
          : en ? "ω₁ and ω₂ is zero." : "ω₁、ω₂ 的修正项为零。"}
      </Txt>
    </Stage>
  );
}

export function GvsRigidToCosseratEn() {
  return <GvsRigidToCosserat lang="en" />;
}
