import type { Chapter } from "@/lib/types";

const r = String.raw;

export const gvsChapter4: Chapter = {
  slug: "chapter-4-lagrangian-dynamics-and-continuous-rnea",
  number: "4",
  title: "让杆动起来：动力学与时间步进",
  summary:
    "把压弯的杆突然放开，它会怎样摆动？这一章写出运动方程，介绍怎样借用刚体机器人的成熟算法来计算它，以及为什么多考虑一点点拉伸，仿真就可能慢上许多倍。",
  published: "2026 年 12 月 21 日",
  updated: "2026 年 12 月 22 日",
  futureRef:
    "如果给模型加上拉伸或剪切之后，仿真突然慢了许多（在 Boyer 等人的 Test 5 中，计算时间从 4 小时 40 分增加到 32 小时 17 分），可以回到本章第 3 节，看 IMEX 方法和矩阵 $A = M + hD + h^2 K$。",
  introLiterature: {
    summary: "本章的动力学方程和沿杆积分的算法来自 Boyer 等（2021），虚拟关节递推和隐显时间步进来自 Mathew 等（2026）。",
    papers: [
      {
        id: 2,
        authors: "F. Boyer, V. Lebastard, F. Candelier, F. Renda",
        year: "2021",
        title: "Dynamics of Continuum and Soft Robots: A Strain Parameterization Based Approach",
        venue: "IEEE T-RO 37(3), pp. 851–854, 857–858, 861–862",
        note: "相关内容：§V–VII（式 26–46）、§VIII-B1–B2（Test 5 和 Test 6）、附录 B 和 C（表 III、图 10）。",
      },
      {
        id: 3,
        authors: "A. T. Mathew et al.",
        year: "2026",
        title: "Contact Mechanics of Highly Deformable and Dynamic Robots via Strain-Based Modeling",
        venue: "arXiv:2612.15202v1",
        note: "相关内容：§3.2–3.3（式 13–17、19，第 6–7 页）。",
      },
    ],
  },
  sections: [
    {
      paragraphs: [
        r`把尺子的一头按在桌沿，另一头压弯再松手，它会嗡嗡地来回振动。压弯时储存的弹性能变成动能，动能又变回弹性能。`,
        r`要预测这种运动，除了弹性力，还要考虑惯性：杆越重，动得越慢；形状不同，转动起来的难易也不同。刚体机器人的研究者几十年前就遇到过同样的问题，并找到了高效的算法。本章会看到，用应变系数描述杆之后，这些算法几乎可以照搬过来。`,
      ],
    },
    {
      heading: "这一章要弄清的事",
      list: [
        r`怎样写出杆的运动方程，包括根部可以自由运动的情形（例如游动的机器人），以及根部固定的手臂。`,
        r`怎样用逆向动力学算法一列一列地算出质量矩阵 $M(q)$，以及论文中的两种算法为什么给出一致的结果。`,
        r`怎样用能量和动量是否守恒，来检查仿真算得对不对。`,
        r`为什么通用的显式求解器遇到拉伸变形会变得很慢，**IMEX** 方法又怎样避开这个困难。`,
      ],
    },
    {
      heading: "1. 运动方程",
      paragraphs: [
        r`杆的状态由两部分决定：根部的位姿 $g_0(t) \in SE(3)$（$SE(3)$ 是所有位置加朝向的集合），以及 $n$ 个应变系数 $q(t) \in \mathbb{R}^n$（第 3 章）。根部可以自由运动时，叫作浮动基座，例如水中的机器鱼或太空中的梁。`,
        r`把第 2 章的平衡条件加上惯性项，得到下面第一式 [2](#ref-2)。上面一行是整根杆的受力平衡，下面一行是形状的平衡。等号右边依次是惯性力、重力等外力、与速度有关的力（科氏力和离心力），以及弹性力和阻尼力；左边的 $Q_{ad}$ 是驱动器施加的广义力。`,
        r`第二式是根部固定时的简化形式，适用于装在底座上的手臂。这里的 $Q_a$ 是作用在各个应变系数上的全部内部广义力，弹性力、阻尼力和驱动力都算在内。`,
      ],
      equations: [
        r`\begin{pmatrix} 0 \\ Q_{ad} \end{pmatrix} = \begin{pmatrix} \mathcal{M}_0 & M_{0\epsilon} \\ M_{\epsilon 0} & M_{\epsilon\epsilon} \end{pmatrix} \begin{pmatrix} \dot{\eta}_0 \\ \ddot{q} \end{pmatrix} + \begin{pmatrix} F_c(q, g_0) \\ Q_c(q, g_0) \end{pmatrix} + \begin{pmatrix} F_v(q, \dot{q}, \eta_0) \\ Q_v(q, \dot{q}, \eta_0) \end{pmatrix} + \begin{pmatrix} 0 \\ K_{\epsilon\epsilon} q + D_{\epsilon\epsilon} \dot{q} \end{pmatrix}`,
        r`Q_a = M_{\epsilon\epsilon}(q)\,\ddot{q} + Q_v(q, \dot{q}) + Q_c(q) \qquad (\text{根部固定：} g_0 = I_4, \;\eta_0 = \dot{\eta}_0 = 0)`,
      ],
      equationProvenances: [
        {
          kind: "paper",
          paper: "Boyer 等（2021）",
          section: "§V",
          eq: "式 (26)",
          page: "第 851 页",
          originalNotation: r`与根部的运动方程 $\dot{g}_0 = g_0 \hat{\eta}_0$ 配合使用。上面 6 行是在根部坐标系 $\mathcal{F}_0$ 中的力螺旋平衡，下面 $n$ 行是各应变系数对应的广义力平衡。`,
        },
        {
          kind: "paper",
          paper: "Boyer 等（2021）",
          section: "§VI，Remark 7",
          eq: "式 (39)",
          page: "第 853 页",
        },
      ],
    },
    {
      heading: "2. 借用刚体机器人的算法",
      paragraphs: [
        r`质量矩阵 $M(q)$ 要把许多层指数映射复合起来再积分，几乎不可能写成一个显式公式（Boyer 等的 Remark 6，第 852 页）。论文改用刚体机器人学中 Walker 与 Orin 在 1982 年提出的办法 [2](#ref-2)。`,
        r`先准备一个逆向动力学程序，记作 IDM（inverse dynamics model）：告诉它想要的位置、速度和加速度，它就算出需要多大的力。然后每次只让一个系数有单位加速度，其余为零；算出的力，就是 $M(q)$ 的一列。`,
        r`对于由连杆组成的机械臂，IDM 就是著名的递归 Newton–Euler 算法（RNEA）：先从根部到末端逐个连杆计算速度和加速度，再从末端到根部逐个传回力。杆没有一节一节的连杆，这两趟循环就变成沿 $X$ 的两个微分方程。`,
        r`下面第一式从根部积分到末端，得到位姿、速度和加速度。第二式从末端积分回根部，得到内力 $\Lambda$，再与基函数相乘并积分，得到广义力 $Q_a$。`,
      ],
      equations: [
        r`\frac{d}{dX}\begin{pmatrix} g \\ \eta \\ \dot{\eta} \end{pmatrix} = \begin{pmatrix} g\widehat{\xi} \\ -\mathrm{ad}_\xi \eta + B\dot{\xi}_a \\ -\mathrm{ad}_\xi \dot{\eta} - \mathrm{ad}_{B\dot{\xi}_a}\eta + B\ddot{\xi}_a \end{pmatrix} \qquad (X: 0 \to L)`,
        r`\Lambda' = \mathrm{ad}_\xi^\top \Lambda + \mathcal{M}\dot{\eta} - \mathrm{ad}_\eta^\top \mathcal{M}\eta - \bar{\mathcal{F}} \qquad (X: L \to 0), \qquad Q_a = -\int_0^L \Phi^\top B^\top \Lambda\,dX`,
      ],
      equationProvenances: [
        {
          kind: "paper",
          paper: "Boyer 等（2021）",
          section: "§VII-B",
          eq: "式 (42)",
          page: "第 854 页",
          originalNotation: r`实际计算时用单位四元数 $Q$ 代替旋转矩阵 $R$，见附录 B（第 861–862 页）。`,
        },
        {
          kind: "paper",
          paper: "Boyer 等（2021）",
          section: "§VII-B、C",
          eq: "式 (41)、(46)",
          page: "第 853–854 页",
          originalNotation: r`论文使用归一化坐标 $X \in [0,1]$。从末端向根部积分时（步长为 $-h$），应取 $dQ_a/dX = +\Phi^T B^T \Lambda$，这样才有 $Q_a(0) = -\int_0^L \Phi^T B^T \Lambda\,dX$。`,
        },
      ],
      expandables: [
        {
          kind: "math",
          title: "怎样一列一列地得到质量矩阵，以及两篇论文算法的对应",
          subtitle: "节点足够密时，两种算法给出相同的 $M(q)$",
          paragraphs: [
            r`第一步，速度和加速度都取零，调用 $\mathrm{IDM}(q, 0, 0, g_0, 0, 0)$，得到重力和其他外力 $(F_c, Q_c)$。第二步，只让加速度为零，$\mathrm{IDM}(q, \dot{q}, 0, g_0, \eta_0, 0) - (F_c, Q_c)$ 就是科氏力和离心力 $(F_v, Q_v)$。`,
            r`第三、四步，速度取零，依次让根部加速度 $\dot{\eta}_0 = \delta_i$ 或应变加速度 $\ddot{q} = \delta_\alpha$ 的一个分量为 1，减去 $(F_c, Q_c)$，每次得到 $M$ 的一列。下式写出的是应变加速度对应的那一列。`,
            r`Mathew 等（2026）（§3.2，式 13–17，第 6–7 页）把连续分布的惯量 $\overline{\mathcal{M}}$ 按积分权重集中到虚拟关节的节点上，$\mathcal{M}_{\alpha,1} = w_{\alpha+1}\overline{\mathcal{M}}(X_{\alpha+1})$，从而直接使用刚体的 RNEA，不必每次都沿杆求解微分方程。我们对同一根杆用两种方法计算，得到的 $M(q)$ 相差不到 $1.5\%$。`,
          ],
          equations: [
            r`\begin{pmatrix} M_{0\epsilon}^{(\alpha)} \\ M_{\epsilon\epsilon}^{(\alpha)} \end{pmatrix} = \mathrm{IDM}(q, 0, \delta_\alpha, g_0, 0, 0) - \begin{pmatrix} F_c \\ Q_c \end{pmatrix}`,
          ],
          provenance: {
            kind: "paper",
            paper: "Boyer 等（2021）",
            section: "§VI",
            eq: "式 (37)",
            page: "第 853 页",
          },
        },
      ],
    },
    {
      heading: "3. 为什么拉伸会拖慢仿真，IMEX 怎样解决",
      paragraphs: [
        r`Boyer 等人的 Test 5（第 857–858 页）有一组很能说明问题的数字。一根 $10\,\mathrm{m}$ 长的杆先被压弯，然后在重力下放开，用 MATLAB 的显式求解器 ODE45 仿真。只用 3 个弯曲模态（即 3 条描述弯曲的基函数），需要 4 小时 40 分钟；再加上 1 个拉伸模态，时间增加到 32 小时 17 分钟，而两次算出的运动几乎看不出差别（论文图 5）。`,
        r`原因在于两种变形的快慢相差太大。细长的杆容易弯，却极难拉长：拉伸刚度 $EA$ 比弯曲刚度 $EI/L^2$ 大几个数量级，因此会产生频率很高、幅度很小的振动。显式求解器只根据当前状态推算下一步，为了跟上这些振动，只能把时间步取得极小。`,
        r`GVS 中的刚度矩阵 $K$ 和阻尼矩阵 $D$ 都是常数，Mathew 等（2026）（§3.3，第 7 页）利用了这一点。他们采用**隐显结合**（Implicit–Explicit，IMEX）的时间步进：惯性力、科氏力和驱动力变化较慢，用当前时刻的值（显式）；弹性力和阻尼力变化快，用下一时刻的值（隐式）。`,
        r`下式中 $h$ 是时间步长。左边的矩阵 $A$ 把隐式部分合在一起；解一次线性方程，就得到新的速度 $\dot{q}^{\mathrm{f}}$。没有接触时，它就是下一时刻的速度 $\dot{q}_{n+1}$，再由此更新 $q$。上标 f 表示“尚未考虑接触”，第 6 章会用到。`,
      ],
      equations: [
        r`\underbrace{(M + hD + h^2 K)}_{A}\,\dot{q}^{\mathrm{f}} = M\dot{q}_n + h\,(Bu + F - K q_n), \qquad q_{n+1} = q_n + h\,\dot{q}_{n+1}`,
      ],
      provenance: {
        kind: "paper",
        paper: "Mathew 等（2026）",
        section: "§3.3",
        eq: "式 (19)",
        page: "第 7 页",
        originalNotation: r`论文把广义驱动力写作 $Bu$，把科氏力、重力等变化较慢的力合写成 $F(q, \dot{q})$。`,
      },
    },
    {
      diagram: {
        id: "gvs-4-1",
        caption: "图 4.1 · 两个动力学算例的回放，数据是预先算好的。第一个是压弯后放开的杆（Test 5），与 10 节刚体链对比，并显示初始时刻的质量矩阵 $M(q)$，以及动能、势能和总能量随时间的变化；第二个是在空中自由飞行的梁（Test 6），可以查看外力消失后总动量是否保持不变。",
      },
    },
    {
      heading: "论文中的出处",
      table: {
        rows: [
          ["论文", "章节、公式与页码", "主要数值结果"],
          ["Boyer 等（2021）[2](#ref-2)", "§VIII-B1，Test 5，图 4–5、10，表 III，第 857–858、862 页", "与几何精确有限元（GE-FEM）相比，误差 $e_1 = 4\\%$；3 个弯曲模态已收敛；再加 1 个拉伸模态，计算时间从 4 小时 40 分增加到 32 小时 17 分"],
          ["Boyer 等（2021）[2](#ref-2)", "§VIII-B2，Test 6，图 6–7，表 III，第 858、862 页", "三维飞行的梁，与 Simo 和 Vu-Quoc 的有限元结果相比，误差 $e_1 = 3.7\\%$；每种应变用 3 个模态即收敛"],
          ["Mathew 等（2026）[3](#ref-3)", "§3.2–3.3，式 (13)–(19)，第 6–7 页", "虚拟关节上的 RNEA，以及 IMEX 矩阵 $A = M + hD + h^2 K$"],
        ],
      },
    },
    {
      heading: "容易出错的地方",
      list: [
        r`**反向积分时的正负号**：Boyer 等（2021）附录 B（第 862 页）写的是 $\frac{dQ_a}{dX} = -\Phi^\top B^\top \Lambda$。如果从 $X=L$ 向 $X=0$ 积分（步长 $-h$），则 $Q_a(0) = Q_a(L) + \int_L^0 (-\Phi^\top B^\top \Lambda)\,dX = +\int_0^L \Phi^\top B^\top \Lambda\,dX$，与第 2 节的公式差一个负号。本书采用第 2 节的符号。写程序时可以检查算出的 $M(q)$ 是否对称正定：符号弄反，就不会是正定的。`,
        r`**以为 IMEX 会保持能量守恒**：$h^2 K$ 和 $hD$ 两项会带来**数值阻尼**，步长 $h$ 越大越明显。它适合需要稳定、快速的仿真和接触计算，但不适合检验无阻尼系统的长时间能量守恒；后者应使用高精度的 RK45 或 Radau 求解器。`,
        r`**低估基函数的效率**：如图 4.1 所示，只用 3 个 Legendre 弯曲模态就能重现 Test 5 的整体摆动；用刚体链来近似，往往需要 10 节以上才接近连续的曲线。不过，图中也列出，再加一个模态时，末端位置最多还会改变 2.87 m；如果关心末端的精确位置，就需要更多模态。`,
      ],
    },
    {
      quiz: {
        question: "一个根部自由的连续体机器人有 $n$ 个应变系数。用 Walker–Orin 方法计算它的动力学模型，每个时间步要调用多少次 IDM？",
        answer: "共 $1 + 1 + 6 + n = n + 8$ 次：1 次求重力和外力 $(F_c, Q_c)$，1 次求与速度有关的力 $(F_v, Q_v)$，6 次求根部加速度对应的列，$n$ 次求应变加速度对应的列。根部固定（$g_0 = I_4$）时不需要那 6 次，共 $n + 2$ 次。",
      },
    },
    {
      quiz: {
        question: "在 Test 6 中，自由飞行的梁在 $t > 5\\,\\mathrm{s}$ 后不再受外力。这时哪些量应当保持不变？",
        answer: "在惯性系中，总角动量 $\\sigma_{\\mathrm{tot}}$ 和总线动量 $p_{\\mathrm{tot}}$ 应当保持不变，因为没有外力和外力矩作用在梁上。如果在随梁转动的坐标系中看，动量的分量会不断改变，不能用来检查守恒。",
      },
    },
    {
      quiz: {
        question: "在 IMEX 方法中，为什么可以对刚度 $K$ 作隐式处理，而不必在每一步重新求导？",
        answer: "因为应变参数化使 $K$ 和 $D$ 成为**常数对称矩阵**，与形状 $q$ 无关。把 $K q_{n+1} = K q_n + h K \\dot{q}_{n+1}$ 代入方程并移到左边，只需作一次矩阵加法 $M + hD + h^2 K$。对线性的弹性振动来说，这样处理在任何步长下都是稳定的。",
      },
    },
    {
      heading: "想进一步阅读论文",
      list: [
        r`Boyer 等（2021）§VI–VII（第 852–854 页，式 32–46）和附录 B（第 861–862 页）：正向和反向积分的完整写法。`,
        r`Boyer 等（2021）§VIII-B1–B2（第 857–858 页，图 4–7）和表 III（第 862 页）：两个动力学算例和误差。`,
        r`Mathew 等（2026）§3.2–3.3（第 6–7 页，式 13–19）：可以与前一篇比较，看新的求解方法怎样省去沿杆求解微分方程的步骤。`,
      ],
    },
  ],
  references: [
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
