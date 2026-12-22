import type { Chapter } from "@/lib/types";

const r = String.raw;

export const gvsEnChapter5: Chapter = {
  slug: "chapter-5-tendon-and-fluidic-actuation",
  number: "5",
  title: "Pulling on Tendons",
  summary:
    "Flexible arms often bend because a thread inside them is pulled, much like a finger. This chapter computes the effect of a tendon, shows a choice of strain shapes that makes the statics almost trivial, and controls an arm with three pairs of cables.",
  published: "Dec 21, 2026",
  updated: "Dec 22, 2026",
  futureRef: r`Two results return later. The rule $T = L_a^+ \tau_a + Hz \ge 0$ (Boyer 2021, Eq. 67) shares tension between opposite cables so that none has to push; robots that move a platform with many cables use the same idea. Chapter 6 treats a cable that may go slack (Mathew 2026, Eq. 39).`,
  introLiterature: {
    summary:
      "These sections cover the forces of tendons and of fluid pressure, matched strain shapes, the control of an arm with opposite pairs of cables, and tendons guided by separate disks.",
    papers: [
      {
        id: 1,
        authors: "F. Renda et al.",
        year: "2020",
        title: "A Geometric Variable-Strain Approach for Static Modeling of Soft Manipulators",
        venue: "IEEE RA-L 5(3), pp. 4008–4012",
        note: "§II-D (Eqs. 10–11), §III-C–D (Eqs. 17–21), and §IV (Tables I–III, Figs. 2–3).",
      },
      {
        id: 2,
        authors: "F. Boyer et al.",
        year: "2021",
        title: "Dynamics of Continuum and Soft Robots: A Strain Parameterization Based Approach",
        venue: "IEEE T-RO 37(3), pp. 850, 852, 857–860",
        note: "§III (Eqs. 13–17), §V (Eqs. 28–29), §VIII-A4 (Table I, Fig. 3), and §VIII-B3 (Test 7, Eqs. 63–68).",
      },
      {
        id: 3,
        authors: "A. T. Mathew et al.",
        year: "2026",
        title: "Contact Mechanics of Highly Deformable and Dynamic Robots via Strain-Based Modeling",
        venue: "arXiv:2612.15202v1",
        note: "§3.2 (Eq. 18), §5.3 (Eqs. 38–39), and Appendix A.2 (Eq. A6, p. 20).",
      },
    ],
  },
  sections: [
    {
      paragraphs: [
        r`Bend a finger and feel the inside of your wrist: something moves there. The muscles that close the hand sit in the forearm and pull on tendons that run along the fingers. Many flexible robots copy this arrangement. A thread runs through the arm, away from its centre, and a motor at the base pulls on it.`,
        r`The effect of a pull can be found from one principle, called **virtual work**. If a small change of shape makes the tendon shorter, the tension helps that change, and the more so the more the length changes. For any robot with cables this reads $\tau = -J_l^\top T = -(\partial l / \partial q)^\top T$: the effort is the tension times the rate at which the length shrinks. In a flexible arm, the path of the tendon bends together with the arm, so this rate depends on the strain.`,
      ],
    },
    {
      heading: "1. What a tendon does to the arm",
      paragraphs: [
        r`Let tendon $a$ pass through each cross-section at the offset $d_a(X) = [0, d_{a,y}(X), d_{a,z}(X)]^\top$ from the centre. In space it follows the curve $\varphi_a(X) = r(X) + R(X)d_a(X)$. Its direction, seen from the cross-section, is $\Gamma_{c,a} = p + k \times d_a + d_a'$: the direction of the rod, changed by bending and by the slope of the tendon path itself [1](#ref-1), [2](#ref-2). We neglect friction.`,
        r`The first equation gives the unit vector $t_a$ along the tendon, and the moment and force $B_\tau$ that a unit pull exerts on the section. The moment is the offset times the force, as with any lever.`,
        r`The second equation is the balance at rest. The elastic effort $Kq$ equals the effort of the tendons, where $B(q)$ adds up the action of the tendon along the whole rod. The third equation says the same through the length $l(q)$ of the tendon, with tensions $T$ that cannot be negative.`,
      ],
      equations: [
        r`t_a(\xi, X) = \frac{p + \tilde{k}d_a + d_a'}{\|p + \tilde{k}d_a + d_a'\|}, \qquad B_\tau(\xi, X) = \begin{pmatrix} \tilde{d}_a t_a \\ t_a \end{pmatrix}`,
        r`K q = B(q)\,\tau, \qquad B(q) = \int_0^L \Phi_\xi(X)^\top B_\tau(\xi(X,q), X)\,dX`,
        r`L(q)^\top = -\frac{\partial l(q)}{\partial q}, \qquad Q_{ad} = L(q)\,T \quad (T \ge 0)`,
      ],
      equationProvenances: [
        {
          kind: "paper",
          paper: "Renda et al. 2020",
          section: "§II-D",
          eq: "Eq. (11)",
          page: "p. 4009",
          originalNotation: r`The paper uses $\tau < 0$ for the pull of a tendon and $\tau > 0$ for fluid pressure, and writes $\mathcal{F}_a = B_\tau \tau$.`,
        },
        {
          kind: "paper",
          paper: "Renda et al. 2020",
          section: "§III-C",
          eq: "Eq. (18)",
          page: "p. 4009",
        },
        {
          kind: "paper",
          paper: "Boyer et al. 2021",
          section: "§III & §V",
          eq: "Eqs. (14)–(17),(29)",
          page: "pp. 850, 852",
          originalNotation: r`The paper uses $T_i \ge 0$ and defines $Q_{ad} = -\int_0^1 \Phi^T \Lambda_{ad}\,dX = L(q)T$, so that $L(q) = -B_{\mathrm{Renda}}(q)$.`,
        },
      ],
    },
    {
      paragraphs: [
        r`Signs are easy to confuse here, so it helps to test them on a simple case. Pull with $T > 0$ on a tendon that runs parallel to the axis at the offset $+d_y$. That side of the rod gets shorter ($\delta l < 0$), and the rod bends towards it, which is a positive rotation about $+e_3$ ($Q_{ad} = +T d_y > 0$). We also checked $L(q)^\top = -\partial l/\partial q$ numerically, by changing $q$ a little and measuring the length; the difference was below $10^{-7}$.`,
      ],
    },
    {
      heading: "2. Strain shapes that match the tendon",
      paragraphs: [
        r`Without external loads, the balance at rest is $K q = B(q)\tau$. So far we have chosen the strain shapes first and adapted the weights afterwards. Renda 2020 turns this around: it uses the deformation that the actuators themselves would cause as the strain shapes [1](#ref-1).`,
        r`The first line below shows what follows. The shapes $B_q$ are the action of the tendon, $B_\tau$, divided by the stiffness $\Sigma$. The stiffness matrix $K$ then equals the actuation matrix $B(q)$, the two cancel, and the balance becomes $q = \tau$: the weights of the shapes are the tensions themselves. The paper calls this a trivialized basis; in this chapter we say **matched basis**.`,
        r`The second line gives the strain at one point $X$. The strain appears on both sides, because the direction of the tendon depends on it. The equation is solved by repetition: insert a guess on the right, take the result as the next guess, and continue until it stops changing.`,
      ],
      equations: [
        r`B_q(q, X) = \Sigma(X)^{-1} B_\tau(q, X) \;\Longrightarrow\; K = \int_0^L B_\tau^\top \Sigma^{-1} B_\tau\,dX = B(q) \;\Longrightarrow\; q = \tau`,
        r`\xi(X) = \Sigma(X)^{-1} B_\tau(\xi(X), X)\,\tau + \xi^*(X)`,
      ],
      equationProvenances: [
        {
          kind: "paper",
          paper: "Renda et al. 2020",
          section: "§III-D",
          eq: "Eqs. (19)–(20)",
          page: "p. 4010",
        },
        {
          kind: "paper",
          paper: "Renda et al. 2020",
          section: "§III-D",
          eq: "Eq. (21)",
          page: "p. 4010",
          originalNotation: r`Valid without external loads. Once gravity or contact acts on the arm, $q = \tau$ no longer holds.`,
        },
      ],
    },
    {
      paragraphs: [
        r`What was a differential equation with conditions at both ends has become a small calculation at each point, independent of all the others. No search for the right starting values is needed, and there are only as many unknowns as actuators ($n = n_a$).`,
        r`There is a price: the shapes now depend on $q$, and so does $K = B(q)$. The stiffness matrix is constant only when the strain shapes are fixed in advance, as in Chapters 3 and 4.`,
        r`We tested the method on a tendon that runs at a slant (case A2 of the paper) and on an arm that gets thinner towards the tip. The second test is a simplified version of case C1: we use the conical arm of the paper with a single tendon, pulled with 7.5 N, where the paper uses several straight actuators. In our calculations the repetition converged in 4 to 6 repetitions, to an error below a thousandth of a millimetre. On the conical arm it was 0.000013 mm at the tip, against 95.3 mm for a constant basis with 2 numbers. The first two tabs of Fig 5.1 show both cases.`,
      ],
    },
    {
      heading: "3. Controlling an arm with pairs of cables",
      paragraphs: [
        r`Boyer 2021 (Test 7, pp. 858–860) considers an arm that moves in a plane and has three segments. Each segment has two cables on opposite sides, like the muscles that bend and stretch your elbow. The strain is described by Legendre polynomials, here without normalization, so that the first one is $P_0 \equiv 1$.`,
        r`Cables parallel to the axis bend a segment evenly. They therefore act directly on only 3 weights, the constant curvatures $q_a \in \mathbb{R}^3$. The other 6 weights, $q_p \in \mathbb{R}^6$, describe uneven bending that no cable drives. These **parasitic modes** still move, because they are coupled to the others through the mass matrix [2](#ref-2). The first equation says exactly this: the cable effort $L_a T$ appears in the upper row, and a zero in the lower one.`,
        r`The second equation chooses the tensions. **Computed-torque control** first uses the model to find the effort $\tau_a$ that would produce the desired motion. The formula then converts $\tau_a$ into cable tensions. The first term is the smallest set of tensions that gives this effort, and it may contain negative values. The second term adds the same tension to both cables of a pair, which leaves the effort unchanged.`,
      ],
      equations: [
        r`\begin{pmatrix} L_a T \\ 0 \end{pmatrix} = \begin{pmatrix} M_{aa} & M_{ap} \\ M_{ap}^\top & M_{pp} \end{pmatrix} \begin{pmatrix} \ddot{q}_a \\ \ddot{q}_p \end{pmatrix} + \begin{pmatrix} Q_a \\ Q_p \end{pmatrix}`,
        r`T = L_a^+ \tau_a + H z \ge 0, \qquad H = \mathrm{span}\!\big\{e_{12}, e_{34}, e_{56}\big\}`,
      ],
      equationProvenances: [
        {
          kind: "paper",
          paper: "Boyer et al. 2021",
          section: "§VIII-B3",
          eq: "Eq. (63)",
          page: "p. 859",
        },
        {
          kind: "paper",
          paper: "Boyer et al. 2021",
          section: "§VIII-B3",
          eq: "Eq. (67)",
          page: "p. 859",
          originalNotation: r`The paper writes the three columns of $H$ as $(1,1,0,0,0,0)$, $(0,0,1,1,0,0)$ and $(0,0,0,0,1,1)$: equal tension in both cables of a pair does not change the effort $\tau_a$.`,
        },
      ],
    },
    {
      paragraphs: [
        r`The second term is what makes the scheme possible. A cable cannot push, so a negative tension has no meaning. Whenever the first term asks for one, adding enough equal tension to that pair raises both values to zero or more. Cable-driven parallel robots, which hold a platform with more cables than strictly necessary, solve the same problem with the same formula.`,
        r`**Tendons guided by disks.** Many real arms do not lead the tendon through a continuous channel. They have a row of disks with holes, and the tendon runs straight from one disk to the next. The arm tested in Mathew 2026 (§8) is of this kind, known as a tendon-driven continuum robot (TDCR). Its tendon length is the sum of the straight pieces, $l_a(q) = \sum_k \|r_{k+1}(q) - r_k(q)\|$ (Appendix A.2, Eq. A6, p. 20), and the effort follows from how this length changes with $q$.`,
        r`**A tendon that winds around the arm.** Table I of Boyer 2021 also contains a spiral. The equation below gives its offset: it turns once around the axis between base and tip. The distance $R_b/2$ from the axis is our reading, as the list of common mistakes explains.`,
      ],
      equations: [
        r`D_{\mathrm{spiral}}(X) = \begin{pmatrix} 0 \\ \frac{R_b}{2}\sin(2\pi X/L) \\ \frac{R_b}{2}\cos(2\pi X/L) \end{pmatrix}`,
      ],
      provenance: {
        kind: "paper",
        paper: "Boyer et al. 2021",
        section: "§VIII-A4",
        eq: "Table I (Spiral)",
        page: "p. 857",
        originalNotation: r`The table prints $D_Y = \sin(2\pi X),\; D_Z = \cos(2\pi X)$ without a radius. We scale by $R_b/2$, which gives deflections of the size shown in Fig. 3(c) of the paper.`,
        unverified: true,
      },
    },
    {
      diagram: {
        id: "gvs-en-5-1",
        caption: "Fig 5.1 · Four experiments with tendons, computed beforehand. A slanted tendon bends a rod into an S; the matched basis needs one number where constant pieces with six are still 145 mm off. A tapered arm shows the same advantage. The third tab compares four tendon paths; for the tendon that stops halfway, 5 shapes are not enough. The last tab controls an arm of three segments with and without feedback.",
      },
    },
    {
      heading: "Where to find this in the papers",
      table: {
        rows: [
          ["Paper", "Section, equations, page", "Content"],
          ["Renda 2020 [1](#ref-1)", "§III-C–D Eqs. (17)–(21), §IV Tables I–III, Figs. 2–3, pp. 4009–4012", r`Actuation matrix $B(q)$, the matched basis $q=\tau$, and seven comparisons, including a conical arm with several straight actuators (C1)`],
          ["Boyer 2021 [2](#ref-2)", "§VIII-A4 Table I & Fig. 3, p. 857", "Five tendon paths; the one that stops halfway needs 10 shapes"],
          ["Boyer 2021 [2](#ref-2)", "§VIII-B3 Test 7, Eqs. (63)–(68), Figs. 8–9, pp. 858–860", "Separation into driven and undriven shapes, computed-torque control, and shared tension in opposite cables"],
          ["Mathew 2026 [3](#ref-3)", "App. A.2 Eq. (A6), p. 20; §5.3 Eq. (39), p. 11", "Tendons that run straight between disks, and cables that are either taut or slack"],
        ],
      },
    },
    {
      heading: "Common mistakes",
      list: [
        r`**Taking the spiral in Table I literally.** Boyer 2021 (p. 857) prints $D_Y = \sin(2\pi X), D_Z = \cos(2\pi X)$ without a radius. The rod itself has the radius $R_b = 0.005\,\mathrm{m}$, so an offset of $1\,\mathrm{m}$ would lie $200\times$ outside it. We assume that a factor is missing and use $R_b/2$, because the result then has the size of the curves in Fig. 3(c). The authors have not confirmed this.`,
        r`**Smooth curves for a sudden change.** When a tendon stops at $X = L/2$, the strain jumps there. Smooth polynomials cannot follow a jump and oscillate around it; this is known as Gibbs ringing. With 5 Legendre shapes the result has not converged. One can use 10 shapes, or split the rod into two segments at $L/2$.`,
        r`**Mixing two sign conventions.** In Renda 2020 the pull of a tendon is negative ($\tau < 0$) and fluid pressure is positive. Mathew 2026 (§3.2) counts in the same way. In Boyer 2021 tensions are positive ($T \ge 0$), and the matrix $L$ has the opposite sign of $B$. Check the sign before you combine formulas from the two papers.`,
      ],
    },
    {
      quiz: {
        question: r`In our test with one tendon on a tapered arm, a constant strain basis with 2 numbers misses the tip by about 95 mm, while the matched basis $B_q = \Sigma(X)^{-1} B_\tau$ is almost exact. Why?`,
        answer: r`The bending stiffness $EI(X) \propto R(X)^4$ falls quickly as the arm gets thinner. Under the same bending moment $M_z$, the curvature $k_z(X) = M_z / EI(X)$ therefore grows towards the tip. A constant basis cannot represent a curvature that varies like $1/R(X)^4$. The matched basis contains the factor $\Sigma(X)^{-1}$ and has the right variation built in.`,
      },
    },
    {
      quiz: {
        question: r`In Test 7 the cables run parallel to the axis. Why do they act only on the constant Legendre shape and not at all on the higher ones?`,
        answer: r`The lever arm $d_y$ is the same everywhere ($d_y'=0$), so the action on shape $k$ is $\int_0^l P_k(X) \cdot d_y\,dX = d_y \int_0^l P_k(X) P_0(X)\,dX$. Legendre polynomials are orthogonal, which means that this integral is $0$ for every $k \ge 1$.`,
      },
    },
    {
      quiz: {
        question: r`A motor shortens a cable to the length $l_{\mathrm{cmd}}$. Then an obstacle pushes the arm towards the side of the cable. What happens to the length and the tension?`,
        answer: r`The cable goes slack. The path in the arm becomes shorter than the cable that is available, $l < l_{\mathrm{cmd}}$, and the tension drops to zero, $\lambda_{\mathrm{len}} = 0$. Chapter 6 writes this as one condition, $0 \le \lambda_{\mathrm{len}} \perp (l_{\mathrm{cmd}} - l) \ge 0$: at any moment, either the tension or the slack is zero.`,
      },
    },
    {
      heading: "Reading further",
      paragraphs: [
        r`The matched basis is in Renda 2020, §III-C–D (pp. 4009–4010, Eqs. 17–21), with results in Figs. 2–3. In Boyer 2021, §III (p. 850) derives the action of tendons, §VIII-A4 (p. 857) compares tendon paths, and §VIII-B3 (pp. 858–860, Eqs. 63–68) presents the controlled arm. If you have worked with cable-driven parallel robots, compare Eq. (67) with the usual formula for their tensions, $T = W^+ w + N z \ge 0$.`,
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
