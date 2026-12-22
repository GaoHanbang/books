"use client";

import { useState } from "react";
import { R, Stage, Tabs } from "../kit";
import { Panel, Txt, type FigureLang } from "./parts";

/* Fig 0.1: six ways of modelling a flexible rod, and how the three papers build on them. */

type NodeId = "gefem" | "shooting" | "pcs" | "gvs_r20" | "gvs_b21" | "gvs_m26";

type Facts = {
  label: string;
  short: string;
  coords: string;
  dofs: string;
  nonlin: string;
  eqForm: string;
  contact: string;
  paper: string;
  pros: string;
  cons: string;
};

const PLACES: Record<NodeId, { x: number; y: number; w: number }> = {
  shooting: { x: 24, y: 40, w: 190 },
  gefem: { x: 24, y: 188, w: 190 },
  pcs: { x: 262, y: 77, w: 180 },
  gvs_r20: { x: 490, y: 40, w: 196 },
  gvs_b21: { x: 490, y: 114, w: 196 },
  gvs_m26: { x: 490, y: 188, w: 196 },
};
const NODE_H = 48;
const ORDER: NodeId[] = ["gefem", "shooting", "pcs", "gvs_r20", "gvs_b21", "gvs_m26"];

const FACTS: Record<FigureLang, Record<NodeId, Facts>> = {
  en: {
    gefem: {
      label: "Finite elements",
      short: "GE-FEM: absolute poses",
      coords: "pose of every node",
      dofs: "60 to 300 or more",
      nonlin: "stiffness and mass",
      eqForm: "stiff equations with constraints (DAE)",
      contact: "mature but expensive",
      paper: "Simo & Vu-Quoc 1986/88; Boyer & Primault 2004",
      pros: "geometrically exact; any boundary condition, fine local detail",
      cons: "an inextensible rod adds stiff constraints; awkward for control",
    },
    shooting: {
      label: "Shooting",
      short: "Integrate along the rod",
      coords: "pose and internal force along the rod",
      dofs: "6 unknown base values",
      nonlin: "a two-end boundary problem",
      eqForm: "ODE plus a root finder",
      contact: "hard with several contacts or loops",
      paper: "Renda 2020, Eqs. (12)–(13); Till et al. 2019",
      pros: "no loss from choosing basis functions; our reference for statics",
      cons: "gives no mass matrix; hard to extend to contacts and closed loops",
    },
    pcs: {
      label: "Piecewise constant",
      short: "PCS: one strain per section",
      coords: "one constant strain per section",
      dofs: "3 to 6 per section",
      nonlin: "mass only; stiffness constant",
      eqForm: "explicit ODE, fewest coordinates",
      contact: "moderate (like a rigid chain)",
      paper: "Renda et al., IEEE T-RO 2018",
      pros: "exact exponential per section; same equation form as a rigid robot",
      cons: "tapered rods and slanted or spiral tendons need many sections",
    },
    gvs_r20: {
      label: "Renda 2020",
      short: "Variable strain, statics",
      coords: "weights of strain shapes",
      dofs: "as few as the actuators",
      nonlin: "actuation; stiffness if the basis is matched",
      eqForm: "K q = B(q) τ, and then q = τ",
      contact: "no motion, no outside contact",
      paper: "IEEE RA-L 2020, pp. 4006–4013",
      pros: "4th-order integration; a matched basis turns statics into algebra",
      cons: "statics only; the main derivation leaves out external loads",
    },
    gvs_b21: {
      label: "Boyer 2021",
      short: "Variable strain, dynamics",
      coords: "base pose and strain weights",
      dofs: "3 to 10 (3 to 5 per strain)",
      nonlin: "mass only; stiffness constant",
      eqForm: "M q̈ + Q_{v} + Q_{c} + K q = Q_{ad}",
      contact: "discussed; leads to a DAE",
      paper: "IEEE T-RO 2021, pp. 847–863",
      pros: "mass matrix from a Newton–Euler recursion; suits computed torque",
      cons: "very slow once stretching is added (4 h 40 min to 32 h 17 min)",
    },
    gvs_m26: {
      label: "Mathew 2026",
      short: "Contact, loops and cables",
      coords: "virtual joints and rigid joints",
      dofs: "one short list for soft and rigid",
      nonlin: "handled by semi-implicit steps",
      eqForm: "complementarity problem (MCP)",
      contact: "strong; also rolling and spinning",
      paper: "arXiv:2612.15202v1 (SoRoSim++)",
      pros: "tames stretching; standard collision checks; slack and taut cables",
      cons: "slices do not squash; one-step lag in geometry; no disk friction",
    },
  },
  zh: {
    gefem: {
      label: "有限元",
      short: "GE-FEM：绝对位姿",
      coords: "每个节点的位姿",
      dofs: "60 到 300 以上",
      nonlin: "刚度与惯量",
      eqForm: "带约束的刚性方程（DAE）",
      contact: "成熟，但计算昂贵",
      paper: "Simo & Vu-Quoc 1986/88；Boyer & Primault 2004",
      pros: "几何精确，可处理任意边界条件和局部细节",
      cons: "不可伸长等约束会带来刚性方程，不便直接设计控制器",
    },
    shooting: {
      label: "打靶法",
      short: "沿杆积分",
      coords: "沿杆的位姿与内力",
      dofs: "6 个未知的根部初值",
      nonlin: "两端边值问题",
      eqForm: "常微分方程加求根",
      contact: "难以处理多点接触与闭链",
      paper: "Renda 2020 式 (12)–(13)；Till et al. 2019",
      pros: "没有基函数截断误差，是本书静力学的参考解",
      cons: "不直接给出质量矩阵，难以推广到多点接触和闭链",
    },
    pcs: {
      label: "分段常应变",
      short: "PCS：每段一个应变",
      coords: "每段一个常应变",
      dofs: "每段 3 到 6 个",
      nonlin: "只在惯量中，刚度为常数",
      eqForm: "最小坐标的显式方程",
      contact: "中等（类似刚体链）",
      paper: "Renda et al., IEEE T-RO 2018",
      pros: "每段可用指数映射精确积分，方程形式与刚体机器人相同",
      cons: "锥形杆、斜向或螺旋绳索需要很多段，自由度迅速增加",
    },
    gvs_r20: {
      label: "Renda 2020",
      short: "变应变静力学",
      coords: "各应变模态的权重",
      dofs: "可与驱动数相同",
      nonlin: "驱动项；平凡化基下还有刚度",
      eqForm: "K q = B(q) τ，进而 q = τ",
      contact: "不含运动与外部接触",
      paper: "IEEE RA-L 2020, pp. 4006–4013",
      pros: "4 阶积分；选取平凡化的基后，静平衡变成逐点代数方程",
      cons: "只讨论静力学，主要推导不含外载荷",
    },
    gvs_b21: {
      label: "Boyer 2021",
      short: "变应变动力学",
      coords: "基座位姿与应变权重",
      dofs: "3 到 10（每种应变 3 到 5）",
      nonlin: "只在惯量中，刚度为常数",
      eqForm: "M q̈ + Q_{v} + Q_{c} + K q = Q_{ad}",
      contact: "仅作讨论，会变成 DAE",
      paper: "IEEE T-RO 2021, pp. 847–863",
      pros: "用牛顿–欧拉递推得到质量矩阵，适合计算力矩控制",
      cons: "加入拉伸后计算很慢（4 h 40 min 增至 32 h 17 min）",
    },
    gvs_m26: {
      label: "Mathew 2026",
      short: "接触、闭链与绳索",
      coords: "虚拟关节与刚体关节",
      dofs: "软硬部分共用一组坐标",
      nonlin: "由半隐式步进处理",
      eqForm: "混合互补问题（MCP）",
      contact: "强，含滚动与自旋摩擦",
      paper: "arXiv:2612.15202v1（SoRoSim++）",
      pros: "克服拉伸刚性；可用标准碰撞检测；能处理绳索松紧",
      cons: "切片自身不变形；几何滞后一步；未计入圆盘摩擦",
    },
  },
};

