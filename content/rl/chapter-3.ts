import type { Chapter } from "@/lib/types";

const r = String.raw;

export const rrlChapter3: Chapter = {
  slug: "chapter-3-off-policy-ddpg-td3-sac",
  number: "3",
  title: "Learning from Old Experience",
  summary:
    "On a real robot every trial costs time. This chapter explains methods that store and reuse past experience (DDPG, TD3 and SAC), the errors that creep in when a robot judges its own actions, and when reuse beats large simulations.",
  published: "Dec 7, 2026",
  updated: "Dec 22, 2026",
  futureRef: r`When a paper claims to need ten times fewer trials on a real robot, three questions from this chapter help. How does it avoid overestimating its own actions (for example with $\min Q_j$)? How does it keep the network able to learn when each step is used many times [11](#ref-11), [12](#ref-12), [14](#ref-14)? And is the computing time $G \cdot t_{\text{grad}}$ still worth it compared with 8,192 parallel simulations [17](#ref-17), [18](#ref-18)?`,
  introLiterature: {
    summary:
      "Seven works on learning continuous motions from stored experience, from the first methods to versions that train a real arm in under an hour.",
    papers: [
      {
        id: 1,
        authors: "Joshua Achiam (OpenAI)",
        year: "2018",
        title: "Spinning Up in Deep Reinforcement Learning",
        venue: "OpenAI Technical Resource",
        url: "https://spinningup.openai.com/en/latest/spinningup/rl_intro.html",
        note: "Free course with explanations, short summaries and simple PyTorch programs for DDPG, TD3 and SAC.",
      },
      {
        id: 2,
        authors: "David Silver, Guy Lever, Nicolas Heess, Thomas Degris, Daan Wierstra, Martin Riedmiller",
        year: "2014",
        title: "Deterministic Policy Gradient Algorithms",
        venue: "ICML 2014",
        note: r`Proved the deterministic policy gradient theorem: $\nabla_\theta J(\mu_\theta)$ needs an average over states only, and follows the slope $\nabla_a Q(s, a)$.`,
      },
      {
        id: 3,
        authors: "Timothy P. Lillicrap, Jonathan J. Hunt, Alexander Pritzel, Nicolas Heess, et al.",
        year: "2016",
        title: "Continuous control with deep reinforcement learning (DDPG)",
        venue: "ICLR 2016",
        note: "Combined the deterministic policy gradient with a replay buffer and slowly moving target networks, and solved many simulated physics tasks.",
      },
      {
        id: 4,
        authors: "Scott Fujimoto, Herke van Hoof, David Meger",
        year: "2018",
        title: "Addressing Function Approximation Error in Actor-Critic Methods (TD3)",
        venue: "ICML 2018",
        note: "Identified the overestimation of Q-values in DDPG and reduced it with two critics, smoothed targets and less frequent actor updates.",
      },
      {
        id: 5,
        authors: "Tuomas Haarnoja, Aurick Zhou, Pieter Abbeel, Sergey Levine",
        year: "2018",
        title: "Soft Actor-Critic: Off-Policy Maximum Entropy Deep Reinforcement Learning with a Stochastic Actor",
        venue: "ICML 2018",
        note: r`Introduced continuous control with an entropy bonus, using reparameterized, $\tanh$-squashed Gaussian policies.`,
      },
      {
        id: 11,
        authors: "Xinyue Chen, Che Wang, Zijian Zhou, Keith Ross",
        year: "2021",
        title: "Randomized Ensembled Double Q-Learning: Learning Fast Without a Model (REDQ)",
        venue: "ICLR 2021",
        note: "Showed that 20 updates per step, with targets from a random subset of $N = 10$ critics, need as few trials as model-based methods.",
      },
      {
        id: 12,
        authors: "Takuya Hiraoka, Takahisa Imagawa, Taisei Hashimoto, Takashi Onishi, Yoshimasa Tsuruoka",
        year: "2022",
        title: "Dropout Q-Functions for Doubly Efficient Reinforcement Learning (DroQ)",
        venue: "ICLR 2022",
        note: "Replaced the 10 critics of REDQ by just 2, stabilized with dropout and layer normalization, which is fast enough for real robots.",
      },
    ],
  },
  sections: [
    {
      paragraphs: [
        "*A cook who throws away the notes after each dish must learn every lesson again. A cook who keeps a notebook can go back to last month's failed sauce and learn from it once more. The methods of Chapter 2 throw away their data after each update. The methods of this chapter keep a notebook. That makes them suitable for real robots, where every trial takes time and wears out the machine, but old notes and wishful thinking bring new problems.*",
      ],
    },
    {
      heading: "What this chapter covers",
      paragraphs: [
        r`PPO from Chapter 2 works well in large simulations, where another million steps cost almost nothing. A real arm with seven joints, controlled at $20\text{ Hz}$ [17](#ref-17), is different. Twenty minutes of practice give only $24{,}000$ steps, and they cost operator time, wear and the work of resetting the scene. Using such data once and throwing them away is far too wasteful.`,
        "This chapter is about **off-policy actor-critic methods**, which can learn from data collected by an earlier version of the policy. The basic family is **DDPG** [3](#ref-3), **TD3** [4](#ref-4) and **SAC** [5](#ref-5), [6](#ref-6), as presented in the course *Spinning Up* [1](#ref-1). Newer members, **REDQ** [11](#ref-11), **DroQ** [12](#ref-12) and **CrossQ** [14](#ref-14), use each step even more often.",
        r`All of them store steps $(s, a, r, s', d)$ in a memory $\mathcal{D}$, the **replay buffer**. They then alternate between two tasks: teaching a critic $Q_\phi(s, a)$ how good each action is, and moving an actor, $\mu_\theta(s)$ or $\pi_\theta(\cdot|s)$, towards actions that the critic likes.`,
        "We begin with the error that the critic learns from, and with the reason why DDPG tends to overrate its actions [1](#ref-1), [2](#ref-2), [3](#ref-3). Then follow the three remedies of TD3 [4](#ref-4), and SAC with its bonus for randomness and a compact program [1](#ref-1), [5](#ref-5), [6](#ref-6).",
        r`After that we ask what happens with 20 updates per step ($\text{UTD}=20$), when networks can lose their ability to learn [11](#ref-11), [12](#ref-12), [14](#ref-14), [15](#ref-15). We look at the memory itself [7](#ref-7), [8](#ref-8), and finally compare one real arm with 8,192 simulated ones [17](#ref-17), [18](#ref-18).`,
      ],
    },
    {
      heading: "1. A critic for continuous actions, and why it exaggerates",
      paragraphs: [
        r`**Q-learning** learns a value $Q_\phi(s, a)$ for each action and then takes the best one. With a few buttons, as in an Atari game, one can simply compare all $|A|$ values to find $\max_{a'} Q_\phi(s', a')$. An arm's action $a \in [-1, 1]^7$ has seven continuous numbers, and searching through all combinations at every step is not possible [1](#ref-1), [3](#ref-3). **DDPG** (deep deterministic policy gradient) [3](#ref-3) trains a second network instead, the actor $\mu_\theta(s)$, whose only task is to propose the action with the highest value, approximately $\arg\max_a Q_\phi(s, a)$.`,
        r`Let $\mathcal{D}$ be the replay buffer of steps $(s, a, r, s', d)$, where $d \in \{0, 1\}$ marks a real end of the task [1](#ref-1). The critic learns from the **mean-squared Bellman error** (MSBE), the first line below. It compares the present value $Q_\phi(s, a)$ with a target $y$: the reward plus the discounted value of the next state. The second line keeps a slow copy of each network for computing this target:`,
      ],
      equations: [
        r`L(\phi, \mathcal{D}) = \mathbb{E}_{(s,a,r,s',d)\sim \mathcal{D}} \left[ \Big( Q_\phi(s, a) - y(r, s', d) \Big)^2 \right], \qquad y(r, s', d) = r + \gamma (1 - d)\, Q_{\phi_{\text{targ}}}\!\big(s', \mu_{\theta_{\text{targ}}}(s')\big)`,
        r`\phi_{\text{targ}} \leftarrow \rho\,\phi_{\text{targ}} + (1 - \rho)\,\phi, \qquad \theta_{\text{targ}} \leftarrow \rho\,\theta_{\text{targ}} + (1 - \rho)\,\theta \qquad (\rho \approx 0.995)`,
      ],
    },
    {
      paragraphs: [
        r`The slow copies $\phi_{\text{targ}}$ and $\theta_{\text{targ}}$ are called **target networks**, and the way they follow is **Polyak averaging** [1](#ref-1), [3](#ref-3). Here $\rho \approx 0.995$ is the share of the old copy that is kept. Some papers write $\tau = 1 - \rho = 0.005$ for the share taken from the new network. Why a slow copy? Otherwise every increase of $Q_\phi(s, a)$ would raise its own target $y(r, s', d)$ in the next update, like a dog chasing its tail.`,
        r`The actor $\mu_\theta(s)$ is improved by asking the critic in which direction the action should change. This is the **deterministic policy gradient theorem** [2](#ref-2). In the formula, the slope of the value with respect to the action, $\nabla_a Q_\phi$, is passed on to the numbers $\theta$ of the actor:`,
      ],
      equations: [
        r`\nabla_\theta J(\mu_\theta) = \mathbb{E}_{s \sim \mathcal{D}} \Big[ \nabla_\theta Q_\phi\big(s, \mu_\theta(s)\big) \Big] = \mathbb{E}_{s \sim \mathcal{D}} \Big[ \nabla_a Q_\phi(s, a)\big|_{a=\mu_\theta(s)} \, \nabla_\theta \mu_\theta(s) \Big]`,
      ],
    },
    {
      paragraphs: [
        r`In practice something goes wrong [1](#ref-1), [4](#ref-4). The critic $Q_\phi(s, a)$ is only an estimate of the true $Q^*(s, a)$. Where there are few data, it has random bumps. Taking the maximum of noisy estimates favours the bumps that happen to be too high. This is the **maximization bias**: $\mathbb{E}[\max_a \hat{Q}(s, a)] \ge \max_a \mathbb{E}[\hat{Q}(s, a)]$.`,
        r`The actor $\mu_\theta$ makes it worse, because it *looks for* such errors. Its choice enters the next target, $Q_{\phi_{\text{targ}}}(s', \mu_{\theta_{\text{targ}}}(s'))$, and the error feeds itself over thousands of updates. In bad cases the predicted values grow to $+10^4$, and the real robot runs into a joint limit [4](#ref-4).`,
      ],
      expandables: [
        {
          kind: "math",
          title: "The deterministic gradient and the maximization bias",
          subtitle: "Why no average over actions is needed, and why the best of several noisy estimates is too optimistic",
          paragraphs: [
            r`Silver et al. [2](#ref-2) looked at a random policy $\pi_{\mu,\sigma}$ whose spread shrinks to zero. Its policy gradient $\mathbb{E}_{s,a}[\nabla_\theta \log \pi_\theta(a|s) Q^\pi(s,a)]$ then approaches the deterministic one, $\mathbb{E}_s[\nabla_\theta \mu_\theta(s) \nabla_a Q^\mu(s,a)|_{a=\mu_\theta(s)}]$. Only an average over the visited states $\rho^\mu(s)$ remains. With many joints this needs far fewer samples.`,
            r`Now suppose the critic makes random errors, $\hat{Q}(s, a) = Q^*(s, a) + \epsilon(s, a)$, with average zero: $\mathbb{E}[\epsilon(s, a)] = 0$. It is then correct on average for every fixed action. But the learned policy $\mu_\theta(s) \approx \arg\max_a \hat{Q}(s, a)$ picks actions whose error happens to be positive, so $\mathbb{E}[\hat{Q}(s, \mu_\theta(s))] > Q^*(s, \mu^*(s))$. Auctions have the same effect, called the winner's curse: the winner is often the bidder who overestimated the most [4](#ref-4). The formula states it for any noise with average zero:`,
          ],
          equations: [
            r`\mathbb{E}\!\left[\max_{a} \big(Q^*(s,a) + \epsilon(s,a)\big)\right] \ge \max_{a} \mathbb{E}\!\big[Q^*(s,a) + \epsilon(s,a)\big] = \max_{a} Q^*(s,a)`,
          ],
        },
      ],
    },
    {
      heading: "2. Three remedies: TD3",
      paragraphs: [
        "In 2018, Fujimoto, van Hoof and Meger introduced **TD3** (twin delayed DDPG) [4](#ref-4). They first measured the overestimation carefully and then reduced it with three small changes [1](#ref-1), [4](#ref-4):",
      ],
      list: [
        r`**Two critics, and trust the lower one.** Train two independent critics $Q_{\phi_1}, Q_{\phi_2}$, each with its slow copy $Q_{\phi_{\text{targ},1}}, Q_{\phi_{\text{targ},2}}$. Both learn from the *smaller* of the two estimates: $y = r + \gamma (1 - d) \min_{i=1,2} Q_{\phi_{\text{targ},i}}(s', \tilde{a}')$. This is slightly too pessimistic, which balances the optimism of the maximum. An error in one critic alone can no longer spoil the target [4](#ref-4).`,
        r`**Smooth the target.** Do not ask for the value of exactly one action $\mu_{\theta_{\text{targ}}}(s')$, but of an action nearby: $\tilde{a}' = \text{clip}\big(\mu_{\theta_{\text{targ}}}(s') + \text{clip}(\epsilon, -c, c),\, a_{\text{Low}},\, a_{\text{High}}\big)$ with random $\epsilon \sim \mathcal{N}(0, \sigma_{\text{smooth}})$ (typically $\sigma_{\text{smooth}} = 0.2, c = 0.5$). Narrow peaks in $Q_\phi$ are averaged away, so the actor cannot profit from them [1](#ref-1), [4](#ref-4).`,
        r`**Update the actor less often.** Change the actor $\theta$ and the slow copies $\phi_{\text{targ}}, \theta_{\text{targ}}$ only once for every $d_{\text{pol}} = 2$ updates of the critics. The critics then have time to become accurate before the actor follows them, which makes its gradient less noisy [4](#ref-4).`,
      ],
    },
    {
      diagram: {
        id: "rrl-3-1",
        caption:
          "The left plot shows the value of every possible action of one joint. The narrow peak on the right is partly an error of the critic, and a drop follows directly behind it. Switch the three remedies off one by one: the estimated value then moves further above the true return.",
      },
    },
    {
      quiz: {
        question:
          r`TD3 adds limited noise $\text{clip}(\epsilon, -c, c)$ to the *target* action $\tilde{a}'$ when the critic learns. Why is the noise used while the robot explores not enough?`,
        answer:
          r`Noise during exploration brings more varied actions into the replay buffer. Noise in the target averages the critic's estimate over a neighbourhood of $\mu_{\theta_{\text{targ}}}(s')$. Without it, the actor can still settle on a sharp, isolated error of $Q_{\phi}$ [1](#ref-1), [4](#ref-4).`,
      },
    },
    {
      heading: "3. SAC: a bonus for staying flexible",
      paragraphs: [
        "TD3 makes the critic more reliable, but its policy is still deterministic, and the noise for exploration must be tuned by hand [1](#ref-1), [4](#ref-4). A robot often has several good options: reach *over* an obstacle or *around* it, grasp a mug by the handle or by the rim. A deterministic policy may settle on one of them too early.",
        r`**SAC** (soft actor-critic) [5](#ref-5), [6](#ref-6) therefore rewards the robot for two things: for succeeding at the task, and for keeping its behaviour as random as it can afford. This is **maximum-entropy reinforcement learning**. In the formula below, the second term is the bonus; the **entropy** $\mathcal{H}$ measures how random the choice of action is:`,
      ],
      equations: [
        r`J(\pi) = \sum_{t=0}^{\infty} \mathbb{E}_{(s_t, a_t) \sim \rho_\pi} \Big[ r(s_t, a_t) + \alpha\,\mathcal{H}\big(\pi(\cdot \mid s_t)\big) \Big], \qquad \mathcal{H}\big(\pi(\cdot \mid s)\big) = \mathbb{E}_{a \sim \pi(\cdot \mid s)} \big[-\log \pi(a \mid s)\big]`,
      ],
    },
    {
      paragraphs: [
        r`The number $\alpha > 0$ is the **temperature**. A high temperature favours exploration, a low one favours the reward. The target for the critics combines the two-critic rule of TD3 with the bonus $-\alpha \log \pi_\theta(\tilde{a}'|s')$ [1](#ref-1), [5](#ref-5).`,
        r`The next action $\tilde{a}' \sim \pi_\theta(\cdot|s')$ is freshly drawn from the **current** policy. SAC needs no slow copy $\theta_{\text{targ}}$ of the actor, only slow copies of the critics, $\phi_{\text{targ}, 1}, \phi_{\text{targ}, 2}$. The formula reads: reward, plus the discounted lower estimate of the future, plus the bonus for randomness:`,
      ],
      equations: [
        r`y(r, s', d) = r + \gamma(1 - d)\left( \min_{j=1,2} Q_{\phi_{\text{targ},j}}(s', \tilde{a}') - \alpha \log \pi_\theta(\tilde{a}' \mid s') \right), \qquad \tilde{a}' \sim \pi_\theta(\cdot \mid s')`,
      ],
    },
    {
      paragraphs: [
        r`How can we compute a slope through a random choice? The actor should increase $\mathbb{E}_{s\sim\mathcal{D}, a\sim\pi_\theta}[Q_\phi(s, a) - \alpha \log \pi_\theta(a|s)]$. SAC uses the **reparameterization trick** [1](#ref-1), [5](#ref-5): it takes the randomness out of the network. We first draw plain noise $\xi \sim \mathcal{N}(0, I)$, then compute $u_\theta(s, \xi) = \mu_\theta(s) + \sigma_\theta(s) \odot \xi$. For fixed noise, this is an ordinary function that can be differentiated.`,
        r`Finally, the S-shaped function $\tanh$ squeezes the result into the motor limits, $a \in (-1, 1)^D$. The first line below is this action, and the second is its log-probability:`,
      ],
      equations: [
        r`\tilde{a}_\theta(s, \xi) = \tanh\!\big(\mu_\theta(s) + \sigma_\theta(s) \odot \xi\big), \qquad \xi \sim \mathcal{N}(0, I)`,
        r`\log \pi_\theta(a \mid s) = \log \mathcal{N}\big(u \mid \mu_\theta(s), \sigma_\theta(s)^2\big) - \sum_{d=1}^{D} \log\!\big(1 - \tanh^2(u_d)\big)`,
      ],
    },
    {
      paragraphs: [
        r`The last term, $-\sum_{d=1}^D \log(1 - \tanh^2(u_d))$, corrects for the squeezing [1](#ref-1), [5](#ref-5) and must not be left out. The function $\tanh$ presses all very large values $|u_d| \to \infty$ into a thin layer near $\pm 1$. The probability density there is multiplied by $|\det(\partial a / \partial u)|^{-1} = \prod_d (1 - a_d^2)^{-1}$. Without the correction, nothing discourages the actor from moving $\mu_\theta(s) \to \pm\infty$. The commands then pile up at the motor limits, where the slope $\partial \tanh(u)/\partial u \to 0$ vanishes and learning stops.`,
        r`A fixed temperature $\alpha$ is hard to choose, because the right value depends on the size of the rewards [6](#ref-6). Haarnoja et al. [6](#ref-6) let the program find it. They ask for a minimum of randomness, $\mathbb{E}[-\log \pi_t(a_t|s_t)] \ge \bar{\mathcal{H}}$, usually with the rule of thumb $\bar{\mathcal{H}} = -\dim(\mathcal{A})$ (minus the number of motor commands). If the policy is less random than this, minimizing the loss below raises $\alpha$; if it is more random, $\alpha$ falls:`,
      ],
      equations: [
        r`J(\alpha) = \mathbb{E}_{a_t \sim \pi_t} \big[ -\alpha \log \pi_t(a_t \mid s_t) - \alpha \bar{\mathcal{H}} \big]`,
      ],
    },
    {
      diagram: {
        id: "rrl-3-2",
        caption:
          "Random values u on the horizontal axis are squeezed by the S-curve into limited commands a. On the right you see the density of these commands: with a mean near a limit, much of it piles up at the edge. Compare the two slopes below: with the correction, the mean is pulled back towards the middle, and without it hardly at all. The reward used here is a simple example.",
      },
    },
    {
      diagram: {
        id: "rrl-3-3",
        caption:
          "A robot can pass a wall by an upper or a lower route. With the automatic temperature, its entropy settles at the chosen target and both routes stay in use. With a low temperature, all attempts take the same route. The curves are a simplified model of training.",
      },
    },
    {
      expandables: [
        {
          kind: "math",
          title: "A stable way to compute the correction",
          subtitle: "Why programs replace log(1 − tanh²(u)) by an equivalent formula",
          paragraphs: [
            "Computers store numbers with limited precision. With 32-bit numbers, $\\log(1 - \\tanh^2(u))$ becomes $\\log(0) = -\\infty$ as soon as $|u| > 9$, and the training stops with invalid numbers (`NaN`). *Spinning Up* [1](#ref-1) and Haarnoja et al. [6](#ref-6) use an exact rewriting with the function $\\text{softplus}(x) = \\log(1 + e^x)$. The first line below rewrites the expression with exponentials, and the second takes the logarithm:",
          ],
          equations: [
            r`1 - \tanh^2(u) = \operatorname{sech}^2(u) = \frac{4}{(e^u + e^{-u})^2} = \frac{4 e^{-2u}}{(1 + e^{-2u})^2}`,
            r`\log\!\big(1 - \tanh^2(u)\big) = 2\big(\log 2 - u - \operatorname{softplus}(-2u)\big)`,
          ],
          list: [
            "**No invalid numbers, even at $|u|=50$:** `F.softplus(-2 * u)` in PyTorch is computed in a protected way, so the result stays finite and smooth for all 32-bit numbers.",
            r`**Other motor limits:** if the joints need $[a_{\text{low}}, a_{\text{high}}]$ instead of $[-1, 1]$, multiply $a$ by $\text{scale} = (a_{\text{high}} - a_{\text{low}})/2$ and subtract $\sum_d \log(\text{scale}_d)$ from $\log \pi$.`,
          ],
        },
        {
          kind: "reading",
          title: "Where to look up the details",
          subtitle: "How DDPG, TD3, SAC, REDQ, DroQ and CrossQ differ",
          papers: [
            {
              authors: "Joshua Achiam (OpenAI)",
              year: "2018",
              title: "Spinning Up: DDPG, TD3, and SAC Quick Facts",
              venue: "OpenAI Spinning Up",
              url: "https://spinningup.openai.com/en/latest/spinningup/rl_intro.html",
              takeaway: "Short side-by-side summaries of target networks, exploration, use of the replay buffer and default settings.",
            },
            {
              authors: "Tuomas Haarnoja, Aurick Zhou, Kristian Hartikainen, George Tucker, Sehoon Ha, et al.",
              year: "2018",
              title: "Soft Actor-Critic Algorithms and Applications",
              venue: "arXiv:1812.05905",
              takeaway: "Introduced the automatic temperature α, and taught a real four-legged robot to walk from scratch.",
            },
          ],
        },
      ],
    },
    {
      heading: "The methods side by side",
      table: {
        rows: [
          [
            "Method",
            "Policy",
            "Critics and slow copies",
            "What keeps it stable or exploring",
            "Updates per step (UTD)",
          ],
          [
            "DDPG [3](#ref-3)",
            r`Deterministic $\mu_\theta(s)$`,
            "1 critic with slow copies",
            r`Noise on the action, $\mathcal{N}(0,\sigma)$`,
            "1",
          ],
          [
            "TD3 [4](#ref-4)",
            r`Deterministic $\mu_\theta(s)$`,
            "2 critics, copies updated less often ($d=2$)",
            r`Smoothed target, $\text{clip}(\epsilon,-c,c)$`,
            "1",
          ],
          [
            "SAC [5](#ref-5), [6](#ref-6)",
            r`Random, $\tanh$-Gaussian`,
            r`2 critics with slow copies (no $\theta_{\text{targ}}$)`,
            r`Entropy bonus $\alpha\mathcal{H}(\pi)$ with automatic $\alpha$`,
            "1",
          ],
          [
            "REDQ [11](#ref-11)",
            r`Random, $\tanh$-Gaussian`,
            "$N=10$ critics, minimum over $M=2$ random ones",
            "Averaging over many critics",
            "20",
          ],
          [
            "DroQ [12](#ref-12)",
            r`Random, $\tanh$-Gaussian`,
            "2 critics with dropout and layer normalization",
            "Normalization keeps the values bounded",
            "20",
          ],
          [
            "CrossQ [14](#ref-14)",
            r`Random, $\tanh$-Gaussian`,
            r`2 critics, **no slow copies** ($\rho=0$)`,
            "Joint normalization of $(s, s')$",
            "1",
          ],
        ],
      },
    },
    {
      paragraphs: [
        r`The program below is one update of **SAC** in PyTorch. It contains the stable $\tanh$ correction, the two critics, the automatic temperature $\alpha$ and the slow copies. Replacing the random policy by a deterministic one with smoothed targets would give TD3 [1](#ref-1), [4](#ref-4), [6](#ref-6):`,
      ],
      code: {
        language: "python",
        content: `import math
import torch
import torch.nn.functional as F

def sac_update(batch, actor, q1, q2, q1_targ, q2_targ, log_alpha,
               opt_actor, opt_q, opt_alpha, gamma=0.99, rho=0.995, target_entropy=-7.0):
    s, a, r, s2, d = batch
    alpha = log_alpha.exp().detach()

    # 1. Reparameterized sample + numerically stable tanh-squashed log-prob
    def sample_action_and_logp(obs):
        mu, log_std = actor(obs)
        log_std = log_std.clamp(-20, 2)
        std = log_std.exp()
        u = mu + std * torch.randn_like(mu)
        act = torch.tanh(u)
        logp_gauss = -0.5 * (((u - mu) / std) ** 2 + 2 * log_std + math.log(2 * math.pi))
        # Spinning Up identity: log(1 - tanh^2(u)) = 2*(log(2) - u - softplus(-2*u))
        logp_jac = 2.0 * (math.log(2.0) - u - F.softplus(-2.0 * u))
        return act, (logp_gauss - logp_jac).sum(dim=-1, keepdim=True)

    # 2. Soft Bellman target with Clipped Double-Q (no target actor in SAC)
    with torch.no_grad():
        a2, logp2 = sample_action_and_logp(s2)
        q_targ_min = torch.min(q1_targ(s2, a2), q2_targ(s2, a2))
        backup = r + gamma * (1.0 - d) * (q_targ_min - alpha * logp2)

    loss_q = F.mse_loss(q1(s, a), backup) + F.mse_loss(q2(s, a), backup)
    opt_q.zero_grad(); loss_q.backward(); opt_q.step()

    # 3. Pathwise actor update + dual temperature alpha update
    a_pi, logp_pi = sample_action_and_logp(s)
    q_pi = torch.min(q1(s, a_pi), q2(s, a_pi))
    loss_actor = (alpha * logp_pi - q_pi).mean()
    opt_actor.zero_grad(); loss_actor.backward(); opt_actor.step()

    loss_alpha = -(log_alpha.exp() * (logp_pi + target_entropy).detach()).mean()
    opt_alpha.zero_grad(); loss_alpha.backward(); opt_alpha.step()

    # 4. Polyak target update (rho = 0.995 => tau = 0.005)
    with torch.no_grad():
        for p, p_t in list(zip(q1.parameters(), q1_targ.parameters())) + \
                    list(zip(q2.parameters(), q2_targ.parameters())):
            p_t.mul_(rho).add_(p, alpha=1.0 - rho)`,
      },
    },
    {
      quiz: {
        question:
          "In SAC, `log_alpha` is updated with `(logp_pi + target_entropy).detach()`. Why? And what happens on an arm with 7 joints if `target_entropy` is set to $+5.0$ instead of $-\\dim(\\mathcal{A})$?",
        answer:
          "`detach()` makes sure that this loss changes only $\\alpha$ and not the policy numbers $\\theta$. With $\\bar{\\mathcal{H}} = +5.0$ we ask for more randomness than actions limited to $[-1, 1]^7$ can have. The program raises the temperature without end, $\\alpha \\to \\infty$. The robot then ignores the task and moves completely at random [6](#ref-6).",
      },
    },
    {
      quiz: {
        question:
          r`An arm with 7 joints scales its commands to $[-2.5, 2.5]\text{ rad/s}$. How does the log-probability change?`,
        answer:
          r`For $a = c \cdot \tanh(u)$ with $c = 2.5$, each joint contributes a factor $1/c$ to the density. So subtract $D \log(2.5) \approx 6.41$ from $\log \pi_\theta(a|s)$, or shift the target $\bar{\mathcal{H}}$ by the same constant, so that the entropy keeps its meaning [1](#ref-1), [6](#ref-6).`,
      },
    },
    {
      heading: "4. Using every step twenty times",
      paragraphs: [
        r`Plain SAC makes one network update for each robot step. This is an **update-to-data ratio (UTD)** of $G = 1$ [1](#ref-1), [5](#ref-5). A real robot delivers 20 steps per second. If one update takes $3\text{ ms}$, the graphics card is busy for only $60\text{ ms}$ of each second and waits $94\%$ of the time. With $\text{UTD}=20$, twenty times more learning is drawn from each real step, and training on the robot can take less than an hour [11](#ref-11), [12](#ref-12), [17](#ref-17).`,
        r`But plain SAC does not tolerate this. Two problems appear. First, the critic **overfits**: it learns the few early steps by heart, and its values can diverge [11](#ref-11). Second, the network suffers **plasticity loss**: it loses the ability to learn new things. Its units (ReLUs, which output zero for negative input) fall silent, and a growing share of them become **dormant neurons** that output almost zero for every state [13](#ref-13), [15](#ref-15), [16](#ref-16). Several remedies are known:`,
      ],
      list: [
        r`**REDQ, many critics [11](#ref-11).** Trains $N=10$ critics at $\text{UTD}=20$ and computes each target from the smallest value in a random subset $\mathcal{M}$ of size $M=2$: $y = r + \gamma(\min_{i\in\mathcal{M}} Q_{\phi_{\text{targ}, i}}(s', \tilde{a}') - \alpha \log \pi)$. The targets are less noisy, but $10$ critics make every update $5\times$ slower.`,
        r`**DroQ, two well-behaved critics [12](#ref-12).** Hiraoka et al. showed that 10 networks are not necessary. $M=2$ critics are enough if each layer is followed by **layer normalization** (which rescales its outputs) and light **dropout** (which randomly switches off units, $p \approx 0.01$). This needs as few trials as REDQ at $\text{UTD}=20$ and needs far less computing. Systems for real manipulation such as SERL [17](#ref-17) work in a similar way: many updates per step and critics with layer normalization.`,
        r`**CrossQ, no slow copies [14](#ref-14).** Bhatt et al. removed the target networks altogether ($\rho = 0$). This used to fail, because the present pairs $(s, a) \sim \mathcal{D}$ and the next pairs $(s', \tilde{a}') \sim \mathcal{D} \times \pi_\theta$ have slightly different statistics. CrossQ sends both together, $[(s,a);\, (s',\tilde{a}')]$, through **batch renormalization** layers, so that both are scaled in the same way. It reaches the efficiency of DroQ with only one update per step, $\text{UTD}=1$.`,
        r`**Periodic resets [13](#ref-13), [15](#ref-15), [16](#ref-16).** Even with normalization, critics with many updates show a **primacy bias** [13](#ref-13): they cling to the first few hundred noisy attempts and later miss the fine details. Starting the last layers of the critic afresh from time to time, or shrinking the weights (shrink-and-perturb, SR-SAC), makes silent units active again.`,
      ],
    },
    {
      diagram: {
        id: "rrl-3-4",
        caption:
          "The squares are units inside the critic, and red ones have fallen silent. Compare plain SAC, DroQ and CrossQ with 1, 5 or 20 updates per robot step. With 20 updates, plain SAC loses many units and its score stops growing. The reset button brings them back. The curves are a simplified model.",
      },
    },
    {
      expandables: [
        {
          kind: "math",
          title: "Why normalization keeps the values bounded",
          subtitle: "What happens when a critic learns from its own estimates many times",
          paragraphs: [
            r`Write a critic without normalization as $Q_\phi(s, a) = w^\top h_L(s, a)$, where $h_L$ is the output of the last hidden layer. Many updates with the critic's own estimates push the weights $\|W_\ell\|$ again and again in the direction of the first errors. A ReLU unit passes scaling on unchanged, $\operatorname{ReLU}(c z) = c\,\operatorname{ReLU}(z)$. Growth therefore multiplies from layer to layer, and unfamiliar actions $Q(s', \tilde{a}')$ can get arbitrarily large values.`,
            r`**Layer normalization** shifts and rescales the inputs of each layer to mean zero and variance one. This bounds the size of the output, $\|h_\ell(s, a)\|_2 = \sqrt{d}$, whatever the input [12](#ref-12), [16](#ref-16); the formula below states the bound. **CrossQ** normalizes over the present and the next batch together, $\mathcal{B}_{\text{curr}} \cup \mathcal{B}_{\text{next}}$. The statistics $\hat{\mu}, \hat{\sigma}$ then describe exactly the mixture of stored actions and current actions $\tilde{a}'$ [14](#ref-14).`,
          ],
          equations: [
            r`\operatorname{LayerNorm}(z) = \gamma_{\text{LN}} \odot \frac{z - \bar{z}}{\sqrt{\operatorname{Var}(z) + \epsilon}} + \beta_{\text{LN}} \implies \|h_\ell\|_2 \le C`,
          ],
        },
      ],
    },
    {
      quiz: {
        question:
          r`Why does CrossQ send $(s, a)$ and $(s', \tilde{a}')$ through the normalization layers together, and not one after the other?`,
        answer:
          r`In two separate passes, $(s, a)$ would be scaled with the statistics of stored actions and $(s', \tilde{a}')$ with those of the current policy, or with frozen averages. The two sides of the comparison would then be measured on different scales. Without target networks, this makes the values diverge [14](#ref-14).`,
      },
    },
    {
      heading: "5. Keeping the memory in good order",
      paragraphs: [
        r`The replay buffer $\mathcal{D}$ is usually a ring: when it is full, the newest step replaces the oldest [1](#ref-1), [7](#ref-7). Its size matters. A small buffer ($10\text{k}$ steps) forgets early lessons, for example about safety. In a very large one ($2\text{M}$ steps), half the samples may come from a clumsy early policy that no longer exists. This **staleness** can also make learning diverge [8](#ref-8).`,
        "Three settings are important in robotics:",
      ],
      list: [
        r`**How slowly the copy follows ($\rho$).** With $\rho = 0.999$ the targets are very steady, but news travels slowly through a long task. With $\rho = 0.85$ news travels fast, but the values may start to oscillate unless normalization keeps the critic stable [1](#ref-1), [14](#ref-14).`,
        r`**Which steps are replayed: prioritized experience replay (PER) [7](#ref-7).** Steps that surprised the critic are chosen more often, with probability $P(i) = p_i^{\alpha_{\text{per}}} / \sum_k p_k^{\alpha_{\text{per}}}$, where $p_i = |\delta_i| + \epsilon$ is the size of the error. To compensate for this selection, each sample gets a weight $w_i = (N \cdot P(i))^{-\beta}$, with $\beta$ rising to $1$ during training. In tasks where rewards are rare, the robot then studies the few successful grasps more than the empty movements through the air.`,
        r`**How many real rewards are used: $n$-step returns [8](#ref-8), [10](#ref-10).** The target can add up several real rewards before it relies on the critic: $G_t^{(n)} = \sum_{k=0}^{n-1} \gamma^k r_{t+k} + \gamma^n Q_{\text{targ}}(s_{t+n}, \tilde{a}_{t+n})$. This is less noisy, and rewards travel back $n\times$ faster. The price is an **off-policy bias**: the stored actions came from an older policy, $\pi_{\text{old}} \ne \pi_\theta$. Values of $n \in \{3, 5\}$ or a correction called truncated importance sampling limit the problem.`,
      ],
    },
    {
      diagram: {
        id: "rrl-3-5",
        caption:
          "The ring is the memory: green steps are fresh, red ones the oldest. Choose samples by chance or by surprise. Below, a larger ρ makes the slow copy lag further behind the critic. On the right, a longer look-ahead n reduces the noise but increases the bias from old actions, so a medium value is best.",
      },
    },
    {
      expandables: [
        {
          kind: "reading",
          title: "Learning directly on real robots",
          subtitle: "Two works on training an arm in under half an hour, and on forgetting early mistakes",
          papers: [
            {
              authors: "Jianlan Luo, Zheyuan Hu, Charles Xu, You Liang Tan, Jacob Berg, Archit Sharma, Stefan Schaal, Chelsea Finn, Abhishek Gupta, Sergey Levine",
              year: "2024",
              title: "SERL: A Software Suite for Sample-Efficient Robotic Reinforcement Learning",
              venue: "ICRA 2024 / arXiv:2401.16013",
              takeaway: "Combined many updates per step, half demonstrations and half new data, and a compliant controller. Learned to insert a circuit board in under 30 minutes.",
            },
            {
              authors: "Evgenii Nikishin, Max Schwarzer, Pierluca D'Oro, Pierre-Luc Bacon, Aaron Courville",
              year: "2022",
              title: "The Primacy Bias in Deep Reinforcement Learning",
              venue: "ICML 2022",
              takeaway: "Showed that resetting parts of actor and critic from time to time cures the overfitting to early data.",
            },
          ],
        },
      ],
    },
    {
      heading: "6. One real arm or 8,192 simulated ones?",
      paragraphs: [
        r`DroQ and CrossQ need far fewer steps than PPO; in the example below, about 50 times fewer. Why, then, are walking humanoids still trained with PPO in simulators such as Isaac Lab [18](#ref-18)? The answer is simple **arithmetic with time**. Three quantities matter: the number of steps $N_{\text{steps}}(\text{algo})$ needed for $85\%$ success, the time per step when $N_{\text{env}}$ robots run in parallel, $t_{\text{env}} / N_{\text{env}}$, and the time $t_{\text{grad}}$ of one network update. The total time is the number of steps multiplied by the cost of each step, including its updates:`,
      ],
      equations: [
        r`T_{\text{wall}}(\text{algo}) = N_{\text{steps}}(\text{algo}) \cdot \left( \frac{t_{\text{env}}}{N_{\text{env}}} + \text{UTD} \cdot t_{\text{grad}} \right)`,
      ],
    },
    {
      paragraphs: [
        r`Take first a **single real arm** [17](#ref-17), [18](#ref-18) with $N_{\text{env}}=1$ and $t_{\text{env}} = 50\text{ ms}$ at $20\text{ Hz}$. The robot itself is the slow part. PPO with $2.4\text{M}$ steps needs $2{,}400{,}000 \times 0.05\text{ s} = 33.3\text{ hours}$ without a break. DroQ ($\text{UTD}=20$, $48\text{k}$ steps, $t_{\text{grad}}=3\text{ ms}$) is done after $48{,}000 \times (0.05 + 0.06)\text{ s} \approx 88\text{ minutes}$. SERL also uses human demonstrations and a finished image network, and learned three real tasks in $25$ to $50$ minutes each [17](#ref-17).`,
        r`Now take **$8{,}192$ simulations on a GPU**, where a step costs only $t_{\text{env}}/N_{\text{env}} \approx 0.004\text{ ms}$ [18](#ref-18). DroQ spends $\text{UTD} \cdot t_{\text{grad}} = 20 \times 1.8\text{ ms} = 36\text{ ms}$ on updates for every step, $9{,}000\times$ longer than the step itself, and needs $29\text{ minutes}$. PPO profits from the many robots: with 24 steps from each, one batch holds $196{,}608$ steps. If PPO makes $320$ updates per batch, that is only $0.0016$ updates per step. Its $2.4\text{M}$ steps then take about $2{,}400{,}000 \times (0.004 + 0.003)\text{ ms} \approx 17\text{ seconds}$. Real walking tasks need many more steps, but the order stays the same. This comparison tells us which method to choose before we write any code.`,
      ],
    },
    {
      diagram: {
        id: "rrl-3-6",
        caption:
          "Time to reach 85% success for four methods, computed with the formula above. On one real arm, PPO is by far the slowest and CrossQ the fastest. With 8,192 simulations, the order turns around and PPO wins, because its few updates are shared by many steps. The numbers of steps are example values.",
      },
    },
    {
      expandables: [
        {
          kind: "reading",
          title: "Combining both: simulation first, then the real robot",
          subtitle: "Why many robot projects use an on-policy and an off-policy method one after the other",
          paragraphs: [
            "Current manipulation projects [17](#ref-17), [18](#ref-18) often treat PPO and SAC or DroQ as two stages. First, PPO trains a general policy in simulation, on thousands of varied objects, within minutes. This policy, or a set of its successful attempts on the real robot, then fills the replay buffer. Finally, DroQ or RLPD continues on the real arm and adapts to what the simulator did not contain, such as contact friction and stiff cables.",
          ],
        },
      ],
    },
    {
      quiz: {
        question:
          r`A GPU simulator delivers $500{,}000$ steps per second ($t_{\text{env}}/N_{\text{env}} = 0.002\text{ ms}$), and one network update takes $t_{\text{grad}} = 2\text{ ms}$. How long do DroQ ($48\text{k}$ steps, $\text{UTD}=20$) and PPO ($2.4\text{M}$ steps, $\text{UTD}=0.15$) take?`,
        answer:
          r`DroQ needs $48{,}000 \times (0.002 + 40)\text{ ms} \approx 1{,}920\text{ s}$, or $32\text{ min}$, and 99.99% of it are network updates. PPO needs $2{,}400{,}000 \times (0.002 + 0.30)\text{ ms} \approx 725\text{ s}$, or $12\text{ min}$. With thousands of robots, each batch holds many more steps. PPO then needs fewer updates per step and becomes even faster.`,
      },
    },
    {
      heading: "What to remember",
      paragraphs: [
        "Off-policy methods keep their experience and use it again [1](#ref-1). DDPG introduced the deterministic policy gradient with slow target networks [2](#ref-2), [3](#ref-3). TD3 reduced its overestimation with two critics, smoothed targets and a slower actor [4](#ref-4). SAC added a bonus for randomness, commands squeezed into the motor limits, and an automatic temperature [5](#ref-5), [6](#ref-6). Normalization and resets made 20 updates per step possible, so that robots can learn directly in the real world [11](#ref-11), [12](#ref-12), [14](#ref-14), [15](#ref-15), [17](#ref-17).",
        "All these methods share a weakness: they optimize exactly the reward $r(s, a, s')$ they are given. If the reward contains a mistake, a fast learner will find and exploit it sooner. **Chapter 4** is about rewards: how to design them so that they cannot easily be tricked, and how to learn when success is rare.",
      ],
    },
  ],
  references: [
    {
      id: 1,
      authors: "Joshua Achiam (OpenAI)",
      year: "2018",
      title: "Spinning Up in Deep Reinforcement Learning",
      venue: "OpenAI Technical Documentation",
      url: "https://spinningup.openai.com/en/latest/spinningup/rl_intro.html",
      note: "Guide with explanations and programs for DDPG, TD3 and SAC.",
    },
    {
      id: 2,
      authors: "David Silver, Guy Lever, Nicolas Heess, Thomas Degris, Daan Wierstra, Martin Riedmiller",
      year: "2014",
      title: "Deterministic Policy Gradient Algorithms",
      venue: "ICML 2014",
      note: "Derived the policy gradient for policies that always choose the same action in the same state.",
    },
    {
      id: 3,
      authors: "Timothy P. Lillicrap, Jonathan J. Hunt, Alexander Pritzel, Nicolas Heess, Tom Erez, Yuval Tassa, David Silver, Daan Wierstra",
      year: "2016",
      title: "Continuous control with deep reinforcement learning",
      venue: "ICLR 2016",
      note: "Introduced DDPG, with a memory of past experience and slowly following target networks.",
    },
    {
      id: 4,
      authors: "Scott Fujimoto, Herke van Hoof, David Meger",
      year: "2018",
      title: "Addressing Function Approximation Error in Actor-Critic Methods (TD3)",
      venue: "ICML 2018",
      note: "Introduced TD3: the lower of two critics, smoothed target actions, and less frequent updates of the policy.",
    },
    {
      id: 5,
      authors: "Tuomas Haarnoja, Aurick Zhou, Pieter Abbeel, Sergey Levine",
      year: "2018",
      title: "Soft Actor-Critic: Off-Policy Maximum Entropy Deep Reinforcement Learning with a Stochastic Actor",
      venue: "ICML 2018",
      note: "Introduced SAC, which rewards the policy for remaining varied, with actions squashed into a fixed range.",
    },
    {
      id: 6,
      authors: "Tuomas Haarnoja, Aurick Zhou, Kristian Hartikainen, George Tucker, Sehoon Ha, Jie Tan, Vikash Kumar, Henry Zhu, Abhishek Gupta, Pieter Abbeel, Sergey Levine",
      year: "2018",
      title: "Soft Actor-Critic Algorithms and Applications",
      venue: "arXiv:1812.05905",
      note: "Let SAC adjust its temperature by itself, and tested it on real robots.",
    },
    {
      id: 7,
      authors: "Tom Schaul, John Quan, Ioannis Antonoglou, David Silver",
      year: "2016",
      title: "Prioritized Experience Replay",
      venue: "ICLR 2016",
      note: "Chose the experiences with the largest errors more often, and corrected the resulting bias with weights.",
    },
    {
      id: 8,
      authors: "Matteo Hessel, Joseph Modayil, Hado van Hasselt, Tom Schaul, Georg Ostrovski, Will Dabney, Dan Horgan, Bilal Piot, Mohammad Azar, David Silver",
      year: "2018",
      title: "Rainbow: Combining Improvements in Deep Reinforcement Learning",
      venue: "AAAI 2018",
      note: "Examined which improvements of Q-learning work well together.",
    },
    {
      id: 9,
      authors: "Hado van Hasselt, Arthur Guez, David Silver",
      year: "2016",
      title: "Deep Reinforcement Learning with Double Q-Learning",
      venue: "AAAI 2016",
      note: "Showed that Q-learning estimates values too high, and separated the choice of an action from its evaluation.",
    },
    {
      id: 10,
      authors: "Dan Horgan, John Quan, David Budden, Gabriel Barth-Maron, Matteo Hessel, Hado van Hasselt, David Silver",
      year: "2018",
      title: "Distributed Prioritized Experience Replay (Ape-X)",
      venue: "ICLR 2018",
      note: "Let many robots collect experience at the same time for one common learner.",
    },
    {
      id: 11,
      authors: "Xinyue Chen, Che Wang, Zijian Zhou, Keith Ross",
      year: "2021",
      title: "Randomized Ensembled Double Q-Learning: Learning Fast Without a Model (REDQ)",
      venue: "ICLR 2021",
      note: "Matched the efficiency of model-based methods with 20 updates per step, using random subsets of 10 critics.",
    },
    {
      id: 12,
      authors: "Takuya Hiraoka, Takahisa Imagawa, Taisei Hashimoto, Takashi Onishi, Yoshimasa Tsuruoka",
      year: "2022",
      title: "Dropout Q-Functions for Doubly Efficient Reinforcement Learning (DroQ)",
      venue: "ICLR 2022",
      note: "Reached the efficiency of REDQ with two critics that use LayerNorm and dropout, and with much less computing.",
    },
    {
      id: 13,
      authors: "Evgenii Nikishin, Max Schwarzer, Pierluca D'Oro, Pierre-Luc Bacon, Aaron Courville",
      year: "2022",
      title: "The Primacy Bias in Deep Reinforcement Learning",
      venue: "ICML 2022",
      note: "Showed that networks cling to their first experiences when they are updated often, and that occasional resets help.",
    },
    {
      id: 14,
      authors: "Aditya Bhatt, Daniel Palenicek, Boris Belousov, Max Argus, Artemij Amiranashvili, Thomas Brox, Jan Peters",
      year: "2024",
      title: "CrossQ: Batch Normalization in Deep Reinforcement Learning for Greater Sample Efficiency and Simplicity",
      venue: "ICLR 2024",
      note: "Left out the target networks by normalizing present and next states together.",
    },
    {
      id: 15,
      authors: "Ghada Sokar, Rishabh Agarwal, Pablo Samuel Castro, Utku Evci",
      year: "2023",
      title: "The Dormant Neuron Phenomenon in Deep Reinforcement Learning",
      venue: "ICML 2023",
      note: "Measured how many neurons fall silent when experience is reused often, and proposed to restart them.",
    },
    {
      id: 16,
      authors: "Clare Lyle, Zeyu Zheng, Evgenii Nikishin, Bernardo Avila Pires, Razvan Pascanu, Will Dabney",
      year: "2023",
      title: "Understanding Plasticity Loss in Neural Networks",
      venue: "ICML 2023",
      note: "Studied why networks lose the ability to learn new things, and showed that LayerNorm helps.",
    },
    {
      id: 17,
      authors: "Jianlan Luo, Zheyuan Hu, Charles Xu, You Liang Tan, Jacob Berg, Archit Sharma, Stefan Schaal, Chelsea Finn, Abhishek Gupta, Sergey Levine",
      year: "2024",
      title: "SERL: A Software Suite for Sample-Efficient Robotic Reinforcement Learning",
      venue: "ICRA 2024",
      note: "Trained a real robot arm on three tasks in 25 to 50 minutes each, with demonstrations and new practice mixed half and half.",
    },
    {
      id: 18,
      authors: "Viktor Makoviychuk, Lukasz Wawrzyniak, Yunrong Guo, Michelle Lu, Kier Storey, Miles Macklin, David Hoeller, Nikita Rudin, Arthur Allshire, Ankur Handa, Gavriel State",
      year: "2021",
      title: "Isaac Gym: High Performance GPU-Based Physics Simulation For Robot Learning",
      venue: "NeurIPS Datasets and Benchmarks 2021",
      note: "A simulator on the graphics processor that produces hundreds of thousands of steps per second.",
    },
  ],
};
