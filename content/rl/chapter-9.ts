import type { Chapter } from "@/lib/types";

const r = String.raw;

export const rrlChapter9: Chapter = {
  slug: "chapter-9-offline-rl",
  number: "9",
  title: "Learning from Recordings",
  summary:
    "Many recordings of robots already exist, some good, many mediocre. This chapter explains how a robot can learn from them more than the recordings show, why it may believe in actions nobody has tried, and how it can go on practising without forgetting what it learned.",
  published: "Dec 9, 2026",
  updated: "Dec 22, 2026",
  futureRef:
    "Come back to this chapter when a robot that was trained on recordings suddenly forgets how to pick up an object, within the first minutes of its own practice [10](#ref-10), [11](#ref-11). Two causes are common. Its estimates were too pessimistic, or the old recordings were no longer part of the training data.",
  introLiterature: {
    summary:
      "Seven works about learning from recorded data, from the basic difficulty to methods that continue learning on the robot.",
    papers: [
      {
        id: 1,
        authors: "Sergey Levine, Aviral Kumar, George Tucker, Justin Fu",
        year: "2020",
        title: "Offline Reinforcement Learning: Tutorial, Review, and Perspectives on Open Problems",
        venue: "arXiv:2005.01643",
        url: "https://arxiv.org/abs/2005.01643",
        note: "An overview of learning from recordings: why ordinary methods fail, and how pieces of different recordings can be combined.",
      },
      {
        id: 4,
        authors: "Aviral Kumar, Aurick Zhou, George Tucker, Sergey Levine",
        year: "2020",
        title: "Conservative Q-Learning for Offline Reinforcement Learning (CQL)",
        venue: "NeurIPS 2020",
        url: "https://arxiv.org/abs/2006.04779",
        note: "Made the estimates cautious, so that actions which do not occur in the data never look better than they are.",
      },
      {
        id: 7,
        authors: "Scott Fujimoto, Shixiang Shane Gu",
        year: "2021",
        title: "A Minimalist Approach to Offline Reinforcement Learning (TD3+BC)",
        venue: "NeurIPS 2021",
        url: "https://arxiv.org/abs/2106.06860",
        note: "Added a single term to TD3 that keeps the robot close to the recorded actions, and did about as well as far more complicated methods.",
      },
      {
        id: 8,
        authors: "Ilya Kostrikov, Ashvin Nair, Sergey Levine",
        year: "2022",
        title: "Offline Reinforcement Learning with Implicit Q-Learning (IQL)",
        venue: "ICLR 2022",
        url: "https://arxiv.org/abs/2110.06169",
        note: "Learns only from actions that were really recorded, and never asks for the value of an unknown one.",
      },
      {
        id: 10,
        authors: "Mitsuhiko Nakamoto, Simon Zhai, Anikait Singh, Max Sobol Mark, Yi Ma, Chelsea Finn, Aviral Kumar, Sergey Levine",
        year: "2023",
        title: "Cal-QL: Calibrated Offline RL Pre-Training for Efficient Online Fine-Tuning",
        venue: "NeurIPS 2023",
        url: "https://arxiv.org/abs/2303.05479",
        note: "Explained why robots forget at the start of their own practice, and corrected the estimates that cause it.",
      },
      {
        id: 11,
        authors: "Philip J. Ball, Laura Smith, Ilya Kostrikov, Sergey Levine",
        year: "2023",
        title: "Efficient Online Reinforcement Learning with Offline Data (RLPD)",
        venue: "ICML 2023",
        url: "https://arxiv.org/abs/2302.02948",
        note: "Learns directly on the robot, with half old and half new data in every batch, and with critics that remain stable.",
      },
      {
        id: 12,
        authors: "Ikechukwu Uchendu, Ted Xiao, Yao Lu, Banghua Zhu, Mengyuan Yan, et al.",
        year: "2023",
        title: "Jump-Start Reinforcement Learning (JSRL)",
        venue: "ICML 2023",
        url: "https://arxiv.org/abs/2204.02372",
        note: "Let an existing controller carry the robot close to the goal, and handed over to the learner earlier and earlier.",
      },
    ],
  },
  sections: [
    {
      paragraphs: [
        "*Suppose you learn to cook only from old videos. Some show good cooks, many show average ones, and you may never taste anything yourself. You could copy the average. Or you could combine the best parts of several videos into a dish that nobody has cooked before. A robot can do both, but it must take care not to believe in steps that no video shows.*",
      ],
    },
    {
      heading: "What this chapter covers",
      paragraphs: [
        r`In practice, robot learning seldom starts from nothing. There are recordings of people who steered the robot by hand, of simple programs, and of many failed attempts. A robot can imitate them. This is **behavior cloning (BC)**. But if $70\%$ of the recordings are mediocre, the robot becomes mediocre too.`,
        r`**Offline reinforcement learning** tries to do better using the same data, without any new attempt. It has one great difficulty. The critic also judges actions that never occur in the data $\mathcal{D}$, and its guesses there may be far too high. The policy follows the highest guess, and fails [1](#ref-1), [2](#ref-2), [3](#ref-3). A second difficulty comes later, when the robot begins to practise for itself. A policy that worked well can be lost within minutes [6](#ref-6), [10](#ref-10).`,
        "We begin with the good news: pieces of different recordings can be joined into a new and better path [1](#ref-1), [9](#ref-9). Sections 2 and 3 show how wrong promises arise, and two ways to avoid them. Either the robot stays close to the data [5](#ref-5), [6](#ref-6), [7](#ref-7), or it values unknown actions cautiously, as in **CQL** [4](#ref-4).",
        "Section 4 presents **IQL**, which never asks about unknown actions at all [8](#ref-8). Then the robot begins to practise, with **Cal-QL** [10](#ref-10), **RLPD** [11](#ref-11) and **Jump-Start RL** [12](#ref-12). A short program at the end shows how little code this needs. You should know the critic and the Q-value from Chapters 1 and 3.",
      ],
    },
    {
      heading: "1. Joining pieces of different recordings",
      paragraphs: [
        r`Two people steer a robot arm. Their recordings form the data $\mathcal{D} = \{(s_i, a_i, r_i, s'_i)\}_{i=1}^N$. The first person takes a circuit board from place $A$, passes a point $M$ in the middle and puts it into the wrong box $B$, for a small reward $R(B) = +0.2$. The second person starts at $C$, passes the same point $M$ and inserts the board correctly at $D$, for the reward $R(D) = +1.0$.`,
        r`What does imitation do when it starts at $A$? In all recordings from $A$, the way went $A \to M \to B$. The training $\max_\theta \mathbb{E}_{(s,a)\sim\mathcal{D}}[\log \pi_\theta(a \mid s)]$ copies this, and the board ends in the wrong box. Choosing only the best recordings does not help either, because every recording that starts at $A$ earned just $+0.2$.`,
        "A critic can do better. It passes values backwards, step by step, from each state to the one before it. At $M$ it finds that the way to $D$ is worth more than the way to $B$, no matter who showed it. This joining of pieces is called **stitching** [1](#ref-1), [9](#ref-9). The formula is the rule from Chapter 1, restricted to recorded actions:",
      ],
      equations: [
        r`V^{(k+1)}(s) = \max_{a \in \mathcal{A}_{\mathcal{D}}(s)} \Big[ r(s, a) + \gamma \, \mathbb{E}_{s' \sim \mathcal{D}(\cdot \mid s, a)} \big[ V^{(k)}(s') \big] \Big]`,
      ],
    },
    {
      paragraphs: [
        r`$V^{(k)}(s)$ is the value of a state after $k$ rounds, $\mathcal{A}_{\mathcal{D}}(s)$ the set of actions recorded near this state, $r(s, a)$ the reward and $\gamma \in [0, 1)$ the discount. At $M$ it does not matter whether we came from $A$ or from $C$. With $\gamma = 0.95$ we get $Q(M, a_{M\to D}) = \gamma \cdot 1.0 = 0.95$ and $Q(M, a_{M\to B}) = \gamma \cdot 0.2 = 0.19$.`,
        r`One more step back, the value of $M$ rises from $0.19$ to $0.95$, and the way from $A$ to $M$ is now worth $Q(A, a_{A\to M}) = 0 + 0.95 \times 0.95 = 0.9025$. No recording goes from $A$ to $D$, and no new attempt was made. Still, the combined path is $5\times$ better than anything recorded from $A$, which is worth $0.95 \times 0.19 = 0.1805$ [1](#ref-1), [18](#ref-18).`,
      ],
      expandables: [
        {
          kind: "math",
          title: "When can pieces be joined?",
          subtitle: "The recordings must cover every step of the best path, but not the whole path at once",
          paragraphs: [
            r`Some methods learn whole recordings instead of single steps, for example the **Decision Transformer**. They are told how much reward should still follow, $\hat{R}_t = \sum_{t'=t}^T r_{t'}$, and produce a fitting sequence. But no recording from $A$ ever reached $\hat{R}_0 \approx 0.9$. If we ask for it, the model has to guess.`,
            r`A critic that looks one step ahead needs less. Every single step of the best path $\tau^*$ must occur somewhere in the data (formula below). The number $C^* = \sup_{s,a} d^{\pi^*}(s,a) / \mu(s,a) < \infty$ measures how rare these steps may be. If two groups of recordings come within a distance $\epsilon$ of each other at $M$, the network treats both states as the same, provided that unknown actions at $M$ do not disturb the estimate.`,
          ],
          equations: [
            r`d^{\pi^*}(s, a) \le C^* \, \mu_{\mathcal{D}}(s, a) \quad \forall (s, a) \implies \text{1-step stitching succeeds}`,
          ],
          list: [
            r`**Rewards only at the end:** if there is a reward $r=1$ only at $D$, then $\gamma$ must be close to $1$. Otherwise $\gamma^{T} \cdot 1.0$ becomes so small over $T$ steps that it disappears in the errors of the critic.`,
            r`**The same place must look the same:** if the light was different in the two recordings, the critic may not recognize $M_1 \approx M_2$. Varying the images during training helps.`,
          ],
        },
      ],
    },
    {
      diagram: {
        id: "rrl-9-1",
        caption:
          "Two groups of recordings cross at the point M. Imitation follows the old path to the small reward. Offline learning passes the values back from the goals and finds the new path from A over M to D. If the two groups hardly meet in M, the new path is lost again.",
      },
    },
    {
      quiz: {
        question:
          r`There are 500 recordings of the path $A \to M \to B$ (reward $0.2$) and 500 of the path $C \to M \to D$ (reward $1.0$), with $\gamma = 0.90$ and no other costs. What is $V^*(A)$, and why does imitation not reach it, even if we ask for a high reward?`,
        answer:
          r`From $M$ to $D$ it is one step, so $V^*(M) = 0.90 \times 1.0 = 0.90$, and $V^*(A) = 0.90 \times 0.90 = 0.81$. Every recording that starts at $A$ ended with the reward $0.2$. If we ask an imitating model for $0.81$ at $A$, we ask for something it has never seen [1](#ref-1), [9](#ref-9).`,
      },
    },
    {
      heading: "2. Promises where nobody has been",
      paragraphs: [
        r`If a critic can join pieces so well, why not simply train SAC or TD3 from Chapter 3 on the recordings? Try it, and for about two thousand steps everything looks fine. Then the estimates $Q_\theta(s, a)$ rise to $+10^4$, and the policy commands extreme movements.`,
        "The reason lies in actions that do not occur in the data. They are called **out-of-distribution (OOD)** [1](#ref-1), [2](#ref-2), [3](#ref-3). They enter through the target value that the critic learns from:",
      ],
      equations: [
        r`\mathcal{T}^\pi Q_\theta(s, a) = r(s, a) + \gamma \, \mathbb{E}_{s' \sim \mathcal{D},\; a' \sim \pi(\cdot \mid s')} \big[ Q_{\bar{\theta}}(s', a') \big]`,
      ],
    },
    {
      paragraphs: [
        r`The state $s$, the action $a$ and the next state $s'$ come from the recordings, made by some earlier policy $\pi_\beta$. But the next action $a'$ comes from the *new* policy $\pi$. This policy is trained to find the highest value $Q_\theta(s', a')$, and it also finds places where the critic is simply wrong. ($Q_{\bar{\theta}}$ is the slowly changing copy of the critic from Chapter 3.)`,
        r`When a robot can practise, such errors correct themselves. If a strange action $a_{\text{OOD}}$ is valued at $+8.5$ by chance, the robot tries it, receives $r = 0$, and the value of $Q(s', a_{\text{OOD}})$ falls. With recordings alone, nobody ever tries it. The wrong value remains, and it is even passed back to all earlier states through $\mathcal{T}^\pi Q_\theta$. The error feeds itself [2](#ref-2), [3](#ref-3).`,
        r`There are two main answers. One group of methods keeps the policy $\pi$ close to the recordings $\pi_\beta$. The other makes the critic cautious about unknown actions. The best known of these is **Conservative Q-Learning (CQL)** [4](#ref-4).`,
      ],
    },
    {
      heading: "3. Staying close to the data, or valuing it cautiously",
      paragraphs: [
        r`**TD3+BC** [7](#ref-7) takes the first way in the simplest form. It adds one term to TD3 that grows when the policy leaves the recorded action. **AWR** [5](#ref-5) and **AWAC** [6](#ref-6) imitate the recordings too, but not all alike. Good actions receive a larger weight, $\exp(\beta A(s, a))$, where the advantage $A$ says how much better an action was than usual. The first formula shows TD3+BC, the second AWR and AWAC:`,
      ],
      equations: [
        r`\pi_{\text{TD3+BC}} = \arg\max_{\pi} \; \mathbb{E}_{(s,a)\sim\mathcal{D}} \Big[ \lambda \, Q_\theta(s, \pi(s)) - \big(\pi(s) - a\big)^2 \Big], \qquad \lambda = \frac{\alpha}{\frac{1}{N}\sum_{(s_i,a_i)} |Q(s_i, a_i)|}`,
        r`\mathcal{L}_{\text{AWR/AWAC}}(\pi) = -\mathbb{E}_{(s,a)\sim\mathcal{D}} \Big[ \exp\!\big(\beta (Q_\theta(s,a) - V_\psi(s))\big) \log \pi(a \mid s) \Big]`,
      ],
    },
    {
      paragraphs: [
        r`In TD3+BC, $\alpha$ says how much we trust the critic compared with the recordings, and $\lambda$ adjusts for the size of the values. In AWR and AWAC, $\beta > 0$ says how strongly good actions are preferred, where $A(s, a) = Q(s, a) - V(s)$. This keeps the policy close to the data, $\text{KL}(\pi \| \pi_\beta) \le \epsilon$. Both are fast and reliable if the recordings show one clear way of doing things. If many people did it in many ways, staying close to all of them holds the robot back.`,
        "**CQL** [4](#ref-4) leaves the policy free and changes the critic. It behaves like a careful buyer: whatever has not been checked is assumed to be worth less. To the usual error of the critic (on the right) it adds a term that pushes values down in general, and up again where there are recordings:",
      ],
      equations: [
        r`\min_{Q} \; \alpha \, \mathbb{E}_{s \sim \mathcal{D}} \left[ \log \sum_{a} \exp Q(s, a) - \mathbb{E}_{a \sim \hat{\pi}_\beta(\cdot \mid s)} \big[ Q(s, a) \big] \right] + \frac{1}{2} \, \mathbb{E}_{(s,a,s')\sim\mathcal{D}} \Big[ \big( Q(s, a) - \hat{\mathcal{B}}^\pi \bar{Q}(s, a) \big)^2 \Big]`,
      ],
    },
    {
      paragraphs: [
        r`The term $\log \sum_a \exp Q(s, a)$ is a soft form of the maximum over *all* actions, and minimizing it pushes high values down. The term $-\mathbb{E}_{a \sim \hat{\pi}_\beta}[Q(s, a)]$ pulls the recorded actions up again. The number $\alpha \ge 0$ says how cautious the critic should be. With a suitable $\alpha$, the estimate for the policy is on average never higher than the true value, $Q_{\text{CQL}}(s, a) \le Q^\pi(s, a)$, and the best recorded action remains the best [4](#ref-4).`,
        r`An example: a gripper can open by $a \in [-1, 1]$. Most recordings lie in $[-0.35, 0.45]$, and the best action is there, $Q^*(s, 0.28) = 2.0$. By mistake the critic promises $+9.7$ near $a = 0.87$. With $\alpha = 0$ the robot chooses this action and fails. With $\alpha = 1.5$ the promise falls to about $-1.2$, while the values in the recorded range hardly change. The robot now chooses $a \approx 0.20$, close to the best action.`,
      ],
      expandables: [
        {
          kind: "math",
          title: "Why the estimate of CQL is cautious",
          subtitle: "A look at the correction, and how to calculate it for continuous actions",
          paragraphs: [
            r`If we follow the added term through one round of learning, the result is $\hat{Q}^{k+1}(s, a) = \hat{\mathcal{B}}^\pi \hat{Q}^k(s, a) - \alpha \big(\frac{\mu(a \mid s)}{\hat{\pi}_\beta(a \mid s)} - 1\big)$. Here $\mu(a \mid s) = \text{softmax}(Q(s, \cdot))$ prefers actions with high values. If an action hardly occurs in the data, $\hat{\pi}_\beta(a \mid s) \approx 0$, the correction is large and negative. For a sufficiently large $\alpha$, $\mathbb{E}_{a \sim \pi}[Q_{\text{CQL}}(s, a)] \le \mathbb{E}_{a \sim \pi}[Q^\pi(s, a)]$ holds.`,
            r`For continuous actions $\mathcal{A} \subset \mathbb{R}^d$ we cannot add up $\log \sum_a \exp Q(s, a)$ over all actions. Instead we take $K$ random actions $a_{\text{unif}}$ and $K$ actions $a_\pi$ of the present policy, and divide each by how likely it was to be drawn:`,
          ],
          equations: [
            r`\log \int \exp Q(s, a)\, da \approx \log \left( \frac{1}{2K} \sum_{j=1}^K \frac{\exp Q(s, a_j^{\text{unif}})}{\text{Unif}(a_j)} + \frac{1}{2K} \sum_{j=1}^K \frac{\exp Q(s, a_j^{\pi})}{\pi(a_j^\pi \mid s)} \right)`,
          ],
        },
        {
          kind: "reading",
          title: "Four works behind these ideas",
          subtitle: "How the problem was found, first solutions, and a common test",
          papers: [
            {
              authors: "Scott Fujimoto, David Meger, Doina Precup",
              year: "2019",
              title: "Off-Policy Deep Reinforcement Learning without Exploration (BCQ)",
              venue: "ICML 2019",
              url: "https://arxiv.org/abs/1812.02900",
              takeaway: "Gave the problem its name, extrapolation error, and allowed only small changes to actions similar to the recorded ones.",
            },
            {
              authors: "Aviral Kumar, Justin Fu, George Tucker, Sergey Levine",
              year: "2019",
              title: "Stabilizing Off-Policy Q-Learning via Bootstrapping Error Reduction (BEAR)",
              venue: "NeurIPS 2019",
              url: "https://arxiv.org/abs/1906.00949",
              takeaway: "Required only that actions lie in the recorded range, not that they are equally frequent, so the policy keeps more freedom.",
            },
            {
              authors: "Yifan Wu, George Tucker, Ofir Nachum",
              year: "2019",
              title: "Behavior Regularized Offline Reinforcement Learning (BRAC)",
              venue: "arXiv:1911.11361",
              url: "https://arxiv.org/abs/1911.11361",
              takeaway: "Compared several ways of staying close to the data within one common framework.",
            },
            {
              authors: "Justin Fu, Aviral Kumar, Ofir Nachum, George Tucker, Sergey Levine",
              year: "2020",
              title: "D4RL: Datasets for Deep Data-Driven Reinforcement Learning",
              venue: "arXiv:2004.07219",
              url: "https://arxiv.org/abs/2004.07219",
              takeaway: "A collection of standard data sets, with robot hands, a kitchen and mazes, on which methods can be compared.",
            },
          ],
        },
      ],
    },
    {
      diagram: {
        id: "rrl-9-2",
        caption:
          "The dashed green curve is the true value of each action. The ordinary estimate (red) promises too much on the right, where there are no data. The cautious estimate (blue) lowers this promise. Set the caution α to zero and increase it slowly: with CQL the chosen action soon jumps back to the recorded range. Staying near the data (TD3+BC) needs a stronger α here. An example with invented values.",
      },
    },
    {
      quiz: {
        question:
          r`CQL also subtracts $\mathbb{E}_{a \sim \hat{\pi}_\beta}[Q(s, a)]$. Why is it not enough to make $\log \sum_a \exp Q(s, a)$ as small as possible?`,
        answer:
          r`Because then all values would fall, also those of good recorded actions, towards $-\infty$, and the critic could no longer tell good from bad. The second term $\mathbb{E}_{a \sim \hat{\pi}_\beta}[Q(s, a)]$ holds the recorded actions up, while the unknown ones sink [4](#ref-4).`,
      },
    },
    {
      heading: "4. Never asking about the unknown: IQL",
      paragraphs: [
        r`CQL still has to ask for the value of random actions, and the right $\alpha$ is not easy to find. If it is too large, the robot becomes overcautious. If it is too small, the wrong promises return. Can we learn a good value **without ever asking about an action that was not recorded**, $a' \notin \mathcal{D}$?`,
        r`**Implicit Q-Learning (IQL)** [8](#ref-8) can. We would like to know how good a state is if one acts well there. Instead of searching for the best action, $V(s') = \max_{a'} Q(s', a')$, IQL looks only at the recorded results and listens more to the good ones than to the bad ones. A second network $V_\psi(s)$ learns this value with an unequal loss $L_2^\tau$ (first formula). The critic then learns from it (second formula):`,
      ],
      equations: [
        r`\mathcal{L}_V(\psi) = \mathbb{E}_{(s, a) \sim \mathcal{D}} \Big[ L_2^\tau \big( Q_{\bar{\theta}}(s, a) - V_\psi(s) \big) \Big], \qquad L_2^\tau(u) = \big|\tau - \mathbb{1}(u < 0)\big| \, u^2`,
        r`\mathcal{L}_Q(\theta) = \mathbb{E}_{(s, a, s') \sim \mathcal{D}} \Big[ \big( r(s, a) + \gamma V_\psi(s') - Q_\theta(s, a) \big)^2 \Big]`,
      ],
    },
    {
      paragraphs: [
        r`The difference $u = Q_{\bar{\theta}}(s, a) - V_\psi(s)$ says whether a recorded action was better or worse than the present estimate. The level $\tau \in [0.5, 1)$ decides how much each side counts. The symbol $\mathbb{1}(u < 0)$ is $1$ if the action was worse, and $0$ otherwise.`,
        r`With $\tau = 0.5$ both sides count the same, $|\tau - \mathbb{1}(u < 0)| = 0.5$, and the result is the average, $V_{0.5}(s) = \mathbb{E}_{a \sim \pi_\beta}[Q(s, a)]$. With $\tau = 0.90$, better actions have the weight $0.90$ and worse ones $0.10$, a ratio of $9:1$. The estimate moves up, towards the good recordings. As $\tau \to 1$ it approaches the best recorded action, $\max_{a \in \text{supp}(\pi_\beta)} Q(s, a)$, and **no unknown action was ever judged** [8](#ref-8).`,
        r`The policy itself is learned as in AWR [5](#ref-5), [8](#ref-8): it imitates the recordings, with larger weights for better actions, by minimizing $-\mathbb{E}_{(s,a)\sim\mathcal{D}}[\exp(\beta(Q_{\bar{\theta}}(s,a) - V_\psi(s))) \log \pi_\phi(a \mid s)]$. Since the policy never influences the critic, errors cannot feed themselves. IQL can still join pieces of recordings, and is a good starting point for further practice.`,
      ],
      expandables: [
        {
          kind: "math",
          title: "A mean that listens more to one side",
          subtitle: "How the value is calculated, and how it differs from a quantile",
          paragraphs: [
            r`A mean is the point where the deviations above and below balance. An **expectile** balances them with different weights. Setting the derivative of $\mathbb{E}_{y \sim P}[L_2^\tau(y - v)]$ with respect to $v$ to zero gives the condition for $v^* = V_\tau(s)$ in the formula below.`,
            r`It can be solved as a weighted mean, $v^* = \frac{\sum_i w_i y_i}{\sum_i w_i}$ with weights $w_i = |\tau - \mathbb{1}(y_i < v^*)|$. Since the weights depend on the result, we repeat the calculation about 5–15 times (**iteratively reweighted least squares**). A quantile such as the median only counts how many values lie above and below. The expectile also considers how far away they are, and moves smoothly from the mean ($\tau = 0.5$) to the largest value ($\tau \to 1$).`,
          ],
          equations: [
            r`\tau \, \mathbb{E}\big[(y - v^*)_+\big] = (1 - \tau) \, \mathbb{E}\big[(v^* - y)_+\big]`,
          ],
        },
      ],
    },
    {
      diagram: {
        id: "rrl-9-3",
        caption:
          "Each point is the result of a recorded action. With τ = 0.5 the learned value V (blue line) is the average. Raise τ, and the line moves towards the best results. The bars show how much each action counts when the policy is learned. The sharpness β decides how strongly the best are preferred.",
      },
    },
    {
      heading: "5. From recordings to practice, without forgetting",
      paragraphs: [
        r`A robot has learned from 500 recordings and succeeds in $65\%$ of the attempts. Now it may practise for itself, to improve on the remaining $35\%$. But within the first 5,000 steps its success **falls from $65\%$ to $15\%$**. This often happens, and is known as the **unlearning dip** [6](#ref-6), [10](#ref-10).`,
        "Why does the robot forget what it could already do? Three causes come together:",
      ],
      list: [
        r`**The estimates are too pessimistic.** CQL deliberately sets $Q_{\text{CQL}}(s, a)$ *below* the true value $V^{\mu_{\text{ref}}}(s)$. Now the robot tries new actions $a_{\text{new}}$, and even mediocre ones, with a return $R > Q_{\text{CQL}}(s, a)$, look better than the good recorded ones. The policy moves away from what worked [10](#ref-10).`,
        r`**The old recordings disappear.** If the recordings $\mathcal{D}_{\text{off}}$ are used too rarely, the first clumsy attempts dominate the training, and the critic forgets [11](#ref-11), [13](#ref-13).`,
        r`**Too much learning from little data.** On real robots every step is used for many updates, $G \in [8, 20]$ (the update-to-data ratio, UTD, of Chapter 3). An ordinary critic easily becomes unstable with this [11](#ref-11), [16](#ref-16).`,
      ],
    },
    {
      paragraphs: [
        "There are two proven remedies: **Cal-QL** [10](#ref-10), if the robot was first trained on recordings with CQL, and **RLPD** [11](#ref-11), if it practises from the start and uses the recordings as additional data.",
        r`**Cal-QL (calibrated Q-learning)** [10](#ref-10) limits the pessimism of CQL. For each recorded state we know what was really achieved from there, $V^{\mu_{\text{ref}}}(s) = \sum_{t'=t}^T \gamma^{t'-t} r_{t'}$. The values should not be pushed below this. In the formula, a simple maximum takes care of it:`,
      ],
      equations: [
        r`\mathcal{R}_{\text{Cal-QL}}(Q) = \alpha \, \mathbb{E}_{s \sim \mathcal{D}} \left[ \mathbb{E}_{a \sim \pi} \Big[ \max\!\big( Q(s, a), \, V^{\mu_{\text{ref}}}(s) \big) \Big] - \mathbb{E}_{a \sim \mathcal{D}} \big[ Q(s, a) \big] \right]`,
      ],
    },
    {
      paragraphs: [
        r`As long as $Q(s, a)$ is larger than the recorded return $V^{\mu_{\text{ref}}}(s)$, it is pushed down as in CQL. Once it reaches this level, $\max(Q(s, a), V^{\mu_{\text{ref}}}(s))$ no longer changes, and the pressure stops. When practice begins, the values have the right size. New actions look good only if they are good, and the success **continues to rise without a dip** [10](#ref-10).`,
        "**RLPD (reinforcement learning with prior data)** [11](#ref-11) is even simpler, and is the core of the systems SERL and HIL-SERL in Chapter 10. It needs little or no training on the recordings beforehand. It is SAC with three additions:",
      ],
      list: [
        r`**Half old, half new:** in every batch, $\rho_{\text{off}} = 50\%$ of the steps come from the recordings $\mathcal{D}_{\text{off}}$ and $50\%$ from the robot's own practice $\mathcal{D}_{\text{on}}$. The old skills are repeated while new ones are added [11](#ref-11).`,
        "**LayerNorm and many updates:** a normalization (`nn.LayerNorm`) after each layer of the critic keeps the numbers in the network at a moderate size. Then $G = 10$ to $20$ updates per step remain stable [11](#ref-11), [16](#ref-16).",
        r`**A group of critics:** out of $E = 10$ critics, two are chosen at random, and the lower estimate counts, $\min_{j \in \mathcal{S}_2} Q_j$. This prevents values that are too high [11](#ref-11), [16](#ref-16).`,
      ],
      expandables: [
        {
          kind: "math",
          title: "Why LayerNorm keeps the critic stable",
          subtitle: "What happens inside a network that learns fifteen times from every step",
          paragraphs: [
            r`The critic learns from its own estimates, $r + \gamma Q_{\bar{\theta}}(s', a')$. With $G = 15$ updates per step, small errors are repeated and amplified, and the numbers inside the network grow [11](#ref-11), [17](#ref-17). In the end many units no longer react at all, and the estimates become useless [16](#ref-16).`,
            r`**LayerNorm** brings the numbers of each layer back to a mean of zero and a spread of one, $\hat{h} = \frac{h - \mu_h}{\sigma_h} \odot \gamma + \beta$. The estimates can then no longer change arbitrarily fast from one action to the next, both for recorded and for new states [11](#ref-11). The formula states this property:`,
          ],
          equations: [
            r`\text{LayerNorm}(Wx + b) \implies \| \nabla_a Q_\theta(s, a) \| \text{ bounded under } G \gg 1`,
          ],
        },
      ],
    },
    {
      diagram: {
        id: "rrl-9-4",
        caption:
          "Success during learning from recordings (left) and during practice (right). With CQL the estimates are too low when practice begins, and the success drops sharply before it recovers. With Cal-QL it continues to rise. Increase the pessimism and see how the drop becomes deeper. The curves are illustrative.",
      },
    },
    {
      diagram: {
        id: "rrl-9-5",
        caption:
          "How RLPD mixes old recordings with new practice. Try only old or only new data, and compare the final success with the recommended half and half. Then switch LayerNorm off and increase the updates per step until the critics become unstable. This is a simplified model.",
      },
    },
    {
      quiz: {
        question:
          r`In RLPD, $\rho_{\text{off}}$ is the share of recordings in every batch. Why does learning stall at $\rho_{\text{off}} = 0.0$ as well as at $\rho_{\text{off}} = 1.0$, if there is a reward only at the end of the task?`,
        answer:
          r`At $\rho_{\text{off}} = 0.0$ the robot has only its own attempts. At first they almost never succeed, so there is no reward to learn from. At $\rho_{\text{off}} = 1.0$ it never learns from its own mistakes and stays at the level of the recordings [11](#ref-11).`,
      },
    },
    {
      heading: "6. A guide who leaves earlier and earlier",
      paragraphs: [
        r`Suppose there is already a controller $\pi_{\text{guide}}$ that manages $80\%$ of a task with 20 steps and fails only at the last, difficult part. There is a reward of $+1$ only if the whole task succeeds. A new learner $\pi_{\text{explore}}$ that starts from $t = 0$ has practically no chance to get through all $20$ steps by luck. The probability shrinks like $p^{20}$.`,
        "**Jump-Start RL (JSRL)** [12](#ref-12) lets both work together, like a parent who holds the bicycle and lets go a little earlier each time. In an attempt of $H$ steps, the guide controls the first $h$ steps and leads the robot close to the goal. Then the learner takes over for the remaining $H - h$ steps:",
      ],
      equations: [
        r`\pi_{\text{rollout}}(t) = \begin{cases} \pi_{\text{guide}}(s_t) & \text{if } t < h \\ \pi_{\text{explore}}(s_t) & \text{if } h \le t < H \end{cases}, \qquad h: H \xrightarrow{\text{success} \ge \tau_{\text{curr}}} 0`,
      ],
    },
    {
      paragraphs: [
        r`Here $h \in \{0, 1, \dots, H\}$ is the step at which the guide lets go. The guide can be anything that works to some extent, a classical program, a policy learned by imitation, or a large model; it does not need a critic. With $h = 16$ of $H = 20$ steps, the learner has to master only $4$ steps, so it finds the reward quickly. As soon as it succeeds often enough (threshold $\tau_{\text{curr}}$), the guide lets go earlier, $h \leftarrow h - \Delta h$. At $h = 0$ the learner does everything alone [12](#ref-12).`,
      ],
      diagram: {
        id: "rrl-9-6",
        caption:
          "A task of 20 steps. The guide (gold) leads the robot for the first h steps, then the learner (blue) takes over. Below you see how the guide leaves earlier and earlier during training. Choose h yourself: without training step by step, the chance of success falls quickly if the learner has to do everything at once.",
      },
    },
    {
      quiz: {
        question:
          "Your guide is a very large model that you cannot change, or a classical program without gradients. Why is JSRL suitable here, while CQL and IQL are not?",
        answer:
          r`JSRL only lets the guide $\pi_{\text{guide}}$ act for $h$ steps. It needs neither its gradients nor its network, and the learner $\pi_{\text{explore}}$ can be built in a completely different way. CQL and IQL would have to train the network itself. In JSRL the guide leads into good states, and $h \to 0$ makes it superfluous [12](#ref-12).`,
      },
    },
    {
      heading: "7. A small program, and the methods side by side",
      paragraphs: [
        "The program shows the main steps of three methods: the unequal loss of **IQL**, the lower limit of **Cal-QL**, and the half-and-half batches with LayerNorm of **RLPD**.",
      ],
      code: {
        language: "python",
        content: `import torch
import torch.nn as nn
import torch.nn.functional as F

# 1. RLPD-style Critic Block: LayerNorm prevents high-UTD divergence
def make_critic_mlp(in_dim: int, hidden: int = 256) -> nn.Sequential:
    return nn.Sequential(
        nn.Linear(in_dim, hidden), nn.LayerNorm(hidden), nn.SiLU(),
        nn.Linear(hidden, hidden), nn.LayerNorm(hidden), nn.SiLU(),
        nn.Linear(hidden, 1),
    )

# 2. IQL Expectile Loss L2^tau(u) + Value/Critic/Actor Update (no OOD queries!)
def iql_step(q_net, q_targ, v_net, actor, batch, tau=0.8, beta=3.0, gamma=0.99):
    s, a, r, s_next, done = batch
    with torch.no_grad():
        q_val = q_targ(s, a)
    v_pred = v_net(s)
    u = q_val - v_pred
    weight = torch.where(u < 0, 1.0 - tau, tau)
    v_loss = (weight * (u ** 2)).mean()

    with torch.no_grad():
        target_q = r + gamma * (1.0 - done) * v_net(s_next)
    q_loss = F.mse_loss(q_net(s, a), target_q)

    adv = (q_val - v_pred.detach())
    awr_w = torch.clamp(torch.exp(beta * adv), max=100.0)
    actor_loss = -(awr_w * actor.log_prob(s, a)).mean()
    return v_loss, q_loss, actor_loss

# 3. Cal-QL Calibration + RLPD 50/50 Symmetric Batching
def calql_penalty(q_pi, q_data, v_mc_ref, alpha=1.0):
    # Clamp policy Q-values above empirical Monte Carlo return V^mu_ref
    q_pi_calibrated = torch.maximum(q_pi, v_mc_ref)
    return alpha * (q_pi_calibrated.mean() - q_data.mean())

def sample_rlpd_batch(d_off, d_on, batch_size=256):
    half = batch_size // 2
    return concat_batches(d_off.sample(half), d_on.sample(batch_size - half))`,
      },
      table: {
        rows: [
          [
            "Method",
            "How it treats unknown actions",
            "Does it ask for their value?",
            "Drop when practice begins",
            "Many updates per step?",
            "Suitable for",
          ],
          [
            "**TD3+BC** [7](#ref-7)",
            "Stays close to the recorded action",
            "Yes (in the actor)",
            "Medium",
            "No (needs tuning)",
            "Clean recordings that show one way",
          ],
          [
            "**AWAC / AWR** [5](#ref-5), [6](#ref-6)",
            "Imitates, with larger weight for good actions",
            "No (in the actor)",
            "Small",
            "Partly",
            "A quick start from demonstrations",
          ],
          [
            "**CQL** [4](#ref-4)",
            "Values them cautiously",
            "Yes (random samples)",
            "Large without calibration",
            "Partly",
            "Learning from varied recordings only",
          ],
          [
            "**IQL** [8](#ref-8)",
            "Learns from recorded actions only",
            "Never",
            "Small",
            "Yes",
            "Tasks with several stages; stable preparation",
          ],
          [
            "**Cal-QL** [10](#ref-10)",
            r`Like CQL, but never below $V^{\mu_{\text{ref}}}$`,
            "Yes (with a limit)",
            "None (keeps rising)",
            "Yes",
            "Recordings first, then practice",
          ],
          [
            "**RLPD** [11](#ref-11)",
            "Half old and half new data, LayerNorm, several critics",
            "Tries them on the robot",
            "None (practises from $t=0$)",
            "Yes ($G=10$–$20$)",
            "Learning on a real robot in an hour or two (SERL, HIL-SERL)",
          ],
          [
            "**JSRL** [12](#ref-12)",
            r`A guide begins, $h \to 0$`,
            "Depends on the learner",
            "None",
            "Yes",
            "Existing controllers or large models as guides",
          ],
        ],
      },
      expandables: [
        {
          kind: "reading",
          title: "Four further works",
          subtitle: "More about mixing data, groups of critics and robots that learn from recordings",
          papers: [
            {
              authors: "Seunghyun Lee, Younggyo Seo, Kimin Lee, Pieter Abbeel, Jinwoo Shin",
              year: "2021",
              title: "Offline-to-Online Reinforcement Learning via Balanced Replay and Pessimistic Q-Ensemble",
              venue: "CoRL 2021",
              takeaway: "Chooses old recordings that fit the present policy, and combines this with cautious critics, so that the robot does not forget.",
            },
            {
              authors: "Gaon An, Seungyong Moon, Jang-Hyun Kim, Hyun Oh Song",
              year: "2021",
              title: "Uncertainty-Based Offline Reinforcement Learning with Diversified Q-Ensemble (EDAC)",
              venue: "NeurIPS 2021",
              takeaway: "Trains several critics to be as different as possible, and distrusts actions on which they disagree.",
            },
            {
              authors: "Xinyue Chen, Che Wang, Zijian Zhou, Keith Ross",
              year: "2021",
              title: "Randomized Ensembled Double Q-Learning: Learning Fast Without a Model (REDQ)",
              venue: "ICLR 2021",
              takeaway: "Uses the lower of two critics chosen at random from a group, and stays stable with 20 updates per step.",
            },
            {
              authors: "Yevgen Chebotar, Karol Hausman, Yao Lu, Ted Xiao, Dmitry Kalashnikov, et al.",
              year: "2021",
              title: "Actionable Models: Unsupervised Offline Reinforcement Learning of Robotic Skills",
              venue: "ICML 2021",
              takeaway: "Learned many skills from recordings of real robots, by treating states reached later as goals.",
            },
          ],
        },
      ],
    },
    {
      quiz: {
        question:
          "You have 400 recordings of plugging in a USB cable, and a SAC learner with large networks that makes $G = 12$ updates per robot step. Which three parts of RLPD keep the critic stable and the recordings useful?",
        answer:
          r`(1) **Batches with half old and half new data**, $\mathcal{D}_{\text{demo}}$ and $\mathcal{D}_{\text{on}}$, so that the recordings are never forgotten. (2) **LayerNorm** in every layer of the critic, which keeps the numbers moderate despite many updates. (3) **The lower of two critics** chosen from a group ($E = 10$), which prevents values that are too high [11](#ref-11), [16](#ref-16).`,
      },
    },
    {
      heading: "What to remember",
      paragraphs: [
        "A robot can learn more from recordings than they show, because a critic joins the best pieces of different recordings [1](#ref-1). The danger lies in actions nobody has tried. TD3+BC and AWR stay close to the data [5](#ref-5), [7](#ref-7), CQL values unknown actions cautiously [4](#ref-4), and IQL never asks about them [8](#ref-8). When the robot begins to practise, Cal-QL prevents sudden forgetting [10](#ref-10), RLPD mixes old and new data in equal parts [11](#ref-11), and JSRL lets an existing controller lead the way [12](#ref-12).",
        r`**Chapter 10** takes RLPD to a real robot arm. There, people help the robot while it learns, it sees for itself whether it succeeded, and after an hour or two it inserts parts correctly in almost every attempt.`,
      ],
    },
  ],
  references: [
    {
      id: 1,
      authors: "Sergey Levine, Aviral Kumar, George Tucker, Justin Fu",
      year: "2020",
      title: "Offline Reinforcement Learning: Tutorial, Review, and Perspectives on Open Problems",
      venue: "arXiv:2005.01643",
      url: "https://arxiv.org/abs/2005.01643",
      note: "Overview of learning from recordings, its difficulties and its possibilities.",
    },
    {
      id: 2,
      authors: "Scott Fujimoto, David Meger, Doina Precup",
      year: "2019",
      title: "Off-Policy Deep Reinforcement Learning without Exploration (BCQ)",
      venue: "ICML 2019",
      url: "https://arxiv.org/abs/1812.02900",
      note: "Showed why learning from fixed data fails, and allowed only actions similar to the recorded ones.",
    },
    {
      id: 3,
      authors: "Aviral Kumar, Justin Fu, George Tucker, Sergey Levine",
      year: "2019",
      title: "Stabilizing Off-Policy Q-Learning via Bootstrapping Error Reduction (BEAR)",
      venue: "NeurIPS 2019",
      url: "https://arxiv.org/abs/1906.00949",
      note: "Examined how errors build up, and kept the policy within the range of the data.",
    },
    {
      id: 4,
      authors: "Aviral Kumar, Aurick Zhou, George Tucker, Sergey Levine",
      year: "2020",
      title: "Conservative Q-Learning for Offline Reinforcement Learning (CQL)",
      venue: "NeurIPS 2020",
      url: "https://arxiv.org/abs/2006.04779",
      note: "Made the estimates cautious, so that unknown actions do not look too good.",
    },
    {
      id: 5,
      authors: "Xue Bin Peng, Aviral Kumar, Grace Zhang, Sergey Levine",
      year: "2019",
      title: "Advantage-Weighted Regression: Simple and Scalable Off-Policy Reinforcement Learning (AWR)",
      venue: "arXiv:1910.00177",
      url: "https://arxiv.org/abs/1910.00177",
      note: "Turned reinforcement learning into weighted imitation: better actions count more.",
    },
    {
      id: 6,
      authors: "Ashvin Nair, Abhishek Gupta, Murtaza Dalal, Sergey Levine",
      year: "2020",
      title: "AWAC: Accelerating Online Reinforcement Learning with Offline Datasets",
      venue: "arXiv:2006.09359",
      url: "https://arxiv.org/abs/2006.09359",
      note: "Used the same idea to go from recordings to practice without a collapse.",
    },
    {
      id: 7,
      authors: "Scott Fujimoto, Shixiang Shane Gu",
      year: "2021",
      title: "A Minimalist Approach to Offline Reinforcement Learning (TD3+BC)",
      venue: "NeurIPS 2021",
      url: "https://arxiv.org/abs/2106.06860",
      note: "Added one simple imitation term to TD3.",
    },
    {
      id: 8,
      authors: "Ilya Kostrikov, Ashvin Nair, Sergey Levine",
      year: "2022",
      title: "Offline Reinforcement Learning with Implicit Q-Learning (IQL)",
      venue: "ICLR 2022",
      url: "https://arxiv.org/abs/2110.06169",
      note: "Learned good behavior without ever asking about actions outside the data.",
    },
    {
      id: 9,
      authors: "Justin Fu, Aviral Kumar, Ofir Nachum, George Tucker, Sergey Levine",
      year: "2020",
      title: "D4RL: Datasets for Deep Data-Driven Reinforcement Learning",
      venue: "arXiv:2004.07219",
      url: "https://arxiv.org/abs/2004.07219",
      note: "A collection of data sets for comparing such methods.",
    },
    {
      id: 10,
      authors: "Mitsuhiko Nakamoto, Simon Zhai, Anikait Singh, Max Sobol Mark, Yi Ma, Chelsea Finn, Aviral Kumar, Sergey Levine",
      year: "2023",
      title: "Cal-QL: Calibrated Offline RL Pre-Training for Efficient Online Fine-Tuning",
      venue: "NeurIPS 2023",
      url: "https://arxiv.org/abs/2303.05479",
      note: "Corrected cautious estimates, so that nothing is forgotten when practice begins.",
    },
    {
      id: 11,
      authors: "Philip J. Ball, Laura Smith, Ilya Kostrikov, Sergey Levine",
      year: "2023",
      title: "Efficient Online Reinforcement Learning with Offline Data (RLPD)",
      venue: "ICML 2023",
      url: "https://arxiv.org/abs/2302.02948",
      note: "Mixed old and new data half and half, with stable critics.",
    },
    {
      id: 12,
      authors: "Ikechukwu Uchendu, Ted Xiao, Yao Lu, Banghua Zhu, Mengyuan Yan, et al.",
      year: "2023",
      title: "Jump-Start Reinforcement Learning (JSRL)",
      venue: "ICML 2023",
      url: "https://arxiv.org/abs/2204.02372",
      note: "Let an existing controller begin each attempt and handed over earlier and earlier.",
    },
    {
      id: 13,
      authors: "Seunghyun Lee, Younggyo Seo, Kimin Lee, Pieter Abbeel, Jinwoo Shin",
      year: "2021",
      title: "Offline-to-Online Reinforcement Learning via Balanced Replay and Pessimistic Q-Ensemble",
      venue: "CoRL 2021",
      note: "Chose fitting old data when practice begins, with a group of cautious critics.",
    },
    {
      id: 14,
      authors: "Yifan Wu, George Tucker, Ofir Nachum",
      year: "2019",
      title: "Behavior Regularized Offline Reinforcement Learning (BRAC)",
      venue: "arXiv:1911.11361",
      url: "https://arxiv.org/abs/1911.11361",
      note: "Compared several ways of staying close to the recorded behavior.",
    },
    {
      id: 15,
      authors: "Gaon An, Seungyong Moon, Jang-Hyun Kim, Hyun Oh Song",
      year: "2021",
      title: "Uncertainty-Based Offline Reinforcement Learning with Diversified Q-Ensemble (EDAC)",
      venue: "NeurIPS 2021",
      note: "Trained critics to differ, so that their disagreement shows uncertainty.",
    },
    {
      id: 16,
      authors: "Xinyue Chen, Che Wang, Zijian Zhou, Keith Ross",
      year: "2021",
      title: "Randomized Ensembled Double Q-Learning: Learning Fast Without a Model (REDQ)",
      venue: "ICLR 2021",
      url: "https://arxiv.org/abs/2101.05982",
      note: "Made 20 updates per step possible with a group of critics.",
    },
    {
      id: 17,
      authors: "Georg Ostrovski, Pablo Samuel Castro, Will Dabney",
      year: "2021",
      title: "The Difficulty of Passive Learning in Deep Reinforcement Learning",
      venue: "NeurIPS 2021",
      note: "Showed that watching another learner's experience is not enough to learn well.",
    },
    {
      id: 18,
      authors: "Yevgen Chebotar, Karol Hausman, Yao Lu, Ted Xiao, Dmitry Kalashnikov, et al.",
      year: "2021",
      title: "Actionable Models: Unsupervised Offline Reinforcement Learning of Robotic Skills",
      venue: "ICML 2021",
      note: "Learned robot skills from large recordings by using later states as goals.",
    },
  ],
};
