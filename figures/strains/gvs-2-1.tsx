"use client";

import { useState } from "react";
import rawData from "@/data/boyer2021_benchmarks.json";
import { Legend, R, Slider, Stage, Tabs } from "../kit";
import { Axes, Panel, Txt, fitPlane, smoothPath, type FigureLang } from "./parts";

type Mode = "test1" | "test2" | "shear";

const BOX = { x: 58, y: 40, w: 386, h: 366 };

/*
 * Fig 2.1: three static load cases of a clamped rod. All shapes were computed beforehand
 * (shooting method and strain model) and are only drawn here.
 */
export function GvsStaticsPlayground({ lang = "zh" }: { lang?: FigureLang } = {}) {
  const en = lang === "en";
  const [mode, setMode] = useState<Mode>("test2");
  const [idx, setIdx] = useState(5);
  const [sSlice, setSSlice] = useState(0.5);
  const torques = rawData.test1_tip_torque;
  const forces = rawData.test2_follower_force;
  const last = (mode === "test1" ? torques : forces).length - 1;
  const load = Math.min(idx, last);

  let plot = null;
  let rows: { label: string; value: string }[] = [];
  let legend: { color: string; label: string; dash?: boolean }[] = [];

  if (mode === "test1") {
    const cur = torques[load];
    // The bent rod lies in the plane at 45 degrees between y and −z.
    const flat = (p: number[]) => [p[0], 0.707 * (p[1] - p[2])];
    const straight = cur.radius_exact === null;
    const plane = straight ? fitPlane(BOX, [-0.05, 1.05], [-0.5, 0.5]) : fitPlane(BOX, [-0.056, 0.056], [-0.004, 0.103]);
    plot = (
      <g>
        <Axes plane={plane} step={straight ? 0.25 : 0.02} yLabel={en ? "height (m)" : "高度 (m)"} />
        {straight ? (
          <polyline fill="none" stroke={R.signal} strokeWidth={3} points={plane.line(cur.pts.map(flat))} />
        ) : (
          torques.map((item, i) =>
            item.radius_exact ? (
              <circle
                key={item.C}
                cx={plane.mx(0)}
                cy={plane.my(item.radius_exact)}
                r={plane.k * item.radius_exact}
                fill="none"
                stroke={i === load ? R.goal : R.line}
                strokeWidth={i === load ? 2.6 : 1.4}
              />
            ) : null,
          )
        )}
        {straight
          ? null
          : cur.pts.map((p, i) => <circle key={i} cx={plane.mx(p[0])} cy={plane.my(flat(p)[1])} r={3.2} fill={R.signal} />)}
        <circle cx={plane.mx(0)} cy={plane.my(0)} r={5} fill={R.ink} />
      </g>
    );
    rows = [
      { label: en ? "Torque at the tip" : "末端力矩", value: `${cur.C.toFixed(1)} N·m` },
      {
        label: en ? "Exact radius EI/C" : "精确半径 EI/C",
        value: cur.radius_exact ? `${(cur.radius_exact * 1000).toFixed(1)} mm` : en ? "infinite (straight)" : "无穷大（直杆）",
      },
      { label: en ? "Tip position (m)" : "末端位置 (m)", value: cur.tip.map((v) => v.toFixed(3).replace("-", "−")).join(", ") },
    ];
    legend = straight
      ? [{ color: R.signal, label: en ? "Rod without load" : "未加载的杆" }]
      : [
          { color: R.goal, label: en ? "Exact circle" : "精确的圆" },
          { color: R.signal, label: en ? "Computed points of the rod" : "计算得到的杆上各点" },
          { color: R.line, label: en ? "Circles for the other torques" : "其他力矩对应的圆" },
        ];
  } else if (mode === "test2") {
    const cur = forces[load];
    const plane = fitPlane(BOX, [-18, 104], [-61, 78]);
    plot = (
      <g>
        <Axes plane={plane} step={25} />
        {forces.map((item, i) =>
          i === load ? null : (
            <path key={item.F_kN} fill="none" stroke={R.line} strokeWidth={1.4} d={smoothPath(plane, item.shooting)} />
          ),
        )}
        <path fill="none" stroke={R.goal} strokeWidth={4.5} d={smoothPath(plane, cur.shooting)} />
        <path fill="none" stroke={R.plan} strokeWidth={2.2} strokeDasharray="7 5" d={smoothPath(plane, cur.gvs)} />
        <circle cx={plane.mx(0)} cy={plane.my(0)} r={5} fill={R.ink} />
      </g>
    );
    rows = [
      { label: en ? "Force that turns with the tip" : "随末端转动的力", value: `${cur.F_kN} kN` },
      {
        label: en ? "Largest gap between the two" : "两种解的最大差距",
        value: en ? `${cur.rel_err_pct.toFixed(2)}% of the length` : `杆长的 ${cur.rel_err_pct.toFixed(2)}%`,
      },
      { label: en ? "In the paper, 3 shapes, vs GE-FEM" : "论文中 3 个模态，对比 GE-FEM", value: "1.6%" },
    ];
    legend = [
      { color: R.goal, label: en ? "Reference (shooting)" : "参考解（打靶法）" },
      { color: R.plan, label: en ? "Strain model, 5 shapes" : "应变模型，5 个模态", dash: true },
      { color: R.line, label: en ? "Other loads" : "其他载荷" },
    ];
  } else {
    const sc = rawData.shear_comparison;
    const plane = fitPlane(BOX, [-0.135, 0.06], [-0.01, 0.225]);
    const si = Math.min(Math.round(sSlice * (sc.xs.length - 1)), sc.xs.length - 1);
    const wrench = sc.cosserat_Lambda_x[si];
    const probe = sc.cosserat[si];
    const minus = (v: number, d: number) => v.toFixed(d).replace("-", "−");
    plot = (
      <g>
        <Axes plane={plane} step={0.05} />
        <path fill="none" stroke={R.plan} strokeWidth={2.4} strokeDasharray="7 5" d={smoothPath(plane, sc.kirchhoff)} />
        <path fill="none" stroke={R.signal} strokeWidth={3} d={smoothPath(plane, sc.cosserat)} />
        <circle cx={plane.mx(0)} cy={plane.my(0)} r={5} fill={R.ink} />
        <circle cx={plane.mx(probe[0])} cy={plane.my(probe[1])} r={6} fill="#fff" stroke={R.ink} strokeWidth={2.4} />
      </g>
    );
    rows = [
      { label: en ? "Chosen section X" : "所选截面 X", value: `${sc.xs[si].toFixed(2)} m` },
      { label: en ? "Bending moment there" : "该处弯矩", value: `${minus(wrench[2], 2)} N·m` },
      { label: en ? "Axial force, shear force" : "轴力，剪力", value: `${minus(wrench[3], 1)} N, ${minus(wrench[4], 1)} N` },
    ];
    legend = [
      { color: R.signal, label: en ? "Cosserat rod (can shear)" : "Cosserat 杆（可剪切）" },
      { color: R.plan, label: en ? "Kirchhoff rod (cannot)" : "Kirchhoff 杆（不可剪切）", dash: true },
      { color: R.ink, label: en ? "Chosen section" : "所选截面" },
    ];
  }

  return (
    <Stage
      title={en ? "Fig 2.1 · Three ways to load a flexible rod" : "图 2.1 · 柔性杆的三种受力情形"}
      ariaLabel={
        en
          ? "Shapes of a clamped rod under a tip torque, under a force that turns with the tip, and with and without shear"
          : "一端固定的杆在末端力矩、随动力以及考虑或不考虑剪切时的形状"
      }
      controls={
        <>
          <Tabs
            options={[
              { id: "test1", label: en ? "Torque at the tip" : "末端力矩" },
              { id: "test2", label: en ? "Force turning with the tip" : "随末端转动的力" },
              { id: "shear", label: en ? "With and without shear" : "有无剪切" },
            ]}
            value={mode}
            onChange={(m) => {
              setMode(m);
              setIdx(m === "test1" ? 1 : 5);
            }}
          />
          {mode === "shear" ? (
            <Slider label={en ? "Section X/L" : "截面 X/L"} min={0} max={1} step={0.04} value={sSlice} onChange={setSSlice} fmt={(v) => v.toFixed(2)} />
          ) : (
            <Slider
              label={en ? "Load" : "载荷"}
              min={0}
              max={last}
              step={1}
              value={load}
              onChange={setIdx}
              fmt={(v) => (mode === "test1" ? `${torques[Math.min(v, last)].C} N·m` : `${forces[Math.min(v, last)].F_kN} kN`)}
            />
          )}
        </>
      }
    >
      {plot}
      <Panel x={464} y={40} w={240} h={150}>
        {rows.map((row, i) => (
          <g key={row.label}>
            <Txt x={478} y={64 + i * 46} color={R.world}>{row.label}</Txt>
            <Txt x={478} y={82 + i * 46} size={13.5} bold>{row.value}</Txt>
          </g>
        ))}
      </Panel>
      <Legend x={466} y={222} items={legend} />
      {mode === "shear" ? (
        <g>
          <Txt x={466} y={306} color={R.world}>{en ? "Example with an unusually low shear" : "示意参数：剪切刚度取得特别低，"}</Txt>
          <Txt x={466} y={324} color={R.world}>{en ? "stiffness (GA = 400 N), chosen to make" : "GA = 400 N，使两种模型的差别"}</Txt>
          <Txt x={466} y={342} color={R.world}>{en ? "the difference easy to see." : "一眼可见。"}</Txt>
        </g>
      ) : null}
      {mode === "test1" && load > 0 ? (
        <g>
          <Txt x={466} y={306} color={R.world}>{en ? "The 1 m rod winds around its circle" : "1 m 长的杆沿这个圆"}</Txt>
          <Txt x={466} y={324} color={R.world}>
            {en
              ? `${(1 / (2 * Math.PI * (torques[load].radius_exact ?? 1))).toFixed(1)} times.`
              : `绕了 ${(1 / (2 * Math.PI * (torques[load].radius_exact ?? 1))).toFixed(1)} 圈。`}
          </Txt>
        </g>
      ) : null}
    </Stage>
  );
}

export function GvsStaticsPlaygroundEn() {
  return <GvsStaticsPlayground lang="en" />;
}
