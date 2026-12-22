import type { Chapter } from "@/lib/types";

const r = String.raw;

export const gvsEnChapter6: Chapter = {
  slug: "chapter-6-hybrid-multibody-and-contact-mechanics",
  number: "6",
  title: "Touching the World: Contact and Slack Cables",
  summary:
    "A soft arm leans on a table, drags along it, and one of its cables goes slack. This chapter shows how a simulator detects such contacts, computes the forces, and treats a cable that can pull but not push.",
  published: "Dec 21, 2026",
  updated: "Dec 22, 2026",
  futureRef:
    "Come back to this chapter if you plan a simulator for robots that combine rigid parts, flexible arms and cables. Sections 4 and 5 of Mathew 2026 (Eqs. 23–42) treat frictional contact, closed loops, and cables that may go slack in one common formulation, and they are a good place to start.",
  introLiterature: {
    summary: "This chapter follows one paper, which describes the simulator SoRoSim++.",
    papers: [
      {
        id: 3,
        authors: "A. T. Mathew, A. Peringal, D. Caradonna, F. A. Izzati, V. Lebastard, F. Boyer, F. Renda",
        year: "2026",
        title: "Contact Mechanics of Highly Deformable and Dynamic Robots via Strain-Based Modeling",
        venue: "arXiv:2612.15202v1 [cs.RO]",
        note: "§2 (Eqs. 1–8), §3.4 (Eqs. 20–22), §4 (Eqs. 23–32, Fig. 3), §5 (Eqs. 33–42), §6.1, §8, and Appendices B–D.",
      },
    ],
  },
  sections: [
    {
      paragraphs: [
        r`Drop a rubber hose on the floor. It lands, presses against the ground, perhaps slides a little, and comes to rest. Nothing in the previous chapters can describe this. The ground pushes only while the hose touches it, friction acts only up to a limit, and all of this can switch on and off within an instant.`,
        r`At the end of Boyer 2021 (p. 860) the authors point out this gap: contact and closed loops bring back the constraints that strain coordinates had removed. Five years later, Mathew 2026 offers a solution. It keeps the short list of strain weights and handles contact, friction, loops and cables together, as impulses within each time step.`,
      ],
    },
    {
      heading: "1. Cutting a bent rod into convex slices",
      paragraphs: [
        r`Before a simulator can compute a contact force, it must know where two bodies touch. Physics engines for rigid bodies, such as MuJoCo, Bullet and Drake, have very fast methods for this. One widely used pair, GJK and EPA, finds the distance between two shapes, and the depth and direction of an overlap. It works for **convex** shapes only: shapes without dents, where the straight line between any two points stays inside. A ball or a cylinder is convex. A strongly bent rod is not.`,
        r`Mathew 2026 (§4) therefore covers the rod with $\tilde{n}_p$ short rigid slices such as cylinders, disks or cones with a flat top. Each slice is convex and moves with the rod. The paper calls this **Lagrangian convex decomposition** (LCD). The number of slices is independent of $n_p$, the number of points used to compute the dynamics, so each can be chosen for its own purpose [3](#ref-3).`,
        r`The first formula below places slice $A$: take the pose of the rod at $X_A$ and add the fixed position of the slice on it. The second gives the matrix $J_{c,j}$ for contact $j$. It turns the velocities of the robot's coordinates into the relative velocity of the two bodies at the point where they touch.`,
      ],
      equations: [
        r`g_A(q) = g(X_A, q)\,g_{\mathrm{p}, A}, \qquad J_{c,j} = \mathrm{Ad}_{g_{c,j}}^{-1}\!\big(\mathrm{Ad}_{g_{AB}} J_B - J_A\big)`,
      ],
      provenance: {
        kind: "paper",
        paper: "Mathew et al. 2026",
        section: "§4",
        eq: "Eqs. (23),(25)",
        page: "pp. 8–9",
      },
    },
    {
      diagram: {
        id: "gvs-en-6-1",
        caption: "Fig 6.1 · A bent and twisted rod covered by rigid cylinders. Use few slices to see how roughly they follow the rod, then add more. The number of points for the dynamics can be changed separately; they are drawn at equal distances for illustration. The idea follows Fig. 3a and Eq. (24) of Mathew 2026.",
      },
    },
    {
      heading: "2. First move freely, then correct",
      paragraphs: [
        r`Chapter 4 ended with a time step that finds a new velocity $\dot{q}^{\mathrm{f}}$ from the matrix $A = M + hD + h^2 K$. This velocity ignores contact, and with it the hose would sink into the floor. The method of Mathew 2026 adds a second stage. It looks for **impulses** $\lambda_c$, forces multiplied by the length of the time step, that correct the velocity just enough [3](#ref-3).`,
        r`The first equation below is this correction: the change of velocity, weighted by $A$, equals the effect of the impulses. The matrix $G_c$, known as the **Delassus matrix**, says how strongly an impulse at one contact changes the relative velocity at that contact and at all others. It tells us how easily the robot gives way at the points where it is touched.`,
      ],
      equations: [
        r`A\,(\dot{q}_{n+1} - \dot{q}^{\mathrm{f}}) = J_c^\top \lambda_c, \qquad G_c = J_c A^{-1} J_c^\top`,
      ],
      provenance: {
        kind: "paper",
        paper: "Mathew et al. 2026",
        section: "§3.4",
        eq: "Eqs. (20)–(22)",
        page: "p. 7",
        originalNotation: r`$G_c$ is the inverse of the effective inertia felt at the contacts (it corresponds to $\Lambda_c^{-1}$ in operational-space control).`,
      },
    },
    {
      heading: "3. Two ways to compute the contact force",
      paragraphs: [
        r`The first line below contains the two laws of dry contact. The force $f_N$ perpendicular to the surface and the gap $\phi$ are never negative, and one of them is always zero: either there is a gap and no force, or there is contact and the ground pushes. The sign $\perp$ expresses this "one or the other", which is called **complementarity**. The second law, due to Coulomb, limits the friction $f_T$ to $\mu$ times the perpendicular force.`,
        r`Mathew 2026 compares two solvers [3](#ref-3). **NCP-ADMM** enforces these laws strictly (NCP stands for nonlinear complementarity problem, ADMM for the iterative method that solves it). We call this hard contact.`,
        r`**Lagged ICF** treats the contact as slightly compliant, like a very stiff cushion. When it computes friction, it uses the perpendicular force from the start of the time step. The second line shows its form: find the velocity that stays close to the free velocity while paying a penalty $\ell_j$ at each contact. This function has a single lowest point, and a matrix $H$ that is always invertible leads to it quickly.`,
      ],
      equations: [
        r`0 \le f_N \perp \phi(q) \ge 0, \qquad |f_T| \le \mu f_N`,
        r`\min_{\dot{q}}\; \frac{1}{2}\|\dot{q} - \dot{q}^{\mathrm{f}}\|_A^2 + \sum_j \ell_j(J_{c,j}\dot{q}), \qquad H = A + \sum_j J_{c,j}^\top W_{c,j} J_{c,j} \succ 0`,
      ],
      equationProvenances: [
        {
          kind: "paper",
          paper: "Mathew et al. 2026",
          section: "§2",
          eq: "Eqs. (1)–(3)",
          page: "p. 3",
          originalNotation: r`NCP-ADMM (§4.4, Eqs. 26–28, pp. 9–10) adds the De Saxcé correction, which prevents sliding bodies from lifting off slightly, and extends to rolling and spinning friction.`,
        },
        {
          kind: "paper",
          paper: "Mathew et al. 2026",
          section: "§4.5",
          eq: "Eqs. (29),(32)",
          page: "p. 10",
          originalNotation: r`Lagged ICF computes the normal force in the friction law from the state at the start of the step and keeps it fixed. This makes the friction term strictly convex and the matrix $H$ of Newton's method symmetric and positive definite.`,
        },
      ],
    },
    {
      heading: "4. Cables that can go slack",
      paragraphs: [
        r`"One or the other" describes more than contact. A joint at its limit pushes back only when the limit is reached. A cable of a given length pulls only when it is tight. Mathew 2026 (§5, pp. 10–11) puts such cases into one problem with the same matrix $A$, a **mixed complementarity problem** (MCP). It also includes closed loops, where two parts of the robot are joined, and a small correction $\log(g_{AB})^\vee$ (Baumgarte stabilization) that keeps the joint from drifting apart [3](#ref-3).`,
        r`The equation is the rule for a cable $a$ whose length is set by a motor. The impulse $\lambda_{\mathrm{len}, a}$ comes from the tension. The second expression measures how much slack is left at the end of the step. Neither can be negative, and at least one of them is zero: a taut cable has tension and no slack, a loose cable has slack and no tension. Cable-driven parallel robots obey the same rule.`,
      ],
      equations: [
        r`0 \le \lambda_{\mathrm{len}, a} \;\perp\; b_{\mathrm{len}, a} - B_a^\top \dot{q}_{n+1} \ge 0`,
      ],
      provenance: {
        kind: "paper",
        paper: "Mathew et al. 2026",
        section: "§5.3",
        eq: "Eq. (39)",
        page: "p. 11",
        originalNotation: r`In the paper $B_a^T = \partial l_a/\partial q$ (p. 11), and a pulling cable has a negative input, $-\lambda_{\mathrm{len},a}/h$. This is the opposite sign of the matrix $L^T = -\partial l/\partial q$ in Chapter 5. With that sign, the same condition reads $L_a^T \dot{q}_{n+1} \ge (l_a(q_n) - l_a^{\mathrm{cmd}})/h$, where $l_a^{\mathrm{cmd}}$ is the length set by the motor: the cable must shorten at least fast enough to respect that length.`,
      },
    },
    {
      diagram: {
        id: "gvs-en-6-2",
        caption: "Fig 6.2 · Two recorded simulations. In the first, a clamped soft rod falls on the ground. The strict solver keeps the gap at 0.0 mm; the compliant one, with the parameters used here, lets the rod sink in by up to 19.0 mm, almost its radius of 20 mm. In the paper the parameters are tuned so that the penetration stays small. In the second, a motor first shortens a cable and then lets it out. The tension starts at 0 N and rises to 100.3 N; in this run the cable stays taut after the start, and the arm does not reach the obstacle above it.",
      },
    },
    {
      heading: "What the paper reports about its limits",
      table: {
        rows: [
          ["Paper", "Test and pages", "Result"],
          ["Mathew 2026 [3](#ref-3)", "§6.1, soft rod falling on the ground, pp. 12–13; Table 5, p. 23", r`NCP-ADMM becomes slow when a flat body touches at many points at once (up to 485 iterations in rare steps, 24.2 on average). Lagged ICF needs well-chosen compliance parameters $(k, c)$`],
          ["Mathew 2026 [3](#ref-3)", "§8, Franka robot arm carrying a tendon-driven continuum robot (TDCR) and dragging it in a plane, Table 4, pp. 18–19", "The model reproduces the switching between taut and slack cables as friction bends the robot. At the end, when one cable is pulled in, the markers near the tip are 7–8 mm away from the measured ones. The authors name three likely sources: friction in the disk holes, their clearance, and uneven stiffness caused by the disks"],
        ],
      },
    },
    {
      heading: "Common mistakes",
      list: [
        r`**Expecting the slices to deform.** The slices are rigid. When the rod is stretched strongly, small gaps open between them; when it is compressed, they overlap a little. The paper says so in §9.`,
        r`**Taking large time steps.** The position of the contacts is computed once, at the start of each step. How the contact force changes as the geometry changes, $\partial (J_c^\top \lambda_c)/\partial q$, is left out. The error is proportional to the step length $h$. With long steps or fast impacts, the contact may start to chatter.`,
        r`**Reading a numerical delay as physics.** Because lagged ICF takes the normal force from the start of the step, friction reacts late by about one step. This shows during impacts and when a body switches between sticking and sliding.`,
      ],
    },
    {
      quiz: {
        question: "Why can a strongly bent rod not be passed directly to GJK and EPA, the usual collision routines?",
        answer: r`They need convex shapes, and a strongly bent and twisted rod is not convex. Cutting it into $\tilde{n}_p$ rigid slices, each of them convex, solves the problem.`,
      },
    },
    {
      quiz: {
        question: r`Why does Mathew 2026 choose the number of points for the dynamics, $n_p$, separately from the number of collision slices, $\tilde{n}_p$?`,
        answer: r`The fourth-order integration of Chapter 3 often gives accurate inertia and stiffness with few points, for example $n_p = 5$. A curved surface may need finer slices, for example $\tilde{n}_p = 15$. With separate numbers the dynamics stay cheap and the contact geometry stays accurate.`,
      },
    },
    {
      quiz: {
        question: "When would you choose NCP-ADMM, and when lagged ICF?",
        answer: r`Choose NCP-ADMM when bodies must not overlap at all and the limits between sticking and sliding must be exact. Choose lagged ICF when many contacts at once would slow NCP-ADMM down and some overlap is acceptable. The parameters $(k,c)$ control how large it is, and they have to be tuned: with those of Fig 6.2 it reaches 19 mm.`,
      },
    },
    {
      heading: "Reading further",
      paragraphs: [
        r`In Mathew 2026, start with §4 for the slices (Fig. 3, Eqs. 23–25) and the two solvers (Eqs. 26–32). Section 5 (Eqs. 33–42) adds closed loops, joint limits and cables; Eq. (39) is the rule for cables. The experiment with a Franka arm and a continuum robot in §8 (pp. 18–19) is worth reading for its discussion of the remaining error of 7–8 mm.`,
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
