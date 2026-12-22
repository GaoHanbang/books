import type { Chapter } from "@/lib/types";

const r = String.raw;

export const rrlChapter12: Chapter = {
  slug: "chapter-12-safety-and-deployment",
  number: "12",
  title: "Safe, Tested and Ready for the Robot",
  summary:
    "A policy that works in simulation is not yet ready for a real robot. This last chapter shows how to keep a robot within its limits, how to stop it before something goes wrong, how to find mistakes in a program that seems to work, how to tell whether a method is really better, and how the program runs reliably on the robot.",
  published: "Dec 9, 2026",
  updated: "Dec 22, 2026",
  futureRef:
    r`Before you start a new policy on a real robot, check three things. (1) Is there a **safety filter** that works independently of the neural network, with a rule such as $\dot{h} \ge -\alpha(h)$ [5](#ref-5), [10](#ref-10) or a learned warning $Q_{\text{risk}}$ [4](#ref-4)? (2) Did the program pass the simple tests [11](#ref-11), and do the results hold with ranges of uncertainty instead of single numbers [12](#ref-12), [14](#ref-14)? (3) Does the motor loop keep running, 1,000 times per second, when the network is late or returns nonsense?`,
  introLiterature: {
    summary:
      "Seven works about limits, safety filters, careful experiments, honest statistics and use outside the laboratory.",
    papers: [
      {
        id: 3,
        authors: "Adam Stooke, Joshua Achiam, Pieter Abbeel",
        year: "2020",
        title: "Responsive Safety in Reinforcement Learning by PID Lagrangian Methods",
        venue: "ICML 2020",
        url: "https://arxiv.org/abs/2007.03964",
        note: "Explained why training with a safety budget often swings back and forth, and calmed it with ideas from control engineering.",
      },
      {
        id: 4,
        authors: "Brijen Thananjeyan, Ashwin Balakrishna, Suraj Nair, Michael Luo, Krishnan Srinivasan, Minho Hwang, et al.",
        year: "2021",
        title: "Recovery RL: Safe Reinforcement Learning with Learned Recovery Zones",
        venue: "IEEE RA-L 2021",
        url: "https://arxiv.org/abs/2010.15920",
        note: "Let a second policy take over when a learned warning says that the danger is too great. The warning is trained before the robot practises.",
      },
      {
        id: 5,
        authors: "Aaron D. Ames, Xiangru Xu, Jessy W. Grizzle, Paulo Tabuada",
        year: "2017",
        title: "Control Barrier Function Based Quadratic Programs for Safety Critical Systems",
        venue: "IEEE Transactions on Automatic Control",
        note: "Showed how a small optimization problem can correct a command just enough to remain safe, fast enough for a running robot.",
      },
      {
        id: 10,
        authors: "Kai-Chieh Hsu, Haimin Hu, Jaime F. Fisac",
        year: "2024",
        title: "The Safety Filter: A Unified View of Safety-Critical Control in Autonomous Systems",
        venue: "Annual Review of Control, Robotics, and Autonomous Systems",
        note: "Described the different kinds of safety filters in one common picture.",
      },
      {
        id: 11,
        authors: "Joshua Achiam",
        year: "2018",
        title: "Spinning Up in Deep RL: Spinning Up as a Deep RL Researcher",
        venue: "OpenAI Spinning Up",
        note: "Practical advice for finding mistakes: begin with tiny tasks, change one thing at a time, and distrust results that look too good.",
      },
      {
        id: 12,
        authors: "Rishabh Agarwal, Max Schwarzer, Pablo Samuel Castro, Aaron C. Courville, Marc G. Bellemare",
        year: "2021",
        title: "Deep Reinforcement Learning at the Edge of the Statistical Precipice (Rliable)",
        venue: "NeurIPS 2021",
        note: "Showed how unreliable comparisons with three repetitions are, and proposed better averages and ranges of uncertainty.",
      },
      {
        id: 17,
        authors: "Takahiro Miki, Joonho Lee, Jemin Hwangbo, Lorenz Wellhausen, Vladlen Koltun, Marco Hutter",
        year: "2022",
        title: "Learning Robust Perceptive Locomotion for Quadrupedal Robots in the Wild",
        venue: "Science Robotics",
        note: "Let a four-legged robot hike in the Alps. It combined what it saw with what it felt in its legs.",
      },
    ],
  },
  sections: [
    {
      paragraphs: [
        "*Suppose a new driver has passed every exercise on a computer. Would you give them your car on an icy road? You would probably want brakes that work without them, a test that is more than one lucky drive, and a car that does not stop thinking for half a second. A robot that has learned in simulation deserves the same care.*",
      ],
    },
    {
      heading: "What this chapter covers",
      paragraphs: [
        "All chapters so far tried to make robots more capable. This one asks how to use them safely. Small things can cause great damage: an invalid number from the network, ice on the ground, a pause of 25 ms in the computer, or a result that came from three lucky repetitions [11](#ref-11), [12](#ref-12), [17](#ref-17).",
        "Section 1 gives the robot a budget for unsafe behavior during training [1](#ref-1), [3](#ref-3). Section 2 adds a learned warning that knows how long the robot needs to stop [4](#ref-4). Section 3 presents filters that correct each command so that a limit is never crossed, as long as the model of the robot is right [5](#ref-5), [9](#ref-9), [10](#ref-10).",
        "Section 4 is about work at the desk: how to find mistakes [11](#ref-11), and how to compare two methods honestly [12](#ref-12), [14](#ref-14). Section 5 brings the policy to the motors, which need a command every millisecond. Section 6 puts the parts of the whole book together. You should know PPO and the critic from Chapters 2 and 3.",
      ],
    },
    {
      heading: "1. A budget for safety",
      paragraphs: [
        r`The simplest way to avoid accidents is a penalty, $-c_{\text{pen}} \cdot \mathbb{I}[\text{collision}]$, added to the reward. But how large should it be? If $c_{\text{pen}}$ is too small, the robot accepts scratches in order to be faster. If it is too large, the robot prefers not to move.`,
        r`A **constrained Markov decision process (CMDP)** keeps the two apart [1](#ref-1), [2](#ref-2). One number, $J_R(\pi)$, measures how well the task is done. Another, $J_C(\pi) = \mathbb{E}_\pi[\sum_t \gamma_c^t c(s_t, a_t)]$, adds up the cost of unsafe behavior. It must stay below a budget $d \ge 0$:`,
      ],
      equations: [
        r`\max_{\theta}\; J_R(\pi_\theta) \quad \text{s.t.} \quad J_C(\pi_\theta) \le d, \qquad \mathcal{L}(\theta, \lambda) = J_R(\pi_\theta) - \lambda \big(J_C(\pi_\theta) - d\big), \quad \lambda \ge 0`,
      ],
    },
    {
      paragraphs: [
        r`On the left is the goal: as much reward as possible within the budget. On the right both numbers are joined with a weight $\lambda \ge 0$, called the Lagrange multiplier. The weight is not chosen by hand. It rises while the cost is above the budget and falls while it is below, in the simplest case by the rule $\lambda_{k+1} = [\lambda_k + \eta_\lambda (J_C(\pi_{\theta_k}) - d)]_+$. The sign $[\cdot]_+$ means that negative values become zero.`,
        r`This rule has a weakness. The policy needs some time to react to a new weight. Meanwhile $\lambda$ goes on rising, becomes far too large, and the robot hardly dares to move. Then $\lambda$ sinks slowly, and the robot becomes reckless again. Someone who turns the tap of a slow shower has the same problem: first too cold, then too hot. In control engineering this is a controller that only has a memory, a **pure integral controller** [3](#ref-3).`,
        "Stooke, Achiam and Abbeel [3](#ref-3) added two terms known from ordinary controllers. One reacts at once, with the strength $K_P$, and the other reacts to the trend, with the strength $K_D$. The final balance $(J_C = d)$ stays the same:",
      ],
      equations: [
        r`\Delta_k = J_C(\pi_{\theta_k}) - d, \qquad I_k = \big[I_{k-1} + K_I \Delta_k\big]_+, \qquad \lambda_k = \Big[ K_P \Delta_k + I_k + K_D (\Delta_k - \Delta_{k-1})_+ \Big]_+`,
      ],
    },
    {
      paragraphs: [
        r`$\Delta_k$ says how far the cost is above the budget in round $k$. $I_k$ is the memory. It adds up what happened before, and $K_I$ plays the role of $\eta_\lambda$. The term with $K_P \ge 0$ raises the weight as soon as the cost is too high. The term with $K_D \ge 0$ raises it when the cost is growing quickly [3](#ref-3).`,
        r`Once the cost equals the budget and no longer changes, $\Delta_k = 0$ and $\Delta_k - \Delta_{k-1} = 0$. The two new terms vanish, and only the memory $\lambda_k = I_k$ remains. So they calm the way to the goal without moving the goal [3](#ref-3).`,
      ],
      expandables: [
        {
          kind: "math",
          title: "Rewards and costs of different size",
          subtitle: "Bring both to the same scale before you combine them",
          paragraphs: [
            r`If the reward $J_R$ lies between 0 and 500 ($[0, 500]$) and the cost $J_C$ between 0 and 0.25 ($[0, 0.25]$), the weight $\lambda$ would have to rise to about $2000$ before the cost matters at all. It is better to bring both advantages, $\hat{A}_R$ and $\hat{A}_C$, to the same scale first [2](#ref-2), [3](#ref-3). They are then combined as in the formula below.`,
            r`The factor $\frac{1}{1+\lambda}$ keeps the update at a moderate size, even when $\lambda$ is very large for a moment [3](#ref-3).`,
          ],
          equations: [
            r`\hat{A}_{\text{comb}} = \frac{\hat{A}_R - \lambda_k \hat{A}_C}{1 + \lambda_k}`,
          ],
        },
      ],
    },
    {
      diagram: {
        id: "rrl-12-1",
        caption:
          "The blue curve shows the cost with all three terms, the red one with memory only. The policy reacts slowly to the weight. With memory only, the cost therefore swings around the budget several times; the reaction KP and the trend KD calm it quickly. Raise the memory KI to make the swings larger, or set KP and KD to zero. This is a simplified model.",
      },
    },
    {
      quiz: {
        question:
          "Why do the terms with $K_P > 0$ and $K_D > 0$ calm the swings without changing the final cost $J_C = d$?",
        answer:
          r`A pure memory reacts too late, because the policy itself needs time to follow. So the cost swings around $J_C = d$ [3](#ref-3). The terms $K_P \Delta_k$ and $K_D (\Delta_k - \Delta_{k-1})_+$ react earlier. At the end, when $\Delta_k = 0$, both are zero, and the weight is given by $I_k$ alone [3](#ref-3).`,
      },
    },
    {
      heading: "2. A warning that knows the braking distance",
      paragraphs: [
        r`A budget limits the cost *on average*. In simulation this is enough. On a real robot nobody wants 500 falls while $\lambda_k$ finds its value. A simple rule such as "brake when the edge is closer than $1.5\text{ m}$" does not help either. At $1\text{ m/s}$ on dry rubber this is plenty. At $4\text{ m/s}$ on wet tiles it is far too late, because the distance needed to stop grows with the square of the speed, $\frac{v^2}{2\mu g}$. Here $\mu$ is the friction and $g$ the acceleration of gravity.`,
        r`**Recovery RL** [4](#ref-4) uses two policies. $\pi_{\text{task}}$ does the task. $\pi_{\text{recovery}}(s)$ brings the robot back to safety. A critic $Q_{\text{risk}}^\pi(s, a)$ decides who is in charge. It learns from recordings of dangerous situations *before* the robot practises by itself. It estimates how likely it is that the action $a$ will sooner or later lead to a failure, a state in $\mathcal{S}_{\text{unsafe}}$:`,
      ],
      equations: [
        r`Q_{\text{risk}}^{\pi}(s_t, a_t) = \mathbb{E}_\pi\Big[ c_t + (1 - c_t)\, \gamma_{\text{risk}}\, Q_{\text{risk}}^{\pi}(s_{t+1}, a_{t+1}) \Big], \qquad a_t = \begin{cases} a_{\text{task}} \sim \pi_{\text{task}}(s_t) & \text{if } Q_{\text{risk}}(s_t, a_{\text{task}}) \le \epsilon_{\text{risk}} \\ a_{\text{rec}} \sim \pi_{\text{recovery}}(s_t) & \text{otherwise} \end{cases}`,
      ],
    },
    {
      paragraphs: [
        r`The left side is the critic's rule from Chapter 1, with danger instead of reward. $c_t$ is 1 if something bad has just happened and 0 otherwise. After a failure nothing more is added, because $1 - c_t = 0$, and so the value stays between 0 and 1. $\gamma_{\text{risk}} \in (0.5, 0.9)$ says how far the critic looks ahead. The right side is the switch: if the risk is at most $\epsilon_{\text{risk}} \in (0, 1)$, the task goes on, otherwise the recovery policy takes over [4](#ref-4).`,
        r`One detail matters in practice. When the recovery policy takes over, the memory still stores the action that $\pi_{\text{task}}$ had *wanted*, as $(s_t, a_{\text{task}}, r_t, s_{t+1})$. In this way the task policy learns to avoid dangerous situations itself. The recovery policy learns to lower the risk, $-\sum \gamma_{\text{risk}}^t Q_{\text{risk}}$ [4](#ref-4). Since the critic also sees the speed and signs of a slippery floor, it brakes earlier on ice and later on a good surface [4](#ref-4).`,
      ],
      expandables: [
        {
          kind: "reading",
          title: "Two ways to practise safely",
          subtitle: "Limit each step of learning, or let a second policy take over",
          papers: [
            {
              authors: "Joshua Achiam, David Held, Aviv Tamar, Pieter Abbeel",
              year: "2017",
              title: "Constrained Policy Optimization (CPO)",
              venue: "ICML 2017",
              takeaway: "Limited each update of the policy so that the cost stays close to its budget during the whole training.",
            },
            {
              authors: "Brijen Thananjeyan, Ashwin Balakrishna, Suraj Nair, et al.",
              year: "2021",
              title: "Recovery RL: Safe Reinforcement Learning with Learned Recovery Zones",
              venue: "IEEE RA-L 2021",
              url: "https://arxiv.org/abs/2010.15920",
              takeaway: "Trained the warning before practice and switched to a recovery policy in time. It balanced success against violations 2 to 20 times better than earlier methods in simulation, and 3 times better on a real robot.",
            },
          ],
        },
      ],
    },
    {
      diagram: {
        id: "rrl-12-3",
        caption:
          "Lower the friction or raise the speed. The red robot brakes at a fixed distance and slides over the edge. The blue one brakes as soon as the distance it needs comes close. The green curve on the right shows the highest speed from which stopping is still possible. If the robot needs more than the 6 m it has, no warning can help. In this simplified model the braking distance is known exactly.",
      },
    },
    {
      quiz: {
        question:
          r`Why does the rule $c_t + (1 - c_t)\gamma_{\text{risk}} Q_{\text{risk}}(s_{t+1}, a_{t+1})$ contain the factor $(1 - c_t)$? And why does a fixed distance $d < d_{\text{th}}$ fail at high speed?`,
        answer:
          r`After a failure ($c_t = 1$) the attempt is over. The factor makes the value exactly $1.0$ there and adds nothing from later, so $Q_{\text{risk}} \in [0, 1]$ can be read as a probability [4](#ref-4). A fixed distance ignores that the way to stop, $d_{\text{stop}} = v^2 / (2\mu g)$, grows when the speed $v$ rises or the friction $\mu$ falls.`,
      },
    },
    {
      heading: "3. A filter for every command",
      paragraphs: [
        r`A learned warning can be wrong. For some limits we can do better, because we know the mechanics well: the end of a joint, a wall, another part of the robot. Let $\dot{x} = f(x) + g(x) u$ describe how the state $x$ changes under the command $u$. A function $h(x)$ measures how far we are from the limit, with $h(x) \ge 0$ in the safe region $\mathcal{C} = \{x : h(x) \ge 0\}$. If such an $h$ satisfies the condition below, it is called a **control barrier function (CBF)** [5](#ref-5), [6](#ref-6). A robot that starts inside $\mathcal{C}$ then *never* leaves it, as long as the model is right.`,
        r`The idea is like driving towards a wall. Far away you may go fast, close to it only slowly, and at the wall not at all. In other words, $h$ may shrink, but never faster than $-\alpha(h(x))$, often simply $\alpha(h) = \alpha h$ with $\alpha > 0$ [5](#ref-5), [6](#ref-6). The first formula says this. The second finds the command $u^*$ that obeys it and is as close as possible to the wish of the policy $u_{\text{RL}}$:`,
      ],
      equations: [
        r`\dot{h}(x, u) = L_f h(x) + L_g h(x)\, u \ge -\alpha\big(h(x)\big)`,
        r`u^*(x) = \arg\min_{u \in \mathcal{U}} \; \frac{1}{2}\big\| u - u_{\text{RL}}(x) \big\|_2^2 \quad \text{s.t.} \quad L_f h(x) + L_g h(x)\, u \ge -\alpha\big(h(x)\big)`,
      ],
    },
    {
      paragraphs: [
        r`$L_f h(x) = \nabla h(x) \cdot f(x)$ is the change of $h$ that happens by itself, and $L_g h(x) = \nabla h(x) \cdot g(x)$ says how the command influences it. If the wish of the policy is already safe, the filter changes nothing, $u^* = u_{\text{RL}}$. Otherwise it removes only the dangerous part [5](#ref-5), [8](#ref-8). Problems of this form are called quadratic programs, so the filter is known as **CBF-QP**. They are small enough to be solved anew for every command.`,
        r`A difficulty arises when the command is an acceleration, $\ddot{p} = u$. For the distance to an obstacle, $h(p) = \|p - p_{\text{obs}}\|^2 - R_{\text{safe}}^2$, the first derivative $\dot{h} = 2(p - p_{\text{obs}})\cdot v$ contains only the speed $v$ and not the command ($L_g h = 0$). One has to differentiate once more. The condition becomes $\ddot{h} + (k_1 + k_2)\dot{h} + k_1 k_2 h \ge 0$, a **high-order CBF** [7](#ref-7).`,
        r`Real motors also have limits, $u \in [u_{\min}, u_{\max}]$. Then it can happen that no allowed command is safe any more. **Hamilton-Jacobi reachability** [9](#ref-9), [10](#ref-10) computes in advance from which states the robot can still escape, even with the worst disturbance within given bounds. The result $V_{\text{HJ}}(x)$ can serve as a barrier function that respects the limits of the motors.`,
      ],
      expandables: [
        {
          kind: "math",
          title: "The filter in one line",
          subtitle: "With a single limit, no optimization program is needed",
          paragraphs: [
            r`With one obstacle or wall, the condition has the form $a^\top u \ge b$, with $a = L_g h(x)^\top$ and $b = -L_f h(x) - \alpha(h(x))$, or the matching version of second order [7](#ref-7). The solution can then be written down directly (formula below): if the condition is violated, the command is pushed in the direction of $a$, just far enough. The effort grows only with the number of motors, $O(d_u)$.`,
            r`With several limits at once, for example 6 joints and 3 obstacles, small programs such as OSQP or qpOASES find the solution, usually well within one step of the control loop [5](#ref-5), [8](#ref-8).`,
          ],
          equations: [
            r`u^* = u_{\text{RL}} + \frac{\max\big(0,\; b - a^\top u_{\text{RL}}\big)}{\|a\|_2^2 + \varepsilon}\, a`,
          ],
        },
        {
          kind: "reading",
          title: "Filters and learning together",
          subtitle: "Three works that connect safety filters with robots that learn",
          papers: [
            {
              authors: "Richard Cheng, Gabor Orosz, Richard M. Murray, Joel W. Burdick",
              year: "2019",
              title: "End-to-End Safe Reinforcement Learning through Barrier Functions for Safety-Critical Continuous Control Tasks",
              venue: "AAAI 2019",
              takeaway: "Used a barrier filter during the whole training and learned at the same time how uncertain the model of the robot was.",
            },
            {
              authors: "Somil Bansal, Mo Chen, Sylvia Herbert, Claire J. Tomlin",
              year: "2017",
              title: "Hamilton-Jacobi Reachability: A Brief Overview and Recent Advances",
              venue: "IEEE CDC 2017",
              takeaway: "An overview of the exact computation of safe states, also against disturbances and with limited motors.",
            },
            {
              authors: "Kai-Chieh Hsu, Haimin Hu, Jaime F. Fisac",
              year: "2024",
              title: "The Safety Filter: A Unified View of Safety-Critical Control in Autonomous Systems",
              venue: "Annual Review of Control, Robotics, and Autonomous Systems",
              takeaway: "Placed barrier functions, reachability and learned warnings in one common picture of the safety filter.",
            },
          ],
        },
      ],
    },
    {
      diagram: {
        id: "rrl-12-2",
        caption:
          "Drag the obstacle into the way of the robot. The gold arrow is the wish of the policy, the blue one the command after the filter. The robot slides around the dashed circle. On the right, the red line separates allowed from forbidden commands. Then switch the filter off.",
      },
    },
    {
      quiz: {
        question:
          r`Why does the simple condition for $h(p) = \|p - p_{\text{obs}}\|^2 - R^2$ not work when the command is an acceleration ($\ddot{p} = u$)? What does a high-order CBF change?`,
        answer:
          r`The first derivative $\dot{h} = 2(p - p_{\text{obs}})\cdot v$ contains position and speed, but not $u$ ($L_g h = 0$). The command has no influence on the condition $\dot{h} \ge -\alpha h$ [7](#ref-7). The high-order CBF differentiates once more, $\ddot{h} + (k_1+k_2)\dot{h} + k_1 k_2 h \ge 0$. Now the term $2(p - p_{\text{obs}})\cdot u$ appears, and the filter can act [7](#ref-7).`,
      },
    },
    {
      heading: "4. Finding mistakes, and comparing honestly",
      paragraphs: [
        "Mistakes in reinforcement learning are often **silent**. A wrong sign, a missing `done` flag or a matrix of the wrong shape does not stop the program. The curve still rises, but it ends at 40% instead of 95% [11](#ref-11). The guide *Spinning Up as a Deep RL Researcher* by Joshua Achiam [11](#ref-11) recommends simple habits, which form a kind of ladder.",
        "First, **test on tiny tasks**, such as balancing a pole. A correct program solves them in less than 60 seconds [11](#ref-11). Never look for a mistake on a humanoid robot. Second, **let the critic learn 16 examples by heart**. If its error does not fall below $\\text{MSE} < 10^{-3}$, something is wrong. Check the shapes of all matrices too: `(B, 1)` and `(B,)` together silently become `(B, B)`. Third, **change one thing at a time** and keep a record of every run [11](#ref-11), [13](#ref-13).",
        r`When the program works, the comparison begins. Training starts from random numbers, called the seed, and each repetition ends differently. With $N = 3\text{--}5$ repetitions, one lucky run is enough to raise the **mean**. The **median**, the value in the middle, ignores most of the data. Agarwal and colleagues [12](#ref-12) therefore recommend the **interquartile mean (IQM)**. It leaves out the best and the worst quarter and takes the mean of the rest.`,
        r`It should come with a range of uncertainty, the 95% confidence interval. This is found by drawing many random samples from the results (**bootstrap**). Their tool Rliable also shows how much is missing to the best possible score (optimality gap), and the share of runs above each score, $P(\text{Score} > \tau)$ [12](#ref-12).`,
        r`With a real robot, one often has only $N = 20$ attempts. Policy A succeeds in $16/20 = 80\%$, policy B in $11/20 = 55\%$. Is A better? The **Wilson interval** [14](#ref-14) gives a range for the true rate of success, and it never leaves $[0, 1]$. The first formula below is the IQM, the second the Wilson interval:`,
      ],
      equations: [
        r`\text{IQM} = \frac{2}{N} \sum_{i = \lfloor 0.25N \rfloor + 1}^{\lceil 0.75N \rceil} x_{(i)}, \qquad \hat{p}_{\text{Wilson}} = \frac{\hat{p} + \frac{z^2}{2n} \pm z\sqrt{\frac{\hat{p}(1-\hat{p})}{n} + \frac{z^2}{4n^2}}}{1 + \frac{z^2}{n}} \quad (z = 1.96)`,
      ],
    },
    {
      paragraphs: [
        r`In the first formula $x_{(i)}$ are the results in order of size, and only the middle half is added up. In the second, $\hat{p}$ is the observed rate of success, $n$ the number of attempts, and $z = 1.96$ belongs to 95%. For $16/20$ ($\hat{p} = 0.80$) the range is $[58.4\%, 91.9\%]$, for $11/20$ ($\hat{p} = 0.55$) it is $[34.2\%, 74.2\%]$.`,
        r`The two ranges overlap, since $58.4\% < 74.2\%$. This is a warning sign but not yet a proof, because two ranges can overlap a little although the difference is real. It is better to calculate a range for the **difference** itself. Combining the two Wilson intervals (a method by Newcombe) gives $25$ points with a range from $-4$ to $+49$. Zero lies inside, so the gain may be real, or it may be gone next week [12](#ref-12), [13](#ref-13), [14](#ref-14).`,
        r`It helps to test both policies in turn, with the same objects in the same places, and to compare them pair by pair, for example with McNemar's test. More attempts, $N \ge 40$, also help.`,
      ],
      expandables: [
        {
          kind: "reading",
          title: "Why results in this field are often unreliable",
          subtitle: "Three works about hidden mistakes, chance and better statistics",
          papers: [
            {
              authors: "Joshua Achiam",
              year: "2018",
              title: "Spinning Up in Deep RL: Spinning Up as a Deep RL Researcher",
              venue: "OpenAI Spinning Up",
              takeaway: "A checklist for beginners and experts: tiny tasks first, useful measurements during training, one change at a time.",
            },
            {
              authors: "Peter Henderson, Riashat Islam, Philip Bachman, Joelle Pineau, Doina Precup, David Meger",
              year: "2018",
              title: "Deep Reinforcement Learning That Matters",
              venue: "AAAI 2018",
              takeaway: "Showed that random seeds, the scale of the reward and small details of the program can reverse the order of published methods.",
            },
            {
              authors: "Rishabh Agarwal, Max Schwarzer, Pablo Samuel Castro, Aaron C. Courville, Marc G. Bellemare",
              year: "2021",
              title: "Deep Reinforcement Learning at the Edge of the Statistical Precipice",
              venue: "NeurIPS 2021",
              takeaway: "Proposed the interquartile mean, ranges of uncertainty and whole performance profiles instead of averages over three runs.",
            },
          ],
        },
      ],
    },
    {
      diagram: {
        id: "rrl-12-4",
        caption:
          "In this model the new method (blue) is truly better than the old one (grey). With 5 repetitions the range of the difference is so wide that the question stays open; repeat the study a few times, and the order even changes now and then. Raise the number of repetitions and watch the ranges shrink. The results are invented. The second tab shows a checklist for your own experiments.",
      },
    },
    {
      quiz: {
        question:
          "With a new reward your robot succeeds in 15 of 20 attempts (75%), with the old one in 12 of 20 (60%). Why should you not yet claim that the new reward is better?",
        answer:
          r`With $n=20$, the Wilson interval is $[53.1\%, 88.8\%]$ for $15/20$ and $[38.7\%, 78.1\%]$ for $12/20$. For the difference of 15 points, the combined range goes from about $-13$ to $+40$ points [14](#ref-14). Zero lies inside, so the difference may be chance. More attempts are needed, best in pairs under equal conditions, and the ranges should be reported together with the result [12](#ref-12).`,
      },
    },
    {
      heading: "5. A command every millisecond",
      paragraphs: [
        r`The motors of a robot need a new command 1,000 times per second. An ordinary Python program cannot promise this. The language, the graphics processor or the operating system may pause for many milliseconds, and the robot begins to shake or switches off [15](#ref-15), [16](#ref-16), [17](#ref-17). Two famous examples show that strict timing is possible. A network controlled the magnetic coils of a fusion reactor **10,000 times per second** (10 kHz, one cycle in $100\,\mu\text{s}$) [18](#ref-18). The racing drone Swift computed everything on board during the race [19](#ref-19).`,
        "Most robots divide the work into two parts that run at different speeds [16](#ref-16), [17](#ref-17).",
        r`**The network, 50 to 200 times per second.** It runs on the graphics processor in a compiled form (for example with ONNX Runtime or TensorRT). It computes the desired joint positions $q_{\text{des}}$ or a short movement $\mathbf{A}_t$ and puts them into a **double buffer**. This is a pair of storage places: while one is being written, the other can be read, so nobody has to wait.`,
        r`**The motor loop, 1,000 times per second.** It runs on its own processor core, under an operating system with guaranteed timing (a real-time operating system, **RTOS**), and never asks for new memory. It reads the latest command, fills in the steps between two commands, applies the **safety filter** [5](#ref-5) and limits how fast the torque may change, $|\tau_k - \tau_{k-1}| \le \dot{\tau}_{\max} \Delta t$. The order matters: a limit applied after the filter could undo its correction. The filter below therefore searches only among torques that respect the limits, and reports a fault if none of them is safe. In addition, three guards, called **watchdogs**, look for faults:`,
      ],
      list: [
        r`**Invalid numbers.** If the network returns something that is not a number (NaN) or infinite, the motors only brake gently, $\tau_{\text{safe}} = -K_d^{\text{damp}} \dot{q}$.`,
        r`**Silence.** If no new command has arrived for longer than $T_{\text{stale}}$, for example $40\text{ ms}$, the robot holds its position $q_{\text{des}}$ or slowly becomes soft.`,
        r`**Sudden or lasting load.** The change of torque $|\Delta\tau|/\Delta t$ and the heat in the motors, estimated from $I^2 t$, are limited 1,000 times per second, so that no jump of the policy can damage the gears.`,
      ],
      code: {
        language: "cpp",
        content: `// 1 kHz motor loop: watchdog, torque limits and safety filter in one step
struct ControlOutput { double tau[DOF]; bool fault_tripped; };

ControlOutput rtos_1khz_tick(
    const double q[DOF], const double dq[DOF],
    const double q_des[DOF], uint64_t age_ms,
    const double prev_tau[DOF], const double cbf_a[DOF], double cbf_b)
{
    constexpr double KP = 45.0, KD = 3.2, KD_DAMP = 6.0;
    constexpr double MAX_TAU = 32.0, MAX_DTAU = 1.8; // Nm per 1ms tick
    ControlOutput out{};

    // 1. NaN / Inf & Stale-Heartbeat Watchdog
    bool bad_cmd = (age_ms > 40);
    for (int i = 0; i < DOF; ++i) {
        if (!std::isfinite(q_des[i]) || std::abs(q_des[i]) > 3.14) bad_cmd = true;
    }
    if (bad_cmd) {
        out.fault_tripped = true;
        for (int i = 0; i < DOF; ++i) {
            double damp = std::clamp(-KD_DAMP * dq[i], -MAX_TAU, MAX_TAU);
            out.tau[i] = prev_tau[i] + std::clamp(damp - prev_tau[i], -MAX_DTAU, MAX_DTAU);
        }
        return out;
    }

    // 2. Nominal PD torque, and the range [lo, hi] allowed by both hardware limits
    double u_nom[DOF], lo[DOF], hi[DOF];
    for (int i = 0; i < DOF; ++i) {
        u_nom[i] = KP * (q_des[i] - q[i]) - KD * dq[i];
        lo[i] = std::max(-MAX_TAU, prev_tau[i] - MAX_DTAU);
        hi[i] = std::min( MAX_TAU, prev_tau[i] + MAX_DTAU);
    }

    // 3. Closest torque inside [lo, hi] with a^T u >= b:
    //    u(s) = clamp(u_nom + s * a, lo, hi), smallest s >= 0 that satisfies the barrier
    auto apply = [&](double s) {
        double au = 0.0;
        for (int i = 0; i < DOF; ++i) {
            out.tau[i] = std::clamp(u_nom[i] + s * cbf_a[i], lo[i], hi[i]);
            au += cbf_a[i] * out.tau[i];
        }
        return au;
    };
    if (apply(0.0) >= cbf_b) return out;                 // already safe
    double s_lo = 0.0, s_hi = 1e6;
    if (apply(s_hi) < cbf_b) {                           // no allowed torque is safe:
        out.fault_tripped = true;                        // send the best one and report it
        return out;
    }
    for (int n = 0; n < 50; ++n) {                       // fixed number of steps, fixed time
        const double s = 0.5 * (s_lo + s_hi);
        (apply(s) >= cbf_b ? s_hi : s_lo) = s;
    }
    apply(s_hi);
    return out;
}`,
      },
    },
    {
      diagram: {
        id: "rrl-12-5",
        caption:
          "After 40 ms the network is late, returns no valid number, or asks for far too much. The red dashed curve shows a joint without protection: when a command comes late or is wrong, the torque jumps. The green one has a watchdog, fills in the steps between two commands and limits the change of torque, so it moves smoothly. A simulated example with one joint.",
      },
    },
    {
      quiz: {
        question:
          r`A policy gives 50 commands per second. Why does the motor loop need both a double buffer and a limit for the change of torque, $|\Delta\tau| \le \dot{\tau}_{\max}\Delta t$?`,
        answer:
          "The double buffer makes sure that the motor loop never waits for the slow network [16](#ref-16), [17](#ref-17). It does not protect against a command that suddenly jumps, for example after a pause or a faulty sensor. Such a jump would hit the gears like a hammer. The limit spreads it over several milliseconds.",
      },
    },
    {
      heading: "6. The layers of safety side by side",
      paragraphs: [
        "None of these measures is enough alone. They work at different times: the budget during training, the statistics before the first real use, the filter and the motor loop in every millisecond of operation. This is true for a robot with four legs [15](#ref-15), [17](#ref-17) as well as for one with two arms. The table shows what each layer promises, what it costs and where it fits.",
      ],
      table: {
        rows: [
          [
            "Layer",
            "How it works",
            "What it promises",
            "Effort",
            "Suited to",
          ],
          [
            "**Safety budget** (PID-Lagrangian) [3](#ref-3)",
            r`$\lambda_k = [K_P \Delta_k + I_k + K_D \dot{\Delta}_k]_+$`,
            r`Average cost $J_C \le d$, with small swings`,
            "Almost none",
            "Training in simulation with PPO or DPPO",
          ],
          [
            "**Recovery RL** [4](#ref-4)",
            r`$Q_{\text{risk}}(s,a) > \epsilon \Rightarrow \pi_{\text{rec}}$`,
            "Avoids dangers it has learned",
            "One more small network per command",
            "Practice on a real robot",
          ],
          [
            "**Barrier filter** (CBF-QP) [5](#ref-5), [7](#ref-7)",
            r`$\min \frac{1}{2}\|u-u_{\text{RL}}\|^2$ s.t. $L_f h + L_g h u \ge -\alpha h$`,
            r`Never leaves $h(x) \ge 0$, if the model is right`,
            "A small calculation in every step (1 kHz)",
            "Known mechanics, work near people",
          ],
          [
            "**Honest statistics** [12](#ref-12), [14](#ref-14)",
            "IQM, bootstrap and Wilson intervals",
            "Fewer false claims of progress",
            "A small program after the tests",
            "Every comparison",
          ],
          [
            "**Two speeds** [16](#ref-16), [17](#ref-17)",
            "Network at 50 Hz, motor loop at 1 kHz",
            "No pauses, gentle braking after faults",
            "A processor core of its own",
            "Every real robot",
          ],
        ],
      },
    },
    {
      paragraphs: [
        "A capable policy needs protection that does not depend on it. A budget keeps the cost of training low [3](#ref-3). A learned warning brakes in time [4](#ref-4), and a barrier filter corrects each command as little as possible [5](#ref-5). Tiny tests find silent mistakes [11](#ref-11), and ranges of uncertainty prevent false hopes [12](#ref-12). A fast motor loop with watchdogs keeps the robot calm when the network fails [16](#ref-16).",
        "This is the last chapter. We began with a robot that learns by trial and error, and we have followed it through simulation, walking, touch, recordings, practice on real robots and large models. In the last figure you can put these parts together for a robot of your own.",
      ],
      heading: "What to remember",
      diagram: {
        id: "rrl-12-6",
        caption:
          "Choose a robot, a task and a source of experience. The figure proposes one method from this book for each part: reward, learning, safety, motor loop and test. The rules behind it are simple, and the percentages are invented for illustration.",
      },
      expandables: [
        {
          kind: "reading",
          title: "Robots outside the laboratory",
          subtitle: "Five works in which learned policies controlled demanding machines",
          papers: [
            {
              authors: "Jemin Hwangbo, Joonho Lee, Alexey Dosovitskiy, Dario Bellicoso, Vassilios Tsounis, Vladlen Koltun, Marco Hutter",
              year: "2019",
              title: "Learning Agile and Dynamic Motor Skills for Legged Robots",
              venue: "Science Robotics",
              takeaway: "Learned how the real motors behave and used this in simulation. The four-legged robot ANYmal could then run without further training.",
            },
            {
              authors: "Nikita Rudin, David Hoeller, Philipp Reist, Marco Hutter",
              year: "2022",
              title: "Learning to Walk in Minutes Using Massively Parallel Deep Reinforcement Learning",
              venue: "CoRL 2022",
              takeaway: "Trained walking on rough ground in about 20 minutes, with 4,096 simulated robots at the same time.",
            },
            {
              authors: "Takahiro Miki, Joonho Lee, Jemin Hwangbo, Lorenz Wellhausen, Vladlen Koltun, Marco Hutter",
              year: "2022",
              title: "Learning Robust Perceptive Locomotion for Quadrupedal Robots in the Wild",
              venue: "Science Robotics",
              takeaway: "Combined what the robot sees with what it feels in its legs, and hiked on snowy trails in the Alps.",
            },
            {
              authors: "Jonas Degrave, Federico Felici, Jonas Buchli, Michael Neunert, Brendan Tracey, Francesco Carpanese, Timo Ewalds, et al.",
              year: "2022",
              title: "Magnetic Control of Tokamak Plasmas Through Deep Reinforcement Learning",
              venue: "Nature",
              takeaway: "Controlled the hot plasma in a fusion reactor with a small network, 10,000 times per second (every 100 microseconds).",
            },
            {
              authors: "Elia Kaufmann, Leonard Bauersfeld, Antonio Loquercio, Matthias Müller, Vladlen Koltun, Davide Scaramuzza",
              year: "2023",
              title: "Champion-Level Drone Racing Using Deep Reinforcement Learning",
              venue: "Nature",
              takeaway: "Won against human champions in drone racing, with cameras and computing power on board.",
            },
          ],
        },
      ],
      quiz: {
        question:
          r`A robot with two arms works in a kitchen next to people. It is controlled by a large model such as $\pi^*_{0.6}$ from Chapter 11. Which measures protect people and robot without making it clumsy?`,
        answer:
          "Let the model run at 50 Hz and pass its commands through a double buffer. In the motor loop, a **barrier filter** at 1 kHz guards the joints and the space around people [5](#ref-5), [7](#ref-7). It changes nothing as long as no limit is near. Add a **limit for the change of torque and a watchdog** for invalid numbers. Accept a new version of the model only after repeated tests, with **Wilson intervals** [14](#ref-14) and the **IQM** [12](#ref-12).",
      },
    },
  ],
  references: [
    {
      id: 1,
      authors: "Eitan Altman",
      year: "1999",
      title: "Constrained Markov Decision Processes",
      venue: "Chapman & Hall / CRC",
      note: "The standard book on decisions with limits.",
    },
    {
      id: 2,
      authors: "Joshua Achiam, David Held, Aviv Tamar, Pieter Abbeel",
      year: "2017",
      title: "Constrained Policy Optimization (CPO)",
      venue: "ICML 2017",
      note: "Kept the cost within its budget at every update of the policy.",
    },
    {
      id: 3,
      authors: "Adam Stooke, Joshua Achiam, Pieter Abbeel",
      year: "2020",
      title: "Responsive Safety in Reinforcement Learning by PID Lagrangian Methods",
      venue: "ICML 2020",
      url: "https://arxiv.org/abs/2007.03964",
      note: "Calmed the weight of the cost with ideas from control engineering.",
    },
    {
      id: 4,
      authors: "Brijen Thananjeyan, Ashwin Balakrishna, Suraj Nair, Michael Luo, Krishnan Srinivasan, Minho Hwang, Joseph E. Gonzalez, Julian Ibarz, Chelsea Finn, Ken Goldberg",
      year: "2021",
      title: "Recovery RL: Safe Reinforcement Learning with Learned Recovery Zones",
      venue: "IEEE RA-L 2021",
      url: "https://arxiv.org/abs/2010.15920",
      note: "Combined a learned warning with a second policy that brings the robot back to safety.",
    },
    {
      id: 5,
      authors: "Aaron D. Ames, Xiangru Xu, Jessy W. Grizzle, Paulo Tabuada",
      year: "2017",
      title: "Control Barrier Function Based Quadratic Programs for Safety Critical Systems",
      venue: "IEEE Transactions on Automatic Control",
      note: "Showed how to correct a command as little as possible so that a limit is kept.",
    },
    {
      id: 6,
      authors: "Aaron D. Ames, Samuel Coogan, Magnus Egerstedt, Gennaro Notomista, Koushil Sreenath, Paulo Tabuada",
      year: "2019",
      title: "Control Barrier Functions: Theory and Applications",
      venue: "European Control Conference (ECC 2019)",
      note: "An introduction to barrier functions, with many examples from robotics.",
    },
    {
      id: 7,
      authors: "Wei Xiao, Calin Belta",
      year: "2022",
      title: "High-Order Control Barrier Functions",
      venue: "IEEE Transactions on Automatic Control",
      note: "Extended barrier functions to robots whose command is a force or an acceleration.",
    },
    {
      id: 8,
      authors: "Richard Cheng, Gabor Orosz, Richard M. Murray, Joel W. Burdick",
      year: "2019",
      title: "End-to-End Safe Reinforcement Learning through Barrier Functions for Safety-Critical Continuous Control Tasks",
      venue: "AAAI 2019",
      note: "Used a barrier filter while the robot was learning.",
    },
    {
      id: 9,
      authors: "Somil Bansal, Mo Chen, Sylvia Herbert, Claire J. Tomlin",
      year: "2017",
      title: "Hamilton-Jacobi Reachability: A Brief Overview and Recent Advances",
      venue: "IEEE CDC 2017",
      note: "Overview of methods that compute from which states a robot can still remain safe.",
    },
    {
      id: 10,
      authors: "Kai-Chieh Hsu, Haimin Hu, Jaime F. Fisac",
      year: "2024",
      title: "The Safety Filter: A Unified View of Safety-Critical Control in Autonomous Systems",
      venue: "Annual Review of Control, Robotics, and Autonomous Systems",
      note: "One common picture for all kinds of safety filters.",
    },
    {
      id: 11,
      authors: "Joshua Achiam",
      year: "2018",
      title: "Spinning Up in Deep RL: Spinning Up as a Deep RL Researcher",
      venue: "OpenAI Spinning Up",
      note: "Practical advice for finding mistakes and planning experiments.",
    },
    {
      id: 12,
      authors: "Rishabh Agarwal, Max Schwarzer, Pablo Samuel Castro, Aaron C. Courville, Marc G. Bellemare",
      year: "2021",
      title: "Deep Reinforcement Learning at the Edge of the Statistical Precipice (Rliable)",
      venue: "NeurIPS 2021",
      note: "Showed how unreliable small comparisons are, and offered better statistics.",
    },
    {
      id: 13,
      authors: "Peter Henderson, Riashat Islam, Philip Bachman, Joelle Pineau, Doina Precup, David Meger",
      year: "2018",
      title: "Deep Reinforcement Learning That Matters",
      venue: "AAAI 2018",
      note: "Showed how strongly results depend on random seeds and small details.",
    },
    {
      id: 14,
      authors: "Edwin B. Wilson",
      year: "1927",
      title: "Probable Inference, the Law of Succession, and Statistical Inference",
      venue: "Journal of the American Statistical Association",
      note: "Introduced an interval for success rates that also works for few attempts.",
    },
    {
      id: 15,
      authors: "Nikita Rudin, David Hoeller, Philipp Reist, Marco Hutter",
      year: "2022",
      title: "Learning to Walk in Minutes Using Massively Parallel Deep Reinforcement Learning",
      venue: "CoRL 2022",
      note: "Trained walking robots in minutes with thousands of simulated copies.",
    },
    {
      id: 16,
      authors: "Jemin Hwangbo, Joonho Lee, Alexey Dosovitskiy, Dario Bellicoso, Vassilios Tsounis, Vladlen Koltun, Marco Hutter",
      year: "2019",
      title: "Learning Agile and Dynamic Motor Skills for Legged Robots",
      venue: "Science Robotics",
      note: "Modelled real motors and brought fast movements from simulation to a real robot.",
    },
    {
      id: 17,
      authors: "Takahiro Miki, Joonho Lee, Jemin Hwangbo, Lorenz Wellhausen, Vladlen Koltun, Marco Hutter",
      year: "2022",
      title: "Learning Robust Perceptive Locomotion for Quadrupedal Robots in the Wild",
      venue: "Science Robotics",
      note: "Walked over rough ground outdoors, with camera images and the feeling in the legs.",
    },
    {
      id: 18,
      authors: "Jonas Degrave, Federico Felici, Jonas Buchli, Michael Neunert, Brendan Tracey, Francesco Carpanese, Timo Ewalds, Martin Riedmiller, Demis Hassabis, et al.",
      year: "2022",
      title: "Magnetic Control of Tokamak Plasmas Through Deep Reinforcement Learning",
      venue: "Nature",
      note: "Controlled a real fusion reactor 10,000 times per second.",
    },
    {
      id: 19,
      authors: "Elia Kaufmann, Leonard Bauersfeld, Antonio Loquercio, Matthias Müller, Vladlen Koltun, Davide Scaramuzza",
      year: "2023",
      title: "Champion-Level Drone Racing Using Deep Reinforcement Learning",
      venue: "Nature",
      note: "Won drone races against champions, with all computing on board.",
    },
  ],
};
