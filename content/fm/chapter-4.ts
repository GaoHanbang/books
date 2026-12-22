import type { Chapter, ChapterCitation } from "@/lib/types";

const CH4_REFERENCES: ChapterCitation[] = [
  {
    id: 1,
    authors: "Ho, J., Jain, A., & Abbeel, P.",
    year: "2020",
    title: "Denoising Diffusion Probabilistic Models (DDPM)",
    venue: "NeurIPS 2020 / arXiv:2006.11239",
    url: "https://arxiv.org/abs/2006.11239",
    note: "Shows how to train a network to remove noise step by step, by predicting the noise that was added. This is the basis of today's diffusion policies.",
  },
  {
    id: 2,
    authors: "Song, J., Meng, C., & Ermon, S.",
    year: "2021",
    title: "Denoising Diffusion Implicit Models (DDIM)",
    venue: "ICLR 2021 / arXiv:2010.02502",
    url: "https://arxiv.org/abs/2010.02502",
    note: "Skips steps in a deterministic way: a model trained with many noise steps can run with far fewer. Diffusion Policy trains with 100 steps and runs with 10 on the real robot.",
  },
  {
    id: 3,
    authors: "Song, Y., Sohl-Dickstein, J., Kingma, D. P., Kumar, A., Ermon, S., & Poole, B.",
    year: "2021",
    title: "Score-Based Generative Modeling through Stochastic Differential Equations",
    venue: "ICLR 2021 / arXiv:2011.13456",
    url: "https://arxiv.org/abs/2011.13456",
    note: "Shows that random diffusion has a deterministic twin, an ordinary differential equation that follows a velocity field.",
  },
  {
    id: 4,
    authors: "Lipman, Y., Chen, R. T. Q., Ben-Hamu, H., Nickel, M., & Le, M.",
    year: "2023",
    title: "Flow Matching for Generative Modeling",
    venue: "ICLR 2023 / arXiv:2210.02747",
    url: "https://arxiv.org/abs/2210.02747",
    note: "Proves that a network trained on the simple difference $a_1 - a_0$ for single pairs learns the exact velocity field of the whole distribution.",
  },
  {
    id: 5,
    authors: "Liu, X., Gong, C., & Liu, Q.",
    year: "2023",
    title: "Flow Straight and Fast: Learning to Generate and Transfer Data with Rectified Flow",
    venue: "ICLR 2023 / arXiv:2209.03003",
    url: "https://arxiv.org/abs/2209.03003",
    note: "Uses straight lines between noise and data, and a second training round that straightens them further, so that very few steps suffice.",
  },
  {
    id: 6,
    authors: "Holderrieth, P., & Erives, E.",
    year: "2025",
    title: "An Introduction to Flow Matching and Diffusion Models",
    venue: "arXiv:2506.02070",
    url: "https://arxiv.org/abs/2506.02070",
    note: "A clear introduction that treats diffusion and flow matching together, with all derivations.",
  },
  {
    id: 7,
    authors: "Peebles, W., & Xie, S.",
    year: "2023",
    title: "Scalable Diffusion Models with Transformers (DiT)",
    venue: "ICCV 2023 / arXiv:2212.09748",
    url: "https://arxiv.org/abs/2212.09748",
    note: "A transformer for diffusion that receives time and conditions through scaled normalisation layers (adaLN-Zero); later used in GR00T N1 and in video models.",
  },
  {
    id: 8,
    authors: "Chi, C., Feng, S., Du, Y., Xu, Z., Cousineau, E., Burchfiel, B., & Song, S.",
    year: "2023",
    title: "Diffusion Policy: Visuomotor Policy Learning via Action Diffusion",
    venue: "RSS 2023 / arXiv:2303.04137",
    url: "https://arxiv.org/abs/2303.04137",
    note: "Introduces diffusion over chunks of actions for robots, with a convolutional and with a transformer network.",
  },
  {
    id: 9,
    authors: "Black, K., Brown, N., Driess, D., Esmail, A., Equi, M., Finn, C., et al.",
    year: "2024",
    title: "$\\pi_0$: A Vision-Language-Action Flow Model for General Robot Control",
    venue: "Physical Intelligence / arXiv:2410.24164",
    url: "https://arxiv.org/abs/2410.24164",
    note: "Joins the 3B vision-language model PaliGemma to a 300M action module trained with flow matching, and practises the noisy start of the flow more often ($\\text{Beta}(1.5, 1.0)$).",
  },
  {
    id: 10,
    authors: "Physical Intelligence, Black, K., Brown, N., Darpinian, J., Dhabalia, K., et al.",
    year: "2025",
    title: "$\\pi_{0.5}$: a Vision-Language-Action Model with Open-World Generalization",
    venue: "Physical Intelligence / arXiv:2504.16054",
    url: "https://arxiv.org/abs/2504.16054",
    note: "Extends this approach to many real homes, to planning of subtasks in words and to manipulation in unknown places.",
  },
  {
    id: 11,
    authors: "Black, K., Galliker, M. Y., & Levine, S.",
    year: "2025",
    title: "Real-Time Execution of Action Chunking Flow Policies (RTC)",
    venue: "arXiv:2506.07339",
    url: "https://arxiv.org/abs/2506.07339",
    note: "Joins a new chunk to the one still being executed: the first $d$ steps are held close to the old plan, and the following steps are pulled towards it with decreasing strength.",
  },
  {
    id: 12,
    authors: "Bjorck, J., Castañeda, F., Cherniadev, N., Da, X., Ding, R., Fan, L., et al.",
    year: "2025",
    title: "GR00T N1: An Open Foundation Model for Generalist Humanoid Robots",
    venue: "NVIDIA / arXiv:2503.14734",
    url: "https://arxiv.org/abs/2503.14734",
    note: "Combines a slow vision-language model for reasoning (System 2) with a fast flow-matching transformer for motion (System 1), for humanoid robots.",
  },
  {
    id: 13,
    authors: "Tucker, J., Liu, D., Swann, A., Ren, A., Yu, J., Sun, J., et al.",
    year: "2026",
    title: "$\\pi$, But Make It Fly: Physics-Guided Transfer of VLA Models to Aerial Manipulation (AirVLA)",
    venue: "arXiv:2603.25038",
    url: "https://arxiv.org/abs/2603.25038",
    note: "Steers the flow of $\\pi_0$ at run time with gradients for safe distances and payload, without new training, to fly and grasp with a drone.",
  },
  {
    id: 14,
    authors: "Janner, M., Du, Y., Tenenbaum, J. B., & Levine, S.",
    year: "2022",
    title: "Planning with Diffusion for Flexible Behavior Synthesis (Diffuser)",
    venue: "ICML 2022 / arXiv:2205.09991",
    url: "https://arxiv.org/abs/2205.09991",
    note: "Plans by diffusion over whole trajectories and steers them with the gradient of a reward or a cost.",
  },
  {
    id: 15,
    authors: "Ho, J., & Salimans, T.",
    year: "2022",
    title: "Classifier-Free Diffusion Guidance",
    venue: "NeurIPS Workshop / arXiv:2207.12598",
    url: "https://arxiv.org/abs/2207.12598",
    note: "Combines predictions with and without the condition, so that the result follows the instruction more closely.",
  },
  {
    id: 16,
    authors: "Perez, E., Strub, F., de Vries, H., Dumoulin, V., & Courville, A.",
    year: "2018",
    title: "FiLM: Visual Reasoning with a General Conditioning Layer",
    venue: "AAAI 2018 / arXiv:1709.07871",
    url: "https://arxiv.org/abs/1709.07871",
    note: "Lets a condition scale and shift the features of a network, $(\\gamma h + \\beta)$; used in the convolutional version of Diffusion Policy.",
  },
  {
    id: 17,
    authors: "Karras, T., Aittala, M., Aila, T., & Laine, S.",
    year: "2022",
    title: "Elucidating the Design Space of Diffusion-Based Generative Models (EDM)",
    venue: "NeurIPS 2022 / arXiv:2206.00364",
    url: "https://arxiv.org/abs/2206.00364",
    note: "Puts the variants of diffusion in one framework and shows that Heun's method makes much smaller errors than Euler's.",
  },
];

