"use client";

import { useState } from "react";
import rData from "@/data/renda2020_statics.json";
import bData from "@/data/boyer2021_benchmarks.json";
import { Legend, R, Slider, Stage, Tabs } from "../kit";
import { Axes, Panel, Row, Txt, fitPlane, smoothPath, type FigureLang } from "./parts";

type TabId = "a2" | "c1" | "routings" | "ct7";
type RouteKey = "convergent" | "cross" | "spiral" | "parallel_truncated";

const a2 = rData.A2_oblique;
const c1 = rData.C1_conical;
const ct = bData.test7_ct_control.ct;
const ol = bData.test7_ct_control.ol;

const BOX = { x: 54, y: 40, w: 372, h: 366 };
const mm = (metres: number) => {
  const v = metres * 1000;
  return v < 0.001 ? `${v.toFixed(6)} mm` : `${v.toFixed(v < 10 ? 3 : 1)} mm`;
};

const ROUTES: Record<FigureLang, Record<RouteKey, { name: string; text: [string, string] }>> = {
  en: {
    convergent: { name: "Converging", text: ["The tendon comes closer to the", "axis of the rod towards the tip."] },
    cross: { name: "Crossing", text: ["The tendon crosses the axis", "halfway, so the bend reverses."] },
    spiral: { name: "Spiral", text: ["The tendon winds once around the", "axis. Seen here from the side."] },
    parallel_truncated: { name: "Stops halfway", text: ["The tendon runs parallel to the", "axis and ends at half the length."] },
  },
  zh: {
    convergent: { name: "收敛", text: ["绳索越靠近末端，", "离杆的轴线越近。"] },
    cross: { name: "交叉", text: ["绳索在中点穿过轴线，", "弯曲方向随之反转。"] },
    spiral: { name: "螺旋", text: ["绳索绕轴线一圈，", "图中为侧视投影。"] },
    parallel_truncated: { name: "中途截止", text: ["绳索与轴线平行，", "到杆长一半处为止。"] },
  },
};

