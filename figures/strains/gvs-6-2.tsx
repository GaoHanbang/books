"use client";

import { useState } from "react";
import rawData from "@/data/mathew2026_contact.json";
import { Legend, R, Slider, Stage, Tabs, useStageVisibility } from "../kit";
import { Panel, PlayButtons, Row, Txt, fitPlane, smoothPath, useFrames, type FigureLang } from "./parts";

type TabId = "drop" | "cable";

const drop = rawData.rod_drop;
const cab = rawData.unilateral_cable;
const SCENE = { x: 24, y: 24, w: 376, h: 392 };

/* Fig 6.2: two recorded runs, a rod that hits the ground and a rod held by one cable. */
export function GvsContactAndCablePlayer({ lang = "zh" }: { lang?: FigureLang } = {}) {
  const en = lang === "en";
  const [tab, setTab] = useState<TabId>("drop");
  const vis = useStageVisibility();
  const ts = tab === "drop" ? drop.admm.ts : cab.ts;
  const player = useFrames(ts.length, 20, vis.inView);
  const { frame } = player;

  const x = (i: number) => 462 + (i / (ts.length - 1)) * 228;
  const curve = (values: number[], y: (v: number) => number) => values.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const now = (y1: number, y2: number) => <line x1={x(frame)} x2={x(frame)} y1={y1} y2={y2} stroke={R.ink} strokeDasharray="3 3" />;
  const scale = (y: (v: number) => number, ticks: number[]) =>
    ticks.map((v) => (
      <g key={v}>
        <line x1={462} x2={690} y1={y(v)} y2={y(v)} stroke={R.line} />
        <Txt x={456} y={y(v) + 4} size={11} color={R.world} anchor="end">{String(v)}</Txt>
      </g>
    ));
  const mm = (v: number) => `${(Math.abs(v) < 5e-6 ? 0 : v * 1000).toFixed(1).replace("-", "−")} mm`;

  const dropPlane = fitPlane({ x: 34, y: 34, w: 356, h: 372 }, [-0.02, 0.52], [-0.4, 0.16]);
  const cablePlane = fitPlane({ x: 34, y: 34, w: 356, h: 372 }, [-0.02, 0.53], [-0.37, 0.2]);
  const force = (v: number) => 172 - (v / 8.4) * 104;
  const pull = (v: number) => 172 - (v / 108) * 104;
  const length = (v: number) => 364 - ((v * 1000 - 490) / 20) * 100;
  const tension = cab.cable_tension_N[frame];
  const taut = tension > 0.05;

  return (
    <Stage
      innerRef={vis.ref}
      title={
        tab === "drop"
          ? en ? "Fig 6.2a · A soft rod hits the ground, computed in two ways" : "图 6.2a · 软杆触地：两种算法对比"
          : en ? "Fig 6.2b · A cable can pull but never push" : "图 6.2b · 绳索只能拉，不能推"
      }
      ariaLabel={
        en
          ? "Recorded simulations of a clamped soft rod falling on the ground and of a rod held by a cable of changing length"
          : "软杆落到地面，以及由长度变化的绳索拉住的软杆的仿真回放"
      }
      controls={
        <>
          <Tabs
            options={[
              { id: "drop", label: en ? "Rod on the ground" : "软杆触地" },
              { id: "cable", label: en ? "Rod on a cable" : "绳索牵引" },
            ]}
            value={tab}
            onChange={(m) => {
              setTab(m);
              player.show(0);
            }}
          />
          <PlayButtons player={player} lang={lang} />
          <Slider label={en ? "Time" : "时间"} min={0} max={ts.length - 1} step={1} value={frame} onChange={player.show} fmt={(v) => `${(ts[v] ?? 0).toFixed(3)} s`} />
        </>
      }
    >
      <rect x={SCENE.x} y={SCENE.y} width={SCENE.w} height={SCENE.h} rx={2} fill="#fff" stroke={R.line} />
      {tab === "drop" ? (
        <g>
          <rect
            x={SCENE.x}
            y={dropPlane.my(drop.params.y_ground)}
            width={SCENE.w}
            height={SCENE.y + SCENE.h - dropPlane.my(drop.params.y_ground)}
            fill={R.card}
          />
          {/* The bodies are drawn with their true thickness, so that sinking into the ground can be seen. */}
          <path fill="none" stroke={R.signal} strokeOpacity={0.22} strokeWidth={2 * drop.params.r * dropPlane.k} d={smoothPath(dropPlane, drop.admm.frames[frame])} />
          <path fill="none" stroke={R.plan} strokeOpacity={0.22} strokeWidth={2 * drop.params.r * dropPlane.k} d={smoothPath(dropPlane, drop.icf.frames[frame])} />
          <path fill="none" stroke={R.signal} strokeWidth={3.2} d={smoothPath(dropPlane, drop.admm.frames[frame])} />
          <path fill="none" stroke={R.plan} strokeWidth={2.4} strokeDasharray="7 5" d={smoothPath(dropPlane, drop.icf.frames[frame])} />
          <line x1={SCENE.x} x2={SCENE.x + SCENE.w} y1={dropPlane.my(drop.params.y_ground)} y2={dropPlane.my(drop.params.y_ground)} stroke={R.ink} strokeWidth={1.6} />
          <circle cx={dropPlane.mx(0)} cy={dropPlane.my(0)} r={5} fill={R.ink} />
          <Txt x={38} y={404} color={R.world}>{en ? `Hard ground with friction, coefficient ${drop.params.mu}` : `有摩擦的硬地面，摩擦系数 ${drop.params.mu}`}</Txt>

          <Panel x={418} y={24} w={286} h={164} title={en ? "Force from the ground (N)" : "地面的支撑力 (N)"}>
            {scale(force, [0, 4, 8])}
            <polyline fill="none" stroke={R.signal} strokeWidth={2.4} points={curve(drop.admm.lamN, force)} />
            <polyline fill="none" stroke={R.plan} strokeWidth={2.2} strokeDasharray="5 4" points={curve(drop.icf.lamN, force)} />
            {now(60, 176)}
          </Panel>
          <Panel x={418} y={204} w={286} h={138} title={en ? "Gap to the ground (negative: overlap)" : "与地面的间隙（负值表示嵌入）"}>
            <Row x={432} y={250} w={258} mark={R.signal} label={en ? "Hard contact (NCP-ADMM)" : "硬接触（NCP-ADMM）"} value={mm(drop.admm.min_phi[frame])} />
            <Row x={432} y={272} w={258} mark={R.plan} dash label={en ? "Compliant contact (ICF)" : "柔性接触（ICF）"} value={mm(drop.icf.min_phi[frame])} />
            <line x1={432} x2={690} y1={284} y2={284} stroke={R.line} />
            <Row x={432} y={304} w={258} label={en ? "Solver iterations" : "求解迭代次数"} value={`${drop.admm.iters[frame]} / ${drop.icf.iters[frame]}`} />
            <Row x={432} y={326} w={258} label={en ? "Friction, hard contact" : "摩擦力（硬接触）"} value={`${drop.admm.lamT[frame].toFixed(2).replace("-", "−")} N`} />
          </Panel>
          <Txt x={420} y={368} color={R.world}>{en ? "Rod 0.5 m long, radius 20 mm, modulus 1 MPa," : "杆长 0.5 m，半径 20 mm，模量 1 MPa，"}</Txt>
          <Txt x={420} y={386} color={R.world}>{en ? "time step 2 ms. Drawn with its true thickness." : "时间步长 2 ms，按真实粗细绘制。"}</Txt>
        </g>
      ) : (
        <g>
          <rect x={SCENE.x} y={SCENE.y} width={SCENE.w} height={cablePlane.my(cab.params.y_obstacle) - SCENE.y} fill={R.card} />
          <line x1={SCENE.x} x2={SCENE.x + SCENE.w} y1={cablePlane.my(cab.params.y_obstacle)} y2={cablePlane.my(cab.params.y_obstacle)} stroke={R.ink} strokeWidth={1.6} />
          <Txt x={38} y={46} color={R.world}>{en ? "Obstacle above, not reached in this run" : "上方障碍物，本次运行没有碰到"}</Txt>
          <path fill="none" stroke={R.signal} strokeOpacity={0.22} strokeWidth={2 * cab.params.r * cablePlane.k} d={smoothPath(cablePlane, cab.frames[frame])} />
          <path fill="none" stroke={R.signal} strokeWidth={3.2} d={smoothPath(cablePlane, cab.frames[frame])} />
          <circle cx={cablePlane.mx(0)} cy={cablePlane.my(0)} r={5} fill={R.ink} />
          <Txt x={38} y={400} bold>{taut ? (en ? "The cable is taut" : "绳索绷紧") : en ? "The cable is slack" : "绳索松弛"}</Txt>

          <Panel x={418} y={24} w={286} h={164} title={en ? "Cable tension (N)" : "绳索张力 (N)"}>
            {scale(pull, [0, 50, 100])}
            <polyline fill="none" stroke={R.signal} strokeWidth={2.4} points={curve(cab.cable_tension_N, pull)} />
            {now(60, 176)}
            <Txt x={690} y={46} bold anchor="end">{`${tension.toFixed(1)} N`}</Txt>
          </Panel>
          <Panel x={418} y={204} w={286} h={176} title={en ? "Cable length (mm)" : "绳索长度 (mm)"}>
            {scale((v) => length(v / 1000), [490, 500, 510])}
            <polyline fill="none" stroke={R.signal} strokeWidth={3.4} points={curve(cab.cable_length, length)} />
            <polyline fill="none" stroke={R.plan} strokeWidth={2} strokeDasharray="5 5" points={curve(cab.cable_cmd, length)} />
            {now(258, 370)}
          </Panel>
          <Legend
            x={420}
            y={404}
            items={[
              { color: R.signal, label: en ? "Actual" : "实际" },
            ]}
          />
          <Legend x={530} y={404} items={[{ color: R.plan, label: en ? "Commanded" : "指令", dash: true }]} />
        </g>
      )}
    </Stage>
  );
}

export function GvsContactAndCablePlayerEn() {
  return <GvsContactAndCablePlayer lang="en" />;
}
