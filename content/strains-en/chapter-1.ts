import type { Chapter } from "@/lib/types";

const r = String.raw;

export const gvsEnChapter1: Chapter = {
  slug: "chapter-1-chain-to-cosserat-kinematics",
  number: "1",
  title: "From a Chain of Links to a Flexible Rod",
  summary:
    "Cut a flexible arm into more and more short rigid links, and a smooth rod appears. This chapter describes its shape by strain and its motion by velocity, and shows how the two are tied together.",
  published: "Dec 21, 2026",
  updated: "Dec 22, 2026",
  futureRef: r`Two later results grow out of the equation $\eta' = \dot{\xi} - \mathrm{ad}_\xi \eta$ of this chapter: the matrix $J(q, X)$ that turns changes of the robot's coordinates into motion (Chapter 3), and the first half of the recursion that computes the dynamics (Chapter 4).`,
  introLiterature: {
    summary:
      "These sections contain the definitions of pose, strain and velocity, the matrices that change the point of view from one frame to another, and the equation that links space and time.",
    papers: [
      {
        id: 1,
        authors: "F. Renda et al.",
        year: "2020",
        title: "A Geometric Variable-Strain Approach for Static Modeling of Soft Manipulators",
        venue: "IEEE RA-L 5(3), pp. 4006–4013",
        note: r`§II-A (Eqs. 1–3, 6) and Appendices A–B (pp. 4012–4013). In Appendix A we read the printed $\tilde{u}R$ as a misprint for $\tilde{r}R$.`,
      },
      {
        id: 2,
        authors: "F. Boyer, V. Lebastard, F. Candelier, F. Renda",
        year: "2021",
        title: "Dynamics of Continuum and Soft Robots: A Strain Parameterization Based Approach",
        venue: "IEEE T-RO 37(3), pp. 847–863",
        note: "§II (Eqs. 1–2, 6–7) and Appendix A (Eqs. 69–70, p. 861).",
      },
      {
        id: 3,
        authors: "A. T. Mathew et al.",
        year: "2026",
        title: "Contact Mechanics of Highly Deformable and Dynamic Robots via Strain-Based Modeling",
        venue: "arXiv:2612.15202v1",
        note: "§3.1 (Eq. 9) and Appendix A.1 (Eqs. A1, A5, p. 20).",
      },
    ],
  },
  sections: [
    {
      paragraphs: [
        r`Think of a bicycle chain. With ten long links it looks angular; with a thousand tiny ones it looks like a rope. If the links become shorter and shorter while their number grows, the angles at the joints shrink, and what remains is a smooth curve that bends a little at every point.`,
        r`This chapter follows that thought. The pose of the hand of a rigid robot is a product of joint motions, $g = \exp(\widehat{\mathcal{S}}_1 \theta_1) \cdots \exp(\widehat{\mathcal{S}}_N \theta_N)$, where each factor is the motion of one joint: $\mathcal{S}_i$ describes the axis and $\theta_i$ the angle. When the number of links $N$ grows without limit, the joint angles turn into a function $\xi(X)$, the strain at the distance $X$ along the rod.`,
      ],
    },
    {
      heading: "What you will learn",
      paragraphs: [
        r`After this chapter you will be able to read the shape of a rod as a curve of poses $g(X)$, and to read its strain $\xi$ and its velocity $\eta$ as two versions of the same idea: one compares neighbouring cross-sections, the other compares neighbouring moments in time. You will see why the two are linked by one equation, and why that equation has a correction term whenever the rod is bent or twisted.`,
      ],
    },
    {
      heading: "Three facts to keep in mind",
      list: [
        r`**The velocity of a rigid body has six numbers.** If the pose of a body changes in time as $g(t) \in SE(3)$, its velocity seen from the body itself is $\widehat{\eta} = g^{-1}\dot{g}$, with $\eta = [\omega^\top, v^\top]^\top \in \mathbb{R}^6$: three rotation rates $\omega$ and three translation rates $v$. A dot means a rate of change in time. The hat $\widehat{\;\;}$ only rearranges the six numbers into a 4 × 4 matrix, and $(\cdot)^\vee$ undoes this.`,
        r`**A rod depends on two variables.** The pose of a rigid body depends on time $t$. The pose of a cross-section depends on time and also on its place $X \in [0, L]$ along the rod, where $L$ is the length at rest.`,
        r`**The point of view turns as you walk along the rod.** In a bent rod, each cross-section has its own orientation. If you compare the velocities of two neighbours, part of the difference comes only from this change of viewpoint. The term $\mathrm{ad}_\xi \eta$ below accounts for it, much as the Coriolis term does on a rotating platform.`,
      ],
    },
    {
      heading: "1. More links, smaller joints",
      paragraphs: [
        r`Cut a rod of length $L$ into $N$ thin disks of thickness $\Delta X = L/N$. Attach to each disk a small coordinate frame $\mathcal{F}(X_k) = (O, e_1, e_2, e_3)$, with $e_1$ perpendicular to the disk and pointing to the next one. At time $t$, disk $k$ has the pose $g(X_k, t)$ relative to a fixed frame $\mathcal{F}_s$ in the room.`,
        r`When $N$ grows without limit, the row of frames becomes a smooth curve of poses [2](#ref-2). The equation says that the shape of the rod is a function that gives a pose for every $X$, and that each pose combines a rotation $R$ and a position $r$ in one matrix.`,
      ],
      equations: [
        r`\mathcal{C} = \{ g : X \in [0, L] \mapsto g(X) \in SE(3) \}, \qquad g(X, t) = \begin{pmatrix} R(X,t) & r(X,t) \\ 0^\top & 1 \end{pmatrix}`,
      ],
      provenance: {
        kind: "paper",
        paper: "Boyer et al. 2021",
        section: "§II",
        eq: "Eq. (1)",
        page: "p. 849",
        originalNotation: r`The paper scales the length to $X \in [0,1]$; we use the physical distance $X \in [0,L]$, as the other two papers do.`,
      },
    },
    {
      paragraphs: [
        r`Two neighbouring disks are related by a small motion, $g(X + \Delta X) = g(X)\exp(\Delta X\,\widehat{\xi}(X))$. Divide by $\Delta X$ and let it shrink to zero: the result is the first equation below. It says that the strain $\xi$ tells you how the pose changes when you take a small step along the rod. If you know the strain everywhere, you can rebuild the whole shape by adding up these steps.`,
        r`The second equation has the same form, with a small step in time in place of a small step along the rod. It says that the velocity $\eta$ tells you how the pose of one cross-section changes from one moment to the next [1](#ref-1), [2](#ref-2). A prime means a rate of change along $X$, a dot a rate of change in time.`,
      ],
      equations: [
        r`g' = g\,\widehat{\xi} \;\Longleftrightarrow\; \xi = (g^{-1}g')^\vee = \begin{pmatrix} k \\ p \end{pmatrix} \in \mathbb{R}^6`,
        r`\dot{g} = g\,\widehat{\eta} \;\Longleftrightarrow\; \eta = (g^{-1}\dot{g})^\vee = \begin{pmatrix} \omega \\ v \end{pmatrix} \in \mathbb{R}^6`,
      ],
      equationProvenances: [
        {
          kind: "paper",
          paper: "Renda et al. 2020",
          section: "§II-A",
          eq: "Eq. (2)",
          page: "p. 4007",
          originalNotation: r`The paper writes $\xi = (k^\top, u^\top)^\top$; Boyer et al. 2021, Eq. (2) (p. 849), write $\xi = (K^\top, \Gamma^\top)^\top$.`,
        },
        {
          kind: "paper",
          paper: "Boyer et al. 2021",
          section: "§II",
          eq: "Eqs. (2),(6)",
          page: "p. 849",
          originalNotation: r`The paper writes $\eta = (\Omega^\top, V^\top)^\top$ and uses the same hat for 3 × 3 and 4 × 4 matrices.`,
        },
      ],
    },
    {
      paragraphs: [
        r`The six numbers in $\xi = [k_1, k_2, k_3, p_1, p_2, p_3]^\top$ have a direct meaning. The first axis $e_1$ runs along the rod.`,
      ],
      list: [
        r`$k_1$ is the **twist**: how fast the cross-sections rotate about the axis of the rod, in $\mathrm{rad/m}$.`,
        r`$k_2, k_3$ are the **bending curvatures** about $e_2$ and $e_3$, in $\mathrm{rad/m}$.`,
        r`$p_1$ is the **stretch** along the axis. An undeformed straight rod has $p_1 = 1$; a value above 1 means it is pulled longer, a value below 1 that it is compressed.`,
        r`$p_2, p_3$ are the **shear strains**: the cross-section leans relative to the axis. A thin rod hardly does this. The model called a Kirchhoff rod sets $p_2 = p_3 = 0$.`,
      ],
    },
    {
      heading: "2. Changing the point of view",
      paragraphs: [
        r`The same motion looks different from two different places. Suppose you know the velocity of a body as seen from its own frame and want it as seen from another frame. A 6 × 6 matrix $\mathrm{Ad}_g$, the **adjoint** of the pose $g$, makes the conversion. Its companion $\mathrm{Ad}_g^*$ does the same for moments and forces. Below, $\tilde{r}$ is the 3 × 3 matrix that performs the cross product with $r$.`,
        r`The second line gives the versions for a very small change of frame, written with a small letter. For a twist $\mathcal{V}$ with angular part $w$ and linear part $v$, the matrix $\mathrm{ad}_{\mathcal{V}}$ says how quickly the description changes when the frame moves along $\mathcal{V}$. All chapters use these forms, with the angular part first [2](#ref-2), [3](#ref-3).`,
      ],
      equations: [
        r`\mathrm{Ad}_g = \begin{pmatrix} R & 0 \\ \tilde{r}R & R \end{pmatrix}, \quad \mathrm{Ad}_g^* = \mathrm{Ad}_g^{-T} = \begin{pmatrix} R & \tilde{r}R \\ 0 & R \end{pmatrix}`,
        r`\mathrm{ad}_{\mathcal{V}} = \begin{pmatrix} \tilde{w} & 0 \\ \tilde{v} & \tilde{w} \end{pmatrix}, \quad \mathrm{ad}_{\mathcal{V}}^* = -\mathrm{ad}_{\mathcal{V}}^T = \begin{pmatrix} \tilde{w} & \tilde{v} \\ 0 & \tilde{w} \end{pmatrix}`,
      ],
      equationProvenances: [
        {
          kind: "paper",
          paper: "Mathew et al. 2026",
          section: "App. A.1",
          eq: "Eq. (A1)",
          page: "p. 20",
          originalNotation: r`Renda et al. 2020, App. A (p. 4012), print $\tilde{u}R$ in both $\mathrm{Ad}_g$ and $\mathrm{Ad}_g^*$. We read this as a misprint for $\tilde{r}R$, which the other two papers use.`,
        },
        {
          kind: "paper",
          paper: "Boyer et al. 2021",
          section: "App. A",
          eq: "Eq. (70)",
          page: "p. 861",
          originalNotation: r`The paper defines $ad_\Upsilon = \begin{pmatrix}\hat{W}&0\\ \hat{U}&\hat{W}\end{pmatrix}$ and writes $-ad_\xi^T \Lambda$ directly, without a separate symbol $ad^*$.`,
        },
      ],
    },
    {
      heading: "3. How strain and velocity fit together",
      paragraphs: [
        r`Imagine a film of a moving rod. You can look at how the pose changes along the rod in one frame of the film, or at how one cross-section changes from frame to frame. Both describe the same film, so the strain and the velocity cannot be chosen independently.`,
        r`In mathematics, this is the rule that the order of two derivatives does not matter: $(g')^\cdot = (\dot{g})'$. The poses are matrices, however, and the order in which matrices are multiplied does matter. Carrying the rule through therefore leaves one extra term, $\mathrm{ad}_\xi \eta$.`,
        r`The first equation says: the velocity changes along the rod because the strain changes in time, corrected for the change of viewpoint. The second equation adds up all these contributions. The velocity at $X$ is the velocity of the base plus the effect of every changing strain between the base and $X$, each converted to the right frame.`,
      ],
      equations: [
        r`\eta' = \dot{\xi} - \mathrm{ad}_\xi \eta`,
        r`\eta(X, t) = \mathrm{Ad}_{g(X)}^{-1}\!\left(\eta(0, t) + \int_0^X \mathrm{Ad}_{g(s)}\,\dot{\xi}(s, t)\,ds\right)`,
      ],
      equationProvenances: [
        {
          kind: "paper",
          paper: "Renda et al. 2020",
          section: "§II-A",
          eq: "Eq. (3)",
          page: "p. 4007",
          originalNotation: r`Boyer et al. 2021, Eq. (42), row 2 (p. 854), write the same equation as $\eta' = -ad_\xi \eta + \dot{\xi}$.`,
        },
        {
          kind: "paper",
          paper: "Renda et al. 2020",
          section: "§II-B",
          eq: "Eq. (6)",
          page: "p. 4008",
          originalNotation: r`The paper fixes the base ($\eta(0)=0$); we keep $\eta(0,t)$ so that the equation also covers the moving base of Boyer et al. 2021.`,
        },
      ],
      expandables: [
        {
          kind: "math",
          title: r`From $(g')^\cdot = (\dot{g})'$ to $\eta' = \dot{\xi} - \mathrm{ad}_\xi \eta$`,
          subtitle: "Four short steps with matrices",
          paragraphs: [
            r`Step 1. Differentiate $g' = g\widehat{\xi}$ in time: $(g')^\cdot = \dot{g}\widehat{\xi} + g\dot{\widehat{\xi}} = g\widehat{\eta}\widehat{\xi} + g\dot{\widehat{\xi}}$.`,
            r`Step 2. Differentiate $\dot{g} = g\widehat{\eta}$ along the rod: $(\dot{g})' = g'\widehat{\eta} + g\widehat{\eta}' = g\widehat{\xi}\widehat{\eta} + g\widehat{\eta}'$.`,
            r`Step 3. Set both results equal and multiply by $g^{-1}$ from the left: $\widehat{\eta}' = \dot{\widehat{\xi}} - (\widehat{\xi}\widehat{\eta} - \widehat{\eta}\widehat{\xi}) = \dot{\widehat{\xi}} - [\widehat{\xi}, \widehat{\eta}]$. The square bracket is the difference between the two orders of multiplication. Written with six numbers, this is $\eta' = \dot{\xi} - \mathrm{ad}_\xi \eta$.`,
            r`Step 4. Use the identity $\frac{\partial}{\partial X}(\mathrm{Ad}_g \eta) = \mathrm{Ad}_g (\eta' + \mathrm{ad}_\xi \eta) = \mathrm{Ad}_g \dot{\xi}$ (Boyer 2021, App. A, p. 861). Integrate from $0$ to $X$ and multiply by $\mathrm{Ad}_{g(X)}^{-1}$ to obtain the integral form. The line below repeats the identity: seen from the fixed frame, only the changing strain is left.`,
          ],
          equations: [
            r`\frac{\partial}{\partial X}\!\big(\mathrm{Ad}_{g}\eta\big) = \mathrm{Ad}_g\big(\eta' + \mathrm{ad}_\xi \eta\big) = \mathrm{Ad}_g\,\dot{\xi}`,
          ],
          provenance: {
            kind: "derived",
            note: r`From the equality of mixed derivatives and $\frac{d}{dX}\mathrm{Ad}_g = \mathrm{Ad}_g\,\mathrm{ad}_\xi$.`,
          },
        },
      ],
    },
    {
      paragraphs: [
        r`The integral has a familiar relative. In a rigid robot, the velocity of a link is a sum over the joints before it, $\eta = \sum_{i \le X} \mathrm{Ad}_{g_i^{-1} g_X}^{-1} \mathcal{S}_i \dot{q}_i$: each joint adds its own motion. In the rod, every thin slice plays the part of a joint. Its strain rate $\dot{\xi}(s)$ is converted to the fixed frame by $\mathrm{Ad}_{g(s)}$, added up from $0$ to $X$, and converted back to the frame at $X$ by $\mathrm{Ad}_{g(X)}^{-1}$.`,
      ],
    },
    {
      diagram: {
        id: "gvs-en-1-1",
        caption: r`Fig 1.1 · A chain of rigid links next to the smooth rod it approaches. Add links and watch the gap at the tip shrink. Then add twist: the correction $-\mathrm{ad}_\xi \eta$ now also affects the rotation rates $\omega_1$ and $\omega_2$. The panel uses a simplified estimate of the velocity $\eta$.`,
      },
    },
    {
      heading: "Where to find this in the papers",
      table: {
        rows: [
          ["Paper", "Section, equations, page", "Notation and content"],
          ["Renda 2020 [1](#ref-1)", "§II-A, Eqs. (1)–(3), p. 4007", r`$g' = g\widehat{\xi}$ and $\eta' = \dot{\xi} - \mathrm{ad}_\xi\eta$, with the strain written as $(k,u)$`],
          ["Boyer 2021 [2](#ref-2)", "§II, Eqs. (1)–(2),(6)–(7), p. 849; App. A, Eqs. (69)–(70), p. 861", r`Uses $(K,\Gamma)$ and $(\Omega, V)$; states $d\mathrm{Ad}_g/ds = \mathrm{Ad}_g\mathrm{ad}_\Upsilon$`],
          ["Mathew 2026 [3](#ref-3)", "§3.1, Eq. (9), p. 5; App. A.1, Eqs. (A1),(A5), p. 20", r`Uses $\xi = [k^\top, p^\top]^\top$ and gives a closed formula for $\log(g)$`],
        ],
      },
    },
    {
      heading: "Common mistakes",
      list: [
        r`**Copying the adjoint matrix with the wrong letter.** Appendix A of Renda 2020 (p. 4012) prints the lower block of $\mathrm{Ad}_g$ as $\tilde{u}R$, with the strain $u$. We read it as $\tilde{r}R$, with the position $r$. This is the form in the other two papers, and we also checked it numerically.`,
        r`**Applying $\mathrm{Ad}_g$ in the wrong direction.** In our convention, $\mathrm{Ad}_g$ converts a velocity seen from the body into one seen from the fixed frame. To get the velocity at $X$ in its own frame, the integral must be multiplied by the inverse: $\mathrm{Ad}_{g(X)}^{-1} \int_0^X \mathrm{Ad}_{g(s)}\dot{\xi}\,ds$.`,
        r`**Forgetting that $p_1 = 1$ at rest.** An unloaded straight rod does not have $\xi = 0$. It has $\xi^* = [0, 0, 0, 1, 0, 0]^\top$. With $p_1 = 0$ the whole rod would shrink to a point.`,
      ],
    },
    {
      quiz: {
        question: r`A rod has the constant strain $\xi = [0, 0, 0, 1, 0, 0]^\top$ from $0$ to $L$. Where is its tip, and how is it oriented? In symbols, what is $g(L) = \exp(L\widehat{\xi})$?`,
        answer: r`Nothing rotates, so $R = I_3$, and the position is $r = L[1, 0, 0]^\top = [L, 0, 0]^\top$. The rod is straight, has length $L$ and lies along the $x$-axis.`,
      },
    },
    {
      quiz: {
        question: r`A rod bends only in a plane, so the curvature $k = (0,0,k_3)$ and the rotation rate $\omega = (0,0,\omega_3)$ point along the same axis $e_3$. What does the equation $\eta' = \dot{\xi} - \mathrm{ad}_\xi \eta$ say about $\omega_3'$?`,
        answer: r`Because $k \times \omega = 0$, the rotation part becomes $\omega_3' = \dot{k}_3$. The translation part keeps its correction, $-k_3 e_3 \times v - p_1 e_1 \times \omega$: along a curved rod, forward and sideways velocities still mix.`,
      },
    },
    {
      quiz: {
        question: r`A rigid robot has a matrix $J(q)$, the Jacobian, that turns joint rates into the velocity of the hand. Why is $\eta(X) = \mathrm{Ad}_{g(X)}^{-1}\int_0^X \mathrm{Ad}_{g(s)}\dot{\xi}(s)\,ds$ its counterpart for a rod?`,
        answer: r`Write the strain with a few weights, $\xi(s, q) = \Phi_\xi(s)q + \xi^*$ (Chapter 3). Then $\dot{\xi}(s) = \Phi_\xi(s)\dot{q}$, and $\dot{q}$ can be taken out of the integral: $\eta(X) = J(q,X)\dot{q}$ with $J(q,X) = \mathrm{Ad}_{g(X)}^{-1}\int_0^X \mathrm{Ad}_{g(s)}\Phi_\xi(s)\,ds$. The integral over slices takes the place of the sum over joints.`,
      },
    },
    {
      quiz: {
        question: r`Boyer 2021 (§§II–VII) scales the length to $X \in [0, 1]$, but a real beam may have the length $l = 10\text{ m}$. How are the physical curvature $K_{\text{phys}}$ (rad/m) and the scaled curvature $K_{\text{norm}}$ (rad) related?`,
        answer: r`Because $\frac{dg}{ds} = \frac{1}{l}\frac{dg}{dX}$, the scaled strain is $\xi_{\text{norm}} = l\,\xi_{\text{phys}}$, and a straight rod has $p_{1,\text{norm}} = l$. This book avoids the conversion by using the physical distance $X \in [0, L]$ everywhere.`,
      },
    },
    {
      heading: "Reading further",
      paragraphs: [
        r`Boyer 2021 introduces $\mathrm{Ad}_g$ and $\mathrm{ad}_\Upsilon$ with little extra theory in §II (pp. 848–849, Eqs. 1–2, 6) and Appendix A (p. 861, Eqs. 69–70). Renda 2020, §II-A–B (pp. 4007–4008, Eqs. 1–3, 6), is best read next to its Fig. 1, which shows how the frames are oriented. Appendix A.1 of Mathew 2026 (Eqs. A1 and A5, p. 20) collects the same matrices in one place.`,
      ],
    },
  ],
  references: [
    {
      id: 1,
      authors: "F. Renda, C. Armanini, V. Lebastard, F. Candelier, F. Boyer",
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
