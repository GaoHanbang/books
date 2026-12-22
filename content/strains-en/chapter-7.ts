import type { Chapter } from "@/lib/types";

const r = String.raw;

export const gvsEnChapter7: Chapter = {
  slug: "chapter-7-limitations-and-open-problems",
  number: "7",
  title: "Limits and Open Questions",
  summary:
    "What the three papers say their models cannot do, with page numbers, followed by a clearly separated section of open questions: could a flexible arm feel a touch through its own cables?",
  published: "Dec 21, 2026",
  updated: "Dec 22, 2026",
  futureRef:
    "If you quote this chapter, please keep its two parts apart. Section 1 reports limitations stated by the authors of the papers. Section 2 contains open questions and ideas that have not been tested in experiments and must not be attributed to the papers.",
  introLiterature: {
    summary: "The final sections of the three papers, where the authors discuss errors, limits and future work.",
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
        r`Every map leaves something out. A road map does not show hills, and a walker who relies on it will be surprised. The same holds for models of robots: to use one well, you need to know what it ignores.`,
        r`This chapter keeps two lists strictly apart. The first contains what the authors themselves say their methods cannot do yet. The second contains open questions that go beyond the papers. Nothing in the second list has been proved or tested.`,
      ],
    },
    {
      heading: "1. Limits stated by the authors",
      paragraphs: [
        r`The table follows the order of the papers. A few terms from earlier chapters return in it: a DAE is a system of differential equations with algebraic constraints, $K$ and $M(q)$ are the stiffness and mass matrices, and ODE45 is a standard solver that needs very short steps for stiff problems.`,
      ],
      table: {
        rows: [
          ["Paper and place", "Limit stated by the authors", "What it means in practice"],
          ["Renda 2020 [1](#ref-1) §V, p. 4012", r`Covers a single segment at rest; the result $q=\tau$ leaves out external loads such as gravity and contact`, r`With external loads one has to return to $Kq = B(q)\tau + Q_{\mathrm{ext}}(q)$`],
          ["Renda 2020 [1](#ref-1) §IV–V", r`Fixed linear or trigonometric strain shapes struggle with nonlinear twisting patterns and with a stiffness $\Sigma(X)$ that varies along a tapered arm`, "Use the matched basis of Chapter 5 or more shapes"],
          ["Boyer 2021 [2](#ref-2) §IX-A, p. 860", "Constraints on absolute positions (contact, self-collision, closed loops) turn the simple equations back into a DAE", "One motivation for the common treatment of constraints in Mathew 2026"],
          ["Boyer 2021 [2](#ref-2) §IX-B, pp. 860–861", r`The explicit solver ODE45 becomes extremely slow with stretching (Test 5: 32 h 17 min); assembling the full matrix $M(q)$ is expensive`, "The authors propose an implicit predictor–corrector method with a linearized inverse dynamics (TIDM); the semi-implicit step of Mathew 2026 later eased the problem"],
          ["Boyer 2021 [2](#ref-2) §VIII-A4, p. 857", "Smooth polynomials converge slowly when a tendon ends abruptly (10 shapes needed)", "Split the rod into segments where the tendon path changes suddenly"],
          ["Mathew 2026 [3](#ref-3) §9, p. 19", r`The rigid collision slices do not squash (gaps in stretching, overlap in compression); the contact geometry lags by an error of order $h$`, r`The change of the contact force with the geometry, $\partial (J_c^\top \lambda_c)/\partial q$, is left out`],
          ["Mathew 2026 [3](#ref-3) §3.3, p. 7", "The semi-implicit step assumes that inertia, velocity effects and actuation are slow compared with stiffness and damping", r`Fast impacts or strongly nonlinear actuators still limit the time step $h$`],
          ["Mathew 2026 [3](#ref-3) §9, p. 19; Table 5, p. 23", r`NCP-ADMM slows down for flat bodies touching at many points (up to 485 iterations); lagged ICF needs tuned parameters $(k,c)$ and is late by order $h$ between sticking and sliding`, "The choice of solver remains a compromise between accuracy and speed"],
          ["Mathew 2026 [3](#ref-3) §8, pp. 18–19", "At the end of the experiment with a Franka arm and a tendon-driven continuum robot, the markers near the tip are 7–8 mm away from the measured ones", "Three likely sources are named, without ranking: friction in the disk holes, their clearance, and uneven stiffness caused by the disks. The model leaves them out"],
        ],
      },
    },
    {
      heading: "2. Open questions: feeling a touch through the cables",
      paragraphs: [
        r`**Everything in this section is speculation. None of it is a result of the three papers.**`,
        r`Suppose a robot works close to people. It should notice when it touches someone. The obvious solution is a force sensor at the tip, but sensors add weight, cost and wiring. Cable-driven robots already measure something else: the tension and the length of their cables, at the motors in the base. Could these measurements reveal a contact somewhere along the arm? Researchers call this **proprioception**, sensing through the body itself, and the study of safe touch between people and robots **physical human–robot interaction** (pHRI).`,
        r`Strain coordinates allow a first, rough estimate. A contact force $f_c$ at the point $X_c$ changes the shape by a small amount $\delta q$. The equation below balances the elastic effort against the contact and a change of tension $\delta\tau$. The formula on the right assumes that the tension is held constant, $\delta\tau = 0$. It then predicts how much the length of cable $a$ changes, $\delta l_a$. Tension counts as positive here, so $B^\top = -\partial l/\partial q$, like the matrix $L$ of Chapter 5. This leads to a precise question: are there contacts for which $\delta l_a$ is zero?`,
      ],
      equations: [
        r`K\,\delta q - B(q)\,\delta\tau = J_c(q, X_c)^\top f_c \;\Longrightarrow\; \delta l_a = -B_a(q)^\top K^{-1} J_c(q, X_c)^\top f_c`,
      ],
      provenance: {
        kind: "intuition",
        note: "A speculative, linearized estimate for slow motion. It is not from the papers and serves only to ask what the cables could observe.",
      },
      list: [
        r`**What can the cables see, and what not?** Take two opposite cables at a constant distance from the axis, as in Fig 7.1. In this estimate their lengths change with even bending $\delta q_0$ and with stretching $\delta q_2$. They do not change with S-shaped bending $\delta q_1$, because what one half of the arm adds to the length the other half removes. That part of the change of shape would be invisible from the base, while the even bending caused by the same contact could still be seen. In mathematical terms, the invisible part lies in the null space $\ker(B(q)^\top)$.`,
        r`**Could the tendon paths be designed for sensing?** Renda 2020 matches the strain shapes to the tendons to simplify the statics. One may ask the reverse question: would tendons that are deliberately asymmetric, slanted, or at a varying distance from the axis remove the blind spot and make it easier to find the contact point $X_c$?`,
        r`**How can friction be told apart from a touch?** In the experiment of Mathew 2026, friction between cables and disks is one of three likely sources named for the remaining error of 7–8 mm. An observer that relies only on tension would have to separate this friction, which also depends on the direction of motion, from a real contact. Otherwise the robot would report collisions that never happened.`,
      ],
    },
    {
      diagram: {
        id: "gvs-en-7-1",
        caption: "Fig 7.1 · A speculative sketch with made-up parameters, not a result of the three papers. Move the contact along a straight arm with two cables and turn the force. The left panel splits the change of shape into three parts; the right panel shows what the cable lengths would reveal. S-shaped bending leaves both lengths unchanged.",
      },
    },
    {
      heading: "Common mistakes",
      list: [
        r`**Using Fig 7.1 as a working sensor.** The sketch leaves out changes of stiffness with the shape, stretching of the cables, friction at the disks, and inertia. It only illustrates how some contacts could escape measurements taken at the base.`,
        r`**Confusing agreement between models with agreement with reality.** Table III of Boyer 2021 reports errors of $1.5\%\text{–}4\%$ against another calculation, a finite element model of an ideal beam. Section 8 of Mathew 2026 reports 7–8 mm against a real robot. Only the second number includes friction, hysteresis (a dependence on the history of the motion) and clearance.`,
      ],
    },
    {
      quiz: {
        question: "In the experiment of Mathew 2026 with a Franka arm and a continuum robot, which likely sources do the authors name for the remaining 7–8 mm near the tip?",
        answer: "Friction between the tendons and the holes in the disks, the clearance of these holes, and a nonuniform stiffness of the rod caused by the embedded disks (§8, p. 18). They do not say which one matters most.",
      },
    },
    {
      quiz: {
        question: r`Two opposite cables run parallel to the axis. Why do their lengths not reveal a small S-shaped bending $\delta q_1$?`,
        answer: r`In S-shaped bending, one half of the arm curves one way and the other half the other way. A cable at a constant distance from the axis becomes shorter in one half and longer by the same amount in the other. In terms of Chapter 5, the Legendre shapes of degree $\ge 1$ are orthogonal to the constant lever arm, so $\delta q_1 \in \ker(B_a^\top)$ and the first-order change of length is zero.`,
      },
    },
    {
      quiz: {
        question: "Which modelling choice stays the same in all three papers?",
        answer: r`The deformation is described by a few strain weights, $\xi = \Phi_\xi q + \xi^*$. If the strain shapes are fixed, the elastic stiffness $K$ stays constant (with the matched basis of Chapter 5 it does not), and the geometry of large bending is handled by exponentials and the Magnus formula (Chapter 3). The rest builds on recursions from rigid robotics and on time steps that respect stiffness and contact (Chapters 4 and 6).`,
      },
    },
    {
      heading: "Reading further",
      paragraphs: [
        r`The closing sections of the papers are short: Renda 2020, §V (p. 4012); Boyer 2021, §IX (pp. 860–861); Mathew 2026, §§8–9 (pp. 18–19). If you want to model a robot of your own, a useful exercise is to write one page that answers four questions. How many coordinates does it need? Where does friction act? What can it touch? And what can its sensors observe?`,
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
