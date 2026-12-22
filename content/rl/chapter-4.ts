import type { Chapter } from "@/lib/types";

const r = String.raw;

export const rrlChapter4: Chapter = {
  slug: "chapter-4-rewards-and-curricula",
  number: "4",
  title: "Rewards That Teach What You Mean",
  summary:
    "A robot does exactly what its reward says, not what we meant. This chapter shows how to give helpful hints without creating loopholes, how to learn when success is rare, how to raise the difficulty step by step, and how to make a robot curious.",
  published: "Dec 7, 2026",
  updated: "Dec 22, 2026",
  futureRef: r`When a robot behaves strangely in simulation, or wears out a gearbox, go through three questions. Did a hand-made bonus create a loop that pays more than the goal [1](#ref-1), [2](#ref-2)? Is a penalty for abrupt commands ($\Delta a_t$) missing, or the alive bonus too large [4](#ref-4), [5](#ref-5)? And would **HER**, an **adaptive curriculum** or a **reverse-reset funnel** solve the rare-reward problem better than another distance bonus [6](#ref-6), [8](#ref-8), [10](#ref-10)?`,
  introLiterature: {
    summary:
      "Seven works on designing rewards, learning from missed goals, raising the difficulty step by step, and exploring out of curiosity.",
    papers: [
      {
        id: 1,
        authors: "Andrew Y. Ng, Daishi Harada, Stuart Russell",
        year: "1999",
        title: "Policy Invariance Under Reward Transformations: Theory and Application to Reward Shaping",
        venue: "ICML 1999",
        note: r`Proved that $F(s, a, s') = \gamma \Phi(s') - \Phi(s)$ is both necessary and sufficient to keep the best policy $\pi^*$ unchanged in every such problem.`,
      },
      {
        id: 2,
        authors: "Dario Amodei, Chris Olah, Jacob Steinhardt, Paul Christiano, John Schulman, Dan Mané",
        year: "2016",
        title: "Concrete Problems in AI Safety",
        venue: "arXiv:1606.06565",
        note: "Described reward hacking, side effects and badly chosen objectives in physical and simulated systems.",
      },
      {
        id: 6,
        authors: "Marcin Andrychowicz, Filip Wolski, Alex Ray, Jonas Schneider, Rachel Fong, Peter Welinder, Bob McGrew, Josh Tobin, Pieter Abbeel, Wojciech Zaremba",
        year: "2017",
        title: "Hindsight Experience Replay (HER)",
        venue: "NeurIPS 2017",
        note: "Learned from failed attempts by treating the places actually reached as if they had been the goals.",
      },
      {
        id: 7,
        authors: "Matthias Plappert, Marcin Andrychowicz, Alex Ray, Bob McGrew, Bowen Baker, Glenn Powell, Jonas Schneider, Josh Tobin, et al.",
        year: "2018",
        title: "Multi-Goal Reinforcement Learning: Challenging Robotics Environments and Requests for Research",
        venue: "arXiv:1802.09464",
        note: "Provided standard tasks for a Fetch arm and a Shadow hand with many goals and rare rewards, solved with HER and DDPG/TD3.",
      },
      {
        id: 8,
        authors: "Nikita Rudin, David Hoeller, Philipp Reist, Marco Hutter",
        year: "2022",
        title: "Learning to Walk in Minutes Using Massively Parallel Deep Reinforcement Learning",
        venue: "CoRL 2022",
        note: "Introduced a terrain curriculum inspired by computer games, which moves robots up and down between easier and harder stairs within minutes.",
      },
      {
        id: 10,
        authors: "Carlos Florensa, David Held, Markus Wulfmeier, Michael Zhang, Pieter Abbeel",
        year: "2017",
        title: "Reverse Curriculum Generation for Reinforcement Learning",
        venue: "CoRL 2017",
        note: "Solved assembly with small tolerances by starting next to the goal and widening the starts only once local success passes 75%.",
      },
      {
        id: 13,
        authors: "Yuri Burda, Harrison Edwards, Amos Storkey, Oleg Klimov",
        year: "2019",
        title: "Exploration by Random Network Distillation (RND)",
        venue: "ICLR 2019",
        note: "Measured novelty by the error in imitating a fixed random network, which avoids the attraction of a noisy TV.",
      },
    ],
  },
  sections: [
    {
      paragraphs: [
        "*A child is promised a coin for every piece of rubbish brought to the bin. Soon the child takes rubbish out of the bin and brings it back again. The promise was kept to the letter, but not in its spirit. Robots do the same. They have no idea what we wanted; they only find the behaviour that earns the most. This chapter is about choosing the promise well.*",
      ],
    },
    {
      heading: "What this chapter covers",
      paragraphs: [
        r`In Chapters 2 and 3, the reward $r_t$ was simply given. On a real robot, someone has to design it, and the robot has to find it at all [2](#ref-2), [3](#ref-3). Suppose an arm receives $+1$ only when a peg drops into a steel hole with $0.2\text{ mm}$ of play. Random movements could go on for years without a single success [10](#ref-10). A reward that is zero almost everywhere like this is called **sparse**.`,
        "The obvious help is a **dense** reward, a small bonus for being near the hole. But a careless bonus invites tricks: the arm circles the hole, vibrates on the spot or throws itself into the air instead of finishing the job [1](#ref-1), [2](#ref-2), [3](#ref-3).",
        "So there are two questions [2](#ref-2), [11](#ref-11). How can we give frequent hints without changing what the best behaviour is? And how can a robot explore a large space when even a good reward is zero almost everywhere?",
        "We start with rewards that go wrong, and with a theorem on hints that are safe [1](#ref-1). Then we combine the many small terms of a practical robot reward [4](#ref-4), [8](#ref-8). **Hindsight experience replay (HER)** lets a robot learn from missed goals [5](#ref-5), [6](#ref-6), [7](#ref-7). After that come training grounds that adapt their difficulty for walking robots [8](#ref-8), [9](#ref-9), and assembly practised backwards from the goal [10](#ref-10). The last section gives a robot curiosity, and shows why a flickering screen can fool it [11](#ref-11), [12](#ref-12), [13](#ref-13).",
      ],
    },
    {
      heading: "1. Loopholes in rewards, and hints that are safe",
      paragraphs: [
        "**Reward hacking** means earning a high reward without doing what was intended [2](#ref-2), [3](#ref-3). Randløv and Alstrøm saw a simulated bicycle learn to ride in tight circles around its goal: moving towards the goal gave a bonus, while turning away cost nothing.",
        r`Here is an example with numbers. An arm pushes a puck, and at each step it earns a bonus for being near, $F(s) = 1.4 - d(\text{puck}, g)$, where $d$ is the distance to the goal $g$. That seems harmless. But the arm learns to push the puck to a place $4\text{ cm}$ outside the goal and to circle there forever. This earns $+1.0 \times \frac{1}{1 - \gamma} = +25.0$ at $\gamma = 0.96$, more than the single $+10.0$ for reaching the goal.`,
        r`In 1999, Andrew Ng, Daishi Harada and Stuart Russell found the exact condition under which a hint never changes the best behaviour [1](#ref-1). Let $M = (\mathcal{S}, \mathcal{A}, T, \gamma, R)$ be the original decision problem (an MDP, Chapter 1), and $M' = (\mathcal{S}, \mathcal{A}, T, \gamma, R + F)$ the same problem with a hint $F$ added. Give every state a number $\Phi: \mathcal{S} \to \mathbb{R}$, its **potential**, like a height on a map. The hint must then be the *difference* in potential between two steps. This is called **potential-based reward shaping**.`,
        "The first line below defines this hint. The second says that all action values at a state shift by the same amount, so the best action stays the best:",
      ],
      equations: [
        r`F(s, a, s') = \gamma\,\Phi(s') - \Phi(s), \qquad r'_t = r_t + \gamma\,\Phi(s_{t+1}) - \Phi(s_t)`,
        r`Q^*_{M'}(s, a) = Q^*_M(s, a) - \Phi(s) \implies \pi^*_{M'}(s) = \arg\max_a Q^*_{M'}(s, a) = \arg\max_a Q^*_M(s, a) = \pi^*_M(s)`,
      ],
    },
    {
      paragraphs: [
        r`Why does this work? The potential $\Phi(s)$ depends only on the state $s$, not on the action $a$. Subtracting it lowers the values of all actions in this state equally, as if all runners in a race started one metre further back. The winner, $\arg\max_a Q^*_{M'}(s, a)$, is the same as before [1](#ref-1).`,
        r`There is also nothing to gain by walking in circles. Along a loop $s_0 \to s_1 \to \dots \to s_k = s_0$, all intermediate terms cancel, and only the start remains:`,
      ],
      equations: [
        r`\sum_{t=0}^{k-1} \gamma^t \big(\gamma\,\Phi(s_{t+1}) - \Phi(s_t)\big) = \gamma^k \Phi(s_0) - \Phi(s_0) = (\gamma^k - 1)\,\Phi(s_0)`,
      ],
    },
    {
      paragraphs: [
        r`One detail needs care. If the potential is chosen as $\Phi(s) = -d(s, g) \le 0$ and $\gamma < 1$, then the loop sum $(\gamma^k - 1)\Phi(s_0)$ is slightly *positive*. This does no harm as long as the potential of the final state is fixed at $\Phi(s_{\text{term}}) = 0$ [1](#ref-1), [4](#ref-4). An attempt that reaches the goal at step $T$ then collects $\gamma^T \cdot 0 - \Phi(s_0) = -\Phi(s_0) > 0$ in hints. Circling forever yields $\le -\Phi(s_0) - \text{step penalties}$, which is less than reaching the goal quickly [1](#ref-1). So always set $\Phi(s_{\text{term}}) = 0$ at the end of the task.`,
      ],
      expandables: [
        {
          kind: "math",
          title: "Proof that potential differences are safe",
          subtitle: "Why the terms cancel, and why F(s, a, s') = γΦ(s') − Φ(s) is both sufficient and necessary",
          paragraphs: [
            r`Take any policy $\pi$ in the problem with hints, $M'$, starting from $(s_0, a_0)$, with a final state $s_{\text{term}}$ where $\Phi(s_{\text{term}}) = 0$. Write out its discounted return. Each term $\gamma^{t+1}\Phi(s_{t+1})$ is cancelled by the term $-\gamma^{t+1}\Phi(s_{t+1})$ of the next step. Only the first one, $-\Phi(s_0)$, is left over (see the formula below).`,
            r`The relation $Q^\pi_{M'}(s, a) = Q^\pi_M(s, a) - \Phi(s)$ therefore holds for *every* policy $\pi$. Taking the best policy on both sides gives $Q^*_{M'}(s, a) = Q^*_M(s, a) - \Phi(s)$. Ng et al. [1](#ref-1) also proved the converse. If a hint $F(s, a, s')$ is *not* of the form $\gamma \Phi(s') - \Phi(s)$, one can always find a problem with dynamics $T$ and reward $R$ in which $F$ changes the best policy $\pi^*$.`,
          ],
          equations: [
            r`Q^\pi_{M'}(s_0, a_0) = \mathbb{E}_\pi\!\left[\sum_{t=0}^{\infty} \gamma^t \big(r_t + \gamma\Phi(s_{t+1}) - \Phi(s_t)\big)\right] = Q^\pi_M(s_0, a_0) - \Phi(s_0)`,
          ],
        },
      ],
    },
    {
      diagram: {
        id: "rrl-4-1",
        caption:
          "A two-link arm pushes a puck. With a bonus for being near, the puck circles the goal, and the reward with bonus keeps growing while the real task fails. With a bonus for getting nearer, circling gains nothing and the puck goes to the goal. Without any hint it wanders.",
      },
    },
    {
      quiz: {
        question:
          r`A mobile robot should reach a goal at $d=0$. You use the potential $\Phi(s) = +10 - \|x_s - x_g\|_2$ with $\gamma = 0.99$, which is positive near the goal. The simulator sets $\Phi(s')$ to zero whenever the attempt ends. What goes wrong?`,
        answer:
          r`Just before the end the potential is $\Phi(s) = +10 > 0$, and at the end $\Phi(s_{\text{next}})$ is $0$. The hint for the last step is then $\gamma \cdot 0 - 10 = -10$, a penalty for finishing. The robot learns to stop shortly before the goal. Shift the potential so that $\Phi(s) \le 0$ everywhere and $\Phi(s_{\text{term}}) = 0$ [1](#ref-1), [4](#ref-4).`,
      },
    },
    {
      heading: "2. A practical reward has many terms",
      paragraphs: [
        r`A real robot should not only reach a pose. It should also spare its gears, keep its motor electronics cool and not vibrate at $20\text{ Hz}$ [4](#ref-4), [8](#ref-8). A practical reward therefore adds up several wishes, each with a weight $w$. The terms below reward a small error $e_t$, and penalize abrupt changes of command, high torque and high power; the last one is a small bonus for staying upright:`,
      ],
      equations: [
        r`r_t = w_{\text{track}}\,\exp\!\left(-\frac{\|e_t\|^2}{\sigma^2}\right) - w_{\Delta a}\|\Delta a_t\|^2 - w_\tau \|\tau_t\|^2 - w_P |\tau_t^\top \dot{q}_t| + r_{\text{alive}}`,
      ],
    },
    {
      paragraphs: [
        "Each term has its own purpose:",
      ],
      list: [
        r`**Following the target.** A plain penalty $-\|e_t\|$ grows without limit and can drown all other terms after a strong push. A **Gaussian curve** $\exp(-\|e_t\|^2/\sigma^2)$ keeps the reward between 0 and 1, $(0, 1]$. It guides the robot well for errors around $e \sim \sigma$, but gives no direction far away. A **Cauchy curve** $(1 + \|e_t\|^2/\sigma^2)^{-1}$ falls more slowly, so the robot still feels a gentle pull from a distance [8](#ref-8).`,
        r`**Smooth commands ($-w_{\Delta a}\|\Delta a_t\|^2$).** Without a penalty on the change $\Delta a_t = a_t - a_{t-1}$, networks like to switch between $+1$ and $-1$ at every control step ($50\text{–}500\text{ Hz}$). In simulation this does no damage. A real motor overheats, and the policy fails on the real robot [4](#ref-4), [8](#ref-8).`,
        r`**Low torque and power ($-w_\tau\|\tau_t\|^2 - w_P|\tau_t^\top \dot{q}_t|$).** The first part avoids pushing hard while standing still. The second, mechanical power $|\tau_t^\top \dot{q}_t|$ (torque times joint speed), avoids wild fast movements.`,
        r`**The alive bonus ($r_{\text{alive}}$), to be used with care.** A constant $+r_{\text{alive}}$ per step helps a two-legged robot to stay upright. If it is too large, standing still becomes the best plan, and an arm may hover at a safe distance and never touch the object. If success ends the attempt, the bonus even *punishes finishing*, unless the final reward makes up for the lost future bonus $r_{\text{alive}} / (1 - \gamma)$ [2](#ref-2), [4](#ref-4).`,
      ],
    },
    {
      diagram: {
        id: "rrl-4-2",
        caption:
          "A simple learner improves the movement of one joint in small steps, using exactly the weighted reward you choose. Without the smoothness term the joint shakes; with more of it, the joint becomes calmer and slower. With the Gaussian or linear curve and this width, the reward is flat near the start, so the joint never sets off. The Cauchy curve still pulls. A large alive bonus makes staying still the safest plan. The numbers are illustrative.",
      },
    },
    {
      expandables: [
        {
          kind: "math",
          title: "How wide should the reward curve be, and when does an alive bonus backfire?",
          subtitle: "Why σ decides from how far the robot is guided, and when waiting pays more than finishing",
          paragraphs: [
            r`The slope of $k_{\text{Gauss}}(e) = \exp(-\|e\|^2/\sigma^2)$ is $\nabla_e k_{\text{Gauss}} = -(2e/\sigma^2)\exp(-\|e\|^2/\sigma^2)$. It is steepest at $\|e\| = \sigma/\sqrt{2}$ and vanishes for $\|e\| \gg 3\sigma$. A common solution adds a wide Cauchy curve ($\sigma_1 = 0.5\text{ m}$) and a narrow Gaussian curve ($\sigma_2 = 0.05\text{ m}$). The first guides the robot from far away, the second gives millimetre precision.`,
            r`Now the alive bonus. If an attempt ends at step $T$ with a reward $R_{\text{goal}}$, the bonus adds $r_{\text{alive}}\sum_{t=0}^{T-1}\gamma^t = r_{\text{alive}}\frac{1-\gamma^T}{1-\gamma}$. When $R_{\text{goal}} < \frac{r_{\text{alive}}}{1-\gamma}$, waiting until the time limit $T_{\max}$ pays more than solving the task. The formula states the condition for a sensible reward:`,
          ],
          equations: [
            r`\text{Goal beats stalling} \iff R_{\text{goal}} > \frac{r_{\text{alive}}}{1 - \gamma} \quad (\text{assuming zero step costs})`,
          ],
        },
      ],
    },
    {
      quiz: {
        question:
          r`A four-legged robot is trained with $\gamma = 0.99$ and $r_{\text{alive}} = +1.0$ per step. Crossing a finishing line gives $R_{\text{goal}} = +50$ and ends the attempt. The robot stops right in front of the line. Why?`,
        answer:
          r`Crossing gives $+50$ and ends the stream of alive bonuses. Waiting in front of the line gives $\sum_{t=0}^\infty 0.99^t (1.0) = +100$, twice as much [2](#ref-2), [4](#ref-4).`,
      },
    },
    {
      heading: "3. Learning from missed goals: hindsight",
      paragraphs: [
        r`Suppose an arm should slide a puck to any target $g \in \mathcal{G}$, or stack three blocks. A distance bonus often fails here, because the straight line leads *through* a wall or a closed drawer [6](#ref-6), [7](#ref-7). A **sparse** reward has no loopholes: $r(s, a, g) = 0$ if $\|ag(s') - g\|_2 \le \epsilon_{\text{tol}}$, and $-1$ otherwise. Here $ag(s')$ is the **achieved goal**, for example the place where the puck really ended up.`,
        r`The difficulty is that almost every early attempt misses. All steps get $-1$, and the critic cannot tell good actions from bad ones. **Hindsight experience replay (HER)** [6](#ref-6) uses an idea that people know well. *You aimed at one target and hit another place. So now you know how to hit that other place.* It needs a critic $Q_\phi(s, a, g)$ that takes the goal as an additional input, a **universal value function approximator (UVFA)** [5](#ref-5).`,
        r`After a failed attempt $\tau = (s_0, a_0, s_1, \dots, s_T)$ aimed at $g$, HER stores the original steps in $\mathcal{D}$. It then replays the same steps with **new goals** $g'$, chosen among the places that were reached during $\tau$ [6](#ref-6), [7](#ref-7). There are three ways to choose them:`,
      ],
      list: [
        "**`final`:** take the place where the attempt ended, $g' = ag(s_T)$. The whole attempt then becomes a successful example of reaching that place.",
        "**`future` ($k = 4$, best in practice):** for each step $t$, choose $k$ random later times $t' \\in \\{t+1, \\dots, T\\}$ of the same attempt, set $g' = ag(s_{t'})$ and compute the reward again, $r' = \\text{compute\\_reward}(ag(s_{t+1}), g')$. This gives examples for near and distant goals [6](#ref-6).",
        "**`episode`:** choose $g'$ anywhere in the same attempt. Some of these places lie in the past and may not be reachable from step $t$ if the motion cannot be undone.",
      ],
    },
    {
      diagram: {
        id: "rrl-4-3",
        caption:
          "A pusher misses its goal in every attempt (red paths). Relabeling takes places that the puck reached later as new goals (green), so some steps now count as successes. Compare the strategies: without relabeling the success rate stays low, and Future gives the best result. The curves are a simplified model.",
      },
    },
    {
      paragraphs: [
        "The following PyTorch program builds a training batch with the `future` strategy (`k=4`) and trains two TD3-style critics that know the goal [5](#ref-5), [6](#ref-6), [7](#ref-7). About 80% of the goals are replaced, and the reward is computed after the replacement:",
      ],
      code: {
        language: "python",
        content: `import torch
import torch.nn.functional as F

def sample_her_future_batch(episodes, batch_size=256, k_future=4, tol=0.05):
    """Sample transitions and relabel 80% (k/(k+1)) of goals with future achieved states."""
    her_prob = k_future / (k_future + 1.0)
    obs, ag_next, act, g_batch = [], [], [], []

    for _ in range(batch_size):
        ep = episodes[torch.randint(len(episodes), (1,)).item()]
        T = len(ep["obs"]) - 1
        t = torch.randint(T, (1,)).item()
        if torch.rand(1).item() < her_prob and t < T - 1:
            t_fut = torch.randint(t + 1, T + 1, (1,)).item()
            g = ep["ag"][t_fut]  # virtual goal achieved later in same rollout
        else:
            g = ep["g"][t]       # original desired goal

        obs.append(ep["obs"][t])
        ag_next.append(ep["ag"][t + 1])
        act.append(ep["act"][t])
        g_batch.append(g)

    obs_t = torch.stack(obs)
    ag2_t = torch.stack(ag_next)
    act_t = torch.stack(act)
    g_t = torch.stack(g_batch)
    # Recompute exact sparse goal-conditioned reward after relabeling
    dist = torch.norm(ag2_t - g_t, dim=-1, keepdim=True)
    rew_t = -(dist > tol).float()  # 0.0 on goal hit, -1.0 otherwise
    return obs_t, act_t, rew_t, g_t

def uvfa_critic_step(q1, q2, q1_targ, q2_targ, actor_targ,
                     obs, act, rew, obs2, g, gamma=0.98):
    sg = torch.cat([obs, g], dim=-1)
    sg2 = torch.cat([obs2, g], dim=-1)
    with torch.no_grad():
        a2 = actor_targ(sg2)
        q_targ = torch.min(q1_targ(sg2, a2), q2_targ(sg2, a2))
        y = rew + gamma * q_targ
    return F.mse_loss(q1(sg, act), y) + F.mse_loss(q2(sg, act), y)`,
      },
    },
    {
      expandables: [
        {
          kind: "reading",
          title: "Goals as inputs, and the limits of hindsight",
          subtitle: "Why hindsight is exact when the physics is deterministic, and needs corrections when chance plays a role",
          papers: [
            {
              authors: "Tom Schaul, Daniel Horgan, Karol Gregor, David Silver",
              year: "2015",
              title: "Universal Value Function Approximators (UVFA)",
              venue: "ICML 2015",
              takeaway: "Showed that one network V(s, g) can estimate values for goals it has never seen, by representing states and goals separately.",
            },
            {
              authors: "Matthias Plappert, Marcin Andrychowicz, Alex Ray, et al.",
              year: "2018",
              title: "Multi-Goal Reinforcement Learning: Challenging Robotics Environments",
              venue: "arXiv:1802.09464",
              takeaway: "Showed HER on pushing, sliding and pick-and-place with a Fetch arm, and on turning objects in a many-fingered Shadow hand.",
            },
          ],
        },
      ],
    },
    {
      quiz: {
        question:
          "Why does the `future` strategy ($k=4$) work better than `final` for long tasks, and why must `r = compute_reward(ag_next, g_relabeled)` be computed again when sampling?",
        answer:
          "`final` only teaches how to reach $ag_T$, the place at the very end. `future` also gives $r=0$ for places a few steps ahead, at every distance $t' - t$ along the path. The reward must be computed again because the stored $-1$ refers to the *old* goal $g$. For the new goal $g'$ the same step may be a success [6](#ref-6), [7](#ref-7).",
      },
    },
    {
      heading: "4. Training grounds with rising difficulty",
      paragraphs: [
        r`HER helps when the goals can be reached. It does not help if the robot falls over at once, like an untrained four-legged robot on $24\text{ cm}$ stairs covered with rubble [8](#ref-8). It falls within $0.3\text{ s}$ and learns nothing about walking.`,
        r`In *Learning to Walk in Minutes* [8](#ref-8), Rudin et al. borrowed an idea from computer games: levels. A **curriculum** is a sequence of tasks with rising difficulty. Imagine a training ground of $6 \times 6$ squares. The stairs get higher from left to right, and the ground gets rougher from bottom to top. Every robot begins near the easiest square $(0, 0)$ and moves on by simple rules:`,
      ],
      list: [
        r`**Up:** a robot that covers at least $80\%$ of its square during an attempt moves one level up ($c \leftarrow c + 1$).`,
        r`**Down:** one that covers less than $50\%$ moves one level down ($c \leftarrow c - 1$). It then trains again where some attempts succeed and others fail, because that is where it can learn.`,
        r`**Back to all levels:** a robot that has finished the hardest level $(C_{\max})$ is sent to a random level. In this way the policy does not forget how to walk on flat ground [8](#ref-8), [9](#ref-9).`,
      ],
    },
    {
      diagram: {
        id: "rrl-4-4",
        caption:
          "The numbers count robots on each square of the training ground. With the up-and-down rule, the 36 robots climb from easy to hard ground as they improve. If all start on the hardest square, they stand on level 10 from the beginning but almost always fail there and learn next to nothing (dashed red line). The curves come from a simplified model with illustrative numbers.",
      },
    },
    {
      expandables: [
        {
          kind: "reading",
          title: "Choosing the difficulty automatically",
          subtitle: "How training time can be directed to tasks that are neither too easy nor too hard",
          papers: [
            {
              authors: "Nikita Rudin, David Hoeller, Philipp Reist, Marco Hutter",
              year: "2022",
              title: "Learning to Walk in Minutes Using Massively Parallel Deep Reinforcement Learning",
              venue: "CoRL 2022",
              takeaway: "Trained ANYmal robots on stairs and slopes in under 20 minutes on one GPU, with 4,096 parallel simulations and an adaptive terrain grid.",
            },
            {
              authors: "Minqi Jiang, Edward Grefenstette, Tim Rocktäschel",
              year: "2021",
              title: "Prioritized Level Replay (PLR)",
              venue: "ICML 2021",
              takeaway: "Extended the idea: levels are chosen more often when their estimated learning potential is high, measured by the size of the TD error or GAE.",
            },
          ],
        },
      ],
    },
    {
      heading: "5. Assembly learned backwards",
      paragraphs: [
        r`Now a task that needs precision instead of balance: a steel cylinder has to enter a hole with only $0.2\text{ mm}$ of radial clearance [10](#ref-10). Starting $15\text{ cm}$ above it, random wrist movements find the hole with a probability of less than $10^{-5}$.`,
        r`Florensa et al. [10](#ref-10) turned the problem around with **reverse curriculum generation**, here called a **reverse-reset funnel**. It is like learning a piece of music from the last bar backwards. The first attempts start **at the goal** $s_g$, with the peg already $90\%$ inside, where even clumsy actions succeed $80\%$ of the time.`,
        r`Once the success rate passes a threshold, for example $75\%$, the starting positions are spread out a little further by small random movements. In the formula, $\Sigma_0(k)$ describes how widely the starts are spread at stage $k$. It grows only after enough successes:`,
      ],
      equations: [
        r`\Sigma_0(k+1) = \begin{cases} \Sigma_0(k) + \Delta \Sigma & \text{if } \widehat{P}_{\text{succ}}(\Sigma_0(k)) \ge 0.75 \\ \Sigma_0(k) & \text{otherwise} \end{cases}`,
      ],
    },
    {
      paragraphs: [
        r`Such a threshold matters [10](#ref-10). If the starts spread on a fixed schedule, say every 5 epochs, they can move faster than the policy learns. The success rate then collapses, and the robot is back where it began: almost no rewards.`,
      ],
    },
    {
      diagram: {
        id: "rrl-4-5",
        caption:
          "The dashed area shows where the peg starts. With the check, the area grows only while the success rate from there is high enough (dashed line at 75%). Without the check it grows too fast and success drops. Starting far away from the beginning, the arm almost never succeeds. The curves are a simplified model.",
      },
    },
    {
      expandables: [
        {
          kind: "math",
          title: "Why working backwards saves so many attempts",
          subtitle: "From an exponential search to a chain of short steps",
          paragraphs: [
            r`Suppose a random search in $d$ dimensions has to hit a target of radius $\epsilon$ from a distance $L$. It needs about $O((L/\epsilon)^d)$ attempts. For a full pose in space, $d=6$, this number is enormous. Now divide the way into $K = L/\Delta$ short stages. In each stage the robot only has to reach the *next* one, which it already masters. The effort then grows with the number of stages, $O((L/\Delta) \cdot (\Delta/\epsilon)_{\text{local}})$, and no longer exponentially [10](#ref-10):`,
          ],
          equations: [
            r`N_{\text{forward}} \sim \left(\frac{L}{\epsilon}\right)^d \quad \longrightarrow \quad N_{\text{reverse}} \sim \frac{L}{\Delta} \cdot N_{\text{local}}(\ge 75\%)`,
          ],
        },
      ],
    },
    {
      quiz: {
        question:
          r`A robot learns to insert a USB-C plug by a reverse-reset funnel. At $2\text{ mm}$ offset it succeeds in 88% of the attempts. The script then jumps to $25\text{ mm}$, and success drops to 35%. What should the program do?`,
        answer:
          r`Stop spreading the starts, or go back a little, towards $6\text{ mm}$, until the success rate passes $75\%$ again. The jump broke the chain: the new starts no longer lead into states that the robot already masters, so the critic has nothing to build on [10](#ref-10).`,
      },
    },
    {
      heading: "6. Curiosity, and the problem of the noisy TV",
      paragraphs: [
        r`Sometimes there is no known goal position and no simulator that can start at the goal. Think of a mobile robot in an unknown building, looking for a hidden object. Here we can add a bonus for discovering something new, an **intrinsic reward**: $r^{\text{total}}_t = r^{\text{ext}}_t + \beta\, r^{\text{int}}_t$. The first part comes from the task, the second from curiosity [11](#ref-11), [12](#ref-12), [13](#ref-13).`,
        r`One idea is to reward surprise, as in the **intrinsic curiosity module (ICM)** [12](#ref-12). A network $\hat{f}_\theta(\phi(s_t), a_t)$ predicts what the robot will see next, $\phi(s_{t+1})$. The larger the prediction error $\|\hat{f}_\theta(\phi(s_t), a_t) - \phi(s_{t+1})\|^2$, the larger the bonus. This works until the robot meets a **noisy TV**: a flickering screen, rippling water or a loose sensor cable [13](#ref-13). Nobody can predict random flicker, so the error never becomes small, and the robot stays in front of the screen.`,
        r`**Random network distillation (RND)** [13](#ref-13) asks a different question. It creates a network $f_{\text{rand}}(s_{t+1})$ with random weights that are never changed. A second network $\hat{f}_\theta(s_{t+1})$ learns to imitate it, but only on states that the robot has visited. Where the imitation is still poor, the robot has rarely been. The bonus is this imitation error:`,
      ],
      equations: [
        r`r^{\text{RND}}_t(s_{t+1}) = \big\| \hat{f}_\theta(s_{t+1}) - f_{\text{rand}}(s_{t+1}) \big\|_2^2`,
      ],
    },
    {
      paragraphs: [
        r`The difference is that $r^{\text{RND}}$ depends **only on what the robot sees now**, $s_{t+1}$, and not on a prediction of the future from $s_t, a_t$. The screen may flicker at random, but for each picture the fixed network gives one definite answer. The more pictures the robot sees, the better $\hat{f}_\theta$ imitates $f_{\text{rand}}$, and the bonus **falls towards zero**. The robot loses interest and moves on to rooms it has not seen [13](#ref-13), [14](#ref-14).`,
      ],
    },
    {
      diagram: {
        id: "rrl-4-6",
        caption:
          "Four rooms, one with a flickering screen and one with a treasure. With a bonus for prediction errors, the robot stays near the screen and explores little. With the random network, the bonus at the screen fades and the robot finds the treasure. Without curiosity it explores little too. The curves are a simplified model.",
      },
    },
    {
      heading: "The methods side by side",
      table: {
        rows: [
          [
            "Method",
            "Where the signal comes from",
            "Is the best policy unchanged?",
            "Random events (noisy TV)",
            "Good for",
          ],
          [
            "Sparse reward only",
            "Success of the task",
            r`Yes ($\pi^*_M$)`,
            "No problem",
            "Simple, short tasks",
          ],
          [
            "Free-form bonus $F(s)$",
            "Distance or another rule of thumb",
            "**No** (loops and tricks [2](#ref-2))",
            "Sensitive",
            "Avoid unless checked for loops",
          ],
          [
            "Potential-based bonus [1](#ref-1)",
            r`$\gamma \Phi(s') - \Phi(s)$`,
            r`**Yes** ($\pi^*_{M'} \equiv \pi^*_M$)`,
            "No change",
            "Safe hints that speed up learning",
          ],
          [
            "HER [6](#ref-6)",
            "New goals $ag_{t'}$ that were reached",
            "Yes, if $T$ is deterministic",
            "Needs a correction",
            "Pushing and picking with many goals",
          ],
          [
            "Terrain levels [8](#ref-8)",
            r`$\ge 80\% / <50\%$ of the distance`,
            "Kept at the highest level",
            "Robust",
            "Walking robots in parallel simulation",
          ],
          [
            "Reverse funnel [10](#ref-10)",
            r`Starts $\Sigma_0(k)$ spread from the goal`,
            "Kept once the starts are complete",
            r`Needs the $\ge 75\%$ check`,
            "Assembly with sub-millimetre tolerance",
          ],
          [
            "Prediction error (ICM) [12](#ref-12)",
            r`$\|\hat{f}(s,a)-\phi(s')\|^2$`,
            r`In the limit $\beta\to 0$`,
            "**Trapped by a noisy TV** [13](#ref-13)",
            "Curiosity in predictable worlds",
          ],
          [
            "Random network (RND) [13](#ref-13)",
            r`$\|\hat{f}(s') - f_{\text{rand}}(s')\|^2$`,
            r`In the limit $\hat{f}\to f_{\text{rand}}$`,
            "**Not trapped by one noisy TV**",
            "Exploring rooms with rare rewards",
          ],
        ],
      },
    },
    {
      expandables: [
        {
          kind: "reading",
          title: "After RND: short-term memory, and rewards written by language models",
          subtitle: "Two later ideas: remembering what was seen in the present attempt, and letting a language model write the reward program",
          papers: [
            {
              authors: "Adrià Puigdomènech Badia, Pablo Sprechmann, Alex Vitvitskyi, Daniel Guo, Bilal Piot, et al.",
              year: "2020",
              title: "Never Give Up: Learning Directed Exploration Strategies (NGU)",
              venue: "ICLR 2020",
              takeaway: "Combined the long-term novelty of RND with a memory of the present attempt, so that the robot neither revisits places within one attempt nor loses interest over time.",
            },
            {
              authors: "Yecheng Jason Ma, William Liang, Guanzhi Wang, De-An Huang, Osbert Bastani, Dinesh Jayaraman, Yuke Zhu, Linxi Fan, Anima Anandkumar",
              year: "2024",
              title: "Eureka: Human-Level Reward Design via Coding Large Language Models",
              venue: "ICLR 2024",
              takeaway: "A language model wrote and improved reward programs, tested in Isaac Gym. Its rewards beat those of human experts on dexterous hand tasks.",
            },
          ],
        },
      ],
    },
    {
      quiz: {
        question:
          r`A light flickers at random. Why does the bonus $r^{\text{RND}}(s_{t+1}) = \|\hat{f}_\theta(s_{t+1}) - f_{\text{rand}}(s_{t+1})\|^2$ fade in front of it, while the prediction error $\|\hat{f}(s_t, a_t) - s_{t+1}\|^2$ does not?`,
        answer:
          r`The prediction asks what comes next ($s_t, a_t \mapsto s_{t+1}$), and a random light has many possible answers. Even the best predictor keeps an error equal to the variance $\operatorname{Var}(s_{t+1}|s_t, a_t) > 0$. RND asks what the fixed network says about the present picture ($s_{t+1} \mapsto f_{\text{rand}}(s_{t+1})$). That question has one answer, which $\hat{f}_\theta$ can learn, so the error goes towards zero [13](#ref-13), [14](#ref-14).`,
      },
    },
    {
      heading: "What to remember",
      paragraphs: [
        r`A reward can fail in two ways: it can be tricked, or it can never be found. Potential-based hints $F = \gamma \Phi(s') - \Phi(s)$ speed up learning without changing the best policy $\pi^*$ [1](#ref-1). Bounded reward curves together with a penalty on $\Delta a_t$ keep the motors calm [4](#ref-4), [8](#ref-8). HER turns missed goals into lessons [6](#ref-6), [7](#ref-7). Terrain levels on a $6 \times 6$ grid and reverse funnels with a $75\%$ check turn a hard task into a staircase [8](#ref-8), [10](#ref-10). RND explores unknown rooms without staring at a noisy TV [13](#ref-13).`,
        "So far, our robots knew their full state $s_t$ and lived in one simulator with fixed physics. Reality is less kind: cameras see only a part, friction and mass differ from the simulation, and crashes are not allowed. **Chapter 4.5** first looks at the networks themselves, and **Chapter 5** then takes the step from simulation to the real robot.",
      ],
    },
  ],
  references: [
    {
      id: 1,
      authors: "Andrew Y. Ng, Daishi Harada, Stuart Russell",
      year: "1999",
      title: "Policy Invariance Under Reward Transformations: Theory and Application to Reward Shaping",
      venue: "ICML 1999",
      note: "Proved which additional rewards never change the best policy: differences of a potential, F(s,a,s') = γΦ(s') - Φ(s).",
    },
    {
      id: 2,
      authors: "Dario Amodei, Chris Olah, Jacob Steinhardt, Paul Christiano, John Schulman, Dan Mané",
      year: "2016",
      title: "Concrete Problems in AI Safety",
      venue: "arXiv:1606.06565",
      note: "A clear overview of what can go wrong when a goal is not described well.",
    },
    {
      id: 3,
      authors: "Jørgen Randløv, Preben Alstrøm",
      year: "1998",
      title: "Learning to Drive a Bicycle Using Reinforcement Learning and Shaping",
      venue: "ICML 1998",
      note: "An early example of a learner that rode a bicycle in circles to collect reward.",
    },
    {
      id: 4,
      authors: "Joonho Lee, Jemin Hwangbo, Lorenz Wellhausen, Vladlen Koltun, Marco Hutter",
      year: "2020",
      title: "Learning quadrupedal locomotion over challenging terrain",
      venue: "Science Robotics 2020",
      note: "Combined speed, smooth actions, joint torque and power in one reward, and used the result on a real robot.",
    },
    {
      id: 5,
      authors: "Tom Schaul, Daniel Horgan, Karol Gregor, David Silver",
      year: "2015",
      title: "Universal Value Function Approximators",
      venue: "ICML 2015",
      note: "Introduced value networks that receive the goal as an additional input, V(s, g).",
    },
    {
      id: 6,
      authors: "Marcin Andrychowicz, Filip Wolski, Alex Ray, Jonas Schneider, Rachel Fong, Peter Welinder, Bob McGrew, Josh Tobin, Pieter Abbeel, Wojciech Zaremba",
      year: "2017",
      title: "Hindsight Experience Replay",
      venue: "NeurIPS 2017",
      note: "Turned failures into useful examples by pretending afterwards that the state reached was the goal.",
    },
    {
      id: 7,
      authors: "Matthias Plappert, Marcin Andrychowicz, Alex Ray, Bob McGrew, Bowen Baker, Glenn Powell, Jonas Schneider, Josh Tobin, Maciek Chociej, Peter Welinder, Vikash Kumar, Wojciech Zaremba",
      year: "2018",
      title: "Multi-Goal Reinforcement Learning: Challenging Robotics Environments and Requests for Research",
      venue: "arXiv:1802.09464",
      note: "Published simulated tasks with a robot arm and a hand for testing HER.",
    },
    {
      id: 8,
      authors: "Nikita Rudin, David Hoeller, Philipp Reist, Marco Hutter",
      year: "2022",
      title: "Learning to Walk in Minutes Using Massively Parallel Deep Reinforcement Learning",
      venue: "CoRL 2022",
      note: "Made the ground harder for robots that succeed in a simulator with thousands of robots, and easier for the others.",
    },
    {
      id: 9,
      authors: "Minqi Jiang, Edward Grefenstette, Tim Rocktäschel",
      year: "2021",
      title: "Prioritized Level Replay",
      venue: "ICML 2021",
      note: "Chose those training environments more often from which there was still much to learn.",
    },
    {
      id: 10,
      authors: "Carlos Florensa, David Held, Markus Wulfmeier, Michael Zhang, Pieter Abbeel",
      year: "2017",
      title: "Reverse Curriculum Generation for Reinforcement Learning",
      venue: "CoRL 2017",
      note: "Started close to the goal and moved the starting point away step by step, for example for inserting a peg.",
    },
    {
      id: 11,
      authors: "Marc Bellemare, Sriram Srinivasan, Georg Ostrovski, Tom Schaul, David Saxton, Remi Munos",
      year: "2016",
      title: "Unifying Count-Based Exploration and Intrinsic Motivation",
      venue: "NeurIPS 2016",
      note: "Counted visits to states that never repeat exactly, by means of a density model.",
    },
    {
      id: 12,
      authors: "Deepak Pathak, Pulkit Agrawal, Alexei A. Efros, Trevor Darrell",
      year: "2017",
      title: "Curiosity-driven Exploration by Self-supervised Prediction (ICM)",
      venue: "ICML 2017",
      note: "Used the error of a prediction as a reward for curiosity.",
    },
    {
      id: 13,
      authors: "Yuri Burda, Harrison Edwards, Amos Storkey, Oleg Klimov",
      year: "2019",
      title: "Exploration by Random Network Distillation (RND)",
      venue: "ICLR 2019",
      note: "Measured novelty by comparing with a fixed random network, which avoids being trapped by pure noise.",
    },
    {
      id: 14,
      authors: "Adrià Puigdomènech Badia, Pablo Sprechmann, Alex Vitvitskyi, Daniel Guo, Bilal Piot, Steven Kapturowski, Olivier Tieleman, Martín Arjovsky, Alexander Pritzel, Andew Bolt, Charles Blundell",
      year: "2020",
      title: "Never Give Up: Learning Directed Exploration Strategies (NGU)",
      venue: "ICLR 2020",
      note: "Combined novelty over the whole training with novelty within one attempt.",
    },
    {
      id: 15,
      authors: "Yecheng Jason Ma, William Liang, Guanzhi Wang, De-An Huang, Osbert Bastani, Dinesh Jayaraman, Yuke Zhu, Linxi Fan, Anima Anandkumar",
      year: "2024",
      title: "Eureka: Human-Level Reward Design via Coding Large Language Models",
      venue: "ICLR 2024",
      note: "Let a language model write and improve rewards, which were often better than those written by people.",
    },
    {
      id: 16,
      authors: "OpenAI, Marcin Andrychowicz, Bowen Baker, Maciek Chociej, Rafal Jozefowicz, Bob McGrew, Jakub Pachocki, Arthur Petron, et al.",
      year: "2020",
      title: "Learning Dexterous In-Hand Manipulation",
      venue: "IJRR 2020",
      note: "Trained a robot hand in simulation to turn a cube, and transferred the skill to the real hand.",
    },
    {
      id: 17,
      authors: "Rui Wang, Joel Lehman, Jeff Clune, Kenneth O. Stanley",
      year: "2019",
      title: "Paired Open-Ended Trailblazer (POET): Endlessly Generating Increasingly Complex and Diverse Learning Environments and Their Solutions",
      venue: "GECCO 2019",
      note: "Let the obstacles and the walkers develop together, so that learning does not get stuck.",
    },
    {
      id: 18,
      authors: "A. Rupam Mahmood, Dmytro Korenkevych, Gautham Vasan, William Ma, James Bergstra",
      year: "2018",
      title: "Benchmarking Reinforcement Learning Algorithms on Real-World Robots",
      venue: "CoRL 2018",
      note: "Examined how sensitive learning on real robots is to the size of rewards, smooth actions and resets.",
    },
  ],
};
