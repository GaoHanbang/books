import type { Chapter } from "@/lib/types";

const r = String.raw;

export const rrlChapter4_5: Chapter = {
  slug: "chapter-4-5-neural-architectures",
  number: "4.5",
  title: "Choosing a Neural Network for a Robot",
  summary:
    "A network that recognizes cats in photos may fail on a robot. It must be fast, move smoothly, say exactly where things are, remember recent events and cope with broken sensors. This chapter shows which kind of network is good at which of these tasks.",
  published: "Dec 7, 2026",
  updated: "Dec 22, 2026",
  futureRef: r`Sometimes the network itself is the reason for a robot's difficulties. If the motors vibrate, look for sharp corners in the activation functions or for depth without normalization [1](#ref-1), [5](#ref-5). If positions in the image are inexact, look for pooling or for actor gradients that disturb the camera network [7](#ref-7), [8](#ref-8). If a sensor misleads the robot, a short memory or a belief gate can help [9](#ref-9), [12](#ref-12). And if the robot must adapt to new loads or new bodies, a transformer may be worth its place in the $50\text{ Hz}$ loop [15](#ref-15), [16](#ref-16), [18](#ref-18).`,
  introLiterature: {
    summary:
      "Seven works on networks for robots: fast ones for fusion plasma and racing drones, deeper ones that keep learning, camera networks, a gate for bad sensors, and a transformer for a walking humanoid.",
    papers: [
      {
        id: 1,
        authors: "Jonas Degrave, Federico Felici, Jonas Buchli, Michael Neunert, Brendan Tracey, et al.",
        year: "2022",
        title: "Magnetic control of tokamak plasmas through deep reinforcement learning",
        venue: "Nature 602, 414–419",
        note: "A small network controlled a real fusion plasma 10,000 times per second (100 μs per command), trained with the help of a larger critic.",
      },
      {
        id: 2,
        authors: "Elia Kaufmann, Leonard Bauersfeld, Antonio Loquercio, Matthias Müller, Vladlen Koltun, Davide Scaramuzza",
        year: "2023",
        title: "Champion-level drone racing using deep reinforcement learning",
        venue: "Nature 620, 982–987",
        note: "A small camera network that finds the gates, combined with a small and fast control policy, beat human world champions in drone racing.",
      },
      {
        id: 5,
        authors: "Hojoon Lee, Dongyoon Hwang, Donghu Kim, Hyunseung Kim, Jun Jet Tai, et al.",
        year: "2025",
        title: "SimBa: Simplicity Bias for Scaling Up Parameters in Deep Reinforcement Learning",
        venue: "ICLR 2025",
        note: "Showed that normalized inputs (RSNorm), residual blocks with layer normalization and a linear shortcut let RL networks grow without losing effective rank.",
      },
      {
        id: 7,
        authors: "Sergey Levine, Chelsea Finn, Trevor Darrell, Pieter Abbeel",
        year: "2016",
        title: "End-to-End Training of Deep Visuomotor Policies",
        venue: "JMLR 17(39), 1–40",
        note: "Introduced the spatial softmax, which turns the feature maps of a camera network into exact $(x, y)$ positions.",
      },
      {
        id: 8,
        authors: "Denis Yarats, Rob Fergus, Alessandro Lazaric, Lerrel Pinto",
        year: "2022",
        title: "Mastering Visual Continuous Control: Improved Data-Augmented Reinforcement Learning (DrQ-v2)",
        venue: "ICLR 2022",
        note: r`Showed that a shallow camera network with random shifts of $\pm 4\text{ px}$, trained only by the critic, works better for control from images than deep classification networks.`,
      },
      {
        id: 12,
        authors: "Takahiro Miki, Joonho Lee, Jemin Hwangbo, Lorenz Wellhausen, Vladlen Koltun, Marco Hutter",
        year: "2022",
        title: "Learning robust perceptive locomotion for quadrupedal robots in the wild",
        venue: "Science Robotics 7(62), eabk2822",
        note: "Introduced a gate that combines body sensing with a height map, so that the robot can ignore snow, fog and vegetation.",
      },
      {
        id: 15,
        authors: "Ilija Radosavovic, Tete Xiao, Bike Zhang, Trevor Darrell, Jitendra Malik, Koushil Sreenath",
        year: "2024",
        title: "Real-world humanoid locomotion with reinforcement learning",
        venue: "Science Robotics 9(89), eadi9579",
        note: "Trained a transformer on a window of past observations and actions $(o, a)$. The Digit humanoid adapts to new conditions without further training.",
      },
    ],
  },
  sections: [
    {
      paragraphs: [
        "*A sprinter, a watchmaker and a librarian are all skilled, but you would not swap their jobs. Networks are similar. One that sorts photos has all the time it needs, and nobody asks where in the picture the cat was sitting. A robot needs the answer within a few milliseconds, and it needs to know exactly where the cup stands. This chapter matches networks to jobs.*",
      ],
    },
    {
      heading: "What this chapter covers",
      paragraphs: [
        r`So far we have written $\pi_\theta(a \mid s)$ and $Q_\phi(s, a)$ as if any network would do. On real machines the choice matters as much as the algorithm or the reward. Think of a fusion plasma controlled at $10\text{ kHz}$ [1](#ref-1), a drone racing at $120\text{ km/h}$ [2](#ref-2), a four-legged robot in Alpine snow [12](#ref-12) or a humanoid on loose gravel [15](#ref-15).`,
        "Networks for photos are trained under comfortable conditions: fixed correct answers, well-mixed examples and plenty of time. In robot learning the targets keep moving, and successive camera images are almost the same. Standard image networks discard exact positions, sensors deliver wrong values outdoors, and a command may be due within microseconds [5](#ref-5), [7](#ref-7), [8](#ref-8).",
        "We begin with the simplest network, the **multilayer perceptron (MLP)**, and with ways to make it smooth, fast and deep [1](#ref-1), [5](#ref-5), [6](#ref-6). Then come camera networks that keep exact positions [7](#ref-7), [8](#ref-8), and networks with a short memory for feeling the ground [9](#ref-9), [10](#ref-10), [11](#ref-11).",
        "After that we meet a gate that decides whether to trust a sensor [12](#ref-12), [13](#ref-13), [14](#ref-14), and **transformers** that adapt to changes without further training [15](#ref-15), [16](#ref-16), [17](#ref-17). The last section is about one network for robots with different bodies, and it closes with a table for choosing [18](#ref-18).",
      ],
    },
    {
      heading: "1. Smooth, fast and deep: the basic network",
      paragraphs: [
        "An image classifier with 100 layers trains without trouble, yet a plain network with 6 layers can fail on a simple running robot or make its motors rattle. There are two reasons for this, and a third requirement: speed.",
        r`First, **the targets move**. In a photo collection, the right answers $y^*$ stay the same. A critic learns from its own estimates, by minimizing $\|Q_\phi(s,a) - (r + \gamma \max_{a'} Q_{\bar{\phi}}(s',a'))\|^2$, and the data change with every improvement of the policy. The averages kept by batch normalization lag behind. In deep plain networks the **effective rank** falls: many units die or all do the same work, so the network can distinguish fewer and fewer situations [5](#ref-5), [6](#ref-6).`,
        r`The start matters too. With normal start values, the first commands push the motors to their limits. If the last layer starts with weights scaled by $\alpha_{\text{head}} = 0.01$, the first movements are small and learning begins gently [1](#ref-1), [5](#ref-5).`,
        "Second, **corners in the network become jolts in the motor**. The common function `ReLU(z) = max(0, z)` has a corner at zero, so the network's output is made of flat pieces. Whenever the joint crosses from one piece to the next, the slope $\\partial \\pi_\\theta / \\partial s$ jumps, which makes motors rattle and gearboxes warm up. Smooth functions such as `ELU`, `SiLU` and `Tanh` avoid this [4](#ref-4), [9](#ref-9).",
        r`Third, **time is limited**. The computing time $\tau_{\text{fwd}}$ of one command must be clearly shorter than the control period $1 / f_{\text{ctrl}}$. For the hot plasma in a tokamak, a ring-shaped fusion reactor, Degrave et al. [1](#ref-1) needed a new command every $100\,\mu\text{s}$ ($10\text{ kHz}$). Their solution was unequal partners: a small MLP actor with 3 hidden layers that has to finish within $50\,\mu\text{s}$, half of each period, and a larger critic with memory that was used only in simulation.`,
        "The racing drones of Kaufmann et al. (Swift) [2](#ref-2) and Song et al. [3](#ref-3) also fly with small MLP policies, computed on board. Hwangbo et al. [4](#ref-4) used an even smaller network, with 3 smooth hidden layers of 32 units, for another purpose: it imitates the elastic motors of the robot ANYmal inside the simulator.",
        "If a larger network is needed, **SimBa** [5](#ref-5) and **BRO** [6](#ref-6) keep it able to learn. They normalize the inputs with running averages (`RSNorm`), add shortcuts around each block (**residual connections**), and apply **layer normalization** before each block. The three formulas below show the normalized input, one block with its shortcut, and the small start values of the last layer:",
      ],
      equations: [
        r`\hat{s}_t = \frac{s_t - \mu_t}{\sqrt{\sigma_t^2 + \varepsilon}}, \qquad h_{l+1} = h_l + W_2^{(l)} \,\operatorname{SiLU}\!\Big(W_1^{(l)} \,\operatorname{LN}(h_l)\Big), \qquad W_{\text{out}} \sim 0.01 \cdot \text{Orthogonal}`,
      ],
    },
    {
      paragraphs: [
        r`In these formulas, $\mu_t$ and $\sigma_t^2$ are the running mean and variance of the inputs. $\operatorname{LN}(h_l)$ is layer normalization, and $\operatorname{SiLU}(x) = x\,\sigma(x)$ is the smooth function. $W_1^{(l)} \in \mathbb{R}^{4d \times d}$ widens the signal by a factor of four, and $W_2^{(l)} \in \mathbb{R}^{d \times 4d}$ narrows it again. The result is added to $h_l$, so the original signal always has a free path through all $L$ layers. $W_{\text{out}}$ is the last layer with its small start values [5](#ref-5), [6](#ref-6).`,
        r`Now some numbers for the plasma with its limit of $100\,\mu\text{s}$ [1](#ref-1). The times here are an example, because they depend on the computer. If a network with 3 layers needs $35\,\mu\text{s}$, it uses $35\%$ of the period. If one with 10 layers needs $160\,\mu\text{s}$, every command comes too late, however good it is. Without shortcuts, such a deep network is also harder to train [5](#ref-5). The program shows a SimBa-style actor and critic:`,
      ],
      code: {
        language: "python",
        content: `import torch
import torch.nn as nn

class RSNorm(nn.Module):
    """Online running mean/var normalization (SimBa / PPO standard)."""
    def __init__(self, dim: int, eps: float = 1e-5):
        super().__init__()
        self.register_buffer("mean", torch.zeros(dim))
        self.register_buffer("var", torch.ones(dim))
        self.register_buffer("count", torch.tensor(1e-4))
        self.eps = eps

    @torch.no_grad()
    def update(self, x: torch.Tensor):
        b_mean, b_var = x.mean(0), x.var(0, unbiased=False)
        b_n = x.shape[0]
        tot = self.count + b_n
        delta = b_mean - self.mean
        self.mean += delta * b_n / tot
        m_a = self.var * self.count
        m_b = b_var * b_n
        self.var = (m_a + m_b + delta.pow(2) * self.count * b_n / tot) / tot
        self.count = tot

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        if self.training:
            self.update(x)
        return torch.clamp((x - self.mean) / torch.sqrt(self.var + self.eps), -10.0, 10.0)

class PreLNResBlock(nn.Module):
    def __init__(self, d: int, expansion: int = 4):
        super().__init__()
        self.norm = nn.LayerNorm(d)
        self.fc1 = nn.Linear(d, d * expansion)
        self.act = nn.SiLU()   # C-infinity smooth -> zero ReLU torque-derivative kinks
        self.fc2 = nn.Linear(d * expansion, d)

    def forward(self, h: torch.Tensor) -> torch.Tensor:
        return h + self.fc2(self.act(self.fc1(self.norm(h))))

class SimBaActorCritic(nn.Module):
    def __init__(self, obs_dim: int, act_dim: int, d_actor: int = 128, d_critic: int = 512, n_blocks: int = 2):
        super().__init__()
        self.rsnorm = RSNorm(obs_dim)
        self.actor_in = nn.Linear(obs_dim, d_actor)
        self.actor_blocks = nn.Sequential(*[PreLNResBlock(d_actor) for _ in range(n_blocks)])
        self.actor_head = nn.Linear(d_actor, act_dim)
        nn.init.orthogonal_(self.actor_head.weight, gain=0.01)
        nn.init.zeros_(self.actor_head.bias)

        self.critic_in = nn.Linear(obs_dim + act_dim, d_critic)
        self.critic_blocks = nn.Sequential(*[PreLNResBlock(d_critic) for _ in range(n_blocks)])
        self.critic_head = nn.Linear(d_critic, 1)

    def act(self, obs: torch.Tensor) -> torch.Tensor:
        z = self.actor_blocks(self.actor_in(self.rsnorm(obs)))
        return torch.tanh(self.actor_head(z))`,
      },
      expandables: [
        {
          kind: "math",
          title: "Measuring the effective rank, and why the critic may be larger",
          subtitle: "How deep plain networks lose their variety, and why actor and critic can have different sizes",
          paragraphs: [
            r`Collect the outputs of the last layer for $N$ states in a matrix $\Phi \in \mathbb{R}^{N \times d}$. Its singular values $\sigma_1 \ge \sigma_2 \ge \dots \ge \sigma_d \ge 0$ tell how strongly each independent direction is used. The **effective rank** $\operatorname{srank}_\delta$ (formula below) counts how many directions are needed to cover almost everything.`,
            r`In plain networks that learn from their own estimates, $\operatorname{srank}_\delta(\Phi)$ shrinks to a few directions as the depth grows. The critic can then no longer tell fine differences in contact apart. **SimBa** [5](#ref-5) and **BRO** [6](#ref-6) keep it high with layer normalization and shortcuts. Unequal sizes help as well: a critic with $d_{\text{critic}} = 512$ and an actor with $d_{\text{actor}} = 128$, or the large critic of Degrave et al. [1](#ref-1) that stays in the simulator. The critic becomes more accurate without slowing down the robot.`,
          ],
          equations: [
            r`\operatorname{srank}_\delta(\Phi) = \min\!\left\{ k : \frac{\sum_{i=1}^k \sigma_i}{\sum_{j=1}^d \sigma_j} \ge 1 - \delta \right\}`,
          ],
        },
      ],
    },
    {
      diagram: {
        id: "rrl-45-1",
        caption:
          "A network controls one joint. Corners (ReLU) give abrupt torque changes, the smooth function (SiLU) does not. More layers lower the effective rank of the plain network but hardly that of SimBa. More layers also cost time: watch when the bar passes 100 μs for fusion control. The numbers are illustrative.",
      },
    },
    {
      quiz: {
        question:
          "Why did Degrave et al. [1](#ref-1) use a tiny actor with 3 layers together with a much larger critic with memory, and not run the large network on the reactor?",
        answer:
          "There is a new command every 100 μs, and the actor has to finish within half of that time. A small network can meet this limit reliably. The large critic is needed only during training in simulation and is removed before the policy runs on the real machine [1](#ref-1), [5](#ref-5).",
      },
    },
    {
      heading: "2. Camera networks that know where things are",
      paragraphs: [
        "A robot sees the handle of a mug through its camera. A **convolutional network (CNN)**, which slides small filters over the image, is the usual tool. But a standard image classifier contains pooling layers (`MaxPool2d`, `GlobalAvgPool`), and these are built to give the same answer wherever the object is. The network then knows *that* there is a mug, but no longer *where* it is. For grasping, that is the important part.",
        r`Levine et al. [7](#ref-7) introduced the **spatial softmax**, which keeps the position. The last layer gives $C$ maps $A_c \in \mathbb{R}^{H \times W}$, each showing where one kind of feature appears. Every map is turned into probabilities over the image positions $(x_i, y_j) \in [-1, 1]^2$. Their average position $(f_{cx}, f_{cy})$ is the result, like the balance point of a plate with weights on it:`,
      ],
      equations: [
        r`p_{c,ij} = \frac{\exp(A_{c,ij} / \tau)}{\sum_{u=1}^H \sum_{v=1}^W \exp(A_{c,uv} / \tau)}, \qquad (f_{cx}, f_{cy}) = \left( \sum_{i,j} p_{c,ij}\, x_i,\; \sum_{i,j} p_{c,ij}\, y_j \right)`,
      ],
    },
    {
      paragraphs: [
        r`Here $A_{c,ij}$ is the response of map $c$ at place $(i, j)$, and $p_{c,ij}$ is its probability; for each map they add up to $1$. The temperature $\tau > 0$ decides how sharply the strongest place is favoured. The result $(f_{cx}, f_{cy})$ can lie between two pixels [7](#ref-7). A block of $C \times 16 \times 16$ numbers becomes just $2C$ coordinates that are not rounded to the grid.`,
        r`There is a second difficulty: both the actor and the critic want to change the camera network. The actor's gradients are noisy and can spoil the features before the critic has settled. **DrQ-v2** [8](#ref-8) learned control from images with three simple rules. It uses a **shallow CNN with 4 layers** without pooling or batch normalization. It shifts the $84\times 84$ images at random by up to $\pm 4\text{ px}$, so the critic does not cling to single pixels. And it lets **only the critic train the camera network**; the actor receives the features through a stop-gradient $\operatorname{sg}$:`,
      ],
      equations: [
        r`z_t = f_\xi(\operatorname{Shift}_{\pm 4}(I_t)), \qquad \nabla_\xi \mathcal{L}_{\text{critic}}(z_t) \neq 0, \qquad \pi_\theta\!\big(\operatorname{sg}(z_t)\big) \;\; (\text{i.e., } \texttt{z.detach() in actor})`,
      ],
    },
    {
      paragraphs: [
        r`The racing drone Swift [2](#ref-2) goes one step further and keeps images out of the fast control loop. One network finds the corners of the gates in the camera image, and a filter combines them with the motion sensors. A small policy then computes the commands from the estimated state [2](#ref-2), [3](#ref-3). The program shows a spatial softmax and the gradient rule of DrQ-v2:`,
      ],
      code: {
        language: "python",
        content: `import torch
import torch.nn as nn
import torch.nn.functional as F

class SpatialSoftmax(nn.Module):
    """Differentiable sub-pixel 2D keypoint extractor (Levine et al., JMLR 2016)."""
    def __init__(self, height: int, width: int, temperature: float = 1.0):
        super().__init__()
        self.tau = temperature
        pos_y, pos_x = torch.meshgrid(
            torch.linspace(-1.0, 1.0, height),
            torch.linspace(-1.0, 1.0, width),
            indexing="ij",
        )
        self.register_buffer("pos_x", pos_x.reshape(-1))  # (H*W,)
        self.register_buffer("pos_y", pos_y.reshape(-1))  # (H*W,)

    def forward(self, feat: torch.Tensor) -> torch.Tensor:
        B, C, H, W = feat.shape
        attn = F.softmax(feat.view(B, C, H * W) / self.tau, dim=-1)
        exp_x = (attn * self.pos_x).sum(dim=-1)
        exp_y = (attn * self.pos_y).sum(dim=-1)
        return torch.cat([exp_x, exp_y], dim=-1)  # (B, 2*C)

class DrQv2VisualStep(nn.Module):
    """Shallow CNN (stride 2 in the first layer) + critic-only encoder gradient routing (Yarats et al., ICLR 2022)."""
    def __init__(self, in_ch: int = 9, repr_dim: int = 50, act_dim: int = 6):
        super().__init__()
        self.conv = nn.Sequential(
            nn.Conv2d(in_ch, 32, 3, stride=2), nn.ReLU(),
            nn.Conv2d(32, 32, 3, stride=1), nn.ReLU(),
            nn.Conv2d(32, 32, 3, stride=1), nn.ReLU(),
            nn.Conv2d(32, 32, 3, stride=1), nn.ReLU(),
        )
        self.trunk = nn.Sequential(nn.Linear(32 * 35 * 35, repr_dim), nn.LayerNorm(repr_dim), nn.Tanh())

    def actor_features(self, img_aug: torch.Tensor) -> torch.Tensor:
        # Stop-gradient: ONLY critic TD updates train self.conv!
        with torch.no_grad():
            h = self.conv(img_aug).flatten(1)
        return self.trunk(h.detach())`,
      },
      expandables: [
        {
          kind: "reading",
          title: "Three works on seeing for control",
          subtitle: "From exact image positions to a drone that finds its gates",
          papers: [
            {
              authors: "Sergey Levine, Chelsea Finn, Trevor Darrell, Pieter Abbeel",
              year: "2016",
              title: "End-to-End Training of Deep Visuomotor Policies",
              venue: "JMLR 17(39), 1–40",
              takeaway: "Used the spatial softmax $(f_{cx}, f_{cy})$ in place of pooling on a PR2 robot, which inserted pegs and screwed on bottle caps from the images of one camera.",
            },
            {
              authors: "Denis Yarats, Rob Fergus, Alessandro Lazaric, Lerrel Pinto",
              year: "2022",
              title: "Mastering Visual Continuous Control: Improved Data-Augmented Reinforcement Learning (DrQ-v2)",
              venue: "ICLR 2022",
              takeaway: "Random shifts of $\\pm 4\\text{ px}$, a shallow CNN and `z.detach()` for the actor kept the training from images stable on the DeepMind Control tasks.",
            },
            {
              authors: "Elia Kaufmann, Leonard Bauersfeld, Antonio Loquercio, Matthias Müller, Vladlen Koltun, Davide Scaramuzza",
              year: "2023",
              title: "Champion-level drone racing using deep reinforcement learning",
              venue: "Nature 620, 982–987",
              takeaway: "A special network finds the corners of the gates. A Kalman filter combines them with other sensors, so the control policy itself can stay small.",
            },
          ],
        },
      ],
    },
    {
      diagram: {
        id: "rrl-45-2",
        caption:
          "Drag the green object across the 16 × 16 map. With the spatial softmax the estimate follows smoothly, though other bright spots pull it a little aside. With max pooling it jumps from block to block and is right only when the object happens to stand in the middle of a block. Below: when the actor may also change the camera network, the critic's error does not settle. The error curves are simplified models.",
      },
    },
    {
      quiz: {
        question:
          "In DrQ-v2 the actor receives `z.detach()`, so only the critic changes the camera network. Why?",
        answer:
          "The actor changes quickly, and its gradients are noisy and not tied to predicting the reward. If they are blocked, the camera network learns only what helps to predict the value, and its features stay stable [8](#ref-8).",
      },
    },
    {
      heading: "3. Feeling the ground: networks with a short memory",
      paragraphs: [
        r`Now switch the camera off. A robot walks from wet moss to soft mud and then onto ice. Or think of the curling robot Curly, which slides a $20\text{ kg}$ stone over ice whose friction changes with sweeping and temperature [10](#ref-10). At one instant, the joint angles $q_t$ and speeds $\dot{q}_t$ can look the same on mud and on ice. The difference shows in the **recent past**: how far did the movement $(q_t, \dot{q}_t)$ deviate from the command $(q_t^{\text{des}}, a_{t-1})$ over the last $0.3\text{–}1.5\text{ seconds}$ [9](#ref-9), [11](#ref-11)? Finding hidden physical quantities in this way is called **system identification**.`,
        "One solution is a network with an internal memory, such as a **GRU** or **LSTM**. It reads the steps one after the other, which makes training slow. Lee et al. [9](#ref-9) and Kumar et al. (RMA) [11](#ref-11) used a **temporal convolutional network (TCN)** instead. It looks at a fixed window of the past, $(o_{t-H:t}, a_{t-H:t-1})$, all at once. Each layer combines $k$ values that lie $d_l = 2^l$ steps apart, so the distances double from layer to layer. The first formula is one such layer. The second gives the number of steps $R$ that the output can see, its **receptive field**:",
      ],
      equations: [
        r`y_t^{(l)} = \sigma\!\left(\sum_{m=0}^{k-1} W_m^{(l)}\, x_{t - m d_l}^{(l-1)}\right), \qquad R = 1 + \sum_{l=0}^{L-1} (k - 1)\, d_l`,
      ],
    },
    {
      paragraphs: [
        r`The width $k$ is typically $3$ or $5$, and the distances $d_l$ are $1, 2, 4, 8$. A layer uses only values $x_{t - m d_l}^{(l-1)}$ from the present and the past ($\le t$); such a network is called **causal** [9](#ref-9), [11](#ref-11).`,
        r`Let us calculate. With $k = 3$ and $L = 4$ layers with $d = [1, 2, 4, 8]$, the receptive field is $R = 1 + 2(1 + 2 + 4 + 8) = 31\text{ steps}$. Between $31$ samples lie $30$ intervals, so the network sees $0.60\text{ s}$ at $50\text{ Hz}$ or $0.30\text{ s}$ at $100\text{ Hz}$, computed in only 4 passes.`,
        r`Lee et al. [9](#ref-9) used such a network to let ANYmal feel soft ground and slipping feet in snow and streams, without any camera. Won, Müller and Lee [10](#ref-10) estimated the friction $\mu_{\text{ice}}$ of the ice for **Curly**, which won against top human teams. Kumar et al. [11](#ref-11) condensed $50$ steps of body sensing into $8$ numbers $z_t$. They are renewed about $10$ times per second, while the walking policy runs at $100\text{ Hz}$.`,
        "When is a GRU or LSTM still the better choice? When the memory must reach back **without a fixed limit**, for example to a room visited 40 seconds ago. The price is paid in training. A GRU must first read some extra steps to warm up its memory $h_{t-B}$ (**burn-in**), whereas a TCN simply takes a window of data and computes all steps in parallel [9](#ref-9), [11](#ref-11).",
      ],
      expandables: [
        {
          kind: "math",
          title: "Fixed window or endless memory?",
          subtitle: "What each choice costs in training, and what a fixed window cannot see",
          paragraphs: [
            r`For a batch of $B$ sequences of length $H$, a GRU must compute $H$ steps one after another, $h_t = f(h_{t-1}, x_t)$. It also needs $B_{\text{burn}}$ extra steps, because memories stored in the past no longer fit the updated network. A causal TCN computes all $H$ steps in $L = \lceil \log_2 R \rceil$ parallel passes, and nothing in it can become outdated.`,
            r`The weakness of the TCN is its **limited window**. A change that is slower than $R \cdot \Delta t$, such as a battery losing voltage over $5\text{ minutes}$, is invisible to it and shows up as a constant error. A slow additional memory can help [9](#ref-9), [12](#ref-12).`,
          ],
        },
      ],
    },
    {
      diagram: {
        id: "rrl-45-3",
        caption:
          "The upper drawing shows which past steps reach the output; future steps (shaded) are never used. On the right, the estimated friction follows the true value with a short delay after each change of ground. Compare the modes: a single step is hardly enough to tell the ground, 15 steps already help a lot, and 31 steps add little in this example, because the ground changes every 15 to 20 steps. A longer window pays off when the clues are rarer.",
      },
    },
    {
      quiz: {
        question:
          "A robot without camera runs at 50 Hz with a causal TCN of 4 layers, width k = 3 and distances d = [1, 2, 4, 8]. How many steps can it see, and how many seconds is that?",
        answer:
          r`$R = 1 + \sum_{l=0}^{3} (3 - 1)\, d_l = 1 + 2(1 + 2 + 4 + 8) = 31$ steps. At 50 Hz ($\Delta t = 20\text{ ms}$) there are $30$ intervals between these 31 samples, which gives $30 \times 0.02 = 0.60\text{ s}$ of the past [9](#ref-9), [11](#ref-11).`,
      },
    },
    {
      heading: "4. Trust your eyes or your feet?",
      paragraphs: [
        "A robot without a camera notices a step only when its foot hits it. To climb high steps or jump over gaps it must look ahead, with a depth camera or a **LiDAR**, a laser distance sensor. Sensing the surroundings is called **exteroception**, and sensing one's own body **proprioception** [12](#ref-12), [13](#ref-13). The simplest network processes both separately and then puts the results side by side: `cat([MLP(prop), CNN(depth)])`.",
        "Outdoors this often fails within a few metres [12](#ref-12). To a laser, tall grass and falling snow look like solid walls. The simple network always gives the distance sensor the same weight, so the robot steps over obstacles that do not exist, or stops.",
        r`Miki et al. [12](#ref-12) gave ANYmal a **belief gate**. We do something similar in fog: we rely less on our eyes and feel the way with our feet. A GRU keeps a memory of the body, $h_t^{\text{prop}}$. A gate $g_t \in (0, 1)^d$ compares this memory with the features $e_t^{\text{ext}}$ of the distance sensor. If the two contradict each other, the gate closes. The first formula computes the gate, and the second adds only the gated part of the sensor signal:`,
      ],
      equations: [
        r`g_t = \sigma\!\Big(W_g \big[h_t^{\text{prop}},\, e_t^{\text{ext}}\big] + b_g\Big), \qquad b_t = h_t^{\text{prop}} + g_t \odot \phi\!\Big(W_e e_t^{\text{ext}}\Big)`,
      ],
    },
    {
      paragraphs: [
        r`In the formulas, $h_t^{\text{prop}} \in \mathbb{R}^d$ comes from joint angles and motion sensors, which are reliable, and $e_t^{\text{ext}}$ from the noisy height map. The function $\sigma(\cdot)$ gives values between 0 and 1, $\odot$ multiplies entry by entry, and $b_t$ is the combined **belief** that the policy acts on [12](#ref-12).`,
        r`Suppose ANYmal walks into deep snow or knee-high plants. The sensor reports a solid wall of $40\text{ cm}$, but the feet feel flat ground. The gate then falls from about $0.88$ on clear rock to $0.08\text{–}0.18$, and the robot walks by feeling alone. Nobody had to program a detector for faulty sensors [12](#ref-12). Later systems also combine vision and body sensing: ANYmal climbing and jumping in a parkour course [13](#ref-13), and small humanoids playing football [14](#ref-14).`,
      ],
      expandables: [
        {
          kind: "reading",
          title: "Robots that combine seeing and feeling",
          subtitle: "Three works on walking in nature, parkour and football",
          papers: [
            {
              authors: "Takahiro Miki, Joonho Lee, Jemin Hwangbo, Lorenz Wellhausen, Vladlen Koltun, Marco Hutter",
              year: "2022",
              title: "Learning robust perceptive locomotion for quadrupedal robots in the wild",
              venue: "Science Robotics 7(62), eabk2822",
              takeaway: "A teacher learned with perfect terrain maps. A student with a belief gate then learned to ignore snow, fog and dense vegetation.",
            },
            {
              authors: "David Hoeller, Nikita Rudin, Dhionis Sako, Marco Hutter",
              year: "2024",
              title: "ANYmal parkour: Learning agile navigation for quadrupedal robots",
              venue: "Science Robotics 9(88), eadi7566",
              takeaway: "Combined learned perception, several movement skills and a navigation policy to climb high boxes and cross gaps.",
            },
            {
              authors: "Tuomas Haarnoja, Ben Moran, Guy Lever, Sandy H. Huang, et al.",
              year: "2024",
              title: "Learning agile soccer skills for a bipedal robot with deep reinforcement learning",
              venue: "Science Robotics 9(89), eadi8022",
              takeaway: "Combined body sensing with the observed ball and goal for one-against-one football, with quick recovery from falls and dynamic kicks.",
            },
          ],
        },
      ],
    },
    {
      diagram: {
        id: "rrl-45-4",
        caption:
          "A robot climbs stairs while its distance sensor is disturbed by snow, tall grass or a failure. With the gate, the trust in the sensor falls during the disturbance and the foot errors stay small. Without the gate, false obstacles make the robot stumble. This is a simplified model.",
      },
    },
    {
      quiz: {
        question:
          "The belief gate copes with tall grass and snow although nobody programmed a rule for a \"faulty sensor\". How did it learn this?",
        answer:
          r`During training in simulation, the student's sensor data were disturbed on purpose by noise, hidden areas and failures, while the teacher saw the true ground. The gate $g_t = \sigma(W_g[h_t^{\text{prop}}, e_t^{\text{ext}}])$ sees both sources. To act like the teacher, the student had to learn $g_t \to 0$ whenever $e_t^{\text{ext}}$ contradicts what the body feels [12](#ref-12).`,
      },
    },
    {
      heading: "5. Transformers: adapting without further training",
      paragraphs: [
        r`A TCN looks at a fixed window, and a GRU presses the past into one vector $h_t$. A **transformer** keeps the individual past steps and decides for each of them how much attention it deserves. The language models behind chat programs work in this way. In a robot, the "words" are past observations and actions, $(o_{t-K}, a_{t-K}, \dots, o_{t-1}, a_{t-1}, o_t)$.`,
        r`Radosavovic et al. [15](#ref-15) used one to walk outdoors with the full-size humanoid **Digit**. It looks at the last $K = 16$ steps ($0.32\text{ s}$ at $50\text{ Hz}$). Suppose the robot suddenly carries a load, or steps onto an unexpected curb. The transformer looks back at the exact step $(o_k, a_k)$ where the contact did not match the command, and adapts its gait soon after. Its weights do **not change**; this is called **in-context adaptation**.`,
        "The left formula below is attention. Each step compares its question $Q$ with the keys $K$ of all earlier steps and takes a weighted average of their contents $V$. The right one shows a block with a gate, which we need in a moment:",
      ],
      equations: [
        r`\operatorname{Attn}(Q, K, V) = \operatorname{softmax}\!\left(\frac{Q K^\top}{\sqrt{d_k}} + M_{\text{causal}}\right) V, \qquad h_t = \operatorname{LN}(h_{t-1}) \xrightarrow{\text{Attn/MLP}} g_{\text{GRU}}(h_{t-1}, y_t)`,
      ],
    },
    {
      paragraphs: [
        r`$Q, K, V \in \mathbb{R}^{(K+1)\times d_k}$ are computed from the past steps $(o_k, a_k)$. The mask $M_{\text{causal}}$ sets all future entries ($j > i$) to $-\infty$, so step $t$ sees only the steps $0 \dots t$. The block on the right is **GTrXL** [16](#ref-16), a transformer with two changes: layer normalization comes first, and a **gate** $g_{\text{GRU}}$ decides how much each layer may change the signal. At the start the gate lets the signal pass almost unchanged.`,
        "Why are these changes needed? The original transformer normalizes *after* adding the shortcut (`LN(x + Sublayer(x))`, called **post-LN**). This disturbs the free path of the signal, and with the noisy gradients of early reinforcement learning the training can stall or diverge [16](#ref-16). Normalizing inside the branch (**pre-LN**) and gating the changes keeps the path free, so deep transformers can be trained [15](#ref-15), [16](#ref-16).",
        r`A related method works quite differently. The **Decision Transformer (DT)** [17](#ref-17) learns only from recorded data. It receives the reward it should still collect, the **return-to-go** $\hat{R}_t$, together with state and action, $(\hat{R}_t, s_t, a_t)$, and imitates recordings with such a result. This works well if the world is predictable. If chance plays a role, a high result in the recordings may just have been luck. The model then copies risky behaviour as if luck could be repeated [17](#ref-17).`,
      ],
      expandables: [
        {
          kind: "math",
          title: "Why imitating lucky attempts is risky",
          subtitle: "An example with two paths, one safe and one lucky",
          paragraphs: [
            r`A robot can choose between two paths. Path A always gives a reward of $1$. Path B leads into a pit $90\%$ of the time (reward $0$) and gives $+5$ in the remaining $10\%$, so on average only $0.5$. A method that learns true values, such as $Q^*$-learning, chooses path A, because $1.0 > 0.5$.`,
            r`Now ask a **Decision Transformer** [17](#ref-17) for a result of $\hat{R}_0 = +5$. In the recordings, every attempt with $R_0 = +5$ took path B and was lucky. Imitating them, $P(a_t \mid s_t, \hat{R}_t = 5)$, the model chooses path B $100\%$ of the time and earns $0.5$ on average, not $1.0$. Transformers trained by PPO or SAC, such as the one by Radosavovic et al. [15](#ref-15), do not have this problem, because they improve the true average $\mathbb{E}[\sum \gamma^t r_t]$.`,
          ],
        },
      ],
    },
    {
      diagram: {
        id: "rrl-45-5",
        caption:
          "Each row of the triangle is one step, and dark squares show which past steps it attends to. After a sudden load, a ramp or ice, all later steps look back at the moment of the disturbance (gold), and the speed error fades within a few steps. Below: gradients of the gated and the standard network. This is a simplified model.",
      },
    },
    {
      quiz: {
        question:
          "The Digit humanoid picks up a new load and adapts, although its network is not trained further. How is that possible?",
        answer:
          "It was trained in simulation with many different physical conditions, so it had to learn to recognize the present condition from its own recent past. If the last 16 steps (o_k, a_k) show that a command did not have the usual effect, the attention shifts to these steps, and the motor commands change within a few control steps [15](#ref-15).",
      },
    },
    {
      heading: "6. One network for many bodies",
      paragraphs: [
        "All networks so far have a **fixed number of inputs and outputs**: $12$ joints for ANYmal, $16$ motors for Digit, $4$ rotors for Swift. Now imagine a fleet of robots with two, four and six legs, one of them with a jammed knee. The first layer of a normal network, `Linear(obs_dim, d)`, no longer fits as soon as one joint is added or removed.",
        "**Morphology transformers** solve this by treating **each limb as a separate token** $x_j$, like a word in a sentence. Examples are **Amorpheus** by Kurin et al. [18](#ref-18) and **MetaMorph** by Gupta et al. Each token contains the angle, speed and torque of the joint, the length of the limb and the part it is attached to. Attention between the $J$ tokens gives weights $A_{ij}$, which say how strongly limb $i$ takes limb $j$ into account. A sentence may have any length, and in the same way one policy can walk on $2$, $3$, $4$ or $6$ legs and shift the load if one motor fails [18](#ref-18).",
        "The table collects the seven kinds of network of this chapter. To choose one, ask how fast the control loop runs, which sensors there are, and how much computing time is available:",
      ],
      table: {
        rows: [
          [
            "Network",
            "Rate and computing time (rough guide)",
            "Suited to",
            "What is special",
            "Examples and limits",
          ],
          [
            "Plain smooth MLP",
            r`1–10 kHz ($< 0.1\text{ ms}$)`,
            "Compact, complete state",
            "`SiLU`/`Tanh`, last layer starts at $0.01$",
            r`**Tokamak** [1](#ref-1), **motor model** [4](#ref-4); hard to train when deep`,
          ],
          [
            "SimBa / BRO",
            r`200–1000 Hz ($0.3\text{–}1.5\text{ ms}$)`,
            "States with many numbers",
            "`RSNorm`, pre-LN blocks with shortcuts",
            "**SimBa** [5](#ref-5), **BRO** [6](#ref-6); effective rank stays high",
          ],
          [
            "CNN with spatial softmax / DrQ-v2",
            r`50–500 Hz ($1\text{–}4\text{ ms}$)`,
            "Colour or depth images",
            "Exact $(f_x,f_y)$ and `z.detach()`",
            "**PR2** [7](#ref-7), **DrQ-v2** [8](#ref-8), **Swift** [2](#ref-2); avoid `MaxPool`",
          ],
          [
            "Causal TCN",
            r`50–200 Hz ($0.5\text{–}2\text{ ms}$)`,
            "Recent body sensing",
            r`Window of $R=1+\sum(k-1)d_l$ steps`,
            "**ANYmal without camera** [9](#ref-9), **Curly** [10](#ref-10), **RMA** [11](#ref-11)",
          ],
          [
            "CNN and GRU with belief gate",
            r`50–100 Hz ($2\text{–}5\text{ ms}$)`,
            "Body sensing and noisy LiDAR",
            r`Gate $g_t = \sigma(W_g[h_t, e_t])$`,
            "**ANYmal outdoors** [12](#ref-12), **parkour** [13](#ref-13), **football** [14](#ref-14)",
          ],
          [
            "Causal transformer",
            r`20–100 Hz ($3\text{–}8\text{ ms}$)`,
            "Window of past steps $(o_k, a_k)$",
            "Causal mask, pre-LN or **GTrXL** [16](#ref-16)",
            "**Digit** [15](#ref-15); DT is misled by chance [17](#ref-17)",
          ],
          [
            "Morphology transformer",
            r`20–50 Hz ($4\text{–}10\text{ ms}$)`,
            "Bodies with any number $J$ of joints",
            "One token per limb, attention between limbs",
            "**Amorpheus** [18](#ref-18); cost grows as $O(J^2)$",
          ],
        ],
      },
      expandables: [
        {
          kind: "reading",
          title: "Two transformers for changing bodies",
          subtitle: "How one token per limb frees the policy from a fixed number of joints",
          papers: [
            {
              authors: "Vitaly Kurin, Maximilian Igl, Tim Rocktäschel, Wendelin Böhmer, Shimon Whiteson",
              year: "2021",
              title: "My Body is a Cage: the Role of Morphology in Graph-Based Incompatible Control",
              venue: "ICLR 2021 (Amorpheus)",
              takeaway: "Showed that free attention between limbs works better than passing messages only along the connections of the body.",
            },
            {
              authors: "Agrim Gupta, Linxi Fan, Surya Ganguli, Li Fei-Fei",
              year: "2022",
              title: "MetaMorph: Learning Universal Controllers with Transformers",
              venue: "ICLR 2022",
              takeaway: "Trained one transformer on thousands of computer-generated robot bodies, with a description of each limb as input.",
            },
          ],
        },
      ],
    },
    {
      diagram: {
        id: "rrl-45-6",
        caption:
          "Choose a robot body. Thicker lines and darker squares mean that two limbs pay more attention to each other; a lost leg is ignored (red). Then choose the rate of commands and switch the camera on or off. The box below suggests a network from the table. The computing times are examples.",
      },
    },
    {
      quiz: {
        question:
          "One policy should run at 50 Hz on a robot with four legs and on one with six, and keep walking when one leg motor fails. Which network fits, and why not a SimBa MLP?",
        answer:
          r`A morphology transformer such as Amorpheus or MetaMorph [18](#ref-18). It treats each limb as a separate token and computes $J\times J$ attention between the limbs that work. The first layer of a SimBa MLP is a matrix $W \in \mathbb{R}^{d \times \text{obs\_dim}}$. It fits only one number of joints in one fixed order [5](#ref-5).`,
      },
    },
    {
      heading: "What to remember",
      paragraphs: [
        r`The task decides the network. Small smooth MLPs with a gentle start meet limits of up to $10\text{ kHz}$ without rattling [1](#ref-1), [2](#ref-2), [4](#ref-4). SimBa and BRO grow larger by normalization and shortcuts [5](#ref-5), [6](#ref-6). The spatial softmax keeps exact positions, and DrQ-v2 protects the camera network from the actor [7](#ref-7), [8](#ref-8).`,
        "A TCN feels soft ground or ice from the recent past [9](#ref-9), [10](#ref-10), [11](#ref-11). A belief gate ignores a misleading sensor [12](#ref-12), [13](#ref-13). Transformers with gates adapt within a few steps [15](#ref-15), [16](#ref-16), and with one token per limb they work for different bodies [18](#ref-18).",
        "In **Chapter 5** we use these networks in large simulations and take the step to the real robot: with varied physics, with rapid motor adaptation (RMA) and with simulators that can be differentiated.",
      ],
    },
  ],
  references: [
    {
      id: 1,
      authors: "Jonas Degrave, Federico Felici, Jonas Buchli, Michael Neunert, Brendan Tracey, Francesco Carpanese, Timo Ewalds, Roland Hafner, Abbas Abdolmaleki, Diego de las Casas, et al.",
      year: "2022",
      title: "Magnetic control of tokamak plasmas through deep reinforcement learning",
      venue: "Nature 602, 414–419",
      note: "Controlled the coils of a fusion reactor with a small network, 10,000 times per second.",
    },
    {
      id: 2,
      authors: "Elia Kaufmann, Leonard Bauersfeld, Antonio Loquercio, Matthias Müller, Vladlen Koltun, Davide Scaramuzza",
      year: "2023",
      title: "Champion-level drone racing using deep reinforcement learning",
      venue: "Nature 620, 982–987",
      note: "Combined a network that finds the racing gates with a small policy, and won against human champions.",
    },
    {
      id: 3,
      authors: "Yunlong Song, Angel Romero, Matthias Müller, Vladlen Koltun, Davide Scaramuzza",
      year: "2023",
      title: "Reaching the limit in autonomous racing: Optimal control versus reinforcement learning",
      venue: "Science Robotics 8(82), eadg1462",
      note: "Compared learned policies with optimal control in drone racing.",
    },
    {
      id: 4,
      authors: "Jemin Hwangbo, Joonho Lee, Alexey Dosovitskiy, Dario Bellicoso, Vassilios Tsounis, Vladlen Koltun, Marco Hutter",
      year: "2019",
      title: "Learning agile and dynamic motor skills for legged robots",
      venue: "Science Robotics 4(26), eaau5872",
      note: "Learned how the motors of the ANYmal robot respond, and used this model in simulation.",
    },
    {
      id: 5,
      authors: "Hojoon Lee, Dongyoon Hwang, Donghu Kim, Hyunseung Kim, Jun Jet Tai, Kaushik Subramanian, Peter R. Wurman, Jaegul Choo, Peter Stone, Takuma Seno",
      year: "2025",
      title: "SimBa: Simplicity Bias for Scaling Up Parameters in Deep Reinforcement Learning",
      venue: "ICLR 2025",
      note: "Showed that normalized inputs and direct connections allow larger networks in reinforcement learning.",
    },
    {
      id: 6,
      authors: "Michal Nauman, Mateusz Ostaszewski, Krzysztof Jankowski, Piotr Miłoś, Marek Cygan",
      year: "2024",
      title: "Bigger, Regularized, Optimistic: scaling for compute and sample efficient continuous control",
      venue: "NeurIPS 2024 (BRO)",
      note: "Made the critic larger and kept it stable with regularization.",
    },
    {
      id: 7,
      authors: "Sergey Levine, Chelsea Finn, Trevor Darrell, Pieter Abbeel",
      year: "2016",
      title: "End-to-End Training of Deep Visuomotor Policies",
      venue: "Journal of Machine Learning Research (JMLR) 17(39), 1–40",
      note: "Introduced the spatial softmax, which reports where in the image a feature lies.",
    },
    {
      id: 8,
      authors: "Denis Yarats, Rob Fergus, Alessandro Lazaric, Lerrel Pinto",
      year: "2022",
      title: "Mastering Visual Continuous Control: Improved Data-Augmented Reinforcement Learning",
      venue: "ICLR 2022 (DrQ-v2)",
      note: "Made learning from images stable with small random shifts and by training the image network only through the critic.",
    },
    {
      id: 9,
      authors: "Joonho Lee, Jemin Hwangbo, Lorenz Wellhausen, Vladlen Koltun, Marco Hutter",
      year: "2020",
      title: "Learning quadrupedal locomotion over challenging terrain",
      venue: "Science Robotics 5(47), eabc5986",
      note: "Recognized the ground from the recent past of the legs, without cameras.",
    },
    {
      id: 10,
      authors: "Dong-Ok Won, Klaus-Robert Müller, Seong-Whan Lee",
      year: "2020",
      title: "An adaptive deep reinforcement learning framework enables curling robots with human-like performance in real-world conditions",
      venue: "Science Robotics 5(46), eabb9764",
      note: "Estimated how the friction of the ice changed during a game of curling.",
    },
    {
      id: 11,
      authors: "Ashish Kumar, Zipeng Fu, Deepak Pathak, Jitendra Malik",
      year: "2021",
      title: "RMA: Rapid Motor Adaptation for Legged Robots",
      venue: "Robotics: Science and Systems (RSS) 2021",
      note: "Estimated the properties of the robot and the ground from its last 50 steps.",
    },
    {
      id: 12,
      authors: "Takahiro Miki, Joonho Lee, Jemin Hwangbo, Lorenz Wellhausen, Vladlen Koltun, Marco Hutter",
      year: "2022",
      title: "Learning robust perceptive locomotion for quadrupedal robots in the wild",
      venue: "Science Robotics 7(62), eabk2822",
      note: "Combined what the robot sees with what it feels, and noticed when the picture of the ground was wrong.",
    },
    {
      id: 13,
      authors: "David Hoeller, Nikita Rudin, Dhionis Sako, Marco Hutter",
      year: "2024",
      title: "ANYmal parkour: Learning agile navigation for quadrupedal robots",
      venue: "Science Robotics 9(88), eadi7566",
      note: "Extended this to climbing and jumping over obstacles.",
    },
    {
      id: 14,
      authors: "Tuomas Haarnoja, Ben Moran, Guy Lever, Sandy H. Huang, Dhruva Tirumala, Jan Humplik, Markus Wulfmeier, Saran Tunyasuvunakool, Noah Y. Siegel, Roland Hafner, et al.",
      year: "2024",
      title: "Learning agile soccer skills for a bipedal robot with deep reinforcement learning",
      venue: "Science Robotics 9(89), eadi8022",
      note: "Taught a small humanoid robot to play football one against one and to stand up after a fall.",
    },
    {
      id: 15,
      authors: "Ilija Radosavovic, Tete Xiao, Bike Zhang, Trevor Darrell, Jitendra Malik, Koushil Sreenath",
      year: "2024",
      title: "Real-world humanoid locomotion with reinforcement learning",
      venue: "Science Robotics 9(89), eadi9579",
      note: "Let a transformer adapt to a real humanoid robot from the history of observations and actions.",
    },
    {
      id: 16,
      authors: "Emilio Parisotto, Francis Song, Jack Rae, Razvan Pascanu, Caglar Gulcehre, Siddhant Jayakumar, Max Jaderberg, Raphael Lopez Kaufman, Aidan Clark, Seb Noury, Matthew Botvinick, Nicolas Heess, Raia Hadsell",
      year: "2020",
      title: "Stabilizing Transformers for Reinforcement Learning",
      venue: "ICML 2020 (GTrXL)",
      note: "Changed the transformer so that it can be trained stably with reinforcement learning.",
    },
    {
      id: 17,
      authors: "Lili Chen, Kevin Lu, Aravind Rajeswaran, Kimin Lee, Aditya Grover, Misha Laskin, Pieter Abbeel, Aravind Srinivas, Igor Mordatch",
      year: "2021",
      title: "Decision Transformer: Reinforcement Learning via Sequence Modeling",
      venue: "NeurIPS 2021",
      note: "Treated decisions as a sequence that is continued so that it fits a desired reward.",
    },
    {
      id: 18,
      authors: "Vitaly Kurin, Maximilian Igl, Tim Rocktäschel, Wendelin Böhmer, Shimon Whiteson",
      year: "2021",
      title: "My Body is a Cage: the Role of Morphology in Graph-Based Incompatible Control",
      venue: "ICLR 2021 (Amorpheus)",
      note: "Treated every limb as a word in a sentence, so that one network can control different bodies.",
    },
  ],
};
