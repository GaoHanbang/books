import type { Chapter } from "@/lib/types";

const r = String.raw;

export const gvsChapter5: Chapter = {
  slug: "chapter-5-tendon-and-fluidic-actuation",
  number: "5",
  title: "用绳索和气压驱动软体手臂",
  summary:
    "拉一根穿过手臂的绳索，手臂就会弯曲。这一章计算绳索拉力和气压怎样变成形状，介绍一种让静力学公式变得特别简单的基函数，以及怎样用成对的绳索控制一条三段手臂。",
  published: "2026 年 12 月 21 日",
  updated: "2026 年 12 月 22 日",
  futureRef:
    "本章的两个公式在绳驱机器人中很常见：拮抗绳索的张力分配 $T = L_a^+ \\tau_a + Hz \\ge 0$，以及绳索只能受拉、会松弛的条件。第 6 章把后者写进接触问题，第 7 章讨论能否反过来由绳索推断外部接触。",
  introLiterature: {
    summary: "本章涉及三篇论文中关于肌腱与流体驱动、匹配的基函数、拮抗控制，以及穿过导向盘的绳索模型。",
    papers: [
      {
        id: 1,
        authors: "F. Renda et al.",
        year: "2020",
        title: "A Geometric Variable-Strain Approach for Static Modeling of Soft Manipulators",
        venue: "IEEE RA-L 5(3), pp. 4008–4012",
        note: "相关内容：§II-D（式 10–11）、§III-C–D（式 17–21）与 §IV（表 I–III，图 2–3）。",
      },
      {
        id: 2,
        authors: "F. Boyer et al.",
        year: "2021",
        title: "Dynamics of Continuum and Soft Robots: A Strain Parameterization Based Approach",
        venue: "IEEE T-RO 37(3), pp. 850, 852, 857–860",
        note: "相关内容：§III（式 13–17）、§V（式 28–29）、§VIII-A4（表 I，图 3）与 §VIII-B3（Test 7，式 63–68）。",
      },
      {
        id: 3,
        authors: "A. T. Mathew et al.",
        year: "2026",
        title: "Contact Mechanics of Highly Deformable and Dynamic Robots via Strain-Based Modeling",
        venue: "arXiv:2612.15202v1",
        note: "相关内容：§3.2（式 18）、§5.3（式 38–39）与附录 A.2（式 A6，第 20 页）。",
      },
    ],
  },
  sections: [
    {
      paragraphs: [
        r`弯一弯手指。让它弯曲的肌肉大多长在前臂，靠一根细长的肌腱穿过手指来拉动。许多软体手臂用的是同样的办法：电机放在底座，绳索穿过手臂；哪一侧的绳索收紧，手臂就向哪一侧弯。本章把这样的绳索也叫作**肌腱**。`,
        r`刚体机器人中也有用绳索驱动的，例如绳驱并联机器人（cable-driven parallel robot，CDPR），它用多根绳索牵引一个平台。那里绳索拉力 $T$ 产生的广义力是 $\tau = -J_l^\top T = -(\partial l / \partial q)^\top T$，其中 $l$ 是绳长。软体手臂遵循同一个原理，差别在于绳索穿在会变形的身体里，它的方向 $t(X)$ 随每一处的应变 $\xi(X)$ 改变。`,
      ],
    },
    {
      heading: "1. 从绳索的走线到驱动力",
      paragraphs: [
        r`设第 $a$ 根绳索与手臂之间没有摩擦，它在截面坐标系中的位置是 $d_a(X) = [0, d_{a,y}(X), d_{a,z}(X)]^\top$，这就是绳索的走线。绳索在空间中的曲线是 $\varphi_a(X) = r(X) + R(X)d_a(X)$。对 $X$ 求导，再换回截面坐标系，得到绳索的切向量 $\Gamma_{c,a} = p + k \times d_a + d_a'$，其中 $k$ 是弯曲和扭转，$p$ 是伸长和剪切。`,
        r`下面第一式把切向量化为单位长度 $t_a$，再写出单位拉力在截面上产生的力矩和力。$\tilde{d}_a$ 表示叉乘 $d_a\times$，所以上面一行是力臂乘以力。`,
        r`再用虚功原理，即“绳索做的功等于各应变系数上的广义力做的功”，沿杆积分，得到驱动矩阵 $B(q)$ 和第二式的静平衡：弹性力等于驱动力。第三式是等价的另一种写法：广义力由绳长 $l$ 对 $q$ 的导数决定 [1](#ref-1), [2](#ref-2)。`,
      ],
      equations: [
        r`t_a(\xi, X) = \frac{p + \tilde{k}d_a + d_a'}{\|p + \tilde{k}d_a + d_a'\|}, \qquad B_\tau(\xi, X) = \begin{pmatrix} \tilde{d}_a t_a \\ t_a \end{pmatrix}`,
        r`K q = B(q)\,\tau, \qquad B(q) = \int_0^L \Phi_\xi(X)^\top B_\tau(\xi(X,q), X)\,dX`,
        r`L(q)^\top = -\frac{\partial l(q)}{\partial q}, \qquad Q_{ad} = L(q)\,T \quad (T \ge 0)`,
      ],
      equationProvenances: [
        {
          kind: "paper",
          paper: "Renda 等（2020）",
          section: "§II-D",
          eq: "式 (11)",
          page: "第 4009 页",
          originalNotation: r`在这篇论文中，绳索受拉时 $\tau < 0$，流体加压时 $\tau > 0$，所以 $\mathcal{F}_a = B_\tau \tau$。`,
        },
        {
          kind: "paper",
          paper: "Renda 等（2020）",
          section: "§III-C",
          eq: "式 (18)",
          page: "第 4009 页",
        },
        {
          kind: "paper",
          paper: "Boyer 等（2021）",
          section: "§III 与 §V",
          eq: "式 (14)–(17)、(29)",
          page: "第 850、852 页",
          originalNotation: r`在这篇论文中 $T_i \ge 0$，并定义 $Q_{ad} = -\int_0^1 \Phi^T \Lambda_{ad}\,dX = L(q)T$，所以 $L(q)$ 与 Renda 等的 $B(q)$ 相差一个负号。`,
        },
      ],
    },
    {
      paragraphs: [
        r`正负号容易弄错，可以用一个简单的情形核对。设一根绳索平行于手臂，位于 $+y$ 一侧，偏离中心 $d_y$。拉紧它（$T > 0$），手臂应当向 $+y$ 一侧弯，也就是绕 $+e_3$ 作正向弯曲，这一侧的绳长随之缩短，$\delta l < 0$。公式给出的广义力 $Q_{ad} = +T d_y > 0$，与此一致。我们还用有限差分核对过 $L(q)^\top = -\partial l/\partial q$，误差在 $10^{-7}$ 量级。`,
      ],
    },
    {
      heading: "2. 选对基函数，方程简化为 q = τ",
      paragraphs: [
        r`没有外载荷时，静平衡是 $K q = B(q)\tau$。Renda 等人注意到，基函数可以自由选择，甚至可以随当前的应变变化。于是他们把基函数取为单位拉力所产生的应变，即刚度的逆乘以 $B_\tau$ [1](#ref-1)。`,
        r`代入之后，刚度矩阵 $K$ 恰好等于驱动矩阵 $B(q)$，两边相消，只剩下 $q = \tau$：系数就是拉力本身，见下面第一式。论文把这称为平凡化（trivialized）的形式。第二式是它的直接含义：每一处的应变，等于该处的驱动力除以该处的刚度，再加上没有变形时的应变。`,
      ],
      equations: [
        r`B_q(q, X) = \Sigma(X)^{-1} B_\tau(q, X) \;\Longrightarrow\; K = \int_0^L B_\tau^\top \Sigma^{-1} B_\tau\,dX = B(q) \;\Longrightarrow\; q = \tau`,
        r`\xi(X) = \Sigma(X)^{-1} B_\tau(\xi(X), X)\,\tau + \xi^*(X)`,
      ],
      equationProvenances: [
        {
          kind: "paper",
          paper: "Renda 等（2020）",
          section: "§III-D",
          eq: "式 (19)–(20)",
          page: "第 4010 页",
        },
        {
          kind: "paper",
          paper: "Renda 等（2020）",
          section: "§III-D",
          eq: "式 (21)",
          page: "第 4010 页",
          originalNotation: r`只适用于没有外载荷的情形。一旦有重力或接触力，$q = \tau$ 就不再成立。`,
        },
      ],
    },
    {
      paragraphs: [
        r`第二式的两边都含有 $\xi(X)$，但只涉及同一个位置 $X$，所以可以在每个积分点上单独迭代求解，不必像打靶法那样反复沿整根杆积分，也不必组装刚度矩阵。自由度的个数就等于驱动器的个数，$n = n_a$。`,
        r`在我们的计算中，无论是斜向走线的绳索（论文的算例 A2），还是越往末端越细的锥形手臂（尺寸取自算例 C1，只用一根绳索），迭代 4 到 6 次后，末端位置的误差都小于 1 微米。图 5.1 的前两个算例显示了这个结果。`,
      ],
    },
    {
      heading: "3. 用成对的绳索控制三段手臂",
      paragraphs: [
        r`绳索只能拉、不能推，所以要让手臂向两个方向都能弯，就得在两侧各放一根，像手臂上的屈肌和伸肌那样，称为拮抗（antagonistic）绳索。Boyer 等人的 Test 7（第 858–860 页）研究了一条平面内的三段手臂，每段由一对平行的绳索驱动 [2](#ref-2)。`,
        r`平行的绳索在每一段上产生处处相等的弯矩，因此只能直接改变每段的平均曲率。用 Legendre 多项式作基函数（第 0 个恒为 $1$），被直接驱动的是三个常曲率系数 $q_a \in \mathbb{R}^3$；其余的弯曲系数 $q_p \in \mathbb{R}^6$ 没有绳索直接控制，只会被带着振动，论文称之为**寄生模态**。`,
        r`下面第一式把运动方程按这两组系数分块，左边第二行的 $0$ 表示寄生模态没有驱动力；这里的 $Q_a$、$Q_p$ 包含其余各项力。第二式是张力分配：$\tau_a$ 是控制器要求的力矩，$L_a^+$ 是 $L_a$ 的伪逆，$H$ 的每一列对应一对拮抗绳索，$z$ 是可以自由选择的预紧量。`,
      ],
      equations: [
        r`\begin{pmatrix} L_a T \\ 0 \end{pmatrix} = \begin{pmatrix} M_{aa} & M_{ap} \\ M_{ap}^\top & M_{pp} \end{pmatrix} \begin{pmatrix} \ddot{q}_a \\ \ddot{q}_p \end{pmatrix} + \begin{pmatrix} Q_a \\ Q_p \end{pmatrix}`,
        r`T = L_a^+ \tau_a + H z \ge 0, \qquad H = \mathrm{span}\!\big\{e_{12}, e_{34}, e_{56}\big\}`,
      ],
      equationProvenances: [
        {
          kind: "paper",
          paper: "Boyer 等（2021）",
          section: "§VIII-B3",
          eq: "式 (63)",
          page: "第 859 页",
        },
        {
          kind: "paper",
          paper: "Boyer 等（2021）",
          section: "§VIII-B3",
          eq: "式 (67)",
          page: "第 859 页",
          originalNotation: r`论文中 $H$ 的三列是 $(1,1,0,0,0,0)$、$(0,0,1,1,0,0)$、$(0,0,0,0,1,1)$：给任意一对拮抗绳索加上相等的拉力，净力矩 $\tau_a$ 不变。`,
        },
      ],
    },
    {
      paragraphs: [
        r`第二式的用处在于保证所有绳索都绷紧。如果 $L_a^+ \tau_a$ 要求某根绳索的拉力为负，也就是要它去推，就给这一对绳索同时加上相等的拉力，直到两根都不小于零；手臂受到的净力矩不会改变。绳驱并联机器人用同样的公式分配多余的绳索张力。`,
      ],
    },
    {
      heading: "绳索怎样穿过手臂",
      paragraphs: [
        r`实际的手臂往往在骨架上装几个带孔的圆盘，称为导向盘，绳索在相邻两盘之间走直线，而不是处处贴着手臂。Mathew 等人 §8 的肌腱驱动连续体机器人（tendon-driven continuum robot，TDCR）就是这样。附录 A.2 的式 (A6)（第 20 页）把各段直线的长度加起来，$l_a(q) = \sum_k \|r_{k+1}(q) - r_k(q)\|$，再对 $q$ 求导，就得到这根绳索的驱动列 $B_a(q)$。`,
        r`绳索也可以绕着手臂盘旋。下式是螺旋走线：$X$ 从 $0$ 走到 $L$，绳索正好绕中心线一圈，离中心线的距离保持为 $R_b/2$，$R_b$ 是杆的半径。`,
      ],
      equations: [
        r`D_{\mathrm{spiral}}(X) = \begin{pmatrix} 0 \\ \frac{R_b}{2}\sin(2\pi X/L) \\ \frac{R_b}{2}\cos(2\pi X/L) \end{pmatrix}`,
      ],
      provenance: {
        kind: "paper",
        paper: "Boyer 等（2021）",
        section: "§VIII-A4",
        eq: "表 I（Spiral 行）",
        page: "第 857 页",
        originalNotation: r`论文表 I 的 Spiral 行写作 $D_Y = \sin(2\pi X),\; D_Z = \cos(2\pi X)$，似乎省略了表示半径的系数。本书取 $R_b/2$，因为这样算出的弯曲程度与论文图 3(c) 相当。`,
        unverified: true,
      },
    },
    {
      diagram: {
        id: "gvs-5-1",
        caption: "图 5.1 · 绳索驱动的四组算例，数据是预先算好的。前两组比较斜向绳索和锥形手臂在不同基函数下的误差；第三组是 Boyer 等人表 I 中的几种走线，其中只走半程的绳索需要 10 个基函数才收敛；第四组是三段手臂的有反馈的计算力矩控制与没有反馈的开环控制的比较。",
      },
    },
    {
      heading: "论文中的出处",
      table: {
        rows: [
          ["论文", "章节、公式与页码", "内容"],
          ["Renda 等（2020）[1](#ref-1)", "§III-C–D，式 (17)–(21)；§IV，表 I–III，图 2–3，第 4009–4012 页", "驱动矩阵 $B(q)$ 与 $q=\\tau$ 的形式；对锥形手臂，它比预先选定的常数基准确得多"],
          ["Boyer 等（2021）[2](#ref-2)", "§VIII-A4，表 I 与图 3，第 857 页", "单根绳索的 5 种走线；只走半程的平行绳索因为有突变，需要 10 个模态才收敛"],
          ["Boyer 等（2021）[2](#ref-2)", "§VIII-B3，Test 7，式 (63)–(68)，图 8–9，第 858–860 页", "用 Legendre 多项式分开被驱动的模态与寄生模态，计算力矩控制，拮抗绳索的预紧"],
          ["Mathew 等（2026）[3](#ref-3)", "附录 A.2，式 (A6)，第 20 页；§5.3，式 (39)，第 11 页", "绳索在导向盘之间走直线的模型，以及绳索绷紧或松弛的条件"],
        ],
      },
    },
    {
      heading: "容易出错的地方",
      list: [
        r`**螺旋走线的半径**：Boyer 等（2021）表 I（第 857 页）的 Spiral 行写作 $D_Y = \sin(2\pi X), D_Z = \cos(2\pi X)$，没有半径系数。杆的半径只有 $R_b = 0.005\,\mathrm{m}$，如果按字面理解为 $1\,\mathrm{m}$，绳索离中心线的距离就是杆半径的 200 倍。本书取 $R_b/2$，这是根据论文图 3(c) 作出的推断，未经原作者确认。`,
        r`**走线突然中断**：如果绳索只走到手臂中点（$X \in [0, L/2]$），弯矩在 $L/2$ 处突然跳变。光滑的多项式难以表示这种跳变，会在附近来回振荡，这叫吉布斯现象。5 个 Legendre 多项式还不够，需要 10 个，或者干脆在 $L/2$ 处把杆分成两段。`,
        r`**拉力的正负号**：Renda 等（2020）中，拉紧绳索是 $\tau < 0$，流体加压是 $\tau > 0$；Boyer 等（2021）中，拉紧绳索是 $T \ge 0$。把一篇论文的公式用到另一篇时，要先核对符号。`,
      ],
    },
    {
      quiz: {
        question: "对图 5.1 中的锥形手臂，为什么常数基函数误差很大，而 $B_q = \\Sigma(X)^{-1} B_\\tau$ 几乎没有误差？",
        answer: "手臂越往末端越细，弯曲刚度 $EI(X) \\propto R(X)^4$ 迅速减小。在同样的弯矩 $M_z$ 下，曲率 $k_z(X) = M_z / EI(X)$ 在细的一端大得多。常数基函数无法表示 $1/R(X)^4$ 这样的变化；而第二种基函数本身就包含 $\\Sigma(X)^{-1}$，变化已经写在里面了。",
      },
    },
    {
      quiz: {
        question: "在 Test 7 中绳索与手臂平行。为什么驱动矩阵 $L$ 只有常曲率那一行不为零，高次 Legendre 多项式对应的行全是零？",
        answer: "绳索平行时，$d_y$ 是常数，$d_y'=0$，力臂沿杆处处相同。对每个 $k \\ge 1$，都有 $\\int_0^l P_k(X) \\cdot d_y\\,dX = d_y \\int_0^l P_k(X) P_0(X)\\,dX = 0$，因为不同次数的 Legendre 多项式互相正交。",
      },
    },
    {
      quiz: {
        question: "一根绳索按指令收到长度 $l_{\\mathrm{cmd}}$，这时障碍物把手臂推向绳索所在的一侧。绳长和张力会怎样？",
        answer: "绳索会**松弛**：它在手臂中实际走过的长度 $l < l_{\\mathrm{cmd}}$，张力为零，$\\lambda_{\\mathrm{len}} = 0$。这正是第 6 章的互补条件 $0 \\le \\lambda_{\\mathrm{len}} \\perp (l_{\\mathrm{cmd}} - l) \\ge 0$：要么绷紧而有张力，要么松弛而没有张力，两者不会同时出现。",
      },
    },
    {
      heading: "想进一步阅读论文",
      list: [
        r`Renda 等（2020）§III-C–D（第 4009–4010 页，式 17–21）和图 2–3。`,
        r`Boyer 等（2021）§III（第 850 页）、§VIII-A4（第 857 页）和 §VIII-B3 的 Test 7（第 858–860 页，式 63–68）。`,
        r`如果你了解绳驱并联机器人，可以把式 (67) 与那里的张力分配公式 $T = W^+ w + N z \ge 0$ 对照，看看哪些相同、哪些不同。`,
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