/* Fig 5.1: shapes produced by tendons, and the control of an arm with three pairs of cables. */
export function GvsActuationLab({ lang = "zh" }: { lang?: FigureLang } = {}) {
  const en = lang === "en";
  const [tab, setTab] = useState<TabId>("a2");
  const [route, setRoute] = useState<RouteKey>("parallel_truncated");
  const [loadIdx, setLoadIdx] = useState(1);
  const list = rData.boyer_table1_routings[route];
  const routes = ROUTES[lang];

  const oblique = fitPlane(BOX, [-0.32, 0.16], [-0.02, 0.47]);
  const conical = fitPlane(BOX, [-0.17, 0.26], [-0.03, 0.39]);
  const routed = fitPlane(BOX, [-0.58, 0.68], [-0.45, 0.76]);
  const arm = fitPlane({ x: 392, y: 60, w: 298, h: 186 }, [-0.7, 0.72], [-0.03, 0.93]);

  const titles: Record<TabId, string> = en
    ? {
        a2: "Fig 5.1a · A slanted tendon and three ways to compute its effect",
        c1: "Fig 5.1b · An arm that gets thinner towards the tip",
        routings: "Fig 5.1c · Same rod, different tendon paths",
        ct7: "Fig 5.1d · Three segments, three pairs of cables",
      }
    : {
        a2: "图 5.1a · 一根斜向绳索与三种计算方法",
        c1: "图 5.1b · 越靠近末端越细的臂",
        routings: "图 5.1c · 同一根杆，不同的绳索走线",
        ct7: "图 5.1d · 三段臂与三对绳索",
      };

  return (
    <Stage
      title={titles[tab]}
      ariaLabel={
        en
          ? "Shapes of rods pulled by tendons, computed in several ways, and tracking control of an arm with three segments"
          : "绳索拉动下杆的形状（多种计算方法对比），以及三段臂的跟踪控制"
      }
      controls={
        <>
          <Tabs
            options={[
              { id: "a2", label: en ? "Slanted tendon" : "斜向绳索" },
              { id: "c1", label: en ? "Tapered arm" : "锥形臂" },
              { id: "routings", label: en ? "Tendon paths" : "绳索走线" },
              { id: "ct7", label: en ? "Three-segment control" : "三段臂控制" },
            ]}
            value={tab}
            onChange={setTab}
          />
          {tab === "routings" && (
            <>
              <Tabs
                options={(["convergent", "cross", "spiral", "parallel_truncated"] as const).map((id) => ({ id, label: routes[id].name }))}
                value={route}
                onChange={setRoute}
              />
              <Slider label={en ? "Tension" : "张力"} min={0} max={list.length - 1} step={1} value={loadIdx} onChange={setLoadIdx} fmt={(v) => `${list[v].T} N`} />
            </>
          )}
        </>
      }
    >
      {tab === "a2" && (
        <g>
          <Axes plane={oblique} step={0.1} />
          <path fill="none" stroke={R.error} strokeWidth={2.2} strokeDasharray="9 5" d={smoothPath(oblique, a2.pcs_3sec_6dof)} />
          <path fill="none" stroke={R.goal} strokeWidth={5} d={smoothPath(oblique, a2.shooting)} />
          <path fill="none" stroke={R.world} strokeWidth={2.4} strokeDasharray="2 7" d={smoothPath(oblique, a2.prescribed_3dof)} />
          <path fill="none" stroke={R.plan} strokeWidth={2.2} strokeDasharray="7 7" d={smoothPath(oblique, a2.trivialized)} />
          <circle cx={oblique.mx(0)} cy={oblique.my(0)} r={5} fill={R.ink} />

          <Panel x={444} y={28} w={260} h={186} title={en ? "Curvature along the rod (1/m)" : "沿杆的曲率 (1/m)"}>
            {(() => {
              const x = (i: number) => 482 + (i / (a2.kz_shooting.length - 1)) * 204;
              const y = (v: number) => 128 - (v / 17) * 62;
              const line = (values: number[]) => values.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
              return (
                <g>
                  <line x1={482} x2={686} y1={y(0)} y2={y(0)} stroke={R.world} strokeWidth={0.8} />
                  {[15, 0, -15].map((v) => (
                    <Txt key={v} x={476} y={y(v) + 4} size={11} color={R.world} anchor="end">{String(v).replace("-", "−")}</Txt>
                  ))}
                  <polyline fill="none" stroke={R.goal} strokeWidth={4.5} points={line(a2.kz_shooting)} />
                  <polyline fill="none" stroke={R.plan} strokeWidth={2} strokeDasharray="7 7" points={line(a2.kz_trivialized)} />
                  <Txt x={482} y={206} size={11} color={R.world}>{en ? "base" : "根部"}</Txt>
                  <Txt x={686} y={206} size={11} color={R.world} anchor="end">{en ? "tip, 0.75 m" : "末端，0.75 m"}</Txt>
                </g>
              );
            })()}
          </Panel>

          <Panel x={444} y={230} w={260} h={138} title={en ? "Error at the tip" : "末端误差"}>
            <Row x={458} y={276} w={232} mark={R.goal} label={en ? "Reference (shooting)" : "参考解（打靶法）"} value="0" />
            <Row x={458} y={299} w={232} mark={R.plan} dash label={en ? "Matched basis, 1 number" : "平凡化基，1 个数"} value={mm(a2.errors_tip_m.trivialized)} />
            <Row x={458} y={322} w={232} mark={R.world} dash label={en ? "Linear basis, 3 numbers" : "线性基，3 个数"} value={mm(a2.errors_tip_m.prescribed_3dof)} />
            <Row x={458} y={345} w={232} mark={R.error} dash label={en ? "3 pieces, 6 numbers" : "3 段常数，6 个数"} value={mm(a2.errors_tip_m.pcs_3sec_6dof)} />
          </Panel>
          <Txt x={446} y={392} color={R.world}>{en ? "Tendon pulled with 15 N, rod of 0.75 m" : "绳索拉力 15 N，杆长 0.75 m"}</Txt>
        </g>
      )}

      {tab === "c1" && (
        <g>
          <Axes plane={conical} step={0.1} />
          <path fill="none" stroke={R.goal} strokeWidth={5} d={smoothPath(conical, c1.shooting)} />
          <path fill="none" stroke={R.plan} strokeWidth={2.2} strokeDasharray="7 7" d={smoothPath(conical, c1.trivialized)} />
          <path fill="none" stroke={R.error} strokeWidth={2.4} strokeDasharray="9 5" d={smoothPath(conical, c1.prescribed_2dof)} />
          <circle cx={conical.mx(0)} cy={conical.my(0)} r={5} fill={R.ink} />
          <Panel x={444} y={60} w={260} h={116} title={en ? "Error at the tip" : "末端误差"}>
            <Row x={458} y={106} w={232} mark={R.goal} label={en ? "Reference (shooting)" : "参考解（打靶法）"} value="0" />
            <Row x={458} y={129} w={232} mark={R.plan} dash label={en ? "Matched basis" : "平凡化基"} value={mm(c1.errors_tip_m.trivialized)} />
            <Row x={458} y={152} w={232} mark={R.error} dash label={en ? "Constant basis, 2 numbers" : "常数基，2 个数"} value={mm(c1.errors_tip_m.prescribed_2dof)} />
          </Panel>
          {(en
            ? ["Radius 12 mm at the base, 10 mm at the", "tip; tendon pulled with 7.5 N.", "", "The thinner end bends more, which a", "constant strain cannot reproduce."]
            : ["根部半径 12 mm，末端半径 10 mm，", "绳索拉力 7.5 N。", "", "较细的一端弯曲更大，", "常应变无法表示这种变化。"]
          ).map((line, i) => (line ? <Txt key={i} x={446} y={206 + 19 * i} color={R.world}>{line}</Txt> : null))}
        </g>
      )}

      {tab === "routings" && (
        <g>
          <Axes plane={routed} step={0.2} yLabel={route === "spiral" ? "y + z/2 (m)" : "y (m)"} />
          {list.map((item, i) => {
            const flat = (p: number[]) => (route === "spiral" ? [p[0], p[1] + 0.5 * p[2]] : p);
            const fine = (item as { pts_10?: number[][] }).pts_10;
            const on = i === loadIdx;
            return on ? (
              <g key={item.T}>
                {fine ? <path fill="none" stroke={R.goal} strokeWidth={4.5} d={smoothPath(routed, fine)} /> : null}
                <path fill="none" stroke={R.plan} strokeWidth={fine ? 2.4 : 3.4} strokeDasharray={fine ? "7 5" : undefined} d={smoothPath(routed, item.pts.map(flat))} />
              </g>
            ) : (
              <path key={item.T} fill="none" stroke={R.line} strokeWidth={1.4} d={smoothPath(routed, item.pts.map(flat))} />
            );
          })}
          <circle cx={routed.mx(0)} cy={routed.my(0)} r={5} fill={R.ink} />
          <Panel x={456} y={40} w={248} h={136} title={routes[route].name}>
            <Txt x={470} y={86}>{routes[route].text[0]}</Txt>
            <Txt x={470} y={104}>{routes[route].text[1]}</Txt>
            <Txt x={470} y={134} color={R.world}>{en ? "Rod 1 m long, radius 5 mm," : "杆长 1 m，半径 5 mm，"}</Txt>
            <Txt x={470} y={152} color={R.world}>{en ? "Young’s modulus 1 MPa" : "杨氏模量 1 MPa"}</Txt>
          </Panel>
          <Legend
            x={458}
            y={208}
            items={
              route === "parallel_truncated"
                ? [
                    { color: R.goal, label: en ? "10 Legendre shapes" : "10 个 Legendre 模态" },
                    { color: R.plan, label: en ? "5 shapes: not yet accurate" : "5 个模态：尚不够准确", dash: true },
                    { color: R.line, label: en ? "5 shapes, other tensions" : "5 个模态，其他张力" },
                  ]
                : [
                    { color: R.plan, label: en ? "5 Legendre shapes" : "5 个 Legendre 模态" },
                    { color: R.line, label: en ? "Other tensions" : "其他张力" },
                  ]
            }
          />
          {route === "spiral" ? (
            <g>
              <Txt x={458} y={262} color={R.world}>{en ? "Distance of the tendon from the axis:" : "绳索到轴线的距离取半径的一半，"}</Txt>
              <Txt x={458} y={280} color={R.world}>{en ? "half the radius, our reading of the" : "这是本书对论文的理解，"}</Txt>
              <Txt x={458} y={298} color={R.world}>{en ? "paper (see the text)." : "说明见正文。"}</Txt>
            </g>
          ) : null}
        </g>
      )}

      {tab === "ct7" && (
        <g>
          {(() => {
            const x = (i: number) => 60 + (i / (ct.ts.length - 1)) * 284;
            const line = (values: number[], y: (v: number) => number) => values.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
            const bend = (v: number) => 194 - (v / 6.2) * 128;
            const ring = (v: number) => 386 - (v / 3.3) * 112;
            const scale = (y: (v: number) => number, ticks: number[]) =>
              ticks.map((v) => (
                <g key={v}>
                  <line x1={60} x2={344} y1={y(v)} y2={y(v)} stroke={R.line} />
                  <Txt x={54} y={y(v) + 4} size={11} color={R.world} anchor="end">{String(v)}</Txt>
                </g>
              ));
            const time = (y: number) => (
              <g>
                <Txt x={60} y={y} size={11} color={R.world}>0 s</Txt>
                <Txt x={344} y={y} size={11} color={R.world} anchor="end">{`${ct.ts[ct.ts.length - 1]} s`}</Txt>
              </g>
            );
            return (
              <g>
                <Panel x={24} y={24} w={336} h={196} title={en ? "Bending of the first segment (rad/m)" : "第一段的弯曲 (rad/m)"}>
                  {scale(bend, [0, 2, 4, 6])}
                  <polyline fill="none" stroke={R.error} strokeWidth={2} points={line(ol.qa.map((q) => q[0]), bend)} />
                  <polyline fill="none" stroke={R.signal} strokeWidth={2.8} points={line(ct.qa.map((q) => q[0]), bend)} />
                  <polyline fill="none" stroke={R.goal} strokeWidth={2.2} strokeDasharray="5 5" points={line(ct.qad.map((q) => q[0]), bend)} />
                  {time(212)}
                </Panel>
                <Panel x={24} y={234} w={336} h={180} title={en ? "Bending that no cable drives directly" : "绳索不能直接驱动的弯曲"}>
                  {scale(ring, [0, 1, 2, 3])}
                  <polyline fill="none" stroke={R.error} strokeWidth={2} points={line(ol.qp_norm, ring)} />
                  <polyline fill="none" stroke={R.signal} strokeWidth={2.4} points={line(ct.qp_norm, ring)} />
                  {time(405)}
                </Panel>
              </g>
            );
          })()}
          <Panel x={376} y={24} w={328} h={236} title={en ? "Shape of the arm after 4 s" : "4 s 时臂的形状"}>
            <path fill="none" stroke={R.error} strokeWidth={2.4} strokeDasharray="6 4" d={smoothPath(arm, ol.final_pts)} />
            <path fill="none" stroke={R.signal} strokeWidth={3.6} d={smoothPath(arm, ct.final_pts)} />
            <circle cx={arm.mx(0)} cy={arm.my(0)} r={5} fill={R.ink} />
          </Panel>
          <Legend
            x={378}
            y={290}
            items={[
              { color: R.signal, label: en ? "With feedback (computed torque)" : "有反馈（计算力矩控制）" },
              { color: R.error, label: en ? "Without feedback (open loop)" : "无反馈（开环）" },
              { color: R.goal, label: en ? "Desired motion" : "期望运动", dash: true },
            ]}
          />
          <Txt x={378} y={372} color={R.world}>{en ? "Cables can only pull. Adding the same tension to both" : "绳索只能拉。给一对绳索加上相同的张力，"}</Txt>
          <Txt x={378} y={390} color={R.world}>{en ? "cables of a pair keeps them taut and does not change" : "可以让它们保持绷紧，"}</Txt>
          <Txt x={378} y={408} color={R.world}>{en ? "the bending." : "而不改变弯曲。"}</Txt>
        </g>
      )}
    </Stage>
  );
}

export function GvsActuationLabEn() {
  return <GvsActuationLab lang="en" />;
}
