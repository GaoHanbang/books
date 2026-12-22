import type { Chapter } from "@/lib/types";

const r = String.raw;

export const rrlChapter1: Chapter = {
  slug: "chapter-1-key-concepts-and-taxonomy",
  number: "1",
  title: "How a Robot Learns by Trial and Error",
  summary:
    "The basic loop of reinforcement learning, told through a robot arm: what it observes, what it does, how it is scored, and why delays, time limits and hard contact make real robots harder than video games.",
  published: "Dec 6, 2026",
  updated: "Dec 22, 2026",
  futureRef:
    "Come back to three things in this chapter whenever you move a method from a simulator to a real robot: the **delay-augmented state**, the **rule for time limits**, and the **table of method families** [2](#ref-2), [5](#ref-5), [9](#ref-9). Many failures on real robots start before any learning does: a badly set joint target, a time limit recorded as a failure, or a contact that makes exact slopes useless [7](#ref-7), [10](#ref-10).",
  introLiterature: {
    summary:
      "Seven works that connect the mathematics of reinforcement learning with fast physics simulation, the step from simulation to real robots, and the physics of contact.",
    papers: [
      {
        id: 2,
        authors: "Joshua Achiam (OpenAI)",
        year: "2018",
        title: "Spinning Up in Deep RL — Part 1 & Part 2: Key Concepts and Kinds of RL Algorithms",
        venue: "OpenAI Educational Resource",
        url: "https://spinningup.openai.com/en/latest/spinningup/rl_intro.html",
        note: "A free online course from OpenAI. It sets out the notation for trajectories, Gaussian policies, reward-to-go, value and advantage functions, and the main families of algorithms.",
      },
      {
        id: 1,
        authors: "Richard S. Sutton, Andrew G. Barto",
        year: "2018",
        title: "Reinforcement Learning: An Introduction (2nd ed.)",
        venue: "MIT Press",
        note: "The standard textbook on decision processes, Bellman equations, bootstrapping and policy gradients.",
      },
      {
        id: 4,
        authors: "Emanuel Todorov, Tom Erez, Yuval Tassa",
        year: "2012",
        title: "MuJoCo: A physics engine for model-based control",
        venue: "IROS 2012",
        note: "Introduced a physics engine with smooth contact forces, computed by convex optimization. It became a standard test bed for learning continuous control.",
      },
      {
        id: 5,
        authors: "Viktor Makoviychuk, Lukasz Wawrzyniak, Yunrong Guo, et al.",
        year: "2021",
        title: "Isaac Gym: High Performance GPU-Based Physics Simulation For Robot Learning",
        venue: "NeurIPS Datasets & Benchmarks 2021",
        url: "https://arxiv.org/abs/2108.10470",
        note: "Put the physics and the policy on the same graphics processor (GPU), so that 4,096 or more simulated robots can run in parallel and hours of locomotion training shrink to minutes.",
      },
      {
        id: 6,
        authors: "Xue Bin Peng, Marcin Andrychowicz, Wojciech Zaremba, Pieter Abbeel",
        year: "2018",
        title: "Sim-to-Real Transfer of Robotic Control with Dynamics Randomization",
        venue: "ICRA 2018",
        url: "https://arxiv.org/abs/1710.06537",
        note: "Showed that varying physical parameters and delays at random during training, with a policy that has memory, helps a pushing skill transfer to a real robot arm.",
      },
      {
        id: 9,
        authors: "Fabio Pardo, Arash Tavakoli, Vitaly Levdik, Petar Kormushev",
        year: "2018",
        title: "Time Limits in Reinforcement Learning",
        venue: "ICML 2018",
        url: "https://arxiv.org/abs/1712.00378",
        note: "Showed that treating an artificial time limit as a real ending corrupts the value estimates, and introduced a simple correction called partial-episode bootstrapping.",
      },
      {
        id: 10,
        authors: "H. J. Terry Suh, Max Simchowitz, Kaiqing Zhang, Russ Tedrake",
        year: "2022",
        title: "Do Differentiable Simulators Give Better Policy Gradients?",
        venue: "ICML 2022",
        url: "https://arxiv.org/abs/2202.00817",
        note: "Showed, in theory and in experiments, why hard contact breaks exact gradients, while averaging over random trials stays unbiased.",
      },
    ],
  },
  sections: [
    {
      paragraphs: [
        "*Picture teaching a robot arm to press its hand gently onto a table. Nobody writes down the exact motion. The arm tries something, gets a score, and changes its behaviour a little. In a simulator this can go well for ten million steps, and then the first touch of a real table goes wrong. This chapter introduces the vocabulary of trial-and-error learning and shows the three places where the real world gets in the way: delay, time limits and contact.*",
      ],
    },
    {
      heading: "What this chapter covers",
      paragraphs: [
        r`**Reinforcement learning** (RL) is learning by trial and error with a score. We use the notation of the free course *Spinning Up in Deep RL* [2](#ref-2). A learner called the agent observes a state $s_t$. It picks an action $a_t \sim \pi_\theta(\cdot \mid s_t)$ from its policy $\pi_\theta$ and receives a number called the reward, $r_t$. The world then moves on to a new state $s_{t+1} \sim P(\cdot \mid s_t, a_t)$ [1](#ref-1), [2](#ref-2). The sign $\sim$ means "drawn at random from", because both the choice and the world may involve chance.`,
        "In video games [14](#ref-14) or idealized simulated tasks [4](#ref-4), this description fits almost perfectly. On a real arm with seven joints, or on a four-legged robot, three physical facts disturb it. **Delay in the control loop** means that the present observation no longer tells the whole story [6](#ref-6), [7](#ref-7). **Time limits** can make the robot believe that a healthy situation is worthless [9](#ref-9). And **rigid contact** creates sudden jumps, where the usual tools of calculus stop working [10](#ref-10).",
        r`We keep the standard notation of the field [1](#ref-1), [2](#ref-2) and introduce each symbol when we need it: states $\mathcal{S}$ and observations $\mathcal{O}$, trajectories $\tau$, the log-probability of an action $\log\pi_\theta(a \mid s)$, returns $R(\tau)$, reward-to-go $\hat{R}_t$, and the value and advantage functions $V^\pi, Q^\pi, A^\pi$. Each one is tied to something physical: motor loops that run 1,000 times per second (1 kHz), thousands of robots simulated in parallel [5](#ref-5), and a hand touching a table [10](#ref-10).`,
        "The chapter has six parts. We first describe the loop between robot and world, with its delays and its two speeds. Then we look at policies that choose actions with some randomness, and at returns, the scores of whole attempts, including the effect of time limits. Next come value functions, tried out on a pendulum with a weak motor. After that we see why contact creates cliffs, and how random trials smooth them. We end with a map of the main families of learning methods.",
      ],
    },
    {
      heading: "1. The loop between robot and world",
      paragraphs: [
        r`Every RL problem has two sides. The **agent** is the decision maker, here a policy $\pi_\theta$ whose behaviour depends on adjustable numbers $\theta$. The **environment** is everything else: a physics simulator [4](#ref-4), [5](#ref-5) or a real robot and its surroundings [1](#ref-1), [2](#ref-2). They take turns in steps $t$, typically $20\text{–}100\text{ Hz}$ (times per second) on real robots [7](#ref-7), [8](#ref-8).`,
        r`At each step the world is in a complete physical **state** $s_t \in \mathcal{S}$: every joint angle $q_t$, joint velocity $\dot{q}_t$, object position, contact force and friction coefficient. A real robot never sees all of this. Its joint encoders (angle sensors), its IMU (inertial measurement unit, which senses rotation and acceleration) and its cameras give a partial, noisy **observation** $o_t \in \mathcal{O}$ [6](#ref-6), [8](#ref-8).`,
        r`Signals also need time to travel. Taking a picture, running the neural network and sending the command over the robot's cable network can take $d$ policy steps ($20\text{–}60\text{ ms}$). The torque (turning force) that reaches the motor now was then computed from the older observation $o_{t-d}$. This breaks the **Markov property**, the assumption that the present state $s_t$ and action $a_t$ are enough to predict the next state, written $P(s_{t+1} \mid s_t, a_t)$. A practical repair is to give the policy a short memory: the last few observations and the actions that are still on their way. This is the **delay-augmented state** $s_t^{\text{aug}}$ [6](#ref-6), [7](#ref-7).`,
        r`The choice of **action space** $\mathcal{A}$, meaning what the policy is allowed to command, matters just as much. If the policy sets raw torques $\tau_t$ 50 times per second, random exploration makes the arm chatter against stiff surfaces. A gentler choice is to command a target angle $q_t^{\text{des}}$ and let a fast inner loop pull the joint towards it. This inner loop is a **PD controller** (proportional–derivative): it acts like a spring and a damper, updated 1,000 times per second, so the joint gives way a little between two policy decisions [7](#ref-7), [8](#ref-8). The first formula below is the state with memory, and the second is the spring and damper:`,
      ],
      equations: [
        r`s_t^{\text{aug}} = \big(o_t,\, o_{t-1},\, \dots,\, o_{t-k},\; a_{t-1},\, \dots,\, a_{t-d}\big)`,
        r`\tau_{\text{cmd}}(t_{\text{fast}}) = K_p\big(q_t^{\text{des}} - q(t_{\text{fast}})\big) - K_d\,\dot{q}(t_{\text{fast}}), \qquad q_t^{\text{des}} = q_t + \alpha\, a_t`,
      ],
    },
    {
      paragraphs: [
        r`In the first formula, $o_{t-k:t}$ is a short history of $k+1$ sensor readings and $a_{t-d:t-1}$ are the $d$ actions already sent but not yet felt. In the second, $K_p$ is the stiffness of the spring and $K_d$ the strength of the damper, both applied at $1{,}000\text{ Hz}$. The number $\alpha$ converts the policy's output $a_t \in [-1, 1]^m$, one value for each of the $m$ joints, into a small angle around the current joint angle $q_t$ (or around a resting posture $q_{\text{nom}}$) [7](#ref-7), [8](#ref-8).`,
        r`This has a clear physical effect. When an arm with the fast inner loop touches a rigid table, the spring limits the contact force to roughly $K_p \Delta q_{\max}$, without waiting $20\text{ ms}$ for the neural network to react. A torque command at 50 Hz instead holds the same force blindly for the full $20\text{ ms}$, and the arm bounces hard [7](#ref-7).`,
      ],
      definitions: [
        {
          term: "State s and observation o",
          definition:
            r`The state $s_t \in \mathcal{S}$ is a complete description of the physical world: all positions, velocities, and hidden quantities such as contact and friction. The observation $o_t \in \mathcal{O}$ is what the sensors report: it lacks the hidden quantities and contains noise. Adding recent actions, $s_t^{\text{aug}} = (o_t, a_{t-1:t-d})$, helps to absorb delay [2](#ref-2), [6](#ref-6).`,
        },
        {
          term: "Action space A: torque or target angle",
          definition:
            r`The commands the policy may send, $a_t \in \mathcal{A} \subseteq \mathbb{R}^m$, one number per motor. With direct torque, $\tau_t = a_t$ at the policy's own rate (50 Hz). With joint PD control, the policy sends a target $q_t^{\text{des}}$, and an inner loop at 1 kHz applies $\tau = K_p(q^{\text{des}} - q) - K_d \dot{q}$ [7](#ref-7), [8](#ref-8).`,
        },
        {
          term: "Stochastic policy π_θ(a | o)",
          definition:
            r`A rule that gives the probability of each action for a given observation, with adjustable neural-network weights $\theta$. During training the robot draws $a_t \sim \pi_\theta(\cdot \mid o_t)$ [2](#ref-2). Once trained, it usually executes the average action $\mu_\theta(o_t)$ without randomness.`,
        },
        {
          term: "Trajectory τ",
          definition:
            r`The full record of one attempt: $\tau = (s_0, a_0, s_1, a_1, \dots, s_T)$. It is produced by the policy $\pi_\theta$ and the world $P(s_{t+1} \mid s_t, a_t)$ taking turns [1](#ref-1), [2](#ref-2). An attempt is also called an episode or a rollout.`,
        },
        {
          term: "Return R(τ)",
          definition:
            r`The total reward of an attempt. Either a plain sum over a fixed number of steps, $R(\tau) = \sum_{t=0}^{T-1} r_t$, or an endless sum in which later rewards count less, $R(\tau) = \sum_{t=0}^{\infty} \gamma^t r_t$ with $\gamma \in (0, 1)$ [1](#ref-1), [2](#ref-2).`,
        },
        {
          term: "Value functions V^π(s) and Q^π(s, a)",
          definition:
            r`$V^\pi(s)$ is the return to expect when starting in state $s$ and following the policy $\pi$. $Q^\pi(s, a)$ is the return to expect when first taking action $a$ in state $s$, and following $\pi$ afterwards [2](#ref-2).`,
        },
        {
          term: "Advantage function A^π(s, a)",
          definition:
            r`How much better action $a$ is than the policy's average choice in state $s$: $A^\pi(s, a) = Q^\pi(s, a) - V^\pi(s)$. It is central to policy gradients, because subtracting $V^\pi(s)$ makes the learning signal less noisy without distorting it [2](#ref-2), [11](#ref-11).`,
        },
      ],
      expandables: [
        {
          kind: "math",
          title: "Why delay limits how stiff a loop can be",
          subtitle: "How delay eats into stability, and how remembering past actions makes the world predictable again",
          paragraphs: [
            r`Take a single joint with inertia $I$, friction $b$ and loop delay $\tau_d = d\,\Delta t$. The spring and damper then act on old measurements: $\tau(t) = K_p(q^{\text{des}} - q(t - \tau_d)) - K_d\dot{q}(t - \tau_d)$. The behaviour of this loop is described by its characteristic equation, $I s^2 + b s + (K_d s + K_p) e^{-\tau_d s} = 0$. It shows that the delay removes an amount $\omega_c \tau_d$ from the **phase margin**, the reserve that keeps a feedback loop from oscillating. Here $\omega_c$ is roughly the frequency at which the loop reacts.`,
            r`The loss grows in proportion to the delay, and it is larger for stiff loops. With the 1 kHz loop inside the motor electronics ($\tau_d^{\text{inner}} \approx 1\text{ ms}$), stiff tracking without oscillation is possible. The slower 50 Hz learning loop ($\tau_d^{\text{outer}} \approx 20\text{–}60\text{ ms}$) then sees smooth behaviour, as long as the recent actions $a_{t-1:t-d}$ are part of $s_t^{\text{aug}}$ [7](#ref-7), [8](#ref-8). The first formula below is the stability condition; the second says that the next state becomes predictable again once past actions are included.`,
          ],
          equations: [
            r`\omega_c \approx \sqrt{\frac{K_p}{I}}, \qquad \phi_{\text{margin}} \approx \arctan\!\left(\frac{K_d \omega_c}{K_p}\right) - \omega_c \tau_d > 0`,
            r`P(s_{t+1} \mid s_t, a_{t-d}) \;\text{ becomes Markov under }\; \tilde{s}_t = (s_t, a_{t-1}, \dots, a_{t-d})`,
          ],
        },
      ],
    },
    {
      diagram: {
        id: "rrl-1-1",
        caption:
          "A two-link arm lowers its hand onto a rigid table. Compare direct force commands at 50 Hz with the two spring-like modes that run at 1 kHz, and change the delay. With little delay, direct force also lands softly. With 60 or 80 ms, it reacts too late: the hand hits the table and bounces. The spring modes only become slower. This is a simplified model.",
      },
    },
    {
      quiz: {
        question:
          "A four-legged robot has a policy that runs at 50 Hz. It walks well in a simulator without any delay. On the real robot, where the loop takes 40 ms, it starts to oscillate and trips. Which two remedies from this section address the problem directly?",
        answer:
          r`First, give the policy the last $d = 2$ actions as an extra input ($40\text{ ms} / 20\text{ ms} = 2$ steps) and vary the delay at random, $d \in [0, 3]$, during training. Then $s_t^{\text{aug}}$ again contains what is needed to predict the next state [6](#ref-6), [7](#ref-7). Second, let the motor electronics run the stiff loop with $K_p, K_d$ at 1 kHz, instead of sending torques at 50 Hz without feedback in between [7](#ref-7), [8](#ref-8).`,
      },
    },
    {
      heading: "2. Policies that choose with some randomness",
      paragraphs: [
        "A video game offers a few buttons [14](#ref-14). A robot joint can take any value in a range, so we need a policy over continuous numbers. The usual choice is a **diagonal Gaussian policy** [2](#ref-2): for each joint, the policy names a preferred command and a spread, and draws the actual command from a bell curve. The word \"diagonal\" means that the joints are drawn independently of each other.",
        r`A neural network turns the observation $s$ (or $o$) into the mean command $\mu_\theta(s) \in \mathbb{R}^m$. The spread is stored as its logarithm, $\log\sigma \in \mathbb{R}^m$. In the methods VPG, TRPO and PPO, which Chapter 2 explains [11](#ref-11), [12](#ref-12), $\log\sigma$ is usually **one set of numbers for all states**, learned together with the network. In SAC (Chapter 3) [13](#ref-13), the network also outputs $\log\sigma_\theta(s)$, so the robot can explore widely in free space and be precise near a grasp.`,
        r`Why store $\log\sigma$ and not $\sigma$? A spread must be positive, and $\sigma = \exp(\log\sigma)$ is positive for any value of $\log\sigma$. Learning can then change it freely, without a constraint [2](#ref-2). With the diagonal covariance matrix $\Sigma = \text{diag}(\sigma_1^2, \dots, \sigma_m^2)$, drawing an action is simple: $a = \mu_\theta(s) + \sigma \odot \xi$ with standard random noise $\xi \sim \mathcal{N}(0, I)$, where $\odot$ multiplies joint by joint. The logarithm of the probability becomes a plain sum over the $m$ joints [2](#ref-2). The first formula below is this log-probability. The second is the **entropy** $\mathcal{H}$, which measures how random the policy is:`,
      ],
      equations: [
        r`\log \pi_\theta(a \mid s) = -\frac{1}{2}\sum_{j=1}^{m} \left( \frac{\big(a_j - \mu_{\theta,j}(s)\big)^2}{\sigma_j^2} + 2\log\sigma_j + \log(2\pi) \right)`,
        r`\mathcal{H}\big(\pi_\theta(\cdot \mid s)\big) = \mathbb{E}_{a \sim \pi_\theta}\big[-\log \pi_\theta(a \mid s)\big] = \frac{m}{2}\big(1 + \log(2\pi)\big) + \sum_{j=1}^{m} \log\sigma_j`,
      ],
    },
    {
      paragraphs: [
        r`Here $m$ is the number of commands (for example $m = 2$ for a planar arm, or $m = 12$ for a four-legged robot), $a_j$ is the command drawn for joint $j$, $\mu_{\theta,j}(s)$ is the mean, and $\sigma_j = \exp(\log\sigma_j)$ is the spread. The term $z_j^2 = (a_j - \mu_{\theta,j})^2 / \sigma_j^2$ measures how far the command lies from the mean, counted in spreads. A command $2\sigma$ away from the mean contributes $-\frac{1}{2}(4) = -2$ nats to $\log\pi_\theta(a \mid s)$; a nat is the unit of a natural logarithm. During learning, the gradient pulls the mean towards $a_j$ in proportion to this distance, weighted by how good the action turned out to be [2](#ref-2), [12](#ref-12).`,
        r`Two precautions matter on real robots. First, keep $\log\sigma$ in a range such as $[-5, 2]$ (or the wider $[-20, 2]$ that common SAC programs use, see Chapter 3). If the spread shrinks to zero, dividing by $\sigma_j^2 \to 0$ makes the gradients grow without limit. If it becomes very large, the motors only receive extreme commands.`,
        r`Second, real motors have limits $[-u_{\max}, u_{\max}]$. PPO usually clips the action *only inside the environment* and stores the original sample $a \sim \mathcal{N}(\mu, \sigma^2)$, so that $\log\pi_\theta(a \mid s)$ stays exact. SAC instead passes the sample through a smooth S-shaped function, $a = u_{\max}\tanh(u)$, and adds the matching correction $-\sum_j \log(u_{\max}(1 - \tanh^2(u_j)))$ [13](#ref-13).`,
      ],
      expandables: [
        {
          kind: "math",
          title: "Smooth motor limits and the corrected log-probability",
          subtitle: "How SAC keeps commands inside [-u_max, u_max] and still computes log π_θ exactly",
          paragraphs: [
            r`Draw an unlimited number $u \sim \mathcal{N}(\mu_\theta(s), \text{diag}(\sigma_\theta(s)^2))$ and squeeze it with $a = f(u) = u_{\max}\tanh(u)$, so that the result always respects the limits. Squeezing packs the probability more tightly near the limits, so the density must be corrected by the factor $|\det(\partial f / \partial u)|^{-1}$, the inverse of the local stretching.`,
            r`Since $\tanh$ acts on each joint separately and has the derivative $\frac{d}{du_j}\tanh(u_j) = 1 - \tanh^2(u_j) = \text{sech}^2(u_j)$, the correction is again a sum over joints. The first formula gives the corrected log-probability; the small number $\varepsilon$ avoids the logarithm of zero. The second is an equivalent form of the logarithm that stays accurate on a computer even for large $u_j$. It needs $u_j$ itself, so a program keeps $u$ until the log-probability is computed:`,
          ],
          equations: [
            r`\log \pi_\theta^{\text{tanh}}(a \mid s) = \log \mathcal{N}\big(u \mid \mu_\theta(s), \sigma_\theta^2(s)\big) - \sum_{j=1}^{m} \log\!\Big(u_{\max}\big(1 - \tanh^2(u_j)\big) + \varepsilon\Big)`,
            r`\log\big(1 - \tanh^2(u_j)\big) = 2\Big(\log 2 - u_j - \operatorname{softplus}(-2 u_j)\Big)`,
          ],
        },
      ],
    },
    {
      diagram: {
        id: "rrl-1-2",
        caption:
          "A policy for two joints, drawn as a cloud of 48 random actions around the mean μ. Drag μ, drag the tested action a, or change the two spreads, and watch each joint's contribution to the log-probability. The rings mark one, two and three spreads from the mean.",
      },
    },
    {
      quiz: {
        question:
          r`A policy for two joints outputs $\mu = (0, 0)$ and $\log\sigma = (0, 0)$, so $\sigma_1 = \sigma_2 = 1$. What is the log-probability $\log \pi_\theta(a \mid s)$ of the action $a = (1, 0)$? And what happens to the gradient $\nabla_{\mu} \log \pi_\theta$ if $\sigma_1$ shrinks to $0.05$?`,
        answer:
          "For $a = (1, 0)$ with $\\sigma = (1, 1)$, the squared distances add up to $1^2 + 0^2 = 1$ and $\\log\\sigma_j = 0$. So $\\log \\pi_\\theta(a\\mid s) = -\\frac{1}{2}(1 + 2\\log(2\\pi)) \\approx -2.338$ nats. The gradient is $\\nabla_{\\mu_1}\\log\\pi_\\theta = (a_1 - \\mu_1)/\\sigma_1^2$. With $\\sigma_1 = 0.05$ we get $1/\\sigma_1^2 = 400$, so any action away from the mean produces a gradient $400\\times$ larger. This is why `log_std` is kept within limits [2](#ref-2), [13](#ref-13).",
      },
    },
    {
      heading: "3. Scoring a whole attempt, and the problem of time limits",
      paragraphs: [
        r`Start the robot in a state $s_0 \sim \rho_0(\cdot)$, let the policy $\pi_\theta$ act for $T$ steps, and you obtain a trajectory $\tau = (s_0, a_0, s_1, a_1, \dots, s_T)$ [1](#ref-1), [2](#ref-2). How likely is this particular trajectory? If the next state depends only on the present state and action, $P(s_{t+1} \mid s_t, a_t)$, the probability is a product with two kinds of factors: those that belong to the world and those that belong to the policy. Chapter 2 relies on this separation [2](#ref-2), [11](#ref-11).`,
        "The first formula below is this product. The second line gives three ways of adding up rewards: a plain sum, a discounted sum, and the reward-to-go:",
      ],
      equations: [
        r`P(\tau \mid \pi_\theta) = \rho_0(s_0)\prod_{t=0}^{T-1} P(s_{t+1} \mid s_t, a_t)\,\pi_\theta(a_t \mid s_t)`,
        r`R_{\text{finite}}(\tau) = \sum_{t=0}^{T-1} r_t, \qquad R_{\gamma}(\tau) = \sum_{t=0}^{\infty} \gamma^t r_t, \qquad \hat{R}_t = \sum_{t'=t}^{T-1} \gamma^{t'-t} r_{t'}`,
      ],
    },
    {
      paragraphs: [
        r`The number $\gamma \in (0, 1)$ is the **discount factor**. It says how much a later reward counts compared with an immediate one, and it keeps endless sums finite [1](#ref-1), [2](#ref-2). The **reward-to-go** $\hat{R}_t$ adds up only the rewards from step $t$ onward. This matters because an action at $t = 2.0\text{ s}$ cannot change a collision that happened at $t = 0.3\text{ s}$. Chapter 2 turns this observation into a rule, which *Spinning Up* calls *"Don't Let the Past Distract You"* [2](#ref-2).`,
        r`The meaning of $\gamma$ depends on how fast the robot decides. At $50\text{ Hz}$ ($\Delta t = 20\text{ ms}$), $\gamma = 0.99$ gives a time constant of $\Delta t / (1 - \gamma) = 2.0\text{ s}$: a reward that lies this far ahead still counts about $37\%$. The value $\gamma = 0.995$ stretches this time to $4.0\text{ s}$ [5](#ref-5), [8](#ref-8).`,
        "Training attempts end for two very different reasons. A real **termination** (`terminated=True`) means that the task is over: the robot fell, or the block is in the bin, and the future return really is $0$. A **truncation** (`truncated=True`) means that only the clock ran out, for example after $T = 1000$ steps, while the robot was still walking well.",
        "If a program treats both as `done = True` and sets $V(s_T) \\leftarrow 0$, a robot that earns $+1$ per step for staying upright learns that its future becomes worthless near the time limit. The estimates near the limit are then far too low, and healthy states can look worse than an early failure [9](#ref-9).",
        r`Pardo et al. (2018) [9](#ref-9) gave the remedy, called **partial-episode bootstrapping**. Reset the robot in both cases, but after a pure time-out add the estimated future value to the last reward: $r_T + \gamma V(s_T)$. **Bootstrapping** here means using the current estimate of the future in place of a future we did not observe.`,
      ],
      expandables: [
        {
          kind: "reading",
          title: "Time limits, look-ahead and resets",
          subtitle: "Four works on ending attempts early, choosing the look-ahead, and tasks without a natural end",
          papers: [
            {
              authors: "Fabio Pardo, Arash Tavakoli, Vitaly Levdik, Petar Kormushev",
              year: "2018",
              title: "Time Limits in Reinforcement Learning",
              venue: "ICML 2018",
              url: "https://arxiv.org/abs/1712.00378",
              takeaway: "Showed why setting the target value to zero at a time limit distorts the estimates and leads to poor stopping behaviour, and derived partial-episode bootstrapping.",
            },
            {
              authors: "Viktor Makoviychuk, Lukasz Wawrzyniak, Yunrong Guo, et al.",
              year: "2021",
              title: "Isaac Gym: High Performance GPU-Based Physics Simulation For Robot Learning",
              venue: "NeurIPS Datasets & Benchmarks 2021",
              url: "https://arxiv.org/abs/2108.10470",
              takeaway: "Used short rollouts together with a `time_outs` marker in simulated walking tasks, so that interrupted attempts are bootstrapped correctly.",
            },
            {
              authors: "Nikita Rudin, David Hoeller, Philipp Reist, Marco Hutter",
              year: "2022",
              title: "Learning to Walk in Minutes Using Massively Parallel Deep Reinforcement Learning",
              venue: "CoRL 2021 / arXiv:2109.11978",
              url: "https://arxiv.org/abs/2109.11978",
              takeaway: "Showed that chunks of only 24 steps, bootstrapped with γ V(s_T), are enough to train robust walking for the ANYmal four-legged robot in 4,096 parallel environments.",
            },
            {
              authors: "Richard S. Sutton, Andrew G. Barto",
              year: "2018",
              title: "Reinforcement Learning: An Introduction (Ch. 3 & Ch. 10)",
              venue: "MIT Press",
              takeaway: "Compares tasks with an end and tasks that continue forever, and explains how γ acts like a constant risk of losing future rewards.",
            },
          ],
        },
      ],
    },
    {
      diagram: {
        id: "rrl-1-4",
        caption:
          "A robot earns 1 point per step while it stays upright. Choose the discount γ and the time limit T, then compare the two ways of handling the end of the clock. If the time-out is treated like a fall, the estimated value drops steadily towards the limit; with the added future value it stays correct.",
      },
    },
    {
      quiz: {
        question:
          "A two-legged robot runs at 50 Hz, receives $+1.0$ per step for walking upright, and is stopped after $T = 500$ steps ($10\\text{ s}$). With $\\gamma = 0.99$, what is the true value $V^\\pi(s)$ of walking steadily forever? What goes wrong at $t = 499$ if the program treats the time-out as `terminated=True` ($V(s_{500}) = 0$)?",
        answer:
          r`Steady walking gives the geometric sum $\sum_{k=0}^\infty 0.99^k (1.0) = 1 / (1 - 0.99) = 100.0$. If the time-out sets $V(s_{500}) = 0$, the target at $t = 499$ becomes $1.0 + 0 = 1.0$, although it should be $1.0 + 0.99 \times 100.0 = 100.0$. The target is too low by $99$, only one hundredth of the true value. This teaches the value estimate that healthy states late in the attempt are bad [9](#ref-9).`,
      },
    },
    {
      heading: "4. How good is a situation? Value functions",
      paragraphs: [
        r`To improve a policy, we would like to know how good each situation is without playing out every possible future. A **value function** stores this knowledge. $V^\pi(s)$ is the expected return from state $s$ under the present policy, and $Q^\pi(s, a)$ is the same after first taking action $a$. Their best possible versions are $V^*(s) = \max_\pi V^\pi(s)$ and $Q^*(s, a) = \max_\pi Q^\pi(s, a)$ [1](#ref-1), [2](#ref-2). If we knew $Q^*(s, a)$, choosing the best action would be easy: $a^*(s) = \arg\max_a Q^*(s, a)$, the action with the highest value.`,
        r`All four functions satisfy **Bellman equations** [1](#ref-1), [2](#ref-2), [3](#ref-3). The idea is simple: the value of the present equals the reward of this step plus the discounted value of the next state. The first line below writes this for $V^\pi$ and for $Q^*$. The second line defines the **advantage** $A^\pi(s, a)$, which says whether action $a$ does better than the policy's typical choice in $s$:`,
      ],
      equations: [
        r`V^\pi(s) = \mathbb{E}_{a \sim \pi,\, s' \sim P}\Big[r(s, a, s') + \gamma V^\pi(s')\Big], \qquad Q^*(s, a) = \mathbb{E}_{s' \sim P}\Big[r(s, a, s') + \gamma \max_{a'} Q^*(s', a')\Big]`,
        r`A^\pi(s, a) = Q^\pi(s, a) - V^\pi(s), \qquad \mathbb{E}_{a \sim \pi(\cdot \mid s)}\big[A^\pi(s, a)\big] = 0`,
      ],
    },
    {
      paragraphs: [
        r`Here $s'$ is the next state $s_{t+1}$, $r(s, a, s')$ is the reward of one step, and $\max_{a'} Q^*(s', a') = V^*(s')$ means that we continue with the best action [3](#ref-3). The average advantage is zero, $\mathbb{E}_{a \sim \pi}[A^\pi(s,a)] = 0$, because $V^\pi(s)$ is itself the average of $Q^\pi(s,a)$ over the policy's choices [2](#ref-2).`,
        r`A pendulum with a weak motor shows why this long view helps. The motor cannot lift the pendulum directly, since $|\tau| \le \tau_{\max} < m g L$. A classical method, the **LQR** (linear quadratic regulator), approximates the pendulum by a linear system near the upright position $(\theta = 0, \dot{\theta} = 0)$. Its value function is a simple bowl, $V_{\text{LQR}}(s) = -s^\top P s$. From the hanging position $(\theta = \pi, \dot{\theta} = 0)$, it pushes straight up against gravity and stalls.`,
        r`Repeated **Bellman backups**, which update each state from its neighbours in time, spread the reward backwards over all states, also across the **separatrix**, the border between swinging and going over the top. The result is a policy that swings back and forth. The advantage $A^\pi$ rewards moving *away* from the goal first, to gain speed [1](#ref-1), [3](#ref-3).`,
      ],
      expandables: [
        {
          kind: "math",
          title: "Why repeated Bellman backups converge",
          subtitle: "Value iteration approaches the right answer everywhere at rate γ, while the linear method works only near the top",
          paragraphs: [
            r`Call one Bellman backup an operator: $(\mathcal{T}^* Q)(s, a) = \mathbb{E}_{s'}[r(s,a,s') + \gamma \max_{a'} Q(s',a')]$. Apply it to two different tables of values, $Q_1$ and $Q_2$. The largest difference between them shrinks at least by the factor $\gamma < 1$ in every sweep. By Banach's contraction theorem there is then exactly one table $Q^*$ that no longer changes, and the sweeps lead to it from any start [1](#ref-1), [3](#ref-3). The first formula says exactly this.`,
            r`LQR instead solves the algebraic Riccati equation for the linearized system $\delta\dot{s} = A\delta s + B\delta u$, whose matrices for the upright pendulum are given in the second formula. It works only in a region around the top. Outside this region, bounded by the separatrix, the motor torque cannot overcome gravity, $\tau_{\text{grav}} = mgL\sin\theta$.`,
          ],
          equations: [
            r`\|\mathcal{T}^* Q_1 - \mathcal{T}^* Q_2\|_\infty \le \gamma \|Q_1 - Q_2\|_\infty \implies \lim_{k\to\infty} (\mathcal{T}^*)^k Q_0 = Q^*`,
            r`A_{\text{up}} = \begin{bmatrix} 0 & 1 \\ g/L & -b/(mL^2) \end{bmatrix}, \quad B_{\text{up}} = \begin{bmatrix} 0 \\ 1/(mL^2) \end{bmatrix}, \quad \text{fails when } \tau_{\max} < mgL`,
          ],
        },
      ],
    },
    {
      diagram: {
        id: "rrl-1-3",
        caption:
          r`A pendulum whose motor is too weak to lift it directly. The map on the right shows every angle $\theta$ and speed $\dot{\theta}$; click it to place the pendulum there. The policy from the Bellman backups swings back and forth until it can stand upright, while the local LQR rule started from below keeps stalling. The buttons colour the map by value, advantage or torque.`,
      },
    },
    {
      quiz: {
        question:
          r`In state $s$ your policy has the value $V^\pi(s) = 4.2$. You consider two torques: $\tau_1$ with $Q^\pi(s, \tau_1) = 4.9$ and $\tau_2$ with $Q^\pi(s, \tau_2) = 3.7$. What are their advantages $A^\pi$? And how can $A^\pi(s, \tau_1)$ be positive even if $\tau_1$ lowers the pendulum for a moment?`,
        answer:
          r`$A^\pi(s, \tau_1) = 4.9 - 4.2 = +0.7$ and $A^\pi(s, \tau_2) = 3.7 - 4.2 = -0.5$. $Q^\pi$ counts the *whole discounted future*, not only the reward of this step. A torque $\tau_1$ that first swings the pendulum down to gain speed, and so reaches the upright position later, has a higher $Q^\pi$ and a positive advantage [1](#ref-1), [2](#ref-2).`,
      },
    },
    {
      heading: "5. Why contact is hard for calculus",
      paragraphs: [
        r`Some modern simulators, such as MJX or Brax, can compute derivatives of their own physics. So why not skip the random trials and follow the slope of the reward, $\nabla_\theta R(\tau)$, directly through the simulator equations [4](#ref-4), [5](#ref-5)? This idea is called **backpropagation through time** (BPTT). It runs into a basic property of rigid contact, called **complementarity** [10](#ref-10).`,
        r`Let $\phi(q) \ge 0$ be the gap between a fingertip and the table, and $\lambda_n \ge 0$ the contact push. Either the finger is in the air and there is no push ($\phi(q) > 0 \implies \lambda_n = 0$), or it touches the table and there may be one ($\phi(q) = 0 \implies \lambda_n \ge 0$). A gap and a push never occur together. These are the Signorini–Fichera conditions, and the first line below states them. The second line compares two gradients: the exact slope through the simulator, and the policy gradient, which only needs rewards from random trials:`,
      ],
      equations: [
        r`\phi(q) \ge 0, \qquad \lambda_n \ge 0, \qquad \phi(q)\,\lambda_n = 0`,
        r`\nabla_\theta J_{\text{BPTT}}(\theta) = \mathbb{E}\!\left[\frac{\partial R(\tau)}{\partial \theta}\right] \;\text{(shatters at }\phi=0\text{)}, \qquad \nabla_\theta J_{\text{PG}}(\theta) = \mathbb{E}_{\tau \sim \pi_\theta}\!\left[R(\tau)\,\nabla_\theta \log \pi_\theta(\tau)\right]`,
      ],
    },
    {
      paragraphs: [
        r`The condition $\phi(q)\lambda_n = 0$ has a sharp corner at $\phi = 0$. Just above the table ($\phi = +0.1\text{ mm}$) the push does not change at all with position, $\partial \lambda_n / \partial q \equiv 0$. The slope is **zero** and says nothing about the coming impact. At the impact itself, or when sticking turns into slipping, the velocity jumps by an amount set by the restitution $e$ (the bounciness). The slope there is infinite, and it grows from bounce to bounce [10](#ref-10).`,
        r`Suh et al. (2022) [10](#ref-10) showed why the **policy gradient** $J_{\text{PG}}(\theta)$ can work where BPTT fails. Because the policy draws its actions at random, $a_t \sim \mathcal{N}(\mu_\theta(s_t), \sigma^2 I)$, it averages the jagged reward $R(\mu + \xi)$ over a bell curve, and the average is smooth. The policy gradient estimates the exact slope of this **smoothed reward**, without ever differentiating the contact condition $\phi(q)\lambda_n = 0$ [10](#ref-10), [11](#ref-11), [12](#ref-12).`,
      ],
      expandables: [
        {
          kind: "reading",
          title: "Contact, differentiable physics and smoothing",
          subtitle: "Three works on when exact physics gradients help, and when random trials do better",
          papers: [
            {
              authors: "H. J. Terry Suh, Max Simchowitz, Kaiqing Zhang, Russ Tedrake",
              year: "2022",
              title: "Do Differentiable Simulators Give Better Policy Gradients?",
              venue: "ICML 2022",
              url: "https://arxiv.org/abs/2202.00817",
              takeaway: "Analysed bias and noise of both approaches for stiff and discontinuous physics, and showed that random policy gradients amount to a smoothing of the reward.",
            },
            {
              authors: "Emanuel Todorov, Tom Erez, Yuval Tassa",
              year: "2012",
              title: "MuJoCo: A physics engine for model-based control",
              venue: "IROS 2012",
              takeaway: "Replaced hard contact by soft, convex constraints to keep the simulation stable. Sticking and slipping at several contacts still produces stiff, fast-changing gradients.",
            },
            {
              authors: "Viktor Makoviychuk, Lukasz Wawrzyniak, Yunrong Guo, et al.",
              year: "2021",
              title: "Isaac Gym: High Performance GPU-Based Physics Simulation For Robot Learning",
              venue: "NeurIPS Datasets & Benchmarks 2021",
              url: "https://arxiv.org/abs/2108.10470",
              takeaway: "Showed that 4,096 or more parallel simulated robots supply enough trials to overcome the noise of policy gradients across rigid contacts.",
            },
          ],
        },
      ],
    },
    {
      diagram: {
        id: "rrl-1-6",
        caption:
          "Reward for each setting θ of a one-number policy. To the left of the dashed line the finger misses the table and the exact slope is zero, so the red dot cannot move. Noise blurs the cliff, so the blue dot feels the table and climbs towards the best setting. This does not always work: with much less noise, or with a much stronger impact, the average reward falls near the table and the blue dot moves away from it. The numbers are illustrative.",
      },
    },
    {
      quiz: {
        question:
          r`A robot finger drops towards a rigid table under a policy without randomness, $\mu_\theta$. At $\mu_\theta = -0.1\text{ rad}$ it misses the table ($R = 0$, flat). At $\mu_\theta = +0.1\text{ rad}$ it bounces hard ($R = -10$). Why does BPTT get stuck with $\partial R / \partial \theta = 0$ on the air side, while PPO with random actions ($\sigma = 0.2$) can find a smooth path to a good target?`,
        answer:
          r`BPTT computes the slope for one single trajectory. On the side without contact, $\lambda_n = 0$ for all nearby settings, so $\partial R / \partial \theta = 0$ gives no hint of the table, and at the jump $\partial R/\partial \theta$ becomes extremely large [10](#ref-10). PPO tries many settings around $\mu_\theta$. Averaging the nearby outcomes, with and without impact, gives a smooth function whose slope can be followed [10](#ref-10), [12](#ref-12).`,
      },
    },
    {
      heading: "6. A map of the learning methods",
      paragraphs: [
        "*Spinning Up* [2](#ref-2) sorts deep RL methods by two questions. First, **does the agent have or learn a model of how the world reacts?** If yes, the method is model-based, otherwise model-free. Second, within the model-free methods, **what is learned directly?** Policy optimization adjusts the policy itself, while Q-learning learns the values of actions [1](#ref-1), [2](#ref-2).",
        "Robotics adds three practical branches. **Actor-critic methods** such as SAC [13](#ref-13) and TD3 train a policy (the actor) together with a value function (the critic). **Offline RL**, such as CQL [17](#ref-17), learns from recorded data, for example from human remote control, without risky trials. **RL for generative policies** improves large pretrained robot models; many of them are vision-language-action (VLA) models, which turn camera images and written instructions into motions.",
        r`The main trade-off is between **needing few trials** and **training fast and safely**. PPO [12](#ref-12) is **on-policy**: it uses only data from its current policy and discards each batch after the update. It therefore needs very many steps ($10^7\text{–}10^9$). That is out of reach for one physical robot but fits simulation on a graphics processor (GPU) well [5](#ref-5), where 4,096 robots generate 200,000 steps per second with little tuning.`,
        "SAC [13](#ref-13) is **off-policy**: it reuses old experience from a memory of a million steps, and can learn manipulation on a real robot in under an hour. World-model methods such as DreamerV3 [16](#ref-16) learn a compact model of the world and practise inside it.",
      ],
      table: {
        rows: [
          [
            "Family",
            "Examples",
            "Reuses old data?",
            "Continuous motor commands?",
            "Data needed",
            "Where it fits",
          ],
          [
            "**Policy optimization**",
            "VPG, TRPO [11](#ref-11), PPO [12](#ref-12)",
            "No (on-policy)",
            "Yes (diagonal Gaussian)",
            r`Much ($10^7\text{–}10^9$ steps)`,
            "Simulating many robots at once (Isaac/MJX [5](#ref-5)); very stable",
          ],
          [
            "**Q-learning**",
            "DQN [14](#ref-14), Rainbow",
            "Yes (off-policy)",
            r`No (needs a list of actions for $\arg\max_a Q$)`,
            "Medium to little",
            "Rarely used for joints, unless the commands are divided into bins",
          ],
          [
            "**Off-policy actor-critic**",
            "DDPG [15](#ref-15), TD3, SAC [13](#ref-13)",
            "Yes (replay buffer)",
            "Yes (squashed or deterministic)",
            r`Little ($10^4\text{–}10^6$ steps)`,
            "Learning on real robots; can overrate its actions",
          ],
          [
            "**Model-based RL**",
            "DreamerV3 [16](#ref-16), TD-MPC2",
            "Yes (off-policy / Dyna)",
            "Yes (imagined in a compact model)",
            r`Very little ($10^4\text{–}10^5$ steps)`,
            "Tries out alternatives safely; may imagine contacts wrongly",
          ],
          [
            "**Offline RL**",
            "CQL [17](#ref-17), IQL",
            "Only a fixed data set",
            "Yes (cautious values)",
            "No new trials at all",
            "Safe on recorded remote-control data; limited by what the data contain",
          ],
          [
            "**RL for generative and VLA policies**",
            "RLPD, flow and diffusion RL",
            "Mixed",
            "Yes (several solutions, in chunks)",
            "Little (starts from a pretrained policy)",
            "Improves pretrained policies in small, limited steps (bounded KL, a measure of change)",
          ],
        ],
      },
    },
    {
      diagram: {
        id: "rrl-1-5",
        caption:
          "Seven methods from the branches of the map. Click a method to see its update rule and its main weakness, and switch between 4,096 simulated robots and one real robot. PPO needs the most steps, yet it is the fastest in simulation and the slowest on a single real robot.",
      },
    },
    {
      paragraphs: [
        r`The program below is a minimal diagonal Gaussian policy [2](#ref-2) in PyTorch, a Python library for neural networks. For each step it draws an action and computes $\log \pi_\theta(a \mid s)$ exactly. VPG, TRPO and PPO all use this same interface [11](#ref-11), [12](#ref-12):`,
      ],
      code: {
        language: "python",
        content: `import torch
import torch.nn as nn
from torch.distributions import Normal

class DiagonalGaussianPolicy(nn.Module):
    def __init__(self, obs_dim: int, act_dim: int, hidden: int = 128):
        super().__init__()
        self.mu_net = nn.Sequential(
            nn.Linear(obs_dim, hidden), nn.Tanh(),
            nn.Linear(hidden, hidden), nn.Tanh(),
            nn.Linear(hidden, act_dim),
        )
        # State-independent log_std (Spinning Up / PPO standard)
        self.log_std = nn.Parameter(torch.full((act_dim,), -0.5))

    def distribution(self, obs: torch.Tensor) -> Normal:
        mu = self.mu_net(obs)
        std = torch.exp(torch.clamp(self.log_std, -5.0, 2.0))
        return Normal(mu, std)

    def step_and_logp(self, obs: torch.Tensor):
        dist = self.distribution(obs)
        act = dist.sample()
        # Sum per-DoF log-probs -> exact joint log pi_theta(a | s)
        logp = dist.log_prob(act).sum(dim=-1)
        return act, logp`,
      },
      expandables: [
        {
          kind: "reading",
          title: "From simulated benchmarks to real robots",
          subtitle: "Four papers, one for each of four main branches of the map",
          papers: [
            {
              authors: "John Schulman, Filip Wolski, Prafulla Dhariwal, Alec Radford, Oleg Klimov",
              year: "2017",
              title: "Proximal Policy Optimization Algorithms",
              venue: "arXiv:1707.06347",
              url: "https://arxiv.org/abs/1707.06347",
              takeaway: "Replaced the costly step computation of TRPO by a simple clipped objective, and became the most widely used method for robots simulated in parallel on GPUs.",
            },
            {
              authors: "Tuomas Haarnoja, Aurick Zhou, Pieter Abbeel, Sergey Levine",
              year: "2018",
              title: "Soft Actor-Critic: Off-Policy Maximum Entropy Deep RL",
              venue: "ICML 2018",
              url: "https://arxiv.org/abs/1801.01290",
              takeaway: "Combined two critics, reuse of old data and a bonus for randomness, which makes it efficient enough for learning on real robots.",
            },
            {
              authors: "Danijar Hafner, Jurgis Pasukonis, Jimmy Ba, Timothy Lillicrap",
              year: "2023",
              title: "Mastering Diverse Domains through World Models (DreamerV3)",
              venue: "arXiv:2301.04104",
              url: "https://arxiv.org/abs/2301.04104",
              takeaway: "Showed that one world-model recipe works from video games to continuous control without tuning for each task.",
            },
            {
              authors: "Aviral Kumar, Aurick Zhou, George Tucker, Sergey Levine",
              year: "2020",
              title: "Conservative Q-Learning for Offline Reinforcement Learning",
              venue: "NeurIPS 2020",
              url: "https://arxiv.org/abs/2006.04779",
              takeaway: "Lowers the value of actions that are missing from the data, so that a robot can improve on recorded demonstrations without risky trials.",
            },
          ],
        },
      ],
    },
    {
      quiz: {
        question:
          "You have an NVIDIA L40S GPU that runs Isaac Gym at 160,000 steps per second, and want a four-legged robot without cameras to climb stairs after 15 minutes of training [5](#ref-5). In a second project you have one real Franka arm, no good simulator of cloth, and want it to fold towels overnight. Which family of methods suits each case, and why?",
        answer:
          "For the simulated robot, **on-policy PPO** [5](#ref-5), [12](#ref-12) is the natural choice. Steps are nearly free, so needing many of them does not matter, and fresh data with limited update steps make training smooth. For the real arm, choose **an off-policy actor-critic (SAC)** [13](#ref-13) or **model-based RL** [16](#ref-16), often started from recorded data [17](#ref-17). Every real trial costs seconds and wear, so old experience must be reused.",
      },
    },
    {
      heading: "What to remember",
      paragraphs: [
        r`We now have the basic picture. Remembering recent observations and actions, $s_t^{\text{aug}}$, together with a fast 1 kHz inner loop, protects the robot from delay and from the coarse 50 Hz steps of the policy [6](#ref-6), [7](#ref-7). A diagonal Gaussian policy describes continuous commands with some randomness and gives an exact $\log\pi_\theta(a \mid s)$ [2](#ref-2). A time limit is not a failure, and treating it as one distorts the values badly [9](#ref-9). Bellman backups find strategies that need a detour, such as swinging up a pendulum [1](#ref-1), [3](#ref-3). And averaging over random trials still works where contact makes exact slopes useless [10](#ref-10).`,
        r`**Chapter 2** opens up policy optimization. We will see how a policy can be improved without knowing the physics $P$, starting from the trajectory probability $P(\tau \mid \pi_\theta)$. We will reduce the noise of this estimate with baselines and an averaging method called GAE($\gamma, \lambda$), limit the size of each step with TRPO [11](#ref-11) and PPO [12](#ref-12), and scale the result to 8,192 robots simulated in parallel.`,
      ],
    },
  ],
  references: [
    {
      id: 1,
      authors: "Richard S. Sutton, Andrew G. Barto",
      year: "2018",
      title: "Reinforcement Learning: An Introduction (2nd ed.)",
      venue: "MIT Press",
      note: "Textbook on Markov decision processes, Bellman equations, value iteration and policy gradients.",
    },
    {
      id: 2,
      authors: "Joshua Achiam (OpenAI)",
      year: "2018",
      title: "Spinning Up in Deep RL",
      venue: "OpenAI Educational Resource",
      url: "https://spinningup.openai.com/en/latest/spinningup/rl_intro.html",
      note: "Free course with the notation used in this book: trajectories, diagonal Gaussian policies, reward-to-go, advantages, and the families of RL methods.",
    },
    {
      id: 3,
      authors: "Richard Bellman",
      year: "1957",
      title: "Dynamic Programming",
      venue: "Princeton University Press",
      note: "Introduced dynamic programming, the Bellman equation and the term \"curse of dimensionality\".",
    },
    {
      id: 4,
      authors: "Emanuel Todorov, Tom Erez, Yuval Tassa",
      year: "2012",
      title: "MuJoCo: A physics engine for model-based control",
      venue: "IROS 2012",
      note: "Physics engine in joint coordinates with a smooth convex contact solver, widely used for continuous-control RL.",
    },
    {
      id: 5,
      authors: "Viktor Makoviychuk, Lukasz Wawrzyniak, Yunrong Guo, et al.",
      year: "2021",
      title: "Isaac Gym: High Performance GPU-Based Physics Simulation For Robot Learning",
      venue: "NeurIPS Datasets & Benchmarks 2021",
      url: "https://arxiv.org/abs/2108.10470",
      note: "Physics simulation and learning together on one GPU, with thousands of robots in parallel on one workstation.",
    },
    {
      id: 6,
      authors: "Xue Bin Peng, Marcin Andrychowicz, Wojciech Zaremba, Pieter Abbeel",
      year: "2018",
      title: "Sim-to-Real Transfer of Robotic Control with Dynamics Randomization",
      venue: "ICRA 2018",
      url: "https://arxiv.org/abs/1710.06537",
      note: "Varied dynamics and delay at random in simulation to transfer a pushing skill to a real arm.",
    },
    {
      id: 7,
      authors: "Jie Tan, Tingnan Zhang, Erwin Coumans, Atil Iscen, Yunfei Bai, Danijar Hafner, Steven Bohez, Vincent Vanhoucke",
      year: "2018",
      title: "Sim-to-Real: Learning Agile Locomotion For Quadruped Robots",
      venue: "RSS 2018",
      url: "https://arxiv.org/abs/1804.10332",
      note: "Showed that modelling the motors, measuring the delay and choosing the action space well are decisive for transferring a four-legged robot from simulation.",
    },
    {
      id: 8,
      authors: "Joonho Lee, Jemin Hwangbo, Lorenz Wellhausen, Vladlen Koltun, Marco Hutter",
      year: "2020",
      title: "Learning quadrupedal locomotion over challenging terrain",
      venue: "Science Robotics",
      note: "Combined a 50 Hz learned policy for joint targets with fast motor loops, for walking over rough terrain without cameras.",
    },
    {
      id: 9,
      authors: "Fabio Pardo, Arash Tavakoli, Vitaly Levdik, Petar Kormushev",
      year: "2018",
      title: "Time Limits in Reinforcement Learning",
      venue: "ICML 2018",
      url: "https://arxiv.org/abs/1712.00378",
      note: "Formalized the correct treatment of time limits with partial-episode bootstrapping.",
    },
    {
      id: 10,
      authors: "H. J. Terry Suh, Max Simchowitz, Kaiqing Zhang, Russ Tedrake",
      year: "2022",
      title: "Do Differentiable Simulators Give Better Policy Gradients?",
      venue: "ICML 2022",
      url: "https://arxiv.org/abs/2202.00817",
      note: "Showed why contact discontinuities break exact gradients, while random policy gradients smooth the problem.",
    },
    {
      id: 11,
      authors: "John Schulman, Sergey Levine, Philipp Moritz, Michael I. Jordan, Pieter Abbeel",
      year: "2015",
      title: "Trust Region Policy Optimization",
      venue: "ICML 2015",
      url: "https://arxiv.org/abs/1502.05477",
      note: "Introduced policy updates limited by the KL divergence, with a theoretical guarantee of steady improvement.",
    },
    {
      id: 12,
      authors: "John Schulman, Filip Wolski, Prafulla Dhariwal, Alec Radford, Oleg Klimov",
      year: "2017",
      title: "Proximal Policy Optimization Algorithms",
      venue: "arXiv:1707.06347",
      url: "https://arxiv.org/abs/1707.06347",
      note: "Policy optimization with a clipped objective, which became the standard method for robots simulated in parallel on GPUs.",
    },
    {
      id: 13,
      authors: "Tuomas Haarnoja, Aurick Zhou, Pieter Abbeel, Sergey Levine",
      year: "2018",
      title: "Soft Actor-Critic: Off-Policy Maximum Entropy Deep Reinforcement Learning with a Stochastic Actor",
      venue: "ICML 2018",
      url: "https://arxiv.org/abs/1801.01290",
      note: "Actor-critic method with two critics, a replay buffer and squashed Gaussian policies; needs comparatively few trials.",
    },
    {
      id: 14,
      authors: "Volodymyr Mnih, Koray Kavukcuoglu, David Silver, et al.",
      year: "2015",
      title: "Human-level control through deep reinforcement learning",
      venue: "Nature",
      note: "The Deep Q-Network (DQN), which established replay buffers and target networks for discrete actions.",
    },
    {
      id: 15,
      authors: "Timothy P. Lillicrap, Jonathan J. Hunt, Alexander Pritzel, Nicolas Heess, Tom Erez, Yuval Tassa, David Silver, Daan Wierstra",
      year: "2016",
      title: "Continuous control with deep reinforcement learning",
      venue: "ICLR 2016",
      url: "https://arxiv.org/abs/1509.02971",
      note: "DDPG extended Q-learning to continuous commands with a deterministic actor.",
    },
    {
      id: 16,
      authors: "Danijar Hafner, Jurgis Pasukonis, Jimmy Ba, Timothy Lillicrap",
      year: "2023",
      title: "Mastering Diverse Domains through World Models (DreamerV3)",
      venue: "arXiv:2301.04104",
      url: "https://arxiv.org/abs/2301.04104",
      note: "Actor-critic learning inside a compact recurrent model of the world.",
    },
    {
      id: 17,
      authors: "Aviral Kumar, Aurick Zhou, George Tucker, Sergey Levine",
      year: "2020",
      title: "Conservative Q-Learning for Offline Reinforcement Learning",
      venue: "NeurIPS 2020",
      url: "https://arxiv.org/abs/2006.04779",
      note: "Lowers the value of actions that are missing from the data, for safer learning from recorded data sets.",
    },
  ],
};
