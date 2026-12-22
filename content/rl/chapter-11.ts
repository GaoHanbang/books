import type { Chapter } from "@/lib/types";

const r = String.raw;

export const rrlChapter11: Chapter = {
  slug: "chapter-11-generative-and-vla-rl",
  number: "11",
  title: "Teaching Large Robot Models by Practice",
  summary:
    "The most capable robot policies today have learned by imitation. They create whole movements out of noise, and some of them understand language. This chapter explains why the usual methods of reinforcement learning do not fit them, and four ways to improve them by practice after all. It ends with models that write rewards themselves.",
  published: "Dec 9, 2026",
  updated: "Dec 22, 2026",
  futureRef:
    "When you read about a new large robot model that improves by practice, ask three questions. (1) How does it avoid computing the probability of a movement that was created in $K$ steps? Possible answers are training only the last steps [5](#ref-5), choosing among proposals [6](#ref-6), a fast student [7](#ref-7), or a mark for good attempts [9](#ref-9). (2) How does its critic treat movements of $H_c$ steps that are interrupted? (3) Where does the reward come from: from success or failure, from videos [11](#ref-11), or from a program written by a language model [10](#ref-10)?",
  introLiterature: {
    summary:
      "Seven works that lead from imitation with whole movements to large models that improve by practice.",
    papers: [
      {
        id: 1,
        authors: "Cheng Chi, Siyuan Feng, Yilun Du, Zhenjia Xu, Eric Cousineau, Benjamin Burchfiel, Shuran Song",
        year: "2023",
        title: "Diffusion Policy: Visuomotor Policy Learning via Action Diffusion",
        venue: "RSS 2023",
        url: "https://arxiv.org/abs/2303.04137",
        note: "Showed that a robot can create short pieces of movement out of noise, and that it then keeps different good solutions apart instead of averaging them.",
      },
      {
        id: 5,
        authors: "Allen Z. Ren, Justin Lidard, Lars L. Ankile, Anthony Simeonov, Pulkit Agrawal, Anirudha Majumdar, et al.",
        year: "2025",
        title: "Diffusion Policy Policy Optimization (DPPO)",
        venue: "ICLR 2025",
        url: "https://arxiv.org/abs/2409.00588",
        note: r`Treated each small step from noise to movement as a decision of its own, and trained only the last $K_{\text{ft}}$ of them with PPO.`,
      },
      {
        id: 6,
        authors: "Philippe Hansen-Estruch, Ilya Kostrikov, Michael Janner, Jakub Grudzien Kuba, Sergey Levine",
        year: "2023",
        title: "IDQL: Implicit Q-Learning as an Actor-Critic Method with Diffusion Policies",
        venue: "arXiv:2304.10573",
        url: "https://arxiv.org/abs/2304.10573",
        note: "Left the imitating model unchanged. It makes proposals, and a separate critic chooses the best one.",
      },
      {
        id: 7,
        authors: "Seohong Park, Qiyang Li, Sergey Levine",
        year: "2025",
        title: "Flow Q-Learning (FQL)",
        venue: "ICML 2025",
        url: "https://arxiv.org/abs/2502.02538",
        note: "Trained a fast student that needs a single step and stays close to a slower teacher.",
      },
      {
        id: 8,
        authors: "Kevin Black, Noah Brown, Danny Driess, Adnan Esmail, Michael Equi, Chelsea Finn, et al.",
        year: "2024",
        title: "$\\pi_0$: A Vision-Language-Action Flow Model for General Robot Control",
        venue: "arXiv:2410.24164",
        url: "https://arxiv.org/abs/2410.24164",
        note: "Joined a model that understands images and language with one that creates movements, at 50 commands per second.",
      },
      {
        id: 9,
        authors: "Physical Intelligence",
        year: "2025",
        title: "$\\pi^*_{0.6}$: a VLA That Learns From Experience (RECAP)",
        venue: "arXiv:2511.14759",
        url: "https://arxiv.org/abs/2511.14759",
        note: "Improved such a large model by its own experience. A critic estimates the remaining time, and good attempts receive a mark.",
      },
      {
        id: 10,
        authors: "Yecheng Jason Ma, William Liang, Guanzhi Wang, De-An Huang, Osbert Bastani, Dinesh Jayaraman, et al.",
        year: "2024",
        title: "Eureka: Human-Level Reward Design via Coding Large Language Models",
        venue: "ICLR 2024",
        url: "https://arxiv.org/abs/2310.12931",
        note: "Let a language model write rewards as programs, test them in simulation, and improve them. They were often better than those written by people.",
      },
    ],
  },
  sections: [
    {
      paragraphs: [
        "*Imagine a table with a vase in the middle, and you push a plate to the other side. You can go left or right around the vase. Someone who has watched many people do this, and simply takes the average of what they saw, pushes the plate straight into the vase. The best robot models of today avoid this mistake. But the way in which they avoid it makes it hard to improve them by practice.*",
      ],
    },
    {
      heading: "What this chapter covers",
      paragraphs: [
        r`In the earlier chapters the policy was a bell curve, a **Gaussian** $\pi_\theta(a \mid s) = \mathcal{N}(\mu_\theta(s), \Sigma_\theta(s))$, with one most likely action and some spread around it. Its probabilities can be computed in one line [14](#ref-14). For walking this is enough. But often there are several good ways: left or right around an obstacle, holding a cup by the handle or by the rim [1](#ref-1), [8](#ref-8). A single bell curve can only lie in between, and in between is the obstacle [1](#ref-1).`,
        r`Newer policies work differently. They begin with random noise and turn it into a movement step by step. **Diffusion models** [2](#ref-2) and **flow matching** [3](#ref-3), [8](#ref-8) are the two main kinds. They produce a whole piece of movement at once, an **action chunk** $\mathbf{A}_t = a_{t:t+H_c}$. The price is that nobody can easily compute how likely a finished movement was, $\log \pi_\theta(\mathbf{A}_t \mid o_t)$. Yet methods such as PPO need exactly this number [4](#ref-4), [5](#ref-5), [7](#ref-7).`,
        "Section 1 explains the problem. Section 2 presents **DPPO**, which looks at each small step separately [5](#ref-5). Section 3 presents **IDQL** [6](#ref-6) and **Flow Q-Learning (FQL)** [7](#ref-7), which learn from recordings. Section 4 describes **RECAP**, a method for very large models that understand language [9](#ref-9), [13](#ref-13).",
        "Section 5 deals with movements that are interrupted, and Section 6 with rewards that nobody has to write by hand, from **Eureka** [10](#ref-10) and **VIP** [11](#ref-11). You should know PPO from Chapter 2 and the critic from Chapters 3 and 9.",
      ],
    },
    {
      heading: "1. Why one bell curve is not enough",
      paragraphs: [
        r`A robot pushes a T-shaped block to a goal. In the middle stands an obstacle with the radius $R_{\text{obs}}$. The recordings show two good ways, half of them at $a_x = -\Delta$ on the left and half at $a_x = +\Delta$ on the right. A single bell curve $\mathcal{N}(\mu, \sigma^2)$ is now fitted to this mixture $\frac{1}{2}\delta_{-\Delta} + \frac{1}{2}\delta_{+\Delta}$. Its centre becomes $\mu = \frac{1}{2}(-\Delta) + \frac{1}{2}(+\Delta) = 0$, and the block hits the obstacle [1](#ref-1).`,
        r`**Diffusion Policy** [1](#ref-1) and flow models such as $\pi_0$ [8](#ref-8) begin with pure noise, $a^K \sim \mathcal{N}(0, I)$. In $K$ steps they turn it into a movement $\mathbf{A}_t = a^0 \in \mathbb{R}^{H_c \times d_a}$, with $d_a$ joints and $H_c$ moments in time. One starting point leads to the left, another to the right. A diffusion model takes separate random steps [2](#ref-2). A flow model follows a velocity, $\frac{da^\tau}{d\tau} = v_\theta(a^\tau, \tau, o_t)$ [3](#ref-3).`,
        "PPO [14](#ref-14) and SAC need the probability of the finished movement. But the same movement can arise in many ways, and all of them would have to be added up. The first formula does this for diffusion, the second for a flow:",
      ],
      equations: [
        r`\pi_\theta(\mathbf{A}_t \mid o_t) = \int p(a^K) \prod_{k=1}^{K} \pi_\theta(a^{k-1} \mid a^k, o_t)\, da^{1:K}`,
        r`\log \pi_\theta^{\text{ODE}}(a^1 \mid o_t) = \log p_0(a^0) - \int_0^1 \nabla \cdot v_\theta(a^\tau, \tau, o_t)\, d\tau`,
      ],
    },
    {
      paragraphs: [
        r`The first formula multiplies the probabilities of all small steps, $a^{k-1}$ given $a^k$ [2](#ref-2), and adds this up over every possible path in between. For a neural network this cannot be computed exactly. The second formula counts in the other direction: its $a^0$ is the noise and $a^1$ the finished movement. It follows how strongly the velocity $v_\theta$ spreads or squeezes neighbouring points, the divergence $\nabla \cdot v_\theta = \sum_i \frac{\partial v_i}{\partial a_i}$, for $\tau$ from 0 to 1 [3](#ref-3). This is possible but slow. It needs either $H_c d_a$ extra computations per step or an estimate with much noise [7](#ref-7), [15](#ref-15).`,
        r`How slow? A robot with two arms has $d_a = 14$ joints. With $H_c = 16$ moments, a movement consists of $D = H_c d_a = 224$ numbers. With $K = 10$ steps, the exact probability needs $10 \times 224 = 2{,}240$ extra computations, more than $100\times$ the effort of creating the movement [3](#ref-3), [7](#ref-7).`,
        r`One could also ignore probabilities and improve the movement directly with the critic, $-\nabla_\theta Q(s, a^0_\theta)$, as **Diffusion-QL** does [15](#ref-15). Then the correction must travel back through all steps, for example $K = 20$ of them. As in a very deep network, it can fade away or grow without limit on this way [5](#ref-5), [7](#ref-7).`,
      ],
      expandables: [
        {
          kind: "math",
          title: "Diffusion and flow matching compared",
          subtitle: "Why a flow needs only 5 to 10 steps where diffusion may need 50",
          paragraphs: [
            r`To train a diffusion model [2](#ref-2), noise $\epsilon$ is added to a recorded movement, $a^k = \sqrt{\bar{\alpha}_k}\mathbf{A}_t + \sqrt{1 - \bar{\alpha}_k}\epsilon$. The network $\epsilon_\theta(a^k, k, o_t)$ learns to say which noise was added. In flow matching [3](#ref-3), [8](#ref-8), a straight line leads from the noise $z \sim \mathcal{N}(0, I)$ to the movement, $a^\tau = (1-\tau)z + \tau \mathbf{A}_t$. The network learns the velocity along this line, $u = \mathbf{A}_t - z$ (formula below).`,
            r`Straight lines can be followed with few steps. $K \approx 5\text{--}10$ are enough for 50 commands per second. The difficulty with the probabilities is the same for both [7](#ref-7), [9](#ref-9).`,
          ],
          equations: [
            r`\mathcal{L}_{\text{FM}}(\theta) = \mathbb{E}_{\tau \sim \mathcal{U}(0,1),\, z \sim \mathcal{N}(0,I),\, \mathbf{A}_t \sim \mathcal{D}} \Big[ \big\| v_\theta((1-\tau)z + \tau\mathbf{A}_t, \tau, o_t) - (\mathbf{A}_t - z) \big\|_2^2 \Big]`,
          ],
          list: [
            "**Different solutions stay apart.** In both cases a point moves to the nearest good solution, and not to the middle between all of them.",
            "**Movements stay smooth.** Because $H_c = 16$ moments are planned together, the arm does not jerk from one moment to the next [1](#ref-1), [8](#ref-8).",
          ],
        },
      ],
    },
    {
      diagram: {
        id: "rrl-11-1",
        caption:
          "Move the obstacle and choose how strongly practice β sharpens the policy. The single bell curve (red) pushes the block into the obstacle as long as it stands near the middle. The diffusion policy goes around it on both sides, though some attempts still touch it. After practice it keeps more distance and prefers the wider side. This is a simplified model.",
      },
    },
    {
      quiz: {
        question:
          r`A Diffusion Policy creates a movement in 20 steps. Why can PPO not simply compute $\log \pi_\theta(\mathbf{A}_t \mid o_t)$, and why is it also difficult to send the correction back through all 20 steps?`,
        answer:
          r`The probability would need a sum over all paths $a^{1:K}$ that lead to the same movement. For neural networks there is no formula for it, and for flows the exact computation is very slow [4](#ref-4), [5](#ref-5). Sending the correction of $Q(s, a^0_\theta)$ back through 20 steps works like training a very deep network. The correction can fade or explode, and it needs much memory [5](#ref-5), [7](#ref-7).`,
      },
    },
    {
      heading: "2. DPPO: look at each small step",
      paragraphs: [
        r`The probability of the whole movement is out of reach. But each *single* step from noise to movement is a simple bell curve [2](#ref-2), [4](#ref-4). **DPPO** (Diffusion Policy Policy Optimization) [5](#ref-5) uses this. It treats the creation of a movement as a small decision process of its own, inside the large one. The large process runs through the time of the robot, $t = 0, \dots, T-1$. The small one runs from the noise $k = K$ down to the finished movement $k = 0$.`,
        r`In the small process the state is $\tilde{s}_{t,k} = (s_t, a_t^k, k)$, the situation and the half-finished movement. The decision is the next, slightly clearer version, $a_t^{k-1} \sim \pi_\theta(\cdot \mid s_t, a_t^k, k) = \mathcal{N}(\mu_\theta(s_t, a_t^k, k),\, \sigma_k^2 I)$. Its probability is easy to compute, and so is the ratio between the new and the old policy that PPO needs [4](#ref-4), [5](#ref-5).`,
        r`There is a second idea. The early steps decide the rough shape, the last ones the fine details. DPPO therefore trains only the last $K_{\text{ft}}$ steps, with $K_{\text{ft}} \ll K$, and leaves the other $K - K_{\text{ft}}$ as they are:`,
      ],
      equations: [
        r`r_{t,k}(\theta) = \frac{\pi_\theta(a_t^{k-1} \mid s_t, a_t^k, k)}{\pi_{\theta_{\text{old}}}(a_t^{k-1} \mid s_t, a_t^k, k)}, \qquad \mathcal{L}_{\text{DPPO}}(\theta) = \mathbb{E}_{t,\, k \le K_{\text{ft}}} \Big[ \min\big(r_{t,k}(\theta)\hat{A}_t,\; \text{clip}(r_{t,k}(\theta), 1-\epsilon, 1+\epsilon)\hat{A}_t\big) \Big]`,
        r`\tilde{\sigma}_k = \max\big(\sigma_k,\; \sigma_k^{\min}\big) \quad (\text{exploration floor preventing KL collapse})`,
      ],
    },
    {
      paragraphs: [
        r`The first line is PPO from Chapter 2, applied to the small steps. $r_{t,k}(\theta)$ says how much more likely the new policy makes a step, and the clip keeps this ratio between $1-\epsilon$ and $1+\epsilon$. $\hat{A}_t$ says how much better the finished movement was than expected, and all trained steps $k \le K_{\text{ft}}$ share this judgement. Typical values are $K = 20$, or $5\text{--}10$ with the faster method DDIM, and $K_{\text{ft}} = 3\text{--}10$ out of $K_{\text{ft}} \in [1, K]$ [5](#ref-5).`,
        r`The second line sets a lower limit $\sigma_k^{\min}$ for the noise. Why? Near the end, at $k \to 0$, diffusion models use very little noise, for example $\sigma_k = 0.005$. Then even a tiny change of $0.02$ looks enormous. The measure of change is $\frac{\Delta\mu^2}{2\sigma_k^2}$, here $\frac{0.0004}{0.00005} = 8.0$, and PPO blocks the update or the policy collapses [5](#ref-5), [14](#ref-14).`,
        r`With a limit of $\sigma_k^{\min} \approx 0.06\text{--}0.10$, the changes stay moderate, and the robot also tries more [5](#ref-5). In tests with two arms and with furniture assembly, $K_{\text{ft}} = 5\text{--}10$ trained steps were enough. The memory grows in proportion to the number of trained steps, so this saves a large part of it. The policy also worked on the real robot without further training [5](#ref-5).`,
      ],
      expandables: [
        {
          kind: "math",
          title: "How the small steps share the reward",
          subtitle: "A discount inside the small process gives less weight to the early, noisy steps",
          paragraphs: [
            r`In DPPO [5](#ref-5) the steps from $k = K$ to $1$ receive no reward of their own ($\tilde{r}_{t,k} = 0$ for $k > 0$). Only the finished movement $a_t^0 = \mathbf{A}_t$ is carried out and earns $R(s_t, \mathbf{A}_t)$. A second discount $\gamma_{\text{den}} \in (0, 1]$ can give less weight to early steps, by the factor $\gamma_{\text{den}}^k \hat{A}_t$ (formula below). This has a similar effect as training only the last $K_{\text{ft}}$ steps, but without a sharp border.`,
          ],
          equations: [
            r`\tilde{A}_{t,k} = \gamma_{\text{den}}^k \hat{A}_t^{\text{GAE}}, \qquad \nabla_\theta J(\theta) \propto \mathbb{E}\Big[\sum_{k=1}^{K_{\text{ft}}} \gamma_{\text{den}}^k \hat{A}_t^{\text{GAE}} \nabla_\theta \log \pi_\theta(a_t^{k-1} \mid s_t, a_t^k, k)\Big]`,
          ],
          list: [
            r`**A sharp border** ($K_{\text{ft}} \approx 5$) sets all corrections for $k > K_{\text{ft}}$ to zero. This saves much memory [5](#ref-5).`,
            r`**What was learned remains.** The early steps $k > K_{\text{ft}}$ are not changed. The policy keeps choosing *between* good solutions, while a bell curve would drift away from them [5](#ref-5).`,
          ],
        },
      ],
    },
    {
      diagram: {
        id: "rrl-11-2",
        caption:
          "Watch how noise on the left becomes a movement towards one of two good solutions. Choose how many of the last steps are trained (gold). On the right you see how much the same small change of the network alters the probability of each of these steps. Red bars leave the allowed range from 0.8 to 1.2. Lower the least noise, and the last steps become red; raise it, and they stay inside. The memory is an example.",
      },
    },
    {
      quiz: {
        question:
          r`At step $k=1$ the noise is $\sigma_1 = 0.01$, and one update moves the centre by $\|\Delta\mu\| = 0.03$. How large is the change $\frac{\|\Delta\mu\|^2}{2\sigma_1^2}$? How large is it with the lower limit $\sigma_1^{\min} = 0.09$?`,
        answer:
          r`Without the limit it is $0.03^2 / (2 \times 0.01^2) = 0.0009 / 0.0002 = 4.5$. PPO usually aims at about 0.02, so the update is far too large and is cut off [5](#ref-5), [14](#ref-14). With $\sigma_1^{\min} = 0.09$ the change is $81\times$ smaller, $0.0009 / (2 \times 0.0081) \approx 0.056$, and learning remains stable.`,
      },
    },
    {
      heading: "3. A critic that chooses, and a fast student",
      paragraphs: [
        r`DPPO needs a fast simulator, because it always learns from fresh attempts. What if there are only recordings, or a few hours on a real robot? Then a critic is needed that learns from old data, as in Chapter 9. Its correction $\nabla_\theta Q_\phi(s, a^0_\theta)$ should not have to travel back through all $K$ steps, since this is slow and unstable [7](#ref-7), [15](#ref-15). Two methods avoid it.`,
        r`**IDQL** (Implicit Diffusion Q-Learning) [6](#ref-6) does not change the imitating model $\mu_\theta(a \mid s)$ at all. It trains a critic $(Q_\phi, V_\psi)$ next to it, with the method IQL from Chapter 9 and its parameter $\tau_{\text{exp}} \in (0.5, 1)$ [12](#ref-12). When the robot has to act, the model makes $N$ proposals $\{a^{(i)}\}_{i=1}^N \sim \mu_\theta(\cdot \mid s)$, and the critic $Q_\phi(s, a^{(i)})$ chooses:`,
      ],
      equations: [
        r`\pi_{\text{IDQL}}(a \mid s) \propto \mu_\theta(a \mid s) \cdot \exp\Big(\beta_{\text{inv}}\big(Q_\phi(s, a) - V_\psi(s)\big)\Big) \quad (\text{or } \arg\max_{i \in 1..N} Q_\phi(s, a^{(i)}))`,
      ],
    },
    {
      paragraphs: [
        r`In words: a proposal is chosen more often if the critic finds it better than average, $Q_\phi(s, a) > V_\psi(s)$. The factor $\beta_{\text{inv}}$ says how strict the choice is. In the simplest case the robot takes the best proposal. IDQL is very reliable, because the model never leaves what it has learned. But $N = 32\text{--}64$ proposals cost much computing time at every step, and nothing better than the best proposal can ever appear.`,
        r`**Flow Q-Learning (FQL)** [7](#ref-7) removes both limits with a teacher and a student. The teacher $f_\theta(s, z)$ is a flow model that imitates the recordings, trained with $\mathcal{L}_{\text{FM}}$, and needs many steps. The student $\mu_\omega(s, z)$ turns the same noise $z \sim \mathcal{N}(0, I)$ into an action in a *single* step. It learns two things at once, to please the critic and to stay close to the teacher:`,
      ],
      equations: [
        r`\mathcal{L}_{\text{FQL}}(\omega) = \mathbb{E}_{s \sim \mathcal{D},\, z \sim \mathcal{N}(0,I)} \Big[ -Q_\phi\big(s, \mu_\omega(s, z)\big) + \alpha_{\text{FQL}}\, \big\| \mu_\omega(s, z) - \operatorname{sg}\big(\text{ODE}_K(f_\theta, s, z)\big) \big\|_2^2 \Big]`,
      ],
    },
    {
      paragraphs: [
        r`The first part of the formula rewards actions that the critic $Q_\phi$ finds good. The second part is a leash: it grows with the distance between the action of the student and that of the teacher, $\text{ODE}_K(f_\theta, s, z)$. The sign $\operatorname{sg}(\cdot)$ means that no correction is sent back into the teacher, so the many steps do no harm. $\alpha_{\text{FQL}} > 0$ says how short the leash is [7](#ref-7).`,
        r`Consider the extremes. With $\alpha_{\text{FQL}} \to 0$ the student follows the critic alone, also to actions that no recording contains and that are only promised to be good. With $\alpha_{\text{FQL}} \to \infty$ it just copies the teacher, only faster, because it needs one step instead of many.`,
        "In between, it finds better actions close to the recorded ones. It can also go on practising on the robot without a change of method. The authors tested this on many tasks from the collection OGBench [7](#ref-7).",
      ],
      expandables: [
        {
          kind: "reading",
          title: "Three ways to join a critic with a diffusion model",
          subtitle: "Diffusion-QL, IDQL and FQL, and why two of them avoid the way back through all steps",
          papers: [
            {
              authors: "Zhendong Wang, Jonathan J. Hunt, Mingyuan Zhou",
              year: "2023",
              title: "Diffusion Policies as an Expressive Policy Class for Offline Reinforcement Learning (Diffusion-QL)",
              venue: "ICLR 2023",
              url: "https://arxiv.org/abs/2208.06193",
              takeaway: r`The first of the three. It adds $-\eta Q(s, a^0_\theta)$ to the training of the model and sends the correction back through all $K$ steps. For $K > 10$ this becomes slow and unstable.`,
            },
            {
              authors: "Philippe Hansen-Estruch, Ilya Kostrikov, Michael Janner, Jakub Grudzien Kuba, Sergey Levine",
              year: "2023",
              title: "IDQL: Implicit Q-Learning as an Actor-Critic Method with Diffusion Policies",
              venue: "arXiv:2304.10573",
              url: "https://arxiv.org/abs/2304.10573",
              takeaway: "Keeps the model and the critic apart. The critic only chooses among the proposals when the robot acts.",
            },
            {
              authors: "Seohong Park, Qiyang Li, Sergey Levine",
              year: "2025",
              title: "Flow Q-Learning (FQL)",
              venue: "ICML 2025",
              url: "https://arxiv.org/abs/2502.02538",
              takeaway: "Trains a fast student next to a slow teacher. The student needs one step and can go on learning on the robot.",
            },
          ],
        },
      ],
    },
    {
      diagram: {
        id: "rrl-11-3",
        caption:
          "Change the leash α and watch the blue points, the actions of the student, move away from the gold line of the teacher. The curve on the right shows how good the learned actions really are. With no leash (α = 0) the students follow the critic to the false promise. With a very short one (large α) they only imitate. In between they improve on the teacher. Set the error of the critic to zero, and the leash is no longer needed. A teacher with a single step knows only the average action.",
      },
    },
    {
      quiz: {
        question:
          r`Why does FQL train a student $\mu_\omega(s, z)$ with the term $\operatorname{sg}(\text{ODE}_K(f_\theta, s, z))$? One could also improve the teacher directly with $-Q_\phi(s, \text{ODE}_K(f_\theta, s, z))$.`,
        answer:
          r`First, no correction has to travel back through the $K$ steps. This keeps learning stable and saves memory [7](#ref-7). Second, the student needs only one step on the robot. It can still choose between different good solutions, because different noise $z$ leads it to different ones [7](#ref-7).`,
      },
    },
    {
      heading: "4. RECAP: improving a very large model",
      paragraphs: [
        r`Now the policy becomes much larger. A **VLA** (vision-language-action model) such as $\pi_0$ [8](#ref-8) has billions of adjustable numbers instead of a few million. It sees, understands a sentence such as "fold the shirt" and moves. Comparing 32 proposals takes too long if 50 commands per second are needed. And a reward of 0 or 1 at the end says very little about 45 seconds of folding [9](#ref-9).`,
        r`**RECAP** (RL with Experience and Corrections via Advantage-conditioned Policies) is the method behind the model **$\pi^*_{0.6}$** [9](#ref-9). Its critic answers a question that is easy to understand: how long will it still take? The answer is a distribution $p_\psi(\tau_{\text{rem}} \mid o_t, \ell)$ over $B = 201$ intervals of the remaining time $\tau_{\text{rem}} \in [0, 1]$, given the picture $o_t$ and the instruction $\ell$. Failures count as very long [9](#ref-9), [16](#ref-16).`,
        r`The labels for this come for free, because in every successful recording one can count how many steps were left. The value is the negative mean, $V_\psi(o_t) = -\mathbb{E}_{p_\psi}[\tau_{\text{rem}}]$, so less time left means a higher value, and $0$ means done. Learning 201 intervals is more stable than learning one number [9](#ref-9), [16](#ref-16).`,
        r`The second idea is simple too. Each piece of the data, whether from people, from the robot's successes and failures or from corrections, receives a mark $I_t$: better than usual or not. The large model learns to imitate *everything*, but it is told the mark. In a share $p_{\text{drop}}$ of the examples the mark is left out ($\emptyset$). Later we ask for a movement with the mark "good", and even exaggerate the difference. This is **classifier-free guidance (CFG)** [9](#ref-9), [13](#ref-13):`,
      ],
      equations: [
        r`I_t = \mathbb{I}\big[A_t > \epsilon\big], \qquad A_t = R_{t:t+N} + V_\psi(o_{t+N}) - V_\psi(o_t)`,
        r`v_{\text{CFG}}(a^\tau, o_t, \ell) = v_\theta(a^\tau, o_t, \ell, \emptyset) + w \Big( v_\theta(a^\tau, o_t, \ell, I=1) - v_\theta(a^\tau, o_t, \ell, \emptyset) \Big)`,
      ],
    },
    {
      paragraphs: [
        r`The first line sets the mark. Every step costs a little time, so $R_{t:t+N}$ is negative, about $-N$ divided by the longest duration. $A_t$ is positive if the next $N$ steps brought the robot closer to the end than the critic had expected, and the mark is 1 if the difference is greater than a margin $\epsilon$. The second line creates the movement. $v_\theta(\dots, \emptyset)$ is the velocity without a mark, the average of all data, and $v_\theta(\dots, I=1)$ is the one for good attempts. The weight $w \ge 1$ says how far we go in the direction from average to good [9](#ref-9), [13](#ref-13).`,
        r`With $w = 1$ the robot moves as in the good attempts. With $w \in [1.5, 2.5]$ the difference $(v_{I=1} - v_\emptyset)$ is amplified, and hesitant movements disappear. On real robots that folded laundry and made espresso, the method more than doubled the number of finished tasks per hour and roughly halved the failures [9](#ref-9). If $w$ is too high, the movements go beyond anything the robot has learned.`,
      ],
      expandables: [
        {
          kind: "math",
          title: "Why a simple mark is better than a weight",
          subtitle: "A few very good attempts should not dominate the training",
          paragraphs: [
            r`Another method, advantage-weighted regression (AWR) from Chapter 9, multiplies each example by $\exp(\beta A_t)$. If a few attempts have a very large $A_t$, this factor can make their influence $100\times$ stronger, which harms a carefully trained model [8](#ref-8), [9](#ref-9).`,
            r`With the mark $I_t = \mathbb{I}[A_t > \epsilon]$, every example has the same weight. How strongly the good ones should count is decided only later, by the choice of $w$, without training again [9](#ref-9), [13](#ref-13). The formula below is flow matching as before, with the mark $\tilde{I}_t$ as an additional input.`,
          ],
          equations: [
            r`\mathcal{L}_{\text{RECAP}}(\theta) = \mathbb{E}_{(o_t, \mathbf{A}_t, I_t)} \Big[ \big\| v_\theta(a^\tau, \tau, o_t, \ell, \tilde{I}_t) - (\mathbf{A}_t - z) \big\|_2^2 \Big], \quad \tilde{I}_t = \begin{cases} \emptyset & \text{w.p. } p_{\text{drop}} \\ I_t & \text{otherwise} \end{cases}`,
          ],
        },
      ],
    },
    {
      diagram: {
        id: "rrl-11-4",
        caption:
          "On the left the critic estimates the remaining time; everything shorter than the green line counts as good. The 201 intervals are drawn as 40 bars. On the right, noise becomes a movement. With w = 0, good and slow movements appear as in the recordings; with w = 1, only good ones. Higher values push the points farther and farther past the good movements. An example with invented numbers.",
      },
    },
    {
      quiz: {
        question:
          r`Why does the critic of $\pi^*_{0.6}$ learn a distribution over 201 intervals of time instead of one number? And what happens if the guidance $w$ is raised from $2.0$ to $6.0$?`,
        answer:
          r`Sometimes a task goes quickly, sometimes the robot has to try again. A distribution can show both cases, while one number only shows the middle. Training is also more stable [9](#ref-9), [16](#ref-16). With $w = 6.0$ instead of $2.0$, the difference in $v_\emptyset + w(v_{I=1} - v_\emptyset)$ is exaggerated too much. The movements become extreme and leave the range that the robot knows [9](#ref-9), [13](#ref-13).`,
      },
    },
    {
      heading: "5. When a movement is interrupted",
      paragraphs: [
        r`All these policies, DPPO [5](#ref-5), FQL [7](#ref-7), $\pi_0$ [8](#ref-8) and $\pi^*_{0.6}$ [9](#ref-9), plan a whole **action chunk** $\mathbf{A}_t = (a_t, a_{t+1}, \dots, a_{t+H_c-1})$. The critic has to judge such a piece. How many steps should it look ahead, especially if the piece is interrupted?`,
        r`If it looks only one step ahead ($y_t = r_t + \gamma V_\psi(s_{t+1})$), it learns very slowly. At 50 steps per second, a piece of $H_c = 16$ steps lasts $0.32\text{ s}$, and a single step hardly shows whether the piece was good. If it always counts all $H_c$ steps, this is correct only when all of them were carried out. The right number lies in between:`,
      ],
      equations: [
        r`y_t^{(m)} = \sum_{j=0}^{m-1} \gamma^j r_{t+j} + \gamma^m V_\psi(s_{t+m}), \qquad m = \min\big(H_c,\; t_{\text{interrupt}} - t,\; T - t\big)`,
      ],
    },
    {
      paragraphs: [
        r`The target $y_t^{(m)}$ adds up the rewards of the $m$ steps that were **really carried out**, and then uses the value $V_\psi$ of the state in which the robot arrived. $m$ is the smallest of three numbers: the planned length $H_c$ (often $H_c \in [4, 16]$), the steps until an interruption at $t_{\text{interrupt}}$, and the steps until the end $T$. An interruption may come from a new plan, from a safety controller or from a person [5](#ref-5), [9](#ref-9).`,
        "This prevents two mistakes. The old plan is not praised for a rescue that came from the *next* plan. And the policy does not learn from the actions $a_{t+m:t+H_c-1}$, which were planned but never carried out.",
        r`It helps to store the number $m$ together with each piece, as $(s_t, \mathbf{A}_t, R_t^{(m)}, s_{t+m}, m)$. The later value then has the weight $\gamma^m$, and since $\gamma^m < \gamma$, learning is stable. News about a reward travels back about $H_c\times$ faster than with single steps, which matters in tasks of 30 seconds, and remains correct after interruptions [5](#ref-5), [9](#ref-9).`,
      ],
      expandables: [
        {
          kind: "math",
          title: "Pieces of different length",
          subtitle: "How a critic learns when each movement may stop at a different moment",
          paragraphs: [
            r`Suppose a model plans $H_c = 25$ steps at 50 Hz, but makes a new plan after $K_{\text{exec}} = 8$ steps, or at once when the force rises suddenly. The stored pieces then have different lengths $m \in [1, K_{\text{exec}}]$. In theory this is called a semi-Markov decision process. The rule for the critic (formula below) uses the true length $m$ of each piece. If the critic receives the whole plan as its input, the steps that were not carried out are hidden by a mask $M_{t,j} = \mathbb{I}[j < m]$.`,
          ],
          equations: [
            r`\mathcal{T}^{\pi} Q(s_t, \mathbf{A}_t) = \mathbb{E}\Big[ \sum_{j=0}^{m-1} \gamma^j r_{t+j} + \gamma^m \max_{\mathbf{A}'} Q(s_{t+m}, \mathbf{A}') \Big]`,
          ],
        },
      ],
    },
    {
      diagram: {
        id: "rrl-11-5",
        caption:
          "A plan of several steps is stopped early. Compare three critics. The red one counts all planned steps, although the later ones were never done, and is wrong. The green one counts only the steps carried out. Switch the interruption off, and both agree. The rewards in this model are chosen by hand.",
      },
    },
    {
      heading: "6. Rewards that nobody writes by hand",
      paragraphs: [
        "None of these methods works with a poor reward, and a good one is hard to write, as Chapter 4 showed. Spinning a pen or laying a cable may need a dozen weighted terms. Two methods help.",
        "**Eureka** [10](#ref-10) lets a language model write the reward as a **program**. The model receives the code of the simulation and a sentence that describes the goal. It proposes $M = 16$ rewards. Each of them trains a policy in a fast simulator. Then the model reads the results, for example how often the object fell, and writes better proposals, for 5 rounds [10](#ref-10). In 29 tasks with hands and legs, its rewards were better than those of human experts in 83% of the cases, also for spinning a pen [10](#ref-10).",
        r`**VIP** (Value-Implicit Pre-training) [11](#ref-11) is for the real world, where only camera images exist. It learns from many videos of people doing everyday things (Ego4D). It needs **no information about actions**. The result is a network $\phi_{\text{VIP}}(o)$ that turns each picture into a point, so that pictures shortly before the goal lie close to the goal. The reward for a step is how much closer the robot has come to the picture of the goal $o_g$:`,
      ],
      equations: [
        r`r_{\text{VIP}}(o_t, o_{t+1}; o_g) = V_{\text{VIP}}(o_{t+1}; o_g) - V_{\text{VIP}}(o_t; o_g) \approx -\big\|\phi_{\text{VIP}}(o_{t+1}) - \phi_{\text{VIP}}(o_g)\big\|_2 + \big\|\phi_{\text{VIP}}(o_t) - \phi_{\text{VIP}}(o_g)\big\|_2`,
      ],
    },
    {
      paragraphs: [
        r`In words: the distance to the goal before the step, minus the distance after it. The distances are trained to reflect how many steps are left, not how similar the pictures look. The reward has the form $\Phi(s') - \Phi(s)$ from Chapter 4, **potential-based shaping**. It shows the way without changing which policy is best [11](#ref-11).`,
        "The two methods complement each other. Eureka fits when a simulation knows the exact state of everything [10](#ref-10). VIP, or a critic of the remaining time as in RECAP [9](#ref-9), fits when the robot learns from real camera images [11](#ref-11).",
      ],
      expandables: [
        {
          kind: "reading",
          title: "Two works about learned rewards",
          subtitle: "One writes programs, the other learns from videos",
          papers: [
            {
              authors: "Yecheng Jason Ma, William Liang, Guanzhi Wang, De-An Huang, et al.",
              year: "2024",
              title: "Eureka: Human-Level Reward Design via Coding Large Language Models",
              venue: "ICLR 2024",
              url: "https://arxiv.org/abs/2310.12931",
              takeaway: "Searched for rewards in 5 rounds with 16 proposals each, and taught a simulated hand to spin a pen, without a template for the reward.",
            },
            {
              authors: "Yecheng Jason Ma, Shagun Sodhani, Dinesh Jayaraman, Osbert Bastani, Vikash Kumar, Amy Zhang",
              year: "2023",
              title: "VIP: Towards Universal Visual Reward and Representation via Value-Implicit Pre-Training",
              venue: "ICLR 2023",
              url: "https://arxiv.org/abs/2210.00030",
              takeaway: "Learned from videos of people how far a scene is from its goal, and used this as a reward for real robots without further training.",
            },
          ],
        },
      ],
    },
    {
      diagram: {
        id: "rrl-11-6",
        caption:
          "Go through the five rounds. Each box is one proposed reward and its score; the best is green, and blue ones beat the reward written by a person. Then let the proposals change at random, without looking at the results. The scores in this model are made up to show the principle.",
      },
    },
    {
      quiz: {
        question:
          r`VIP rewards the progress $r_{\text{VIP}}(o_t, o_{t+1}; o_g) = -\|\phi(o_{t+1}) - \phi(o_g)\|_2 + \|\phi(o_t) - \phi(o_g)\|_2$. Why is this better than rewarding the similarity $+\text{sim}(\phi(o_t), \phi(o_g))$ in every picture?`,
        answer:
          r`With a reward for similarity, the robot can wait just in front of the goal and collect points for ever. With a reward for progress, $\Phi(o_{t+1}) - \Phi(o_t)$, waiting earns nothing, and moving back and forth adds up to zero. Only coming closer counts [11](#ref-11).`,
      },
    },
    {
      heading: "7. A small program",
      paragraphs: [
        "The program below, written with PyTorch, shows the core of three methods. `fql_actor_loss` trains the fast student of **FQL** [7](#ref-7): please the critic, stay close to the teacher. `dppo_truncated_step` is the PPO update of **DPPO** for one of the last $K_{\\text{ft}}$ steps [5](#ref-5), with the lower limit for the noise. `recap_cfg_inference` creates a movement with the guidance of **RECAP** [9](#ref-9), [13](#ref-13). None of them sends a correction back through all the steps from noise to movement.",
      ],
      code: {
        language: "python",
        content: `import torch
import torch.nn.functional as F

@torch.no_grad()
def euler_flow_sample(flow_net, obs, z, K=10):
    """Integrate frozen flow prior f_theta from noise z ~ N(0, I) to action chunk."""
    a = z.clone()
    dt = 1.0 / K
    for step in range(K):
        tau = torch.full((obs.shape[0], 1), step * dt, device=obs.device)
        a = a + dt * flow_net(a, tau, obs)
    return a

def fql_actor_loss(student_net, flow_prior, critic, obs, alpha_fql=2.5, K=10):
    """Flow Q-Learning (FQL): 1-step student anchored via stop-grad to flow prior."""
    z = torch.randn(obs.shape[0], student_net.chunk_dim, device=obs.device)
    a_target = euler_flow_sample(flow_prior, obs, z, K=K)   # no gradient graph!
    a_student = student_net(obs, z)                          # 1-step differentiable pass
    q_val = critic(obs, a_student).mean()
    anchor_loss = F.mse_loss(a_student, a_target)
    return -q_val + alpha_fql * anchor_loss

def dppo_truncated_step(mu_net, mu_old_net, s, a_k, a_km1, k, adv, sigma_k, sigma_min=0.08, eps=0.2):
    """DPPO inner-MDP clipped PPO update for truncated steps k <= K_ft."""
    std = torch.clamp(sigma_k, min=sigma_min)
    dist_new = torch.distributions.Normal(mu_net(s, a_k, k), std)
    dist_old = torch.distributions.Normal(mu_old_net(s, a_k, k).detach(), std)
    log_ratio = (dist_new.log_prob(a_km1) - dist_old.log_prob(a_km1)).sum(dim=-1)
    ratio = torch.exp(log_ratio)
    surr = torch.min(ratio * adv, torch.clamp(ratio, 1.0 - eps, 1.0 + eps) * adv)
    return -surr.mean()

@torch.no_grad()
def recap_cfg_inference(vla_expert, obs, lang, z, w_cfg=2.5, K=10):
    """RECAP (pi*_0.6) deployment: Classifier-Free Guidance toward I=1 optimality."""
    a = z.clone()
    dt = 1.0 / K
    for step in range(K):
        tau = torch.full((obs.shape[0], 1), step * dt, device=obs.device)
        v_uncond = vla_expert(a, tau, obs, lang, cond_indicator=None)
        v_opt = vla_expert(a, tau, obs, lang, cond_indicator=1)
        v_cfg = v_uncond + w_cfg * (v_opt - v_uncond)
        a = a + dt * v_cfg
    return a`,
      },
    },
    {
      heading: "What to remember",
      paragraphs: [
        "Large robot models turn noise into whole movements. This lets them keep several good solutions apart, but the probability of a movement is hard to compute. There are four ways around this. **DPPO** trains the last small steps and suits fast simulators [5](#ref-5). **FQL** trains a fast student and suits recordings followed by practice [7](#ref-7). **IDQL** leaves the model unchanged and only chooses [6](#ref-6). **RECAP** marks good attempts and suits very large models on real robots [9](#ref-9). The table compares them.",
        "**Chapter 12** changes the scale once more. There, many robots learn together, and each has to consider what the others do.",
      ],
      table: {
        rows: [
          [
            "Method",
            "Learns from",
            r`How it avoids $\log\pi$`,
            "Effort on the robot",
            "What can go wrong",
          ],
          [
            "**DPPO** [5](#ref-5)",
            "Fresh attempts in simulation",
            r`Looks at the last $K_{\text{ft}}$ small steps one by one`,
            "$K$ steps",
            r`Too large updates if $\sigma_k^{\min}$ is too small`,
          ],
          [
            "**IDQL** [6](#ref-6)",
            "Recordings",
            "Leaves the model unchanged, a critic chooses",
            r`$N \times K$ steps (much)`,
            "Never better than its proposals, slow",
          ],
          [
            "**FQL** [7](#ref-7)",
            "Recordings, then practice",
            r`A student $\mu_\omega$ on a leash $\alpha_{\text{FQL}}$ to $\operatorname{sg}(\text{ODE}_K)$`,
            "**1 step**",
            r`Believes false promises if $\alpha_{\text{FQL}}$ is too small`,
          ],
          [
            r`**RECAP** ($\pi^*_{0.6}$) [9](#ref-9)`,
            "All data from many robots and people",
            "Critic of the remaining time, a mark $I_t$, guidance",
            r`$2\times K$ steps, with and without the mark`,
            "Movements beyond the known range if $w$ is too high",
          ],
        ],
      },
      quiz: {
        question:
          "You need a controller that inserts a peg gently, with 500 commands per second. You have recordings, 2 hours of practice on the robot and one computer. Which method fits best: DPPO, IDQL or FQL?",
        answer:
          r`**FQL** [7](#ref-7). It learns from recordings and goes on with little practice, whereas DPPO needs many fresh attempts. Its student needs only one step per movement. IDQL would have to create $N$ proposals with $K$ steps each [6](#ref-6), [7](#ref-7).`,
      },
    },
  ],
  references: [
    {
      id: 1,
      authors: "Cheng Chi, Siyuan Feng, Yilun Du, Zhenjia Xu, Eric Cousineau, Benjamin Burchfiel, Shuran Song",
      year: "2023",
      title: "Diffusion Policy: Visuomotor Policy Learning via Action Diffusion",
      venue: "RSS 2023",
      url: "https://arxiv.org/abs/2303.04137",
      note: "Introduced policies that create whole pieces of movement from noise.",
    },
    {
      id: 2,
      authors: "Jonathan Ho, Ajay Jain, Pieter Abbeel",
      year: "2020",
      title: "Denoising Diffusion Probabilistic Models",
      venue: "NeurIPS 2020",
      url: "https://arxiv.org/abs/2006.11239",
      note: "Described diffusion models as a chain of small steps from noise to data.",
    },
    {
      id: 3,
      authors: "Yaron Lipman, Ricky T. Q. Chen, Heli Ben-Hamu, Maximilian Nickel, Matt Le",
      year: "2023",
      title: "Flow Matching for Generative Modeling",
      venue: "ICLR 2023",
      url: "https://arxiv.org/abs/2210.02747",
      note: "Introduced flow matching, which learns a velocity from noise to data.",
    },
    {
      id: 4,
      authors: "Kevin Black, Michael Janner, Yilun Du, Ilya Kostrikov, Sergey Levine",
      year: "2024",
      title: "Training Diffusion Models with Reinforcement Learning (DDPO)",
      venue: "ICLR 2024",
      url: "https://arxiv.org/abs/2305.13301",
      note: "Trained diffusion models with rewards by treating each step as a decision.",
    },
    {
      id: 5,
      authors: "Allen Z. Ren, Justin Lidard, Lars L. Ankile, Anthony Simeonov, Pulkit Agrawal, Anirudha Majumdar, Benjamin Burchfiel, Hongkai Dai, Max Simchowitz",
      year: "2025",
      title: "Diffusion Policy Policy Optimization (DPPO)",
      venue: "ICLR 2025",
      url: "https://arxiv.org/abs/2409.00588",
      note: "Applied this to robots and trained only the last steps with PPO.",
    },
    {
      id: 6,
      authors: "Philippe Hansen-Estruch, Ilya Kostrikov, Michael Janner, Jakub Grudzien Kuba, Sergey Levine",
      year: "2023",
      title: "IDQL: Implicit Q-Learning as an Actor-Critic Method with Diffusion Policies",
      venue: "arXiv:2304.10573",
      url: "https://arxiv.org/abs/2304.10573",
      note: "Let a critic choose among the proposals of an unchanged diffusion model.",
    },
    {
      id: 7,
      authors: "Seohong Park, Qiyang Li, Sergey Levine",
      year: "2025",
      title: "Flow Q-Learning (FQL)",
      venue: "ICML 2025",
      url: "https://arxiv.org/abs/2502.02538",
      note: "Trained a fast student that stays close to a flow model.",
    },
    {
      id: 8,
      authors: "Kevin Black, Noah Brown, Danny Driess, Adnan Esmail, Michael Equi, Chelsea Finn, et al.",
      year: "2024",
      title: "$\\pi_0$: A Vision-Language-Action Flow Model for General Robot Control",
      venue: "arXiv:2410.24164",
      url: "https://arxiv.org/abs/2410.24164",
      note: "A large model for images, language and movement with 50 commands per second.",
    },
    {
      id: 9,
      authors: "Physical Intelligence",
      year: "2025",
      title: "$\\pi^*_{0.6}$: a VLA That Learns From Experience (RECAP)",
      venue: "arXiv:2511.14759",
      url: "https://arxiv.org/abs/2511.14759",
      note: "Improved such a model by experience, with an estimate of the remaining time and a mark for good attempts.",
    },
    {
      id: 10,
      authors: "Yecheng Jason Ma, William Liang, Guanzhi Wang, De-An Huang, Osbert Bastani, Dinesh Jayaraman, Yuke Zhu, Linxi Fan, Anima Anandkumar",
      year: "2024",
      title: "Eureka: Human-Level Reward Design via Coding Large Language Models",
      venue: "ICLR 2024",
      url: "https://arxiv.org/abs/2310.12931",
      note: "Let a language model write rewards and improve them after tests in simulation.",
    },
    {
      id: 11,
      authors: "Yecheng Jason Ma, Shagun Sodhani, Dinesh Jayaraman, Osbert Bastani, Vikash Kumar, Amy Zhang",
      year: "2023",
      title: "VIP: Towards Universal Visual Reward and Representation via Value-Implicit Pre-Training",
      venue: "ICLR 2023",
      url: "https://arxiv.org/abs/2210.00030",
      note: "Learned to judge from images how close a scene is to its goal.",
    },
    {
      id: 12,
      authors: "Ilya Kostrikov, Ashvin Nair, Sergey Levine",
      year: "2022",
      title: "Offline Reinforcement Learning with Implicit Q-Learning (IQL)",
      venue: "ICLR 2022",
      url: "https://arxiv.org/abs/2110.06169",
      note: "Learned values from recordings without asking about unknown actions.",
    },
    {
      id: 13,
      authors: "Jonathan Ho, Tim Salimans",
      year: "2021",
      title: "Classifier-Free Diffusion Guidance",
      venue: "NeurIPS Workshop on DGMs 2021",
      url: "https://arxiv.org/abs/2207.12598",
      note: "Introduced the guidance that strengthens the difference between a marked and an unmarked result.",
    },
    {
      id: 14,
      authors: "John Schulman, Filip Wolski, Prafulla Dhariwal, Alec Radford, Oleg Klimov",
      year: "2017",
      title: "Proximal Policy Optimization Algorithms (PPO)",
      venue: "arXiv:1707.06347",
      url: "https://arxiv.org/abs/1707.06347",
      note: "Introduced PPO, which limits how much a policy may change in one update.",
    },
    {
      id: 15,
      authors: "Zhendong Wang, Jonathan J. Hunt, Mingyuan Zhou",
      year: "2023",
      title: "Diffusion Policies as an Expressive Policy Class for Offline Reinforcement Learning (Diffusion-QL)",
      venue: "ICLR 2023",
      url: "https://arxiv.org/abs/2208.06193",
      note: "An early diffusion policy trained with a critic, through all its steps.",
    },
    {
      id: 16,
      authors: "Marc G. Bellemare, Will Dabney, Rémi Munos",
      year: "2017",
      title: "A Distributional Perspective on Reinforcement Learning (C51)",
      venue: "ICML 2017",
      url: "https://arxiv.org/abs/1707.06887",
      note: "Learned a distribution of future rewards instead of one average.",
    },
    {
      id: 17,
      authors: "Anthony Brohan, Noah Brown, Justice Carbajal, et al. (Google DeepMind)",
      year: "2023",
      title: "RT-2: Vision-Language-Action Models Transfer Web Knowledge to Robotic Control",
      venue: "CoRL 2023",
      url: "https://arxiv.org/abs/2307.15818",
      note: "Trained a language model on robot data, and gave this kind of model the name VLA.",
    },
  ],
};
