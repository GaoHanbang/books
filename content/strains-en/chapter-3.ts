import type { Chapter } from "@/lib/types";

const r = String.raw;

export const gvsEnChapter3: Chapter = {
  slug: "chapter-3-gvs-strain-parameterization-and-magnus",
  number: "3",
  title: "Describing a Shape With a Few Numbers",
  summary:
    "A rod has infinitely many possible shapes, but a computer needs a short list of numbers. This chapter builds the strain from a few simple curves, compares good and bad choices, and rebuilds the shape accurately.",
  published: "Dec 21, 2026",
  updated: "Dec 22, 2026",
  futureRef:
    "Chapter 4 starts from the two formulas of this chapter, the strain as a weighted sum and the step-by-step reconstruction of the shape. Differentiating them once and twice in time gives the velocities and accelerations needed for the dynamics.",
  introLiterature: {
    summary:
      "These sections introduce strain shapes, the configuration of a rod with a moving base, a fourth-order integration method along the rod, and the matrices that come with it.",
    papers: [
      {
        id: 1,
        authors: "F. Renda et al.",
        year: "2020",
        title: "A Geometric Variable-Strain Approach for Static Modeling of Soft Manipulators",
        venue: "IEEE RA-L 5(3), pp. 4007–4009",
        note: "§II-B (Eqs. 4–5; we read the + in Eq. 5 as a misprint for a comma) and §III-A–B (Eqs. 14–16).",
      },
      {
        id: 2,
        authors: "F. Boyer et al.",
        year: "2021",
        title: "Dynamics of Continuum and Soft Robots: A Strain Parameterization Based Approach",
        venue: "IEEE T-RO 37(3), pp. 851–852",
        note: "§IV (Eqs. 18–25, Remark 3) and §V Remark 5 (Eqs. 27, 30–31).",
      },
      {
        id: 3,
        authors: "A. T. Mathew et al.",
        year: "2026",
        title: "Contact Mechanics of Highly Deformable and Dynamic Robots via Strain-Based Modeling",
        venue: "arXiv:2612.15202v1",
        note: "§3.1 (Eqs. 10–12) and Appendix A.1 (Eqs. A2–A4, p. 20).",
      },
    ],
  },
  sections: [
    {
      paragraphs: [
        r`How would you describe the shape of a cooked noodle over the telephone? One way is to cut it into 50 pieces and read out the position of each piece. Another is to say how it curves: "a gentle bend to the left, getting stronger towards the end." The second description is much shorter, and the listener can redraw the noodle from it.`,
        r`Strain coordinates work like the second description. A few numbers, often 3 to 5, say how much of each simple bending pattern the rod contains. Adding up small steps along the rod then gives back the full shape in space.`,
      ],
    },
    {
      heading: "What you will learn",
      paragraphs: [
        r`The chapter has four parts: writing the strain as a weighted sum of a few curves; choosing these curves well, since a poor choice makes the calculations very sensitive to rounding errors; rebuilding the shape from the strain accurately with few steps; and reading each step as a **virtual joint**, so that methods for rigid robots can be reused. The chapters that follow all rest on these results.`,
      ],
    },
    {
      heading: "1. Strain as a weighted sum of simple curves",
      paragraphs: [
        r`If you know the pose $g_0$ of the base and the strain $\xi(X)$ along the rod, the shape is completely determined by the equation $g' = g\widehat{\xi}$ of Chapter 1. The configuration of the robot can therefore be stored in two parts: a pose for the base and a strain for the shape. The set of all strains, $\mathbb{S}$, is infinitely large, so we replace it by $n$ numbers [1](#ref-1), [2](#ref-2).`,
        r`The first line below states this replacement. The second line shows how it works: the matrix $\Phi_\xi(X)$ contains the chosen curves, the vector $q(t)$ contains their weights, and $\xi^*(X)$ is the strain of the unloaded rod. The curves are fixed, and only the weights change in time. Building an unknown function from a few chosen ones in this way is known as the **Ritz method**, and the set of curves is called a **basis**.`,
      ],
      equations: [
        r`\mathcal{C} = SE(3) \times \mathbb{S} \;\longrightarrow\; SE(3) \times \mathbb{R}^n`,
        r`\xi(X, t) = \Phi_\xi(X)\,q(t) + \xi^*(X)`,
      ],
      equationProvenances: [
        {
          kind: "paper",
          paper: "Boyer et al. 2021",
          section: "§IV",
          eq: "Eqs. (19),(25)",
          page: "p. 851",
        },
        {
          kind: "paper",
          paper: "Mathew et al. 2026",
          section: "§3.1",
          eq: "Eq. (10)",
          page: "p. 5",
          originalNotation: r`Renda et al. 2020, Eq. (14) (p. 4009), write $\xi = B_q(X)q + \xi^*$; Boyer et al. 2021, Eq. (24) (p. 851), write $\xi_a = \xi_{ao} + \Phi(X)q$.`,
        },
      ],
    },
    {
      paragraphs: [
        r`**The curves are free of conditions at the ends.** If we described the rod by its displacement, every curve would have to respect the clamp at the base. A clamp is a condition on the pose, $g(0)=I_4$, and says nothing about the strain (Boyer 2021, Remark 5, p. 852). Any curves will do: constant pieces as in the PCS method (piecewise constant strain), powers $(1, s, s^2, \dots)$, or the polynomials named after Legendre and Chebyshev.`,
        r`**The stiffness matrix is constant**, as long as the curves are fixed in advance. (Chapter 5 uses curves that change with the shape, and there $K$ changes too.) The difference $\xi - \xi^* = \Phi_\xi q$ is proportional to $q$, and so is the elastic force. The equation below adds up the stiffness $\Sigma$ of all sections, weighted by the curves. The result is one symmetric matrix $K$ that can be computed once, before the simulation starts.`,
      ],
      equations: [
        r`K = \int_0^L \Phi_\xi(X)^\top \Sigma(X)\,\Phi_\xi(X)\,dX`,
      ],
      provenance: {
        kind: "paper",
        paper: "Boyer et al. 2021",
        section: "§V",
        eq: "Eq. (27)",
        page: "p. 852",
        originalNotation: r`The paper writes $K_{\epsilon\epsilon} = \int_0^1 \Phi^T \mathcal{H}_a \Phi\,dX$; Renda et al. 2020, Eq. (18) (p. 4009), write $K = \int_0^L B_q^T \Sigma B_q\,dX$.`,
      },
    },
    {
      paragraphs: [
        r`**Some curves are much better than others.** The condition number $\kappa(K)$ measures how strongly rounding errors are amplified; 1 is the best possible value. Orthonormal Legendre polynomials are independent of each other in a precise sense, and for a uniform rod they make $K$ diagonal. If only one kind of strain is described, for example bending about one axis, then $\kappa(K) = 1.0$. With several kinds of strain, $K$ is still diagonal, but $\kappa(K)$ also contains the ratio of their stiffnesses. In a tapered rod $K$ is no longer diagonal.`,
        r`The powers $1, s, s^2, \dots$ look simpler but resemble each other more and more as the exponent grows. Their stiffness matrix is a well-known difficult case, the **Hilbert matrix**, and $\kappa(K)$ exceeds $10^5$ by degree 5. We checked both values numerically, and you can see the effect in Fig 3.1.`,
      ],
    },
    {
      heading: "2. Rebuilding the shape, step by step",
      paragraphs: [
        r`If the strain is constant on a piece of the rod, one matrix exponential gives the exact pose at its end: $g_{k+1} = g_k \exp(\Delta X \widehat{\xi}_k)$. If the strain varies, it is tempting to use the average strain in the same formula. In general this is wrong, because rotations about different axes do not commute. Turn a book first forward and then sideways, then try the other order: it ends up in a different position.`,
        r`The **Magnus expansion** corrects for the order. The version by Zanna evaluates the strain at two points of each step, $\xi_1$ and $\xi_2$, placed at $c_{1,2} = \frac{1}{2} \mp \frac{\sqrt{3}}{6}$ of its length. It takes their average and adds one correction, $\frac{\sqrt{3}\Delta X_\alpha^2}{12}\mathrm{ad}_{\xi_1}\xi_2$, which measures how far the two strains are from commuting [1](#ref-1), [3](#ref-3). The method is of fourth order: with half the step length, the error becomes about 16 times smaller.`,
      ],
      equations: [
        r`\Omega_\alpha(q) = \frac{\Delta X_\alpha}{2}(\xi_1 + \xi_2) + \frac{\sqrt{3}\,\Delta X_\alpha^2}{12}\,\mathrm{ad}_{\xi_1}\xi_2, \qquad g_{\alpha+1} = g_\alpha \exp(\widehat{\Omega}_\alpha)`,
      ],
      equationProvenances: [
        {
          kind: "paper",
          paper: "Mathew et al. 2026",
          section: "§3.1",
          eq: "Eq. (11)",
          page: "p. 5",
          originalNotation: r`Renda et al. 2020, Eq. (5) (p. 4008), print $[\widehat{\xi}_1 + \widehat{\xi}_2]$. We read this as the Lie bracket $[\widehat{\xi}_1, \widehat{\xi}_2]$.`,
          unverified: false,
        },
      ],
    },
    {
      heading: "Each step as a virtual joint",
      paragraphs: [
        r`The formula above moves from one point of the rod to the next by a single exponential, just as a joint of a rigid robot does. We can therefore call each step a virtual joint and ask the usual question: how does the pose at its end react when the weights $q$ change?`,
        r`The matrix $Z_\alpha$ in the first line is the answer for the step $\Omega_\alpha$ itself; it follows from differentiating the formula above. The second line completes the picture. The matrix $T_{\Omega_\alpha}$ (the tangent operator) turns a change of $\Omega_\alpha$ into a small motion, so $S_\alpha$ describes the motions that this virtual joint permits.`,
        r`The Jacobian $J$, which gives the velocity at each point from $\dot{q}$, is then built from the base outwards. Take the Jacobian of the previous point, convert it to the new frame, and add the contribution $S_\alpha$ of the current joint.`,
      ],
      equations: [
        r`Z_\alpha = \frac{\partial \Omega_\alpha}{\partial q} = \frac{\Delta X_\alpha}{2}(\Phi_1 + \Phi_2) + \frac{\sqrt{3}\,\Delta X_\alpha^2}{12}\big(\mathrm{ad}_{\xi_1}\Phi_2 - \mathrm{ad}_{\xi_2}\Phi_1\big)`,
        r`S_\alpha = T_{\Omega_\alpha} Z_\alpha, \qquad J_{\alpha+1} = \mathrm{Ad}_{\exp(\widehat{\Omega}_\alpha)}^{-1} J_\alpha + S_\alpha`,
      ],
      equationProvenances: [
        {
          kind: "paper",
          paper: "Mathew et al. 2026",
          section: "App. A.1",
          eq: "Eq. (A4)",
          page: "p. 20",
        },
        {
          kind: "paper",
          paper: "Mathew et al. 2026",
          section: "§3.1",
          eq: "Eq. (12b)",
          page: "p. 6",
          originalNotation: r`The tangent operator $T_{\mathcal{V}}$ satisfies $\exp(\widehat{\mathcal{V}})^{-1}\delta\exp(\widehat{\mathcal{V}}) = \widehat{T_{\mathcal{V}}\delta\mathcal{V}}$; closed formula in App. A.1, Eqs. (A2)–(A3).`,
        },
      ],
      expandables: [
        {
          kind: "math",
          title: r`Where $S_\alpha = T_{\Omega_\alpha} Z_\alpha$ comes from, and another way to integrate`,
          subtitle: "Two ways to rebuild the pose, compared",
          paragraphs: [
            r`Differentiate $g_{\alpha+1} = g_\alpha \exp(\widehat{\Omega}_\alpha)$ in time: $\dot{g}_{\alpha+1} = \dot{g}_\alpha \exp(\widehat{\Omega}_\alpha) + g_\alpha \frac{d}{dt}\exp(\widehat{\Omega}_\alpha)$. Multiply by $g_{\alpha+1}^{-1}$ from the left. The first term becomes $\mathrm{Ad}_{\exp(\widehat{\Omega}_\alpha)}^{-1}\eta_\alpha$, the velocity of the previous point in the new frame. The second becomes $T_{\Omega_\alpha}\dot{\Omega}_\alpha = T_{\Omega_\alpha} Z_\alpha \dot{q} = S_\alpha \dot{q}$, where the tangent operator $T$ is defined by $\exp(\widehat{\mathcal{V}})^{-1}\delta\exp(\widehat{\mathcal{V}}) = \widehat{T_{\mathcal{V}}\delta\mathcal{V}}$. Authors give this operator different names, so it is safer to check the formula than the name.`,
            r`Boyer 2021 (§IV, Eqs. 21–22, p. 851) rebuilds the pose differently. It describes the rotation by a **unit quaternion** $Q$, four numbers of total length one, and integrates the equation below with the adaptive solver ODE45. The equation says how the quaternion and the position change along the rod. Mathew 2026 uses fixed steps and the Magnus formula, so that each interval becomes a virtual joint that fits into the recursions for rigid robots.`,
          ],
          equations: [
            r`\begin{pmatrix} Q \\ r \end{pmatrix}' = \begin{pmatrix} \frac{1}{2}A(K)Q \\ R(Q)\Gamma \end{pmatrix}`,
          ],
          provenance: {
            kind: "paper",
            paper: "Boyer et al. 2021",
            section: "§IV",
            eq: "Eq. (21)",
            page: "p. 851",
          },
        },
      ],
    },
    {
      diagram: {
        id: "gvs-en-3-1",
        caption: "Fig 3.1 · A rod drawn from four numbers: one for twist and three for bending. Change the set of curves and compare the stiffness matrices; switching from Legendre polynomials to powers raises the condition number from 1 to more than 15 000. The lower panel compares the fourth-order method with a simple first-order one that uses the strain at the start of each step.",
      },
    },
    {
      heading: "Where to find this in the papers",
      table: {
        rows: [
          ["Paper", "Section, equations, page", "Content"],
          ["Renda 2020 [1](#ref-1)", "§II-B, Eqs. (4)–(6), p. 4008", "First use of the fourth-order Zanna–Magnus method with variable strain; see the note on Eq. (5) below"],
          ["Boyer 2021 [2](#ref-2)", "§IV Eqs. (18)–(25), p. 851; §V Eqs. (27),(30)–(31), p. 852", "Base pose and shape as two parts, integration with quaternions, and the diagonal stiffness of Legendre polynomials"],
          ["Mathew 2026 [3](#ref-3)", "§3.1 Eqs. (10)–(12), pp. 5–6; App. A.1 Eqs. (A2)–(A4), p. 20", r`Closed formulas for $T_{\mathcal{V}}$ and $Z_\alpha$, and the recursion for the Jacobian over virtual joints`],
        ],
      },
    },
    {
      heading: "Common mistakes",
      list: [
        r`**A plus sign in place of a bracket.** Renda 2020, Eq. (5), prints the correction as $\frac{\sqrt{3}}{12}h^2[\widehat{\xi}_1 + \widehat{\xi}_2]$. We read it as the Lie bracket $[\widehat{\xi}_1, \widehat{\xi}_2] = \widehat{\mathrm{ad}_{\xi_1}\xi_2}$, the difference between the two orders of multiplication. This agrees with Mathew 2026, Eq. (11), and a numerical test confirms the fourth-order accuracy. In the same test, the formula with the plus sign is only of first order. Leaving the correction out altogether gives second order.`,
        r`**Dividing by zero in a straight rod.** The closed formula for $T_{\mathcal{V}}$ divides by powers of the rotation angle, $\theta^2 \dots \theta^5$. In a straight piece $\theta$ is zero, and the computer returns "not a number". For $\theta < 10^{-3}$, use the first terms of a Taylor series instead.`,
        r`**Using high powers as curves.** With 5 powers of $s$, the bending stiffness is a Hilbert matrix with $\kappa(K) > 10^5$. This slows down or spoils both equilibrium solvers and time stepping. Orthonormal Legendre or Chebyshev polynomials are the better choice.`,
      ],
    },
    {
      quiz: {
        question: r`A rod bends only in a plane, and only its curvature $k_3(X)$ varies along $X$. All rotations are then about the same axis. Can we drop the correction $\mathrm{ad}_{\xi_1}\xi_2$?`,
        answer: r`No. The angular part of the correction vanishes, since $k_1 \times k_2 = 0$ for the curvature vectors at the two points. The linear part does not: $k_1 \times p_2 + p_1 \times k_2 = (k_{3,1} - k_{3,2}) e_3 \times e_1 = (k_{3,1} - k_{3,2}) e_2 \neq 0$. Whenever the curvature varies, even in a plane, the correction is needed for fourth-order accuracy of the position.`,
      },
    },
    {
      quiz: {
        question: "Why is it said that strain coordinates move the geometric nonlinearity from the stiffness matrix to the mass matrix?",
        answer: r`With fixed curves, the deformation $\xi - \xi^*$ is proportional to $q$, so the elastic energy $U = \frac{1}{2}\int (\xi-\xi^*)^\top \Sigma (\xi-\xi^*)\,dX = \frac{1}{2}q^\top K q$ has a constant matrix $K$. The pose $g(q)$, in contrast, depends on $q$ through a chain of matrix exponentials. The kinetic energy $T = \frac{1}{2}\dot{q}^\top M(q)\dot{q}$ therefore has a full mass matrix $M(q)$ that changes with the shape.`,
      },
    },
    {
      quiz: {
        question: r`You double the number of steps $n_p$ along the rod. By what factor does the error at the tip shrink for the fourth-order method, and for a first-order one?`,
        answer: r`By about $2^4 = 16\times$ for the fourth-order method and only $2\times$ for the first-order one. In our numerical test the measured order of the first was above $3.7$.`,
      },
    },
    {
      heading: "Reading further",
      paragraphs: [
        r`Boyer 2021 explains the choice of strain coordinates in §IV (p. 851, Eqs. 18–25) and Remark 5 (p. 852). Renda 2020 introduces the Magnus formula in §II-B (p. 4008, Eq. 5, with the plus sign discussed above) and the strain shapes in §III-A–B (p. 4009, Eqs. 14–16). Mathew 2026, §3.1 (pp. 5–6, Eqs. 10–12), shows how virtual joints and real joints share one calculation.`,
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
    {
      id: 3,
      authors: "A. T. Mathew et al.",
      year: "2026",
      title: "Contact Mechanics of Highly Deformable and Dynamic Robots via Strain-Based Modeling",
      venue: "arXiv:2612.15202v1",
    },
  ],
};
