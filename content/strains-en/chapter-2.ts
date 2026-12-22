import type { Chapter } from "@/lib/types";

const r = String.raw;

export const gvsEnChapter2: Chapter = {
  slug: "chapter-2-cosserat-statics-and-kirchhoff-cables",
  number: "2",
  title: "Forces Inside a Rod at Rest",
  summary:
    "A loaded rod holds its shape because every slice of it is in balance. This chapter writes down that balance, relates forces to deformation, and shows how a rod turns into a cable when it stops resisting bending.",
  published: "Dec 21, 2026",
  updated: "Dec 22, 2026",
  futureRef:
    "The reference solutions of this chapter are computed by the shooting method, which integrates the balance equation along the rod and does not use strain shapes. Whenever Chapter 3 or Chapter 5 asks how accurate a simplified description is, it is compared with such a solution.",
  introLiterature: {
    summary:
      "These sections treat the balance of a slice, the elastic law, the step from a rod that can shear to one that cannot, and two classical test cases.",
    papers: [
      {
        id: 1,
        authors: "F. Renda et al.",
        year: "2020",
        title: "A Geometric Variable-Strain Approach for Static Modeling of Soft Manipulators",
        venue: "IEEE RA-L 5(3), pp. 4008–4009",
        note: "§II-C–E (Eqs. 7–9, 12–13): balance of a slice and the equation used for shooting.",
      },
      {
        id: 2,
        authors: "F. Boyer, V. Lebastard, F. Candelier, F. Renda",
        year: "2021",
        title: "Dynamics of Continuum and Soft Robots: A Strain Parameterization Based Approach",
        venue: "IEEE T-RO 37(3), pp. 849–850, 854–855",
        note: "§II Remarks 1–2 (Eqs. 3–5, 8–12) and §VIII-A1–A2 (Tests 1 and 2, Fig. 1).",
      },
    ],
  },
  sections: [
    {
      paragraphs: [
        r`Hold a fishing rod with a fish on the line. The rod bends until it stops moving, and then every part of it is at rest. Suppose you could cut the rod at one point. To keep the lower half in place, you would have to push, pull and turn at the cut exactly as the upper half did before.`,
        r`This effort at the cut is the subject of the chapter. It consists of a moment and a force, six numbers in all, and is called the **internal wrench** $\Lambda(X)$. Once we know how it changes along the rod, and how the rod deforms in response, we can compute the shape under any load.`,
      ],
    },
    {
      heading: "What you will learn",
      paragraphs: [
        r`The chapter answers three questions. How does the internal wrench change from one cross-section to the next? How do we simplify the model for a thin rod that hardly stretches or shears, and what happens to the forces we no longer compute from the deformation? And what is left when the rod loses its resistance to bending? The answer to the last one is a cable, the element that holds the platform of a cable-driven parallel robot (a machine that moves a platform with several cables wound on motors).`,
      ],
    },
    {
      heading: "1. The balance of one slice",
      paragraphs: [
        r`Look at a thin slice of the rod between $X$ and $X+\Delta X$. The part beyond it acts on one face with the wrench $\Lambda(X+\Delta X)$. The part before it acts on the other face with $-\Lambda(X)$. The slice may also carry a load spread along its length, such as its weight, written $\bar{\mathcal{F}}(X)\Delta X$. At rest, these three must cancel.`,
        r`The two faces have slightly different orientations, so one wrench has to be converted to the frame of the other before they are added. Dividing by $\Delta X$ and letting it shrink gives the first equation below [1](#ref-1), [2](#ref-2). In words: the internal wrench changes along the rod because of the load on the slice and because the frame turns.`,
        r`The second line states what happens at the two ends. At each end, either the wrench is known, because we know what acts there, or the pose is known, because the end is held.`,
      ],
      equations: [
        r`\Lambda' - \mathrm{ad}_\xi^\top \Lambda + \bar{\mathcal{F}} = 0 \;\Longleftrightarrow\; \Lambda' + \mathrm{ad}_\xi^* \Lambda + \bar{\mathcal{F}} = 0`,
        r`\Lambda(0) = -\mathcal{F}_0 \text{ (or } g(0) = g_0\text{)}, \qquad \Lambda(L) = \mathcal{F}_L \text{ (or } g(L) = g_L\text{)}`,
      ],
      equationProvenances: [
        {
          kind: "paper",
          paper: "Boyer et al. 2021",
          section: "§II",
          eq: "Eq. (4)",
          page: "p. 849",
          originalNotation: r`Case without motion ($\dot{\Sigma}=0, \eta=0$). Renda et al. 2020, Eq. (8) (p. 4008), write $(\mathcal{F}_i - \mathcal{F}_a)' + \mathrm{ad}_\xi^*(\mathcal{F}_i - \mathcal{F}_a) = 0$, where $\Lambda = \mathcal{F}_i - \mathcal{F}_a$ is the elastic wrench minus the wrench of the actuators.`,
        },
        {
          kind: "paper",
          paper: "Boyer et al. 2021",
          section: "§II",
          eq: "Eq. (5)",
          page: "p. 849",
        },
      ],
      expandables: [
        {
          kind: "math",
          title: "The same balance in the fixed frame",
          subtitle: "This is the form found in older books on beams (Boyer 2021, Remark 1, Eq. 8)",
          paragraphs: [
            r`Split $\Lambda$ into a moment $M$ and a force $N$. Because $\mathrm{ad}_\xi^\top = \begin{pmatrix} -\tilde{k} & -\tilde{p} \\ 0 & -\tilde{k} \end{pmatrix}$, the balance reads $M' + k \times M + p \times N + \bar{M} = 0$ and $N' + k \times N + \bar{N} = 0$.`,
            r`Now turn all vectors into the fixed frame: $c = RM$, $n = RN$, $r' = Rp$. With $(Rn)' = R(N' + k \times N)$, the terms with $k$ disappear. The line below says that the force changes only through the load $\bar{n}$, and that the moment changes through the load $\bar{c}$ and through the lever arm of the force, $r' \times n$.`,
          ],
          equations: [
            r`n' + \bar{n} = 0, \qquad c' + r' \times n + \bar{c} = 0`,
          ],
          provenance: {
            kind: "paper",
            paper: "Boyer et al. 2021",
            section: "§II Remark 1",
            eq: "Eq. (8)",
            page: "p. 849",
            originalNotation: r`Without motion. The full equation also contains $\rho A \dot{v}$ and $\rho I \dot{\omega} + \omega \times \rho I \omega$.`,
          },
        },
      ],
    },
    {
      heading: "2. From deformation to force",
      paragraphs: [
        r`A spring pulls back in proportion to its extension. We assume the same for each slice: the internal wrench is proportional to the difference between the strain $\xi$ and the strain at rest $\xi^*$. This is accurate as long as each slice deforms only a little. The rod as a whole may still bend through very large angles, because many small deformations add up [1](#ref-1), [2](#ref-2).`,
        r`The first equation states this law. The matrix $\Sigma$ lists the stiffness of a section against twisting, bending about two axes, stretching and shearing. $E$ and $G$ measure how stiff the material is, $A$ is the area of the section, and the $J$ values describe how the material is spread around the axis.`,
        r`The second line separates the strains into two groups. The strains $\xi_a$ are allowed to change. The strains $\xi_c$ are held fixed. The matrices $B$ and $\bar{B}$, made of zeros and ones, pick out one group or the other, and only the first group obeys the elastic law, with its own stiffness $\mathcal{H}_a$.`,
      ],
      equations: [
        r`\mathcal{F}_i(X) = \Sigma(X)\,\big(\xi(X) - \xi^*(X)\big), \qquad \Sigma = \mathrm{diag}(GJ_x, EJ_y, EJ_z, EA, GA, GA)`,
        r`\xi = B\xi_a + \bar{B}\xi_c, \qquad \Lambda = B\Lambda_a + \bar{B}\Lambda_c, \qquad \Lambda_a = B^\top\Lambda = \mathcal{H}_a(\xi_a - \xi_{ao})`,
      ],
      equationProvenances: [
        {
          kind: "paper",
          paper: "Boyer et al. 2021",
          section: "§II",
          eq: "Eq. (3)",
          page: "p. 849",
          originalNotation: r`The paper writes $\Lambda = \mathcal{H}(\xi - \xi_o)$ with $\mathcal{H} = \mathrm{diag}(GJ_1, EJ_2, EJ_3, EA, GA, GA)$.`,
        },
        {
          kind: "paper",
          paper: "Boyer et al. 2021",
          section: "§II Remark 2",
          eq: "Eqs. (9),(11)–(12)",
          page: "pp. 849–850",
        },
      ],
    },
    {
      paragraphs: [
        r`The usual choice for a thin rod is to allow twist and bending, $\xi_a = [k_1, k_2, k_3]^\top$, and to forbid stretching and shearing, $\xi_c = [1, 0, 0]^\top$. This is called a **Kirchhoff rod**. A rod that can also stretch and shear is called a Reissner or Cosserat rod.`,
        r`Forbidding a deformation does not remove the force that goes with it. A steel ruler does not noticeably stretch when you pull it, yet it carries the pull. This force $\Lambda_c$ can no longer be computed from the strain. It takes whatever value keeps the constraint satisfied, and it does no work, because nothing moves in its direction. In mechanics such a force is called a **Lagrange multiplier** [2](#ref-2).`,
      ],
    },
    {
      heading: "From a rod to a cable",
      paragraphs: [
        r`Now make the rod softer and softer in bending and twist, so that $EJ$ and $GJ$ go to zero. It can no longer carry a moment, so $c(X) = 0$ everywhere. If no moment is spread along its length either, the balance $c' + r' \times n = 0$ leaves only $r'(X) \times n(X) = 0$. The force $n$ must therefore point along the rod at every point.`,
        r`This is the usual assumption about an ideal cable: it carries a pull along its own direction and nothing else. The line below writes the argument in symbols, with $T(X)$ for the tension. Together with the force balance $n' + \rho A g = 0$, where $\rho A g$ is the weight per metre, it gives the sagging curve of a hanging cable.`,
      ],
      equations: [
        r`EI \to 0 \;\Longrightarrow\; c \equiv 0 \;\Longrightarrow\; r'(X) \times n(X) = 0 \;\Longrightarrow\; n(X) = T(X)\,\frac{r'(X)}{\|r'(X)\|}`,
      ],
      provenance: {
        kind: "intuition",
        note: r`Obtained by letting $EJ$ and $GJ$ go to zero in Eq. (8) of Boyer et al. 2021.`,
      },
    },
    {
      heading: "3. Two tests with known answers",
      paragraphs: [
        r`**A torque at the tip** (Boyer 2021, Test 1, p. 855). Clamp one end of the rod and apply a pure torque $C$ to the other, with no force. The bending moment is then the same at every point, so the curvature is the same too, and the rod curls into an exact circle of radius $R = EI/C$. Here $EI$ is the resistance of the rod to bending.`,
        r`The first equation below shows how strain coordinates handle this case. They use a set of polynomials (Legendre polynomials, see Chapter 3) for which the stiffness matrix is simply $K_{\epsilon\epsilon} = \mathrm{diag}(EI)$. The answer $q$ then has a single nonzero weight, the one that belongs to constant curvature. The integral $\int \Phi^\top dX = (1,0,\dots,0)$ in this equation holds on the scaled length $[0,1]$ used in the paper; the rod of this test is 1 m long, so both lengths agree.`,
        r`**A force that turns with the tip** (Boyer 2021, Test 2, p. 855). The force $F_1 = (0,0,0,0,F,0)^\top$ always stays perpendicular to the last cross-section, like the thrust of a small rocket fixed to the tip. It is called a **follower force**. The load depends on the shape and the shape depends on the load, so there is no simple formula and the shape has to be computed.`,
        r`We solved this case in two independent ways: by shooting, and with a strain model of 5 Legendre shapes. The second equation gives the bending stiffness that we used. It rests on our reading of the radius printed in the paper, which the list of common mistakes below explains.`,
      ],
      equations: [
        r`Q_c(t) = -\int_0^L \Phi^\top dX\, C(t) = -C(t)\,(1,0,\dots,0)^\top \;\Longrightarrow\; q = \frac{C}{EI}(1,0,\dots,0)^\top`,
        r`EI_{\text{Test 2}} = E \cdot \frac{\pi}{4} R_b^4 = 3.329 \times 10^7\;\mathrm{N\cdot m^2} \quad (\text{inferred } R_b = 0.57\;\mathrm{m})`,
      ],
      equationProvenances: [
        {
          kind: "paper",
          paper: "Boyer et al. 2021",
          section: "§VIII-A1",
          eq: "Eqs. (50)–(51)",
          page: "p. 855",
          originalNotation: r`Written in the paper on the scaled length $X \in [0,1]$, with orthonormal Legendre polynomials.`,
        },
        {
          kind: "paper",
          paper: "Boyer et al. 2021",
          section: "§VIII-A2 Test 2",
          eq: "Fig. 1 (right)",
          page: "p. 855",
          originalNotation: r`The text prints "diameter $2R_b = 0.57$ m". The curves in Fig. 1 (right) agree with a radius $R_b = 0.57\,\mathrm{m}$, so we read the printed value as a radius.`,
          unverified: true,
        },
      ],
    },
    {
      diagram: {
        id: "gvs-en-2-1",
        caption: "Fig 2.1 · Three ways to load a clamped rod. A torque at the tip winds it into a circle. A force that turns with the tip, up to 130 kN on a 100 m beam, folds it back on itself; the strain model with 5 shapes stays close to the reference. The third case compares a rod that can shear with one that cannot, for a shear stiffness (GA = 400 N) chosen low to make the difference visible. All shapes were computed beforehand.",
      },
    },
    {
      heading: "Where to find this in the papers",
      table: {
        rows: [
          ["Paper", "Section, equations, page", "Content"],
          ["Renda 2020 [1](#ref-1)", "§II-C–E, Eqs. (7)–(9),(12)–(13), pp. 4008–4009", r`From the balance of a slice to an explicit equation for shooting, $\xi' = (\Sigma - A)^{-1}(a-b-c)$`],
          ["Boyer 2021 [2](#ref-2)", "§II Eqs. (3)–(5),(8)–(12), pp. 849–850", r`Equations of the rod, their form in the fixed frame, and the matrices $B,\bar{B}$ for a Kirchhoff rod`],
          ["Boyer 2021 [2](#ref-2)", "§VIII-A1–A2, Eqs. (47)–(51), Fig. 1, pp. 854–855", r`Finding a rest shape by letting a damped rod settle, $D\dot{q}+Kq=-Q_c$; Test 1 (circle) and Test 2 (follower force)`],
        ],
      },
    },
    {
      heading: "Common mistakes",
      list: [
        r`**Radius or diameter in Test 2.** Boyer 2021 (p. 855) prints "diameter $2R_b = 0.57$ m", which gives $EI = 2.08\times 10^6\,\mathrm{N\cdot m^2}$. With this value the beam curls past $360^\circ$ already at $F=20\,\mathrm{kN}$, unlike the figure in the paper. We read 0.57 m as the radius, which makes the beam $16\times$ stiffer ($EI = 3.329\times 10^7\,\mathrm{N\cdot m^2}$).`,
        r`**Checking that reading.** With the radius of 0.57 m, both of our methods reproduce the tip positions in Fig. 1 (right): $(86.1,45.9)\,\mathrm{m}$ at $5\,\mathrm{kN}$, $(4.9,74.0)\,\mathrm{m}$ at $20\,\mathrm{kN}$, $(49.3,-2.0)\,\mathrm{m}$ at $90\,\mathrm{kN}$ and $(17.2,-50.4)\,\mathrm{m}$ at $130\,\mathrm{kN}$. The two methods differ from each other by at most $0.89\%$ of the length.`,
        r`**Treating a follower force as a fixed one.** In Test 2 the force belongs to the frame of the tip and turns with it. Replacing it by a force $F e_y$ with a fixed direction describes a different problem.`,
        r`**Forgetting shear for a thick rod.** For a small sideways load at the tip, a Kirchhoff rod gives the classical deflection of beam theory, $\delta = FL^3/(3EI)$. A Cosserat rod adds the shear deflection $FL/(GA)$. We confirmed both values numerically.`,
      ],
    },
    {
      quiz: {
        question: r`In a Kirchhoff rod that cannot stretch, $p_1 = 1$ everywhere, so the elastic law $EA(p_1-1)$ says nothing about the axial tension $N_1(X)$. How is the tension found?`,
        answer: r`It is part of the constraint force $\Lambda_c$, the Lagrange multiplier that keeps $\bar{B}^\top \xi = \xi_c$ (Eq. 11 of Boyer 2021). One obtains it from the balance equation, by integrating from the free tip back towards the base.`,
      },
    },
    {
      quiz: {
        question: "Why does a pure torque at the tip give an exact circle, even for very large bending, and why is one strain shape enough to describe it?",
        answer: r`With no force ($N = 0$) the balance is $M' + k \times M = 0$, which a constant moment $M_3 = C$ satisfies. The curvature $k_3(X) = C/(EI)$ is then the same everywhere. A constant curvature is a circle, and the first Legendre polynomial is exactly a constant.`,
      },
    },
    {
      quiz: {
        question: r`A slender rod is much longer than it is thick ($L \gg R_b$). How large is its shear deflection compared with its bending deflection?`,
        answer: r`The ratio is $\frac{FL/(GA)}{FL^3/(3EI)} = \frac{3EI}{GAL^2} \sim \frac{E}{G}\left(\frac{R_b}{L}\right)^2$. For $L/R_b = 100$, shear contributes about $10^{-4}$ of the deflection. This is why models of slender robots often leave it out.`,
      },
    },
    {
      heading: "Reading further",
      paragraphs: [
        r`Boyer 2021 gives the balance equations in §II, Remarks 1–2 (pp. 849–850, Eqs. 3–5, 8–12), and the two tests in §VIII-A1–A2 (pp. 854–855, Eqs. 47–51, Fig. 1). Renda 2020 writes the same equilibrium in its own notation in §II-C–E (pp. 4008–4009, Eqs. 7–9, 12–13). Comparing the two is a good way to become comfortable with the table of symbols in Chapter 0.`,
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
