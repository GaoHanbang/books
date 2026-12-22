import type { Chapter } from "@/lib/types";

const r = String.raw;

export const gvsEnChapter4: Chapter = {
  slug: "chapter-4-lagrangian-dynamics-and-continuous-rnea",
  number: "4",
  title: "How a Flexible Rod Moves",
  summary:
    "Bend a rod, let go, and it swings. This chapter adds mass and motion to the model, computes the equations with a recursion along the rod, and explains why stretching can make a simulation painfully slow.",
  published: "Dec 21, 2026",
  updated: "Dec 22, 2026",
  futureRef: r`Return to section 3 if a simulation of a soft robot becomes very slow as soon as you allow it to stretch or shear, as in Test 5 of Boyer 2021 (from 4 h 40 min to 32 h 17 min). The matrix $A = M + hD + h^2 K$ given there is one remedy, and Chapter 6 uses it again for contact.`,
  introLiterature: {
    summary:
      "The first paper computes the dynamics with a recursion that runs continuously along the rod. The second replaces it by a recursion over virtual joints and adds a semi-implicit time step.",
    papers: [
      {
        id: 2,
        authors: "F. Boyer, V. Lebastard, F. Candelier, F. Renda",
        year: "2021",
        title: "Dynamics of Continuum and Soft Robots: A Strain Parameterization Based Approach",
        venue: "IEEE T-RO 37(3), pp. 851–854, 857–858, 861–862",
        note: "§§V–VII (Eqs. 26–46), §VIII-B1–B2 (Tests 5 and 6), and Appendices B and C (Table III, Fig. 10).",
      },
      {
        id: 3,
        authors: "A. T. Mathew et al.",
        year: "2026",
        title: "Contact Mechanics of Highly Deformable and Dynamic Robots via Strain-Based Modeling",
        venue: "arXiv:2612.15202v1",
        note: "§3.2–3.3 (Eqs. 13–17, 19, pp. 6–7).",
      },
    ],
  },
  sections: [
    {
      paragraphs: [
        r`Press a plastic ruler against the edge of a table, bend its free end and let go. It swings back, overshoots, and vibrates. The bending stores energy, the moving mass carries it, and the two exchange it many times per second.`,
        r`So far our rod has only stood still. To make it move we need its mass, its velocity and the forces that arise from motion. The equation we will reach looks like the one used for rigid robot arms, $M(q)\ddot{q} + C(q,\dot{q}) + G(q) + Kq = \tau$: mass times acceleration, plus terms for motion and gravity, plus the elastic force, equals the effort of the actuators.`,
      ],
    },
    {
      heading: "What you will learn",
      paragraphs: [
        r`The chapter has four parts. It states the equations of motion, first for a rod whose base can move and then for a clamped one. It computes them in two ways: with a recursion that runs along the rod (Boyer 2021) and with a recursion over virtual joints (Mathew 2026). It tests the result on two beams, checking that energy and momentum are conserved. Finally, it explains why stiff stretching slows down a simulation and how a semi-implicit time step avoids this.`,
      ],
    },
    {
      heading: "1. The equations of motion",
      paragraphs: [
        r`A swimming robot or a beam floating in space has no fixed base. Its state consists of the pose of the base, $g_0(t) \in SE(3)$, and of the strain weights, $q(t) \in \mathbb{R}^n$. Both can accelerate, and each influences the other. Boyer 2021 collects this in the first equation below [2](#ref-2).`,
        r`Read it row by row. The upper row is the balance of the whole body, with a zero on the left because no actuator pushes on the base from outside. The lower row is the balance of the shape, driven by the actuator forces $Q_{ad}$. On the right come mass times acceleration, the external forces such as gravity (index $c$), the forces caused by velocity (index $v$), and the elastic and damping forces $K_{\epsilon\epsilon} q + D_{\epsilon\epsilon} \dot{q}$.`,
        r`If the base is clamped, the upper row disappears. The second equation is what remains: the actuator effort needed for a given motion of the shape.`,
      ],
      equations: [
        r`\begin{pmatrix} 0 \\ Q_{ad} \end{pmatrix} = \begin{pmatrix} \mathcal{M}_0 & M_{0\epsilon} \\ M_{\epsilon 0} & M_{\epsilon\epsilon} \end{pmatrix} \begin{pmatrix} \dot{\eta}_0 \\ \ddot{q} \end{pmatrix} + \begin{pmatrix} F_c(q, g_0) \\ Q_c(q, g_0) \end{pmatrix} + \begin{pmatrix} F_v(q, \dot{q}, \eta_0) \\ Q_v(q, \dot{q}, \eta_0) \end{pmatrix} + \begin{pmatrix} 0 \\ K_{\epsilon\epsilon} q + D_{\epsilon\epsilon} \dot{q} \end{pmatrix}`,
        r`Q_a = M_{\epsilon\epsilon}(q)\,\ddot{q} + Q_v(q, \dot{q}) + Q_c(q) \qquad (\text{clamped } g_0 = I_4, \;\eta_0 = \dot{\eta}_0 = 0)`,
      ],
      equationProvenances: [
        {
          kind: "paper",
          paper: "Boyer et al. 2021",
          section: "§V",
          eq: "Eq. (26)",
          page: "p. 851",
          originalNotation: r`Used together with $\dot{g}_0 = g_0 \hat{\eta}_0$. The upper 6 rows are the balance of forces and moments in the base frame $\mathcal{F}_0$, the lower $n$ rows the forces in shape space.`,
        },
        {
          kind: "paper",
          paper: "Boyer et al. 2021",
          section: "§VI Remark 7",
          eq: "Eq. (39)",
          page: "p. 853",
        },
      ],
    },
    {
      heading: "2. Computing the mass matrix by asking questions",
      paragraphs: [
        r`The mass matrix $M(q)$ depends on the shape through a long chain of matrix exponentials, and writing it out as a formula is not practical (Boyer 2021, Remark 6, p. 852). There is a trick, known for rigid robots since 1982 as the **Walker–Orin method**. Suppose you have a routine that answers one question: for a given shape, velocity and acceleration, what effort is needed? This is called **inverse dynamics** (IDM in the papers).`,
        r`Now ask the routine with zero velocity, no gravity and an acceleration of 1 in a single coordinate. The answer is one column of the mass matrix. Repeat this for each coordinate, and the matrix is complete [2](#ref-2).`,
      ],
    },
    {
      paragraphs: [
        r`The routine itself has two passes, like the Newton–Euler recursion for rigid robots (often called RNEA, recursive Newton–Euler algorithm), where they run from link to link. Here they run continuously along $X$. The first equation is the pass from the base to the tip. It computes the pose, the velocity and the acceleration of each cross-section; its first two rows are the equations of Chapter 1.`,
        r`The second equation is the pass from the tip back to the base. It adds up the forces that each slice needs for its motion, where $\mathcal{M}$ is the mass and inertia of a section. The integral on the right then projects these internal forces onto the chosen strain shapes and gives the effort $Q_a$.`,
      ],
      equations: [
        r`\frac{d}{dX}\begin{pmatrix} g \\ \eta \\ \dot{\eta} \end{pmatrix} = \begin{pmatrix} g\widehat{\xi} \\ -\mathrm{ad}_\xi \eta + B\dot{\xi}_a \\ -\mathrm{ad}_\xi \dot{\eta} - \mathrm{ad}_{B\dot{\xi}_a}\eta + B\ddot{\xi}_a \end{pmatrix} \qquad (X: 0 \to L)`,
        r`\Lambda' = \mathrm{ad}_\xi^\top \Lambda + \mathcal{M}\dot{\eta} - \mathrm{ad}_\eta^\top \mathcal{M}\eta - \bar{\mathcal{F}} \qquad (X: L \to 0), \qquad Q_a = -\int_0^L \Phi^\top B^\top \Lambda\,dX`,
      ],
      equationProvenances: [
        {
          kind: "paper",
          paper: "Boyer et al. 2021",
          section: "§VII-B",
          eq: "Eq. (42)",
          page: "p. 854",
          originalNotation: r`For the computation the paper replaces $R$ by a unit quaternion $Q$ (Appendix B, pp. 861–862).`,
        },
        {
          kind: "paper",
          paper: "Boyer et al. 2021",
          section: "§VII-B & C",
          eq: "Eqs. (41),(46)",
          page: "pp. 853–854",
          originalNotation: r`Written on the scaled length $X \in [0,1]$. When integrating backwards with step $-h$, use $dQ_a/dX = +\Phi^T B^T \Lambda$, so that $Q_a(0) = -\int_0^L \Phi^T B^T \Lambda\,dX$.`,
        },
      ],
      expandables: [
        {
          kind: "math",
          title: "The Walker–Orin method in four steps, and the version with virtual joints",
          subtitle: r`Two routes to the same mass matrix $M(q)$`,
          paragraphs: [
            r`Step 1: call $\mathrm{IDM}(q, 0, 0, g_0, 0, 0)$ to get the gravity and external terms $(F_c, Q_c)$. Step 2: call $\mathrm{IDM}(q, \dot{q}, 0, g_0, \eta_0, 0) - (F_c, Q_c)$ to get the velocity terms $(F_v, Q_v)$. Steps 3 and 4: set one entry of $\dot{\eta}_0$ or of $\ddot{q}$ to 1, written $\delta_i$ and $\delta_\alpha$, and subtract $(F_c, Q_c)$. The equation below is step 4, which yields one column of $M$.`,
            r`Mathew 2026 (§3.2, Eqs. 13–17, pp. 6–7) concentrates the mass of the rod at the ends of the virtual joints, with weights $\mathcal{M}_{\alpha,1} = w_{\alpha+1}\overline{\mathcal{M}}(X_{\alpha+1})$. The standard recursion for rigid robots can then be used, without solving a differential equation inside it. In our numerical comparison the two mass matrices agreed to within $1.5\%$.`,
          ],
          equations: [
            r`\begin{pmatrix} M_{0\epsilon}^{(\alpha)} \\ M_{\epsilon\epsilon}^{(\alpha)} \end{pmatrix} = \mathrm{IDM}(q, 0, \delta_\alpha, g_0, 0, 0) - \begin{pmatrix} F_c \\ Q_c \end{pmatrix}`,
          ],
          provenance: {
            kind: "paper",
            paper: "Boyer et al. 2021",
            section: "§VI",
            eq: "Eq. (37)",
            page: "p. 853",
          },
        },
      ],
    },
    {
      heading: "3. Why stretching slows everything down",
      paragraphs: [
        r`Boyer 2021 (Test 5, pp. 857–858) reports a telling experiment. A beam of $10\,\mathrm{m}$ is bent, released, and simulated under gravity with ODE45, a standard solver in MATLAB. With 3 bending shapes the calculation takes 4 h 40 min. Adding 1 shape for stretching raises this to 32 h 17 min, although the motion looks the same (Fig. 5 of the paper).`,
        r`The reason is that a beam resists stretching far more than bending: $EA$ is larger than $EI/L^2$ by orders of magnitude. Stretching therefore vibrates very fast and with a tiny amplitude. ODE45 is an **explicit** solver: it predicts the next state from the current one only, and it must take steps short enough to follow the fastest vibration, even if nobody can see it. Such a problem is called **stiff**.`,
        r`Mathew 2026 (§3.3, Eq. 19, p. 7) uses the fact that $K$ and the damping matrix $D$ are constant when the strain shapes are fixed. Its time step is **semi-implicit** (IMEX, implicit–explicit). The elastic and damping forces are evaluated at the end of the step, which keeps them stable, and everything else at the beginning. This assumes that everything else changes slowly compared with the step (§3.3, p. 7). The equation below shows the step. The first part finds the new velocity by solving one linear system with the matrix $A$, and the second moves the coordinates forward by the step length $h$.`,
      ],
      equations: [
        r`\underbrace{(M + hD + h^2 K)}_{A}\,\dot{q}^{\mathrm{f}} = M\dot{q}_n + h\,(Bu + F - K q_n), \qquad q_{n+1} = q_n + h\,\dot{q}_{n+1}`,
      ],
      provenance: {
        kind: "paper",
        paper: "Mathew et al. 2026",
        section: "§3.3",
        eq: "Eq. (19)",
        page: "p. 7",
        originalNotation: r`$Bu$ is the effort of the actuators; $F(q, \dot{q})$ collects gravity, velocity-dependent and external forces. $\dot{q}^{\mathrm{f}}$ is the new velocity before contact is taken into account (Chapter 6).`,
      },
    },
    {
      diagram: {
        id: "gvs-en-4-1",
        caption: "Fig 4.1 · Two recorded simulations. In the first, a clamped beam is bent and released. A chain of 10 rigid links, drawn for comparison, soon moves differently. The plot shows kinetic and potential energy trading places while their sum drifts by only 0.00069%. In the second, a beam flies freely. After the push ends at 5 s, its total momentum stays practically constant.",
      },
    },
    {
      heading: "Where to find this in the papers",
      table: {
        rows: [
          ["Paper", "Section, figures, page", "Main numbers"],
          ["Boyer 2021 [2](#ref-2)", "§VIII-B1 Test 5, Figs. 4–5, 10, Table III, pp. 857–858, 862", r`Error against the finite element method $e_1 = 4\%$; nearly converged with 3 bending shapes; 1 stretching shape raises the computing time from 4 h 40 min to 32 h 17 min`],
          ["Boyer 2021 [2](#ref-2)", "§VIII-B2 Test 6, Figs. 6–7, Table III, pp. 858, 862", r`Flying beam, against the finite element results of Simo and Vu-Quoc: $e_1 = 3.7\%$; converged with 3 shapes per strain`],
          ["Mathew 2026 [3](#ref-3)", "§3.2–3.3, Eqs. (13)–(19), pp. 6–7", r`Recursion over virtual joints with concentrated masses, and the semi-implicit step with $A = M + hD + h^2 K$`],
        ],
      },
    },
    {
      heading: "Common mistakes",
      list: [
        r`**The sign of $Q_a$ in the backward pass.** Appendix B of Boyer 2021 (p. 862) writes $\frac{dQ_a}{dX} = -\Phi^\top B^\top \Lambda$. Integrated from $X=L$ back to $X=0$, this gives $Q_a(0) = Q_a(L) + \int_L^0 (-\Phi^\top B^\top \Lambda)\,dX = +\int_0^L \Phi^\top B^\top \Lambda\,dX$, the opposite sign of Eq. (46). We read it as a slip and use the plus sign in the differential equation. A good test is whether the assembled $M(q)$ is symmetric and positive definite; with our choice it is.`,
        r`**Expecting a semi-implicit step to conserve energy.** The terms $h^2 K$ and $hD$ damp the motion a little, and more so for large steps $h$. This is welcome in a simulation with contact and misleading in a test of energy conservation. For such a test, use an accurate solver such as RK45 or Radau with tight tolerances.`,
        r`**Judging a model by its number of coordinates.** The paper reports that Test 5 has nearly converged with 3 bending shapes, measured by the curvature averaged over the rod and over time. The position of the tip is more sensitive. In our own run, shown in Fig 4.1, a fourth shape moves the tip of the 10 m beam by up to 2.87 m, and the chain of 10 rigid links ends up as far as 7.5 m from the strain model. Three shapes show the general motion, and a precise tip position needs more.`,
      ],
    },
    {
      quiz: {
        question: r`A robot has a free base and $n$ strain weights. How often must the inverse dynamics routine be called in each time step to assemble all the terms?`,
        answer: r`$1 + 1 + 6 + n = n + 8$ times: once for gravity and external forces $(F_c, Q_c)$, once for the velocity terms $(F_v, Q_v)$, 6 times for the accelerations of the base, and $n$ times for the accelerations of the shape. With a clamped base ($g_0 = I_4$) it is $n + 2$.`,
      },
    },
    {
      quiz: {
        question: r`In Test 6 of Boyer 2021, a beam flies through empty space after a push that ends at $t = 5\,\mathrm{s}$. Which quantities must stay constant from then on?`,
        answer: r`The total linear momentum $p_{\mathrm{tot}}$ and the total angular momentum $\sigma_{\mathrm{tot}}$, measured in the fixed frame, because no external force or torque acts for $t > 5\,\mathrm{s}$. Measured in the frame of the tumbling beam, their components keep changing.`,
      },
    },
    {
      quiz: {
        question: r`Why can the matrix $A = M + hD + h^2 K$ include the stiffness of the rod at almost no extra cost?`,
        answer: r`With fixed strain shapes, $K$ and $D$ are constant and symmetric; they do not depend on $q$. Moving $K q_{n+1} = K q_n + h K \dot{q}_{n+1}$ to the left-hand side therefore needs only a matrix addition. Nothing has to be differentiated again, and fast stretching vibrations no longer limit the length of the step.`,
      },
    },
    {
      heading: "Reading further",
      paragraphs: [
        r`Boyer 2021 develops the recursion in §§VI–VII (pp. 852–854, Eqs. 32–46), with the details for programming in Appendix B (pp. 861–862). The beam tests are in §VIII-B1–B2 (pp. 857–858, Figs. 4–7) and Table III (p. 862). Mathew 2026, §3.2–3.3 (pp. 6–7, Eqs. 13–19), shows how the later method avoids solving a differential equation inside every step.`,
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
