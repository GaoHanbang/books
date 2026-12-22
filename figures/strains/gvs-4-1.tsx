"use client";

import { useMemo, useState } from "react";
import rawData from "@/data/boyer2021_benchmarks.json";
import { Btn, Legend, R, Scene3D, Slider, Stage, Tabs, dot3, seg3, useOrbit, useStageVisibility, type Prim3D } from "../kit";
import { Axes, Panel, PlayButtons, Row, Txt, fitPlane, resetView, smoothPath, useFrames, type FigureLang } from "./parts";
import { floor3 } from "./rod3d";

type TabId = "test5" | "test6";

const t5 = rawData.test5_bent_released;
const t6 = rawData.test6_flying_beam;

/*
 * Fig 4.1: two recorded simulations of a 10 m beam. In the first it is clamped, bent and
 * released; in the second it flies freely after a push of 5 seconds.
 */
export function GvsDynamicsPlayer({ lang = "zh" }: { lang?: FigureLang } = {}) {
  const en = lang === "en";
  const [tab, setTab] = useState<TabId>("test5");
  const orbit = useOrbit(-38, 22);
  const vis = useStageVisibility();
  const ts = tab === "test5" ? t5.ts : t6.ts;
  const player = useFrames(ts.length, tab === "test5" ? 20 : 10, vis.inView);
  const { frame } = player;

  const prims6 = useMemo(() => {
    const pts = t6.frames[Math.min(frame, t6.frames.length - 1)];
    const out: Prim3D[] = [...floor3([0, 44], [-8, 12], 4)];
    for (let i = 0; i < pts.length - 1; i++) {
      out.push(seg3([pts[i][0], pts[i][1], pts[i][2]], [pts[i + 1][0], pts[i + 1][1], pts[i + 1][2]], R.signal, { width: 4 }));
    }
    const last = pts[pts.length - 1];
    out.push(dot3([last[0], last[1], last[2]], R.ink, { r: 4.5 }));
    return out;
  }, [frame]);

  const maxM = Math.max(...t5.M_init.flat().map((v) => Math.abs(v)));
  const plane = fitPlane({ x: 48, y: 38, w: 376, h: 344 }, [-10, 10.4], [-9.7, 9.6]);
  const plot = (x: number, w: number, base: number, h: number, count: number, lo: number, hi: number) => ({
    mx: (i: number) => x + (i / (count - 1)) * w,
    my: (v: number) => base - ((v - lo) / (hi - lo)) * h,
  });
  const curve = (p: ReturnType<typeof plot>, values: number[]) =>
    values.map((v, i) => `${p.mx(i).toFixed(1)},${p.my(v).toFixed(1)}`).join(" ");
  const energy = plot(462, 228, 352, 90, t5.ts.length, Math.min(...t5.energies.flat()), Math.max(...t5.energies.flat()));
  const angular = t6.momentum_norms.map((m) => m[0]);
  const linear = t6.momentum_norms.map((m) => m[1]);
  const push = plot(478, 212, 208, 126, t6.ts.length, 0, 1);
  const e2 = t5.modal_convergence_e2;

  return (
    <Stage
      innerRef={vis.ref}
      title={
        tab === "test5"
          ? en ? "Fig 4.1a · A bent beam is released" : "图 4.1a · 弯曲的梁被释放"
          : en ? "Fig 4.1b · A beam flying freely in space (drag to turn the view)" : "图 4.1b · 在空间自由飞行的梁（拖动可旋转视角）"
      }
      ariaLabel={
        en
          ? "Recorded simulations of a clamped beam after release and of a beam flying freely"
          : "释放后的悬臂梁与自由飞行的梁的仿真回放"
      }
      svgProps={tab === "test6" ? orbit.svgProps : undefined}
      controls={
        <>
          <Tabs
            options={[
              { id: "test5", label: en ? "Bent and released" : "弯曲后释放" },
              { id: "test6", label: en ? "Flying freely" : "自由飞行" },
            ]}
            value={tab}
            onChange={(m) => {
              setTab(m);
              player.show(0);
            }}
          />
          <PlayButtons player={player} lang={lang} />
          <Slider label={en ? "Time" : "时间"} min={0} max={ts.length - 1} step={1} value={frame} onChange={player.show} fmt={(v) => `${(ts[v] ?? 0).toFixed(2)} s`} />
          {tab === "test6" && <Btn onClick={orbit.reset}>{resetView(lang)}</Btn>}
        </>
      }
    >
      {tab === "test5" ? (
        <g>
          <Axes plane={plane} step={5} />
          {[0, 12, 24, 36, 48].map((i) => (
            <path key={i} fill="none" stroke={R.line} strokeWidth={1.4} d={smoothPath(plane, t5.gvs_frames[i])} />
          ))}
          <path fill="none" stroke={R.signal} strokeWidth={3.4} d={smoothPath(plane, t5.gvs_frames[frame])} />
          <polyline fill="none" stroke={R.plan} strokeWidth={2.2} strokeDasharray="5 4" points={plane.line(t5.rigid10_frames[frame])} />
          <circle cx={plane.mx(0)} cy={plane.my(0)} r={5} fill={R.ink} />

          <Panel x={448} y={24} w={256} h={164} title={en ? "Mass matrix at the start" : "初始时刻的质量矩阵"}>
            {t5.M_init.map((row, i) =>
              row.map((val, j) => {
                const share = Math.abs(val) / maxM;
                return (
                  <g key={`${i}-${j}`}>
                    <rect x={462 + j * 77} y={58 + i * 40} width={74} height={37} fill={R.signal} fillOpacity={0.05 + 0.85 * share} />
                    <Txt x={499 + j * 77} y={81 + i * 40} color={share > 0.55 ? "#fff" : R.ink} anchor="middle">
                      {val.toFixed(1).replace("-", "−")}
                    </Txt>
                  </g>
                );
              }),
            )}
          </Panel>

          <Panel x={448} y={202} w={256} h={194} title={en ? "Energy" : "能量"}>
            <polyline fill="none" stroke={R.signal} strokeWidth={1.8} points={curve(energy, t5.energies.map((e) => e[0]))} />
            <polyline fill="none" stroke={R.plan} strokeWidth={1.8} points={curve(energy, t5.energies.map((e) => e[1]))} />
            <polyline fill="none" stroke={R.goal} strokeWidth={2.6} points={curve(energy, t5.energies.map((e) => e[2]))} />
            <line x1={energy.mx(frame)} x2={energy.mx(frame)} y1={254} y2={354} stroke={R.ink} strokeDasharray="3 3" />
            <Txt x={690} y={224} size={11} color={R.world} anchor="end">
              {en ? `total drifts by ${(t5.energy_drift_rel * 100).toFixed(5)}%` : `总能量漂移 ${(t5.energy_drift_rel * 100).toFixed(5)}%`}
            </Txt>
            {[
              [R.signal, en ? "kinetic" : "动能"],
              [R.plan, en ? "potential" : "势能"],
              [R.goal, en ? "total" : "总和"],
            ].map(([color, label], i) => (
              <g key={label}>
                <line x1={462 + i * 78} x2={476 + i * 78} y1={378} y2={378} stroke={color} strokeWidth={4} />
                <Txt x={482 + i * 78} y={382}>{label}</Txt>
              </g>
            ))}
          </Panel>

          <Legend
            x={66}
            y={340}
            items={[
              { color: R.signal, label: en ? "Strain model, 3 shapes" : "应变模型，3 个模态" },
              { color: R.plan, label: en ? "10 rigid links" : "10 节刚体链", dash: true },
            ]}
          />
          <Txt x={28} y={430} color={R.world}>
            {en
              ? `Largest change at the tip when one more shape is added: 1 to 2, ${e2["1"].toFixed(2)} m; 2 to 3, ${e2["2"].toFixed(2)} m; 3 to 4, ${e2["3"].toFixed(2)} m`
              : `多加一个模态时末端的最大变化：1 到 2，${e2["1"].toFixed(2)} m；2 到 3，${e2["2"].toFixed(2)} m；3 到 4，${e2["3"].toFixed(2)} m`}
          </Txt>
        </g>
      ) : (
        <g>
          <Scene3D
            cam={{ yawDeg: orbit.yawDeg, pitchDeg: orbit.pitchDeg, dist: 60, zoom: 9.7, cx: 226, cy: 235, target: [21, 3, 0] }}
            prims={prims6}
          />
          <Panel x={464} y={24} w={240} h={222} title={en ? "Total momentum" : "总动量"}>
            <line x1={push.mx(20)} x2={push.mx(20)} y1={74} y2={210} stroke={R.world} strokeDasharray="3 3" />
            <Txt x={push.mx(20)} y={66} size={11} color={R.world} anchor="middle">{en ? "push ends, 5 s" : "推力结束，5 s"}</Txt>
            <polyline fill="none" stroke={R.signal} strokeWidth={2.4} points={curve(push, angular.map((v) => v / Math.max(...angular)))} />
            <polyline fill="none" stroke={R.goal} strokeWidth={2.4} points={curve(push, linear.map((v) => v / Math.max(...linear)))} />
            <line x1={push.mx(frame)} x2={push.mx(frame)} y1={74} y2={210} stroke={R.ink} />
            <Txt x={478} y={232} size={11} color={R.world}>{en ? "each curve scaled to its own maximum" : "两条曲线各按自身最大值缩放"}</Txt>
          </Panel>
          <Panel x={464} y={262} w={240} h={84}>
            <Row x={478} y={288} w={212} mark={R.signal} label={en ? "Angular" : "角动量"} value={`${angular[frame].toFixed(2)} N·m·s`} />
            <Row x={478} y={310} w={212} mark={R.goal} label={en ? "Linear" : "线动量"} value={`${linear[frame].toFixed(2)} N·s`} />
            <Row x={478} y={332} w={212} label={en ? "Time" : "时间"} value={`${t6.ts[frame].toFixed(2)} s`} />
          </Panel>
          <Txt x={28} y={420} color={R.world}>{en ? "Beam of 10 m; one floor square is 4 m wide." : "梁长 10 m，地面每格 4 m。"}</Txt>
        </g>
      )}
    </Stage>
  );
}

export function GvsDynamicsPlayerEn() {
  return <GvsDynamicsPlayer lang="en" />;
}
