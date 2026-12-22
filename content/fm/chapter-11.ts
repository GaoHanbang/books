import type { Chapter } from "@/lib/types";

// Foundation Models for Robots, Chapter 11.
// Uses String.raw (`r`) so LaTeX backslashes are preserved verbatim.
// Never place a dollar-brace interpolation inside `r` template strings.
const r = String.raw;

export const fmChapter11: Chapter = {
  slug: "chapter-11-data-and-post-training",
  number: "11",
  title: "Better data, and learning after imitation",
  summary:
    "Why imitation stops at about 80 percent success, and what comes next: collecting data in many places, learning from human corrections, and learning from the robot's own attempts.",
  published: "Dec 3, 2026",
  updated: "Dec 22, 2026",
  futureRef:
    "Methods for improving a trained policy change quickly. Three things in this chapter will last. New places help a robot more than repetitions in the same place. A robot that has only seen perfect demonstrations cannot learn how to recover from mistakes. And reinforcement learning with diffusion and flow policies needs a trick, because the probability of a finished movement cannot be computed: small steps (DPPO), a fast second policy (FQL), or a label for good and bad attempts (RECAP). Come back to this chapter when a policy stays near 80% success and more of the same demonstrations no longer help.",
  introLiterature: {
    summary:
      "Six papers lead through this chapter: collecting data without a robot, how success grows with data, corrections by people, and three ways of learning from rewards with diffusion and flow policies.",
    papers: [
      {
        id: 4,
        authors: "Chi, Xu, Pan, Cousineau, Burchfiel, Feng, Tedrake & Song",
        year: "2024",
        title: "Universal Manipulation Interface: In-The-Wild Robot Teaching Without In-The-Wild Robots",
        venue: "RSS 2024",
        url: "https://arxiv.org/abs/2402.10329",
        note: "Records demonstrations with a handheld gripper and a camera, more than 3 times faster than with teleoperation and in any kitchen.",
      },
      {
        id: 6,
        authors: "Lin, Hu, Sheng, Wen, You & Gao",
        year: "2024",
        title: "Data Scaling Laws in Imitation Learning for Robotic Manipulation",
        venue: "arXiv:2410.18647",
        url: "https://arxiv.org/abs/2410.18647",
        note: "Shows that the number of different places and objects matters much more than repetitions in one place.",
      },
      {
        id: 10,
        authors: "Kelly, Sidrane, Driggs-Campbell & Kochenderfer",
        year: "2019",
        title: "HG-DAgger: Interactive Imitation Learning with Human Experts",
        venue: "ICRA 2019",
        url: "https://arxiv.org/abs/1810.02890",
        note: "A person watches the robot and takes over when it goes wrong, which gives examples of how to recover.",
      },
      {
        id: 12,
        authors: "Ren, Lidard, Ankile, Simeonov, Agrawal, Majumdar, Burchfiel, Dai & Simchowitz",
        year: "2024",
        title: "Diffusion Policy Policy Optimization (DPPO)",
        venue: "ICLR 2025 / arXiv:2409.00588",
        url: "https://arxiv.org/abs/2409.00588",
        note: "Treats every small denoising step as an action of its own, so that a standard method of reinforcement learning (PPO) can be used.",
      },
      {
        id: 14,
        authors: "Park, Li & Levine",
        year: "2025",
        title: "Flow Q-Learning (FQL)",
        venue: "ICML 2025 / arXiv:2502.02538",
        url: "https://arxiv.org/abs/2502.02538",
        note: "Trains a fast second policy that looks for better actions but stays close to the demonstrated ones.",
      },
      {
        id: 17,
        authors: "Physical Intelligence",
        year: "2025",
        title: "$\\pi^*_{0.6}$: a VLA That Learns From Experience",
        venue: "arXiv:2511.14759",
        url: "https://arxiv.org/abs/2511.14759",
        note: "Presents RECAP: a critic compares each attempt with what was expected, and the policy learns from good and bad attempts. On the hardest tasks the throughput more than doubles and the failure rate is roughly halved.",
      },
    ],
  },
  sections: [
    {
      paragraphs: [
        r`*A music student first plays what the teacher shows. This takes her far, but not all the way. She also has to practise: play in other rooms, notice her own mistakes, find the way back after a wrong note, and repeat what went especially well. In this chapter, robots practise.*`,
      ],
    },
    {
      heading: "What this chapter covers",
      paragraphs: [
        r`Every robot model in this book so far begins with **imitation** (also called *supervised fine-tuning*, SFT): a person steers the robot, and the policy learns to give the same actions. This quickly leads to a working demonstration. For daily use it is often not enough.`,
        r`In tasks with several steps and much contact, imitation alone usually stops at about 70–85% success. The robot also takes over the speed of its teachers, who move carefully and look at screens. And it fails when something pushes it out of the situations it has seen. Another thousand demonstrations at the same table hardly change the success in a new kitchen.`,
        r`You should know policies that give sequences of actions, flow matching with its loss $\mathcal{L}_{\text{CFM}}$ (Chapter 4), and the idea of a learned world model. There are six steps:`,
      ],
      list: [
        r`How demonstrations are collected, with fixed stations such as ALOHA [1](#ref-1) and GELLO [2](#ref-2), or with portable grippers such as **UMI** [4](#ref-4) and **DexUMI** [5](#ref-5).`,
        r`Why new places help more than repetitions [6](#ref-6).`,
        r`How human corrections (**HG-DAgger** [10](#ref-10)) teach the robot to recover.`,
        r`How reinforcement learning can improve diffusion and flow policies, with **DPPO** [12](#ref-12) and **Flow Q-Learning** [14](#ref-14).`,
        r`How **RECAP** [17](#ref-17) teaches the policy $\pi^*_{0.6}$ from its own good and bad attempts.`,
        r`How the three stages of training fit together.`,
      ],
    },
    {
      heading: "1. Why imitation stops, and how data is collected",
      paragraphs: [
        r`Why does a policy stop improving? It can only know what it has experienced, and collecting experience with a real robot is slow.`,
        r`The usual way is **teleoperation** at a fixed station. A person moves two *leader* arms, and two robot arms follow: **ALOHA** [1](#ref-1), the moving version **Mobile ALOHA** [3](#ref-3), or **GELLO** [2](#ref-2), a small 3D-printed copy of the robot arm. The recordings are very good, with exact joint angles, cameras at the wrist and a direct feeling for the movement. But each station costs tens of thousands of dollars, somebody has to put the objects back every time, and everything happens on one table under one light.`,
        r`An important idea was that the robot is not needed to record how hands move. With **UMI** (Universal Manipulation Interface [4](#ref-4)), people hold a gripper in their own hand. A wide-angle camera sees the scene, small mirrors at the side help to judge depth, and a program follows the position of the hand in space (SLAM). **DexUMI** [5](#ref-5) does the same for robot hands with several fingers: the person wears a light frame on the hand, and the human hand is replaced by a robot hand in the video.`,
r`Without a heavy arm, one person can visit fifteen kitchens, flats and offices in an afternoon. In a comparison with teleoperation, UMI was more than 3 times faster [4](#ref-4). The recordings fit the view and the movement of the robot's wrist.`,
        r`**A working day in numbers.** An example with invented but plausible numbers: a fixed station with two arms gives 35 good demonstrations per hour, 280 in 8 hours, all in 1 place. One person with UMI gives 3 times as many, 105 per hour or 840 in 8 hours, in 15 kitchens. The gripper and its camera cost less than \$400, the station tens of thousands. As we will see next, the number of places decides how fast a robot improves.`,
      ],
      table: {
        rows: [
          [
            "Way of collecting",
            "Equipment and cost",
            "Demonstrations",
            "Different places",
            "What it teaches best",
          ],
          [
            "**Fixed station (ALOHA, GELLO)**",
            "Robot arms and leader arms (\\$20k–\\$80k)",
            "About 30–40 per hour",
            "Few (1–3 tables)",
            "Exact work with two arms, forces in the joints",
          ],
          [
            "**Portable gripper (UMI, DexUMI)**",
            "Gripper or hand frame with camera (about \\$400)",
            "About 3 times as many",
            "Many (dozens of homes and offices)",
            "Seeing in new places, among many objects",
          ],
          [
            "**The robot itself, with corrections (HG-DAgger, RECAP)**",
            "Robots at work and a person who can take over",
            "Continuous",
            "The places where it works",
            "Recovering from mistakes, speed, high success",
          ],
        ],
      },
      quiz: {
        question:
          "A team wants to collect data for tidying kitchens and can buy either two more fixed ALOHA stations or ten UMI grippers. Which choice helps more in unknown kitchens for the same money, and what does UMI not record?",
        answer:
          "The ten UMI grippers help much more. For far less than the price of one station, ten people can record in dozens of real kitchens, on different surfaces and in different light, each about 3 times faster. UMI does not record *how the particular robot behaves*: the torques in its joints, how it gives way, and the play in its gears. It therefore works best with a controller that follows the position of the wrist gently, or together with a small number of demonstrations on the real robot.",
      },
      expandables: [
        {
          kind: "reading",
          title: "Going further: equipment for demonstrations",
          subtitle: "ALOHA, GELLO, UMI and DexUMI",
          papers: [
            {
              authors: "Zhao, Kumar, Levine & Finn",
              year: "2023",
              title: "Learning Fine-Grained Bimanual Manipulation with Low-Cost Hardware (ALOHA / ACT)",
              venue: "RSS 2023",
              url: "https://arxiv.org/abs/2304.13705",
              takeaway: "Combined a \\$20k station with two arms and the method ACT and reached 80–90% on delicate tasks such as inserting a battery.",
            },
            {
              authors: "Wu, Shentu, Yi, Lin & Abbeel",
              year: "2024",
              title: "GELLO: A General, Low-Cost, and Intuitive Teleoperation Framework for Robot Manipulators",
              venue: "IROS 2024",
              url: "https://arxiv.org/abs/2309.13037",
              takeaway: "Small 3D-printed copies of robot arms for easy steering of UR5, xArm and Franka arms.",
            },
            {
              authors: "Chi, Xu, Pan, Cousineau, Burchfiel, Feng, Tedrake & Song",
              year: "2024",
              title: "Universal Manipulation Interface: In-The-Wild Robot Teaching Without In-The-Wild Robots",
              venue: "RSS 2024",
              url: "https://arxiv.org/abs/2402.10329",
              takeaway: "Replaces the robot arm by a handheld gripper for \\$371 with a wide-angle camera and side mirrors, so that data can be collected in many homes.",
            },
            {
              authors: "Xu, Zhang, Hou, Xu, Fan, Veloso & Song",
              year: "2025",
              title: "DexUMI: Using Human Hand as the Universal Manipulation Interface for Dexterous Manipulation",
              venue: "CoRL 2025",
              url: "https://arxiv.org/abs/2505.21864",
              takeaway: "Extends UMI to hands with several fingers and replaces the human hand in the video by the robot hand.",
            },
          ],
        },
      ],
    },
    {
      heading: "2. New places are worth more than repetitions",
      paragraphs: [
        r`Suppose you can pay for $N = 1{,}000$ demonstrations. The easiest way is to record the same task 1,000 times at one table. At this table the success climbs towards 95%, and everyone is pleased. Then the robot is moved to a wooden table under warm light, and success drops to 28%.`,
        r`What went wrong? A study of **data scaling laws** [6](#ref-6) compared thousands of robot trials and found a simple rule. The errors in new surroundings follow a **power law in the number of different places and objects** $S$. More repetitions in the same place, $R = N / S$, stop helping after a few demonstrations.`,
        r`As a formula, with the total number $N = S \cdot R$:`,
      ],
      equations: [
        r`\mathcal{E}(S, R) \approx \mathcal{E}_\infty + c_S\, S^{-\alpha} + c_R\, R^{-\beta}, \qquad \alpha > \beta`,
      ],
    },
    {
      paragraphs: [
        r`$\mathcal{E}(S, R)$ is the share of failures in new places, so $1 - \mathcal{E}$ is the success. The first term, $\mathcal{E}_\infty$, always remains. The second becomes smaller with more places $S$, the third with more repetitions $R$. $c_S$ and $c_R$ depend on the task, and the exponents $\alpha$ and $\beta$ tell how quickly the terms fall. Places act faster ($\alpha > \beta$).`,
r`There is a trap. If you test only at the **known** table, you see only the repetition term $c_R R^{-\beta}$, and everything looks fine. The large term $c_S S^{-\alpha}$ appears only in new places.`,
        r`**Two ways to use 1,000 demonstrations**, with $\mathcal{E}_\infty = 0.08$, $c_S = 0.72$, $\alpha = 0.42$, $c_R = 0.16$, $\beta = 0.25$:`,
      ],
      list: [
        r`**Two places, 500 repetitions each** ($S = 2$, $R = 500$): $\mathcal{E} = 0.08 + 0.72(2^{-0.42}) + 0.16(500^{-0.25}) \approx 0.08 + 0.538 + 0.034 = 0.652$. Success in new places is only **34.8%**, although it is about 94% at the known tables.`,
        r`**125 places, 8 repetitions each** ($S = 125$, $R = 8$): $\mathcal{E} = 0.08 + 0.72(125^{-0.42}) + 0.16(8^{-0.25}) \approx 0.08 + 0.095 + 0.095 = 0.270$. Success in new places is **73.0%**, more than twice as much with the same number of demonstrations.`,
      ],
    },
    {
      diagram: {
        id: "fm-11-1",
        caption:
          "Spread the demonstrations over few or many places. The curves show the success in known and in new places, and each square on the right is a kitchen the robot has never seen. The curves follow the formula with the invented numbers above.",
      },
      quiz: {
        question:
          "A team has 2,000 demonstrations from 4 tables. The robot succeeds in 91% of the trials there, but only in 39% in customers' kitchens. Why would 2,000 *more* demonstrations at the same tables hardly help, and what would be better?",
        answer:
          "With $R = 500$ per table, the repetition term $c_R R^{-\\beta}$ is already small. Doubling $R$ to 1,000 lowers the error by only about half a percentage point ($0.54$). Almost all failures come from the term $c_S S^{-\\alpha}$, because $S = 4$ is so small. With a fixed $N$, the best choice balances both terms. Since $\\alpha > \\beta$ and $c_S > c_R$, this means many places, hundreds of them, with only about $R \\approx 4\\text{--}12$ demonstrations in each.",
      },
      expandables: [
        {
          kind: "math",
          title: "Going further: the best number of places",
          subtitle: "How to find $S^*$ and $R^*$ for a given number of demonstrations",
          paragraphs: [
            r`Put $R = N / S$ into the formula for the error. It then depends only on $S$. At the best point its derivative is zero:`,
          ],
          equations: [
            r`\mathcal{E}(S) = \mathcal{E}_\infty + c_S S^{-\alpha} + c_R N^{-\beta} S^{\beta}`,
            r`\frac{\partial \mathcal{E}}{\partial S} = -\alpha c_S S^{-\alpha - 1} + \beta c_R N^{-\beta} S^{\beta - 1} = 0 \implies S^* = \left(\frac{\alpha c_S}{\beta c_R}\right)^{\!\frac{1}{\alpha + \beta}} N^{\frac{\beta}{\alpha + \beta}}`,
          ],
          list: [
            r`With the numbers of this chapter ($\alpha = 0.42, \beta = 0.25, c_S = 0.72, c_R = 0.16$), the factor in front is $\left(\frac{0.42 \times 0.72}{0.25 \times 0.16}\right)^{1/0.67} \approx 7.56^{1.49} \approx 20.4$.`,
            r`For $N = 1{,}000$ this gives $S^* \approx 20.4 \times 1000^{0.373} \approx 268$ places and $R^* = N / S^* \approx 3.7$ demonstrations in each. In practice $R \approx 4\text{--}10$ is sensible, because setting up each place takes time as well.`,
            r`$S^*$ grows with $N$ to the power $\beta/(\alpha+\beta)$ and $R^*$ to the power $\alpha/(\alpha+\beta)$. With more demonstrations *both* should grow, but the number of places is large from the beginning, because $c_S$ is much larger than $c_R$.`,
          ],
        },
      ],
    },
    {
      heading: "3. Learning from corrections: HG-DAgger and the way back",
      paragraphs: [
        r`Even with 200 different places, imitation often stops near 80% in delicate tasks. The reason was given in Chapter 1: **the robot gets into situations that nobody has shown it**. People rarely drop the mug halfway, get caught in a zip, or miss a hole by 6 millimetres. If the robot is 3 cm off because of a wrong measurement or unexpected friction, it has *no* example of what to do.`,
r`Ross, Gordon and Bagnell [9](#ref-9) showed that small errors $\epsilon$ can then add up over $T$ steps to $O(T^2 \epsilon)$. Their answer was **DAgger**: also collect data in the situations that the robot itself gets into.`,
        r`One could ask people to make mistakes on purpose, but such mistakes look artificial. **HG-DAgger** (human-gated DAgger [10](#ref-10)) is better: the robot works by itself while a person watches. When the robot is about to go wrong, the person takes over, guides it back and lets go again. Every such moment is an example of a real difficulty *and* of the way out of it. The idea of training a policy especially on such ways back is also called *Recovery-as-Control* (RaC).`,
        r`Think of a **funnel** around the good movements $\mathcal{M}$. Wherever the robot is inside the funnel, each step brings it closer:`,
      ],
      equations: [
        r`d(s_{t+1}, \mathcal{M}) \le \gamma\, d(s_t, \mathcal{M}), \quad 0 < \gamma < 1; \qquad \mathcal{L}_{\text{HG}}(\theta) = \mathbb{E}_{\mathcal{D}_{\text{BC}}}[\ell_\theta] + \lambda_{\text{int}}\,\mathbb{E}_{\mathcal{D}_{\text{int}}}[\ell_\theta]`,
      ],
    },
    {
      paragraphs: [
        r`The first formula says that the distance $d(s_t, \mathcal{M})$ between the state $s_t$ and the good movements shrinks in each step by at least the factor $\gamma < 1$. The second is the training loss: the usual loss $\ell_\theta$ on the demonstrations $\mathcal{D}_{\text{BC}}$, plus the loss on the corrections $\mathcal{D}_{\text{int}}$ with a higher weight $\lambda_{\text{int}} \ge 1$. The moments just before the person took over are left out, because they show the mistake.`,
        r`**Five steps in numbers.** While inserting a peg, a push moves the hand $d_0 = 6.0\text{ cm}$ aside. The task allows $1.5\text{ cm}$. A policy without examples of recovery drifts another $1.8\text{ cm}$ with each step and is $d_5 = 15.0\text{ cm}$ off after five. With the funnel and $\gamma = 0.72$, five steps give $d_5 = 6.0 \times 0.72^5 \approx 1.16\text{ cm} < 1.5\text{ cm}$. The robot is back within the tolerance.`,
      ],
      diagram: {
        id: "fm-11-2",
        caption:
          "Click into the figure to push the robot aside or to let a person help. Compare training by imitation only with training that includes corrections.",
      },
      quiz: {
        question:
          "Why does HG-DAgger train on the actions of the person, but not on the robot's own actions just before the person took over?",
        answer:
          "The robot's actions just before the correction are the *wrong* ones. They caused the problem. If they stayed in the training data, the policy would learn to repeat the mistake. If they are left out and the corrections $\\mathcal{D}_{\\text{int}}$ count more, the policy learns which movement leads from an unusual state back to a good one.",
      },
      expandables: [
        {
          kind: "math",
          title: "Going further: how errors grow with and without corrections",
          subtitle: "$T^2\\epsilon$ for imitation, a limited error with a funnel",
          paragraphs: [
            r`Suppose a policy makes a mistake with probability $\epsilon$ in each step, and after a mistake every remaining step may fail. With imitation alone [9](#ref-9), a mistake in step $t$ spoils the remaining $(T - t)$ steps. The first line adds this up and compares it with DAgger. The second line describes the funnel when each step also adds a random disturbance $\sigma_{\text{noise}}$: the error does not vanish, but it stays below a fixed limit.`,
          ],
          equations: [
            r`J(\pi_{\text{BC}}) - J(\pi^*) \le \sum_{t=1}^{T} \epsilon\,(T - t + 1) \le T^2 \epsilon, \qquad J(\pi_{\text{DAgger}}) - J(\pi^*) \le T \epsilon + O(\sqrt{T})`,
            r`V(s_t) = d(s_t, \mathcal{M})^2 \implies V(s_{t+1}) \le \gamma^2 V(s_t) + \sigma_{\text{noise}}^2 \implies \limsup_{t\to\infty} d(s_t, \mathcal{M}) \le \frac{\sigma_{\text{noise}}}{\sqrt{1 - \gamma^2}}`,
          ],
          list: [
            r`In a task with 200 steps, going from $T^2\epsilon$ to $T\epsilon$ makes the bound 200 times smaller, provided that the corrections cover the situations around $\mathcal{M}$ that the robot can get into.`,
            r`With $\gamma = 0.72$ and a random disturbance of $\sigma_{\text{noise}} = 0.35\text{ cm}$ per step, the error stays near $0.35 / \sqrt{1 - 0.72^2} \approx 0.50\text{ cm}$, well within the tolerance of $1.5\text{ cm}$.`,
          ],
        },
      ],
    },
    {
      heading: "4. Learning from rewards: DPPO and Flow Q-Learning",
      paragraphs: [
        r`Corrections make a robot more reliable, but it still does not become better or faster than the people who correct it. For this it has to try things out by itself. In **reinforcement learning** the robot receives a reward when a task succeeds, and learns to do more of what led to it.`,
        r`With diffusion and flow policies there is a difficulty. Common methods such as **PPO** [11](#ref-11) have to know how probable an action was, $\log \pi_\theta(A_t \mid o_t)$, before and after a change of the policy. A diffusion or flow policy creates a movement $A_t$ from noise in $K$ small steps. Very many paths from noise, $(a_t^K, \dots, a_t^1)$, can end in the same movement, and nobody can add up all their probabilities.`,
r`Another way would be to send corrections backwards through all steps, for example $K = 10$. This needs much memory, and the corrections easily become too small or too large.`,
        r`Two methods avoid this difficulty in different ways: **DPPO** (Diffusion Policy Policy Optimization [12](#ref-12)) and **Flow Q-Learning (FQL)** [14](#ref-14).`,
        r`**First way: DPPO, step by step.** The probability of the finished movement cannot be computed, but the probability of *each small step* can. A step from $a_t^k$ to $a_t^{k-1}$ follows a normal distribution, $\pi_\theta(a_t^{k-1} \mid a_t^k, o_t) = \mathcal{N}(\mu_\theta(a_t^k, k, o_t), \Sigma_k)$. DPPO therefore treats every small step $k = K \dots 1$ like an action of its own, within every movement $t = 0 \dots T-1$ of the robot. All steps that belong to one movement share its result $\hat{A}_t$:`,
      ],
      equations: [
        r`L^{\text{DPPO}}(\theta) = \mathbb{E}_{t, k}\!\left[\min\!\left(r_{t,k}(\theta)\hat{A}_t,\ \operatorname{clip}\!\big(r_{t,k}(\theta), 1-\epsilon, 1+\epsilon\big)\hat{A}_t\right)\right], \qquad r_{t,k}(\theta) = \frac{\pi_\theta(a_t^{k-1} \mid a_t^k, o_t)}{\pi_{\theta_{\text{old}}}(a_t^{k-1} \mid a_t^k, o_t)}`,
      ],
    },
    {
      paragraphs: [
        r`$r_{t,k}(\theta)$ compares the probability of a step after and before the change of the policy. $\hat{A}_t$, the *advantage*, tells how much better the movement was than expected. The limit $\epsilon$, usually $0.1\text{--}0.2$, prevents the policy from changing too much at once.`,
r`**With numbers:** a grasp was better than expected, $\hat{A}_t = +1.8$, and the change makes step $k=4$ more probable by the ratio $r_{t,4} = 1.35$. With $\epsilon = 0.2$, at most $(1 + 0.2) \times 1.8 = 2.16$ counts instead of $2.43$. The probability of the whole movement is never needed.`,
      ],
      diagram: {
        id: "fm-11-3",
        caption:
          "Each column is a movement of the robot, each row one small step from noise to the finished movement. Increase the training round and watch how the samples move away from the obstacle. This is a small model of the idea; its numbers are illustrative.",
      },
    },
    {
      paragraphs: [
        r`**Second way: Flow Q-Learning (FQL).** DPPO always needs new attempts with the present policy, and robot time is expensive. Other methods learn from stored attempts as well. They train a **critic** $\hat{Q}(o, a)$ that estimates how good an action $a$ is in the situation $o$. Two problems appear.`,
r`First, the critic can be very wrong about actions that nobody has ever tried. A policy that simply looks for the highest value finds exactly these errors; methods such as **CQL** [13](#ref-13) lower such values on purpose. Second, corrections would again have to pass through all $K$ steps.`,
        r`FQL [14](#ref-14) solves both. The trained flow policy $\pi_{\text{flow}}(o, z)$ is kept as a guide. A second policy $\mu_\omega(o, z)$ needs only **one step** from the noise $z$ to an action. It looks for high values of $\hat{Q}$ and at the same time has to **stay close to the guide**:`,
      ],
      equations: [
        r`\mathcal{L}_{\text{FQL}}(\omega) = \mathbb{E}_{o, z}\!\left[-\hat{Q}\big(o, \mu_\omega(o, z)\big) + \alpha_{\text{dist}}\,\big\|\mu_\omega(o, z) - \pi_{\text{flow}}(o, z)\big\|_2^2\right]`,
      ],
    },
    {
      paragraphs: [
        r`$z \sim \mathcal{N}(0, I)$ is the same random noise for both policies. The first part of the loss rewards a high value $\hat{Q}$. The second is a penalty for the distance from the guide, and $\alpha_{\text{dist}} > 0$ says how strong it is. We call it the *anchor*.`,
        r`**With numbers.** In a certain situation the guide proposes a safe grasp at $a_{\text{prior}} = 0.42$ with the value $Q = 4.1$. The critic is badly wrong about an untried action: $\hat{Q}(o, 1.65) = 8.9$, while the true value is $-3.0$, a broken mug. Without an anchor the policy chooses $a = 1.65$.`,
r`With $\alpha_{\text{dist}} = 5.0$ this action receives the penalty $5.0 \times (1.65 - 0.42)^2 = 7.56$, and only $8.9 - 7.56 = 1.34$ remains. A small change to $a = 0.48$ has $\hat{Q} = 4.4$ and the penalty $5.0 \times (0.06)^2 = 0.018$, in total **$4.38$**. The policy improves a little and stays where it knows its way.`,
      ],
      diagram: {
        id: "fm-11-4",
        caption:
          "The map on the left shows how good the critic believes each action to be. Make the anchor weaker: the policy jumps to a place where the critic is wrong. With a stronger anchor it stays with the demonstrated grasps.",
      },
      quiz: {
        question:
          "How do DPPO and FQL avoid sending corrections through all denoising steps? When would you use which?",
        answer:
          "DPPO keeps all steps but treats each one as an action whose probability is known, $r_{t,k}$. It suits cases where many new attempts are cheap, for example in a fast simulation or with many robots. FQL trains a second policy $\\mu_\\omega(o, z)$ that needs only *one* step, looks for high values and stays close to the original policy. It can use stored attempts again and again, which suits real robots with little time.",
      },
      expandables: [
        {
          kind: "math",
          title: "Going further: the formulas behind DPPO and FQL",
          subtitle: "The ratio for one small step, and FQL as code",
          paragraphs: [
            r`In DPPO [12](#ref-12) each step $k \to k-1$ follows a normal distribution whose components are independent, $\pi_\theta(a^{k-1} \mid a^k, o) = \mathcal{N}(\mu_\theta(a^k, k, o), \operatorname{diag}(\sigma_k^2))$. The logarithm of the ratio is then a simple sum over the $d$ numbers of a movement. It compares how far the step was from the new and from the old mean:`,
          ],
          equations: [
            r`\log r_{t,k}(\theta) = -\frac{1}{2}\sum_{j=1}^{d} \frac{\big(a_{t,j}^{k-1} - \mu_{\theta,j}(a_t^k, k, o_t)\big)^2 - \big(a_{t,j}^{k-1} - \mu_{\theta_{\text{old}},j}(a_t^k, k, o_t)\big)^2}{\sigma_{k,j}^2}`,
          ],
          code: {
            language: "python",
            content: r`# FQL one-step actor update (no ODE backprop!)
z = torch.randn(B, action_dim)
with torch.no_grad():
    a_prior = integrate_flow_ode(flow_prior, obs, z, steps=10)

a_fast = one_step_actor(obs, z)                 # 1 forward pass
q_val  = critic(obs, a_fast)
distill = ((a_fast - a_prior) ** 2).sum(dim=-1) # stays on flow manifold
loss_actor = (-q_val + alpha_dist * distill).mean()`,
          },
        },
      ],
    },
    {
      heading: "5. RECAP: learning from good and bad attempts",
      paragraphs: [
        r`Changing a model with billions of weights directly by reinforcement learning is risky. A few misleading results can damage what it learned in its first training. Is it possible to **halve the failures and work about twice as fast** while using only the ordinary flow-matching loss ($\mathcal{L}_{\text{CFM}}$)?`,
        r`This is the idea of **RECAP** (RL with Experience and Corrections via Advantage-conditioned Policies), the method behind **$\pi^*_{0.6}$** [17](#ref-17). It is related to advantage-weighted regression (**AWR** [15](#ref-15)), critics that predict distributions (**C51** [16](#ref-16)) and classifier-free guidance (**CFG** [18](#ref-18)). The loss stays the same. Instead, every example receives a **label that tells how good it was**, and the policy learns the difference between good and bad movements.`,
        r`The method has four steps:`,
      ],
      definitions: [
        {
          term: "1. A critic that estimates the remaining time",
          definition:
            r`The critic $p_\psi(V \mid o_t, \ell)$ learns from demonstrations and from the robot's own attempts. For each situation it estimates how many steps are still needed, as a value from $-1$ (time over or failed) to $0$ (finished), and it gives a probability for each value. Because every extra second makes the value worse, it rewards **success and speed** at the same time.`,
        },
        {
          term: "2. The advantage",
          definition:
            r`When an attempt ends after $T$ steps, we know what was really reached: $G_t = -(T - t)/T_{\max}$, with an extra penalty for a failure. The difference from what the critic expected is the advantage, $A_t = G_t - \mathbb{E}_{V \sim p_\psi}[V(o_t, \ell)]$. If it is positive, the robot did better than expected.`,
        },
        {
          term: "3. A label for good and bad",
          definition:
            r`If the advantage is above a limit $\epsilon_\ell$ that depends on the task, the label is $I_t = \mathbb{1}[A_t > \epsilon_\ell] = 1$, otherwise $0$. Corrections by a person always receive $I_t = 1$, because they save an attempt.`,
        },
        {
          term: "4. Training with the label",
          definition:
            r`The policy $\pi_\theta(A_t \mid o_t, \ell, I_t)$ is trained on *all* attempts, including the bad ones, with the ordinary loss $\mathcal{L}_{\text{CFM}}$; sometimes the label is left out. At work the label is always set to $I_t = 1$. Classifier-free guidance [18](#ref-18) can move the actions even further away from the bad examples.`,
        },
      ],
      equations: [
        r`A_t = G_t - \mathbb{E}_{V \sim p_\psi}[V(o_t, \ell)], \qquad I_t = \mathbb{1}[A_t > \epsilon_\ell], \qquad v_{\text{CFG}}(a^\tau) = v_\theta(a^\tau \mid o_t, \varnothing) + w\Big(v_\theta(a^\tau \mid o_t, I_t=1) - v_\theta(a^\tau \mid o_t, \varnothing)\Big)`,
      ],
    },
    {
      paragraphs: [
        r`The first two formulas are the advantage and the label. The third is the guidance: it takes the movement without a label and goes a step $w$ in the direction of "good".`,
r`**An example.** A robot makes coffee or folds a box and has at most $T_{\max} = 400$ steps. At $t = 120$ the critic expects $\mathbb{E}[V(o_{120}, \ell)] = -0.55$, that is, another 220 steps. In a good attempt the robot finishes at $T = 260$: $G_{120} = -(260 - 120)/400 = -0.35$, and the advantage is $A_{120} = -0.35 - (-0.55) = +0.20$. With $\epsilon_\ell = 0.05$ the label is $1$.`,
r`In a hesitant attempt it finishes only at $T = 390$: $G_{120} = -(390 - 120)/400 = -0.675$ and $A_{120} = -0.125 < 0.05$, so the label is $0$. From both the policy learns what a fluent movement looks like. In the paper, the policy with the label set to $1$ made espresso, assembled boxes and folded laundry with **more than twice the throughput** on the hardest tasks and roughly half the failures. Most tasks reached a success of 90% or more [17](#ref-17).`,
      ],
      diagram: {
        id: "fm-11-5",
        caption:
          "Move through the training rounds and through the time of an attempt. Compare what the critic expected with what was reached, and see how each step receives its label. The curves are illustrative, not measurements from the paper.",
      },
      quiz: {
        question:
          "Why does RECAP keep failed and slow attempts with the label $I_t = 0$ instead of deleting them and imitating only the good ones?",
        answer:
          "Without bad attempts the policy would not learn the difference. Guidance (CFG) would also be impossible, because it moves the actions *away* from the examples labelled $I_t = 0$ towards those with $I_t = 1$. With both kinds, the ordinary loss $\\mathcal{L}_{\\text{CFM}}$ uses all the data, and the policy learns the small differences between a fluent movement and a hesitant one.",
      },
      expandables: [
        {
          kind: "reading",
          title: "Going further: where RECAP comes from",
          subtitle: "Critics with distributions, advantage-weighted regression and guidance",
          papers: [
            {
              authors: "Bellemare, Dabney & Munos",
              year: "2017",
              title: "A Distributional Perspective on Reinforcement Learning (C51)",
              venue: "ICML 2017",
              url: "https://arxiv.org/abs/1707.06887",
              takeaway: "Showed that predicting the probabilities of many possible values works better than predicting one average. RECAP's critic does this.",
            },
            {
              authors: "Peng, Kumar, Zhang & Levine",
              year: "2019",
              title: "Advantage-Weighted Regression: Simple and Scalable Off-Policy Reinforcement Learning",
              venue: "arXiv:1910.00177",
              url: "https://arxiv.org/abs/1910.00177",
              takeaway: "Turned reinforcement learning into imitation in which better actions count more.",
            },
            {
              authors: "Ho & Salimans",
              year: "2022",
              title: "Classifier-Free Diffusion Guidance",
              venue: "NeurIPS Workshop / arXiv:2207.12598",
              url: "https://arxiv.org/abs/2207.12598",
              takeaway: "Showed how the difference between generation with and without a condition can strengthen the condition. RECAP uses it to move away from bad examples.",
            },
            {
              authors: "Physical Intelligence",
              year: "2025",
              title: "$\\pi^*_{0.6}$: a VLA That Learns From Experience",
              venue: "arXiv:2511.14759",
              url: "https://arxiv.org/abs/2511.14759",
              takeaway: "Combines the critic, the label $I_t$ and guidance. On real robots most tasks, such as espresso and laundry, reach a success of 90% or more.",
            },
          ],
        },
      ],
    },
    {
      heading: "6. The three stages of training",
      paragraphs: [
        r`None of these methods is enough on its own. Modern robot policies are usually trained in **three stages**:`,
      ],
      list: [
        r`**Stage 1, pretraining.** A vision-language model is trained further with large collections from many robots and hundreds of places (**Open X-Embodiment** [7](#ref-7), **DROID** [8](#ref-8), data from portable grippers [4](#ref-4)). The robot learns to see and to understand, but in difficult tasks it still fails often.`,
        r`**Stage 2, training for the task.** Demonstrations with ALOHA [1](#ref-1), Mobile ALOHA [3](#ref-3), GELLO [2](#ref-2) or UMI, made where the robot will work, are learned with flow matching. Most trials now succeed, though not faster than the people who gave the demonstrations, and rare cases still fail.`,
        r`**Stage 3, practice.** The robot works by itself and improves through corrections (HG-DAgger [10](#ref-10)), rewards (DPPO [12](#ref-12), FQL [14](#ref-14)) or labelled attempts (RECAP [17](#ref-17)). After several rounds it recovers from its own mistakes. With RECAP, most tasks reached **90% success or more**, and the throughput more than doubled.`,
      ],
      diagram: {
        id: "fm-11-6",
        caption:
          "Divide the effort between the three stages. What happens if one of them is left out? The numbers come from a simple model made for this figure.",
      },
      quiz: {
        question:
          "A team leaves out stages 1 and 2 and wants to teach a robot to fold a shirt only with RECAP or DPPO. What goes wrong?",
        answer:
          "A robot without any training will practically never fold a shirt by accident, because this takes minutes and many correct steps. Every attempt ends with a failure ($G_t \\approx -1$), so there is no better attempt to learn from. The first two stages bring the policy close enough to succeed in many of the trials. Then the third can make it more reliable and faster.",
      },
      expandables: [
        {
          kind: "reading",
          title: "Going further: large data collections",
          subtitle: "Open X-Embodiment, DROID, Mobile ALOHA and scaling laws",
          papers: [
            {
              authors: "Open X-Embodiment Collaboration",
              year: "2023",
              title: "Open X-Embodiment: Robotic Learning Datasets and RT-X Models",
              venue: "ICRA 2024",
              url: "https://arxiv.org/abs/2310.08864",
              takeaway: "Collected more than 1 million recordings of 22 robots from 21 laboratories and showed that robots can learn from the data of other robots.",
            },
            {
              authors: "Khazatsky et al.",
              year: "2024",
              title: "DROID: A Large-Scale In-The-Wild Robot Manipulation Dataset",
              venue: "RSS 2024",
              url: "https://arxiv.org/abs/2403.12945",
              takeaway: "76,000 demonstrations in 564 places and 86 tasks, in homes and offices. Training with them made policies more successful and more robust.",
            },
            {
              authors: "Fu, Zhao & Finn",
              year: "2024",
              title: "Mobile ALOHA: Learning Bimanual Mobile Manipulation with Low-Cost Whole-Body Teleoperation",
              venue: "CoRL 2024",
              url: "https://arxiv.org/abs/2401.02117",
              takeaway: "Shows that data from fixed stations also helps a moving robot: 80–90% and more on long tasks with only 50 new demonstrations.",
            },
            {
              authors: "Lin, Hu, Sheng, Wen, You & Gao",
              year: "2024",
              title: "Data Scaling Laws in Imitation Learning for Robotic Manipulation",
              venue: "arXiv:2410.18647",
              url: "https://arxiv.org/abs/2410.18647",
              takeaway: "Measures how success grows with different objects and places, and so helps to plan what to collect.",
            },
          ],
        },
      ],
    },
    {
      heading: "What to remember",
      paragraphs: [
        r`Collect data in many places, more than 3 times faster with portable grippers [4](#ref-4), and prefer new places to repetitions [6](#ref-6). Let people correct the robot, so that it learns the way back [10](#ref-10). Then let it learn from its own attempts with DPPO [12](#ref-12), FQL [14](#ref-14) or RECAP [17](#ref-17), which makes it more reliable and faster.`,
        r`Now suppose that your policy succeeds in 96% of your own tests. Three questions remain. Can you trust this number? How does a model with billions of weights become fast enough for a real robot, for example 20 ms instead of 185 ms? And how do you make sure that it never hits a glass or a person, even when the sun blinds the camera? These are the questions of **Chapter 12**, the last of this book. It also looks at six problems that are still open.`,
      ],
    },
  ],
  references: [
    {
      id: 1,
      authors: "Zhao, T. Z., Kumar, V., Levine, S., & Finn, C.",
      year: "2023",
      title: "Learning Fine-Grained Bimanual Manipulation with Low-Cost Hardware",
      venue: "Robotics: Science and Systems (RSS 2023)",
      url: "https://arxiv.org/abs/2304.13705",
      note: "Introduces the station ALOHA with two arms and the method Action Chunking with Transformers (ACT).",
    },
    {
      id: 2,
      authors: "Wu, P., Shentu, Y., Yi, Z., Lin, X., & Abbeel, P.",
      year: "2024",
      title: "GELLO: A General, Low-Cost, and Intuitive Teleoperation Framework for Robot Manipulators",
      venue: "IEEE/RSJ International Conference on Intelligent Robots and Systems (IROS 2024)",
      url: "https://arxiv.org/abs/2309.13037",
      note: "Cheap 3D-printed copies of robot arms for easy steering.",
    },
    {
      id: 3,
      authors: "Fu, Z., Zhao, T. Z., & Finn, C.",
      year: "2024",
      title: "Mobile ALOHA: Learning Bimanual Mobile Manipulation with Low-Cost Whole-Body Teleoperation",
      venue: "Conference on Robot Learning (CoRL 2024)",
      url: "https://arxiv.org/abs/2401.02117",
      note: "Puts two arms on a moving base and shows that data from fixed stations helps as well.",
    },
    {
      id: 4,
      authors: "Chi, C., Xu, Z., Pan, C., Cousineau, E., Burchfiel, B., Feng, S., Tedrake, R., & Song, S.",
      year: "2024",
      title: "Universal Manipulation Interface: In-The-Wild Robot Teaching Without In-The-Wild Robots",
      venue: "Robotics: Science and Systems (RSS 2024)",
      url: "https://arxiv.org/abs/2402.10329",
      note: "A portable gripper with a wide-angle camera for demonstrations in any place, more than 3 times faster than teleoperation.",
    },
    {
      id: 5,
      authors: "Xu, M., Zhang, H., Hou, Y., Xu, Z., Fan, L., Veloso, M., & Song, S.",
      year: "2025",
      title: "DexUMI: Using Human Hand as the Universal Manipulation Interface for Dexterous Manipulation",
      venue: "Conference on Robot Learning (CoRL 2025)",
      url: "https://arxiv.org/abs/2505.21864",
      note: "Records human hands with a light frame and replaces them by robot hands in the video.",
    },
    {
      id: 6,
      authors: "Lin, F., Hu, Y., Sheng, P., Wen, C., You, J., & Gao, Y.",
      year: "2024",
      title: "Data Scaling Laws in Imitation Learning for Robotic Manipulation",
      venue: "arXiv preprint arXiv:2410.18647",
      url: "https://arxiv.org/abs/2410.18647",
      note: "Shows that success in new surroundings follows a power law in the number of places and objects.",
    },
    {
      id: 7,
      authors: "Open X-Embodiment Collaboration",
      year: "2023",
      title: "Open X-Embodiment: Robotic Learning Datasets and RT-X Models",
      venue: "IEEE International Conference on Robotics and Automation (ICRA 2024)",
      url: "https://arxiv.org/abs/2310.08864",
      note: "More than 1 million recordings from 22 robots for training models across robots.",
    },
    {
      id: 8,
      authors: "Khazatsky, A., Pertsch, K., Nair, S., Balakrishna, A., Dasari, S., et al.",
      year: "2024",
      title: "DROID: A Large-Scale In-The-Wild Robot Manipulation Dataset",
      venue: "Robotics: Science and Systems (RSS 2024)",
      url: "https://arxiv.org/abs/2403.12945",
      note: "76,000 recordings from 564 places and 86 tasks.",
    },
    {
      id: 9,
      authors: "Ross, S., Gordon, G. J., & Bagnell, J. A.",
      year: "2011",
      title: "A Reduction of Imitation Learning and Structured Prediction to No-Regret Online Learning",
      venue: "AISTATS 2011",
      url: "https://arxiv.org/abs/1011.0686",
      note: "Proves how small errors add up in imitation, $O(T^2 \\epsilon)$, and introduces DAgger.",
    },
    {
      id: 10,
      authors: "Kelly, M., Sidrane, C., Driggs-Campbell, K., & Kochenderfer, M. J.",
      year: "2019",
      title: "HG-DAgger: Interactive Imitation Learning with Human Experts",
      venue: "IEEE International Conference on Robotics and Automation (ICRA 2019)",
      url: "https://arxiv.org/abs/1810.02890",
      note: "A person watches and takes over when needed; the corrections become training data.",
    },
    {
      id: 11,
      authors: "Schulman, J., Wolski, F., Dhariwal, P., Radford, A., & Klimov, O.",
      year: "2017",
      title: "Proximal Policy Optimization Algorithms",
      venue: "arXiv preprint arXiv:1707.06347",
      url: "https://arxiv.org/abs/1707.06347",
      note: "A widely used method of reinforcement learning that limits each change of the policy; the basis of DPPO.",
    },
    {
      id: 12,
      authors: "Ren, A. Z., Lidard, J., Ankile, L. L., Simeonov, A., Agrawal, P., Majumdar, A., Burchfiel, B., Dai, H., & Simchowitz, M.",
      year: "2024",
      title: "Diffusion Policy Policy Optimization",
      venue: "ICLR 2025 / arXiv:2409.00588",
      url: "https://arxiv.org/abs/2409.00588",
      note: "Applies PPO to every small step of a diffusion policy.",
    },
    {
      id: 13,
      authors: "Kumar, A., Zhou, A., Tucker, G., & Levine, S.",
      year: "2020",
      title: "Conservative Q-Learning for Offline Reinforcement Learning",
      venue: "Advances in Neural Information Processing Systems (NeurIPS 2020)",
      url: "https://arxiv.org/abs/2006.04779",
      note: "Lowers the estimated value of actions that do not occur in the data.",
    },
    {
      id: 14,
      authors: "Park, S., Li, Q., & Levine, S.",
      year: "2025",
      title: "Flow Q-Learning",
      venue: "International Conference on Machine Learning (ICML 2025) / arXiv:2502.02538",
      url: "https://arxiv.org/abs/2502.02538",
      note: "Trains a policy with a single step that looks for high values and stays close to a flow policy.",
    },
    {
      id: 15,
      authors: "Peng, X. B., Kumar, A., Zhang, G., & Levine, S.",
      year: "2019",
      title: "Advantage-Weighted Regression: Simple and Scalable Off-Policy Reinforcement Learning",
      venue: "arXiv preprint arXiv:1910.00177",
      url: "https://arxiv.org/abs/1910.00177",
      note: "Learns from rewards by imitation in which better actions count more.",
    },
    {
      id: 16,
      authors: "Bellemare, M. G., Dabney, W., & Munos, R.",
      year: "2017",
      title: "A Distributional Perspective on Reinforcement Learning",
      venue: "International Conference on Machine Learning (ICML 2017)",
      url: "https://arxiv.org/abs/1707.06887",
      note: "Introduces critics that predict probabilities for many values; used in RECAP.",
    },
    {
      id: 17,
      authors: "Physical Intelligence",
      year: "2025",
      title: "$\\pi^*_{0.6}$: a VLA That Learns From Experience",
      venue: "arXiv preprint arXiv:2511.14759",
      url: "https://arxiv.org/abs/2511.14759",
      note: "Introduces RECAP and the policy $\\pi^*_{0.6}$, which learns from its own attempts and from corrections.",
    },
    {
      id: 18,
      authors: "Ho, J., & Salimans, T.",
      year: "2022",
      title: "Classifier-Free Diffusion Guidance",
      venue: "NeurIPS Workshop / arXiv:2207.12598",
      url: "https://arxiv.org/abs/2207.12598",
      note: "Strengthens a condition by comparing generation with and without it.",
    },
  ],
};
