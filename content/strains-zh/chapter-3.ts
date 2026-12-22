import type { Chapter } from "@/lib/types";

const r = String.raw;

export const gvsChapter3: Chapter = {
  slug: "chapter-3-gvs-strain-parameterization-and-magnus",
  number: "3",
  title: "用几个数字描述整根杆的形状",
  summary:
    "一条曲线上有无穷多个点，却常常只要三五个系数就能说清楚。这一章介绍怎样选择这些系数，怎样由它们准确地画出整根杆，以及为什么有的选法会让计算变得很不稳定。",
  published: "2026 年 12 月 21 日",
  updated: "2026 年 12 月 22 日",
  futureRef:
    "第 4 章的两种动力学算法，即 Mathew 等人的虚拟关节递推和 Boyer 等人沿杆积分的算法，都是对本章的“应变基加空间重构”求一次和两次时间导数得到的。",
  introLiterature: {
    summary: "本章把三篇论文共同的核心方法放在一起：用基函数表示应变、4 阶 Zanna–Magnus 积分，以及把每一小段看成一个虚拟关节。",
    papers: [
      {
        id: 1,
        authors: "F. Renda et al.",
        year: "2020",
        title: "A Geometric Variable-Strain Approach for Static Modeling of Soft Manipulators",
        venue: "IEEE RA-L 5(3), pp. 4007–4009",
        note: "相关内容：§II-B（式 4–5）与 §III-A–B（式 14–16）。式 5 中有一处疑似印刷疏漏，见本章“容易出错的地方”。",
      },
      {
        id: 2,
        authors: "F. Boyer et al.",
        year: "2021",
        title: "Dynamics of Continuum and Soft Robots: A Strain Parameterization Based Approach",
        venue: "IEEE T-RO 37(3), pp. 851–852",
        note: "相关内容：§IV（式 18–25，Remark 3）与 §V（式 27、30–31，Remark 5）。",
      },
      {
        id: 3,
        authors: "A. T. Mathew et al.",
        year: "2026",
        title: "Contact Mechanics of Highly Deformable and Dynamic Robots via Strain-Based Modeling",
        venue: "arXiv:2612.15202v1",
        note: "相关内容：§3.1（式 10–12）和附录 A.1（式 A2–A4，第 20 页）。",
      },
    ],
  },
  sections: [
    {
      paragraphs: [
        r`要向别人描述一根煮软的面条是什么形状，有两种办法。一种是把它切成 50 小段，逐一报出每段的位置，这接近有限元的做法。另一种是说：“从根部开始，先向左弯，弯得越来越缓，同时慢慢地扭转。”`,
        r`第二种说法描述的是弯曲和扭转沿长度怎样变化，也就是应变。本章的方法叫**几何变应变**（Geometric Variable Strain，GVS），它把这句话变成数学：用 3 到 5 个系数 $q_1, \dots, q_n$ 规定应变怎样沿杆变化，再从根部积分到末端，画出整根杆。`,
      ],
    },
    {
      heading: "这一章要弄清的事",
      list: [
        r`怎样把无穷多种可能的形状，用 $n$ 个系数 $q$ 近似表示。`,
        r`选用不同的基函数，即分段常数（PCS）、单项式、Legendre 多项式或 Chebyshev 多项式，会怎样影响数值计算的稳定性。`,
        r`怎样用 4 阶 Zanna–Magnus 方法，由应变准确地算出位姿。`,
        r`怎样把每一小段杆看成一个**虚拟关节**，从而沿用刚体机器人的雅可比公式。`,
      ],
    },
    {
      heading: "1. 用基函数表示应变",
      paragraphs: [
        r`只要知道根部位姿 $g_0 \in SE(3)$（$SE(3)$ 是空间中所有位置加朝向的集合）和沿杆的应变 $\xi(X)$，整条曲线 $g(X)$ 就由第 1 章的方程 $g' = g\widehat{\xi}$ 唯一确定。所以杆的状态可以分成两部分：根部在哪里，以及自身是什么形状。前者属于 $SE(3)$，后者属于所有可能的应变场组成的空间 $\mathbb{S}$。这种把“整体位置”与“自身形状”分开的几何结构，论文称为主纤维丛 [2](#ref-2)。`,
        r`$\mathbb{S}$ 有无穷多维，计算机处理不了。于是选定几条已知的函数，排成矩阵 $\Phi_\xi(X)$，只让它们前面的系数 $q$ 变化。这种用有限个函数近似未知函数的做法，叫作 Ritz 方法。下面第一式表示从无穷维降到 $n$ 维；第二式说明应变等于各条基函数按系数 $q$ 叠加，再加上没有变形时的应变 $\xi^*$ [1](#ref-1), [2](#ref-2)。`,
      ],
      equations: [
        r`\mathcal{C} = SE(3) \times \mathbb{S} \;\longrightarrow\; SE(3) \times \mathbb{R}^n`,
        r`\xi(X, t) = \Phi_\xi(X)\,q(t) + \xi^*(X)`,
      ],
      equationProvenances: [
        {
          kind: "paper",
          paper: "Boyer 等（2021）",
          section: "§IV",
          eq: "式 (19)、(25)",
          page: "第 851 页",
        },
        {
          kind: "paper",
          paper: "Mathew 等（2026）",
          section: "§3.1",
          eq: "式 (10)",
          page: "第 5 页",
          originalNotation: r`Renda 等（2020）式 (14)（第 4009 页）写作 $\xi = B_q(X)q + \xi^*$；Boyer 等（2021）式 (24)（第 851 页）写作 $\xi_a = \xi_{ao} + \Phi(X)q$。`,
        },
      ],
    },
    {
      paragraphs: [
        r`**基函数可以自由选择。** 如果直接用位移来描述形状，每条基函数都必须满足边界条件，例如“根部不能动”。应变没有这个麻烦。Boyer 等人的 Remark 5（第 852 页）指出，“根部夹紧，$g(0)=I_4$”这类条件约束的是位姿 $g$，而不是应变 $\xi$。因此常数（PCS）、单项式 $(1, s, s^2, \dots)$、Legendre 或 Chebyshev 多项式都可以直接使用。`,
        r`**刚度矩阵是常数。** 杆弯曲时储存的弹性能，由应变的平方决定；应变又与 $q$ 成线性关系，所以弹性力就是 $Kq$，矩阵 $K$ 由下式给出，不随形状改变。它对称、正定，仿真开始前算一次就够了。`,
      ],
      equations: [
        r`K = \int_0^L \Phi_\xi(X)^\top \Sigma(X)\,\Phi_\xi(X)\,dX`,
      ],
      provenance: {
        kind: "paper",
        paper: "Boyer 等（2021）",
        section: "§V",
        eq: "式 (27)",
        page: "第 852 页",
        originalNotation: r`论文写作 $K_{\epsilon\epsilon} = \int_0^1 \Phi^T \mathcal{H}_a \Phi\,dX$；Renda 等（2020）式 (18)（第 4009 页）写作 $K = \int_0^L B_q^T \Sigma B_q\,dX$。`,
      },
    },
    {
      paragraphs: [
        r`**选得好不好，要看条件数。** 条件数 $\kappa(K)$ 衡量解方程时误差会被放大多少，越接近 1 越好。对于刚度均匀的杆的一个弯曲方向，正交归一化的 Legendre 多项式使 $K$ 成为对角矩阵，条件数为 $\kappa(K) = 1.0$。`,
        r`单项式看起来更简单，效果却很差。高次的 $s^3$、$s^4$ 在区间上形状相似，彼此难以区分，得到的是有名的病态矩阵，即 Hilbert 矩阵；取 5 个单项式时，条件数已经超过 $10^5$。`,
      ],
    },
    {
      heading: "2. 由应变画出整根杆",
      paragraphs: [
        r`有了应变，还要沿杆积分才能得到位姿。如果每段的应变是常数（PCS），一次矩阵指数 $g_{k+1} = g_k \exp(\Delta X \widehat{\xi}_k)$ 就给出精确结果。应变沿杆变化时，情况就不同了：先弯后扭与先扭后弯，结果不一样，不同位置的 $\widehat{\xi}(X)$ 不能交换次序，所以一般不能写成 $\exp(\int \widehat{\xi}\,dX)$。`,
        r`**Zanna–Magnus 方法**解决了这个问题。在每一小段 $[X_\alpha, X_\alpha + \Delta X_\alpha]$ 中取两个点（高斯点）$c_{1,2} = \frac{1}{2} \mp \frac{\sqrt{3}}{6}$，算出那里的应变 $\xi_1, \xi_2$。先取平均，再加上一项修正 $\frac{\sqrt{3}\Delta X_\alpha^2}{12}\mathrm{ad}_{\xi_1}\xi_2$。这一项是李括号，正好补偿“次序不能交换”带来的误差。这样，每段只算一次矩阵指数，就有 4 阶精度 [1](#ref-1), [3](#ref-3)。`,
        r`下面第一式给出每一小段的总旋量 $\Omega_\alpha$ 和位姿的递推。第二式是 $\Omega_\alpha$ 对系数 $q$ 的导数 $Z_\alpha$。第三式把它换算成这一小段的运动方向 $S_\alpha$，并逐段累加得到雅可比 $J$，也就是从系数的变化速度 $\dot q$ 到截面速度的换算矩阵。每一小段于是都像一个关节，称为**虚拟关节**。`,
      ],
      equations: [
        r`\Omega_\alpha(q) = \frac{\Delta X_\alpha}{2}(\xi_1 + \xi_2) + \frac{\sqrt{3}\,\Delta X_\alpha^2}{12}\,\mathrm{ad}_{\xi_1}\xi_2, \qquad g_{\alpha+1} = g_\alpha \exp(\widehat{\Omega}_\alpha)`,
        r`Z_\alpha = \frac{\partial \Omega_\alpha}{\partial q} = \frac{\Delta X_\alpha}{2}(\Phi_1 + \Phi_2) + \frac{\sqrt{3}\,\Delta X_\alpha^2}{12}\big(\mathrm{ad}_{\xi_1}\Phi_2 - \mathrm{ad}_{\xi_2}\Phi_1\big)`,
        r`S_\alpha = T_{\Omega_\alpha} Z_\alpha, \qquad J_{\alpha+1} = \mathrm{Ad}_{\exp(\widehat{\Omega}_\alpha)}^{-1} J_\alpha + S_\alpha`,
      ],
      equationProvenances: [
        {
          kind: "paper",
          paper: "Mathew 等（2026）",
          section: "§3.1",
          eq: "式 (11)",
          page: "第 5 页",
          originalNotation: r`Renda 等（2020）式 (5)（第 4008 页）相应位置印的是 $[\widehat{\xi}_1 + \widehat{\xi}_2]$；对照本式，应为李括号 $[\widehat{\xi}_1, \widehat{\xi}_2]$，可能是印刷疏漏。`,
          unverified: false,
        },
        {
          kind: "paper",
          paper: "Mathew 等（2026）",
          section: "附录 A.1",
          eq: "式 (A4)",
          page: "第 20 页",
        },
        {
          kind: "paper",
          paper: "Mathew 等（2026）",
          section: "§3.1",
          eq: "式 (12b)",
          page: "第 6 页",
          originalNotation: r`切算子 $T_{\mathcal{V}}$ 由 $\exp(\widehat{\mathcal{V}})^{-1}\delta\exp(\widehat{\mathcal{V}}) = \widehat{T_{\mathcal{V}}\delta\mathcal{V}}$ 定义，闭式见附录 A.1 的式 (A2)–(A3)。`,
        },
      ],
      expandables: [
        {
          kind: "math",
          title: "为什么 $S_\\alpha = T_{\\Omega_\\alpha} Z_\\alpha$，以及 Boyer 等人的四元数积分",
          subtitle: "由应变求位姿的两种等价做法",
          paragraphs: [
            r`对 $g_{\alpha+1} = g_\alpha \exp(\widehat{\Omega}_\alpha)$ 求时间导数，得 $\dot{g}_{\alpha+1} = \dot{g}_\alpha \exp(\widehat{\Omega}_\alpha) + g_\alpha \frac{d}{dt}\exp(\widehat{\Omega}_\alpha)$。左乘 $g_{\alpha+1}^{-1}$ 后，第一项变为 $\mathrm{Ad}_{\exp(\widehat{\Omega}_\alpha)}^{-1}\eta_\alpha$，即上一段传来的速度。`,
            r`第二项按切算子 $T$ 的定义（指数映射的导数），等于 $T_{\Omega_\alpha}\dot{\Omega}_\alpha = T_{\Omega_\alpha} Z_\alpha \dot{q} = S_\alpha \dot{q}$，即这一小段自己贡献的速度。`,
            r`Boyer 等（2021）（§IV，式 21–22，第 851 页）采用另一种做法：用单位四元数 $Q$ 表示朝向，把下面的方程交给通用的常微分方程求解器 ODE45。Mathew 等（2026）改用固定节点的 4 阶 Zanna–Magnus 方法，直接得到一串虚拟关节，便于与刚体机器人的递推算法衔接。`,
          ],
          equations: [
            r`\begin{pmatrix} Q \\ r \end{pmatrix}' = \begin{pmatrix} \frac{1}{2}A(K)Q \\ R(Q)\Gamma \end{pmatrix}`,
          ],
          provenance: {
            kind: "paper",
            paper: "Boyer 等（2021）",
            section: "§IV",
            eq: "式 (21)",
            page: "第 851 页",
          },
        },
      ],
    },
    {
      diagram: {
        id: "gvs-3-1",
        caption: "图 3.1 · 用几个系数画出一根杆。拖动系数，看弯曲和扭转怎样改变形状；切换基函数，看刚度矩阵 $K$ 和它的条件数怎样变化，单项式与 Legendre 的差别最明显；改变步数，比较 4 阶 Zanna–Magnus 方法与 1 阶方法的末端误差。",
      },
    },
    {
      heading: "论文中的出处",
      table: {
        rows: [
          ["论文", "章节、公式与页码", "内容"],
          ["Renda 等（2020）[1](#ref-1)", "§II-B，式 (4)–(6)，第 4008 页", "首次把 4 阶 Zanna–Magnus 方法用于 GVS；式 (5) 的方括号中应为逗号"],
          ["Boyer 等（2021）[2](#ref-2)", "§IV，式 (18)–(25)，第 851 页；§V，式 (27)、(30)–(31)，第 852 页", "把根部位姿与形状分开，用四元数求位姿，用 Legendre 多项式使刚度矩阵对角化"],
          ["Mathew 等（2026）[3](#ref-3)", "§3.1，式 (10)–(12)，第 5–6 页；附录 A.1，式 (A2)–(A4)，第 20 页", "$T_{\\mathcal{V}}$ 的闭式、$Z_\\alpha$ 的解析式，以及虚拟关节的雅可比递推"],
        ],
      },
    },
    {
      heading: "容易出错的地方",
      list: [
        r`**修正项是李括号，不是加法**：Renda 等（2020）式 (5) 把修正项印成 $\frac{\sqrt{3}}{12}h^2[\widehat{\xi}_1 + \widehat{\xi}_2]$。对照 Mathew 等（2026）的式 (11)，方括号里应是**李括号** $[\widehat{\xi}_1, \widehat{\xi}_2] = \widehat{\mathrm{ad}_{\xi_1}\xi_2}$。没有这个李括号，方法就只剩 2 阶精度；用上它，我们在数值计算中得到了 4 阶收敛。`,
        r`**转角接近零时的除法**：切算子 $T_{\mathcal{V}}$ 的闭式中，分母含有转角 $\theta$ 的 2 到 5 次方。杆接近伸直时 $\theta \to 0$，直接代入会得到 0/0。程序应在 $\theta < 10^{-3}$ 时改用泰勒级数。`,
        r`**用单项式做高次近似**：取 5 个单项式时，刚度矩阵的条件数已超过 $10^5$，会严重影响牛顿法求解和显式时间步进。应优先使用正交归一化的 Legendre 或 Chebyshev 多项式。`,
      ],
    },
    {
      quiz: {
        question: "杆只在一个平面内弯曲，曲率 $k_3(X)$ 沿杆变化。这时修正项 $\\mathrm{ad}_{\\xi_1}\\xi_2$ 是否为零？（下标 1、2 指两个高斯点。）",
        answer: "不为零。它的转动部分是两点曲率向量的叉乘，$k_1 \\times k_2 = 0$，因为两者平行。平移部分却是 $k_1 \\times p_2 + p_1 \\times k_2 = (k_{3,1} - k_{3,2}) e_3 \\times e_1 = (k_{3,1} - k_{3,2}) e_2 \\neq 0$。只要曲率沿杆变化，即使在平面内也需要这一项，位置才有 4 阶精度。",
      },
    },
    {
      quiz: {
        question: "常说应变参数化把几何非线性“从刚度矩阵转移到了质量矩阵”，这是什么意思？",
        answer: "应变与 $q$ 成线性关系，所以弹性能 $U = \\frac{1}{2}\\int (\\xi-\\xi^*)^\\top \\Sigma (\\xi-\\xi^*)\\,dX = \\frac{1}{2}q^\\top K q$ 是简单的二次式，$K$ 不变。位姿 $g(q)$ 却要经过一连串指数映射才能算出，因此动能 $T = \\frac{1}{2}\\dot{q}^\\top M(q)\\dot{q}$ 中的质量矩阵 $M(q)$ 随形状变化，而且一般没有零元素。",
      },
    },
    {
      quiz: {
        question: "把步数 $n_p$ 加倍，4 阶 Zanna–Magnus 方法的末端误差大约缩小到原来的几分之一？1 阶方法呢？",
        answer: "4 阶方法约缩小到 $1/2^4 = 1/16$；我们在数值计算中测得的收敛阶大于 3.7。1 阶方法只缩小到约 $1/2$。",
      },
    },
    {
      heading: "想进一步阅读论文",
      list: [
        r`Boyer 等（2021）§IV（第 851 页，式 18–25）和 Remark 5（第 852 页）。`,
        r`Renda 等（2020）§II-B（第 4008 页，注意式 5 的方括号）和 §III-A–B（第 4009 页，式 14–16）。`,
        r`Mathew 等（2026）§3.1（第 5–6 页，式 10–12）：可以重点看虚拟关节怎样让刚体关节和软杆进入同一个循环。`,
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
      authors: "F. Boyer, V. Lebastard, F. Candelier, F. Renda",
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
