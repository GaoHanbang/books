import type { Chapter } from "@/lib/types";

const r = String.raw;

export const gvsChapter1: Chapter = {
  slug: "chapter-1-chain-to-cosserat-kinematics",
  number: "1",
  title: "从一节一节的刚体，到一根连续的杆",
  summary:
    "把机械臂的连杆分得越来越短、越来越多，最后得到一根可以随处弯曲的杆。这一章介绍怎样用沿杆变化的位姿、应变和速度描述它，以及三者之间必须满足的关系。",
  published: "2026 年 12 月 21 日",
  updated: "2026 年 12 月 22 日",
  futureRef:
    "本章的相容性方程 $\\eta' = \\dot{\\xi} - \\mathrm{ad}_\\xi \\eta$ 后面会用到两次：第 3 章用它构造几何雅可比 $J(q, X)$，第 4 章用它沿杆逐点计算速度和加速度。",
  introLiterature: {
    summary: "本章用到三篇论文中关于位姿、旋量、伴随算子和相容性方程的基本定义。",
    papers: [
      {
        id: 1,
        authors: "F. Renda et al.",
        year: "2020",
        title: "A Geometric Variable-Strain Approach for Static Modeling of Soft Manipulators",
        venue: "IEEE RA-L 5(3), pp. 4006–4013",
        note: "相关内容：§II-A（式 1–3）、§II-B（式 6）和附录 A–B（第 4012–4013 页）。附录 A 中有一处疑似印刷疏漏，见本章“容易出错的地方”。",
      },
      {
        id: 2,
        authors: "F. Boyer, V. Lebastard, F. Candelier, F. Renda",
        year: "2021",
        title: "Dynamics of Continuum and Soft Robots: A Strain Parameterization Based Approach",
        venue: "IEEE T-RO 37(3), pp. 847–863",
        note: "相关内容：§II（式 1–2、6–7）和附录 A（式 69–70，第 861 页）。",
      },
      {
        id: 3,
        authors: "A. T. Mathew et al.",
        year: "2026",
        title: "Contact Mechanics of Highly Deformable and Dynamic Robots via Strain-Based Modeling",
        venue: "arXiv:2612.15202v1",
        note: "相关内容：§3.1（式 9）和附录 A.1（式 A1、A5，第 20 页）。",
      },
    ],
  },
  sections: [
    {
      paragraphs: [
        r`想象一条自行车链条：每一节都是硬的，但节数足够多时，远远看去就像一条光滑的曲线。节数越多、每节越短，链条就越像一根真正柔软的绳子。`,
        r`本章就用这个办法认识连续体机器人。我们从熟悉的机械臂出发，它由 $N$ 节刚性连杆串联而成；然后让 $N$ 不断增大，直到无穷。原来每个关节转动的角度和移动的距离，会变成沿杆连续分布的量 $\xi(X)$，也就是应变。`,
      ],
    },
    {
      heading: "这一章要弄清的事",
      list: [
        r`怎样把一根杆的形状写成一条由位姿组成的曲线 $g: [0, L] \to SE(3)$。这里 $SE(3)$ 是空间中所有位姿（位置加朝向）的集合，$L$ 是杆长。`,
        r`为什么**应变旋量** $\xi = (g^{-1}g')^\vee$ 和**速度旋量** $\eta = (g^{-1}\dot{g})^\vee$ 是同一种东西：前者描述沿杆前进时位姿怎样变，后者描述随时间流逝时位姿怎样变。`,
        r`怎样从“两次求导的次序可以交换”推出**相容性方程** $\eta' = \dot{\xi} - \mathrm{ad}_\xi \eta$。`,
        r`什么时候 $\mathrm{ad}_\xi \eta \neq 0$，也就是什么时候不能按平直空间中的直觉直接相加。`,
      ],
    },
    {
      heading: "从刚体的速度说起",
      paragraphs: [
        r`旋量（twist）是把转动和平移合在一起的 6 维向量。一个刚体沿轨迹 $g(t) \in SE(3)$ 运动时，它在自身坐标系中的速度旋量满足 $\widehat{\eta} = g^{-1}\dot{g}$，其中 $\eta = [\omega^\top, v^\top]^\top \in \mathbb{R}^6$，前三个数是角速度，后三个数是线速度。帽子记号 $\widehat{\cdot}$ 把 6 维向量写成 $4\times4$ 矩阵，$(\cdot)^\vee$ 则是反过来的操作。`,
        r`杆比刚体多了两层复杂性：`,
      ],
      list: [
        r`刚体的位姿只随时间 $t$ 变化；杆的位姿还随**材料坐标** $X \in [0, L]$ 变化。$X$ 表示从根部沿杆量过去的距离，它标记杆上的一个截面，杆变形时这个标记不变。`,
        r`在既弯又扭的杆上，沿 $X$ 前进时，局部坐标系自己也在转。因此 $\eta'$ 不等于 $\dot{\xi}$，还要减去一项 $\mathrm{ad}_\xi \eta$，它的来源与旋转坐标系中的科氏项类似。`,
      ],
    },
    {
      heading: "1. 当连杆数趋于无穷：位姿曲线",
      paragraphs: [
        r`把一根长 $L$ 的软杆切成 $N$ 个很薄的刚性圆片，每片厚 $\Delta X = L/N$。在第 $k$ 片上固定一个局部坐标系 $\mathcal{F}(X_k) = (O, e_1, e_2, e_3)$，其中 $e_1$ 垂直于截面，指向下一片。`,
        r`时刻 $t$，第 $k$ 片相对于固定的惯性系 $\mathcal{F}_s$ 的位姿是 $g(X_k, t) \in SE(3)$。当 $N \to \infty$ 时，这一串圆片变成一条光滑的位姿曲线 [2](#ref-2)。下式说的就是：给定杆上的位置 $X$，就得到该处截面的朝向 $R$ 和中心位置 $r$。`,
      ],
      equations: [
        r`\mathcal{C} = \{ g : X \in [0, L] \mapsto g(X) \in SE(3) \}, \qquad g(X, t) = \begin{pmatrix} R(X,t) & r(X,t) \\ 0^\top & 1 \end{pmatrix}`,
      ],
      provenance: {
        kind: "paper",
        paper: "Boyer 等（2021）",
        section: "§II",
        eq: "式 (1)",
        page: "第 849 页",
        originalNotation: r`论文用归一化坐标 $X \in [0,1]$；为了与另外两篇论文一致，本书写作 $X \in [0,L]$。`,
      },
    },
    {
      paragraphs: [
        r`相邻两片之间的关系是 $g(X + \Delta X) = g(X) \exp(\Delta X \widehat{\xi}(X))$：从这一片出发，按照应变 $\xi$ 走一小步，就到了下一片。令 $\Delta X \to 0$，得到下面第一式，叫作**空间重构方程**。它说明，知道了根部位姿和沿杆的应变，就能把整根杆画出来。`,
        r`把沿杆的导数 $(\cdot)' = \partial/\partial X$ 换成对时间的导数 $\dot{(\cdot)} = \partial/\partial t$，得到形式相同的第二式，即**时间重构方程** [1](#ref-1), [2](#ref-2)。`,
      ],
      equations: [
        r`g' = g\,\widehat{\xi} \;\Longleftrightarrow\; \xi = (g^{-1}g')^\vee = \begin{pmatrix} k \\ p \end{pmatrix} \in \mathbb{R}^6`,
        r`\dot{g} = g\,\widehat{\eta} \;\Longleftrightarrow\; \eta = (g^{-1}\dot{g})^\vee = \begin{pmatrix} \omega \\ v \end{pmatrix} \in \mathbb{R}^6`,
      ],
      equationProvenances: [
        {
          kind: "paper",
          paper: "Renda 等（2020）",
          section: "§II-A",
          eq: "式 (2)",
          page: "第 4007 页",
          originalNotation: r`论文写作 $\xi = (k^\top, u^\top)^\top$；Boyer 等（2021）式 (2)（第 849 页）写作 $\xi = (K^\top, \Gamma^\top)^\top$。`,
        },
        {
          kind: "paper",
          paper: "Boyer 等（2021）",
          section: "§II",
          eq: "式 (2)、(6)",
          page: "第 849 页",
          originalNotation: r`论文写作 $\eta = (\Omega^\top, V^\top)^\top$，并用同一个帽子记号表示 3 维和 6 维两种映射。`,
        },
      ],
    },
    {
      paragraphs: [
        r`应变旋量 $\xi = [k_1, k_2, k_3, p_1, p_2, p_3]^\top$ 的六个分量各有清楚的物理意义。读的时候记住，局部的 $x$ 轴（$e_1$）沿着杆的中心线：`,
      ],
      list: [
        r`$k_1$：**扭转率**，每单位长度绕 $e_1$ 转过的角度，单位 $\mathrm{rad/m}$。`,
        r`$k_2, k_3$：**弯曲曲率**，分别绕 $e_2$ 和 $e_3$ 轴，单位 $\mathrm{rad/m}$。`,
        r`$p_1$：**轴向伸长率**。没有变形的直杆 $p_1 = 1$，拉长时 $p_1 > 1$，压缩时 $p_1 < 1$。`,
        r`$p_2, p_3$：**横向剪切应变**，描述截面相对中心线的歪斜。不考虑剪切的杆叫 Kirchhoff 杆，它要求 $p_2 = p_3 = 0$。`,
      ],
    },
    {
      heading: "2. 换坐标系的工具：伴随算子",
      paragraphs: [
        r`同一个运动，从不同的坐标系看，写出来的旋量也不同。**伴随算子** $\mathrm{Ad}_g$ 负责换算：已知一个旋量在某个坐标系中的值，它给出在另一个坐标系中的值。力螺旋（wrench，力矩与力合成的 6 维向量）也要换算，用的是**余伴随算子** $\mathrm{Ad}_g^*$。`,
        r`小写的 $\mathrm{ad}$ 和 $\mathrm{ad}^*$ 是它们的无穷小版本，描述坐标系连续转动时附加的变化。下面两式给出全书使用的矩阵形式，角量在前、线量在后 [2](#ref-2), [3](#ref-3)。波浪号 $\tilde{r}$ 表示向量 $r$ 的反对称矩阵，也就是把叉乘 $r\times$ 写成矩阵。`,
      ],
      equations: [
        r`\mathrm{Ad}_g = \begin{pmatrix} R & 0 \\ \tilde{r}R & R \end{pmatrix}, \quad \mathrm{Ad}_g^* = \mathrm{Ad}_g^{-T} = \begin{pmatrix} R & \tilde{r}R \\ 0 & R \end{pmatrix}`,
        r`\mathrm{ad}_{\mathcal{V}} = \begin{pmatrix} \tilde{w} & 0 \\ \tilde{v} & \tilde{w} \end{pmatrix}, \quad \mathrm{ad}_{\mathcal{V}}^* = -\mathrm{ad}_{\mathcal{V}}^T = \begin{pmatrix} \tilde{w} & \tilde{v} \\ 0 & \tilde{w} \end{pmatrix}`,
      ],
      equationProvenances: [
        {
          kind: "paper",
          paper: "Mathew 等（2026）",
          section: "附录 A.1",
          eq: "式 (A1)",
          page: "第 20 页",
          originalNotation: r`Renda 等（2020）附录 A（第 4012 页）在相应位置印的是 $\tilde{u}R$。对照另外两篇论文，这里应为 $\tilde{r}R$，可能是印刷疏漏。`,
        },
        {
          kind: "paper",
          paper: "Boyer 等（2021）",
          section: "附录 A",
          eq: "式 (70)",
          page: "第 861 页",
          originalNotation: r`论文定义 $ad_\Upsilon = \begin{pmatrix}\hat{W}&0\\ \hat{U}&\hat{W}\end{pmatrix}$，正文直接写 $-ad_\xi^T \Lambda$，没有另设 $ad^*$ 这个记号。`,
        },
      ],
    },
    {
      heading: "3. 应变与速度必须互相配合",
      paragraphs: [
        r`应变决定形状，速度决定形状怎样变化，两者不能各自随意取值。它们的关系来自一个简单的事实：对光滑函数先对 $X$ 求导再对 $t$ 求导，与反过来做，结果相同，$\partial_X \partial_t f = \partial_t \partial_X f$。`,
        r`这对位姿矩阵同样成立：$(g')^\cdot = (\dot{g})'$。但矩阵乘法的次序不能交换，所以在两边左乘 $g^{-1}$ 之后，会多出一项 $[\widehat{\xi}, \widehat{\eta}]$，叫作李括号，它度量两个动作先后次序不同所造成的差别。`,
        r`整理后得到下面第一式，即**相容性方程**：速度沿杆的变化，等于应变随时间的变化，再减去坐标系转动带来的修正。第二式是它的积分形式：把根部到 $X$ 之间每一小段的变形速度加起来，就得到 $X$ 处的速度。`,
      ],
      equations: [
        r`\eta' = \dot{\xi} - \mathrm{ad}_\xi \eta`,
        r`\eta(X, t) = \mathrm{Ad}_{g(X)}^{-1}\!\left(\eta(0, t) + \int_0^X \mathrm{Ad}_{g(s)}\,\dot{\xi}(s, t)\,ds\right)`,
      ],
      equationProvenances: [
        {
          kind: "paper",
          paper: "Renda 等（2020）",
          section: "§II-A",
          eq: "式 (3)",
          page: "第 4007 页",
          originalNotation: r`Boyer 等（2021）式 (42) 第 2 行（第 854 页）给出相同的形式 $\eta' = -ad_\xi \eta + \dot{\xi}$。`,
        },
        {
          kind: "paper",
          paper: "Renda 等（2020）",
          section: "§II-B",
          eq: "式 (6)",
          page: "第 4008 页",
          originalNotation: r`论文假设根部固定，$\eta(0)=0$；这里保留 $\eta(0,t)$，以便包括 Boyer 等（2021）中根部可以运动的情况。`,
        },
      ],
      expandables: [
        {
          kind: "math",
          title: "从 $(g')^\\cdot = (\\dot{g})'$ 推出 $\\eta' = \\dot{\\xi} - \\mathrm{ad}_\\xi \\eta$ 及其积分形式",
          subtitle: "只用到矩阵的乘积求导，分四步",
          paragraphs: [
            r`第一步：对 $g' = g\widehat{\xi}$ 求时间导数，得 $(g')^\cdot = \dot{g}\widehat{\xi} + g\dot{\widehat{\xi}} = g\widehat{\eta}\widehat{\xi} + g\dot{\widehat{\xi}}$。`,
            r`第二步：对 $\dot{g} = g\widehat{\eta}$ 求空间导数，得 $(\dot{g})' = g'\widehat{\eta} + g\widehat{\eta}' = g\widehat{\xi}\widehat{\eta} + g\widehat{\eta}'$。`,
            r`第三步：令两者相等，左乘 $g^{-1}$，得到 $\widehat{\eta}' = \dot{\widehat{\xi}} - (\widehat{\xi}\widehat{\eta} - \widehat{\eta}\widehat{\xi}) = \dot{\widehat{\xi}} - [\widehat{\xi}, \widehat{\eta}]$。写回 6 维向量，就是 $\eta' = \dot{\xi} - \mathrm{ad}_\xi \eta$。`,
            r`第四步：利用恒等式 $\frac{d}{dX}(\mathrm{Ad}_g \eta) = \mathrm{Ad}_g (\eta' + \mathrm{ad}_\xi \eta) = \mathrm{Ad}_g \dot{\xi}$（见 Boyer 等（2021）附录 A，第 861 页），从 $0$ 积分到 $X$，再左乘 $\mathrm{Ad}_{g(X)}^{-1}$，就得到积分形式。下式把这个恒等式单独写出：换算到惯性系之后，修正项消失了，只剩下 $\dot{\xi}$。`,
          ],
          equations: [
            r`\frac{\partial}{\partial X}\!\big(\mathrm{Ad}_{g}\eta\big) = \mathrm{Ad}_g\big(\eta' + \mathrm{ad}_\xi \eta\big) = \mathrm{Ad}_g\,\dot{\xi}`,
          ],
          provenance: {
            kind: "derived",
            note: r`由混合偏导数相等和 $d(\mathrm{Ad}_g)/dX = \mathrm{Ad}_g \mathrm{ad}_\xi$ 推出。`,
          },
        },
      ],
    },
    {
      paragraphs: [
        r`积分形式其实是串联机械臂速度公式的连续版本。机械臂末端的速度是各关节贡献之和：$\eta = \sum_{i \le X} \mathrm{Ad}_{g_i^{-1} g_X}^{-1} \mathcal{S}_i \dot{q}_i$，其中 $\mathcal{S}_i$ 是第 $i$ 个关节的旋量，$\dot{q}_i$ 是它的速度。`,
        r`在杆上，每一小段都像一个微小的关节。它的变形速度 $\dot{\xi}(s)$ 先由 $\mathrm{Ad}_{g(s)}$ 换算到惯性系，与其他小段的贡献相加，最后由 $\mathrm{Ad}_{g(X)}^{-1}$ 换算回截面 $X$ 自己的坐标系。`,
        r`下图把这两件事画在一起。左边可以改变连杆数 $N$，观察刚体链怎样接近连续的杆；右边显示相容性方程中各项的大小。`,
      ],
    },
    {
      diagram: {
        id: "gvs-1-1",
        caption: "图 1.1 · 由 $N$ 节刚体组成的链条与连续杆的比较。增大 $N$，平面内的末端误差逐渐变小；增大扭转 $k_1$，可以看到修正项 $-\\mathrm{ad}_\\xi \\eta$ 开始起作用。",
      },
    },
    {
      heading: "论文中的出处",
      table: {
        rows: [
          ["论文", "章节、公式与页码", "内容"],
          ["Renda 等（2020）[1](#ref-1)", "§II-A，式 (1)–(3)，第 4007 页", "$g' = g\\widehat{\\xi}$ 与 $\\eta' = \\dot{\\xi} - \\mathrm{ad}_\\xi\\eta$，应变记作 $(k,u)$"],
          ["Boyer 等（2021）[2](#ref-2)", "§II，式 (1)–(2)、(6)–(7)，第 849 页；附录 A，式 (69)–(70)，第 861 页", "应变记作 $(K,\\Gamma)$，速度记作 $(\\Omega, V)$，并写出 $d\\mathrm{Ad}_g/ds = \\mathrm{Ad}_g\\mathrm{ad}_\\Upsilon$"],
          ["Mathew 等（2026）[3](#ref-3)", "§3.1，式 (9)，第 5 页；附录 A.1，式 (A1)、(A5)，第 20 页", "应变记作 $\\xi = [k^\\top, p^\\top]^\\top$，并给出 $\\log(g)$ 的闭式"],
        ],
      },
    },
    {
      heading: "容易出错的地方",
      list: [
        r`**伴随矩阵中的 $\tilde{r}$ 与 $\tilde{u}$**：Renda 等（2020）附录 A（第 4012 页）在 $\mathrm{Ad}_g$ 和 $\mathrm{Ad}_g^*$ 中印的是线性应变 $\tilde{u}$，而另外两篇论文相应的位置是位置向量 $\tilde{r}$。写程序时应使用 $\tilde{r}R$，我们用数值计算核对过。`,
        r`**把 $\mathrm{Ad}_g$ 的方向记反**：在本书的约定里，$\mathrm{Ad}_g$ 把**自身坐标系**中的旋量换算到**惯性系**（或从子坐标系换算到父坐标系）。所以沿杆向末端累加速度时，公式是 $\mathrm{Ad}_{g(X)}^{-1} \int_0^X \mathrm{Ad}_{g(s)}\dot{\xi}\,ds$。`,
        r`**忘记 $p_1 = 1$**：没有变形的直杆，应变不是 $\xi = 0$，而是 $\xi^* = [0, 0, 0, 1, 0, 0]^\top$。如果把 $p_1$ 设为 $0$，整根杆会缩成一个点。`,
      ],
    },
    {
      quiz: {
        question: "如果沿杆处处有 $\\xi = [0, 0, 0, 1, 0, 0]^\\top$，那么 $g(L) = \\exp(L\\widehat{\\xi})$ 是什么？",
        answer: "转动部分为 $0$，所以 $R = I_3$；平移部分为 $r = L \\cdot [1, 0, 0]^\\top = [L, 0, 0]^\\top$。这是一根沿 $x$ 轴伸直、长度为 $L$ 的杆。",
      },
    },
    {
      quiz: {
        question: "如果杆只在平面内弯曲，曲率和角速度都沿 $e_3$ 方向，那么相容性方程中的 $\\omega_3'$ 等于什么？",
        answer: "$k = (0,0,k_3)$ 与 $\\omega = (0,0,\\omega_3)$ 平行，所以 $k \\times \\omega = 0$，得到 $\\omega_3' = \\dot{k}_3$。不过线速度的方程里仍然有修正项 $-k_3 e_3 \\times v - p_1 e_1 \\times \\omega$，因为沿杆前进时局部坐标系在转动，截面的转动也会带动前方的截面平移。",
      },
    },
    {
      quiz: {
        question: "为什么说 $\\eta(X) = \\mathrm{Ad}_{g(X)}^{-1}\\int_0^X \\mathrm{Ad}_{g(s)}\\dot{\\xi}(s)\\,ds$ 是刚体机器人几何雅可比 $J(q)$ 的连续版本？",
        answer: "设应变由若干系数 $q$ 决定，$\\xi(s, q) = \\Phi_\\xi(s)q + \\xi^*$，则 $\\dot{\\xi}(s) = \\Phi_\\xi(s)\\dot{q}$。把 $\\dot{q}$ 提到积分号外，得到 $\\eta(X) = J(q,X)\\dot{q}$，其中 $J(q,X) = \\mathrm{Ad}_{g(X)}^{-1}\\int_0^X \\mathrm{Ad}_{g(s)}\\Phi_\\xi(s)\\,ds$。这与刚体链中逐个累加关节旋量的做法完全对应，只是求和换成了积分。",
      },
    },
    {
      quiz: {
        question: "Boyer 等（2021）在 §II–VII 中让材料坐标取 $X \\in [0, 1]$。如果杆的实际长度是 $l = 10\\text{ m}$，实际曲率 $K_{\\text{phys}}$（单位 rad/m）与归一化曲率 $K_{\\text{norm}}$（单位 rad）怎样换算？",
        answer: "由 $g'(s) = \\frac{dg}{ds} = \\frac{1}{l}\\frac{dg}{dX}$，得到 $\\xi_{\\text{norm}} = l\\,\\xi_{\\text{phys}}$，所以直杆的参考值是 $p_1 = l$。本书始终使用实际长度 $X \\in [0, L]$，不需要作这一步换算。",
      },
    },
    {
      heading: "想进一步阅读论文",
      list: [
        r`Boyer 等（2021）§II（第 848–849 页，式 1–2、6）和附录 A（第 861 页，式 69–70）：不用太多微分几何术语就解释了 $\mathrm{Ad}_g$ 与 $\mathrm{ad}_\Upsilon$。`,
        r`Renda 等（2020）§II-A–B（第 4007–4008 页，式 1–3、6）：可以对照论文的图 1，确认截面坐标系的朝向。`,
        r`Mathew 等（2026）附录 A.1（第 20 页，式 A1 和 A5）：给出同样的矩阵，以及由位姿反求旋量的公式。`,
      ],
    },
  ],
  references: [
    {
      id: 1,
      authors: "F. Renda, C. Armanini, V. Lebastard, F. Candelier, F. Boyer",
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
