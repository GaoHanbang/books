import type { Chapter } from "@/lib/types";

const r = String.raw;

export const rrlChapter7: Chapter = {
  slug: "chapter-7-legged-and-humanoids",
  number: "7",
  title: "Robots That Walk",
  published: "Dec 8, 2026",
  updated: "Dec 22, 2026",
  summary:
    "A robot on legs can fall at any moment. This chapter shows how it catches itself with a well-placed step, how rhythms such as walking and trotting arise, how it copes with stairs and gaps, and how a humanoid carries a box without tipping over.",
  futureRef:
    r`When you read about a new walking robot, four questions help. Where is the Capture Point $\xi = x + \dot{x}/\omega_0$ in relation to the feet [1](#ref-1)? Does the rhythm come from a given clock or from saving energy [5](#ref-5), [11](#ref-11)? How is what the robot knows in simulation passed on to its real sensors [4](#ref-4), [8](#ref-8)? And how do recorded human movements and corrections from the real robot help [9](#ref-9), [17](#ref-17)?`,
  introLiterature: {
    summary:
      "Seven works about robots on legs, from the mechanics of a single step to humanoids that jump and kick.",
    papers: [
      {
        id: 1,
        authors: "Jerry Pratt, John Carff, Sergey Drakunov, Ambarish Goswami",
        year: "2006",
        title: "Capture Point: A Step toward Humanoid Push Recovery",
        venue: "IEEE-RAS International Conference on Humanoid Robots",
        note: "Calculated where a falling robot must place its foot to come to rest with one step.",
      },
      {
        id: 4,
        authors: "Joonho Lee, Jemin Hwangbo, Lorenz Wellhausen, Vladlen Koltun, Marco Hutter",
        year: "2020",
        title: "Learning Quadrupedal Locomotion over Challenging Terrain",
        venue: "Science Robotics",
        note: "A teacher that knows the terrain trains a student that only feels its own joints. The student walks over unseen steps and recovers from slips.",
      },
      {
        id: 6,
        authors: "Nikita Rudin, David Hoeller, Philipp Reist, Marco Hutter",
        year: "2022",
        title: "Learning to Walk in Minutes Using Massively Parallel Deep Reinforcement Learning",
        venue: "CoRL 2021 / PMLR",
        url: "https://arxiv.org/abs/2109.11978",
        note: "Trained 4,096 simulated quadrupeds at once on a single graphics card, and shortened the training from days to minutes.",
      },
      {
        id: 8,
        authors: "Ziwen Zhuang, Zipeng Fu, Jianren Wang, Hang Zhao",
        year: "2023",
        title: "Robot Parkour Learning",
        venue: "CoRL 2023",
        url: "https://arxiv.org/abs/2309.05665",
        note: "Taught a four-legged robot to cross gaps and climb high steps, using softened physics at first and only a depth camera in the end.",
      },
      {
        id: 9,
        authors: "Xue Bin Peng, Ze Ma, Pieter Abbeel, Sergey Levine, Angjoo Kanazawa",
        year: "2021",
        title: "AMP: Adversarial Motion Priors for Stylized Physics-Based Character Control",
        venue: "ACM Transactions on Graphics (SIGGRAPH 2021)",
        url: "https://arxiv.org/abs/2104.02180",
        note: "Replaced the exact copying of recorded movements with a judge that only asks whether a movement looks natural.",
      },
      {
        id: 13,
        authors: "Tairan He, Zhengyi Luo, Xialin He, Wenli Xiao, Chong Zhang, et al.",
        year: "2024",
        title: "OmniH2O: Universal and Dexterous Human-to-Humanoid Whole-Body Teleoperation and Learning",
        venue: "CoRL 2024",
        note: "One controller for the whole body of a humanoid, so that carrying with the arms and balancing with the legs work together.",
      },
      {
        id: 17,
        authors: "Tairan He, Jiawei Gao, Wenli Xiao, Yuanhang Zhang, Zi Wang, Jiashun Wang, Zhengyi Luo, Guanya Shi, et al.",
        year: "2025",
        title: "ASAP: Aligning Simulation and Real-World Physics for Learning Agile Humanoid Whole-Body Skills",
        venue: "RSS 2025",
        note: "Learned from recordings of the real robot how the simulator must be corrected, so that jumps and kicks transfer to reality.",
      },
    ],
  },
  sections: [
    {
      paragraphs: [
        "*Try to stand on one leg while someone gives you a gentle push. For a moment you sway, then your foot moves by itself and catches you. Walking is a series of small falls, each caught in time. A robot on legs has to learn the same, because nothing holds it but the ground under its feet.*",
      ],
    },
    {
      heading: "What this chapter covers",
      paragraphs: [
        "A robot arm in a factory is bolted to the floor. Whatever it lifts, the floor holds it. A robot on two or four legs has no such support. It is called a **floating-base** system [2](#ref-2), [3](#ref-3), because no motor connects its body to the world. It can move forward or stop a stumble only by pushing its feet against the ground, and the ground may be slippery.",
        r`For about thirty years, engineers used simplified models for this: the **linear inverted pendulum model (LIPM)** [2](#ref-2), the **zero moment point (ZMP)**, and stepping to the **Capture Point** [1](#ref-1). These work well on flat floors. They reach their limits when a leg hits an unseen kerb, when a wet stone slips, or when a humanoid carries an $8\text{ kg}$ box [7](#ref-7), [13](#ref-13). Reinforcement learning offers another way: thousands of simulated robots practise in parallel [6](#ref-6), and what they learn is passed on to the real one.`,
        "The chapter begins with balance. We calculate where a falling robot must step, and give it a push [1](#ref-1). Then we look at rhythms such as walk and trot, and at the energy they need [5](#ref-5), [11](#ref-11). Section 3 compares robots that only feel the ground with robots that see it [4](#ref-4), [7](#ref-7), [8](#ref-8).",
        "Section 4 shows how recorded human movements make a robot move more naturally [9](#ref-9), [10](#ref-10). In Section 5 arms and legs work together in humanoid robots [13](#ref-13), [14](#ref-14), [15](#ref-15), and recordings of the real robot improve the simulator for jumps and kicks [17](#ref-17).",
      ],
    },
    {
      heading: "1. Balance, and the step that catches a fall",
      paragraphs: [
        r`We begin with the equation of motion of a robot on legs. It has $n_j$ joints with motors. In addition its body can move freely in six ways, three directions of position $p_b \in \mathbb{R}^3$ and three rotations $R_b \in SO(3)$, without any motor of their own. All of them together are written as $q \in \mathbb{R}^{6 + n_j}$:`,
      ],
      equations: [
        r`M(q)\ddot{q} + C(q, \dot{q})\dot{q} + g(q) = S^\top \tau + J_c(q)^\top \lambda_c, \qquad S = \begin{bmatrix} 0_{n_j \times 6} & I_{n_j} \end{bmatrix}`,
      ],
    },
    {
      paragraphs: [
        r`The left side describes the motion: $M(q)$ is the inertia, $C(q,\dot{q})\dot{q}$ collects the forces caused by turning motions, and $g(q)$ is gravity. On the right are the torques of the motors, $\tau \in \mathbb{R}^{n_j}$, and the forces of the ground at the feet, $J_c(q)^\top \lambda_c$. The matrix $S$ says which movements have a motor. The first six rows of $S^\top \tau$ are zero: no motor acts directly on the body as a whole.`,
        r`This has a clear consequence. While all feet are in the air ($\lambda_c = 0$), the robot can move its limbs, but the path of its **center of mass (CoM)** is already decided, like that of a thrown ball. Only the ground can change it, and the ground can only push, never pull ($\lambda_{c,z} \ge 0$) [1](#ref-1), [2](#ref-2).`,
        r`The full equation is complicated. Kajita et al. [2](#ref-2) and Pratt et al. [1](#ref-1) used a much simpler picture, the **linear inverted pendulum model (LIPM)**: a mass on a stick, like a broom balanced on a hand. The mass stays at the constant height $z_0$ and the body does not turn ($\dot{L} = 0$). The stick stands on the **center of pressure (CoP)** $x_{\text{cop}}$, the point under the foot where the ground pushes. The formulas give the acceleration, the natural rate $\omega_0$ of the pendulum, and a useful point $\xi$:`,
      ],
      equations: [
        r`\ddot{x} = \omega_0^2 \,(x - x_{\text{cop}}), \qquad \omega_0 = \sqrt{\frac{g}{z_0}}, \qquad \xi = x + \frac{\dot{x}}{\omega_0}`,
      ],
    },
    {
      paragraphs: [
        r`The point $\xi = x + \dot{x}/\omega_0$ is the **Capture Point** [1](#ref-1). It says where the robot must put its foot to come to rest, and depends on the position $x$ of the center of mass and on its speed. Its movement is $\dot{\xi} = \dot{x} + \ddot{x}/\omega_0 = \omega_0(\xi - x_{\text{cop}})$: it runs away from the center of pressure, and ever faster. If the foot is placed so that $x_{\text{cop}} = \xi$, then $\dot{\xi} = 0$, and the mass comes slowly to rest above the foot.`,
        r`Now with numbers. A humanoid of $1.7\text{ m}$ has its center of mass at $z_0 = 0.90\text{ m}$. With $g = 9.81\text{ m/s}^2$ we get $\omega_0 = \sqrt{9.81 / 0.90} = 3.30\text{ s}^{-1}$. Its foot reaches from $-0.10$ to $+0.12\text{ m}$. A push gives it a speed of $\dot{x} = 0.85\text{ m/s}$ at $x = 0.02\text{ m}$. The Capture Point jumps to $\xi = 0.02 + 0.85 / 3.30 = +0.278\text{ m}$, far beyond the toes at $+0.12\text{ m}$. Pressing with the toes is no longer enough. The robot has to take a step, to $\xi \approx +0.28\text{ m}$ if it could step at once. While the leg swings, the Capture Point runs on, so the foot must land somewhat farther ahead [1](#ref-1), [6](#ref-6).`,
      ],
      expandables: [
        {
          kind: "math",
          title: "Where the Capture Point comes from",
          subtitle: "The motion of the pendulum split into a part that calms down and a part that runs away",
          paragraphs: [
            r`We describe the motion $\ddot{x} = \omega_0^2(x - x_{\text{cop}})$ with two new quantities, $\xi = x + \dot{x}/\omega_0$ and $\zeta = x - \dot{x}/\omega_0$. Each of them then follows a simple rule of its own (first formula below). The second formula gives the energy of the pendulum in terms of both.`,
            r`The part $\zeta$ moves towards $x_{\text{cop}}$ and calms down by itself. The Capture Point $\xi$ moves away from it, at the rate $\omega_0$. During a step of duration $T_{\text{step}}$ it grows to $\xi(T_{\text{step}}) = x_{\text{cop}} + e^{\omega_0 T_{\text{step}}}(\xi(0) - x_{\text{cop}})$. Together with the longest possible step $L_{\max}$, this tells us how strong a push the robot can survive.`,
          ],
          equations: [
            r`\dot{\xi} = \omega_0(\xi - x_{\text{cop}}), \qquad \dot{\zeta} = -\omega_0(\zeta - x_{\text{cop}})`,
            r`E_{\text{LIPM}} = \frac{1}{2}\dot{x}^2 - \frac{1}{2}\omega_0^2 (x - x_{\text{cop}})^2 = -\frac{1}{2}\omega_0^2 (\xi - x_{\text{cop}})(\zeta - x_{\text{cop}})`,
          ],
          list: [
            r`**No step needed:** the robot can stop on the spot if and only if $\xi(0) \in \mathcal{S}_{\text{foot}}$, that is, if the Capture Point lies under the foot.`,
            r`**One step is enough:** this is possible if $\xi(T_{\text{step}})$ lies within the region $\mathcal{R}_{\text{step}}$ that the swinging foot can reach in time.`,
          ],
        },
      ],
    },
    {
      diagram: {
        id: "rrl-7-1",
        caption:
          "Push the robot with one of the buttons, or pull at its upper body. The cross on the ground marks the capture point ξ. If it leaves the foot, a robot whose feet stay in place falls over, while the other one takes a step.",
      },
    },
    {
      quiz: {
        question:
          r`A humanoid has its center of mass at $z_0 = 0.80\text{ m}$ ($g = 9.81\text{ m/s}^2$) and a foot that reaches from $-0.08$ to $+0.10\text{ m}$. A push gives it a speed of $\dot{x} = 0.56\text{ m/s}$ at $x = 0.00\text{ m}$. Can it stop without taking a step?`,
        answer:
          r`No. First, $\omega_0 = \sqrt{9.81 / 0.80} \approx 3.50\text{ s}^{-1}$. The Capture Point is $\xi = 0 + 0.56 / 3.50 = +0.160\text{ m}$, beyond the toes at $+0.10\text{ m}$. The ankle cannot move the center of pressure that far, so the robot must step to at least $+0.16\text{ m}$, and farther if the step takes time [1](#ref-1).`,
      },
    },
    {
      heading: "2. Walk, trot and bound: rhythm and energy",
      paragraphs: [
        "Not falling is a beginning, but it is not yet walking. If we only reward a four-legged robot for moving at a target speed $v_x^*$, it often finds odd solutions: it limps, hops on three legs, or trembles with its feet at 25 Hz. Two ideas help. One gives the robot a **rhythm** [5](#ref-5), the other lets it **save energy** [11](#ref-11).",
        r`Siekmann et al. [5](#ref-5) give the legs a common clock $\phi \in [0, 1)$, like a drummer. Each leg $i$ comes in with its own delay $\theta_i$, so its time is $\phi_i = (\phi + \theta_i) \bmod 1$. We write the delays in the order front left (FL), front right (FR), rear left (RL), rear right (RR). Then $[0, 0.5, 0.5, 0]$ is a **trot**, in which diagonal legs move together. $[0, 0.5, 0, 0.5]$ is a **pace**, $[0, 0, 0.5, 0.5]$ a **bound**, and $[0, 0.5, 0.25, 0.75]$ a **walk** with four separate steps.`,
        "The change between ground and air should not be abrupt, because that makes learning harder. It is therefore smoothed with a bell curve on a circle, the **von Mises distribution** [5](#ref-5). The formulas give this smooth schedule and the reward that belongs to it:",
      ],
      equations: [
        r`P_{\text{stance}}(\phi_i) = \int_0^r f_{\text{VM}}\!\left(2\pi(\phi_i - u); \kappa\right) du, \qquad r_t^{\text{clock}} = \sum_{i=1}^{N_{\text{legs}}} \Big[ c_v I_{\text{stance}}(\phi_i)\, e^{-\|\dot{p}_{i}\|^2 / \sigma_v^2} + c_f (1 - I_{\text{stance}}(\phi_i))\, e^{-F_{c,i}^2 / \sigma_f^2} \Big]`,
      ],
    },
    {
      paragraphs: [
        r`Here $r \in (0,1)$ is the **duty factor**, the share of a cycle that a foot spends on the ground, and $\kappa$ sets how sharp the change is. While the foot should stand ($I_{\text{stance}}(\phi_i) \approx P_{\text{stance}}(\phi_i)$ near one), the reward asks that it does not slip, so its speed $\|\dot{p}_i\|^2$ should be small. While it should swing, the reward asks that it does not touch the ground, so the force $F_{c,i}$ should be small [5](#ref-5), [6](#ref-6).`,
        "Fu et al. [11](#ref-11) showed that the rhythm does not even have to be given. It can appear by itself if the robot has to save energy. They used the **cost of transport (CoT)**, which compares the power needed with weight times speed. It works like the fuel consumption of a car, per kilogram and metre:",
      ],
      equations: [
        r`\text{CoT} = \frac{P_{\text{mech}} + P_{\text{Joule}}}{m\, g\, v} = \frac{\sum_j |\tau_j \dot{q}_j| + \alpha_R \tau_j^2}{m\, g\, v}`,
      ],
    },
    {
      paragraphs: [
        "The first part of the power is the mechanical work of the joints, the second the heat produced in the motors. Which rhythm costs least depends on the speed, as with people, who change from walking to running.",
        r`At low speed ($v \approx 0.4\text{ m/s}$) a **walk** with three feet on the ground is cheapest (duty factor $r \approx 0.75$), because the body hardly moves up and down. Above about $1.2\text{ m/s}$ the legs would have to swing very fast, the motors would become hot, and a **trot** ($r \approx 0.5$) is better. Above $2.2\text{ m/s}$ the steps of a trot cannot become any longer. Then a **bound** or gallop allows longer strides [11](#ref-11).`,
      ],
      expandables: [
        {
          kind: "math",
          title: "Smooth changes between ground and air",
          subtitle: "Why a hard switch disturbs learning, and how the von Mises curve avoids it",
          paragraphs: [
            r`A simple schedule $\mathbb{I}[\phi_i < r]$ jumps from $1$ to $0$ at the moment $\phi_i = r$. But the foot never lands at exactly the planned moment; small differences ($\pm 15\text{ ms}$) are normal. A policy that is punished for each of them learns to hesitate above the ground or to stamp too early.`,
            r`The schedule is therefore blurred with a von Mises curve, $f_{\text{VM}}(\theta; \kappa) \propto \exp(\kappa \cos \theta)$. The result is a gentle ramp at the beginning and end of each contact (formula below). The larger $\kappa$, the steeper the ramp; typical values are $\kappa \in [4, 12]$.`,
          ],
          equations: [
            r`\Phi_{\text{VM}}(x; \kappa) = \int_{-\pi}^{x} \frac{e^{\kappa \cos u}}{2\pi I_0(\kappa)}\, du, \qquad I_{\text{stance}}(\phi_i) = \Phi_{\text{VM}}(2\pi\phi_i; \kappa) - \Phi_{\text{VM}}(2\pi(\phi_i - r); \kappa)`,
          ],
          list: [
            r`**Two opposite wishes:** on the ground ($I_{\text{stance}} \to 1$) the foot may press but should not move. In the air ($I_{\text{stance}} \to 0$) it may move but should not press.`,
            "**The rhythm adapts:** at a higher target speed $v_x^*$, and with energy costs in the reward, the best duty factor $r$ falls smoothly from $0.75$ (walk) towards $0.35$ (bound) [5](#ref-5), [11](#ref-11).",
          ],
        },
      ],
    },
    {
      diagram: {
        id: "rrl-7-2",
        caption:
          "A four-legged robot in four gaits. Drag the scene to turn it. The bars show when each foot is on the ground; letters stand for front, rear, left and right. The curves show how much energy each gait needs. Change the speed and find the cheapest gait for it. This is a simplified model.",
      },
    },
    {
      quiz: {
        question:
          r`The delays of the four legs are $[\theta_{\text{FL}}, \theta_{\text{FR}}, \theta_{\text{RL}}, \theta_{\text{RR}}] = [0,\; 0.5,\; 0.5,\; 0]$. Which legs move together, and what is this gait called?`,
        answer:
          r`Front left ($\theta_{\text{FL}} = 0$) moves together with rear right ($\theta_{\text{RR}} = 0$). Front right and rear left (both $0.5$) follow half a cycle later. Diagonal pairs touch the ground together, so this is a **trot** [5](#ref-5).`,
      },
    },
    {
      heading: "3. Feeling the ground, or seeing it",
      paragraphs: [
        r`Outdoors there is wet moss, loose gravel, stairs, and gaps of $0.5\text{ m}$. In simulation a policy can be told everything: the exact shape of the ground, for example as $187$ height values $h_t^{\text{scan}} \in \mathbb{R}^{187}$, and the friction $\mu$. A real robot has only its sensors. Cameras are dazzled by the sun, images arrive late, and nobody can see how slippery the ground under dry leaves is [4](#ref-4), [7](#ref-7). There are two main answers to this.`,
        r`**First, walking by feel.** You can walk down a dark staircase because your feet tell you where the steps are. Lee et al. [4](#ref-4) trained a robot in this way. A **teacher** $\pi_{\text{teach}}(a_t \mid s_t, e_t)$ learns with full knowledge $e_t$ of terrain and friction. A **student** $\pi_{\text{stud}}(a_t \mid o_{t-H:t})$ then learns to imitate it, but receives only what the robot itself can feel: joint angles, speeds, tilt and its last actions, over the past $H$ steps. When a leg hits an unseen step, the joints suddenly slow down. Within $20\text{ ms}$ the student recognizes this pattern and lifts the leg higher, a **stumble reflex** [4](#ref-4).`,
        r`**Second, walking by sight.** Before a gap of $0.45\text{ m}$ or a wall of $0.50\text{ m}$, a reflex comes too late. When the foot feels nothing below it, the robot is already falling. It must look ahead, with height measurements or a depth camera [7](#ref-7), [8](#ref-8), [12](#ref-12), [18](#ref-18). In **Robot Parkour Learning** [8](#ref-8), a separate policy first learns each kind of obstacle. At the beginning the physics is softened, and touching an obstacle costs only a small penalty, so that the robot dares to jump. Then a single student learns all these skills using only the depth camera [8](#ref-8), [12](#ref-12).`,
        r`Three works in *Science Robotics* (2024) went further. **ANYmal Parkour** [18](#ref-18) combined perception, route planning and movement, and climbed boxes and rubble at $2\text{ m/s}$. Haarnoja et al. [19](#ref-19) taught small humanoids to play football one against one. Radosavovic et al. [20](#ref-20) used a Transformer that predicts the next action from the past ones, and a full-size humanoid walked outdoors.`,
      ],
      expandables: [
        {
          kind: "reading",
          title: "From stumble reflexes to parkour",
          subtitle: "Seven works on robots that feel and see the ground",
          papers: [
            {
              authors: "Joonho Lee, Jemin Hwangbo, Lorenz Wellhausen, Vladlen Koltun, Marco Hutter",
              year: "2020",
              title: "Learning Quadrupedal Locomotion over Challenging Terrain",
              venue: "Science Robotics",
              takeaway: "A student without a camera walks through mud, snow and rubble, using only what it feels in its joints.",
            },
            {
              authors: "Takahiro Miki, Joonho Lee, Jemin Hwangbo, Lorenz Wellhausen, Vladlen Koltun, Marco Hutter",
              year: "2022",
              title: "Learning Robust Perceptive Locomotion for Quadrupedal Robots in the Wild",
              venue: "Science Robotics",
              takeaway: "Adds noisy depth measurements, and relies on feeling alone when dust or bright light makes them useless.",
            },
            {
              authors: "Ananye Agarwal, Ashish Kumar, Jitendra Malik, Deepak Pathak",
              year: "2022",
              title: "Legged Locomotion in Challenging Terrains using Egocentric Vision",
              venue: "CoRL 2022",
              takeaway: "A small, inexpensive robot climbs stairs and kerbs with a single depth camera at the front.",
            },
            {
              authors: "Ziwen Zhuang, Zipeng Fu, Jianren Wang, Hang Zhao",
              year: "2023",
              title: "Robot Parkour Learning",
              venue: "CoRL 2023",
              url: "https://arxiv.org/abs/2309.05665",
              takeaway: "Learns with softened physics at first, and then crosses gaps, hurdles and narrow passages with a depth camera.",
            },
            {
              authors: "David Hoeller, Nikita Rudin, Dhionis Sako, Marco Hutter",
              year: "2024",
              title: "ANYmal Parkour: Learning Agile Navigation for Quadrupedal Robots",
              venue: "Science Robotics",
              takeaway: "Combines perception and several movement skills, so that ANYmal climbs boxes and crosses rubble at 2 m/s.",
            },
            {
              authors: "Tuomas Haarnoja, Ben Moran, Guy Lever, Sandy H. Huang, Dhruva Tirumala, Jan Humplik, et al.",
              year: "2024",
              title: "Learning Agile Soccer Skills for a Bipedal Robot with Deep Reinforcement Learning",
              venue: "Science Robotics",
              takeaway: "A small humanoid with 20 joints learned in simulation to run, turn, get up after a fall and play football one against one.",
            },
            {
              authors: "Ilija Radosavovic, Tete Xiao, Bike Zhang, Trevor Darrell, Jitendra Malik, Koushil Sreenath",
              year: "2024",
              title: "Real-World Humanoid Locomotion with Reinforcement Learning",
              venue: "Science Robotics",
              takeaway: "A Transformer that predicts the next action from past sensor values and actions, and walks outdoors without further training.",
            },
          ],
        },
      ],
    },
    {
      diagram: {
        id: "rrl-7-3",
        caption:
          "A robot crosses gaps, hurdles and stairs. With a camera it sees obstacles in time and lifts its body before it reaches them. Without a camera it notices them only when a leg hits something, and it stumbles more often. Choose a kind of ground and compare the number of stumbles.",
      },
    },
    {
      quiz: {
        question:
          "A robot that only feels the ground manages gravel and low stairs almost as well as one that sees. Why does it fail at wide gaps and high walls?",
        answer:
          r`On gravel and stairs, the foot or leg touches something early enough. A reflex within $20\text{ ms}$ can still lift the leg before the robot tips over [4](#ref-4). At a wide gap the first thing the robot feels is empty air, and at a high wall it is a collision at full speed. Then it is too late, so the robot has to look ahead [8](#ref-8), [12](#ref-12).`,
      },
    },
    {
      heading: "4. Moving naturally: learning a style instead of a script",
      paragraphs: [
        r`We often want a robot not only to arrive, but to move smoothly, with arms that swing along. The obvious way is to record a person with **motion capture (mocap)** and to copy the recording $\hat{q}_{0:T}$. At every moment the robot is rewarded for being close to the recorded pose, so it minimizes $\sum_t \|\hat{q}_t - q_t\|_2^2$.`,
        r`This works as long as the robot does exactly the same thing as the person. Suppose the recording walks straight ahead at $1.0\text{ m/s}$, and the robot now has to turn by $45^\circ$ around a pillar. It can follow the recording and miss the way, or follow the way and be punished for every pose.`,
        r`**Adversarial motion priors (AMP)** [9](#ref-9), [10](#ref-10) solve this conflict. A dance teacher does not compare every finger with a video; they see at a glance whether a movement looks right. AMP trains such a judge, the **discriminator** $D_\phi(s_t, s_{t+1})$. It sees a tiny piece of movement, from one moment to the next, and decides whether it comes from the recordings $\mathcal{M}$ or from the robot $\pi_\theta$. The first formula trains the judge to answer $+1$ for recordings and $-1$ for the robot. The second turns its answer into a reward for style and adds it to the reward for the task:`,
      ],
      equations: [
        r`\mathcal{L}_{\text{AMP}}(\phi) = \mathbb{E}_{(s,s')\sim\mathcal{M}}\big[(D_\phi(s,s') - 1)^2\big] + \mathbb{E}_{(s,s')\sim\pi_\theta}\big[(D_\phi(s,s') + 1)^2\big] + \frac{w_{\text{gp}}}{2}\,\mathbb{E}_{(s,s')\sim\mathcal{M}}\big[\|\nabla_{(s,s')} D_\phi(s,s')\|_2^2\big]`,
        r`r_t^{\text{style}} = \max\!\left[0,\; 1 - 0.25\big(D_\phi(s_t, s_{t+1}) - 1\big)^2\right], \qquad r_t = w_G r_t^{\text{task}} + w_S r_t^{\text{style}}`,
      ],
    },
    {
      paragraphs: [
        r`If the judge takes the robot's movement for a recorded one ($D_\phi \to +1$), the style reward is $r_t^{\text{style}} = 1$. If the movement looks stiff ($D_\phi \to -1$), it is $0$. The judge knows **neither a clock nor a script**. The robot may therefore combine pieces of all recordings, in any order, as the task requires [9](#ref-9), [10](#ref-10).`,
        "The program below contains the judge, its training and the combined reward:",
      ],
      code: {
        language: "python",
        content: `import torch
import torch.nn as nn

class AMPDiscriminator(nn.Module):
    def __init__(self, obs_dim: int, hidden: int = 512):
        super().__init__()
        self.net = nn.Sequential(
            nn.Linear(obs_dim * 2, hidden), nn.ELU(),
            nn.Linear(hidden, hidden // 2), nn.ELU(),
            nn.Linear(hidden // 2, 1),
        )

    def forward(self, s_t: torch.Tensor, s_next: torch.Tensor) -> torch.Tensor:
        return self.net(torch.cat([s_t, s_next], dim=-1)).squeeze(-1)

def amp_loss_and_reward(
    disc: AMPDiscriminator,
    mocap_s: torch.Tensor, mocap_s_next: torch.Tensor,
    policy_s: torch.Tensor, policy_s_next: torch.Tensor,
    task_rew: torch.Tensor, w_task: float = 0.7, w_style: float = 0.3, w_gp: float = 10.0,
):
    mocap_in = torch.cat([mocap_s, mocap_s_next], dim=-1).requires_grad_(True)
    d_real = disc.net(mocap_in).squeeze(-1)
    d_fake = disc(policy_s.detach(), policy_s_next.detach())

    grad = torch.autograd.grad(d_real.sum(), mocap_in, create_graph=True)[0]
    gp = 0.5 * w_gp * (grad.pow(2).sum(dim=-1)).mean()
    loss_d = ((d_real - 1.0).pow(2)).mean() + ((d_fake + 1.0).pow(2)).mean() + gp

    with torch.no_grad():
        d_pol = disc(policy_s, policy_s_next)
        r_style = torch.clamp(1.0 - 0.25 * (d_pol - 1.0).pow(2), min=0.0)
        total_rew = w_task * task_rew + w_style * r_style
    return loss_d, total_rew`,
      },
      expandables: [
        {
          kind: "math",
          title: "Why the judge must not become too strict",
          subtitle: "A gentler loss function and a penalty against sharp borders",
          paragraphs: [
            r`At the beginning the robot moves so badly that the judge can tell the difference with ease. In the usual form of such a contest (a **GAN**, generative adversarial network), its answers then become extreme, $\sigma(z)$ saturates, and the robot receives no hint how to improve.`,
            r`The version used here (**least-squares GAN**) aims at the fixed values $+1$ and $-1$, so there is a useful slope even far away from the goal (first part of the formula). The penalty $\frac{w_{\text{gp}}}{2}\mathbb{E}_{\mathcal{M}}[\|\nabla_{(s,s')} D_\phi\|^2]$, taken with respect to the inputs of the judge, prevents the judge from drawing very sharp borders around the individual recordings, which would punish even small deviations [9](#ref-9), [10](#ref-10).`,
          ],
          equations: [
            r`\frac{\partial r_t^{\text{style}}}{\partial D_\phi} = -0.5\,(D_\phi - 1)\;\text{for } D_\phi \in [-1, 3], \qquad \|\nabla_{(s,s')} D_\phi(s,s')\|_2 \text{ bounded by } w_{\text{gp}}`,
          ],
          list: [
            "**Remember older movements:** the judge is also shown movements from earlier in the training. Otherwise it forgets them, and the robot keeps switching between a few habits.",
            "**Show only the movement:** the judge sees joint angles, speeds, foot heights and the speed of the body, but not the position $(x, y)$ in the room. A good style looks the same everywhere.",
          ],
        },
      ],
    },
    {
      diagram: {
        id: "rrl-7-4",
        caption:
          "A figure reaches for the green goal, which you can drag. When it copies every pose, it is pulled back to the recorded hand position and misses distant goals. When it learns only the style, it reaches the goal and still looks natural. This is a simplified model.",
      },
    },
    {
      quiz: {
        question:
          r`The judge gives a stiff step $D_\phi(s_t, s_{t+1}) = -0.5$ and a smooth one $D_\phi(s_t, s_{t+1}) = +0.8$. How large are the style rewards $r_t^{\text{style}}$?`,
        answer:
          r`We use $r_t^{\text{style}} = \max[0,\; 1 - 0.25(D_\phi - 1)^2]$. For $D_\phi = -0.5$ this is $1 - 0.25(-1.5)^2 = 1 - 0.5625 = 0.4375$. For $D_\phi = +0.8$ it is $1 - 0.25(-0.2)^2 = 1 - 0.01 = 0.990$. The smooth step receives nearly the full reward, without copying any particular pose [9](#ref-9).`,
      },
    },
    {
      heading: "5. Arms and legs together: humanoid robots",
      paragraphs: [
        r`When you carry a heavy box, you lean back without thinking about it. A humanoid has to learn this. Suppose it weighs $50\text{ kg}$, walks down a slope of $10^\circ$ and holds a box of $8\text{ kg}$ in front of it, $0.45\text{ m}$ away. The box moves the common center of mass forward by $\Delta x_{\text{com}} = \frac{8 \times 0.45}{50 + 8} = +0.062\text{ m}$. That is more than half of what the foot allows. If one controller moves the legs and another one the arms, and neither knows about the other, the robot is in danger of falling.`,
        "Newer methods train one controller for the whole body. The table compares four of them:",
      ],
      table: {
        rows: [
          [
            "Method",
            "Arms and legs",
            "What the controller is told",
            "Strengths",
          ],
          [
            "**ExBody / ExBody2** [14](#ref-14), [16](#ref-16)",
            "One policy; the upper body follows a recording, the legs keep the balance",
            "Speed of the body and recorded movements of the upper body",
            "Expressive gestures and dancing without falling",
          ],
          [
            "**OmniH2O** [13](#ref-13)",
            "One policy for the whole body, guided by a person or by another program",
            "Positions of head and hands; learned from a teacher with full knowledge",
            "Grasping and carrying loads with the whole body",
          ],
          [
            "**HOVER** [15](#ref-15)",
            "One policy learned from several kinds of commands",
            "A selection of commands (speed, height of the pelvis, pose of the hands), the rest masked",
            "Changes smoothly between walking and handling objects",
          ],
          [
            "**ASAP** [17](#ref-17)",
            "Two stages of learning, with a correction of the simulator",
            r`Recordings of the real robot, from which the correction $\Delta a_\psi(s_t, a_t)$ is learned`,
            "Fast jumps and kicks, where random variation is not enough",
          ],
        ],
      },
    },
    {
      paragraphs: [
        "**ASAP** (He et al. [17](#ref-17)) answers a question from Chapter 5. There we varied friction, masses and motors at random (**domain randomization, DR**), until one policy could cope with every version. For steady walking this is fine. For a high jump it is not: motors reach their limits, soles give way and joints have play, always in the same characteristic way. A policy that is prepared for everything becomes overcautious and hardly jumps at all.",
        r`ASAP therefore measures the difference between simulator and reality [17](#ref-17). A first policy $\pi_{\text{pre}}$ is trained in simulation. It makes a few short, safe attempts on the real robot, which are recorded as $\mathcal{D}_{\text{real}} = \{(s_t^{\text{real}}, a_t, s_{t+1}^{\text{real}})\}$. Then a small network learns a correction $\Delta a_\psi(s_t, a_t)$ of the commands. With the corrected command $a_t + \Delta a_\psi(s_t, a_t)$ the simulator should do what the real robot did. The formula minimizes the remaining difference:`,
      ],
      equations: [
        r`\min_\psi \; \mathbb{E}_{(s_t^{\text{real}}, a_t, s_{t+1}^{\text{real}}) \sim \mathcal{D}_{\text{real}}} \Big[\big\|\mathcal{T}_{\text{sim}}\big(s_t^{\text{real}},\; a_t + \Delta a_\psi(s_t^{\text{real}}, a_t)\big) - s_{t+1}^{\text{real}}\big\|_2^2\Big]`,
      ],
    },
    {
      paragraphs: [
        "With this correction the simulator behaves much more like the real robot, including slow motors and yielding soles. The policy is now trained further in the corrected simulator. It no longer has to be prepared for every imaginable robot, only for this one, and jumps and kicks transfer much better to reality [17](#ref-17).",
      ],
      expandables: [
        {
          kind: "reading",
          title: "Four controllers for the whole body",
          subtitle: "How humanoids learned to dance, to carry and to switch between tasks",
          papers: [
            {
              authors: "Xuxin Cheng, Yandong Ji, Junming Chen, Ruihan Yang, Ge Yang, Xiaolong Wang",
              year: "2024",
              title: "Expressive Whole-Body Control for Humanoid Robots (ExBody)",
              venue: "RSS 2024",
              takeaway: "The upper body follows recorded movements closely, the legs only the speed, so a humanoid can wave and dance without falling.",
            },
            {
              authors: "Tairan He, Zhengyi Luo, Xialin He, Wenli Xiao, Chong Zhang, et al.",
              year: "2024",
              title: "OmniH2O: Universal and Dexterous Human-to-Humanoid Whole-Body Teleoperation and Learning",
              venue: "CoRL 2024",
              takeaway: "One controller, guided only by the positions of head and hands from a virtual-reality headset, can also lift and carry loads.",
            },
            {
              authors: "Tairan He, Wenli Xiao, Toru Lin, Zhengyi Luo, Zhenjia Xu, Zhenyu Jiang, Jan Kautz, Changliu Liu, Guanya Shi, Xiaolong Wang, Linxi Fan, Yuke Zhu",
              year: "2024",
              title: "HOVER: Versatile Neural Whole-Body Controller for Humanoid Robots",
              venue: "ICRA 2025",
              takeaway: "One policy learned from several ways of giving commands, by hiding a random part of the commands during training.",
            },
            {
              authors: "Mazeyu Ji, Xuanbin Peng, Fangchen Liu, Jialong Li, Ge Yang, Xuxin Cheng, Xiaolong Wang",
              year: "2024",
              title: "ExBody2: Advanced Expressive Humanoid Whole-Body Control",
              venue: "arXiv 2024",
              takeaway: "Extends ExBody to faster movements of the whole body, with a curriculum of key points and less drift.",
            },
          ],
        },
        {
          kind: "math",
          title: "Why correct the command and not the next state?",
          subtitle: "The simulator keeps its physics, and only the input changes",
          paragraphs: [
            r`One could also train a network that predicts the next state $\hat{s}_{t+1}$ directly. But such a network does not know the rules of contact. After about ten steps, feet sink into the floor or slide where friction should hold them.`,
            r`ASAP keeps the simulator $\mathcal{T}_{\text{sim}}$ and changes only the command, by the limited amount $\Delta a_\psi(s_t, a_t)$. The simulator still takes care that feet do not sink into the floor and joints stay within their limits, while the motors respond like the real ones [17](#ref-17). The formula shows the corrected simulator and the policy that is trained in it:`,
          ],
          equations: [
            r`s_{t+1}^{\text{aligned}} = \mathcal{T}_{\text{sim}}\big(s_t,\; a_t + \Delta a_\psi(s_t, a_t)\big), \qquad \pi_{\text{fine}}^* = \arg\max_\pi \mathbb{E}_{\mathcal{T}_{\text{aligned}}}\!\left[\sum_{t=0}^T \gamma^t r(s_t, a_t)\right]`,
          ],
          list: [
            r`**No derivative of the simulator needed:** the correction $\Delta a_\psi$ can be learned with reinforcement learning itself. PPO is rewarded for following the recorded movements.`,
            "**Useful for new movements:** slow motors and yielding soles matter for every movement. The corrected simulator therefore also helps with jumps and kicks that were not recorded [17](#ref-17).",
          ],
        },
      ],
    },
    {
      diagram: {
        id: "rrl-7-5",
        caption:
          "A humanoid carries a box down a slope. When arms and legs are controlled separately, it does not lean back, and its center of mass (green, black in the bar) moves towards the toes. Increase the box, the reach or the slope until it tips over. Then let the whole body work together. A simplified model.",
      },
    },
    {
      diagram: {
        id: "rrl-7-6",
        caption:
          "A jump or a kick, first in simulation (dashed green), then on the real robot. Without correction the real movement stays too low (red). With the learned correction it comes close to the plan (blue). Increase the difference to reality and see how much more correction is needed. The numbers are illustrative.",
      },
    },
    {
      quiz: {
        question:
          r`A humanoid of $52\text{ kg}$ holds a box of $8\text{ kg}$, $0.45\text{ m}$ in front of its pelvis. How far does the common center of mass move forward, and what does a controller for the whole body do about it?`,
        answer:
          r`It moves by $\Delta x_{\text{com}} = \frac{8 \times 0.45}{52 + 8} = \frac{3.6}{60} = +0.060\text{ m}$, that is $6\text{ cm}$, often more than half of the front part of the foot. A controller for the whole body, such as **OmniH2O** or **HOVER**, leans the upper body back and bends hips and knees, so that the center of mass and the Capture Point stay above the feet [13](#ref-13), [15](#ref-15).`,
      },
    },
    {
      heading: "What to remember",
      paragraphs: [
        r`A robot on legs can only be steered through its feet. The Capture Point $\xi = x + \dot{x}/\omega_0$ tells it where to step when it falls [1](#ref-1). Rhythms such as walk and trot come from a clock or from saving energy [5](#ref-5), [11](#ref-11). A teacher in simulation can pass on its knowledge to a student that only feels, or sees, the ground [4](#ref-4), [8](#ref-8). A judge trained on recorded movements makes the motion look natural [9](#ref-9), and recordings of the real robot make the simulator more accurate [17](#ref-17).`,
        r`Once the robot has walked to the workbench, a new kind of problem begins: how do you push a steel peg into a hole with only $0.2\text{ mm}$ of play? In **Chapter 8** the robot uses its hands.`,
      ],
    },
  ],
  references: [
    {
      id: 1,
      authors: "Jerry Pratt, John Carff, Sergey Drakunov, Ambarish Goswami",
      year: "2006",
      title: "Capture Point: A Step toward Humanoid Push Recovery",
      venue: "IEEE-RAS International Conference on Humanoid Robots",
      note: "Introduced the capture point, the place where a robot must step in order to stop.",
    },
    {
      id: 2,
      authors: "Shuuji Kajita, Fumio Kanehiro, Kenji Kaneko, Kazuhito Yokoi, Hirohisa Hirukawa",
      year: "2001",
      title: "The 3D Linear Inverted Pendulum Mode: A Simple Modeling for a Biped Walking Pattern Generation",
      venue: "IEEE/RSJ IROS 2001",
      note: "Described walking with a simple model, a pendulum whose mass moves at constant height.",
    },
    {
      id: 3,
      authors: "Jemin Hwangbo, Joonho Lee, Alexey Dosovitskiy, Dario Bellicoso, Vassilios Tsounis, Vladlen Koltun, Marco Hutter",
      year: "2019",
      title: "Learning Agile and Dynamic Motor Skills for Legged Robots",
      venue: "Science Robotics",
      note: "Learned how real motors respond, which made simulated training work on ANYmal.",
    },
    {
      id: 4,
      authors: "Joonho Lee, Jemin Hwangbo, Lorenz Wellhausen, Vladlen Koltun, Marco Hutter",
      year: "2020",
      title: "Learning Quadrupedal Locomotion over Challenging Terrain",
      venue: "Science Robotics",
      note: "Walked over rough ground without cameras, with a student that learned from a better informed teacher.",
    },
    {
      id: 5,
      authors: "Jonah Siekmann, Yesh Godse, Alan Fern, Jonathan Hurst",
      year: "2021",
      title: "Sim-to-Real Learning of All Common Bipedal Gaits via Periodic Reward Composition",
      venue: "ICRA 2021",
      note: "Described gaits by the times at which each foot should touch the ground.",
    },
    {
      id: 6,
      authors: "Nikita Rudin, David Hoeller, Philipp Reist, Marco Hutter",
      year: "2022",
      title: "Learning to Walk in Minutes Using Massively Parallel Deep Reinforcement Learning",
      venue: "CoRL 2021 / PMLR",
      url: "https://arxiv.org/abs/2109.11978",
      note: "Trained 4,096 simulated robots at once, on ground that slowly becomes harder.",
    },
    {
      id: 7,
      authors: "Takahiro Miki, Joonho Lee, Jemin Hwangbo, Lorenz Wellhausen, Vladlen Koltun, Marco Hutter",
      year: "2022",
      title: "Learning Robust Perceptive Locomotion for Quadrupedal Robots in the Wild",
      venue: "Science Robotics",
      note: "Combined what the robot feels with uncertain images of the ground, and walked outdoors.",
    },
    {
      id: 8,
      authors: "Ziwen Zhuang, Zipeng Fu, Jianren Wang, Hang Zhao",
      year: "2023",
      title: "Robot Parkour Learning",
      venue: "CoRL 2023",
      url: "https://arxiv.org/abs/2309.05665",
      note: "Taught a robot to climb and jump, first through soft obstacles, then through hard ones.",
    },
    {
      id: 9,
      authors: "Xue Bin Peng, Ze Ma, Pieter Abbeel, Sergey Levine, Angjoo Kanazawa",
      year: "2021",
      title: "AMP: Adversarial Motion Priors for Stylized Physics-Based Character Control",
      venue: "ACM Transactions on Graphics (SIGGRAPH 2021)",
      url: "https://arxiv.org/abs/2104.02180",
      note: "Rewarded movements that a second network cannot tell apart from recorded ones.",
    },
    {
      id: 10,
      authors: "Alejandro Escontrela, Xue Bin Peng, Wenhao Yu, Tingnan Zhang, Atil Iscen, Ken Goldberg, Pieter Abbeel",
      year: "2022",
      title: "Adversarial Motion Priors Make Good Substitutes for Complex Reward Functions",
      venue: "IEEE/RSJ IROS 2022",
      note: "Replaced many terms of a reward by such a learned style, on a real robot.",
    },
    {
      id: 11,
      authors: "Zipeng Fu, Ashish Kumar, Jitendra Malik, Deepak Pathak",
      year: "2021",
      title: "Minimizing Energy Consumption Leads to the Emergence of Gaits in Legged Robots",
      venue: "CoRL 2021",
      note: "Showed that walking, trotting and bounding arise when a robot saves energy.",
    },
    {
      id: 12,
      authors: "Ananye Agarwal, Ashish Kumar, Jitendra Malik, Deepak Pathak",
      year: "2022",
      title: "Legged Locomotion in Challenging Terrains using Egocentric Vision",
      venue: "CoRL 2022",
      note: "Climbed stairs and crossed gaps with a single camera at the front.",
    },
    {
      id: 13,
      authors: "Tairan He, Zhengyi Luo, Xialin He, Wenli Xiao, Chong Zhang, et al.",
      year: "2024",
      title: "OmniH2O: Universal and Dexterous Human-to-Humanoid Whole-Body Teleoperation and Learning",
      venue: "CoRL 2024",
      note: "Let people steer a whole humanoid robot, and let the robot learn from it.",
    },
    {
      id: 14,
      authors: "Xuxin Cheng, Yandong Ji, Junming Chen, Ruihan Yang, Ge Yang, Xiaolong Wang",
      year: "2024",
      title: "Expressive Whole-Body Control for Humanoid Robots (ExBody)",
      venue: "RSS 2024",
      note: "Let the upper body imitate movements while the legs keep the balance.",
    },
    {
      id: 15,
      authors: "Tairan He, Wenli Xiao, Toru Lin, Zhengyi Luo, Zhenjia Xu, Zhenyu Jiang, Jan Kautz, Changliu Liu, Guanya Shi, Xiaolong Wang, Linxi Fan, Yuke Zhu",
      year: "2024",
      title: "HOVER: Versatile Neural Whole-Body Controller for Humanoid Robots",
      venue: "ICRA 2025",
      note: "Combined several kinds of commands for a humanoid robot in one policy.",
    },
    {
      id: 16,
      authors: "Mazeyu Ji, Xuanbin Peng, Fangchen Liu, Jialong Li, Ge Yang, Xuxin Cheng, Xiaolong Wang",
      year: "2024",
      title: "ExBody2: Advanced Expressive Humanoid Whole-Body Control",
      venue: "arXiv 2024",
      note: "Made imitated whole-body movements more stable.",
    },
    {
      id: 17,
      authors: "Tairan He, Jiawei Gao, Wenli Xiao, Yuanhang Zhang, Zi Wang, Jiashun Wang, Zhengyi Luo, Guanya Shi, et al.",
      year: "2025",
      title: "ASAP: Aligning Simulation and Real-World Physics for Learning Agile Humanoid Whole-Body Skills",
      venue: "RSS 2025",
      note: "Learned the difference between simulation and reality, and corrected the simulation with it.",
    },
    {
      id: 18,
      authors: "David Hoeller, Nikita Rudin, Dhionis Sako, Marco Hutter",
      year: "2024",
      title: "ANYmal Parkour: Learning Agile Navigation for Quadrupedal Robots",
      venue: "Science Robotics",
      note: "Let a four-legged robot cross obstacles and gaps at 2 m/s.",
    },
    {
      id: 19,
      authors: "Tuomas Haarnoja, Ben Moran, Guy Lever, Sandy H. Huang, Dhruva Tirumala, Jan Humplik, et al.",
      year: "2024",
      title: "Learning Agile Soccer Skills for a Bipedal Robot with Deep Reinforcement Learning",
      venue: "Science Robotics",
      note: "Taught a small humanoid robot to play football and to stand up quickly.",
    },
    {
      id: 20,
      authors: "Ilija Radosavovic, Tete Xiao, Bike Zhang, Trevor Darrell, Jitendra Malik, Koushil Sreenath",
      year: "2024",
      title: "Real-World Humanoid Locomotion with Reinforcement Learning",
      venue: "Science Robotics",
      note: "Used a transformer that adapts a humanoid robot outdoors from its recent history.",
    },
  ],
};