const LINKS: [NodeId, NodeId, string, string][] = [
  ["gefem", "gvs_b21", "benchmark", "对照基准"],
  ["shooting", "gvs_r20", "static reference", "静力参考"],
  ["pcs", "gvs_r20", "variable strain", "推广到变应变"],
  ["pcs", "gvs_b21", "strain shapes", "应变基函数"],
  ["gvs_r20", "gvs_m26", "integration, tendons", "积分方法与绳索"],
  ["gvs_b21", "gvs_m26", "recursion, dynamics", "递推与动力学"],
];

const pathOf = (a: NodeId, b: NodeId) => {
  const [p, q] = [PLACES[a], PLACES[b]];
  if (a === "gvs_r20") return `M${p.x + p.w} ${p.y + 24}C708 ${p.y + 40} 708 ${q.y + 8} ${q.x + q.w + 3} ${q.y + 24}`;
  if (a === "gvs_b21") return `M${p.x + 98} ${p.y + NODE_H}V${q.y - 3}`;
  return `M${p.x + p.w} ${p.y + 24}L${q.x - 3} ${q.y + 24}`;
};

export function GvsResearchMap({ lang = "zh" }: { lang?: FigureLang } = {}) {
  const en = lang === "en";
  const facts = FACTS[lang];
  const [selected, setSelected] = useState<NodeId>("gvs_b21");
  const cur = facts[selected];
  const heads = en
    ? ["Pose of every section", "Strain, section by section", "Strain that varies along the rod"]
    : ["以截面位姿为未知量", "分段的应变", "沿杆变化的应变"];
  const linked = LINKS.filter(([a, b]) => a === selected || b === selected)
    .map(([a, b, e, z]) => {
      const other = facts[a === selected ? b : a].label;
      return en ? `${other} (${e})` : `${other}（${z}）`;
    })
    .join(en ? ", " : "、");
  const pair = (x: number, y: number, label: string, value: string, gap = 76) => (
    <g>
      <Txt x={x} y={y} color={R.world}>{label}</Txt>
      <Txt x={x + gap} y={y}>{value}</Txt>
    </g>
  );

  return (
    <Stage
      title={en ? "Fig 0.1 · Six ways to model a flexible rod" : "图 0.1 · 为柔性杆建模的六种方法"}
      ariaLabel={
        en
          ? "Map of six modelling methods: finite elements, shooting, piecewise constant strain, and the papers of 2020, 2021 and 2026"
          : "六种建模方法的关系图：有限元、打靶法、分段常应变，以及 2020、2021、2026 年的三篇论文"
      }
      controls={
        <Tabs options={ORDER.map((id) => ({ id, label: facts[id].label }))} value={selected} onChange={setSelected} />
      }
    >
      <defs>
        {[R.world, R.signal].map((color, i) => (
          <marker key={color} id={`map-arrow-${lang}-${i}`} markerWidth="9" markerHeight="9" refX="7" refY="4" orient="auto" markerUnits="userSpaceOnUse">
            <path d="M0 0.5L8 4L0 7.5Z" fill={color} />
          </marker>
        ))}
      </defs>
      {[119, 352, 588].map((x, i) => (
        <Txt key={x} x={x} y={24} color={R.world} anchor="middle">{heads[i]}</Txt>
      ))}
      {LINKS.map(([a, b]) => {
        const active = a === selected || b === selected;
        return (
          <path
            key={a + b}
            d={pathOf(a, b)}
            fill="none"
            stroke={active ? R.signal : R.world}
            strokeWidth={active ? 2.2 : 1.2}
            opacity={active ? 1 : 0.55}
            markerEnd={`url(#map-arrow-${lang}-${active ? 1 : 0})`}
          />
        );
      })}
      {ORDER.map((id) => {
        const { x, y, w } = PLACES[id];
        const on = id === selected;
        return (
          <g key={id} style={{ cursor: "pointer" }} onClick={() => setSelected(id)}>
            <rect x={x} y={y} width={w} height={NODE_H} rx={2} fill={on ? R.fillBlue : "#fff"} stroke={on ? R.signal : R.world} strokeWidth={on ? 2 : 1} />
            <Txt x={x + 12} y={y + 20} size={13.5} bold>{facts[id].label}</Txt>
            <Txt x={x + 12} y={y + 38} color={R.world}>{facts[id].short}</Txt>
          </g>
        );
      })}

      <Panel x={24} y={256} w={672} h={174} />
      <Txt x={40} y={279} size={13.5} bold>{cur.label}</Txt>
      <Txt x={680} y={279} color={R.world} anchor="end">{cur.paper}</Txt>
      {pair(40, 304, en ? "Unknowns" : "未知量", cur.coords)}
      {pair(40, 325, en ? "How many" : "数量", cur.dofs)}
      {pair(40, 346, en ? "Equations" : "方程", cur.eqForm)}
      {pair(368, 304, en ? "Nonlinear in" : "非线性", cur.nonlin, 86)}
      {pair(368, 325, en ? "Contact" : "接触", cur.contact, 86)}
      {pair(40, 371, en ? "Linked to" : "相关方法", linked)}
      {pair(40, 392, en ? "Strengths" : "长处", cur.pros)}
      {pair(40, 413, en ? "Limits" : "局限", cur.cons)}
    </Stage>
  );
}

export function GvsResearchMapEn() {
  return <GvsResearchMap lang="en" />;
}
