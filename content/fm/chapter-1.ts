import type { Chapter } from "@/lib/types";

export const fmChapter1: Chapter = {
  slug: "chapter-1-paradigm-shift",
  number: "1",
  title: "Why robots needed foundation models",
  summary:
    "Why software that writes essays still struggles to pick up a mug, what makes robot data so scarce, and how two kinds of large pretrained model, one that acts and one that predicts, work together.",
  published: "Nov 2, 2026",
  updated: "Dec 22, 2026",
  futureRef:
    "Two ideas from this chapter are useful whenever you read about a new robot model: the **data pyramid** and the **triangle of three models** (the policy $\\pi_\\theta$, the world model $p_\\phi$ and the inverse dynamics model $p_\\psi$) [13](#ref-13), [15](#ref-15), [16](#ref-16). Ask which layer of the pyramid the model learns from, which corner of the triangle it trains, and how it keeps small errors from growing like $O(\\epsilon T^2)$ [3](#ref-3). Model names change quickly; these three questions stay useful.",
  introLiterature: {
    summary:
      "These six works cover the main steps, from Moravec's paradox and the growth of small imitation errors to policies pretrained on the internet and the action models used today.",
    papers: [
      {
        id: 1,
        authors: "Hans Moravec",
        year: "1988",
        title: "Mind Children: The Future of Robot and Human Intelligence",
        venue: "Harvard University Press",
        note: "States Moravec's paradox: abstract reasoning needs little computation, while perception and movement draw on half a billion years of evolution.",
      },
      {
        id: 3,
        authors: "Stéphane Ross, Geoffrey J. Gordon, Drew Bagnell",
        year: "2011",
        title: "A Reduction of Imitation Learning and Structured Prediction to No-Regret Online Learning (DAgger)",
        venue: "AISTATS 2011",
        url: "https://arxiv.org/abs/1011.0686",
        note: "Proves that plain imitation can accumulate errors like $O(\\epsilon T^2)$ when the robot leaves the states it was trained on, and that collecting corrections along the way brings this back to $O(\\epsilon T)$.",
      },
      {
        id: 5,
        authors: "Jared Kaplan, Sam McCandlish, Tom Henighan, et al.",
        year: "2020",
        title: "Scaling Laws for Neural Language Models",
        venue: "arXiv:2001.08361",
        url: "https://arxiv.org/abs/2001.08361",
        note: "Shows that the loss of a language model falls as a smooth power law in computation, model size and amount of text. This explains why a robot model trained from scratch on $10^8$ tokens lacks data.",
      },
      {
        id: 10,
        authors: "Anthony Brohan, Noah Brown, Justice Carbajal, et al. (Google DeepMind)",
        year: "2023",
        title: "RT-2: Vision-Language-Action Models Transfer Web Knowledge to Robotic Control",
        venue: "CoRL 2023",
        url: "https://arxiv.org/abs/2307.15818",
        note: "Trains one model on internet images with questions and on robot actions written as tokens, so that knowledge from the web helps with objects the robot has never handled.",
      },
      {
        id: 11,
        authors: "Open X-Embodiment Collaboration (Abhishek Padalkar et al.)",
        year: "2023",
        title: "Open X-Embodiment: Robotic Learning Datasets and RT-X Models",
        venue: "ICRA 2024",
        url: "https://arxiv.org/abs/2310.08864",
        note: "Pools more than $10^6$ trajectories from 22 kinds of robot and shows that they help each other, while remaining about $10^5\\times$ smaller than web text collections.",
      },
      {
        id: 13,
        authors: "Kevin Black, Noah Brown, Danny Driess, et al. (Physical Intelligence)",
        year: "2024",
        title: "$\\pi_0$: A Vision-Language-Action Flow Model for General Robot Control",
        venue: "arXiv:2410.24164",
        url: "https://arxiv.org/abs/2410.24164",
        note: "Joins a pretrained vision-language model to an action module trained by flow matching on several kinds of robot data, for dexterous control at 50 Hz.",
      },
    ],
  },
  sections: [
    {
      paragraphs: [
        "*A computer program can write a sonnet and find a mistake in your code. Ask a robot to fetch a mug from a kitchen where the light has just been dimmed, and it may well knock the mug over. This chapter explains why the second task is harder, and what researchers now do about it.*",
      ],
    },
    {
      heading: "What this chapter covers",
      paragraphs: [
        "For decades, engineers divided a robot's work into separate modules. One module finds the mug in the image, the next works out its position and orientation, the next plans a path without collisions, and the last ones move the joints along that path. Each module can work very well under steady laboratory light on a clean table. In an unfamiliar kitchen at dusk the same robot often fails, because small mistakes add up from one module to the next.",
        "We will look at three causes. The first is **error build-up** in a chain of hand-designed modules. The second is **a shortage of physical data**: robot recordings are five to six orders of magnitude fewer than internet text [5](#ref-5), [11](#ref-11). The third is **covariate shift**: after a small slip the robot sees situations that were not in its training data, and its errors grow [2](#ref-2), [3](#ref-3).",
"The approach of this book is to start from a **foundation model**, a large model already trained on web data, and to connect it to the robot in a loop. Such a system can recognise what it sees, predict what an action will do, and correct itself before a grasp goes wrong [10](#ref-10), [13](#ref-13), [16](#ref-16).",
        "You need some familiarity with neural networks and probability, and a rough idea of how a transformer (the network behind chatbots) turns tokens into predictions. You do not need to have studied robotics. The chapter has six steps:",
"1. why a chain of modules is fragile; 2. Moravec's paradox [1](#ref-1) and what robot data costs; 3. three models that complete each other: a policy, a world model and an inverse dynamics model [4](#ref-4), [7](#ref-7), [14](#ref-14); 4. the data pyramid that feeds them [13](#ref-13), [15](#ref-15); 5. why errors can grow with the square of the task length, $O(\\epsilon T^2)$, and how feedback brings this back to $O(\\epsilon T)$ [3](#ref-3); 6. five design choices that organise the rest of the book.",
      ],
    },
    {
      heading: "1. A chain of modules is as weak as its links",
      paragraphs: [
        "The software of a traditional robot arm often looks like an assembly line with five stages. (1) **Perception** turns pixels into object labels. (2) **State estimation** computes the 6D pose of the object, that is, its position and orientation $(x, y, z, \\text{roll}, \\text{pitch}, \\text{yaw})$, and the state of the joints. (3) **Task and motion planning (TAMP)** searches for a sequence of steps and a geometric path. (4) **Trajectory optimisation** smooths speeds and accelerations within the limits of the joints. (5) **Low-level control** follows the result at 200–1000 Hz.",
        "On paper this is good engineering: you can replace the detector without touching the planner. In practice each hand-over **loses information**. Stage 1 discards the image and passes on only a box around the mug and a confidence score. Stage 2 discards the remaining uncertainty and passes on a single estimate of where the handle is. If the light dims, or a cereal box hides half of the handle, stage 1 becomes unsure, stage 2 guesses a pose that is 3 cm off, and stage 4 computes a perfectly smooth path into the side of the mug.",
        "A short formula shows how quickly this adds up. Suppose the chain has $M$ stages. When the scene differs from what the system was built for (an out-of-distribution, or OOD, shift of size $\\delta$), stage $i$ fails with probability $\\epsilon_i \\in [0, 1]$, independently of the others. The whole task succeeds only if every stage succeeds:",
      ],
      equations: [
        "P(\\text{success}) = \\prod_{i=1}^{M} (1 - \\epsilon_i) \\approx 1 - \\sum_{i=1}^{M} \\epsilon_i \\quad (\\text{for small } \\epsilon_i)",
      ],
    },
    {
      paragraphs: [
        "Here $M$ is the number of stages, $\\epsilon_i$ is the probability that stage $i$ gives an unusable result, and the product $\\prod_{i=1}^{M}(1 - \\epsilon_i)$ is the probability that *every* stage works, from the pixels to the motors. A single failure is enough to break the chain.",
        "Now some numbers. In bright light ($\\delta = 0$), let each of the $M = 5$ stages be $98\\%$ reliable ($\\epsilon_i = 0.02$). Then $P(\\text{success}) = 0.98^5 = 0.904$, or $90.4\\%$. Next, dim the light and clutter the counter ($\\delta = 0.25$). Detection fails with $\\epsilon_1 = 0.14$, pose estimation with $\\epsilon_2 = 0.10$, planning with $\\epsilon_3 = 0.06$, smoothing with $\\epsilon_4 = 0.05$ and tracking with $\\epsilon_5 = 0.04$.",
"Multiplying the success rates gives $0.86 \\times 0.90 \\times 0.94 \\times 0.95 \\times 0.96 \\approx 0.664$. One attempt in three fails. The arm can move perfectly well; the trouble is that **no later module sees the image, so none can notice that stage 1 was wrong**.",
        "A **foundation model in a loop** replaces these hand-overs with one learned representation, or with two closely connected models. Image features, the instruction and the robot's own joint readings (its *proprioception*) stay available until the action is chosen, and the scene is observed again every fraction of a second [8](#ref-8), [10](#ref-10), [13](#ref-13).",
      ],
      expandables: [
        {
          kind: "math",
          title: "Going further: why each hand-over loses information",
          subtitle: "The data processing inequality, and why failures of neighbouring stages come together",
          paragraphs: [
            "In a chain $X_{\\text{raw}} \\to Y_1 \\to Y_2 \\to \\dots \\to Y_M$, each stage sees only the output of the one before. The **data processing inequality** says that what the outputs reveal about the true scene $S$, measured by mutual information $I$, can never grow from one stage to the next (first formula).",
            "Real failures are also **correlated** rather than independent. If stage 1 misjudges a half-hidden mug edge, the pose solver in stage 2 receives a biased set of 3D points, and its failure rate given that mistake is much higher: $\\epsilon_{2\\mid 1} \\gg \\epsilon_2$. The second formula writes the exact chain of conditional probabilities. A model that looks at the scene again 20 times per second, every $50\\text{ ms}$, can correct an early mistake while the arm is still moving.",
          ],
          equations: [
            "I(S; X_{\\text{raw}}) \\ge I(S; Y_1) \\ge I(S; Y_2) \\ge \\dots \\ge I(S; Y_M)",
            "P(\\text{success}) = (1 - \\epsilon_1) \\prod_{i=2}^{M} \\big(1 - \\mathbb{P}(\\text{fail}_i \\mid \\text{ok}_{1..i-1})\\big)",
          ],
          list: [
            "**What a bounding box discards:** reducing a $224\\times 224\\times 3$ colour image ($150{,}528$ numbers) to 4 box coordinates and a class label discards $99.99\\%$ of the cues about surface direction and reflections that a gentle grasp needs.",
            "**What looking again brings:** if one action of a 20 Hz loop fails with probability $p_{\\text{err}}(\\delta)$ and the loop looks again $K_{\\text{replan}} = 3$ times before contact, the remaining failure rate is closer to $p_{\\text{err}}^2$ than to $1 - \\prod_{i=1}^5 (1 - \\epsilon_i)$.",
          ],
        },
      ],
    },
    {
      diagram: {
        id: "fm-1-1",
        caption:
          "Drag the mug and the box. The figure runs 20 random trials with five modules that look once (red) and with one model that looks 20 times per second (blue), and compares how far each grasp ends from the mug.",
      },
    },
    {
      quiz: {
        question:
          "You replace stage 1 of a five-stage chain with a new detector that is 95% reliable in clutter ($\\epsilon_1 = 0.05$). Stages 2 to 5 still fail 8% of the time each ($\\epsilon_{2..5} = 0.08$). What is the overall success rate, and why does the better detector not help more?",
        answer:
          "Multiply the five success rates: $0.95 \\times 0.92^4 = 0.95 \\times 0.7164 \\approx 0.681$, so 68.1% overall. A good first stage cannot rescue the chain, because each hand-over discards uncertainty and every later stage adds its own chance of failure [8](#ref-8), [10](#ref-10).",
      },
    },
    {
      heading: "2. Easy for a child, hard for a robot",
      paragraphs: [
        "Transformers changed language processing in 2018. Why did robotics not follow at once? Part of the answer is **Moravec's paradox** [1](#ref-1). Tasks that people find hard, such as chess, integrals or medical exams, need little sensory information and are well described in digital text. Tasks that a small child does before breakfast, such as peeling a soft banana without squashing it or pulling on a sleeve, rely on half a billion years of evolved vision and movement that nobody has written down.",
        "The result is a shortage of physical data. Large language models learn from web collections of about $D_{\\text{web}} \\sim 1.5 \\times 10^{13}$ tokens (small pieces of text), which cost almost nothing to copy [5](#ref-5), [6](#ref-6). The largest open collection of robot data across several robot types, **Open X-Embodiment (OXE)** [11](#ref-11), holds about $10^6$ real trajectories from 22 kinds of robot. **DROID** [12](#ref-12) adds about $7.6 \\times 10^4$ episodes recorded in varied everyday places. Three formulas help to measure the gap: how many trajectories a budget buys, how many times larger web data is, and how the loss of a model depends on its size and its data.",
      ],
      equations: [
        "N_{\\text{traj}} = \\frac{B}{c_{\\text{traj}}}, \\qquad R_{\\text{gap}} = \\frac{D_{\\text{web}}}{D_{\\text{robot}}}, \\qquad L(N, D) = L_\\infty + \\left(\\frac{N_0}{N}\\right)^{\\alpha_N} + \\left(\\frac{D_0}{D}\\right)^{\\alpha_D}",
      ],
    },
    {
      paragraphs: [
        "In the first formula, $B$ is the budget in dollars, $c_{\\text{traj}}$ the full cost of one checked trajectory (operator, robot, maintenance, resetting the scene) and $N_{\\text{traj}}$ the number you can afford. In the second, $R_{\\text{gap}}$ compares the tokens on the web, $D_{\\text{web}}$, with those in robot data, $D_{\\text{robot}}$. The third is the *scaling law* of Kaplan and Chinchilla [5](#ref-5), [6](#ref-6): the loss $L(N, D)$ falls smoothly towards a floor $L_\\infty$ as the number of parameters $N$ and the amount of data $D$ grow, at rates given by the exponents $\\alpha_N, \\alpha_D > 0$.",
        "Let us work this out. If each OXE episode yields about 250 tokens, $10^6$ trajectories make $D_{\\text{robot}} \\approx 2.5 \\times 10^8$ tokens. The ratio is $R_{\\text{gap}} = (1.5 \\times 10^{13}) / (2.5 \\times 10^8) = 60{,}000$, and compared with the trillions of frames of internet video the gap passes $10^6$. Physical contact, moreover, cannot be copied from web pages.",
"Robot data is usually recorded by *teleoperation*: a person steers the robot from a distance. At a realistic \\$25 per trajectory ($c_{\\text{traj}}$, with resets and failed attempts), $10^6$ trajectories cost \\$25M ($B$). Ten robots that each record 200 good trajectories per day would need $1{,}000{,}000 / 2{,}000 = 500$ days without a break.",
        "So training a model the size of GPT-4 from scratch on robot recordings is out of reach. The alternative is to reuse what can be learned from web images, text and videos of people. In the scaling law this raises the *effective* amount of data to $D_{\\text{eff}} = D_{\\text{robot}} + \\eta_{\\text{web}} D_{\\text{web}}$, where $\\eta_{\\text{web}}$ says how much web data helps. The costly robot recordings are then kept for what a video cannot show, above all contact [8](#ref-8), [10](#ref-10), [12](#ref-12).",
      ],
      expandables: [
        {
          kind: "reading",
          title: "Going further: robot data and scaling laws",
          subtitle: "Four papers on how variety and web pretraining change what a robot learns from its data",
          papers: [
            {
              authors: "Kaplan et al. & Hoffmann et al. (OpenAI / DeepMind)",
              year: "2020 / 2022",
              title: "Scaling Laws for Neural Language Models & Training Compute-Optimal LLMs (Chinchilla)",
              venue: "arXiv:2001.08361 / NeurIPS 2022",
              url: "https://arxiv.org/abs/2203.15556",
              takeaway: "Shows that tokens should grow roughly in proportion to parameters ($D \\approx 20 N$). A policy with 7 billion parameters trained from scratch would need about $1.4\\times 10^{11}$ robot tokens, more than 500 times the size of OXE.",
            },
            {
              authors: "Brohan et al. (Google Robotics)",
              year: "2022",
              title: "RT-1: Robotics Transformer for Real-World Control at Scale",
              venue: "RSS 2023 / arXiv:2212.06817",
              url: "https://arxiv.org/abs/2212.06817",
              takeaway: "Collected 130k episodes with 13 robots over 17 months. Transformer policies improve steadily with more varied tasks, but understand few new objects without web pretraining.",
            },
            {
              authors: "Open X-Embodiment Collaboration",
              year: "2023",
              title: "Open X-Embodiment: Robotic Learning Datasets and RT-X Models",
              venue: "ICRA 2024",
              url: "https://arxiv.org/abs/2310.08864",
              takeaway: "Brings together more than $10^6$ trajectories from 22 kinds of robot. Training on all of them improved the policies of single laboratories by 50% on average.",
            },
            {
              authors: "Khazatsky et al. (Stanford / Berkeley / TRI)",
              year: "2024",
              title: "DROID: A Large-Scale In-The-Wild Robot Manipulation Dataset",
              venue: "RSS 2024",
              url: "https://arxiv.org/abs/2403.12945",
              takeaway: "76,000 trajectories from 564 real scenes, recorded by 50 people with portable Franka arms. Training with these varied scenes made policies more successful and more robust.",
            },
          ],
        },
      ],
    },
    {
      diagram: {
        id: "fm-1-2",
        caption:
          "Choose a budget, a number of robots and how much web data helps ($\\eta$). On the left you see where the model lands on the scaling curve; on the right, the robots collecting the data. Watch how little the budget alone moves the red dot.",
      },
    },
    {
      quiz: {
        question:
          "A company raises \\$2M for data collection, at \\$20 per checked episode, with 8 robots that each record 150 episodes per day. How many trajectories can it buy, how long does this take, and what fraction of OXE's 1M episodes is that?",
        answer:
          "It can afford $N_{\\text{traj}} = 2{,}000{,}000 / 20 = 100{,}000$ trajectories. At $8 \\times 150 = 1{,}200$ episodes per day, this takes $100{,}000 / 1{,}200 \\approx 83.3$ days without a break. The result is 10% of OXE's episode count [11](#ref-11), still far below the scale of web pretraining [5](#ref-5).",
      },
    },
    {
      heading: "3. Three models: act, imagine, infer",
      paragraphs: [
        "Robot actions $a_t$ are expensive to record, while observations $o_t$ (images, video frames, text) are almost free. Every task gives a sequence $(o_1, a_1, o_2, a_2, \\dots, o_T)$ together with an instruction $\\ell$. From such sequences we can learn **three** different predictions: the next action, the next observation, or the action that lies between two observations. The three belong together like the corners of a triangle [4](#ref-4), [7](#ref-7), [14](#ref-14), [16](#ref-16):",
      ],
      equations: [
        "\\pi_\\theta(a_{t:t+H} \\mid o_{\\le t}, \\ell) \\quad (\\text{VLA Policy})",
        "p_\\phi(o_{t+1:t+H} \\mid o_{\\le t}, a_{t:t+H-1}) \\quad (\\text{World Model})",
        "p_\\psi(a_t \\mid o_t, o_{t+1}) \\quad (\\text{Inverse Dynamics Model})",
      ],
    },
    {
      paragraphs: [
        "Each line is a conditional probability: what stands left of the bar is predicted from what stands right of it. Here $o_{\\le t}$ is everything observed up to time $t$, $\\ell$ the instruction in words, and $a_{t:t+H}$ a short sequence (a *chunk*) of $H$ motor commands. The **vision-language-action (VLA) policy** $\\pi_\\theta$ goes from what the robot sees and is told directly to an action [10](#ref-10), [13](#ref-13). The **world model** $p_\\phi$ predicts what the robot will observe if it carries out a given action [4](#ref-4), [16](#ref-16). The **inverse dynamics model (IDM)** $p_\\psi$ works out which action must have happened between two images $o_t$ and $o_{t+1}$ [7](#ref-7), [14](#ref-14).",
        "Why all three? The policy is fast, since one pass through the network gives a chunk of motion. But it only reacts: it cannot ask \"if I push the pan handle 4 cm to the right, will the mug behind it fall?\" The world model answers that question before the gripper moves, and it can learn from video pairs $(o_t, o_{t+1})$ whenever the actions are known or estimated.",
"The inverse dynamics model supplies those estimates. It is used in Video PreTraining [7](#ref-7) and in models with learned \"latent\" actions such as LAPA [14](#ref-14). It turns videos without action labels into triples $(o_t, \\hat{a}_t, o_{t+1})$ with an estimated action $\\hat{a}_t$, which opens up millions of hours of ordinary video.",
        "A short calculation of time shows how the policy and the world model complete each other. One pass of a policy may take $64\\text{ ms}$ and give a chunk of 16 movements, enough for smooth motion. Suppose a small world model then checks $K = 7$ candidate chunks over $H = 10$ steps. One after the other, at $20\\text{ ms}$ each, this takes $7 \\times 20 = 140\\text{ ms}$: too slow for balance, but fine for planning at 7 Hz. All seven together on one graphics processor take about $28\\text{ ms}$ ($\\sim 35\\text{ Hz}$). For a little computation, the robot can imagine the spill *before* it happens.",
      ],
      expandables: [
        {
          kind: "math",
          title: "Going further: learning from videos without action labels",
          subtitle: "How estimated actions stand in for the missing ones",
          paragraphs: [
            "A policy $\\pi_\\theta$ and a world model $p_\\phi$ together give a probability for a whole sequence of observations and actions (first formula). In YouTube or Ego4D videos the actions $a_{1:T}$ are missing, and summing over all possible ones is too costly. We therefore let the inverse dynamics model $p_\\psi(a_t \\mid o_t, o_{t+1})$ propose likely actions and maximise a quantity that never exceeds the true log-likelihood, the *evidence lower bound* (ELBO, second formula):",
            "In LAPA [14](#ref-14) the estimated action $z_t \\in \\mathcal{Z}$ is one of a small set of learned codes ($|\\mathcal{Z}| \\approx 8\\text{--}16$ tokens), found with a VQ-VAE, a network that compresses its input to entries of a learned table. The small number of codes keeps the model from copying image noise and makes it describe movements that different robots share.",
          ],
          equations: [
            "p_{\\theta,\\phi}(o_{1:T}, a_{1:T} \\mid \\ell) = p(o_1) \\prod_{t=1}^{T-1} \\pi_\\theta(a_t \\mid o_{\\le t}, \\ell)\\, p_\\phi(o_{t+1} \\mid o_{\\le t}, a_{\\le t})",
            "\\log p(o_{1:T} \\mid \\ell) \\ge \\mathbb{E}_{\\hat{a} \\sim p_\\psi(\\cdot \\mid o_t, o_{t+1})} \\Big[ \\sum_t \\log p_\\phi(o_{t+1} \\mid o_{\\le t}, \\hat{a}_t) + \\log \\pi_\\theta(\\hat{a}_t \\mid o_{\\le t}, \\ell) \\Big] + \\mathcal{H}(p_\\psi)",
          ],
          code: {
            language: "python",
            content: "# Choose an action by imagining several (policy + world model)\n# o_hist: [1, T_obs, C, H, W], goal: str\ncandidates = vla_policy.sample_chunks(o_hist, goal, K=7)   # [K, H, d_act]\n# Imagine all K candidates together in ~28 ms\nz_0 = world_model.encode(o_hist).expand(K, -1, -1)         # [K, N_lat, d]\nz_pred = world_model.rollout_batch(z_0, candidates)        # [K, H, N_lat, d]\ncosts = collision_cost(z_pred) + goal_distance(z_pred, goal)\nbest_chunk = candidates[costs.argmin()]                    # execute safe chunk",
          },
        },
      ],
    },
    {
      table: {
        rows: [
          ["Model", "Distribution", "Needs action labels?", "Speed", "Main strength", "Main weakness"],
          ["**VLA policy** ($\\pi_\\theta$)", "$p(a_{t:t+H} \\mid o_{\\le t}, \\ell)$", "Yes (or estimated actions)", "Fast (10–50 Hz)", "Goes directly from meaning to motion", "Does not look ahead"],
          ["**World model** ($p_\\phi$)", "$p(o_{t+1:t+H} \\mid o_{\\le t}, a_{t:t+H-1})$", "Yes, unless it only predicts video", "Slower (must imagine each step)", "Answers \"what if\" questions", "Can invent wrong contact physics"],
          ["**Inverse dynamics** ($p_\\psi$)", "$p(a_t \\mid o_t, o_{t+1})$", "A small labelled set", "Used offline, for labelling", "Turns plain video into training data", "Scale of the action can be ambiguous"],
        ],
      },
    },
    {
      diagram: {
        id: "fm-1-3",
        caption:
          "Drag the wine glass and the mug. In the first mode the policy acts at once; in the second, the world model checks seven paths and picks a safe one. In the third mode, click to add video frames and see the action inferred between them.",
      },
    },
    {
      quiz: {
        question:
          "You have 50,000 hours of kitchen videos of people, without labels, and only 5,000 teleoperated robot trajectories. How can $p_\\psi$ (IDM) and $p_\\phi$ (world model) make use of the videos before $\\pi_\\theta$ is fine-tuned?",
        answer:
          "First train the inverse dynamics model $p_\\psi(a_t \\mid o_t, o_{t+1})$, often with shared latent actions, on the 5,000 robot trajectories and on tracked human hands [7](#ref-7), [14](#ref-14). Use it to estimate actions $\\hat{a}_t$ throughout the 50,000 hours of video. The triples $(o_t, \\hat{a}_t, o_{t+1})$ then pretrain both the world model $p_\\phi$ and the policy on real kitchens and objects. The 5,000 exact robot demonstrations are kept for the final adjustment.",
      },
    },
    {
      heading: "4. The data pyramid",
      paragraphs: [
        "No single dataset teaches both a wide vocabulary and contact control to the millimetre. Robot foundation models therefore learn from a **data pyramid** [13](#ref-13), [15](#ref-15). The paper on GR00T N1 draws it with three layers; here we use four and separate the web from video [15](#ref-15). The wide base is **web text and images with questions** (visual question answering, VQA; $\\mathcal{D}_1$). It teaches that \"extinct animal\" can mean the plastic dinosaur and that \"clean the spill\" calls for paper towels [10](#ref-10). Above it lies **video of people**, from the internet or from head-mounted cameras ($\\mathcal{D}_2$), which shows how hands turn lids and how liquids pour [7](#ref-7), [14](#ref-14).",
"The third layer is **simulation and data from other robots** ($\\mathcal{D}_3$), such as OXE and synthetic DreamGen sequences, which teaches how arms move in general [11](#ref-11), [15](#ref-15). The narrow top is **teleoperation of the target robot** ($\\mathcal{D}_4$): very little data, but the only layer that shows your exact gripper and its forces [12](#ref-12), [13](#ref-13).",
        "A model trained only on the top forgets what it knew: it handles ten laboratory mugs well and no longer recognises a mug in a messy kitchen. A model trained only on the base can talk about objects but drops them. So we train on all four layers together and give each a weight:",
      ],
      equations: [
        "\\mathcal{L}(\\theta) = \\sum_{k=1}^{4} w_k \\, \\mathbb{E}_{(x, y) \\sim \\mathcal{D}_k} \\big[ \\ell_k(f_\\theta(x), y) \\big], \\qquad \\sum_{k=1}^{4} w_k = 1",
      ],
    },
    {
      paragraphs: [
        "The total loss $\\mathcal{L}(\\theta)$ is a weighted average of the losses on the four layers. The index $k \\in \\{1, 2, 3, 4\\}$ runs from web data up to teleoperation of the target robot, $w_k \\ge 0$ is the share of layer $k$ in each training batch, $\\mathcal{D}_k$ is its dataset and $\\ell_k$ its loss: cross-entropy for web questions, prediction of frames for video, flow matching or cross-entropy on action bins for robot actions [9](#ref-9), [13](#ref-13).",
        "Take a training batch of $B = 256$ examples with the weights $(w_1, w_2, w_3, w_4) = (0.25, 0.25, 0.30, 0.20)$. Each step then sees $64$ web examples, $64$ video clips, $77$ sequences from other robots or simulation and $51$ demonstrations on the target robot.",
"What if we set $w_1 = w_2 = 0$? Within a few thousand steps the narrow laboratory data overwrites the visual knowledge of the pretrained model, and unseen objects are no longer recognised. If instead $w_4 = 0$, precision on the target robot stops improving, because no other layer matches the behaviour of its fingers [13](#ref-13), [15](#ref-15).",
      ],
      expandables: [
        {
          kind: "reading",
          title: "Going further: four ways to build the pyramid",
          subtitle: "How well-known models gather and weight their data",
          papers: [
            {
              authors: "Baker et al. (OpenAI)",
              year: "2022",
              title: "Video PreTraining (VPT): Learning to Act by Watching Unlabeled Online Videos",
              venue: "NeurIPS 2022",
              url: "https://arxiv.org/abs/2206.11795",
              takeaway: "Trained an inverse dynamics model on 2,000 hours of labelled play and used it to label 70,000 hours of video. The resulting agent reached skills, such as crafting a diamond pickaxe, that small imitation datasets do not allow.",
            },
            {
              authors: "Ye et al. (KAIST / UW / NVIDIA / Ai2)",
              year: "2024",
              title: "Latent Action Pretraining from Videos (LAPA)",
              venue: "ICLR 2025",
              url: "https://arxiv.org/abs/2410.11758",
              takeaway: "Pretrained robot policies only on videos of people and from the internet, with learned action tokens. On unseen instructions they did better than policies trained with true action labels.",
            },
            {
              authors: "Black et al. (Physical Intelligence)",
              year: "2024",
              title: "$\\pi_0$: A Vision-Language-Action Flow Model for General Robot Control",
              venue: "arXiv:2410.24164",
              url: "https://arxiv.org/abs/2410.24164",
              takeaway: "Combined web pretraining, OXE data from many robots and more than 10,000 hours of its own dexterous teleoperation in one flow-matching model that runs at 50 Hz.",
            },
            {
              authors: "Bjorck et al. (NVIDIA GEAR)",
              year: "2025",
              title: "GR00T N1: An Open Foundation Model for Generalist Humanoid Robots",
              venue: "arXiv:2503.14734",
              url: "https://arxiv.org/abs/2503.14734",
              takeaway: "Used a pyramid of three layers: real humanoid teleoperation, synthetic sequences generated by neural networks, and web and human video with latent action tokens.",
            },
          ],
        },
      ],
    },
    {
      diagram: {
        id: "fm-1-4",
        caption:
          "Drag the dot to choose how much web data, video and teleoperation goes into training. On the right, 80 training steps move the model between a region that is good at meaning and one that is good at contact.",
      },
    },
    {
      heading: "5. Why small imitation errors grow",
      paragraphs: [
        "Suppose you have a good model and a balanced data pyramid. You train a policy $\\pi_\\theta$ by *behaviour cloning* (BC): it learns to predict the expert's action $a_t^*$ from each image $o_t^*$ the expert saw. The loss on held-out images goes down as it should. Then you run it on the real robot, and within two seconds the wrist has drifted two centimetres and pushes the bowl off the counter. What went wrong?",
        "This is **covariate shift** [2](#ref-2), [3](#ref-3). During training, the images come from the states that the expert visits, with distribution $d_{\\pi^*}(s)$. During execution, the robot's *own* earlier mistakes decide what it sees next, which gives another distribution $d_\\pi(s)$. The expert never drifted 2 cm to the left of the bowl on purpose, so the data contains no example of how to come back. A small mistake leads to a slightly unfamiliar image, which leads to a larger mistake, and so on over $T$ steps. Two bounds compare the extra cost with and without corrections:",
      ],
      equations: [
        "J(\\pi) - J(\\pi^*) \\le \\epsilon \\, T^2 \\quad (\\text{naive open-loop BC}), \\qquad J(\\pi) - J(\\pi^*) \\le \\epsilon \\, T \\quad (\\text{DAgger / feedback recovery})",
      ],
    },
    {
      paragraphs: [
        "$J(\\pi)$ is the expected total cost over a task of length $T$, $\\pi^*$ is the expert, and $\\epsilon$ is the probability of a mistake at one step, measured on the training data. Why $T^2$ for plain behaviour cloning? If the policy makes a mistake at step $t$ (probability $\\epsilon$), it may fail at *all* $(T - t)$ remaining steps. Adding these up gives $\\sum_{t=1}^{T} \\epsilon (T - t) = \\epsilon \\frac{T(T-1)}{2} = O(\\epsilon T^2)$ [2](#ref-2).",
        "Take a task of $T = 50$ steps and an error rate of only $\\epsilon = 0.02$ ($2\\%$ per step). A mistake costs at most 1 per step, so a run can cost at most 50. For plain behaviour cloning the bound is $\\epsilon T^2 = 0.02 \\times 50^2 = 50$: it allows the worst possible run, in which the robot is lost almost from the beginning.",
"Now add **examples of recovery**. They can come from DAgger, the method of Ross, Gordon and Bagnell [3](#ref-3), from an operator who steps in to correct the robot, from short action chunks with frequent replanning [9](#ref-9), or from checks with a world model [16](#ref-16). Once the policy knows how to return to the expert's path, each mistake costs only a short recovery. If this recovery costs about as much as one bad step, the bound falls to $\\epsilon T = 0.02 \\times 50 = 1$, which is **50 times smaller**.",
        "There is a practical limit. DAgger solves the problem in theory, but on a real robot collecting corrections is slow, and dangerous if a drifting policy hits something. Current robot models therefore combine **action chunking** (fewer decisions, so a smaller effective $T$) [9](#ref-9), **recovery data** with small disturbances added to the position, and **imagined runs in a world model** that catch bad motions before the arm moves [16](#ref-16).",
      ],
      expandables: [
        {
          kind: "math",
          title: "Going further: proof of the two bounds",
          subtitle: "The argument of Ross, Gordon and Bagnell (2010, 2011), and the effect of action chunks",
          paragraphs: [
            "Let the cost of a step be $c(s, a) \\in [0, 1]$ and let the error rate on the expert's states satisfy $\\mathbb{P}_{s \\sim d_{\\pi^*}}(\\pi(s) \\neq \\pi^*(s)) \\le \\epsilon$. Let $p_t$ be the probability that $\\pi$ has made no mistake before step $t \\in \\{1, \\dots, T\\}$. Adding the error probabilities gives $1 - p_t \\le (t - 1)\\epsilon$. After a first mistake we assume the worst, a cost of $1$ at each remaining step (first formula):",
            "With **DAgger** [3](#ref-3) the dataset $\\mathcal{D}$ comes to contain the states that the policy itself visits, $d_\\pi$. The expected error per step *on those states* is then at most $\\epsilon_N$, and adding up $T$ steps gives $J(\\pi) - J(\\pi^*) \\le u \\, \\epsilon_N T$, where the constant $u$ is the cost of recovering from one mistake (second formula). **Action chunks** of length $H$ [9](#ref-9) reduce the number of decisions at which errors can build up to $T_{\\text{eff}} = \\lceil T / H \\rceil$.",
          ],
          equations: [
            "J(\\pi) - J(\\pi^*) \\le \\sum_{t=1}^{T} \\Big( p_t \\cdot 0 + (1 - p_t) \\cdot 1 \\Big) \\le \\sum_{t=1}^{T} (t-1)\\epsilon = \\epsilon \\frac{T(T-1)}{2} = O(\\epsilon T^2)",
            "\\text{DAgger: } \\mathbb{E}_{s \\sim d_\\pi}\\big[\\ell(s, \\pi)\\big] \\le \\epsilon_N \\implies J(\\pi) - J(\\pi^*) \\le u\\,\\epsilon_N T = O(\\epsilon T)",
          ],
        },
      ],
    },
    {
      diagram: {
        id: "fm-1-5",
        caption:
          "Click inside the corridor to add a human correction. The figure fits a smooth correction field to your points and lets 16 runs follow it (blue); the red runs have no corrections and drift away.",
      },
    },
    {
      quiz: {
        question:
          "A team changes its policy from 5 Hz ($T = 40$ steps for a task of 8 seconds) to 50 Hz ($T = 400$ steps), with plain behaviour cloning one step at a time and the same $\\epsilon = 0.01$. Why does the success rate on the real robot often *drop*?",
        answer:
          "With ten times more steps, the bound $\\epsilon T^2$ grows by a factor of 100, from $0.01 \\times 40^2 = 16$ to $0.01 \\times 400^2 = 1{,}600$ [2](#ref-2). This is more than the 400 steps of the whole task, so the bound no longer promises anything. In addition, neighbouring images at 50 Hz look almost the same, so the policy may learn to repeat its last action instead of looking. Action chunks or corrections make the effective task short again [3](#ref-3), [9](#ref-9).",
      },
    },
    {
      heading: "6. Five design choices behind every model",
      paragraphs: [
        "New robot models appear every month, and learning their names by heart is of little use. Five design choices describe every system in this book, from OpenVLA and $\\pi_0$ [13](#ref-13) to GR00T [15](#ref-15), world models in the style of Genie [16](#ref-16) and planners that search while the robot runs:",
      ],
      definitions: [
        {
          term: "Choice 1 · How the robot perceives (Chapter 2)",
          definition:
            "How several cameras, depth, written instructions and the robot's joint readings become tokens in one shared representation, without losing what the model learned from the web [10](#ref-10).",
        },
        {
          term: "Choice 2 · How it expresses actions (Chapters 3–6)",
          definition:
            "How a network connects separate language tokens with smooth, fast motor commands: actions cut into bins [8](#ref-8), [10](#ref-10), compressed FAST tokens, or continuous outputs from diffusion [9](#ref-9) and flow matching [13](#ref-13).",
        },
        {
          term: "Choice 3 · Whether it predicts the world (Chapters 7–10)",
          definition:
            "Whether the system only reacts, or also imagines future images or states $p_\\phi(o_{t+1:t+H} \\mid o_{\\le t}, a_{t:t+H-1})$ to check its actions, to simulate, and to learn from video [4](#ref-4), [16](#ref-16).",
        },
        {
          term: "Choice 4 · How it keeps learning (Chapter 11)",
          definition:
            "How the model gathers data from many robots [11](#ref-11), [12](#ref-12) and becomes better than the people who taught it, with reinforcement learning (RL), human preferences, a fast and a slow system side by side [15](#ref-15), or search with a world model.",
        },
        {
          term: "Choice 5 · How it is tested and kept safe (Chapter 12)",
          definition:
            "How to measure honestly whether a robot copes with new situations, and how to guarantee safety in real time on the computer it carries.",
        },
      ],
      expandables: [
        {
          kind: "reading",
          title: "Going further: works behind the five choices",
          subtitle: "Four papers and surveys worth reading in full",
          papers: [
            {
              authors: "David Ha, Jürgen Schmidhuber",
              year: "2018",
              title: "World Models",
              venue: "NeurIPS 2018",
              url: "https://arxiv.org/abs/1803.10122",
              takeaway: "Splits an agent into vision (an image compressor), memory (a network that predicts the next state) and a small controller, and shows that the controller can be trained inside the learned simulator.",
            },
            {
              authors: "Cheng Chi, Siyuan Feng, Yilun Du, et al.",
              year: "2023",
              title: "Diffusion Policy: Visuomotor Policy Learning via Action Diffusion",
              venue: "RSS 2023",
              url: "https://arxiv.org/abs/2303.04137",
              takeaway: "Predicts a whole chunk of actions by removing noise step by step. This captures several valid grasps instead of averaging them, and avoids simply copying the last action.",
            },
            {
              authors: "Brohan et al. (Google DeepMind)",
              year: "2023",
              title: "RT-2: Vision-Language-Action Models Transfer Web Knowledge to Robotic Control",
              venue: "CoRL 2023",
              url: "https://arxiv.org/abs/2307.15818",
              takeaway: "Introduced the vision-language-action model: robot actions are written as text tokens in a model pretrained on the web.",
            },
            {
              authors: "Bohan Hou, Gen Li, Jindou Jia, et al.",
              year: "2026",
              title: "World Model for Robot Learning: A Comprehensive Survey",
              venue: "arXiv:2605.00080",
              url: "https://arxiv.org/abs/2605.00080",
              takeaway: "Reviews world models for robots in three roles: linked to a policy, as learned simulators, and as planners that imagine video.",
            },
          ],
        },
      ],
    },
    {
      diagram: {
        id: "fm-1-6",
        caption:
          "Switch the five design choices on and off and watch the arm: 3D vision, action chunks, looking ahead with a world model, tuning by reinforcement learning, and the safety filter (a control barrier function, CBF). The plot shows the distance of the hand to the goal and to the hazard. This simple model checks only the hand, not the rest of the arm, and its numbers are illustrative.",
      },
    },
    {
      heading: "What to remember",
      paragraphs: [
        "We began with a question: why does software that passes exams still knock over a mug in a dim kitchen? There are three reasons. A chain of modules multiplies the failure rates of its stages ($\\prod (1-\\epsilon_i)$). A robot model trained from scratch has too little data, because trajectories cost money and days while web text is almost free [1](#ref-1), [5](#ref-5), [11](#ref-11). And plain imitation builds up errors ($O(\\epsilon T^2)$) as soon as the arm leaves the expert's path [2](#ref-2), [3](#ref-3).",
        "The answer that this book follows has four parts: take the meaning of words and images from web pretraining [10](#ref-10), learn from video with inverse dynamics and world models [7](#ref-7), [14](#ref-14), [16](#ref-16), train on all four layers of the data pyramid [13](#ref-13), [15](#ref-15), and keep observing while acting in short chunks [9](#ref-9).",
        "**Chapter 2** begins with the senses of the robot. How do you give a transformer three camera images, a sentence and the pose of the wrist, so that it knows both *what* a mug is and *where* its handle is, to the millimetre?",
      ],
    },
  ],
  references: [
    {
      id: 1,
      authors: "Hans Moravec",
      year: "1988",
      title: "Mind Children: The Future of Robot and Human Intelligence",
      venue: "Harvard University Press",
      note: "The classic statement of Moravec's paradox: movement and perception are much harder to engineer than abstract reasoning.",
    },
    {
      id: 2,
      authors: "Stéphane Ross, Drew Bagnell",
      year: "2010",
      title: "Efficient Reductions for Imitation Learning",
      venue: "AISTATS 2010",
      url: "https://proceedings.mlr.press/v9/ross10a.html",
      note: "Derives the O(εT²) bound on the build-up of errors in supervised behaviour cloning.",
    },
    {
      id: 3,
      authors: "Stéphane Ross, Geoffrey J. Gordon, Drew Bagnell",
      year: "2011",
      title: "A Reduction of Imitation Learning and Structured Prediction to No-Regret Online Learning (DAgger)",
      venue: "AISTATS 2011",
      url: "https://arxiv.org/abs/1011.0686",
      note: "Shows that collecting data on the states the policy visits reduces the error from O(εT²) to O(εT).",
    },
    {
      id: 4,
      authors: "David Ha, Jürgen Schmidhuber",
      year: "2018",
      title: "World Models",
      venue: "NeurIPS 2018",
      url: "https://arxiv.org/abs/1803.10122",
      note: "An early compact world model learned from images, used to train a policy in imagination.",
    },
    {
      id: 5,
      authors: "Jared Kaplan, Sam McCandlish, Tom Henighan, Tom B. Brown, et al.",
      year: "2020",
      title: "Scaling Laws for Neural Language Models",
      venue: "arXiv:2001.08361",
      url: "https://arxiv.org/abs/2001.08361",
      note: "Measured power laws that link the loss of a transformer to its parameters N and data tokens D.",
    },
    {
      id: 6,
      authors: "Jordan Hoffmann, Sebastian Borgeaud, Arthur Mensch, et al.",
      year: "2022",
      title: "Training Compute-Optimal Large Language Models (Chinchilla)",
      venue: "NeurIPS 2022",
      url: "https://arxiv.org/abs/2203.15556",
      note: "Finds the best balance between model size N and training tokens D for a given amount of computation.",
    },
    {
      id: 7,
      authors: "Bowen Baker, Ilge Akkaya, Peter Zhokhov, et al.",
      year: "2022",
      title: "Video PreTraining (VPT): Learning to Act by Watching Unlabeled Online Videos",
      venue: "NeurIPS 2022",
      url: "https://arxiv.org/abs/2206.11795",
      note: "Uses an inverse dynamics model to estimate action labels for a large amount of video.",
    },
    {
      id: 8,
      authors: "Anthony Brohan, Noah Brown, Justice Carbajal, et al.",
      year: "2022",
      title: "RT-1: Robotics Transformer for Real-World Control at Scale",
      venue: "RSS 2023 / arXiv:2212.06817",
      url: "https://arxiv.org/abs/2212.06817",
      note: "An early large transformer policy, trained on 130k episodes of many tasks.",
    },
    {
      id: 9,
      authors: "Cheng Chi, Siyuan Feng, Yilun Du, Zhenjia Xu, Eric Cousineau, Benjamin Burchfiel, Shuran Song",
      year: "2023",
      title: "Diffusion Policy: Visuomotor Policy Learning via Action Diffusion",
      venue: "RSS 2023",
      url: "https://arxiv.org/abs/2303.04137",
      note: "Uses diffusion over action chunks to model several valid ways of doing a task.",
    },
    {
      id: 10,
      authors: "Anthony Brohan, Noah Brown, Justice Carbajal, et al.",
      year: "2023",
      title: "RT-2: Vision-Language-Action Models Transfer Web Knowledge to Robotic Control",
      venue: "CoRL 2023",
      url: "https://arxiv.org/abs/2307.15818",
      note: "Trains one transformer on web questions and on binned robot actions, and names the VLA approach.",
    },
    {
      id: 11,
      authors: "Open X-Embodiment Collaboration (Abhishek Padalkar et al.)",
      year: "2023",
      title: "Open X-Embodiment: Robotic Learning Datasets and RT-X Models",
      venue: "ICRA 2024",
      url: "https://arxiv.org/abs/2310.08864",
      note: "The largest open collection of manipulation data across robots, about 1M real trajectories.",
    },
    {
      id: 12,
      authors: "Alexander Khazatsky, Karl Pertsch, Suraj Nair, et al.",
      year: "2024",
      title: "DROID: A Large-Scale In-The-Wild Robot Manipulation Dataset",
      venue: "RSS 2024",
      url: "https://arxiv.org/abs/2403.12945",
      note: "76k varied episodes, which show that different scenes help with new situations.",
    },
    {
      id: 13,
      authors: "Kevin Black, Noah Brown, Danny Driess, Adnan Esmail, Michael Equi, et al.",
      year: "2024",
      title: "$\\pi_0$: A Vision-Language-Action Flow Model for General Robot Control",
      venue: "arXiv:2410.24164",
      url: "https://arxiv.org/abs/2410.24164",
      note: "Joins a pretrained vision-language model with a flow-matching action module, trained on several layers of robot data.",
    },
    {
      id: 14,
      authors: "Seonghyeon Ye, Joel Jang, Byeongguk Jeon, et al.",
      year: "2024",
      title: "Latent Action Pretraining from Videos (LAPA)",
      venue: "ICLR 2025",
      url: "https://arxiv.org/abs/2410.11758",
      note: "Learns action codes without labels, so that videos of people and from the web can be used for pretraining.",
    },
    {
      id: 15,
      authors: "Johan Bjorck, Fernando Castañeda, Nikita Cherniadev, Xingye Da, et al. (NVIDIA)",
      year: "2025",
      title: "GR00T N1: An Open Foundation Model for Generalist Humanoid Robots",
      venue: "arXiv:2503.14734",
      url: "https://arxiv.org/abs/2503.14734",
      note: "A humanoid model with a fast and a slow system, trained on teleoperation, synthetic sequences and human video.",
    },
    {
      id: 16,
      authors: "Bohan Hou, Gen Li, Jindou Jia, et al.",
      year: "2026",
      title: "World Model for Robot Learning: A Comprehensive Survey",
      venue: "arXiv:2605.00080",
      url: "https://arxiv.org/abs/2605.00080",
      note: "A broad survey of world models for robots: linked to policies, for simulation and for planning with imagined video.",
    },
  ],
};
