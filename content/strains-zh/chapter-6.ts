import type { Chapter } from "@/lib/types";

const r = String.raw;

export const gvsChapter6: Chapter = {
  slug: "chapter-6-hybrid-multibody-and-contact-mechanics",
  number: "6",
  title: "接触、摩擦与会松弛的绳索",
  summary:
    "软体机器人有用，正因为它能贴着东西弯曲、抓握和滑动。这一章介绍怎样检测弯曲的软杆碰到了什么，怎样计算接触力和摩擦力，以及怎样处理时而绷紧、时而松弛的绳索。",
  published: "2026 年 12 月 21 日",
  updated: "2026 年 12 月 22 日",
  futureRef:
    "如果一个仿真需要同时处理接触摩擦、闭合的机构和会松弛的绳索，可以回到本章第 4 节，那里把它们写成同一类条件；完整的矩阵形式见 Mathew 等（2026）第 5 节（式 33–42）。",
  introLiterature: {
    summary: "本章的内容来自 Mathew 等（2026），即软件 SoRoSim++ 的论文。",
    papers: [
      {
        id: 3,
        authors: "A. T. Mathew, A. Peringal, D. Caradonna, F. A. Izzati, V. Lebastard, F. Boyer, F. Renda",
        year: "2026",
        title: "Contact Mechanics of Highly Deformable and Dynamic Robots via Strain-Based Modeling",
        venue: "arXiv:2612.15202v1 [cs.RO]",
        note: "相关内容：§2（式 1–8）、§3.4（式 20–22）、§4（式 23–32，图 3a）、§5（式 33–42）、§6.1、§8 和附录 B–C。",
      },
    ],
  },
  sections: [
    {
      paragraphs: [
        r`把一根湿面条扔到桌上：它先有一点碰到桌面，接着更多的地方贴上去，有的滑动，有的停住。每个接触点只能推、不能拉，摩擦力也不能无限大。`,
        r`这样的情形很难计算，因为接触随时出现，又随时消失。Boyer 等（2021）在结尾处（第 860 页）指出，一旦软杆碰到外物，或者首尾相连成为闭合的环，他们的方程就会变成带约束的微分代数方程（DAE），需要专门的方法来解。`,
        r`Mathew 等（2026）给出了一种做法：仍然用应变系数描述软杆，但在每个时间步先假设没有接触，算出一个临时的速度，再用接触、摩擦和绳索产生的冲量来修正它。冲量就是力乘以时间。`,
      ],
    },
    {
      heading: "1. 怎样知道软杆碰到了什么",
      paragraphs: [
        r`MuJoCo、Bullet、Drake 等刚体仿真软件，常用一类很快的算法 GJK-EPA 来计算两个物体的最近距离和接触方向。它有一个前提：物体必须是凸的，也就是表面没有凹进去的地方。弯曲的软杆像一根香蕉，显然不满足。`,
        r`解决办法是把它切片。**拉格朗日凸分解**（Lagrangian Convex Decomposition，LCD）沿软杆排列 $\tilde{n}_p$ 个刚性的凸块，例如圆柱、圆盘或锥台，它们随软杆一起运动，代替软杆参加碰撞检测 [3](#ref-3)。`,
        r`切多少片，与动力学计算中取多少个积分点 $n_p$ 互不相干：光滑的变形用少数积分点就能算准，外形却可能需要切得更细。下式左边说明，每个凸块的位姿由它所在截面的位姿决定；右边的 $J_{c,j}$ 是接触雅可比，它把应变系数的变化速度换算成两个物体在第 $j$ 个接触点的相对速度。`,
      ],
      equations: [
        r`g_A(q) = g(X_A, q)\,g_{\mathrm{p}, A}, \qquad J_{c,j} = \mathrm{Ad}_{g_{c,j}}^{-1}\!\big(\mathrm{Ad}_{g_{AB}} J_B - J_A\big)`,
      ],
      provenance: {
        kind: "paper",
        paper: "Mathew 等（2026）",
        section: "§4",
        eq: "式 (23)、(25)",
        page: "第 8–9 页",
      },
    },
    {
      diagram: {
        id: "gvs-6-1",
        caption: "图 6.1 · 用一串刚性圆柱代替弯曲的软杆。加大弯曲和扭转，可以看到整根杆为什么不是凸的；分别调节动力学积分点数 $n_p$ 和凸块数 $\\tilde{n}_p$，可以看到凸块的多少怎样影响对外形的近似。示意图，参照 Mathew 等（2026）图 3a 和式 (24)。",
      },
    },
    {
      heading: "2. 先不管接触，再作修正",
      paragraphs: [
        r`第 4 章的隐显时间步进（IMEX）给出了矩阵 $A = M + hD + h^2 K$，其中 $M$、$D$、$K$ 是质量、阻尼和刚度矩阵，$h$ 是时间步长。每一步分两次完成 [3](#ref-3)：先当作没有接触，算出自由速度 $\dot{q}^{\mathrm{f}}$；再加上接触冲量 $\lambda_c$，得到真正的速度 $\dot{q}_{n+1}$。`,
        r`下面左式就是这个修正：冲量经过雅可比的转置变成广义力，再由 $A$ 决定速度改变多少。右式的 $G_c$ 叫作 Delassus 矩阵，它回答的问题是：在某个接触点推一下，各接触点的速度会改变多少？`,
      ],
      equations: [
        r`A\,(\dot{q}_{n+1} - \dot{q}^{\mathrm{f}}) = J_c^\top \lambda_c, \qquad G_c = J_c A^{-1} J_c^\top`,
      ],
      provenance: {
        kind: "paper",
        paper: "Mathew 等（2026）",
        section: "§3.4",
        eq: "式 (20)–(22)",
        page: "第 7 页",
        originalNotation: r`$G_c$ 相当于在接触方向上看到的惯量的倒数，与机械臂操作空间控制中的 $\Lambda_c^{-1}$ 类似。`,
      },
    },
    {
      heading: "3. 两种求解接触力的方法",
      paragraphs: [
        r`接触要遵守两条规则，见下面第一式。左边是不穿透条件：法向力 $f_N$ 不能为负，间隙 $\phi(q)$ 也不能为负，而且两者至少有一个为零；有间隙就没有力，有力就没有间隙。符号 $\perp$ 表示这种“二者必有其一为零”的关系，称为互补条件。右边是库仑摩擦定律：切向的摩擦力 $f_T$ 不能超过法向力的 $\mu$ 倍，$\mu$ 是摩擦系数。`,
        r`论文比较了两种求解办法 [3](#ref-3)。**NCP-ADMM** 直接求解上面这组互补条件。NCP 是非线性互补问题（nonlinear complementarity problem），ADMM 是交替方向乘子法，一种反复迭代的优化算法。它不允许穿透，但接触点很多时收敛较慢。`,
        r`**滞后 ICF**（lagged irrotational contact fields）把接触看成很硬的弹簧和阻尼，允许轻微的压入。计算摩擦时，法向力按每一步开始时的状态估算，在这一步内保持不变，“滞后”就是这个意思。这样，问题就变成下面第二式：寻找一个速度，使它离自由速度尽量近，同时接触的代价 $\ell_j$ 尽量小。这个函数只有一个最低点，用牛顿法几步就能找到；$H$ 是牛顿法所用的二阶导数矩阵。`,
      ],
      equations: [
        r`0 \le f_N \perp \phi(q) \ge 0, \qquad |f_T| \le \mu f_N`,
        r`\min_{\dot{q}}\; \frac{1}{2}\|\dot{q} - \dot{q}^{\mathrm{f}}\|_A^2 + \sum_j \ell_j(J_{c,j}\dot{q}), \qquad H = A + \sum_j J_{c,j}^\top W_{c,j} J_{c,j} \succ 0`,
      ],
      equationProvenances: [
        {
          kind: "paper",
          paper: "Mathew 等（2026）",
          section: "§2",
          eq: "式 (1)–(3)",
          page: "第 3 页",
          originalNotation: r`在 NCP-ADMM（§4.4，式 26–28）中，论文加入 De Saxcé 修正项，消除凸化带来的虚假分离；还可以推广到滚动和自旋摩擦。`,
        },
        {
          kind: "paper",
          paper: "Mathew 等（2026）",
          section: "§4.5",
          eq: "式 (29)、(32)",
          page: "第 10 页",
          originalNotation: r`摩擦项中的法向力按每一步开始时的状态计算并固定，因此目标函数是严格凸的，矩阵 $H$ 总是对称正定。`,
        },
      ],
    },
    {
      heading: "4. 闭环、限位与会松弛的绳索",
      paragraphs: [
        r`“二者必有其一为零”的关系不只出现在接触中。Mathew 等（2026）§5（第 10–11 页）把几种常见的约束写成同一类问题，统称混合互补问题（mixed complementarity problem，MCP）：首尾相连的闭合机构、关节的活动范围，以及按长度控制的绳索 [3](#ref-3)。对闭合机构，论文还加入 Baumgarte 稳定项 $\log(g_{AB})^\vee$，防止连接处因计算误差慢慢错开。`,
        r`绳索与接触很像，只是方向相反：接触只能推，绳索只能拉。绳索绷紧时，长度等于指令长度，并有张力；手臂被外物推着，使绳索走过的路径变短时，绳索就松弛，张力为零。`,
        r`下式用速度来表达这一条件。$\lambda_{\mathrm{len}, a}$ 是第 $a$ 根绳索的冲量，除以步长就是张力；右边的量表示下一时刻绳长离指令长度还差多少。两者都不为负，并且至少有一个为零。`,
      ],
      equations: [
        r`0 \le \lambda_{\mathrm{len}, a} \;\perp\; b_{\mathrm{len}, a} - B_a^\top \dot{q}_{n+1} \ge 0`,
      ],
      provenance: {
        kind: "paper",
        paper: "Mathew 等（2026）",
        section: "§5.3",
        eq: "式 (39)",
        page: "第 11 页",
        originalNotation: r`论文中 $B_a^T = \partial l_a/\partial q$。如果像第 5 章那样取 $B_a^T = -\partial l_a/\partial q$，同一个条件就写成 $B_a^T \dot{q}_{n+1} \ge (l_a(q_n) - l_a^{\mathrm{cmd}})/h$，其中 $l_a^{\mathrm{cmd}}$ 是指令长度；取等号时绷紧，$\lambda_{\mathrm{len}}$ 可以大于零，否则松弛，$\lambda_{\mathrm{len}}$ 为零。`,
      },
    },
    {
      diagram: {
        id: "gvs-6-2",
        caption: "图 6.2 · 两个接触算例的回放，数据是预先算好的。第一个是软杆落到地面，比较 NCP-ADMM 与滞后 ICF 的形状、接触力和穿透深度；第二个是按长度控制的绳索拉动软杆（这次计算中杆没有碰到上方的障碍物），显示张力、绳长与指令长度，以及绳索绷紧或松弛的状态。",
      },
    },
    {
      heading: "论文中的出处",
      table: {
        rows: [
          ["论文", "章节与页码", "结果与代价"],
          ["Mathew 等（2026）[3](#ref-3)", "§6.1，软杆落地，第 12–13 页；迭代次数见表 5，第 23 页", "平铺的多个接触点互相冗余时，NCP-ADMM 的迭代次数明显增加，最多达到 485 次；滞后 ICF 需要调节刚度和阻尼参数 $(k, c)$"],
          ["Mathew 等（2026）[3](#ref-3)", "§8，Franka 机械臂带动软体手臂在平面上拖动的实验，表 4，第 18–19 页", "仿真捕捉到接触引起的绳索松紧变化；末端仍有 **7–8 mm 的偏差**，作者认为可能来自没有建模的绳孔摩擦、绳孔间隙，以及圆盘使杆局部变硬"],
        ],
      },
    },
    {
      heading: "容易出错的地方",
      list: [
        r`**代替软杆的凸块自己不变形**：杆被拉长时，相邻的凸块之间会出现小缝；杆被压缩时，凸块会略有重叠。论文 §9 说明了这一点。`,
        r`**接触的位置只在每步开始时计算一次**：$J_c$ 和 $\phi$ 取自当前的 $q_n$，忽略了接触力方向随形状的变化 $\partial (J_c^\top \lambda_c)/\partial q$，由此带来与步长 $h$ 成正比的误差。步长太大或碰撞太快时，物体可能在接触面上抖动。`,
        r`**把滞后 ICF 的误差当成物理现象**：摩擦用的是每一步开始时的法向力，所以在碰撞瞬间，以及在粘住与滑动之间切换时，会有一步的延迟。`,
      ],
    },
    {
      quiz: {
        question: "为什么不能把整根弯曲的软杆直接交给 GJK-EPA 做碰撞检测？",
        answer: "GJK-EPA 只适用于**凸的物体**。软杆明显弯曲或扭转之后，整体形状是凹的。LCD 把它切成 $\\tilde{n}_p$ 个刚性的凸块，每一块都满足要求。",
      },
    },
    {
      quiz: {
        question: "为什么动力学积分点数 $n_p$ 与碰撞凸块数 $\\tilde{n}_p$ 要分开设置？",
        answer: "应变沿杆光滑变化，4 阶 Zanna–Magnus 积分往往用很少的点（例如 $n_p = 5$）就能算准惯量和刚度；弯曲的外形却可能需要更多的凸块（例如 $\\tilde{n}_p = 15$）才贴合。分开设置，既不浪费动力学的计算量，又能保证碰撞检测的精度。",
      },
    },
    {
      quiz: {
        question: "什么时候适合用 NCP-ADMM，什么时候适合用滞后 ICF？",
        answer: "需要严格不穿透，并且准确区分粘住与滑动时，用 **NCP-ADMM**。接触点很多且互相冗余，使 ADMM 收敛变慢，而且可以接受轻微的压入，也愿意调节 $(k,c)$ 来换取速度时，用**滞后 ICF**。",
      },
    },
    {
      heading: "想进一步阅读论文",
      paragraphs: [
        r`可以读 Mathew 等（2026）的 §4（图 3a，式 23–32）了解碰撞检测和两种求解器，读 §5（式 33–42，其中式 39 是绳索的条件）了解各种约束，再读 §8 的实验（第 18–19 页），看作者怎样分析 7–8 mm 偏差的来源。`,
      ],
    },
  ],
  references: [
    {
      id: 3,
      authors: "A. T. Mathew, A. Peringal, D. Caradonna, F. A. Izzati, V. Lebastard, F. Boyer, F. Renda",
      year: "2026",
      title: "Contact Mechanics of Highly Deformable and Dynamic Robots via Strain-Based Modeling",
      venue: "arXiv:2612.15202v1 [cs.RO]",
    },
  ],
};
