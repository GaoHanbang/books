"use client";

import { useMemo, useState } from "react";
import { reconstructRodMagnus, type Vec6 } from "@/lib/solvers";
import { Btn, Legend, R, Scene3D, Slider, Stage, dot3, useOrbit } from "../kit";
import { Panel, Row, Txt, resetView, type FigureLang } from "./parts";
import { buildCylinderProxy3D, buildRodTube3D, floor3, poseToRQ } from "./rod3d";

/*
 * Fig 6.1: a bent and twisted rod cut into rigid cylinders for collision checks. The number
 * of cylinders is independent of the number of points used for the dynamics.
 */
export function GvsLcdVisualizer({ lang = "zh" }: { lang?: FigureLang } = {}) {
  const en = lang === "en";
  const [nDyn, setNDyn] = useState(5);
  const [nCol, setNCol] = useState(10);
  const [bend, setBend] = useState(2.3);
  const [twist, setTwist] = useState(2.2);
  const orbit = useOrbit(-36, 20);
  const L = 1.0;

  const { fine, col } = useMemo(() => {
    const xiFn = (x: number): Vec6 => [
      twist,
      0.4 * bend * Math.sin(Math.PI * (x / L)),
      bend * (0.6 + 0.8 * (x / L)),
      1,
      0,
      0,
    ];
    return {
      fine: reconstructRodMagnus(xiFn, L, 36),
      col: reconstructRodMagnus(xiFn, L, nCol),
    };
  }, [nCol, bend, twist]);

  const prims = useMemo(() => {
    const out = [
      ...floor3([-0.2, 0.8], [-0.2, 0.8], 0.2),
      ...buildRodTube3D(fine.poses, () => 0.055, { ringStride: 3, showTriads: [], centerWidth: 3 }),
    ];
    for (let i = 0; i < col.poses.length - 1; i++) {
      out.push(...buildCylinderProxy3D(col.poses[i], col.poses[i + 1], 0.06, R.world, 0.9));
    }
    for (let i = 0; i < nDyn; i++) {
      const at = fine.poses[Math.round((i / (nDyn - 1)) * (fine.poses.length - 1))];
      out.push(dot3(poseToRQ(at).r, R.ink, { r: 5 }));
    }
    return out;
  }, [fine, col, nDyn]);

  const fmt = (v: number) => v.toFixed(1);
  return (
    <Stage
      title={
        en
          ? "Fig 6.1 · Cutting a bent rod into simple slices (drag to turn the view)"
          : "图 6.1 · 把弯曲的杆切成简单的小段（拖动可旋转视角）"
      }
      ariaLabel={
        en
          ? "3D view of a bent and twisted rod covered by a row of rigid cylinders"
          : "弯曲并扭转的杆被一串刚性圆柱覆盖的三维视图"
      }
      svgProps={orbit.svgProps}
      controls={
        <>
          <Slider label={en ? "Points for the dynamics" : "动力学计算点"} min={3} max={16} step={1} value={nDyn} onChange={setNDyn} />
          <Slider label={en ? "Slices for collisions" : "碰撞检测切片"} min={2} max={20} step={1} value={nCol} onChange={setNCol} />
          <Slider label={en ? "Bending" : "弯曲"} min={0.5} max={3.5} step={0.1} value={bend} onChange={setBend} fmt={fmt} />
          <Slider label={en ? "Twist" : "扭转"} min={0} max={4.0} step={0.1} value={twist} onChange={setTwist} fmt={fmt} />
          <Btn onClick={orbit.reset}>{resetView(lang)}</Btn>
        </>
      }
    >
      <Scene3D
        cam={{ yawDeg: orbit.yawDeg, pitchDeg: orbit.pitchDeg, dist: 2.5, zoom: 300, cx: 236, cy: 272, target: [0.36, 0.34, 0.08] }}
        prims={prims}
      />
      <Panel x={464} y={28} w={240} h={94} title={en ? "Two separate choices" : "两个互不相关的选择"}>
        <Row x={478} y={76} w={212} label={en ? "Points for the dynamics" : "动力学计算点"} value={String(nDyn)} />
        <Row x={478} y={100} w={212} label={en ? "Slices for collisions" : "碰撞检测切片"} value={String(nCol)} />
      </Panel>
      <Legend
        x={466}
        y={154}
        items={[
          { color: R.signal, label: en ? "The flexible rod" : "柔性杆" },
          { color: R.world, label: en ? "Rigid cylinder slices" : "刚性圆柱切片" },
          { color: R.ink, label: en ? "Points for the dynamics (schematic)" : "动力学计算点（示意）" },
          { color: R.plan, label: en ? "Line on the surface, shows twist" : "表面上的线，显示扭转" },
        ]}
      />
      {(en
        ? ["A strongly bent rod is not convex, so", "standard collision checks cannot take it", "as one piece. Each slice is convex.", "", "The slices stay rigid: they do not", "flatten where they touch something."]
        : ["大幅弯曲的杆不是凸的，", "标准碰撞检测无法把它当作一个整体，", "而每一个切片都是凸的。", "", "切片本身是刚性的，", "接触处不会被压扁。"]
      ).map((line, i) => (line ? <Txt key={i} x={466} y={264 + 19 * i} color={R.world}>{line}</Txt> : null))}
    </Stage>
  );
}

export function GvsLcdVisualizerEn() {
  return <GvsLcdVisualizer lang="en" />;
}
