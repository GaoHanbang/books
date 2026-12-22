import type { Chapter, ChapterCitation } from "@/lib/types";

const CH3_REFERENCES: ChapterCitation[] = [
  {
    id: 1,
    authors: "Brohan, A., Brown, N., Carbajal, J., Chebotar, Y., Dabis, J., Finn, C., et al.",
    year: "2022",
    title: "RT-1: Robotics Transformer for Real-World Control at Scale",
    venue: "RSS 2023 / arXiv:2212.06817",
    url: "https://arxiv.org/abs/2212.06817",
    note: "Cuts each action dimension into 256 equal bins and predicts them with one transformer, trained on 130k real episodes.",
  },
  {
    id: 2,
    authors: "Brohan, A., Brown, N., Carbajal, J., Chebotar, Y., Chen, X., Choromanski, K., et al.",
    year: "2023",
    title: "RT-2: Vision-Language-Action Models Transfer Web Knowledge to Robotic Control",
    venue: "CoRL 2023 / arXiv:2307.15818",
    url: "https://arxiv.org/abs/2307.15818",
    note: "Writes the 256 action bins as text tokens of a pretrained vision-language model and trains it on web questions and robot data together.",
  },
  {
    id: 3,
    authors: "Kim, M. J., Pertsch, K., Karamcheti, S., Xiao, T., Balakrishna, A., Nair, S., et al.",
    year: "2024",
    title: "OpenVLA: An Open-Source Vision-Language-Action Model",
    venue: "CoRL 2024 / arXiv:2406.09246",
    url: "https://arxiv.org/abs/2406.09246",
    note: "Reuses the 256 rarest words of Llama-2 as action bins between the 1st and 99th percentile of the data, and trains on 970k Open X-Embodiment trajectories.",
  },
  {
    id: 4,
    authors: "Kim, M. J., Finn, C., & Liang, P.",
    year: "2025",
    title: "Fine-Tuning Vision-Language-Action Models: Optimizing Speed and Success",
    venue: "RSS 2025 / arXiv:2502.19645",
    url: "https://arxiv.org/abs/2502.19645",
    note: "Predicts a whole chunk of actions in one parallel pass, with continuous outputs, and becomes 26 times faster.",
  },
  {
    id: 5,
    authors: "Pertsch, K., Stachowicz, K., Ichter, B., Driess, D., Nair, S., Vuong, Q., Mees, O., Finn, C., & Levine, S.",
    year: "2025",
    title: "FAST: Efficient Action Tokenization for Vision-Language-Action Models",
    venue: "RSS 2025 / arXiv:2501.09747",
    url: "https://arxiv.org/abs/2501.09747",
    note: "Compresses action chunks, up to 13 times at 50 Hz, with a cosine transform (DCT-II), rounding and byte-pair encoding, so that a language model can still predict them as tokens.",
  },
  {
    id: 6,
    authors: "Zhao, T. Z., Kumar, V., Levine, S., & Finn, C.",
    year: "2023",
    title: "Learning Fine-Grained Bimanual Manipulation with Low-Cost Hardware (ACT / ALOHA)",
    venue: "RSS 2023 / arXiv:2304.13705",
    url: "https://arxiv.org/abs/2304.13705",
    note: "Introduces action chunks predicted by a transformer, the blending of overlapping chunks, and a hidden style variable (CVAE) for tasks with two arms.",
  },
  {
    id: 7,
    authors: "Chi, C., Feng, S., Du, Y., Xu, Z., Cousineau, E., Burchfiel, B., & Song, S.",
    year: "2023",
    title: "Diffusion Policy: Visuomotor Policy Learning via Action Diffusion",
    venue: "RSS 2023 / arXiv:2303.04137",
    url: "https://arxiv.org/abs/2303.04137",
    note: "Replaces the prediction of one averaged chunk by a diffusion model over action sequences, which can represent several ways of doing a task.",
  },
  {
    id: 8,
    authors: "Chi, C., Xu, Z., Pan, C., Cousineau, E., Burchfiel, B., Feng, S., Tedrake, R., & Song, S.",
    year: "2024",
    title: "Universal Manipulation Interface: In-The-Wild Robot Teaching Without In-The-Wild Robots (UMI)",
    venue: "RSS 2024 / arXiv:2402.10329",
    url: "https://arxiv.org/abs/2402.10329",
    note: "Describes chunks as movements relative to the gripper, so that data from a handheld gripper can be used on many robots.",
  },
  {
    id: 9,
    authors: "Octo Model Team, Ghosh, D., Walke, H., Pertsch, K., Black, K., Mees, O., et al.",
    year: "2024",
    title: "Octo: An Open-Source Generalist Robot Policy",
    venue: "RSS 2024 / arXiv:2405.12213",
    url: "https://arxiv.org/abs/2405.12213",
    note: "One transformer with special output tokens and a diffusion module for actions, which can be adapted to new robots.",
  },
  {
    id: 10,
    authors: "Black, K., Brown, N., Driess, D., Esmail, A., Equi, M., Finn, C., et al.",
    year: "2024",
    title: "$\\pi_0$: A Vision-Language-Action Flow Model for General Robot Control",
    venue: "Physical Intelligence / arXiv:2410.24164",
    url: "https://arxiv.org/abs/2410.24164",
    note: "Attaches a flow-matching action module to the PaliGemma vision-language model and controls many robots at 50 Hz.",
  },
  {
    id: 11,
    authors: "Zhou, Y., Barnes, C., Lu, J., Yang, J., & Li, H.",
    year: "2019",
    title: "On the Continuity of Rotation Representations in Neural Networks",
    venue: "CVPR 2019 / arXiv:1812.07035",
    url: "https://arxiv.org/abs/1812.07035",
    note: "Proves that rotations written with 3 or 4 numbers (Euler angles, axis and angle, quaternions) have jumps, while the 6D form with Gram–Schmidt is smooth.",
  },
  {
    id: 12,
    authors: "Shafiullah, N. M. M., Cui, Z. J., Altanzaya, A., & Pinto, L.",
    year: "2022",
    title: "Behavior Transformers: Cloning $k$ Modes with One Stone",
    venue: "NeurIPS 2022 / arXiv:2206.11251",
    url: "https://arxiv.org/abs/2206.11251",
    note: "Groups actions into $k$ clusters and adds a continuous correction within each cluster, so that different ways of acting are not averaged.",
  },
  {
    id: 13,
    authors: "Lee, S., Wang, Y., Etukuru, H., Kim, H. J., Shafiullah, N. M. M., & Pinto, L.",
    year: "2024",
    title: "Behavior Generation with Latent Actions (VQ-BeT)",
    venue: "ICML 2024 / arXiv:2403.03181",
    url: "https://arxiv.org/abs/2403.03181",
    note: "Replaces the $k$ clusters by learned codes on several levels (residual vector quantisation) for whole action chunks.",
  },
  {
    id: 14,
    authors: "Bishop, C. M.",
    year: "1994",
    title: "Mixture Density Networks",
    venue: "Aston University Technical Report NCRG/94/004",
    note: "The classic derivation that a squared error leads to the average $E[a \\mid o]$, and that a mixture of Gaussians can represent several answers.",
  },
  {
    id: 15,
    authors: "Ross, S., Gordon, G. J., & Bagnell, J. A.",
    year: "2011",
    title: "A Reduction of Imitation Learning and Structured Prediction to No-Regret Online Learning (DAgger)",
    venue: "AISTATS 2011 / arXiv:1011.0686",
    url: "https://arxiv.org/abs/1011.0686",
    note: "Shows that errors of step-by-step imitation can grow like $O(\\varepsilon T^2)$ when the robot leaves the expert's states.",
  },
  {
    id: 16,
    authors: "Sennrich, R., Haddow, B., & Birch, A.",
    year: "2016",
    title: "Neural Machine Translation of Rare Words with Subword Units",
    venue: "ACL 2016 / arXiv:1508.07909",
    url: "https://arxiv.org/abs/1508.07909",
    note: "Brings byte-pair encoding (BPE) to language models: frequent pairs of symbols are merged into one, without loss. FAST uses it to shorten its list of rounded numbers.",
  },
];

