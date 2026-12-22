import type { Chapter } from "@/lib/types";

const r = String.raw;

export const rrlChapter8: Chapter = {
  slug: "chapter-8-dexterous-manipulation",
  number: "8",
  title: "Hands That Feel",
  published: "Dec 8, 2026",
  updated: "Dec 22, 2026",
  summary:
    "Touching is harder than moving. This chapter explains when a grasp holds, how a robot hand turns a cube with its fingers, how a peg finds its way into a narrow hole, how a fingertip feels that something is slipping, and how many learners improve by copying the best one.",
  futureRef:
    r`When you read about a new robot hand, four questions help. Does the grasp hold with some reserve, $r_\epsilon > 0$ [2](#ref-2)? Can the robot feel what its cameras cannot see [7](#ref-7), [15](#ref-15)? Can it choose how stiff or soft it is, $(x^{\text{des}}, K_p)$ [11](#ref-11), [12](#ref-12)? And what prevents the simulated robot from using errors of the simulator, such as parts that pass through each other [12](#ref-12)?`,
  introLiterature: {
    summary:
      "Seven works about grasping, turning and joining, from the theory of a stable grasp to robots that assemble small parts.",
    papers: [
      {
        id: 2,
        authors: "Carlo Ferrari, John Canny",
        year: "1992",
        title: "Planning Optimal Grasps",
        venue: "IEEE ICRA 1992",
        note: "Defined how good a grasp is: the size of the strongest disturbance, from any direction, that it can still resist.",
      },
      {
        id: 4,
        authors: "OpenAI, Ilge Akkaya, Marcin Andrychowicz, Maciek Chociej, Mateusz Litwin, et al.",
        year: "2019",
        title: "Solving Rubik's Cube with a Robot Hand",
        venue: "arXiv:1910.07113",
        url: "https://arxiv.org/abs/1910.07113",
        note: "Trained a robot hand with five fingers under ever wider random conditions, until it could turn a Rubik's Cube in reality.",
      },
      {
        id: 6,
        authors: "Ankur Handa, Arthur Allshire, Viktor Makoviychuk, Aleksei Petrenko, Ritvik Singh, et al.",
        year: "2023",
        title: "DeXtreme: Transferring Agile In-Hand Manipulation from Simulation to Reality",
        venue: "IEEE ICRA 2023",
        note: "Moved the simulation from large clusters of computers to graphics cards, and trained a hand to turn cubes on a single card.",
      },
      {
        id: 7,
        authors: "Haozhi Qi, Ashish Kumar, Roberto Calandra, Yi Ma, Jitendra Malik",
        year: "2022",
        title: "In-Hand Object Rotation via Rapid Motor Adaptation (Hora)",
        venue: "CoRL 2022",
        note: "Showed that a hand can turn many different objects without any camera, by feeling how its joints lag behind the commands.",
      },
      {
        id: 9,
        authors: "Aleksei Petrenko, Arthur Allshire, Gavriel State, Ankur Handa, Viktor Makoviychuk",
        year: "2023",
        title: "DexPBT: Scaling up Dexterous Manipulation for Hand-Arm Systems with Population Based Training",
        venue: "RSS 2023",
        note: "Trained many learners at the same time. The weaker ones copy the better ones and change their settings a little.",
      },
      {
        id: 11,
        authors: "Yashraj Narang, Kier Storey, Iretiayo Akinola, Miles Macklin, Philipp Reist, et al.",
        year: "2022",
        title: "Factory: Fast Contact for Robotic Assembly",
        venue: "RSS 2022",
        note: "Made the simulation of tight contacts, such as a nut on a bolt, fast enough for learning, and combined it with a soft arm control.",
      },
      {
        id: 12,
        authors: "Bingjie Tang, Michael A. Lin, Iretiayo Akinola, Ankur Handa, Gaurav S. Sukhatme, Fabio Ramos, Dieter Fox, Yashraj Narang",
        year: "2023",
        title: "IndustReal: Transferring Contact-Rich Assembly Tasks from Simulation to Reality",
        venue: "RSS 2023",
        note: "Gave less weight to simulated steps in which parts pass through each other, and transferred the insertion of tight parts to a real robot.",
      },
    ],
  },
  sections: [
    {
      paragraphs: [
        "*Put your hand in your pocket and find the key among the coins. You turn it, take it between two fingers, and you know at once if it begins to slip. You need no eyes for this. For a robot, moving a hand through the air is easy. The difficult part begins when something is touched.*",
      ],
    },
    {
      heading: "What this chapter covers",
      paragraphs: [
        r`As long as a robot arm moves through free space, small errors do little harm. This changes when it touches something [1](#ref-1), [11](#ref-11). Suppose, as an example, that a peg has to go into a hole with $0.2\text{ mm}$ of play, and the camera is wrong by $2\text{ mm}$. A stiff arm presses on regardless. Within milliseconds the force exceeds $50\text{ N}$, and the peg breaks or jumps across the table.`,
        r`We begin with a question that every hand has to answer: when does a grasp hold? The tools are the **grasp matrix** $G \in \mathbb{R}^{6 \times 3k}$, the **friction cone**, and a measure of quality by Ferrari and Canny [1](#ref-1), [2](#ref-2). Then we let a hand turn an object with its fingers, with the systems Dactyl [3](#ref-3), [4](#ref-4), DeXtreme [6](#ref-6) and Hora [7](#ref-7).`,
        r`Section 3 is about pushing a peg into a narrow hole. The robot learns to be soft or stiff at the right moment, $(x^{\text{des}}, K_p)$ [11](#ref-11), [12](#ref-12). In Section 4 the fingertips learn to feel, with sensors such as **GelSight** [13](#ref-13), [14](#ref-14), and hold a fragile object with a force between $mg/(2\mu)$ and $F_{\text{crush}}$. At the end, many learners work side by side and copy from the best [9](#ref-9), [10](#ref-10).`,
      ],
    },
    {
      heading: "1. When does a grasp hold?",
      paragraphs: [
        r`Imagine an object held by $k$ fingertips at the points $p_1, \dots, p_k \in \mathbb{R}^3$. At each point the direction $\hat{n}_i$ points into the object. Each finger exerts a force $f_i \in \mathbb{R}^3$. One part of it, $f_{n,i} \ge 0$, presses into the object, and the other part, $f_{t,i} \perp \hat{n}_i$, pulls along the surface. A force away from the center also turns the object, like a push at the edge of a door ($p_i \times f_i$).`,
        r`The **grasp matrix** $G \in \mathbb{R}^{6 \times 3k}$ adds up all forces and turning effects [1](#ref-1). The sum $w$ is called a **wrench**. The conditions on the right say that a finger can only press, and that friction limits the sideways force:`,
      ],
      equations: [
        r`w = \begin{bmatrix} f_{\text{net}} \\ \tau_{\text{net}} \end{bmatrix} = G f = \sum_{i=1}^k \begin{bmatrix} I_3 \\ [p_i]_\times \end{bmatrix} f_i, \qquad \|f_{t,i}\|_2 \le \mu\, f_{n,i}, \quad f_{n,i} \ge 0`,
      ],
    },
    {
      paragraphs: [
        r`Here $[p_i]_\times$ is just another way of writing the product $[p_i]_\times f_i = p_i \times f_i$, and $\mu$ is the friction coefficient, small for ice and large for rubber. All forces that a finger can exert without slipping form a cone around the direction $\hat{n}_i$, with the half-angle $\theta_{\text{fric}} = \arctan(\mu)$. This is the **friction cone**. And a finger **cannot pull**: with $f_{n,i} < 0$ it would lose contact.`,
        r`When can the fingers resist *every* disturbance, such as weight, a bump or a twist? This property is called **force closure**. For each finger we take the edges of its friction cone and write down the wrenches they produce, $\mathcal{W} = \{w_{i,m}\}$. Then we stretch a skin around all of them, the **convex hull** $\operatorname{conv}(\mathcal{W})$. The grasp holds if zero lies inside this shape, because then the fingers can answer a push from any side [1](#ref-1), [2](#ref-2):`,
      ],
      equations: [
        r`0 \in \operatorname{int}\!\big(\operatorname{conv}(\mathcal{W})\big), \qquad r_\epsilon = \min_{u \in \partial \operatorname{conv}(\mathcal{W})} \|u\|_2`,
      ],
    },
    {
      paragraphs: [
        r`The number $r_\epsilon$ is the quality measure of **Ferrari and Canny** [2](#ref-2). It is the radius of the largest ball around zero that still fits into the shape, and tells us how strong a disturbance may be, whatever its direction. If zero lies *outside* ($r_\epsilon < 0$), there is at least one direction in which the fingers can do nothing, and the object slips out.`,
        r`An example with numbers: two fingers hold a block of $100\text{ mm}$ width ($R = 0.05\text{ m}$) at the opposite points $(+0.05, 0)$ and $(-0.05, 0)$. The friction is $\mu = 0.40$, so each cone has the half-angle $\arctan 0.40 = 21.8^\circ$. The line between the fingers lies in the middle of both cones, and the grasp holds. Now one finger moves up by $25\text{ mm}$. The line tilts by $\arctan(0.025 / 0.10) = 14.0^\circ$, still less than $21.8^\circ$. But at $42\text{ mm}$ it tilts by $\arctan(0.042/0.10) = 22.8^\circ$. It leaves the cones, and the block jumps out sideways [1](#ref-1), [2](#ref-2).`,
      ],
      expandables: [
        {
          kind: "math",
          title: "How the quality of a grasp is calculated",
          subtitle: "Round friction cones become pyramids, and a question about forces becomes a question about shapes",
          paragraphs: [
            r`A round cone $\|f_{t,i}\|_2 \le \mu f_{n,i}$ has infinitely many edges. For the calculation it is replaced by a pyramid with $m$ edges. In two dimensions $m = 2$ edges are exact, $\hat{n}_i \pm \mu \hat{t}_i$. In three dimensions $m = 8$ is common.`,
            r`Each edge $e_{i,j}$ gives a wrench $w_{i,j} = [e_{i,j}^\top,\; (p_i \times e_{i,j})^\top / \lambda_{\text{rad}}]^\top$, where the length $\lambda_{\text{rad}}$ makes turning effects comparable with forces. The convex hull $\mathcal{H} = \operatorname{conv}(\{w_{i,j}\})$ has flat faces $a_\ell^\top w \le b_\ell$. The grasp holds if all $b_\ell > 0$, and its quality is the distance from zero to the nearest face, $r_\epsilon = \min_\ell b_\ell / \|a_\ell\|_2$ [2](#ref-2):`,
          ],
          equations: [
            r`f_i = \sum_{j=1}^{m} \alpha_{i,j} e_{i,j}, \quad \alpha_{i,j} \ge 0, \qquad \sum_{i,j} \alpha_{i,j} \le 1 \;\Longrightarrow\; r_\epsilon = \min_{\ell} \frac{b_\ell}{\|a_\ell\|_2}`,
          ],
          list: [
            r`**How many fingers are needed?** In two dimensions, with friction ($\mu > 0$), $k = 2$ opposite fingers are enough. Without friction ($\mu = 0$) at least $k \ge 4$ are needed.`,
            "**Why turning an object is delicate:** when finger 3 of a hand is lifted, fingers 1 and 2, perhaps with the help of the palm, must hold the object alone until finger 3 has found a new place [3](#ref-3), [7](#ref-7).",
          ],
        },
      ],
    },
    {
      diagram: {
        id: "rrl-8-1",
        caption:
          "Drag the fingers along the edge of the object. The cones show in which directions each finger can push without slipping. On the right, the grasp holds as long as the zero point lies inside the coloured shape. Try two fingers, less friction, or fingers that are not opposite each other.",
      },
    },
    {
      quiz: {
        question:
          r`Two fingers hold a block of width $w = 0.08\text{ m}$ from both sides. The friction is $\mu = 0.35$. The right finger is moved up by $\Delta y = 0.035\text{ m}$. Does the grasp still hold?`,
        answer:
          r`No. The line between the fingers is tilted by $\arctan(\Delta y / w) = \arctan(0.035 / 0.08) = \arctan(0.4375) \approx 23.6^\circ$. With $\mu = 0.35$ the friction cone has a half-angle of only $\arctan(0.35) \approx 19.3^\circ < 23.6^\circ$. The line lies outside the cones ($r_\epsilon < 0$), and the block slips [1](#ref-1), [2](#ref-2).`,
      },
    },
    {
      heading: "2. Turning an object with the fingers",
      paragraphs: [
        r`Turn a pen in one hand. Some fingers hold it while another one lets go, moves on and takes hold again. This is called **finger gaiting**, because it resembles walking. A robot hand that should bring an object into a given orientation $\mathbf{q}_{\text{goal}}$ has to learn the same [3](#ref-3), [4](#ref-4).`,
        "**Dactyl** by OpenAI [3](#ref-3), [4](#ref-4) showed that PPO can discover finger gaiting by itself, on a hand with 24 joints, and in the end even turned a Rubik's Cube. For this it needed huge clusters of computers and **automatic domain randomization (ADR)**, which makes the training conditions more varied as the policy improves [4](#ref-4). **DeXtreme** by NVIDIA [6](#ref-6) moved the simulation to graphics cards with **Isaac Gym** [5](#ref-5). With thousands of hands in parallel, the training no longer needed a computing center, and the policy worked on a real Allegro Hand.",
        "Both systems needed several cameras to follow the object. But when fingers close around a small cube, the cameras cannot see it half of the time. **Hora** (Qi et al. [7](#ref-7)) works without cameras. It uses **rapid motor adaptation (RMA)**, the teacher and student idea from Chapters 5 and 7.",
        r`**The teacher** $\pi_{\text{teach}}(a_t \mid o_t, e_t)$ is told everything about the object: its mass $m$, size, center of mass and friction $\mu$, summarized in a few numbers $z_t = E_\psi(e_t)$.`,
        r`**The student** has to estimate these numbers, $\hat{z}_t = \phi_{\text{adapt}}(q_{t-H:t}, a_{t-H:t-1})$, from the last $H \approx 30$ joint positions and commands. If the object is heavier or more slippery, the joints follow the commands with a slightly different delay. From this delay, the student learns what it holds, and turns the object without seeing it [7](#ref-7), [15](#ref-15).`,
      ],
      expandables: [
        {
          kind: "reading",
          title: "From Dactyl to Hora",
          subtitle: "Four works on robot hands that turn objects",
          papers: [
            {
              authors: "OpenAI, Ilge Akkaya, Marcin Andrychowicz, Maciek Chociej, et al.",
              year: "2019",
              title: "Solving Rubik's Cube with a Robot Hand",
              venue: "arXiv:1910.07113",
              url: "https://arxiv.org/abs/1910.07113",
              takeaway: "With ever more varied training conditions, finger gaiting appeared by itself, and the hand could turn a Rubik's Cube.",
            },
            {
              authors: "Ankur Handa, Arthur Allshire, Viktor Makoviychuk, Aleksei Petrenko, et al.",
              year: "2023",
              title: "DeXtreme: Transferring Agile In-Hand Manipulation from Simulation to Reality",
              venue: "IEEE ICRA 2023",
              takeaway: "Trained an Allegro Hand in thousands of parallel simulations to turn cubes quickly. During training, the critic knew more than the actor.",
            },
            {
              authors: "Haozhi Qi, Ashish Kumar, Roberto Calandra, Yi Ma, Jitendra Malik",
              year: "2022",
              title: "In-Hand Object Rotation via Rapid Motor Adaptation (Hora)",
              venue: "CoRL 2022",
              takeaway: "Turned unknown objects of different shape and weight without cameras, using only the joints of the hand.",
            },
            {
              authors: "Tao Chen, Megha Tippur, Siyang Wu, Vikash Kumar, Edward Adelson, Pulkit Agrawal",
              year: "2023",
              title: "Visual Dexterity: In-Hand Reorientation of Novel and Complex Object Shapes",
              venue: "Science Robotics",
              takeaway: "Turned objects of new and complicated shapes, using point clouds from a depth camera and gravity that increased step by step.",
            },
          ],
        },
      ],
    },
    {
      diagram: {
        id: "rrl-8-2",
        caption:
          "Three fingers turn a cube towards the small axes marked as the goal; drag the scene to turn it. The teacher knows weight and friction, the student has to feel them, and the third policy does not adapt. Change weight and grip and compare how much of the turn remains. This is a simplified model.",
      },
    },
    {
      quiz: {
        question:
          r`Hora has no camera, no touch sensors and no information about the weight. How does it notice that a plastic cube of $40\text{ g}$ was replaced by a steel cube of $180\text{ g}$?`,
        answer:
          r`By the delay of its own joints. A simple controller, $\tau = K_p(q^{\text{des}} - q) - K_d\dot{q}$, moves them. With a heavier or more slippery cube, the measured positions $q_{t-H:t}$ follow the commands $q^{\text{des}}_{t-H:t}$ differently. From about $30$ steps of this, the module $\phi_{\text{adapt}}$ estimates weight and friction as $\hat{z}_t$, and the hand presses harder [7](#ref-7).`,
      },
    },
    {
      heading: "3. A peg in a narrow hole",
      paragraphs: [
        r`Now an arm should push a steel peg of $12\text{ mm}$ into a hole of $12.2\text{ mm}$, a play of only $0.2\text{ mm}$. The camera may be wrong by $\pm 3.0\text{ mm}$. A stiff arm moves straight down to the estimated place and hits the rim. How hard does it press? The control behaves like a spring, so $F = K_p \Delta x = 2000 \times 0.003 = 6\text{ N}$. With the stiffness of an industrial robot ($K_p = 15{,}000\text{ N/m}$) it is **$45\text{ N}$**, and the robot stops with an error or the peg gets stuck.`,
        "What would you do with a key in the dark? You hold it loosely, feel your way around the keyhole, and press only when it is in. **Factory** (Narang et al. [11](#ref-11)) and **IndustReal** (Tang et al. [12](#ref-12)) taught robots something similar, with two ideas.",
        r`**The first idea is a changeable stiffness.** The policy chooses not only where the arm should go, $\Delta x^{\text{des}}$, but also how stiff it is in each direction, $K_p \in [K_{\min}, K_{\max}]$. While searching for the hole, it is soft to the sides ($K_{p,xy} \approx 120\text{ N/m}$). The forces stay at about $2\text{–}8\text{ N}$, and the slanted rim of the hole guides the peg inside. Then it becomes stiff in the vertical direction $K_{p,z}$ and pushes the peg down [11](#ref-11), [12](#ref-12). The formula describes this artificial spring with its damping $K_d = 2\sqrt{K_p}$:`,
      ],
      equations: [
        r`F_{\text{cmd}} = K_p \odot (x^{\text{des}} - x) - 2\sqrt{K_p} \odot \dot{x}, \qquad K_p = \operatorname{diag}(K_{p,x}, K_{p,y}, K_{p,z}, K_{p,\text{rot}}), \qquad \tau_{\text{cmd}} = J(q)^\top F_{\text{cmd}}`,
      ],
    },
    {
      paragraphs: [
        "**The second idea prevents cheating.** Simulators calculate contact with **signed distance fields (SDF)**, which say how far each point is from a surface. Small errors allow the peg to sink a little into the wall. A learning robot soon discovers that it can push straight through the steel. But if we punish every such contact severely from the beginning, the robot avoids the hole altogether and learns nothing.",
        r`**IndustReal** [12](#ref-12) therefore uses a **simulation-aware policy update (SAPU)**. It measures how deep the parts are inside each other, $d_{\text{pen}}(s_t)$, and gives such steps less weight in learning, $w_{\text{SAPU}} = \exp(-\beta\, \max(0, d_{\text{pen}} - \delta_0))$. During the training the walls also become harder. The program shows both ideas [11](#ref-11), [12](#ref-12):`,
      ],
      code: {
        language: "python",
        content: `import torch

def variable_impedance_wrench(
    x: torch.Tensor, x_dot: torch.Tensor,
    delta_x: torch.Tensor, kp_raw: torch.Tensor,
    kp_min: float = 80.0, kp_max: float = 1200.0,
) -> torch.Tensor:
    # kp_raw in [-1, 1] from tanh policy head -> [kp_min, kp_max]
    kp = kp_min + 0.5 * (kp_raw + 1.0) * (kp_max - kp_min)
    kd = 2.0 * torch.sqrt(kp)  # critical damping ratio zeta = 1.0
    x_des = x + delta_x
    return kp * (x_des - x) - kd * x_dot

def sapu_policy_loss(
    logp: torch.Tensor, old_logp: torch.Tensor, adv: torch.Tensor,
    sdf_penetration: torch.Tensor, beta: float = 1500.0, clip_eps: float = 0.2,
) -> torch.Tensor:
    # Exponentially suppress PPO updates on unphysical SDF interpenetration
    w_sapu = torch.exp(-beta * torch.clamp(sdf_penetration, min=0.0))
    ratio = torch.exp(logp - old_logp)
    surr1 = ratio * adv
    surr2 = torch.clamp(ratio, 1.0 - clip_eps, 1.0 + clip_eps) * adv
    return -(w_sapu * torch.min(surr1, surr2)).mean()`,
      },
      expandables: [
        {
          kind: "math",
          title: "Why a tilted peg gets stuck",
          subtitle: "Two points of contact, friction, and why a soft arm helps",
          paragraphs: [
            r`You may know this from a drawer that jams when you pull it on one side. A peg of diameter $d$ that is tilted by the angle $\theta$ in a hole of diameter $D = d + c$ touches the walls at two opposite points (play $c = 0.2\text{ mm}$). This happens at a depth of $L_{\text{in}} \approx c / \theta$. If the sideways turning effect is too large compared with the push, more than $L_{\text{in}} / (\mu d)$, friction holds the peg, however hard we press.`,
            r`A soft arm avoids this. If the wrist feels a sideways force, it lowers the stiffness $(K_{p,xy}, K_{p,\text{rot}})$, and the wall itself straightens the peg, $\theta \to 0$ [11](#ref-11), [12](#ref-12). The formula gives the limiting angle and compares the forces of a stiff and a soft arm:`,
          ],
          equations: [
            r`\theta_{\text{lock}} \le \frac{c}{\mu\, d}, \qquad F_{\text{jam}} \propto K_{p,xy}\,\delta x_{\text{err}} \quad (\text{stiff}) \;\longrightarrow\; K_{p,xy}^{\text{RL}} \ll K_{p,xy}^{\text{stiff}} \quad (\text{compliant search})`,
          ],
          list: [
            r`**Small targets that add up (PLAI, policy-level action integrator):** IndustReal moves the target by small steps $\Delta x^{\text{des}} \in [-1, 1]\text{ mm}$ and adds them up, so that friction cannot stop the peg shortly before the bottom [12](#ref-12).`,
            "**Smooth surfaces:** distance fields give smooth directions even at slanted rims and threads, where models made of small triangles tend to catch [11](#ref-11).",
          ],
        },
      ],
    },
    {
      diagram: {
        id: "rrl-8-3",
        caption:
          "A peg and a hole with 0.2 mm of play. The camera error moves the peg to the side. An arm that is always stiff presses against the rim with more than 45 N and gets stuck. An arm that changes its stiffness becomes soft at the rim, slides into the hole and then pushes. This is a simplified model.",
      },
    },
    {
      diagram: {
        id: "rrl-8-4",
        caption:
          "Three ways to train with walls in a simulator. With soft walls the peg learns to pass through them, which does not work in reality. With hard walls it hardly ever finds the hole. With weighted steps (SAPU) it sinks into the wall less and less as the training proceeds. Move the progress slider. The curves are illustrative.",
      },
    },
    {
      quiz: {
        question:
          r`Why does IndustReal not simply forbid all contact errors from the start, with an infinite penalty or $w_{\text{SAPU}} = 0$?`,
        answer:
          r`At the beginning, almost every random attempt sinks a little into the rim, because the play is only $0.2\text{ mm}$. If all these attempts were discarded, the robot would never experience the reward near the bottom of the hole. SAPU only reduces their weight, $w_{\text{SAPU}} = \exp(-\beta d_{\text{pen}})$. The robot first discovers the hole, and learns to be accurate later [12](#ref-12).`,
      },
    },
    {
      heading: "4. Feeling when something slips",
      paragraphs: [
        r`Pick up a thin plastic cup or a ripe berry. Press too little, and it falls. Press too much, and it breaks. Between the two lies a narrow range of safe forces. It depends on the weight $mg$, the friction $\mu$ and the force $F_{\text{crush}}$ at which the object breaks. The formula gives this range for two fingers, and defines what a sensor in the fingertip measures, the movement $\mathbf{u}$ of small dots:`,
      ],
      equations: [
        r`F_n \in \left[\frac{m g}{2\mu},\; F_{\text{crush}}\right] \quad (\text{2-jaw pinch}), \qquad \mathbf{u}(x,y) = \mathbf{p}_{\text{marker}}(t) - \mathbf{p}_{\text{marker}}(0)`,
      ],
    },
    {
      paragraphs: [
        r`Below $F_{\min} = mg / (2\mu)$ the object falls, above $F_{\text{crush}}$ it breaks. And a camera can see neither the weight $m$ nor the friction $\mu$ before the robot touches the object.`,
        r`**GelSight** [13](#ref-13), [14](#ref-14) gives a robot a sense of touch. A soft gel with printed dots covers the fingertip, and a tiny camera behind it watches the dots. Before an object slips as a whole, the outer part of the contact begins to move while the middle still holds. This is called **incipient slip**. The dots move apart in a typical pattern $\mathbf{u}(x,y) = (u_x, u_y)$ [13](#ref-13), [14](#ref-14).`,
        r`A policy that knows this pattern notices the danger before the object falls, and presses just a little harder, without reaching $F_{\text{crush}}$ [14](#ref-14), [16](#ref-16). Simpler pressure sensors (**FSR**, force-sensing resistors) or the torques in the joints can also help [15](#ref-15).`,
      ],
      expandables: [
        {
          kind: "math",
          title: "What happens just before an object slips",
          subtitle: "A ring that slides around a center that still holds",
          paragraphs: [
            r`A contact between a soft fingertip and an object does not let go all at once. The formula below, named after Cattaneo and Mindlin, describes it. Inside the contact of radius $a$ there is a zone of radius $c < a$ that still sticks. Around it lies a ring $c \le r \le a$ that already slides a little, because the sideways load there has reached the limit $\mu p(r)$. As the load $F_t$ approaches $\mu F_n$, the middle zone shrinks, $c \to 0$. The dots $\mathbf{u}_{i,j}$ move strongly *before* the object itself does.`,
            r`The mean movement $\bar{u}_y$ and the pattern of the $7\times 7$ dots can be used as input for a policy. It then keeps the force only a little above the minimum $mg/(2\mu)$, and raises it when oil or dust reduces the friction $\mu$ while the object is being lifted [13](#ref-13), [14](#ref-14).`,
          ],
          equations: [
            r`\frac{c}{a} = \left(1 - \frac{F_t}{\mu F_n}\right)^{1/3}, \qquad s_{\text{slip}}(t) = \|\bar{\mathbf{u}}_t\|_2 + \lambda_{\text{div}} \operatorname{Std}\!\big(\mathbf{u}_t\big)`,
          ],
          list: [
            "**Three ways to feel:** GelSight sees shape and sideways movement with about $O(10^3)$ pixels. Pressure pads are robust, but coarse and slow. Torques measured in the joints need no space in the fingertip, but show only the total force [13](#ref-13), [15](#ref-15).",
            "**Touch in simulation:** fast simulators approximate the soft gel with simple contact forces and then blur the picture in a physically reasonable way [14](#ref-14).",
          ],
        },
        {
          kind: "reading",
          title: "Learning with a sense of touch",
          subtitle: "Four works on fingertips that feel",
          papers: [
            {
              authors: "Wenzhen Yuan, Siyuan Dong, Edward H. Adelson",
              year: "2017",
              title: "GelSight: High-Resolution Robot Tactile Sensors for Estimating Geometry and Force",
              venue: "Sensors",
              takeaway: "Developed a gel sensor with a camera that measures the shape of a surface and the sideways forces on it.",
            },
            {
              authors: "Siyuan Dong, Devesh K. Jha, Diego Romeres, Sangwoon Kim, Daniel Nikovski, Alberto Rodriguez",
              year: "2021",
              title: "Tactile-RL for Insertion: Generalization to Objects of Unknown Geometry",
              venue: "IEEE ICRA 2021",
              takeaway: "Trained robots to insert unknown parts using only images from touch sensors, without a model of the parts.",
            },
            {
              authors: "Zhao-Heng Yin, Binghao Huang, Yuzhe Qin, Qifeng Chen, Xiaolong Wang",
              year: "2023",
              title: "Rotating without Seeing: Towards In-hand Dexterity through Touch",
              venue: "RSS 2023",
              takeaway: "Turned objects in a hand without cameras, using simple touch sensors on fingers and palm.",
            },
            {
              authors: "Tarik Kelestemur, Robert Platt, Taskin Padir",
              year: "2022",
              title: "Tactile Pose Estimation and Policy Learning for Unknown Object Manipulation",
              venue: "arXiv 2022",
              takeaway: "Transferred touch-based policies from simulation to reality by varying the noise and the appearance of the contact.",
            },
          ],
        },
      ],
    },
    {
      diagram: {
        id: "rrl-8-5",
        caption:
          "Two fingers lift a fragile object. The dots in the middle show what the gel in the fingertip feels. A fixed force of 21 N crushes the object, and 5.2 N lets it slip. The robot that feels the slip stays within the green range. Lower the friction and see how narrow this range becomes.",
      },
    },
    {
      quiz: {
        question:
          r`A gripper lifts a fragile glass of $0.40\text{ kg}$ ($g = 9.81\text{ m/s}^2$) with two fingers. The friction is $\mu = 0.25$, and the glass breaks at $F_{\text{crush}} = 14.0\text{ N}$. Which force $F_n$ per finger is safe?`,
        answer:
          r`The weight is $mg = 0.40 \times 9.81 = 3.924\text{ N}$. Both fingers carry it together ($2\mu F_n \ge mg$), so each must press with at least $F_{\min} = \frac{3.924}{2 \times 0.25} = 7.85\text{ N}$. The safe range is $F_n \in [7.85\text{ N},\; 14.0\text{ N}]$. A robot that feels the first signs of slipping can stay within it, even if friction changes [13](#ref-13), [14](#ref-14).`,
      },
    },
    {
      heading: "5. Many learners, copying from the best",
      paragraphs: [
        r`Longer tasks combine arm and hand: pick up an object, lift it, then turn it. Here the settings of the training decide about success. If the reward for turning, $w_{\text{rot}}$, is too high at first, the hand turns wildly and drops everything. If there is too little exploration ($\alpha_{\text{ent}}$, the entropy bonus of Chapter 2), the hand just holds the object still. With too much of it, the movement never becomes precise [9](#ref-9), [10](#ref-10).`,
        "**DexPBT** (Petrenko et al. [9](#ref-9)) finds good settings during the training, with **population-based training (PBT)** [10](#ref-10). Think of a group of students who all practise the same piece. From time to time they compare, and those who are behind take over the method of the best, with a small change of their own. Here $N$ learners, for example 8 to 32, practise in parallel, each with hundreds of simulated robots. At regular intervals two things happen.",
        r`**Copy:** the weakest learners, for example the lowest 25%, take over the network $\theta$ of one of the best.`,
        r`**Change:** they vary their settings at random, multiplying the learning rate, the exploration $\alpha_{\text{ent}}$ and the reward weights ($w_{\text{rot}}, w_{\text{pen}}, w_{\text{arm}}$) by factors such as $\times 0.8$ or $\times 1.25$. In this way a useful order appears by itself: much exploration until the hand can grasp, then more and more precision [9](#ref-9).`,
      ],
      table: {
        rows: [
          [
            "System",
            "What it senses and controls",
            "How it reaches reality",
            "What it can do",
          ],
          [
            "**Dactyl / Rubik's Cube** [3](#ref-3), [4](#ref-4)",
            r`Cameras and positions of the fingertips $\to$ joints of a Shadow Hand`,
            "Clusters of computers and ADR",
            "Finger gaiting; turns a Rubik's Cube with one hand",
          ],
          [
            "**DeXtreme** [6](#ref-6)",
            r`Several cameras and joint positions $\to$ joints of an Allegro Hand`,
            "Thousands of simulations on graphics cards and ADR",
            "Turns cubes quickly, with training on graphics cards",
          ],
          [
            "**Hora** [7](#ref-7)",
            r`Only the past joint positions $\to$ joints of an Allegro Hand`,
            "Teacher and student (RMA)",
            "Turns objects of unknown weight and shape without cameras",
          ],
          [
            "**DexPBT** [9](#ref-9)",
            r`Joint positions and full information in simulation $\to$ hand and arm with 7 joints`,
            "Population-based training on graphics cards",
            "Picks up and turns objects with arm and hand",
          ],
          [
            "**Factory / IndustReal** [11](#ref-11), [12](#ref-12)",
            r`Pose and forces at the wrist $\to$ $(x^{\text{des}}, K_p)$`,
            "Distance fields, changeable stiffness and SAPU",
            r`Inserts pegs and gears with about half a millimetre of play`,
          ],
          [
            "**Learning with touch** [14](#ref-14), [15](#ref-15)",
            r`GelSight images or pressure pads $\to$ gripper or hand`,
            "Signs of slipping, and touch images with random variation",
            "Lifts fragile objects; turns objects without cameras",
          ],
        ],
      },
      expandables: [
        {
          kind: "math",
          title: "Settings that change during the training",
          subtitle: "Why fixed settings are not enough, and the rule by which learners copy",
          paragraphs: [
            r`The usual way to find good settings $(w_{\text{rot}}, \alpha_{\text{ent}}, \eta)$ is to try many fixed combinations. But in a task with several stages (reach, grasp, lift, turn) the best settings change. At the beginning much exploration ($\alpha_{\text{ent}} \approx 0.01$) and a high reward for lifting are useful, later little exploration ($\alpha_{\text{ent}} \approx 0.0005$) and more reward for precision.`,
            r`PBT searches while it learns. If learner $i$ belongs to the lowest quarter by its score $J_i$, it copies the network $\theta_j$ of a learner $j$ from the best quarter. Each setting is then changed by a random factor, $h \leftarrow h \cdot \xi$ with $\xi \in \{0.8, 1.25\}$ (formula below). One long run thus finds a whole schedule of settings [9](#ref-9), [10](#ref-10).`,
          ],
          equations: [
            r`\theta_i \leftarrow \theta_j, \quad h_i \leftarrow h_j \odot \xi \quad \text{if } \operatorname{rank}(J_i) \le 0.25\,N \text{ and } \operatorname{rank}(J_j) \ge 0.75\,N`,
          ],
          list: [
            "**Patience at the start:** learners are not replaced during the first phase. Some good settings need time before they show their value [9](#ref-9).",
            r`**A look ahead:** **HIL-SERL** [17](#ref-17), where people help the robot during learning, reaches close to $100\%$ success in precise assembly on real robots. It is a topic of Chapter 10.`,
          ],
        },
      ],
    },
    {
      diagram: {
        id: "rrl-8-6",
        caption:
          "Eight learners train at the same time. At each step, weak learners copy a better one (gold) and change their settings a little. Together they keep improving, while a single learner with fixed settings (dashed) stops at about half of the score. Select a learner to see its settings. This is a simplified model.",
      },
    },
    {
      quiz: {
        question:
          "A single PPO run with fixed settings learns to pick up a cube but never to turn it. Why does DexPBT succeed?",
        answer:
          r`A high reward for turning disturbs the grasp at the beginning, so the cube falls. A low reward leads to a policy that holds the cube and does nothing more. DexPBT changes the settings on the way. First, learners that grasp well are copied. Later, among their copies, those with a higher $w_{\text{rot}}$ and less exploration $\alpha$ succeed, and the turning is learned too [9](#ref-9), [10](#ref-10).`,
      },
    },
    {
      heading: "What to remember",
      paragraphs: [
        "Chapters 7 and 8 were both about contact, once with the feet and once with the hands. A grasp holds if its fingers can answer a push from any side [2](#ref-2). Thousands of simulated hands learn to turn objects by finger gaiting [6](#ref-6), and a hand can feel the weight of an object in the delay of its joints [7](#ref-7). A robot that chooses its own stiffness finds its way into narrow holes [11](#ref-11), [12](#ref-12). Fingertips that feel the first signs of slipping hold fragile things safely [13](#ref-13), [14](#ref-14), and a group of learners finds settings that a single one would miss [9](#ref-9).",
        "One rule stands behind all of this: **think about the contact, let the robot control forces as well as positions, and check where the simulator differs from reality**. All these robots learned by trying. **Chapter 9** asks what a robot can learn from recordings alone, without a single new attempt.",
      ],
    },
  ],
  references: [
    {
      id: 1,
      authors: "Richard M. Murray, Zexiang Li, S. Shankar Sastry",
      year: "1994",
      title: "A Mathematical Introduction to Robotic Manipulation",
      venue: "CRC Press",
      note: "Textbook on the mathematics of hands, contacts and grasps.",
    },
    {
      id: 2,
      authors: "Carlo Ferrari, John Canny",
      year: "1992",
      title: "Planning Optimal Grasps",
      venue: "IEEE ICRA 1992",
      note: "Introduced a measure for the quality of a grasp: the smallest disturbance that breaks it.",
    },
    {
      id: 3,
      authors: "OpenAI, Marcin Andrychowicz, Bowen Baker, Maciek Chociej, Rafal Jozefowicz, et al.",
      year: "2020",
      title: "Learning Dexterous In-Hand Manipulation",
      venue: "International Journal of Robotics Research (Dactyl)",
      note: "Turned a cube in a real robot hand after training in varied simulations.",
    },
    {
      id: 4,
      authors: "OpenAI, Ilge Akkaya, Marcin Andrychowicz, Maciek Chociej, Mateusz Litwin, et al.",
      year: "2019",
      title: "Solving Rubik's Cube with a Robot Hand",
      venue: "arXiv:1910.07113",
      url: "https://arxiv.org/abs/1910.07113",
      note: "Solved a Rubik's Cube with one robot hand, with variation that grows automatically.",
    },
    {
      id: 5,
      authors: "Viktor Makoviychuk, Lukasz Wawrzyniak, Yunrong Guo, Michelle Lu, Kier Storey, Miles Macklin, David Hoeller, Nikita Rudin, Arthur Allshire, Ankur Handa, Gavriel State",
      year: "2021",
      title: "Isaac Gym: High Performance GPU-Based Physics Simulation for Robot Learning",
      venue: "NeurIPS Datasets and Benchmarks 2021",
      note: "A simulator on the graphics processor for tens of thousands of hands at once.",
    },
    {
      id: 6,
      authors: "Ankur Handa, Arthur Allshire, Viktor Makoviychuk, Aleksei Petrenko, Ritvik Singh, Jingzhou Liu, Denys Makoviichuk, Karl Van Wyk, Alexander Zhurkevich, Balakumar Sundaralingam, Yashraj Narang, Jean-Francois Lafleche, Dieter Fox, Gavriel State",
      year: "2023",
      title: "DeXtreme: Transferring Agile In-Hand Manipulation from Simulation to Reality",
      venue: "IEEE ICRA 2023",
      note: "Shortened the training of a hand that turns a cube, and transferred it to reality.",
    },
    {
      id: 7,
      authors: "Haozhi Qi, Ashish Kumar, Roberto Calandra, Yi Ma, Jitendra Malik",
      year: "2022",
      title: "In-Hand Object Rotation via Rapid Motor Adaptation (Hora)",
      venue: "CoRL 2022",
      note: "Rotated many different objects without looking, only by feeling the joints.",
    },
    {
      id: 8,
      authors: "Tao Chen, Megha Tippur, Siyang Wu, Vikash Kumar, Edward Adelson, Pulkit Agrawal",
      year: "2023",
      title: "Visual Dexterity: In-Hand Reorientation of Novel and Complex Object Shapes",
      venue: "Science Robotics",
      note: "Turned objects of complicated shapes that the robot had never seen before.",
    },
    {
      id: 9,
      authors: "Aleksei Petrenko, Arthur Allshire, Gavriel State, Ankur Handa, Viktor Makoviychuk",
      year: "2023",
      title: "DexPBT: Scaling up Dexterous Manipulation for Hand-Arm Systems with Population Based Training",
      venue: "RSS 2023",
      note: "Trained arm and hand together with a population of learners.",
    },
    {
      id: 10,
      authors: "Max Jaderberg, Valentin Dalibard, Simon Osindero, Wojciech M. Czarnecki, Jeff Donahue, Ali Razavi, Oriol Vinyals, Tim Green, Iain Dunning, Karen Simonyan, Chrisantha Fernando, Koray Kavukcuoglu",
      year: "2017",
      title: "Population Based Training of Neural Networks",
      venue: "arXiv:1711.09846",
      url: "https://arxiv.org/abs/1711.09846",
      note: "Let good learners pass on their settings to weaker ones during training.",
    },
    {
      id: 11,
      authors: "Yashraj Narang, Kier Storey, Iretiayo Akinola, Miles Macklin, Philipp Reist, Lukasz Wawrzyniak, Yunrong Guo, Adam Moravanszky, Gavriel State, Michelle Lu, Ankur Handa, Dieter Fox",
      year: "2022",
      title: "Factory: Fast Contact for Robotic Assembly",
      venue: "RSS 2022",
      note: "Simulated the contact of parts that fit closely, such as nuts and bolts.",
    },
    {
      id: 12,
      authors: "Bingjie Tang, Michael A. Lin, Iretiayo Akinola, Ankur Handa, Gaurav S. Sukhatme, Fabio Ramos, Dieter Fox, Yashraj Narang",
      year: "2023",
      title: "IndustReal: Transferring Contact-Rich Assembly Tasks from Simulation to Reality",
      venue: "RSS 2023",
      note: "Inserted parts with tiny gaps in reality after training in simulation.",
    },
    {
      id: 13,
      authors: "Wenzhen Yuan, Siyuan Dong, Edward H. Adelson",
      year: "2017",
      title: "GelSight: High-Resolution Robot Tactile Sensors for Estimating Geometry and Force",
      venue: "Sensors",
      note: "A sensor that uses a camera behind a soft skin to measure shape and force.",
    },
    {
      id: 14,
      authors: "Siyuan Dong, Devesh K. Jha, Diego Romeres, Sangwoon Kim, Daniel Nikovski, Alberto Rodriguez",
      year: "2021",
      title: "Tactile-RL for Insertion: Generalization to Objects of Unknown Geometry",
      venue: "IEEE ICRA 2021",
      note: "Inserted objects by touch, including objects of unknown shape.",
    },
    {
      id: 15,
      authors: "Zhao-Heng Yin, Binghao Huang, Yuzhe Qin, Qifeng Chen, Xiaolong Wang",
      year: "2023",
      title: "Rotating without Seeing: Towards In-hand Dexterity through Touch",
      venue: "RSS 2023",
      note: "Turned objects in the hand with simple touch sensors and without looking.",
    },
    {
      id: 16,
      authors: "Tarik Kelestemur, Robert Platt, Taskin Padir",
      year: "2022",
      title: "Tactile Pose Estimation and Policy Learning for Unknown Object Manipulation",
      venue: "arXiv 2022",
      note: "Combined simulated touch with varied training for careful handling.",
    },
    {
      id: 17,
      authors: "Jianlan Luo, Charles Xu, Jeffrey Wu, Sergey Levine",
      year: "2024",
      title: "Precise and Dexterous Robotic Manipulation via Human-in-the-Loop Reinforcement Learning (HIL-SERL)",
      venue: "arXiv 2024",
      note: "Learned precise assembly on real robots with help from people.",
    },
  ],
};
