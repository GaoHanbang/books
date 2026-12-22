import type { Chapter } from "@/lib/types";

export const fmChapter2: Chapter = {
  slug: "chapter-2-multimodal-backbones",
  number: "2",
  title: "How a robot sees: meaning and precise geometry",
  summary:
    "How camera images, words and joint readings become tokens that tell a robot both what an object is and exactly where it is, and how to teach it to act without making it forget.",
  published: "Nov 5, 2026",
  updated: "Dec 22, 2026",
  futureRef:
    "Three problems return with every new vision-language model you connect to a robot: the cost of attention grows with the square of the number of image tokens, most ways of writing a rotation contain jumps, and narrow robot data can erase general knowledge. When you meet them, come back to the pairing of **SigLIP and DINOv2** [8](#ref-8), [10](#ref-10), [11](#ref-11), the **6D rotation** recipe [2](#ref-2) and **knowledge insulation** [15](#ref-15).",
  introLiterature: {
    summary:
      "Six papers on the main ingredients: images as tokens, encoders for meaning and for geometry, rotations without jumps, and training that protects what a model already knows.",
    papers: [
      {
        id: 3,
        authors: "Alexey Dosovitskiy, Lucas Beyer, Alexander Kolesnikov, et al.",
        year: "2021",
        title: "An Image is Worth 16x16 Words: Transformers for Image Recognition at Scale (ViT)",
        venue: "ICLR 2021",
        url: "https://arxiv.org/abs/2010.11929",
        note: "Cuts an image into patches and treats them as tokens ($N = HW/P^2$). With several robot cameras, the $O(L^2 d)$ cost of attention becomes the bottleneck.",
      },
      {
        id: 8,
        authors: "Xiaohua Zhai, Basil Mustafa, Alexander Kolesnikov, Lucas Beyer",
        year: "2023",
        title: "Sigmoid Loss for Language Image Pre-Training (SigLIP)",
        venue: "ICCV 2023",
        url: "https://arxiv.org/abs/2303.15343",
        note: "Trains on image and caption pairs one by one, with a sigmoid loss instead of CLIP's softmax over the whole batch. It is now the most common encoder for meaning in robot policies.",
      },
      {
        id: 10,
        authors: "Maxime Oquab, Timothée Darcet, Théo Moutakanni, et al. (Meta AI)",
        year: "2024",
        title: "DINOv2: Learning Robust Visual Features without Supervision",
        venue: "TMLR 2024",
        url: "https://arxiv.org/abs/2304.07193",
        note: "Learns from images alone, by predicting its own features. It gives sharp part boundaries, surface directions and depth cues that encoders trained on captions lack.",
      },
      {
        id: 11,
        authors: "Siddharth Karamcheti, Suraj Nair, Ashwin Balakrishna, et al.",
        year: "2024",
        title: "Prismatic VLMs: Investigating the Design Space of Visually-Conditioned Language Models",
        venue: "ICML 2024",
        url: "https://arxiv.org/abs/2402.07865",
        note: "Joins the SigLIP and DINOv2 features of each patch, which gives both a wide vocabulary and precise positions without any extra token.",
      },
      {
        id: 2,
        authors: "Yi Zhou, Connelly Barnes, Jingwan Lu, Jimei Yang, Hao Li",
        year: "2019",
        title: "On the Continuity of Rotation Representations in Neural Networks",
        venue: "CVPR 2019",
        url: "https://arxiv.org/abs/1812.07035",
        note: "Proves that every way of writing a rotation with $k \\le 4$ numbers has jumps, and proposes a continuous form with 6 numbers.",
      },
      {
        id: 15,
        authors: "Danny Driess, Jost Tobias Springenberg, Brian Ichter, et al. (Physical Intelligence)",
        year: "2025",
        title: "Knowledge Insulating Vision-Language-Action Models: Train Fast, Run Fast, Generalize Better",
        venue: "arXiv:2505.23705",
        url: "https://arxiv.org/abs/2505.23705",
        note: "Blocks the gradients of the action module before they reach the vision-language model. The model keeps its knowledge and training is faster.",
      },
    ],
  },
  sections: [
    {
      paragraphs: [
        "*You see a mug across a crowded café, and when you reach for it your fingers close around the handle. A model trained on web images also finds the mug at once, but its idea of where the handle is can be three centimetres off. For a robot hand, that is the difference between lifting the mug and knocking it over.*",
      ],
    },
    {
      heading: "What this chapter covers",
      paragraphs: [
        "In Chapter 1 we chose to start from models trained on the internet rather than collect robot data on the same scale. This chapter looks at the part of such a model that perceives. A vision-language model (VLM) learns to match images with captions such as \"a ceramic mug on an oak desk\". It therefore knows a lot about **what** an object is and little about **where** its handle is, to the millimetre [8](#ref-8), [11](#ref-11).",
"More problems appear when we connect three cameras and an arm with seven joints, and train on a few laboratory demonstrations. Attention over all the image tokens becomes too slow for control [3](#ref-3). Angles jump at $\\pm 180^\\circ$ [2](#ref-2). And the narrow robot data erases the web knowledge we wanted to use [9](#ref-9), [15](#ref-15).",
        "For each problem there is a good remedy: two encoders that complete each other [11](#ref-11), [12](#ref-12), rotations written with six numbers [2](#ref-2), a small set of learned summary tokens [5](#ref-5), [6](#ref-6), camera rays in 3D [16](#ref-16), and training that shields the pretrained model [14](#ref-14), [15](#ref-15).",
        "You need the data pyramid and the three models of Chapter 1, and a basic idea of self-attention, the operation by which every token of a transformer looks at every other token. The chapter has six steps:",
"1. count the tokens of several cameras and what they cost [3](#ref-3); 2. join **SigLIP**, which knows meaning [8](#ref-8), with **DINOv2**, which knows shape [10](#ref-10); 3. describe the pose of the hand with a **6D rotation** [2](#ref-2); 4. reduce the image tokens 32 times with **TokenLearner** [6](#ref-6); 5. move from flat images to 3D with depth and **camera rays**; 6. keep the model's general knowledge while it learns to act, with **mixed training, LoRA [7](#ref-7) and knowledge insulation [15](#ref-15)**.",
      ],
    },
    {
      heading: "1. The cost of several cameras",
      paragraphs: [
        "A robot arm needs more than one view. A camera above the table shows where everything is, but the robot's own forearm hides the mug just before contact. Real systems therefore use at least $K = 2$ or $3$ cameras at the same time: one that sees the scene, and one on each wrist that looks between the fingers [13](#ref-13).",
        "The simplest design cuts every image into square patches of $P \\times P$ pixels with a Vision Transformer (ViT) [3](#ref-3), adds the instruction and the robot's state, and gives everything to a transformer with 7 billion parameters 20 times per second. This runs into a limit. In self-attention every token is compared with *every* other token, so the cost grows with the square of the number of tokens $L$:",
      ],
      equations: [
        "N_{\\text{vis}} = K \\left(\\frac{H}{P}\\right)\\left(\\frac{W}{P}\\right), \\qquad \\text{FLOPs}_{\\text{attn}} \\propto L^2 d, \\qquad L = N_{\\text{vis}} + N_{\\text{text}} + N_{\\text{prop}}",
      ],
    },
    {
      paragraphs: [
        "The first formula counts image tokens: $K$ cameras, each with $H \\times W$ pixels cut into patches of side $P$ (usually $14$ or $16$ pixels), give $N_{\\text{vis}}$ tokens. The second says that the work of attention, in floating-point operations (FLOPs), grows with $L^2$ and with the width $d$ of the model. The third adds up all tokens: images, text ($N_{\\text{text}}$) and the robot's own state ($N_{\\text{prop}}$, for *proprioception*, the sense of one's own body).",
        "Take three cameras ($K = 3$: one above, two on the wrists). With $H = W = 224$ and $P = 14$, as in the SigLIP-SO400M encoder [8](#ref-8), each image gives $(224/14)^2 = 16^2 = 256$ patches, so $N_{\\text{vis}} = 3 \\times 256 = 768$. With $N_{\\text{text}} + N_{\\text{prop}} = 32$ more tokens we get $L = 800$.",
"Now double the resolution to $448 \\times 448$, so that the wrist camera can see a small USB port. Each image gives $(448/14)^2 = 32^2 = 1{,}024$ patches, so $N_{\\text{vis}} = 3{,}072$ and $L = 3{,}104$. The attention part alone grows by $(3{,}104 / 800)^2 \\approx 15.05$. The whole first pass over the tokens (the *prefill*) grows about $4.2$ times, from $11$ to $45\\text{ TFLOPs}$ (trillions of operations). On a graphics card that really delivers 300 trillion operations per second, its duration rises from about $36\\text{ ms}$ to $151\\text{ ms}$, well beyond the $50\\text{ ms}$ that control at $20\\text{ Hz}$ allows.",
        "If we also keep the last 4 frames, $L$ passes $12{,}000$ tokens, attention alone needs about $80\\text{ TFLOPs}$ and each pass takes about $0.8$ seconds. Feeding in every pixel of every camera is therefore not an option. We have to choose *which* features the tokens carry and *how* to compress them [5](#ref-5), [6](#ref-6).",
      ],
      expandables: [
        {
          kind: "math",
          title: "Going further: counting operations and memory",
          subtitle: "Why a long input is limited by computing speed rather than by memory speed",
          paragraphs: [
            "Take one transformer layer of width $d = 4{,}096$ with an inner width $d_{\\text{ff}} = 11{,}008$ (a SwiGLU layer with 3 projections). For $L$ tokens, its work is the sum of a part that grows with $L$ ($8 L d^2 + 6 L d d_{\\text{ff}}$) and an attention part that grows with $L^2$ ($4 L^2 d$):",
            "For a 7-billion-parameter model with 32 layers (the size of Llama-2-7B and OpenVLA [12](#ref-12)) at $L = 800$, the linear part is about $10.4\\text{ TFLOPs}$ and attention $0.34\\text{ TFLOPs}$. At $L = 3{,}104$ the total is about $45\\text{ TFLOPs}$. We assume a card for data centres such as the H100, of which about 300 TFLOPS can really be used; it reads its memory at about $3{,}350\\text{ GB/s}$. A graphics card for desktops is several times slower, and a small computer on a robot slower still.",
"The *operational intensity* OI in the formula says how many operations are done per byte read. Above about 90 operations per byte, which this card reaches at roughly 100 tokens, computing speed becomes the limit instead of memory. The memory for stored keys and values (the KV cache, second formula) grows only linearly with $L$: about half a megabyte per token, or $0.42\\text{ GB}$ for 800 tokens.",
          ],
          equations: [
            "\\text{FLOPs}_{\\text{layer}}(L) = 2 L\\big(4 d^2 + 3 d\\, d_{\\text{ff}}\\big) + 4 L^2 d, \\qquad \\text{OI} = \\frac{\\text{FLOPs}}{\\text{Bytes}_{\\text{weights}} + \\text{Bytes}_{\\text{KV}}(L)}",
            "\\text{KV}_{\\text{bytes}} = 2 \\cdot N_{\\text{layers}} \\cdot L \\cdot d \\cdot 2\\text{ bytes} \\approx L \\cdot 0.52\\text{ MB}",
          ],
        },
      ],
    },
    {
      diagram: {
        id: "fm-2-1",
        caption:
          "Click a patch in one camera view to see which patches in the other views it attends to. Then add cameras or raise the resolution and watch the time per look pass the 50 ms limit. The times are estimates for a model with 7 billion parameters on a strong card for data centres.",
      },
    },
    {
      quiz: {
        question:
          "A robot with two arms uses $K = 4$ cameras at $224 \\times 224$ with patch size $P = 16$, plus $36$ tokens for text and robot state. How many tokens $L$ enter the model, and by what factor does the work of attention grow at $336 \\times 336$ with $P = 14$?",
        answer:
          "At $224 \\times 224$ with $P=16$ [3](#ref-3), each view gives $(224/16)^2 = 14^2 = 196$ patches, so $L = 4 \\times 196 + 36 = 820$. At $336 \\times 336$ with $P=14$, each view gives $(336/14)^2 = 24^2 = 576$ patches, so $L' = 4 \\times 576 + 36 = 2{,}340$. The work of attention grows by $(2{,}340 / 820)^2 \\approx 8.14$.",
      },
    },
    {
      heading: "2. Two encoders: what it is, and where it is",
      paragraphs: [
        "Turning images into tokens raises a second question: which encoder should produce them? **No single pretrained encoder is equally good at meaning and at geometry.** Encoders such as **SigLIP** [8](#ref-8), an improvement of CLIP [4](#ref-4), are trained on billions of web images with captions. A caption says *what* is in the picture (\"blue ceramic mug next to a laptop\"), not where, to the millimetre. So SigLIP learns a wide vocabulary, but its features are vague about edges, surfaces and the direction of a handle. If the mug moves 3 cm to the left, the caption is still true.",
        "**DINOv2** [10](#ref-10) learns from images only, without a word of text. It is trained to agree with itself across different crops of an image and to predict hidden patches. To do this, every patch must encode the borders of parts, relative depth and shape. On the other hand, DINOv2 has no idea that one plastic toy is an \"extinct animal\" and another a \"banana\".",
        "The remedy, introduced in **Prismatic VLMs** [11](#ref-11) and used in **OpenVLA** [12](#ref-12), is to **join the features of both encoders at every patch**. The first formula below is the training loss of SigLIP, the second the joining step:",
      ],
      equations: [
        "\\mathcal{L}_{\\text{SigLIP}} = -\\frac{1}{|B|} \\sum_{i=1}^{|B|} \\sum_{j=1}^{|B|} \\log \\frac{1}{1 + \\exp\\big( y_{ij}(-t\\, \\langle \\tilde{u}_i, \\tilde{v}_j \\rangle + b) \\big)}",
        "z_p = W_{\\text{proj}} \\big[ e_p^{\\text{SigLIP}} \\,\\|\\, e_p^{\\text{DINO}} \\big] \\in \\mathbb{R}^{d_{\\text{LLM}}}",
      ],
    },
    {
      paragraphs: [
        "SigLIP's loss [8](#ref-8) asks one yes-or-no question for every pair of an image $i$ and a caption $j$ in a batch $B$: do they belong together ($y_{ij} = +1$) or not ($y_{ij} = -1$)? $\\tilde{u}_i$ and $\\tilde{v}_j$ are the image and text features scaled to length one, and $t, b$ are learned scalars. Because each pair is judged separately, the comparison across the whole batch that CLIP needs is no longer necessary [4](#ref-4).",
"In the joining step [11](#ref-11), $e_p^{\\text{SigLIP}}$ and $e_p^{\\text{DINO}}$ are the features of patch $p$, the sign $\\|$ puts one behind the other, and $W_{\\text{proj}}$ is a small network that maps the result to the width $d_{\\text{LLM}}$ of the language model.",
        "Let us check the sizes. At $224 \\times 224$ with $P = 14$, SigLIP-SO400M ($d_1 = 1{,}152$ numbers per patch) and DINOv2-ViT-L ($d_2 = 1{,}024$) both produce a grid of $16 \\times 16 = 256$ patches. Joining them gives $256$ vectors of width $1{,}152 + 1{,}024 = 2{,}176$, which $W_{\\text{proj}}$ maps to $d_{\\text{LLM}} = 4{,}096$. We gain DINOv2's precision *without a single extra token*, so attention costs exactly the same as with one encoder [11](#ref-11), [12](#ref-12).",
      ],
      expandables: [
        {
          kind: "reading",
          title: "Going further: the image encoders",
          subtitle: "The papers behind robot vision with two encoders",
          papers: [
            {
              authors: "Dosovitskiy et al. (Google Research)",
              year: "2021",
              title: "An Image is Worth 16x16 Words: Transformers for Image Recognition at Scale",
              venue: "ICLR 2021",
              url: "https://arxiv.org/abs/2010.11929",
              takeaway: "Introduces the Vision Transformer, which cuts images into patches. Nearly every robot policy today uses it to read images.",
            },
            {
              authors: "Radford et al. (OpenAI)",
              year: "2021",
              title: "Learning Transferable Visual Models From Natural Language Supervision (CLIP)",
              venue: "ICML 2021",
              url: "https://arxiv.org/abs/2103.00020",
              takeaway: "Shows that matching images with captions yields a model that recognises things it was never explicitly taught, although the loss needs very large batches.",
            },
            {
              authors: "Zhai et al. (Google DeepMind)",
              year: "2023",
              title: "Sigmoid Loss for Language Image Pre-Training (SigLIP)",
              venue: "ICCV 2023",
              url: "https://arxiv.org/abs/2303.15343",
              takeaway: "Judges each image and caption pair on its own, so the batch size no longer matters much. Its SO400M encoder is used in PaliGemma, $\\pi_0$ and OpenVLA.",
            },
            {
              authors: "Oquab et al. (Meta AI) & Karamcheti et al. (Stanford)",
              year: "2024",
              title: "DINOv2 & Prismatic VLMs: Dual-Encoder Spatial Fusion",
              venue: "TMLR 2024 / ICML 2024",
              url: "https://arxiv.org/abs/2402.07865",
              takeaway: "Shows that adding DINOv2 features to SigLIP features clearly improves the localisation of objects and spatial reasoning.",
            },
          ],
        },
      ],
    },
    {
      table: {
        rows: [
          ["Encoder", "Trained on", "Precision of parts", "Vocabulary", "Weakness"],
          ["**SigLIP** (SO400M)", "Matching images and captions", "Coarse (captions ignore position)", "Wide (web scale)", "Vague about handles, rims and exact pose"],
          ["**DINOv2** (ViT-L)", "Images only, predicting itself", "Sharp (parts and depth)", "None", "Cannot connect a new word to an object"],
          ["**Both joined** (Prismatic, OpenVLA)", "Features side by side $[e^{\\text{SigLIP}} \\|\\, e^{\\text{DINO}}]$", "Sharp at every patch", "Wide at every patch", "Twice the work in the encoders (same $L$)"],
        ],
      },
    },
    {
      diagram: {
        id: "fm-2-2",
        caption:
          "Choose a patch on the table with the mouse: green patches have similar features. Switch between SigLIP, DINOv2 and both, and see which of them can tell the handle from the rest of the mug.",
      },
    },
    {
      quiz: {
        question:
          "An engineer does not join the features of each patch. Instead, DINOv2's 256 tokens are added *after* SigLIP's 256 tokens. Why is this worse for a policy with 3 cameras?",
        answer:
          "It doubles the image tokens, from 768 to 1,536 for 3 views, and multiplies the cost of attention by about 4. Attention would also have to find out by itself which DINOv2 patch belongs to which SigLIP patch. Joining the features keeps $L$ unchanged and combines meaning and geometry at every patch from the start [11](#ref-11), [12](#ref-12).",
      },
    },
    {
      heading: "3. Describing a rotation without jumps",
      paragraphs: [
        "Cameras tell the robot about the world. *Proprioception* tells it about its own body: the joint angles $q \\in \\mathbb{R}^7$, the opening of the gripper $g$, and the pose of the hand $T \\in SE(3)$, that is, its position and orientation. A position $(x, y, z)$ is easy for a network, since small movements give small changes in the numbers. An **orientation** $R \\in SO(3)$ (the set of all rotations in 3D) is harder, and a poor choice of numbers quietly spoils a policy [2](#ref-2).",
        "The first textbook choice is three **Euler angles** $(\\phi, \\theta, \\psi)$. Turn a screwdriver smoothly past $+180^\\circ$ to $-179^\\circ$: the wrist has moved by $1^\\circ$, but the number has jumped by $-359^\\circ$, and the network receives a large false error. Moreover, at a pitch of $\\theta = \\pm 90^\\circ$ two of the three axes coincide and one direction of rotation is lost (*gimbal lock*).",
"The second choice is a unit **quaternion** $q \\in S^3$, four numbers of total length one. It has no gimbal lock, but $q$ and $-q$ describe the *same* rotation. If half of the demonstrations use one sign and half the other, a network trained to minimise the squared error predicts their average, $\\mathbf{0} = [0, 0, 0, 0]$, which is not a rotation at all [2](#ref-2).",
        "This is not bad luck: *every* description of 3D rotations with $k \\le 4$ numbers must have jumps somewhere [2](#ref-2). A simple solution uses six. The network predicts two free vectors $(a_1, a_2) \\in \\mathbb{R}^6$, meant to be the first two columns of a rotation matrix. We then make them perpendicular and of length one with the **Gram–Schmidt** procedure:",
      ],
      equations: [
        "b_1 = \\frac{a_1}{\\|a_1\\|_2}, \\qquad b_2 = \\frac{a_2 - (b_1^\\top a_2)\\, b_1}{\\|a_2 - (b_1^\\top a_2)\\, b_1\\|_2}, \\qquad b_3 = b_1 \\times b_2, \\qquad R = [b_1 \\;\\; b_2 \\;\\; b_3] \\in SO(3)",
      ],
    },
    {
      paragraphs: [
        "Step by step: $b_1$ is $a_1$ scaled to length one. From $a_2$ we subtract the part that points along $b_1$ and scale the rest to length one; this gives $b_2$, perpendicular to $b_1$. The cross product $b_3 = b_1 \\times b_2$ completes the three axes of a rotation matrix $R \\in SO(3)$ with $\\det(R) = +1$. Every rotation has exactly one pair $(b_1, b_2)$, so there are no jumps and no double descriptions [2](#ref-2).",
        "An example: the network outputs $a_1 = [0.6, 0.8, 0]^\\top$ and $a_2 = [0.3, 0.4, 1.0]^\\top$. First, $\\|a_1\\|_2 = \\sqrt{0.36 + 0.64} = 1.0$, so $b_1 = [0.6, 0.8, 0]^\\top$. The overlap is $b_1^\\top a_2 = 0.6(0.3) + 0.8(0.4) + 0 = 0.50$. Subtracting it gives $u_2 = a_2 - 0.50\\, b_1 = [0.3 - 0.3, 0.4 - 0.4, 1.0]^\\top = [0, 0, 1]^\\top$, which already has length one, so $b_2 = [0, 0, 1]^\\top$. Finally $b_3 = b_1 \\times b_2 = [0.8, -0.6, 0]^\\top$.",
"As a check, $b_1^\\top b_2 = 0$, all columns have length $1$, and $\\det([b_1, b_2, b_3]) = +1$. Now turn from $+179^\\circ$ to $-179^\\circ$: the Euler angle jumps by $-358^\\circ$, while $b_1 = [\\cos\\theta, \\sin\\theta, 0]$ moves by only $0.035$.",
      ],
      expandables: [
        {
          kind: "math",
          title: "Going further: why four numbers are not enough",
          subtitle: "The shape of the space of rotations, and when the 6D form becomes sensitive",
          paragraphs: [
            "As a space, $SO(3)$ has the shape of $\\mathbb{R}P^3 = S^3 / \\{\\pm 1\\}$, the sphere of unit quaternions with opposite points glued together. This space **cannot be placed smoothly in $\\mathbb{R}^k$ for any $k \\le 4$**; the smallest possible dimension is $5$ [2](#ref-2). A description with $k \\le 4$ numbers therefore either gives two names to one rotation (quaternions, $q \\sim -q$) or jumps somewhere (Euler angles, at gimbal lock and at $\\pm 180^\\circ$).",
            "In $\\mathbb{R}^6$, the map $f_{\\text{GS}}(a_1, a_2) = [b_1, b_2, b_1 \\times b_2]$ can be undone smoothly everywhere by taking the first two columns, $(R) \\mapsto (R_{:,1}, R_{:,2})$. How strongly it amplifies small errors depends on the part of $a_2$ that is perpendicular to $a_1$, $\\|u_2\\|_2 = \\|a_2\\|_2 \\sin\\angle(a_1, a_2)$. The formulas give its derivatives; the condition number $\\kappa$ becomes large only when the two vectors almost point in the same direction:",
          ],
          equations: [
            "\\frac{\\partial b_1}{\\partial a_1} = \\frac{I - b_1 b_1^\\top}{\\|a_1\\|_2}, \\qquad \\frac{\\partial b_2}{\\partial a_2} = \\frac{I - b_2 b_2^\\top}{\\|u_2\\|_2} \\big(I - b_1 b_1^\\top\\big), \\qquad \\kappa(J_{\\text{GS}}) \\propto \\frac{1}{\\sin\\angle(a_1, a_2)}",
          ],
          code: {
            language: "python",
            content: `def rot6d_to_matrix(d6: torch.Tensor, eps: float = 1e-6) -> torch.Tensor:
    a1, a2 = d6[..., :3], d6[..., 3:6]
    b1 = F.normalize(a1, dim=-1, eps=eps)
    u2 = a2 - (b1 * a2).sum(dim=-1, keepdim=True) * b1
    b2 = F.normalize(u2, dim=-1, eps=eps)
    b3 = torch.cross(b1, b2, dim=-1)
    return torch.stack((b1, b2, b3), dim=-1)  # [..., 3, 3] in SO(3)`,
          },
        },
      ],
    },
    {
      diagram: {
        id: "fm-2-3",
        caption:
          "Turn the wrist past ±180°. The Euler angle jumps by 360° and the averaged quaternion shrinks to zero, while the 6D numbers change smoothly. The second slider lets $a_1$ and $a_2$ almost coincide, which makes the 6D form sensitive.",
      },
    },
    {
      quiz: {
        question:
          "During a demonstration of closing a bottle, the wrist turns past $+180^\\circ$ and the recorded quaternion changes from $q = [0, 0, 0, 1]$ to $-q = [0, 0, 0, -1]$. Why does a network trained with a squared error fail at this point?",
        answer:
          "$q$ and $-q$ are the same orientation, so at $+180^\\circ$ the data contains two different labels for one situation. The squared error makes the network predict their average, $\\frac{1}{2}(q + (-q)) = \\mathbf{0}$, which is not a rotation. With the 6D form $(b_1, b_2)$ each orientation has exactly one description [2](#ref-2).",
      },
    },
    {
      heading: "4. Fewer tokens, placed where they matter",
      paragraphs: [
        "Even with joined features and smooth rotations, $K = 3$ cameras over $4$ frames give $3 \\times 4 \\times 256 = 3{,}072$ image tokens. On a kitchen counter, about $80\\%$ of these patches show empty table and wall. We need a learned way to keep the mug handle and the fingertips in detail and to drop the background.",
        "Simple averaging does not work. Averaging blocks of $4 \\times 4$ patches reduces $256 \\to 16$ tokens, but mixes a handle of $1\\text{ cm}$ into tiles 16 times larger than a patch, and the precision of DINOv2 is lost. **TokenLearner** [6](#ref-6) instead learns $S$ soft masks that say where to look among the $N$ patches. **Perceiver resamplers** [5](#ref-5) do something similar with $S$ learned questions put to the image by attention. In formulas, for TokenLearner:",
      ],
      equations: [
        "M_j = \\operatorname{softmax}_{\\text{spatial}}\\big(f_j(X)\\big) \\in \\Delta^{N-1}, \\qquad z_j = \\sum_{p=1}^{N} M_{j,p} \\, X_p \\quad (j = 1, \\dots, S)",
      ],
    },
    {
      paragraphs: [
        "Here $X \\in \\mathbb{R}^{N \\times d}$ holds the features of the $N = 256$ patches. For each summary token $j$, a small network $f_j$ gives every patch a score, and the softmax turns the scores into shares $M_{j,p}$ that add up to one ($\\sum_p M_{j,p} = 1$). The token $z_j \\in \\mathbb{R}^d$ is the average of the patches, weighted with these shares. Each token learns to look at one kind of region [6](#ref-6).",
        "Reducing $N = 256$ patches to $S = 8$ tokens is a reduction by **32**. For $K = 3$ cameras and $4$ frames, we go from $3 \\times 4 \\times 256 = 3{,}072$ tokens to $3 \\times 4 \\times 8 = 96$, and the cost of attention between them falls by $(3{,}072 / 96)^2 = 1{,}024$.",
"We can also share out the tokens unevenly, as the eye does with its sharp centre (*foveation*): $S_{\\text{wrist}} = 16$ tokens for each wrist view, where contact happens, and $S_{\\text{ext}} = 8$ for the wide view of the scene.",
        "Strong compression has a price. $S = 8$ works well with a single object on the table, but if 15 objects compete for 8 tokens, some are lost. In cluttered scenes, a Perceiver resampler with $S = 32\\text{--}64$ [5](#ref-5), or all tokens of a single frame [12](#ref-12), keeps much more detail.",
      ],
      expandables: [
        {
          kind: "reading",
          title: "Going further: how far to compress",
          subtitle: "How RT-1, Flamingo/Octo and OpenVLA balance few tokens against cluttered scenes",
          papers: [
            {
              authors: "Michael S. Ryoo, AJ Piergiovanni, Anurag Arnab, et al.",
              year: "2021",
              title: "TokenLearner: What Can 8 Learned Tokens Do for Images and Videos?",
              venue: "NeurIPS 2021",
              url: "https://arxiv.org/abs/2106.11297",
              takeaway: "Replaces a grid of image patches by 8 learned weighted averages. RT-1 used it to reduce 81 tokens per image to 8 and controlled a real robot at 3 Hz.",
            },
            {
              authors: "Andrew Jaegle, Felix Gimeno, Andrew Brock, et al. (DeepMind)",
              year: "2021",
              title: "Perceiver: General Perception with Iterative Attention",
              venue: "ICML 2021",
              url: "https://arxiv.org/abs/2103.03206",
              takeaway: "Uses $S$ learned questions to read an input of any size, so that the depth of the network no longer depends on the resolution.",
            },
            {
              authors: "Ethan Perez, Florian Strub, Harm de Vries, et al.",
              year: "2018",
              title: "FiLM: Visual Reasoning with a General Conditioning Layer",
              venue: "AAAI 2018",
              url: "https://arxiv.org/abs/1709.07871",
              takeaway: "Lets the instruction scale and shift the image features, $(\\gamma(\\ell) \\odot X + \\beta(\\ell))$, so that TokenLearner looks at different places for different tasks.",
            },
            {
              authors: "Moo Jin Kim, Karl Pertsch, Siddharth Karamcheti, et al.",
              year: "2024",
              title: "OpenVLA: An Open-Source Vision-Language-Action Model",
              venue: "CoRL 2024",
              url: "https://arxiv.org/abs/2406.09246",
              takeaway: "Shows that with a single image of 256 patches and a Llama-2 7B model, keeping all 256 patches gives the best precision.",
            },
          ],
        },
      ],
    },
    {
      diagram: {
        id: "fm-2-4",
        caption:
          "Drag the mug and add clutter. The eight tokens look for fingers, handle and rim; click one to see its mask. The bars compare the error on the handle position for plain averaging, TokenLearner and a close-up wrist view.",
      },
    },
    {
      quiz: {
        question:
          "A robot with two arms uses $K = 3$ views (one above, two on the wrists) and 2 frames. With TokenLearner, $S_{\\text{ext}} = 8$ for the upper view and $S_{\\text{wrist}} = 16$ for each wrist view, how many image tokens enter the model, compared with full grids of $256$ patches?",
        answer:
          "Each frame gives $8 + 16 + 16 = 40$ tokens, so 2 frames give $2 \\times 40 = 80$. Without compression there would be $2 \\times 3 \\times 256 = 1{,}536$. That is $19.2$ times fewer tokens and about $(1{,}536/80)^2 \\approx 369$ times less work for attention between image tokens, while each wrist view still has twice as many tokens as the scene view [6](#ref-6).",
      },
    },
    {
      heading: "5. From flat images to 3D",
      paragraphs: [
        "A flat image has a natural blind spot: a small mug $40\\text{ cm}$ away and a large mug $80\\text{ cm}$ away can cover the same pixels. And if someone pushes the camera tripod $12\\text{ cm}$ to the left overnight, a policy that relies on pixel positions $(u, v)$ believes that the whole table has moved, and reaches into empty air.",
        "Three tools connect image features to real space. (1) **Depth**: if a depth camera or a network gives the distance $Z(u,v)$, each pixel becomes a 3D point. (2) **Camera rays**: if depth is unreliable or missing, we give each patch the exact line in space along which it looks, written in *Plücker coordinates* in the frame of the robot's base. (3) **Depth tokens**: a network can describe depth with learned codes, as MolmoAct does [16](#ref-16). The first two in formulas:",
      ],
      equations: [
        "P_{\\text{cam}} = Z(u, v) \\, K_{\\text{cam}}^{-1} \\begin{bmatrix} u \\\\ v \\\\ 1 \\end{bmatrix}, \\qquad P_{\\text{world}} = T_{\\text{world}\\leftarrow\\text{cam}} \\, P_{\\text{cam}}",
        "\\mathbf{r}(u, v) = \\big(\\mathbf{d},\\; \\mathbf{o} \\times \\mathbf{d}\\big) \\in \\mathbb{R}^6 \\quad (\\text{Plücker ray coordinates})",
      ],
    },
    {
      paragraphs: [
        "The first line goes from a pixel $(u, v)$ with depth $Z(u, v)$ to a point in space. $K_{\\text{cam}}$ is a $3 \\times 3$ matrix with the focal lengths $(f_x, f_y)$ and the image centre $(c_x, c_y)$, and $T_{\\text{world}\\leftarrow\\text{cam}} \\in SE(3)$ changes from camera coordinates to those of the robot's base.",
"The second line describes the ray through the pixel by six numbers: its direction $\\mathbf{d} \\in S^2$ (a vector of length one) and $\\mathbf{o} \\times \\mathbf{d}$, where $\\mathbf{o} \\in \\mathbb{R}^3$ is the position of the camera. This cross product, the *moment* of the line, is the same for every point $\\mathbf{o}$ on the ray, so the six numbers describe the line itself.",
        "A calculation with depth: the camera has focal lengths $f_x = f_y = 500\\text{ px}$ and image centre $(c_x, c_y) = (112, 112)$. A mug handle appears at pixel $(u, v) = (162, 112)$ with depth $Z = 0.80\\text{ m}$:",
      ],
    },
    {
      equations: [
        "X_{\\text{cam}} = Z \\frac{u - c_x}{f_x} = 0.80 \\times \\frac{162 - 112}{500} = 0.80 \\times 0.10 = 0.080\\text{ m}, \\qquad Y_{\\text{cam}} = 0.80 \\times \\frac{112 - 112}{500} = 0\\text{ m}",
      ],
    },
    {
      paragraphs: [
        "The handle is at $(+8.0\\text{ cm}, 0\\text{ cm}, 80.0\\text{ cm})$ in camera coordinates. If the same pixel had depth $Z = 0.40\\text{ m}$, then $X_{\\text{cam}}$ would be only $4.0\\text{ cm}$. This difference of $4.0\\text{ cm}$ cannot be seen in a colour image alone.",
"Depth cameras have trouble with shiny steel and transparent glass. If we add the ray $\\mathbf{r}(u, v)$ to each patch, attention between the upper view and the wrist view can locate the handle in 3D from two directions, even after a camera has been moved.",
      ],
      expandables: [
        {
          kind: "math",
          title: "Going further: finding a point from several rays",
          subtitle: "How two or more views give a position in metres without a depth sensor",
          paragraphs: [
            "Suppose $K \\ge 2$ calibrated cameras see the same handle. Camera $k$ is at $\\mathbf{o}_k$ and looks along $\\mathbf{d}_k = R_k K_{\\text{cam},k}^{-1} [u_k, v_k, 1]^\\top / \\|\\cdot\\|_2$. The matrix $P_k = I_3 - \\mathbf{d}_k \\mathbf{d}_k^\\top$ removes the part of a vector along the ray, so it measures how far a point $\\mathbf{p} \\in \\mathbb{R}^3$ lies beside it. (The same distance follows from $\\mathbf{d}_k \\times \\mathbf{p} - \\mathbf{m}_k$ with the moment $\\mathbf{m}_k = \\mathbf{o}_k \\times \\mathbf{d}_k$.)",
            "We look for the point with the smallest sum of squared distances to all rays. Setting the gradient $\\nabla_{\\mathbf{p}} \\mathcal{E}(\\mathbf{p})$ to zero gives a $3 \\times 3$ linear system with a direct solution. If the tripod moves by $\\Delta \\mathbf{o}_1$ and turns by $\\Delta R_1$, and we update its ray $(\\mathbf{d}_1', \\mathbf{o}_1' \\times \\mathbf{d}_1')$, the computed point $\\hat{\\mathbf{p}}$ stays the same in the robot's frame.",
          ],
          equations: [
            "\\mathcal{E}(\\mathbf{p}) = \\sum_{k=1}^{K} \\big\\|(I_3 - \\mathbf{d}_k \\mathbf{d}_k^\\top)(\\mathbf{p} - \\mathbf{o}_k)\\big\\|_2^2 \\implies \\left(\\sum_{k=1}^{K} (I_3 - \\mathbf{d}_k \\mathbf{d}_k^\\top)\\right) \\hat{\\mathbf{p}} = \\sum_{k=1}^{K} (I_3 - \\mathbf{d}_k \\mathbf{d}_k^\\top)\\mathbf{o}_k",
          ],
        },
      ],
    },
    {
      diagram: {
        id: "fm-2-5",
        caption:
          "Move or turn the camera tripod. The green reach uses 3D rays and still finds the handle; the red one trusts the old pixel positions and misses the mug. Drag the scene to look around.",
      },
    },
    {
      quiz: {
        question:
          "A camera has $f_x = f_y = 400\\text{ px}$ and $(c_x, c_y) = (120, 120)$. A bolt appears at pixel $(u, v) = (100, 140)$ at depth $Z = 0.60\\text{ m}$. What are its coordinates $(X_{\\text{cam}}, Y_{\\text{cam}}, Z_{\\text{cam}})$ in centimetres?",
        answer:
          "$X_{\\text{cam}} = 0.60 \\times (100 - 120)/400 = 0.60 \\times (-0.05) = -0.030\\text{ m} = -3.0\\text{ cm}$; $Y_{\\text{cam}} = 0.60 \\times (140 - 120)/400 = +3.0\\text{ cm}$; and $Z_{\\text{cam}} = 60.0\\text{ cm}$.",
      },
    },
    {
      heading: "6. Learning to act without forgetting",
      paragraphs: [
        "Suppose all of the above is in place. You now train the whole model of 7 billion parameters on 20,000 robot demonstrations from your laboratory. The loss falls quickly, and grasping in the same laboratory succeeds in $95\\%$ of cases. Then a visitor puts the robot at another table and asks it to \"pick up the extinct animal\" or \"hand me the stapler\". The robot stops, or picks up some red block.",
        "This is **catastrophic forgetting** [9](#ref-9), [15](#ref-15). The 20,000 trajectories show the same 15 objects and 40 fixed phrases over millions of training steps. The large, noisy gradients of the action module flow back into the vision-language model and overwrite features that took billions of web tokens to learn.",
        "Three methods protect the model's general knowledge:",
      ],
      list: [
        "**Mixed training with web data ($\\alpha > 0$).** Every fine-tuning batch keeps $15\\text{--}30\\%$ of web images with text and of reasoning questions, as in RT-2 and $\\pi_{0.5}$ [13](#ref-13), [15](#ref-15).",
        "**LoRA (low-rank adaptation).** The pretrained weights $W_0$ stay frozen, and only a small correction $\\Delta W = BA$ is learned [7](#ref-7). This is standard in OpenVLA [12](#ref-12).",
        "**Freezing and knowledge insulation.** Either the vision-language model is frozen while the action module learns: with a better VLM that stayed frozen, a simpler connection and more data, GR00T N1.5 raised its success in following instructions from **$46.6\\%$ to $93.3\\%$** [17](#ref-17). Or a *stop-gradient* $\\text{sg}[\\cdot]$ is placed between the continuous action module and the VLM, so that only losses on discrete tokens (text and FAST action tokens, Chapter 3) change the VLM. This is knowledge insulation [15](#ref-15).",
      ],
      equations: [
        "\\mathcal{L}_{\\text{insul}}(\\theta) = (1 - \\alpha)\\,\\mathcal{L}_{\\text{action}}\\big(\\text{sg}[h_{\\text{VLM}}],\\, \\text{action\\_head}\\big) + \\alpha\\,\\mathcal{L}_{\\text{web/VQA}}(h_{\\text{VLM}})",
        "W = W_0 + B A, \\qquad B \\in \\mathbb{R}^{d \\times r},\\; A \\in \\mathbb{R}^{r \\times k},\\; r \\ll \\min(d, k)",
      ],
    },
    {
      paragraphs: [
        "In the first formula, $\\alpha \\in [0, 1]$ is the share of web data, $h_{\\text{VLM}}$ is the output of the vision-language model, and $\\text{sg}[\\cdot]$ lets the action module read this output but stops its gradients from flowing back [15](#ref-15). The second formula is LoRA: the frozen matrix $W_0 \\in \\mathbb{R}^{d \\times k}$ plus the product of two thin matrices $B$ and $A$ of rank $r$ [7](#ref-7).",
        "How small is this correction? A weight matrix $W_0 \\in \\mathbb{R}^{4096 \\times 4096}$ has $16{,}777{,}216$ parameters. With rank $16$, $B \\in \\mathbb{R}^{4096 \\times 16}$ and $A \\in \\mathbb{R}^{16 \\times 4096}$ add $2 \\times 4096 \\times 16 = 131{,}072$ trainable parameters, only **$0.78\\%$** of $W_0$. Combined with $\\alpha \\approx 0.2$ of web data, LoRA or knowledge insulation lets a robot learn precise grasps *without* forgetting what a stapler or a dinosaur is [12](#ref-12), [15](#ref-15).",
      ],
      expandables: [
        {
          kind: "reading",
          title: "Going further: ways to avoid forgetting",
          subtitle: "From PaLM-E and LoRA to knowledge insulation and MolmoAct",
          papers: [
            {
              authors: "Edward J. Hu, Yelong Shen, Phillip Wallis, et al.",
              year: "2022",
              title: "LoRA: Low-Rank Adaptation of Large Language Models",
              venue: "ICLR 2022",
              url: "https://arxiv.org/abs/2106.09685",
              takeaway: "Restricts weight changes to a small subspace of rank $r$. This saves memory and limits forgetting when OpenVLA is fine-tuned.",
            },
            {
              authors: "Danny Driess, Fei Xia, Mehdi S. M. Sajjadi, et al. (Google Research)",
              year: "2023",
              title: "PaLM-E: An Embodied Multimodal Language Model",
              venue: "ICML 2023",
              url: "https://arxiv.org/abs/2303.03378",
              takeaway: "Trains on web questions and on robot planning together, which keeps the language ability intact.",
            },
            {
              authors: "Danny Driess, Jost Tobias Springenberg, Sergey Levine, et al.",
              year: "2025",
              title: "Knowledge Insulating Vision-Language-Action Models: Train Fast, Run Fast, Generalize Better",
              venue: "arXiv:2505.23705",
              url: "https://arxiv.org/abs/2505.23705",
              takeaway: "Stops the gradients of the continuous action module at the border of the VLM and trains the VLM on discrete action tokens and web questions. Training is faster, and instructions in new situations are followed much better.",
            },
            {
              authors: "Jason Lee, Jiafei Duan, Haoquan Fang, et al. (Ai2 / UW)",
              year: "2025",
              title: "MolmoAct: Action Reasoning Models that can Reason in Space",
              venue: "arXiv:2508.07917",
              url: "https://arxiv.org/abs/2508.07917",
              takeaway: "Predicts depth tokens and an editable path in the image before it outputs continuous motion, so that people can inspect and steer what the robot plans.",
            },
          ],
        },
      ],
    },
    {
      diagram: {
        id: "fm-2-6",
        caption:
          "Compare three ways of training. Training everything leaves the region that is good at web concepts; LoRA and insulation reach good grasping without leaving it. The plot on the right shows both abilities over 50,000 steps.",
      },
    },
    {
      quiz: {
        question:
          "Freezing the whole VLM would keep all of its web knowledge. Why do systems such as OpenVLA (with LoRA) or $\\pi_{0.5}$ (with knowledge insulation) still change it a little?",
        answer:
          "The internet contains few images from a wrist camera that looks past two fingers at objects in close contact, and little about the space around a particular robot. Small, protected updates, through LoRA [7](#ref-7), [12](#ref-12) or through discrete tokens and web questions with $\\alpha \\approx 0.2$ [15](#ref-15), adapt perception to these views, without letting noisy motor gradients erase general concepts.",
      },
    },
    {
      heading: "What to remember",
      paragraphs: [
        "You now know the parts through which a robot model perceives. More cameras mean more tokens, and attention costs grow with their square ($O(L^2 d)$) [3](#ref-3). Joining **SigLIP and DINOv2** gives meaning and precise shape without extra tokens [8](#ref-8), [10](#ref-10), [11](#ref-11). A **6D rotation** has no jumps and no double descriptions [2](#ref-2). **TokenLearner** and more tokens for the wrist views reduce $256$ patches to a few useful ones [5](#ref-5), [6](#ref-6). **Depth and camera rays** place image features in space [16](#ref-16). **Mixed training and knowledge insulation** protect what the model knew before [7](#ref-7), [13](#ref-13), [14](#ref-14), [15](#ref-15).",
        "The next question is how to turn these representations into motion that is smooth, fast and precise, even when a task can be done in several ways. **Chapter 3** looks at how to write an action down, and **Chapter 4** at how to generate one.",
      ],
    },
  ],
  references: [
    {
      id: 1,
      authors: "Ethan Perez, Florian Strub, Harm de Vries, Vincent Dumoulin, Aaron Courville",
      year: "2018",
      title: "FiLM: Visual Reasoning with a General Conditioning Layer",
      venue: "AAAI 2018",
      url: "https://arxiv.org/abs/1709.07871",
      note: "Scales and shifts image features according to an instruction; widely used in robot policies.",
    },
    {
      id: 2,
      authors: "Yi Zhou, Connelly Barnes, Jingwan Lu, Jimei Yang, Hao Li",
      year: "2019",
      title: "On the Continuity of Rotation Representations in Neural Networks",
      venue: "CVPR 2019",
      url: "https://arxiv.org/abs/1812.07035",
      note: "Proves that rotation descriptions with at most 4 numbers have jumps, and introduces the continuous 6D form.",
    },
    {
      id: 3,
      authors: "Alexey Dosovitskiy, Lucas Beyer, Alexander Kolesnikov, et al.",
      year: "2021",
      title: "An Image is Worth 16x16 Words: Transformers for Image Recognition at Scale (ViT)",
      venue: "ICLR 2021",
      url: "https://arxiv.org/abs/2010.11929",
      note: "The original transformer for images cut into patches.",
    },
    {
      id: 4,
      authors: "Alec Radford, Jong Wook Kim, Chris Hallacy, et al.",
      year: "2021",
      title: "Learning Transferable Visual Models From Natural Language Supervision (CLIP)",
      venue: "ICML 2021",
      url: "https://arxiv.org/abs/2103.00020",
      note: "Learns to match images and text with a softmax loss over the batch.",
    },
    {
      id: 5,
      authors: "Andrew Jaegle, Felix Gimeno, Andrew Brock, Oriol Vinyals, Andrew Zisserman, Joao Carreira",
      year: "2021",
      title: "Perceiver: General Perception with Iterative Attention",
      venue: "ICML 2021",
      url: "https://arxiv.org/abs/2103.03206",
      note: "Reads large inputs of any kind through a fixed number of learned tokens.",
    },
    {
      id: 6,
      authors: "Michael S. Ryoo, AJ Piergiovanni, Anurag Arnab, Mostafa Dehghani, Anelia Angelova",
      year: "2021",
      title: "TokenLearner: What Can 8 Learned Tokens Do for Images and Videos?",
      venue: "NeurIPS 2021",
      url: "https://arxiv.org/abs/2106.11297",
      note: "Learned masks that reduce 256 or more patches to 8–16 useful tokens.",
    },
    {
      id: 7,
      authors: "Edward J. Hu, Yelong Shen, Phillip Wallis, Zeyuan Allen-Zhu, et al.",
      year: "2022",
      title: "LoRA: Low-Rank Adaptation of Large Language Models",
      venue: "ICLR 2022",
      url: "https://arxiv.org/abs/2106.09685",
      note: "A small low-rank correction of frozen weights, used to fine-tune while keeping what the model knew.",
    },
    {
      id: 8,
      authors: "Xiaohua Zhai, Basil Mustafa, Alexander Kolesnikov, Lucas Beyer",
      year: "2023",
      title: "Sigmoid Loss for Language Image Pre-Training (SigLIP)",
      venue: "ICCV 2023",
      url: "https://arxiv.org/abs/2303.15343",
      note: "An image and text encoder trained pair by pair, often used for high-resolution robot vision.",
    },
    {
      id: 9,
      authors: "Danny Driess, Fei Xia, Mehdi S. M. Sajjadi, Corey Lynch, et al.",
      year: "2023",
      title: "PaLM-E: An Embodied Multimodal Language Model",
      venue: "ICML 2023",
      url: "https://arxiv.org/abs/2303.03378",
      note: "Shows that training on web questions along the way prevents forgetting in robot reasoning tasks.",
    },
    {
      id: 10,
      authors: "Maxime Oquab, Timothée Darcet, Théo Moutakanni, et al.",
      year: "2024",
      title: "DINOv2: Learning Robust Visual Features without Supervision",
      venue: "TMLR 2024",
      url: "https://arxiv.org/abs/2304.07193",
      note: "An encoder trained only on images, with sharp features for parts and geometry.",
    },
    {
      id: 11,
      authors: "Siddharth Karamcheti, Suraj Nair, Ashwin Balakrishna, et al.",
      year: "2024",
      title: "Prismatic VLMs: Investigating the Design Space of Visually-Conditioned Language Models",
      venue: "ICML 2024",
      url: "https://arxiv.org/abs/2402.07865",
      note: "Shows that joined SigLIP and DINOv2 features capture both a wide vocabulary and fine spatial detail.",
    },
    {
      id: 12,
      authors: "Moo Jin Kim, Karl Pertsch, Siddharth Karamcheti, et al.",
      year: "2024",
      title: "OpenVLA: An Open-Source Vision-Language-Action Model",
      venue: "CoRL 2024",
      url: "https://arxiv.org/abs/2406.09246",
      note: "An open 7B policy with SigLIP and DINOv2 vision, trained on OXE and fine-tuned with LoRA.",
    },
    {
      id: 13,
      authors: "Kevin Black, Noah Brown, Danny Driess, Adnan Esmail, et al.",
      year: "2024",
      title: "$\\pi_0$: A Vision-Language-Action Flow Model for General Robot Control",
      venue: "arXiv:2410.24164",
      url: "https://arxiv.org/abs/2410.24164",
      note: "A vision-language model for several cameras, joined to a flow-matching action module.",
    },
    {
      id: 14,
      authors: "Johan Bjorck, Fernando Castañeda, Nikita Cherniadev, et al. (NVIDIA)",
      year: "2025",
      title: "GR00T N1: An Open Foundation Model for Generalist Humanoid Robots",
      venue: "arXiv:2503.14734",
      url: "https://arxiv.org/abs/2503.14734",
      note: "Reports a large gain in following instructions when the VLM is frozen while the action module learns.",
    },
    {
      id: 15,
      authors: "Danny Driess, Jost Tobias Springenberg, Brian Ichter, et al. (Physical Intelligence)",
      year: "2025",
      title: "Knowledge Insulating Vision-Language-Action Models: Train Fast, Run Fast, Generalize Better",
      venue: "arXiv:2505.23705",
      url: "https://arxiv.org/abs/2505.23705",
      note: "Separates the continuous action module from the VLM with a stop-gradient and trains the VLM on discrete tokens.",
    },
    {
      id: 16,
      authors: "Jason Lee, Jiafei Duan, Haoquan Fang, et al. (Ai2)",
      year: "2025",
      title: "MolmoAct: Action Reasoning Models that can Reason in Space",
      venue: "arXiv:2508.07917",
      url: "https://arxiv.org/abs/2508.07917",
      note: "Describes depth and planned image paths with tokens, for policies that can be steered and reason in 3D.",
    },
    {
      id: 17,
      authors: "NVIDIA GEAR Team",
      year: "2025",
      title: "Isaac GR00T N1.5: Upgrading Open Foundation Models for Generalist Humanoid Control",
      venue: "NVIDIA Technical Report",
      note: "With a better, frozen Eagle VLM, simpler connecting layers and more data, success in following instructions on real robots rose from 46.6% to 93.3%.",
    },
  ],
};
