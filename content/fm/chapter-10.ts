import type { Chapter } from "@/lib/types";

// Foundation Models for Robots, Chapter 10.
// Uses String.raw (`r`) so LaTeX backslashes are preserved verbatim.
// Never place a dollar-brace interpolation inside `r` template strings.
const r = String.raw;

export const fmChapter10: Chapter = {
  slug: "chapter-10-unified-vla-world-models",
  number: "10",
  title: "Acting and foreseeing in one model",
  summary:
    "Five ways to join a robot policy with a world model: learning from the future during training, imagining several movements, aiming at a goal image, predicting video and action together, and one sequence of images and actions.",
  published: "Dec 1, 2026",
  updated: "Dec 22, 2026",
  futureRef:
    "The five ideas of this chapter will last longer than the models that use them: learning about the future only during training (FLARE), testing several movements with a world model, separating a slow goal image from a fast policy (SuSIE, UniPi), leaving out the video on the robot (UVA), and one sequence of images and actions (WorldVLA). Success rates describe the state of late 2026. Fig 10.1 shows the five designs, and Fig 10.6 helps you to choose between them by the time you have.",
  introLiterature: {
    summary:
      "Six papers show five ways of joining a vision-language-action model with a world model.",
    papers: [
      {
        id: 8,
        authors: "Zheng et al. (NVIDIA)",
        year: "2025",
        title: "FLARE: Robot Learning with Implicit World Modeling",
        venue: "arXiv:2505.15659",
        url: "https://arxiv.org/abs/2505.15659",
        note: "Trains a policy to describe the future as well. The extra part is removed on the robot and costs no time there.",
      },
      {
        id: 10,
        authors: "Assran et al. (Meta FAIR)",
        year: "2025",
        title: "V-JEPA 2: Self-Supervised Video Models Enable Understanding, Prediction and Planning",
        venue: "arXiv:2506.09985",
        url: "https://arxiv.org/abs/2506.09985",
        note: "Provides a fast world model for video that works without producing images, so that movements can be tested in imagination.",
      },
      {
        id: 3,
        authors: "Black, Nakamoto, Atreya, Walke, Finn, Kumar & Levine",
        year: "2024",
        title: "Zero-Shot Robotic Manipulation with Pretrained Image-Editing Diffusion Models (SuSIE)",
        venue: "ICLR 2024",
        url: "https://arxiv.org/abs/2310.10639",
        note: "Separates a slow model that draws a goal image from a faster policy that follows it for a fixed number of steps.",
      },
      {
        id: 5,
        authors: "Cheang, Chen, Jing, Kong, et al.",
        year: "2024",
        title: "GR-2: A Generative Video-Language-Action Model with Web-Scale Knowledge for Robot Manipulation",
        venue: "arXiv:2410.06158",
        url: "https://arxiv.org/abs/2410.06158",
        note: "Learns from 38 million video clips first and then predicts future images and robot movements in one transformer.",
      },
      {
        id: 6,
        authors: "Li, Gao, Sadigh & Song",
        year: "2025",
        title: "Unified Video Action Model (UVA)",
        venue: "arXiv:2503.00200",
        url: "https://arxiv.org/abs/2503.00200",
        note: "Trains video and action in one network but gives them separate outputs, so that the video can be left out on the robot.",
      },
      {
        id: 7,
        authors: "Cen, Yu, Yuan, Jiang, Huang, Guo, Li & Luo",
        year: "2025",
        title: "WorldVLA: Towards Autoregressive Action World Model",
        venue: "arXiv:2506.21539",
        url: "https://arxiv.org/abs/2506.21539",
        note: "Puts images and actions into one sequence and prevents errors from being passed from one action to the next.",
      },
    ],
  },
  sections: [
    {
      paragraphs: [
        r`*A good table tennis player does not watch the ball and then decide. While the arm is already moving, the player foresees where the ball will be. Acting and foreseeing are not two steps but one skill. In this chapter we give robots both in one model.*`,
      ],
    },
    {
      heading: "What this chapter covers",
      paragraphs: [
        r`So far we have built two halves. **Vision-language-action models (VLAs)** [1](#ref-1), [9](#ref-9) take an image and a sentence and give the next movements in less than a tenth of a second. But they only imitate. They were never asked what the scene will look like after the gripper has closed. **World models** (Chapters 7–9) [10](#ref-10), [11](#ref-11) know how things fall, turn and disappear behind each other. But they do not act.`,
        r`Kept apart, both have a weakness. The policy runs into collisions that it could have foreseen. The world model spends 200 milliseconds on drawing images that nobody needs before every movement.`,
        r`You should know Chapters 5 to 9: policies with flow matching [1](#ref-1), compact world models [10](#ref-10), video models and scenes in three dimensions. There are six steps:`,
      ],
      list: [
        r`One equation for acting and foreseeing [16](#ref-16), and five ways to use it.`,
        r`**FLARE** in **GR00T N1.5** [8](#ref-8), [9](#ref-9), which learns to foresee without needing more time on the robot.`,
        r`**search** [12](#ref-12): propose $M$ movements, imagine each, and let a critic [13](#ref-13) choose.`,
        r`**goal images** in **SuSIE** [3](#ref-3) and **UniPi** [2](#ref-2): a slow model draws the goal, a fast one moves towards it.`,
        r`**one network for video and action** in **GR-2** [5](#ref-5), **UVA** [6](#ref-6) and **WorldVLA** [7](#ref-7).`,
        r`How to choose by the time a robot has for each decision.`,
      ],
    },
    {
      heading: "1. One equation, five ways to use it",
      paragraphs: [
        r`Let us write down what each model computes. A policy without foresight [1](#ref-1) has seen the images $o_{\le t}$ and the instruction $\ell$, and gives a probability for the next $H$ actions: $p_\theta(a_{t:t+H-1} \mid o_{\le t}, \ell)$. A world model [10](#ref-10), [11](#ref-11) is told the actions and predicts the images: $p_\psi(o_{t+1:t+H} \mid o_{\le t}, a_{t:t+H-1})$. To act well, we need both: which movements are sensible, *and* what they lead to.`,
        r`A joint model describes future images and actions together [16](#ref-16):`,
      ],
      equations: [
        r`p_\theta\bigl(o_{t+1:t+H},\; a_{t:t+H-1} \;\big|\; o_{\le t},\, \ell\bigr)`,
      ],
    },
    {
      paragraphs: [
        r`In words: given the images so far, $o_{\le t}$, and the goal $\ell$, how probable is this sequence of $H$ actions $a_{t:t+H-1}$ together with these future observations $o_{t+1:t+H}$? The observations can be images or a compact description.`,
r`The methods of this chapter split this one probability in different ways. They differ in when the computing is done, during training or on the robot, and in how the future is described:`,
      ],
      list: [
        r`**Learning from the future (FLARE, GR00T N1.5)** [8](#ref-8), [9](#ref-9): the network describes the future *only* during training. On the robot this part is removed and costs no time.`,
        r`**Search with a world model** [10](#ref-10), [12](#ref-12): the policy proposes $M$ movements, the world model imagines the result of each, and a critic chooses the best.`,
        r`**Goal images (SuSIE, UniPi)** [2](#ref-2), [3](#ref-3): first an image of the goal, then the movements that lead to it, $p(o_{t+k} \mid o_t, \ell)\,p(a \mid o_t, o_{t+k})$.`,
        r`**Video and action together (GR-1, GR-2, UVA)** [4](#ref-4), [5](#ref-5), [6](#ref-6): one network removes the noise from video and actions together. UVA leaves out the video on the robot.`,
        r`**One sequence (WorldVLA)** [7](#ref-7): one transformer writes image, action, image, action, $[\text{obs}_t, \text{act}_t, \text{obs}_{t+1}, \text{act}_{t+1}]$, token by token.`,
      ],
    },
    {
      diagram: {
        id: "fm-10-1",
        caption:
          "Choose one of the five methods and switch between training and work on the robot. Which parts disappear? Click a part to read what it does, and compare the amount of computing. The times and amounts are rounded estimates.",
      },
      expandables: [
        {
          kind: "math",
          title: "Going further: the five methods as formulas",
          subtitle: "How each method splits the joint probability",
          paragraphs: [
            r`All methods approximate the same probability $p_\theta(o_{t+1:t+H}, a_{t:t+H-1} \mid o_{\le t}, \ell)$, each in its own way. FLARE adds a loss for the future to the loss for the action. Search draws $M$ proposals and takes the one with the highest value $\hat{V}$. The goal-image methods multiply two probabilities. UVA leaves the video as noise, $\tau_v=1$, when it works on the robot. WorldVLA multiplies the probabilities of actions and images step by step.`,
          ],
          equations: [
            r`\textbf{1. FLARE (Auxiliary Latent):}\quad \mathcal{L} = \mathcal{L}_{\text{FM}}(a \mid o_t,\ell) + \lambda\,\mathcal{L}_{\text{cos}}\bigl(f_\theta(o_t,\ell, q_k),\; \operatorname{sg}(E(o_{t+k}))\bigr)`,
            r`\textbf{2. Best-of-}M\textbf{ Search:}\quad a^{(m)} \sim \pi_\theta(\cdot \mid o_t,\ell),\quad m^* = \arg\max_m \hat{V}\bigl(f_{\text{WM}}(z_t, a^{(m)}),\ell\bigr)`,
            r`\textbf{3. Subgoal Hierarchy:}\quad p(o_{t+k}, a_{t:t+k-1} \mid o_t,\ell) = p_{\text{high}}(\hat{o}_{t+k} \mid o_t,\ell)\,p_{\text{low}}(a_{t:t+k-1} \mid o_t,\hat{o}_{t+k})`,
            r`\textbf{4. Joint / Masked DiT (UVA):}\quad v_\theta(\mathbf{z}^{\tau_v}_v, \mathbf{a}^{\tau_a}_a \mid o_t,\ell) \;\xrightarrow{\;\tau_v=1\text{ at infer}\;}\; v_\theta^{\text{act}}(\mathbf{a}^{\tau_a}_a \mid o_t,\ell)`,
            r`\textbf{5. Interleaved AR (WorldVLA):}\quad \prod_{k=0}^{H-1} p_\theta(a_{t+k} \mid o_{\le t+k}, \ell)\, p_\theta(o_{t+k+1} \mid o_{\le t+k}, a_{\le t+k})`,
          ],
        },
        {
          kind: "reading",
          title: "Going further: the building blocks",
          subtitle: "π₀, GR00T N1, V-JEPA 2 and a survey",
          papers: [
            {
              authors: "Black, Brown, Driess, Esmail, Equi, Finn, et al.",
              year: "2024",
              title: "π₀: A Vision-Language-Action Flow Model for General Robot Control",
              venue: "arXiv:2410.24164",
              url: "https://arxiv.org/abs/2410.24164",
              takeaway: "Joins a vision-language model with a flow-matching part that gives 50 actions per second. It stands here for a policy without foresight.",
            },
            {
              authors: "Bjorck, Castañeda, Cherniadev, et al. (NVIDIA)",
              year: "2025",
              title: "GR00T N1: An Open Foundation Model for Generalist Humanoid Robots",
              venue: "arXiv:2503.14734",
              url: "https://arxiv.org/abs/2503.14734",
              takeaway: "Combines a slow vision-language model with a fast action model for humanoid robots. Its successor N1.5 uses FLARE.",
            },
            {
              authors: "Assran, Bardes, Fan, Garrido, et al.",
              year: "2025",
              title: "V-JEPA 2: Self-Supervised Video Models Enable Understanding, Prediction and Planning",
              venue: "arXiv:2506.09985",
              url: "https://arxiv.org/abs/2506.09985",
              takeaway: "Predicts the effect of actions in a compact description of video, fast enough for planning and for testing several movements.",
            },
            {
              authors: "Hou, B., Li, G., Jia, J., et al.",
              year: "2026",
              title: "World Model for Robot Learning: A Comprehensive Survey",
              venue: "arXiv:2605.00080",
              url: "https://arxiv.org/abs/2605.00080",
              takeaway: "Gives an overview of world models with images, compact descriptions and geometry, and of models that act and foresee.",
            },
          ],
        },
      ],
    },
    {
      quiz: {
        question:
          "A policy trained only by imitation often copies its training examples almost perfectly and yet knocks over objects on a real table. What was missing in its training? Think of $p_\\theta(o_{t+1:t+H}, a_{t:t+H-1} \\mid o_{\\le t}, \\ell)$.",
        answer:
          "Imitation trains only the action part, $p_\\theta(a_{t:t+H-1} \\mid o_{\\le t}, \\ell)$. For this the network needs only features that are good enough to copy the expert, sometimes accidental ones such as the background or the look of the wrist. If it also has to predict $o_{t+1:t+H}$, it must represent cause and effect: what moves where when the hand comes close.",
      },
    },
    {
      heading: "2. FLARE: learning from the future, at no extra cost",
      paragraphs: [
        r`Can a policy learn to foresee without becoming even a millisecond slower? Drawing future images takes 100 to 250 ms. For a humanoid robot or a fast arm this is far too long.`,
        r`**FLARE** [8](#ref-8) (used in NVIDIA's **GR00T N1.5** [9](#ref-9)) uses the idea of Chapter 7: predict a description of the future, not the image. The action model of a VLA is a diffusion transformer (DiT). It receives tokens for the image, the words and the noisy actions. FLARE adds $K$ learned **future tokens**. They pass through the same layers, where attention mixes them with the others. At the end, a small network turns each of them into a prediction $\hat{\mathbf{z}}_{t+k}$.`,
r`What should it predict? A fixed image model $E_{\text{target}}$, such as **SigLIP** [14](#ref-14) or **DINOv2** [15](#ref-15), describes the *real* future image $o_{t+k}$ from the recording. The prediction should point in the same direction as this description:`,
      ],
      equations: [
        r`\mathcal{L}_{\text{total}} = \mathcal{L}_{\text{FM}}\!\left(a_{t:t+H-1}\right) + \lambda_{\text{FLARE}} \sum_{k \in \mathcal{K}} \left(1 - \frac{\hat{\mathbf{z}}_{t+k}^\top \operatorname{sg}\!\bigl(E_{\text{target}}(o_{t+k})\bigr)}{\bigl\lVert \hat{\mathbf{z}}_{t+k} \bigr\rVert\, \bigl\lVert \operatorname{sg}\!\bigl(E_{\text{target}}(o_{t+k})\bigr) \bigr\rVert}\right)`,
      ],
    },
    {
      paragraphs: [
        r`$\mathcal{L}_{\text{FM}}$ is the usual flow-matching loss for the actions (Chapter 4). The second part is zero when prediction and true description point in the same direction. $\mathcal{K}$ contains the times to be predicted, for example $+0.5\text{ s}$ and $+1.5\text{ s}$, and $\lambda_{\text{FLARE}}$ is the weight of this part [8](#ref-8). $\operatorname{sg}(\cdot)$ means that no correction flows back into $E_{\text{target}}$. Otherwise both sides could agree on a constant and learn nothing.`,
r`Because the future tokens pass through the *same* layers as the actions, these layers learn to represent where an object is about to move.`,
        r`**What does this cost on the robot?** Suppose one action sequence takes **$64\text{ ms}$**, about as long as in GR00T N1. Drawing $16$ future images with $256 \times 256$ pixels might add about **$160\text{ ms}$**, in total $224\text{ ms}$, or $4.5$ answers per second. FLARE **removes** $E_{\text{target}}$, the small network and the future tokens. What remains takes **$64\text{ ms} + 0\text{ ms} = 64\text{ ms}$**, as long as a policy without foresight. What was learned about the future stays in the weights [8](#ref-8).`,
        r`There is a limit. This foresight is contained in a single answer. The robot cannot compare three possible movements to find out which one avoids an unexpected glass bowl. For this it has to compute more while it works.`,
      ],
    },
    {
      diagram: {
        id: "fm-10-2",
        caption:
          "Give the future more weight during training and watch the blue prediction turn towards the true description. Then switch to the robot. The policy goes round the moving glass, although it needs no world model any more. This is a drawing of the idea with invented numbers, not a trained network.",
      },
      expandables: [
        {
          kind: "math",
          title: "Going further: how the future shapes the actions",
          subtitle: "The gradient of the cosine loss and the training step in code",
          paragraphs: [
            r`Let $\mathbf{u} = \hat{\mathbf{z}}_{t+k} / \|\hat{\mathbf{z}}_{t+k}\|_2$ and $\mathbf{v} = \operatorname{sg}(E_{\text{target}}(o_{t+k})) / \|E_{\text{target}}(o_{t+k})\|_2$ be the prediction and the target, both scaled to length one. If we differentiate $\ell_{\text{cos}} = 1 - \mathbf{u}^\top \mathbf{v}$, only the part of the target direction that is perpendicular to $\mathbf{u}$ remains. The prediction is turned towards the target; its length does not matter.`,
            r`In every layer, action tokens can look at future tokens and the other way round. The correction $-\frac{1}{\|\hat{\mathbf{z}}\|}(\mathbf{v} - (\mathbf{u}^\top \mathbf{v})\mathbf{u})$ therefore also changes the shared weights. They learn to represent future movements and contacts, and this remains when the future tokens $\mathbf{Q}_{\text{future}}$ are left out on the robot.`,
          ],
          equations: [
            r`\frac{\partial \ell_{\text{cos}}}{\partial \hat{\mathbf{z}}_{t+k}} = -\frac{1}{\|\hat{\mathbf{z}}_{t+k}\|_2}\Bigl(\mathbf{v} - (\mathbf{u}^\top \mathbf{v})\,\mathbf{u}\Bigr)`,
          ],
          code: {
            language: "python",
            content: `# FLARE training vs zero-overhead deployment pass
tokens = concat([obs_tokens, lang_tokens, noisy_act_tokens, future_queries])
h = dit_backbone(tokens)  # shared self-attention mixes action & future tokens
v_pred = action_head(h[:, act_slice])
loss_fm = mse_loss(v_pred, a_target - eps)

if training:
    z_hat = future_proj(h[:, future_slice])
    with torch.no_grad():  # stop-gradient prevents collapse
        z_tgt = target_encoder(future_obs)
    loss_flare = (1.0 - cosine_similarity(z_hat, z_tgt, dim=-1)).mean()
    loss = loss_fm + lambda_flare * loss_flare
# At deployment: omit future_queries & target_encoder -> no extra time`,
          },
        },
      ],
    },
    {
      quiz: {
        question:
          "What happens if the stop $\\operatorname{sg}(\\cdot)$ is left out and $E_{\\text{target}}(o_{t+k})$ is trained as well?",
        answer:
          "Both sides can then make the error $1 - \\cos(\\hat{\\mathbf{z}}, \\mathbf{z})$ zero in the easiest way: they describe every scene by the same constant vector. This is the collapse known from Chapter 7. If no correction flows into the target, the policy has to follow a rich, fixed description. Other safeguards are a slowly following copy of the network, or a loss that demands variety.",
      },
    },
    {
      heading: "3. Search: propose, imagine, choose",
      paragraphs: [
        r`Imagine a sink full of wine glasses. You would not follow your first impulse. You would think of two or three ways for your hand, picture each for a moment, reject the one that touches a stem, and take the free one.`,
        r`A policy with flow matching or diffusion [1](#ref-1) can do the first step without any change, because it represents *several* good movements. Draw $M$ different starting noises $\epsilon^{(1)}, \dots, \epsilon^{(M)} \sim \mathcal{N}(\mathbf{0}, \mathbf{I})$ and you obtain $M$ different movements $\{A^{(1)}, \dots, A^{(M)}\}$. A fast world model such as **V-JEPA 2** [10](#ref-10) or **TD-MPC2** [11](#ref-11) then imagines the result of each, $\hat{\mathbf{z}}_{t+H}^{(m)} = f_{\text{WM}}(\mathbf{z}_t, A^{(m)})$. A critic $\hat{V}(\hat{\mathbf{z}}_{t+H}^{(m)}, \ell)$ gives it a value, and the robot carries out the best [12](#ref-12):`,
      ],
      equations: [
        r`m^* = \arg\max_{m \in \{1,\dots,M\}} \hat{V}\!\left(f_{\text{WM}}\bigl(\mathbf{z}_t, A^{(m)}\bigr),\; \ell\right), \qquad \text{pass}@M_{\text{oracle}} = 1 - (1 - p_0)^M`,
      ],
    },
    {
      paragraphs: [
        r`The first formula chooses the number $m^*$ with the highest value. The second tells how often at least one of $M$ proposals is good, if each is good with probability $p_0$. **With numbers:** let $p_0 = 0.55$. If the critic never errs ($\sigma_V = 0$), success rises from $55.0\%$ with one proposal to $1 - 0.45^4 = 95.9\%$ with four and $1 - 0.45^8 = 99.8\%$ with eight.`,
        r`A real critic makes errors. Suppose it gives good movements the value $0.80$ and bad ones $0.35$ on average, with the spread $\sigma_V$. With a small spread ($\sigma_V = 0.08$), eight proposals still reach almost $99\%$. With a large spread ($\sigma_V = 0.35$) and $M = 16$ proposals, a bad movement may receive two standard deviations too much, $0.35 + 0.70 = 1.05$, and beat a good one.`,
r`This is **Goodhart's law**: when a measure becomes the goal, it stops being a good measure. For language models, too, searching harder with an imperfect critic first helps and then harms [13](#ref-13). The best $M$ depends on how reliable the critic is; Fig 10.3 lets you look for it. Computing also grows with $M$: if policy and search together take $125$–$250\text{ ms}$, the robot decides only **4 to 8 times per second**.`,
      ],
    },
    {
      diagram: {
        id: "fm-10-3",
        caption:
          "Drag the glass and the mug, and change the number of proposals and the error of the critic. When does the chosen path become worse, although there are more proposals to choose from?",
      },
      expandables: [
        {
          kind: "math",
          title: "Going further: why more proposals can do harm",
          subtitle: "How the largest random error grows with $M$",
          paragraphs: [
            r`Suppose there are $M_{\text{bad}}$ movements that end in a collision, with the true value $V_{\text{bad}}$, and $M_{\text{good}}$ good ones with $V_{\text{good}} = V_{\text{bad}} + \Delta V$. The critic adds an independent random error $\eta_m \sim \mathcal{N}(0, \sigma_V^2)$ to each. The largest error among the bad ones grows about like $\sigma_V \sqrt{2 \ln M_{\text{bad}}}$, slowly but without limit. When it exceeds the true difference $\Delta V$, a collision is chosen more and more often:`,
            r`Three measures help: several critics, of which one takes the cautious value $\mu_{\hat{V}} - \beta \sigma_{\hat{V}}$; staying close to what the policy itself proposes [13](#ref-13); and **removing movements with visible collisions** before the values are compared.`,
          ],
          equations: [
            r`\mathbb{E}\!\left[\max_{m \le M_{\text{bad}}} \eta_m\right] \approx \sigma_V \sqrt{2 \ln M_{\text{bad}}} > \Delta V \quad \Longrightarrow \quad P(\text{Goodhart hijack}) \to 1`,
          ],
        },
        {
          kind: "reading",
          title: "Going further: more computing while the robot works",
          subtitle: "Search in language models, misled critics and TD-MPC2",
          papers: [
            {
              authors: "Snell, Lee, Xu & Kumar",
              year: "2024",
              title: "Scaling LLM Test-Time Compute Optimally can be More Effective than Scaling Model Parameters",
              venue: "arXiv:2408.03314",
              url: "https://arxiv.org/abs/2408.03314",
              takeaway: "Examines for language models how computing at the time of use should be spent, and shows that the benefit depends on how reliable the judge is.",
            },
            {
              authors: "Gao, Schulman & Hilton",
              year: "2023",
              title: "Scaling Laws for Reward Model Overoptimization",
              venue: "ICML 2023",
              url: "https://arxiv.org/abs/2210.10760",
              takeaway: "Measures how optimising against an imperfect judge at first improves and then lowers the true quality.",
            },
            {
              authors: "Hansen, Su & Wang",
              year: "2024",
              title: "TD-MPC2: Scalable, Robust World Models for Continuous Control",
              venue: "ICLR 2024",
              url: "https://arxiv.org/abs/2310.16828",
              takeaway: "Combines a compact world model, a learned value and a policy for fast planning at the time of use.",
            },
          ],
        },
      ],
    },
    {
      quiz: {
        question:
          "Why does searching among $M$ proposals not help a policy that was trained with the mean squared error and always gives one fixed answer?",
        answer:
          "Such a policy gives the same average movement every time. $M$ runs produce $M$ equal copies, and there is nothing to choose from. The search needs a policy that can give several answers, such as flow matching or diffusion, where different starting noises $\\epsilon^{(m)}$ lead to different ways round an obstacle.",
      },
    },
    {
      heading: "4. Goal images: SuSIE and UniPi",
      paragraphs: [
        r`Can a robot use imagined images without waiting for them before every movement? **SuSIE** [3](#ref-3) and **UniPi** [2](#ref-2) work at **two speeds**. A slow model, trained with videos from the internet, imagines *what the scene should look like soon*. A fast policy, trained with robot data, finds *the movements that lead there*:`,
      ],
      equations: [
        r`p\!\left(o_{t+k},\, a_{t:t+k-1} \mid o_t, \ell\right) = \underbrace{p_{\text{high}}\!\left(\hat{o}_{t+k} \mid o_t, \ell\right)}_{\text{slow keyframe diffusion}} \cdot \underbrace{p_{\text{low}}\!\left(a_{t:t+k-1} \mid o_t, \hat{o}_{t+k}\right)}_{\text{fast goal-conditioned tracker}}`,
      ],
    },
    {
      paragraphs: [
        r`In **SuSIE** [3](#ref-3) the slow model $p_{\text{high}}$ is an image editor. It was developed from InstructPix2Pix with videos of people and robots. From the present image $o_t$ and the instruction $\ell$ it draws one **goal image** $\hat{o}_{t+k}$, about $0.5$–$1.0\text{ s}$ ahead, for example with the drawer half open. It needs **no action labels** and can therefore learn from videos on the internet.`,
r`The fast policy $p_{\text{low}}$ is small and learned only from short pieces of robot recordings, $(o_t, o_{t+k}) \to a_t$. It carries out a fixed number of steps, for example 20, before the next goal image is drawn [3](#ref-3). **UniPi** [2](#ref-2) goes further: it generates a whole video at the beginning and obtains the actions with an inverse dynamics model $p(a \mid o_t, o_{t+1})$ (Chapter 8).`,
        r`The two speeds explain both the strength and the weakness. Suppose a new goal image comes **once per second** and the policy acts **20 times per second**. Then the robot makes up to **20 small corrections** for each goal image. Suppose somebody pushes the mug $8\text{ cm}$ aside at $t = 0.20\text{ s}$. For another $0.80\text{ s}$ the policy moves towards the *old* goal image. Only the next image at $t = 1.00\text{ s}$ shows the new place.`,
r`The robot gains broad knowledge from the internet and quick corrections. In return it reacts late to changes, and the image model may draw goals that cannot be reached, for example if an object jumps to another place.`,
      ],
    },
    {
      diagram: {
        id: "fm-10-4",
        caption:
          "Drag the mug to another place. The arm keeps moving towards the old goal image until a new one is drawn. How does this change when goal images come more often?",
      },
    },
    {
      quiz: {
        question:
          "Why can the slow model of SuSIE learn from internet videos without joint angles or gripper commands, while the fast policy still needs robot demonstrations?",
        answer:
          "The slow model only turns one image into another, $(o_t, \\ell) \\to \\hat{o}_{t+k}$. Both are images, and there are billions of videos of people using their hands. Only the fast policy $p_{\\text{low}}(a_t \\mid o_t, \\hat{o}_{t+k})$ has to know the commands of a particular robot. It bridges only about a second at a time and does not plan the whole task, so it needs far fewer demonstrations.",
      },
    },
    {
      heading: "5. Images and actions in one model: GR-2, UVA and WorldVLA",
      paragraphs: [
        r`Instead of two models, **future images and actions can share one transformer**. Attention then connects them directly. There are two families. One removes noise from video and actions together: **GR-1** [4](#ref-4), **GR-2** [5](#ref-5) and **UVA** [6](#ref-6). The other writes both as one sequence of tokens: **WorldVLA** [7](#ref-7).`,
        r`**GR-1** [4](#ref-4) and **GR-2** [5](#ref-5) first learn to predict video, GR-2 with 38 million clips, and then predict images and movements together. The knowledge from video helps with handling objects.`,
r`But producing video is slow. **UVA** [6](#ref-6) solves this: one network learns from both, **but video and action have separate outputs**. On the robot the video output is **left out**, and only the short action sequence is computed. In the experiments on a real robot this took $95\text{ ms}$, not much longer than a policy without video ($70\text{ ms}$) [6](#ref-6). What the network has learned from video stays in it.`,
        r`**WorldVLA** [7](#ref-7) turns images and actions into tokens from a fixed list and puts them into one alternating sequence:`,
      ],
      equations: [
        r`\bigl[\,\text{Img}_0,\; \text{Act}_0,\; \text{Img}_1,\; \text{Act}_1,\; \dots,\; \text{Img}_T,\; \text{Act}_T\,\bigr]`,
      ],
    },
    {
      paragraphs: [
        r`**How many tokens are there?** Suppose each image $\text{Img}_t$ takes $256$ tokens and each action $\text{Act}_t$ takes $7$, one for each joint and the gripper. Four steps give $4 \times 256 + 4 \times 7 = 1{,}052$ tokens. **97.3% of them describe images** and only $2.7\%$ actions.`,
        r`There is a second difficulty [7](#ref-7). If the robot plans several actions ($\text{Act}_0, \text{Act}_1, \text{Act}_2, \dots$) without a new camera image in between, each action can look at the earlier ones. A small error in $\text{Act}_0$ is then passed on to $\text{Act}_1$ and grows, as in Chapter 1.`,
r`WorldVLA blocks this path. When the model predicts $\text{Act}_k$, it is not allowed to look at its own earlier actions $\text{Act}_{<k}$ (*action attention mask*). It has to rely on the images ($\text{Img}_{\le k}$).`,
      ],
    },
    {
      diagram: {
        id: "fm-10-5",
        caption:
          "The table shows which token may look at which. Click a cell, and switch between WorldVLA and an ordinary transformer. On the right you see how the error grows when actions may look at earlier actions.",
      },
      expandables: [
        {
          kind: "math",
          title: "Going further: tokens and blocked attention",
          subtitle: "The cost of attention and the effect of the mask",
          paragraphs: [
            r`With $T$ steps, $N_{\text{img}} = 256$ image tokens and $N_{\text{act}} = 7$ action tokens per step, the number of pairs in the attention grows like $O\bigl(T^2(N_{\text{img}} + N_{\text{act}})^2\bigr)$. Images make up $\frac{256}{263} \approx 97.3\%$ of the tokens and $\left(\frac{256}{263}\right)^2 \approx 94.7\%$ of the work.`,
            r`Without the mask, an error $\delta a_k$ acts in two ways: it changes the next predicted image $\hat{o}_{k+1}$, and it reaches $\text{Act}_{k+1}$ directly, because the model may simply copy earlier actions. The error then grows about with the square of the number of steps. The mask $M_{ij}$ forbids an action token $i \in \text{Act}_k$ to look at earlier action tokens $j \in \text{Act}_{<k}$. Each action has to be derived from the images ($\text{Img}_{\le k}$). In the formula, $-\infty$ means that a token is not seen, and $0$ that it is.`,
          ],
          equations: [
            r`M_{ij} = \begin{cases} -\infty & \text{if } i \in \text{Act}_k \text{ and } j \in \text{Act}_{<k} \text{ (or } j > i\text{)}, \\ 0 & \text{otherwise} \end{cases}`,
          ],
        },
        {
          kind: "reading",
          title: "Going further: goal images and shared networks",
          subtitle: "UniPi, GR-1, UVA and WorldVLA",
          papers: [
            {
              authors: "Du, Yang, Dai, Dai, Nachum, Tenenbaum, Schuurmans & Abbeel",
              year: "2023",
              title: "Learning Universal Policies via Text-Guided Video Generation (UniPi)",
              venue: "NeurIPS 2023",
              url: "https://arxiv.org/abs/2302.00111",
              takeaway: "Treats control as the generation of a video from text and obtains the actions with an inverse dynamics model.",
            },
            {
              authors: "Wu, Mu, et al.",
              year: "2024",
              title: "Unleashing Large-Scale Video Generative Pre-training for Visual Robot Manipulation (GR-1)",
              venue: "ICLR 2024",
              url: "https://arxiv.org/abs/2312.13139",
              takeaway: "Showed that one transformer trained on internet video can use this knowledge for many tasks of a robot arm.",
            },
            {
              authors: "Li, Gao, Sadigh & Song",
              year: "2025",
              title: "Unified Video Action Model (UVA)",
              venue: "arXiv:2503.00200",
              url: "https://arxiv.org/abs/2503.00200",
              takeaway: "Separates the outputs for video and action, so that the video can be left out on the robot. An answer then takes hardly longer than with a policy without video.",
            },
            {
              authors: "Cen, Yu, Yuan, Jiang, Huang, Guo, Li & Luo",
              year: "2025",
              title: "WorldVLA: Towards Autoregressive Action World Model",
              venue: "arXiv:2506.21539",
              url: "https://arxiv.org/abs/2506.21539",
              takeaway: "Understands and produces images and actions in one transformer and keeps errors small by blocking attention between actions.",
            },
          ],
        },
      ],
    },
    {
      quiz: {
        question:
          "UVA is trained with video. Why does it not need several hundred milliseconds for video on the robot, as GR-2 does?",
        answer:
          "During training, video and action are predicted from the same inner description. The network therefore learns how things move and that they still exist when they are hidden. The two outputs are **separate**. On the robot only the small output for the action is computed, and the video is left out. The robot answers quickly and still uses what was learned from video.",
      },
    },
    {
      heading: "6. How much foresight can a robot afford?",
      paragraphs: [
        r`The most important question for a real robot is: how much time does one answer need, and how much foresight does it bring? The motors want a new command far more often than a large network can answer: every $8.3\text{ ms}$ at $120\text{ Hz}$, every $20\text{ ms}$ at $50\text{ Hz}$. Chunks of actions fill the gap. But if something unexpected happens, the robot can react only with the *next answer*. This time matters: perhaps $70\text{ ms}$ for keeping the balance, $100\text{ ms}$ for a peg in a hole and $250\text{ ms}$ for tidying a kitchen.`,
        r`No method is best everywhere. For fast control, **FLARE** [8](#ref-8) and **UVA** [6](#ref-6) are suitable, because their foresight costs little or nothing on the robot. For long tasks with changing goals, methods such as **SuSIE** [3](#ref-3) draw a goal image from time to time and follow it with a fast policy.`,
r`Where one wrong movement breaks a glass and a few decisions per second are enough, **search** with a compact world model [10](#ref-10), [12](#ref-12) spends more time on purpose and gains safety.`,
      ],
      table: {
        rows: [
          ["Method", "How acting and foreseeing are joined", "What is predicted", "Extra time on the robot", "Answers per second (rough estimate)", "Good for, and limits"],
          [
            "FLARE (GR00T N1.5)",
            "Learns to match $\\operatorname{sg}(E(o_{t+k}))$ during training",
            "Description of the future image (training only)",
            "**None** (part removed)",
            "**About 15**",
            "Fast arms and humanoids; cannot compare several movements",
          ],
          [
            "GR-2 / UVA",
            "One network for video and action (UVA leaves out the video)",
            "Compressed video and actions",
            "Little (UVA leaves it out); about 160 ms with video",
            "**About 10** (UVA), 4–5 with video",
            "Much knowledge from video; producing the video is slow",
          ],
          [
            "SuSIE / UniPi",
            "Slow goal image $\\hat{o}_{t+k}$, fast policy",
            "One goal image or a clip",
            "Goal image from time to time; fast policy about 70 ms",
            "**10–15**; goal image about **1**",
            "Learns from internet video; up to 1 s late when something changes",
          ],
          [
            "WorldVLA",
            "One sequence of image and action tokens with blocked attention",
            "Image and action tokens",
            "Much, if images are produced (100 ms and more)",
            "**2–6**",
            "Understands and plans in one model; more than 97% of the tokens are images",
          ],
          [
            "Search among $M$ proposals",
            "$M$ movements, imagined and judged by a critic",
            "Compact state $\\hat{z}_{t+H}$",
            "$M$ predictions (60 ms and more)",
            "**4–8**",
            "Avoids collisions by comparing; an unreliable critic can mislead it",
          ],
        ],
      },
    },
    {
      diagram: {
        id: "fm-10-6",
        caption:
          "Choose a task and a time limit, then click the methods. Each point shows how long a method needs for one answer and how well it foresees. The times are rounded estimates, and the scores come from a simple model made for this figure.",
      },
    },
    {
      quiz: {
        question:
          "A humanoid robot must react within about 70 ms and should still foresee how a heavy box changes its balance. Which method fits, and why not a search with $M=16$ or WorldVLA with generated images?",
        answer:
          "**FLARE**, because the part for the future is removed and adds no time. The remaining policy must of course itself answer within 70 ms; between two answers the robot carries out the chunk. A search with $M=16$ has to imagine 16 futures, which takes extra time even if they are computed together. WorldVLA has to write hundreds of tokens for each future image. Both answers would come too late to keep the balance.",
      },
    },
    {
      heading: "What to remember",
      paragraphs: [
        r`Chapter 9 built worlds with **real geometry and physics**: scenes of soft ellipsoids that are drawn 30–120 times per second, attached to moving parts and closed surfaces, searchable by name, with mass and friction found by pushing, and used in 4,096 copies at once.`,
        r`This chapter joined **acting and foreseeing** in five ways, all of them approximations of $p_\theta(o_{t+1:t+H}, a_{t:t+H-1} \mid o_{\le t}, \ell)$. Foresight can be learned in training at no cost on the robot (**FLARE** [8](#ref-8)), kept while the video is left out (**UVA** [6](#ref-6)), given as a goal image (**SuSIE** [3](#ref-3)), written into one sequence (**WorldVLA** [7](#ref-7)), or used to compare several movements (**search** [10](#ref-10), [12](#ref-12)).`,
r`The rule is the same for all: **use as much foresight as the time between two commands allows**. Where the training data for such models comes from, and how a policy improves after its first training, is the subject of **Chapter 11**.`,
      ],
    },
  ],
  references: [
    {
      id: 1,
      authors: "Black, K., Brown, N., Driess, D., Esmail, A., Equi, M., Finn, C., et al.",
      year: "2024",
      title: "π₀: A Vision-Language-Action Flow Model for General Robot Control",
      venue: "arXiv:2410.24164",
      url: "https://arxiv.org/abs/2410.24164",
      note: "A fast policy with flow matching that gives 50 actions per second, without a prediction of the future.",
    },
    {
      id: 2,
      authors: "Du, Y., Yang, S., Dai, B., Dai, H., Nachum, O., Tenenbaum, J. B., Schuurmans, D., & Abbeel, P.",
      year: "2023",
      title: "Learning Universal Policies via Text-Guided Video Generation (UniPi)",
      venue: "NeurIPS 2023",
      url: "https://arxiv.org/abs/2302.00111",
      note: "Generates a video as a plan and obtains the actions from it.",
    },
    {
      id: 3,
      authors: "Black, K., Nakamoto, M., Atreya, P., Walke, H., Finn, C., Kumar, A., & Levine, S.",
      year: "2024",
      title: "Zero-Shot Robotic Manipulation with Pretrained Image-Editing Diffusion Models (SuSIE)",
      venue: "ICLR 2024",
      url: "https://arxiv.org/abs/2310.10639",
      note: "Draws goal images with a slow model and follows each of them for a fixed number of steps with a faster policy.",
    },
    {
      id: 4,
      authors: "Wu, H., Jing, Y., Cheang, C., Chen, G., Xu, J., Li, X., Liu, M., Li, H., & Kong, T.",
      year: "2024",
      title: "Unleashing Large-Scale Video Generative Pre-training for Visual Robot Manipulation (GR-1)",
      venue: "ICLR 2024",
      url: "https://arxiv.org/abs/2312.13139",
      note: "Predicts video images and actions together in one transformer.",
    },
    {
      id: 5,
      authors: "Cheang, C.-L., Chen, G., Jing, Y., Kong, T., Li, H., Li, Y., Liu, Y., Wu, H., Xu, J., Yang, Y., Zhang, H., & Zhu, M.",
      year: "2024",
      title: "GR-2: A Generative Video-Language-Action Model with Web-Scale Knowledge for Robot Manipulation",
      venue: "arXiv:2410.06158",
      url: "https://arxiv.org/abs/2410.06158",
      note: "Learns from 38 million video clips before it predicts images and robot movements.",
    },
    {
      id: 6,
      authors: "Li, S., Gao, Y., Sadigh, D., & Song, S.",
      year: "2025",
      title: "Unified Video Action Model (UVA)",
      venue: "arXiv:2503.00200",
      url: "https://arxiv.org/abs/2503.00200",
      note: "Gives video and action separate outputs and leaves out the video on the robot, which makes it much faster.",
    },
    {
      id: 7,
      authors: "Cen, J., Yu, C., Yuan, H., Jiang, Y., Huang, S., Guo, J., Li, X., & Luo, H.",
      year: "2025",
      title: "WorldVLA: Towards Autoregressive Action World Model",
      venue: "arXiv:2506.21539",
      url: "https://arxiv.org/abs/2506.21539",
      note: "Puts images and actions into one sequence and blocks attention between actions.",
    },
    {
      id: 8,
      authors: "Zheng, R., et al. (NVIDIA)",
      year: "2025",
      title: "FLARE: Robot Learning with Implicit World Modeling",
      venue: "arXiv:2505.15659",
      url: "https://arxiv.org/abs/2505.15659",
      note: "Trains a policy to describe the future; this part is removed on the robot and costs no time.",
    },
    {
      id: 9,
      authors: "Bjorck, J., Castañeda, F., Cherniadev, N., et al. (NVIDIA)",
      year: "2025",
      title: "GR00T N1: An Open Foundation Model for Generalist Humanoid Robots",
      venue: "arXiv:2503.14734",
      url: "https://arxiv.org/abs/2503.14734",
      note: "A model for humanoid robots with a slow and a fast part; its successor N1.5 uses FLARE.",
    },
    {
      id: 10,
      authors: "Assran, M., Bardes, A., Fan, D., Garrido, Q., et al.",
      year: "2025",
      title: "V-JEPA 2: Self-Supervised Video Models Enable Understanding, Prediction and Planning",
      venue: "arXiv:2506.09985",
      url: "https://arxiv.org/abs/2506.09985",
      note: "Predicts the effect of actions in a compact description, without producing images.",
    },
    {
      id: 11,
      authors: "Hansen, N., Su, H., & Wang, X.",
      year: "2024",
      title: "TD-MPC2: Scalable, Robust World Models for Continuous Control",
      venue: "ICLR 2024",
      url: "https://arxiv.org/abs/2310.16828",
      note: "Plans with a compact world model and a learned value of the last state.",
    },
    {
      id: 12,
      authors: "Snell, C., Lee, J., Xu, K., & Kumar, A.",
      year: "2024",
      title: "Scaling LLM Test-Time Compute Optimally can be More Effective than Scaling Model Parameters",
      venue: "arXiv:2408.03314",
      url: "https://arxiv.org/abs/2408.03314",
      note: "Examines how useful it is to compute several answers and let a judge choose.",
    },
    {
      id: 13,
      authors: "Gao, L., Schulman, J., & Hilton, J.",
      year: "2023",
      title: "Scaling Laws for Reward Model Overoptimization",
      venue: "ICML 2023",
      url: "https://arxiv.org/abs/2210.10760",
      note: "Measures how searching against an imperfect judge finally lowers the true quality.",
    },
    {
      id: 14,
      authors: "Zhai, X., Mustafa, B., Kolesnikov, A., & Beyer, L.",
      year: "2023",
      title: "Sigmoid Loss for Language Image Pre-Training (SigLIP)",
      venue: "ICCV 2023",
      url: "https://arxiv.org/abs/2303.15343",
      note: "An image model with knowledge of language, often used as the fixed target $E_{\\text{target}}$ in FLARE.",
    },
    {
      id: 15,
      authors: "Oquab, M., Darcet, T., Moutakanni, T., et al.",
      year: "2024",
      title: "DINOv2: Learning Robust Visual Features without Supervision",
      venue: "Transactions on Machine Learning Research (TMLR)",
      url: "https://arxiv.org/abs/2304.07193",
      note: "An image model without labels that describes shapes precisely; also used as a target.",
    },
    {
      id: 16,
      authors: "Hou, B., Li, G., Jia, J., et al.",
      year: "2026",
      title: "World Model for Robot Learning: A Comprehensive Survey",
      venue: "arXiv:2605.00080",
      url: "https://arxiv.org/abs/2605.00080",
      note: "Survey that orders robot models by how they join acting and foreseeing.",
    },
  ],
};
