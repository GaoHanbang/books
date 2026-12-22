import type { Chapter } from "@/lib/types";

// Foundation Models for Robots, Chapter 8.
// Covers internet video priors, 3D Causal VAEs, spacetime DiTs, Diffusion Forcing,
// action conditioning (adaLN, 3D tracks, Plucker rays), UniPi vs Genie/LAPA/Moto,
// DreamGen neural data engine, and FVD vs physical conservation.

export const fmChapter8: Chapter = {
  slug: "chapter-8-video-world-models",
  number: "8",
  title: "Learning from video: imagining what will be seen",
  published: "Nov 26, 2026",
  updated: "Dec 22, 2026",
  summary:
    "How large video generators can become simulators for robots: compressing video, steering it with actions, reading actions back from images, producing training data, and checking whether the physics is right.",
  futureRef:
    "Three ideas of this chapter will last: a model for robots must never look into the future, actions can be discovered in videos without labels, and a sharp image is no proof of correct physics. Think of Fig 8.1 when the number of video tokens grows too large, of Fig 8.4 when action labels are missing, and of Fig 8.6 when a demonstration looks impressive.",
  introLiterature: {
    summary:
      "Six papers lead through this chapter: planning with generated video, actions discovered without labels, streaming generation, robot policies trained on human video, open video models for robots, and a pipeline that produces robot data.",
    papers: [
      {
        id: 1,
        authors: "Du, Y., Yang, S., Dai, B., Dai, H., Nachum, O., Tenenbaum, J., Schuurmans, D., & Abbeel, P.",
        year: "2023",
        title: "Learning Universal Policies via Text-Guided Video Generation (UniPi)",
        venue: "NeurIPS 2023 (arXiv:2302.00111)",
        url: "https://arxiv.org/abs/2302.00111",
        note: "Plans by generating a video of the task and then reads the robot actions from it with an inverse dynamics model.",
      },
      {
        id: 3,
        authors: "Bruce, J., Dennis, M., Edwards, A., Parker-Holder, J., Shi, Y., et al.",
        year: "2024",
        title: "Genie: Generative Interactive Environments",
        venue: "ICML 2024 (arXiv:2402.15391)",
        url: "https://arxiv.org/abs/2402.15391",
        note: "Discovers a small set of actions from videos without any labels, by forcing the change between two images through a narrow code.",
      },
      {
        id: 4,
        authors: "Chen, B., Monsó, D. M., Du, Y., Simchowitz, M., Tedrake, R., & Sitzmann, V.",
        year: "2024",
        title: "Diffusion Forcing: Next-token Prediction Meets Full-Sequence Diffusion",
        venue: "NeurIPS 2024 (arXiv:2407.01392)",
        url: "https://arxiv.org/abs/2407.01392",
        note: "Gives each image of a video its own noise level $\\tau_t$, so that known past images and unknown future images can be processed together.",
      },
      {
        id: 5,
        authors: "Ye, S., Jang, J., Jeon, B., Joo, S., Yang, J., Peng, B., Mandlekar, A., Tan, R., Chao, Y.-W., Lin, B. Y., et al.",
        year: "2024",
        title: "Latent Action Pretraining from Videos (LAPA)",
        venue: "ICLR 2025 (arXiv:2410.11758)",
        url: "https://arxiv.org/abs/2410.11758",
        note: "Pretrains robot policies on videos of people with discovered action codes; a few robot demonstrations then give the codes their meaning.",
      },
      {
        id: 7,
        authors: "NVIDIA Cosmos Team",
        year: "2025",
        title: "Cosmos World Foundation Model Platform for Physical AI",
        venue: "arXiv:2501.03575",
        url: "https://arxiv.org/abs/2501.03575",
        note: "Provides open video models and causal video compression for robots and autonomous vehicles.",
      },
      {
        id: 8,
        authors: "Jang, J., Ye, S., Lin, Z., Xiang, J., Bjorck, J., Fang, Y., Hu, P., Huang, K., Kundalia, R., Lin, Y.-C., et al.",
        year: "2025",
        title: "DreamGen: Unlocking Generalization in Robot Learning through Video World Models",
        venue: "arXiv:2505.12705",
        url: "https://arxiv.org/abs/2505.12705",
        note: "Produces robot training data in four steps: vary real scenes, generate videos, recover actions and let a critic remove the bad ones.",
      },
    ],
  },
  sections: [
    {
      paragraphs: [
        "*Somebody who has never cooked can still learn a lot from cooking videos: how dough stretches, how water boils over, how a hand holds a knife. The videos do not say which muscles to move, but they show how the world behaves. Billions of such videos exist. In this chapter robots learn from them.*",
      ],
    },
    {
      heading: "What this chapter covers",
      paragraphs: [
        "The world models of Chapter 7, such as DreamerV3, TD-MPC2 and V-JEPA 2, are small and fast. But they know only what was in their data. A model trained on 1,000 grasps of rigid blocks cannot predict what happens when a robot pours oil into a pan or unfolds a towel.",
        "Robot data is scarce: every hour of demonstrations needs an hour of a person and a robot, and one cannot download 100 million robot recordings from the web. **Video without labels**, on the other hand, exists in enormous amounts and shows all kinds of materials, lights and tools.",
"There is also a danger. A video generator learns what looks *plausible*, not what is physically correct. It may draw beautiful drops of water and at the same time let a mug pass through the table.",
        "You should know the world models of Chapter 7, diffusion and flow matching from Chapter 4, and vision-language-action models from Chapter 5. In this chapter the world model itself is a large video generator.",
        "There are six steps:",
      ],
      list: [
        "What videos can teach about physics [2](#ref-2), [7](#ref-7).",
        "How to compress video without looking into the future, and how to generate long videos with **Diffusion Forcing** [4](#ref-4) and diffusion transformers [9](#ref-9).",
        "How to **steer** a generator with robot actions [12](#ref-12), [13](#ref-13).",
        "How to read **actions** back from video, with **UniPi** [1](#ref-1) or with discovered action codes (**Genie, LAPA, Moto**) [3](#ref-3), [5](#ref-5), [6](#ref-6).",
        "How **DreamGen** [8](#ref-8) produces training data.",
        "Why a **good-looking video** can still be useless for a robot [15](#ref-15).",
      ],
    },
    {
      heading: "1. What videos teach about physics",
      paragraphs: [
        "Long before you held a wrench, you had seen milk run across a table, doors swing on their hinges and cloth fall into folds. Physics simulators such as MuJoCo are very good at joints and rigid bodies. Tearing cloth, thick liquids, tangled cables and bending cardboard are much harder to describe by hand, and slow to compute.",
        "Large video generators such as **UniSim** [2](#ref-2), **Wan** [14](#ref-14) and **NVIDIA Cosmos** [7](#ref-7) learn from tens of millions of clips from kitchens, workshops and streets. No law of physics is written into their training. But to predict the next images well, they have to learn regularities: hidden objects still exist, moving objects push others, liquids splash, and fingers close around handles [16](#ref-16). This is often called **intuitive physics**.",
        "The two families of world models compare as follows:",
      ],
    },
    {
      table: {
        rows: [
          [
            "Property",
            "Compact models (Chapter 7)",
            "Video models (Chapter 8)",
          ],
          [
            "**What is predicted**",
            "A small vector $z_t$ (hundreds of numbers)",
            "Compressed video, turned back into images",
          ],
          [
            "**Learns from**",
            "Recordings of one robot or task",
            "Internet video, then robot data",
          ],
          [
            "**Cloth, liquids, new objects**",
            "Weak outside its training data",
            "Good intuition for cloth, liquids, doors and hands",
          ],
          [
            "**Speed**",
            "Microseconds per step",
            "Seconds per clip",
          ],
          [
            "**Typical error**",
            "False rewards where data is missing",
            "Wrong contacts hidden behind sharp images",
          ],
        ],
      },
    },
    {
      paragraphs: [
        "How unequal are the amounts of data? Even large robot collections such as Open X-Embodiment contain about $10^5\\text{ to }10^6$ recordings, a few thousand hours. Video collections contain $10^7\\text{ to }10^8$ clips, a hundred to a thousand times as many. We want to use this treasure for robots, within reasonable computing time and without wrong physics.",
      ],
    },
    {
      expandables: [
        {
          kind: "reading",
          title: "Going further: large video world models",
          subtitle: "UniSim, Cosmos, Wan and Genie Envisioner",
          papers: [
            {
              authors: "Yang, M., Du, Y., Ghasemipour, K., Tompson, J., Kaelbling, L., Schuurmans, D., & Abbeel, P.",
              year: "2024",
              title: "Learning Interactive Real-World Simulators (UniSim)",
              venue: "ICLR 2024",
              url: "https://arxiv.org/abs/2310.06114",
              takeaway:
                "Joins data from robots, people and navigation in one video simulator that follows actions and text.",
            },
            {
              authors: "NVIDIA Cosmos Team",
              year: "2025",
              title: "Cosmos World Foundation Model Platform for Physical AI",
              venue: "arXiv:2501.03575",
              url: "https://arxiv.org/abs/2501.03575",
              takeaway:
                "Provides open models with 4–14 billion parameters and causal video compression for robots and vehicles.",
            },
            {
              authors: "Wan Team (Alibaba)",
              year: "2025",
              title: "Wan: Open and Advanced Large-Scale Video Generative Models",
              venue: "arXiv:2503.20314",
              url: "https://arxiv.org/abs/2503.20314",
              takeaway:
                "Provides open video models with 1.3–14 billion parameters and a causal compression that keeps movements sharp.",
            },
            {
              authors: "Liao, Y., Zhou, P., Huang, S., Yang, D., et al.",
              year: "2025",
              title: "Genie Envisioner: A Unified World Foundation Platform for Robotic Manipulation",
              venue: "arXiv:2508.05635",
              url: "https://arxiv.org/abs/2508.05635",
              takeaway:
                "Joins a video generator to a flow-matching module for actions and uses the video model as a simulator for testing.",
            },
          ],
        },
      ],
    },
    {
      heading: "2. Compressing video and generating it step by step",
      paragraphs: [
        "Raw video is far too large for a transformer. A short clip of $33$ images with $256 \\times 256$ pixels has $33 \\times 256 \\times 256 \\times 3 = 6{,}488{,}064$ numbers. We can compress each image by itself, $8 \\times 8$ pixels to one, and group $2 \\times 2$ of the results into a token [9](#ref-9). This leaves $33 \\times (16 \\times 16) = 8{,}448$ tokens, and attention has to compare $8{,}448^2 \\approx 71.4\\text{ million}$ pairs per layer.",
        "Robots add two further difficulties. **First, no view of the future.** Ordinary video compression mixes neighbouring images in time, so that the code $\\tilde{z}_0$ of image $0$ also depends on images $1, 2, 3$. On a robot, image $0$ is the *present*, and the next images do not exist yet.",
"**Second, the noise.** Ordinary video diffusion gives all images of a clip the same noise level $\\tau$. Then it is difficult to continue from known past images. The other extreme, predicting one image after another, lets errors grow.",
        "The first difficulty is solved by a **causal video autoencoder**, as in Cosmos [7](#ref-7) and Wan [14](#ref-14). It keeps image $0$ by itself and joins each later group of $4$ images and $8 \\times 8$ pixels, using only present and past images. The second is solved by **Diffusion Forcing** [4](#ref-4), which gives each image its own noise level:",
      ],
    },
    {
      equations: [
        String.raw`(1 + T) \times H \times W \times 3 \;\xrightarrow{\;\text{3D Causal VAE}\;}\; \left(1 + \frac{T}{4}\right) \times \frac{H}{8} \times \frac{W}{8} \times d_z`,
        String.raw`\mathcal{L}_{\text{DF}}(\theta) = \mathbb{E}_{x_0,\, \boldsymbol{\tau},\, \boldsymbol{\epsilon}} \left[ \sum_{t=1}^{T} \left\| \epsilon_\theta\!\left(x_{1:T}(\boldsymbol{\tau}),\, \boldsymbol{\tau}\right)_t - \epsilon_t \right\|_2^2 \right], \qquad x_t(\tau_t) = \sqrt{\bar{\alpha}_{\tau_t}}\, x_{t,0} + \sqrt{1 - \bar{\alpha}_{\tau_t}}\, \epsilon_t`,
      ],
    },
    {
      paragraphs: [
        "The first formula shows the sizes before and after compression. $T$ is the number of images after image $0$, $(H, W)$ their size, and $d_z$ the number of values per position (typically $16$). After image $0$, $4 \\times 8 \\times 8 = 256$ positions become one.",
"The second formula is the training loss of Diffusion Forcing: the network $\\epsilon_\\theta$ predicts the noise in every image. $\\boldsymbol{\\tau} = (\\tau_1, \\dots, \\tau_T)$ contains a *separate* noise level for each image, and $\\bar{\\alpha}_{\\tau_t}$ says how much of the original image remains at this level.",
        "**Back to our clip.** With $1 + T = 33$ we have $T = 32$. The $33$ images become $1 + 32/4 = 9$ time steps, and each image shrinks from $256 \\times 256$ to $32 \\times 32$. Grouping $2 \\times 2$ positions into one token gives $9 \\times (16 \\times 16) = 2{,}304$ tokens. Attention now compares only $2{,}304^2 \\approx 5.3\\text{ million}$ pairs instead of $71.4\\text{ million}$, **13.4 times fewer**, and image $0$ is still independent of the future.",
        "Diffusion Forcing is useful when the video is generated. Known past images have no noise ($\\tau_t = 0$). The next ones are half finished ($\\tau_{t+1} = 0.25, \\tau_{t+2} = 0.55$), and distant ones are still pure noise ($\\tau_{t+3} = 1.0$). As in fog, the near is clearer than the far. When an image is finished, the window moves on. In this way a video can continue for as long as needed and stay stable.",
      ],
    },
    {
      diagram: {
        id: "fm-8-1",
        caption:
          "Click a token to see which video images it is made from. With \"Past and future\" the first token depends on later images, which a robot does not have. Change the number and size of the images to see how the work grows. The drawing shows only the first 13 images; the numbers on the right count all of them.",
      },
    },
    {
      diagram: {
        id: "fm-8-2",
        caption:
          "Each row is a round of removing noise, each column an image. Compare three methods: less noise in the near future, the same noise everywhere, and one image at a time. The curve on the right shows how the error develops.",
      },
    },
    {
      expandables: [
        {
          kind: "math",
          title: "Going further: how the future is kept out",
          subtitle: "Padding in time, the cost of attention and the noise window",
          paragraphs: [
            "A convolution in time looks at $k_t$ neighbouring images. To keep it causal, extra images are added only on the side of the **past**: $k_t - 1$ copies of image $0$ are placed before it, and none after the end. The code $z_0$ then depends only on $o_0$ (first formula). The second formula counts the tokens.",
            "Four times fewer steps in time give four times fewer tokens $N_{\\text{tok}}$ and, in the limit $T \\gg 1$, $16$ times fewer pairs $N_{\\text{tok}}^2$ ($13.4$ times at $T=32$).",
"Diffusion Forcing draws the noise levels independently, $\\tau_t \\sim \\mathcal{U}[0,1]$, so the network sees *every* mixture of clear and noisy images during training. At run time one can therefore use a moving window, $\\tau_{t} = \\operatorname{clip}((t - t_{\\text{cur}})/W_{\\text{win}},\\, 0,\\, 1)$, and generate videos of any length with a constant delay.",
          ],
          equations: [
            String.raw`z_0 = \operatorname{Conv3D}\!\big([\underbrace{o_0, \dots, o_0}_{k_t - 1},\; o_0]\big), \qquad N_{\text{tok}} = \left(1 + \frac{T}{4}\right) \cdot \frac{H}{16} \cdot \frac{W}{16}`,
            String.raw`\operatorname{FLOPs}_{\text{attn}} \approx 4 L\, N_{\text{tok}}^2\, d_{\text{model}}, \qquad \text{KV/Act VRAM} \propto L\, B\, N_{\text{tok}}\, d_{\text{model}}`,
          ],
        },
      ],
      quiz: {
        question:
          "Why does a model such as Cosmos compress image $0$ by itself ($1+T \\to 1+T/4$) instead of joining images $0\\dots 3$ into one code?",
        answer:
          "If images $0\\dots 3$ were joined, the code of the present image $o_0$ could only be computed when $o_1, o_2, o_3$ are known, and on a robot they have not happened yet. With image $0$ on its own ($1 \\to 1$), the first code depends only on the live camera image. Each later group of $4$ images looks only at the past.",
      },
    },
    {
      heading: "3. Steering a video with robot actions",
      paragraphs: [
        "Our generator now produces plausible videos, but it does not know what the robot is doing. How can we tell a pretrained model precisely how the robot moves without destroying what it has learned?",
        "Three ways are common, from a short list of numbers to information for every pixel:",
      ],
    },
    {
      list: [
        "**Scaling the layers (adaLN).** The action $a_t \\in \\mathbb{R}^{d_a}$ is turned into numbers $(\\gamma_\\theta(a_t),\\, \\beta_\\theta(a_t))$ that scale and shift the features in every layer [9](#ref-9): $\\operatorname{adaLN}(h, a_t) = \\gamma_\\theta(a_t) \\odot \\operatorname{LN}(h) + \\beta_\\theta(a_t)$. This is simple, but it does not say *where* in the image something moves.",
        "**Drawing the path of the gripper (IRASim, Track2Act).** The planned path in space, $\\mathbf{p}_{\\text{cam}}(t) = (X_t, Y_t, Z_t)$, is projected into the image with the known camera data $K$. The resulting points $(u_t, v_t)$ are given to the model as an additional image [12](#ref-12), [13](#ref-13). Now it is clear for every pixel where the gripper will go.",
        "**Describing the view of every pixel (Plücker rays).** When the camera itself moves, each pixel receives six numbers that describe its line of sight in space: $\\mathbf{r}_{u,v} = (\\mathbf{d}_{u,v},\\; \\mathbf{o}_{\\text{cam}} \\times \\mathbf{d}_{u,v}) \\in \\mathbb{R}^6$. Here $\\mathbf{d}$ is the direction and $\\mathbf{o}_{\\text{cam}}$ the position of the camera. The model can then relate several views of the same scene.",
      ],
    },
    {
      equations: [
        String.raw`\begin{bmatrix} u_t \\ v_t \\ 1 \end{bmatrix} \sim K \begin{bmatrix} X_t \\ Y_t \\ Z_t \end{bmatrix}, \qquad \mathbf{r}_{u,v} = \big(\mathbf{d}_{u,v},\;\; \mathbf{o}_{\text{cam}} \times \mathbf{d}_{u,v}\big) \in \mathbb{R}^6`,
      ],
    },
    {
      paragraphs: [
        "The first formula is the projection of a pinhole camera, the second the Plücker ray. **Both with numbers.** A camera has the focal length $f_x = f_y = 500\\text{ px}$ and the centre $(c_x, c_y) = (128, 128)$. The gripper is planned to be at $\\mathbf{p}_{\\text{cam}} = (0.12,\\; -0.06,\\; 0.60)\\text{ m}$. In the image this is $u = 500(0.12 / 0.60) + 128 = 228\\text{ px}$ and $v = 500(-0.06 / 0.60) + 128 = 78\\text{ px}$.",
"For the ray, let the camera be at $\\mathbf{o}_{\\text{cam}} = (0,\\; 0,\\; 0.80)\\text{ m}$ and look along $\\mathbf{d} = (0.60,\\; 0,\\; -0.80)$, a direction of length $\\|\\mathbf{d}\\| = 1$. The second half of the ray is $\\mathbf{m} = \\mathbf{o}_{\\text{cam}} \\times \\mathbf{d} = (0,\\; 0.48,\\; 0)$. It is always perpendicular to the direction: $\\mathbf{m} \\cdot \\mathbf{d} = 0$.",
      ],
    },
    {
      expandables: [
        {
          kind: "math",
          title: "Going further: why Plücker rays are practical",
          subtitle: "The same ray for every point on the line of sight",
          paragraphs: [
            "Why give each pixel a ray $\\mathbf{r}_{u,v} = (\\mathbf{d}_{u,v},\\; \\mathbf{o} \\times \\mathbf{d}_{u,v})$ instead of giving the model the position and rotation $(x, y, z, \\text{quat})$ of the camera once? First, the six numbers describe the line itself. If the camera moves along its line of sight, $\\mathbf{o}' = \\mathbf{o} + \\alpha \\mathbf{d}$, they stay the same, because $\\alpha\\mathbf{d} \\times \\mathbf{d} = \\mathbf{0}$.",
            "Second, every token $(u, v)$ knows its own line in space. By comparing the rays of two cameras, attention can find out which pixels may show the same point, without having to learn the data of each camera by heart.",
          ],
          equations: [
            String.raw`\mathbf{m}' = (\mathbf{o} + \alpha \mathbf{d}) \times \mathbf{d} = \mathbf{o} \times \mathbf{d} + \alpha (\mathbf{d} \times \mathbf{d}) = \mathbf{m}, \qquad \mathbf{m} \cdot \mathbf{d} = 0`,
          ],
          code: {
            language: "python",
            content: `def plucker_rays(R_cw, o_c, K_inv, H_lat, W_lat):
    # u, v grid in pixel space mapped to unit camera-frame directions
    d_cam = (K_inv @ uv_grid_homog).norm_dim(-1)   # [H_lat, W_lat, 3]
    d_w = torch.einsum("ij,...j->...i", R_cw, d_cam)
    m_w = torch.cross(o_c.expand_as(d_w), d_w, dim=-1)
    return torch.cat([d_w, m_w], dim=-1)            # [H_lat, W_lat, 6]`,
          },
        },
      ],
      quiz: {
        question:
          "Why does a projected path of the gripper $(u_t, v_t)$, as in IRASim or Track2Act, often work better for new camera positions than the raw angles of 7 joints given through adaLN?",
        answer:
          "Joint angles have no direct relation to pixels. The model would have to learn the geometry of the arm and the position of the camera just to know which pixels will move. If the gripper is projected into the image with the known camera data, the information is already **in the right place in the image**. The model sees at once where contact will happen, for other camera positions as well.",
      },
    },
    {
      heading: "4. From video back to actions: UniPi, Genie, LAPA and Moto",
      paragraphs: [
        "You ask a video generator for \"pick up the blue bowl\" and receive $16$ beautiful images $\\hat{o}_{1:16}$ in which the arm lifts the bowl. But images cannot drive motors. You still need the commands $\\hat{a}_t$. There are two ways to obtain them.",
        "**First way: UniPi [1](#ref-1), a video as a plan.** A model generates a video of the task from the first image and the instruction $\\ell$, $\\hat{o}_{1:T} \\sim p_\\theta(o_{1:T} \\mid o_0, \\ell)$. A second model, the **inverse dynamics model (IDM)**, has learned from robot recordings which action lies between two images. It looks at each pair $(\\hat{o}_t, \\hat{o}_{t+1})$ of the generated video and gives the action:",
      ],
    },
    {
      equations: [
        String.raw`\hat{o}_{1:T} \sim p_\theta(o_{1:T} \mid o_0,\; \ell), \qquad \hat{a}_t = \arg\max_a\, p_\psi(a_t \mid \hat{o}_t,\; \hat{o}_{t+1})`,
      ],
    },
    {
      paragraphs: [
        "Suppose someone pushes the bowl aside at $t = 4$. If the robot carries out all actions from the video made at $t = 0$ (*open loop*), it grasps empty air. If it generates a new video from the present image $o_t$ along the way (*closed loop*), it reaches the bowl.",
        "**Second way: discovering actions without labels.** The inverse dynamics model needs recordings with known actions, and cooking videos on the internet have none. **Genie** [3](#ref-3), **LAPA** [5](#ref-5) and **Moto** [6](#ref-6) use a property of video: between the images $o_t$ and $o_{t+1}$ something small has changed.",
"An encoder $E_{\\text{act}}(o_t, o_{t+1})$ must describe this change by one entry $u_t \\in \\{1, \\dots, K\\}$ of a small list $\\{\\mathbf{e}_1, \\dots, \\mathbf{e}_K\\}$ (*vector quantisation*, VQ [10](#ref-10)). A decoder $D_\\phi(o_t, \\mathbf{e}_{u_t})$ must then draw $o_{t+1}$ from $o_t$ and this one entry:",
      ],
    },
    {
      equations: [
        String.raw`u_t = \arg\min_{k \in \{1,\dots,K\}} \left\| E_{\text{act}}(o_t,\; o_{t+1}) - \mathbf{e}_k \right\|_2, \qquad \hat{o}_{t+1} = D_\phi(o_t,\; \mathbf{e}_{u_t})`,
      ],
    },
    {
      paragraphs: [
        "The code $u_t$ carries only $\\log_2 K$ bits, that is $3$ bits for $K = 8$. This is far too little to describe a whole image. The model has to find a few typical changes, such as \"to the right\", \"up\" or \"close\". What each code means for a particular robot is learned afterwards from a small number $N_{\\text{cal}}$ of labelled examples, with a simple map $W: \\mathbf{e}_{u_t} \\mapsto \\Delta a_t$.",
        "**What this saves.** Suppose the codes are learned from $10{,}000{,}000$ transitions in videos of people and robots without any labels, with $K = 8$ codes ($3$ bits per step). Then $N_{\\text{cal}} = 16\\text{ to }40$ labelled robot examples suffice to compute $W = (E^\\top E + \\lambda I)^{-1} E^\\top A$ by least squares. The predicted movements are then correct to within a few centimetres.",
      ],
    },
    {
      diagram: {
        id: "fm-8-3",
        caption:
          "At step 4 the block is pushed aside. If the robot keeps its first plan, it grasps empty air. If it makes a new plan from the present image, it finds the block. Switch between the two and step through the task.",
      },
    },
    {
      diagram: {
        id: "fm-8-4",
        caption:
          "Click a code to move the puck in the imagined scene. Then change the number of labelled examples and see how quickly the meaning of the codes for the real robot becomes clear.",
      },
    },
    {
      expandables: [
        {
          kind: "reading",
          title: "Going further: finding actions in videos",
          subtitle: "VPT, Genie, LAPA, Moto and Track2Act",
          papers: [
            {
              authors: "Baker, B., Akkaya, I., Zhokhov, P., Huizinga, J., Tang, J., Ecoffet, A., Houghton, B., Sampedro, R., & Clune, J.",
              year: "2022",
              title: "Video PreTraining (VPT): Learning to Act by Watching Unlabeled Online Videos",
              venue: "NeurIPS 2022",
              url: "https://arxiv.org/abs/2206.11795",
              takeaway:
                "Learns from a small labelled part of Minecraft videos to recognise actions, and then labels 70,000 hours of internet video.",
            },
            {
              authors: "Bruce, J. et al.",
              year: "2024",
              title: "Genie: Generative Interactive Environments",
              venue: "ICML 2024",
              url: "https://arxiv.org/abs/2402.15391",
              takeaway:
                "Learned from 30,000 hours of video games, without any labelled actions, and found 8 action codes by itself.",
            },
            {
              authors: "Ye, S. et al.",
              year: "2024",
              title: "Latent Action Pretraining from Videos (LAPA)",
              venue: "ICLR 2025",
              url: "https://arxiv.org/abs/2410.11758",
              takeaway:
                "Brings discovered action codes to robot arms and does better than OpenVLA by learning from videos of people.",
            },
            {
              authors: "Chen, Y., Ge, Y., Li, Y., Ge, Y., Ding, M., Shan, Y., & Liu, X.",
              year: "2024",
              title: "Moto: Latent Motion Token as the Bridging Language for Learning Robot Manipulation from Videos",
              venue: "arXiv:2412.04445",
              url: "https://arxiv.org/abs/2412.04445",
              takeaway:
                "Learns motion tokens from videos without labels, trains a language-like model on them and then adapts it to robot commands.",
            },
            {
              authors: "Bharadhwaj, H., Mottaghi, R., Gupta, A., & Tulsiani, S.",
              year: "2024",
              title: "Track2Act: Predicting Point Tracks from Internet Videos Enables Generalizable Robot Manipulation",
              venue: "ECCV 2024",
              url: "https://arxiv.org/abs/2405.01527",
              takeaway:
                "Learns from videos of people how points move in the image and uses these paths, with small corrections, to guide a robot.",
            },
          ],
        },
      ],
      quiz: {
        question:
          "Why must the code $u_t$ in Genie and LAPA be so small ($K = 8$ or $16$) and not a vector with $1024$ free numbers?",
        answer:
          "With $1024$ numbers, $E_{\\text{act}}(o_t, o_{t+1})$ could simply pack the whole next image into $u_t$, and $D_\\phi(o_t, \\mathbf{e}_{u_t})$ could unpack it. The model would copy images and learn nothing about movement. A code with a few bits has room only for the *change* between $o_t$ and $o_{t+1}$, and such changes correspond well to actions.",
      },
    },
    {
      heading: "5. DreamGen: producing training data by imagination",
      paragraphs: [
        "We can steer video models, and we can read actions from their images. Together these two abilities can produce training data for robots. This is the idea of **DreamGen** [8](#ref-8).",
        "Instead of asking people to wipe counters 500 times in 20 kitchens, DreamGen works in four steps:",
      ],
    },
    {
      list: [
        "**Step 1, vary the scenes.** Real first images $o_0$ are edited: another table top, additional objects, different light. Each real recording gives $M$ variants.",
        "**Step 2, imagine.** A video generator such as Cosmos [7](#ref-7), adapted to the robot, produces a video $\\hat{o}_{1:T}$ for each variant, also for new tasks.",
        "**Step 3, recover the actions.** An inverse dynamics model or a model with action codes looks at each pair $(\\hat{o}_t, \\hat{o}_{t+1})$ and adds the actions $\\hat{a}_{0:T-1}$.",
        "**Step 4, remove the bad ones.** A vision-language model acts as a critic. It rejects videos in which the task fails, objects jump or contacts are wrong.",
      ],
    },
    {
      equations: [
        String.raw`p_{\text{pass}} = q\,r_{\text{TP}} + (1 - q)\,r_{\text{FP}}, \qquad N_{\text{accepted}} = N_{\text{seed}} \cdot M \cdot p_{\text{pass}}, \qquad \text{Leakage} = \frac{(1 - q)\,r_{\text{FP}}}{p_{\text{pass}}}`,
      ],
    },
    {
      paragraphs: [
        "Three questions are answered here: how many videos pass the critic, how many we gain, and how many of them are wrong. $N_{\\text{seed}}$ is the number of real recordings, $M$ the number of variants of each, and $q \\in [0,1]$ the share of videos that are physically correct. The critic accepts a correct video with probability $r_{\\text{TP}}$ and a wrong one with probability $r_{\\text{FP}}$. *Leakage* is the share of wrong videos among the accepted ones.",
        "**With numbers.** $N_{\\text{seed}} = 100$ recordings with $M = 20$ variants give $2{,}000$ videos. Suppose $q = 55\\%$ are correct: $1{,}100$ good and $900$ bad. A strict critic ($r_{\\text{TP}} = 0.80,\\; r_{\\text{FP}} = 0.05$) accepts $1{,}100(0.80) + 900(0.05) = 880 + 45 = 925$ videos. This is **$9.25$ times** the real data, and only $45 / 925 = 4.9\\%$ are wrong.",
"A generous critic ($r_{\\text{TP}} = 0.90$, $r_{\\text{FP}} = 0.35$) accepts $1{,}305$ videos, but now **$315 / 1{,}305 = 24.1\\%$ are wrong**. Almost every fourth example teaches the robot something impossible.",
      ],
    },
    {
      diagram: {
        id: "fm-8-5",
        caption:
          "Each point is an imagined video. Move the limit of the critic up and down and find the place where a policy trained on the accepted videos succeeds most often. It lies between too strict and too generous.",
      },
    },
    {
      expandables: [
        {
          kind: "math",
          title: "Going further: why the best critic lies in the middle",
          subtitle: "Good examples against wrong ones",
          paragraphs: [
            "A policy is trained on a mixture in which the share $\\eta = \\text{Leakage}$ is wrong. Good examples of new scenes help it; their number is $N_{\\text{clean}} = N_{\\text{seed}} M q r_{\\text{TP}}$. Wrong examples teach false movements, and the damage grows with $\\eta$. The formula combines both effects: the first part grows with the number of good examples, the second subtracts the damage.",
            "This gives the curve with a maximum in Fig 8.5. If the limit $\\tau_{\\text{VLM}}$ is high, many videos pass, but also many wrong ones. If it is near zero, almost no wrong video passes, but too few new scenes remain.",
          ],
          equations: [
            String.raw`\mathcal{S}_{\text{OOD}}(\tau_{\text{VLM}}) \approx \mathcal{S}_{\max} \Big(1 - \exp\!\big(-N_{\text{clean}}(\tau_{\text{VLM}})/N_0\big)\Big) - \kappa\,\text{Leakage}(\tau_{\text{VLM}})`,
          ],
        },
      ],
      quiz: {
        question:
          "DreamGen is asked for videos of $64$ images instead of $16$. Every single image is still sharp. Why must the critic usually become stricter?",
        answer:
          "In a longer video, small physical errors have more time to add up: objects drift, vanish behind the arm or pass through surfaces. The share $q$ of correct videos falls. Even if the critic lets wrong videos pass as rarely as before ($r_{\\text{FP}}$), their **share among the accepted ones**, $(1-q)r_{\\text{FP}} / p_{\\text{pass}}$, rises. Only a stricter critic can bring it down again.",
      },
    },
    {
      heading: "6. Limits: when a good-looking video is wrong",
      paragraphs: [
        "Video world models look impressive in demonstrations. It is all the more important to know where they fail. For robots, four problems matter most:",
      ],
    },
    {
      definitions: [
        {
          term: "Objects that vanish",
          definition:
            "The arm hides a small object for a moment. When it moves away, the model has forgotten the object and shows an empty table.",
        },
        {
          term: "Wrong contacts",
          definition:
            "Fingers pass through the handle of a mug, or an object moves before it is touched.",
        },
        {
          term: "Cause and effect",
          definition:
            "Different forces can look almost the same in the image, so the actions cannot be recovered with certainty. Sometimes the object moves first and the arm follows it.",
        },
        {
          term: "Appearance instead of usefulness",
          definition:
            "Common measures such as the Fréchet Video Distance (FVD) reward realistic light and texture and hardly notice errors in physics that ruin a policy.",
        },
      ],
    },
    {
      paragraphs: [
        "Let us look at the **Fréchet Video Distance (FVD)** [15](#ref-15), the usual measure for generated videos. It compares the features of real and generated clips:",
      ],
    },
    {
      equations: [
        String.raw`\operatorname{FVD}(P, Q) = \|\mu_P - \mu_Q\|_2^2 + \operatorname{Tr}\!\left(\Sigma_P + \Sigma_Q - 2\left(\Sigma_P \Sigma_Q\right)^{1/2}\right)`,
      ],
    },
    {
      paragraphs: [
        "Here $(\\mu_P, \\Sigma_P)$ and $(\\mu_Q, \\Sigma_Q)$ are the mean and the covariance (the spread) of features that the video network I3D computes for real and generated clips. A small value means that both look similar on average. FVD does *not* measure whether objects keep their size ($\\Delta A_t = 0$), whether bodies overlap ($\\delta_{\\text{pen}} = 0$), whether momentum $p(t)$ is passed on correctly, or whether a policy succeeds, $\\mathcal{S}(\\pi_{\\text{WM}})$ [11](#ref-11).",
        "**Two invented models as an example.** **Model A** produces sharp images and has $\\text{FVD} = 42$. But when the arm hides a block for 3 images, the block vanishes ($A(t) \\to 0$), and later the fingers enter it by $\\delta = 1.8\\text{ cm}$. A policy trained on its videos succeeds in **$28\\%$** of the trials on a real robot.",
"**Model B** has softer images and $\\text{FVD} = 78$. But the block keeps its size, nothing overlaps, and momentum is passed on correctly. The same policy trained on its videos succeeds in **$74\\%$**. For robots, correct physics is worth more than a beautiful image.",
      ],
    },
    {
      diagram: {
        id: "fm-8-6",
        caption:
          "Follow three physical checks over 12 images: the size of the block, the overlap of hand and block, and the momentum. Model A looks better by its FVD, but its block vanishes and the hand passes into it. Compare it with Model B.",
      },
    },
    {
      expandables: [
        {
          kind: "math",
          title: "Going further: why FVD does not notice wrong physics",
          subtitle: "What the features measure, and what one should measure in addition",
          paragraphs: [
            "FVD describes real and generated videos by two normal distributions of features $\\phi(v) \\in \\mathbb{R}^{400}$ and computes the distance between them. The features come from the network I3D, which was trained to recognise human activities such as sports. They react mainly to light, camera movement, background and sharp edges.",
            "A block of $16 \\times 16$ pixels covers less than half a percent of an image with $256 \\times 256$ pixels. If it vanishes for 3 images, or enters a surface by $1.8\\text{ cm}$, the statistics of the whole video may hardly change, while slightly blurred light changes every pixel. Tests for robots, such as **EWMBench** in Genie Envisioner [11](#ref-11), therefore also check whether objects persist, whether they overlap ($\\delta(t)$) and whether a policy succeeds ($\\mathcal{S}(\\pi_{\\text{WM}})$). The second formula shows such a physical error, added up over time.",
          ],
          equations: [
            String.raw`\operatorname{FVD} \approx \sum_{k=1}^{400} \lambda_k^{\text{I3D}}\,\Delta_k^2, \qquad \mathcal{E}_{\text{phys}} = \int_0^T \Big(\big|A(t) - A_0\big| + w_\delta\,[\delta(t)]_+ + w_p\,\big|\Delta p_{\text{err}}(t)\big|\Big)\,dt`,
          ],
        },
      ],
      quiz: {
        question:
          "You compare two video models for producing robot data. Model X has FVD = 39 and very realistic shadows, Model Y has FVD = 81. Why should you not choose X before checking contacts and the number of objects?",
        answer:
          "FVD compares general features of videos, which depend mainly on light, sharpness and background, and not on whether a small object persists or two bodies overlap. Model X can have a low FVD although objects jump, vanish or pass through surfaces. The inverse dynamics model would turn such videos into impossible actions, and the policy would learn them.",
      },
    },
    {
      heading: "What to remember",
      paragraphs: [
        "Chapters 7 and 8 belong together [16](#ref-16). Chapter 7 presented small, fast world models for planning. This chapter used large video models that have seen much more of the world. Causal compression keeps the future out [7](#ref-7), [14](#ref-14), and Diffusion Forcing generates long, stable videos [4](#ref-4). Projected paths and rays steer the video [12](#ref-12), [13](#ref-13).",
"UniPi [1](#ref-1) and discovered action codes [3](#ref-3), [5](#ref-5), [6](#ref-6) lead back from images to actions, and DreamGen [8](#ref-8) uses both to produce training data.",
        "Neither kind is enough on its own. Small models are fast enough for control but know little about unfamiliar materials. Video models know cloth, liquids and tools, but they are slow, and their physics has to be checked, whatever the FVD says.",
        "Before you use such a model, ask: does it depend on the future? Does it represent what the task needs? Is it used where it has seen data? And is its physics correct, not only its appearance? So far, all imagined scenes were images or small vectors. **Chapter 9** turns to models of the world in three dimensions, which a robot can look at from any side.",
      ],
    },
  ],
  references: [
    {
      id: 1,
      authors: "Du, Y., Yang, S., Dai, B., Dai, H., Nachum, O., Tenenbaum, J., Schuurmans, D., & Abbeel, P.",
      year: "2023",
      title: "Learning Universal Policies via Text-Guided Video Generation (UniPi)",
      venue: "NeurIPS",
      url: "https://arxiv.org/abs/2302.00111",
      note: "Plans with a generated video and reads the actions from it with an inverse dynamics model.",
    },
    {
      id: 2,
      authors: "Yang, M., Du, Y., Ghasemipour, K., Tompson, J., Kaelbling, L., Schuurmans, D., & Abbeel, P.",
      year: "2024",
      title: "Learning Interactive Real-World Simulators (UniSim)",
      venue: "ICLR",
      url: "https://arxiv.org/abs/2310.06114",
      note: "Joins videos from the web, of people and of robots in one simulator that follows actions.",
    },
    {
      id: 3,
      authors: "Bruce, J., Dennis, M., Edwards, A., Parker-Holder, J., Shi, Y., Hughes, E., Lai, M., et al.",
      year: "2024",
      title: "Genie: Generative Interactive Environments",
      venue: "ICML",
      url: "https://arxiv.org/abs/2402.15391",
      note: "Discovers action codes in videos without labels.",
    },
    {
      id: 4,
      authors: "Chen, B., Monsó, D. M., Du, Y., Simchowitz, M., Tedrake, R., & Sitzmann, V.",
      year: "2024",
      title: "Diffusion Forcing: Next-token Prediction Meets Full-Sequence Diffusion",
      venue: "NeurIPS",
      url: "https://arxiv.org/abs/2407.01392",
      note: "Gives each image its own noise level and generates long, stable videos.",
    },
    {
      id: 5,
      authors: "Ye, S., Jang, J., Jeon, B., Joo, S., Yang, J., Peng, B., Mandlekar, A., Tan, R., Chao, Y.-W., Lin, B. Y., et al.",
      year: "2024",
      title: "Latent Action Pretraining from Videos (LAPA)",
      venue: "ICLR 2025",
      url: "https://arxiv.org/abs/2410.11758",
      note: "Trains robot policies with action codes discovered in videos, and only a few labelled robot examples.",
    },
    {
      id: 6,
      authors: "Chen, Y., Ge, Y., Li, Y., Ge, Y., Ding, M., Shan, Y., & Liu, X.",
      year: "2024",
      title: "Moto: Latent Motion Token as the Bridging Language for Learning Robot Manipulation from Videos",
      venue: "arXiv:2412.04445",
      url: "https://arxiv.org/abs/2412.04445",
      note: "Learns motion tokens from videos and adapts them to robot control.",
    },
    {
      id: 7,
      authors: "NVIDIA Cosmos Team",
      year: "2025",
      title: "Cosmos World Foundation Model Platform for Physical AI",
      venue: "arXiv:2501.03575",
      url: "https://arxiv.org/abs/2501.03575",
      note: "Open video models and video compression for robots and vehicles.",
    },
    {
      id: 8,
      authors: "Jang, J., Ye, S., Lin, Z., Xiang, J., Bjorck, J., Fang, Y., Hu, P., Huang, K., Kundalia, R., Lin, Y.-C., et al.",
      year: "2025",
      title: "DreamGen: Unlocking Generalization in Robot Learning through Video World Models",
      venue: "arXiv:2505.12705",
      url: "https://arxiv.org/abs/2505.12705",
      note: "Produces robot data in four steps, with a critic that removes bad videos.",
    },
    {
      id: 9,
      authors: "Peebles, W. & Xie, S.",
      year: "2023",
      title: "Scalable Diffusion Models with Transformers (DiT)",
      venue: "ICCV",
      url: "https://arxiv.org/abs/2212.09748",
      note: "Introduces diffusion transformers, steered by scaled normalisation layers (adaLN-Zero).",
    },
    {
      id: 10,
      authors: "van den Oord, A., Vinyals, O., & Kavukcuoglu, K.",
      year: "2017",
      title: "Neural Discrete Representation Learning (VQ-VAE)",
      venue: "NeurIPS",
      url: "https://arxiv.org/abs/1711.00937",
      note: "Introduces small lists of learned codes (vector quantisation), used in video compression and for action codes.",
    },
    {
      id: 11,
      authors: "Liao, Y., Zhou, P., Huang, S., Yang, D., et al.",
      year: "2025",
      title: "Genie Envisioner: A Unified World Foundation Platform for Robotic Manipulation",
      venue: "arXiv:2508.05635",
      url: "https://arxiv.org/abs/2508.05635",
      note: "Joins video generation, actions and a benchmark that also checks physics.",
    },
    {
      id: 12,
      authors: "Zhu, F., Wu, H., Guo, S., Liu, Y., Cheang, C., & Kong, T.",
      year: "2024",
      title: "IRASim: A Fine-Grained World Model for Robot Manipulation",
      venue: "arXiv:2406.14540",
      url: "https://arxiv.org/abs/2406.14540",
      note: "Simulates robot videos that follow a planned path image by image.",
    },
    {
      id: 13,
      authors: "Bharadhwaj, H., Mottaghi, R., Gupta, A., & Tulsiani, S.",
      year: "2024",
      title: "Track2Act: Predicting Point Tracks from Internet Videos Enables Generalizable Robot Manipulation",
      venue: "ECCV",
      url: "https://arxiv.org/abs/2405.01527",
      note: "Predicts how points move in videos and guides robots with these paths.",
    },
    {
      id: 14,
      authors: "Wan Team (Alibaba)",
      year: "2025",
      title: "Wan: Open and Advanced Large-Scale Video Generative Models",
      venue: "arXiv:2503.20314",
      url: "https://arxiv.org/abs/2503.20314",
      note: "Open video generators with causal compression.",
    },
    {
      id: 15,
      authors: "Unterthiner, T., van Steenkiste, S., Kurach, K., Marinier, R., Michalski, M., & Gelly, S.",
      year: "2019",
      title: "Towards Accurate Generative Models of Video: A New Metric & Challenges (FVD)",
      venue: "arXiv:1812.01717",
      url: "https://arxiv.org/abs/1812.01717",
      note: "Defines the Fréchet Video Distance (FVD), widely used but insensitive to wrong contacts.",
    },
    {
      id: 16,
      authors: "Hou, B., Li, G., Jia, J., et al.",
      year: "2026",
      title: "World Model for Robot Learning: A Comprehensive Survey",
      venue: "arXiv:2605.00080",
      url: "https://arxiv.org/abs/2605.00080",
      note: "Survey of video simulators, compact world models and physical benchmarks.",
    },
  ],
};
