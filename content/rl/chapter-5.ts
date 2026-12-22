import type { Chapter } from "@/lib/types";

const r = String.raw;

export const rrlChapter5: Chapter = {
  slug: "chapter-5-sim-to-real",
  number: "5",
  title: "From Simulation to the Real Robot",
  summary:
    "A robot that runs perfectly in simulation may fall after three steps on a real floor. This chapter looks at the reasons, from simulated contact to real motors, and at ways to prepare a robot for a world that differs from its training.",
  published: "Dec 7, 2026",
  updated: "Dec 22, 2026",
  futureRef:
    "When a policy walks smoothly in simulation but shakes or collapses on the real robot, ask three questions before you tune the learning algorithm. Does the simulated contact absorb energy that a hard floor gives back [1](#ref-1), [3](#ref-3)? Do the motors reach their speed limit, or do commands arrive late [6](#ref-6)? And does the policy notice quickly enough what kind of world it is in, $z_t$ [10](#ref-10), [12](#ref-12)?",
  introLiterature: {
    summary:
      "Seven works on simulated contact, real motors, varied training worlds, quick adaptation, differentiable simulators, and correcting a simulator with real data.",
    papers: [
      {
        id: 1,
        authors: "Emanuel Todorov, Tom Erez, Yuval Tassa",
        year: "2012",
        title: "MuJoCo: A physics engine for model-based control",
        venue: "IROS 2012",
        note: "Introduced a simulator with soft contacts. It allows a little penetration, and in return the contact forces are smooth and unique.",
      },
      {
        id: 4,
        authors: "Viktor Makoviychuk, Lukasz Wawrzyniak, Yunrong Guo, et al.",
        year: "2021",
        title: "Isaac Gym: High Performance GPU-Based Physics Simulation for Robot Learning",
        venue: "NeurIPS Datasets & Benchmarks 2021",
        url: "https://arxiv.org/abs/2108.10470",
        note: "Put physics simulation and learning on the same graphics processor, so that tens of thousands of robots can be simulated in parallel.",
      },
      {
        id: 6,
        authors: "Jemin Hwangbo, Joonho Lee, Alexey Dosovitskiy, Dario Bellicoso, Vassilios Tsounis, Vladlen Koltun, Marco Hutter",
        year: "2019",
        title: "Learning agile and dynamic motor skills for legged robots",
        venue: "Science Robotics 2019",
        note: "Trained a small network on data from real motors and used it in simulation. The ANYmal robot could then use the learned policies directly on the real machine.",
      },
      {
        id: 8,
        authors: "Josh Tobin, Rachel Fong, Alex Ray, Jonas Schneider, Wojciech Zaremba, Pieter Abbeel",
        year: "2017",
        title: "Domain Randomization for Transferring Deep Neural Networks from Simulation to the Real World",
        venue: "IROS 2017",
        url: "https://arxiv.org/abs/1703.06907",
        note: "Showed that random colours, lights and textures in simulation prepare a network for real camera images.",
      },
      {
        id: 10,
        authors: "OpenAI: Ilge Akkaya, Marcin Andrychowicz, Maciek Chociej, et al.",
        year: "2019",
        title: "Solving Rubik's Cube with a Robot Hand",
        venue: "arXiv:1910.07113",
        url: "https://arxiv.org/abs/1910.07113",
        note: "Introduced automatic domain randomization, which widens the range of simulated conditions as soon as the policy copes with the present ones.",
      },
      {
        id: 12,
        authors: "Ashish Kumar, Zipeng Fu, Deepak Pathak, Jitendra Malik",
        year: "2021",
        title: "RMA: Rapid Motor Adaptation for Legged Robots",
        venue: "RSS 2021",
        url: "https://arxiv.org/abs/2107.04034",
        note: "Separated learning to walk from recognizing the conditions. A small network estimates the conditions from the recent past while the robot walks.",
      },
      {
        id: 14,
        authors: "Jie Xu, Viktor Makoviychuk, Yashraj Narang, Fabio Ramos, Wojciech Matusik, Animesh Garg, Miles Macklin",
        year: "2022",
        title: "Accelerated Policy Learning with Parallel Differentiable Simulation (SHAC)",
        venue: "ICLR 2022",
        url: "https://arxiv.org/abs/2204.07137",
        note: "Computed gradients through the simulator over a short window $H$ only and let a critic judge the rest, with fewer simulated steps than PPO.",
      },
    ],
  },
  sections: [
    {
      paragraphs: [
        "*Someone who has learned to skate on a video game has learned something, but the first real ice is still a surprise. It is harder, the legs react later than expected, and nobody mentioned the wind. A robot trained in simulation meets the same surprise. This chapter is about making it smaller.*",
      ],
    },
    {
      heading: "What this chapter covers",
      paragraphs: [
        "So far the simulator gave us clean steps $(s_t, a_t, r_t, s_{t+1})$ for free. On a real robot things are different. Real floors are not described exactly by simple equations. Motors become weaker as they turn faster. And the load changes as soon as the robot picks up a tool.",
        r`The difference between simulation and reality is called the **sim-to-real gap**. It has three main parts. Simulators compute **contact forces** only approximately [1](#ref-1), [4](#ref-4). Many of them ignore how **motors and gears** really behave [6](#ref-6). And the **properties of the world** $\xi$, such as mass, friction and softness of the ground, are different at every place [9](#ref-9), [12](#ref-12).`,
        "We first compare two ways of simulating contact, the soft contacts of MuJoCo [1](#ref-1) and the hard contacts of PhysX, used in Isaac Gym and Isaac Lab [3](#ref-3), [4](#ref-4), [5](#ref-5). Then we look at the limits of a real motor and at a network that learns them [6](#ref-6).",
        "The next two sections prepare the robot for unknown conditions, by training in many different worlds [9](#ref-9), [10](#ref-10) and by a teacher who knows more than the student [11](#ref-11), [12](#ref-12), [13](#ref-13). Finally we use simulators that can be differentiated [14](#ref-14), and correct a simulator with measurements from the real robot [16](#ref-16).",
      ],
    },
    {
      heading: "1. How a simulator computes contact",
      paragraphs: [
        r`Whenever a foot touches the ground or a hand grips an object, the simulator must find the contact force. For rigid bodies the rule is simple to state. Either there is a gap $\phi_i \ge 0$ and no force, $\lambda_{n,i} = 0$. Or the bodies touch ($\phi_i = 0$) and push each other apart, $\lambda_{n,i} \ge 0$. Never both, which is written $\lambda_{n,i} \perp \phi_i$ and called a **linear complementarity problem (LCP)** [2](#ref-2). Friction adds a second rule: the sideways force is at most $\mu$ times the normal force, $\|\lambda_{t,i}\|_2 \le \mu \lambda_{n,i}$ (the **Coulomb cone**).`,
        "Solving this exactly for 4,096 robots at once would take too long, and with several feet on the ground the solution is not even unique. Simulators simplify in two different ways [1](#ref-1), [3](#ref-3), [4](#ref-4), [5](#ref-5):",
      ],
      list: [
        "**Soft contacts (MuJoCo, MJX).** The ground behaves a little like a mattress, with a virtual spring and damper. Their settings are called `solref` $(t_c, d_r)$ and `solimp` $(d_0, d_w, w)$ [1](#ref-1). The contact force then follows from a **convex** problem, one with a single lowest point. The solution is unique and changes smoothly, at the price of a small penetration.",
        r`**Hard contacts (PhysX in Isaac Gym and Isaac Lab).** The bodies should not penetrate, and the friction cone is replaced by a pyramid with $k$ sides [3](#ref-3), [4](#ref-4). The **projected Gauss-Seidel (PGS)** method goes through all contacts one after another and corrects each force so that $\lambda_{n,i} \ge 0$ and $|\lambda_{t,i}| \le \mu \lambda_{n,i}$. It repeats this several times. **Temporal Gauss-Seidel (TGS)** divides each time step into smaller ones instead, which makes joints stiffer for the same effort [4](#ref-4), [5](#ref-5).`,
      ],
    },
    {
      paragraphs: [
        "Here are both rules as formulas. The first describes the soft ground as a spring and a damper. The second states the hard rule \"either gap or force\", with the limit for friction:",
      ],
      equations: [
        r`\text{MuJoCo soft normal:} \quad a_{\text{ref}} = -b\,\dot{\phi} - k\,\phi, \qquad b = \frac{2}{d_r\,t_c},\quad k = \frac{1}{d_r^2\,t_c^2\,\text{imp}(\phi)}`,
        r`\text{PhysX LCP + pyramid:} \quad 0 \le \lambda_n \perp (J_n v^+ + \beta_{\text{baum}}\,\phi/\Delta t) \ge 0, \qquad |\lambda_{t,j}| \le \mu \lambda_n`,
      ],
    },
    {
      paragraphs: [
        r`In these formulas, $\phi$ is the gap, and $\phi < 0$ means penetration. $t_c$ is the time constant of the soft contact in seconds, $d_r$ its damping ratio, and $\text{imp}(\phi) \in [d_0, d_w]$ its stiffness curve. In the hard rule, $J_n$ relates joint speeds to the speed at the contact, $v^+$ is the speed after the impact, $\beta_{\text{baum}}$ slowly removes remaining penetration, and $\mu$ is the friction coefficient.`,
        "Now some numbers. A body of $10\\text{ kg}$ hits steel at $2.0\\text{ m/s}$, simulated with $\\Delta t = 0.005\\text{ s}$ ($200\\text{ Hz}$). With the standard MuJoCo settings `solref` $= (0.02\\text{ s}, 1.0)$ and `solimp` $= (0.9, 0.95, 0.001)$, the virtual spring has a frequency of $\\omega_n = 1/(d_r t_c) = 50\\text{ rad/s}$. With a damping ratio of $1$, such a spring gives way by about $|\\phi_{\\max}| \\approx v_0 / (e\\,\\omega_n) \\approx 1.5\\text{ cm}$ (with $e \\approx 2.72$). This is only a rough estimate, because MuJoCo also scales the spring with the penetration. For soft paws this may be acceptable. It becomes a problem if the robot learns to use the floor as a trampoline.",
        r`Hard contacts have a weakness too. With only $N_{\text{iter}} = 4$ passes, and a heavy body on light feet, the corrections do not travel far enough through the robot. Some error remains, unless TGS or more passes are used [3](#ref-3), [4](#ref-4).`,
      ],
      expandables: [
        {
          kind: "math",
          title: "Two ways to solve for the contact forces",
          subtitle: "Why soft contacts have one unique solution, and why the number of passes changes how stiff hard contacts feel",
          paragraphs: [
            r`Let $M(q)$ be the mass matrix of the robot, $a_0 = M^{-1}(\tau - C(q,\dot{q}))$ its acceleration without contact, and $J$ the contact Jacobian. MuJoCo adds a small positive term $R = \text{diag}(r_i)$ to the contact matrix: $A = J M^{-1} J^\top + R$. With $R \succ 0$ there is exactly one solution, even for a flat foot that rests on four corners. The formula below is the problem that is solved.`,
            r`PGS solves the hard problem $A_{\text{hard}}\lambda + b = w \ge 0$ with $R = 0$. It goes through the rows $i = 1\dots m$ and updates $\lambda_i \leftarrow \Pi_{\mathcal{K}_i}\big(\lambda_i - \frac{1}{A_{ii}}(A_{i,:}\lambda + b_i)\big)$, where $\Pi_{\mathcal{K}_i}$ moves the force back into the friction cone. With few passes, heavy bodies behave as if they stood on a soft spring. It helps to start from the forces of the previous step, $\lambda^{(t-1)}$ (**warm start**) [3](#ref-3), [5](#ref-5).`,
          ],
          equations: [
            r`\min_{\lambda \in \mathcal{K}} \;\frac{1}{2}\lambda^\top \big(J M^{-1} J^\top + R\big)\lambda + \lambda^\top \big(J a_0 - a_{\text{ref}}\big), \qquad R_{ii} = \frac{1 - d(\phi_i)}{d(\phi_i)}\,A_{ii}`,
          ],
          list: [
            r`**Pyramid or cone:** a friction pyramid with 4 sides allows up to $\sqrt{2}$ times too much friction in the diagonal direction. More sides (8 or more) or an exact cone avoid this.`,
            "**On the graphics processor:** Isaac Lab runs PhysX with TGS for all environments in parallel [4](#ref-4), [5](#ref-5). MJX translates the MuJoCo solver with XLA/JAX, which allows large batches and gradients.",
          ],
        },
      ],
    },
    {
      diagram: {
        id: "rrl-5-1",
        caption:
          "A block falls onto a ramp. With high friction it stays there, with low friction it slides on to the floor. The soft contact (blue) sinks in more deeply and spreads the force over time; the hard contact (gold) gives a short, high peak. Make the soft contact stiffer, or give the hard solver more passes, and compare the depth of penetration.",
      },
    },
    {
      quiz: {
        question:
          "A four-legged robot learns a high jump in MuJoCo with soft settings, `solref` $= (0.04\\text{ s}, 0.7)$. On real concrete its ankles rattle and it does not bounce. Why?",
        answer:
          r`With $t_c = 0.04\text{ s}$ and $d_r = 0.7$, the simulated floor is a soft spring. The feet sink in and are pushed back slowly, at about $35\text{ rad/s}$. The robot timed its jump to this spring. Concrete does not give way, so the impact is short and hard and the timing no longer fits [1](#ref-1), [7](#ref-7).`,
      },
    },
    {
      heading: "2. What real motors can and cannot do",
      paragraphs: [
        r`Even with perfect contacts, a policy can fail if the simulator treats every joint as an ideal motor that delivers any torque at once: $\tau = K_p(q^* - q) - K_d \dot{q}$. This formula is a **PD controller**, a virtual spring and damper that pull the joint to the wanted angle $q^*$. Real motors and gears have limits that the usual robot description files do not contain [6](#ref-6), [7](#ref-7).`,
        "Three effects matter most:",
      ],
      list: [
        r`**Less torque at high speed.** A turning motor also acts as a generator and creates a voltage $K_e |\dot{q}|$ against the battery voltage $V_{\text{bus}}$, the **back-EMF**. You know something similar from cycling: when the pedals already turn very fast, you can hardly push any more. A motor with $\tau_{\text{peak}} = 36\text{ N}\cdot\text{m}$ at standstill loses torque steadily above a certain speed, $\omega_{\text{corner}}$.`,
        r`**Friction and play in the gears.** Below a certain torque, $|\tau| < \tau_{\text{stic}}$, nothing moves at all (**stiction**). When the direction changes, the gears first cross a small gap of $\Delta q_{\text{lash}} \approx 0.01\text{ rad}$ (**backlash**).`,
        r`**Delay ($\Delta t_{\text{delay}}$).** Measuring, computing, sending the command over the data bus (CAN or EtherCAT) and building up the current take $10\text{–}20\text{ ms}$ together. With a stiff controller (large $K_p$), such a delay leads to oscillation.`,
      ],
    },
    {
      paragraphs: [
        r`The first formula cuts the wanted torque $\tau_{\text{cmd}}$ down to what the motor can deliver at its present speed. The second describes a network that learns the real torque from recent errors and speeds:`,
      ],
      equations: [
        r`\tau_{\text{avail}}(\dot{q}) = \text{clip}\!\left(\tau_{\text{cmd}}, \; -\min\!\Big(\tau_{\text{peak}},\,\frac{N_{\text{gr}} K_t}{R}\big(V_{\text{bus}} + K_e N_{\text{gr}}\,\dot{q}\big)_+\Big),\; +\min\!\Big(\tau_{\text{peak}},\,\frac{N_{\text{gr}} K_t}{R}\big(V_{\text{bus}} - K_e N_{\text{gr}}\,\dot{q}\big)_+\Big)\right)`,
        r`\hat{\tau}_t = \text{ActuatorNet}_\theta\big(q^*_{t-k:t} - q_{t-k:t},\; \dot{q}_{t-k:t}\big)`,
      ],
    },
    {
      paragraphs: [
        r`$V_{\text{bus}}$ is the battery voltage (for example $48\text{ V}$), $R$ the electrical resistance, $K_t$ and $K_e$ are motor constants, $N_{\text{gr}}$ is the gear ratio, and $(x)_+ = \max(0, x)$. When the motor brakes, the torque acts against the motion, and the back-EMF then *helps* the current. The formula shows this through the sign of $\dot{q}$: at high speed the limit against the motion stays high, up to $\tau_{\text{peak}}$. A fast motor can therefore brake harder than it can push, which robots use when they land from a jump.`,
        r`Measuring all these constants one by one is tedious. Hwangbo et al. [6](#ref-6) let a small network learn them from recordings of real motors. This **actuator net**, $\text{ActuatorNet}_\theta$, receives the recent position errors $q^* - q$ and speeds $\dot{q}$ and predicts the real torque $\hat{\tau}_t$. In simulation it replaces the ideal motor [6](#ref-6), [7](#ref-7).`,
      ],
      expandables: [
        {
          kind: "reading",
          title: "Motors and delays in fast walking",
          subtitle: "Three works that brought real motor behaviour into simulation",
          papers: [
            {
              authors: "Jemin Hwangbo, Joonho Lee, Alexey Dosovitskiy, et al.",
              year: "2019",
              title: "Learning agile and dynamic motor skills for legged robots",
              venue: "Science Robotics 2019",
              takeaway: "Replaced a formula for the elastic motors of ANYmal by a network with 3 layers, trained on real motor data. The robot could trot and stand up after a fall without further training.",
            },
            {
              authors: "Nikita Rudin, David Hoeller, Philipp Reist, Marco Hutter",
              year: "2022",
              title: "Learning to Walk in Minutes Using Massively Parallel Deep Reinforcement Learning",
              venue: "CoRL 2021 / arXiv:2109.11978",
              url: "https://arxiv.org/abs/2109.11978",
              takeaway: "Trained ANYmal in 20 minutes on one graphics card with Isaac Gym, actuator nets and random delays.",
            },
            {
              authors: "Gabriel B. Margolis, Ge Yang, Kartik Paigwar, Tao Chen, Pulkit Agrawal",
              year: "2022",
              title: "Rapid Locomotion via Reinforcement Learning",
              venue: "RSS 2022 / arXiv:2205.02824",
              url: "https://arxiv.org/abs/2205.02824",
              takeaway: r`Taught Mini Cheetah to run at up to $3.9\text{ m/s}$. The strength of the motors, the mass and the friction were varied during training, and the policy estimated the conditions as it ran.`,
            },
          ],
        },
      ],
    },
    {
      diagram: {
        id: "rrl-5-2",
        caption:
          "A leg that hops with an ideal and with a real motor. The outline shows which torque is possible at each speed; it shrinks with a lower voltage. Inside the red band, static friction stops the joint. Compare the wanted and the delivered torque: the ideal motor pushes with full force until take-off, the real one loses torque as it speeds up and jumps much lower. The learned model predicts this almost exactly. A simplified model with illustrative numbers.",
      },
    },
    {
      quiz: {
        question:
          r`A motor delivers $\tau_{\text{peak}} = 30\text{ N}\cdot\text{m}$ up to $\omega_c = 10\text{ rad/s}$ and nothing any more at $\omega_{\text{nl}} = 20\text{ rad/s}$. The knee swings at $\dot{q} = 15\text{ rad/s}$ in the direction of the torque. How much torque is available?`,
        answer:
          r`Above $10\text{ rad/s}$ the torque falls in a straight line to zero at $20\text{ rad/s}$. The speed $15\text{ rad/s}$ lies halfway, so $50\%$ is left: $15\text{ N}\cdot\text{m}$. An ideal simulator would promise twice as much for the push-off [6](#ref-6), [17](#ref-17).`,
      },
    },
    {
      heading: "3. Training in many different worlds",
      paragraphs: [
        r`Even a good simulator cannot know the future. The battery voltage falls, a carpet replaces a wooden floor, or someone straps a camera of $4\text{ kg}$ to the robot. **Domain randomization (DR)** turns this uncertainty into a training method. In each simulated attempt, the unknown properties $\xi = (m, \mu, K_p, \Delta t_{\text{delay}}, \dots)$ are drawn at random from a range $p(\xi)$ [8](#ref-8), [9](#ref-9). The formula says: find the policy with the best average reward over all these worlds. On the right it lists two kinds of policy, one without and one with memory:`,
      ],
      equations: [
        r`\max_\theta \; \mathbb{E}_{\xi \sim p(\xi)}\!\left[ \mathbb{E}_{\tau \sim P_\xi^{\pi_\theta}}\!\left[\sum_{t=0}^T \gamma^t r(s_t, a_t)\right] \right], \qquad \text{memoryless: }\pi_\theta(a_t \mid o_t) \;\text{vs.}\; \text{history: }\pi_\theta(a_t \mid o_{t-H:t}, a_{t-H:t-1})`,
      ],
    },
    {
      paragraphs: [
        r`Suppose friction varies over $\mu \in [0.15, 1.2]$ and mass over $m \in [10, 22]\text{ kg}$. A policy **without memory**, $\pi_\theta(a_t \mid o_t)$, sees only the present moment and cannot tell ice from rubber. Its best plan is to be careful all the time, like someone who walks over every pavement as if it were frozen. It rarely falls, but it is slow everywhere.`,
        r`A policy **with memory**, $\pi_\theta(a_t \mid h_t)$, sees the recent past $h_t = (o_{t-H:t}, a_{t-H:t-1})$. After a few steps it knows whether the feet slipped or held. In mathematical terms it forms a belief about the world, $b_t(\xi) = P(\xi \mid h_t)$ [9](#ref-9), [10](#ref-10). Within $0.2\text{ s}$ of contact it can walk carefully on ice and quickly on rubber.`,
        r`How wide should the range $p(\xi)$ be? If it is too wide at the start, the robot never learns to stand. If it is too narrow, the robot fails in reality. **Automatic domain randomization (ADR)** [10](#ref-10) lets the range grow by itself, $p_\phi(\xi) = \prod_j \text{Uniform}(\xi_j^{\text{lo}}, \xi_j^{\text{hi}})$. The policy is tested at the edges of the range. If its result is above a threshold $\tau_H$, the edge moves outward by $\Delta_\xi$. If it falls below $\tau_L$, the edge moves back.`,
      ],
      expandables: [
        {
          kind: "math",
          title: "Why memory helps when the world is unknown",
          subtitle: "A decision problem in which the belief about the world is part of the state",
          paragraphs: [
            r`Suppose the properties $\xi$ stay the same during an attempt but are hidden from the robot. This is called a **Bayes-adaptive decision problem (BAMDP)** on $(\mathcal{S} \times \Xi, \mathcal{A}, P, R)$ [9](#ref-9). If the belief $b_t(\xi) = P(\xi \mid o_{0:t}, a_{0:t-1})$ is added to the state, we are back at an ordinary decision problem. Its best policy $\pi^*(a_t \mid o_t, b_t)$ is at least as good as any policy $\pi(a_t \mid o_t)$ without memory. It is better whenever the hidden properties change the value of actions, $\text{Var}_\xi[Q^*(s, a; \xi)] > 0$. The first formula below states this.`,
            r`The exact belief $b_t(\xi)$ is too complicated to compute. A network that reads the recent past $h_t = (o_{t-H:t}, a_{t-H:t-1})$ learns a useful summary of it instead [10](#ref-10). The second formula is the rule by which ADR moves an edge of the range.`,
          ],
          equations: [
            r`V_{\text{Bayes}}^*(o_0, b_0) = \max_\pi \mathbb{E}_{\xi \sim b_0}\!\big[J(\pi; \xi)\big] \;\ge\; \max_{\pi_{\text{memless}}} \mathbb{E}_{\xi \sim b_0}\!\big[J(\pi_{\text{memless}}; \xi)\big]`,
            r`\text{ADR update on boundary } \xi_j^{\text{hi}}: \quad \begin{cases} \xi_j^{\text{hi}} \leftarrow \xi_j^{\text{hi}} + \Delta_j & \text{if } \bar{R}(\xi_j^{\text{hi}}) \ge \tau_H, \\ \xi_j^{\text{hi}} \leftarrow \xi_j^{\text{hi}} - \Delta_j & \text{if } \bar{R}(\xi_j^{\text{hi}}) \le \tau_L. \end{cases}`,
          ],
        },
      ],
    },
    {
      diagram: {
        id: "rrl-5-3",
        caption:
          "Each point of the map is a world with a certain load and friction; the dashed frame shows the range of training. Drag the test point. With little variation the robot falls outside its small frame. With a wide range but no memory it is cautious everywhere. With memory it stays agile. This is a simplified model.",
      },
    },
    {
      quiz: {
        question:
          r`ADR uses an upper threshold $\tau_H$ and a lower one $\tau_L$. Why not a single threshold, or no lower one at all?`,
        answer:
          r`The test results are noisy. With a single threshold the edge would move back and forth all the time; the distance $\tau_L < \tau_H$ prevents this. Without $\tau_L$, a step that was too large could never be undone, and the robot would be stuck in worlds that are too hard to learn from [10](#ref-10).`,
      },
    },
    {
      heading: "4. A teacher who knows more than the student",
      paragraphs: [
        "Training a policy with memory directly in many worlds is hard. At the beginning the robot cannot even walk, so its sensor data are chaotic. It would have to learn walking and recognizing the ground at the same time.",
        "It is easier to separate the two tasks. This is the idea of **teacher-student training** [11](#ref-11), [13](#ref-13) and of **rapid motor adaptation (RMA)** [12](#ref-12). First a teacher learns with all the information of the simulator. Then a student learns to do without it:",
      ],
      list: [
        r`**Phase 1, the teacher.** A policy $\pi_\theta(o_t, z_t)$ is trained with PPO. It receives a short summary $z_t = \mathcal{E}_\phi(e_t) \in \mathbb{R}^d$ (about $8$ numbers) of the true conditions $e_t$: friction $\mu$, load, balance point, terrain height, motor strength. Only a simulator knows these; they are **privileged information**. The policy does not have to guess and learns to walk quickly.`,
        r`**Phase 2, the adaptation module.** The policy $\pi_\theta$ is kept as it is. A small network now learns to estimate the summary from the recent past, $\hat{z}_t = \mathcal{E}_\psi(o_{t-H:t}, a_{t-H:t-1})$, with $H \approx 50$ steps, or about $0.5\text{ s}$. During this training the simulated robot already walks *with the estimate $\hat{z}_t$*, so the network also sees the consequences of its own errors (a method called **DAgger**) [12](#ref-12). On the real robot, this estimate replaces $\mathcal{E}_\phi$.`,
      ],
    },
    {
      paragraphs: [
        "The loss of phase 2 is simply the squared difference between the estimate and the true summary:",
      ],
      equations: [
        r`\mathcal{L}_{\text{RMA}}(\psi) = \mathbb{E}_{\tau \sim \pi_\theta(\cdot, \hat{z})}\!\left[\big\|\mathcal{E}_\psi(o_{t-H:t}, a_{t-H:t-1}) - \text{sg}\!\big(\mathcal{E}_\phi(e_t)\big)\big\|_2^2\right]`,
      ],
    },
    {
      paragraphs: [
        r`Here $e_t$ exists only in the simulator, and $z_t = \mathcal{E}_\phi(e_t)$ is its summary. The symbol $\text{sg}(\cdot)$ means that this side is not changed in phase 2. The estimate $\hat{z}_t$ uses only the robot's own joint sensors, its motion sensor (IMU) and its past actions.`,
        r`On the real robot, $\pi_\theta$ computes commands at $100\text{ Hz}$, while the estimate is renewed about $10$ times per second. The gait adapts within fractions of a second when the robot steps onto ice or picks up a load [12](#ref-12). The program shows the adaptation module and one training step of phase 2:`,
      ],
      code: {
        language: "python",
        content: `import torch
import torch.nn as nn
import torch.nn.functional as F

class RMAAdapter1DCNN(nn.Module):
    """Causal 1D temporal CNN mapping (obs, act) history -> extrinsic latent z_hat."""
    def __init__(self, obs_dim: int, act_dim: int, z_dim: int = 8, H: int = 50):
        super().__init__()
        in_ch = obs_dim + act_dim
        self.net = nn.Sequential(
            nn.Conv1d(in_ch, 32, kernel_size=8, stride=4),
            nn.ELU(),
            nn.Conv1d(32, 32, kernel_size=5, stride=1),
            nn.ELU(),
            nn.Conv1d(32, 32, kernel_size=5, stride=1),
            nn.ELU(),
            nn.Flatten(),
        )
        with torch.no_grad():
            flat_dim = self.net(torch.zeros(1, in_ch, H)).shape[-1]
        self.head = nn.Linear(flat_dim, z_dim)

    def forward(self, obs_hist: torch.Tensor, act_hist: torch.Tensor) -> torch.Tensor:
        # obs_hist: (B, H, obs_dim), act_hist: (B, H, act_dim)
        x = torch.cat([obs_hist, act_hist], dim=-1).transpose(1, 2)  # (B, C, H)
        return self.head(self.net(x))

def rma_phase2_step(adapter, teacher_policy, env_encoder, batch, optimizer):
    obs_t, obs_hist, act_hist, e_t = batch
    with torch.no_grad():
        z_true = env_encoder(e_t)                  # privileged extrinsic latent
    z_hat = adapter(obs_hist, act_hist)            # student online estimate
    loss_adapt = F.mse_loss(z_hat, z_true)         # Phase 2 RMA regression loss
    # Optional action consistency check under frozen base policy:
    # a_student = teacher_policy(obs_t, z_hat)
    optimizer.zero_grad()
    loss_adapt.backward()
    optimizer.step()
    return loss_adapt.item()`,
      },
      expandables: [
        {
          kind: "reading",
          title: "Teachers and students for legs and hands",
          subtitle: "Three works in which a teacher with extra knowledge trained a student for the real world",
          papers: [
            {
              authors: "Joonho Lee, Jemin Hwangbo, Lorenz Wellhausen, Vladlen Koltun, Marco Hutter",
              year: "2020",
              title: "Learning quadrupedal locomotion over challenging terrain",
              venue: "Science Robotics 2020",
              takeaway: "A teacher that knew the terrain and the friction trained a student without camera, which later walked on alpine hikes by feeling alone.",
            },
            {
              authors: "Ashish Kumar, Zipeng Fu, Deepak Pathak, Jitendra Malik",
              year: "2021",
              title: "RMA: Rapid Motor Adaptation for Legged Robots",
              venue: "RSS 2021 / arXiv:2107.04034",
              url: "https://arxiv.org/abs/2107.04034",
              takeaway: "Passed on only a summary of 8 numbers instead of the whole policy. The A1 robot adapts in less than a second, without further training.",
            },
            {
              authors: "Tao Chen, Jie Xu, Pulkit Agrawal",
              year: "2021",
              title: "A System for General In-Hand Object Re-Orientation",
              venue: "CoRL 2021",
              takeaway: "Used the same idea for a hand with several fingers. The student turns objects using point clouds and joint sensors, without knowing their exact pose.",
            },
          ],
        },
      ],
    },
    {
      diagram: {
        id: "rrl-5-4",
        caption:
          "A robot walks from a dry floor onto ice, and then receives 6 kg of extra load. On the right, the blue point is the robot's estimate and the green mark the true situation. After each change the estimate moves to the new place within a short time, and the error falls again. Without adaptation the point does not move.",
      },
    },
    {
      quiz: {
        question:
          r`In phase 2 of RMA, the robot walks with its own estimate $\hat{z}_t$. Why not simply learn $\hat{z}_t \to z_t^*$ from recordings of the teacher $\pi_\theta(o_t, z_t^*)$?`,
        answer:
          r`On the real robot the estimate is never perfect, and small errors lead to situations that the teacher never met. If the robot already walks with $\hat{z}_t$ during training, the module also learns what such situations look like, and it stays accurate when the robot stumbles a little [12](#ref-12).`,
      },
    },
    {
      heading: "5. Computing gradients through the simulator",
      paragraphs: [
        r`PPO treats the simulator as a closed box: it tries actions at random and looks at what comes out ($\nabla_\theta \log \pi_\theta \cdot A_t$). Some newer simulators, such as Brax, MJX, Warp and Dojo [15](#ref-15), are **differentiable**. They can tell exactly how a small change of an action changes the result. So why not follow this gradient $\nabla_\theta J$ directly?`,
        r`**Backpropagation through time (BPTT)** does this for a complete attempt of $T = 1000$ steps. In theory it needs far less data. In practice contacts spoil it. At a foot impact, a tiny change of timing makes a great difference. Over many impacts these effects multiply, and the gradient becomes enormous ($\|\prod_{t=1}^T \nabla_s f_{\text{contact}}\| \gg 10^4$). Where there is no contact, it can be zero [14](#ref-14).`,
        r`**Short-horizon actor-critic (SHAC)** [14](#ref-14) takes a middle way. It computes exact gradients only over a short window of $H \in [8, 32]$ steps. What happens afterwards is judged by a learned critic $V_\psi(s_{t+H})$. The formula adds the rewards inside the window and the critic's estimate at its end:`,
      ],
      equations: [
        r`J_{\text{SHAC}}(\theta) = \mathbb{E}_{s_t}\!\left[\sum_{k=0}^{H-1} \gamma^k \, r\big(s_{t+k}, \pi_\theta(s_{t+k})\big) + \gamma^H \, V_\psi(s_{t+H})\right]`,
      ],
    },
    {
      paragraphs: [
        r`The window is typically $H = 16\text{–}32$ steps, or about $0.3\text{ s}$, and $\gamma$ is the discount factor. The critic helps because it has learned the *average* of many noisy attempts. Its slope $\nabla_s V_\psi(s_{t+H})$ is therefore smooth, even where single impacts are abrupt. On a simulated humanoid moved by muscles, SHAC reached the same score as PPO with more than $17\times$ less training time [14](#ref-14).`,
      ],
      expandables: [
        {
          kind: "math",
          title: "How long should the window be?",
          subtitle: "Exact gradients are helpful over short times and misleading over long ones",
          paragraphs: [
            r`Every impact, lift-off or slip multiplies the sensitivity to the start state by a factor. If this factor $\rho_J$ is greater than $1$, the sensitivity grows exponentially with the number of steps $H$, as the formula below shows.`,
            r`For short windows ($H \lesssim 32$) the gradient contains useful information about masses $M^{-1}(q)$ and contacts. As $H \to T$, its noise grows exponentially. A very short window, on the other hand, depends too much on the errors of the critic $V_\psi(s_{t+H})$. A medium $H$ is best [14](#ref-14), [15](#ref-15).`,
          ],
          equations: [
            r`\left\|\frac{\partial s_{t+H}}{\partial s_t}\right\| = \left\|\prod_{k=0}^{H-1} \frac{\partial f_{\text{contact}}(s_{t+k}, a_{t+k})}{\partial s_{t+k}}\right\| \sim O\!\left(\rho_J^H\right)`,
          ],
        },
      ],
    },
    {
      diagram: {
        id: "rrl-5-5",
        caption:
          "The frame shows the steps through which the gradient is computed; arrows mark foot impacts. Below left, the gradient grows with every step and jumps at every impact. BPTT always goes through the whole path (red point), SHAC only through its window (blue point), where the critic takes over. Harder contacts widen the difference. SHAC learns best with a medium window. A simplified model with illustrative numbers.",
      },
    },
    {
      quiz: {
        question:
          "What happens with SHAC on a running humanoid if the window is $H = 1$, and what if it is $H = 128$?",
        answer:
          r`With $H = 1$ the physics of the simulator is hardly used. The robot follows the slope of the critic, $\nabla_a Q \approx \nabla_s V_\psi \cdot \nabla_a f$, with all its errors, much like DDPG in Chapter 3. With $H = 128$ the effects of many impacts multiply, and the gradient explodes or vanishes as in full BPTT [14](#ref-14).`,
      },
    },
    {
      heading: "6. Letting reality correct the simulator",
      paragraphs: [
        r`Domain randomization guesses which worlds the robot might meet. **SimOpt** [16](#ref-16) goes the other way: a few movements of the real robot show which simulated worlds are realistic. It does not look for one best value $\hat{\xi}$, but keeps a range of plausible values with a centre and a spread, $p_\psi(\xi) = \mathcal{N}(\mu_\xi, \Sigma_\xi)$. Three steps are repeated:`,
      ],
      list: [
        r`**1. Train and test.** Train the policy $\pi_\theta$ in the present range of worlds $p_\psi(\xi)$. Then run it 1–3 times on the real robot and record what happens, $O^{\text{real}}$.`,
        r`**2. Replay in simulation.** Draw many candidate worlds $\xi^{(i)} \sim p_\psi(\xi)$, repeat *exactly* the same commands in each, and measure how much the result differs from the real robot, $D(\tau(\xi^{(i)}), O^{\text{real}})$.`,
        r`**3. Correct the range.** Shift $(\mu_\xi, \Sigma_\xi)$ towards the candidates that fit best. A limit on the change, $\text{KL}(p_{\text{new}} \| p_{\text{old}}) \le \epsilon$, keeps the step small. Then train $\pi_\theta$ again [16](#ref-16).`,
      ],
    },
    {
      paragraphs: [
        "As a formula, the new range minimizes the average difference between simulation and reality without moving too far from the old range:",
      ],
      equations: [
        r`\psi_{k+1} = \arg\min_\psi \; \mathbb{E}_{\xi \sim p_\psi(\xi)}\!\left[ D\big(O^{\text{sim}}(\xi, \pi_{\theta_k}),\; O^{\text{real}}(\pi_{\theta_k})\big) \right] \quad \text{s.t.} \quad \text{KL}\!\left(p_\psi \,\|\, p_{\psi_k}\right) \le \epsilon`,
      ],
      expandables: [
        {
          kind: "reading",
          title: "From reality back to the simulator",
          subtitle: "Two works on adjusting simulators to measurements",
          papers: [
            {
              authors: "Yevgen Chebotar, Ankur Handa, Viktor Makoviychuk, Miles Macklin, Jan Issac, Nathan Ratliff, Dieter Fox",
              year: "2019",
              title: "Closing the Sim-to-Real Loop: Adapting Simulation Randomization with Real World Experience (SimOpt)",
              venue: "ICRA 2019 / arXiv:1810.05687",
              url: "https://arxiv.org/abs/1810.05687",
              takeaway: "Adjusted the centre and spread of the simulated worlds with a few attempts on a real robot arm, which avoided overcautious policies.",
            },
            {
              authors: "Taylor A. Howell, Simon Le Cleac'h, Jan Brüdigam, J. Zico Kolter, Mac Schwager, Zachary Manchester",
              year: "2022",
              title: "Dojo: A Differentiable Physics Engine for Robotics",
              venue: "arXiv:2203.00806",
              url: "https://arxiv.org/abs/2203.00806",
              takeaway: "A simulator that gives exact gradients through rigid contacts, useful for estimating physical properties and planning movements.",
            },
          ],
        },
      ],
    },
    {
      diagram: {
        id: "rrl-5-6",
        caption:
          "A real arm has an unknown mass, damping and bounciness (green). Run up to three test movements. After each one, the candidate simulations (blue) gather more closely around the values that explain the real movement, and the remaining error becomes smaller.",
      },
    },
    {
      heading: "The methods side by side",
      table: {
        rows: [
          [
            "Method",
            "What the simulator must offer",
            "Real data needed",
            "How fast it adapts",
            "Main weakness",
          ],
          [
            "PPO with DR, no memory [8](#ref-8), [9](#ref-9)",
            "Any fast simulator (MJX, PhysX)",
            "None",
            "Not at all",
            "Overcautious if the range is wide",
          ],
          [
            "ADR with memory [10](#ref-10)",
            "Any fast simulator, with tests at the edges",
            "None",
            "About 0.3–1.0 s, through its memory",
            "Learns slowly if the range grows fast",
          ],
          [
            "Teacher and student, RMA [11](#ref-11), [12](#ref-12)",
            "A fast simulator that reveals $e_t$",
            "None (fine-tuning optional)",
            "About 0.1–0.4 s",
            "Fails if the real change is not covered by $e_t$",
          ],
          [
            "SHAC [14](#ref-14)",
            r`A differentiable simulator ($H \approx 16$)`,
            "None, or a model",
            "Depends on the policy",
            "Noisy gradients at very hard impacts",
          ],
          [
            "SimOpt [16](#ref-16)",
            "A simulator with adjustable properties",
            "1–5 test movements",
            "Between training rounds",
            r`Errors if something outside $\xi$ matters`,
          ],
        ],
      },
    },
    {
      heading: "What to remember",
      paragraphs: [
        r`Three things separate simulation from reality. Simulated contacts are softer or less exact than real ones [1](#ref-1), [3](#ref-3), [4](#ref-4). Real motors lose torque at high speed and react about $15\text{ ms}$ late [6](#ref-6), [17](#ref-17). And the properties $\xi$ of the world are unknown. A robot without memory answers the last point with constant caution. With memory, ADR or RMA it recognizes the conditions as it walks [9](#ref-9), [10](#ref-10), [12](#ref-12). Differentiable simulators give exact gradients over short windows [14](#ref-14), and SimOpt corrects the simulator with a few real movements [16](#ref-16).`,
        "All these methods need a good simulator written by engineers. What if the robot has to handle cloth, liquids or cables, for which no accurate simulator exists, and every real attempt takes minutes? In **Chapter 6** the robot **learns its own model of the world** from data.",
      ],
    },
  ],
  references: [
    {
      id: 1,
      authors: "Emanuel Todorov, Tom Erez, Yuval Tassa",
      year: "2012",
      title: "MuJoCo: A physics engine for model-based control",
      venue: "IEEE/RSJ IROS 2012",
      note: "Described a fast physics engine with slightly soft contacts that can be tuned.",
    },
    {
      id: 2,
      authors: "David E. Stewart, Jeffrey C. Trinkle",
      year: "1996",
      title: "An implicit time-stepping scheme for rigid body dynamics with inelastic collisions and Coulomb friction",
      venue: "International Journal for Numerical Methods in Engineering",
      note: "A classical method for computing impacts and friction step by step.",
    },
    {
      id: 3,
      authors: "Miles Macklin, Kenny Erleben, Matthias Müller, Nuttapong Chentanez, Stefan Jeschke, Viktor Makoviychuk",
      year: "2019",
      title: "Non-smooth Newton methods for deformable multi-body dynamics",
      venue: "ACM Transactions on Graphics (TOG)",
      note: "Examined the iterative solvers that are used in many fast simulators today.",
    },
    {
      id: 4,
      authors: "Viktor Makoviychuk, Lukasz Wawrzyniak, Yunrong Guo, Michelle Lu, Kier Storey, Miles Macklin, David Hoeller, Nikita Rudin, Arthur Allshire, Ankur Handa, Gavriel State",
      year: "2021",
      title: "Isaac Gym: High Performance GPU-Based Physics Simulation for Robot Learning",
      venue: "NeurIPS Datasets & Benchmarks 2021",
      url: "https://arxiv.org/abs/2108.10470",
      note: "Ran physics and learning on the same graphics processor, with more than 100,000 steps per second.",
    },
    {
      id: 5,
      authors: "Mayank Mittal, Calvin Yu, Qinxi Yu, Jingzhou Liu, Nikita Rudin, David Hoeller, Jia Lin Yuan, Ritvik Singh, Yunrong Guo, Hammad Mazhar, Ajay Mandlekar, Buck Babich, Gavriel State, Marco Hutter, Animesh Garg",
      year: "2023",
      title: "Orbit: A Unified Simulation Framework for Interactive Robot Learning Environments",
      venue: "IEEE RA-L 2023",
      url: "https://arxiv.org/abs/2301.04195",
      note: "A common software basis for robots, sensors and learning, today known as Isaac Lab.",
    },
    {
      id: 6,
      authors: "Jemin Hwangbo, Joonho Lee, Alexey Dosovitskiy, Dario Bellicoso, Vassilios Tsounis, Vladlen Koltun, Marco Hutter",
      year: "2019",
      title: "Learning agile and dynamic motor skills for legged robots",
      venue: "Science Robotics 2019",
      note: "Learned from recordings how real motors respond, including their delay.",
    },
    {
      id: 7,
      authors: "Nikita Rudin, David Hoeller, Philipp Reist, Marco Hutter",
      year: "2022",
      title: "Learning to Walk in Minutes Using Massively Parallel Deep Reinforcement Learning",
      venue: "CoRL 2021",
      url: "https://arxiv.org/abs/2109.11978",
      note: "Trained a four-legged robot within 20 minutes on one graphics processor.",
    },
    {
      id: 8,
      authors: "Josh Tobin, Rachel Fong, Alex Ray, Jonas Schneider, Wojciech Zaremba, Pieter Abbeel",
      year: "2017",
      title: "Domain Randomization for Transferring Deep Neural Networks from Simulation to the Real World",
      venue: "IEEE/RSJ IROS 2017",
      url: "https://arxiv.org/abs/1703.06907",
      note: "Varied the look of the simulation so strongly that reality became just one more variation.",
    },
    {
      id: 9,
      authors: "Xue Bin Peng, Marcin Andrychowicz, Wojciech Zaremba, Pieter Abbeel",
      year: "2018",
      title: "Sim-to-Real Transfer of Robotic Control with Dynamics Randomization",
      venue: "IEEE ICRA 2018",
      url: "https://arxiv.org/abs/1710.06537",
      note: "Varied mass, friction and delay, and let a policy with memory adapt.",
    },
    {
      id: 10,
      authors: "OpenAI: Ilge Akkaya, Marcin Andrychowicz, Maciek Chociej, Mateusz Litwin, Bob McGrew, Arthur Petron, Alex Paino, Matthias Plappert, Glenn Powell, Raphael Ribas, Jonas Schneider, Nikolas Tezak, Jerry Tworek, Peter Welinder, Lilian Weng, Qiming Yuan, Wojciech Zaremba, Lei Zhang",
      year: "2019",
      title: "Solving Rubik's Cube with a Robot Hand",
      venue: "arXiv:1910.07113",
      url: "https://arxiv.org/abs/1910.07113",
      note: "Widened the variation automatically whenever the robot had mastered it.",
    },
    {
      id: 11,
      authors: "Tao Chen, Jie Xu, Pulkit Agrawal",
      year: "2021",
      title: "A System for General In-Hand Object Re-Orientation",
      venue: "CoRL 2021",
      note: "Trained a teacher that knows everything, and a student that must manage with real sensors.",
    },
    {
      id: 12,
      authors: "Ashish Kumar, Zipeng Fu, Deepak Pathak, Jitendra Malik",
      year: "2021",
      title: "RMA: Rapid Motor Adaptation for Legged Robots",
      venue: "RSS 2021",
      url: "https://arxiv.org/abs/2107.04034",
      note: "Trained with hidden knowledge first, then learned to estimate it from the recent past.",
    },
    {
      id: 13,
      authors: "Joonho Lee, Jemin Hwangbo, Lorenz Wellhausen, Vladlen Koltun, Marco Hutter",
      year: "2020",
      title: "Learning quadrupedal locomotion over challenging terrain",
      venue: "Science Robotics 2020",
      note: "Used teacher and student for walking blindly over mud, snow and rubble.",
    },
    {
      id: 14,
      authors: "Jie Xu, Viktor Makoviychuk, Yashraj Narang, Fabio Ramos, Wojciech Matusik, Animesh Garg, Miles Macklin",
      year: "2022",
      title: "Accelerated Policy Learning with Parallel Differentiable Simulation (SHAC)",
      venue: "ICLR 2022",
      url: "https://arxiv.org/abs/2204.07137",
      note: "Used the derivatives of the simulation over short windows, with a critic for the rest.",
    },
    {
      id: 15,
      authors: "Taylor A. Howell, Simon Le Cleac'h, Jan Brüdigam, J. Zico Kolter, Mac Schwager, Zachary Manchester",
      year: "2022",
      title: "Dojo: A Differentiable Physics Engine for Robotics",
      venue: "arXiv:2203.00806",
      url: "https://arxiv.org/abs/2203.00806",
      note: "A simulator that also delivers exact derivatives for contacts.",
    },
    {
      id: 16,
      authors: "Yevgen Chebotar, Ankur Handa, Viktor Makoviychuk, Miles Macklin, Jan Issac, Nathan Ratliff, Dieter Fox",
      year: "2019",
      title: "Closing the Sim-to-Real Loop: Adapting Simulation Randomization with Real World Experience",
      venue: "IEEE ICRA 2019",
      url: "https://arxiv.org/abs/1810.05687",
      note: "Adjusted the simulation step by step with measurements from the real robot.",
    },
    {
      id: 17,
      authors: "Gabriel B. Margolis, Ge Yang, Kartik Paigwar, Tao Chen, Pulkit Agrawal",
      year: "2022",
      title: "Rapid Locomotion via Reinforcement Learning",
      venue: "RSS 2022",
      url: "https://arxiv.org/abs/2205.02824",
      note: "Taught a four-legged robot to run fast, taking the limits of its motors into account.",
    },
  ],
};
