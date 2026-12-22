import type { Chapter } from "@/lib/types";

const r = String.raw;

export const gvsChapter2: Chapter = {
  slug: "chapter-2-cosserat-statics-and-kirchhoff-cables",
  number: "2",
  title: "力与形状：杆怎样保持平衡",
  summary:
    "在杆的末端加一个力，它会弯成什么形状？这一章从一小段杆的受力平衡出发，得到决定形状的方程，再看它怎样简化为不可伸长的细杆，以及只能受拉的绳索。",
  published: "2026 年 12 月 21 日",
  updated: "2026 年 12 月 22 日",
  futureRef:
    "本章用打靶法得到的高精度解，是后面检验各种近似方法的标准。第 3 章和第 5 章比较不同的基函数、分段常应变和简化的驱动模型时，都会用到它。",
  introLiterature: {
    summary: "本章涉及杆的静力平衡、线性弹性定律、从可剪切的杆到不可剪切的杆的简化，以及两个经典的检验算例。",
    papers: [
      {
        id: 1,
        authors: "F. Renda et al.",
        year: "2020",
        title: "A Geometric Variable-Strain Approach for Static Modeling of Soft Manipulators",
        venue: "IEEE RA-L 5(3), pp. 4008–4009",
        note: "相关内容：§II-C–E（式 7–9、12–13），小段杆的平衡，以及用于打靶求解的微分方程。",
      },
      {
        id: 2,
        authors: "F. Boyer, V. Lebastard, F. Candelier, F. Renda",
        year: "2021",
        title: "Dynamics of Continuum and Soft Robots: A Strain Parameterization Based Approach",
        venue: "IEEE T-RO 37(3), pp. 849–850, 854–855",
        note: "相关内容：§II 的 Remark 1–2（式 3–5、8–12）和 §VIII-A1–A2（Test 1、Test 2 与图 1）。",
      },
    ],
  },
  sections: [
    {
      paragraphs: [
        r`用手捏住一把塑料尺的一端，另一端挂上重物，尺子会弯下去，然后停住。它停住的形状，正好让每一处的内力都与外力平衡。`,
        r`设想在尺子的某一点切一刀。要让切开的两半保持原样，两边必须互相施加一定的力和力矩，这就是截面上的内力。只要知道内力沿杆怎样变化，再知道材料有多硬，就能算出每一处弯了多少，从而得到整根杆的形状。`,
      ],
    },
    {
      heading: "这一章要弄清的事",
      list: [
        r`截面上的内力沿杆按什么规律变化？我们把内力矩和内力合写成一个 6 维向量 $\Lambda(X)$，称为**内力螺旋**，$X$ 是沿杆的位置。`,
        r`怎样把可以剪切、可以伸长的 Reissner 杆，简化为既不剪切也不伸长的 Kirchhoff 杆？简化之后，维持约束的力是什么？`,
        r`当弯曲刚度 $EI$（$E$ 是材料的弹性模量，$I$ 由截面形状决定）趋于零时，杆怎样变成一根柔软的绳索？`,
      ],
    },
    {
      heading: "1. 从一小段杆的平衡到微分方程",
      paragraphs: [
        r`取一小段杆 $[X, X+\Delta X]$。远端的截面受到内力螺旋 $+\Lambda(X+\Delta X)$，近端的截面受到反作用 $-\Lambda(X)$，中间还有分布的外载荷 $\bar{\mathcal{F}}(X)\Delta X$，例如重力。`,
        r`两端截面的朝向不同，要先用余伴随算子 $\mathrm{Ad}^*$（力螺旋的坐标换算，见第 1 章）把它们换到同一个坐标系，再写平衡。除以 $\Delta X$ 并令 $\Delta X \to 0$，得到下面第一式 [1](#ref-1), [2](#ref-2)。它说明，内力沿杆的变化，加上坐标系转动带来的修正，再加上外载荷，总和为零。`,
        r`第二式是两端的条件。每一端要么给定外力，要么给定位姿，例如根部夹紧、末端受力。熟悉机械臂的读者会认出，这正是从末端向根部逐个连杆传递力的递推 $\mathcal{F}_i = \mathrm{Ad}_{g_{i+1,i}}^* \mathcal{F}_{i+1}$ 的连续版本。`,
      ],
      equations: [
        r`\Lambda' - \mathrm{ad}_\xi^\top \Lambda + \bar{\mathcal{F}} = 0 \;\Longleftrightarrow\; \Lambda' + \mathrm{ad}_\xi^* \Lambda + \bar{\mathcal{F}} = 0`,
        r`\Lambda(0) = -\mathcal{F}_0 \text{（或 } g(0) = g_0\text{）}, \qquad \Lambda(L) = \mathcal{F}_L \text{（或 } g(L) = g_L\text{）}`,
      ],
      equationProvenances: [
        {
          kind: "paper",
          paper: "Boyer 等（2021）",
          section: "§II",
          eq: "式 (4)",
          page: "第 849 页",
          originalNotation: r`这里取静止情形 $\dot{\Sigma} = 0, \eta = 0$。Renda 等（2020）式 (8)（第 4008 页）写作 $(\mathcal{F}_i - \mathcal{F}_a)' + \mathrm{ad}_\xi^*(\mathcal{F}_i - \mathcal{F}_a) = 0$，其中 $\mathcal{F}_i - \mathcal{F}_a$ 就是这里的 $\Lambda$。`,
        },
        {
          kind: "paper",
          paper: "Boyer 等（2021）",
          section: "§II",
          eq: "式 (5)",
          page: "第 849 页",
        },
      ],
      expandables: [
        {
          kind: "math",
          title: "与材料力学教科书中的写法对照",
          subtitle: "展开 $-\\mathrm{ad}_\\xi^\\top \\Lambda$，看力臂项 $r' \\times n$ 从哪里来",
          paragraphs: [
            r`把 $\Lambda$ 拆成力矩 $M$ 和力 $N$。由 $\mathrm{ad}_\xi^\top = \begin{pmatrix} -\tilde{k} & -\tilde{p} \\ 0 & -\tilde{k} \end{pmatrix}$，平衡方程写成两行：$M' + k \times M + p \times N + \bar{M} = 0$ 与 $N' + k \times N + \bar{N} = 0$。`,
            r`再把所有向量转到惯性系，记 $c = RM$、$n = RN$、$r' = Rp$，并利用 $(Rn)' = R(N' + k \times N)$，就得到下面更常见的形式。第一式是力的平衡；第二式是力矩的平衡，其中 $r' \times n$ 是力乘以力臂。`,
          ],
          equations: [
            r`n' + \bar{n} = 0, \qquad c' + r' \times n + \bar{c} = 0`,
          ],
          provenance: {
            kind: "paper",
            paper: "Boyer 等（2021）",
            section: "§II，Remark 1",
            eq: "式 (8)",
            page: "第 849 页",
            originalNotation: r`这里是静止时的形式；论文的原式还包含惯性项 $\rho A \dot{v}$ 与 $\rho I \dot{\omega} + \omega \times \rho I \omega$。`,
          },
        },
      ],
    },
    {
      heading: "2. 材料有多硬：弹性定律与简化的杆",
      paragraphs: [
        r`平衡方程只说内力怎样分布，还需要知道一定的内力会产生多大的变形。假设每一处的应变都不大（整根杆的位移和转动仍然可以很大），那么内力与应变成正比，就像弹簧的胡克定律 [1](#ref-1), [2](#ref-2)。`,
        r`下面第一式中，$\xi^*$ 是没有受力时的应变，$\Sigma$ 的对角元依次是扭转、两个方向的弯曲、拉伸和两个方向的剪切刚度。细长的杆很难拉伸或剪切，常把这些变形直接锁死。第二式把应变分成两组：$\xi_a$ 可以变化，$\xi_c$ 固定不变；内力也相应分成 $\Lambda_a$ 和 $\Lambda_c$。`,
      ],
      equations: [
        r`\mathcal{F}_i(X) = \Sigma(X)\,\big(\xi(X) - \xi^*(X)\big), \qquad \Sigma = \mathrm{diag}(GJ_x, EJ_y, EJ_z, EA, GA, GA)`,
        r`\xi = B\xi_a + \bar{B}\xi_c, \qquad \Lambda = B\Lambda_a + \bar{B}\Lambda_c, \qquad \Lambda_a = B^\top\Lambda = \mathcal{H}_a(\xi_a - \xi_{ao})`,
      ],
      equationProvenances: [
        {
          kind: "paper",
          paper: "Boyer 等（2021）",
          section: "§II",
          eq: "式 (3)",
          page: "第 849 页",
          originalNotation: r`论文写作 $\Lambda = \mathcal{H}(\xi - \xi_o)$，其中 $\mathcal{H} = \mathrm{diag}(GJ_1, EJ_2, EJ_3, EA, GA, GA)$。`,
        },
        {
          kind: "paper",
          paper: "Boyer 等（2021）",
          section: "§II，Remark 2",
          eq: "式 (9)、(11)–(12)",
          page: "第 849–850 页",
        },
      ],
    },
    {
      paragraphs: [
        r`$B$ 和 $\bar{B}$ 是两个互补的选择矩阵，元素只有 0 和 1，满足 $B^\top B = I$、$B^\top \bar{B} = 0$。以不可伸长、不可剪切的 Kirchhoff 杆为例，可以变化的是 $\xi_a = [k_1, k_2, k_3]^\top$，即扭转和两个弯曲；固定的是 $\xi_c = [1, 0, 0]^\top$。`,
        r`对应的 $\Lambda_c$ 是杆内的张力和剪力。它不能由弹性定律算出，因为相应的应变根本不变；它的大小刚好足以维持约束。数学上称这样的量为**拉格朗日乘子**，它不做虚功 [2](#ref-2)。`,
      ],
    },
    {
      heading: "越来越软：从杆到绳索",
      paragraphs: [
        r`现在让弯曲刚度和扭转刚度 $EJ, GJ \to 0$。软到这个程度的杆无法承受力矩，所以截面上的内力矩处处为零，$c(X) \equiv 0$。`,
        r`代入惯性系中的力矩平衡 $c' + r' \times n + \bar{c} = 0$，在没有分布外力矩（$\bar{c}=0$）时得到 $r'(X) \times n(X) = 0$。两个向量叉乘为零，说明它们平行：内力 $n$ 只能沿着绳索的切线方向。下式写出这一串推理，其中 $T(X)$ 是绳索的张力。`,
        r`这就解释了为什么理想的柔软绳索只能沿切向传力。绳驱并联机器人（用多根绳索牵引平台的机器人）的模型正是以此为前提。再加上绳索自身的重量，力的平衡 $n' + \rho A g = 0$ 就给出下垂的悬链线。`,
      ],
      equations: [
        r`EI \to 0 \;\Longrightarrow\; c \equiv 0 \;\Longrightarrow\; r'(X) \times n(X) = 0 \;\Longrightarrow\; n(X) = T(X)\,\frac{r'(X)}{\|r'(X)\|}`,
      ],
      provenance: {
        kind: "intuition",
        note: "在 Boyer 等（2021）的式 (8) 中，令弯曲刚度和扭转刚度趋于零得到。",
      },
    },
    {
      heading: "3. 两个检验算例",
      paragraphs: [
        r`方程写好了，怎样知道计算没有出错？可以拿两个已有答案的情形来核对。它们都是一端夹紧、另一端受力的悬臂杆。`,
        r`**算例 A，末端只加力矩**（Boyer 等（2021）的 Test 1，第 855 页）。末端没有力，内力矩处处等于所加的力矩 $C$，曲率处处相同，所以杆弯成一段精确的圆弧，半径 $R = EI/C$。如果用正交归一化的 Legendre 多项式（一组互相正交的多项式）描述曲率，刚度矩阵是对角的 $K_{\epsilon\epsilon} = \mathrm{diag}(EI)$，下面第一式可以直接手算：只有第一个系数不为零。`,
        r`**算例 B，末端加一个跟着转的力**（Test 2，第 855 页）。力 $F_1 = (0,0,0,0,F,0)^\top$ 始终垂直于末端的杆轴，随末端一起转动，称为随动力。力的方向取决于形状，形状又取决于力，只能数值求解。我们用两种独立的方法互相核对：一种是打靶法，先猜根部的内力，沿杆积分到末端，再修正猜测，积分采用高精度的 DOP853 算法；另一种是第 3 章的 GVS，取 5 个 Legendre 多项式。第二式是算例 B 所用的弯曲刚度。`,
      ],
      equations: [
        r`Q_c(t) = -\int_0^L \Phi^\top dX\, C(t) = -C(t)\,(1,0,\dots,0)^\top \;\Longrightarrow\; q = \frac{C}{EI}(1,0,\dots,0)^\top`,
        r`EI_{\text{Test 2}} = E \cdot \frac{\pi}{4} R_b^4 = 3.329 \times 10^7\;\mathrm{N\cdot m^2} \quad (\text{推断值 } R_b = 0.57\;\mathrm{m})`,
      ],
      equationProvenances: [
        {
          kind: "paper",
          paper: "Boyer 等（2021）",
          section: "§VIII-A1",
          eq: "式 (50)–(51)",
          page: "第 855 页",
          originalNotation: r`论文使用归一化坐标 $[0,1]$ 和正交归一化的 Legendre 多项式。`,
        },
        {
          kind: "paper",
          paper: "Boyer 等（2021）",
          section: "§VIII-A2，Test 2",
          eq: "图 1（右）",
          page: "第 855 页",
          originalNotation: r`论文正文写的是直径 $2R_b = 0.57\,\mathrm{m}$。把计算结果与图 1（右）的形状对照后，我们推断实际使用的可能是半径 $R_b = 0.57\,\mathrm{m}$，理由见本章“容易出错的地方”。`,
          unverified: true,
        },
      ],
    },
    {
      diagram: {
        id: "gvs-2-1",
        caption: "图 2.1 · 杆在三种情形下的平衡形状：末端只加力矩时弯成圆弧；末端加随动力，最大 130 kN；以及故意取很低的剪切刚度 $GA=400$ N，用来显示考虑剪切与忽略剪切的差别。数据是预先算好的，参考解用打靶法求得。",
      },
    },
    {
      heading: "论文中的出处",
      table: {
        rows: [
          ["论文", "章节、公式与页码", "内容"],
          ["Renda 等（2020）[1](#ref-1)", "§II-C–E，式 (7)–(9)、(12)–(13)，第 4008–4009 页", "由小段杆的平衡得到微分方程，再写成适合打靶求解的形式 $\\xi' = (\\Sigma - A)^{-1}(a-b-c)$"],
          ["Boyer 等（2021）[2](#ref-2)", "§II，式 (3)–(5)、(8)–(12)，第 849–850 页", "Reissner 杆的方程、惯性系中的写法，以及选择矩阵 $B,\\bar{B}$"],
          ["Boyer 等（2021）[2](#ref-2)", "§VIII-A1–A2，式 (47)–(51)，图 1，第 854–855 页", "用带阻尼的方程 $D\\dot{q}+Kq=-Q_c$ 逐渐达到静平衡，Test 1 与 Test 2"],
        ],
      },
    },
    {
      heading: "容易出错的地方",
      list: [
        r`**Test 2 的半径与直径**：论文正文（第 855 页）写的是直径 $2R_b = 0.57\,\mathrm{m}$，对应 $EI = 2.08\times 10^6\,\mathrm{N\cdot m^2}$。按这个值计算，$F=20\,\mathrm{kN}$ 时杆已经卷过 $360^\circ$，与论文的图不符。改用**半径** $R_b = 0.57\,\mathrm{m}$，刚度增大到 16 倍，$EI = 3.329\times 10^7\,\mathrm{N\cdot m^2}$，打靶法得到的末端位置就与图 1（右）吻合：$5\,\mathrm{kN}$ 时为 $(86.1,45.9)\,\mathrm{m}$，$20\,\mathrm{kN}$ 时为 $(4.9,74.0)\,\mathrm{m}$，$90\,\mathrm{kN}$ 时为 $(49.3,-2.0)\,\mathrm{m}$，$130\,\mathrm{kN}$ 时为 $(17.2,-50.4)\,\mathrm{m}$。5 个基函数的 GVS 与打靶法在 $130\,\mathrm{kN}$ 时的末端相差 $0.84\% L$。`,
        r`**把随动力当成方向固定的力**：Test 2 的 $F_1 = (0,0,0,0,F,0)^\top$ 定义在末端自己的坐标系里，随杆一起转动。积分时不能把它换成方向固定的 $F e_y$。`,
        r`**小载荷下的剪切**：挠度很小时，不考虑剪切的 Kirchhoff 杆给出材料力学中熟悉的 $\delta = FL^3/(3EI)$；完整的 Cosserat 杆还会多出一项剪切挠度 $FL/(GA)$。我们用数值计算核对过这两个结果。`,
      ],
    },
    {
      quiz: {
        question: "不可伸长的 Kirchhoff 杆里也有轴向张力 $N_1(X)$，但它不能由 $EA(p_1-1)$ 算出。那么它是怎样确定的？",
        answer: "它是维持约束 $p_1 \\equiv 1$ 的**拉格朗日乘子** $\\Lambda_c$ 的一个分量（论文式 (11)）。应变不变，弹性定律就给不出信息；只能从自由端向根部积分平衡方程，把它反求出来。",
      },
    },
    {
      quiz: {
        question: "为什么末端只加力矩时，无论弯得多厉害，杆都是精确的圆弧，而且只需要一个常数基函数就能描述？",
        answer: "末端没有力，所以 $N \\equiv 0$，平衡方程简化为 $M' + k \\times M = 0$。处处相等的弯矩 $M_3 = C$ 满足这个方程，于是曲率 $k_3(X) = C/(EI)$ 也处处相等。常数曲率就是圆弧，而常数恰好是第 0 个 Legendre 多项式。",
      },
    },
    {
      quiz: {
        question: "对很细长的悬臂杆（$L \\gg R_b$），剪切引起的挠度与弯曲引起的挠度相比有多大？",
        answer: "两者之比为 $\\frac{FL/(GA)}{FL^3/(3EI)} = \\frac{3EI}{GAL^2} \\sim \\frac{E}{G}\\left(\\frac{R_b}{L}\\right)^2$。当 $L/R_b = 100$ 时，剪切只占万分之一的量级。这就是细长的连续体机器人常常忽略剪切、采用 Kirchhoff 模型的原因。",
      },
    },
    {
      heading: "想进一步阅读论文",
      list: [
        r`Boyer 等（2021）§II 的 Remark 1–2（第 849–850 页，式 3–5、8–12）和 §VIII-A1–A2（第 854–855 页，式 47–51，图 1）。`,
        r`Renda 等（2020）§II-C–E（第 4008–4009 页，式 7–9、12–13）：用另一套记号写出同一个平衡方程，可以对照第 0 章的记号表来读。`,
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
  ],
};
