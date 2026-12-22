import type { Chapter } from "@/lib/types";

const r = String.raw;

export const gvsChapter7: Chapter = {
  slug: "chapter-7-limitations-and-open-problems",
  number: "7",
  title: "还做不到的事，与还没有答案的问题",
  summary:
    "每个模型都有不适用的地方。这一章先整理三篇论文的作者自己指出的局限，再提出几个还没有答案的问题，例如只凭绳索的张力，机器人能不能感觉到自己碰到了什么。",
  published: "2026 年 12 月 21 日",
  updated: "2026 年 12 月 22 日",
  futureRef:
    "如果要引用或使用本章的内容，请区分两部分：第 1 节来自三篇论文，可以按表中的章节和页码查证；第 2 节只是推测和设问，没有经过实验检验。",
  introLiterature: {
    summary: "本章第 1 节整理自三篇论文的讨论和结论部分。",
    papers: [
      {
        id: 1,
        authors: "F. Renda et al.",
        year: "2020",
        title: "A Geometric Variable-Strain Approach for Static Modeling of Soft Manipulators",
        venue: "IEEE RA-L 5(3), §V, p. 4012",
      },
      {
        id: 2,
        authors: "F. Boyer et al.",
        year: "2021",
        title: "Dynamics of Continuum and Soft Robots: A Strain Parameterization Based Approach",
        venue: "IEEE T-RO 37(3), §IX, pp. 860–861",
      },
      {
        id: 3,
        authors: "A. T. Mathew et al.",
        year: "2026",
        title: "Contact Mechanics of Highly Deformable and Dynamic Robots via Strain-Based Modeling",
        venue: "arXiv:2612.15202v1, §8–§9, pp. 18–19",
      },
    ],
  },
  sections: [
    {
      paragraphs: [
        r`地图很有用，但地图不是土地本身。前面几章的模型也是这样：在合适的范围内，它们与更精细的计算符合得很好；超出这个范围，就会出现偏差，或者根本无法使用。`,
        r`所以，读完一种方法之后，值得问两个问题：它在哪里不适用？还有什么没有解决？本章分别回答，并把两者严格分开：第 1 节只写论文作者自己说明的局限；第 2 节是由这些方法引出的开放问题，不是论文的结论。`,
      ],
    },
    {
      heading: "1. 论文作者指出的局限",
      paragraphs: [
        r`下表按论文的先后排列。表中的几个缩写在前面各章都介绍过：DAE 是带约束的微分代数方程，MCP 是混合互补问题，LCD 是把软杆切成刚性凸块的方法，IMEX 是隐显结合的时间步进，NCP-ADMM 与滞后 ICF 是两种接触求解器，TDCR 是绳索驱动的连续体手臂。`,
      ],
      table: {
        rows: [
          ["论文与位置", "作者说明的局限", "带来的影响"],
          ["Renda 等（2020）[1](#ref-1) §V，第 4012 页", "只讨论单段手臂的静力学；$q=\\tau$ 的推导没有包含重力、接触等外载荷", "有外载荷时，要回到一般形式 $Kq = B(q)\\tau + Q_{\\mathrm{ext}}(q)$"],
          ["Renda 等（2020）[1](#ref-1) §IV–V", "预先选定的线性或三角函数基，难以表示扭转中的非线性变化，以及锥形手臂刚度 $\\Sigma(X)$ 的影响", "需要改用与驱动匹配的基函数，或增加更多基函数"],
          ["Boyer 等（2021）[2](#ref-2) §IX-A，第 860 页", "接触、自碰撞和闭环等约束，会使原本简单的微分方程重新变成 DAE", "Mathew 等（2026）用速度形式的 MCP 来处理这个问题"],
          ["Boyer 等（2021）[2](#ref-2) §IX-B，第 860–861 页", "包含拉伸变形时，显式求解器 ODE45 非常慢（Test 5 用了 32 小时 17 分）；计算没有零元素的质量矩阵 $M(q)$ 也很费时", "作者建议以后采用隐式的预测–校正方法，并配合逆向动力学的切线算法 TIDM；后来的 IMEX 方法缓解了这个问题"],
          ["Boyer 等（2021）[2](#ref-2) §VIII-A4，第 857 页", "绳索走线有突变时，光滑的多项式收敛很慢（只走半程的平行绳索需要 10 个模态）", "在突变处把杆分段，或使用只在局部起作用的基函数"],
          ["Mathew 等（2026）[3](#ref-3) §9，第 19 页", "LCD 的凸块自己不变形，拉伸时出现缝隙，压缩时互相重叠；接触的几何每步只算一次，有 $\\mathcal{O}(h)$ 的误差", "忽略了接触力方向随形状的变化 $\\partial (J_c^\\top \\lambda_c)/\\partial q$"],
          ["Mathew 等（2026）[3](#ref-3) §3.3，第 7 页", "IMEX 假定惯性、科氏力和驱动力变化较慢，刚度和阻尼变化较快，两者可以分开处理", "高速冲击或强非线性驱动时，步长仍然受限"],
          ["Mathew 等（2026）[3](#ref-3) §6 与 §9，第 19 页；表 5，第 23 页", "多个冗余接触点使 NCP-ADMM 变慢（最多 485 次迭代）；滞后 ICF 需要调节 $(k,c)$，在粘住与滑动的切换处有 $\\mathcal{O}(h)$ 的滞后", "需要在精度和速度之间取舍，按场景选择求解器"],
          ["Mathew 等（2026）[3](#ref-3) §8，第 18–19 页", "Franka 机械臂与 TDCR 的实验中，末端弯曲有 7–8 mm 的偏差", "可能来自没有建模的绳孔摩擦、绳孔间隙，以及圆盘使杆局部变硬"],
        ],
      },
    },
    {
      heading: "2. 开放问题：只凭绳索，能感觉到接触吗？",
      paragraphs: [
        r`**这一节全部是推测。下面的公式和想法不是三篇论文的结果，也没有经过实验检验。**`,
        r`人闭着眼睛也能感觉到手指碰到了东西。绳索驱动的机器人能不能也这样？也就是说，不在末端安装测力传感器，只读取底座处的绳索张力和长度，来判断手臂在哪里、以多大的力碰到了人或物体。对于需要与人接触的机器人，这种能力会很有用。这类场景称为物理人机交互（physical human–robot interaction，pHRI）。`,
        r`第 5 章的模型提供了一个思考的起点。设一个很小的外力 $f_c$ 作用在位置 $X_c$，应变系数改变 $\delta q$，张力改变 $\delta\tau$。下式左边是变形很小、运动很慢时的平衡，$J_c$ 是接触处的雅可比；右边是张力保持不变（$\delta\tau = 0$）时，由此估计的绳长变化 $\delta l_a$。`,
      ],
      equations: [
        r`K\,\delta q - B(q)\,\delta\tau = J_c(q, X_c)^\top f_c \;\Longrightarrow\; \delta l_a = -B_a(q)^\top K^{-1} J_c(q, X_c)^\top f_c`,
      ],
      provenance: {
        kind: "intuition",
        note: "推测性的近似公式，只适用于小变形和缓慢运动，用来讨论哪些接触可能被察觉。",
      },
      list: [
        r`**哪些变形能看到，哪些看不到？** 如图 7.1 所示，两根与中心线平行、距离不变的拮抗绳索，只能反映整体的均匀弯曲 $\delta q_0$ 和轴向伸长 $\delta q_2$。如果接触力使手臂弯成 S 形（模态 $\delta q_1$），一侧拉长的部分与缩短的部分正好抵消，绳长没有变化。用线性代数的话说，这部分变形落在 $B(q)^\top$ 的**零空间**里，从底座的绳长和张力上看不出来。`,
        r`**能不能为了感知而改变走线？** 在 Renda 等（2020）中，让基函数与驱动相匹配，可以使静力学变得简单。反过来，如果目的是感知，故意采用不对称、斜向或半径变化的走线，打破上面的抵消，能否更容易判断接触位置 $X_c$？`,
        r`**怎样把摩擦与接触分开？** Mathew 等（2026）的实验中有 7–8 mm 的偏差，绳索与圆盘之间的摩擦是可能的来源之一。只依靠绳索张力的感知方法，必须把这种随运动方向改变的摩擦与真正的接触力区分开，否则会把内部摩擦误认为碰到了人。`,
      ],
    },
    {
      diagram: {
        id: "gvs-7-1",
        caption: "图 7.1 · 推测性的示意，不是论文的结果。改变外力的位置 $X/L$ 和方向，观察由两根绳索驱动的手臂中，哪些变形会反映在绳长上，哪些落在 $B^\\top$ 的零空间里而看不到。",
      },
    },
    {
      heading: "读图和读数据时要注意",
      list: [
        r`**图 7.1 不是经过验证的感知算法。** 它忽略了刚度随形状的变化、绳索自身的伸长、绳孔摩擦和惯性，只用来说明一件事：绳索的布置方式，会使某些接触无法从底座察觉。`,
        r`**与理想模型相符，不等于与实物相符。** Boyer 等（2021）表 III 中 $1.5\%\text{–}4\%$ 的误差，是与另一种数值模型（几何精确有限元）比较的结果；Mathew 等（2026）§8 的 7–8 mm，则是与真实硅胶手臂比较的结果，其中包含了摩擦、滞回和间隙等实际因素。`,
      ],
    },
    {
      quiz: {
        question: "在 Mathew 等（2026）的实验中，作者认为 7–8 mm 的末端偏差可能来自哪些没有建模的因素？",
        answer: "绳索与导向盘孔之间的摩擦、孔的间隙，以及导向盘使柔软的骨架局部变硬（§8–§9，第 18–19 页）。",
      },
    },
    {
      quiz: {
        question: "两根平行的拮抗绳索，为什么无法从绳长的变化中察觉 S 形弯曲 $\\delta q_1$？",
        answer: "平行绳索的力臂沿杆不变，所以它的驱动行 $B_a$ 与 1 次及更高次的 Legendre 模态相乘并积分后都为零，其中就包括 S 形模态。因此 $\\delta q_1$ 位于 $B_a^\\top$ 的零空间，在小变形下不会引起绳长的变化。",
      },
    },
    {
      quiz: {
        question: "从 2020 年到 2026 年的三篇论文，有哪一个想法始终没有变？",
        answer: "用少数几个系数描述**相对变形**，即应变 $\\xi = \\Phi_\\xi q + \\xi^*$，而不是记录每个截面的绝对位姿。这样，刚度矩阵 $K$ 保持简单、恒定；三维大变形带来的非线性，则交给指数映射、Magnus 展开和机器人学的递推算法（如 RNEA、Walker–Orin 方法，以及 IMEX 与 MCP）来处理。",
      },
    },
    {
      heading: "想进一步阅读论文",
      paragraphs: [
        r`可以重读 Renda 等（2020）的 §V（第 4012 页）、Boyer 等（2021）的 §IX（第 860–861 页）和 Mathew 等（2026）的 §8–§9（第 18–19 页），看作者怎样评价自己的方法。`,
        r`读完之后，不妨挑一个你感兴趣的软体机器人，试着用本书的方法为它选择模型：需要多少个自由度？摩擦要不要考虑？会不会发生接触？传感器能测到什么？`,
      ],
    },
  ],
  references: [
    {
      id: 1,
      authors: "F. Renda et al.",
      year: "2020",
      title: "A Geometric Variable-Strain Approach for Static Modeling of Soft Manipulators With Tendon and Fluidic Actuation",
      venue: "IEEE RA-L 5(3), pp. 4006–4013",
    },
    {
      id: 2,
      authors: "F. Boyer et al.",
      year: "2021",
      title: "Dynamics of Continuum and Soft Robots: A Strain Parameterization Based Approach",
      venue: "IEEE T-RO 37(3), pp. 847–863",
    },
    {
      id: 3,
      authors: "A. T. Mathew et al.",
      year: "2026",
      title: "Contact Mechanics of Highly Deformable and Dynamic Robots via Strain-Based Modeling",
      venue: "arXiv:2612.15202v1",
    },
  ],
};
