import type { Chapter } from "@/lib/types";

const r = String.raw;

export const rrlChapter10: Chapter = {
  slug: "chapter-10-real-world-rl",
  number: "10",
  title: "Learning on a Real Robot",
  summary:
    "A real robot arm can learn to insert a memory module in an hour or two. This chapter explains what makes that possible: a safe low-level controller, people who help at the right moment, a learned judge of success, a robot that tidies up after itself, and small corrections on top of an existing controller.",
  published: "Dec 9, 2026",
  updated: "Dec 22, 2026",
  futureRef:
    "Five parts work together when a real robot learns [1](#ref-1), [2](#ref-2): (1) a finished network for the images that is no longer trained, (2) RLPD with half old and half new data and LayerNorm, (3) a controller that limits the force 1,000 times per second, (4) a judge of success that is corrected when it is wrong, and (5) a way to begin again, alone or with human help. Come back to this list when an experiment on a real robot does not work; often one of the five is missing.",
  introLiterature: {
    summary:
      "Seven works about learning on real robots: fast learning within an hour or two, learned rewards, learning without human resets, small corrections, and a choice of actions that makes contact safe.",
    papers: [
      {
        id: 1,
        authors: "Jianlan Luo, Zheyuan Hu, Charles Xu, You Liang Tan, Jacob Berg, Chelsea Finn, Sergey Levine",
        year: "2024",
        title: "SERL: A Software Suite for Sample-Efficient Robotic Reinforcement Learning",
        venue: "ICRA 2024",
        url: "https://arxiv.org/abs/2401.16013",
        note: "Combined RLPD, a finished image network, a learned judge of success and a soft, safe controller. Real robots learned to insert circuit boards and route cables in 15 to 60 minutes.",
      },
      {
        id: 2,
        authors: "Jianlan Luo, Charles Xu, Jeffrey Wu, Sergey Levine",
        year: "2024",
        title: "Precise and Dexterous Robotic Manipulation via Human-in-the-Loop Reinforcement Learning (HIL-SERL)",
        venue: "arXiv:2410.21845",
        url: "https://arxiv.org/abs/2410.21845",
        note: r`Added human corrections during practice and a judge that learns from its mistakes. Precise assembly tasks reached almost $100\%$ success within 1 to 2.5 hours.`,
      },
      {
        id: 3,
        authors: "Philip J. Ball, Laura Smith, Ilya Kostrikov, Sergey Levine",
        year: "2023",
        title: "Efficient Online Reinforcement Learning with Offline Data (RLPD)",
        venue: "ICML 2023",
        url: "https://arxiv.org/abs/2302.02948",
        note: "The learning method behind both systems: half old and half new data, and a critic that stays stable with many updates.",
      },
      {
        id: 4,
        authors: "Tobias Johannink, Shikhar Bahl, Ashvin Nair, Jianlan Luo, Avinash Kumar, Matthias Loskyll, Juan Aparicio Ojea, Eugen Solowjow, Sergey Levine",
        year: "2019",
        title: "Residual Reinforcement Learning for Robot Control",
        venue: "ICRA 2019",
        url: "https://arxiv.org/abs/1812.03201",
        note: "Kept an existing controller and learned only a small correction, for example for inserting parts and sliding objects.",
      },
      {
        id: 8,
        authors: "Avi Singh, Larry Yang, Kristian Hartikainen, Chelsea Finn, Sergey Levine",
        year: "2019",
        title: "End-to-End Robotic Reinforcement Learning without Reward Engineering (VICE)",
        venue: "RSS 2019",
        url: "https://arxiv.org/abs/1904.07854",
        note: "Learned to recognize success from pictures of the goal, and used the robot's own mistaken successes as counterexamples.",
      },
      {
        id: 9,
        authors: "Benjamin Eysenbach, Shixiang Gu, Julian Ibarz, Sergey Levine",
        year: "2018",
        title: "Leave No Trace: Learning to Reset for Safe and Autonomous Reinforcement Learning",
        venue: "ICLR 2018",
        url: "https://arxiv.org/abs/1711.06782",
        note: "Trained a second policy that brings everything back to the start, and a warning that stops the robot before something cannot be undone.",
      },
      {
        id: 18,
        authors: "Roberto Martín-Martín, Michelle A. Lee, Rachel Gardner, Silvio Savarese, Jeannette Bohg, Animesh Garg",
        year: "2019",
        title: "Variable Impedance Control in End-Effector Space: An Action Space for Reinforcement Learning in Contact-Rich Tasks",
        venue: "IROS 2019",
        url: "https://arxiv.org/abs/1906.08880",
        note: "Compared several kinds of actions for tasks with contact, and found that controlling the softness of the hand works best.",
      },
    ],
  },
  sections: [
    {
      paragraphs: [
        "*Think of someone learning to plug a memory module into a computer. A colleague stands next to them, says little, and guides their hand when it goes wrong. After an hour they can do it alone. A robot arm can learn the same task in an hour or two, on a real table, if it gets the same kind of help.*",
      ],
    },
    {
      heading: "What this chapter covers",
      paragraphs: [
        "Simulation is a good teacher for walking. It is a poorer one for assembly. A flexible cable that slides into a connector, a memory module that snaps into its clips, or two gears that must mesh are hard to simulate exactly [1](#ref-1), [2](#ref-2), [13](#ref-13). Friction changes, cables become stiffer in the cold, and a gap of 0.3 mm decides between success and failure. So it can be better to learn on the real robot.",
        "This has four difficulties. Time cannot be sped up, since one attempt takes seconds. The robot can break, for example when it pushes with 40 N. Nobody tells it whether it succeeded. And after each failed attempt somebody has to tidy the table; this is called the **reset** [10](#ref-10), [14](#ref-14).",
        "We begin with **SERL** and **HIL-SERL**, two systems that learn on real arms within one or two hours [1](#ref-1), [2](#ref-2). They build on RLPD from Chapter 9 [3](#ref-3). Section 2 looks at the learned judge of success and how a robot can deceive it [8](#ref-8). In Section 3 the robot tidies up for itself and turns back before something falls [9](#ref-9), [11](#ref-11), [12](#ref-12).",
        "Section 4 adds small learned corrections to an existing controller [4](#ref-4), [5](#ref-5), [6](#ref-6), [7](#ref-7). Section 5 explains how the force of the arm is limited [18](#ref-18). Section 6 asks how many robots one person can look after [13](#ref-13), [14](#ref-14). You should know the ideas of critic, demonstration and replay buffer from Chapters 3 and 9.",
      ],
    },
    {
      heading: "1. An hour or two of practice",
      paragraphs: [
        "An early success on real arms was **QT-Opt** [14](#ref-14). Seven robots practised grasping for 800 hours in total, with $580{,}000$ attempts. **SERL** (a software suite for sample-efficient robotic reinforcement learning) [1](#ref-1) needs **15 to 60 minutes per task**. **HIL-SERL** (the same with a human in the loop) [2](#ref-2) learns harder tasks in 1 to 2.5 hours. How can the time become several hundred times shorter?",
        "The learner no longer has to discover everything at once: how to see, how to move, how hard to push and how to insert. The work is divided into four parts. They run at the same time, some on the computer that learns and some on the one that moves the robot:",
      ],
      list: [
        "**A finished network for the images.** Cameras at the wrist and at the side look at the scene. A network trained earlier, such as ResNet-10 or DINOv2, turns each picture into 128 numbers [1](#ref-1), [17](#ref-17). It is frozen, which means that it is not changed any more. This keeps the learning stable.",
        "**RLPD as the learner** [3](#ref-3). The method SAC from Chapter 3 learns from batches with $50/50$ old and new data, $\\mathcal{D}_{\\text{demo}}$ and $\\mathcal{D}_{\\text{on}}$. It uses `LayerNorm` in every layer of the critic, a group of 10 critics, and $G \\in [4, 10]$ updates per step of the robot.",
        r`**A soft and safe controller** [1](#ref-1), [18](#ref-18). Ten times per second, the policy only proposes a small movement of the hand, $(\Delta x, \Delta y, \Delta z, \Delta \text{rot})$. A controller below it works 1,000 times per second, keeps the hand inside an allowed box and the force below a limit, for example $15\text{ N}$. Section 5 explains it.`,
        r`**Help from a person** [2](#ref-2). When the robot hesitates or is about to collide, a person takes over with a SpaceMouse, a small knob that can be pushed and turned in all directions. Every step under human control is also stored in $\mathcal{D}_{\text{demo}}$.`,
      ],
    },
    {
      paragraphs: [
        r`Why not simply imitate the corrections? Methods such as **HG-DAgger** do this [15](#ref-15), [16](#ref-16). But once the robot succeeds in $85\%$ of the attempts, the person hardly needs to help, so there is little left to imitate. The way from $85\%$ to $99.5\%$ consists of tiny adjustments of force that the robot has to find by its own practice.`,
        r`HIL-SERL uses both sources. The robot's own attempts go into the buffer $\mathcal{D}_{\text{on}}$, and human help also goes into $\mathcal{D}_{\text{demo}}$ [2](#ref-2). The rule for one step $t$ is:`,
      ],
      equations: [
        r`\text{Buffer}(s_t, a_t^{\text{exec}}, r_t, s_{t+1}) \longrightarrow \begin{cases} \mathcal{D}_{\text{demo}} \cup \mathcal{D}_{\text{on}} & \text{if } \text{human intervened at } t \; (a_t^{\text{exec}} = a_t^{\text{human}}) \\ \mathcal{D}_{\text{on}} & \text{if autonomous } (a_t^{\text{exec}} = \pi_\theta(s_t)) \end{cases}`,
      ],
    },
    {
      paragraphs: [
        r`In words: a step guided by a person goes into both buffers, and a step chosen by the robot only into its own. Here $s_t$ is the state, $r_t$ the reward, and $a_t^{\text{exec}}$ the movement that was really carried out. It is the human command $a_t^{\text{human}}$ while the person holds the knob, and the choice of the policy $\pi_\theta$ otherwise. In this way, each batch shows good human recoveries next to the robot's own latest mistakes [2](#ref-2), [3](#ref-3).`,
        r`Let us count for an example, a run of 60 minutes with 10 steps per second ($10\text{ Hz}$). An attempt lasts about $8\text{ s}$, which is $80$ steps. If the arm moves for 45 of the 60 minutes ($2{,}700\text{ s}$), it collects $27{,}000$ steps, or about $330$ attempts.`,
        r`The human share is small: $20$ demonstrations at the beginning ($1{,}600$ steps) and $15$ short corrections ($450$ steps) in the first 15 minutes. With $G = 8$, the learner would make $216{,}000$ updates in this time. With numbers of this size, SERL and HIL-SERL reach success rates close to $100\%$ on tasks such as inserting a circuit board [1](#ref-1), [2](#ref-2).`,
      ],
      expandables: [
        {
          kind: "reading",
          title: "From 800 hours to an hour or two",
          subtitle: "Four works that show how learning on real robots became faster",
          papers: [
            {
              authors: "Dmitry Kalashnikov, Alex Irpan, Peter Pastor, Julian Ibarz, et al.",
              year: "2018",
              title: "QT-Opt: Scalable Deep Reinforcement Learning for Vision-Based Robotic Manipulation",
              venue: "CoRL 2018",
              url: "https://arxiv.org/abs/1806.10293",
              takeaway: "Showed that a real robot can learn to grasp directly from camera images. It took 580,000 grasps with 7 arms and 800 robot hours.",
            },
            {
              authors: "Henry Zhu, Justin Yu, Abhishek Gupta, Dhruv Shah, Kristian Hartikainen, et al.",
              year: "2020",
              title: "The Ingredients of Real World Robotic Reinforcement Learning",
              venue: "ICLR 2020",
              url: "https://arxiv.org/abs/2004.12570",
              takeaway: "Asked why learning on real robots often gets stuck, and named what is needed: safe limits, practice without resets, and good image features.",
            },
            {
              authors: "Jianlan Luo, Zheyuan Hu, Charles Xu, You Liang Tan, Jacob Berg, Chelsea Finn, Sergey Levine",
              year: "2024",
              title: "SERL: A Software Suite for Sample-Efficient Robotic Reinforcement Learning",
              venue: "ICRA 2024",
              url: "https://arxiv.org/abs/2401.16013",
              takeaway: "Put RLPD, a frozen image network, a learned judge and a soft controller together, and learned real contact tasks in 15 to 60 minutes.",
            },
            {
              authors: "Jianlan Luo, Charles Xu, Jeffrey Wu, Sergey Levine",
              year: "2024",
              title: "Precise and Dexterous Robotic Manipulation via Human-in-the-Loop Reinforcement Learning (HIL-SERL)",
              venue: "arXiv:2410.21845",
              url: "https://arxiv.org/abs/2410.21845",
              takeaway: r`Reached almost $100\%$ in tasks such as assembling parts of a computer, plugging in USB and fitting a timing belt with two arms, thanks to human help and a judge that is corrected.`,
            },
          ],
        },
      ],
    },
    {
      diagram: {
        id: "rrl-10-1",
        caption:
          "Press inside the left panel and drag the arm to the slot, or click \"Help for a moment\". Your steps go into the first collection, and the success curve rises faster than when the robot practises alone. This is a simplified model in which an hour passes quickly.",
      },
    },
    {
      quiz: {
        question:
          "A person takes over for a moment. Why should the buffer store exactly the human movement, and not a mixture of half the human command and half the robot's wrong one?",
        answer:
          r`A mixture would be stored in $\mathcal{D}_{\text{demo}}$ as if it were a good example, although half of it was wrong. The critic and the policy would learn from it. If the clean command $a_t^{\text{human}}$ is carried out and stored, half of every batch shows how to recover correctly [2](#ref-2), [3](#ref-3).`,
      },
    },
    {
      heading: "2. A learned judge of success",
      paragraphs: [
        "In simulation, a reward takes one line of code: read `peg_tip_z < -0.02` and you know that the peg is in the hole. On a real table nobody knows the exact position of a cable, a shirt or a small latch. The robot has only its cameras.",
        r`So SERL and HIL-SERL train a judge, called a **reward classifier**. It looks at the camera images $o_t$ and gives a number between 0 and 1, $R_\varphi(o_t) = \sigma(f_\varphi(o_t))$, which says how much the scene looks like success. It learns from two sets of pictures: some of the goal ($\mathcal{D}_+$, $y = 1$) and some without success ($\mathcal{D}_-$, $y = 0$) [1](#ref-1), [2](#ref-2), [8](#ref-8). Training makes the following number small:`,
      ],
      equations: [
        r`\mathcal{L}_{\text{rew}}(\varphi) = -\mathbb{E}_{o \sim \mathcal{D}_+} \big[\log R_\varphi(o)\big] - \mathbb{E}_{o \sim \mathcal{D}_- \cup \mathcal{D}_{\text{neg}}^{\text{mined}}} \big[\log (1 - R_\varphi(o))\big]`,
      ],
    },
    {
      paragraphs: [
        r`The first part demands a high value for pictures of success, the second a low value for all others. $\mathcal{D}_+$ contains 100–200 pictures of the finished task and $\mathcal{D}_-$ pictures of failures from the beginning. The third set, $\mathcal{D}_{\text{neg}}^{\text{mined}}$, grows during practice, as we will see. If the judge gives more than a threshold, for example $\tau_R = 0.85$, the robot receives the reward 1, otherwise 0.`,
        r`The robot does not want to insert the module. It wants the reward. So it searches for *any* view for which the judge says more than $0.85$ [8](#ref-8). Perhaps the module hovers $3\text{ mm}$ above the slot and looks inserted from above. Perhaps a finger covers the side camera. Then the judge gives $0.94$ although the real success is $0\%$. This is a **false positive**, and the robot will stay there.`,
        r`The remedy was used in **VICE** [8](#ref-8) and in **HIL-SERL** [2](#ref-2). When a person sees that the robot deceives the judge, one key press adds these pictures to $\mathcal{D}_{\text{neg}}^{\text{mined}}$, as examples without success. After about 20 training steps the judge gives only about $0.02$ for this view, and the robot has to look for the real goal. This is called **active negative mining**.`,
      ],
      expandables: [
        {
          kind: "math",
          title: "Why the judge can be deceived",
          subtitle: "It has no experience with views that are missing from its training pictures",
          paragraphs: [
            r`Let $p_+(o)$ and $p_-(o)$ say how often a view $o$ occurs among the pictures with and without success. A trained judge gives approximately $R_\varphi(o) \approx \frac{p_+(o)}{p_+(o) + p_-(o)}$. For a view that never occurred among the failures, $p_-(o) \approx 0$. Then a slight similarity to the goal is enough for $R_\varphi(o) \to 1$.`,
            r`A robot that maximizes $\mathbb{E}_{\pi}[R_\varphi(o)]$ moves exactly towards such views. Let $d_\pi(o)$ say how often the robot visits them. If its own failures are added to $\mathcal{D}_{\text{neg}}^{\text{mined}}$, the pictures without success become $p_-(o) + \lambda \, d_\pi(o)$, where $\lambda$ says how many new pictures are added. The formula below shows the effect: where the robot often goes without success, the value falls. Only the real goal keeps a high value [8](#ref-8).`,
          ],
          equations: [
            r`R_\varphi^*(o) = \frac{p_+(o)}{p_+(o) + p_-(o) + \lambda \, d_\pi(o)} \xrightarrow{\text{neg. mining}} \text{peaks strictly on } \text{supp}(\mathcal{D}_+)`,
          ],
        },
      ],
    },
    {
      diagram: {
        id: "rrl-10-2",
        caption:
          "The robot moves to where the judge promises a reward, and at first it is deceived. Click a red area, or use the button, to correct the judge there. The robot then finds the real goal. This is a simplified map of all camera views.",
      },
    },
    {
      quiz: {
        question:
          r`Your robot has learned to hold a USB plug in front of the wrist camera instead of inserting it. The judge reports $99\%$, the real success is $0\%$. What happened, and what do you do?`,
        answer:
          r`The robot found a **false positive**: with the camera covered, the picture resembles success for $R_\varphi(o)$. Add these pictures to $\mathcal{D}_{\text{neg}}^{\text{mined}}$, train the judge for a moment, and let the robot go on. The reward disappears there, and the robot gives up the trick [2](#ref-2), [8](#ref-8).`,
      },
    },
    {
      heading: "3. A robot that tidies up after itself",
      paragraphs: [
        r`Suppose the arm is safe and the judge is reliable, and one attempt takes $8\text{ s}$. If a person has to put the object back every 8 seconds, that person can do nothing else, and the robot cannot practise at night [9](#ref-9), [10](#ref-10).`,
        "In **reset-free learning**, the robot does this itself [9](#ref-9), [11](#ref-11). It learns two policies. The first, $\\pi_{\\text{task}}$, does the task, for example it puts a block on a platform. The second, $\\pi_{\\text{reset}}$, brings the block back to a slightly different starting place. In code, no `env.reset()` is needed any more. The two take turns without end:",
      ],
      equations: [
        r`\text{Cycle } k: \quad s_0 \xrightarrow{\;\pi_{\text{task}}\;} s_{\text{goal}} \xrightarrow{\;\pi_{\text{reset}}\;} s_0' \xrightarrow{\;\pi_{\text{task}}\;} \dots \qquad \text{Abort if } Q_{\text{unsafe}}(s_t, a_t) > \theta_{\text{abort}}`,
      ],
    },
    {
      paragraphs: [
        "The arrows show one round $k$: from the start $s_0$ to the goal, and back to a new start $s_0'$. The way back also teaches something, and starting places that differ make the robot more versatile [11](#ref-11). The condition on the right handles a remaining danger. If the block falls off the table, neither policy can reach it, and a person has to come.",
        r`Such a state cannot be undone. **Leave No Trace** [9](#ref-9) and **Recovery RL** [12](#ref-12) therefore learn a warning, $Q_{\text{unsafe}}(s_t, a_t) \in [0, 1]$. It estimates how likely it is that something irreversible happens within the next $H$ steps. If the estimate exceeds the limit $\theta_{\text{abort}}$, the robot stops the task *before* the block falls and lets $\pi_{\text{reset}}$ pull it back [9](#ref-9), [12](#ref-12).`,
      ],
      expandables: [
        {
          kind: "reading",
          title: "Practising without a person",
          subtitle: "Four works about robots that reset the scene themselves and recognize danger",
          papers: [
            {
              authors: "Benjamin Eysenbach, Shixiang Gu, Julian Ibarz, Sergey Levine",
              year: "2018",
              title: "Leave No Trace: Learning to Reset for Safe and Autonomous Reinforcement Learning",
              venue: "ICLR 2018",
              url: "https://arxiv.org/abs/1711.06782",
              takeaway: "Trained a way there, a way back and a warning together, so that far fewer resets by hand were needed.",
            },
            {
              authors: "Abhishek Gupta, Justin Yu, Tony Z. Zhao, Vikash Kumar, Aaron Rovinsky, Kelvin Xu, Thomas Devlin, Sergey Levine",
              year: "2021",
              title: "Reset-Free Reinforcement Learning via Multi-Task Learning: Learning Dexterous Manipulation Behaviors without Human Intervention",
              venue: "ICRA 2021",
              url: "https://arxiv.org/abs/2104.11203",
              takeaway: "Used several tasks that prepare one another, so that the end of one is the beginning of the next.",
            },
            {
              authors: "Brijen Thananjeyan, Ashwin Balakrishna, Suraj Nair, Michael Luo, Krishnan Srinivasan, et al.",
              year: "2021",
              title: "Recovery RL: Safe Reinforcement Learning with Learned Recovery Zones",
              venue: "RA-L 2021",
              url: "https://arxiv.org/abs/2010.15920",
              takeaway: "Separated two questions, how to do the task and how to stay safe. A second policy takes over when the danger grows.",
            },
            {
              authors: "Jianlan Luo, Oleg Sushkov, Rugile Pevceviciute, Wenzhao Lian, Chang Su, et al.",
              year: "2021",
              title: "Robust Multi-Modal Policies for Industrial Assembly via Reinforcement Learning and Demonstrations: A Large-Scale Study",
              venue: "RSS 2021",
              takeaway: "Practised inserting industrial connectors for many hours, by plugging them in and pulling them out again.",
            },
          ],
        },
      ],
    },
    {
      diagram: {
        id: "rrl-10-3",
        caption:
          "The block travels to the goal and back without help. The gold line shows where the robot turns back. Switch the warning off or move the limit, and watch whether blocks fall from the table; in this simplified model that happens only now and then.",
      },
    },
    {
      heading: "4. A small correction on top",
      paragraphs: [
        r`Often a good controller already exists. It may come from imitation (**behavior cloning**, BC), from a **Diffusion Policy**, from a large model for images, language and actions (**VLA**), or from a classical program such as a **DMP**, a stored movement that can be adapted. Call it $\pi_{\text{base}}(o_t)$. It does $99\%$ of the way well, but gets stuck when the part is shifted by $0.4\text{ mm}$. Starting again would waste hours. Training all 100 million numbers of a large model further could make it forget what it knows.`,
        r`**Residual reinforcement learning** takes a middle way [4](#ref-4), [5](#ref-5), [6](#ref-6), [7](#ref-7). The base is not changed at all. A small second policy $\pi_\theta^{\text{res}}$ learns only a correction, with values in $[-1, 1]$, and a factor $\alpha > 0$ keeps the correction small:`,
      ],
      equations: [
        r`a_t = a_t^{\text{base}}(o_t) + \alpha(t) \, \pi_\theta^{\text{res}}\big(o_t, \, a_t^{\text{base}}(o_t)\big), \qquad \big\| \alpha(t) \, \pi_\theta^{\text{res}} \big\|_\infty \le \alpha_{\max}`,
      ],
    },
    {
      paragraphs: [
        r`The movement $a_t$ is the proposal of the base, $a_t^{\text{base}}(o_t)$, plus the scaled correction. The second policy sees the observation $o_t$, which may include force and touch, and also the proposal of the base. The condition on the right says that no part of the correction may exceed $\alpha_{\max}$. Three details help in practice [4](#ref-4), [5](#ref-5), [6](#ref-6), [7](#ref-7):`,
      ],
      list: [
        r`**Begin with zero.** The last layer of $\pi_\theta^{\text{res}}$ starts with weights near zero. At $t = 0$ the correction is therefore zero and $a_t = a_t^{\text{base}}$. The robot begins with the full success rate of the base [4](#ref-4), [7](#ref-7).`,
        r`**Increase the correction slowly.** The limit $\alpha_{\max}$ is small, for example $10\%\text{--}20\%$ of the full speed, or $\alpha$ grows only after the critic has learned something. The robot then searches within millimetres around the known path [6](#ref-6), [7](#ref-7).`,
        r`**Add a new sense.** The base may only see. The correction can also feel the **force and torque at the wrist** $(F_x, F_y, F_z, \tau_x, \tau_y, \tau_z)$, $50$ times per second ($50\text{ Hz}$). It handles the contact, while the base knows what to do [4](#ref-4), [7](#ref-7).`,
      ],
      expandables: [
        {
          kind: "math",
          title: "How much smaller the search becomes",
          subtitle: "With six directions of movement, a small limit has a very large effect",
          paragraphs: [
            r`Let each of the $d$ numbers of an action lie between $-A$ and $A$. All actions together form a box $[-A, A]^d$ with the volume $(2A)^d$. With a correction of at most $\alpha A$, only a small box around $a^{\text{base}}$ has to be searched. For $\alpha = 0.15$ and the six directions of a hand, its share of the volume is $\alpha^d = 0.15^6 \approx 1.1 \times 10^{-5}$, about one part in 90,000 (formula below).`,
            r`**Policy Decorator** [6](#ref-6) first trains the critic with a small $\alpha$, or with the base alone. Then $\alpha(t)$ grows along a line or a smooth curve. In this way the first poor estimates of the critic cannot push the arm far from its path.`,
          ],
          equations: [
            r`\frac{\text{Vol}(\mathcal{A}_{\text{res}})}{\text{Vol}(\mathcal{A}_{\text{full}})} = \alpha^d \quad \xrightarrow{d=6,\; \alpha=0.15} \quad 1.14 \times 10^{-5}`,
          ],
        },
      ],
    },
    {
      diagram: {
        id: "rrl-10-4",
        caption:
          "Shift the part with the slider. The base alone always aims at the same place and gets stuck, with a force above 25 N. Starting from scratch, the robot wanders about. With base and correction it finds the gap, provided that the correction α is large enough for the shift. This is a simplified model.",
      },
    },
    {
      quiz: {
        question:
          r`A base policy may choose between several good ways, for example left or right around an obstacle. Why should the correction $\pi_\theta^{\text{res}}(o_t, a_t^{\text{base}})$ know which one it chose?`,
        answer:
          r`Without $a_t^{\text{base}}$, the correction cannot know whether the base has just decided for left or right. It may push *against* the chosen way. If it receives the proposal as an input, it can support it [6](#ref-6), [7](#ref-7). This matters for a Diffusion Policy or a VLA, which can decide differently each time.`,
      },
    },
    {
      heading: "5. A cage and a force limit",
      paragraphs: [
        r`Every policy sometimes proposes something bad, above all at the beginning, when it tries many things, or when a sensor fails. Suppose the arm follows each command stiffly, with a stiffness of $K_p = 3000\text{ N/m}$. Then one bad command drives the wrist into a steel part. In the best case the robot switches itself off, in the worst case a finger breaks.`,
        r`SERL and HIL-SERL avoid this with a soft controller that works 1,000 times per second ($1\text{ kHz}$) [1](#ref-1), [18](#ref-18). It behaves as if a spring and a damper connected the hand to its target. This is called **impedance control**. It has two safety steps. First, each target $x_{\text{cmd}}$ is moved into an allowed box $\mathcal{S} = [x_{\min}, x_{\max}] \times [y_{\min}, y_{\max}] \times [z_{\min}, z_{\max}]$. Second, the force of the spring is limited. Only then is it converted into the torques of the joints, $\tau = J^\top(q) F_{\text{clamped}}$:`,
      ],
      equations: [
        r`x_{\text{safe}} = \Pi_{\mathcal{S}}(x_{\text{cmd}}), \qquad F_{\text{raw}} = K_p (x_{\text{safe}} - x) - K_d \dot{x}, \qquad F_{\text{clamped}} = F_{\text{raw}} \cdot \min\!\left(1, \, \frac{F_{\max}}{\|F_{\text{raw}}\|_2}\right)`,
      ],
    },
    {
      paragraphs: [
        r`From left to right: $\Pi_{\mathcal{S}}$ replaces a target outside the box with the nearest point inside. The spring with the stiffness $K_p$ pulls the hand from its position $x$ towards the target $x_{\text{safe}}$, and the damping $K_d$ slows its speed $\dot{x}$. If the resulting force is greater than $F_{\max}$, it is shortened to this length, but keeps its direction. Typical values are $K_p \approx 400\text{ N/m}$ in the direction of insertion and $F_{\max} = 15\text{ N}$ for a Franka Panda arm. $J(q)$ is the Jacobian, which relates the joints to the hand.`,
        r`An example: a steel wall stands at $x_{\text{wall}} = 0.50\text{ m}$, but the policy wants to go to $x_{\text{cmd}} = 0.58\text{ m}$, which is $8\text{ cm}$ inside the wall. With $K_p = 500\text{ N/m}$ the spring would push with $500 \times 0.08 = 40\text{ N}$, enough to bend a thin circuit board. With the limit $F_{\max} = 15\text{ N}$, the hand rests against the wall with $15\text{ N}$. It can still slide along the wall, and the policy learns what contact feels like [1](#ref-1), [18](#ref-18).`,
      ],
      diagram: {
        id: "rrl-10-5",
        caption:
          "Drag the red target into the steel wall or outside the green area. The blue point shows the allowed target. The red arrow shows the force the spring would like to use, the blue arrow the force that is really used. Change the stiffness and the force limit.",
      },
    },
    {
      heading: "6. Many robots, one helper",
      paragraphs: [
        "One robot now learns safely, recognizes success and tidies up. How do we go from 1 arm to $M = 8$ or $M = 16$ [13](#ref-13), [14](#ref-14)?",
        r`In **SERL**, moving and learning are separated [1](#ref-1). Each robot sends its steps to a common memory and never waits for the training. One or more computers with graphics processors learn from this memory and send back an improved policy every few seconds. If each of $M$ robots makes $f_{\text{ctrl}}$ steps per second, together they collect $\Lambda_{\text{data}} = M \cdot f_{\text{ctrl}}$ steps per second. This holds until the person who helps them can no longer keep up.`,
        r`Suppose an attempt lasts $T_{\text{ep}}$ seconds and needs help with the probability $p_{\text{int}}$. Then each robot calls for help at the rate $\lambda_{\text{cell}} = p_{\text{int}} / T_{\text{ep}}$. One person ($H = 1$) needs $T_{\text{serv}}$ seconds to walk there and put things right. The share of time in which this person is busy is $\rho_{\text{human}} = M \cdot \lambda_{\text{cell}} \cdot T_{\text{serv}}$, and it must stay below 1:`,
      ],
      equations: [
        r`\rho_{\text{human}} = M \, \frac{p_{\text{int}}}{T_{\text{ep}}} \, T_{\text{serv}} < 1 \quad \implies \quad M_{\max} < \frac{T_{\text{ep}}}{p_{\text{int}} \, T_{\text{serv}}}`,
      ],
    },
    {
      paragraphs: [
        r`The right side gives the largest number of robots one person can look after, $M_{\max}$. With $T_{\text{ep}} = 10\text{ s}$, $T_{\text{serv}} = 25\text{ s}$ and help needed in $p_{\text{int}} = 20\%$ of the attempts, $M_{\max} < 10 / (0.20 \times 25) = 2$. A third arm would mostly wait. If the robots turn back in time and tidy up themselves, so that only $2\%$ of the attempts need help, the limit rises to **20 arms** [9](#ref-9), [13](#ref-13).`,
      ],
      expandables: [
        {
          kind: "math",
          title: "When robots wait in a queue",
          subtitle: "How many steps per second several robots collect when they share one helper",
          paragraphs: [
            r`A robot that waits for help collects no data, and it cannot call for help a second time. In the theory of queues this is the machine repair problem, a queue with a limited number of customers. If $L_{\text{wait}}$ robots stand still on average, the others collect $\Lambda_{\text{eff}} = (M - L_{\text{wait}}) f_{\text{ctrl}}$ steps per second. As $\rho_{\text{human}} \to 1$, the average waiting time $W_q$ grows quickly. The number of steps then approaches $\frac{1}{\lambda_{\text{cell}} T_{\text{serv}}} f_{\text{ctrl}}$, no matter how many robots are added.`,
            r`The formula below says that the smaller of two limits applies: the number of robots, or the speed of the helper. This is why a warning and a way back are so useful. If $p_{\text{int}}$ is halved, the second limit doubles, and twice as many robots can work.`,
          ],
          equations: [
            r`\Lambda_{\text{eff}}(M) \le \min\!\Big( M f_{\text{ctrl}}, \; \frac{T_{\text{ep}}}{p_{\text{int}} \, T_{\text{serv}}} f_{\text{ctrl}} \Big)`,
          ],
        },
      ],
    },
    {
      diagram: {
        id: "rrl-10-6",
        caption:
          "Add arms and watch the curve on the right. It first rises with the number of arms, then stays flat as soon as one helper is no longer enough. Lower the share of attempts that need help, and more arms can work at the same time. This is a simplified model.",
      },
    },
    {
      quiz: {
        question:
          r`You have 8 arms ($T_{\text{ep}} = 12\text{ s}$, $10\text{ Hz}$) and one helper ($T_{\text{serv}} = 20\text{ s}$). Help is needed with $p_{\text{int}} = 0.15$. Should you buy 4 more graphics processors, or first add a warning that lowers $p_{\text{int}}$ to $0.03$?`,
        answer:
          r`First the warning. At present $\rho_{\text{human}} = 8 \times (0.15 / 12) \times 20 = 2.0 > 1$. The helper cannot keep up and can serve at most $12 / (0.15 \times 20) = 4$ arms. With $p_{\text{int}} = 0.03$ the load falls to $\rho_{\text{human}} = 0.40$, and all 8 arms can work [9](#ref-9), [13](#ref-13). Faster training would not help while the robots are waiting.`,
      },
    },
    {
      heading: "7. A small program, and the methods side by side",
      paragraphs: [
        "The program below, written with PyTorch, has three parts. The first makes one step of the robot: base plus correction, replaced by the human command if there is one, and carried out by the soft controller. The second asks the judge for the reward and stores the step in the right buffers. The third corrects the judge with pictures of false successes.",
      ],
      code: {
        language: "python",
        content: `import torch

# 1. Actor Step: Bounded Residual + SpaceMouse Override + Impedance Cage
def step_physical_cell(obs, f_ext, base_policy, res_actor, spacemouse, cage, alpha=0.15):
    with torch.no_grad():
        a_base = base_policy(obs)
        a_res = alpha * res_actor(obs, f_ext, a_base)  # zero-init final layer
        a_policy = a_base + a_res

    human_active, a_human = spacemouse.read()
    a_exec = a_human if human_active else a_policy

    # 1 kHz Cartesian impedance wrapper clamps target pose & F <= 15 N
    next_obs, next_f, raw_frame = cage.execute_1khz(a_exec, f_max=15.0)
    return a_exec, human_active, next_obs, next_f, raw_frame

# 2. Asynchronous Buffer Routing & Active Negative-Mined Reward Scoring
def push_transition(d_demo, d_on, rew_clf, transition, human_active, tau_r=0.85):
    s, a, s_next, frame = transition
    with torch.no_grad():
        prob = torch.sigmoid(rew_clf(frame)).item()
    r = 1.0 if prob > tau_r else 0.0
    done = (r == 1.0)

    if human_active:
        d_demo.add(s, a, r, s_next, done)  # clean human recovery in D_demo
    d_on.add(s, a, r, s_next, done)        # RLPD samples 50/50 D_demo + D_on

# 3. Active Negative Mining update when operator flags a false-positive exploit
def mine_false_positives(rew_clf, opt, pos_imgs, neg_imgs, fp_imgs):
    x = torch.cat([pos_imgs, neg_imgs, fp_imgs], dim=0)
    y = torch.cat([torch.ones(len(pos_imgs)), torch.zeros(len(neg_imgs) + len(fp_imgs))])
    loss = torch.nn.functional.binary_cross_entropy_with_logits(rew_clf(x).squeeze(), y)
    opt.zero_grad(); loss.backward(); opt.step()`,
      },
      table: {
        rows: [
          [
            "Method",
            "Starts from",
            "Reward",
            "Safety and reset",
            "Typical time on the robot",
            "Suited to",
          ],
          [
            "**QT-Opt** [14](#ref-14)",
            "Nothing",
            "Was something grasped?",
            "7 arms at boxes full of objects",
            "About 800 robot hours",
            "Grasping on a large scale",
          ],
          [
            "**SERL** [1](#ref-1)",
            r`20 demonstrations in $\mathcal{D}_{\text{demo}}$`,
            r`Learned judge $R_\varphi$ (as in VICE)`,
            "Soft controller at 1 kHz with a force limit",
            "15–60 min (1 arm)",
            "Circuit boards, cables, rigid parts",
          ],
          [
            "**HIL-SERL** [2](#ref-2)",
            "Demonstrations and human help",
            r`$R_\varphi$, corrected during practice`,
            "Soft controller at 1 kHz, a person can take over",
            "1–2.5 hours",
            "Precise tasks that need almost 100% success",
          ],
          [
            "**Reset-free learning** [9](#ref-9), [11](#ref-11)",
            "Data from several tasks",
            "For the task and for the way back",
            r`$\pi_{\text{task}} \leftrightarrow \pi_{\text{reset}}$ and the warning $Q_{\text{unsafe}}$`,
            "Many hours, mostly without a person",
            "Robots that practise day and night",
          ],
          [
            "**Residual learning (ResiP)** [4](#ref-4), [7](#ref-7)",
            "A frozen BC, VLA or DMP controller",
            "Only success, or guided by force",
            r`Small correction $\|\alpha \pi^{\text{res}}\| \le \alpha_{\max}$`,
            "Little or none, if the correction is learned in simulation",
            "Making existing models precise",
          ],
        ],
      },
      expandables: [
        {
          kind: "reading",
          title: "More about small corrections",
          subtitle: "Four works that improve classical controllers, Diffusion Policies and large models",
          papers: [
            {
              authors: "Tom Silver, Kelsey Allen, Josh Tenenbaum, Leslie Kaelbling",
              year: "2018",
              title: "Residual Policy Learning",
              venue: "arXiv:1812.06298",
              url: "https://arxiv.org/abs/1812.06298",
              takeaway: "Showed that learning is much faster on top of an imperfect program than from nothing, above all when only success is rewarded.",
            },
            {
              authors: "Tobias Johannink, Shikhar Bahl, Ashvin Nair, Jianlan Luo, Avinash Kumar, et al.",
              year: "2019",
              title: "Residual Reinforcement Learning for Robot Control",
              venue: "ICRA 2019",
              url: "https://arxiv.org/abs/1812.03201",
              takeaway: "Began with a correction of zero and used the measured force, for sliding blocks and inserting parts on a real robot.",
            },
            {
              authors: "Xiu Yuan, Tongzhou Mu, Stone Tao, Yunhao Fang, Mengke Zhang, Hao Su",
              year: "2025",
              title: "Policy Decorator: Model-Agnostic Online Refinement for Large Policy Models",
              venue: "ICLR 2025",
              takeaway: "Improved large frozen models with a small correction that grows step by step, so that nothing is lost at the beginning.",
            },
            {
              authors: "Lars Ankile, Anthony Simeonov, Idan Shenfeld, Marcel Torne, Pulkit Agrawal",
              year: "2024",
              title: "From Imitation to Refinement — Residual RL for Precise Assembly (ResiP)",
              venue: "ICRA 2025",
              takeaway: r`Added corrections to a Diffusion Policy that plans several steps at once, and raised the success in simulated assembly tasks from between $5\%$ and $54\%$ to between $94\%$ and $99\%$.`,
            },
          ],
        },
      ],
    },
    {
      quiz: {
        question:
          r`A frozen VLA with 7 billion numbers meshes gears correctly in $70\%$ of the attempts, but gets stuck when the part is shifted by $0.5\text{ mm}$. Why is it better to train a small correction with 200,000 numbers than the whole model?`,
        answer:
          r`Training all 7 billion numbers needs a great deal of memory and time, and the model may forget what it knows. If it stays frozen as $a^{\text{base}}$, the robot begins with its $70\%$. The small correction $\alpha \pi_\theta^{\text{res}}$ starts at zero, stays within its limit, feels the force, and can learn the missing fractions of a millimetre quickly [4](#ref-4), [6](#ref-6), [7](#ref-7).`,
      },
    },
    {
      heading: "What to remember",
      paragraphs: [
        "A real robot can learn a precise task in an hour or two when several parts work together. RLPD learns from demonstrations and practice at the same time [3](#ref-3), and a person helps when it is needed [2](#ref-2). A learned judge gives the reward and is corrected when the robot deceives it [8](#ref-8). A soft controller limits the force [1](#ref-1), [18](#ref-18). A way back and a warning save the person work [9](#ref-9). And if a good controller already exists, a small correction may be enough [4](#ref-4).",
        "**Chapter 11** turns to very large policies, which produce whole movements from images and language. They have learned by imitation, and the question is how practice can make them better.",
      ],
    },
  ],
  references: [
    {
      id: 1,
      authors: "Jianlan Luo, Zheyuan Hu, Charles Xu, You Liang Tan, Jacob Berg, Chelsea Finn, Sergey Levine",
      year: "2024",
      title: "SERL: A Software Suite for Sample-Efficient Robotic Reinforcement Learning",
      venue: "ICRA 2024",
      url: "https://arxiv.org/abs/2401.16013",
      note: "Free software for learning on real robots, with learned rewards and a fast, soft control of the arm.",
    },
    {
      id: 2,
      authors: "Jianlan Luo, Charles Xu, Jeffrey Wu, Sergey Levine",
      year: "2024",
      title: "Precise and Dexterous Robotic Manipulation via Human-in-the-Loop Reinforcement Learning (HIL-SERL)",
      venue: "arXiv:2410.21845",
      url: "https://arxiv.org/abs/2410.21845",
      note: "Reached almost 100% success in precise tasks with human help during practice.",
    },
    {
      id: 3,
      authors: "Philip J. Ball, Laura Smith, Ilya Kostrikov, Sergey Levine",
      year: "2023",
      title: "Efficient Online Reinforcement Learning with Offline Data (RLPD)",
      venue: "ICML 2023",
      url: "https://arxiv.org/abs/2302.02948",
      note: "Mixed old and new data half and half, with stable critics and many updates.",
    },
    {
      id: 4,
      authors: "Tobias Johannink, Shikhar Bahl, Ashvin Nair, Jianlan Luo, Avinash Kumar, Matthias Loskyll, Juan Aparicio Ojea, Eugen Solowjow, Sergey Levine",
      year: "2019",
      title: "Residual Reinforcement Learning for Robot Control",
      venue: "ICRA 2019",
      url: "https://arxiv.org/abs/1812.03201",
      note: "Added a learned correction to an existing controller, using measured forces.",
    },
    {
      id: 5,
      authors: "Tom Silver, Kelsey Allen, Josh Tenenbaum, Leslie Kaelbling",
      year: "2018",
      title: "Residual Policy Learning",
      venue: "arXiv:1812.06298",
      url: "https://arxiv.org/abs/1812.06298",
      note: "Showed that corrections to an imperfect program are learned much faster than a whole policy.",
    },
    {
      id: 6,
      authors: "Xiu Yuan, Tongzhou Mu, Stone Tao, Yunhao Fang, Mengke Zhang, Hao Su",
      year: "2025",
      title: "Policy Decorator: Model-Agnostic Online Refinement for Large Policy Models",
      venue: "ICLR 2025",
      note: "Improved large frozen models with a small correction that grows slowly.",
    },
    {
      id: 7,
      authors: "Lars Ankile, Anthony Simeonov, Idan Shenfeld, Marcel Torne, Pulkit Agrawal",
      year: "2024",
      title: "From Imitation to Refinement — Residual RL for Precise Assembly (ResiP)",
      venue: "ICRA 2025",
      note: "Refined a Diffusion Policy with small corrections for precise assembly.",
    },
    {
      id: 8,
      authors: "Avi Singh, Larry Yang, Kristian Hartikainen, Chelsea Finn, Sergey Levine",
      year: "2019",
      title: "End-to-End Robotic Reinforcement Learning without Reward Engineering (VICE)",
      venue: "RSS 2019",
      url: "https://arxiv.org/abs/1904.07854",
      note: "Learned to recognize success from pictures, and corrected itself with its own mistakes.",
    },
    {
      id: 9,
      authors: "Benjamin Eysenbach, Shixiang Gu, Julian Ibarz, Sergey Levine",
      year: "2018",
      title: "Leave No Trace: Learning to Reset for Safe and Autonomous Reinforcement Learning",
      venue: "ICLR 2018",
      url: "https://arxiv.org/abs/1711.06782",
      note: "Learned the way there, the way back and a warning at the same time.",
    },
    {
      id: 10,
      authors: "Henry Zhu, Justin Yu, Abhishek Gupta, Dhruv Shah, Kristian Hartikainen, et al.",
      year: "2020",
      title: "The Ingredients of Real World Robotic Reinforcement Learning",
      venue: "ICLR 2020",
      url: "https://arxiv.org/abs/2004.12570",
      note: "Described what a robot needs in order to learn in the real world.",
    },
    {
      id: 11,
      authors: "Abhishek Gupta, Justin Yu, Tony Z. Zhao, Vikash Kumar, Aaron Rovinsky, et al.",
      year: "2021",
      title: "Reset-Free Reinforcement Learning via Multi-Task Learning: Learning Dexterous Manipulation Behaviors without Human Intervention",
      venue: "ICRA 2021",
      url: "https://arxiv.org/abs/2104.11203",
      note: "Let one task prepare the next, so that nobody has to tidy up.",
    },
    {
      id: 12,
      authors: "Brijen Thananjeyan, Ashwin Balakrishna, Suraj Nair, Michael Luo, Krishnan Srinivasan, et al.",
      year: "2021",
      title: "Recovery RL: Safe Reinforcement Learning with Learned Recovery Zones",
      venue: "RA-L 2021",
      url: "https://arxiv.org/abs/2010.15920",
      note: "Let a second policy take over before something dangerous happens.",
    },
    {
      id: 13,
      authors: "Jianlan Luo, Oleg Sushkov, Rugile Pevceviciute, Wenzhao Lian, Chang Su, et al.",
      year: "2021",
      title: "Robust Multi-Modal Policies for Industrial Assembly via Reinforcement Learning and Demonstrations: A Large-Scale Study",
      venue: "RSS 2021",
      note: "Tested learned assembly of industrial connectors on a large scale.",
    },
    {
      id: 14,
      authors: "Dmitry Kalashnikov, Alex Irpan, Peter Pastor, Julian Ibarz, Alexander Herzog, et al.",
      year: "2018",
      title: "QT-Opt: Scalable Deep Reinforcement Learning for Vision-Based Robotic Manipulation",
      venue: "CoRL 2018",
      url: "https://arxiv.org/abs/1806.10293",
      note: "Learned to grasp from camera images with seven robots at the same time.",
    },
    {
      id: 15,
      authors: "Michael Kelly, Chelsea Sidrane, Katherine Driggs-Campbell, Mykel J. Kochenderfer",
      year: "2019",
      title: "HG-DAgger: Interactive Imitation Learning with Human Experts",
      venue: "ICRA 2019",
      url: "https://arxiv.org/abs/1810.02890",
      note: "Let a person take over whenever this seems necessary, and learned from these moments.",
    },
    {
      id: 16,
      authors: "Ajay Mandlekar, Danfei Xu, Roberto Martín-Martín, Yuke Zhu, Li Fei-Fei, Silvio Savarese",
      year: "2020",
      title: "Human-in-the-Loop Imitation Learning using Remote Teleoperation (IWR)",
      venue: "CoRL 2020",
      note: "Gave more weight to the moments in which a person took over.",
    },
    {
      id: 17,
      authors: "Maxime Oquab, Timothée Darcet, Théo Moutakanni, Huy Vo, Marc Szafraniec, et al.",
      year: "2023",
      title: "DINOv2: Learning Robust Visual Features without Supervision",
      venue: "TMLR 2024",
      url: "https://arxiv.org/abs/2304.07193",
      note: "Trained an image network without labels that is useful for many tasks.",
    },
    {
      id: 18,
      authors: "Roberto Martín-Martín, Michelle A. Lee, Rachel Gardner, Silvio Savarese, Jeannette Bohg, Animesh Garg",
      year: "2019",
      title: "Variable Impedance Control in End-Effector Space: An Action Space for Reinforcement Learning in Contact-Rich Tasks",
      venue: "IROS 2019",
      url: "https://arxiv.org/abs/1906.08880",
      note: "Compared kinds of actions, and recommended control of the softness of the hand.",
    },
  ],
};
