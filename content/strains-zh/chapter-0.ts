import type { Chapter } from "@/lib/types";

const r = String.raw;

export const gvsChapter0: Chapter = {
  slug: "chapter-0-research-map",
  number: "0",
  title: "这本书讲什么：一张路线图",
  summary:
    "会弯曲的机器人没有关节，该怎样用数学描述它？这一章介绍全书的思路、三篇主要论文，以及之后会反复用到的词汇和记号。",
  published: "2026 年 12 月 21 日",
  updated: "2026 年 12 月 22 日",
  futureRef:
    "三篇论文的字母和正负号不完全相同，例如 $\\mathrm{ad}_\\xi^*$ 与 $-\\mathrm{ad}_\\xi^\\top$，$\\xi = (k,u)$、$(K,\\Gamma)$ 与 $(k,p)$，绳索拉力记作 $\\tau < 0$ 还是 $T \\ge 0$。读到拿不准的符号时，可以回到本章第 2 节的对照表。",
  introLiterature: {
    summary:
      "全书依据下面三篇论文，按内容的先后依赖分成 8 章。Boyer 等人 2021 年的论文，引用的是 IEEE Transactions on Robotics 的正式出版版（第 847–863 页）。",
    papers: [
      {
        id: 1,
        authors: "F. Renda, C. Armanini, V. Lebastard, F. Candelier, F. Boyer",
        year: "2020",
        title: "A Geometric Variable-Strain Approach for Static Modeling of Soft Manipulators With Tendon and Fluidic Actuation",
        venue: "IEEE Robotics and Automation Letters (RA-L), 5(3), 4006–4013",
        url: "https://doi.org/10.1109/LRA.2020.2985620",
        note: "提出几何变应变（GVS）静力学模型，用 4 阶 Zanna–Magnus 方法沿杆积分，并给出一组与驱动相匹配的基函数，使静平衡方程简化为 $q = \\tau$。",
      },
      {
        id: 2,
        authors: "F. Boyer, V. Lebastard, F. Candelier, F. Renda",
        year: "2021",
        title: "Dynamics of Continuum and Soft Robots: A Strain Parameterization Based Approach",
        venue: "IEEE Transactions on Robotics (T-RO), 37(3), 847–863",
        url: "https://doi.org/10.1109/TRO.2020.3036618",
        note: "把模型推广到动力学：在 $SE(3)\\times\\mathbb{R}^n$ 上建立连续形式的逆向 Newton–Euler 算法，用 Walker–Orin 方法组装质量矩阵，并用 7 项算例检验，其中包括一条由三对拮抗绳索驱动的三段手臂。",
      },
      {
        id: 3,
        authors: "A. T. Mathew, A. Peringal, D. Caradonna, F. A. Izzati, V. Lebastard, F. Boyer, F. Renda",
        year: "2026",
        title: "Contact Mechanics of Highly Deformable and Dynamic Robots via Strain-Based Modeling",
        venue: "arXiv:2612.15202v1 [cs.RO]",
        url: "https://arxiv.org/abs/2612.15202",
        note: "介绍软件 SoRoSim++：用同一套递推处理刚体和软杆，用隐显结合的时间步进（IMEX）推进仿真，用拉格朗日凸分解（LCD）做碰撞检测，用 NCP-ADMM 或滞后 ICF 求解接触，并支持会松弛的绳索。",
      },
    ],
  },
  sections: [
    {
      paragraphs: [
        r`拿起一根钓竿，在竿梢挂一点重物，整根竿子就弯成一条光滑的曲线。普通机械臂的姿态，用几个关节角就能说清楚；钓竿却没有关节，它的每一处都弯了一点点。`,
        r`连续体机器人就像这样的钓竿：象鼻一样的软体手臂、能伸进狭窄空间的细长机构，都靠整个身体的弯曲来运动。要让计算机预测并控制它们，先得回答一个问题：怎样用不多的几个数，描述一条可以随处弯曲的曲线？`,
        r`这本书的回答写在书名里：不去记录每一点在哪里，而是记录每一点弯了多少、扭了多少、伸长了多少。这些局部的变形量叫作应变（strain）。`,
      ],
    },
    {
      heading: "这本书怎么读",
      paragraphs: [
        r`这是一本入门指南，内容主要来自三篇研究论文，但不要求你先读过它们。如果你学过一点微积分和线性代数，了解机械臂怎样用关节角描述姿态，就可以从第 1 章开始读。公式较多的地方，可以先看文字和图，之后再回头看推导。`,
        r`多数章节的顺序是一样的：先看物理图景，把它和常见的刚体机器人作比较，并指出这种比较在哪里不再成立；再写出公式；然后用可以操作的图检验直觉；最后列出每项内容在论文中的出处，方便你继续深入。`,
      ],
    },
    {
      heading: "先认识几个词",
      paragraphs: [r`下面这些词会贯穿全书。现在不必记住，后面各章第一次用到时还会再解释。`],
      definitions: [
        { term: "位姿 $g \\in SE(3)$", definition: "一个物体在空间中的位置和朝向。$SE(3)$ 是所有这类位姿组成的集合，每个位姿可以写成一个 $4\\times4$ 矩阵。" },
        { term: "旋量（twist）", definition: "把转动和平移合在一起的 6 维向量，本书总是把转动部分写在前面。" },
        { term: "力螺旋（wrench）", definition: "把力矩和力合在一起的 6 维向量，力矩写在前面。" },
        { term: "伴随算子 $\\mathrm{Ad}$ 与 $\\mathrm{ad}$", definition: "$\\mathrm{Ad}$ 把旋量从一个坐标系换算到另一个坐标系；$\\mathrm{ad}$ 描述两个旋量先后次序不同所造成的差别。" },
        { term: "Cosserat 杆", definition: "一种细长杆的力学模型：把杆看成沿中心线排列的无数个刚性截面，每个截面都有自己的位姿。" },
        { term: "几何变应变（Geometric Variable Strain，GVS）", definition: "用少数几个系数描述应变沿杆怎样变化的方法，是本书的主角。" },
        { term: "常微分方程（ODE）与微分代数方程（DAE）", definition: "ODE 直接给出变化率；DAE 还附带必须时刻满足的代数约束，通常更难求解。" },
      ],
    },
    {
      heading: "从刚体机器人到连续体机器人",
      paragraphs: [
        r`连续体机器人的许多概念，都能在刚体机器人中找到对应。下表列出这些对应，最后一列说明两者的差别。表中提到的绳驱并联机器人（cable-driven parallel robot，CDPR），是用多根绳索从四周牵引一个平台的机器人；绳索只能拉、不能推，这一点和软体手臂里的肌腱相同。`,
      ],
      table: {
        rows: [
          ["刚体机器人或绳驱并联机器人", "连续体机器人中的对应", "不同之处"],
          ["串联机械臂的正向运动学 $g = \\prod_i \\exp(\\hat{\\xi}_i q_i)$", "沿杆积分 $g' = g\\widehat{\\xi}(X)$，用 Magnus 展开计算（第 1、3 章）", "应变 $\\xi(X)$ 沿杆变化，而且先后次序不能交换，所以不能简单地对 $\\xi$ 积分后再取指数"],
          ["关节角 $q \\in \\mathbb{R}^n$", "应变系数 $q \\in \\mathbb{R}^n$，$\\xi = \\Phi_\\xi(X) q + \\xi^*$（第 3 章）", "每个系数控制一条沿杆分布的光滑函数，而不是某一个铰链；基函数也不需要满足几何边界条件"],
          ["逆向动力学的 Newton–Euler 递推（RNEA）", "沿杆的两个常微分方程 [2](#ref-2)，或虚拟关节上的递推 [3](#ref-3)（第 4 章）", "逐个连杆的循环，变成沿材料坐标 $X$ 的积分，或在若干积分点上的循环"],
          ["绳驱并联机器人的张力分配 $T = W^+ w + N z \\ge 0$", "肌腱驱动矩阵 $L(q)^\\top = -\\partial l/\\partial q$ 与拮抗绳索的张力分配 [2](#ref-2)（第 5 章）", "绳索随骨架一起弯曲，它的切向 $t(X,q)$ 随形状非线性地变化"],
          ["刚体之间的接触与摩擦", "把软杆切成刚性的凸块，再求解接触力 [3](#ref-3)（第 6 章）", "弯曲和扭转较大的软杆不是凸体，要先作拉格朗日凸分解"],
        ],
      },
    },
    {
      heading: "1. 三篇论文，一条思路",
      paragraphs: [
        r`书中的三篇论文出自同一条研究脉络。Frédéric Boyer 和 Vincent Lebastard 在法国南特的 IMT Atlantique 与 LS2N 实验室工作；合作者有 Fabien Candelier（IUSTI）和 Federico Renda（Khalifa University，曾在 Boyer 的团队工作）。`,
        r`他们用几何力学（geometric mechanics），也就是用位姿和旋量的语言，来描述细长物体的运动与驱动 [1](#ref-1), [2](#ref-2), [3](#ref-3)。`,
        r`几篇论文都从同一个困难出发。结构力学中有一类成熟的方法，叫几何精确有限元（Geometrically Exact Finite Element Method，GE-FEM），代表工作有 Simo 与 Vu-Quoc（1986/88）、Boyer 与 Primault（2004）。它把每个截面的绝对位姿 $g(X) \in SE(3)$ 当作未知数。`,
        r`一旦要求“杆不能伸长”或“两段用关节相连”，就得额外加入约束，方程随之变成高维、刚性的微分代数方程。这样的方程求解费时，也不适合用来设计机器人的控制器 [2](#ref-2)。这里的“刚性”（stiff）是数值计算用语，指方程里同时有很快和很慢的变化，迫使计算采用极小的时间步。`,
        r`改用应变作未知数，许多内部约束就自动满足了。三篇论文沿着这条思路逐步推进：`,
      ],
      list: [
        r`**静力学**，Renda 等（2020）[1](#ref-1)：把“每段应变为常数”（Piecewise Constant Strain，PCS）的做法推广为应变沿杆连续变化的 GVS，引入 4 阶 Zanna–Magnus 积分，并证明当基函数与截面刚度和驱动相匹配时，静平衡方程可以简化为 $q = \tau$。`,
        r`**动力学**，Boyer 等（2021）[2](#ref-2)：允许杆的根部自由运动，建立完整的动力学方程，用连续形式的逆向 Newton–Euler 算法（记作 IDM，即逆动力学模型）和 Walker–Orin 方法计算质量矩阵 $M(q)$。几何非线性从刚度矩阵转移到质量矩阵中。论文用 7 项算例检验，包括计算力矩控制。`,
        r`**接触**，Mathew 等（2026）[3](#ref-3)：把每根软杆离散成一串虚拟关节，与刚体关节用同一套递推处理。隐显结合的时间步进（Implicit–Explicit，IMEX）用来应付拉伸带来的刚性；拉格朗日凸分解（Lagrangian Convex Decomposition，LCD）让刚体碰撞检测算法 GJK-EPA 可以用于弯曲的软杆；NCP-ADMM 和滞后 ICF 两种求解器负责摩擦接触、闭链和会松弛的绳索。`,
      ],
    },
    {
      diagram: {
        id: "gvs-0-1",
        caption: "图 0.1 · 几种连续体建模方法，以及三篇论文之间的关系。点击任意一个方框，可以比较它用什么作坐标、有多少自由度、得到什么形式的方程，以及长处和短处。",
      },
    },
    {
      heading: "2. 三篇论文的记号对照",
      paragraphs: [
        r`有两项约定在三篇论文中完全一致。第一，截面坐标系的第一根轴（$x$ 或 $t_1$）总是沿着杆在参考状态下的中心线，所以没有变形的直杆，线性应变为 $(1,0,0)^\top$。第二，6 维的旋量和力螺旋，总是转动或力矩在前，平移或力在后。`,
        r`其余的差别主要在字母和正负号上，见下表。本书统一使用第二列的记号。现在扫一眼就好，需要时再回来查。`,
      ],
      table: {
        rows: [
          ["物理量", "本书的记号", "Renda 等（2020）[1](#ref-1)", "Boyer 等（2021）[2](#ref-2)", "Mathew 等（2026）[3](#ref-3)"],
          ["材料坐标（沿杆的位置）", "$X \\in [0,L]$", "$X \\in [0,L]$", "$X \\in [0,1]$（§VIII 中用长度 $l$）", "$X \\in [0,L]$"],
          ["应变旋量", "$\\xi = [k^\\top, p^\\top]^\\top$", "$\\xi = [k^\\top, u^\\top]^\\top$", "$\\xi = [K^\\top, \\Gamma^\\top]^\\top$", "$\\xi = [k^\\top, p^\\top]^\\top$"],
          ["速度旋量", "$\\eta = [\\omega^\\top, v^\\top]^\\top$", "$\\eta = [w^\\top, v^\\top]^\\top$", "$\\eta = [\\Omega^\\top, V^\\top]^\\top$", "$\\eta = [\\omega^\\top, v^\\top]^\\top$"],
          ["内力螺旋", "$\\mathcal{F}_i = [M^\\top, N^\\top]^\\top$", "$\\mathcal{F}_i$", "$\\Lambda = [C^\\top, N^\\top]^\\top$", "$\\mathcal{F}_i$"],
          ["截面刚度矩阵", "$\\Sigma(X)$", "$\\Sigma(X)$", "$\\mathcal{H}$", "$\\Sigma(X)$"],
          ["平衡方程中的余伴随项", "$+\\mathrm{ad}_\\xi^* \\mathcal{F}$", "$+\\mathrm{ad}_\\xi^* \\mathcal{F}$", "$-\\mathrm{ad}_\\xi^\\top \\Lambda$", "$+\\mathrm{ad}_\\xi^* \\mathcal{F}$"],
          ["应变基矩阵", "$\\Phi_\\xi(X)$", "$B_q(X)$", "$B\\Phi(X)$", "$\\Phi_\\xi(X)$"],
          ["肌腱拉力的符号", "每次用到时说明", "$\\tau < 0$ 为拉力，$\\tau > 0$ 为气压", "$T_i \\ge 0$，式 (28) 中带负号", "拉力 $u_a < 0$，气压 $u_a > 0$；绳长约束的冲量 $\\lambda_{\\mathrm{len}} \\ge 0$"],
        ],
      },
    },
    {
      heading: "3. 怎样看公式下面的来源说明",
      paragraphs: [
        r`从第 1 章起，每个单独成行的公式下面都有一行小字，说明它从哪里来：`,
      ],
      list: [
        r`**论文名、章节、公式号和页码**：公式直接来自三篇论文之一。如果论文的写法与本书不同，后面会附上论文中的记号或必要的说明。`,
        r`**本书推导**：由论文中的公式或经典力学一步步推出，中间步骤写在正文或“深入推导”里。`,
        r`**物理直觉，不是论文中的公式**：帮助理解的简化说法、与刚体机器人的类比，或第 7 章的推测，不代表论文作者的结论。`,
        r`**本书对论文的理解，未经原作者确认**：论文的文字或表格似乎有印刷疏漏，或者缺少某个数值，本书根据图和计算作了推断。`,
      ],
    },
    {
      heading: "论文中的出处",
      table: {
        rows: [
          ["论文", "章节与页码", "可以读到什么"],
          ["Renda 等（2020）[1](#ref-1)", "§I，第 4006–4007 页", "为什么要从分段常应变走向连续变化的应变"],
          ["Boyer 等（2021）[2](#ref-2)", "§I，第 847–848 页", "以绝对位姿为未知数的困难，以及改用相对变形的理由"],
          ["Mathew 等（2026）[3](#ref-3)", "§1，第 1–2 页", "为什么处理接触需要统一的刚柔模型、IMEX 和 LCD"],
        ],
      },
    },
    {
      heading: "两点说明",
      list: [
        r`**内容范围**：本书只讲三篇论文涉及的主题，即 Cosserat 杆、GVS、肌腱与流体驱动、动力学和接触，不讨论水下电感知，也不讨论同心管机器人。`,
        r`**“应变”一词用得比较宽**：Boyer 等在 §II（第 849 页）提醒，$\xi$ 其实是单位长度上的旋量；严格意义上的应变，是它与参考状态之差 $\xi - \xi^*$。本书沿用论文的习惯，把两者都叫作应变。`,
      ],
    },
    {
      quiz: {
        question: "同样是描述一根会弯的杆，为什么 GVS 比几何精确有限元（GE-FEM）更便于设计机器人的控制器？",
        answer: "GE-FEM 的未知数是各截面的绝对位姿 $g(X) \\in SE(3)$，加入“不可伸长”“不可剪切”等约束后，方程会变成高维、刚性的微分代数方程。GVS 的未知数是相对变形的系数 $q \\in \\mathbb{R}^n$，这些约束自动满足，得到的是低维的常微分方程 $M(q)\\ddot{q} + Q_v + Q_c + Kq = Q_{ad}$：惯性、速度、外力和弹性各占一项，右边是驱动力。",
      },
    },
    {
      quiz: {
        question: "Renda 等人写 $+\\mathrm{ad}_\\xi^* \\mathcal{F}$，Boyer 等人写 $-\\mathrm{ad}_\\xi^\\top \\Lambda$。两者的符号矛盾吗？",
        answer: "不矛盾。在 $\\mathbb{R}^6$ 上，余伴随算子的定义就是 $\\mathrm{ad}_\\xi^* \\triangleq -\\mathrm{ad}_\\xi^\\top$，所以 $+\\mathrm{ad}_\\xi^* \\Lambda$ 与 $-\\mathrm{ad}_\\xi^\\top \\Lambda$ 是同一个量的两种写法。",
      },
    },
    {
      quiz: {
        question: "一根没有变形的直杆，它的 $\\xi^*$ 中哪一个分量等于 $1$？为什么？",
        answer: "第 4 个分量，也就是线性应变的第一个分量：$\\xi^* = [0, 0, 0, 1, 0, 0]^\\top$。三篇论文都让截面坐标系的第一根轴沿着参考中心线，所以沿杆每前进单位长度，截面就沿这根轴平移单位长度。",
      },
    },
    {
      heading: "想进一步阅读论文",
      paragraphs: [
        r`可以先读 Boyer 等（2021）的 §I（第 847–848 页）和 Renda 等（2020）的 §I（第 4006–4007 页），比较两篇论文怎样说明“以绝对位姿作参数”和“以相对变形（应变）作参数”的利弊。读的时候记住三篇论文共同的排列次序：转动在前，平移在后。`,
      ],
    },
  ],
  references: [
    {
      id: 1,
      authors: "F. Renda, C. Armanini, V. Lebastard, F. Candelier, F. Boyer",
      year: "2020",
      title: "A Geometric Variable-Strain Approach for Static Modeling of Soft Manipulators With Tendon and Fluidic Actuation",
      venue: "IEEE RA-L, vol. 5, no. 3, pp. 4006–4013",
      url: "https://doi.org/10.1109/LRA.2020.2985620",
    },
    {
      id: 2,
      authors: "F. Boyer, V. Lebastard, F. Candelier, F. Renda",
      year: "2021",
      title: "Dynamics of Continuum and Soft Robots: A Strain Parameterization Based Approach",
      venue: "IEEE Trans. Robotics, vol. 37, no. 3, pp. 847–863",
      url: "https://doi.org/10.1109/TRO.2020.3036618",
    },
    {
      id: 3,
      authors: "A. T. Mathew, A. Peringal, D. Caradonna, F. A. Izzati, V. Lebastard, F. Boyer, F. Renda",
      year: "2026",
      title: "Contact Mechanics of Highly Deformable and Dynamic Robots via Strain-Based Modeling",
      venue: "arXiv:2612.15202v1 [cs.RO]",
      url: "https://arxiv.org/abs/2612.15202",
    },
  ],
};
