import type { Chapter } from "@/lib/types";

// Foundation Models for Robots, Chapter 12.
// Uses String.raw (`r`) so LaTeX backslashes are preserved verbatim.
// Never place a dollar-brace interpolation inside `r` template strings.
const r = String.raw;

export const fmChapter12: Chapter = {
  slug: "chapter-12-deployment-and-frontiers",
  number: "12",
  title: "Testing, speed, safety and open questions",
  summary:
    "What it takes to use a robot model in the real world: honest tests, fast computation, a safety filter that does not depend on learning, and six problems that nobody has solved yet.",
  published: "Dec 5, 2026",
  updated: "Dec 22, 2026",
  futureRef:
    "Programs and number formats that make models faster (FP8, INT4, TensorRT-LLM) will keep improving, and some of the six open problems, especially touch and shared tests on real robots, will change quickly. The working habits in this chapter should last longer: do not judge a robot by its error on recorded data; mix the trials of two policies and give a range, not only a percentage; round the large language model more strongly than the part that creates movements, and compute its results only once; and never let a robot work near people or fragile things without a safety filter, such as a control barrier function, whose behaviour can be proved under clearly stated assumptions.",
  introLiterature: {
    summary:
      "Six papers for this chapter: testing in simulation, honest statistics, fast computation, two ways to make movements safe, and a robot policy that keeps improving at work.",
    papers: [
      {
        id: 2,
        authors: "Li, Hsu, Gu, Pertsch, et al.",
        year: "2024",
        title: "Evaluating Real-World Robot Manipulation Policies in Simulation (SimplerEnv)",
        venue: "CoRL 2024",
        url: "https://arxiv.org/abs/2405.05941",
        note: "Matches the pictures and the motor behaviour of a simulation to the real robot, so that both rank policies in nearly the same order.",
      },
      {
        id: 7,
        authors: "Wilson, E. B.",
        year: "1927",
        title: "Probable Inference, the Law of Succession, and Statistical Inference",
        venue: "Journal of the American Statistical Association, Vol. 22, No. 158",
        note: "Gives the range in which a success rate probably lies, also when there are only a few trials.",
      },
      {
        id: 10,
        authors: "Black, Galliker & Levine",
        year: "2025",
        title: "Real-Time Execution of Action Chunking Flow Policies (RTC)",
        venue: "arXiv:2506.07339",
        url: "https://arxiv.org/abs/2506.07339",
        note: "Computes the next sequence of actions while the present one is still running, without pauses or jumps.",
      },
      {
        id: 13,
        authors: "Ames, Coogan, Egerstedt, Notomista, Sreenath & Tabuada",
        year: "2019",
        title: "Control Barrier Functions: Theory and Applications",
        venue: "European Control Conference (ECC 2019)",
        url: "https://arxiv.org/abs/1903.11199",
        note: "Describes the safety filter: it changes a command as little as possible so that the robot stays in the safe area.",
      },
      {
        id: 14,
        authors: "Hogan, N.",
        year: "1985",
        title: "Impedance Control: An Approach to Manipulation (Parts I–III)",
        venue: "ASME Journal of Dynamic Systems, Measurement, and Control, Vol. 107",
        note: "Lets a robot behave like a soft spring when it touches something.",
      },
      {
        id: 16,
        authors: "Physical Intelligence",
        year: "2025",
        title: "$\\pi^*_{0.6}$: a VLA That Learns From Experience",
        venue: "arXiv:2511.14759",
        url: "https://arxiv.org/abs/2511.14759",
        note: "Presents a policy that improves through its own attempts and works reliably for many hours.",
      },
    ],
  },
  sections: [
    {
      paragraphs: [
        r`*A learner driver has passed every exercise in the practice yard. Before she drives alone, others want to know more. How does she drive in traffic, and not just once? Does she react quickly enough? And is there a brake that works even when she makes a mistake? We ask the same questions about a robot.*`,
      ],
    },
    {
      heading: "What this chapter covers",
      paragraphs: [
        r`In Chapter 11 a policy learned to succeed in 90% or more of its trials in most tasks. Between a good policy and a robot that people can use, four difficulties remain. The error on recorded data can say the opposite of what happens on the robot. A few trials can look like a breakthrough by chance. The model may be too slow to react when it touches something. And a neural network gives no guarantee about the worst case.`,
        r`This chapter brings together ideas from the whole book: models that see and read, policies with flow matching, a slow and a fast part in one model, world models and learning from experience. There are six steps:`,
      ],
      list: [
        r`Why a small **error on recorded data** can mislead [1](#ref-1), and how the simulation **SimplerEnv** [2](#ref-2) helps.`,
        r`How to compare two policies fairly, with mixed trials and the **Wilson interval** [7](#ref-7).`,
        r`How one decision becomes faster, from 185 ms to 20.0 ms, by keeping results, shorter numbers [8](#ref-8), fewer steps [9](#ref-9) and computing ahead [10](#ref-10), and how physics can guide a trained model [11](#ref-11).`,
        r`How to keep the robot safe, with a **control barrier function** [13](#ref-13), soft contact (**impedance control** [14](#ref-14)), touch [15](#ref-15) and a watch for surprises.`,
        r`Six problems that are still open.`,
        r`A look back at all twelve chapters.`,
      ],
    },
    {
      heading: "1. When a smaller error means a worse robot",
      paragraphs: [
        r`With language models or image recognition, a smaller error on test data almost always means a better model. For robots this can be wrong. A policy may have the smallest mean squared error (MSE) between its actions and recorded ones, and still succeed in **0%** of the trials on the real robot.`,
        r`The reason is that a task often has several good solutions [1](#ref-1). To pass a mug, the robot can go left ($a_{\text{left}}$) or right ($a_{\text{right}}$). A simple network (an MLP, *multilayer perceptron*) trained with MSE gives one answer only: the average of both, straight ahead. If we compare it with one recorded example, its squared error is only half as large as that of a flow policy, which sometimes takes the other good path. And yet the average leads straight into the mug.`,
        r`For two equally good movements $a_{\text{left}}$ and $a_{\text{right}}$ we can write this down exactly:`,
      ],
      equations: [
        r`\hat{a}_{\text{MLP}} = \mathbb{E}[a \mid o] = \frac{1}{2}a_{\text{left}} + \frac{1}{2}a_{\text{right}}, \qquad \operatorname{MSE}(\hat{a}_{\text{MLP}}) = \frac{1}{4}\|a_{\text{left}} - a_{\text{right}}\|_2^2 < \mathbb{E}\big[\|a_{\text{Flow}} - a_{\text{gt}}\|_2^2\big] = \frac{1}{2}\|a_{\text{left}} - a_{\text{right}}\|_2^2`,
      ],
    },
    {
      paragraphs: [
        r`$\hat{a}_{\text{MLP}}$ is the answer of the averaging network, $a_{\text{Flow}}$ a random choice of the flow policy, and $a_{\text{gt}}$ the recorded action. The first equation says that the network predicts the average. The comparison says that the average has only half the expected error of the policy that really chooses.`,
        r`**With numbers.** A peg can go into one of two slots. The right sideways speeds are $a_{\text{left}} = -0.20\text{ m/s}$ and $a_{\text{right}} = +0.20\text{ m/s}$; with $a = 0$ the peg hits the wall between them. The network predicts $\hat{a}_{\text{MLP}} = 0.00$. Its error on recorded data is $(0 - 0.20)^2 = 0.04$, and its success is **0%**.`,
r`The flow policy chooses $-0.20$ or $+0.20$, each half of the time. In one half it agrees with the recording (error $0$), in the other it takes the second path (error $0.40^2 = 0.16$). The average error is $0.08$, or about $0.19$ with the usual variation of real movements. This is worse on paper, but the policy succeeds in **96%** of the trials.`,
        r`So we have to let a policy act and look at the result. This is called a test **in closed loop**. Since 500 real trials for every version of a model would take too long, **SimplerEnv** [2](#ref-2) does this in simulation. It matches both what the robot sees (background and camera) and how it moves (motor behaviour, delays, how the gripper gives way). In the version that matches the pictures most closely, the success in simulation agrees well with the success on the real robot: the correlation is about $r = 0.92$ on average, where 1 would be perfect. Weak versions can be sorted out in minutes, before a real arm moves.`,
      ],
      diagram: {
        id: "fm-12-1",
        caption:
          "A peg can go into the upper or the lower slot. Compare the policy that averages with the one that chooses: which has the smaller error on recorded data, and which one succeeds? The numbers come from a small model of this task.",
      },
      quiz: {
        question:
          "You train two versions of a policy that lays cables with two hands. Version A has an error (MSE) of 0.03 on recorded data, version B, a flow policy, 0.16. Why could B be much better on the real robot? What must a simulation be able to do to show this?",
        answer:
          "A cable can be laid in different ways, over or under, left or right. A version with a small error often moves towards the average of these ways and hits the obstacle. The flow policy decides for one way each time. This gives a larger error when the recording happened to use another way, but it works. A simulation shows this only if the policy *acts* in it from beginning to end, and if pictures and motor behaviour match the real robot, as in SimplerEnv.",
      },
      expandables: [
        {
          kind: "math",
          title: "Going further: why the average always has the smaller error",
          subtitle: "A short proof with mean and variance",
          paragraphs: [
            r`Let $p(a \mid o)$ describe which actions people choose in the situation $o$, and let $\mu(o) = \mathbb{E}[a \mid o]$ be their average. For any prediction $\hat{a}(o)$, the expected squared error has two parts: the distance from the average, and the spread of the actions themselves.`,
          ],
          equations: [
            r`\mathbb{E}_{a \sim p(\cdot \mid o)}\!\left[\|\hat{a}(o) - a\|_2^2\right] = \|\hat{a}(o) - \mu(o)\|_2^2 + \operatorname{tr}\!\big(\operatorname{Cov}(a \mid o)\big)`,
            r`\mathbb{E}_{a_{\text{Flow}},\, a_{\text{gt}} \stackrel{\text{iid}}{\sim} p(\cdot \mid o)}\!\left[\|a_{\text{Flow}} - a_{\text{gt}}\|_2^2\right] = 2\,\operatorname{tr}\!\big(\operatorname{Cov}(a \mid o)\big)`,
          ],
          list: [
            r`A network that predicts exactly the average, $\hat{a}(o) = \mu(o)$, makes the first part zero. Only the spread $\operatorname{tr}(\operatorname{Cov}(a \mid o))$ remains, and no prediction can have a smaller squared error.`,
            r`A perfect flow policy chooses like the people themselves, $a_{\text{Flow}} \sim p(a \mid o)$. Compared with one recorded action it has **twice** this error, $2\operatorname{tr}(\operatorname{Cov})$. All its actions are good ones, while the average $\mu(o)$ may lie between them, where nobody would go.`,
          ],
        },
      ],
    },
    {
      heading: "2. How many trials are enough?",
      paragraphs: [
        r`The last decision is made on the real robot. Suppose policy A succeeds in 14 of 20 trials (70%) in the morning, and policy B in 17 of 20 (85%) in the afternoon. Is B really better? Perhaps the light was different, the motors were warmer, or it was simply luck, as when you throw a coin 20 times.`,
        r`Two rules help. First, **mix the trials**. Before each one, chance decides whether A or B is used, the scene is prepared in the same way every time, and nobody knows which policy is running. Changes of light and worn grippers then affect both equally. Second, **give a range, not just a percentage**: the 95% **Wilson interval** [7](#ref-7). The simpler and widely used Wald formula, $\hat{p} \pm 1.96\sqrt{\hat{p}(1-\hat{p})/n}$, fails with few trials. At 0% or 100% it claims perfect certainty, and it can go below 0% or above 100%.`,
      ],
      equations: [
        r`\text{CI}_{\text{Wilson}} = \frac{\hat{p} + \frac{z^2}{2n} \pm z\sqrt{\frac{\hat{p}(1-\hat{p})}{n} + \frac{z^2}{4n^2}}}{1 + \frac{z^2}{n}}`,
      ],
    },
    {
      paragraphs: [
        r`$\hat{p} = k / n$ is the measured success rate, with $k$ successes in $n$ independent trials. $z = 1.96$ belongs to a certainty of 95% ($z^2 \approx 3.8416$). The formula gives a lower and an upper limit. The term $z^2/(2n)$ moves extreme results a little towards the middle, so both limits always stay between $0$ and $1$.`,
        r`Let us compare 20 and 100 trials, both with a measured success of $\hat{p} = 0.80$:`,
      ],
      list: [
        r`**20 trials** ($k = 16$): $z^2/(2n) = 3.8416/40 = 0.0960$, the denominator is $1 + 3.8416/20 = 1.1921$, and the root is $\sqrt{0.16/20 + 3.8416/1600} = \sqrt{0.01040} = 0.1020$. The interval is $(0.8960 \pm 0.1999)/1.1921 = \mathbf{[58.4\%,\ 91.9\%]}$, which is **33.5 percentage points** wide. The interval of a policy with 65% ($[43.3\%, 81.9\%]$) overlaps with most of it.`,
        r`**100 trials** ($k = 80$): $z^2/(2n) = 0.0192$, the denominator is $1.0384$, and the root is $\sqrt{0.16/100 + 3.8416/40000} = 0.0412$. The interval is $(0.8192 \pm 0.0807)/1.0384 = \mathbf{[71.1\%,\ 86.7\%]}$, only **15.6 points** wide. Now a policy with 80% can be told apart from one with 60%.`,
      ],
    },
    {
      diagram: {
        id: "fm-12-2",
        caption:
          "Set the true success of two policies and the number of trials. The same test is repeated 200 times in the computer. How often does it show the better policy clearly?",
      },
      quiz: {
        question:
          "A team tests a new policy 10 times. It succeeds 10 times, and the team writes \"100% ± 0%\", using the Wald formula. Why does this make no sense, and what does the Wilson interval say for $k = 10$, $n = 10$?",
        answer:
          "In the Wald formula, $\\sqrt{\\hat{p}(1-\\hat{p})/n}$ becomes zero when $\\hat{p} = 1$, as if 10 trials gave perfect certainty. The Wilson formula with $\\hat{p} = 1, n = 10, z = 1.96$ gives $(1 + 0.1921 \\pm 1.96\\sqrt{0 + 0.00960}) / 1.3842 = (1.1921 \\pm 0.1921)/1.3842 = [72.2\\%,\\ 100.0\\%]$. The true success could well be only 72%.",
      },
      expandables: [
        {
          kind: "math",
          title: "Going further: where the Wilson interval comes from",
          subtitle: "And how to choose the number of trials in advance",
          paragraphs: [
            r`Wilson [7](#ref-7) does not use the measured value $\hat{p}(1-\hat{p})$ for the uncertainty, but the value $p(1-p)$ of the true success rate that we are looking for. The first line leads to a quadratic equation for $p$. The second estimates how many trials each policy needs to show a difference between $p_A$ and $p_B$, where $\bar{p}$ is their average.`,
          ],
          equations: [
            r`|\hat{p} - p| = z\sqrt{\frac{p(1-p)}{n}} \implies \left(1 + \frac{z^2}{n}\right)p^2 - \left(2\hat{p} + \frac{z^2}{n}\right)p + \hat{p}^2 = 0`,
            r`n_{\text{arm}} \approx \frac{(z_{1-\alpha/2} + z_{1-\beta})^2 \cdot 2\bar{p}(1-\bar{p})}{(p_B - p_A)^2}`,
          ],
          list: [
            r`The two solutions of the quadratic equation are the limits of the Wilson interval. They always lie between $0$ and $1$, even for $k = 0$ or $k = n$.`,
            r`Suppose we want to notice a true improvement of 12 percentage points around $\bar{p}=0.78$ in 80% of all tests ($z_{0.8}=0.84$), with the usual level $\alpha=0.05$ ($z_{0.975}=1.96$). Then $n_{\text{arm}} \approx 7.84 \times 2(0.78)(0.22)/0.12^2 \approx 187$ trials are needed for each policy. With 20 trials, real improvements are easily missed and lucky results easily believed.`,
          ],
        },
      ],
    },
    {
      heading: "3. From 5 to 50 decisions per second",
      paragraphs: [
        r`Now the model has to run on the computer inside the robot. Without any special care, a vision-language model with 3 to 7 billion weights and an action part with 10 flow-matching steps needs about **185 ms** for one decision. This makes only **5.4 per second**. A hand that moves at $0.8\text{ m/s}$ covers nearly $15\text{ cm}$ in this time without looking. For putting a plug into a socket, this is far too slow.`,
        r`Three improvements add up. In addition, the next movement can be computed while the present one is still running (**RTC** [10](#ref-10)), and simple physics can guide a trained model during the flow steps, even on a flying robot (**AirVLA** [11](#ref-11)).`,
      ],
      definitions: [
        {
          term: "1. Keep what does not change (KV cache)",
          definition:
            r`During the $K$ small steps that create a movement, the picture and the instruction stay the same. The large vision-language model (VLM) therefore computes its intermediate results, the *keys and values* $(K_{\text{VLM}}, V_{\text{VLM}})$, only **once** for each picture and keeps them in memory. In our example the small action part would otherwise have to work through the description of the picture again in every step.`,
        },
        {
          term: "2. Shorter numbers (quantisation)",
          definition:
            r`The large model spends most of its time reading its weights from memory. If they are stored with fewer digits, in 8-bit formats such as **FP8** or in 4-bit formats such as **INT4**, 2 to 4 times less has to be read, and the meaning hardly changes. LLM.int8() showed this for large language models with 8 bits [8](#ref-8). The **action part stays in the more exact formats BF16 or FP16**, because strong rounding of a movement can make the arm tremble.`,
        },
        {
          term: "3. Fewer steps (distillation)",
          definition:
            r`Flow matching normally needs $K = 10$ steps, one after another. A second training teaches the model to take large steps directly (**consistency or flow-map** models [9](#ref-9)). Then $K = 2$ steps or even one are enough with little loss, and this part becomes 5 times faster.`,
        },
      ],
      equations: [
        r`T_{\text{total}} = T_{\text{enc}} + T_{\text{VLM}}(p_{\text{VLM}}) + K \cdot T_{\text{expert}}(p_{\text{exp}}) + T_{\text{comms}}, \qquad f_{\text{ctrl}} = \frac{1000}{T_{\text{total}}\text{ (ms)}}\text{ Hz}`,
      ],
    },
    {
      paragraphs: [
        r`The time for one decision is the time for the image encoder ($T_{\text{enc}}$), for the large model ($T_{\text{VLM}}$, depending on the number format $p_{\text{VLM}}$), $K$ times the time for one step of the action part ($T_{\text{expert}}$, format $p_{\text{exp}}$), and the time for sending data ($T_{\text{comms}}$). The second formula turns milliseconds into decisions per second.`,
        r`**Step by step, with example numbers.** At first, one decision takes $T_{\text{enc}} = 18\text{ ms}$, $T_{\text{VLM}} = 95\text{ ms}$, $10 \times 6.8\text{ ms} = 68\text{ ms}$ and $T_{\text{comms}} = 4\text{ ms}$, together **$185\text{ ms}$ ($5.4\text{ Hz}$)**. If the results of the large model are **kept**, each step takes $2.4$ instead of $6.8\text{ ms}$ ($10 \times 2.4 = 24\text{ ms}$), and the total is **$141\text{ ms}$ ($7.1\text{ Hz}$)**. With **FP8**, $T_{\text{enc}}$ falls to $9\text{ ms}$ and $T_{\text{VLM}}$ to $34\text{ ms}$, together **$71\text{ ms}$ ($14.1\text{ Hz}$)**.`,
r`Finally, the movement is created in **2 steps** ($2 \times 2.4 = 4.8\text{ ms}$), and the large model works **in the background**. While it computes for $34\text{ ms}$, the fast part uses its last results, which are a little older, and fetching them takes only $T_{\text{VLM,sync}} = 2.2\text{ ms}$. The total is $9 + 2.2 + 4.8 + 4 = \mathbf{20.0\text{ ms}}$, or **$50.0$ decisions per second**.`,
      ],
      diagram: {
        id: "fm-12-3",
        caption:
          "Switch the improvements on one by one. The bars show the time for one decision, and the curves show how well the arm follows a moving object. What happens if the movement itself is rounded too strongly? The times are the example numbers from the text.",
      },
      quiz: {
        question:
          "Why is the large vision-language model stored in INT4 or FP8, while the much smaller action part stays in BF16 or FP16?",
        answer:
          "The large model holds more than 90% of the weights, and reading them takes most of the time. Shorter numbers help a lot there, and the meaning of words and pictures survives the rounding. The action part is small, so rounding would save little. But it produces exact speeds, where differences below a millimetre matter, and rounding errors would go directly into the movement and make contact unstable.",
      },
      expandables: [
        {
          kind: "reading",
          title: "Going further: four papers on fast robot models",
          subtitle: "Shorter numbers, fewer steps, computing ahead and physics as a guide",
          papers: [
            {
              authors: "Dettmers, Lewis, Belkada & Zettlemoyer",
              year: "2022",
              title: "LLM.int8(): 8-bit Matrix Multiplication for Transformers at Scale",
              venue: "NeurIPS 2022",
              url: "https://arxiv.org/abs/2208.07339",
              takeaway: "Shows that a few unusually large values in language models must be treated with care when numbers are shortened to 8 bits.",
            },
            {
              authors: "Song, Dhariwal, Chen & Sutskever",
              year: "2023",
              title: "Consistency Models",
              venue: "ICML 2023",
              url: "https://arxiv.org/abs/2303.01469",
              takeaway: "Teaches a model to reach the result of 10 to 50 small steps in only 1 or 2.",
            },
            {
              authors: "Black, Galliker & Levine",
              year: "2025",
              title: "Real-Time Execution of Action Chunking Flow Policies (RTC)",
              venue: "arXiv:2506.07339",
              url: "https://arxiv.org/abs/2506.07339",
              takeaway: "Keeps the actions that are already being carried out and fits the next sequence smoothly to them.",
            },
            {
              authors: "Tucker, J., Liu, D., Swann, A., Ren, A., Yu, J., Sun, J., et al.",
              year: "2026",
              title: "$\\pi$, But Make It Fly: Physics-Guided Transfer of VLA Models to Aerial Manipulation (AirVLA)",
              venue: "arXiv:2603.25038",
              url: "https://arxiv.org/abs/2603.25038",
              takeaway: "Uses the physics of the load and of narrow passages to guide $\\pi_0$ during its flow steps, so that a model trained on a table can work on a flying robot without new training.",
            },
          ],
        },
      ],
    },
    {
      heading: "4. Safety that does not depend on learning",
      paragraphs: [
        r`A model with 50 decisions per second is fast, but nobody can promise what it will do in the worst case. A bright reflection in a steel sink, or a hand that suddenly appears in the picture, can cause a strange command, straight towards a glass or a person.`,
        r`The rule for real robots is therefore: **the network makes proposals, and a simple filter with known physics has the last word.** Three kinds of protection stand between the command of the model, $u_{\text{VLA}}$, and the motors. The first two are:`,
      ],
      equations: [
        r`u^* = \arg\min_{u} \|u - u_{\text{VLA}}\|_2^2 \quad \text{s.t.} \quad \nabla h(x)^\top f(x, u) + \alpha\, h(x) \ge 0`,
        r`\tau = J(q)^\top\big(K_p (x_d - x) - K_d \dot{x}\big) + g(q)`,
      ],
    },
    {
      paragraphs: [
        r`The first equation is a safety filter with a **control barrier function** (CBF) [13](#ref-13). $h(x)$ is the distance to danger: positive when the robot is safe, zero at the limit, negative after a collision. The filter looks for the speed $u^*$ that is as close as possible to the wish $u_{\text{VLA}}$ and at the same time does not let $h(x)$ shrink too fast. $f(x, u)$ describes how the robot moves (here $\dot{x} = u$), and $\alpha > 0$ says how fast it may approach. The smaller the distance, the slower the approach. This is a small *quadratic program* (QP), a type of problem that a computer solves in less than **0.2 ms**, a thousand times per second.`,
        r`**An example by hand.** A gripper is $4\text{ cm}$ above a glass table. The distance is $h(x) = z - z_{\text{table}} = 0.04\text{ m}$, and it changes with the vertical speed, $\dot{h} = u_z$. Because of an error, the model wants to move down at $u_{\text{VLA}} = -0.80\text{ m/s}$. With $\alpha = 5.0\text{ s}^{-1}$ the filter demands $u_z + 5.0(0.04) \ge 0$, so $u_z \ge -0.20\text{ m/s}$.`,
r`It therefore passes on **$u^* = -0.20\text{ m/s}$**. As the gripper comes closer, the permitted speed becomes smaller and smaller and reaches zero at the glass, so that $h = 0$ is not crossed. Sideways movements $u_x, u_y$ are not changed at all. The proof rests on three conditions: the distance is measured correctly, $f(x, u)$ describes the real motion, and the motors really follow the command.`,
        r`The second equation is **impedance control** [14](#ref-14). When the robot holds a raw egg or turns a stiff tap, a small error in position can cause a large force if the arm insists on its exact place. With impedance control the arm behaves as if it were held by a spring and a damper $(K_p, K_d)$: the further it is from the desired position $x_d$, the more it pulls, but gently. $J(q)^\top$ translates this force into joint torques $\tau$, and $g(q)$ carries the weight of the arm.`,
r`Sensors in the fingertips help as well. **GelSight** [15](#ref-15), for example, sees through a soft surface how an object presses and slips. The gripper can then hold firmly enough that a soapy mug does not slip and gently enough that an egg does not break.`,
        r`The third protection is a **watch for surprises**. A world model (Chapter 7) predicts what the robot should see next, $\hat{z}_{t+1}$. If the real observation $z_{t+1}$ is very different, so that $\|z_{t+1} - \hat{z}_{t+1}\|_2$ rises above a limit $\tau_{\text{OOD}}$, something unusual is happening (OOD, *out of distribution*). The robot then becomes more careful, with a smaller $\alpha$, or stops and asks a person.`,
      ],
      diagram: {
        id: "fm-12-4",
        caption:
          "Drag the forbidden area into the path of the robot. The filter changes the wish of the model only when it has to. The curve on the right shows the distance over time.",
      },
    },
    {
      diagram: {
        id: "fm-12-5",
        caption:
          "Choose an object and change its weight, the friction and the stiffness of the gripper. Compare a gripper that only sees with one that can feel. The limits are invented; a real egg withstands more than this one.",
      },
      quiz: {
        question:
          "A robot arm is 0.03 m away from a person's hand ($h(x) = 0.03$ m, $\\nabla h = 1$ along the line between them), with $\\alpha = 4.0\\text{ s}^{-1}$. What does the filter do if the model wants to move away at +0.60 m/s? And if it wants to move towards the person at -0.50 m/s?",
        answer:
          "The filter demands $u + 4.0(0.03) \\ge 0$, so $u \\ge -0.12\\text{ m/s}$. Moving away at $+0.60\\text{ m/s}$ is allowed and is passed on unchanged. Moving closer at $-0.50\\text{ m/s}$ is too fast. The filter changes it to $u^* = -0.12\\text{ m/s}$, and the arm becomes slower and slower as it comes closer, down to zero before it touches the hand.",
      },
      expandables: [
        {
          kind: "math",
          title: "Going further: the filter as one short formula",
          subtitle: "Solving the problem by hand, and the force needed to hold an object",
          paragraphs: [
            r`For $\dot{x} = u$ and a single distance $h(x)$ with gradient $g = \nabla h(x)$, the problem can be solved without a search. We add the condition with a multiplier $\lambda \ge 0$: $\mathcal{L}(u, \lambda) = \frac{1}{2}\|u - u_{\text{VLA}}\|_2^2 - \lambda(g^\top u + \alpha h(x))$. Setting the derivative to zero gives $u^* = u_{\text{VLA}} + \lambda^* g$. The first line below shows the solution, the second the range of good grip forces.`,
          ],
          equations: [
            r`\lambda^* = \max\!\left(0,\; -\frac{\nabla h(x)^\top u_{\text{VLA}} + \alpha h(x)}{\|\nabla h(x)\|_2^2}\right), \qquad u^* = u_{\text{VLA}} + \lambda^* \nabla h(x)`,
            r`F_{\text{slip}}(m, \mu) = \frac{m g}{2\mu} \le F_{\text{grip}} = K_p \Delta x_{\text{jaw}} \le F_{\text{fracture}}`,
          ],
          list: [
            r`The correction $\lambda^* \nabla h(x)$ points directly away from the danger. Movements along the edge of the safe area pass through unchanged.`,
            r`Two fingers with friction $\mu$ hold a mass $m$ if $2\mu F_{\text{grip}} \ge m g$, so $F_{\text{grip}} \ge m g / (2\mu)$. At the same time the force must stay below the limit $F_{\text{fracture}}$ at which the object breaks.`,
          ],
        },
      ],
    },
    {
      heading: "5. Six open problems",
      paragraphs: [
        r`Robots that can help everywhere, as people can, do not exist yet. The table shows six problems that are still open. Public tests such as **LIBERO** [3](#ref-3), **CALVIN** [4](#ref-4), **RoboCasa** [5](#ref-5) and **BEHAVIOR-1K** [6](#ref-6) help to measure progress.`,
      ],
      table: {
        rows: [
          [
            "Open problem",
            "Why it is difficult today",
            "What a solution would look like",
          ],
          [
            "**1. Touch and force**",
            "Cameras do not see friction, weight, softness or the first small slip, especially when the hand covers the object.",
            "Training with large collections of pictures, touch and forces recorded together.",
          ],
          [
            "**2. Memory over a long time**",
            "Most models see only the last 1–2 seconds. They forget which drawer held the scissors three minutes ago.",
            "A lasting memory of places and events, used by the slow, planning part of the model.",
          ],
          [
            "**3. Fast and reliable world models**",
            "Video models let objects vanish, get contact wrong, and are far too slow for 50 decisions per second.",
            "Small models that agree with measured contact forces and predict more than 20 futures in less than 10 ms.",
          ],
          [
            "**4. Learning without forgetting**",
            "New training can damage old skills, and learning during work can go wrong without protection.",
            "Many robots that learn safely from their work and share what they learned (RECAP, FQL).",
          ],
          [
            "**5. Moving to another body**",
            "A policy usually needs new training when it changes from an arm with 7 joints to a humanoid with 30.",
            "A common description of bodies, so that a model can control a new robot from its construction data and cameras alone.",
          ],
          [
            "**6. Tests that everyone can repeat**",
            "Videos and tests from a team's own laboratory do not show how a robot does in new places or how many trials failed.",
            "Open, blind tests on real robots with the same equipment in many places and with Wilson intervals.",
          ],
        ],
      },
      quiz: {
        question:
          "Why can training with more and more internet videos alone not solve problem 1 (touch and force) or problem 3 (reliable world models)?",
        answer:
          "Videos show pictures, not forces or friction. An empty and a full mug, or a dry and a soapy one, can look the same but need very different grips. A model that only watches cannot learn this. It needs recordings in which robots really touch things, with touch, forces and actions together.",
      },
      expandables: [
        {
          kind: "reading",
          title: "Going further: four public tests",
          subtitle: "Simulated households and long tasks",
          papers: [
            {
              authors: "Liu, Zhu, Gao, Feng, Liu, Zhu & Stone",
              year: "2023",
              title: "LIBERO: Benchmarking Knowledge Transfer for Lifelong Robot Learning",
              venue: "NeurIPS 2023",
              url: "https://arxiv.org/abs/2306.03310",
              takeaway: "130 tasks with instructions in words, which test what a robot can carry over from one task to the next.",
            },
            {
              authors: "Mees, Hermann, Rosete-Beas & Burgard",
              year: "2022",
              title: "CALVIN: A Benchmark for Language-Conditioned Policy Learning for Long-Horizon Robot Manipulation Tasks",
              venue: "IEEE RA-L 2022",
              url: "https://arxiv.org/abs/2112.03227",
              takeaway: "Tests whether a robot can carry out five instructions in a row in an unknown environment.",
            },
            {
              authors: "Nasiriany, Maddukuri, Zhang, Parikh, Lo, Joshi, Mandlekar & Zhu",
              year: "2024",
              title: "RoboCasa: Large-Scale Simulation of Everyday Tasks for Generalist Robots",
              venue: "RSS 2024",
              url: "https://arxiv.org/abs/2406.02523",
              takeaway: "More than 120 kitchens and 2,500 objects for training and testing in simulation.",
            },
            {
              authors: "Li, Zhang, Wong, Gokmen, Srivastava, Martín-Martín, Wang, Levine, Fei-Fei & Wu",
              year: "2024",
              title: "BEHAVIOR-1K: A Human-Centered, Embodied AI Benchmark with 1,000 Everyday Activities and Realistic Simulation",
              venue: "CoRL 2024",
              url: "https://arxiv.org/abs/2403.09227",
              takeaway: "1,000 everyday activities in 50 scenes with solid, soft and liquid things; many need a memory that today's models do not have.",
            },
          ],
        },
      ],
    },
    {
      heading: "6. Looking back at the whole book",
      paragraphs: [
        r`Let us look back once more at all twelve chapters.`,
        r`At the beginning there were robots with rules written by hand, which worked only in tidy factories, and early learned policies that knew a single task. Then the parts came together one by one. Models learned to see and to read, and to connect words with things (Chapters 1 and 2). Actions became sequences, created with diffusion [1](#ref-1) and flow matching, which choose one good way and do not average several (Chapters 3 and 4). Complete models such as **GR00T N1** [12](#ref-12) combine a slow part that thinks with a fast part that moves (Chapters 5 and 6).`,
r`World models gave robots the ability to imagine what happens before they act (Chapters 7 to 10). **Chapter 11** went beyond imitation, with data from many places, human corrections and learning from own attempts, as in $\pi^*_{0.6}$ [16](#ref-16). And this chapter added what a robot needs outside the laboratory: tests in simulation [2](#ref-2), honest numbers [7](#ref-7), 50 decisions per second, and a filter that keeps it safe [13](#ref-13).`,
        r`Seeing, language, planning, control and learning used to be separate fields. In a modern robot they form one loop. Cameras and fingertips observe, the model imagines and decides, the filter checks, the motors move, and what happens becomes the material for the next training.`,
        r`None of the six open problems is solved. But the parts are now good enough to build on, and there is a lot left to discover. If you want to continue, choose one of the figures in this book, change something in it, and try to explain what you see. Many research questions begin like this.`,
      ],
      diagram: {
        id: "fm-12-6",
        caption:
          "Choose a situation and see which parts of the robot react. The three curves show surprise, corrections by the safety filter, and slipping. They are drawn for illustration and were not measured.",
      },
      quiz: {
        question:
          "Follow one situation through Fig 12.6. A robot reaches for a wet glass bottle in an unknown kitchen, and the bottle begins to slip. Which parts react at least 50 times per second? What prevents a collision if the model makes a mistake? And how does the robot become better by tomorrow?",
        answer:
          "The fast part of the model reacts 50 times per second. Together with touch and impedance control it adjusts the grip and the movement without waiting for the slow part. If the model gives a dangerous command, the safety filter needs only 0.2 ms to limit the speed before $h(x)$ reaches zero, and the watch for surprises reports that something is unusual. Afterwards RECAP compares the attempt with what was expected. The clumsy part receives the label $I_t = 0$, a good recovery or the help of a person $I_t = 1$. In the next training the policy learns to hold wet glass better.",
      },
      expandables: [
        {
          kind: "reading",
          title: "Going further: four milestones",
          subtitle: "Papers that connect the first chapter with the last",
          papers: [
            {
              authors: "Chi, Feng, Du, Xu, Cousineau, Burchfiel & Song",
              year: "2023",
              title: "Diffusion Policy: Visuomotor Policy Learning via Action Diffusion",
              venue: "RSS 2023",
              url: "https://arxiv.org/abs/2303.04137",
              takeaway: "Creates sequences of actions from noise, so that several good solutions are not averaged.",
            },
            {
              authors: "Bjorck et al. (NVIDIA GEAR)",
              year: "2025",
              title: "GR00T N1: An Open Foundation Model for Generalist Humanoid Robots",
              venue: "arXiv:2503.14734",
              url: "https://arxiv.org/abs/2503.14734",
              takeaway: "Combines a slow vision-language model with a fast flow-matching part for two-handed and humanoid robots.",
            },
            {
              authors: "Yuan, Dong & Adelson",
              year: "2017",
              title: "GelSight: High-Resolution Robot Tactile Sensors for Estimating Geometry and Force",
              venue: "Sensors, Vol. 17, No. 12",
              takeaway: "A soft fingertip with a camera inside, which shows contact and slipping where the robot's cameras see nothing.",
            },
            {
              authors: "Physical Intelligence",
              year: "2025",
              title: "$\\pi^*_{0.6}$: a VLA That Learns From Experience",
              venue: "arXiv:2511.14759",
              url: "https://arxiv.org/abs/2511.14759",
              takeaway: "Lets a policy learn from its own work with RECAP, so that most tasks reach a success of 90% or more.",
            },
          ],
        },
      ],
    },
  ],
  references: [
    {
      id: 1,
      authors: "Chi, C., Feng, S., Du, Y., Xu, Z., Cousineau, E., Burchfiel, B., & Song, S.",
      year: "2023",
      title: "Diffusion Policy: Visuomotor Policy Learning via Action Diffusion",
      venue: "Robotics: Science and Systems (RSS 2023)",
      url: "https://arxiv.org/abs/2303.04137",
      note: "Creates sequences of actions with diffusion and avoids the average of several solutions.",
    },
    {
      id: 2,
      authors: "Li, X., Hsu, K., Gu, J., Pertsch, K., Mees, O., Walke, H. R., Fu, C., et al.",
      year: "2024",
      title: "Evaluating Real-World Robot Manipulation Policies in Simulation",
      venue: "Conference on Robot Learning (CoRL 2024)",
      url: "https://arxiv.org/abs/2405.05941",
      note: "Tests robot policies in a simulation that matches the real robot in picture and movement.",
    },
    {
      id: 3,
      authors: "Liu, B., Zhu, Y., Gao, C., Feng, Y., Liu, Q., Zhu, Y., & Stone, P.",
      year: "2023",
      title: "LIBERO: Benchmarking Knowledge Transfer for Lifelong Robot Learning",
      venue: "Advances in Neural Information Processing Systems (NeurIPS 2023)",
      url: "https://arxiv.org/abs/2306.03310",
      note: "130 tasks with instructions in words that test how skills carry over to new tasks.",
    },
    {
      id: 4,
      authors: "Mees, O., Hermann, L., Rosete-Beas, E., & Burgard, W.",
      year: "2022",
      title: "CALVIN: A Benchmark for Language-Conditioned Policy Learning for Long-Horizon Robot Manipulation Tasks",
      venue: "IEEE Robotics and Automation Letters (RA-L 2022)",
      url: "https://arxiv.org/abs/2112.03227",
      note: "Tests five instructions in a row in an unknown environment.",
    },
    {
      id: 5,
      authors: "Nasiriany, S., Maddukuri, A., Zhang, L., Parikh, A., Lo, A., Joshi, A., Mandlekar, A., & Zhu, Y.",
      year: "2024",
      title: "RoboCasa: Large-Scale Simulation of Everyday Tasks for Generalist Robots",
      venue: "Robotics: Science and Systems (RSS 2024)",
      url: "https://arxiv.org/abs/2406.02523",
      note: "More than 120 simulated kitchens and 2,500 objects for training and testing.",
    },
    {
      id: 6,
      authors: "Li, C., Zhang, R., Wong, J., Gokmen, C., Srivastava, S., Martín-Martín, R., Wang, C., Levine, S., Fei-Fei, L., & Wu, J.",
      year: "2024",
      title: "BEHAVIOR-1K: A Human-Centered, Embodied AI Benchmark with 1,000 Everyday Activities and Realistic Simulation",
      venue: "Conference on Robot Learning (CoRL 2024)",
      url: "https://arxiv.org/abs/2403.09227",
      note: "1,000 simulated everyday activities with solid, soft and liquid things.",
    },
    {
      id: 7,
      authors: "Wilson, E. B.",
      year: "1927",
      title: "Probable Inference, the Law of Succession, and Statistical Inference",
      venue: "Journal of the American Statistical Association, Vol. 22, No. 158, pp. 209–212",
      note: "Introduces the Wilson interval for success rates.",
    },
    {
      id: 8,
      authors: "Dettmers, T., Lewis, M., Belkada, Y., & Zettlemoyer, L.",
      year: "2022",
      title: "LLM.int8(): 8-bit Matrix Multiplication for Transformers at Scale",
      venue: "Advances in Neural Information Processing Systems (NeurIPS 2022)",
      url: "https://arxiv.org/abs/2208.07339",
      note: "Shows how the numbers in large language models can be shortened to 8 bits.",
    },
    {
      id: 9,
      authors: "Song, Y., Dhariwal, P., Chen, M., & Sutskever, I.",
      year: "2023",
      title: "Consistency Models",
      venue: "International Conference on Machine Learning (ICML 2023)",
      url: "https://arxiv.org/abs/2303.01469",
      note: "Trains models that need only 1–2 steps from noise to the result.",
    },
    {
      id: 10,
      authors: "Black, K., Galliker, M. Y., & Levine, S.",
      year: "2025",
      title: "Real-Time Execution of Action Chunking Flow Policies",
      venue: "arXiv preprint arXiv:2506.07339",
      url: "https://arxiv.org/abs/2506.07339",
      note: "Computes the next action sequence during the present one and joins them smoothly.",
    },
    {
      id: 11,
      authors: "Tucker, J., Liu, D., Swann, A., Ren, A., Yu, J., Sun, J., et al.",
      year: "2026",
      title: "$\\pi$, But Make It Fly: Physics-Guided Transfer of VLA Models to Aerial Manipulation (AirVLA)",
      venue: "arXiv:2603.25038",
      url: "https://arxiv.org/abs/2603.25038",
      note: "Guides $\\pi_0$ with simple physics during its flow steps so that it can control a flying robot.",
    },
    {
      id: 12,
      authors: "Bjorck, J., et al. (NVIDIA GEAR)",
      year: "2025",
      title: "GR00T N1: An Open Foundation Model for Generalist Humanoid Robots",
      venue: "arXiv preprint arXiv:2503.14734",
      url: "https://arxiv.org/abs/2503.14734",
      note: "A model for humanoid robots with a slow and a fast part.",
    },
    {
      id: 13,
      authors: "Ames, A. D., Coogan, S., Egerstedt, M., Notomista, G., Sreenath, K., & Tabuada, P.",
      year: "2019",
      title: "Control Barrier Functions: Theory and Applications",
      venue: "European Control Conference (ECC 2019)",
      url: "https://arxiv.org/abs/1903.11199",
      note: "Describes safety filters that keep a robot in a safe area.",
    },
    {
      id: 14,
      authors: "Hogan, N.",
      year: "1985",
      title: "Impedance Control: An Approach to Manipulation (Parts I–III)",
      venue: "ASME Journal of Dynamic Systems, Measurement, and Control, Vol. 107, No. 1",
      note: "Describes control that makes a robot behave like a spring and a damper on contact.",
    },
    {
      id: 15,
      authors: "Yuan, W., Dong, S., & Adelson, E. H.",
      year: "2017",
      title: "GelSight: High-Resolution Robot Tactile Sensors for Estimating Geometry and Force",
      venue: "Sensors, Vol. 17, No. 12, p. 2762",
      note: "Presents a soft fingertip sensor that measures shape, force and slipping.",
    },
    {
      id: 16,
      authors: "Physical Intelligence",
      year: "2025",
      title: "$\\pi^*_{0.6}$: a VLA That Learns From Experience",
      venue: "arXiv preprint arXiv:2511.14759",
      url: "https://arxiv.org/abs/2511.14759",
      note: "Introduces RECAP and the policy $\\pi^*_{0.6}$, which learns from experience at work.",
    },
  ],
};