export const fmChapter4: Chapter = {
  slug: "chapter-4-generative-policies",
  number: "4",
  title: "From noise to action: diffusion and flow matching",
  summary:
    "How a robot policy turns random noise into a smooth chunk of 50 actions, why this lets it choose between several good solutions, and how to make it fast and safe enough for a real arm.",
  published: "Nov 12, 2026",
  updated: "Dec 22, 2026",
  introLiterature: {
    summary:
      "Seven works lead from diffusion models and Diffusion Policy to flow matching, the design of π₀, steering at run time, and real-time chunking.",
    papers: [
      CH4_REFERENCES[7],
      CH4_REFERENCES[3],
      CH4_REFERENCES[4],
      CH4_REFERENCES[8],
      CH4_REFERENCES[10],
      CH4_REFERENCES[11],
      CH4_REFERENCES[12],
    ],
  },
  references: CH4_REFERENCES,
  futureRef:
    "When you build or debug a policy with continuous actions, three points are worth checking. (1) Straight-line flow matching, with more practice at the noisy start, usually needs only 4 to 10 steps. (2) The attention mask must allow the large vision-language model to run only once per chunk. (3) As soon as computing takes longer than one control step, the old and the new chunk must be joined with care, for example with real-time chunking.",
  sections: [
    {
      paragraphs: [
        "*A sculptor starts from a rough block and removes a little at a time until a figure appears. The same block could have become many different figures. Policies in this chapter work in a similar way: they start from random noise and, in a few steps, shape it into one clear movement. A different random start may lead around the mug on the other side.*",
      ],
    },
    {
      heading: "What this chapter covers",
      paragraphs: [
        "Chapter 3 ended with a problem. A policy with one answer that is trained with a squared error produces the average $\\mathbb{E}[a \\mid o]$, and this drives into the obstacle when people pass it on the left and on the right. Tokens avoid the average, but even with FAST they are predicted one after another, and they round off fine changes in force and motion.",
        "This chapter presents the continuous solution used in **Diffusion Policy** [8](#ref-8), **Octo**, **$\\pi_0$** [9](#ref-9), **$\\pi_{0.5}$** [10](#ref-10) and **GR00T N1** [12](#ref-12). The network does not predict an action directly. It learns a **velocity field**, which says at every point in which direction to move. Following it carries random samples from a normal distribution $\\mathcal{N}(0, I)$ to samples from $p(A \\mid o_t)$, the distribution of the experts' action chunks.",
        "There are six steps:",
      ],
      list: [
        "**Diffusion Policy** [1](#ref-1), [8](#ref-8), which avoids averaging but needs 16–50 calls of the network [2](#ref-2).",
        "**flow matching** [4](#ref-4), [5](#ref-5), whose straight paths need only 4–10.",
        "The **training schedule of $\\pi_0$** [9](#ref-9), which practises the most important moment of the flow.",
        "**action modules** that share the memory of a large vision-language model, so that it runs only once per chunk.",
        "**steering at run time** around new obstacles [13](#ref-13), [14](#ref-14).",
        "**real-time chunking (RTC)** [11](#ref-11), which joins two plans smoothly while the computer is still busy.",
      ],
    },
    {
      heading: "1. Diffusion Policy: removing noise step by step",
      paragraphs: [
        "**Diffusion Policy** [8](#ref-8) is also trained with a squared error. Why does it not average? The difference is *what* it predicts. It does not go directly from the image $o_t$ to the clean action chunk $a^0$. Following the diffusion method DDPM [1](#ref-1), noise is added to the demonstrated chunk in up to $K$ steps, and a network $\\epsilon_\\theta(a^k, k, o_t)$ learns to predict the noise that is present at step $k$:",
      ],
      equations: [
        "a^k = \\sqrt{\\bar{\\alpha}_k}\\,a^0 + \\sqrt{1 - \\bar{\\alpha}_k}\\,\\epsilon, \\qquad \\mathcal{L}_{\\text{diff}}(\\theta) = \\mathbb{E}_{a^0, k, \\epsilon}\\!\\left[\\left\\|\\epsilon - \\epsilon_\\theta(a^k, k, o_t)\\right\\|_2^2\\right]",
      ],
    },
    {
      paragraphs: [
        "$a^0 \\in \\mathbb{R}^{H \\times D}$ is the demonstrated chunk ($H$ steps, $D$ numbers each), and $\\epsilon \\sim \\mathcal{N}(0, I)$ is random noise. The number $\\bar{\\alpha}_k \\in (0, 1)$ says how much of the original is left at step $k \\in \\{1, \\dots, K\\}$. The first formula mixes chunk and noise; the second is the training loss, the squared error between the true noise and the predicted noise. The network sees the noisy chunk $a^k$, the step $k$ and the observation $o_t$.",
        "The noisy chunk $a^k$ makes the difference. To act, we draw a random $a^K \\sim \\mathcal{N}(0, I)$. If it happens to lie a little to the left, it is closer to the left solution $a_L$ than to the right one $a_R$, and the expected noise $\\mathbb{E}[\\epsilon \\mid a^k, o_t]$ now leads towards $a_L$. Different random starts end in different valid movements, but each one commits to a single solution.",
        "One step with numbers: the clean action is $a^0 = +0.80$, the noise $\\epsilon = -1.20$, and at $k = 40$ we have $\\bar{\\alpha}_k = 0.64$ (so $\\sqrt{\\bar{\\alpha}_k} = 0.80$ and $\\sqrt{1 - \\bar{\\alpha}_k} = 0.60$). The noisy action is $a^k = 0.80(0.80) + 0.60(-1.20) = 0.64 - 0.72 = -0.08$.",
"Suppose the network sees $-0.08$ and predicts the noise $\\hat{\\epsilon} = -1.15$. Solving the first formula for the clean action gives the estimate $\\hat{a}^0 = \\frac{a^k - \\sqrt{1 - \\bar{\\alpha}_k}\\,\\hat{\\epsilon}}{\\sqrt{\\bar{\\alpha}_k}} = \\frac{-0.08 - 0.60(-1.15)}{0.80} = \\frac{0.61}{0.80} = +0.7625$, close to the true $+0.80$.",
        "The first image models [1](#ref-1) needed $1{,}000$ such steps. Diffusion Policy [8](#ref-8) was trained with $K = 100$ steps, each of which adds a little new noise. This is too slow for control. On the real robot it therefore uses the deterministic variant **DDIM** [2](#ref-2), which follows a differential equation instead [3](#ref-3), with only $K = 10$ steps.",
"There is still a limit. The mixture of signal and noise used here ($\\sqrt{\\bar{\\alpha}_k}\\,a^0 + \\sqrt{1 - \\bar{\\alpha}_k}\\,\\epsilon$, called *variance preserving*, VP) moves along *curved* paths. With only 2–4 large steps, simple integration (Euler's method) leaves the curve and precision suffers, unless a better method such as Heun's is used [17](#ref-17).",
      ],
      diagram: {
        id: "fm-4-1",
        caption:
          "Twenty-four random points travel to one of two good actions. Reduce the number of steps and compare: with Euler's method the curved diffusion paths miss the targets, while straight flow paths, or Heun's method, still arrive.",
      },
      quiz: {
        question:
          "Diffusion Policy also minimises a squared error, $\\|\\epsilon - \\epsilon_\\theta(a^k, k, o_t)\\|_2^2$. Why does it not produce the average of two safe paths, as the squared error $\\|a - \\hat{a}\\|_2^2$ did in Chapter 3?",
        answer:
          "In Chapter 3 the prediction depended only on the image $o_t$. Both solutions were equally likely, so the best answer was the point between them. Here the network *also* sees the noisy sample $a^k$. As $k$ goes towards $0$, any small asymmetry of the random start $a^K$ makes one solution far more likely than the other. The expected noise $\\mathbb{E}[\\epsilon \\mid a^k, o_t]$ then belongs to a single solution and is no longer an average of both.",
      },
      expandables: [
        {
          kind: "math",
          title: "Going further: why diffusion paths are curved",
          subtitle: "From the differential equation of Song et al. (2021) to Heun's method in Karras et al. (2022)",
          paragraphs: [
            "Diffusion adds noise over time according to $da = -\\frac{1}{2}\\beta(t)a\\,dt + \\sqrt{\\beta(t)}\\,dw$, where $dw$ is random. There is a deterministic equation, the **probability flow ODE** (an ordinary differential equation) [3](#ref-3), that produces exactly the same distribution $p_t(a)$ at every time (first formula):",
            "With $\\alpha_t = \\sin(\\frac{\\pi}{2}\\tau)$ and $\\sigma_t = \\cos(\\frac{\\pi}{2}\\tau)$, the path between one noise sample and one action is a quarter of an ellipse, $(\\alpha_t a_1 + \\sigma_t a_0)$. Its second derivative $\\frac{d^2 a}{d\\tau^2} = -(\\frac{\\pi}{2})^2 a$ is not zero, so the path is curved. A step of length $\\Delta\\tau$ with Euler's method is wrong by about $\\frac{1}{2}(\\Delta\\tau)^2 \\|\\ddot{a}\\|$. **Heun's method** [17](#ref-17) measures the slope at both ends of the step and uses the average, which cancels this error (second formula):",
          ],
          equations: [
            "\\frac{da}{dt} = -\\frac{1}{2}\\beta(t)\\left[a + \\nabla_a \\log p_t(a \\mid o)\\right], \\qquad \\nabla_a \\log p_t(a \\mid o) = -\\frac{\\epsilon_\\theta(a, t, o)}{\\sigma_t}",
            "\\tilde{a}_{k+1} = a_k + \\Delta\\tau\\,v_\\theta(a_k, \\tau_k), \\qquad a_{k+1} = a_k + \\frac{\\Delta\\tau}{2}\\left[v_\\theta(a_k, \\tau_k) + v_\\theta(\\tilde{a}_{k+1}, \\tau_{k+1})\\right]",
          ],
        },
      ],
    },
    {
      heading: "2. Flow matching: straight paths in few steps",
      paragraphs: [
        "If curved paths are the reason why diffusion has trouble with few steps, why not use straight ones? **Conditional flow matching (CFM)** [4](#ref-4), [5](#ref-5), [6](#ref-6) joins random noise $a_0 \\sim \\mathcal{N}(0, I)$ and a demonstrated chunk $a_1 \\sim p(A \\mid o_t)$ by a **straight line**. Note the direction of time, as in $\\pi_0$ [9](#ref-9): $\\tau = 0$ is noise and $\\tau = 1$ is the action.",
      ],
      equations: [
        "a_\\tau = (1 - \\tau)a_0 + \\tau a_1, \\qquad u_\\tau(a_\\tau \\mid a_0, a_1) = a_1 - a_0, \\qquad \\mathcal{L}_{\\text{CFM}}(\\theta) = \\mathbb{E}_{\\tau, a_0, a_1}\\!\\left[\\left\\|v_\\theta(a_\\tau, \\tau, o_t) - (a_1 - a_0)\\right\\|_2^2\\right]",
      ],
    },
    {
      paragraphs: [
        "The first formula is a point on this line at flow time $\\tau \\in [0, 1]$. The second is its velocity, $u_\\tau = a_1 - a_0$, which is constant along the line. The third is the training loss: the network $v_\\theta(a_\\tau, \\tau, o_t)$ sees the point, the time and the observation, and learns to predict this velocity.",
        "Each training example shows only one line, but at run time we need the average velocity of all lines through a point, $v_\\tau^*(a) = \\mathbb{E}[a_1 - a_0 \\mid a_\\tau = a, o_t]$. Following it, $\\frac{da_\\tau}{d\\tau} = v_\\tau^*(a_\\tau)$, carries the whole cloud of noise to the distribution of good actions. This average cannot be computed directly.",
"Fortunately it is not necessary (**marginalisation theorem** [4](#ref-4)). The loss splits into two parts, $\\mathbb{E}[\\|v_\\theta - (a_1 - a_0)\\|_2^2 \\mid a_\\tau] = \\|v_\\theta - v_\\tau^*\\|_2^2 + \\operatorname{Var}(a_1 - a_0 \\mid a_\\tau)$, and the second does not depend on the network. Training on single lines therefore has **exactly the same gradient** as training on the average velocity.",
        "Let us follow one sample in $K = 4$ steps of length $\\Delta\\tau = 1/4 = 0.25$, from the noise $a_0 = -0.40$ to the action $a_1 = +0.80$:",
      ],
      list: [
        "**Step 1 ($\\tau = 0.00$):** at $a = -0.40$ the network predicts the velocity $v_\\theta(-0.40, 0.00) = +0.80$. The new point is $a_{0.25} = -0.40 + 0.25(0.80) = -0.20$.",
        "**Step 2 ($\\tau = 0.25$):** the direction is now clear, $v_\\theta(-0.20, 0.25) = +1.30$, and $a_{0.50} = -0.20 + 0.25(1.30) = +0.125$.",
        "**Step 3 ($\\tau = 0.50$):** the velocity hardly changes, $v_\\theta(+0.125, 0.50) = +1.35$, and $a_{0.75} = +0.125 + 0.25(1.35) = +0.4625$.",
        "**Step 4 ($\\tau = 0.75$):** with $v_\\theta(+0.4625, 0.75) = +1.35$ the sample arrives at $a_{1.00} = +0.4625 + 0.25(1.35) = +0.8000$.",
      ],
    },
    {
      paragraphs: [
        "Once the sample has chosen a direction, near $\\tau \\approx 0$, it moves almost in a straight line with nearly constant velocity. This is why $\\pi_0$ [9](#ref-9) produces smooth chunks for control at 50 Hz with only $K = 10$ steps, and GR00T N1 with $K = 4$ [12](#ref-12).",
      ],
      diagram: {
        id: "fm-4-2",
        caption:
          "Move the slider from $\\tau = 0$ to $\\tau = 1$. Six plans that begin as pure noise become smooth arcs, some around one side of the divider and some around the other. The arm carries out the selected one.",
      },
      quiz: {
        question:
          "Two training pairs $(a_0^{(1)}, a_1^{(1)})$ and $(a_0^{(2)}, a_1^{(2)})$ can pass through the same point $a_\\tau$ at the same time $\\tau$, with different velocities $a_1 - a_0$. Why does the average velocity $v_\\tau^*(a_\\tau)$ not lead samples into the obstacle?",
        answer:
          "The average velocity $v_\\tau^*(a_\\tau) = \\mathbb{E}[a_1 - a_0 \\mid a_\\tau, o_t]$ is exactly the one that moves the whole distribution $p_\\tau(a)$ correctly; it satisfies the *continuity equation*, which says that no probability is lost. The training lines may cross, but the paths of the samples *never cross* at the same $\\tau$, because each point has only one velocity. Near $\\tau \\approx 0$ the samples on one side of a dividing line are carried to one solution, those on the other side to the other. At $\\tau = 1$ the cloud has split into separate groups.",
      },
      expandables: [
        {
          kind: "reading",
          title: "Going further: papers on flow matching",
          subtitle: "The theory, and how it came to robots",
          papers: [
            {
              authors: "Lipman et al.",
              year: "2023",
              title: "Flow Matching for Generative Modeling",
              venue: "ICLR 2023",
              url: "https://arxiv.org/abs/2210.02747",
              takeaway: "Trains a flow without simulating it, by using simple paths for single pairs and the marginalisation theorem.",
            },
            {
              authors: "Liu, Gong & Liu",
              year: "2023",
              title: "Flow Straight and Fast: Learning to Generate and Transfer Data with Rectified Flow",
              venue: "ICLR 2023",
              url: "https://arxiv.org/abs/2209.03003",
              takeaway: "Explains why straight paths need few steps and how repeated training (\"reflow\") removes crossings, so that 1–4 steps suffice.",
            },
            {
              authors: "Holderrieth & Erives",
              year: "2025",
              title: "An Introduction to Flow Matching and Diffusion Models",
              venue: "arXiv:2506.02070",
              url: "https://arxiv.org/abs/2506.02070",
              takeaway: "A self-contained derivation of why diffusion and flow matching are two views of the same process.",
            },
            {
              authors: "Bjorck et al.",
              year: "2025",
              title: "GR00T N1: An Open Foundation Model for Generalist Humanoid Robots",
              venue: "NVIDIA / arXiv:2503.14734",
              url: "https://arxiv.org/abs/2503.14734",
              takeaway: "Uses a flow-matching transformer with 4 steps as its fast system at 120 Hz to control both arms of a humanoid.",
            },
          ],
        },
      ],
    },
    {
      heading: "3. Practising the moment that matters",
      paragraphs: [
        "Look again at the four steps above. At $\\tau = 0.75$ the sample was already on its way to $+0.80$. The important decision, left or right, was made early, for $\\tau$ between $0$ and $0.35$. Plain flow matching draws $\\tau$ evenly from $[0, 1]$, so **half of the training** goes to $\\tau > 0.5$, where only fine corrections remain.",
        "**$\\pi_0$** [9](#ref-9), from the company Physical Intelligence, therefore draws $\\tau$ from a **shifted Beta distribution**, which gives more weight to the noisy start near $\\tau = 0$:",
      ],
      equations: [
        "\\tau = s\\,(1 - \\tilde{\\tau}), \\qquad \\tilde{\\tau} \\sim \\operatorname{Beta}(\\alpha = 1.5,\\, \\beta = 1.0), \\qquad s = 0.999",
      ],
    },
    {
      paragraphs: [
        "$\\tilde{\\tau}$ is drawn from the distribution $\\operatorname{Beta}(1.5, 1.0)$ on $[0, 1]$, which favours large values. The term $1 - \\tilde{\\tau}$ turns this around, so that small $\\tau$ become more frequent. The factor $s = 0.999$ keeps $\\tau$ just below $1$.",
        "How strong is the effect? The density of $\\tilde{\\tau}$ is $f(x) = 1.5\\sqrt{x}$ (since $B(1.5, 1.0) = 2/3$), so $p(\\tau) \\approx 1.5\\sqrt{1 - \\tau}$. At $\\tau = 0.10$ this is $1.5\\sqrt{0.90} = 1.423$, or **42% more practice** than with even sampling (density $1.0$). At $\\tau = 0.90$ it is $1.5\\sqrt{0.10} = 0.474$, about **2.1 times less**.",
"Adding up from $0$ to $0.35$ gives $\\int_0^{0.35} 1.5\\sqrt{1-\\tau}\\,d\\tau = 1 - 0.65^{1.5} = 47.6\\%$. Almost half of all training steps practise the first $35\\%$ of the flow, where the rough shape of the action is decided.",
        "The weighting must not be too strong. With $\\alpha = 3.0$ the network rarely practises the last small corrections near $\\tau \\to 1$, and precise contact suffers. Beta$(1.5, 1.0)$ is a good compromise between a clear decision and a precise end, and $\\pi_{0.5}$ uses it as well [10](#ref-10).",
      ],
      diagram: {
        id: "fm-4-3",
        caption:
          "Choose how often each moment $\\tau$ is practised. The figure trains a small velocity model on these points. More practice at the start lowers the error there and raises it at the end. In this tiny example the schedule of π₀ and the uniform one succeed equally often; the reversed schedule, or far too much practice at the start ($\\alpha = 3$), does worse.",
      },
      quiz: {
        question:
          "By mistake you write $\\tau = s \\cdot \\tilde{\\tau}$ with $\\tilde{\\tau} \\sim \\operatorname{Beta}(1.5, 1.0)$, without the $1 - \\dots$. How does the amount of practice near $\\tau = 0$ and $\\tau = 1$ change, and what would you see on the robot?",
        answer:
          "The density becomes $p(\\tau) = 1.5\\sqrt{\\tau}$: a lot of practice near $\\tau = 1$ and almost none near $\\tau = 0$. The model spends its effort on polishing chunks that are almost clean and hardly learns the noisy part $\\tau < 0.3$, where it has to choose. On the robot you would see hesitation between solutions and movements with a poor overall shape.",
      },
      expandables: [
        {
          kind: "math",
          title: "Going further: proof that single pairs are enough",
          subtitle: "Why training on $(a_1 - a_0)$ gives $v_\\tau^*(a)$, whatever the weighting $p(\\tau)$",
          paragraphs: [
            "Compare two losses. The first uses single pairs: $\\mathcal{L}_{\\text{CFM}}(\\theta) = \\mathbb{E}_{\\tau \\sim p(\\tau),\\, a_0, a_1}[\\|v_\\theta(a_\\tau, \\tau) - (a_1 - a_0)\\|_2^2]$. The second uses the average velocity: $\\mathcal{L}_{\\text{FM}}(\\theta) = \\mathbb{E}_{\\tau \\sim p(\\tau),\\, a_\\tau}[\\|v_\\theta(a_\\tau, \\tau) - v_\\tau^*(a_\\tau)\\|_2^2]$, with $v_\\tau^*(a) = \\mathbb{E}[a_1 - a_0 \\mid a_\\tau = a]$. Multiplying out the squares shows that their gradients are the same:",
            "Averaged over all pairs that pass through $a_\\tau$, the difference $a_1 - a_0$ equals $v_\\tau^*(a_\\tau)$, which gives the middle term. The term $\\|a_1 - a_0\\|_2^2$ does not depend on $\\theta$ and drops out. Changing $p(\\tau)$ to the Beta distribution of $\\pi_0$ therefore leaves the ideal solution $v_\\tau^*$ unchanged and only gives more weight to $\\tau < 0.35$.",
          ],
          equations: [
            "\\nabla_\\theta \\mathcal{L}_{\\text{CFM}}(\\theta) = \\nabla_\\theta \\mathbb{E}_{\\tau, a_0, a_1}\\!\\left[\\|v_\\theta\\|_2^2 - 2\\langle v_\\theta, a_1 - a_0 \\rangle\\right] = \\nabla_\\theta \\mathbb{E}_{\\tau, a_\\tau}\\!\\left[\\|v_\\theta\\|_2^2 - 2\\langle v_\\theta, v_\\tau^* \\rangle\\right] = \\nabla_\\theta \\mathcal{L}_{\\text{FM}}(\\theta)",
          ],
        },
      ],
    },
    {
      heading: "4. Networks for the action module",
      paragraphs: [
        "We know *which* velocity field to learn. Which network should represent $v_\\theta(a_\\tau, \\tau, o_t)$, so that it runs fast enough on a robot? Three designs have been important:",
      ],
      list: [
        "**A convolutional U-Net with FiLM (Diffusion Policy [8](#ref-8)).** It slides filters over the $H$ steps of the chunk and lets the observation scale and shift its features ($\\gamma h + \\beta$, FiLM [16](#ref-16)). It is smooth and fast with small image encoders, but hard to combine with the many tokens of a vision-language model.",
        "**A diffusion transformer (DiT) with adaLN-Zero (System 1 of GR00T, video models [7](#ref-7), [12](#ref-12)).** Every layer receives the time and the observation, $(\\tau, o_t)$, through scaled normalisation layers. It grows well to large sizes, but looking at hundreds of image tokens in every layer costs time.",
        "**A mixture of transformers (MoT) that reuses memory ($\\pi_0$ [9](#ref-9)).** *Two sets of weights*, a vision-language model with 3 billion parameters (PaliGemma) and an action module with 300 million, work on one common sequence `[Images, Language | Proprio q_t | Noisy Actions A_τ]` and share their attention.",
      ],
    },
    {
      paragraphs: [
        "Why is the **MoT** faster than running one large model at every step? The reason is the **attention mask**, a table that says which tokens may look at which:",
      ],
      equations: [
        "M_{\\text{MoT}} = \\begin{bmatrix} \\mathbf{1}_{\\text{vlm} \\to \\text{vlm}} & \\mathbf{0} & \\mathbf{0} \\\\ \\mathbf{1}_{\\text{prop} \\to \\text{vlm}} & \\mathbf{1}_{\\text{prop} \\to \\text{prop}} & \\mathbf{0} \\\\ \\mathbf{1}_{\\text{act} \\to \\text{vlm}} & \\mathbf{1}_{\\text{act} \\to \\text{prop}} & \\mathbf{1}_{\\text{act} \\to \\text{act}} \\end{bmatrix}",
      ],
    },
    {
      paragraphs: [
        "Each row belongs to the tokens that look, each column to the tokens that are looked at; $\\mathbf{1}$ means allowed and $\\mathbf{0}$ forbidden. The zeros in the first row are what matters. Images and words (`Images, Language`) **never look** at the robot's state or at the noisy actions. Their internal results, the *keys* and *values* (KV) that other tokens read, therefore stay the same during all $K$ steps of the flow, and can be stored.",
        "Let us count the time with round numbers. The 3B model with $N_{\\text{vlm}} = 512$ tokens takes $38\\text{ ms}$ per pass; the 300M action module with $N_{\\text{act}} = 50$ tokens takes $1.2\\text{ ms}$ per step. Running the large model at each of $K = 10$ steps would take $10 \\times 38 = 380\\text{ ms}$, or $2.6\\text{ Hz}$, which is too slow.",
"With the MoT, the large model runs **once** ($38\\text{ ms}$), its keys and values are stored, and the action module runs 10 times ($10 \\times 1.2 = 12\\text{ ms}$). In total this makes $38 + 12 = 50\\text{ ms}$, or **20 chunks per second**, which is **7.6 times faster**. (In the $\\pi_0$ paper, one chunk took 73 ms on an RTX 4090 [9](#ref-9).) The action module can still look at every layer of the large model.",
      ],
      diagram: {
        id: "fm-4-4",
        caption:
          "Click a row to see which tokens it may look at. Compare running the large model once with repeating it at every flow step, and watch the total work. The work falls by about 9 times, a little more than the time in the example above.",
      },
      quiz: {
        question:
          "During training, an engineer lets the image and word tokens also look at the noisy actions $A_\\tau$. What goes wrong when the robot is used?",
        answer:
          "The keys and values of images and words now depend on $A_\\tau$, which changes at every flow step. They can no longer be stored and reused, so the whole 3B model must run $K$ times per chunk. The time per chunk grows from about 50 ms to more than 380 ms.",
      },
      expandables: [
        {
          kind: "math",
          title: "Going further: counting the operations",
          subtitle: "The work of a 3B vision-language model with a 300M action module",
          paragraphs: [
            "A transformer with $P$ parameters needs about $2 P N_{\\text{tok}}$ operations for $N_{\\text{tok}}$ tokens. (The part that grows with $N_{\\text{tok}}^2$ is small at $N_{\\text{tok}} \\approx 512$.) For $K = 10$ steps, the first line repeats everything and the second runs the large model only once:",
          ],
          equations: [
            "\\text{FLOPs}_{\\text{naive}} = K \\cdot 2 P_{\\text{vlm}} (N_{\\text{vlm}} + N_{\\text{act}}) \\approx 10 \\cdot 2(3 \\times 10^9)(562) = 33.7\\text{ TFLOPs}",
            "\\text{FLOPs}_{\\text{MoT}} = 2 P_{\\text{vlm}} N_{\\text{vlm}} + K \\cdot 2 P_{\\text{exp}} N_{\\text{act}} \\approx 3.07\\text{ TFLOPs} + 0.30\\text{ TFLOPs} = 3.37\\text{ TFLOPs}",
          ],
          code: {
            language: "python",
            content: "# Run the large model once, then integrate the flow\nkv_cache = vlm_backbone.forward_prefix(images, lang_tokens)  # run ONCE per chunk\na_tau = torch.randn(B, H, D, device=device)                   # tau = 0 Gaussian noise\ndt = 1.0 / K\nfor step in range(K):\n    tau = torch.full((B,), step * dt, device=device)\n    v = action_expert.step(a_tau, proprio, tau, past_key_values=kv_cache)\n    a_tau = a_tau + dt * v",
          },
        },
      ],
    },
    {
      heading: "5. Steering at run time, without new training",
      paragraphs: [
        "Sooner or later a robot meets a restriction it was not trained for: a wine glass stands in its usual path, or a joint may only use half its torque. Collecting new demonstrations takes hours. A flow policy offers a shortcut, because it builds its actions step by step. At each step we can add a small push **while the robot runs** [13](#ref-13), [14](#ref-14). We write the restriction as a cost $\\mathcal{C}_{\\text{phys}}$ that can be differentiated and subtract its gradient from the learned velocity:",
      ],
      equations: [
        "\\tilde{v}_\\theta(a_\\tau, \\tau, o_t) = v_\\theta(a_\\tau, \\tau, o_t) - \\lambda \\, \\nabla_{a_\\tau} \\mathcal{C}_{\\text{phys}}\\!\\left(\\hat{a}_1(a_\\tau)\\right)",
      ],
    },
    {
      paragraphs: [
        "$\\tilde{v}_\\theta$ is the steered velocity, $\\lambda \\ge 0$ the strength of the steering, and $\\mathcal{C}_{\\text{phys}}$ any smooth penalty, for example for coming close to an obstacle, leaving the workspace or moving too fast. The penalty is best computed not on the noisy sample but on the action it is heading for, $\\hat{a}_1(a_\\tau) = a_\\tau + (1 - \\tau)v_\\theta$. Late in the flow, $a_\\tau$ itself works as well.",
        "One step by hand: a point of the path, $p = (0.30, 0.25)\\text{ m}$, is only $d = 0.05\\text{ m}$ from an obstacle at $p_{\\text{obs}} = (0.30, 0.20)\\text{ m}$, while we want to keep $R_{\\text{safe}} = 0.10\\text{ m}$. The cost is $\\mathcal{C}_{\\text{phys}}(p) = \\frac{1}{2}\\max(0, R_{\\text{safe}} - d)^2 = \\frac{1}{2}(0.05)^2 = 0.00125$. Its gradient points towards the obstacle: $\\nabla_p \\mathcal{C} = -(R_{\\text{safe}} - d)\\frac{p - p_{\\text{obs}}}{d} = -0.05(0, +1) = (0, -0.05)$.",
"Subtracting $\\lambda \\nabla_p \\mathcal{C}$ with $\\lambda = 4.0$ adds $-4.0(0, -0.05) = (0, +0.20)\\text{ m/s}$ to the velocity. The path bends upward, away from the glass.",
        "Steering has a limit: **it works against what the policy has learned.** If $\\lambda$ is too small, the robot touches the obstacle. If it is too large, the path leaves the kind of movement seen in the demonstrations, makes zigzags the arm cannot follow, or misses the object. It works best as a gentle correction of a path that is already good. It can also be combined with classifier-free guidance [15](#ref-15), which makes the policy follow its instruction more closely.",
      ],
      diagram: {
        id: "fm-4-5",
        caption:
          "Drag the two obstacles and change the steering strength $\\lambda$. The dashed line is the path without steering. Watch how a strong push keeps a safe distance but bends the path sharply.",
      },
      quiz: {
        question:
          "Why is it better, at $\\tau = 0.1$, to compute the obstacle cost $\\mathcal{C}_{\\text{phys}}$ on the predicted end point $\\hat{a}_1 = a_\\tau + (1-\\tau)v_\\theta$ than on the noisy sample $a_\\tau$ itself?",
        answer:
          "At $\\tau = 0.1$, $a_\\tau$ is still $90\\%$ random noise and far from the final path. Its position says almost nothing about whether the *final* path will touch the obstacle. The predicted end point $\\hat{a}_1$ shows where the path is heading, so the gradient is useful from the first step on.",
      },
      expandables: [
        {
          kind: "reading",
          title: "Going further: steering in other systems",
          subtitle: "From Diffuser and classifier-free guidance to flying robots",
          papers: [
            {
              authors: "Janner et al.",
              year: "2022",
              title: "Planning with Diffusion for Flexible Behavior Synthesis (Diffuser)",
              venue: "ICML 2022",
              url: "https://arxiv.org/abs/2205.09991",
              takeaway: "Adds the gradient of a reward or a collision cost while removing noise, and so reaches goals it was not trained for.",
            },
            {
              authors: "Ho & Salimans",
              year: "2022",
              title: "Classifier-Free Diffusion Guidance",
              venue: "NeurIPS Workshop",
              url: "https://arxiv.org/abs/2207.12598",
              takeaway: "Trains with and without the condition and extrapolates between both, $v_{\\text{uncond}} + w(v_{\\text{cond}} - v_{\\text{uncond}})$, so that no separate classifier is needed.",
            },
            {
              authors: "Tucker et al.",
              year: "2026",
              title: "π, But Make It Fly: Physics-Guided Transfer of VLA Models to Aerial Manipulation (AirVLA)",
              venue: "arXiv:2603.25038",
              url: "https://arxiv.org/abs/2603.25038",
              takeaway: "Adds gradients for the payload and for flying through a gate to the flow of π₀, which brings a policy trained at the table to a flying robot.",
            },
          ],
        },
      ],
    },
    {
      heading: "6. Joining two plans without a pause",
      paragraphs: [
        "One gap remains between a fast computer and a smooth arm: **computing takes time**. Even with stored keys and values, one chunk may take $\\delta_{\\text{inf}} = 100\\text{ ms}$, while a controller at $50\\text{ Hz}$ needs a new target every $\\Delta t = 20\\text{ ms}$. So while chunk 2 is being computed, the robot *has to* carry out $d = \\lceil \\delta_{\\text{inf}} / \\Delta t \\rceil = 5$ steps of something.",
        "Two simple answers do not work well. **Stop and wait**: the arm stands still for $100\\text{ ms}$ at the end of every chunk, and the motion stutters. **Switch abruptly**: the arm continues with chunk 1 during those $100\\text{ ms}$ and then changes to chunk 2 at once. If chunk 2 has reacted to a moved object, or has chosen a slightly different way, the speed jumps.",
        "**Real-time chunking (RTC)** [11](#ref-11) builds chunk 2 so that it fits chunk 1. The computer already knows which $d$ steps of chunk 1 the arm *will carry out* in the meantime. It holds these steps of chunk 2 close to the old plan and generates the rest to match, much as one fills in a missing part of a picture (*inpainting*):",
      ],
      equations: [
        "\\mathbf{g}_{\\text{RTC}}(a_\\tau) = \\mathbf{W} \\odot \\left(A_{\\text{prev}} - \\hat{a}_1(a_\\tau)\\right), \\qquad W_j = \\begin{cases} 1, & j < d \\\\ \\exp\\!\\left(-\\frac{j - d}{\\tau_s}\\right), & d \\le j < H - d \\\\ 0, & \\text{tail} \\end{cases}",
      ],
    },
    {
      paragraphs: [
        "$A_{\\text{prev}}$ is the rest of chunk 1 that is being carried out, aligned in time with chunk 2, and $\\hat{a}_1(a_\\tau)$ is the current estimate of chunk 2 during the flow. Their difference pulls chunk 2 towards chunk 1. The weights $W_j$ say how strongly: fully for the first $d$ steps, then less and less with the scale $\\tau_s$, and not at all at the end, so that the last steps can react freely to the newest image. $\\mathbf{g}_{\\text{RTC}}$ is this pull.",
        "With numbers, for an arm at $50\\text{ Hz}$ ($\\Delta t = 20\\text{ ms}$) and $\\delta_{\\text{inf}} = 100\\text{ ms}$: at $t = 6$ the newest image is sent to the computer. The arm continues with chunk 1 for the steps $t = 6, 7, 8, 9, 10$, that is, $d = 100 / 20 = 5$ steps. Meanwhile RTC computes chunk 2 so that its steps $0\\dots 4$ stay close to chunk 1, and its steps $5\\dots 8$ turn gradually towards the new target. At $t = 11$ chunk 2 takes over, **without a pause and with a much smaller jump** than an abrupt switch.",
"There is a limit here too. If computing takes more than half a chunk ($d > H/2$), most of the chunk is already fixed, and the robot reacts slowly to fast objects.",
      ],
      diagram: {
        id: "fm-4-6",
        caption:
          "The arm follows a figure of eight while the target moves. Change the computing time and compare three ways to go from one plan to the next: stop and wait, switch abruptly, and real-time chunking. The lower the largest jump of the velocity, the smoother the change. This model blends two given plans; it does not run a network.",
      },
      quiz: {
        question:
          "A robot at 50 Hz uses a flow policy with chunks of $H = 20$ steps ($400\\text{ ms}$). You move the computation from a desktop graphics card ($\\delta_{\\text{inf}} = 40\\text{ ms}$) to a small computer on the robot ($\\delta_{\\text{inf}} = 240\\text{ ms}$). How many steps $d$ must RTC hold close to the old plan, and why does the robot now avoid sudden obstacles badly?",
        answer:
          "At $50\\text{ Hz}$ ($20\\text{ ms}$ per step), $240\\text{ ms}$ mean $d = 240 / 20 = 12$ fixed steps, or $60\\%$ of the 20-step chunk. RTC must keep these 12 old steps and change over gradually in the next few. When an obstacle appears, at least $240\\text{ ms}$ pass before the arm can begin to leave its old path.",
      },
      expandables: [
        {
          kind: "math",
          title: "Going further: the pull towards the old plan",
          subtitle: "How the weights $W_h$ avoid a change of mind between two chunks",
          paragraphs: [
            "Let $\\mathbf{W} \\in [0, 1]^H$ be the weights and $A_{\\text{prev}}$ the rest of chunk 1. At each flow step, RTC [11](#ref-11) estimates the final chunk, $\\hat{a}_1(a_\\tau) = a_\\tau + (1 - \\tau) v_\\theta(a_\\tau, \\tau, o_t)$, and compares it with $A_{\\text{prev}}$. The weighted difference is sent back through the derivative $\\frac{\\partial \\hat{a}_1}{\\partial a_\\tau}$ and added to the velocity:",
            "With $W_j = 1$ for $j < d$, the steps carried out during the computation are pulled to the old plan with full strength. The decreasing weights $W_j = \\exp(-(j-d)/\\tau_s)$ after them spread the change over several steps. This is a pull, not a strict condition: the join becomes smooth, but it is not guaranteed to be exact. The network $v_\\theta$ does not have to be trained again.",
          ],
          equations: [
            "v_{\\text{RTC}}(a_\\tau, \\tau) = v_\\theta(a_\\tau, \\tau, o_t) + \\min\\!\\left(\\beta_{\\text{max}}, \\frac{1 - \\tau}{\\tau \\cdot r_\\tau^2}\\right) \\left(\\frac{\\partial \\hat{a}_1}{\\partial a_\\tau}\\right)^T \\left[\\mathbf{W} \\odot \\left(A_{\\text{prev}} - \\hat{a}_1(a_\\tau)\\right)\\right]",
          ],
        },
      ],
    },
    {
      heading: "Overview: the building blocks of this chapter",
      table: {
        rows: [
          ["Method", "How it works", "Calls of the network", "Main strength", "Main weakness"],
          ["**Diffusion Policy (DDPM/DDIM)**", "Curved path $\\sqrt{\\bar{\\alpha}_k}a^0 + \\sqrt{1-\\bar{\\alpha}_k}\\epsilon$", "10–100", "Chooses one solution instead of averaging [1](#ref-1), [8](#ref-8)", "Misses the target with few steps $K$"],
          ["**Flow matching (CFM)**", "Straight line $a_\\tau = (1-\\tau)a_0 + \\tau a_1$", "4–10", "Small error per step [4](#ref-4), [5](#ref-5)", "Even sampling of $\\tau$ practises the noisy start too little"],
          ["**Beta schedule of π₀**", "$\\tau = 0.999\\,(1 - \\text{Beta}(1.5, 1.0))$", "4–10", "Spends $47.6\\%$ of training on $\\tau < 0.35$ [9](#ref-9)", "Too strong a weighting hurts precision near $\\tau \\to 1$"],
          ["**MoT with stored keys and values**", "Images and words do not look at the actions", "1 of the large model + $K$ of the action module", "About 8 times faster per chunk in our example", "Fails if images or words look at $A_\\tau$"],
          ["**Steering at run time**", "$v_\\theta - \\lambda \\nabla \\mathcal{C}_{\\text{phys}}(\\hat{a}_1)$", "Same $K$", "Respects new obstacles and limits without training [13](#ref-13), [14](#ref-14)", "A large $\\lambda$ leaves the learned kind of movement"],
          ["**Real-time chunking (RTC)**", "Fixes $d$ steps, then changes over gradually", "Same $K$, while the arm moves", "No pause and a smooth change of plan [11](#ref-11)", "A large $\\delta_{\\text{inf}}$ keeps old plans too long"],
        ],
      },
    },
    {
      heading: "What to remember",
      paragraphs: [
        "You now know how a modern policy produces continuous actions. Diffusion [1](#ref-1), [8](#ref-8) avoids the average because the network sees a noisy sample that already leans to one solution. Flow matching [4](#ref-4), [5](#ref-5) replaces curved paths by straight ones that need only 4 to 10 steps. $\\pi_0$ [9](#ref-9) practises the early, noisy part most, and runs its 3B vision-language model only once per chunk.",
"A cost added at run time steers the robot around new obstacles without training [13](#ref-13), [14](#ref-14), and real-time chunking [11](#ref-11) joins the chunks into continuous motion at 50 Hz.",
        "So far we have looked at the perceiving part and the acting part separately. **Chapter 5** puts them together: how do complete vision-language-action models connect perception, web data and fast control? We follow their development from RT-2 and OpenVLA to $\\pi_0$, to knowledge insulation and to humanoid robots with a slow and a fast system. Chapter 6 then turns to reasoning, and Chapter 7 to world models.",
      ],
    },
  ],
};
