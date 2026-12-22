import type { Chapter } from "@/lib/types";

const r = String.raw;

export const gvsEnChapter0: Chapter = {
  slug: "chapter-0-research-map",
  number: "0",
  title: "A Map of the Subject",
  summary:
    "What a continuum robot is, why bending is hard to describe, and how three research papers turn it into a small set of numbers. With a guide to the words and symbols used in this book.",
  published: "Dec 21, 2026",
  updated: "Dec 22, 2026",
  futureRef: r`Come back here whenever a symbol looks unfamiliar. The three papers write the same quantity in different ways, for example $\mathrm{ad}_\xi^*$ and $-\mathrm{ad}_\xi^\top$, or $(k,u)$, $(K,\Gamma)$ and $(k,p)$ for the strain. The table in section 2 puts them side by side.`,
  introLiterature: {
    summary:
      "The book follows three papers, one on robots at rest, one on robots in motion and one on contact. For the second paper we use the published journal version (pp. 847–863), not the earlier preprint.",
    papers: [
      {
        id: 1,
        authors: "F. Renda, C. Armanini, V. Lebastard, F. Candelier, F. Boyer",
        year: "2020",
        title: "A Geometric Variable-Strain Approach for Static Modeling of Soft Manipulators With Tendon and Fluidic Actuation",
        venue: "IEEE Robotics and Automation Letters (RA-L), 5(3), 4006–4013",
        url: "https://doi.org/10.1109/LRA.2020.2985620",
        note: r`Robots at rest. Describes a rod by strain that varies along its length (geometric variable strain, GVS), adds an accurate way to integrate along the rod, and shows that a well-chosen description reduces the equilibrium to $q = \tau$.`,
      },
      {
        id: 2,
        authors: "F. Boyer, V. Lebastard, F. Candelier, F. Renda",
        year: "2021",
        title: "Dynamics of Continuum and Soft Robots: A Strain Parameterization Based Approach",
        venue: "IEEE Transactions on Robotics (T-RO), 37(3), 847–863",
        url: "https://doi.org/10.1109/TRO.2020.3036618",
        note: r`Robots in motion. Writes the equations of motion for a rod whose base may also move, computes them with a recursion along the rod, and tests them on 7 examples, including the control of an arm with three segments.`,
      },
      {
        id: 3,
        authors: "A. T. Mathew, A. Peringal, D. Caradonna, F. A. Izzati, V. Lebastard, F. Boyer, F. Renda",
        year: "2026",
        title: "Contact Mechanics of Highly Deformable and Dynamic Robots via Strain-Based Modeling",
        venue: "arXiv:2612.15202v1 [cs.RO]",
        url: "https://arxiv.org/abs/2612.15202",
        note: "Robots that touch things. Combines soft and rigid parts in one model (SoRoSim++), with contact, friction, closed loops, and cables that can be tight or slack.",
      },
    ],
  },
  sections: [
    {
      paragraphs: [
        r`Hold a strip of rubber by one end and move your hand. The strip bends everywhere at once. A robot arm made of rigid links is easier to describe: it has a handful of joints, and each joint has one angle. A bending strip has no joints, so it is not obvious which numbers to write down.`,
        r`Robots built like this strip are called **continuum robots**: slender, flexible arms that move by bending along their whole length. This book is about one way to describe them. Instead of recording where every point of the arm is, we record how much the arm bends, twists and stretches at each point. This local deformation is called **strain**, and it gives the book its title.`,
      ],
    },
    {
      heading: "What this book covers",
      paragraphs: [
        r`The book is a guide to the subject, with three research papers as its sources. It does not replace the papers; it explains the ideas in them, shows the main equations, and tells you where to find each one. Some school mathematics and an interest in robots are enough to follow the text and the figures. The equations use vectors and matrices, and you can skip the derivations at a first reading.`,
        r`Each chapter begins with a physical picture, then gives the equations, a figure to experiment with, and a few questions. Chapter 1 turns a chain of rigid links into a flexible rod. Chapter 2 looks at the forces inside a rod at rest. Chapter 3 describes a whole shape with a few numbers. Chapter 4 adds motion, Chapter 5 adds the tendons that pull on the arm, and Chapter 6 adds contact with the world. Chapter 7 collects the limits of these methods and some open questions.`,
      ],
    },
    {
      heading: "Words you will meet often",
      definitions: [
        { term: "Pose", definition: r`The position and the orientation of an object together. The set of all poses in space is written $SE(3)$, and one pose is written $g$.` },
        { term: "Cross-section", definition: r`The thin slice you get by cutting the rod at one point. We number the points by the distance $X$ from the base, measured along the rod.` },
        { term: "Cosserat rod", definition: r`A model of a slender body in which each cross-section is a small rigid disk with its own pose. The rod can bend, twist, stretch and shear.` },
        { term: "Strain", definition: r`How the pose changes from one cross-section to the next: bending, twisting, stretching and shearing per unit length. It is written $\xi$ and has six components.` },
        { term: "Twist and wrench", definition: r`A twist collects a rotation rate and a translation rate in one list of six numbers. A wrench does the same for a moment (a turning effort) and a force.` },
        { term: "Geometric variable strain (GVS)", definition: r`The method of this book: write the strain along the rod as a weighted sum of a few chosen shapes, and use the weights $q$ as the coordinates of the robot.` },
      ],
    },
    {
      heading: "If you already know rigid robots",
      paragraphs: [
        r`Many ideas for flexible robots are close relatives of ideas for rigid ones. The table lists the pairs, and the last column says where the comparison stops working. If the first column means nothing to you, skip it: the chapters explain what they need.`,
        r`One row mentions **cable-driven parallel robots**. In these machines several cables, each wound on a motor, hold and move a platform. They share a rule with tendon-driven flexible arms: a cable can pull but cannot push.`,
      ],
      table: {
        rows: [
          ["Rigid robots", "Flexible robots", "Where the comparison ends"],
          [r`Position of the hand from the joint angles, $g = \prod_i \exp(\hat{\xi}_i q_i)$`, r`Pose along the rod from the strain, $g' = g\widehat{\xi}(X)$ (Chapters 1 and 3)`, r`The strain $\xi(X)$ varies along $X$, and the order of rotations matters. One cannot simply take $\exp(\int \widehat{\xi}\,dX)$`],
          [r`Joint angles $q \in \mathbb{R}^n$`, r`Weights of strain shapes $q \in \mathbb{R}^n$, with $\xi = \Phi_\xi(X) q + \xi^*$`, "A weight acts on the whole rod, not at one hinge, and the shapes need not satisfy any condition at the ends"],
          ["Newton–Euler recursion, which computes joint torques link by link", "The same recursion along the length of the rod [2](#ref-2), or over virtual joints [3](#ref-3)", r`Counting links becomes integrating along $X$ or visiting a few chosen points`],
          [r`Tensions of a cable-driven parallel robot, $T = W^+ w + N z \ge 0$`, r`Tendon matrix $L(q)^\top = -\partial l/\partial q$ and the sharing of tension between opposite tendons [2](#ref-2)`, r`A tendon runs inside a body that deforms, so its direction $t(X,q)$ depends on $q$ in a nonlinear way`],
          ["Contact and friction between rigid bodies", "Rigid slices along the rod and two contact solvers [3](#ref-3) (Chapter 6)", "A strongly bent rod is not convex, so it must first be cut into convex slices"],
        ],
      },
    },
    {
      heading: "1. Three papers, one idea",
      paragraphs: [
        r`The papers come from a group of researchers who apply **geometric mechanics**, the study of motion through the geometry of poses, to slender robots and to locomotion inspired by animals. Frédéric Boyer and Vincent Lebastard work at IMT Atlantique and LS2N in Nantes, France. Their co-authors include Fabien Candelier (IUSTI) and Federico Renda (Khalifa University, formerly in Boyer's group) [1](#ref-1), [2](#ref-2), [3](#ref-3).`,
        r`All three papers start from the same difficulty. The classical method for large deformations is the **geometrically exact finite element method** (GE-FEM; Simo & Vu-Quoc 1986/88, Boyer & Primault 2004). It takes the pose $g(X) \in SE(3)$ of many cross-sections as unknowns. If the rod cannot stretch, cannot shear, or is attached to rigid parts, each of these facts becomes an extra constraint. The result is a large system that mixes differential equations with algebraic constraints (a differential-algebraic equation, DAE). It is slow to simulate and inconvenient for controlling a robot [2](#ref-2).`,
        r`Working with strain avoids these constraints from the start: a rod that cannot stretch simply has no stretching coordinate. The papers develop this idea in three steps.`,
      ],
      list: [
        r`**Robots at rest, Renda 2020** [1](#ref-1). Earlier work used a strain that is constant on each section of the rod (piecewise constant strain, PCS). This paper lets the strain vary continuously (GVS), introduces a fourth-order method to integrate along the rod, and shows that strain shapes matched to the stiffness and to the actuators reduce the equilibrium to $q = \tau$.`,
        r`**Robots in motion, Boyer 2021** [2](#ref-2). This paper gives the full dynamics, including a base that can move freely. It computes them with a Newton–Euler recursion that runs continuously along the rod. The stiffness matrix stays constant and the geometric nonlinearity appears in the mass matrix. Seven test cases follow, including a controlled arm.`,
        r`**Robots in contact, Mathew 2026** [3](#ref-3). This paper treats short pieces of the rod as virtual joints, so that soft and rigid parts go through one recursion. It adds a time-stepping method that copes with stiff stretching, a way to detect collisions of bent rods, and solvers for friction, closed loops and cables that can go slack.`,
      ],
    },
    {
      diagram: {
        id: "gvs-en-0-1",
        caption: "Fig 0.1 · Six ways to model a flexible rod, and how the three papers build on earlier methods. Choose a method to compare its unknowns, its equations, and what it does well or badly.",
      },
    },
    {
      heading: "2. One notation for three papers",
      paragraphs: [
        r`The papers agree on the two conventions that cause most sign errors. First, the first axis of every cross-section points along the rod, so a straight rod at rest has the linear strain $(1,0,0)^\top$. Second, lists of six numbers always put the angular part (or the moment) first and the linear part (or the force) second.`,
        r`The remaining differences concern the choice of letters. The second column shows what this book uses. The operators $\mathrm{ad}$ and $\mathrm{ad}^*$ in the table are 6 × 6 matrices that Chapter 1 introduces.`,
      ],
      table: {
        rows: [
          ["Quantity", "This book", "Renda 2020 [1](#ref-1)", "Boyer 2021 [2](#ref-2)", "Mathew 2026 [3](#ref-3)"],
          ["Position along the rod", r`$X \in [0,L]$`, r`$X \in [0,L]$`, r`$X \in [0,1]$ ($l$ in §VIII)`, r`$X \in [0,L]$`],
          ["Strain", r`$\xi = [k^\top, p^\top]^\top$`, r`$\xi = [k^\top, u^\top]^\top$`, r`$\xi = [K^\top, \Gamma^\top]^\top$`, r`$\xi = [k^\top, p^\top]^\top$`],
          ["Velocity", r`$\eta = [\omega^\top, v^\top]^\top$`, r`$\eta = [w^\top, v^\top]^\top$`, r`$\eta = [\Omega^\top, V^\top]^\top$`, r`$\eta = [\omega^\top, v^\top]^\top$`],
          ["Internal moment and force", r`$\mathcal{F}_i = [M^\top, N^\top]^\top$`, r`$\mathcal{F}_i$`, r`$\Lambda = [C^\top, N^\top]^\top$`, r`$\mathcal{F}_i$`],
          ["Stiffness of a section", r`$\Sigma(X)$`, r`$\Sigma(X)$`, r`$\mathcal{H}$`, r`$\Sigma(X)$`],
          ["Frame-change term in the force balance", r`$+\mathrm{ad}_\xi^* \mathcal{F}$`, r`$+\mathrm{ad}_\xi^* \mathcal{F}$`, r`$-\mathrm{ad}_\xi^\top \Lambda$`, r`$+\mathrm{ad}_\xi^* \mathcal{F}$`],
          ["Strain shapes", r`$\Phi_\xi(X)$`, r`$B_q(X)$`, r`$B\Phi(X)$`, r`$\Phi_\xi(X)$`],
          ["Sign of a tendon tension", "stated each time", r`$\tau < 0$ (pull), $\tau > 0$ (fluid pressure)`, r`$T_i \ge 0$ (minus sign in Eq. 28)`, r`$u_a < 0$ (pull), $u_a > 0$ (fluid pressure); cable impulse $\lambda_{\mathrm{len}} \ge 0$`],
        ],
      },
    },
    {
      heading: "3. Where each equation comes from",
      paragraphs: [r`From Chapter 1 onward, a short note under each displayed equation names its source. There are four kinds of note.`],
      list: [
        r`**A paper**, with section, equation number and page. If the paper writes the equation differently, the note shows its own notation.`,
        r`**Derived here**: obtained step by step from equations of the papers or from standard mechanics. The steps are in the text or in a box that you can open.`,
        r`**Intuition**: a physical picture, a comparison, or one of the speculative ideas of Chapter 7. These are not results of the authors.`,
        r`**Our reading of the paper**: a place where we think a formula or a value contains a misprint or leaves something out. The note says what we read into it, and the authors have not confirmed it.`,
      ],
    },
    {
      heading: "Where to find this in the papers",
      table: {
        rows: [
          ["Paper", "Section and pages", "What to look for"],
          ["Renda 2020 [1](#ref-1)", "§I, pp. 4006–4007", "Why a constant strain per section leads to the idea of a variable strain"],
          ["Boyer 2021 [2](#ref-2), journal version", "§I, pp. 847–848", "The difficulty with absolute poses, the added constraints, and strain as a relative coordinate"],
          ["Mathew 2026 [3](#ref-3)", "§1, pp. 1–2", "Why contact calls for one model of soft and rigid parts, a new time-stepping method and convex slices"],
        ],
      },
    },
    {
      heading: "Scope and common mistakes",
      list: [
        r`**Which edition.** Boyer 2021 exists as a preprint and as a journal article. Page and equation numbers in this book refer to the journal article (pp. 847–863, Eqs. 1–72, Tables I–III).`,
        r`**What is left out.** The three papers do not treat electric sensing or concentric-tube robots, and neither does this book. It covers rods, strain coordinates, actuation and contact.`,
        r`**Two meanings of strain.** Boyer 2021 (§II, p. 849) points out that $\xi$ is, strictly speaking, a change of pose per unit length. The deformation relative to the rod at rest is the difference $\xi - \xi^*$, where $\xi^*$ belongs to the unloaded rod. Like the paper, we call both of them strain.`,
      ],
    },
    {
      quiz: {
        question: "Why is the classical finite element method less convenient than strain coordinates for controlling a robot?",
        answer: r`It uses the absolute poses $g(X) \in SE(3)$ of the cross-sections as unknowns. Facts such as "the rod cannot stretch" then become extra constraints, and the dynamics turn into a large, stiff differential-algebraic system. Strain weights $q \in \mathbb{R}^n$ satisfy these constraints by construction and lead to a small ordinary differential equation, $M(q)\ddot{q} + Q_v + Q_c + Kq = Q_{ad}$, which Chapter 4 explains.`,
      },
    },
    {
      quiz: {
        question: r`Renda 2020 writes $+\mathrm{ad}_\xi^* \mathcal{F}$ and Boyer 2021 writes $-\mathrm{ad}_\xi^\top \Lambda$. Do the papers disagree about a sign?`,
        answer: r`No. The operator is defined by $\mathrm{ad}_\xi^* \triangleq -\mathrm{ad}_\xi^\top$, so $+\mathrm{ad}_\xi^* \Lambda$ and $-\mathrm{ad}_\xi^\top \Lambda$ are the same thing.`,
      },
    },
    {
      quiz: {
        question: r`A straight rod lies at rest. Which component of its strain $\xi^*$ equals $1$, and why?`,
        answer: r`The first linear component, entry 4: $\xi^* = [0, 0, 0, 1, 0, 0]^\top$. When you move one metre along the rod, you advance one metre in the direction of its axis, and all three papers use that axis as the first axis of the cross-section.`,
      },
    },
    {
      heading: "Reading further",
      paragraphs: [
        r`The introductions of Boyer 2021 (§I, pp. 847–848) and Renda 2020 (§I, pp. 4006–4007) are readable without the rest of the papers. Both compare descriptions based on absolute poses with descriptions based on strain. While reading, notice that both list the angular part before the linear part.`,
      ],
    },
  ],
  references: [
    {
      id: 1,
      authors: "F. Renda, C. Armanini, V. Lebastard, F. Candelier, F. Boyer",
      year: "2020",
      title: "A Geometric Variable-Strain Approach for Static Modeling of Soft Manipulators With Tendon and Fluidic Actuation",
      venue: "IEEE RA-L, vol. 5, no. 3, pp. 4006–4013",
      url: "https://doi.org/10.1109/LRA.2020.2985620",
    },
    {
      id: 2,
      authors: "F. Boyer, V. Lebastard, F. Candelier, F. Renda",
      year: "2021",
      title: "Dynamics of Continuum and Soft Robots: A Strain Parameterization Based Approach",
      venue: "IEEE Trans. Robotics, vol. 37, no. 3, pp. 847–863",
      url: "https://doi.org/10.1109/TRO.2020.3036618",
    },
    {
      id: 3,
      authors: "A. T. Mathew, A. Peringal, D. Caradonna, F. A. Izzati, V. Lebastard, F. Boyer, F. Renda",
      year: "2026",
      title: "Contact Mechanics of Highly Deformable and Dynamic Robots via Strain-Based Modeling",
      venue: "arXiv:2612.15202v1 [cs.RO]",
      url: "https://arxiv.org/abs/2612.15202",
    },
  ],
};
