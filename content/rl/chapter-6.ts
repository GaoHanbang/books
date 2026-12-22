import type { Chapter } from "@/lib/types";

const r = String.raw;

export const rrlChapter6: Chapter = {
  slug: "chapter-6-model-based-rl",
  number: "6",
  title: "Learning a Model of the World",
  summary:
    "A real robot cannot practise a movement 40 million times. This chapter shows how a robot can learn a model of its world and practise in imagination, why imagination drifts away from reality, and how it can still be used safely and quickly.",
  published: "Dec 8, 2026",
  updated: "Dec 22, 2026",
  futureRef:
    r`When you read about a new world model, ask three questions. Which of the four ways does it use its model: pure planning, a planner as teacher, extra training data, or planning inside the policy [1](#ref-1)? How does it prevent the $O(\epsilon_m H^2)$ growth of errors from misleading it [5](#ref-5), [13](#ref-13)? And is it fast enough for a control step of $20\text{ ms}$ ($50\text{ Hz}$) [10](#ref-10), [12](#ref-12)?`,
  introLiterature: {
    summary:
      "Seven works on learning a model of the world and using it, from early ideas to robots that learn within hours.",
    papers: [
      {
        id: 1,
        authors: "Joshua Achiam (OpenAI)",
        year: "2018",
        title: "Spinning Up in Deep Reinforcement Learning — Part 2: Kinds of RL Algorithms",
        venue: "OpenAI Spinning Up",
        url: "https://spinningup.openai.com/en/latest/spinningup/rl_intro2.html",
        note: "A free course that sorts model-based methods into four groups: pure planning, expert iteration, data augmentation, and planning loops inside policies.",
      },
      {
        id: 2,
        authors: "Richard S. Sutton",
        year: "1991",
        title: "Dyna, an Integrated Architecture for Learning, Planning, and Reacting",
        venue: "ACM SIGART Bulletin",
        note: "Introduced Dyna: a learned model creates short imagined experiences, which are mixed with real ones to train an ordinary learner.",
      },
      {
        id: 3,
        authors: "Marc Peter Deisenroth, Carl Edward Rasmussen",
        year: "2011",
        title: "PILCO: A Model-Based and Data-Efficient Approach to Policy Search",
        venue: "ICML 2011",
        note: "Used Gaussian processes to calculate with the uncertainty of the model, and balanced a pole on a cart after less than 20 seconds of real experience.",
      },
      {
        id: 4,
        authors: "Kurtland Chua, Roberto Calandra, Rowan McAllister, Sergey Levine",
        year: "2018",
        title: "Deep Reinforcement Learning in a Handful of Trials using Probabilistic Dynamics Models (PETS)",
        venue: "NeurIPS 2018",
        url: "https://arxiv.org/abs/1805.12114",
        note: "Combined several probabilistic networks with planning at every step, and matched SAC with 10–100x fewer real attempts.",
      },
      {
        id: 5,
        authors: "Michael Janner, Justin Fu, Marvin Zhang, Sergey Levine",
        year: "2019",
        title: "When to Trust Your Model: Model-Based Policy Optimization (MBPO)",
        venue: "NeurIPS 2019",
        url: "https://arxiv.org/abs/1906.08253",
        note: "Showed that short imagined branches of k steps, starting from real states, are safer than long ones from the start $s_0$.",
      },
      {
        id: 9,
        authors: "Danijar Hafner, Jurgis Pasukonis, Jimmy Ba, Timothy Lillicrap",
        year: "2023",
        title: "Mastering Diverse Domains through World Models (DreamerV3)",
        venue: "Nature 2025 / arXiv:2301.04104",
        url: "https://arxiv.org/abs/2301.04104",
        note: "One method with one fixed setting learns from images or body sensors in many different tasks, by imagining in a compact latent space.",
      },
      {
        id: 12,
        authors: "Nicklas Hansen, Hao Su, Xiaolong Wang",
        year: "2023",
        title: "TD-MPC2: Scalable, Robust World Models for Continuous Control",
        venue: "ICLR 2024",
        url: "https://arxiv.org/abs/2310.16828",
        note: "Dropped the reconstruction of images. It plans 6 steps ahead in a compact latent space and lets a critic $Q(z_H, a_H)$ judge the rest.",
      },
    ],
  },
  sections: [
    {
      paragraphs: [
        "*Before you move a sofa through a narrow door, you turn it in your mind. A few imagined attempts save a lot of lifting. Robots can do this too, if they have learned how the world reacts. But imagination has a weakness we all know: the further we dream ahead, the less it has to do with reality.*",
      ],
    },
    {
      heading: "What this chapter covers",
      paragraphs: [
        "In Chapter 5 thousands of simulated robots practised in parallel, because the simulator computed $100{,}000$ steps per second. A real arm in a kitchen has no reset button and no $4{,}096$ copies. Every hour of practice costs time and wears the machine [10](#ref-10), [17](#ref-17).",
        r`**Model-based reinforcement learning** uses the few real attempts to learn a model $p_\phi$ of how the world reacts. The robot then practises in **imagination**, or plans with the model before it moves [1](#ref-1), [4](#ref-4), [9](#ref-9), [12](#ref-12). The danger is that small errors add up. If each imagined step is $2\%$ wrong, a long imagined path soon leaves reality, and the robot may learn something that works only in its dream [5](#ref-5), [13](#ref-13).`,
        "First we sort the methods into four groups [1](#ref-1). Then we look at how errors grow, and why short imagined paths help [5](#ref-5). Section 3 plans with several models at once and asks where they disagree [3](#ref-3), [4](#ref-4), [6](#ref-6), [7](#ref-7). Section 4 uses this disagreement as a warning [13](#ref-13), [14](#ref-14).",
        "Sections 5 and 6 present two modern systems. **DreamerV3** imagines in a compact space of its own [9](#ref-9), [10](#ref-10), and **TD-MPC2** combines short planning with a critic [11](#ref-11), [12](#ref-12). At the end we compare how much computing time and how much real practice each method needs.",
      ],
    },
    {
      heading: "1. Four ways to use a model of the world",
      paragraphs: [
        r`"Model-based" can mean quite different things. The course *Spinning Up* [1](#ref-1) distinguishes four ways to use a model $\hat{s}_{t+1} \sim p_\phi(\cdot \mid s_t, a_t)$, which predicts the next state from the present state and action:`,
      ],
      list: [
        r`**1. Pure planning (MPC, PETS).** There is no learned policy $\pi_\theta$. At every step $t$ the robot imagines many action sequences over $H$ steps, with a search method such as **CEM** [7](#ref-7) or **MPPI** [6](#ref-6). It carries out only the first action $a_t^{(0)}$ of the best plan, looks at the new state $s_{t+1}$, and plans again [4](#ref-4), [17](#ref-17). This is called **model predictive control (MPC)**.`,
        r`**2. The planner as teacher (AlphaZero).** A slow, thorough search finds good moves, $\pi_{\text{plan}}(a \mid s)$. A fast network $\pi_\theta(a \mid s)$ learns to imitate them, and in turn makes the next search better [15](#ref-15).`,
        r`**3. Extra training data (Dyna, MBPO).** An ordinary learner such as SAC, TD3 or Q-learning also receives imagined steps. They are collected in a second memory $\mathcal{D}_{\text{model}}$ and start from states that were really visited [2](#ref-2), [5](#ref-5).`,
        "**4. Planning inside the policy (MuZero, DreamerV3, TD-MPC2).** Model, critic and planning are trained together as one system. The robot learns from imagined paths [9](#ref-9), or looks a few steps ahead and lets a critic judge the rest [11](#ref-11), [12](#ref-12), [16](#ref-16).",
      ],
      expandables: [
        {
          kind: "reading",
          title: "Four works behind the four groups",
          subtitle: "From early reinforcement learning to programs that master chess and Go",
          papers: [
            {
              authors: "Joshua Achiam (OpenAI)",
              year: "2018",
              title: "Spinning Up in Deep Reinforcement Learning — Part 2: Kinds of RL Algorithms",
              venue: "OpenAI Spinning Up",
              url: "https://spinningup.openai.com/en/latest/spinningup/rl_intro2.html",
              takeaway: "Sorted model-based methods into pure planning, expert iteration, data augmentation (Dyna) and embedded planning.",
            },
            {
              authors: "Richard S. Sutton",
              year: "1991",
              title: "Dyna, an Integrated Architecture for Learning, Planning, and Reacting",
              venue: "ACM SIGART Bulletin",
              takeaway: "Showed that learning from imagined steps as well as real ones needs far less real experience, without any search while acting.",
            },
            {
              authors: "David Silver, Thomas Hubert, Julian Schrittwieser, et al.",
              year: "2018",
              title: "A general reinforcement learning algorithm that masters chess, shogi, and Go through self-play (AlphaZero)",
              venue: "Science 2018",
              takeaway: "The planner as teacher: networks guide a tree search, and the results of the search train better networks.",
            },
            {
              authors: "Julian Schrittwieser, Ioannis Antonoglou, Thomas Hubert, et al.",
              year: "2020",
              title: "Mastering Atari, Go, Chess and Shogi by Planning with a Learned Model (MuZero)",
              venue: "Nature 2020 / arXiv:1911.08265",
              url: "https://arxiv.org/abs/1911.08265",
              takeaway: "Learned a compact model that predicts only what matters for the value, and searched directly in this space without reconstructing the board.",
            },
          ],
        },
      ],
    },
    {
      heading: "2. Why long dreams go wrong, and short ones help",
      paragraphs: [
        r`Suppose we have $10{,}000$ real steps and learn a model $p_\phi(s_{t+1} \mid s_t, a_t)$ from them. Its average error for a single step is $\epsilon_m = \mathbb{E}[D_{\text{TV}}(p_\phi(\cdot \mid s,a) \,\|\, p^*(\cdot \mid s,a))]$, the distance between predicted and real outcomes. Why not simply train PPO inside this model, from $s_0$ to $s_{1000}$?`,
        r`Think of walking with your eyes closed. After one step you know quite well where you are. After fifty, a small error in every step has added up. For a learned model it is even worse. The imagined state $\hat{s}_k$ drifts away from the real data $\mathcal{D}_{\text{env}}$, and there the model is less accurate, so the error of a step grows from $\epsilon_m$ to about $O(k \epsilon_m)$. Over $H$ steps the total error grows with the *square* of the length.`,
        "Janner et al. [5](#ref-5) described this for their method **MBPO** (model-based policy optimization). The first line below bounds the real result from below by the imagined one minus an error, and gives the quadratic growth for long paths. The second line is the bound for short imagined paths of $k$ steps:",
      ],
      equations: [
        r`\eta[\pi] \;\ge\; \hat{\eta}_{\text{branch}}[\pi] - C\!\left(\epsilon_m,\, \epsilon_\pi,\, k,\, \gamma\right), \qquad \text{long horizon from } s_0: \; |\eta - \hat{\eta}| = O\!\left(\frac{\epsilon_m}{(1-\gamma)^2}\right) \;\sim\; O(\epsilon_m H^2)`,
        r`\text{MBPO branched return error (horizon } k\text{):} \qquad |\eta[\pi] - \hat{\eta}_k[\pi]| \;\le\; \frac{2 r_{\max}}{(1-\gamma)}\!\left[\frac{\gamma^{k+1}\epsilon_\pi}{1-\gamma} + \gamma^k \epsilon_\pi + \frac{\epsilon_m}{1-\gamma}\big(1 - \gamma^k\big)\right]`,
      ],
    },
    {
      paragraphs: [
        r`Here $\eta[\pi]$ is the true average reward, and $\hat{\eta}_k[\pi]$ the one estimated from imagined branches of $k$ steps that start at real states $s_t \in \mathcal{D}_{\text{env}}$. The error of the model is $\epsilon_m$. The number $\epsilon_\pi = \max_s D_{\text{TV}}(\pi \,\|\, \pi_{\mathcal{D}})$ measures how much the policy has changed since the stored data were collected.`,
        r`The solution follows from the formula [5](#ref-5). Do not imagine $H = 1000$ steps from the start. Take many *real* states and imagine only a few steps from each, $k = 1 \to 15$. SAC then learns from these imagined steps. At the beginning the model is poor ($\epsilon_m = 0.08$), and a single step is best, $k^* = 1$ [2](#ref-2). With more real data the error shrinks, for example to $0.015$, and longer branches pay off. For the simulated one-legged hopper, the authors let $k$ grow from $1$ to $15$; for other robots they stayed at $k=1$. On the four-legged Ant, MBPO reached after $300{,}000$ real steps what SAC needed $3$ million for [5](#ref-5).`,
      ],
      expandables: [
        {
          kind: "math",
          title: "Finding the best length of an imagined branch",
          subtitle: "Old data on one side, model errors on the other",
          paragraphs: [
            r`Why not always use $k = 1$? The start of each branch comes from old data, collected with an earlier policy $\pi_{\mathcal{D}}$. Only the $k$ imagined steps follow the new policy $\pi$. The error from old data therefore *shrinks* with longer branches, like $\gamma^k \epsilon_\pi$. The error of the model *grows* with the length, about like $k \epsilon_m$.`,
            r`The sum of the two is a curve in the shape of a U. Setting its slope to zero gives the best length $k^*$ below. It becomes larger when the model gets better, that is, when $\epsilon_m$ falls compared with $\epsilon_\pi$ [5](#ref-5):`,
          ],
          equations: [
            r`\mathcal{E}(k) \approx \underbrace{c_1 \, \gamma^k \, \epsilon_\pi}_{\text{replay policy-shift bias}} + \underbrace{c_2 \, k \, \epsilon_m}_{\text{model compounding error}} \quad \Longrightarrow \quad k^* \approx \frac{1}{\ln(1/\gamma)} \ln\!\left(\frac{c_1 \ln(1/\gamma)\,\epsilon_\pi}{c_2\,\epsilon_m}\right)_+`,
          ],
        },
      ],
    },
    {
      diagram: {
        id: "rrl-6-1",
        caption:
          "Left: with all 20 steps imagined at once, the paths spread away from the real movement (green). Short branches from real states (blue) stay close to it. Right: old data (gold) and model errors (red) add up to the total error (blue). Make the model better or the policy change larger, and the best length grows. The numbers are illustrative.",
      },
    },
    {
      quiz: {
        question:
          r`After more practice, the model used in MBPO makes only half the error per step ($\epsilon_m \to \epsilon_m / 2$). Should the imagined branches become longer or shorter?`,
        answer:
          r`**Longer.** With a better model, an imagined path can go further from a real state before the model error outweighs the error from old data, $\epsilon_\pi$. Longer branches show SAC the consequences of actions over more steps [5](#ref-5).`,
      },
    },
    {
      heading: "3. Asking several models at once",
      paragraphs: [
        "How can a robot know whether its model can be trusted at a certain place? Two methods gave important answers, **PILCO** [3](#ref-3) for small problems and **PETS** [4](#ref-4) for larger ones:",
      ],
      list: [
        r`**PILCO, a model that knows its limits.** Deisenroth and Rasmussen [3](#ref-3) used **Gaussian processes**, $s_{t+1} - s_t \sim \mathcal{GP}(0, k_\theta)$. They give a prediction together with a range of uncertainty, and both can be carried forward through all steps by calculation, which also gives the gradient $\nabla_\theta J$. A pole on a cart was balanced after less than $20\text{ s}$ of real data. But the effort grows as $O(N^3)$ with the number of data points, and the method reaches its limit at about $N \approx 2{,}000$ points and $8$ joints.`,
        r`**PETS, five models and many samples.** Chua et al. [4](#ref-4) used $B = 5$ neural networks $\{(\mu_{\theta_b}, \Sigma_{\theta_b})\}_{b=1}^B$ instead, each trained on a slightly different selection of the data. Such a group is called an **ensemble**. It copes with millions of data points and robots with many joints.`,
      ],
    },
    {
      paragraphs: [
        "An ensemble can tell two kinds of uncertainty apart [4](#ref-4). **Aleatoric** uncertainty is real chance, such as noise in a sensor. **Epistemic** uncertainty is lack of knowledge: the models have seen no data here, so they disagree. It is like asking five people for the way. If all of them hesitate because the traffic is unpredictable, that is chance. If they point in five directions, they do not know the place.",
        "The first line splits the total variance into these two parts. The second is the planning rule MPPI: the new plan is an average of all tried plans, in which cheaper plans get larger weights $w_k$:",
      ],
      equations: [
        r`\hat{s}_{t+1}^{(b)} \sim \mathcal{N}\!\big(\mu_{\theta_b}(s_t, a_t),\; \Sigma_{\theta_b}(s_t, a_t)\big), \qquad \text{Var}(\hat{s}_{t+1}) = \underbrace{\frac{1}{B}\sum_{b=1}^B \Sigma_{\theta_b}}_{\text{aleatoric (sensor/process noise)}} + \underbrace{\frac{1}{B}\sum_{b=1}^B \big(\mu_{\theta_b} - \bar{\mu}\big)^2}_{\text{epistemic (missing data!)}}`,
        r`\text{MPPI update:} \quad a_{t:t+H-1}^{(i+1)} = \sum_{k=1}^K w_k \, \tilde{a}_{t:t+H-1}^{(k)}, \qquad w_k = \frac{\exp\!\big(-J^{(k)} / \lambda\big)}{\sum_{j=1}^K \exp\!\big(-J^{(j)} / \lambda\big)}`,
      ],
    },
    {
      paragraphs: [
        r`In the first formula, $\Sigma_{\theta_b}(s_t, a_t)$ is the noise that each model predicts; more data cannot remove it. The disagreement $(\mu_{\theta_b} - \bar{\mu})^2$ shrinks where data are added.`,
        r`For planning, PETS tries many action sequences. Each is imagined several times with different models ($P$ particles; the variants are called **TS-$\infty$** and **TS-1**), which gives an average cost $J^{(k)}$. The **cross-entropy method (CEM)** keeps the $E$ best sequences and draws new ones around them [7](#ref-7). **Model predictive path integral control (MPPI)** uses all $K$ sequences, weighted by $\exp(-J^{(k)}/\lambda)$ [6](#ref-6). The temperature $\lambda$ decides how strongly the best ones are favoured. The robot then carries out the first action $a_t^{(0)}$.`,
      ],
      expandables: [
        {
          kind: "math",
          title: "Keeping the best, or weighting all?",
          subtitle: "What CEM and MPPI do when there are two good ways around an obstacle",
          paragraphs: [
            r`**CEM** [7](#ref-7) sorts $K$ action sequences $a_{0:H-1}^{(k)}$ by their result, keeps the best $E$ (for example $10\%$) and computes a new mean and spread $(\mu_{\text{new}}, \sigma_{\text{new}}^2)$. Suppose there is a way to the left and a way to the right of an obstacle. The average of both leads straight into the obstacle. Or the spread $\sigma$ shrinks too early around one of them.`,
            r`**MPPI** [6](#ref-6) follows from a principle: find a distribution of plans with low cost that does not move too far from the previous one. The formula below gives the result. All plans count, with weights $w_k \propto \exp(R^{(k)}/\lambda)$, often with a fixed or slowly falling noise $\sigma$. The commands change smoothly from step to step, and the method has proved itself at $50\text{ Hz}$ on real vehicles and arms.`,
          ],
          equations: [
            r`\min_{q} \; \mathbb{E}_{\tilde{a} \sim q}[J(\tilde{a})] + \lambda \, \text{KL}\!\big(q \,\|\, p_{\text{prior}}\big) \quad \Longrightarrow \quad q^*(a_{0:H-1}) \propto p_{\text{prior}}(a_{0:H-1}) \exp\!\big(-J(a_{0:H-1})/\lambda\big)`,
          ],
        },
      ],
    },
    {
      diagram: {
        id: "rrl-6-2",
        caption:
          "A robot plans a way from left to right. The bars show how much each imagined path counts, and the blue line is their average. With the obstacle a little above the direct way, the plan passes below it. Now drag the obstacle down to the middle of the way: paths above and below cancel out, and the average leads straight through the obstacle, although no single good path does.",
      },
    },
    {
      quiz: {
        question:
          r`Imagine a single network that predicts only one average next state $\bar{\mu}$. The robot could pass an obstacle on the left or on the right. Why do the many samples of PETS help here?`,
        answer:
          "The average of \"left\" and \"right\" is a path through the obstacle that nobody would take, and a single number says nothing about risk. With $B=5$ models and many samples, left and right remain separate possibilities. Where the models disagree strongly, the robot sees that it is entering unknown territory and can avoid it [4](#ref-4).",
      },
    },
    {
      heading: "4. When the model promises too much",
      paragraphs: [
        r`Suppose we train a policy $\pi_\theta$ inside a single learned model $\hat{p}_\phi$. The training looks for the highest reward, wherever it is. Far from the real data, at some place $(s_{\text{ood}}, a_{\text{ood}})$, the network can only guess, and somewhere it will wrongly guess a reward of $+100$. The policy goes exactly there. This is called **model exploitation**. (OOD stands for *out of distribution*, outside the data.)`,
        "You would be suspicious of an offer that sounds too good and comes from someone you do not know. **MOPO** [13](#ref-13) and **MOReL** [14](#ref-14) teach the robot the same suspicion. They subtract a penalty from the predicted reward, and the penalty is large wherever the models of the ensemble are uncertain:",
      ],
      equations: [
        r`\tilde{r}_{\text{MOPO}}(s, a) = \hat{r}_\phi(s, a) - \beta \, u(s, a), \qquad u_{\text{max-std}}(s, a) = \max_{b=1\dots B} \big\|\Sigma_{\theta_b}(s, a)\big\|_F \;\; \text{or} \;\; \big\|\mu_{\theta_b}(s, a) - \bar{\mu}(s, a)\big\|_2`,
      ],
    },
    {
      paragraphs: [
        r`$\hat{r}_\phi(s,a)$ is the predicted reward, $u(s,a)$ the uncertainty of the $B$ models, and $\beta > 0$ says how cautious the robot should be. Where there are many real data, the models agree, $u \approx 0$, and hardly anything is subtracted: $\tilde{r} \approx \hat{r}$. Far away from the data they disagree, and $-\beta u(s,a)$ makes the false promise unattractive. The policy stays where the predictions are reliable [13](#ref-13), [14](#ref-14).`,
      ],
      expandables: [
        {
          kind: "reading",
          title: "Being pessimistic on purpose",
          subtitle: "Three works on using a learned model without being misled by it",
          papers: [
            {
              authors: "Tianhe Yu, Garrett Thomas, Lantao Yu, Stefano Ermon, James Zou, Sergey Levine, Chelsea Finn, Tengyu Ma",
              year: "2020",
              title: "MOPO: Model-based Offline Policy Optimization",
              venue: "NeurIPS 2020 / arXiv:2005.13239",
              url: "https://arxiv.org/abs/2005.13239",
              takeaway: "Showed that a reward reduced by the model's uncertainty is a cautious estimate: the true result is at least as good.",
            },
            {
              authors: "Rahul Kidambi, Aravind Rajeswaran, Praneeth Netrapalli, Thorsten Joachims",
              year: "2020",
              title: "MOReL: Model-Based Offline Reinforcement Learning",
              venue: "NeurIPS 2020 / arXiv:2005.05951",
              url: "https://arxiv.org/abs/2005.05951",
              takeaway: "Ends an imagined path with a penalty as soon as the models disagree more than a given limit.",
            },
            {
              authors: "Anusha Nagabandi, Gregory Kahn, Ronald S. Fearing, Sergey Levine",
              year: "2018",
              title: "Neural Network Dynamics for Model-Based Deep Reinforcement Learning with Model-Free Fine-Tuning",
              venue: "ICRA 2018 / arXiv:1708.02596",
              url: "https://arxiv.org/abs/1708.02596",
              takeaway: "Used planning with a learned model to get a good first policy quickly, and then improved it without the model.",
            },
          ],
        },
      ],
    },
    {
      diagram: {
        id: "rrl-6-5",
        caption:
          "The green curve is the true reward. The model (dashed red) is accurate near the real data on the left but promises a false peak on the right. The caution β lowers the promise where data are missing (blue). The policy tries all actions and keeps the best one (point). Set β to zero, and it falls for the false peak. How large must β be before the false peak is the lower one?",
      },
    },
    {
      quiz: {
        question:
          r`What goes wrong if the caution $\beta$ in MOPO is set ten times too high on a robot arm that is still learning?`,
        answer:
          "Then every small novelty is punished, even near the goal, where there are simply fewer data so far. The arm stops exploring and stays with the movements it already knows [13](#ref-13).",
      },
    },
    {
      heading: "5. Dreaming in a compact space: DreamerV3",
      paragraphs: [
        r`PETS, MBPO and MOPO need a short list of numbers $s_t \in \mathbb{R}^n$ that describes the state. A robot with a camera has millions of pixels, and predicting them all, step by step, is hopeless. We do not dream of every pixel either; we imagine "the cup falls off the table".`,
        "**PlaNet** [8](#ref-8) and **DreamerV3** [9](#ref-9) learn such a summary and imagine only the summary. This is a **latent space**. Their model is called a **recurrent state-space model (RSSM)**, and its state $(h_t, z_t)$ has several features:",
      ],
      list: [
        r`**A memory:** $h_t = f_\phi(h_{t-1}, z_{t-1}, a_{t-1})$, computed by a GRU (Chapter 4.5), keeps what happened earlier and can no longer be seen.`,
        "**A part for chance:** $z_t$ consists of **32 choices with 32 options each** ($1{,}024$ numbers, mostly zero). Distinct outcomes, such as \"falls left\" and \"falls right\", can then be kept apart. For the gradient, the choice is treated as if it were smooth (**straight-through gradient**) [9](#ref-9).",
        r`**Two views that must agree:** the encoder $q_\phi(z_t \mid h_t, x_t)$ sees the camera image $x_t$. The predictor $p_\phi(\hat{z}_t \mid h_t)$ has to guess $z_t$ *without* seeing it. Training brings both together. As soon as the difference is below a small amount, $\max(1\text{ nat}, \text{KL})$, it is left alone (**free bits**) [9](#ref-9).`,
        r`**Compressed numbers:** rewards can be as small as $10^{-2}$ or as large as $10^4$. The function $\text{symlog}(x) = \text{sign}(x)\ln(|x|+1)$ compresses them to a similar size, and $\text{symexp}(y) = \text{sign}(y)(e^{|y|}-1)$ undoes this. **One fixed setting** then works for Atari games, walking robots and Minecraft [9](#ref-9).`,
      ],
    },
    {
      paragraphs: [
        "The first line shows one imagined step: update the memory, guess the next state, choose an action. No camera image is needed. The second line repeats the compression and its inverse:",
      ],
      equations: [
        r`\text{RSSM unroll (imagination):} \quad h_{t+1} = f_\phi(h_t, \hat{z}_t, a_t), \quad \hat{z}_{t+1} \sim p_\phi(\hat{z}_{t+1} \mid h_{t+1}), \quad a_t \sim \pi_\theta(\cdot \mid h_t, \hat{z}_t)`,
        r`\text{symlog}(x) = \text{sign}(x)\ln(|x| + 1), \qquad \text{symexp}(y) = \text{sign}(y)\big(\exp(|y|) - 1\big)`,
      ],
    },
    {
      paragraphs: [
        r`**DayDreamer** [10](#ref-10) brought this to real robots without any simulator. One program moves the robot at $20\text{–}50\text{ Hz}$. At the same time, another one on a graphics card improves the model and practises in dreams of $H=15$ steps, with $\text{TD}(\lambda)$ values as in Chapter 1. A four-legged Unitree A1 learned to roll over, stand up and walk in about **1 hour** of real time. Arms (UR5 and xArm) learned to pick and place objects from camera images in 8 to 10 hours [10](#ref-10).`,
      ],
      expandables: [
        {
          kind: "math",
          title: "Training the model and learning from dreams",
          subtitle: "Two careful halves of a loss, and values computed backwards through a dream",
          paragraphs: [
            r`A simple loss $D_{\text{KL}}(q_\phi \| p_\phi)$ would allow a bad compromise: the encoder $q_\phi$ could become as uninformative as the early predictions $p_\phi$ and ignore the camera. DreamerV3 therefore splits the loss in two. The **dynamics loss** ($\beta_{\text{dyn}} = 0.5$) moves mainly the predictor towards the encoder, and the weaker **representation loss** ($\beta_{\text{rep}} = 0.1$) moves the encoder. The symbol $\text{sg}(\cdot)$ marks the side that is held fixed, and both losses stop at $1.0\text{ nat}$.`,
            r`In a dream of 15 steps $(h_\tau, \hat{z}_\tau)$, the value $V_\lambda$ is computed from the end to the beginning (last formula), where $\hat{c}_\tau$ says whether the attempt continues. The actor then follows its gradient $\nabla_\theta V_\lambda$, scaled so that large and small rewards have a similar effect [9](#ref-9).`,
          ],
          equations: [
            r`\mathcal{L}_{\text{dyn}} = \max\!\big(1,\, D_{\text{KL}}[\text{sg}(q_\phi) \,\|\, p_\phi]\big), \qquad \mathcal{L}_{\text{rep}} = \max\!\big(1,\, D_{\text{KL}}[q_\phi \,\|\, \text{sg}(p_\phi)]\big)`,
            r`V_\lambda(s_\tau) = \hat{r}_\tau + \gamma \hat{c}_\tau \Big[(1-\lambda) v_\psi(s_{\tau+1}) + \lambda V_\lambda(s_{\tau+1})\Big]`,
          ],
        },
      ],
    },
    {
      diagram: {
        id: "rrl-6-4",
        caption:
          "Fifteen imagined states, computed without any camera image. The values are passed back from the last state to the first (green). Change the size of the rewards from 0.01 to 10,000. Without compression, the correction of the critic grows in step with the rewards, to thousands. With compression (symlog) it stays below about 0.2 for large rewards; small rewards are hardly changed.",
      },
    },
    {
      quiz: {
        question:
          "Why does DreamerV3 compress its values with `symlog(x)`, and not simply rescale them by their running mean and spread?",
        answer:
          "A running mean changes suddenly when the robot discovers its first large reward, and the critic must then relearn everything. `symlog` is a fixed rule. It keeps the sign, maps $(-\\infty, \\infty) \\to (-\\infty, \\infty)$, and compresses numbers from $10^{-2}$ to $10^4$ in the same way from the first day to the last [9](#ref-9).",
      },
    },
    {
      heading: "6. Short planning with a wise critic: TD-MPC2",
      paragraphs: [
        r`DreamerV3 learns its summary by trying to redraw the camera image $\hat{x}_t$ from $(h_t, z_t)$. But $90\%$ of the pixels, such as wallpaper, shadows and the table, have nothing to do with grasping a mug. Drawing them well costs effort without helping the task.`,
        r`**TD-MPC** [11](#ref-11) and **TD-MPC2** [12](#ref-12) leave the drawing out. They belong to the fourth group of Section 1. Their compact state $z_t = h_\theta(s_t)$ only has to be good for three predictions:`,
      ],
      list: [
        r`**What comes next:** $z_{t+1} = d_\theta(z_t, a_t)$ predicts the next compact state. It is compared with the encoding of the real next observation, $\text{sg}(h_{\theta^-}(s_{t+1}))$, not with an image.`,
        r`**What it is worth:** $\hat{r}_\theta(z_t, a_t)$ predicts the next reward, and $\hat{Q}_\theta(z_t, a_t)$, a group of critics, the long-term value. A policy $\pi_\theta(z_t)$ is learned as well.`,
        r`**What to do:** MPPI imagines only $H = 3\text{–}6$ steps, starting from suggestions of the policy $\pi_\theta$. At the end of this short look-ahead, the critic adds its estimate of everything that follows, $\gamma^H \hat{Q}_\theta(z_H, \pi_\theta(z_H))$ [11](#ref-11), [12](#ref-12).`,
      ],
    },
    {
      paragraphs: [
        "The value of a plan is therefore the sum of the imagined rewards and the critic's estimate at the end:",
      ],
      equations: [
        r`J_{\text{TD-MPC2}}(a_{t:t+H-1}) = \sum_{\tau=0}^{H-1} \gamma^\tau \, \hat{r}_\theta(z_{t+\tau}, a_{t+\tau}) + \gamma^H \, \hat{Q}_\theta\!\big(z_{t+H},\; \pi_\theta(z_{t+H})\big)`,
      ],
    },
    {
      paragraphs: [
        r`The last term makes a great difference. Imagine a robot in a dead end shaped like a U, with the goal behind the wall. The way out takes $25$ steps. A planner that looks only $5$ steps ahead sees no improvement anywhere and stays. The critic $\hat{Q}_\theta$ has learned from experience that leaving the dead end pays off. With its help, $5$ steps of planning are enough, and this can fit into a control step of $20\text{ ms}$ ($50\text{ Hz}$) [12](#ref-12). The program shows such a planner:`,
      ],
      code: {
        language: "python",
        content: `import torch

@torch.no_grad()
def tdmpc2_plan(model, s_t, H: int = 5, num_samples: int = 512, num_elites: int = 64,
                iters: int = 6, temp: float = 0.5, gamma: float = 0.99):
    """TD-MPC2 latent MPPI planner with policy proposals & terminal Q(z_H, a_H) bootstrap."""
    z0 = model.encode(s_t)                                  # (1, latent_dim)
    act_dim = model.act_dim
    # Imagine num_pi plans by following the learned policy pi_theta
    num_pi = 24
    z = z0.expand(num_pi, -1)
    pi_actions = []
    for h in range(H):
        a_h = model.pi(z)                                   # sampled action, (num_pi, act_dim)
        pi_actions.append(a_h)
        z = model.dynamics(z, a_h)
    pi_actions = torch.stack(pi_actions, dim=1)             # (num_pi, H, act_dim)

    mean = torch.zeros(H, act_dim, device=z0.device)
    std = torch.full((H, act_dim), 0.5, device=z0.device)

    for _ in range(iters):
        eps = torch.randn(num_samples, H, act_dim, device=z0.device)
        actions = torch.clamp(mean.unsqueeze(0) + std.unsqueeze(0) * eps, -1.0, 1.0)
        actions[:num_pi] = pi_actions                       # the policy's plans compete as well
        z = z0.expand(num_samples, -1)
        returns = torch.zeros(num_samples, device=z0.device)
        discount = 1.0
        for h in range(H):
            a_h = actions[:, h]
            returns += discount * model.reward(z, a_h)
            z = model.dynamics(z, a_h)                      # decoder-free SimNorm step
            discount *= gamma
        # The critic judges everything after the last imagined step
        a_H = model.pi(z)
        returns += discount * model.Q_min(z, a_H)
        # Elite MPPI importance weighting (softmax over top-K returns)
        vals, idx = torch.topk(returns, num_elites, dim=0)
        elite_acts = actions[idx]
        w = torch.softmax(temp * (vals - vals.max()), dim=0).view(-1, 1, 1)
        mean = (w * elite_acts).sum(dim=0)
        std = torch.sqrt((w * (elite_acts - mean.unsqueeze(0)).pow(2)).sum(dim=0)).clamp(0.05, 2.0)

    return mean[0]  # execute the first action, then plan again in the next step`,
      },
      expandables: [
        {
          kind: "math",
          title: "How the compact state is kept meaningful",
          subtitle: "A normalization called SimNorm, and predictions that force the state to carry information",
          paragraphs: [
            r`Without redrawing the image there is a danger. If the encoder always answered $h_\theta(s) \equiv 0$, the next state would be perfectly predictable and completely useless. TD-MPC2 prevents this in two ways. **SimNorm** divides the state $z \in \mathbb{R}^{L V}$ into $L$ groups of $V$ numbers and turns each group into positive numbers that add up to one ($\Delta^{V-1}$). And the state must also predict **rewards and values**, which an empty state could not do [12](#ref-12). The formula below shows SimNorm and the sum of the three losses:`,
          ],
          equations: [
            r`\text{SimNorm}(z) = \big[\text{softmax}(z_{1:V}),\;\dots,\;\text{softmax}(z_{(L-1)V+1:LV})\big], \qquad \mathcal{L}_{\text{TD-MPC2}} = \mathcal{L}_{\text{cons}} + \mathcal{L}_{\text{rew}} + \mathcal{L}_{\text{TD}}`,
          ],
        },
      ],
    },
    {
      diagram: {
        id: "rrl-6-3",
        caption:
          "A robot inside a wall shaped like a U; the goal is on the other side. When it plans alone, it looks only a few steps ahead and stays inside. With the critic it first moves away from the goal, leaves the U and reaches the goal. Try other look-ahead lengths and weights of the critic.",
      },
    },
    {
      quiz: {
        question:
          r`TD-MPC2 also learns a policy $\pi_\theta(z_t)$. Why does it still plan 5 steps ahead with MPPI at every moment, and not simply follow the policy, as SAC does?`,
        answer:
          r`The policy is a quick suggestion with small errors. Planning checks and improves it for exactly the present state $z_t$, using the predictions $d_\theta$ and $\hat{r}_\theta$, and can react to an obstacle at once. The critic $\hat{Q}_\theta(z_H, a_H)$ takes care of the distant future [11](#ref-11), [12](#ref-12).`,
      },
    },
    {
      heading: "7. Time to think and time to practise",
      paragraphs: [
        r`To choose a method for a real robot, ask for two numbers. **How many hours** can the robot practise until it succeeds in 90% of the attempts? And **is the computation finished in time**, within $\le 20\text{ ms}$ at $50\text{ Hz}$, or $\le 5\text{ ms}$ at $200\text{ Hz}$?`,
      ],
    },
    {
      diagram: {
        id: "rrl-6-6",
        caption:
          "Computing time per command (to the right) and hours of practice on the robot (upwards) for five methods. The best place is the lower left corner. Choose a weaker computer, more planning rounds or more joints, and see which methods miss the limit of 20 ms. The numbers are rough values for illustration.",
      },
    },
    {
      heading: "The methods side by side",
      table: {
        rows: [
          [
            "Method",
            "Group [1](#ref-1)",
            "What the model predicts",
            "How it acts",
            "Real practice",
            "Strengths and limits",
          ],
          [
            "PILCO [3](#ref-3)",
            "Policy learned through the model",
            "The state, with Gaussian processes",
            "Simple policy (<1 ms)",
            "Very little (seconds to minutes)",
            "Effort grows as $O(N^3)$; up to about 8 joints",
          ],
          [
            "PETS [4](#ref-4)",
            "1. Pure planning",
            "The state, with 5 networks",
            "CEM or MPPI (8–25 ms)",
            "Little (tens of minutes)",
            "Knows its uncertainty; slow with images",
          ],
          [
            "MBPO [5](#ref-5)",
            "3. Extra data (Dyna)",
            "The state, with an ensemble",
            "SAC policy (<1 ms)",
            "5–20x less than SAC",
            "Best branch length $k^*$ from theory; needs a state vector",
          ],
          [
            "MOPO [13](#ref-13)",
            "3. Extra data, cautious",
            r`The state, with penalty $-\beta u$`,
            "SAC policy (<1 ms)",
            "None, only recorded data",
            r`Not misled by false promises; depends on $\beta$`,
          ],
          [
            "DreamerV3 / DayDreamer [9](#ref-9), [10](#ref-10)",
            "4. Learning in imagination",
            "Latent state (RSSM) and images",
            "GRU and MLP policy (~2–4 ms)",
            "Little (1–10 hours)",
            "Learns directly from images; redrawing them costs effort",
          ],
          [
            "TD-MPC2 [12](#ref-12)",
            "4. Planning in latent space",
            "Latent state only (SimNorm)",
            "5 steps of MPPI and $Q(z_H,a_H)$ (~4–8 ms)",
            "Little (similar to Dreamer)",
            "No images redrawn; suited to many tasks",
          ],
        ],
      },
    },
    {
      heading: "What to remember",
      paragraphs: [
        r`A learned model saves real practice, but its errors grow quadratically, $O(\epsilon_m H^2)$, once it leaves the data [5](#ref-5), [13](#ref-13). Each method deals with this in its own way. MBPO imagines only short branches from real states [5](#ref-5). PETS and MOPO use the disagreement of 5 models to avoid unknown regions [4](#ref-4), [13](#ref-13). DreamerV3 imagines in a compact space, and DayDreamer showed that real robots can learn within hours [9](#ref-9), [10](#ref-10). TD-MPC2 plans a few steps ahead and lets the critic $\hat{Q}(z_H, a_H)$ judge the rest, fast enough for $50\text{ Hz}$ [12](#ref-12).`,
        "We now have the main tools of robot learning. The next chapters put them to work, first on robots with legs: **Chapter 7** is about balance, walking and falling. Learning from data that others have recorded follows in Chapter 9.",
      ],
    },
  ],
  references: [
    {
      id: 1,
      authors: "Joshua Achiam (OpenAI)",
      year: "2018",
      title: "Spinning Up in Deep Reinforcement Learning — Part 2: Kinds of RL Algorithms",
      venue: "OpenAI Spinning Up",
      url: "https://spinningup.openai.com/en/latest/spinningup/rl_intro2.html",
      note: "Overview of the kinds of reinforcement learning, with and without a model.",
    },
    {
      id: 2,
      authors: "Richard S. Sutton",
      year: "1991",
      title: "Dyna, an Integrated Architecture for Learning, Planning, and Reacting",
      venue: "ACM SIGART Bulletin",
      note: "Introduced the idea of mixing real experience with experience imagined by a model.",
    },
    {
      id: 3,
      authors: "Marc Peter Deisenroth, Carl Edward Rasmussen",
      year: "2011",
      title: "PILCO: A Model-Based and Data-Efficient Approach to Policy Search",
      venue: "ICML 2011",
      note: "Learned control tasks from very few attempts, with a model that knows its uncertainty.",
    },
    {
      id: 4,
      authors: "Kurtland Chua, Roberto Calandra, Rowan McAllister, Sergey Levine",
      year: "2018",
      title: "Deep Reinforcement Learning in a Handful of Trials using Probabilistic Dynamics Models (PETS)",
      venue: "NeurIPS 2018",
      url: "https://arxiv.org/abs/1805.12114",
      note: "Used several networks as a model and planned by trying many possible futures.",
    },
    {
      id: 5,
      authors: "Michael Janner, Justin Fu, Marvin Zhang, Sergey Levine",
      year: "2019",
      title: "When to Trust Your Model: Model-Based Policy Optimization (MBPO)",
      venue: "NeurIPS 2019",
      url: "https://arxiv.org/abs/1906.08253",
      note: "Showed when a model can be trusted, and used only short imagined paths that begin at real states.",
    },
    {
      id: 6,
      authors: "Grady Williams, Nolan Wagener, Brian Goldfain, Paul Drews, James M. Rehg, Byron Boots, Evangelos A. Theodorou",
      year: "2017",
      title: "Information Theoretic MPC for Model-Based Reinforcement Learning (MPPI)",
      venue: "IEEE ICRA 2017",
      note: "Planned with many random paths at once and averaged them according to their cost.",
    },
    {
      id: 7,
      authors: "Pieter-Tjerk de Boer, Dirk P. Kroese, Shie Mannor, Reuven Y. Rubinstein",
      year: "2005",
      title: "A Tutorial on the Cross-Entropy Method",
      venue: "Annals of Operations Research",
      note: "An introduction to the cross-entropy method, which improves plans by keeping the best ones.",
    },
    {
      id: 8,
      authors: "Danijar Hafner, Timothy Lillicrap, Ian Fischer, Ruben Villegas, David Ha, Honglak Lee, James Davidson",
      year: "2019",
      title: "Learning Latent Dynamics for Planning from Pixels (PlaNet)",
      venue: "ICML 2019",
      url: "https://arxiv.org/abs/1811.04551",
      note: "Learned a compact model of the world from images and planned with it.",
    },
    {
      id: 9,
      authors: "Danijar Hafner, Jurgis Pasukonis, Jimmy Ba, Timothy Lillicrap",
      year: "2023",
      title: "Mastering Diverse Domains through World Models (DreamerV3)",
      venue: "Nature 2025 / arXiv:2301.04104",
      url: "https://arxiv.org/abs/2301.04104",
      note: "Mastered many different tasks with the same settings, by learning in an imagined world.",
    },
    {
      id: 10,
      authors: "Philipp Wu, Alejandro Escontrela, Danijar Hafner, Pieter Abbeel, Ken Goldberg",
      year: "2022",
      title: "DayDreamer: World Models for Physical Robot Learning",
      venue: "CoRL 2022",
      url: "https://arxiv.org/abs/2206.14176",
      note: "Used Dreamer on real robots, which learned within about one hour (walking) to ten hours (grasping).",
    },
    {
      id: 11,
      authors: "Nicklas Hansen, Xiaolong Wang, Hao Su",
      year: "2022",
      title: "Temporal Difference Learning for Model Predictive Control (TD-MPC)",
      venue: "ICML 2022",
      url: "https://arxiv.org/abs/2203.04955",
      note: "Learned a model for planning only, without predicting images, and added a critic for the far future.",
    },
    {
      id: 12,
      authors: "Nicklas Hansen, Hao Su, Xiaolong Wang",
      year: "2023",
      title: "TD-MPC2: Scalable, Robust World Models for Continuous Control",
      venue: "ICLR 2024",
      url: "https://arxiv.org/abs/2310.16828",
      note: "Extended TD-MPC to many tasks and larger models.",
    },
    {
      id: 13,
      authors: "Tianhe Yu, Garrett Thomas, Lantao Yu, Stefano Ermon, James Zou, Sergey Levine, Chelsea Finn, Tengyu Ma",
      year: "2020",
      title: "MOPO: Model-based Offline Policy Optimization",
      venue: "NeurIPS 2020",
      url: "https://arxiv.org/abs/2005.13239",
      note: "Subtracted a penalty where the model is uncertain.",
    },
    {
      id: 14,
      authors: "Rahul Kidambi, Aravind Rajeswaran, Praneeth Netrapalli, Thorsten Joachims",
      year: "2020",
      title: "MOReL: Model-Based Offline Reinforcement Learning",
      venue: "NeurIPS 2020",
      url: "https://arxiv.org/abs/2005.05951",
      note: "Stopped imagined paths where several models disagree.",
    },
    {
      id: 15,
      authors: "David Silver, Thomas Hubert, Julian Schrittwieser, Ioannis Antonoglou, Matthew Lai, Arthur Guez, Marc Lanctot, Laurent Sifre, Dharshan Kumaran, Thore Graepel, Timothy Lillicrap, Karen Simonyan, Demis Hassabis",
      year: "2018",
      title: "A general reinforcement learning algorithm that masters chess, shogi, and Go through self-play",
      venue: "Science 2018",
      note: "Joined search and learning, and mastered chess, shogi and Go by playing against itself.",
    },
    {
      id: 16,
      authors: "Julian Schrittwieser, Ioannis Antonoglou, Thomas Hubert, Karen Simonyan, Laurent Sifre, Simon Schmitt, Arthur Guez, Edward Lockhart, Demis Hassabis, Thore Graepel, Timothy Lillicrap, David Silver",
      year: "2020",
      title: "Mastering Atari, Go, Chess and Shogi by Planning with a Learned Model (MuZero)",
      venue: "Nature 2020",
      url: "https://arxiv.org/abs/1911.08265",
      note: "Planned with a learned model that predicts only what matters for the decision.",
    },
    {
      id: 17,
      authors: "Anusha Nagabandi, Gregory Kahn, Ronald S. Fearing, Sergey Levine",
      year: "2018",
      title: "Neural Network Dynamics for Model-Based Deep Reinforcement Learning with Model-Free Fine-Tuning",
      venue: "IEEE ICRA 2018",
      url: "https://arxiv.org/abs/1708.02596",
      note: "Learned to walk within a short time with a model, and then improved without one.",
    },
  ],
};
