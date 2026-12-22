import type { Chapter } from "@/lib/types";

export const fmChapter6: Chapter = {
  slug: "chapter-6-embodied-reasoning",
  number: "6",
  title: "How robots think before they act",
  summary:
    "Robots that plan in steps: written thoughts tied to points in the image, subtasks in words, paths planned in depth, geometric key points, and plans that change when something unexpected happens.",
  published: "Nov 19, 2026",
  updated: "Dec 22, 2026",
  futureRef:
    "When a model talks well about a scene but misses the object, ask three questions. How is its thinking tied to space: by pixels, by depth, or by key points in 3D? How much time does the thinking cost? And does the robot make a new plan when something unexpected happens?",
  introLiterature: {
    summary:
      "Six papers lead through this chapter: choosing between skills by usefulness and feasibility ([SayCan](#ref-1)), a language model that also reads images and robot states ([PaLM-E](#ref-2)), thoughts tied to pixels ([ECoT](#ref-6)), planning with depth and path points ([MolmoAct](#ref-7)), key points in 3D that are followed in real time ([ReKep](#ref-4)), and agents that think along the way ([Gemini Robotics 1.5](#ref-9)).",
    papers: [
      {
        id: 1,
        authors: "Ahn et al.",
        year: "2022",
        title: "Do As I Can, Not As I Say: Grounding Language in Robotic Affordances (SayCan)",
        venue: "CoRL 2022 · arXiv:2204.01691",
        url: "https://arxiv.org/abs/2204.01691",
        note: "Multiplies how useful a skill sounds to a language model by how likely it is to succeed, $V^\\pi(s, u)$, and so rejects impossible plans.",
      },
      {
        id: 2,
        authors: "Driess et al.",
        year: "2023",
        title: "PaLM-E: An Embodied Multimodal Language Model",
        venue: "ICML 2023 · arXiv:2303.03378",
        url: "https://arxiv.org/abs/2303.03378",
        note: "Feeds images and robot states directly into a language model with 562 billion parameters, for planning and for questions about images.",
      },
      {
        id: 6,
        authors: "Zawalski et al.",
        year: "2024",
        title: "Robotic Control via Embodied Chain-of-Thought Reasoning (ECoT)",
        venue: "CoRL 2024 · arXiv:2407.08693",
        url: "https://arxiv.org/abs/2407.08693",
        note: "Trains OpenVLA to write down seven steps before each action, from the task to pixel positions and boxes around objects.",
      },
      {
        id: 7,
        authors: "Lee et al. (Ai2)",
        year: "2025",
        title: "MolmoAct: Action Reasoning Models that can Reason in Space",
        venue: "arXiv:2508.07917",
        url: "https://arxiv.org/abs/2508.07917",
        note: "Produces actions in three stages: depth, path points that a person can change, and finally the movement.",
      },
      {
        id: 4,
        authors: "Huang et al.",
        year: "2024",
        title: "ReKep: Spatio-Temporal Reasoning of Relational Keypoint Constraints for Robotic Manipulation",
        venue: "CoRL 2024 · arXiv:2409.01652",
        url: "https://arxiv.org/abs/2409.01652",
        note: "Lets a model write cost functions over 3D key points, which an optimiser then solves about 10 times per second.",
      },
      {
        id: 9,
        authors: "Gemini Robotics Team",
        year: "2025",
        title: "Gemini Robotics 1.5: Pushing the Frontier of Generalist Robots with Advanced Embodied Reasoning, Thinking, and Motion Transfer",
        venue: "arXiv:2510.03342",
        url: "https://arxiv.org/abs/2510.03342",
        note: "Alternates between thinking and acting, uses external tools such as web search, and transfers movements between robots.",
      },
    ],
  },
  sections: [
    {
      paragraphs: [
        "*Before you carry a full tray through a crowded room, you pause for a moment. You choose a path, notice the chair in the way and decide where to put the tray down. If a door turns out to be locked, you stop and think again. The robots of the last chapter could not do this. In this chapter they learn to.*",
      ],
    },
    {
      heading: "What this chapter covers",
      paragraphs: [
        "The models of Chapter 5 are fast and have broad knowledge. Now give one of them an instruction with a condition: *\"Move the green bowl to the right burner only if it is empty; otherwise clear the pan first.\"* It may hesitate or take the wrong object. It computes one answer in one pass and has no place to work out intermediate steps.",
"Language models have a remedy, **chain-of-thought** [12](#ref-12): they write down their reasoning first. For a robot, words alone are not enough. A model may write a sensible plan and still move the gripper 15 centimetres past the handle, because nothing in the text says *where* the handle is. Thinking has to be tied to places in the image and in space.",
        "You should know Chapter 5: vision-language models as the core of a robot model, FAST tokens, flow-matching action modules, and slow and fast systems.",
        "There are six steps:",
      ],
      list: [
        "Why direct policies fail, and why thinking in words alone does not help.",
        "**embodied chain-of-thought (ECoT)** [6](#ref-6), seven steps from the task down to pixels, and how to think without stopping the arm.",
        "From **SayCan** [1](#ref-1) to the subtasks of **$\\pi_{0.5}$** [10](#ref-10).",
        "Planning in depth with **RT-Trajectory** [5](#ref-5) and **MolmoAct** [7](#ref-7).",
        "**VoxPoser** [3](#ref-3) and **ReKep** [4](#ref-4), which solve tasks as geometry without training.",
        "Robots that think along the way and use tools, such as **Gemini Robotics-ER 1.5** [8](#ref-8) [9](#ref-9).",
      ],
    },
    {
      heading: "1. Why direct policies fail, and why words alone do not help",
      paragraphs: [
        "A direct policy must do everything in one pass: understand the condition in the sentence, find three objects, plan the intermediate goals and compute the movement. It takes the same time for easy and hard scenes. There is no way to spend more computing on a harder problem.",
        "A first idea is to let the vision-language model write a plan in English before it acts [12](#ref-12). This often fails on a real robot. The sentence `\"I should carefully pick up the red mug\"` does not say *which pixels* show the rim of the mug, or *where* the gripper is. The text and the movement can drift apart. The remedy is to write a thought $r_t$ that is **tied to places in the scene**, and to compute the action $a_t$ from it [6](#ref-6):",
      ],
      equations: [
        `\\pi(a_t, r_t \\mid o_t, \\ell) = \\underbrace{\\pi(a_t \\mid r_t, o_t, \\ell)}_{\\text{grounded motor decoder}} \\cdot \\underbrace{\\pi(r_t \\mid o_t, \\ell)}_{\\text{spatially anchored trace}}`,
      ],
      definitions: [
        {
          term: "$o_t, \\ell$",
          definition: "Current camera image or images and the instruction in words.",
        },
        {
          term: "$r_t$",
          definition: "The written thought: subtasks, points in the image, boxes around objects or path points in 3D.",
        },
        {
          term: "$a_t$",
          definition: "Action or action chunk, computed from the observation $o_t$ and the thought $r_t$.",
        },
      ],
    },
    {
      paragraphs: [
        "The formula says that the probability of a thought and an action together is the probability of the thought, times the probability of the action given that thought. **Thinking takes time.** OpenVLA needs about $160\\text{ ms}$ per step ($\\sim 6.2\\text{ Hz}$) and solves only about $29\\%$ of unfamiliar tasks with several steps in BridgeV2.",
"If it first writes $L_r = 120$ tokens at $12\\text{ ms}$ each, every step takes $120 \\times 12 + 160 = 1{,}600\\text{ ms}$ ($0.625\\text{ Hz}$). A pause of 1.6 seconds between small movements is far too long. We therefore need to decide *what* to write in $r_t$, and *how* to write it without stopping the arm.",
      ],
      quiz: {
        question:
          "A model writes good English sentences (\"First move above the cup, then close the fingers\") and still misses the cup by 12 cm. Why does thinking in words not guide the movement?",
        answer:
          "The sentence is the same wherever the cup stands, whether at pixel (140, 210) or at (520, 310). It contains no information about the position. Only if the model has to write down places (the pixel of the gripper, boxes around objects, path points in 3D) is it forced to connect the words with the scene.",
      },
      expandables: [
        {
          kind: "math",
          title: "Going further: how much a sentence says about a position",
          subtitle: "Information in words, and the limit on speed",
          paragraphs: [
            "Let $x_{\\text{obj}} \\in [0, W] \\times [0, H]$ be the unknown position of the object in the image. A plan in words, $r_{\\text{text}}$, does not change when the object is moved, $(x_{\\text{obj}} \\mapsto x_{\\text{obj}} + \\Delta)$. It therefore carries almost no information about the position: $I(x_{\\text{obj}}; r_{\\text{text}} \\mid \\ell) \\approx 0$, where $I$ is the *mutual information*. The action part has to find the position by itself.",
            "If $r_t$ contains the pixel $(u_g, v_g)$ of the gripper and boxes $[x_1, y_1, x_2, y_2]$ around objects [6](#ref-6), it carries almost all information about the position, except for rounding to steps of $\\Delta_x$ and $\\Delta_y$ pixels. The first formula compares the two cases, for an object that may stand anywhere in the image with equal probability. The second gives the highest rate at which a robot can act if it writes $L_r$ tokens before every action.",
          ],
          equations: [
            "I(x_{\\text{obj}}; r_{\\text{text}} \\mid \\ell) \\approx 0 \\quad \\text{vs.} \\quad I(x_{\\text{obj}}; r_{\\text{ECoT}} \\mid \\ell) \\approx \\log_2\\!\\left(\\frac{W H}{\\Delta_x \\Delta_y}\\right)",
            `f_{\\max}(L_r) = \\frac{1}{L_r\\, t_{\\text{tok}} + t_{\\text{act}}} \\le \\frac{1}{L_r\\, t_{\\text{tok}}} \\quad (\\text{synchronous upper bound})`,
          ],
        },
      ],
    },
    {
      heading: "2. Embodied chain-of-thought: from the task to the pixel",
      paragraphs: [
        "**Embodied chain-of-thought (ECoT)** [6](#ref-6) trains OpenVLA to write its thoughts in seven steps that become more and more concrete. The training texts are produced automatically from existing robot data: an object detector (Grounding DINO [17](#ref-17)), a segmentation model (SAM), the known position of the arm and a language model work together. The seven steps are:",
      ],
      list: [
        "**1. TASK:** repeat what the instruction $\\ell$ asks for.",
        "**2. PLAN:** list the steps in order.",
        "**3. SUBTASK:** name the step that is due now (for example `reach to red block`).",
        "**4. MOVE:** describe the next movement in words (`move left and down`).",
        "**5. GRIPPER:** give the **pixel position** `[x, y]` of the gripper in the image.",
        "**6. OBJECTS:** give **boxes** `[x1, y1, x2, y2]` around the objects that matter.",
        "**7. ACTION:** write the 7 numbers of the movement, using all six steps above.",
      ],
    },
    {
      paragraphs: [
        "Without any new demonstrations, success on unfamiliar BridgeV2 tasks rises by **28 percentage points** compared with OpenVLA [6](#ref-6). There is a second benefit: **a person can correct the robot's thought.** Stop at `SUBTASK` or `OBJECTS`, change `\"red block\"` to `\"blue mug\"` and let the model continue. The movement now goes to the mug.",
        "To avoid the pause of $1.6\\text{ s}$, ECoT reuses its thoughts. The upper steps (`TASK`, `PLAN`, `OBJECTS`) hardly change within $50\\text{ ms}$. It is enough to renew the whole chain every $K$ steps, or in parallel in the background (*asynchronously*), and to update only `MOVE` and `ACTION` every time.",
      ],
      equations: [
        `\\bar{t}_{\\text{step}} = \\frac{t_{\\text{reason}}(L_r)}{K} + t_{\\text{act}}, \\qquad f_{\\text{eff}} = \\frac{1}{\\bar{t}_{\\text{step}}}`,
      ],
      definitions: [
        {
          term: "$t_{\\text{reason}}(L_r)$",
          definition: "Time to write the $L_r$ tokens of the thought (plan, subtask, pixels and boxes).",
        },
        {
          term: "$K$",
          definition: "Number of movements that reuse the same thought.",
        },
        {
          term: "$t_{\\text{act}},\\, f_{\\text{eff}}$",
          definition: "Time to compute one movement, and the resulting average rate in Hz.",
        },
      ],
    },
    {
      paragraphs: [
        "The formula spreads the time for one thought over $K$ movements. **Three ways to compare.** Let a thought of $L_r = 90$ tokens at $8\\text{ ms}$ take $t_{\\text{reason}} = 720\\text{ ms}$, and a movement $t_{\\text{act}} = 45\\text{ ms}$. Thinking every time ($K = 1$) gives $\\bar{t}_{\\text{step}} = 720 + 45 = 765\\text{ ms}$, or $1.31\\text{ Hz}$. Reusing each thought for $K = 12$ movements gives $\\bar{t}_{\\text{step}} = 720/12 + 45 = 105\\text{ ms}$, or $9.52\\text{ Hz}$.",
"If the thinking runs in the background, the arm moves at $1 / 0.045 = 22.2\\text{ Hz}$ without a pause, and a new thought arrives every $0.72\\text{ s}$.",
      ],
      diagram: {
        id: "fm-6-1",
        caption:
          "Drag an object in the camera image or choose another goal. The upper steps stay the same or change only in name, while the positions and the movement in steps 4 to 7 follow the scene.",
      },
    },
    {
      diagram: {
        id: "fm-6-2",
        caption:
          "A mug moves along a belt while the robot thinks. Compare three ways: thinking before every movement, thinking now and then, and thinking in the background.",
      },
      quiz: {
        question:
          "The thought is renewed only every $K = 80$ steps at 20 Hz, that is, every 4 seconds. Why does this cause trouble even if nothing in the kitchen moves, and which steps must be updated more often?",
        answer:
          "The objects may stand still, but the gripper moves. Its position `GRIPPER [x, y]` and the current `SUBTASK` are out of date after half a second, and the robot may stay at an object it has already grasped. `TASK` and `PLAN` can be renewed slowly, but `MOVE`, `GRIPPER` and `ACTION` must be updated often.",
      },
      expandables: [
        {
          kind: "reading",
          title: "Going further: papers behind embodied reasoning",
          subtitle: "Chains of thought, automatic labels and drawing on images",
          papers: [
            {
              authors: "Zawalski et al.",
              year: "2024",
              title: "Robotic Control via Embodied Chain-of-Thought Reasoning",
              venue: "CoRL 2024 · arXiv:2407.08693",
              url: "https://arxiv.org/abs/2407.08693",
              takeaway: "Shows that automatically written chains with seven steps raise success on unfamiliar tasks by 28 percentage points, without new demonstrations.",
            },
            {
              authors: "Liu et al.",
              year: "2023",
              title: "Grounding DINO: Marrying DINO with Grounded Pre-Training for Open-Set Object Detection",
              venue: "ECCV 2024 · arXiv:2303.05499",
              url: "https://arxiv.org/abs/2303.05499",
              takeaway: "Finds objects described in words and draws boxes around them; used to label the training data of ECoT.",
            },
            {
              authors: "Nasiriany et al.",
              year: "2024",
              title: "PIVOT: Iterative Visual Prompting Elicits Actionable Knowledge for VLMs",
              venue: "ICML 2024 · arXiv:2402.07872",
              url: "https://arxiv.org/abs/2402.07872",
              takeaway: "Draws possible movements as arrows on the image and lets an unchanged vision-language model choose, again and again, until the choice is precise.",
            },
            {
              authors: "Wei et al.",
              year: "2022",
              title: "Chain-of-Thought Prompting Elicits Reasoning in Large Language Models",
              venue: "NeurIPS 2022 · arXiv:2201.11903",
              url: "https://arxiv.org/abs/2201.11903",
              takeaway: "Shows that language models solve harder problems when they write down intermediate steps.",
            },
          ],
        },
      ],
    },
    {
      heading: "3. Subtasks: from SayCan to $\\pi_{0.5}$",
      paragraphs: [
        "A long task such as *\"clean up the kitchen\"* raises another problem. A language model knows what would be helpful but not what is possible *at this moment*. Asked *\"I spilled my drink, can you help?\"*, it may suggest a mop that is too heavy for the arm, or a towel from a drawer that is shut.",
        "**SayCan** [1](#ref-1) combines both kinds of knowledge. The robot has a fixed list $\\mathcal{U}$ of skills. For each skill $u$, the probability $p_{\\text{LLM}}$ that a language model would choose it is multiplied by a learned value $V^\\pi(s_t, u) \\in [0, 1]$, which estimates whether the skill can succeed in the current situation $s_t$ (its *affordance*):",
      ],
      equations: [
        `u^* = \\arg\\max_{u \\in \\mathcal{U}} \\; p_{\\text{LLM}}(u \\mid \\ell, h) \\cdot V^\\pi(s_t, u)`,
      ],
      definitions: [
        {
          term: "$\\mathcal{U}$",
          definition: "Fixed list of skills the robot has learned.",
        },
        {
          term: "$p_{\\text{LLM}}(u \\mid \\ell, h)$",
          definition: "Probability, according to the language model, that skill $u$ helps with instruction $\\ell$, given what has been done so far, $h$.",
        },
        {
          term: "$V^\\pi(s_t, u)$",
          definition: "Learned estimate of the probability that $u$ succeeds in the current situation $s_t$.",
        },
      ],
    },
    {
      paragraphs: [
        "**The spilled drink in numbers.** The sponge lies on the counter ($V^\\pi = 0.92$), the paper towel is in a closed drawer ($V^\\pi = 0.05$), and the mop is too heavy ($V^\\pi = 0.02$). We multiply usefulness by feasibility and take the largest product:",
      ],
      table: {
        rows: [
          ["Skill $u$", "Helpful: $p_{\\text{LLM}}(u \\mid \\ell)$", "Possible: $V^\\pi(s_t, u)$", "Product", "Result"],
          ["`pick up the mop`", "$0.50$", "$0.02$", "$0.010$", "No: too heavy"],
          ["`pick up paper towel`", "$0.28$", "$0.05$", "$0.014$", "No: drawer is shut"],
          ["`pick up the sponge`", "$0.15$", "$0.92$", "**$0.138$**", "**Chosen**"],
        ],
      },
    },
    {
      paragraphs: [
        "The weak point of SayCan is its fixed list. If the task is to *\"scrape crumbs off the cutting board\"* and this skill was never trained, SayCan cannot do it. **$\\pi_{0.5}$** [10](#ref-10) has no list. One model, trained with the knowledge insulation of Chapter 5, first writes the next **subtask in its own words** (*\"pick up the cutting board\"*, *\"put dish in sink\"*). Its flow module with 300 million parameters then carries out this subtask in chunks of 50 steps. In this way it can handle new situations in homes it has never seen.",
      ],
      diagram: {
        id: "fm-6-3",
        caption:
          "Drag the robot through the kitchen and change the situation: open the drawer, take a lighter mop, loosen the lid. The robot chooses the action with the largest product of helpful and possible. The probabilities are invented for this example.",
      },
      quiz: {
        question:
          "Which limit of SayCan does $\\pi_{0.5}$ remove by writing its subtasks freely?",
        answer:
          "SayCan needs a separate policy and a separate estimate $V^\\pi(s, u)$ for every skill in its list $\\mathcal{U}$. A new kind of subtask requires new training. $\\pi_{0.5}$ writes subtasks in free language and carries them out with one flow module that shares the same vision-language model. It can therefore combine what it knows into subtasks that were on no list.",
      },
      expandables: [
        {
          kind: "math",
          title: "Going further: why SayCan multiplies",
          subtitle: "The product $p_{\\text{LLM}} \\cdot V^\\pi$ as a probability",
          paragraphs: [
            "Let $R_u$ be $1$ if skill $u$ is relevant to the instruction $\\ell$, and $S_u$ be $1$ if it succeeds in state $s_t$. If the two are independent of each other, the probability that a skill is relevant *and* succeeds is the product of both, as in the first formula [1](#ref-1). The second formula defines $V^\\pi$ as the expected (discounted) reward for success.",
            "**$\\pi_{0.5}$** [10](#ref-10) does not choose from a list $\\mathcal{U}$. It writes a subtask $\\hat{\\ell}_{\\text{sub}} \\sim \\pi_{\\text{VLM}}(\\cdot \\mid o_t, \\ell)$ word by word. The flow module then produces the chunk $a_{t:t+H}$ from the internal result $\\operatorname{sg}(H_{\\text{VLM}}(\\hat{\\ell}_{\\text{sub}}))$, behind the stop-gradient of Chapter 5.",
          ],
          equations: [
            `P(S_u = 1, R_u = 1 \\mid s_t, \\ell, u) = \\underbrace{P(R_u = 1 \\mid \\ell, u)}_{p_{\\text{LLM}}(u \\mid \\ell)} \\cdot \\underbrace{P(S_u = 1 \\mid s_t, u)}_{V^\\pi(s_t, u)}`,
            `V^\\pi(s_t, u) = \\mathbb{E}_{\\pi_u}\\!\\left[\\sum_{k=0}^{T} \\gamma^k r_{\\text{succ}}(s_{t+k}) \\,\\Big|\\, s_t\\right] \\in [0, 1]`,
          ],
        },
      ],
    },
    {
      heading: "4. Planning in depth: RT-Trajectory and MolmoAct",
      paragraphs: [
        "Pixels and words share a weakness: **a flat image hides depth**. Seen from one camera, a straight line from the gripper to the mug may look free, although it passes through a wine glass that stands 12 centimetres closer to the camera. Objects are moved in space and not on a screen.",
        "**RT-Trajectory** [5](#ref-5) made a first step. It draws the path of the gripper as a **line on the camera image** and trains the policy to follow it. For training, the line is drawn afterwards from the recorded movement; at run time a person or a model draws it. **MolmoAct** [7](#ref-7) goes on to three dimensions. One vision-language model works in three stages:",
      ],
      list: [
        "**Stage 1, depth ($d_t$):** the model writes tokens that describe how far away each part of the scene is. They come from a VQ-VAE, a network that translates a depth image into a small set of symbols [7](#ref-7).",
        "**Stage 2, path ($w_t$):** it writes a few path points that lead through the scene without a collision.",
        "**Stage 3, movement ($a_t$):** it computes the motor commands from depth and path. A person can **change the path**, for example draw it higher above an obstacle, and the movement follows.",
      ],
    },
    {
      paragraphs: [
        "*The published results of MolmoAct, such as 72.1% in SimplerEnv and 86.6% in LIBERO, come from its authors [7](#ref-7) and should be compared with independent tests as they become available.*",
      ],
      equations: [
        `p(a_t, w_t, d_t \\mid o_t, \\ell) = p(d_t \\mid o_t)\\cdot p(w_t \\mid d_t, o_t, \\ell)\\cdot p(a_t \\mid w_t, d_t, o_t, \\ell)`,
      ],
      definitions: [
        {
          term: "$d_t$",
          definition: "Depth tokens from the VQ-VAE: distances of surfaces and height of obstacles.",
        },
        {
          term: "$w_t$",
          definition: "Tokens of the path: points in space between gripper and target.",
        },
        {
          term: "$a_t$",
          definition: "Tokens of the movement, based on the depth $d_t$ and the path $w_t$.",
        },
      ],
    },
    {
      paragraphs: [
        "The formula multiplies the three stages: first depth, then the path given the depth, then the action given both. **A straight line and an arc.** The gripper starts at $(x, y, z) = (0.30, -0.20, 0.15)\\text{ m}$ and must reach a mug at $(0.50, 0.20, 0.15)\\text{ m}$. Between them, at $(0.40, 0.00)$, stands a cup whose rim is at $z = 0.24\\text{ m}$. The midpoint of a straight line is $(0.40, 0.00, 0.15)\\text{ m}$, $9\\text{ cm}$ below the rim: a collision.",
"If one path point $w_{\\text{mid}}$ is raised to $z = 0.30\\text{ m}$, the gripper passes $\\Delta z = 0.30 - 0.24 = +0.06\\text{ m}$ above the rim, that is $6\\text{ cm}$, and still arrives at the same place.",
      ],
      diagram: {
        id: "fm-6-4",
        caption:
          "Turn the scene by dragging and set the height and the detour of the path. The small picture shows what the camera sees. Compare it with the real distance to the glass.",
      },
      quiz: {
        question:
          "A person can correct both ECoT and MolmoAct. What is the difference, and why is a drawn path better for avoiding a collision?",
        answer:
          "In ECoT you change text, for example the name of the target. This tells the robot *what* to grasp, but not *how* to pass a fragile glass. In MolmoAct you change the path itself, which is connected with the depth of the scene. You can lead it around the glass while the target remains the same.",
      },
      expandables: [
        {
          kind: "reading",
          title: "Going further: drawing paths and marks",
          subtitle: "From lines on images to depth tokens",
          papers: [
            {
              authors: "Lee et al. (Ai2)",
              year: "2025",
              title: "MolmoAct: Action Reasoning Models that can Reason in Space",
              venue: "arXiv:2508.07917",
              url: "https://arxiv.org/abs/2508.07917",
              takeaway: "Writes depth tokens, then path points, then actions, so that one model plans in space and a person can redraw the path.",
            },
            {
              authors: "Gu et al.",
              year: "2023",
              title: "RT-Trajectory: Robotic Task Generalization via Hindsight Trajectory Sketches",
              venue: "ICLR 2024 · arXiv:2311.01977",
              url: "https://arxiv.org/abs/2311.01977",
              takeaway: "Replaces instructions in words by lines on the image, drawn automatically from the recorded movement of the gripper.",
            },
            {
              authors: "Liu, Fang et al.",
              year: "2024",
              title: "MOKA: Open-World Robotic Manipulation through Mark-Based Visual Prompting",
              venue: "RSS 2024 · arXiv:2403.03174",
              url: "https://arxiv.org/abs/2403.03174",
              takeaway: "Places numbered marks on the camera image and lets a model choose among them, which turns planning into multiple-choice questions.",
            },
            {
              authors: "Driess et al.",
              year: "2023",
              title: "PaLM-E: An Embodied Multimodal Language Model",
              venue: "ICML 2023 · arXiv:2303.03378",
              url: "https://arxiv.org/abs/2303.03378",
              takeaway: "Mixes images, robot states and text in one language model and shows that the tasks benefit from each other.",
            },
          ],
        },
      ],
    },
    {
      heading: "5. Tasks as geometry: VoxPoser and ReKep",
      paragraphs: [
        "Some tasks need exact geometry: *\"pour tea from the teapot spout into the mug without spilling\"* or *\"hang the shirt collar symmetrically on the hanger\"*. Can a robot do this **without any training for the task**? A learned policy has difficulty with new tools if it has seen no demonstrations. Another way is to let a model *describe* the task as geometry and let an optimiser find the movement.",
        "**VoxPoser** [3](#ref-3) asks a language model to write a short Python program. The program fills space with small cubes (*voxels*) and gives each a value: low cost near the goal, high cost near obstacles. A planner then finds a path through these values. This works without training, but cubes of $1\\text{ cm}$ cannot easily express *\"keep the spout tilted by $45^\\circ$ and $5\\text{ cm}$ above the rim\"*.",
        "**ReKep** (relational keypoint constraints) [4](#ref-4) uses a few **key points** $\\{p_k\\} \\subset \\mathbb{R}^3$ instead, such as the spout and the rim of the mug. They are found with DINOv2 features and followed from image to image. A vision-language model writes short rules $\\phi_i$ that relate these points. An optimiser then finds the position and rotation $T = (R, t) \\in SE(3)$ of the gripper that fit the rules best, about **10 times per second**:",
      ],
      equations: [
        `T^* = \\arg\\min_{T \\in SE(3)} \\mathcal{C}_{\\text{stage}}(T) = \\arg\\min_{(R, t) \\in SE(3)} \\sum_{i} w_i\\,\\phi_i\\!\\left(R\\,p_{k_i} + t,\\; q_{\\text{env}, i}\\right)`,
      ],
      definitions: [
        {
          term: "$T = (R, t) \\in SE(3)$",
          definition: "Position and rotation of the gripper or the held object: rotation $R \\in SO(3)$ and shift $t \\in \\mathbb{R}^3$. $SE(3)$ is the set of all such poses.",
        },
        {
          term: "$p_{k_i},\\, q_{\\text{env}, i}$",
          definition: "Key point on the held object (for example the spout) and the matching point in the scene (for example the centre of the rim).",
        },
        {
          term: "$\\phi_i(\\cdot),\\, w_i$",
          definition: "Cost of one rule (a distance, an angle or the space to an obstacle), written in Python, and its weight.",
        },
      ],
    },
    {
      paragraphs: [
        "In words: move the key points of the tool by $T$, add up the costs of all rules, and choose the $T$ with the smallest sum. **One step with numbers.** The spout is at $p_{\\text{spout}} = [0.12, 0, 0]\\text{ m}$ seen from the gripper, the rim at $q_{\\text{rim}} = [0.50, 0.10, 0.22]\\text{ m}$, and the spout should first wait $\\delta = [0, 0, 0.05]\\text{ m}$ above it, at $[0.50, 0.10, 0.27]\\text{ m}$.",
"With $R = I$ and $t = [0.36, 0.10, 0.27]\\text{ m}$, the spout is at $R p_{\\text{spout}} + t = [0.48, 0.10, 0.27]\\text{ m}$. The difference is $[-0.02, 0, 0]\\text{ m}$ and the cost $\\phi_{\\text{pos}} = (-0.02)^2 = 4 \\times 10^{-4}\\text{ m}^2$. Within about $100\\text{ ms}$ the optimiser (sequential quadratic programming, SQP) moves $t_x$ to $0.38\\text{ m}$, and $\\phi_{\\text{pos}}$ goes to $0$. The vision-language model is not needed again.",
      ],
      diagram: {
        id: "fm-6-5",
        caption:
          "Drag the mug and the bottle. At every moment the program moves the teapot to where the sum of the three costs is smallest: close to the rim, at the right angle and away from the bottle.",
      },
      quiz: {
        question:
          "While the robot is pouring, someone moves the mug by 15 cm. Why can ReKep follow several times per second without asking the vision-language model again (which would take seconds), and what can still go wrong?",
        answer:
          "The model writes the cost function $\\mathcal{C}_{\\text{stage}}$ only once per stage. While the robot moves, a fast tracker updates the point $q_{\\text{rim}}$, and the optimiser computes a new $T^*$ about every 100 ms. Problems arise if the arm or steam hides the rim, so that the tracker loses it, or if the order of the stages has to change. Then the robot must think again.",
      },
      expandables: [
        {
          kind: "math",
          title: "Going further: how the optimiser turns and avoids",
          subtitle: "Small rotations and a cost for obstacles",
          paragraphs: [
            "To change position and rotation smoothly, one uses a small step $\\xi = (\\delta t, \\delta\\omega) \\in \\mathbb{R}^6$ around the current pose $(R, t)$, with $R_{\\text{next}} = \\exp([\\delta\\omega]_\\times) R$ [4](#ref-4). This avoids the difficulties of three separate angles. The first formula says how a key point $p' = R p + t$ moves with $\\xi$; $[Rp]_\\times$ is the matrix of the cross product.",
            "If an obstacle point $q_{\\text{obs}}$ is closer than the safe distance $r_{\\text{safe}}$, the cost $\\phi_{\\text{col}} = \\max(0, r_{\\text{safe}} - \\|p' - q_{\\text{obs}}\\|_2)^2$ is added. It starts smoothly from zero, which helps the optimiser. The second formula is the sum of distance, tilt and obstacle cost.",
          ],
          equations: [
            `J_{SE(3)}(p') = \\frac{\\partial (R p + t)}{\\partial \\xi} = \\begin{bmatrix} I_3 & -[R p]_\\times \\end{bmatrix} \\in \\mathbb{R}^{3 \\times 6}`,
            `\\mathcal{C}_{\\text{total}}(T) = \\|\\,p'_{\\text{spout}} - (q_{\\text{rim}} + \\delta)\\,\\|_2^2 + w_{\\text{tilt}}(1 - \\hat{n}_{\\text{spout}} \\cdot \\hat{d}_{\\text{pour}})^2 + w_{\\text{col}}\\max\\!\\big(0,\\; r_{\\text{safe}} - \\|p'_{\\text{body}} - q_{\\text{obs}}\\|_2\\big)^2`,
          ],
          code: {
            language: "python",
            content: `# VLM-synthesized Python stage cost evaluated about 10 times per second inside SQP
def stage2_pour_cost(kp_ee, kp_env):
    spout, body = kp_ee["spout"], kp_ee["teapot_center"]
    rim, bottle = kp_env["mug_rim"], kp_env["obstacle_bottle"]
    c_align = np.sum((spout - (rim + np.array([0.0, 0.0, 0.03]))) ** 2)
    c_tilt = (1.0 - np.dot(kp_ee["spout_axis"], np.array([0.707, 0.0, -0.707]))) ** 2
    c_clear = max(0.0, 0.09 - np.linalg.norm(body - bottle)) ** 2
    return c_align + 0.5 * c_tilt + 8.0 * c_clear`,
          },
        },
      ],
    },
    {
      heading: "6. Thinking along the way: Gemini Robotics 1.5",
      paragraphs: [
        "All methods so far make their plan **before** they move and assume that everything important is visible. But a cabinet may have a hidden child lock, and the sponge may be missing from its box. A robot that decided on all steps at the beginning goes on to step 2 and reaches into empty air.",
        "**Gemini Robotics** and **Gemini Robotics-ER** [8](#ref-8) from Google DeepMind separate two tasks. **ER** (embodied reasoning) understands space: it points at objects in 2D and 3D, draws boxes and suggests paths and grasps. Any controller can use it. The **Gemini Robotics** VLA moves the robot; a version that runs on the robot itself can be adapted with about 50 demonstrations.",
        "In the **1.5 generation** [9](#ref-9), the two work together as a planner and an actor. There are two main ideas. **(1) Thinking along the way:** the robot repeats `<think> → <act> → <sense> → <re-think> → <act>` and thinks again whenever something is not as expected. This continues the ideas of **ReAct** [13](#ref-13) and **Inner Monologue** [15](#ref-15).",
"**(2) Tools and transfer:** the planner can call other programs during the task, for example a web search for local recycling rules, and it can send subtasks to different kinds of robots.",
      ],
      table: {
        rows: [
          ["Method", "Tied to space by", "Speed", "What a person can change", "After a surprise"],
          ["**Direct policy** (OpenVLA, π0)", "Nothing explicit", "Fast (~6–50 Hz)", "Only the instruction", "Reacts, but may repeat a failure"],
          ["**ECoT** [6](#ref-6)", "Pixels and boxes", "~1–22 Hz, depending on reuse", "Subtask or box, as text", "Thinks again after $K$ steps"],
          ["**SayCan, π0.5** [1](#ref-1) [10](#ref-10)", "Feasible skills, or subtasks in words", "Subtask, then flow at 50 Hz", "Subtask, as text", "Chooses again or writes a new subtask"],
          ["**MolmoAct** [7](#ref-7)", "Depth and path points", "Three stages, one after another", "The path, by drawing", "New path from a new depth image"],
          ["**ReKep** [4](#ref-4)", "Key points in 3D", "Model once per stage, optimiser at about 10 Hz", "The rules, as Python code", "Follows a moved target; fails if the stages change"],
          ["**Gemini ER 1.5 + GR 1.5** [9](#ref-9)", "Points in 3D, tools and a VLA", "Planner and actor in parallel", "Instructions and tools, in words", "**Thinks again when something is unexpected**"],
        ],
      },
    },
    {
      paragraphs: [
        "As formulas, the loop looks like this: think, act on the thought, and think again when the surprise is large [9](#ref-9):",
      ],
      equations: [
        `z_k = \\operatorname{Think}\\!\\left(o_{t_k},\\, \\ell,\\, h_{<k},\\, \\operatorname{tool}(q_k)\\right), \\qquad a_{t_k:t_{k+1}} \\sim \\pi_{\\text{act}}(\\cdot \\mid o_t, z_k), \\qquad \\text{re-think if } \\operatorname{surprise}(o_t, \\hat{o}_t) > \\epsilon`,
      ],
      definitions: [
        {
          term: "$z_k, \\operatorname{tool}(q_k)$",
          definition: "The $k$-th thought or subtask, possibly with the answer of a tool to the question $q_k$ (for example a web search).",
        },
        {
          term: "$\\pi_{\\text{act}}(\\cdot \\mid o_t, z_k)$",
          definition: "The model that moves the robot (such as GR 1.5) towards the current subtask $z_k$.",
        },
        {
          term: "$\\operatorname{surprise}(o_t, \\hat{o}_t) > \\epsilon$",
          definition: "The signal to think again: the robot is stuck, a force is too large or an object is missing.",
        },
      ],
    },
    {
      paragraphs: [
        "**A locked cabinet in numbers.** From outside the cabinet looks normal. A fixed plan has four steps of $2.0\\text{ s}$ each: `pull handle`, `reach inside`, `grasp mug`, `retract`, in total $4 \\times 2.0\\text{ s} = 8.0\\text{ s}$. At $t = 1.5\\text{ s}$ a hidden latch blocks the door: the robot pulls with more than $15\\text{ N}$, but the door moves less than $2\\text{ mm}$. The fixed plan goes on for the full $8.0\\text{ s}$ and fails.",
"The robot that thinks along the way needs $0.3\\text{ s}$ for `<think>` and $1.2\\text{ s}$ for `<pull>`, notices that nothing moves, and thinks again for $0.3\\text{ s}$ (*\"door is latched; slide latch left first\"*). The door is open at **$t = 3.8\\text{ s}$**, and the mug is out in less than $10\\text{ s}$.",
      ],
      diagram: {
        id: "fm-6-6",
        caption:
          "Choose what is wrong with the door and how the robot plans. While it pulls, the force rises, and with it the belief that the door is blocked. Above the threshold, a robot that thinks along the way changes its plan.",
      },
      quiz: {
        question:
          "Why does a system like Gemini Robotics-ER 1.5 think again only after a surprise, `surprise(o_t, o_hat) > epsilon`, and not after every movement of 20 ms?",
        answer:
          "A large model needs hundreds of milliseconds to seconds for one thought, more if it uses a web search. At 50 Hz this would stop the arm all the time. It is better to let the fast model move and to interrupt it only when progress is not as expected: the door does not move under a strong pull, an object falls, or a label is unknown.",
      },
      expandables: [
        {
          kind: "reading",
          title: "Going further: papers on robots that change their plans",
          subtitle: "Agents, feedback in words and tools",
          papers: [
            {
              authors: "Gemini Robotics Team",
              year: "2025",
              title: "Gemini Robotics 1.5: Pushing the Frontier of Generalist Robots with Advanced Embodied Reasoning, Thinking, and Motion Transfer",
              venue: "arXiv:2510.03342",
              url: "https://arxiv.org/abs/2510.03342",
              takeaway: "Joins a planner that thinks along the way and uses tools to a policy that moves different kinds of robots.",
            },
            {
              authors: "Huang et al.",
              year: "2022",
              title: "Inner Monologue: Embodied Reasoning through Planning with Language Models",
              venue: "CoRL 2022 · arXiv:2207.05608",
              url: "https://arxiv.org/abs/2207.05608",
              takeaway: "Reports success or failure and changes in the scene back to a language model in words, so that it can adapt its plan.",
            },
            {
              authors: "Yao et al.",
              year: "2023",
              title: "ReAct: Synergizing Reasoning and Acting in Language Models",
              venue: "ICLR 2023 · arXiv:2210.03629",
              url: "https://arxiv.org/abs/2210.03629",
              takeaway: "Introduced the loop of thought, action and observation for language models.",
            },
            {
              authors: "Liang et al.",
              year: "2023",
              title: "Code as Policies: Language Model Programs for Embodied Control",
              venue: "ICRA 2023 · arXiv:2209.07753",
              url: "https://arxiv.org/abs/2209.07753",
              takeaway: "Shows that language models can write programs that control a robot, including small helper functions.",
            },
          ],
        },
      ],
    },
    {
      heading: "What to remember",
      paragraphs: [
        "Chapter 5 described models that perceive and move. In this chapter they learned to think first. ECoT [6](#ref-6) writes seven steps from the task to the pixel and reuses its thoughts to stay fast. SayCan [1](#ref-1) weighs what is helpful against what is possible, and $\\pi_{0.5}$ [10](#ref-10) writes its own subtasks.",
"MolmoAct [7](#ref-7) plans a path in depth that a person can redraw. ReKep [4](#ref-4) describes a task by key points and solves it about 10 times per second. Agents such as Gemini Robotics 1.5 [9](#ref-9) think again when the world does not behave as expected.",
        "One limit remains: **all these models reason about the present image $o_t$**. To find out what happens when a cup is pulled or a stack of plates is pushed, they have to try it, or rely on geometry written by hand. Could a robot imagine the result of an action before it moves? This is the idea of **world models**, the subject of **Chapter 7**.",
      ],
    },
  ],
  references: [
    {
      id: 1,
      authors: "Ahn, M., Brohan, A., Brown, N., et al.",
      year: "2022",
      title: "Do As I Can, Not As I Say: Grounding Language in Robotic Affordances (SayCan)",
      venue: "CoRL 2022 · arXiv:2204.01691",
      url: "https://arxiv.org/abs/2204.01691",
      note: "Chooses skills by $p_{\\text{LLM}}(u \\mid \\ell) \\cdot V^\\pi(s_t, u)$, helpful times possible.",
    },
    {
      id: 2,
      authors: "Driess, D., Xia, F., Sajjadi, M. S. M., et al.",
      year: "2023",
      title: "PaLM-E: An Embodied Multimodal Language Model",
      venue: "ICML 2023 · arXiv:2303.03378",
      url: "https://arxiv.org/abs/2303.03378",
      note: "A language model with 562 billion parameters that also reads images and robot states.",
    },
    {
      id: 3,
      authors: "Huang, W., Wang, C., Zhang, R., Li, Y., Wu, J., & Fei-Fei, L.",
      year: "2023",
      title: "VoxPoser: Composable 3D Value Maps for Robotic Manipulation with Language Models",
      venue: "CoRL 2023 · arXiv:2307.05973",
      url: "https://arxiv.org/abs/2307.05973",
      note: "Lets a language model write programs that assign values to small cubes of space for motion planning.",
    },
    {
      id: 4,
      authors: "Huang, W., Wang, C., Li, Y., Zhang, R., & Fei-Fei, L.",
      year: "2024",
      title: "ReKep: Spatio-Temporal Reasoning of Relational Keypoint Constraints for Robotic Manipulation",
      venue: "CoRL 2024 · arXiv:2409.01652",
      url: "https://arxiv.org/abs/2409.01652",
      note: "Follows key points in 3D and optimises the pose of the gripper about 10 times per second.",
    },
    {
      id: 5,
      authors: "Gu, J., Kirmani, S., Wohlhart, P., et al.",
      year: "2023",
      title: "RT-Trajectory: Robotic Task Generalization via Hindsight Trajectory Sketches",
      venue: "ICLR 2024 · arXiv:2311.01977",
      url: "https://arxiv.org/abs/2311.01977",
      note: "Guides a policy by lines drawn on the camera image.",
    },
    {
      id: 6,
      authors: "Zawalski, M., Chen, W., Pertsch, K., Mees, O., Finn, C., & Levine, S.",
      year: "2024",
      title: "Robotic Control via Embodied Chain-of-Thought Reasoning (ECoT)",
      venue: "CoRL 2024 · arXiv:2407.08693",
      url: "https://arxiv.org/abs/2407.08693",
      note: "Thoughts in seven steps, from the task to pixels and boxes; 28 percentage points more success on unfamiliar tasks.",
    },
    {
      id: 7,
      authors: "Lee, J., Duan, J., Fang, H., et al. (Allen Institute for AI)",
      year: "2025",
      title: "MolmoAct: Action Reasoning Models that can Reason in Space",
      venue: "arXiv:2508.07917",
      url: "https://arxiv.org/abs/2508.07917",
      note: "Reasons in three stages: depth, a path that can be changed, and actions.",
    },
    {
      id: 8,
      authors: "Gemini Robotics Team (Google DeepMind)",
      year: "2025",
      title: "Gemini Robotics: Bringing AI into the Physical World",
      venue: "arXiv:2503.20020",
      url: "https://arxiv.org/abs/2503.20020",
      note: "Combines a model for spatial reasoning with a policy for skilful movement, also on the robot itself.",
    },
    {
      id: 9,
      authors: "Gemini Robotics Team (Google DeepMind)",
      year: "2025",
      title: "Gemini Robotics 1.5: Pushing the Frontier of Generalist Robots with Advanced Embodied Reasoning, Thinking, and Motion Transfer",
      venue: "arXiv:2510.03342",
      url: "https://arxiv.org/abs/2510.03342",
      note: "Thinks along the way, uses tools and transfers movements between robots.",
    },
    {
      id: 10,
      authors: "Physical Intelligence (Black, K., et al.)",
      year: "2025",
      title: "π0.5: a Vision-Language-Action Model with Open-World Generalization",
      venue: "arXiv:2504.16054",
      url: "https://arxiv.org/abs/2504.16054",
      note: "Writes subtasks in words and carries them out with flow matching at 50 Hz.",
    },
    {
      id: 11,
      authors: "Liang, J., Huang, W., Xia, F., et al.",
      year: "2023",
      title: "Code as Policies: Language Model Programs for Embodied Control",
      venue: "ICRA 2023 · arXiv:2209.07753",
      url: "https://arxiv.org/abs/2209.07753",
      note: "Lets a language model write robot programs from instructions.",
    },
    {
      id: 12,
      authors: "Wei, J., Wang, X., Schuurmans, D., et al.",
      year: "2022",
      title: "Chain-of-Thought Prompting Elicits Reasoning in Large Language Models",
      venue: "NeurIPS 2022 · arXiv:2201.11903",
      url: "https://arxiv.org/abs/2201.11903",
      note: "Shows that writing down intermediate steps helps language models to reason.",
    },
    {
      id: 13,
      authors: "Yao, S., Zhao, J., Yu, D., et al.",
      year: "2023",
      title: "ReAct: Synergizing Reasoning and Acting in Language Models",
      venue: "ICLR 2023 · arXiv:2210.03629",
      url: "https://arxiv.org/abs/2210.03629",
      note: "Alternates between thinking and acting and uses each observation for the next thought.",
    },
    {
      id: 14,
      authors: "Nasiriany, S., Xia, F., Yu, W., et al.",
      year: "2024",
      title: "PIVOT: Iterative Visual Prompting Elicits Actionable Knowledge for VLMs",
      venue: "ICML 2024 · arXiv:2402.07872",
      url: "https://arxiv.org/abs/2402.07872",
      note: "Refines movements drawn as arrows on an image by repeated choices of a vision-language model.",
    },
    {
      id: 15,
      authors: "Huang, W., Xia, F., Xiao, T., et al.",
      year: "2022",
      title: "Inner Monologue: Embodied Reasoning through Planning with Language Models",
      venue: "CoRL 2022 · arXiv:2207.05608",
      url: "https://arxiv.org/abs/2207.05608",
      note: "Describes success, failure and scene changes in words so that the plan can be adapted.",
    },
    {
      id: 16,
      authors: "Liu, F., Fang, K., Abbeel, P., & Levine, S.",
      year: "2024",
      title: "MOKA: Open-World Robotic Manipulation through Mark-Based Visual Prompting",
      venue: "RSS 2024 · arXiv:2403.03174",
      url: "https://arxiv.org/abs/2403.03174",
      note: "Uses marks on images to choose key points and path points.",
    },
    {
      id: 17,
      authors: "Liu, S., Zeng, Z., Ren, T., et al.",
      year: "2023",
      title: "Grounding DINO: Marrying DINO with Grounded Pre-Training for Open-Set Object Detection",
      venue: "ECCV 2024 · arXiv:2303.05499",
      url: "https://arxiv.org/abs/2303.05499",
      note: "Finds objects described in words; provides the boxes in the training data of ECoT.",
    },
  ],
};
