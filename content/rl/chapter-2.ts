import type { Chapter } from "@/lib/types";

const r = String.raw;

export const rrlChapter2: Chapter = {
  slug: "chapter-2-policy-optimization-vpg-trpo-ppo",
  number: "2",
  title: "Improving a Policy Step by Step",
  summary:
    "How a robot can get better using only its own trials and their scores, without a formula for the physics: the policy gradient, ways to make it less noisy, how large a step may be, and training with thousands of simulated robots.",
  published: "Dec 6, 2026",
  updated: "Dec 22, 2026",
  futureRef:
    "Three figures in this chapter are worth another look when a training run becomes unstable or stops improving: how PPO stops pushing, how the learning rate adapts to the size of the last update, and why a critic may see more than the robot [8](#ref-8), [9](#ref-9), [12](#ref-12), [13](#ref-13). Two questions stand behind most progress with these methods. How do we make the learning signal less noisy without distorting it? And how do we keep each update small enough to be safe?",
  introLiterature: {
    summary:
      "Seven works that lead from the first policy-gradient method to walking robots trained in 4,096 parallel simulations.",
    papers: [
      {
        id: 2,
        authors: "Joshua Achiam (OpenAI)",
        year: "2018",
        title: "Spinning Up in Deep RL — Part 3: Intro to Policy Optimization & PPO/TRPO",
        venue: "OpenAI Educational Resource",
        url: "https://spinningup.openai.com/en/latest/spinningup/rl_intro.html",
        note: "Free course with a clear derivation of the policy gradient, the lemma behind baselines and reward-to-go, and the formulation of PPO used in this chapter.",
      },
      {
        id: 3,
        authors: "Ronald J. Williams",
        year: "1992",
        title: "Simple Statistical Gradient-Following Algorithms for Connectionist Reinforcement Learning",
        venue: "Machine Learning",
        note: "Introduced REINFORCE and the log-derivative trick, which estimates a gradient without knowing how the environment works.",
      },
      {
        id: 4,
        authors: "John Schulman, Philipp Moritz, Sergey Levine, Michael Jordan, Pieter Abbeel",
        year: "2016",
        title: "High-Dimensional Continuous Control Using Generalized Advantage Estimation",
        venue: "ICLR 2016",
        url: "https://arxiv.org/abs/1506.02438",
        note: "Introduced GAE(γ, λ), a way to trade a small systematic error against much less noise, and tested it on simulated walking.",
      },
      {
        id: 7,
        authors: "John Schulman, Sergey Levine, Philipp Moritz, Michael I. Jordan, Pieter Abbeel",
        year: "2015",
        title: "Trust Region Policy Optimization",
        venue: "ICML 2015",
        url: "https://arxiv.org/abs/1502.05477",
        note: "Limits how much a policy may change in one update, measured by the KL divergence, and computes the step with the Fisher information matrix and conjugate gradients.",
      },
      {
        id: 8,
        authors: "John Schulman, Filip Wolski, Prafulla Dhariwal, Alec Radford, Oleg Klimov",
        year: "2017",
        title: "Proximal Policy Optimization Algorithms",
        venue: "arXiv:1707.06347",
        url: "https://arxiv.org/abs/1707.06347",
        note: "Replaced the costly step computation of TRPO by a simple clipped objective, and became the standard method for learning in robot simulation.",
      },
      {
        id: 12,
        authors: "Nikita Rudin, David Hoeller, Philipp Reist, Marco Hutter",
        year: "2022",
        title: "Learning to Walk in Minutes Using Massively Parallel Deep Reinforcement Learning",
        venue: "CoRL 2021 / arXiv:2109.11978",
        url: "https://arxiv.org/abs/2109.11978",
        note: "Trained PPO with 4,096 parallel simulated robots, only 24 steps per update, a learning rate that adapts to the KL divergence, and critics that know the terrain.",
      },
      {
        id: 13,
        authors: "Lerrel Pinto, Marcin Andrychowicz, Peter Welinder, Wojciech Zaremba, Pieter Abbeel",
        year: "2018",
        title: "Asymmetric Actor Critic for Image-Based Robot Learning",
        venue: "RSS 2018",
        url: "https://arxiv.org/abs/1710.06542",
        note: "Showed that information available only in the simulator may be given to the critic V_φ(s_priv): it reduces the noise and leaves the actor π_θ(a | o) unbiased.",
      },
    ],
  },
  sections: [
    {
      paragraphs: [
        "*Think of learning to throw a ball into a basket with your eyes closed, while a friend calls out a score after each throw. You cannot compute how the ball flies, but you can repeat a little more of what scored well and a little less of what did not. Policy gradients do the same with a neural network. The difficulty is that scores are noisy, and that one step that is too large can undo everything learned so far.*",
      ],
    },
    {
      heading: "What this chapter covers",
      paragraphs: [
        r`In Chapter 1 we saw that contact, $\phi(q)\lambda_n = 0$, makes exact slopes through a simulator useless, while a policy with some randomness, $\pi_\theta(a \mid s)$, smooths the problem. Now we build the method that trains such policies [1](#ref-1), [2](#ref-2). We start from the expected return $J(\pi_\theta) = \mathbb{E}_{\tau \sim \pi_\theta}[R(\tau)]$, the average score of an attempt, and derive the **vanilla policy gradient** (VPG), also called REINFORCE [3](#ref-3). In the derivation, the unknown physics $P(s_{t+1} \mid s_t, a_t)$ cancels out.`,
        r`In its simplest form this gradient is very noisy, especially for long attempts. We reduce the noise in three stages, following [2](#ref-2). A short result, the **expected grad-log-prob (EGLP) lemma**, tells us what may be left out or subtracted. It lets us replace the full return $R(\tau)$ by the reward-to-go $\hat{R}_t$, and subtract a **baseline** $V_\phi(s_t)$, the score we expected anyway. A last method, **generalized advantage estimation** or GAE($\gamma, \lambda$) [4](#ref-4), mixes short and long looks into the future.`,
        r`Then we ask how large a step may be. The same change of the numbers $(\mu, \log\sigma)$ can be harmless or ruinous. **TRPO** (trust region policy optimization) limits the change of behaviour with the Fisher information matrix [5](#ref-5), [6](#ref-6), [7](#ref-7). **PPO** (proximal policy optimization) reaches a similar protection with simpler means [8](#ref-8), [9](#ref-9), [10](#ref-10). Finally we see how PPO is used with up to **8,192 simulated robots** at once [11](#ref-11), [12](#ref-12), and with **critics that see more than the robot** [13](#ref-13), [14](#ref-14).`,
      ],
    },
    {
      heading: "1. A gradient without knowing the physics",
      paragraphs: [
        r`We want to adjust the numbers $\theta$ of the policy $\pi_\theta$ so that the expected return $J(\pi_\theta) = \int P(\tau \mid \theta)\, R(\tau)\, d\tau$ grows. The integral means: go through all possible trajectories $\tau$ and weight each score by its probability [1](#ref-1), [2](#ref-2). To climb, we need the gradient $\nabla_\theta J(\pi_\theta)$. But we know neither the world's response $P(s_{t+1} \mid s_t, a_t)$ nor the distribution of starting states $\rho_0(s_0)$, and hard impacts could not be differentiated even if we did.`,
        r`The way out is Williams's **log-derivative trick** [3](#ref-3): $\nabla_\theta P(\tau \mid \theta) = P(\tau \mid \theta)\, \nabla_\theta \log P(\tau \mid \theta)$. It turns the gradient of an average into an average again, which can be estimated by trying. In Chapter 1 the probability of a trajectory was a product, $P(\tau \mid \theta) = \rho_0(s_0) \prod_{t=0}^{T-1} P(s_{t+1} \mid s_t, a_t)\, \pi_\theta(a_t \mid s_t)$. The logarithm turns the product into a sum, and the terms of the world, $\log \rho_0(s_0)$ and $\log P(s_{t+1} \mid s_t, a_t)$, do not contain $\theta$. Their gradients are zero [2](#ref-2). The first line below shows this cancellation, and the second is the resulting **policy gradient**:`,
      ],
      equations: [
        r`\nabla_\theta \log P(\tau \mid \theta) = \underbrace{\nabla_\theta \log \rho_0(s_0)}_{=\,0} + \sum_{t=0}^{T-1}\Big(\underbrace{\nabla_\theta \log P(s_{t+1} \mid s_t, a_t)}_{=\,0} + \nabla_\theta \log \pi_\theta(a_t \mid s_t)\Big)`,
        r`\nabla_\theta J(\pi_\theta) = \mathbb{E}_{\tau \sim \pi_\theta}\!\left[\sum_{t=0}^{T-1} \nabla_\theta \log \pi_\theta(a_t \mid s_t)\, R(\tau)\right]`,
      ],
    },
    {
      paragraphs: [
        r`In words: for each action taken, $\nabla_\theta \log \pi_\theta(a_t \mid s_t)$ is the direction that makes this action more likely, called the **score function**. We move in this direction in proportion to the return $R(\tau)$ of the attempt. Actions from good attempts become more likely than actions from poor ones. The average $\mathbb{E}_{\tau \sim \pi_\theta}[\cdot]$ is estimated from a finite batch of attempts, $\mathcal{D} = \{\tau_i\}_{i=1}^N$ [1](#ref-1), [2](#ref-2).`,
        r`Notice what we did not need. We never computed how the next state depends on the action, $\partial s_{t+1} / \partial a_t$, and never solved a contact problem. A simulator such as MuJoCo or Isaac Gym [11](#ref-11), or a real arm, can be treated as a closed box that returns $(s_t, a_t, r_t)$. The sample average $\hat{g} = \frac{1}{|\mathcal{D}|} \sum_{\tau \in \mathcal{D}} \sum_{t=0}^{T-1} \nabla_\theta \log\pi_\theta(a_t \mid s_t)\, R(\tau)$ is an **unbiased estimate** of the true policy gradient: it is noisy, but correct on average [1](#ref-1), [3](#ref-3).`,
      ],
      expandables: [
        {
          kind: "math",
          title: "The log-derivative trick, step by step",
          subtitle: "Why only the policy's own terms remain when we differentiate P(τ | θ)",
          paragraphs: [
            r`We assume that differentiation and integration may be exchanged. In $\nabla_\theta \int P(\tau \mid \theta) R(\tau) d\tau$, multiply and divide by $P(\tau \mid \theta)$ wherever $P(\tau \mid \theta) > 0$. The score $R(\tau)$ depends on the trajectory that occurred and not directly on $\theta$, so $\nabla_\theta R(\tau) = 0$ inside the integral [2](#ref-2), [3](#ref-3). The fraction in the middle of the formula is exactly the derivative of a logarithm, which gives the average on the right:`,
          ],
          equations: [
            r`\nabla_\theta J(\pi_\theta) = \int \nabla_\theta P(\tau \mid \theta)\, R(\tau)\, d\tau = \int P(\tau \mid \theta) \frac{\nabla_\theta P(\tau \mid \theta)}{P(\tau \mid \theta)} R(\tau)\, d\tau = \mathbb{E}_{\tau \sim \pi_\theta}\!\big[\nabla_\theta \log P(\tau \mid \theta)\, R(\tau)\big]`,
          ],
        },
      ],
    },
    {
      quiz: {
        question:
          r`The policy gradient is estimated by $\hat{g} = \mathbb{E}[\sum_t \nabla_\theta \log\pi_\theta(a_t\mid s_t)\, R(\tau)]$. Suppose you double the load carried by a simulated arm and leave the policy program unchanged. Does the formula now need the derivative with respect to the mass, $\partial s_{t+1}/\partial m$? Why, or why not?`,
        answer:
          r`No. The mass appears only in the world's response $P(s_{t+1} \mid s_t, a_t)$, and its logarithm disappears under $\nabla_\theta$ [2](#ref-2), [3](#ref-3). The heavier load changes $\hat{g}$ only through the states $s_t$ and rewards $R(\tau)$ that the simulator returns.`,
      },
    },
    {
      heading: "2. Making the signal less noisy",
      paragraphs: [
        r`The simple gradient is correct on average, but on robots it is hardly usable, because its noise grows quickly with the length $T$ of an attempt [2](#ref-2), [4](#ref-4). A good action early on may be followed by bad luck later, and is then blamed for it. The improvements used in VPG, TRPO and PPO rest on one small result, the **expected grad-log-prob (EGLP) lemma** [2](#ref-2). It concerns the score function of any probability distribution $P_\theta(x)$, in particular of a policy $\pi_\theta(a \mid s)$. Averaged over samples from the same distribution, the score function is **exactly zero**. The reason is that probabilities always add up to 1, and the gradient of a constant is zero:`,
      ],
      equations: [
        r`\mathbb{E}_{a \sim \pi_\theta(\cdot \mid s)}\big[\nabla_\theta \log \pi_\theta(a \mid s)\big] = \int \pi_\theta(a \mid s)\,\frac{\nabla_\theta \pi_\theta(a \mid s)}{\pi_\theta(a \mid s)}\,da = \nabla_\theta \int \pi_\theta(a \mid s)\,da = \nabla_\theta (1) = 0`,
      ],
    },
    {
      paragraphs: [
        r`Why is this useful? Take any quantity $f(s_t)$ that is already fixed before the action is drawn, such as past rewards $r_{t'}$ with $t' < t$. Multiplied by $\nabla_\theta \log \pi_\theta(a_t \mid s_t)$, it contributes **nothing on average**, only noise. We may remove such terms, or add helpful ones. This gives two improvements [2](#ref-2).`,
        r`First, **do not credit an action with the past**. Split the return into past and future, $R(\tau) = \sum_{t'=0}^{t-1} r_{t'} + \hat{R}_t$. The past rewards were fixed before $a_t$ was drawn, so by the lemma $\mathbb{E}[\nabla_\theta \log \pi_\theta(a_t \mid s_t) \sum_{t'<t} r_{t'}] = 0$. We drop them and keep only the **reward-to-go** $\hat{R}_t$. The average gradient stays the same, with less noise.`,
        r`Second, **compare with what was expected**. We may subtract any **baseline** $b(s_t)$ that depends only on the state, ideally the value estimate $V_\phi(s_t)$ of a second network, the critic. It adds no error on average, $\mathbb{E}[\nabla_\theta \log \pi_\theta(a_t \mid s_t)\, V_\phi(s_t)] = 0$. Now only actions that did *better than expected* are strengthened [1](#ref-1), [2](#ref-2).`,
        r`A third improvement is **generalized advantage estimation (GAE)** by Schulman et al. (2016) [4](#ref-4). It starts from the surprise in a single step, the temporal-difference (TD) residual $\delta_t^V = r_t + \gamma V_\phi(s_{t+1}) - V_\phi(s_t)$: the reward plus the new estimate, minus the old estimate. GAE adds up the surprises of all later steps, with weights that fade at a rate set by $\lambda \in [0, 1]$. The first line below is the gradient with a baseline, and the second is GAE:`,
      ],
      equations: [
        r`\nabla_\theta J(\pi_\theta) = \mathbb{E}_{\tau \sim \pi_\theta}\!\left[\sum_{t=0}^{T-1} \nabla_\theta \log \pi_\theta(a_t \mid s_t)\, \Big(\hat{R}_t - V_\phi(s_t)\Big)\right]`,
        r`\hat{A}_t^{\text{GAE}(\gamma,\lambda)} = \sum_{l=0}^{T-1-t} (\gamma \lambda)^l \, \delta_{t+l}^V, \qquad \delta_t^V = r_t + \gamma V_\phi(s_{t+1}) - V_\phi(s_t)`,
      ],
      expandables: [
        {
          kind: "math",
          title: "Proof: baselines add no bias, and the two extremes of GAE",
          subtitle: "Why λ = 0 looks one step ahead with little noise, and λ = 1 gives back the full, unbiased return",
          paragraphs: [
            r`Consider everything that happened up to the action, $\tau_{0:t} = (s_0, a_0, \dots, s_t)$, as given. Then a baseline $b(s_t)$ and the past rewards $\sum_{t'<t} r_{t'}$ are constants. They can be moved outside the average over $a_t \sim \pi_\theta(\cdot \mid s_t)$, and this average is zero by the lemma.`,
            r`Now look at the two extremes of $\text{GAE}(\gamma, \lambda)$ [4](#ref-4). For $\lambda = 0$ only the term $l=0$ remains: $\hat{A}_t^{\text{GAE}(\gamma, 0)} = \delta_t^V = r_t + \gamma V_\phi(s_{t+1}) - V_\phi(s_t)$. It has the least noise, but is biased if the critic is not exact ($V_\phi \neq V^\pi$). For $\lambda = 1$, the estimates $V_\phi(s_{t+l+1})$ of neighbouring steps cancel in pairs, and only the full return minus the baseline remains, as the formula shows:`,
          ],
          equations: [
            r`\sum_{l=0}^{\infty} \gamma^l \big(r_{t+l} + \gamma V_\phi(s_{t+l+1}) - V_\phi(s_{t+l})\big) = \left(\sum_{l=0}^{\infty} \gamma^l r_{t+l}\right) - V_\phi(s_t) = \hat{R}_t - V_\phi(s_t)`,
          ],
        },
      ],
    },
    {
      diagram: {
        id: "rrl-2-1",
        caption:
          "Each thin line is one estimate of the best direction, in a simplified model of a reaching task. Switch from the whole return to reward-to-go, then to a baseline, and the lines draw together around the true gradient. With GAE, move λ to trade noise against a small systematic error.",
      },
    },
    {
      quiz: {
        question:
          r`Could we subtract a baseline that also depends on the *action*, $b(s_t, a_t) = Q_\phi(s_t, a_t)$, in the estimate $\nabla_\theta \log\pi_\theta(a_t\mid s_t)\, (\hat{R}_t - b)$, without introducing a bias?`,
        answer:
          r`No. The proof needs a $b(s_t)$ that does not change with $a_t$, so that it can be moved outside $\mathbb{E}_{a_t \sim \pi_\theta}[\nabla_\theta \log\pi_\theta(a_t\mid s_t)] = 0$ [2](#ref-2). If $b$ depends on $a_t$, then $\mathbb{E}[\nabla_\theta\log\pi_\theta(a_t\mid s_t) b(s_t, a_t)] \neq 0$ in general. The gradient is then biased, unless the missing part is added back, $\nabla_\theta\, \mathbb{E}_{a \sim \pi_\theta}[b(s_t, a)]$: the slope of the average baseline, with $b$ itself held fixed.`,
      },
    },
    {
      heading: "3. How large may a step be?",
      paragraphs: [
        r`Suppose the gradient $g = \nabla_\theta J(\pi_\theta)$ is good, and we take an ordinary step uphill, $\theta_{k+1} = \theta_k + \alpha g$. Why does training still collapse from time to time [2](#ref-2), [7](#ref-7)? Because **the distance between two sets of numbers, $\|\theta - \theta_k\|_2$, does not tell us how different the two policies behave**.`,
        r`Take a Gaussian policy with a small spread, $\sigma = 0.08$. Moving the mean $\mu$ by only $0.16$ is a tiny change of the numbers, but it shifts the actions by $2\sigma$: nearly all actions are now different. If the new behaviour is bad, all following attempts come from the damaged policy $\pi_{\theta_{k+1}}$, and it may never recover [7](#ref-7).`,
        r`Amari's **natural gradient** [5](#ref-5) and Kakade's **natural policy gradient** [6](#ref-6) measure the step by the change of behaviour instead. Schulman et al. (2015) made this practical for deep neural networks as **trust region policy optimization (TRPO)** [7](#ref-7). TRPO improves an estimate of the advantage, $L(\theta_k, \theta)$. At the same time it keeps the **KL divergence** (Kullback–Leibler divergence, a measure of how different two probability distributions are) between the old and the new policy below a small limit $\delta$, typically $\delta = 0.01$. The first line below states this problem, and the second gives the step that solves it approximately:`,
      ],
      equations: [
        r`\max_\theta \; L(\theta_k, \theta) = \mathbb{E}_{s, a \sim \pi_{\theta_k}}\!\left[\frac{\pi_\theta(a \mid s)}{\pi_{\theta_k}(a \mid s)}\, A^{\pi_{\theta_k}}(s, a)\right] \quad \text{s.t.} \quad \bar{D}_{\text{KL}}(\theta \,\|\, \theta_k) \le \delta`,
        r`\theta_{k+1} = \theta_k + \sqrt{\frac{2\delta}{g^\top H_k^{-1} g}}\; H_k^{-1} g, \qquad H_k = \left.\nabla_\theta^2 \bar{D}_{\text{KL}}(\theta \,\|\, \theta_k)\right|_{\theta=\theta_k}`,
      ],
    },
    {
      paragraphs: [
        r`In the first line, $r(\theta) = \pi_\theta(a \mid s) / \pi_{\theta_k}(a \mid s)$ is the **probability ratio**: how much more likely the new policy makes an action than the old one. In the second, $H_k$ is the **Fisher information matrix** [5](#ref-5), [7](#ref-7). It describes how strongly the behaviour reacts to each number of the policy; mathematically it is the second derivative of the average KL divergence at $\theta_k$. The direction $H_k^{-1} g$ is the **natural gradient**.`,
        r`For one joint with the numbers $(\mu, \log\sigma)$, the matrix is diagonal, with entries $H_{\mu\mu} = 1/\sigma^2$ and $H_{\log\sigma,\log\sigma} = 2$. Multiplying by $H^{-1}$ therefore scales the change $\Delta\mu$ by $\sigma^2$. A policy with a narrow spread takes small steps, and the KL divergence stays about the same [5](#ref-5), [7](#ref-7).`,
        r`Inverting $H_k \in \mathbb{R}^{|\theta|\times|\theta|}$ directly would cost $O(|\theta|^3)$ operations, far too many for a neural network. TRPO finds $x = H_k^{-1} g$ approximately with 10 iterations of the **conjugate gradient** method, which needs only products $H_k v$. It then shortens the step until $\bar{D}_{\text{KL}} \le \delta$ and $L > 0$ hold [2](#ref-2), [7](#ref-7).`,
      ],
      expandables: [
        {
          kind: "reading",
          title: "Natural gradients and limited steps",
          subtitle: "Four papers that replaced fixed step sizes by a limit on the change of behaviour",
          papers: [
            {
              authors: "Shun-ichi Amari",
              year: "1998",
              title: "Natural Gradient Works Efficiently in Learning",
              venue: "Neural Computation",
              takeaway: "Showed that the steepest direction, measured with the Fisher matrix, does not depend on how the parameters are scaled.",
            },
            {
              authors: "Sham Kakade",
              year: "2001",
              title: "A Natural Policy Gradient",
              venue: "NeurIPS 2001",
              takeaway: "Used the Fisher information matrix to improve policies, and showed that the result does not depend on the chosen coordinates or baseline.",
            },
            {
              authors: "John Schulman, Sergey Levine, Philipp Moritz, Michael I. Jordan, Pieter Abbeel",
              year: "2015",
              title: "Trust Region Policy Optimization",
              venue: "ICML 2015",
              url: "https://arxiv.org/abs/1502.05477",
              takeaway: "Derived a lower bound that guarantees steady improvement, and made it practical with conjugate gradients and a check of the KL divergence.",
            },
            {
              authors: "Sutton, McAllester, Singh, Mansour",
              year: "1999",
              title: "Policy Gradient Methods for RL with Function Approximation",
              venue: "NeurIPS 1999",
              takeaway: "Proved the policy gradient theorem with an approximate critic, and stated when such a critic still gives the exact gradient.",
            },
          ],
        },
      ],
    },
    {
      diagram: {
        id: "rrl-2-2",
        caption:
          "One update of a policy for a single joint. The blue ellipse contains all steps that change the behaviour by the same small amount. The plain gradient step can land far outside it, while the TRPO step stays on the limit. Make the spread σ₀ smaller, and the ellipse becomes narrower.",
      },
    },
    {
      quiz: {
        question:
          r`A policy for one joint, $\mathcal{N}(\mu, \sigma^2)$ with $\sigma = 0.1$, has the plain gradient $g_\mu = 2.0$. How large is the Fisher entry $H_{\mu\mu} = 1/\sigma^2$, and how does the natural gradient $H_{\mu\mu}^{-1} g_\mu$ compare with $g_\mu$?`,
        answer:
          r`With $\sigma = 0.1$, $H_{\mu\mu} = 1 / 0.01 = 100$. The natural gradient is $H_{\mu\mu}^{-1} g_\mu = 0.01 \times 2.0 = 0.02$, which is $100\times$ smaller. This keeps a narrow policy from jumping by several spreads in one update [5](#ref-5), [7](#ref-7).`,
      },
    },
    {
      heading: "4. PPO: the same idea with a simple clip",
      paragraphs: [
        "TRPO works reliably, but its step computation is complicated. It is hard to distribute over many processors, hard to combine with a network shared by actor and critic, and does not fit the usual training with Adam, the standard step rule for neural networks, on small batches [2](#ref-2), [8](#ref-8). In 2017, Schulman et al. [8](#ref-8) asked whether **ordinary gradient steps and a clip** could give similar protection.",
        r`The result is **PPO-Clip**. It looks at the probability ratio $r_t(\theta) = \pi_\theta(a_t \mid s_t) / \pi_{\theta_k}(a_t \mid s_t)$ and stops rewarding any change that moves it further from $1$ than a margin $\epsilon \approx 0.2$ [2](#ref-2), [8](#ref-8). The first line below is the objective for one action, the smaller of two terms. The second line defines the limit $g(\epsilon, A)$, which depends on whether the action was good or bad:`,
      ],
      equations: [
        r`L^{\text{CLIP}}(s, a, \theta_k, \theta) = \min\!\Big(r(\theta)\, A^{\pi_{\theta_k}}(s, a),\;\; g\big(\epsilon,\, A^{\pi_{\theta_k}}(s, a)\big)\Big)`,
        r`g(\epsilon, A) = \begin{cases} (1 + \epsilon)\, A & \text{if } A \ge 0 \\ (1 - \epsilon)\, A & \text{if } A < 0 \end{cases}`,
      ],
    },
    {
      paragraphs: [
        r`Follow the two cases [2](#ref-2), [8](#ref-8). For a good action ($A > 0$), making it more likely raises $r(\theta)$ above $1$. Once $r(\theta) > 1 + \epsilon$, the minimum picks the constant $(1 + \epsilon)A$. The gradient $\nabla_\theta L^{\text{CLIP}}$ is then **zero**, and there is no reason to push further.`,
        r`For a bad action ($A < 0$), making it less likely moves $r(\theta)$ towards $0$, and below $1 - \epsilon$ the constant $(1 - \epsilon)A$ again stops the push. One detail is important. Suppose an earlier update made a bad action *more* likely by mistake ($r > 1 + \epsilon$). Then $\min(r A, (1-\epsilon)A) = r A$ is **not clipped**, and the gradient still pulls $r$ back down.`,
        "In practice PPO needs a few more safeguards [9](#ref-9), [10](#ref-10), [17](#ref-17). *Spinning Up* measures the KL divergence after each pass over the data and stops early if $\\hat{D}_{\\text{KL}} > 1.5\\,\\text{target\\_kl}$ [2](#ref-2). Robotics programs such as that of Rudin et al. [12](#ref-12) also **adapt the learning rate to the KL divergence**: if `kl > 2 * kl_target` they divide it by `1.5`, and if `kl < 0.5 * kl_target` they multiply it by `1.5`.",
        "They also rescale the advantages in each small batch and limit the size of the gradient to $1.0$. The program below shows a complete PPO update in PyTorch:",
      ],
      code: {
        language: "python",
        content: `def ppo_update(policy, critic, opt, batch, clip_eps=0.2, c_ent=0.01):
    obs, act, old_logp, ret, adv = batch
    adv = (adv - adv.mean()) / (adv.std() + 1e-8)          # minibatch adv norm

    dist = policy.distribution(obs)
    logp = dist.log_prob(act).sum(dim=-1)
    log_ratio = logp - old_logp
    ratio = torch.exp(log_ratio)

    # Spinning Up PPO-Clip surrogate: min(r*A, clip(r, 1-eps, 1+eps)*A)
    surr1 = ratio * adv
    surr2 = torch.clamp(ratio, 1.0 - clip_eps, 1.0 + clip_eps) * adv
    loss_pi = -torch.min(surr1, surr2).mean() - c_ent * dist.entropy().mean()
    loss_v  = 0.5 * (critic(obs).squeeze(-1) - ret).pow(2).mean()

    opt.zero_grad()
    (loss_pi + 0.5 * loss_v).backward()
    torch.nn.utils.clip_grad_norm_(list(policy.parameters()) + list(critic.parameters()), 1.0)
    opt.step()

    with torch.no_grad():                                  # unbiased KL monitor
        approx_kl = ((ratio - 1.0) - log_ratio).mean().item()
    return approx_kl`,
      },
      expandables: [
        {
          kind: "math",
          title: "Why PPO still needs to watch the KL divergence",
          subtitle: "What the clip does not cover, and a good way to estimate the change",
          paragraphs: [
            "The estimate $\\text{approx\\_kl} = \\mathbb{E}[(r - 1) - \\log r]$ is often called Schulman's `k3` estimator. It is never negative, because $e^x - 1 - x \\ge 0$ for every $x = \\log r$. On average it equals $D_{\\text{KL}}(\\pi_{\\theta_k} \\| \\pi_\\theta)$, with much less noise than $-\\log r$ alone [8](#ref-8), [17](#ref-17).",
            "Why is the clip with $\\epsilon = 0.2$ not enough to keep the change small over $M$ small batches? The clip removes the push for one sample, but the Adam optimizer has momentum and other samples still push. Together they can carry $r(\\theta)$ past $1 + \\epsilon$ [9](#ref-9), [10](#ref-10). Watching `approx_kl`, computed by the formula below, detects this:",
          ],
          equations: [
            r`\hat{D}_{\text{KL}}^{k_3} = \frac{1}{|B|}\sum_{i \in B}\Big(\big(r_i(\theta) - 1\big) - \log r_i(\theta)\Big) \ge 0`,
          ],
        },
      ],
    },
    {
      diagram: {
        id: "rrl-2-3",
        caption:
          "The objective of PPO for a good and a bad action. Click the plot or move the ratio r. For a good action the line becomes flat above 1 + ε, so the push ends. For a bad action it becomes flat below 1 − ε, but keeps its slope on the right, so that a mistake can be corrected.",
      },
    },
    {
      quiz: {
        question:
          r`For one step, $A^{\pi_{\theta_k}}(s, a) = +2.0$ and $\epsilon = 0.2$. After three small updates the ratio is $r(\theta) = 1.35$. What are $L^{\text{CLIP}}$ and $\nabla_\theta L^{\text{CLIP}}$ for this sample? And what changes if $A = -2.0$ at $r(\theta) = 1.35$?`,
        answer:
          r`For $A = +2.0$ and $r = 1.35 > 1.2$, we get $\min(1.35 \times 2, 1.2 \times 2) = 2.4$. This is the constant $(1+\epsilon)A$, so $\nabla_\theta L^{\text{CLIP}} = 0$ and there is no further push [2](#ref-2), [8](#ref-8). For $A = -2.0$ and $r = 1.35$, $(1 - \epsilon)A = -1.6$ and $r A = -2.7$. The minimum is $\min(-2.7, -1.6) = -2.7 = r A$, which is **not clipped**. The gradient is active and lowers the probability of this action again [2](#ref-2).`,
      },
    },
    {
      heading: "5. Thousands of robots at once",
      paragraphs: [
        r`In 2017, when PPO was tested on simulated humanoids [8](#ref-8), one computer ran $N_{\text{env}} = 8\text{–}32$ simulations on its main processor, each for $H = 2048$ steps, before every update. This has two drawbacks for robotics. Each round takes a long time. And the frames of one long attempt are similar to each other, so the batch contains less new information than its size suggests, and the gradient is noisy.`,
        r`Simulators that run on graphics processors (GPUs), such as **Isaac Gym / Isaac Lab** [11](#ref-11) and **MuJoCo MJX**, reversed the proportions $N_{\text{env}} \times H$. The physics and the neural network share the same GPU memory [11](#ref-11). Rudin et al. (2022) [12](#ref-12) ran **$N_{\text{env}} = 4{,}096$ four-legged robots in parallel**, each for only **$H = 24$ steps** ($0.48\text{ s}$ at $50\text{ Hz}$) per update.`,
        r`One update still uses $B = N_{\text{env}} \times H = 98{,}304$ steps, now from 4,096 robots on very different ground, and one PPO iteration takes less than half a second [12](#ref-12). The formula below compares the two shapes of a batch:`,
      ],
      equations: [
        r`B_{\text{batch}} = N_{\text{env}} \cdot H, \qquad \text{CPU style: } 16 \times 2048 = 32{,}768 \quad \longrightarrow \quad \text{GPU style: } 4096 \times 24 = 98{,}304`,
      ],
    },
    {
      paragraphs: [
        r`The two numbers $H$ and $N_{\text{env}}$ have to be balanced [12](#ref-12). With only $H = 8$ steps, collecting data is very quick, but GAE($\gamma, \lambda$) is cut off early: a share of $(\gamma\lambda)^8 \approx 0.61$ still rests on the critic's guess $V_\phi(s_t)$, which is poor at the start of training. With $N_{\text{env}} = 8{,}192$ robots, the GPU memory fills up, and updates come less often if each batch is used several times [11](#ref-11), [12](#ref-12).`,
        r`Good results are reported for $N_{\text{env}} \in [2048, 4096]$ and $H \in [24, 32]$ together with the **adaptive learning rate** described above, with $\text{KL}_{\text{target}} \approx 0.01\text{–}0.015$. Walking and in-hand manipulation then train in minutes rather than days [12](#ref-12), [16](#ref-16).`,
      ],
      expandables: [
        {
          kind: "reading",
          title: "PPO on graphics processors, and the details that matter",
          subtitle: "Four studies on batch shapes, implementation choices and learning rates",
          papers: [
            {
              authors: "Nikita Rudin, David Hoeller, Philipp Reist, Marco Hutter",
              year: "2022",
              title: "Learning to Walk in Minutes Using Massively Parallel Deep Reinforcement Learning",
              venue: "CoRL 2021 / arXiv:2109.11978",
              url: "https://arxiv.org/abs/2109.11978",
              takeaway: "Established the batch shape 4,096 × 24 and the learning rate that follows the KL divergence, and trained the ANYmal robot in under 4 minutes for flat ground and in 20 minutes for uneven ground.",
            },
            {
              authors: "Logan Engstrom, Andrew Ilyas, Shibani Santurkar, et al.",
              year: "2020",
              title: "Implementation Matters in Deep Policy Gradients: A Case Study on PPO and TRPO",
              venue: "ICLR 2020",
              url: "https://arxiv.org/abs/2005.12729",
              takeaway: "Showed that details of the program, such as rescaled advantages, value clipping, initialization and a falling learning rate, often matter more than the formula of the objective.",
            },
            {
              authors: "Marcin Andrychowicz, Anton Raichuk, Piotr Stańczyk, et al.",
              year: "2021",
              title: "What Matters In On-Policy Reinforcement Learning? A Large-Scale Empirical Study",
              venue: "ICLR 2021",
              url: "https://arxiv.org/abs/2006.05990",
              takeaway: "Trained more than 250,000 agents on continuous control tasks, and recommends an unclipped or Huber value loss, normalized observations and GAE with λ ≈ 0.95.",
            },
            {
              authors: "Shengyi Huang, Rousslan Dossa, Antonin Raffin, Anssi Kanervisto, Weixun Wang",
              year: "2022",
              title: "The 37 Implementation Details of Proximal Policy Optimization",
              venue: "ICLR Blog Track",
              takeaway: "Goes through PPO line by line: parallel buffers, time limits, the settings of the Adam optimizer and early stopping by KL divergence.",
            },
          ],
        },
      ],
    },
    {
      diagram: {
        id: "rrl-2-4",
        caption:
          "Choose the number of simulated robots (16 to 8,192) and the steps each one takes per update (8 to 128). The curves come from a simple formula, not from real training runs. More robots give more varied data, but fill the graphics memory. Too few steps per robot cut off the look into the future.",
      },
    },
    {
      quiz: {
        question:
          r`The number of steps per PPO update is fixed at $B = 65{,}536$. Compare case A ($N_{\text{env}} = 32, H = 2048$) with case B ($N_{\text{env}} = 4096, H = 16$). Which one trains faster on an RTX graphics card, and why? What disadvantage can $H = 16$ have?`,
        answer:
          r`Case B ($4096 \times 16$) needs roughly $100\times$ less time for the physics. The GPU advances 4,096 robots at once, so 16 steps in sequence are enough instead of 2,048. The data are also more varied [11](#ref-11), [12](#ref-12). The disadvantage: early in training the critic's guess $V_\phi(s_{16})$ is inaccurate, and with only 16 steps it has more influence on GAE than with 2,048 [4](#ref-4), [12](#ref-12).`,
      },
    },
    {
      heading: "6. A critic that sees more than the robot",
      paragraphs: [
        r`A real robot sees only part of its situation; this is called **partial observability**. A walking robot without cameras knows its joint angles and its inertial sensors ($o_t$). A patch of ice or an unexpected load of $5\text{ kg}$ changes its future completely, but stays hidden. A critic $V_\phi(o_t)$ that uses the same sensors cannot tell whether the robot stumbled because of a bad action or because of ice with friction $\mu = 0.15$. This remains as noise in the advantage $\hat{R}_t - V_\phi(o_t)$ [13](#ref-13).`,
        r`Pinto et al. (2018) [13](#ref-13) proposed a simple remedy, the **asymmetric actor-critic**. In simulation, the **actor** $\pi_\theta(a_t \mid o_t)$ receives only what the real robot will measure, $o_t$ (or the history $o_{t-k:t}$). The **critic** $V_\phi(s_t^{\text{priv}})$ also receives **privileged information** from the simulator: the exact load, the foot forces, the friction and the shape of the ground [12](#ref-12), [13](#ref-13), [14](#ref-14).`,
        r`This is allowed because $s_t^{\text{priv}}$ is fixed before the action $a_t$ is drawn. By the EGLP lemma, $V_\phi(s_t^{\text{priv}})$ is then still an **unbiased baseline**, as the formula below shows. On the real robot the critic is simply left out, and $\pi_\theta(a_t \mid o_t)$ runs alone [13](#ref-13), [15](#ref-15), [16](#ref-16):`,
      ],
      equations: [
        r`\mathbb{E}_{a_t \sim \pi_\theta(\cdot \mid o_t)}\!\Big[\nabla_\theta \log \pi_\theta(a_t \mid o_t)\, V_\phi(s_t^{\text{priv}}) \,\Big|\, s_t^{\text{priv}}\Big] = V_\phi(s_t^{\text{priv}})\,\underbrace{\mathbb{E}_{a_t \sim \pi_\theta}\big[\nabla_\theta \log \pi_\theta(a_t \mid o_t)\big]}_{=\,0\text{ (EGLP)}} = 0`,
      ],
    },
    {
      diagram: {
        id: "rrl-2-5",
        caption:
          "Each dot is one simulated attempt; the dashed line marks a perfect prediction by the critic. A critic that sees only the robot's sensors cannot explain the attempts with ice or a heavy load, and the dots scatter. With privileged information they move close to the line. The actor uses the same sensors in both cases.",
      },
    },
    {
      paragraphs: [
        "The table compares the four methods of this chapter in the style of a quick reference [2](#ref-2). The figure after it lets you switch the most important safeguards on and off:",
      ],
      table: {
        rows: [
          [
            "Method",
            "Reuses old data?",
            "What limits the step",
            "What the critic sees",
            "Typical batch",
            "Where it fits",
          ],
          [
            "**VPG (REINFORCE + GAE)** [2](#ref-2), [3](#ref-3)",
            "No (on-policy)",
            "Nothing (fixed learning rate)",
            r`The same as the actor, $V_\phi(o)$`,
            "Small to medium",
            r`Good for learning the ideas; fragile when $\sigma$ becomes small`,
          ],
          [
            "**TRPO** [7](#ref-7)",
            "No (on-policy)",
            "Fisher matrix $H_k^{-1}g$ and a check of the KL divergence",
            r`The same as the actor, $V_\phi(o)$`,
            "Medium ($10^4$)",
            "Steady improvement; awkward with shared image networks and large GPU batches",
          ],
          [
            "**PPO-Clip** [8](#ref-8)",
            "No (on-policy)",
            r`Clipped ratio $g(\epsilon, A)$ and a stop by KL divergence`,
            r`The same as the actor, $V_\phi(o)$`,
            r`$N_{\text{env}} \times H \approx 10^4\text{–}10^5$`,
            "The usual first choice for continuous control",
          ],
          [
            "**Parallel asymmetric PPO** [12](#ref-12), [13](#ref-13)",
            "No (on-policy)",
            "Clip, adaptive learning rate and limited gradients",
            r`Privileged information, $V_\phi(s_{\text{priv}})$`,
            r`$4096 \times 24 = 98{,}304$`,
            "Walking and in-hand manipulation, from simulation to the real robot in minutes of training",
          ],
        ],
      },
      expandables: [
        {
          kind: "reading",
          title: "Using simulator-only knowledge during training",
          subtitle: "Four robotics papers in which the critic or a teacher knows more than the robot",
          papers: [
            {
              authors: "Lerrel Pinto, Marcin Andrychowicz, Peter Welinder, Wojciech Zaremba, Pieter Abbeel",
              year: "2018",
              title: "Asymmetric Actor Critic for Image-Based Robot Learning",
              venue: "RSS 2018",
              url: "https://arxiv.org/abs/1710.06542",
              takeaway: "Trained actors on camera images while the critic knew the exact object positions, and transferred the manipulation skills to real arms.",
            },
            {
              authors: "Joonho Lee, Jemin Hwangbo, Lorenz Wellhausen, Vladlen Koltun, Marco Hutter",
              year: "2020",
              title: "Learning quadrupedal locomotion over challenging terrain",
              venue: "Science Robotics",
              takeaway: "Trained a teacher that knows the terrain, then a student that imitates it using only the history of its own joint sensors.",
            },
            {
              authors: "Ashish Kumar, Zipeng Fu, Deepak Pathak, Jitendra Malik",
              year: "2021",
              title: "RMA: Rapid Motor Adaptation for Legged Robots",
              venue: "RSS 2021",
              url: "https://arxiv.org/abs/2107.04034",
              takeaway: "Learned a compact description of load and ground with privileged information, and estimates it on the robot from recent sensor readings.",
            },
            {
              authors: "OpenAI (Marcin Andrychowicz, Bowen Baker, Maciek Chociej, et al.)",
              year: "2020",
              title: "Learning Dexterous In-Hand Manipulation",
              venue: "IJRR",
              url: "https://arxiv.org/abs/1808.00177",
              takeaway: "Combined asymmetric PPO on many computers with random variation of images and physics, so that a Shadow Hand could rotate a cube.",
            },
          ],
        },
      ],
    },
    {
      diagram: {
        id: "rrl-2-6",
        caption:
          "A simplified model of 60 PPO updates. Switch off the rescaling of advantages and the gradient limit: with a fixed step the updates become too large and the score stays near the bottom. With the adaptive step, the learning rate falls after the first large updates and training recovers.",
      },
    },
    {
      quiz: {
        question:
          r`Why may the critic $V_\phi(s_{\text{priv}})$ use the true friction $\mu$ and load $m$, although the real robot has no friction sensor, while the actor $\pi_\theta$ may *not* use $\mu$?`,
        answer:
          r`The critic $V_\phi(s_{\text{priv}})$ is needed only during training, where it provides a baseline that adds no bias. It is left out on the real robot [13](#ref-13). The actor $\pi_\theta(a_t \mid o_t)$ runs on the robot and can use only what is really measured, $o_t$. If it relied on $\mu$, this input would be missing in operation [12](#ref-12), [13](#ref-13).`,
      },
    },
    {
      heading: "What to remember",
      paragraphs: [
        r`The log-derivative trick lets us improve a policy without knowing the physics [3](#ref-3). The EGLP lemma tells us which terms only add noise: past rewards can be dropped, and a baseline can be subtracted [2](#ref-2). $\text{GAE}(\gamma, \lambda)$ trades a little bias for much less noise [4](#ref-4). TRPO [7](#ref-7) and PPO-Clip [8](#ref-8) limit how much the behaviour may change in one update. And with thousands of simulated robots and a critic that sees more than the actor, training takes minutes [11](#ref-11), [12](#ref-12), [13](#ref-13).`,
        "All methods in this chapter share one weakness: they are **on-policy**. After $98{,}304$ steps have been used for one update, they are thrown away. That is affordable in simulation, but not on a real robot. **Chapter 3** turns to **off-policy actor-critic methods** (DDPG, TD3 and SAC). They store and reuse old experience, so a single real arm can learn from tens of thousands of steps.",
      ],
    },
  ],
  references: [
    {
      id: 1,
      authors: "Richard S. Sutton, David McAllester, Satinder Singh, Yishay Mansour",
      year: "1999",
      title: "Policy Gradient Methods for Reinforcement Learning with Function Approximation",
      venue: "NeurIPS 1999",
      note: "Proved the policy gradient theorem and stated the condition under which an approximate value function can be used.",
    },
    {
      id: 2,
      authors: "Joshua Achiam (OpenAI)",
      year: "2018",
      title: "Spinning Up in Deep RL",
      venue: "OpenAI Educational Resource",
      url: "https://spinningup.openai.com/en/latest/spinningup/rl_intro.html",
      note: "Free course with derivations of VPG, the EGLP lemma, reward-to-go, TRPO and PPO-Clip with g(ε, A).",
    },
    {
      id: 3,
      authors: "Ronald J. Williams",
      year: "1992",
      title: "Simple Statistical Gradient-Following Algorithms for Connectionist Reinforcement Learning",
      venue: "Machine Learning",
      note: "Introduced REINFORCE and the score-function (log-derivative) estimator.",
    },
    {
      id: 4,
      authors: "John Schulman, Philipp Moritz, Sergey Levine, Michael Jordan, Pieter Abbeel",
      year: "2016",
      title: "High-Dimensional Continuous Control Using Generalized Advantage Estimation",
      venue: "ICLR 2016",
      url: "https://arxiv.org/abs/1506.02438",
      note: "Introduced GAE(γ, λ), a fading sum of TD residuals, for continuous control.",
    },
    {
      id: 5,
      authors: "Shun-ichi Amari",
      year: "1998",
      title: "Natural Gradient Works Efficiently in Learning",
      venue: "Neural Computation",
      note: "Defined the steepest direction for probability models by means of the Fisher information matrix.",
    },
    {
      id: 6,
      authors: "Sham Kakade",
      year: "2001",
      title: "A Natural Policy Gradient",
      venue: "NeurIPS 2001",
      note: "Applied natural gradients to policies, independent of how the parameters are scaled.",
    },
    {
      id: 7,
      authors: "John Schulman, Sergey Levine, Philipp Moritz, Michael I. Jordan, Pieter Abbeel",
      year: "2015",
      title: "Trust Region Policy Optimization",
      venue: "ICML 2015",
      url: "https://arxiv.org/abs/1502.05477",
      note: "Combined conjugate gradients with the Fisher matrix and a KL check for steady policy improvement.",
    },
    {
      id: 8,
      authors: "John Schulman, Filip Wolski, Prafulla Dhariwal, Alec Radford, Oleg Klimov",
      year: "2017",
      title: "Proximal Policy Optimization Algorithms",
      venue: "arXiv:1707.06347",
      url: "https://arxiv.org/abs/1707.06347",
      note: "Policy optimization with a clipped objective, which needs only ordinary gradient steps with Adam.",
    },
    {
      id: 9,
      authors: "Logan Engstrom, Andrew Ilyas, Shibani Santurkar, Dimitris Tsipras, Firdaus Janoos, Larry Rudolph, Aleksander Madry",
      year: "2020",
      title: "Implementation Matters in Deep Policy Gradients: A Case Study on PPO and TRPO",
      venue: "ICLR 2020",
      url: "https://arxiv.org/abs/2005.12729",
      note: "Showed that implementation choices such as normalization and a falling learning rate explain much of PPO's advantage.",
    },
    {
      id: 10,
      authors: "Marcin Andrychowicz, Anton Raichuk, Piotr Stańczyk, et al.",
      year: "2021",
      title: "What Matters In On-Policy Reinforcement Learning? A Large-Scale Empirical Study",
      venue: "ICLR 2021",
      url: "https://arxiv.org/abs/2006.05990",
      note: "Compared more than 250,000 agents on continuous control tasks and derived practical recommendations for PPO.",
    },
    {
      id: 11,
      authors: "Viktor Makoviychuk, Lukasz Wawrzyniak, Yunrong Guo, et al.",
      year: "2021",
      title: "Isaac Gym: High Performance GPU-Based Physics Simulation For Robot Learning",
      venue: "NeurIPS Datasets & Benchmarks 2021",
      url: "https://arxiv.org/abs/2108.10470",
      note: "Physics simulation that runs entirely on the GPU, with thousands of robots in parallel on one workstation.",
    },
    {
      id: 12,
      authors: "Nikita Rudin, David Hoeller, Philipp Reist, Marco Hutter",
      year: "2022",
      title: "Learning to Walk in Minutes Using Massively Parallel Deep Reinforcement Learning",
      venue: "CoRL 2021 / arXiv:2109.11978",
      url: "https://arxiv.org/abs/2109.11978",
      note: "Introduced the 4,096 × 24 batch shape and the adaptive learning rate for training four-legged robots with PPO.",
    },
    {
      id: 13,
      authors: "Lerrel Pinto, Marcin Andrychowicz, Peter Welinder, Wojciech Zaremba, Pieter Abbeel",
      year: "2018",
      title: "Asymmetric Actor Critic for Image-Based Robot Learning",
      venue: "RSS 2018",
      url: "https://arxiv.org/abs/1710.06542",
      note: "Gave privileged simulator information to the critic, while the actor uses only sensors.",
    },
    {
      id: 14,
      authors: "Joonho Lee, Jemin Hwangbo, Lorenz Wellhausen, Vladlen Koltun, Marco Hutter",
      year: "2020",
      title: "Learning quadrupedal locomotion over challenging terrain",
      venue: "Science Robotics",
      note: "Combined a privileged teacher trained with a policy gradient and a student that walks over rough terrain with joint sensors only.",
    },
    {
      id: 15,
      authors: "Ashish Kumar, Zipeng Fu, Deepak Pathak, Jitendra Malik",
      year: "2021",
      title: "RMA: Rapid Motor Adaptation for Legged Robots",
      venue: "RSS 2021",
      url: "https://arxiv.org/abs/2107.04034",
      note: "Trained a base policy that receives a description of load and ground, and an adaptation module that estimates it from sensor history.",
    },
    {
      id: 16,
      authors: "OpenAI (Marcin Andrychowicz, Bowen Baker, Maciek Chociej, et al.)",
      year: "2020",
      title: "Learning Dexterous In-Hand Manipulation",
      venue: "IJRR",
      url: "https://arxiv.org/abs/1808.00177",
      note: "Used asymmetric PPO at large scale and random variation of the physics for in-hand cube rotation.",
    },
    {
      id: 17,
      authors: "Shengyi Huang, Rousslan Fernand Julien Dossa, Antonin Raffin, Anssi Kanervisto, Weixun Wang",
      year: "2022",
      title: "The 37 Implementation Details of Proximal Policy Optimization",
      venue: "ICLR Blog Track",
      note: "Reference for the details of PPO: parallel environments, the k3 estimator, gradient clipping and normalization.",
    },
  ],
};
