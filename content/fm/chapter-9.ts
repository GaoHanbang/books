import type { Chapter } from "@/lib/types";

// Foundation Models for Robots, Chapter 9.
// Uses String.raw (`r`) so LaTeX backslashes (\text, \theta, \tau, \Sigma) are
// preserved verbatim. Never place a dollar-brace interpolation inside `r` template strings.
const r = String.raw;

export const fmChapter9: Chapter = {
  slug: "chapter-9-3d-digital-twins",
  number: "9",
  title: "Rebuilding the real world in three dimensions",
  summary:
    "How a robot can practise in a copy of a real scene: scenes made of soft ellipsoids, scanned robots and objects that move, finding objects by name, learning mass and friction by pushing, and thousands of simulated copies at once.",
  published: "Nov 29, 2026",
  updated: "Dec 22, 2026",
  futureRef:
    "The geometry and probability in this chapter will last: how soft ellipsoids are described and blended into an image, how they move with a robot, how objects are found by name, and how two uncertain estimates are combined. Programs for surfaces, simulation and appearance change every few months. Return to Fig 9.1 for the images, to Fig 9.4 for objects whose weight cannot be seen, and to Fig 9.6 when you choose a simulated world for a task.",
  introLiterature: {
    summary:
      "Six papers lead through this chapter: scenes made of ellipsoids, surfaces for collisions, a scanned robot, a robot that explores by name, a robot that learns mass and friction, and a program that varies the appearance of a simulation.",
    papers: [
      {
        id: 2,
        authors: "Kerbl, Kopanas, Leimkühler & Drettakis",
        year: "2023",
        title: "3D Gaussian Splatting for Real-Time Radiance Field Rendering",
        venue: "ACM TOG (SIGGRAPH 2023)",
        url: "https://arxiv.org/abs/2308.04079",
        note: "Describes a scene by soft ellipsoids in space instead of a neural network, which makes images fast to compute: 30 to more than 120 per second.",
      },
      {
        id: 4,
        authors: "Guédon & Lepetit",
        year: "2024",
        title: "SuGaR: Surface-Aligned Gaussian Splatting for Efficient 3D Mesh Reconstruction and High-Quality Mesh Rendering",
        venue: "CVPR 2024",
        url: "https://arxiv.org/abs/2311.12775",
        note: "Presses the ellipsoids flat onto the surfaces of objects, so that closed shapes for collisions can be obtained in minutes.",
      },
      {
        id: 6,
        authors: "Qureshi et al.",
        year: "2024",
        title: "SplatSim: Zero-Shot Sim2Real Transfer of RGB Manipulation Policies Using Gaussian Splatting",
        venue: "arXiv:2409.10161",
        url: "https://arxiv.org/abs/2409.10161",
        note: "Attaches scanned ellipsoids to the moving parts of a simulator, so that robot policies that use colour images work on real cameras without further training.",
      },
      {
        id: 11,
        authors: "Nagami et al.",
        year: "2025",
        title: "VISTA: Open-Vocabulary, Task-Relevant Robot Exploration with Online Semantic Gaussian Splatting",
        venue: "arXiv:2507.01125",
        url: "https://arxiv.org/abs/2507.01125",
        note: "Builds a searchable scene of ellipsoids while the robot moves, and plans paths that show new views and the object it is looking for.",
      },
      {
        id: 14,
        authors: "Wang, Tian, Swann, Shorinwa, Wu & Schwager",
        year: "2026",
        title: "Phys2Real: Fusing VLM Priors with Interactive Online Adaptation for Uncertainty-Aware Sim-to-Real Manipulation",
        venue: "ICRA 2026",
        url: "https://arxiv.org/abs/2510.11689",
        note: "Combines guesses about centre of mass and friction from a vision-language model with measurements from touching the object.",
      },
      {
        id: 18,
        authors: "NVIDIA Cosmos Team",
        year: "2025",
        title: "Cosmos World Foundation Model Platform for Physical AI",
        venue: "arXiv:2501.03575",
        url: "https://arxiv.org/abs/2501.03575",
        note: "Presents video world models and Cosmos-Transfer, which gives simulated scenes many different realistic appearances.",
      },
    ],
  },
  sections: [
    {
      paragraphs: [
        r`*Pilots practise engine failures in a simulator before they meet one in the air. The simulator is useful because the cockpit looks right and the aircraft behaves right. A robot needs the same: a practice kitchen that looks like the real one, and a mug that weighs and slides like the real one. In this chapter we build such copies.*`,
      ],
    },
    {
      heading: "What this chapter covers",
      paragraphs: [
        r`Chapters 7 and 8 gave us two kinds of imagined worlds: compact models and video models [18](#ref-18). Both have no explicit geometry. When the camera moves around a full sink, a video model may forget what stands behind the mug, bend straight edges, or let fingers pass through porcelain.`,
r`Classical simulators [17](#ref-17) are the opposite. They compute collisions of rigid bodies thousands of times per second, but their artificial images look so different that a robot trained on them often fails under the light of a real kitchen [16](#ref-16).`,
        r`So we have worlds that look right but behave wrongly, and worlds that behave correctly but look wrong. This chapter combines the strong sides of both. A copy of a real scene that can be used for simulation is called a **digital twin**.`,
        r`You should know Chapters 7 and 8, coordinate systems in space, and the basic idea of reinforcement learning. There are six steps:`,
      ],
      list: [
        r`How to build a scene from a phone film with **3D Gaussian Splatting (3DGS)** [2](#ref-2), [3](#ref-3).`,
        r`How to attach this scene to moving robot parts and closed surfaces [4](#ref-4), [5](#ref-5), as in **SplatSim** [6](#ref-6), **RoboGSim** [7](#ref-7) and **DreMa** [8](#ref-8).`,
        r`How to find objects by name [12](#ref-12), [13](#ref-13) with **LERF** [9](#ref-9), **F3RM** [10](#ref-10) and **VISTA** [11](#ref-11).`,
        r`How to find out mass and friction, which no camera can see, with **Phys2Real** [14](#ref-14), [15](#ref-15).`,
        r`How to practise in **4,096 copies** of the scene at once (Isaac Lab [17](#ref-17), MuJoCo Warp) and vary their appearance with **Cosmos-Transfer** [18](#ref-18).`,
        r`Which kind of simulated world suits which task.`,
      ],
    },
    {
      heading: "1. 3D Gaussian Splatting: a scene from a phone film",
      paragraphs: [
        r`Suppose you want a simulator of a real kitchen without spending three weeks modelling it by hand. An earlier solution was **NeRF** [1](#ref-1). It stores the whole scene in the weights of a neural network. For every pixel the network is asked dozens of times what lies along the line of sight. The images are beautiful, but training takes hours and one image takes seconds. A robot needs thirty to a hundred images per second.`,
        r`**3D Gaussian Splatting** [2](#ref-2) stores the scene differently: as a cloud of soft, half-transparent **ellipsoids**. They are called Gaussians because their density falls off from the centre like the bell curve of Gauss. $N$ of them are placed only where there is something to see:`,
      ],
      equations: [
        r`\mathcal{G}_i = \left(\boldsymbol{\mu}_i,\, \mathbf{R}_i,\, \mathbf{S}_i,\, \alpha_i,\, \mathbf{c}_i\right), \qquad \boldsymbol{\Sigma}_i = \mathbf{R}_i \mathbf{S}_i \mathbf{S}_i^\top \mathbf{R}_i^\top`,
      ],
    },
    {
      paragraphs: [
        r`The first formula lists what is stored for each ellipsoid: the position of its centre $\boldsymbol{\mu}_i \in \mathbb{R}^3$, its rotation $\mathbf{R}_i \in SO(3)$, its size along three axes $\mathbf{S}_i = \operatorname{diag}(s_x, s_y, s_z)$, its opacity $\alpha_i \in [0, 1]$ and its colour $\mathbf{c}_i$. An ellipsoid that is small along one axis is a flat disc, which suits a table top. The colour may depend on the direction of view (described by *spherical harmonics*), so that a glossy mug shines correctly.`,
r`The second formula combines rotation and size into the covariance matrix $\boldsymbol{\Sigma}_i$, which describes the shape. Built in this way, $\boldsymbol{\Sigma}_i$ always describes a real ellipsoid. If the entries of a $3 \times 3$ matrix were changed freely during training, it could become invalid, with negative sizes [2](#ref-2).`,
        r`To draw an image, the ellipsoids are thrown onto the image plane (*splatting*). Each becomes a flat, soft ellipse [3](#ref-3). The transform $\mathbf{W}$ expresses the scene in the coordinates of the camera, and the matrix $\mathbf{J}$ describes how the camera enlarges, shrinks and shears close to the centre of the ellipsoid:`,
      ],
      equations: [
        r`\boldsymbol{\Sigma}'_i = \mathbf{J} \mathbf{W} \boldsymbol{\Sigma}_i \mathbf{W}^\top \mathbf{J}^\top, \qquad C(\mathbf{p}) = \sum_{i=1}^{N} T_i(\mathbf{p})\, \alpha_i(\mathbf{p})\, \mathbf{c}_i, \qquad T_i(\mathbf{p}) = \prod_{j=1}^{i-1} \bigl(1 - \alpha_j(\mathbf{p})\bigr)`,
      ],
    },
    {
      paragraphs: [
        r`$\boldsymbol{\Sigma}'_i$ is the shape of the ellipse on the screen, and $\alpha_i(\mathbf{p})$ its opacity at the pixel $\mathbf{p}$. The second formula adds the colours from front to back. $T_i(\mathbf{p})$, the *transmittance*, is the part of the light that has passed the $i - 1$ ellipsoids in front; the third formula multiplies what each of them lets through.`,
r`Graphics cards can sort and blend the ellipsoids in small tiles of 16×16 pixels at the same time. 3DGS therefore reaches **30 to more than 120 images per second at 1080p**, and it learns a scene from a two-minute phone film in a few minutes [2](#ref-2).`,
        r`**One pixel by hand.** The line of sight meets three ellipsoids. In front is a blue one, $G_1$ ($\alpha_1 = 0.60$, $\mathbf{c}_1 = [0.20, 0.50, 0.95]$), then an amber one, $G_2$ ($\alpha_2 = 0.50$, $\mathbf{c}_2 = [0.90, 0.55, 0.15]$), and last a green one, $G_3$ ($\alpha_3 = 0.80$, $\mathbf{c}_3 = [0.20, 0.80, 0.45]$). At the start $T_1 = 1.00$, so $G_1$ has the weight $w_1 = T_1 \alpha_1 = 0.60$. What remains is $T_2 = 1 - 0.60 = 0.40$, and $G_2$ has $w_2 = 0.40 \times 0.50 = 0.20$. Then $T_3 = 0.40 \times (1 - 0.50) = 0.20$, and $G_3$ has $w_3 = 0.20 \times 0.80 = 0.16$. The rest, $T_4 = 0.04$, comes from the background.`,
r`The sum $w_1 \mathbf{c}_1 + w_2 \mathbf{c}_2 + w_3 \mathbf{c}_3$ gives the colour $[0.332,\; 0.538,\; 0.672]$ in red, green and blue. $G_3$ is the most opaque of the three, but it contributes least, because the two in front have already taken 80% of the light.`,
      ],
    },
    {
      diagram: {
        id: "fm-9-1",
        caption:
          "Turn the scene, choose an ellipsoid and change its length and opacity. On the right you see the ellipses on the screen, the light that is left along the line of sight, and the share of each ellipsoid in the colour of the pixel.",
      },
      expandables: [
        {
          kind: "math",
          title: "Going further: from ellipsoid to ellipse",
          subtitle: "The matrix $\\mathbf{J}$ and how the ellipsoids are learned",
          paragraphs: [
            r`Let $\mathbf{t} = (t_x, t_y, t_z)^\top = \mathbf{W}_{\text{rot}} \boldsymbol{\mu} + \mathbf{t}_{\text{cam}}$ be the centre in camera coordinates, with $t_z > 0$, and $(f_x, f_y)$ the focal lengths. The projection $\pi(\mathbf{t}) = (f_x t_x / t_z,\; f_y t_y / t_z)^\top$ is not linear, so the image of an ellipsoid is not exactly an ellipse. Splatting [3](#ref-3) replaces the projection near $\mathbf{t}$ by its linear approximation. This is the $2 \times 3$ matrix $\mathbf{J}$; the depth is needed only for sorting.`,
            r`For learning, the colour error $\mathcal{L}_{\text{photo}}$ must be traced back to $(\boldsymbol{\mu}_i, \mathbf{q}_i, \mathbf{s}_i, \alpha_i)$. The program does not store a list of all ellipsoids for each pixel. It keeps only the last value $T_{\text{final}}(\mathbf{p})$ and goes **from back to front** through the sorted list. Each earlier value follows from $T_i = T_{i+1} / (1 - \alpha_i(\mathbf{p}))$. The memory per pixel therefore stays constant, $O(1)$. The second formula tells how the colour of the pixel changes with the opacity of one ellipsoid.`,
          ],
          equations: [
            r`\mathbf{J} = \begin{bmatrix} \frac{f_x}{t_z} & 0 & -\frac{f_x t_x}{t_z^2} \\[4pt] 0 & \frac{f_y}{t_z} & -\frac{f_y t_y}{t_z^2} \end{bmatrix}, \qquad \frac{\partial C(\mathbf{p})}{\partial \alpha_i(\mathbf{p})} = T_i(\mathbf{p})\left(\mathbf{c}_i - \frac{\sum_{m > i} T_m \alpha_m \mathbf{c}_m}{T_{i+1}(\mathbf{p})}\right)`,
          ],
          code: {
            language: "python",
            content: `# Exact 2D EWA covariance projection for one 3D Gaussian
def project_cov_2d(Sigma_world, W_rot, t_cam, fx, fy):
    tx, ty, tz = t_cam
    J = np.array([
        [fx / tz, 0.0, -(fx * tx) / (tz * tz)],
        [0.0, fy / tz, -(fy * ty) / (tz * tz)],
    ])
    Sigma_cam = W_rot @ Sigma_world @ W_rot.T
    cov2d = J @ Sigma_cam @ J.T
    cov2d[0, 0] += 0.3  # low-pass anti-aliasing filter (0.3 px^2)
    cov2d[1, 1] += 0.3
    return cov2d`,
          },
        },
        {
          kind: "reading",
          title: "Going further: from images to surfaces",
          subtitle: "NeRF, 3DGS, SuGaR and 2D Gaussian Splatting",
          papers: [
            {
              authors: "Mildenhall, Srinivasan, Tancik, Barron, Ramamoorthi & Ng",
              year: "2020",
              title: "NeRF: Representing Scenes as Neural Radiance Fields for View Synthesis",
              venue: "ECCV 2020",
              url: "https://arxiv.org/abs/2003.08934",
              takeaway: "Showed how a neural network can store a scene and produce new views of it, but computes images slowly.",
            },
            {
              authors: "Kerbl, Kopanas, Leimkühler & Drettakis",
              year: "2023",
              title: "3D Gaussian Splatting for Real-Time Radiance Field Rendering",
              venue: "ACM TOG (SIGGRAPH 2023)",
              url: "https://arxiv.org/abs/2308.04079",
              takeaway: "Replaced the network by ellipsoids that are split, copied and removed during training, and reaches more than 100 images per second.",
            },
            {
              authors: "Guédon & Lepetit",
              year: "2024",
              title: "SuGaR: Surface-Aligned Gaussian Splatting for Efficient 3D Mesh Reconstruction and High-Quality Mesh Rendering",
              venue: "CVPR 2024",
              url: "https://arxiv.org/abs/2311.12775",
              takeaway: "Makes the ellipsoids so flat that they lie on the real surfaces, from which a closed shape can be computed.",
            },
            {
              authors: "Huang, Yu, Chen, Geiger & Gao",
              year: "2024",
              title: "2D Gaussian Splatting for Geometrically Accurate Radiance Fields",
              venue: "SIGGRAPH 2024",
              url: "https://arxiv.org/abs/2403.17888",
              takeaway: "Uses flat discs instead of ellipsoids and obtains more exact surfaces.",
            },
          ],
        },
      ],
    },
    {
      quiz: {
        question:
          "Why does 3DGS learn a rotation $\\mathbf{R}_i$ and three sizes $\\mathbf{S}_i$ instead of the six entries of the symmetric $3 \\times 3$ matrix $\\boldsymbol{\\Sigma}_i$?",
        answer:
          "The matrix must be positive definite ($\\mathbf{v}^\\top \\boldsymbol{\\Sigma}_i \\mathbf{v} > 0$ for every vector $\\mathbf{v}$ except zero). Otherwise it does not describe an ellipsoid. If the six entries were changed freely, one large step could make a size zero or negative, and the exponent in $\\exp(-\\tfrac{1}{2}\\Delta^\\top \\boldsymbol{\\Sigma}^{-1} \\Delta)$ would grow without limit. With $\\boldsymbol{\\Sigma}_i = \\mathbf{R}_i \\mathbf{S}_i \\mathbf{S}_i^\\top \\mathbf{R}_i^\\top$, a unit quaternion for $\\mathbf{R}_i$ and $\\exp(\\cdot)$ for the sizes in $\\mathbf{S}_i$, every step gives a valid ellipsoid.",
      },
    },
    {
      heading: "2. A scanned scene that can move: SplatSim, RoboGSim and DreMa",
      paragraphs: [
        r`A scan of a table is like a statue. If the robot arm is to move, nothing happens, because the ellipsoids do not know whether they belong to the arm or to the table. They are also soft clouds without a surface, so a simulated gripper passes straight through a scanned mug.`,
        r`**SplatSim** [6](#ref-6), **RoboGSim** [7](#ref-7) and **DreMa** [8](#ref-8) solve both problems by connecting the scan to a physics simulator. First the scene is divided into robot parts and objects, with an image segmentation program (SAM-2) or the known geometry of the robot. Then a closed surface $\mathcal{M}_k = (V_k, F_k)$, consisting of corners and faces, is computed for each part $k$, for example with **SuGaR** [4](#ref-4) or **2DGS** [5](#ref-5). Finally, each ellipsoid $i$ is described in the coordinates of its part, $(\boldsymbol{\mu}_i^{\text{loc}}, \boldsymbol{\Sigma}_i^{\text{loc}})$.`,
r`In each step the simulator computes the contacts between the closed surfaces and gives the new position and rotation $(\mathbf{R}_k(\mathbf{q}), \mathbf{t}_k(\mathbf{q}))$ of each part, where $\mathbf{q}$ contains the joint angles. The ellipsoids simply move with their part:`,
      ],
      equations: [
        r`\boldsymbol{\mu}_i(\mathbf{q}) = \mathbf{R}_k(\mathbf{q})\,\boldsymbol{\mu}_i^{\text{loc}} + \mathbf{t}_k(\mathbf{q}), \qquad \boldsymbol{\Sigma}_i(\mathbf{q}) = \mathbf{R}_k(\mathbf{q})\,\boldsymbol{\Sigma}_i^{\text{loc}}\,\mathbf{R}_k(\mathbf{q})^\top`,
      ],
    },
    {
      paragraphs: [
        r`The first formula moves the centre, the second turns the shape. **One ellipsoid on the forearm.** It lies at $\boldsymbol{\mu}_i^{\text{loc}} = [0.30,\; 0,\; 0]^\top\text{ m}$ along the forearm. The joint angles $\mathbf{q}$ put the elbow at $\mathbf{t}_k(\mathbf{q}) = [0.25,\; 0,\; 0.40]^\top\text{ m}$ and raise the forearm by $30^\circ$ ($\cos 30^\circ \approx 0.866$, $\sin 30^\circ = 0.500$).`,
r`Its centre is then at $[0.25 + 0.30(0.866),\; 0,\; 0.40 + 0.30(0.500)]^\top = [0.510,\; 0,\; 0.550]^\top\text{ m}$. No neural network has to imagine where the arm is. The same geometry moves the picture and the collision surface.`,
        r`Now new training examples can be made inside the twin. **DreMa** [8](#ref-8) and **RoboGSim** [7](#ref-7) put a mug in 500 new places, change the camera, and replay or combine demonstrations without further work by people. The result contains realistic images *and* physically correct contacts.`,
r`One limit remains: shadows and reflections are part of the original scan. When an object is moved, they do not change unless the scene is lit or textured anew.`,
      ],
    },
    {
      diagram: {
        id: "fm-9-2",
        caption:
          "Drag the target to move the arm, or drag beside it to turn the view. Press \"Grasp the mug\" and watch how the ellipsoids and the closed surfaces move together.",
      },
      expandables: [
        {
          kind: "math",
          title: "Going further: turning ellipsoids and their colours",
          subtitle: "Why the shape stays valid and how reflections turn with the object",
          paragraphs: [
            r`When part $k$ moves by $(\mathbf{R}_k, \mathbf{t}_k) \in SE(3)$, a rotation and a shift, each point $\mathbf{x}^{\text{loc}}$ goes to $\mathbf{x} = \mathbf{R}_k \mathbf{x}^{\text{loc}} + \mathbf{t}_k$. Put $\mathbf{x}^{\text{loc}} = \mathbf{R}_k^\top(\mathbf{x} - \mathbf{t}_k)$ into the local density $\exp\!\bigl(-\tfrac{1}{2}(\mathbf{x}^{\text{loc}} - \boldsymbol{\mu}_i^{\text{loc}})^\top (\boldsymbol{\Sigma}_i^{\text{loc}})^{-1}(\mathbf{x}^{\text{loc}} - \boldsymbol{\mu}_i^{\text{loc}})\bigr)$. The rule $\boldsymbol{\Sigma}_i = \mathbf{R}_k \boldsymbol{\Sigma}_i^{\text{loc}} \mathbf{R}_k^\top$ follows exactly. The ellipsoid is turned but not distorted.`,
            r`Reflections depend on the direction of view (spherical harmonics of degree $l \ge 1$). When the object turns, one can turn the direction of view into the coordinates of the part, $\mathbf{d}^{\text{loc}} = \mathbf{R}_k^\top \mathbf{d}_{\text{cam}}$, before computing the colour. This is exact and cheaper than turning all colour coefficients.`,
          ],
          equations: [
            r`\left(\mathbf{R}_k \boldsymbol{\Sigma}_i^{\text{loc}} \mathbf{R}_k^\top\right)^{-1} = \mathbf{R}_k \left(\boldsymbol{\Sigma}_i^{\text{loc}}\right)^{-1} \mathbf{R}_k^\top, \qquad \mathbf{c}_i(\mathbf{d}_{\text{cam}}) = \sum_{l=0}^{L}\sum_{m=-l}^{l} \kappa_{i,lm}\, Y_{lm}\!\left(\mathbf{R}_k^\top \mathbf{d}_{\text{cam}}\right)`,
          ],
        },
        {
          kind: "reading",
          title: "Going further: simulators built from scans",
          subtitle: "SplatSim, RoboGSim and DreMa",
          papers: [
            {
              authors: "Qureshi, Garg, Yandun, Held, et al.",
              year: "2024",
              title: "SplatSim: Zero-Shot Sim2Real Transfer of RGB Manipulation Policies Using Gaussian Splatting",
              venue: "arXiv:2409.10161",
              url: "https://arxiv.org/abs/2409.10161",
              takeaway: "Replaces the artificial images of a simulator by a moving scan. Policies trained in this way succeeded in 86.25% of real trials without further training. Policies trained on real data reached 97.5%.",
            },
            {
              authors: "Li et al.",
              year: "2024",
              title: "RoboGSim: A Real2Sim2Real Robotic Gaussian Splatting Simulator",
              venue: "arXiv:2411.11839",
              url: "https://arxiv.org/abs/2411.11839",
              takeaway: "Connects scans with the physics of Isaac Sim and lets the user combine scenes to produce new views, objects and movements.",
            },
            {
              authors: "Barcellona, Zadaianchuk, et al.",
              year: "2025",
              title: "Dream to Manipulate: Compositional World Models Empowering Robot Imitation Learning with Imagination",
              venue: "ICLR 2025",
              url: "https://arxiv.org/abs/2412.14957",
              takeaway: "Combines scans of single objects with the simulator PyBullet and turns one real demonstration into many new arrangements.",
            },
          ],
        },
      ],
    },
    {
      quiz: {
        question:
          "Why can a raw scan of ellipsoids not be used directly as the collision shape in MuJoCo or Isaac Lab?",
        answer:
          "The ellipsoids were trained only to reproduce the colours of images. They are soft, overlap each other, float inside objects and leave holes on hidden sides, and they have no clear surface. A physics simulator needs closed surfaces or a set of convex bodies. Only then can it compute contact points, how deep bodies overlap, friction, and the mass and inertia that belong to a volume, without objects getting stuck or slipping through gaps.",
      },
    },
    {
      heading: "3. Finding objects by name and exploring: LERF, F3RM and VISTA",
      paragraphs: [
        r`A twin that stores only colours can say that something is red and shiny. It does not know that this is a *mug handle* to be grasped, or a *spray nozzle* to be avoided. And if a mobile robot is asked to *find the ladder* in an unknown room, there is no scan yet. It has to build the scene on the way and decide where to look next.`,
        r`**LERF** [9](#ref-9) and **F3RM** [10](#ref-10) solve the first problem. They transfer the features of image models such as CLIP, **SigLIP** [12](#ref-12) or **DINOv2** [13](#ref-13) (Chapter 2) into the scene. Each point or ellipsoid $\mathcal{G}_i$ then has a list of numbers $\mathbf{f}_i \in \mathbb{R}^d$ that describes its meaning.`,
r`A question in words becomes a vector $\mathbf{e}_{\text{text}}$ of the same kind. The cosine similarity $\operatorname{sim}(\mathbf{f}_i, \mathbf{e}_{\text{text}}) = \frac{\mathbf{f}_i^\top \mathbf{e}_{\text{text}}}{\lVert \mathbf{f}_i \rVert \lVert \mathbf{e}_{\text{text}} \rVert}$ tells how well they fit, and so the part is found in space. F3RM [10](#ref-10) could transfer grasps from a few examples with a mug to a kettle it had never seen.`,
        r`**VISTA** [11](#ref-11) solves the second problem on drones and four-legged robots. It builds a searchable scene while images and depth arrive, and divides the space into small cubes (*voxels*) that are occupied, free or not yet seen. For each possible path $\bar{\mathbf{x}} = \{\mathbf{x}_1, \dots, \mathbf{x}_K\}$ it adds two values: how **new** the views are ($G_I$), and how well they **fit the question** ($G_S$):`,
      ],
      equations: [
        r`g_I(\mathbf{d}_x^n) = \frac{1 - \max_j \left(\mathbf{d}_{v,j}^\top \mathbf{d}_x^n\right)}{2}, \qquad G(\bar{\mathbf{x}}) = \sum_{k=1}^{K} \gamma^{K-k}\Bigl(c\, G_I(\mathbf{x}_k) + G_S(\mathbf{x}_k)\Bigr)`,
      ],
    },
    {
      paragraphs: [
        r`The first formula gives $0$ for a direction from which a voxel has already been seen and up to $1$ for the opposite direction. $\mathbf{d}_{v,j}$ are the earlier directions, $\mathbf{d}_x^n$ is the new one. $G_I(x)$ is the average over all rays; voxels not yet seen count $1$. $G_S(x)$ is the average similarity to the question.`,
r`The second formula adds both along the path. $\gamma \in (0, 1]$ gives the points of the path different weights. The factor $c$ says how curious the robot is. It becomes smaller with each new plan $i$: $c \leftarrow \beta^i c$ [11](#ref-11).`,
        r`**Two views compared.** View A shows what may be the handle ($G_S = 0.78$), only $60^\circ$ away from an earlier view ($\cos 60^\circ = 0.50$): $g_I = \frac{1 - 0.50}{2} = 0.25$. View B shows the unknown back, $120^\circ$ away ($\cos 120^\circ = -0.50$, so $g_I = 0.75$), but only the rim of the mug is visible ($G_S = 0.50$).`,
r`At the beginning, with $c = 0.8$, View B is better: $0.8(0.75) + 0.50 = 1.10 > 0.8(0.25) + 0.78 = 0.98$. Later, with $c = 0.2$, View A is better: $0.2(0.25) + 0.78 = 0.83 > 0.2(0.75) + 0.50 = 0.65$. The robot first explores broadly and then looks closely at what it was asked to find.`,
      ],
    },
    {
      diagram: {
        id: "fm-9-3",
        caption:
          "Choose an object and let the robot move to the best position step by step. Blue shows how new a view is, $c \\cdot G_I$; gold shows how well it fits the question, $G_S$.",
      },
      expandables: [
        {
          kind: "reading",
          title: "Going further: scenes that can be asked",
          subtitle: "LERF, F3RM, SigLIP and DINOv2",
          papers: [
            {
              authors: "Kerr, Kim, Goldberg, Kanazawa & Tancik",
              year: "2023",
              title: "LERF: Language Embedded Radiance Fields",
              venue: "ICCV 2023",
              url: "https://arxiv.org/abs/2303.09553",
              takeaway: "Transfers CLIP features of image sections of different sizes into a scene, so that any words can be searched for in it.",
            },
            {
              authors: "Shen, Yang, Yu, Wong, Kaelbling & Isola",
              year: "2023",
              title: "Distilled Feature Fields Enable Few-Shot Language-Guided Manipulation (F3RM)",
              venue: "CoRL 2023",
              url: "https://arxiv.org/abs/2308.07931",
              takeaway: "Combines CLIP for meaning with DINO for exact shape, and transfers grasps to new kinds of objects.",
            },
            {
              authors: "Zhai, Mustafa, Kolesnikov & Beyer",
              year: "2023",
              title: "Sigmoid Loss for Language Image Pre-Training (SigLIP)",
              venue: "ICCV 2023",
              url: "https://arxiv.org/abs/2303.15343",
              takeaway: "Trains images and texts in pairs (Chapter 2) and gives clearer similarities for single parts of an image.",
            },
            {
              authors: "Oquab et al.",
              year: "2024",
              title: "DINOv2: Learning Robust Visual Features without Supervision",
              venue: "TMLR 2024",
              url: "https://arxiv.org/abs/2304.07193",
              takeaway: "Provides features that recognise the same part on different objects, which complements the rougher meaning from CLIP or SigLIP.",
            },
          ],
        },
      ],
    },
    {
      quiz: {
        question:
          "Why does VISTA let its curiosity $c$ become smaller with every new plan ($c \\leftarrow \\beta^i c$, $0 < \\beta < 1$)?",
        answer:
          "At the beginning most of the room is unknown. A large $c$ sends the robot to new views instead of letting it follow weak, accidental matches. When the scene is almost complete and good matches have appeared, a large $c$ would still send it into unimportant corners behind the furniture. If $c$ falls gradually, the robot moves smoothly from exploring to a close look at the object it was asked to find.",
      },
    },
    {
      heading: "4. Phys2Real: learning mass and friction by touch",
      paragraphs: [
        r`Every twin made from images has a gap: **mass, centre of mass and friction cannot be seen.** Take two T-shaped blocks that look the same. One has steel hidden in its crossbar, the other is hollow. Both give the same ellipsoids and the same surface [4](#ref-4).`,
r`If we push both at the stem in a twin that assumes evenly distributed mass, both behave the same. In reality the block with the steel turns sideways, while the simulated block slides straight ahead.`,
        r`**Phys2Real** [14](#ref-14) combines seeing and touching. First, it builds a closed shape from a phone film, with SAM-2, 3DGS and SuGaR; missing sides are completed by symmetry. Second, it trains a policy in 4,096 copies in Isaac Lab [17](#ref-17). In earlier work, *Rapid Motor Adaptation (RMA)* [15](#ref-15), the policy received a list of numbers $\mathbf{z}$ without a known meaning. Here it receives a **physical quantity** $\boldsymbol{\theta}$, for example the position of the centre of mass along the main axis, $\theta \in [-1, +1]$: $\mathbf{a}_t = \pi(\mathbf{o}_t, \hat{\boldsymbol{\theta}}_t)$.`,
r`Third, $M = 10$ small models learn to estimate this quantity from the last 10 steps of contact, $\mathcal{H}_t$. Their average is $\theta_{\text{rma}}$. The uncertainty has two parts: how much the models disagree, and how uncertain each of them is, $\sigma_{\text{rma}}^2 = \sigma_{\text{epistemic}}^2 + \sigma_{\text{aleatoric}}^2$ [14](#ref-14).`,
        r`Before the robot touches the object, a vision-language model looks at it from several sides and gives a first guess with its uncertainty, $(\theta_{\text{vlm}}, \sigma_{\text{vlm}})$. From then on both estimates are combined. The more certain one counts more (*inverse-variance weighting*):`,
      ],
      equations: [
        r`\hat{\theta}_t = \frac{\theta_{\text{vlm}} / \sigma_{\text{vlm}}^2 + \theta_{\text{rma}} / \sigma_{\text{rma}}^2}{1 / \sigma_{\text{vlm}}^2 + 1 / \sigma_{\text{rma}}^2}, \qquad \sigma_{\text{rma}}^2 = \frac{1}{M}\sum_{i=1}^{M}(\theta_i - \theta_{\text{rma}})^2 + \frac{1}{M}\sum_{i=1}^{M}\sigma_i^2`,
      ],
    },
    {
      paragraphs: [
        r`The first formula is the weighted average, the second the uncertainty of the ten models. **With numbers:** the true centre of mass of a T-block with a heavy top is $\theta^* = +0.65$ [14](#ref-14). Before contact the vision-language model guesses $\theta_{\text{vlm}} = +0.10$ with $\sigma_{\text{vlm}} = 0.30$ ($\sigma_{\text{vlm}}^2 = 0.09$). The touch models know nothing yet: $\theta_{\text{rma}} = 0.00$ with $\sigma_{\text{rma}} = 0.90$ ($\sigma_{\text{rma}}^2 = 0.81$). The visual guess gets the weight $w_{\text{vlm}} = \frac{1/0.09}{1/0.09 + 1/0.81} = 0.90$, and the estimate starts near $+0.09$.`,
r`After two pushes the block has turned strongly, and the touch models say $\theta_{\text{rma}} = +0.62$ with $\sigma_{\text{rma}} = 0.10$ ($\sigma_{\text{rma}}^2 = 0.01$). Now $w_{\text{rma}} = \frac{100}{11.11 + 100} = 0.90$, and the estimate $\hat{\theta}_t$ becomes $0.10(0.10) + 0.90(0.62) = +0.568$. In the experiments, success with the heavy top rose from **23%** (training with random masses only) to **57%**, and with the heavy foot from 79% to **100%** [14](#ref-14).`,
      ],
    },
    {
      diagram: {
        id: "fm-9-4",
        caption:
          "Push the object at different heights. If it turns, the push went past the centre of mass. Each push removes some of the 100 possible answers for the centre of mass and the friction.",
      },
      expandables: [
        {
          kind: "math",
          title: "Going further: the physics of a push",
          subtitle: "Why pushes beside the centre reveal the mass, and where the weighting comes from",
          paragraphs: [
            r`A finger gives a body of mass $m$ and moment of inertia $I_z$ a short push $J_x$ at the height $y_{\text{hit}}$. The speed and the rotation change at once; the rotation depends on the lever arm $r = y_{\text{hit}} - y_{\text{CoM}}^*$. Afterwards friction with the coefficient $\mu_f$ slows the body down, with $a_{\text{lin}} = -\mu_f g$ for the sliding movement and in proportion for the rotation.`,
r`A push exactly through the centre of mass ($y_{\text{hit}} = y_{\text{CoM}}^*$) gives no rotation ($\Delta \omega = 0$). A push beside it gives a rotation in proportion to $(y_{\text{hit}} - y_{\text{CoM}}^*)$. In this way 2–4 pushes are enough to find both the centre of mass and $\mu_f$.`,
            r`The weighting follows from probability. Suppose both estimates are independent with normally distributed errors, $\theta_{\text{vlm}} \sim \mathcal{N}(\theta, \sigma_{\text{vlm}}^2)$ and $\theta_{\text{rma}} \sim \mathcal{N}(\theta, \sigma_{\text{rma}}^2)$. We look for the most probable $\theta$, the maximum of $-\frac{(\theta - \theta_{\text{vlm}})^2}{2\sigma_{\text{vlm}}^2} - \frac{(\theta - \theta_{\text{rma}})^2}{2\sigma_{\text{rma}}^2}$. This gives exactly the weighted average $\hat{\theta}_t$. Its variance $\sigma_{\text{post}}^2 = (1/\sigma_{\text{vlm}}^2 + 1/\sigma_{\text{rma}}^2)^{-1}$ is smaller than either of the two.`,
          ],
          equations: [
            r`\Delta v_x = \frac{J_x}{m}, \qquad \Delta \omega = \frac{(y_{\text{hit}} - y_{\text{CoM}}^*) \, J_x}{I_z}, \qquad \frac{1}{\sigma_{\text{post}}^2} = \frac{1}{\sigma_{\text{vlm}}^2} + \frac{1}{\sigma_{\text{rma}}^2}`,
          ],
        },
      ],
    },
    {
      quiz: {
        question:
          "Why does Phys2Real replace the learned numbers $\\mathbf{z}$ of RMA by a quantity with a name, $\\boldsymbol{\\theta}$, such as the position of the centre of mass?",
        answer:
          "Two estimates can be averaged only if they describe *the same quantity*. A vision-language model can look at an image and say that the heavy head puts the centre of mass near $+0.6$ with an uncertainty of $0.3$. It cannot know what the fourth number of a learned list $\\mathbf{z}$ means. With a physical quantity $\\boldsymbol{\\theta}$, the guess from seeing and the measurement from touching can be combined from the first moment.",
      },
    },
    {
      heading: "5. Practising in thousands of copies, with many appearances",
      paragraphs: [
        r`Now the parts can be connected. The full circle from reality to simulation and back is called **Real2Sim2Real**. A two-minute phone film gives ellipsoids and closed surfaces [4](#ref-4), [6](#ref-6). Phys2Real [14](#ref-14) finds mass, centre of mass and friction with a few pushes. Then reinforcement learning can practise a difficult task, such as inserting a part or turning an object, in minutes instead of months.`,
        r`Such speed is possible because the physics runs on the graphics processor (GPU). **NVIDIA Isaac Lab** [17](#ref-17) and **MuJoCo Warp** compute thousands of independent copies of a scene at the same time, without moving data back to the main processor. $4{,}096$ copies with $60\text{ steps per second}$ each give $245{,}760$ steps per second. **50 million practice steps then take about 3.4 minutes.** This counts only the simulation; training the network takes additional time.`,
r`During training one part of the method, the *critic*, may know everything, such as the exact speed of the object and the contact forces. The policy itself sees only what a real robot has: camera, joint sensors and $\hat{\boldsymbol{\theta}}_t$. It can discover ways to recover from mistakes that no person has demonstrated.`,
        r`A policy that uses colour images has one more problem: the sunlight changes, or somebody puts on another tablecloth. Computing 4,096 realistic views in every step needs too much GPU memory, and plain simulated images work only with strong **domain randomization** [16](#ref-16), that is, random colours and lights.`,
r`**Cosmos-Transfer** [18](#ref-18) takes the exact depth, object masks and edges from the simulator and lets a video diffusion model paint many realistic materials, shadows and reflections over the same geometry. It can show a movement in a thousand kitchens, **but it cannot repair wrong contacts**. If the friction is wrong, the robot only learns the wrong thing in more beautiful surroundings.`,
      ],
    },
    {
      diagram: {
        id: "fm-9-5",
        caption:
          "Change the number of images, pushes, copies and appearances. The figure shows holes in the surface, the number of practice steps per second and the success to be expected on the real robot. The success values come from a simple model made for this figure.",
      },
      expandables: [
        {
          kind: "reading",
          title: "Going further: practice on the graphics processor",
          subtitle: "Domain randomization, RMA, Isaac Gym and Cosmos-Transfer",
          papers: [
            {
              authors: "Tobin, Fong, Ray, Schneider, Zaremba & Abbeel",
              year: "2017",
              title: "Domain Randomization for Transferring Deep Neural Networks from Simulation to the Real World",
              venue: "IROS 2017",
              url: "https://arxiv.org/abs/1703.06907",
              takeaway: "Showed that strongly varied textures, light and camera positions make a policy rely on geometry instead of details of the simulator.",
            },
            {
              authors: "Kumar, Fu, Pathak & Malik",
              year: "2021",
              title: "RMA: Rapid Motor Adaptation for Legged Robots",
              venue: "RSS 2021",
              url: "https://arxiv.org/abs/2107.04034",
              takeaway: "Trains a policy first with full knowledge and then lets it estimate this knowledge from recent movements. Phys2Real gives the estimated quantity a physical meaning.",
            },
            {
              authors: "Makoviychuk, Wawrzyniak, Guo, et al.",
              year: "2021",
              title: "Isaac Gym: High Performance GPU-Based Physics Simulation for Robot Learning",
              venue: "NeurIPS Datasets & Benchmarks 2021",
              url: "https://arxiv.org/abs/2108.10470",
              takeaway: "Showed that physics and learning can both stay on one GPU, with more than 4,096 copies at the same time.",
            },
            {
              authors: "NVIDIA Cosmos Team",
              year: "2025",
              title: "Cosmos-Transfer1: Conditional World Generation with Adaptive Multimodal Control",
              venue: "arXiv:2503.14492",
              url: "https://arxiv.org/abs/2503.14492",
              takeaway: "Produces realistic videos from the depth, edges and object masks of a simulator.",
            },
          ],
        },
      ],
    },
    {
      heading: "6. Which simulated world for which task?",
      paragraphs: [
        r`Chapters 7 to 9 have presented four kinds of simulated worlds: classical simulators [17](#ref-17), scanned twins with physics [6](#ref-6), [14](#ref-14), compact world models, and video models [18](#ref-18). None is best for everything.`,
r`Inserting a peg needs contacts exact to less than a millimetre and a great deal of practice. Searching a room by name needs a scene that is built quickly [11](#ref-11). Planning in new scenes suits compact models. Producing realistic training videos suits video models or Cosmos-Transfer [18](#ref-18).`,
      ],
      table: {
        rows: [
          ["Kind of world", "What is stored", "Speed", "Contacts", "Realistic images", "Good for"],
          [
            "Classical simulator (Isaac, MuJoCo)",
            "Exact shapes and joints",
            "$10^4$–$10^6$ steps/s on a GPU ($< 0.1\\text{ ms}$ per step)",
            "**Good** (computed contact and friction)",
            "Poor to medium (needs random colours or Cosmos-Transfer)",
            "Walking, skilled hands, industrial assembly",
          ],
          [
            "Scanned twin (SplatSim, Phys2Real)",
            "Ellipsoids attached to closed surfaces",
            "$10^3$–$10^4$ steps/s; 30–120 images/s",
            "**Good**, once mass and friction are known",
            "**Good** (new views of the real scene)",
            "Handling objects on a table",
          ],
          [
            "Compact model (V-JEPA 2, Dreamer)",
            "A small learned vector $z_t$",
            "About 5–20 ms per prediction",
            "Medium (sudden impacts are blurred)",
            "None",
            "Fast planning, comparing movements",
          ],
          [
            "Video model (Genie, Cosmos, UniPi)",
            "Compressed video images",
            "150 to more than 1,000 ms per clip",
            "Poor to medium (bodies may overlap)",
            "**Very good** (many lights and materials)",
            "Producing data, slow planning",
          ],
        ],
      },
    },
    {
      diagram: {
        id: "fm-9-6",
        caption:
          "Say how important contact, appearance and speed are for your task and see which world fits best. Click a point to compare its four strengths. The values are rough estimates for this comparison.",
      },
    },
    {
      quiz: {
        question:
          "A team wants to train a robot bartender to touch glasses and pour drinks only inside a video model, without a physics simulator and without a scanned twin. Which two problems are most likely at a real bar?",
        answer:
          "First, **contacts**: a video model computes no forces and has no closed surfaces. It produces images that look plausible although two glasses overlap slightly or tip without a cause. The policy learns forces that can break real glasses. Second, **speed and unfamiliar situations**: a clip takes hundreds of milliseconds, far too long for pouring, which needs corrections 50–100 times per second. Small errors of the wrist lead to views that did not occur in the training videos, and without consistent geometry the robot cannot find its way back.",
      },
    },
    {
      heading: "What to remember",
      paragraphs: [
        r`If a task needs correct views from all sides, contacts and thousands of safe trials, images alone are not enough. **3D Gaussian Splatting** [2](#ref-2) builds a scene of soft ellipsoids, $\boldsymbol{\Sigma}_i = \mathbf{R}_i\mathbf{S}_i\mathbf{S}_i^\top\mathbf{R}_i^\top$, from an ordinary film, and draws it 30 to 120 times per second. **SplatSim** [6](#ref-6), **RoboGSim** [7](#ref-7) and **DreMa** [8](#ref-8) attach the ellipsoids to robot parts and closed surfaces, so that the scene can move.`,
r`**LERF** [9](#ref-9), **F3RM** [10](#ref-10) and **VISTA** [11](#ref-11) find objects by name. **Phys2Real** [14](#ref-14) adds mass and friction by combining a guess from the image with a few pushes. **Isaac Lab**, **MuJoCo Warp** and **Cosmos-Transfer** [17](#ref-17), [18](#ref-18) let the robot practise in thousands of copies with different appearances.`,
        r`We still have **two separate systems**: a simulated world and a policy that acts. In an unknown kitchen there is no finished twin. The robot has to act now and at the same time foresee what its hands will do to the scene. **Chapter 10** joins both, the policy and the world model, in one network.`,
      ],
    },
  ],
  references: [
    {
      id: 1,
      authors: "Mildenhall, B., Srinivasan, P. P., Tancik, M., Barron, J. T., Ramamoorthi, R., & Ng, R.",
      year: "2020",
      title: "NeRF: Representing Scenes as Neural Radiance Fields for View Synthesis",
      venue: "ECCV 2020",
      url: "https://arxiv.org/abs/2003.08934",
      note: "Stores a scene in a neural network; for fast images it has been replaced by 3DGS.",
    },
    {
      id: 2,
      authors: "Kerbl, B., Kopanas, G., Leimkühler, T., & Drettakis, G.",
      year: "2023",
      title: "3D Gaussian Splatting for Real-Time Radiance Field Rendering",
      venue: "ACM Transactions on Graphics (SIGGRAPH 2023)",
      url: "https://arxiv.org/abs/2308.04079",
      note: "Introduces scenes of soft ellipsoids and the fast way to draw them.",
    },
    {
      id: 3,
      authors: "Zwicker, M., Pfister, H., van Baar, J., & Gross, M.",
      year: "2002",
      title: "EWA Splatting",
      venue: "IEEE Transactions on Visualization and Computer Graphics (TVCG), 8(3)",
      note: "Derives how a soft ellipsoid becomes a flat ellipse in the image.",
    },
    {
      id: 4,
      authors: "Guédon, A., & Lepetit, V.",
      year: "2024",
      title: "SuGaR: Surface-Aligned Gaussian Splatting for Efficient 3D Mesh Reconstruction and High-Quality Mesh Rendering",
      venue: "CVPR 2024",
      url: "https://arxiv.org/abs/2311.12775",
      note: "Obtains closed surfaces for collisions from flat ellipsoids.",
    },
    {
      id: 5,
      authors: "Huang, B., Yu, Z., Chen, A., Geiger, A., & Gao, S.",
      year: "2024",
      title: "2D Gaussian Splatting for Geometrically Accurate Radiance Fields",
      venue: "SIGGRAPH 2024",
      url: "https://arxiv.org/abs/2403.17888",
      note: "Replaces ellipsoids by flat discs and gives more exact surfaces.",
    },
    {
      id: 6,
      authors: "Qureshi, M. N., Garg, S., Yandun, F., et al.",
      year: "2024",
      title: "SplatSim: Zero-Shot Sim2Real Transfer of RGB Manipulation Policies Using Gaussian Splatting",
      venue: "arXiv:2409.10161",
      url: "https://arxiv.org/abs/2409.10161",
      note: "Connects a simulator with a moving scan, so that policies work on real cameras.",
    },
    {
      id: 7,
      authors: "Li, X., Li, J., Zhang, Z., Zhang, R., et al.",
      year: "2024",
      title: "RoboGSim: A Real2Sim2Real Robotic Gaussian Splatting Simulator",
      venue: "arXiv:2411.11839",
      url: "https://arxiv.org/abs/2411.11839",
      note: "Combines scanned scenes with the physics of Isaac Sim to produce new movements.",
    },
    {
      id: 8,
      authors: "Barcellona, L., Zadaianchuk, A., et al.",
      year: "2025",
      title: "Dream to Manipulate: Compositional World Models Empowering Robot Imitation Learning with Imagination (DreMa)",
      venue: "ICLR 2025",
      url: "https://arxiv.org/abs/2412.14957",
      note: "Produces new arrangements from a single demonstration.",
    },
    {
      id: 9,
      authors: "Kerr, J., Kim, C. M., Goldberg, K., Kanazawa, A., & Tancik, M.",
      year: "2023",
      title: "LERF: Language Embedded Radiance Fields",
      venue: "ICCV 2023",
      url: "https://arxiv.org/abs/2303.09553",
      note: "Makes a scene searchable by any words.",
    },
    {
      id: 10,
      authors: "Shen, W., Yang, G., Yu, A., Wong, J., Kaelbling, L. P., & Isola, P.",
      year: "2023",
      title: "Distilled Feature Fields Enable Few-Shot Language-Guided Manipulation (F3RM)",
      venue: "CoRL 2023",
      url: "https://arxiv.org/abs/2308.07931",
      note: "Combines CLIP and DINO features in space and transfers grasps from a few examples.",
    },
    {
      id: 11,
      authors: "Nagami, K., et al.",
      year: "2025",
      title: "VISTA: Open-Vocabulary, Task-Relevant Robot Exploration with Online Semantic Gaussian Splatting",
      venue: "arXiv:2507.01125",
      url: "https://arxiv.org/abs/2507.01125",
      note: "Builds a searchable scene while moving and chooses the best next view.",
    },
    {
      id: 12,
      authors: "Zhai, X., Mustafa, B., Kolesnikov, A., & Beyer, L.",
      year: "2023",
      title: "Sigmoid Loss for Language Image Pre-Training (SigLIP)",
      venue: "ICCV 2023",
      url: "https://arxiv.org/abs/2303.15343",
      note: "Trains images and texts in pairs; used to find objects by name.",
    },
    {
      id: 13,
      authors: "Oquab, M., Darcet, T., Moutakanni, T., et al.",
      year: "2024",
      title: "DINOv2: Learning Robust Visual Features without Supervision",
      venue: "Transactions on Machine Learning Research (TMLR)",
      url: "https://arxiv.org/abs/2304.07193",
      note: "Learns image features without labels that recognise matching parts.",
    },
    {
      id: 14,
      authors: "Wang, M., Tian, S., Swann, A., Shorinwa, O., Wu, J., & Schwager, M.",
      year: "2026",
      title: "Phys2Real: Fusing VLM Priors with Interactive Online Adaptation for Uncertainty-Aware Sim-to-Real Manipulation",
      venue: "ICRA 2026",
      url: "https://arxiv.org/abs/2510.11689",
      note: "Combines a guess about physics from an image with measurements from touch, weighted by their certainty.",
    },
    {
      id: 15,
      authors: "Kumar, A., Fu, Z., Pathak, D., & Malik, J.",
      year: "2021",
      title: "RMA: Rapid Motor Adaptation for Legged Robots",
      venue: "RSS 2021",
      url: "https://arxiv.org/abs/2107.04034",
      note: "Lets a policy estimate unknown conditions from its recent movements.",
    },
    {
      id: 16,
      authors: "Tobin, J., Fong, R., Ray, A., Schneider, J., Zaremba, W., & Abbeel, P.",
      year: "2017",
      title: "Domain Randomization for Transferring Deep Neural Networks from Simulation to the Real World",
      venue: "IROS 2017",
      url: "https://arxiv.org/abs/1703.06907",
      note: "Introduces training with random colours, lights and camera positions.",
    },
    {
      id: 17,
      authors: "Makoviychuk, V., Wawrzyniak, L., Guo, Y., Lu, M., Storey, K., Macklin, M., Hoeller, D., Rudin, N., Allshire, A., Handa, A., & State, G.",
      year: "2021",
      title: "Isaac Gym: High Performance GPU-Based Physics Simulation for Robot Learning",
      venue: "NeurIPS Datasets & Benchmarks 2021",
      url: "https://arxiv.org/abs/2108.10470",
      note: "Runs thousands of simulated robots at once on a graphics processor; the basis of Isaac Lab.",
    },
    {
      id: 18,
      authors: "NVIDIA Cosmos Team",
      year: "2025",
      title: "Cosmos World Foundation Model Platform for Physical AI (and Cosmos-Transfer1)",
      venue: "arXiv:2501.03575 / arXiv:2503.14492",
      url: "https://arxiv.org/abs/2501.03575",
      note: "Presents video world models and the change of appearance from depth, edges and masks.",
    },
  ],
};
