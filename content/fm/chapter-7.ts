import type { Chapter } from "@/lib/types";

// Foundation Models for Robots, Chapter 7.
// Covers controllable world models, RSSM, DreamerV3, TD-MPC2, JEPA / V-JEPA 2-AC,
// and epistemic uncertainty / model exploitation.

export const fmChapter7: Chapter = {
  slug: "chapter-7-latent-world-models",
  number: "7",
  title: "Imagining the future: world models in a compact form",
  published: "Nov 23, 2026",
  updated: "Dec 22, 2026",
  summary:
    "How a robot can learn to predict the results of its actions, plan with these predictions instead of trying everything in reality, and notice when its own predictions cannot be trusted.",
  futureRef:
    "The ideas of this chapter will last: a world model must depend on the action, it should separate memory from uncertainty, it need not redraw every pixel, and it must not be trusted where it has seen no data. Think of Fig 7.1 when a video generator is called a \"world model\", of Fig 7.5 when a changing background disturbs a model, and of Fig 7.6 when an imagined result looks too good.",
  introLiterature: {
    summary:
      "Six papers lead through this chapter: learning inside a dream, a memory with uncertainty (RSSM), one set of settings for many tasks, planning without redrawing images, predicting features instead of pixels, and caution where data is missing.",
    papers: [
      {
        id: 1,
        authors: "Ha, D. & Schmidhuber, J.",
        year: "2018",
        title: "World Models",
        venue: "NeurIPS 2018 (arXiv:1803.10122)",
        url: "https://arxiv.org/abs/1803.10122",
        note: "Divides a robot's mind into three parts: a network that compresses images, a memory that predicts, and a small controller that learns inside imagined episodes.",
      },
      {
        id: 2,
        authors: "Hafner, D., Lillicrap, T., Fischer, I., Villegas, R., Ha, D., Lee, H., & Davidson, J.",
        year: "2019",
        title: "Learning Latent Dynamics for Planning from Pixels (PlaNet)",
        venue: "ICML 2019 (arXiv:1811.04551)",
        url: "https://arxiv.org/abs/1811.04551",
        note: "Introduces the recurrent state-space model (RSSM), which joins a steady memory $h_t$ to an uncertain state $z_t$, and plans with it.",
      },
      {
        id: 5,
        authors: "Hafner, D., Pasukonis, J., Ba, J., & Lillicrap, T.",
        year: "2023",
        title: "Mastering Diverse Domains through World Models (DreamerV3)",
        venue: "Nature 2025 / arXiv:2301.04104",
        url: "https://arxiv.org/abs/2301.04104",
        note: "Works on many different tasks with the same settings, thanks to rescaled rewards, 32x32 discrete states and a balanced training loss.",
      },
      {
        id: 7,
        authors: "Hansen, N., Su, H., & Wang, X.",
        year: "2024",
        title: "TD-MPC2: Scalable, Robust World Models for Continuous Control",
        venue: "ICLR 2024 (arXiv:2310.16828)",
        url: "https://arxiv.org/abs/2310.16828",
        note: "Does without redrawing images. It learns only what is needed to predict rewards and values, and plans by trying many imagined movements.",
      },
      {
        id: 12,
        authors: "Assran, M., Bardes, A., Fan, D., Garrido, Q., Howes, R., Muckley, M., et al.",
        year: "2025",
        title: "V-JEPA 2: Self-Supervised Video Models Enable Understanding, Prediction and Planning",
        venue: "arXiv:2506.09985",
        url: "https://arxiv.org/abs/2506.09985",
        note: "Learns from internet video by predicting features instead of pixels, and then moves a robot towards a goal image without further training (V-JEPA 2-AC).",
      },
      {
        id: 15,
        authors: "Yu, T., Thomas, G., Yu, L., Ermon, S., Zou, J., Levine, S., Finn, C., & Ma, T.",
        year: "2020",
        title: "MOPO: Model-based Offline Policy Optimization",
        venue: "NeurIPS 2020 (arXiv:2005.13239)",
        url: "https://arxiv.org/abs/2005.13239",
        note: "Uses the disagreement between several models as a warning, so that a planner does not follow false predictions.",
      },
    ],
  },
  sections: [
    {
      paragraphs: [
        "*You want to take a mug from a crowded shelf. Before you move, you see in your mind what would happen: if you pull it straight out, it will knock over the glass; if you lift it first, it will pass. You did not have to break a glass to know this. This chapter gives robots a similar ability: to imagine the result of an action before doing it.*",
      ],
    },
    {
      heading: "What this chapter covers",
      paragraphs: [
        "The policies of Chapters 4 to 6 are **reactive**: an image goes in, a chunk of actions comes out. For simple picking and placing this is enough. It is not enough when contacts are delicate, space is tight or mistakes cannot be undone, for example when a glass may tip over. Learning from such mistakes on a real robot costs time, repairs and human help.",
        "A robot that can predict the results of its actions can try them in its imagination. This idea brings a new difficulty. No learned model is perfect, and a program that searches for the best plan will also find the *errors* of the model: blocks that jump, or rewards that do not exist. This is called **model exploitation**, and the last part of this chapter deals with it.",
        "You should know from earlier chapters how images become tokens and how policies produce actions. So far we asked which action looks good now. In this chapter we ask: *what happens next if I take this action instead of that one?*",
        "There are six steps:",
      ],
      list: [
        "What makes a prediction a **world model**, namely that it depends on the action [1](#ref-1).",
        "Why predicting pixels becomes blurred, and how the **recurrent state-space model (RSSM)** [2](#ref-2) avoids it.",
        "How **DreamerV3** [5](#ref-5) learns very different tasks with the same settings.",
        "Planning without redrawing images, with **TD-MPC2** [7](#ref-7) and the planner **MPPI** [8](#ref-8).",
        "Predicting features instead of pixels, with **V-JEPA 2-AC** [12](#ref-12).",
        "How the disagreement of **several models** [14](#ref-14), [15](#ref-15) and short predictions [13](#ref-13) protect a planner from errors.",
      ],
    },
    {
      heading: "1. What makes a model a world model",
      paragraphs: [
        "Imagine reaching for a mug on your desk. If you push it to the left, you see it slide towards the edge. If you lift it, you see it leave the table. You do not see one average film of a desk. You see a different future for each action you consider.",
        "Now let us train a network on recorded video, to predict the next image from the past images alone:",
      ],
    },
    {
      equations: [String.raw`p(o_{t+1} \mid o_{\le t})`],
    },
    {
      paragraphs: [
        "Here $o_t$ is the observation at step $t$ and $o_{\\le t}$ is everything seen so far. The formula is the probability of the next image. Suppose that in half of the recordings the arm pushes a cup to the left and in the other half lifts it. The model never learns which action is about to happen. It shows a blurred cup between both places, or chooses one future at random. It cannot answer the question \"what happens if I push left?\"",
        "A **world model** therefore also receives the actions $a_{t:t+H-1}$ for the next $H$ steps:",
      ],
    },
    {
      equations: [
        String.raw`p_\phi(o_{t+1} \mid o_{\le t},\; a_t) \qquad \Longrightarrow \qquad p_\phi(o_{t+1:t+H} \mid o_{\le t},\; a_{t:t+H-1})`,
      ],
    },
    {
      paragraphs: [
        "Again $o_{\\le t}$ is what the robot has seen, $a_t$ the planned action, $\\phi$ the learned parameters of the model, and $H$ the number of steps to look ahead. The left formula predicts one step, the right one $H$ steps. A different action *must* lead to a different future. Otherwise the model can show films, but it cannot help to decide [1](#ref-1), [16](#ref-16).",
        "**A puck on a table.** The puck lies at $(x_t, y_t) = (0.20, 0.00)\\text{ m}$. In the data it is pushed to the left ($\\Delta x = -0.15\\text{ m}$) as often as upwards ($\\Delta y = +0.15\\text{ m}$). A model without the action, trained with the squared error, predicts the average, $(\\hat{x}_{t+1}, \\hat{y}_{t+1}) = (0.125,\\; 0.075)\\text{ m}$. This is a diagonal movement that never occurred. A model $p_\\phi(s_{t+1} \\mid s_t, a_t)$ that knows the action predicts each case correctly.",
        "Such a model can help a robot in four ways:",
      ],
    },
    {
      table: {
        rows: [
          [
            "Use",
            "When it runs",
            "What it replaces",
            "Main risk",
          ],
          [
            "**Learning in the imagination**",
            "Before use, in the background",
            "Thousands of trials on a real robot",
            "The policy learns to use errors of the model",
          ],
          [
            "**Planning during the task**",
            "At every control step",
            "Decisions without looking ahead",
            "Takes too long ($> 50\\text{ ms}$)",
          ],
          [
            "**Producing training data**",
            "While data is prepared",
            "Hours of demonstrations by people",
            "Wrong contacts spoil the training",
          ],
          [
            "**Testing a policy**",
            "Before it is used on a robot",
            "Risky tests on a real robot",
            "Wrong success rates if the model is unlike reality",
          ],
        ],
      },
    },
    {
      diagram: {
        id: "fm-7-1",
        caption:
          "Drag the gold handle to change the direction and strength of the push. The blue path comes from a model that knows the push. The red cloud comes from a model that does not, and it grows with every step.",
      },
    },
    {
      expandables: [
        {
          kind: "math",
          title: "Going further: why a model without actions predicts an average",
          subtitle: "The squared error and the mean over all actions",
          paragraphs: [
            "Suppose the next observation is determined by the action, $o_{t+1} = F(o_t, a_t)$, and the recorded actions come from a distribution $\\pi_{\\beta}(a_t \\mid o_t)$ with several typical actions. We train a predictor without the action, $\\hat{o}_{t+1} = g_\\phi(o_t)$, with the squared error $\\mathcal{L}(\\phi) = \\mathbb{E}_{o_t, a_t}[\\|g_\\phi(o_t) - o_{t+1}\\|_2^2]$. Setting the derivative to zero gives the best possible predictor $g^*(o_t)$, the first formula.",
            "It is the **average over all recorded actions**, and this need not be a possible future. If people pass an obstacle on the left and on the right, the average goes through it. The second formula gives the error that remains: it is the spread of the results caused by the different actions. A model that knows the action, written $do(a_t)$, does not have this error. Only real randomness is left, and the model can compare the candidates $a_t^{(1)}, \\dots, a_t^{(N)}$.",
          ],
          equations: [
            String.raw`g^*(o_t) = \mathbb{E}_{a_t \sim \pi_\beta(\cdot \mid o_t)}\!\big[F(o_t, a_t)\big] = \int \pi_\beta(a_t \mid o_t)\, F(o_t, a_t)\, da_t`,
            String.raw`\operatorname{MSE}_{\text{passive}}(o_t) = \operatorname{Tr}\!\left(\operatorname{Cov}_{a_t \sim \pi_\beta}\!\big[F(o_t, a_t)\big]\right)`,
          ],
        },
      ],
      quiz: {
        question:
          "A team shows you a transformer trained on 10,000 hours of robot videos from kitchens. From a single image it produces 60 sharp future images, without receiving any robot commands. Can you use it to decide between grasping a handle and pushing a drawer?",
        answer:
          "Not directly. To decide, you compare several action sequences $a_{t:t+H-1}^{(1)}, a_{t:t+H-1}^{(2)}, \\dots$ and choose the one with the best predicted future. This is called *model predictive control* (MPC). A model $p(o_{t+1:t+H} \\mid o_{\\le t})$ without actions predicts the same for every candidate, so it cannot say what happens *if* you grasp or *if* you push. You have to add the actions as an input, or recover actions from the video, which is the subject of Chapter 8.",
      },
    },
    {
      heading: "2. A compact memory instead of pixels",
      paragraphs: [
        "Our model $p_\\phi(o_{t+1} \\mid o_{\\le t}, a_t)$ knows the action. The obvious way to look further ahead is to predict the next image $\\hat{o}_{t+1}$ pixel by pixel, feed it back as if it were a camera image, and repeat this for $H$ steps.",
        "This has two weaknesses. The first is **cost**. One colour image of $256 \\times 256$ pixels has $256 \\times 256 \\times 3 = 196{,}608$ numbers. Trying 500 movements of 20 steps each means drawing 10,000 images *for a single decision*. The second is **growing error**. Small mistakes at edges and in shadows are fed back and become larger. After five to ten images the scene is blurred. Most of the model's effort goes into the pattern of the carpet and not into the mug.",
        "The remedy is to predict in a small internal space. The **recurrent state-space model (RSSM)** was introduced with PlaNet [2](#ref-2) and used in the Dreamer models [3](#ref-3), [4](#ref-4), [5](#ref-5). It divides the state of the world into two parts: a steady **memory** $h_t$, which keeps facts over many steps, and a small **uncertain state** $z_t$, which represents what the robot cannot know for sure:",
      ],
    },
    {
      equations: [
        String.raw`h_t = f_\phi(h_{t-1},\; z_{t-1},\; a_{t-1})`,
        String.raw`\hat{z}_t \sim p_\phi(\hat{z}_t \mid h_t) \qquad \text{(prior: open-loop dreaming)}`,
        String.raw`z_t \sim q_\phi(z_t \mid h_t,\; o_t) \qquad \text{(posterior: grounded by observation)}`,
      ],
    },
    {
      paragraphs: [
        "The first line updates the memory $h_t$ with a recurrent network such as a GRU. It remembers, for example, that a bolt was put into a closed cup three seconds ago. The second line is the *prior*: what does the model *expect* from memory alone, without an image? The third line is the *posterior*: when a camera image $o_t$ arrives, it is combined with the memory $h_t$ into a better estimate $z_t$.",
        "As long as images arrive, the posterior $q_\\phi(z_t \\mid h_t, o_t)$ keeps the estimate close to reality, and the uncertainty $\\Sigma_t$ is small. Without images the model **imagines**: it draws $\\hat{z}_t \\sim p_\\phi(\\cdot \\mid h_t)$ and continues with $h_t = f_\\phi(h_{t-1}, \\hat{z}_{t-1}, a_{t-1})$. No pixels are drawn.",
"If something is unknown, for example whether the floor ahead is slippery or rough, the cloud of possible states becomes larger and may split into two. The next image makes it small again.",
        "**How much smaller is this?** Instead of $196{,}608$ numbers per step, an RSSM uses about $h_t \\in \\mathbb{R}^{512}$ and a discrete state $z_t$ with $32 \\times 32 = 1{,}024$ entries, together $1{,}536$ numbers. This is **128 times less**, and computing it is far cheaper than drawing images. How far the imagination has moved away from reality can be measured by the distance $\\operatorname{KL}(q_\\phi \\parallel p_\\phi)$ between posterior and prior, and by the size of the cloud, $\\operatorname{Tr}(\\Sigma_t)$.",
      ],
    },
    {
      diagram: {
        id: "fm-7-2",
        caption:
          "At first the robot sees the puck. Then the images stop and it has to rely on memory: the cloud of possible positions grows, since the ground may be slippery or rough. Switch the image at step 5 on and off to see its effect.",
      },
    },
    {
      expandables: [
        {
          kind: "reading",
          title: "Going further: from PlaNet to real robots",
          subtitle: "Four papers about learning in a compact memory",
          papers: [
            {
              authors: "Hafner, D. et al.",
              year: "2019",
              title: "Learning Latent Dynamics for Planning from Pixels (PlaNet)",
              venue: "ICML 2019",
              url: "https://arxiv.org/abs/1811.04551",
              takeaway:
                "Shows that a state with a steady and an uncertain part predicts better over several steps than either part alone.",
            },
            {
              authors: "Hafner, D. et al.",
              year: "2020",
              title: "Dream to Control: Learning Behaviors by Latent Imagination (Dreamer)",
              venue: "ICLR 2020",
              url: "https://arxiv.org/abs/1912.01603",
              takeaway:
                "Replaces planning at every step by a policy that learns from imagined episodes, with gradients that pass through the model.",
            },
            {
              authors: "Hafner, D. et al.",
              year: "2021",
              title: "Mastering Atari with Discrete World Models (DreamerV2)",
              venue: "ICLR 2021",
              url: "https://arxiv.org/abs/2010.02193",
              takeaway:
                "Uses $32\\times 32$ discrete states instead of continuous ones and balances the two parts of the training loss.",
            },
            {
              authors: "Wu, P., Escontrela, A., Hafner, D., Goldberg, K., & Abbeel, P.",
              year: "2022",
              title: "DayDreamer: World Models for Physical Robot Learning",
              venue: "CoRL 2022",
              url: "https://arxiv.org/abs/2206.14176",
              takeaway:
                "Trains Dreamer directly on real robots: a four-legged robot learned to walk in 1 hour and to cope with pushes in 10 minutes, without a simulator.",
            },
          ],
        },
      ],
      quiz: {
        question:
          "Why does an RSSM have *both* a steady memory $h_t$ and an uncertain state $z_t$, and not only one of them?",
        answer:
          "With $z_t$ alone, every fact would have to pass through a random step again and again, and exact memories would fade. With $h_t$ alone, the model could not represent that there are several possible futures, such as how a die will fall or whether the floor is slippery. Together, $h_t$ keeps the facts and $z_t$ represents what is uncertain and is corrected by each new image.",
      },
    },
    {
      heading: "3. DreamerV3: one set of settings for many tasks",
      paragraphs: [
        "Early world models were sensitive. Moving from video games to a robot arm meant weeks of adjusting settings. **DreamerV3** [5](#ref-5) uses one fixed set of settings for control tasks, navigation in 3D, real robots [19](#ref-19), and even for finding diamonds in the game Minecraft. Four technical ideas made this possible.",
        "**Idea 1: discrete states.** With continuous states, several possible futures are easily mixed into one. Like DreamerV2 [4](#ref-4), DreamerV3 describes the state by $32$ choices among $32$ options each ($1{,}024$ numbers). A share of $1\\%$ is spread evenly, so that no option ever has probability zero.",
"A random choice has no derivative, which training needs. The **straight-through estimator** solves this: the choice $z_t$ is used in the forward direction, and in the backward direction the training signal passes through the probabilities $q_\\phi$ as if there had been no choice.",
        "**Idea 2: balanced losses.** Training should bring the expectation $p_\\phi$ and the estimate $q_\\phi$ closer together, measured by $\\operatorname{KL}(q_\\phi \\parallel p_\\phi)$. There is an easy but useless solution: the estimate $q_\\phi$ ignores the image and simply repeats the untrained expectation (**posterior collapse**). DreamerV3 therefore splits the loss into two parts with a stop-gradient $\\operatorname{sg}(\\cdot)$, and leaves the first $1$ nat of difference free (*free bits*; a nat is a unit of information):",
      ],
    },
    {
      equations: [
        String.raw`\mathcal{L}_{\text{dyn}} = \max\!\big(1,\; \operatorname{KL}[\operatorname{sg}(q_\phi) \,\|\, p_\phi]\big), \qquad \mathcal{L}_{\text{rep}} = \max\!\big(1,\; \operatorname{KL}[q_\phi \,\|\, \operatorname{sg}(p_\phi)]\big)`,
        String.raw`\mathcal{L}_{\text{KL}} = \beta_{\text{dyn}}\,\mathcal{L}_{\text{dyn}} + \beta_{\text{rep}}\,\mathcal{L}_{\text{rep}}, \qquad \beta_{\text{dyn}} = 1,\; \beta_{\text{rep}} = 0.1`,
      ],
    },
    {
      paragraphs: [
        "The first loss moves the expectation towards the estimate, the second the estimate towards the expectation. With $\\beta_{\\text{dyn}} = 1$ and $\\beta_{\\text{rep}} = 0.1$, the expectation is pulled ten times more strongly. (The loss for the predictions has the weight $\\beta_{\\text{pred}} = 1.0$.) The $\\max(1, \\cdot)$ means that below $1\\text{ nat}$ there is no training signal. The state may always carry at least this much information about the image.",
        "**Idea 3: rescaled rewards.** One task gives rewards of about $10^{-3}$, another of $+10{,}000$. With the squared error, the training signal grows with $|y - \\hat{y}|$. It would be tiny in the first task (about $10^{-3}$) and enormous in the second (about $10^4$). DreamerV3 first compresses all values with the function **symlog**, whose inverse is **symexp**. It then predicts a distribution over fixed bins, where each value is shared between its two neighbouring bins (**twohot**):",
      ],
    },
    {
      equations: [
        String.raw`\operatorname{symlog}(x) = \operatorname{sign}(x)\ln(|x|+1), \qquad \operatorname{symexp}(y) = \operatorname{sign}(y)\big(\exp(|y|)-1\big)`,
      ],
    },
    {
      paragraphs: [
        "With numbers: for a fine touch, $\\operatorname{symlog}(0.001) = \\ln(1.001) \\approx 0.001$, so small values hardly change. For larger ones, $\\operatorname{symlog}(1) = \\ln(2) \\approx 0.693$, $\\operatorname{symlog}(100) \\approx 4.615$ and $\\operatorname{symlog}(10{,}000) \\approx 9.210$. A reward that is $10{,}000$ times larger becomes only $13.3$ times larger. With twohot bins and cross-entropy, the training signal can never exceed $\\sqrt{2}$ in length, whatever the scale of the reward.",
        "**Idea 4: learning inside the imagination.** When the world model works, DreamerV3 starts many short imagined episodes (typically $H = 15$ steps) from real situations. In these it trains a policy $\\pi_\\theta(a_t \\mid s_t)$, the *actor*, and an estimate $v_\\psi(s_t)$ of how good a situation is, the *critic*. The target for the critic, $V^\\lambda_t$, combines the imagined rewards $r_t$ with the critic's own estimates for later steps:",
      ],
    },
    {
      equations: [
        String.raw`V^\lambda_t = r_t + \gamma c_t \Big((1-\lambda)\,v_\psi(s_{t+1}) + \lambda\, V^\lambda_{t+1}\Big)`,
      ],
    },
    {
      paragraphs: [
        "Here $s_t = (h_t, z_t)$ is the state of the RSSM. The discount $\\gamma$ makes later rewards count less, and $c_t \\in (0,1)$ is the predicted probability that the episode continues. The number $\\lambda \\in [0, 1]$ decides how much to rely on the critic's estimate for the next step and how much on the imagined rewards further ahead.",
      ],
    },
    {
      diagram: {
        id: "fm-7-3",
        caption:
          "Choose the size of the reward, from a fine touch ($10^{-3}$) to walking ($10^4$). With the squared error (red) the training signal is tiny or enormous; with symlog and twohot (blue) it stays close to 1. The panel at the lower right shows the two balanced losses.",
      },
    },
    {
      expandables: [
        {
          kind: "math",
          title: "Going further: twohot prediction in detail",
          subtitle: "Why the training signal stays limited",
          paragraphs: [
            "DreamerV3 uses $K = 255$ evenly spaced bins $B = (b_1, \\dots, b_K)$ from $-20$ to $20$ on the symlog scale. For a target $x$ we compute $y = \\operatorname{symlog}(x)$ and find the two bins with $b_k \\le y < b_{k+1}$. The **twohot** vector $\\mathbf{w} \\in \\Delta^{K-1}$ shares the weight $1$ between these two bins, so that their weighted average is exactly $y$ (first formula).",
            "The second formula gives the loss and its derivative, $p_\\psi - w_j$. For every size of $x$, from $10^{-3}$ to $10^{4}$, its length is at most $\\|\\mathbf{p} - \\mathbf{w}\\|_2 \\le \\sqrt{2}$. To use the prediction, the average over the bins is transformed back: $\\hat{x} = \\operatorname{symexp}(\\sum_j p_\\psi(b_j \\mid s_t)\\, b_j)$. The distribution over the bins can also show that several results are possible.",
          ],
          equations: [
            String.raw`w_k = \frac{b_{k+1} - y}{b_{k+1} - b_k}, \qquad w_{k+1} = \frac{y - b_k}{b_{k+1} - b_k}, \qquad \sum_{j=1}^K w_j b_j = y`,
            String.raw`\mathcal{L}_{\text{twohot}}(\psi) = -\sum_{j=1}^K w_j \ln p_\psi(b_j \mid s_t), \qquad \frac{\partial \mathcal{L}_{\text{twohot}}}{\partial \ell_j} = p_\psi(b_j \mid s_t) - w_j \in [-1, 1]`,
          ],
          code: {
            language: "python",
            content: `def twohot_symlog_loss(logits, target_x, bins):
    # bins: shape [K], uniform in [-20, 20]
    y = torch.sign(target_x) * torch.log1p(torch.abs(target_x))
    y = y.clamp(bins[0], bins[-1])
    idx = torch.searchsorted(bins, y, right=True).clamp(1, len(bins) - 1) - 1
    w_hi = (y - bins[idx]) / (bins[idx + 1] - bins[idx])
    w_lo = 1.0 - w_hi
    target_probs = torch.zeros_like(logits)
    target_probs.scatter_(-1, idx.unsqueeze(-1), w_lo.unsqueeze(-1))
    target_probs.scatter_(-1, (idx + 1).unsqueeze(-1), w_hi.unsqueeze(-1))
    return -(target_probs * F.log_softmax(logits, dim=-1)).sum(dim=-1)`,
          },
        },
      ],
      quiz: {
        question:
          "Suppose you exchange the two weights, $\\beta_{\\text{dyn}} = 0.1$ and $\\beta_{\\text{rep}} = 1$, and remove the free nat, $\\max(1, \\cdot)$. What happens to the state $z_t$ early in training?",
        answer:
          "Now the estimate $q_\\phi(z_t \\mid h_t, o_t)$ is pulled ten times harder than the expectation $p_\\phi(\\hat{z}_t \\mid h_t)$, and it has no protected amount of information. At the beginning the expectation is almost random. The easiest way to reduce the loss is to ignore the image $o_t$ and repeat this random expectation. This is **posterior collapse**: $z_t$ no longer says anything about the scene.",
      },
    },
    {
      heading: "4. TD-MPC2: planning without redrawing images",
      paragraphs: [
        "DreamerV3 still learns by redrawing the camera image, or the measured state, from its memory $(h_t, z_t)$. In a cluttered workshop this wastes effort: if the task is to pick up a wrench, why should the model remember wood grain and shadows?",
        "**TD-MPC** [6](#ref-6) and **TD-MPC2** [7](#ref-7) **do not redraw anything**. An encoder turns the observation into a compact state $z_t = h_\\theta(o_t)$. This state is trained only to predict what is needed for decisions: the next state $d_\\theta(z_t, a_t)$, the reward $R_\\theta(z_t, a_t)$ and the value $Q_\\theta(z_t, a_t)$, that is, the total reward to be expected later.",
"The predicted next state is compared with the encoded next observation, $\\|d_\\theta(z_t, a_t) - \\operatorname{sg}(h_\\theta(o_{t+1}))\\|_2^2$. A normalisation called **SimNorm** keeps the numbers of the state within fixed limits.",
        "To act, TD-MPC2 plans at every step with **model predictive path integral control (MPPI)** [8](#ref-8). It draws $N$ random action sequences $\\mathbf{a}^{(i)} = (a_t^{(i)}, \\dots, a_{t+H-1}^{(i)})$ around a current guess $\\mu$, some of them suggested by a learned policy $\\pi_\\theta$. It imagines the result of each with $d_\\theta$ and gives it a score $J(\\mathbf{a}^{(i)})$. Then it forms a weighted average in which good sequences count more. The **temperature** $\\tau_{\\text{temp}}$ sets how much more:",
      ],
    },
    {
      equations: [
        String.raw`J(\mathbf{a}^{(i)}) = \sum_{h=0}^{H-1} \gamma^h R_\theta\!\big(z_{t+h}^{(i)}, a_{t+h}^{(i)}\big) + \gamma^H Q_\theta\!\big(z_{t+H}^{(i)}, \pi_\theta(z_{t+H}^{(i)})\big)`,
        String.raw`w_i = \frac{\exp\!\big(J(\mathbf{a}^{(i)}) / \tau_{\text{temp}}\big)}{\sum_{j=1}^N \exp\!\big(J(\mathbf{a}^{(j)}) / \tau_{\text{temp}}\big)}, \qquad \mu_{\text{new}} = \sum_{i=1}^N w_i \,\mathbf{a}^{(i)}`,
      ],
    },
    {
      paragraphs: [
        "The score $J(\\mathbf{a}^{(i)})$ adds the imagined rewards of $H$ steps and, at the end, the value $Q_\\theta$ for everything that comes later. This is why $H = 3$ to $5$ steps are enough, even for long tasks. The second line turns scores into weights $w_i$ that add up to one, and then into the new guess $\\mu_{\\text{new}}$. A small temperature follows the best sequence almost alone; a large one averages over many.",
        "**Three sequences with numbers.** The scores are $J^{(1)} = 2.0$, $J^{(2)} = 4.0$ and $J^{(3)} = 5.0$. We subtract the largest score, $5.0$, and take $\\tau_{\\text{temp}} = 1.0$. This gives $\\exp(-3) = 0.0498$, $\\exp(-1) = 0.3679$ and $\\exp(0) = 1.000$, together $1.4177$. The weights are $w_1 = 3.5\\%$, $w_2 = 25.9\\%$ and $w_3 = 70.5\\%$.",
"With $\\tau_{\\text{temp}} = 0.5$ the values are $\\exp(-6) = 0.0025$, $\\exp(-2) = 0.1353$ and $1.000$, and $w_3$ rises to **$87.9\\%$**. With $\\tau_{\\text{temp}} = 5.0$ the weights are more equal: $23.2\\%,\\; 34.6\\%,\\; 42.2\\%$. After 4 to 6 rounds the robot carries out only the first action $a_t$ and plans again with the next image.",
      ],
    },
    {
      diagram: {
        id: "fm-7-4",
        caption:
          "Drag the goal or the obstacle. In each round the planner imagines 64 paths, and good ones receive large weights. Switch off the value at the end to see how the planner behaves when it looks only a few steps ahead.",
      },
    },
    {
      expandables: [
        {
          kind: "math",
          title: "Going further: where the weights of MPPI come from",
          subtitle: "A compromise between a high score and staying close to the current guess",
          paragraphs: [
            "Why is the weight $w_i \\propto \\exp(J_i / \\tau)$? We look for a distribution $q(\\mathbf{a})$ of action sequences with a high expected score $\\mathbb{E}_q[J(\\mathbf{a})]$ that does not move too far from the current distribution $p(\\mathbf{a}) = \\mathcal{N}(\\mu, \\Sigma)$. The first formula writes this as a compromise with temperature $\\tau > 0$ [8](#ref-8). The second gives its solution.",
            "If the average is computed from $N$ samples $\\mathbf{a}^{(i)} \\sim p(\\mathbf{a})$, the solution becomes the rule from above, $\\mu_{\\text{new}} = \\sum_{i=1}^N w_i \\mathbf{a}^{(i)}$. No derivatives are needed, which is helpful because contacts make derivatives unreliable. In **TD-MPC2** [7](#ref-7), **SimNorm** divides the state $z$ into groups and applies a softmax to each. The numbers therefore stay limited during a long prediction.",
          ],
          equations: [
            String.raw`q^* = \arg\max_q \left\{ \mathbb{E}_{q(\mathbf{a})}\!\big[J(\mathbf{a})\big] - \tau\,\operatorname{KL}\!\big(q(\mathbf{a}) \,\|\, p(\mathbf{a})\big) \right\}`,
            String.raw`q^*(\mathbf{a}) = \frac{1}{\eta}\, p(\mathbf{a}) \exp\!\left(\frac{J(\mathbf{a})}{\tau}\right), \qquad \mu^* = \mathbb{E}_{q^*}[\mathbf{a}] = \mathbb{E}_{p}\!\left[\frac{\exp(J(\mathbf{a})/\tau)}{\eta}\,\mathbf{a}\right]`,
          ],
        },
      ],
      quiz: {
        question:
          "TD-MPC2 looks only $H = 3$ or $5$ steps ahead and still solves tasks with more than $100$ steps. Which part of the score $J(\\mathbf{a}^{(i)})$ makes this possible, and what happens without it?",
        answer:
          "It is the **value at the end**, $\\gamma^H Q_\\theta(z_{t+H}^{(i)}, \\pi_\\theta(z_{t+H}^{(i)}))$. It estimates all rewards after step $t+H$. Without it, the planner sees only five steps ahead. It cannot tell a position that leads to a good grasp at step $t+40$ from a dead end with the same small reward during the first five steps.",
      },
    },
    {
      heading: "5. V-JEPA 2: predicting features instead of pixels",
      paragraphs: [
        "TD-MPC2 needs rewards during training. Can we also learn a world model from videos *without* rewards, and still ignore a flickering background?",
        "This is the idea of the **joint-embedding predictive architecture (JEPA)** [9](#ref-9). I-JEPA and V-JEPA [10](#ref-10), [11](#ref-11) used it for images and videos, and **V-JEPA 2-AC** [12](#ref-12) for robots with actions; DINO-WM [16](#ref-16) is similar. JEPA does not ask what every pixel will look like. An encoder turns the observation $o_t$ into features $s_t = E_\\theta(o_t)$, and a predictor $P_\\phi$ learns to predict the **features of the next image** for a given action:",
      ],
    },
    {
      equations: [
        String.raw`\hat{s}_{t+1} = P_\phi(s_t,\; a_t), \qquad \mathcal{L}_{\text{JEPA}} = \left\| \hat{s}_{t+1} - \operatorname{sg}\!\big(E_{\bar{\theta}}(o_{t+1})\big) \right\|_1`,
      ],
    },
    {
      paragraphs: [
        "The first formula is the prediction, the second its error compared with the features of the real next image. There seems to be an easy way out: if $E_\\theta$ gives the zero vector $\\mathbf{0}$ for every image, the error is $0$. This is **collapse**. V-JEPA 2 avoids it in the following way. The encoder is trained to predict hidden parts of a video, and the correct answers come from a second encoder $E_{\\bar{\\theta}}$, a slow copy of the first (an *exponential moving average*, EMA):",
      ],
    },
    {
      equations: [
        String.raw`\bar{\theta} \leftarrow m\,\bar{\theta} + (1 - m)\,\theta \qquad (m \approx 0.996), \qquad \min_{\mathbf{a}_{t:t+H-1}} \left\| \hat{s}_{t+H}(\mathbf{a}_{t:t+H-1}) - s_{\text{goal}} \right\|_1`,
      ],
    },
    {
      paragraphs: [
        "In the first formula, the parameters of the copy move only a little towards the trained ones at each step. The features already describe objects and their shape, so the predictor $P_\\phi(s_t, a_t)$ only has to learn how actions change them.",
"To act, no reward is needed. The robot receives an image of the goal, $o_{\\text{goal}}$, and computes its features $s_{\\text{goal}} = E_{\\bar{\\theta}}(o_{\\text{goal}})$. The second formula then looks for the actions whose predicted features come closest to this goal, $\\|\\hat{s}_{t+H}(\\mathbf{a}) - s_{\\text{goal}}\\|_1$.",
        "**An example with a moving light.** A spotlight and a changing background alter the brightness by $\\Delta = +0.5$ in $40\\%$ of the image, while a block slides over the table. A model that has to redraw the pixels uses its limited memory for the light. Its features explain the position of the block only poorly ($R^2$ below $0.30$, where $1$ would be perfect). JEPA features ignore the light, which cannot be predicted, and keep the position ($R^2 > 0.92$).",
      ],
    },
    {
      diagram: {
        id: "fm-7-5",
        caption:
          "A block moves while a light sweeps over the scene. Compare how well two models know the position of the block: one that has to redraw the pixels and one that predicts features (JEPA). Add clutter to make the task harder. The scores come from a simple formula for this scene, not from trained networks.",
      },
    },
    {
      expandables: [
        {
          kind: "reading",
          title: "Going further: papers on predicting features",
          subtitle: "JEPA for images and videos, and DINO-WM",
          papers: [
            {
              authors: "LeCun, Y.",
              year: "2022",
              title: "A Path Towards Autonomous Machine Intelligence",
              venue: "OpenReview (v0.9.2)",
              url: "https://openreview.net/pdf?id=BZ5a1r-kVsf",
              takeaway:
                "Proposes to predict abstract features instead of pixels when details of the background cannot be predicted.",
            },
            {
              authors: "Assran, M. et al.",
              year: "2023",
              title: "Self-Supervised Learning from Images with a Joint-Embedding Predictive Architecture (I-JEPA)",
              venue: "CVPR 2023",
              url: "https://arxiv.org/abs/2301.08243",
              takeaway:
                "Learns image features by predicting hidden parts of an image, with a slowly changing teacher network that prevents collapse.",
            },
            {
              authors: "Bardes, A. et al.",
              year: "2024",
              title: "Revisiting Feature Prediction for Learning Visual Representations from Video (V-JEPA)",
              venue: "TMLR 2024",
              url: "https://arxiv.org/abs/2404.08471",
              takeaway:
                "Extends the idea to video and obtains features that describe movements and actions well.",
            },
            {
              authors: "Zhou, G., Pan, H., LeCun, Y., & Pinto, L.",
              year: "2024",
              title: "DINO-WM: World Models on Pre-trained Visual Features Enable Zero-shot Planning",
              venue: "arXiv:2411.04983",
              url: "https://arxiv.org/abs/2411.04983",
              takeaway:
                "Uses fixed DINOv2 features and a small transformer that predicts how actions change them; plans for manipulation and navigation without task-specific training.",
            },
          ],
        },
      ],
      quiz: {
        question:
          "What keeps the features $s_t = E_\\theta(o_t)$ of V-JEPA 2-AC from collapsing to a constant, for which $\\|P_\\phi(s_t, a_t) - s_{t+1}\\|_1 = 0$? And how does the robot choose actions without a learned reward?",
        answer:
          "The targets come from a **slow copy of the encoder**, which is trained by predicting hidden parts of videos and changes only slowly, $\\bar{\\theta} \\leftarrow m\\bar{\\theta} + (1-m)\\theta$, or not at all while the predictor $P_\\phi$ learns. Its features therefore remain different for different scenes. To act, the robot encodes an image of the goal as $s_{\\text{goal}}$ and chooses the actions $\\mathbf{a}_{t:t+H-1}$ that make $\\|\\hat{s}_{t+H}(\\mathbf{a}) - s_{\\text{goal}}\\|_1$ as small as possible.",
      },
    },
    {
      heading: "6. When the model is wrong: uncertainty and false rewards",
      paragraphs: [
        "We come back to **model exploitation**. Suppose the world model $f_\\phi(z, a)$ and the predicted reward $\\hat{r}(z, a)$ are accurate wherever the robot has collected data, for example around a certain kind of grasp. Outside this region (**out of distribution**, OOD) the network has to guess.",
        "A planner does not know this. Somewhere outside the data the network may predict a very high reward by accident. The planner is made to find high rewards, so it goes there. On the real robot there is no reward in this place, and perhaps a collision.",
        "We have to distinguish *randomness in the world*, such as sensor noise (**aleatoric uncertainty**), from *missing knowledge* (**epistemic uncertainty**). One way is to train several models, an **ensemble** $\\{f_{\\phi_1}, \\dots, f_{\\phi_M}\\}$, on the same data with different random beginnings [14](#ref-14). Where there is much data, all $M$ models agree. Where there is none, their predictions differ. MOPO [15](#ref-15) subtracts an estimate of the uncertainty from the reward, and MOReL [17](#ref-17) uses the disagreement of its models. We combine the two:",
      ],
    },
    {
      equations: [
        String.raw`r_{\text{pen}}(z, a) = \hat{r}(z, a) - \lambda \sqrt{\frac{1}{M} \sum_{m=1}^{M} \left\| f_{\phi_m}(z, a) - \bar{f}(z, a) \right\|^2}, \qquad \bar{f} = \frac{1}{M} \sum_{m=1}^{M} f_{\phi_m}`,
      ],
    },
    {
      paragraphs: [
        "Here $\\hat{r}(z, a)$ is the predicted reward, $\\bar{f}$ is the average prediction of the $M$ models, the square root measures how far they lie from it, and $\\lambda \\ge 0$ sets how cautious the planner is. **MBPO** [13](#ref-13) adds a second protection: **short predictions**. Over 100 steps, small errors would grow into large ones. Instead, the model predicts only $k = 1$ to $5$ steps, starting each time from a real situation in the recorded data.",
        "**With numbers.** A real grasp has the reward $\\hat{r} = 1.20$, and the models almost agree ($\\sigma = 0.05$). A false goal promises $\\hat{r} = 2.80$, but the models disagree strongly ($\\sigma = 1.40$). Without caution ($\\lambda = 0$) the planner chooses the false goal, as $2.80 > 1.20$. With $\\lambda = 1.5$ the real grasp has $r_{\\text{pen}} = 1.20 - 1.5(0.05) = 1.125$ and the false goal only $r_{\\text{pen}} = 2.80 - 1.5(1.40) = 0.700$. Now the planner chooses the real grasp.",
      ],
    },
    {
      definitions: [
        {
          term: "Aleatoric uncertainty",
          definition:
            "Randomness in the world itself, such as sensor noise or unpredictable slipping. A single model can learn it as part of its output.",
        },
        {
          term: "Epistemic uncertainty",
          definition:
            "Missing knowledge, because there was no training data in this region. It shows in the disagreement between several models.",
        },
        {
          term: "Model exploitation",
          definition:
            "A policy or planner looks for situations in which the model predicts a reward that does not exist or movements that are impossible.",
        },
      ],
    },
    {
      diagram: {
        id: "fm-7-6",
        caption:
          "Five models agree where there is training data (blue) and disagree elsewhere (red). Change the penalty λ and the number of steps, or move the training data, and see whether the planner follows the false reward.",
      },
    },
    {
      expandables: [
        {
          kind: "math",
          title: "Going further: two kinds of uncertainty, and a guarantee",
          subtitle: "How the spread of several models is divided, and how errors grow",
          paragraphs: [
            "Each model of the ensemble $\\{(\\mu_{\\phi_m}, \\Sigma_{\\phi_m})\\}_{m=1}^M$ predicts a mean and a variance. The **law of total variance** divides the uncertainty of the mixture $\\frac{1}{M}\\sum_{m=1}^M \\mathcal{N}(\\mu_{\\phi_m}, \\Sigma_{\\phi_m})$ into two parts (first formula): the average variance predicted by the models, which is noise in the world, and the spread of their means, which is missing knowledge.",
            "An error $\\epsilon_m$ in each step grows over $H$ steps as $\\mathcal{O}(\\epsilon_m H^2)$. Short predictions from real situations (**MBPO** [13](#ref-13)) and a penalty $\\lambda \\sigma_{\\text{ens}}(z, a)$ at each step (**MOPO** [15](#ref-15)) keep it small. The second formula is a guarantee of this kind: the real result $J_{\\text{real}}$ is at least the imagined one minus a term that depends on the error of the model.",
          ],
          equations: [
            String.raw`\operatorname{Var}_{\text{total}}(z') = \underbrace{\frac{1}{M}\sum_{m=1}^M \Sigma_{\phi_m}(z, a)}_{\text{aleatoric (environment noise)}} + \underbrace{\frac{1}{M}\sum_{m=1}^M \big(\mu_{\phi_m}(z, a) - \bar{\mu}(z, a)\big)^2}_{\text{epistemic (model ignorance)}}`,
            String.raw`J_{\text{real}}(\pi) \ge J_{\widehat{M}}(\pi) - \frac{2\gamma\,\epsilon_{\text{model}}}{(1-\gamma)^2} - \text{const} \quad \text{(bounded by } k\text{-step MBPO branching)}`,
          ],
        },
      ],
      quiz: {
        question:
          "You double the data around an obstacle, but a single world model still predicts too high a reward far behind it. Why does it not help if this *one* model also predicts its own variance? Why do several models and short predictions work better?",
        answer:
          "The variance predicted by one network describes the **noise** it has seen in its data. Far away from the data this number is as unreliable as the prediction itself. Several models with different random beginnings, however, give different answers where data is missing. This disagreement, the spread of the predictions around their average, measures **missing knowledge** and can be subtracted as a penalty. Short predictions from real situations also prevent the model from moving far into unknown regions.",
      },
    },
    {
      heading: "What to remember",
      paragraphs: [
        "A world model predicts the future **for a given action** [1](#ref-1). It is best to predict in a compact space: the RSSM [2](#ref-2) combines a steady memory $h_t$ with an uncertain state $z_t$. DreamerV3 [5](#ref-5) made this work for many tasks with discrete states, balanced losses and rescaled rewards. TD-MPC2 [7](#ref-7) plans with MPPI [8](#ref-8) without redrawing images, and V-JEPA 2-AC [12](#ref-12) predicts features and reaches a goal shown as an image.",
"Where data is missing, the disagreement of several models and short predictions protect the planner [13](#ref-13), [15](#ref-15).",
        "These models have a common limit: they know only the physics of the robot data they were trained on [18](#ref-18). A model trained on 500 grasps of rigid blocks knows nothing about a folded shirt, a splash of water or a door with a spring.",
        "Where can a robot see millions of examples of cloth, liquids and hands that use tools? On the internet, in enormous amounts of video. **Chapter 8** shows how large video generators can become world models that follow actions, and how robot actions can be recovered from generated video.",
      ],
    },
  ],
  references: [
    {
      id: 1,
      authors: "Ha, D. & Schmidhuber, J.",
      year: "2018",
      title: "World Models",
      venue: "Advances in Neural Information Processing Systems (NeurIPS)",
      url: "https://arxiv.org/abs/1803.10122",
      note: "Learns a compressed world in three parts and trains a small controller inside it.",
    },
    {
      id: 2,
      authors: "Hafner, D., Lillicrap, T., Fischer, I., Villegas, R., Ha, D., Lee, H., & Davidson, J.",
      year: "2019",
      title: "Learning Latent Dynamics for Planning from Pixels (PlaNet)",
      venue: "ICML",
      url: "https://arxiv.org/abs/1811.04551",
      note: "Introduces the RSSM, which combines a steady memory with an uncertain state.",
    },
    {
      id: 3,
      authors: "Hafner, D., Lillicrap, T., Ba, J., & Norouzi, M.",
      year: "2020",
      title: "Dream to Control: Learning Behaviors by Latent Imagination (Dreamer)",
      venue: "ICLR",
      url: "https://arxiv.org/abs/1912.01603",
      note: "Trains policy and value on imagined episodes with gradients that pass through the RSSM.",
    },
    {
      id: 4,
      authors: "Hafner, D., Lillicrap, T., Norouzi, M., & Ba, J.",
      year: "2021",
      title: "Mastering Atari with Discrete World Models (DreamerV2)",
      venue: "ICLR",
      url: "https://arxiv.org/abs/2010.02193",
      note: "Replaces continuous states by 32x32 discrete ones and balances the training loss.",
    },
    {
      id: 5,
      authors: "Hafner, D., Pasukonis, J., Ba, J., & Lillicrap, T.",
      year: "2023",
      title: "Mastering Diverse Domains through World Models (DreamerV3)",
      venue: "Nature / arXiv:2301.04104",
      url: "https://arxiv.org/abs/2301.04104",
      note: "Uses the same settings for all tasks, with symlog, twohot prediction and one free nat.",
    },
    {
      id: 6,
      authors: "Hansen, N., Wang, X., & Su, H.",
      year: "2022",
      title: "Temporal Difference Learning for Model Predictive Control (TD-MPC)",
      venue: "ICML",
      url: "https://arxiv.org/abs/2203.04955",
      note: "Plans a few steps ahead with MPPI in a compact state, without redrawing images, and adds a learned value at the end.",
    },
    {
      id: 7,
      authors: "Hansen, N., Su, H., & Wang, X.",
      year: "2024",
      title: "TD-MPC2: Scalable, Robust World Models for Continuous Control",
      venue: "ICLR",
      url: "https://arxiv.org/abs/2310.16828",
      note: "Extends TD-MPC to 104 tasks with one model, using SimNorm and values predicted over bins.",
    },
    {
      id: 8,
      authors: "Williams, G., Wagener, N., Goldfain, B., Drews, P., Rehg, J. M., Boots, B., & Theodorou, E. A.",
      year: "2017",
      title: "Information Theoretic MPC for Model-Based Reinforcement Learning",
      venue: "IEEE ICRA",
      note: "Derives the planner MPPI from a compromise between a high score and staying close to the current guess.",
    },
    {
      id: 9,
      authors: "LeCun, Y.",
      year: "2022",
      title: "A Path Towards Autonomous Machine Intelligence",
      venue: "OpenReview (v0.9.2)",
      url: "https://openreview.net/pdf?id=BZ5a1r-kVsf",
      note: "Proposes to predict features instead of pixels (JEPA).",
    },
    {
      id: 10,
      authors: "Assran, M., Duval, Q., Misra, I., Bojanowski, P., Vincent, P., Rabbat, M., LeCun, Y., & Ballas, N.",
      year: "2023",
      title: "Self-Supervised Learning from Images with a Joint-Embedding Predictive Architecture (I-JEPA)",
      venue: "CVPR",
      url: "https://arxiv.org/abs/2301.08243",
      note: "Learns image features by predicting hidden parts, with a slow teacher network.",
    },
    {
      id: 11,
      authors: "Bardes, A., Garrido, Q., Ponce, J., Chen, X., Rabbat, M., LeCun, Y., Assran, M., & Ballas, N.",
      year: "2024",
      title: "Revisiting Feature Prediction for Learning Visual Representations from Video (V-JEPA)",
      venue: "TMLR",
      url: "https://arxiv.org/abs/2404.08471",
      note: "Extends feature prediction to video.",
    },
    {
      id: 12,
      authors: "Assran, M., Bardes, A., Fan, D., Garrido, Q., Howes, R., Muckley, M., et al.",
      year: "2025",
      title: "V-JEPA 2: Self-Supervised Video Models Enable Understanding, Prediction and Planning",
      venue: "arXiv:2506.09985",
      url: "https://arxiv.org/abs/2506.09985",
      note: "Introduces V-JEPA 2-AC, which lets a robot reach a goal given as an image.",
    },
    {
      id: 13,
      authors: "Janner, M., Fu, J., Zhang, M., & Levine, S.",
      year: "2019",
      title: "When to Trust Your Model: Model-Based Policy Optimization (MBPO)",
      venue: "NeurIPS",
      url: "https://arxiv.org/abs/1906.08253",
      note: "Shows that short predictions from real situations keep the errors of a model small.",
    },
    {
      id: 14,
      authors: "Chua, K., Calandra, R., McAllister, R., & Levine, S.",
      year: "2018",
      title: "Deep Reinforcement Learning in a Handful of Trials using Probabilistic Dynamics Models (PETS)",
      venue: "NeurIPS",
      url: "https://arxiv.org/abs/1805.12114",
      note: "Uses several models and sampled trajectories to separate noise from missing knowledge.",
    },
    {
      id: 15,
      authors: "Yu, T., Thomas, G., Yu, L., Ermon, S., Zou, J., Levine, S., Finn, C., & Ma, T.",
      year: "2020",
      title: "MOPO: Model-based Offline Policy Optimization",
      venue: "NeurIPS",
      url: "https://arxiv.org/abs/2005.13239",
      note: "Reduces imagined rewards where several models disagree.",
    },
    {
      id: 16,
      authors: "Zhou, G., Pan, H., LeCun, Y., & Pinto, L.",
      year: "2024",
      title: "DINO-WM: World Models on Pre-trained Visual Features Enable Zero-shot Planning",
      venue: "arXiv:2411.04983",
      url: "https://arxiv.org/abs/2411.04983",
      note: "Predicts how actions change fixed DINOv2 features and plans towards goal images.",
    },
    {
      id: 17,
      authors: "Kidambi, R., Rajeswaran, A., Netrapalli, P., & Joachims, T.",
      year: "2020",
      title: "MOReL: Model-Based Offline Reinforcement Learning",
      venue: "NeurIPS",
      url: "https://arxiv.org/abs/2005.05951",
      note: "Treats unknown regions as the end of an episode, which guarantees cautious policies.",
    },
    {
      id: 18,
      authors: "Hou, B., Li, G., Jia, J., et al.",
      year: "2026",
      title: "World Model for Robot Learning: A Comprehensive Survey",
      venue: "arXiv:2605.00080",
      url: "https://arxiv.org/abs/2605.00080",
      note: "Survey of world models, from compact models of motion to large video generators.",
    },
    {
      id: 19,
      authors: "Wu, P., Escontrela, A., Hafner, D., Abbeel, P., & Goldberg, K.",
      year: "2022",
      title: "DayDreamer: World Models for Physical Robot Learning",
      venue: "CoRL 2022 / arXiv:2206.14176",
      url: "https://arxiv.org/abs/2206.14176",
      note: "Trains Dreamer directly on real four-legged robots and arms, without a simulator.",
    },
  ],
};
