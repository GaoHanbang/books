"use client";

import { useMemo, useState } from "react";
import {
  buildStrainBasis,
  computeStiffnessMatrix,
  matVec,
  reconstructRodEuler1,
  reconstructRodMagnus,
  symCondNumber,
  type BasisKind,
  type Vec6,
} from "@/lib/solvers";
import { Btn, Legend, R, Scene3D, Slider, Stage, Tabs, seg3, useOrbit } from "../kit";
import { Panel, Row, Txt, resetView, type FigureLang } from "./parts";
import { buildRodTube3D, floor3, poseToRQ } from "./rod3d";

/*
 * Fig 3.1: a rod drawn from four strain weights, with a choice of basis, two ways of
 * integrating along the rod, and the stiffness matrix that belongs to the basis.
 */
export function GvsStrainPainter({ lang = "zh" }: { lang?: FigureLang } = {}) {
  const en = lang === "en";
  const [basis, setBasis] = useState<BasisKind>("legendre");
  const [q0, setQ0] = useState(1.2);
  const [q1, setQ1] = useState(-0.7);
  const [q2, setQ2] = useState(0.9);
  const [q3, setQ3] = useState(1.4);
  const [nSteps, setNSteps] = useState(8);
  const orbit = useOrbit(-36, 22);
  const L = 1.0;

  const data = useMemo(() => {
    const counts: [number, number, number, number, number, number] = [1, 0, 3, 0, 0, 0];
    const { Phi } = buildStrainBasis(basis, counts, L);
    const q = [q3, q0, q1, q2];
    const xiStar: Vec6 = [0, 0, 0, 1, 0, 0];
    const xiFn = (x: number): Vec6 => {
      const dq = matVec(Phi(x), q);
      return [0, 1, 2, 3, 4, 5].map((i) => xiStar[i] + dq[i]) as Vec6;
    };
    const mag = reconstructRodMagnus(xiFn, L, nSteps);
    const e1 = reconstructRodEuler1(xiFn, L, nSteps);
    const ref = reconstructRodMagnus(xiFn, L, 48);
    const tipRef = ref.poses[ref.poses.length - 1];
    const tipM = mag.poses[mag.poses.length - 1];
    const tipE = e1.poses[e1.poses.length - 1];
    const errMag = Math.hypot(tipM[0][3] - tipRef[0][3], tipM[1][3] - tipRef[1][3], tipM[2][3] - tipRef[2][3]);
    const errE1 = Math.hypot(tipE[0][3] - tipRef[0][3], tipE[1][3] - tipRef[1][3], tipE[2][3] - tipRef[2][3]);

    // Stiffness matrix of four bending shapes, with unit section stiffness.
    const K4 = computeStiffnessMatrix(basis, [0, 0, 4, 0, 0, 0], L, [1, 1, 1, 1, 1, 1]);
    const condK = symCondNumber(K4);
    return { mag, e1, errMag, errE1, K4, condK };
  }, [basis, q0, q1, q2, q3, nSteps]);

  const prims = useMemo(() => {
    const out = [
      ...floor3([-0.2, 1], [-0.4, 0.6], 0.2),
      ...buildRodTube3D(data.mag.poses, () => 0.045, {
        ringStride: Math.max(1, Math.floor(data.mag.poses.length / 8)),
        showTriads: [],
        centerWidth: 3.6,
      }),
    ];
    for (let i = 0; i < data.e1.poses.length - 1; i++) {
      out.push(seg3(poseToRQ(data.e1.poses[i]).r, poseToRQ(data.e1.poses[i + 1]).r, R.error, { width: 2.4, dash: "5 4" }));
    }
    return out;
  }, [data]);

  const maxK = Math.max(...data.K4.flat().map((v) => Math.abs(v)), 1e-6);
  const fmt = (v: number) => v.toFixed(1).replace("-", "−");
  const mm = (v: number) => `${(v * 1000).toFixed(v * 1000 < 10 ? 3 : 1)} mm`;
  const bend = (i: number) => (en ? `Bend ${i}` : `弯曲 ${i}`);

  return (
    <Stage
      title={
        en
          ? "Fig 3.1 · Draw a rod with four numbers (drag to turn the view)"
          : "图 3.1 · 用四个数画出一根杆（拖动可旋转视角）"
      }
      ariaLabel={
        en
          ? "3D rod shaped by four strain weights, with its stiffness matrix and the error of two integration methods"
          : "由四个应变权重决定形状的三维杆，以及刚度矩阵和两种积分方法的误差"
      }
      svgProps={orbit.svgProps}
      controls={
        <>
          <Tabs
            options={[
              { id: "pcs", label: en ? "Constant pieces" : "分段常数" },
              { id: "monomial", label: en ? "Powers" : "幂函数" },
              { id: "legendre", label: "Legendre" },
              { id: "chebyshev", label: "Chebyshev" },
            ]}
            value={basis}
            onChange={setBasis}
          />
          <Slider label={en ? "Twist" : "扭转"} min={-2.5} max={2.5} step={0.1} value={q3} onChange={setQ3} fmt={fmt} />
          <Slider label={bend(1)} min={-2.0} max={2.0} step={0.1} value={q0} onChange={setQ0} fmt={fmt} />
          <Slider label={bend(2)} min={-2.0} max={2.0} step={0.1} value={q1} onChange={setQ1} fmt={fmt} />
          <Slider label={bend(3)} min={-2.0} max={2.0} step={0.1} value={q2} onChange={setQ2} fmt={fmt} />
          <Slider label={en ? "Steps along the rod" : "沿杆步数"} min={2} max={24} step={1} value={nSteps} onChange={setNSteps} />
          <Btn onClick={orbit.reset}>{resetView(lang)}</Btn>
        </>
      }
    >
      <Scene3D
        cam={{ yawDeg: orbit.yawDeg, pitchDeg: orbit.pitchDeg, dist: 2.5, zoom: 300, cx: 232, cy: 290, target: [0.4, 0.2, 0.05] }}
        prims={prims}
      />
      <Legend
        x={24}
        y={32}
        items={[
          { color: R.signal, label: en ? "Rod, 4th-order steps" : "杆，4 阶积分" },
          { color: R.error, label: en ? "Same strain, 1st-order steps" : "同样的应变，1 阶积分", dash: true },
          { color: R.plan, label: en ? "One line along the surface, to show twist" : "沿表面的一条线，用来显示扭转" },
        ]}
      />

      <Panel x={476} y={24} w={228} h={258} title={en ? "Stiffness of 4 bending shapes" : "4 个弯曲模态的刚度矩阵"}>
        <Row
          x={490}
          y={68}
          w={200}
          label={en ? "Condition number" : "条件数"}
          value={data.condK > 1e5 ? data.condK.toExponential(1) : data.condK.toFixed(data.condK < 100 ? 2 : 0)}
        />
        {data.K4.map((row, i) =>
          row.map((val, j) => {
            const share = Math.abs(val) / maxK;
            return (
              <g key={`${i}-${j}`}>
                <rect x={490 + j * 50} y={82 + i * 47} width={47} height={44} fill={R.signal} fillOpacity={0.05 + 0.85 * share} />
                <Txt x={513.5 + j * 50} y={108 + i * 47} color={share > 0.6 ? "#fff" : R.ink} anchor="middle">
                  {Math.abs(val) < 0.005 ? "0" : val.toFixed(2).replace("-", "−")}
                </Txt>
              </g>
            );
          }),
        )}
      </Panel>

      <Panel x={476} y={298} w={228} h={106} title={en ? "Error at the tip" : "末端误差"}>
        <Row x={490} y={344} w={200} label={en ? "4th order" : "4 阶"} value={mm(data.errMag)} mark={R.signal} />
        <Row x={490} y={366} w={200} label={en ? "1st order" : "1 阶"} value={mm(data.errE1)} mark={R.error} dash />
        <Txt x={490} y={390} size={11} color={R.world}>
          {en ? "against a run with 48 steps, rod of 1 m" : "以 48 步的结果为参考，杆长 1 m"}
        </Txt>
      </Panel>
    </Stage>
  );
}

export function GvsStrainPainterEn() {
  return <GvsStrainPainter lang="en" />;
}
