import type { Chapter } from "@/lib/types";

export const fmChapter5: Chapter = {
  slug: "chapter-5-vla-architectures",
  number: "5",
  title: "Complete robot models: from RT-1 to humanoids",
  summary:
    "How perception, language and action were joined in one model, and how each new design (RT-1, RT-2, OpenVLA, π₀, GR00T, SmolVLA) solved a problem of the one before it.",
  published: "Nov 16, 2026",
  updated: "Dec 22, 2026",
  futureRef:
    "When a new model appears, ask five questions: which backbone, which form of action, one rate or two, does it reason, and for which robots? Check also how it treats the training signal of the action part (knowledge insulation). The parameter counts, rates and results in the table are a snapshot of December 2026 and will age; the reasons behind the designs will last longer.",
  introLiterature: {
    summary:
      "Six papers mark the way of this chapter: the first large transformer controller ([RT-1](#ref-1)), a policy that also learns from the web ([RT-2](#ref-2)), data from many robots ([OXE](#ref-3)), chunks predicted in one pass ([OpenVLA-OFT](#ref-6)), flow matching at 50 Hz ([$\\pi_0$](#ref-8)), and a barrier that protects what the large model knows ([Knowledge Insulation](#ref-10)).",
    papers: [
      {
        id: 1,
        authors: "Brohan et al.",
        year: "2022",
        title: "RT-1: Robotics Transformer for Real-World Control at Scale",
        venue: "RSS 2023 · arXiv:2212.06817",
        url: "https://arxiv.org/abs/2212.06817",
        note: "Shows that a transformer with 256 bins per action, a language-steered image network and 8 tokens per image can perform more than 700 real tasks.",
      },
      {
        id: 2,
        authors: "Brohan et al.",
        year: "2023",
        title: "RT-2: Vision-Language-Action Models Transfer Web Knowledge to Robotic Control",
        venue: "CoRL 2023 · arXiv:2307.15818",
        url: "https://arxiv.org/abs/2307.15818",
        note: "Trains vision-language models with 12–55 billion parameters on web questions and on robot actions written as text, and obtains understanding of things never seen in robot data.",
      },
      {
        id: 3,
        authors: "Open X-Embodiment Collaboration",
        year: "2023",
        title: "Open X-Embodiment: Robotic Learning Datasets and RT-X Models",
        venue: "ICRA 2024 · arXiv:2310.08864",
        url: "https://arxiv.org/abs/2310.08864",
        note: "Collects more than one million recordings from 22 kinds of robots and shows that robots profit from each other's data.",
      },
      {
        id: 6,
        authors: "Kim et al.",
        year: "2025",
        title: "Fine-Tuning Vision-Language-Action Models: Optimizing Speed and Success",
        venue: "RSS 2025 · arXiv:2502.19645",
        url: "https://arxiv.org/abs/2502.19645",
        note: "Predicts all actions of a chunk at the same time with continuous values, which makes it 26–43 times faster.",
      },
      {
        id: 8,
        authors: "Black et al.",
        year: "2024",
        title: "π0: A Vision-Language-Action Flow Model for General Robot Control",
        venue: "arXiv:2410.24164",
        url: "https://arxiv.org/abs/2410.24164",
        note: "Joins a 3B vision-language model to a 300M action module trained with flow matching, for skilful control at 50 Hz.",
      },
      {
        id: 10,
        authors: "Driess et al.",
        year: "2025",
        title: "Knowledge Insulating Vision-Language-Action Models: Train Fast, Run Fast, Generalize Better",
        venue: "arXiv:2505.23705",
        url: "https://arxiv.org/abs/2505.23705",
        note: "Trains the large model on FAST tokens and stops the noisy training signal of the flow module before it reaches the large model.",
      },
    ],
  },
  sections: [
    {
      paragraphs: [
        "*Imagine a well-read friend who knows every kitchen object by name but has never held a knife, and a skilled cook who does not speak your language. Together they could prepare any meal you describe. This chapter shows how engineers joined these two abilities in one model: broad knowledge from the internet, and the skill of moving a hand.*",
      ],
    },
    {
      heading: "What this chapter covers",
      paragraphs: [
        "A vision-language model (VLM) trained on the internet knows what a porcelain mug is, that a spill needs a sponge rather than a hammer, and which toy on the table is \"the extinct animal\". A policy trained on demonstrations knows how to close a gripper around a curved handle. For years these were separate networks. A **vision-language-action model (VLA)** joins them.",
"Two difficulties stand in the way. Smooth movements at 50–120 Hz do not fit well into a model that writes one token after another. And if the noisy training signals of movement pass through a pretrained VLM, they damage the knowledge it was chosen for. This is called **catastrophic forgetting** [10](#ref-10).",
        "You will need four ideas from earlier chapters: attention in transformers, images as patch tokens, action chunks, and flow matching. Each design in this chapter is an answer to the same question: how do camera images and words become smooth movements, quickly and without forgetting?",
        "There are six steps:",
      ],
      list: [
        "From **RT-1 to RT-2 to Open X-Embodiment (OXE)** [1](#ref-1) [2](#ref-2) [3](#ref-3), where a fast policy receives knowledge from the web and data from 22 robots.",
        "**Octo** [4](#ref-4), **OpenVLA** [5](#ref-5) and **OpenVLA-OFT** [6](#ref-6), which predicts a whole chunk at once.",
        "**$\\pi_0$** [8](#ref-8), **FAST** [7](#ref-7) and **knowledge insulation** [9](#ref-9) [10](#ref-10).",
        "Humanoids with a slow and a fast system (**GR00T N1** [11](#ref-11), **Figure Helix**) and the small model **SmolVLA** [12](#ref-12).",
        "How **one model controls different bodies**.",
        "A table of the models as of December 2026, with a calculation of whether a model fits on the computer of your robot.",
      ],
    },
    {
      heading: "1. From RT-1 to RT-2 and Open X-Embodiment",
      paragraphs: [
        "**RT-1** [1](#ref-1) showed that a transformer can control real robots on a large scale. A short history of camera images passes through an image network (EfficientNet). The instruction influences this network through **FiLM** layers (feature-wise linear modulation) [16](#ref-16), which strengthen or weaken single features. A module called **TokenLearner** reduces each image to 8 tokens, which a transformer then reads.",
"Each degree of freedom of the robot (3 for position, 3 for rotation, 1 for the gripper, plus the base and a stop signal) is divided into **256 equal bins**. With about 35 million parameters, trained on about 130,000 demonstrations of more than 700 tasks, RT-1 runs at about 3 Hz.",
        "RT-1 has **no knowledge from the internet**. It has only seen a few hundred patterns of instructions from kitchens. Ask it to \"pick up the extinct animal\" from a table with a plastic dinosaur and a banana, and it fails: the word \"extinct\" never occurred in its training. It can move, but it knows little about the world.",
        "**RT-2** [2](#ref-2) solves this in a surprisingly simple way. It keeps the 256 bins but writes them as **ordinary numbers in text**, such as `\"1 128 91 241 5 101 127\"`. A large VLM, **PaLI-X (55B)** or **PaLM-E (12B)**, is then trained on web data and robot data *at the same time* (**co-fine-tuning**). Because web data stays in the mix, the model keeps its knowledge and can use it: for \"extinct animal\" it reaches for the dinosaur.",
        "RT-2 still learned from the robots of a single laboratory. **Open X-Embodiment** [3](#ref-3) collected more than 60 datasets from **22 kinds of robots**, over one million recordings; later came collections from many real places, such as DROID [14](#ref-14). Policies trained on this mixture, RT-1-X and RT-2-X, did better than those trained on one robot, by about 50% on partner tasks with little data. Two problems remained: models with 12–55 billion parameters ran at about 1–3 Hz, and writing one token after another made smooth chunks too slow.",
      ],
      equations: [
        `\\mathcal{L}_{\\text{co}}(\\theta) = \\lambda_{\\text{web}}\\,\\mathcal{L}_{\\text{VLM}}(\\theta) + \\sum_{e=1}^{E} \\lambda_e\\,\\mathcal{L}_{\\text{act}}^{(e)}(\\theta)`,
      ],
      definitions: [
        {
          term: "$\\theta$",
          definition: "Parameters of the shared VLM, trained on web and robot data together.",
        },
        {
          term: "$\\mathcal{L}_{\\text{VLM}}(\\theta)$",
          definition: "Usual loss for questions about images, captions and locations from the web; it keeps the general knowledge alive.",
        },
        {
          term: "$\\mathcal{L}_{\\text{act}}^{(e)}(\\theta)$",
          definition: "Loss for the action tokens of robot $e$, one of $E = 22$ kinds.",
        },
        {
          term: "$\\lambda_{\\text{web}}, \\lambda_e$",
          definition: "Weights that balance web knowledge against accuracy on each robot.",
        },
      ],
    },
    {
      paragraphs: [
        "**How coarse, and how slow?** The loss above is a weighted sum of web learning and robot learning. For the actions, let each axis cover $[-1, 1]$ with $256$ bins. A bin is $\\Delta = 2 / 256 = 0.0078125$ wide, so the largest rounding error is $\\Delta / 2 \\approx 0.00391$. For a step of $\\pm 0.5\\text{ m}$ this is $\\pm 1.95\\text{ mm}$.",
"Now predict a chunk of $H = 8$ steps for an arm with $d_a = 7$ numbers per step, one after another. This takes $8 \\times 7 = 56$ tokens. At $12\\text{ ms}$ per token on a 7B model, one chunk needs $56 \\times 12\\text{ ms} = 672\\text{ ms}$, or $1.49$ chunks per second. This is enough to pick up a block, but not to catch something that moves.",
      ],
      quiz: {
        question:
          "RT-2 kept the 256 bins of RT-1 instead of adding an output for continuous numbers. Why did this help it to use web knowledge, and why did it not work for long chunks at a high rate?",
        answer:
          "Numbers written as text belong to the vocabulary the VLM already has. RT-2 needed no new output part: web learning and action learning share one loss, so knowledge about objects flows directly into actions. The problem is the number of tokens, which grows as $H \\times d_a$. A chunk of 8 steps with 7 numbers needs 56 passes of a model with billions of parameters, one after another. This pushes the rate below about 2 Hz, and every number is still rounded to one of 256 steps.",
      },
      expandables: [
        {
          kind: "math",
          title: "Going further: how RT-1 uses language and saves tokens",
          subtitle: "FiLM layers and TokenLearner in the image network of RT-1",
          paragraphs: [
            "RT-1 looks at six camera images of 300×300 pixels. With 81 tokens per image this makes 486 tokens, too many for attention at 3–10 Hz on the computers of the time. RT-1 [1](#ref-1) reduces the number of tokens and brings in the instruction already inside the image network, with **FiLM** [16](#ref-16) and **TokenLearner**.",
            "From the sentence embedding $e_{\\text{lang}} \\in \\mathbb{R}^{d}$, FiLM computes a scale and a shift $(\\gamma, \\beta)$ for each channel of the feature map $F \\in \\mathbb{R}^{h \\times w \\times C}$ (first formula). Channels that matter for the task are strengthened, others weakened.",
"TokenLearner then learns $M = 8$ attention maps $\\alpha_1, \\dots, \\alpha_M$ over the $h \\times w$ grid and forms one weighted average for each (second formula). The $81$ patches of an image become $8$ tokens, about ten times fewer ($486 \\to 48$ for six images). As the cost of attention grows with the square, it falls by a factor of **about 102** ($486^2 \\to 48^2$).",
          ],
          equations: [
            `\\operatorname{FiLM}(F, e_{\\text{lang}}) = \\big(1 + \\Delta\\gamma(e_{\\text{lang}})\\big) \\odot F + \\beta(e_{\\text{lang}})`,
            `z_m = \\sum_{i=1}^{h w} \\operatorname{softmax}_i\\!\\big(g_m(F_{\\text{FiLM}})\\big)\\, F_{\\text{FiLM}, i} \\in \\mathbb{R}^{C}, \\qquad m \\in \\{1, \\dots, M\\}`,
          ],
          code: {
            language: "python",
            content: `# RT-1 visual stem tensor shape trace (6-frame history, M=8 TokenLearner slots)
# imgs: [B, 6, 300, 300, 3], lang_emb: [B, 512]
feat = efficientnet_b3(imgs)                # [B, 6, 9, 9, 512]
gamma, beta = film_proj(lang_emb).chunk(2)  # [B, 1, 1, 1, 512] each
feat = (1.0 + gamma) * feat + beta          # channel-wise instruction gating
weights = softmax(token_mlp(feat), dim=2)   # [B, 6, 81, 8] spatial attention
tokens = einsum("bthwc,btkm->btmc", feat, weights)  # [B, 6, 8, 512] -> 48 tokens`,
          },
        },
      ],
    },
    {
      heading: "2. Octo, OpenVLA and predicting a chunk at once",
      paragraphs: [
        "With the OXE data available, two teams took opposite ways. **Octo** [4](#ref-4) does without a large VLM. It is a small transformer (**27–93 million** parameters), trained from the beginning on OXE, with a **diffusion** output that produces smooth chunks. Its movements are precise, but without web knowledge it understands new instructions less well.",
"**OpenVLA** [5](#ref-5) builds on the language model **Llama-2 7B** and the recipe of **Prismatic VLMs** [13](#ref-13), with two image encoders, **DINOv2** for geometry and **SigLIP** for meaning. It learned from 970,000 recordings. It did better than RT-2-X (55B) with seven times fewer parameters, but it still writes 256-bin tokens one after another, at about 6 steps per second.",
        "**OpenVLA-OFT** (optimised fine-tuning) [6](#ref-6) asks a simple question: once the model has seen the image and the instruction, do the action numbers really have to come one after another? They do not. Three changes are made:",
      ],
      list: [
        "**All at once.** Instead of generating $H \\times d_a$ tokens one by one, $H \\cdot d_a$ empty action slots are added to the input. The slots may look at each other in **both directions**, and all $H$ steps are read out after **one pass** [6](#ref-6).",
        "**Continuous numbers.** A small network predicts real numbers instead of 256 bins and is trained with the L1 loss (the absolute error). There is no rounding any more.",
        "**Language in the image encoder.** FiLM layers [16](#ref-16) let the instruction influence the image features, so that the encoder pays attention to the right objects early on.",
      ],
    },
    {
      paragraphs: [
        "Together these changes make the model **26 to 43 times faster** (up to about 109 steps per second with chunks of 8; 43 times faster on the two-armed robot ALOHA). The average success in the simulated benchmark LIBERO rises from 76.5% for OpenVLA to **97.1%** [6](#ref-6). The weak point is the L1 loss. If people pass a bowl on the left and on the right equally often, a model with one answer may choose something in between and touch the bowl. The flow models of the next section avoid this.",
      ],
      equations: [
        `\\hat{A}_{t:t+H} = g_\\psi\\!\\left(\\operatorname{Attn}_{\\text{bi}}\\big([Z_{\\text{vis}},\\, Z_{\\text{lang}},\\, E_{\\text{slot}}^{(1:H d_a)}]\\big)\\right), \\qquad \\mathcal{L}_{\\text{OFT}} = \\frac{1}{H d_a}\\sum_{h=0}^{H-1}\\sum_{j=1}^{d_a}\\left|\\hat{a}_{t+h,j} - a_{t+h,j}\\right|`,
      ],
      definitions: [
        {
          term: "$Z_{\\text{vis}}, Z_{\\text{lang}}$",
          definition: "Image tokens from DINOv2 and SigLIP, influenced by the instruction, and the tokens of the instruction.",
        },
        {
          term: "$E_{\\text{slot}}^{(1:H d_a)}$",
          definition: "$H \\cdot d_a$ empty action slots that are filled at the same time.",
        },
        {
          term: "$\\operatorname{Attn}_{\\text{bi}}$",
          definition: "A pass through the transformer in which all action slots can look at each other.",
        },
        {
          term: "$g_\\psi$",
          definition: "A small network that turns the result of each slot into one of the $H \\times d_a$ numbers.",
        },
      ],
    },
    {
      paragraphs: [
        "The formula says: read image, words and empty slots together, turn the slots into actions $\\hat{A}$, and train with the average absolute error. **How much time does this save?** Take $H = 8$ and $d_a = 7$, that is $56$ numbers, on a 7B model. Reading image and text takes $18\\text{ ms}$, and each further token $6\\text{ ms}$. One after another this makes $18 + 55 \\times 6 = 348\\text{ ms}$ per chunk, or $2.87$ chunks ($23.0$ action steps) per second.",
"OFT needs one slightly larger pass of about $22\\text{ ms}$ for all $56$ slots. This gives $1000 / 22 \\approx 45.5$ chunks or $364$ action steps per second, $15.8$ times faster in this example. The measurements in the paper, with chunks carried out on the robot, give $26\\text{–}43$ times.",
      ],
      diagram: {
        id: "fm-5-1",
        caption:
          "The red method writes the 56 numbers of a chunk one after another; the green one fills all slots in one pass. Change the length of the chunk and the speed of the target, and see how far the slow arm falls behind.",
      },
      quiz: {
        question:
          "OpenVLA-OFT reaches 97.1% on LIBERO with an L1 loss. Why can the same model still fail on a table where half of the demonstrations pass a wine glass on the left and half on the right?",
        answer:
          "For each observation, a network trained with the L1 loss gives a single answer, the median of the demonstrated actions. If half of them go left and half go right, every point between the two has the same L1 error, so nothing keeps the prediction away from the glass in the middle. To choose one side, the model has to represent several solutions, for example with diffusion or flow matching.",
      },
      expandables: [
        {
          kind: "reading",
          title: "Going further: papers behind OpenVLA",
          subtitle: "Image encoders, data and efficient fine-tuning",
          papers: [
            {
              authors: "Karamcheti et al.",
              year: "2024",
              title: "Prismatic VLMs: Investigating the Design Space of Visually-Conditioned Language Models",
              venue: "ICML 2024 · arXiv:2402.07865",
              url: "https://arxiv.org/abs/2402.07865",
              takeaway: "Shows that DINOv2 (fine geometry) and SigLIP (meaning) together locate objects better than either one alone.",
            },
            {
              authors: "Kim et al.",
              year: "2024",
              title: "OpenVLA: An Open-Source Vision-Language-Action Model",
              venue: "CoRL 2024 · arXiv:2406.09246",
              url: "https://arxiv.org/abs/2406.09246",
              takeaway: "Trains Prismatic with Llama-2 7B on 970,000 OXE recordings and shows how to adapt the model on a single A100 graphics card with LoRA.",
            },
            {
              authors: "Khazatsky et al.",
              year: "2024",
              title: "DROID: A Large-Scale In-The-Wild Robot Manipulation Dataset",
              venue: "RSS 2024 · arXiv:2403.12945",
              url: "https://arxiv.org/abs/2403.12945",
              takeaway: "Provides 76,000 recordings from 564 scenes and 86 tasks, and shows that different viewpoints and backgrounds make policies more robust.",
            },
            {
              authors: "Hu et al.",
              year: "2022",
              title: "LoRA: Low-Rank Adaptation of Large Language Models",
              venue: "ICLR 2022 · arXiv:2106.09685",
              url: "https://arxiv.org/abs/2106.09685",
              takeaway: "Adds small matrices ($\\Delta W = B A$, $r \\ll d$) to a large model and trains only these. OpenVLA and OFT adapt a 7B model in this way by changing less than 2% of its parameters.",
            },
          ],
        },
      ],
    },
    {
      heading: "3. Learning to move without forgetting: $\\pi_0$, FAST and knowledge insulation",
      paragraphs: [
        "Tasks such as folding laundry or assembling boxes need several possible solutions *and* smooth control at 50 Hz. For this the company Physical Intelligence developed **$\\pi_0$** [8](#ref-8). It joins **PaliGemma**, a VLM with 3 billion parameters, to an **action module** with 300 million, trained with **flow matching**. Both have their own weights but share their attention. The action module can therefore use everything the VLM has understood about the scene, and the VLM need not run again at each of the 10 flow steps.",
        "Two later works found a tension. **$\\pi_0$-FAST** [7](#ref-7) compresses a chunk at 50 Hz with a cosine transform (DCT) and byte-pair encoding (BPE) into about 30 tokens per robot arm. Training becomes up to 5 times faster, but writing these tokens one after another at run time is slower than the flow module.",
"The second finding concerns training. If the noisy training signal of flow matching, $\\nabla \\mathcal{L}_{\\text{CFM}}$, is passed back into the VLM, its random noise slowly damages what the model has learned from the web. If the VLM is frozen instead, its knowledge is safe, but it cannot adapt to the cameras and tasks of the robot.",
        "**Knowledge insulation** [10](#ref-10), used in **$\\pi_{0.5}$** [9](#ref-9), solves both. During training, the model has both outputs. The VLM learns to predict **FAST tokens** (and the next subtask in words), with the clean loss $\\mathcal{L}_{\\text{FAST}}(\\theta_{\\text{VLM}})$. The flow module reads the VLM, but a **stop-gradient**, written $\\operatorname{sg}(\\cdot)$, prevents its training signal from flowing back.",
"In this way the VLM adapts to the robot without being disturbed by noise. On the robot, the FAST tokens are not needed, and the fast 300M flow module produces the actions directly.",
      ],
      equations: [
        `\\mathcal{L}_{\\text{KI}}(\\theta_{\\text{VLM}}, \\theta_{\\text{act}}) = \\mathcal{L}_{\\text{FAST}}(\\theta_{\\text{VLM}}) + \\alpha\\,\\mathcal{L}_{\\text{CFM}}\\!\\left(\\theta_{\\text{act}},\\, \\operatorname{sg}(H_{\\text{VLM}})\\right)`,
      ],
      definitions: [
        {
          term: "$\\theta_{\\text{VLM}}, \\theta_{\\text{act}}$",
          definition: "Parameters of the VLM (3B) and of the action module (300M).",
        },
        {
          term: "$\\mathcal{L}_{\\text{FAST}}(\\theta_{\\text{VLM}})$",
          definition: "Loss for predicting FAST tokens and subtasks; it gives the VLM a clean training signal.",
        },
        {
          term: "$\\operatorname{sg}(H_{\\text{VLM}})$",
          definition: "The internal results of the VLM behind the stop-gradient: they can be read in the forward direction, but no training signal passes back.",
        },
        {
          term: "$\\mathcal{L}_{\\text{CFM}}$",
          definition: "Flow-matching loss $\\|v_\\theta(a_\\tau, \\tau) - (a_1 - a_0)\\|^2$, weighted by $\\alpha$; it changes only $\\theta_{\\text{act}}$.",
        },
      ],
    },
    {
      paragraphs: [
        "The formula adds the two losses, and each trains its own part of the model. **Two short calculations.** First the time per chunk: suppose the VLM needs $t_{\\text{VLM}} = 20\\text{ ms}$ once, and each flow step $t_{\\text{head}} = 2.5\\text{ ms}$. With $K_{\\text{steps}} = 10$ steps a chunk takes $20 + 10 \\times 2.5 = 45\\text{ ms}$. It contains 50 steps, enough for one full second at 50 Hz.",
"Then the training signal: for any weight $w \\in \\theta_{\\text{VLM}}$ of the VLM, the chain rule gives $\\frac{\\partial \\mathcal{L}_{\\text{CFM}}}{\\partial w} = \\frac{\\partial \\mathcal{L}_{\\text{CFM}}}{\\partial \\operatorname{sg}(H_{\\text{VLM}})} \\cdot 0 = 0$. The noise of the flow module never reaches $w$.",
      ],
      diagram: {
        id: "fm-5-2",
        caption:
          "A small model is trained in three ways. Train everything together, freeze the large model, or use knowledge insulation, and watch two curves: how many image questions are still answered correctly, and how large the action error is.",
      },
      quiz: {
        question:
          "On the robot only the flow module is used. Why does knowledge insulation still train the VLM on FAST tokens?",
        answer:
          "With the stop-gradient alone, the VLM would receive no training signal at all and would in effect be frozen. It could not adapt its image features to cameras on the wrist, to new viewpoints or to the robot. The FAST tokens provide a clean signal for this adaptation, and its knowledge from the web remains intact. At run time they are left out, because writing them one after another would cost time.",
      },
      expandables: [
        {
          kind: "math",
          title: "Going further: noise, compression and the stop-gradient",
          subtitle: "Why the flow loss is noisy, and how FAST shortens a chunk",
          paragraphs: [
            "In $\\pi_0$ [8](#ref-8), a demonstrated chunk $a_1 \\in \\mathbb{R}^{H \\times d_a}$ is joined to random noise $a_0 \\sim \\mathcal{N}(0, I)$ by a straight line, $a_\\tau = (1 - \\tau) a_0 + \\tau a_1$, with $\\tau \\in [0, 1]$ drawn from a Beta or an even distribution. The action module learns the velocity $u(a_\\tau \\mid a_1) = a_1 - a_0$ (first formula).",
"Since $a_0$ is random and little of the signal is visible near $\\tau \\approx 0$, the training signal varies strongly from one example to the next. Its variance $\\operatorname{Var}(\\nabla_{\\theta_{\\text{VLM}}} \\mathcal{L}_{\\text{CFM}})$ grows with $\\mathbb{E}[\\|a_1 - a_0\\|^2] \\propto H d_a$ and can overwhelm the pretrained knowledge of PaliGemma [10](#ref-10).",
            "**FAST** [7](#ref-7) uses the fact that neighbouring steps at 50 Hz are almost equal. For each joint it applies a cosine transform along the horizon $H$, rounds the coefficients and joins frequent patterns with byte-pair encoding (second formula). A smooth movement is described almost completely by its slow components, so $50 \\times 7 = 350$ numbers become about $25\\text{–}40$ tokens.",
          ],
          equations: [
            `a_\\tau = (1 - \\tau)a_0 + \\tau a_1, \\qquad \\mathcal{L}_{\\text{CFM}} = \\mathbb{E}_{\\tau, a_0, a_1}\\!\\left[\\big\\|v_{\\theta_{\\text{act}}}\\big(a_\\tau, \\tau, \\operatorname{sg}(H_{\\text{VLM}})\\big) - (a_1 - a_0)\\big\\|^2\\right]`,
            `C_k^{(j)} = \\sqrt{\\frac{2}{H}}\\sum_{h=0}^{H-1} a_{h,j}\\cos\\!\\left(\\frac{\\pi k(2h + 1)}{2H}\\right), \\qquad \\text{tokens} = \\operatorname{BPE}\\!\\left(\\operatorname{round}(\\gamma\\, C_{0:K}^{(1:d_a)})\\right)`,
          ],
          code: {
            language: "python",
            content: `# Knowledge Insulation forward + gradient isolation (training vs deployment)
kv_vlm = vlm_trunk.encode_kv(images, prompt)          # [B, N_ctx, d_vlm]
loss_fast = cross_entropy(fast_head(kv_vlm), fast_ids) # updates theta_VLM cleanly

# Stop-gradient barrier blocks noisy flow gradients from entering VLM weights
kv_detached = [k.detach() for k in kv_vlm]             # sg(H_VLM)
tau = sample_tau(B); a_tau = (1 - tau) * eps + tau * a_gt
v_pred = action_expert(a_tau, tau, kv_detached)        # 300M DiT / MoE expert
loss_cfm = mse(v_pred, a_gt - eps)                     # updates theta_act only`,
          },
        },
      ],
    },
    {
      heading: "4. A slow and a fast system: humanoids and small models",
      paragraphs: [
        "When an arm on a table pauses for $200\\text{ ms}$, nothing happens. When a walking humanoid does so, it falls. A humanoid needs two speeds at once: slow understanding (7–10 Hz) of the scene and the instruction, and fast reactions (120–200 Hz) to keep its balance, respond to contact and move smoothly.",
        "**NVIDIA Isaac GR00T N1** [11](#ref-11) therefore has two parts, named after Daniel Kahneman's slow and fast thinking. In the version with **2.2 billion parameters**, **System 2** is the VLM **Eagle-2** (about 1.34 billion, built from SmolLM2 and SigLIP-2). It runs at **10 Hz** and turns images and words into internal goal tokens. **System 1** is a **diffusion transformer (DiT)** trained with flow matching (about 0.86 billion). It runs at **120 Hz** and combines the state of the body with the latest result of System 2.",
        "In **GR00T N1.5** (June 2025) the VLM was replaced by a better one and stayed **frozen** during later training. The training also included FLARE, which predicts features of the future, and synthetic videos from DreamGen. On the real humanoid GR-1, instructions were followed in **93.3%** instead of **46.6%** of the cases. Several changes were made at once, so we cannot say how much of this comes from freezing alone. The result does fit the idea of knowledge insulation [10](#ref-10).",
"**Figure Helix** (Figure AI, 2025) separates the two speeds even further, for an upper body with 35 degrees of freedom: a VLM with 7B parameters at about 7–9 Hz, and a small network with about 80 million at **200 Hz**.",
        "At the other end is **SmolVLA** [12](#ref-12) with only **450 million** parameters: the VLM SmolVLM2 with a flow module of about 100 million. It runs on an ordinary graphics card or a small Jetson computer. Two ideas save time. It uses only the **first half of the layers** of the VLM, which halves the work with little loss. And it computes **asynchronously**: the next chunk is prepared while the robot still carries out the last one. Real-time chunking (**RTC**) [17](#ref-17) develops this second idea further.",
      ],
      equations: [
        `z_2(t) = f_{\\text{S2}}\\!\\left(o_{\\lfloor t / \\Delta t_2 \\rfloor \\Delta t_2},\\, \\ell\\right), \\qquad a_t = f_{\\text{S1}}\\!\\left(q_t,\\, o_t^{\\text{fast}},\\, z_2(t)\\right)`,
      ],
      definitions: [
        {
          term: "$z_2(t)$",
          definition: "Result of System 2, kept constant until the next update after $\\Delta t_2$ (for example $100\\text{ ms}$ at 10 Hz).",
        },
        {
          term: "$f_{\\text{S2}}, f_{\\text{S1}}$",
          definition: "The slow system (Eagle-2 with about 1.34B in GR00T, a 7B VLM in Helix) and the fast system (about 0.86B at 120 Hz, or a small network at 200 Hz).",
        },
        {
          term: "$q_t, o_t^{\\text{fast}}$",
          definition: "Fast measurements: joint positions and speeds, orientation or a wrist camera, every $\\Delta t_1$ ($8.33\\text{ ms}$ at 120 Hz).",
        },
      ],
    },
    {
      paragraphs: [
        "In words: the slow system looks only now and then, and the fast system uses its last result together with the newest measurements. **With the numbers of GR00T N1** [11](#ref-11), System 2 updates every $\\Delta t_2 = 1 / 10\\text{ Hz} = 100\\text{ ms}$ and System 1 every $\\Delta t_1 = 1 / 120\\text{ Hz} = 8.33\\text{ ms}$, that is $100 / 8.33 = 12$ corrections per update. If someone moves the object $30\\text{ ms}$ after an update, System 1 begins to react within $8.33\\text{ ms}$ instead of waiting another $70\\text{ ms}$.",
"**For SmolVLA** [12](#ref-12): reading the VLM at layer 16 of 32 halves the work per token, and a pass of $40\\text{ ms}$ shrinks to about $20\\text{ ms}$.",
      ],
      diagram: {
        id: "fm-5-3",
        caption:
          "Push the robot. With both systems, twelve quick corrections per slow update keep it upright. With the slow system alone, the correction comes too late.",
      },
      quiz: {
        question:
          "GR00T N1.5 kept its VLM frozen during training. Why might a VLM that is allowed to learn from robot data follow instructions *worse*?",
        answer:
          "The language in robot data is much poorer than on the internet. If the noisy training signal of the action part reaches the VLM, the model gets used to the few sentences in the demonstrations and forgets how to tell apart unfamiliar objects and places. Knowledge insulation protects against the same kind of forgetting.",
      },
      expandables: [
        {
          kind: "reading",
          title: "Going further: papers on two speeds and small models",
          subtitle: "Slow and fast systems, half-depth reading and asynchronous chunks",
          papers: [
            {
              authors: "Bjorck et al.",
              year: "2025",
              title: "GR00T N1: An Open Foundation Model for Generalist Humanoid Robots",
              venue: "NVIDIA · arXiv:2503.14734",
              url: "https://arxiv.org/abs/2503.14734",
              takeaway: "Describes the 2.2B model with a slow system at 10 Hz and a fast one at 120 Hz, trained on demonstrations, synthetic data and videos of people.",
            },
            {
              authors: "Shukor et al.",
              year: "2025",
              title: "SmolVLA: A Vision-Language-Action Model for Affordable and Efficient Robotics",
              venue: "Hugging Face LeRobot · arXiv:2506.01844",
              url: "https://arxiv.org/abs/2506.01844",
              takeaway: "Shows that 450 million parameters, half of the VLM's layers and asynchronous chunks are enough to run a VLA on ordinary graphics cards.",
            },
            {
              authors: "Black, Galliker & Levine",
              year: "2025",
              title: "Real-Time Execution of Action Chunking Flow Policies (RTC)",
              venue: "Physical Intelligence · arXiv:2506.07339",
              url: "https://arxiv.org/abs/2506.07339",
              takeaway: "Removes the jolt between two chunks by fixing the part of the new chunk that is already being carried out.",
            },
            {
              authors: "Ghosh et al. (Octo Model Team)",
              year: "2024",
              title: "Octo: An Open-Source Generalist Robot Policy",
              venue: "RSS 2024 · arXiv:2405.12213",
              url: "https://arxiv.org/abs/2405.12213",
              takeaway: "Shows how a small model with exchangeable inputs and outputs adapts quickly to new sensors and robots without a large VLM.",
            },
          ],
        },
      ],
    },
    {
      heading: "5. One model for many bodies",
      paragraphs: [
        "Laboratories use very different robots. One model may see a **Franka Panda** with 7 numbers per step (6 for the hand and 1 for the gripper), the two-armed **ALOHA** with 14, and a **humanoid** with 29 for legs, waist and arms, or more than 40 with fingers. Early models such as OpenVLA [5](#ref-5) describe every action as **7 numbers for the movement of one hand**. This works for one arm on a table, but not for two arms or a whole body.",
        "Newer models (**$\\pi_0$** [8](#ref-8), **$\\pi_{0.5}$** [9](#ref-9), **GR00T N1** [11](#ref-11)) use a **shared model in the middle and small, robot-specific parts at both ends**. For each robot $e$, a small network $E_e$ (the *stem*) turns the $d_s^{(e)}$ measurements of its joints into a vector of the common width $d_{\\text{model}}$. At the other end, a small network $D_e$ (the *head*) turns the result into the $d_a^{(e)}$ commands of this robot. Often all robots share one output of the largest width, $d_{\\max} = 32$, and a mask hides the unused channels.",
      ],
      equations: [
        `h_{\\text{state}} = E_e\\!\\left(s_t^{(e)}\\right) \\in \\mathbb{R}^{d_{\\text{model}}}, \\qquad \\hat{a}_{t:t+H}^{(e)} = D_e\\!\\left(H_{\\text{trunk}}\\right) \\odot m_e \\in \\mathbb{R}^{H \\times d_{\\max}}`,
      ],
      definitions: [
        {
          term: "$s_t^{(e)} \\in \\mathbb{R}^{d_s^{(e)}}$",
          definition: "Measurements of the robot's own state ($d_s = 7$, $14$, or $29+$).",
        },
        {
          term: "$E_e, D_e$",
          definition: "Small input and output networks of robot $e$, which translate between its joints and the shared model.",
        },
        {
          term: "$H_{\\text{trunk}} \\in \\mathbb{R}^{H \\times d_{\\text{model}}}$",
          definition: "Output of the shared model for the $H$ steps of a chunk.",
        },
        {
          term: "$m_e \\in \\{0, 1\\}^{d_{\\max}}$",
          definition: "Mask with a one for each used channel and a zero for each unused one, for example channels $8..32$ for an arm with 7 numbers.",
        },
      ],
    },
    {
      paragraphs: [
        "**How large are these extra parts?** Let the shared model have width $d_{\\text{model}} = 1536$ (typical for 2–3 billion parameters) and pad the actions to $d_{\\max} = 32$. A single matrix between the two has $1536 \\times 32 = 49{,}152$ weights. Two small networks for input and output with a middle layer of 512 have about $1.6$ million weights, less than **$0.08\\%$** of a model with 2.2 billion.",
"More than **$99.9\\%$** of the model is therefore shared by all robots, and what it learns with two arms can also help a robot with one.",
      ],
      diagram: {
        id: "fm-5-4",
        caption:
          "Choose a robot and see which of the 32 channels it uses. Only the small networks at the input and output change; more than 99.9% of the model stays the same.",
      },
      quiz: {
        question:
          "Why is it better to give a 7-joint arm and a 29-joint humanoid a common output of 32 channels with a mask than to describe both by the 7 numbers of one hand?",
        answer:
          "Seven numbers for one hand cannot describe a humanoid: 22 degrees of freedom, such as the waist, the second arm and the legs, would be lost. With 32 channels each robot keeps its own joints. The mask (`m_e`) leaves the unused channels out of the loss, so the small arm never receives a training signal for legs it does not have.",
      },
      expandables: [
        {
          kind: "math",
          title: "Going further: a fair loss for different robots",
          subtitle: "How to keep robots with many joints from dominating the training",
          paragraphs: [
            "If the squared errors are simply added up over the channels, an example from a robot with $29$ channels counts $29 / 7 \\approx 4.14$ times as much as one from a robot with $7$. The first formula therefore divides by the number of used channels, $\\|m_e\\|_1 = d_a^{(e)}$, after each channel has been normalised. All robots then have similar influence [8](#ref-8) [11](#ref-11).",
            "The second formula counts the parameters of the parts for one robot, with $d_{\\text{model}} = 1536$, a middle layer of $d_h = 512$ and $d_{\\max} = 32$. A new robot hardly changes the size of the model.",
          ],
          equations: [
            `\\mathcal{L}_{\\text{emb}}^{(e)} = \\frac{1}{H\\,\\|m_e\\|_1}\\sum_{h=0}^{H-1}\\left\\|\\left(\\hat{a}_{t+h}^{(e)} - a_{t+h}^{(e)}\\right)\\odot m_e\\right\\|_2^2`,
            `P_{\\text{stem}+\\text{head}}^{(e)} = \\underbrace{(d_s^{(e)} d_h + d_h d_{\\text{model}})}_{\\text{state stem } E_e} + \\underbrace{(d_{\\text{model}} d_h + d_h d_{\\max})}_{\\text{action head } D_e} \\approx 1.60\\text{M} \\;\\;\\left(0.073\\%\\text{ of } 2.2\\text{B}\\right)`,
          ],
          code: {
            language: "python",
            content: `class MaskedEmbodimentRouter(nn.Module):
    def forward(self, s_t, trunk_fn, emb_id, mask_32):
        h_state = self.stems[emb_id](s_t)            # [B, d_model]
        h_trunk = trunk_fn(h_state)                  # [B, H, d_model] (>99.9% shared)
        pred_32 = self.heads[emb_id](h_trunk)        # [B, H, 32]
        return pred_32 * mask_32[:, None, :]         # zero inactive DoF channels`,
          },
        },
      ],
    },
    {
      heading: "6. Comparing the models, and fitting them on a robot (December 2026)",
      paragraphs: [
        "Any VLA, including those published next week, can be described by five choices: **(1) the backbone**, trained from the beginning or a VLM of some size; **(2) the form of the action**: bins, FAST tokens [7](#ref-7), continuous numbers with L1 loss [6](#ref-6), diffusion or flow [4](#ref-4) [8](#ref-8); **(3) one rate or two** [11](#ref-11); **(4) reasoning**: does it act directly or think in steps first (Chapter 6)? **(5) the robots** it was made for [3](#ref-3).",
      ],
      diagram: {
        id: "fm-5-5",
        caption:
          "Choose two models, A and B, and compare them on five scales. Then set the memory and the rate your robot offers; the list on the right shows which models remain. The scores, and some of the rates, are illustrative estimates. The memory is meant for weights stored with 4 bits (SmolVLA and the older models: 16 bits).",
      },
    },
    {
      paragraphs: [
        "**About these numbers (December 2026).** Results of VLA models change every few months. Success rates that come only from the publisher of a model are marked \"publisher's figure\". Use the table to compare the designs rather than as a ranking.",
      ],
      table: {
        rows: [
          ["Model (year)", "Backbone", "Form of action", "Rate", "What was new", "Result and availability"],
          ["**RT-1** (2022) [1](#ref-1)", "EfficientNet with FiLM (35M)", "256 bins", "One rate (~3 Hz)", "8 tokens per image (TokenLearner)", "700+ tasks; weights not public"],
          ["**RT-2** (2023) [2](#ref-2)", "PaLI-X 55B / PaLM-E 12B", "256 bins written as text", "One rate (~1–3 Hz)", "Trained on web and robot data together", "Understands unfamiliar objects; not public"],
          ["**Octo** (2024) [4](#ref-4)", "Transformer without VLM (27–93M)", "Diffusion", "One rate (~10–20 Hz)", "Smooth chunks with several solutions", "Weights public; trained on OXE"],
          ["**OpenVLA-OFT** (2025) [6](#ref-6)", "Llama-2 7B + DINOv2/SigLIP", "Continuous, L1 loss", "One rate (~109 Hz with chunks)", "Whole chunk in one pass, FiLM", "97.1% on LIBERO, 26–43 times faster; public"],
          ["**π0 / π0-FAST** (2024–25) [8](#ref-8) [7](#ref-7)", "PaliGemma 3B + 300M expert", "Flow matching / FAST tokens", "VLM once per chunk, 50 Hz", "Smooth flow at 50 Hz; FAST trains 5 times faster", "Weights public (also in LeRobot)"],
          ["**π0.5** (2025) [9](#ref-9) [10](#ref-10)", "PaliGemma family + action module", "Flow, trained with FAST", "Subtasks in words, then actions", "Knowledge insulation (stop-gradient)", "Works in unknown homes; partly public"],
          ["**GR00T N1 / N1.5** (2025) [11](#ref-11)", "Eagle-2 ~1.34B + DiT ~0.86B (2.2B)", "Flow matching (DiT)", "Two rates: 10 Hz and 120 Hz", "Slow and fast system; VLM frozen in N1.5", "46.6% → 93.3% on GR-1 (publisher's figure); public"],
          ["**Figure Helix** (2025)", "7B VLM + ~80M network", "Continuous", "Two rates: ~8 Hz and 200 Hz", "Whole upper body, 35 degrees of freedom", "200 Hz with two arms (publisher's figure); not public"],
          ["**SmolVLA** (2025) [12](#ref-12)", "SmolVLM2 + flow module (450M)", "Flow matching", "Asynchronous, half of the VLM layers", "Small model, asynchronous chunks", "Runs on an ordinary graphics card; public"],
        ],
      },
    },
    {
      paragraphs: [
        "Does a model fit on the computer of your robot, and how fast does it run? Two numbers decide: the **memory** and the **memory bandwidth**, the speed at which data can be read from it.",
        "A robot processes one request at a time. When words are written one after another, all weights have to be fetched from memory for each word, and only about $1\\text{–}4$ operations are done per byte. The chip then spends most of its time waiting for data, and the bandwidth in GB/s matters more than the advertised computing power in TFLOPS. Reading the images is different: all their tokens pass through the model together, so there the computing power sets the limit.",
      ],
      equations: [
        `\\text{VRAM}_{\\text{total}} \\approx N_{\\text{params}} \\cdot \\frac{b}{8} + \\text{KV}_{\\text{cache}} + \\text{Act}_{\\text{buf}}, \\qquad P_{\\text{att}} = \\min\\!\\big(P_{\\text{peak}},\\; I \\cdot B_{\\text{mem}}\\big), \\qquad f_{\\max} = \\frac{H_{\\text{exec}}}{t_{\\text{VLM}} + K_{\\text{steps}}\\, t_{\\text{head}}}`,
      ],
      definitions: [
        {
          term: "$N_{\\text{params}},\\, b$",
          definition: "Number of parameters and bits per parameter ($b = 16$ for BF16, $8$ for FP8, $4$ for INT4).",
        },
        {
          term: "$I,\\, B_{\\text{mem}}$",
          definition: "Operations per byte read from memory ($1\\text{–}4$ when one request is written token by token), and memory bandwidth (for example $102\\text{ GB/s}$ on a Jetson Orin NX and $1008\\text{ GB/s}$ on an RTX 4090).",
        },
        {
          term: "$H_{\\text{exec}}$",
          definition: "Number of steps carried out from each chunk before the next one is computed (for example 8 to 25).",
        },
        {
          term: "$t_{\\text{VLM}},\\, K_{\\text{steps}},\\, t_{\\text{head}}$",
          definition: "Time of one VLM pass, number of flow or diffusion steps (1 for OFT, 5–10 for flow), and time per step.",
        },
      ],
    },
    {
      paragraphs: [
        "The first formula adds up the memory for the weights, the stored keys and values, and the working memory. The second is the roofline from Chapter 2, and the third gives the action steps per second. **Example: a Jetson Orin NX with 16 GB.** For **OpenVLA-OFT (7B)** with 16 bits, the weights alone need $7\\text{B} \\times 2\\text{ bytes} = 14.0\\text{ GB}$. With about $3\\text{ GB}$ for the rest this makes $17\\text{ GB}$, and the model does not fit.",
"With **4 bits** (about $0.55$ bytes per parameter with some extra data) the weights shrink to $3.9\\text{ GB}$ and the total to about $7\\text{ GB}$. The authors of OpenVLA measured similar values, $16.8$ and $7.0\\text{ GB}$ [5](#ref-5). The model fits, and only about a quarter of the bytes has to be read per pass. **SmolVLA (450M)** [12](#ref-12) needs $0.45\\text{B} \\times 2\\text{ bytes} = 0.9\\text{ GB}$ plus about $0.6\\text{ GB}$, in total $1.5\\text{ GB}$, even with 16 bits.",
      ],
      diagram: {
        id: "fm-5-6",
        caption:
          "Choose a model, the bits per weight and a computer. The left side shows which limit applies, the right side whether the memory suffices and how many steps per second are possible. This is an estimate, not a measurement. It assumes that about a third of the peak power can be used, which roughly fits the measured speed of OpenVLA-OFT. The peak values are rounded, and for the Orin modules they apply to 8-bit numbers.",
      },
      quiz: {
        question:
          "A robot with two arms carries a Jetson Orin NX with 16 GB and needs at least 30 steps per second. Which of these fit: OpenVLA-7B with 16 bits, π₀ (3.3B) with 4 bits, SmolVLA (450M) with 16 bits? And how do chunks ($H_{\\text{exec}}$) help to reach 30 Hz?",
        answer:
          "OpenVLA-7B with 16 bits needs about 17 GB and does not fit. π₀ with 4 bits (about 3.5 GB) and SmolVLA (about 1.5 GB) fit easily. Suppose one VLM pass with 10 flow steps takes about 250 ms on the Orin, or 4 chunks per second. If $H_{\\text{exec}} = 8\\text{–}16$ steps of each chunk are carried out, this gives 32–64 steps per second, more than the 30 needed. Asynchronous computing hides the waiting time.",
      },
      expandables: [
        {
          kind: "reading",
          title: "Going further: papers on the way to real use",
          subtitle: "Unknown homes, action tokens, conditioning and real-time execution",
          papers: [
            {
              authors: "Physical Intelligence",
              year: "2025",
              title: "π0.5: a Vision-Language-Action Model with Open-World Generalization",
              venue: "arXiv:2504.16054",
              url: "https://arxiv.org/abs/2504.16054",
              takeaway: "Works in real homes it has never seen, by combining knowledge insulation with subtasks expressed in words.",
            },
            {
              authors: "Pertsch et al.",
              year: "2025",
              title: "FAST: Efficient Action Tokenization for Vision-Language-Action Models",
              venue: "RSS 2025 · arXiv:2501.09747",
              url: "https://arxiv.org/abs/2501.09747",
              takeaway: "Compresses chunks at 50 Hz with a cosine transform and byte-pair encoding into a few tokens, and trains up to 5 times faster.",
            },
            {
              authors: "Perez et al.",
              year: "2018",
              title: "FiLM: Visual Reasoning with a General Conditioning Layer",
              venue: "AAAI 2018 · arXiv:1709.07871",
              url: "https://arxiv.org/abs/1709.07871",
              takeaway: "Scaling and shifting features ($\\gamma \\odot F + \\beta$) lets language influence an image network; used from RT-1 to OpenVLA-OFT.",
            },
            {
              authors: "Black, Galliker & Levine",
              year: "2025",
              title: "Real-Time Execution of Action Chunking Flow Policies",
              venue: "arXiv:2506.07339",
              url: "https://arxiv.org/abs/2506.07339",
              takeaway: "Joins asynchronous chunks smoothly, even when the model needs 50–100 ms per chunk.",
            },
          ],
        },
      ],
    },
    {
      heading: "What to remember",
      paragraphs: [
        "Each model solved a problem of the one before. RT-1 [1](#ref-1) showed that a transformer can control robots but knew only its training sentences. RT-2 [2](#ref-2) added knowledge from the web, and OXE [3](#ref-3) data from 22 kinds of robots. OpenVLA-OFT [6](#ref-6) predicts a whole chunk at once and became 26–43 times faster.",
"$\\pi_0$ [8](#ref-8) brought smooth flow control at 50 Hz, and knowledge insulation [10](#ref-10) protects the large model while it learns. GR00T [11](#ref-11) and Helix separate slow understanding from reactions at 120–200 Hz. SmolVLA [12](#ref-12) runs on small computers, and small input and output networks let one model control many bodies.",
        "All these models still have one thing in common: **they answer at once**. They look at an image and produce a chunk. They cannot stop to think when a task has three stages, when an obstacle must be avoided in depth, or when a cabinet door turns out to be locked. **Chapter 6** shows how robots can reason before they act, with written thoughts, marked points in the image and repeated checks.",
      ],
    },
  ],
  references: [
    {
      id: 1,
      authors: "Brohan, A., Brown, N., Carbajal, J., et al.",
      year: "2022",
      title: "RT-1: Robotics Transformer for Real-World Control at Scale",
      venue: "RSS 2023 · arXiv:2212.06817",
      url: "https://arxiv.org/abs/2212.06817",
      note: "Transformer policy with 256 bins, FiLM and TokenLearner, trained on 130,000 demonstrations.",
    },
    {
      id: 2,
      authors: "Brohan, A., Brown, N., Carbajal, J., et al.",
      year: "2023",
      title: "RT-2: Vision-Language-Action Models Transfer Web Knowledge to Robotic Control",
      venue: "CoRL 2023 · arXiv:2307.15818",
      url: "https://arxiv.org/abs/2307.15818",
      note: "PaLI-X (55B) and PaLM-E (12B), trained on web data and on robot actions written as text.",
    },
    {
      id: 3,
      authors: "Open X-Embodiment Collaboration (Padalkar, A., et al.)",
      year: "2023",
      title: "Open X-Embodiment: Robotic Learning Datasets and RT-X Models",
      venue: "ICRA 2024 · arXiv:2310.08864",
      url: "https://arxiv.org/abs/2310.08864",
      note: "More than one million recordings from 22 kinds of robots, with a benefit for each of them.",
    },
    {
      id: 4,
      authors: "Ghosh, D., Walke, H., Pertsch, K., et al. (Octo Model Team)",
      year: "2024",
      title: "Octo: An Open-Source Generalist Robot Policy",
      venue: "RSS 2024 · arXiv:2405.12213",
      url: "https://arxiv.org/abs/2405.12213",
      note: "Transformer with 27–93 million parameters and a diffusion output, trained on OXE.",
    },
    {
      id: 5,
      authors: "Kim, M. J., Pertsch, K., Karamcheti, S., et al.",
      year: "2024",
      title: "OpenVLA: An Open-Source Vision-Language-Action Model",
      venue: "CoRL 2024 · arXiv:2406.09246",
      url: "https://arxiv.org/abs/2406.09246",
      note: "Llama-2 7B with DINOv2 and SigLIP, trained on 970,000 OXE recordings.",
    },
    {
      id: 6,
      authors: "Kim, M. J., Finn, C., & Liang, P.",
      year: "2025",
      title: "Fine-Tuning Vision-Language-Action Models: Optimizing Speed and Success",
      venue: "RSS 2025 · arXiv:2502.19645",
      url: "https://arxiv.org/abs/2502.19645",
      note: "Predicts a chunk in one pass with continuous values and FiLM; 26–43 times faster and 97.1% on LIBERO.",
    },
    {
      id: 7,
      authors: "Pertsch, K., Stachowicz, K., Ichter, B., et al.",
      year: "2025",
      title: "FAST: Efficient Action Tokenization for Vision-Language-Action Models",
      venue: "RSS 2025 · arXiv:2501.09747",
      url: "https://arxiv.org/abs/2501.09747",
      note: "Compresses chunks with a cosine transform and byte-pair encoding, which speeds up training.",
    },
    {
      id: 8,
      authors: "Black, K., Brown, N., Driess, D., et al.",
      year: "2024",
      title: "π0: A Vision-Language-Action Flow Model for General Robot Control",
      venue: "arXiv:2410.24164",
      url: "https://arxiv.org/abs/2410.24164",
      note: "A 3B VLM with a 300M flow-matching module for control at 50 Hz.",
    },
    {
      id: 9,
      authors: "Physical Intelligence (Black, K., et al.)",
      year: "2025",
      title: "π0.5: a Vision-Language-Action Model with Open-World Generalization",
      venue: "arXiv:2504.16054",
      url: "https://arxiv.org/abs/2504.16054",
      note: "Combines subtasks in words with flow matching and works in homes it has never seen.",
    },
    {
      id: 10,
      authors: "Driess, D., Springenberg, J. T., Ichter, B., et al.",
      year: "2025",
      title: "Knowledge Insulating Vision-Language-Action Models: Train Fast, Run Fast, Generalize Better",
      venue: "arXiv:2505.23705",
      url: "https://arxiv.org/abs/2505.23705",
      note: "Stops the training signal of the flow module and trains the VLM on FAST tokens instead.",
    },
    {
      id: 11,
      authors: "Bjorck, J., Castañeda, F., Cherniadev, N., et al.",
      year: "2025",
      title: "GR00T N1: An Open Foundation Model for Generalist Humanoid Robots",
      venue: "NVIDIA · arXiv:2503.14734",
      url: "https://arxiv.org/abs/2503.14734",
      note: "Humanoid model with 2.2B parameters, a slow system at 10 Hz and a fast one at 120 Hz.",
    },
    {
      id: 12,
      authors: "Shukor, M., Aubakirova, D., Capuano, F., et al.",
      year: "2025",
      title: "SmolVLA: A Vision-Language-Action Model for Affordable and Efficient Robotics",
      venue: "Hugging Face LeRobot · arXiv:2506.01844",
      url: "https://arxiv.org/abs/2506.01844",
      note: "Small VLA with 450 million parameters, half-depth reading and asynchronous chunks.",
    },
    {
      id: 13,
      authors: "Karamcheti, S., Nair, S., Balakrishna, A., et al.",
      year: "2024",
      title: "Prismatic VLMs: Investigating the Design Space of Visually-Conditioned Language Models",
      venue: "ICML 2024 · arXiv:2402.07865",
      url: "https://arxiv.org/abs/2402.07865",
      note: "Combines DINOv2 and SigLIP; used in OpenVLA.",
    },
    {
      id: 14,
      authors: "Khazatsky, A., Pertsch, K., Nair, S., et al.",
      year: "2024",
      title: "DROID: A Large-Scale In-The-Wild Robot Manipulation Dataset",
      venue: "RSS 2024 · arXiv:2403.12945",
      url: "https://arxiv.org/abs/2403.12945",
      note: "76,000 recordings from many real places.",
    },
    {
      id: 15,
      authors: "Hu, E. J., Shen, Y., Wallis, P., et al.",
      year: "2022",
      title: "LoRA: Low-Rank Adaptation of Large Language Models",
      venue: "ICLR 2022 · arXiv:2106.09685",
      url: "https://arxiv.org/abs/2106.09685",
      note: "Fine-tunes a large model by training only small additional matrices.",
    },
    {
      id: 16,
      authors: "Perez, E., Strub, F., de Vries, H., Dumoulin, V., & Courville, A.",
      year: "2018",
      title: "FiLM: Visual Reasoning with a General Conditioning Layer",
      venue: "AAAI 2018 · arXiv:1709.07871",
      url: "https://arxiv.org/abs/1709.07871",
      note: "Lets a condition scale and shift the features of a network; used in RT-1 and OpenVLA-OFT.",
    },
    {
      id: 17,
      authors: "Black, K., Galliker, M. Y., & Levine, S.",
      year: "2025",
      title: "Real-Time Execution of Action Chunking Flow Policies",
      venue: "arXiv:2506.07339",
      url: "https://arxiv.org/abs/2506.07339",
      note: "Joins overlapping chunks smoothly while the next one is being computed.",
    },
  ],
};