export const fmChapter3: Chapter = {
  slug: "chapter-3-action-representations",
  number: "3",
  title: "How to write down an action",
  summary:
    "A language model produces separate words, a robot arm needs smooth motion fifty times per second. This chapter compares ways to connect the two: frames of reference, bins, compressed tokens, chunks of actions, and why averaging two good movements gives a bad one.",
  published: "Nov 9, 2026",
  updated: "Dec 22, 2026",
  introLiterature: {
    summary:
      "Seven papers cover the main ideas: early policies with 256 bins, rotations without jumps, compression in frequency space, action chunks, and models that can represent several ways of doing a task.",
    papers: [
      CH3_REFERENCES[0],
      CH3_REFERENCES[1],
      CH3_REFERENCES[2],
      CH3_REFERENCES[4],
      CH3_REFERENCES[5],
      CH3_REFERENCES[7],
      CH3_REFERENCES[10],
    ],
  },
  references: CH3_REFERENCES,
  futureRef:
    "Return to this chapter when a paper presents a new way of producing actions. Two questions help: *in which frame* is the action written (section 1), and *how* does the method go from smooth motion to something a network can predict, without averaging different solutions (sections 2 to 6)? The compression in FAST and the proof about averages explain many of the design choices in current models.",
  sections: [
    {
      paragraphs: [
        "*Imagine dictating a dance over the telephone. Words come one at a time, while the dancer moves smoothly. If you speak too slowly, the dancer stops and starts; if you describe two different steps at once, the dancer stumbles between them. A language model that controls a robot arm has the same difficulty.*",
      ],
    },
    {
      heading: "What this chapter covers",
      paragraphs: [
        "Chapters 1 and 2 showed how a robot perceives through image tokens and a pretrained vision-language model. The next step is to obtain motor commands from this model. Two difficulties meet here: the model works with **separate symbols**, while motion is **smooth**; and the same task can often be done in **several different ways** (it is *multimodal*).",
        "A language model chooses one token after another from a finite vocabulary [2](#ref-2). A robot controller needs a steady stream of joint angles or hand poses, 20 to 200 times per second. And people who demonstrate a task do not always do it the same way: sometimes they reach around the left of a mug, sometimes around the right [7](#ref-7). With a poor choice of action format, frame of reference [8](#ref-8) or training loss [14](#ref-14), even a model that sees perfectly will push the wrist into the obstacle.",
        "The chapter has six steps, each of which solves a problem left by the one before:",
      ],
      list: [
        "**frames of reference**, and why movements are best written as seen from the gripper [8](#ref-8).",
        "**256 bins** per action, which are too coarse for fine motion [1](#ref-1), [3](#ref-3) and slow to predict [4](#ref-4).",
        "**FAST**, which compresses motion as waves [5](#ref-5).",
        "**action chunks** and their blending (ACT), against the growth of small errors [6](#ref-6), [15](#ref-15).",
        "A **hidden style variable** that separates one person's way of moving from another's.",
        "A short proof that training with a **squared error averages** different solutions [14](#ref-14). This prepares the generative models of Chapter 4 [7](#ref-7), [10](#ref-10).",
      ],
    },
    {
      heading: "1. In whose frame is a movement written?",
      paragraphs: [
        "First we must decide what the numbers in an action vector $a_t$ mean. There are two choices. The first is between **joint space** and **task space**. In joint space we command joint angles $q$, speeds $\\dot{q}$ or torques $\\tau$. In task space we command the pose of the hand or a change of it, $\\Delta \\text{SE}(3)$, that is, a movement with three directions and three rotations.",
        "Joint angles do not carry over to a robot with other link lengths, whereas hand movements can be used by several arms, each of which computes its own joint angles by inverse kinematics [8](#ref-8). (If a network predicts the rotation part, the 6D form of Chapter 2 avoids the jumps of Euler angles and quaternions [11](#ref-11).)",
        "The second choice causes many failures in real kitchens: **in which frame of reference** is the movement written? If you train in the frame of the robot's **base**, moving the base by half a metre makes everything learned about positions wrong. If you train in the frame of the **camera**, turning the camera turns all action labels.",
        "The solution is to write the movement as seen from the **gripper as it is now** [8](#ref-8). The policy does not predict where the hand should be in the room, but how it should move from where it is *now* to where it should be $k$ steps later:",
      ],
      equations: [
        "\\Delta T_{t \\to t+k} = T_{\\text{ee}, t}^{-1} \\, T_{\\text{ee}, t+k} \\in \\text{SE}(3)",
      ],
    },
    {
      paragraphs: [
        "$T_{\\text{ee}, t} \\in \\text{SE}(3)$ is a $4 \\times 4$ matrix with the position and orientation of the gripper (the *end effector*, ee) at step $t$. Its inverse $T_{\\text{ee}, t}^{-1}$ translates points into the gripper's own coordinates. The product is therefore a local movement, such as \"move 4 cm along my own forward axis and tilt down by $5^\\circ$\".",
        "An example: the gripper is at $(1.00, 0.50)\\text{ m}$ without rotation and should be at $(1.04, 0.50)\\text{ m}$ 50 ms later. Seen from the gripper, the movement is $(\\Delta x, \\Delta y) = (+4.0, 0.0)\\text{ cm}$. Now turn the camera above the table by $\\psi = +90^\\circ$ and move the base by $+40.0\\text{ cm}$ along $x$. In camera coordinates the same movement becomes $R_z(-90^\\circ)[4.0, 0.0]^T = (0.0, -4.0)\\text{ cm}$, and a target in the old base frame is wrong by $40.0\\text{ cm}$.",
"But $T_{\\text{ee}, t}^{-1} T_{\\text{ee}, t+1}$ is $(+4.0, 0.0)\\text{ cm}$ in all three cases. If the camera sits on the wrist and moves with the gripper, both the images and the actions no longer depend on where the base stands [8](#ref-8).",
      ],
      diagram: {
        id: "fm-3-1",
        caption:
          "Drag the base or the mug and turn the camera. The same movement is written in three frames; only the version seen from the gripper stays the same.",
      },
      quiz: {
        question:
          "You train a policy for two arms with wrist cameras and gripper-relative $\\Delta \\text{SE}(3)$ actions at a fixed table. Next week the arms are mounted on a mobile base that drives to different tables. Why do the actions still work? And what *other* information may be needed if the base must not touch the table?",
        answer:
          "The movement is written in the gripper's own frame ($T_{\\text{ee}, t}^{-1} T_{\\text{ee}, t+k}$), so the position and direction of the base cancel, as long as the wrist camera sees the object. These actions do not say, however, where the base stands behind the arm. The arm may reach the end of its range, or the body may touch the table. Giving the policy the joint angles, or a camera that sees the base or the whole scene, prevents such commands.",
      },
      expandables: [
        {
          kind: "math",
          title: "Going further: why the frame cancels, and rotations in 6D",
          subtitle: "A two-line proof, and the rotation form of Zhou et al. (2019)",
          paragraphs: [
            "Moving the base or turning the outside camera changes all poses in the scene by the same transformation $G \\in \\text{SE}(3)$: $\\tilde{T}_{\\text{ee}, t} = G \\, T_{\\text{ee}, t}$ and $\\tilde{T}_{\\text{ee}, t+k} = G \\, T_{\\text{ee}, t+k}$. In the movement seen from the gripper, $G$ cancels (first formula):",
            "What remains is a rotation $\\Delta R$ and a shift $\\Delta p$: $\\Delta T_{t \\to t+k} = \\begin{bmatrix} \\Delta R & \\Delta p \\\\ 0 & 1 \\end{bmatrix}$. Euler angles (gimbal lock) and quaternions ($q$ and $-q$ mean the same) contain jumps, where a tiny rotation would require infinitely steep changes in the network [11](#ref-11). Instead we predict two free vectors $r_1, r_2 \\in \\mathbb{R}^3$ and turn them into a rotation matrix with Gram–Schmidt (second formula):",
          ],
          equations: [
            "\\tilde{T}_{\\text{ee}, t}^{-1} \\tilde{T}_{\\text{ee}, t+k} = (G \\, T_{\\text{ee}, t})^{-1} (G \\, T_{\\text{ee}, t+k}) = T_{\\text{ee}, t}^{-1} G^{-1} G \\, T_{\\text{ee}, t+k} = T_{\\text{ee}, t}^{-1} T_{\\text{ee}, t+k}",
            "b_1 = \\frac{r_1}{\\|r_1\\|_2}, \\qquad b_2 = \\frac{r_2 - (b_1^T r_2) b_1}{\\|r_2 - (b_1^T r_2) b_1\\|_2}, \\qquad b_3 = b_1 \\times b_2, \\qquad \\Delta R = [b_1 \\; b_2 \\; b_3] \\in \\text{SO}(3)",
          ],
          code: {
            language: "python",
            content: `# Relative SE(3) action target + 6D Gram-Schmidt projection
def compute_wrist_delta(T_ee_t, T_ee_next):
    # T_ee_t, T_ee_next: (4, 4) homogeneous transforms in world frame
    return np.linalg.inv(T_ee_t) @ T_ee_next

def ortho6d_to_so3(r6d):
    r1, r2 = r6d[..., :3], r6d[..., 3:6]
    b1 = r1 / (np.linalg.norm(r1, axis=-1, keepdims=True) + 1e-8)
    proj = np.sum(b1 * r2, axis=-1, keepdims=True) * b1
    b2 = (r2 - proj) / (np.linalg.norm(r2 - proj, axis=-1, keepdims=True) + 1e-8)
    b3 = np.cross(b1, b2)
    return np.stack([b1, b2, b3], axis=-1)`,
          },
        },
      ],
    },
    {
      heading: "2. Actions as 256 bins: simple, but coarse and slow",
      paragraphs: [
        "Suppose an action has seven numbers: 3 for position, 3 for rotation, 1 for the gripper. How can a standard transformer predict them? **RT-1** [1](#ref-1), **RT-2** [2](#ref-2) and **OpenVLA** [3](#ref-3) use a simple and successful method, **binning**: the range $a \\in [a_{\\min}, a_{\\max}]$ of each number is cut into $B = 256$ bins, and the index of the bin is treated like a word.",
        "With bins of **equal width**, each has width $\\Delta / B$, where $\\Delta = a_{\\max} - a_{\\min}$. Rounding to the middle of a bin is wrong by at most half a width. The alternative is to place the edges so that each bin holds the same amount of data:",
      ],
      equations: [
        "\\varepsilon_{\\max} = \\frac{\\Delta}{2B}, \\qquad \\text{Quantile edge } e_j = F^{-1}\\!\\left(\\frac{j}{B}\\right), \\; j \\in \\{0, \\dots, B\\}",
      ],
    },
    {
      paragraphs: [
        "$\\Delta$ is the whole range and $B$ the number of bins. $F(a)$ is the share of training actions below $a$ (the cumulative distribution function, CDF). The edges $F^{-1}(j/B)$ are the **quantiles** of the data: each bin then holds the same share $1/B$ of all actions.",
        "Why is this useful? On $[-1, 1]$ ($\\Delta = 2.0$, $B = 256$) equal bins have width $2.0 / 256 = 0.0078125$ and an error of at most $\\varepsilon_{\\max} = 1 / 256 \\approx 0.00391$. That sounds small. But people who guide a robot spend most of a grasp almost at rest, making corrections of millimetres. Their actions follow a sharp peak around zero, $p(a) \\propto \\exp(-|a|/b)$ with $b \\approx 0.12$ (a *Laplace* distribution). About $80\\%$ of the actions lie in $[-0.19, +0.19]$, while equal bins spend $81\\%$ of their number outside this range.",
"OpenVLA [3](#ref-3) cuts off everything outside the 1st and 99th percentile and then uses 256 equal bins. This keeps a few extreme values from making all bins wide. Bins with equal shares of data go further. The density at zero is $p(0) \\approx 1 / (2 \\cdot 0.12) = 4.17$, so the middle bin has a width of only $1 / (256 \\times 4.17) \\approx 0.00094$. This is **more than 8 times finer** exactly where a task such as inserting a plug needs it.",
        "There is a second and harder limit: **tokens are predicted one after another** [4](#ref-4). A chunk of $H = 50$ steps for $D = 7$ numbers has $D \\times H = 350$ tokens. A model with 7 billion parameters that produces $80\\text{ tokens/s}$ needs $350 / 80 = 4.375\\text{ s}$ for one chunk, or $0.23\\text{ Hz}$.",
"Most of this work is wasted, since neighbouring steps at 50 Hz are almost identical ($a_{t+1} - a_t \\approx 0$). It also harms learning: the model can score well by repeating the previous token, and small mistakes are passed on from token to token.",
      ],
      diagram: {
        id: "fm-3-2",
        caption:
          "A peg goes into a hole. With few bins of equal width, the speed command jumps back and forth around zero and the peg trembles; with bins of equal data share, the finest steps lie where small corrections are needed.",
      },
      quiz: {
        question:
          "You enlarge the speed range of a robot from $[-10, +10]\\text{ cm/s}$ to $[-50, +50]\\text{ cm/s}$ and keep $B = 256$ equal bins. What happens to fine movements? And why do quantile bins solve only half of the problem for control at 50 Hz?",
        answer:
          "The range is 5 times larger, so the bin width $\\Delta/B$ and the largest error $\\Delta/(2B)$ also grow by 5: from $0.04\\text{ cm/s}$ to $0.20\\text{ cm/s}$, which is felt as trembling during contact. Quantile bins make the bins near zero narrow again. *But* the number of tokens stays the same: 7 numbers over 50 steps are still $350$ tokens, predicted one after another, and just as slow.",
      },
      expandables: [
        {
          kind: "reading",
          title: "Going further: policies with action tokens",
          subtitle: "How RT-1, RT-2, OpenVLA, BeT and OpenVLA-OFT balance precision and speed",
          papers: [
            {
              authors: "Brohan et al.",
              year: "2023",
              title: "RT-2: Vision-Language-Action Models Transfer Web Knowledge to Robotic Control",
              venue: "CoRL 2023",
              url: "https://arxiv.org/abs/2307.15818",
              takeaway: "Trained PaLI-X and PaLM-E on web questions and on strings of 256-bin actions, so that knowledge from the web carries over to robot commands.",
            },
            {
              authors: "Kim et al.",
              year: "2024",
              title: "OpenVLA: An Open-Source Vision-Language-Action Model",
              venue: "CoRL 2024",
              url: "https://arxiv.org/abs/2406.09246",
              takeaway: "Shows that cutting at the 1st and 99th percentile before using 256 equal bins keeps single extreme values from spoiling the resolution, over 970k episodes.",
            },
            {
              authors: "Shafiullah et al.",
              year: "2022",
              title: "Behavior Transformers: Cloning k Modes with One Stone",
              venue: "NeurIPS 2022",
              url: "https://arxiv.org/abs/2206.11251",
              takeaway: "Combines a token for the kind of movement with a continuous correction, which removes the trembling and still allows several solutions.",
            },
            {
              authors: "Kim et al.",
              year: "2025",
              title: "Fine-Tuning Vision-Language-Action Models: Optimizing Speed and Success",
              venue: "RSS 2025",
              url: "https://arxiv.org/abs/2502.19645",
              takeaway: "Predicting all actions in parallel with continuous outputs makes OpenVLA 26 times faster and improves tasks with two arms.",
            },
          ],
        },
      ],
    },
    {
      heading: "3. FAST: describing motion as waves",
      paragraphs: [
        "At 50 Hz, motion is smooth and neighbouring steps say almost the same. So why make tokens of single time steps? This is the idea of **FAST** (Frequency-space Action Sequence Tokenization, Pertsch et al., 2025) [5](#ref-5). It writes each action dimension of a chunk as a sum of cosine waves, from slow to fast, using the **discrete cosine transform (DCT-II)**. The strengths of the waves are rounded to integers, listed with the slow waves first, and shortened with **byte-pair encoding (BPE)**, which merges frequent pairs into one symbol [16](#ref-16).",
        "JPEG compresses pictures in the same way. A smooth movement needs only the first few waves; the fast ones round to zero, and BPE merges long runs of zeros. FAST first scales each dimension to $[-1, 1]$, using the 1st and 99th percentiles so that extreme values do no harm [3](#ref-3). It then computes the strength of each wave and rounds it:",
      ],
      equations: [
        "C_k = \\alpha_k \\sum_{t=0}^{H-1} a_t \\cos\\!\\left[\\frac{\\pi}{H}\\left(t + \\frac{1}{2}\\right)k\\right], \\qquad q_k = \\left\\lfloor \\gamma C_k \\right\\rceil",
      ],
    },
    {
      paragraphs: [
        "$a_t$ is the scaled action at step $t \\in \\{0, \\dots, H-1\\}$ and $C_k$ says how much of wave number $k$ it contains. The factors $\\alpha_0 = \\sqrt{1/H}$ and $\\alpha_k = \\sqrt{2/H}$ for $k \\ge 1$ make sure that the transform changes no lengths. The scale $\\gamma$ (usually $\\gamma = 10$ in FAST [5](#ref-5)) sets the balance between precision and number of tokens, and $\\lfloor \\cdot \\rceil$ rounds to the nearest integer $q_k$.",
        "Let us do this for $H = 8$ steps of a smooth reach, $a = [0.0, 0.2, 0.5, 0.8, 0.9, 0.9, 0.8, 0.7]$. The sum of its squares, its *energy*, is $\\sum a_t^2 = 3.680$. With $\\alpha_0 = \\sqrt{1/8} \\approx 0.3536$, the constant part is $C_0 = 0.3536 \\times 4.8 = 1.697$. With $\\alpha_1 = 0.5$, the slowest wave $\\cos(\\frac{\\pi}{16}(2t+1))$ gives $C_1 = -0.714$, and the next gives $C_2 = -0.539$.",
"These three numbers contain $1.697^2 + (-0.714)^2 + (-0.539)^2 = 2.880 + 0.510 + 0.290 = 3.680$, or **99.9% of the energy**. Multiplied by $\\gamma = 10$ and rounded, the whole movement becomes $q = [17, -7, -5, 0, 0, 0, 0, 0]$.",
        "Why cosines and not an ordinary Fourier transform (FFT)? The FFT treats the signal as if it repeated. A reach that starts at $0.0$ and ends at $0.7$ would then jump at the border and create false waves. The cosine transform continues the signal like a mirror image, without a jump. Because the slow waves of all $D$ dimensions come first, the zeros end up together, and BPE [16](#ref-16) shortens hundreds of tokens to about **30 for each robot arm** [5](#ref-5). This makes tokens practical at 50 Hz, but not faster than flow: in the paper, $\\pi_0$-FAST needs about 750 ms for a chunk of one second, and $\\pi_0$ with flow matching about 100 ms.",
"The method has limits. Fast, jerky vibrations during contact spread over many waves and need a larger $\\gamma$ and more tokens, and the tokens are still predicted one after another.",
      ],
      diagram: {
        id: "fm-3-3",
        caption:
          "Draw a movement with the mouse, or choose an example. The figure computes its waves, rounds them and counts the tokens. Compare a smooth reach with fast shaking.",
      },
      quiz: {
        question:
          "You double the FAST scale $\\gamma$ from $10$ to $20$ and change nothing else. What happens to (a) the error of the rebuilt movement, (b) the number of integers $q_k$ that are not zero, and (c) the number of tokens after BPE?",
        answer:
          "The rounding steps become half as large, so the error is roughly halved. But weak fast waves that used to round to $0$ (when $|\\gamma C_k| < 0.5$) now become $\\pm 1$. There are fewer runs of zeros to merge and more different symbols, so the chunk needs clearly more tokens. You gain precision and lose speed.",
      },
      expandables: [
        {
          kind: "math",
          title: "Going further: how large the error of FAST can be",
          subtitle: "Why rounding the waves gives an exact bound on the error of the movement",
          paragraphs: [
            "The DCT-II matrix $\\mathbf{D} \\in \\mathbb{R}^{H \\times H}$ with $\\alpha_0 = \\sqrt{1/H}, \\alpha_{k\\ge 1} = \\sqrt{2/H}$ is orthogonal ($\\mathbf{D}^T \\mathbf{D} = \\mathbf{I}_H$): it only rotates the vector of actions. The error in the waves is therefore exactly as large as the error in the movement (**Parseval's theorem**, first formula):",
            "FAST rounds each scaled value, $q_k = \\lfloor \\gamma C_k \\rceil$, and rebuilds it as $\\hat{C}_k = q_k / \\gamma$. Each kept wave $k < K$ is then wrong by at most $|C_k - \\hat{C}_k| \\le \\frac{1}{2\\gamma}$, and each dropped wave $k \\ge K$ adds its full energy, $\\sum_{k \\ge K} C_k^2$ in total. The second formula puts both together:",
          ],
          equations: [
            "\\|a - \\hat{a}\\|_2^2 = \\sum_{t=0}^{H-1} (a_t - \\hat{a}_t)^2 = \\sum_{k=0}^{H-1} (C_k - \\hat{C}_k)^2",
            "\\text{RMSE}(a, \\hat{a}) = \\sqrt{\\frac{1}{H}\\sum_{k=0}^{K-1} (C_k - \\hat{C}_k)^2 + \\frac{1}{H}\\sum_{k=K}^{H-1} C_k^2} \\;\\le\\; \\sqrt{\\frac{K}{4H\\gamma^2} + \\frac{E_{\\text{tail}}}{H}}",
          ],
          code: {
            language: "python",
            content: "# FAST encoder for one (H, D) chunk of actions\ndef fast_encode(chunk, gamma=10.0, bpe_merges=None):\n    # chunk: (H, D) normalized to [-1, 1] via 1st/99th dataset quantiles\n    C = dct_ii(chunk, axis=0, norm=\"ortho\")          # (H, D)\n    Q = np.round(gamma * C).astype(np.int32)         # quantize frequencies\n    flat = Q.reshape(-1)                             # low-freq k=0..H-1 first\n    return apply_bpe(flat.tolist(), bpe_merges)      # lossless subword compression",
          },
        },
      ],
    },
    {
      heading: "4. Planning several steps at once",
      paragraphs: [
        "Whatever the format, a policy that decides one step at a time has another problem: **errors build up** [15](#ref-15). A drift of only $1\\%$ per step takes an arm at 50 Hz away from familiar situations within two seconds. People who demonstrate also pause now and then. A policy $\\pi(a_t \\mid o_t)$ that sees only the present learns from this to stand still whenever the gripper is at rest, and may never start again.",
        "**Action Chunking with Transformers (ACT)** [6](#ref-6) addresses both. From one observation $o_t$ it predicts a whole chunk of $H$ future actions, $A_t \\in \\mathbb{R}^{H \\times D}$. With $H = 50$ or $100$ steps, there are $H$ times fewer decisions at which something can go wrong, and pauses become part of a longer smooth movement.",
        "If each chunk is carried out to its end, the motion jerks where chunk $A_t$ meets chunk $A_{t+H}$. If we ask the policy at *every* step instead, there are $H$ overlapping predictions for the same moment. ACT blends them, with weights that depend on their age (*temporal ensembling*):",
      ],
      equations: [
        "\\bar{a}_t = \\frac{\\sum_{i=0}^{H-1} w_i \\, \\hat{a}_{t \\mid t-i}}{\\sum_{i=0}^{H-1} w_i}, \\qquad w_i = \\exp(-m \\, i)",
      ],
    },
    {
      paragraphs: [
        "$\\hat{a}_{t \\mid t-i}$ is the action for the present step $t$ from the chunk that was predicted $i$ steps ago, $w_i$ is its weight, and $m \\ge 0$ says how fast older predictions lose influence. Here $i = 0$ is the **newest** prediction and $i = H-1$ the oldest, so a larger $m$ forgets faster. (The original paper [6](#ref-6) counts in the other direction, with $w_0$ for the oldest prediction. There, a smaller $m$ takes up new observations faster.)",
        "An example with $H = 4$ and $m = 0.5$: for step $t = 10$ there are four predictions $[0.82, 0.78, 0.70, 0.62]$ of ages $i = 0, 1, 2, 3$. The weights are $w_0 = 1.000$, $w_1 = e^{-0.5} = 0.607$, $w_2 = e^{-1.0} = 0.368$ and $w_3 = e^{-1.5} = 0.223$, with sum $2.198$. Divided by this sum they become $[0.455, 0.276, 0.167, 0.101]$, and the command is $\\bar{a}_{10} = 0.455(0.82) + 0.276(0.78) + 0.167(0.70) + 0.101(0.62) = 0.768$.",
        "The choice of $m$ is a compromise. With $m = 0$ (equal weights) the motion is very smooth, but if the mug slides away at $t = 11$, the older predictions pull the arm back to its old place. With a large $m$, or if we carry out a short part of each chunk without blending [7](#ref-7), the arm reacts quickly but moves less smoothly.",
"Blending also has a hidden danger. If two chunks go around an obstacle on *opposite* sides, their average goes through it. This leads to ACT's style variable [6](#ref-6).",
      ],
      diagram: {
        id: "fm-3-4",
        caption:
          "The gripper (blue) follows a moving cup and blends its overlapping plans (gold). Bump the cup and change the decay $m$: a small $m$ gives smooth but slow motion, a large $m$ quick but jerky motion.",
      },
      quiz: {
        question:
          "A robot with two arms pours water when someone pushes the cup 5 cm to the left. With $H = 50$ and $m = 0.01$, the arm follows only slowly. Why, and which two changes help?",
        answer:
          "With $m = 0.01$ and $H = 50$, the oldest prediction ($i = 49$) still has the weight $e^{-0.49} \\approx 0.61$, compared with $1.0$ for the newest. Nearly 50 predictions made *before* the push outvote the new one. A larger $m$ (for example $0.3$–$0.6$) makes old predictions count less. Or the robot plans again every $k \\ll H$ steps without blending, so that the newest observation decides at once.",
      },
      expandables: [
        {
          kind: "math",
          title: "Going further: how chunks slow the growth of errors",
          subtitle: "From O(εT²) for single steps to O(εT²/H) for chunks, following Ross et al. (2011)",
          paragraphs: [
            "In plain behaviour cloning (BC), let $\\varepsilon$ be the probability of a mistake at one step. A mistake takes the robot out of the expert's situations, and errors may then occur at every remaining step [15](#ref-15). Over $T$ steps the expected extra cost grows with the square of $T$ (first formula):",
            "With chunks of $H$ steps, the policy decides only $T / H$ times. Let $\\varepsilon_H$ be the probability that a chunk goes wrong. The number of decisions at which errors can build up shrinks by $H$, and the pauses of the demonstrator disappear inside longer movements [6](#ref-6) (second formula):",
          ],
          equations: [
            "J(\\pi_{\\text{1-step}}) - J(\\pi^*) \\le \\varepsilon \\, T^2 \\, u_{\\max}",
            "J(\\pi_{\\text{chunk-}H}) - J(\\pi^*) \\le \\varepsilon_H \\left(\\frac{T}{H}\\right)^2 (H \\, u_{\\max}) = \\frac{\\varepsilon_H}{H} \\, T^2 \\, u_{\\max}",
          ],
        },
      ],
    },
    {
      heading: "5. A hidden variable for personal style",
      paragraphs: [
        "Suppose a network predicts one chunk, $\\hat{A} = \\pi_\\theta(o)$, and is trained with the absolute error (L1). It still fails when two different demonstrations belong to the same image. In one, the hand passes high over a post; in the other it goes low around it. Nothing tells the network which of the two it should copy, so it chooses something in between.",
        "ACT [6](#ref-6) treats the missing information, the person's \"style\" in *this* demonstration, as a hidden vector $z$. It uses a **conditional variational autoencoder (CVAE)**, a pair of networks that compress and rebuild. During training, the encoder $q_\\phi(z \\mid A, o)$ sees the *whole* true chunk $A$ and summarises its style as a normal distribution $\\mathcal{N}(\\mu, \\sigma^2)$. The policy $\\pi_\\theta(o, z)$ then rebuilds $A$ from $o$ and $z$. The loss has two parts:",
      ],
      equations: [
        "\\mathcal{L}_{\\text{ACT}} = \\frac{1}{HD}\\|A - \\hat{A}\\|_1 + \\beta \\, D_{\\text{KL}}\\!\\left(q_\\phi(z \\mid A, o) \\,\\|\\, \\mathcal{N}(0, I)\\right)",
      ],
    },
    {
      paragraphs: [
        "The first part, $\\frac{1}{HD}\\|A - \\hat{A}\\|_1$, is the average error of the rebuilt chunk. The second, the Kullback–Leibler (KL) divergence $D_{\\text{KL}}$, measures how far the style distribution is from a standard normal distribution $\\mathcal{N}(0, I)$ and pulls it towards it. The number $\\beta$ sets how strong this pull is.",
        "An example with one hidden number and $\\beta = 10$: the chunk is rebuilt with an average error of $0.015$, and a \"high\" demonstration is encoded as $q_\\phi = \\mathcal{N}(\\mu = 1.2, \\sigma = 0.5)$. Its KL divergence is $\\frac{1}{2}(\\mu^2 + \\sigma^2 - 1 - \\ln \\sigma^2) = \\frac{1}{2}(1.44 + 0.25 - 1 - (-1.386)) = 1.038$ (in *nats*, units of information). The loss is $\\mathcal{L}_{\\text{ACT}} = 0.015 + 10(1.038) = 10.395$.",
"At **test time** the future chunk $A$ is not known, so the encoder cannot be used. ACT then simply sets $z = 0$, the middle of the normal distribution.",
        "The choice of $\\beta$ is delicate. If it is too large, **posterior collapse** occurs: the encoder always answers $\\mathcal{N}(0, I)$, $z$ says nothing about style, and the policy averages again. If it is too small, the styles move to separate islands far from zero, and the point $z = 0$ used at test time was never trained. For this reason the field moved on to models that represent several solutions directly [7](#ref-7), [10](#ref-10), [13](#ref-13).",
      ],
      diagram: {
        id: "fm-3-5",
        caption:
          "Drag the style $z$ and watch two arms pass an object above or below the post. Then increase $\\beta$ until $z$ no longer carries any style and the object hits the post.",
      },
      quiz: {
        question:
          "While training ACT, the KL term falls to $0.0001\\text{ nats}$, the reconstruction error stays high, and at test time the robot runs into the post in the middle. What happened, and how can you fix it?",
        answer:
          "This is **posterior collapse**. $\\beta$ is too large (or the policy ignores $z$), so the encoder answers $\\mathcal{N}(0, I)$ whatever demonstration it sees. $z$ no longer says whether the hand went over or under the post, and the policy averages the two. A smaller $\\beta$, or a $\\beta$ that starts small and grows slowly during training, lets $z$ carry the style again.",
      },
      expandables: [
        {
          kind: "reading",
          title: "Going further: other kinds of hidden variables",
          subtitle: "From the style vector of ACT to the learned codes of VQ-BeT and to diffusion",
          papers: [
            {
              authors: "Zhao et al.",
              year: "2023",
              title: "Learning Fine-Grained Bimanual Manipulation with Low-Cost Hardware (ACT)",
              venue: "RSS 2023",
              url: "https://arxiv.org/abs/2304.13705",
              takeaway: "Combines a style encoder similar to BERT with a decoder similar to DETR and $\\beta = 10$, for ALOHA tasks that need precision below a millimetre.",
            },
            {
              authors: "Lee et al.",
              year: "2024",
              title: "Behavior Generation with Latent Actions (VQ-BeT)",
              venue: "ICML 2024",
              url: "https://arxiv.org/abs/2403.03181",
              takeaway: "Uses separate learned codes on several levels instead of a continuous style vector, so that the style cannot collapse in this way.",
            },
            {
              authors: "Octo Model Team",
              year: "2024",
              title: "Octo: An Open-Source Generalist Robot Policy",
              venue: "RSS 2024",
              url: "https://arxiv.org/abs/2405.12213",
              takeaway: "Drops the style variable and uses a small diffusion module instead, so there is no $\\beta$ to tune.",
            },
          ],
        },
      ],
    },
    {
      heading: "6. Why the average of two good actions is bad",
      paragraphs: [
        "Three times we have blamed averaging. Now we prove that ordinary regression cannot avoid it [14](#ref-14). Suppose that for an observation $o$ two actions are safe: left around an obstacle ($a_L$) or right around it ($a_R$). We train a policy with a single answer, $\\hat{a} = \\pi_\\theta(o)$, to minimise the average squared error (MSE):",
      ],
      equations: [
        "\\min_{\\hat{a}} \\, \\mathbb{E}_{a \\sim p(a \\mid o)}\\!\\left[\\|a - \\hat{a}\\|_2^2\\right] \\;=\\; \\operatorname{Var}(a \\mid o) + \\left\\|\\mathbb{E}[a \\mid o] - \\hat{a}\\right\\|_2^2 \\;\\implies\\; \\hat{a}^* = \\mathbb{E}[a \\mid o]",
      ],
    },
    {
      paragraphs: [
        "To see this, write $\\mu_o = \\mathbb{E}[a \\mid o]$ for the average action and split the error: $\\|(a - \\mu_o) + (\\mu_o - \\hat{a})\\|_2^2 = \\|a - \\mu_o\\|_2^2 + 2(\\mu_o - \\hat{a})^T (a - \\mu_o) + \\|\\mu_o - \\hat{a}\\|_2^2$. On average the middle term is zero, because $\\mathbb{E}[a - \\mu_o \\mid o] = 0$. The first term, the variance, does not depend on the prediction. So the error is smallest exactly when $\\hat{a}$ is **the average $\\mathbb{E}[a \\mid o]$**. (With the absolute error, L1, the best answer is the median, which also lies in the middle if the two groups are equally large.)",
        "With numbers: in half of the demonstrations people pass a pole at $x = 0$ on the left with $a_L = -1.0\\text{ m/s}$, in the other half on the right with $a_R = +1.0\\text{ m/s}$. The average is $\\hat{a}^* = 0.5(-1.0) + 0.5(+1.0) = 0.0\\text{ m/s}$. Its squared error, $0.5(-1)^2 + 0.5(+1)^2 = 1.0$, is the smallest that any single answer can reach. But nobody ever did this, $p(a = 0 \\mid o) = 0$, and the robot drives straight into the pole.",
        "With $70\\%$ left and $30\\%$ right, the average is $\\hat{a}^* = 0.7(-1.0) + 0.3(+1.0) = -0.4\\text{ m/s}$, which still hits the left side of the pole. A deeper network, other learning rates or more data do not help, because **the loss itself asks for the average**.",
"To choose one side and stay with it, the model must represent the whole distribution $p(a \\mid o)$. This can be done with tokens (RT-2 [2](#ref-2), FAST [5](#ref-5)) or with continuous generative models (diffusion [7](#ref-7) and flow matching [10](#ref-10)).",
      ],
      diagram: {
        id: "fm-3-6",
        caption:
          "Drag the obstacles and compare three policies. The average of the demonstrations goes through the middle, where nobody went; bins and generative models choose one of the two sides.",
      },
      quiz: {
        question:
          "In half of the demonstrations the path goes left ($-1.0$), in the other half right ($+1.0$). A colleague suggests the absolute error (L1), $\\|a - \\hat{a}\\|_1$, instead of the squared error to avoid averaging. Does this solve the problem?",
        answer:
          "No. The absolute error leads to the **median** instead of the average. With a $50\\%/50\\%$ split, every value in $[-1.0, +1.0]$ has the same error of $1.0$, so the pulls of the two groups cancel and nothing moves the prediction to one side. It can stop anywhere in between, and the robot hits the obstacle. Only if one side has more than half of the data (for example $55\\%/45\\%$) does the median move to that side. In several dimensions, where each coordinate gets its own median, the result can still cut through the obstacle.",
      },
      expandables: [
        {
          kind: "math",
          title: "Going further: what each loss really asks for",
          subtitle: "Squared error, absolute error and likelihood compared",
          paragraphs: [
            "For each loss $\\ell$ we ask which prediction $\\hat{a}^*(o) = \\arg\\min_{\\hat{a}} \\mathbb{E}_{a \\sim p(a \\mid o)}[\\ell(a, \\hat{a})]$ is best on average [14](#ref-14). The squared error gives the mean, the absolute error the median, and the cross-entropy (negative log-likelihood, NLL) the full distribution:",
          ],
          equations: [
            "\\text{L2 (MSE)}: \\quad \\nabla_{\\hat{a}} \\mathbb{E}\\!\\left[\\|a - \\hat{a}\\|_2^2 \\mid o\\right] = 2(\\hat{a} - \\mathbb{E}[a \\mid o]) = 0 \\implies \\hat{a}^* = \\mathbb{E}[a \\mid o]",
            "\\text{L1 (MAE)}: \\quad \\partial_{\\hat{a}_d} \\mathbb{E}\\!\\left[|a_d - \\hat{a}_d| \\mid o\\right] = 2F_d(\\hat{a}_d \\mid o) - 1 \\ni 0 \\implies \\hat{a}_d^* = \\operatorname{median}(a_d \\mid o)",
            "\\text{Cross-Entropy / NLL}: \\quad \\min_{q_\\theta} D_{\\text{KL}}\\!\\left(p(a \\mid o) \\,\\|\\, q_\\theta(a \\mid o)\\right) \\implies q_\\theta^*(a \\mid o) = p(a \\mid o)",
          ],
          list: [
            "**Squared error (L2)** gives the single point $\\mathbb{E}[a \\mid o]$, which may lie where no demonstration went, inside an obstacle.",
            "**Absolute error (L1)** gives the median of each coordinate. In two or more dimensions, $( \\text{med}(x), \\text{med}(y) )$ may still be a point that is not allowed.",
            "**The full distribution $q_\\theta(a \\mid o)$**, through tokens, mixtures of Gaussians, flow or diffusion, covers all solutions in $p(a \\mid o)$, and each sample is one of them.",
          ],
        },
      ],
    },
    {
      heading: "Overview: six ways to write an action",
      table: {
        rows: [
          ["Format", "Used in", "Several solutions?", "Precision of small movements", "Speed"],
          ["**256 equal bins (full range or 1–99th percentile)**", "RT-1 [1](#ref-1), RT-2 [2](#ref-2), OpenVLA [3](#ref-3)", "Yes", "Poor to moderate (error $\\Delta/2B$; cutting extremes helps)", "Slow, $D \\times H$ tokens in sequence"],
          ["**256 quantile bins (equal data share)**", "Methods with equal-share bins", "Yes", "High near 0 (8 times finer)", "Slow, still $D \\times H$ tokens"],
          ["**Chunk in one pass (L1, continuous)**", "OpenVLA-OFT [4](#ref-4)", "No (one answer)", "Continuous", "One parallel pass (about 26 times faster)"],
          ["**FAST (DCT + BPE)**", "FAST and $\\pi_0$-FAST [5](#ref-5)", "Yes", "Set by the scale $\\gamma$", "Up to 13 times fewer tokens, still in sequence"],
          ["**Chunk with style variable (L1)**", "ACT [6](#ref-6)", "Through $z$ during training", "Continuous", "One pass, but $z=0$ is delicate"],
          ["**Diffusion or flow**", "Diffusion Policy [7](#ref-7), Octo [9](#ref-9), $\\pi_0$ [10](#ref-10)", "Yes (full $p(A\\mid o)$)", "Continuous and smooth", "$K$ steps (4–10 for flow)"],
        ],
      },
    },
    {
      heading: "What to remember",
      paragraphs: [
        "Write movements as seen from the gripper, $T_{\\text{ee}, t}^{-1} T_{\\text{ee}, t+k}$, and they no longer depend on the base or the camera [8](#ref-8). Bins turn control into the prediction of words [1](#ref-1), [2](#ref-2); bins that are narrow near zero keep small movements precise; and FAST describes a chunk by a few waves, which makes prediction much faster [5](#ref-5). Chunks slow the growth of errors [15](#ref-15), blending makes them smooth, and the style variable of ACT separates some of the different ways of doing a task [6](#ref-6).",
        "Two problems remain. A model with a single answer fails when a task has several solutions [14](#ref-14), and tokens, even compressed ones, are predicted one after another and struggle with very fast, delicate contact [4](#ref-4). Is there a way to produce a whole continuous chunk of 50 steps that commits to one solution? **Chapter 4** shows how: start from random noise and let it **flow** into an action [7](#ref-7), [10](#ref-10).",
      ],
    },
  ],
};
