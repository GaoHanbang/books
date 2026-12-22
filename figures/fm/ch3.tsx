"use client";

import { useMemo, useReducer, useRef, useState } from "react";
import {
  R,
  MONO,
  Btn,
  Slider,
  Tabs,
  Stage,
  Legend,
  Readout,
  Transport,
  useRafLoop,
  usePrefersReducedMotion,
  useStageVisibility,
  svgArrow,
  svgPoint,
  clamp,
  lerp,
  mulberry32,
} from "../kit";

// ===========================================================================
// Fig 3.1 · The same movement in three frames
// Drag the mobile base and mug target, rotate the external camera, and inspect
// live 4x4 SE(3) homogeneous transforms proving wrist-relative ΔSE(3) invariance.
// ===========================================================================

type FrameMode = "wrist" | "camera" | "base";

function solve2LinkIK(
  bx: number,
  by: number,
  tx: number,
  ty: number,
  L1: number,
  L2: number,
): { elbow: [number, number]; wrist: [number, number]; q1: number; q2: number; reachRatio: number } {
  const dx = tx - bx;
  const dy = ty - by;
  const rawD = Math.hypot(dx, dy) || 1e-4;
  const maxR = L1 + L2 - 0.03;
  const minR = Math.abs(L1 - L2) + 0.05;
  const d = clamp(rawD, minR, maxR);
  const ux = dx / rawD;
  const uy = dy / rawD;
  const wx = bx + ux * d;
  const wy = by + uy * d;
  const cosQ2 = clamp((d * d - L1 * L1 - L2 * L2) / (2 * L1 * L2), -1, 1);
  const q2 = -Math.acos(cosQ2); // elbow-up configuration in screen-inverted coords
  const alpha = Math.atan2(wy - by, wx - bx);
  const beta = Math.atan2(L2 * Math.sin(q2), L1 + L2 * Math.cos(q2));
  const q1 = alpha - beta;
  const ex = bx + L1 * Math.cos(q1);
  const ey = by + L1 * Math.sin(q1);
  return { elbow: [ex, ey], wrist: [wx, wy], q1, q2, reachRatio: rawD / maxR };
}

export function Fm3_1() {
  const [camYaw, setCamYaw] = useState(35); // degrees
  const [basePos, setBasePos] = useState<[number, number]>([-0.42, -0.36]);
  const [mugPos, setMugPos] = useState<[number, number]>([0.46, 0.24]);
  const [frame, setFrame] = useState<FrameMode>("wrist");
  const dragWhich = useRef<"base" | "mug" | null>(null);

  const L1 = 0.56;
  const L2 = 0.48;

  // Wrist sits 0.36 m back from mug along reach line, clamped to arm reach
  const wristAnchor: [number, number] = useMemo(() => {
    const dx = mugPos[0] - basePos[0];
    const dy = mugPos[1] - basePos[1];
    const d = Math.hypot(dx, dy) || 1e-4;
    const desired = clamp(d - 0.32, 0.22, L1 + L2 - 0.04);
    return [basePos[0] + (dx / d) * desired, basePos[1] + (dy / d) * desired];
  }, [basePos, mugPos]);

  const ik = useMemo(
    () => solve2LinkIK(basePos[0], basePos[1], wristAnchor[0], wristAnchor[1], L1, L2),
    [basePos, wristAnchor],
  );

  // Full 2D+Z SE(3) frames (wrist points toward mug)
  const worldDelta: [number, number] = [
    mugPos[0] - ik.wrist[0],
    mugPos[1] - ik.wrist[1],
  ];
  const wristYawRad = Math.atan2(worldDelta[1], worldDelta[0]);
  const camYawRad = (camYaw * Math.PI) / 180;

  const rot2 = (v: [number, number], ang: number): [number, number] => [
    v[0] * Math.cos(ang) - v[1] * Math.sin(ang),
    v[0] * Math.sin(ang) + v[1] * Math.cos(ang),
  ];

  // Action delta in selected frame
  const cmdVec: [number, number] =
    frame === "wrist"
      ? rot2(worldDelta, -wristYawRad)
      : frame === "camera"
        ? rot2(worldDelta, -(wristYawRad + camYawRad))
        : worldDelta;

  // Baseline reference (camYaw=0, basePos=[-0.42, -0.36]) for drift visualization
  const baseShiftX = basePos[0] - -0.42;
  const baseShiftY = basePos[1] - -0.36;
  const naiveWorldDelta: [number, number] =
    frame === "wrist"
      ? worldDelta
      : frame === "camera"
        ? rot2(worldDelta, camYawRad)
        : [worldDelta[0] - baseShiftX, worldDelta[1] - baseShiftY];

  const driftErr = Math.hypot(
    naiveWorldDelta[0] - worldDelta[0],
    naiveWorldDelta[1] - worldDelta[1],
  );

  // Selected frame angle for displaying SE(3) 4x4 matrix
  const dispAngle =
    frame === "wrist" ? 0 : frame === "camera" ? -camYawRad : wristYawRad;
  const cA = Math.cos(dispAngle);
  const sA = Math.sin(dispAngle);

  // Left panel world -> SVG mapping: x in [38..388], y in [108..392]
  const mapX = (wx: number) => 205 + wx * 155;
  const mapY = (wy: number) => 255 - wy * 155;
  const invMapX = (sx: number) => (sx - 205) / 155;
  const invMapY = (sy: number) => (255 - sy) / 155;

  const [bx0, by0] = [mapX(basePos[0]), mapY(basePos[1])];
  const [ex0, ey0] = [mapX(ik.elbow[0]), mapY(ik.elbow[1])];
  const [wx0, wy0] = [mapX(ik.wrist[0]), mapY(ik.wrist[1])];
  const [tx0, ty0] = [mapX(mugPos[0]), mapY(mugPos[1])];
  const [nx0, ny0] = [
    mapX(ik.wrist[0] + naiveWorldDelta[0]),
    mapY(ik.wrist[1] + naiveWorldDelta[1]),
  ];

  // Overhead camera station + FOV cone
  const camWorld: [number, number] = [-0.62, 0.44];
  const [cx0, cy0] = [mapX(camWorld[0]), mapY(camWorld[1])];
  const coneAng = -0.35 + camYawRad;
  const coneLen = 84;
  const coneL: [number, number] = [
    cx0 + coneLen * Math.cos(coneAng + 0.36),
    cy0 - coneLen * Math.sin(coneAng + 0.36),
  ];
  const coneR: [number, number] = [
    cx0 + coneLen * Math.cos(coneAng - 0.36),
    cy0 - coneLen * Math.sin(coneAng - 0.36),
  ];

  // Wrist camera FOV cone attached to EEF
  const wConeLen = 58;
  const wConeL: [number, number] = [
    wx0 + wConeLen * Math.cos(wristYawRad + 0.32),
    wy0 - wConeLen * Math.sin(wristYawRad + 0.32),
  ];
  const wConeR: [number, number] = [
    wx0 + wConeLen * Math.cos(wristYawRad - 0.32),
    wy0 - wConeLen * Math.sin(wristYawRad - 0.32),
  ];

  // Right-top vector scope center
  const rcx = 540;
  const rcy = 198;
  const rScale = 120;
  const vecTipX = rcx + cmdVec[0] * rScale;
  const vecTipY = rcy - cmdVec[1] * rScale;

  const frameLabel =
    frame === "wrist"
      ? "gripper"
      : frame === "camera"
        ? "camera"
        : "base of the robot";

  const fmtM = (n: number) => `${n >= 0 ? " " : ""}${n.toFixed(2)}`;

  return (
    <Stage
      title="Fig 3.1 · The same movement in three frames"
      ariaLabel={`Movement written in the frame of the ${frameLabel}, camera turned by ${camYaw} degrees and error ${(driftErr * 100).toFixed(1)} centimeters`}
      svgProps={{
        onPointerDown: (e) => {
          const [sx, sy] = svgPoint(e);
          if (Math.hypot(sx - bx0, sy - by0) <= 30) {
            dragWhich.current = "base";
            (e.currentTarget as SVGSVGElement).setPointerCapture(e.pointerId);
          } else if (Math.hypot(sx - tx0, sy - ty0) <= 24) {
            dragWhich.current = "mug";
            (e.currentTarget as SVGSVGElement).setPointerCapture(e.pointerId);
          }
        },
        onPointerMove: (e) => {
          if (!dragWhich.current) return;
          const [sx, sy] = svgPoint(e);
          const wx = clamp(invMapX(sx), -0.82, 0.85);
          const wy = clamp(invMapY(sy), -0.58, 0.62);
          if (dragWhich.current === "base") {
            setBasePos([clamp(wx, -0.82, 0.2), clamp(wy, -0.58, 0.4)]);
          } else {
            setMugPos([clamp(wx, -0.2, 0.88), clamp(wy, -0.45, 0.65)]);
          }
        },
        onPointerUp: (e) => {
          if (!dragWhich.current) return;
          dragWhich.current = null;
          (e.currentTarget as SVGSVGElement).releasePointerCapture(e.pointerId);
        },
      }}
      controls={
        <>
          <Tabs
            options={[
              { id: "wrist", label: "Gripper frame" },
              { id: "camera", label: "Camera frame" },
              { id: "base", label: "Base frame" },
            ]}
            value={frame}
            onChange={setFrame}
          />
          <Slider
            label="camera turned by"
            min={-60}
            max={60}
            step={5}
            value={camYaw}
            onChange={setCamYaw}
            fmt={(v) => `${v >= 0 ? "+" : ""}${v}°`}
          />
          <Btn
            onClick={() => {
              setCamYaw(0);
              setBasePos([-0.42, -0.36]);
              setMugPos([0.46, 0.24]);
            }}
          >
            Reset
          </Btn>
        </>
      }
    >
      <Readout
        x={24}
        y={32}
        rows={[
          { label: "frame", value: frameLabel, color: R.signal },
          {
            label: "command (x, y)",
            value: `(${(cmdVec[0] * 100).toFixed(1)}, ${(cmdVec[1] * 100).toFixed(1)}) cm`,
            color: R.plan,
          },
          {
            label: "error after a move",
            value: `${(driftErr * 100).toFixed(1)} cm`,
            color: driftErr > 0.01 ? R.error : R.goal,
          },
        ]}
      />
      <Legend
        x={490}
        y={30}
        items={[
          { color: R.goal, label: "mug" },
          { color: R.signal, label: "arm with wrist camera" },
          { color: R.plan, label: "commanded movement" },
          { color: R.error, label: "where it would end", dash: true },
        ]}
      />

      {/* Left panel: Live 2-Link Planar Arm + Mobile Base + Overhead Camera */}
      <rect x={36} y={108} width={352} height={284} rx={2} fill={R.card} stroke={R.line} />
      <text x={48} y={126} fontFamily={MONO} fontSize={12} fill={R.world}>
        Drag the base or the mug
      </text>

      {/* Subtle world coordinate grid */}
      {[-0.5, 0, 0.5].map((g) => (
        <g key={`wg${g}`} opacity={0.35}>
          <line x1={mapX(g)} y1={134} x2={mapX(g)} y2={382} stroke={R.line} strokeDasharray="3 3" />
          <line x1={46} y1={mapY(g)} x2={378} y2={mapY(g)} stroke={R.line} strokeDasharray="3 3" />
        </g>
      ))}

      {/* Overhead external camera + rotating FOV cone */}
      <polygon
        points={`${cx0},${cy0} ${coneL[0]},${coneL[1]} ${coneR[0]},${coneR[1]}`}
        fill={R.plan}
        opacity={0.14}
      />
      <line x1={cx0} y1={cy0} x2={coneL[0]} y2={coneL[1]} stroke={R.plan} strokeDasharray="3 3" opacity={0.55} />
      <line x1={cx0} y1={cy0} x2={coneR[0]} y2={coneR[1]} stroke={R.plan} strokeDasharray="3 3" opacity={0.55} />
      <rect x={cx0 - 8} y={cy0 - 6} width={16} height={12} rx={2} fill={R.plan} />
      <text x={cx0 + 12} y={cy0 + 4} fontFamily={MONO} fontSize={12} fill={R.plan}>
        camera
      </text>

      {/* Wrist-mounted camera FOV cone */}
      <polygon
        points={`${wx0},${wy0} ${wConeL[0]},${wConeL[1]} ${wConeR[0]},${wConeR[1]}`}
        fill={R.signal}
        opacity={0.15}
      />

      {/* Mobile base + 2-link kinematic chain */}
      <g style={{ cursor: "grab" }}>
        <rect
          x={bx0 - 24}
          y={by0 - 15}
          width={48}
          height={30}
          rx={2}
          fill="#ffffff"
          stroke={R.ink}
          strokeWidth={2}
        />
        <circle cx={bx0 - 16} cy={by0 + 17} r={4} fill={R.world} />
        <circle cx={bx0 + 16} cy={by0 + 17} r={4} fill={R.world} />
        <text x={bx0} y={by0 + 4} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.ink}>
          base
        </text>
      </g>

      {/* Link 1 & Link 2 */}
      <line x1={bx0} y1={by0} x2={ex0} y2={ey0} stroke={R.signal} strokeWidth={6} strokeLinecap="round" opacity={0.85} />
      <line x1={ex0} y1={ey0} x2={wx0} y2={wy0} stroke={R.signal} strokeWidth={4.5} strokeLinecap="round" />
      <circle cx={ex0} cy={ey0} r={5.5} fill={R.card} stroke={R.signal} strokeWidth={2.5} />

      {/* Target mug */}
      <g style={{ cursor: "grab" }}>
        <circle cx={tx0} cy={ty0} r={13} fill={R.fillGreen} stroke={R.goal} strokeWidth={2.5} />
        <text x={tx0} y={ty0 - 18} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.goal}>
          mug
        </text>
      </g>

      {/* True delta & naive unadapted error */}
      {svgArrow(wx0, wy0, tx0, ty0, R.plan, 3, 9)}
      {driftErr > 0.01 && (
        <g>
          <line
            x1={wx0}
            y1={wy0}
            x2={clamp(nx0, 48, 376)}
            y2={clamp(ny0, 140, 382)}
            stroke={R.error}
            strokeWidth={2.5}
            strokeDasharray="5 4"
          />
          <circle cx={clamp(nx0, 48, 376)} cy={clamp(ny0, 140, 382)} r={5} fill={R.error} />
          <text
            x={clamp(nx0, 74, 345)}
            y={clamp(ny0 - 10, 148, 374)}
            textAnchor="middle"
            fontFamily={MONO}
            fontSize={12}
            fill={R.error}
          >
            miss
          </text>
        </g>
      )}
      <circle cx={wx0} cy={wy0} r={7} fill={R.signal} />
      <text x={wx0 - 8} y={wy0 + 20} fontFamily={MONO} fontSize={12} fill={R.signal}>
        gripper
      </text>

      {/* Right panel: Local vector scope + live 4x4 SE(3) Matrix */}
      <rect x={400} y={108} width={286} height={284} rx={2} fill={R.card} stroke={R.line} />
      <text x={412} y={126} fontFamily={MONO} fontSize={12} fill={R.world}>
        The command as an arrow and as a matrix
      </text>

      <line x1={426} y1={rcy} x2={662} y2={rcy} stroke={R.line} strokeWidth={1.2} />
      <line x1={rcx} y1={140} x2={rcx} y2={252} stroke={R.line} strokeWidth={1.2} />
      <text x={667} y={rcy + 4} fontFamily={MONO} fontSize={12} fill={R.world}>
        +x
      </text>
      <text x={rcx + 6} y={144} fontFamily={MONO} fontSize={12} fill={R.world}>
        +y
      </text>
      <circle cx={rcx} cy={rcy} r={3.5} fill={R.ink} />
      {svgArrow(rcx, rcy, clamp(vecTipX, 426, 662), clamp(vecTipY, 140, 252), R.plan, 3.2, 9)}

      {/* Live 4x4 Homogeneous Matrix Box */}
      <rect x={414} y={266} width={258} height={114} rx={2} fill="#ffffff" stroke={R.line} />
      <text x={424} y={284} fontFamily={MONO} fontSize={12} fill={frame === "wrist" ? R.goal : R.plan}>
        {frame === "wrist"
          ? "Seen from the gripper: does not change"
          : frame === "camera"
            ? "Seen from the camera: turns with it"
            : "Seen from the base: shifts with it"}
      </text>
      {[
        [fmtM(cA), fmtM(-sA), "0.00", fmtM(cmdVec[0])],
        [fmtM(sA), fmtM(cA), "0.00", fmtM(cmdVec[1])],
        ["0.00", "0.00", "1.00", "0.00"],
        ["0.00", "0.00", "0.00", "1.00"],
      ].map((row, i) =>
        row.map((v, j) => (
          <text key={`m${i}-${j}`} x={[466, 516, 566, 636][j]} y={308 + 20 * i} textAnchor="end" fontFamily={MONO} fontSize={12} fill={i < 2 ? R.ink : R.world}>
            {v}
          </text>
        )),
      )}
      <line x1={584} y1={294} x2={584} y2={372} stroke={R.line} strokeWidth={1.2} />

      <text x={360} y={424} textAnchor="middle" fontFamily={MONO} fontSize={12.5} fill={R.world}>
        Move the base or turn the camera: only the movement seen from the gripper stays the same.
      </text>
    </Stage>
  );
}

// ===========================================================================
// Fig 3.2 · Coarse action bins make a robot tremble
// Closed-loop quantized PD controller driving a peg into a tight chamfered hole,
// showing limit-cycle chatter under Uniform bins vs smooth seating under Quantile.
// ===========================================================================

type BinMode = "uniform" | "quantile";

const LAPLACE_B = 0.12;
const LAPLACE_Z = 1 - Math.exp(-1 / LAPLACE_B);

function laplacePdf(a: number): number {
  return Math.exp(-Math.abs(a) / LAPLACE_B) / (2 * LAPLACE_B * LAPLACE_Z);
}

function laplaceCdf(a: number): number {
  const ac = clamp(a, -1, 1);
  if (ac <= 0) {
    return (Math.exp(ac / LAPLACE_B) - Math.exp(-1 / LAPLACE_B)) / (2 * LAPLACE_Z);
  }
  return 1 - (Math.exp(-ac / LAPLACE_B) - Math.exp(-1 / LAPLACE_B)) / (2 * LAPLACE_Z);
}

function laplaceInvCdf(u: number): number {
  const uu = clamp(u, 1e-6, 1 - 1e-6);
  if (uu <= 0.5) {
    return LAPLACE_B * Math.log(2 * uu * LAPLACE_Z + Math.exp(-1 / LAPLACE_B));
  }
  return -LAPLACE_B * Math.log(2 * (1 - uu) * LAPLACE_Z + Math.exp(-1 / LAPLACE_B));
}

function makeBinCenters(B: number, mode: BinMode): { edges: number[]; centers: number[] } {
  const edges: number[] = [];
  for (let j = 0; j <= B; j++) {
    const u = j / B;
    edges.push(mode === "uniform" ? -1 + 2 * u : laplaceInvCdf(u));
  }
  const centers: number[] = [];
  for (let j = 0; j < B; j++) {
    centers.push(0.5 * (edges[j] + edges[j + 1]));
  }
  return { edges, centers };
}

function quantizeToCenters(a: number, edges: number[], centers: number[]): number {
  let lo = 0;
  let hi = centers.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (a < edges[mid + 1]) hi = mid;
    else lo = mid + 1;
  }
  return centers[lo];
}

const SIM_STEPS_32 = 42;

export function Fm3_2() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [bins, setBins] = useState(24);
  const [mode, setMode] = useState<BinMode>("uniform");
  const [stepIdx, setStepIdx] = useState(SIM_STEPS_32 - 1);
  const [playing, togglePlay] = useReducer((p) => !p, false);
  const accRef = useRef(0);

  useRafLoop(
    (dt) => {
      if (!playing) return;
      accRef.current += dt;
      if (accRef.current >= 0.08) {
        accRef.current = 0;
        setStepIdx((s) => (s + 1) % SIM_STEPS_32);
      }
    },
    { playing: playing && inView && !reduced },
  );

  // Run closed-loop PD peg-in-hole velocity quantization simulation
  const { edges, centerWidth, pegTrace, vCmdTrace, vQuantTrace, settled, chatterAmp } = useMemo(() => {
    const { edges: ed, centers: ct } = makeBinCenters(bins, mode);
    const midIdx = Math.floor(bins / 2);
    const cw = ed[midIdx + 1] - ed[midIdx];

    // Peg lateral error x(t) starts at +0.28 (normalized units), hole tolerance is |x| < 0.025
    let x = 0.28;
    const dtSim = 0.14;
    const kp = 1.65;
    const xs: number[] = [x];
    const vcs: number[] = [];
    const vqs: number[] = [];

    for (let t = 0; t < SIM_STEPS_32 - 1; t++) {
      const vDesired = clamp(-kp * x, -1, 1);
      const vQuant = quantizeToCenters(vDesired, ed, ct);
      vcs.push(vDesired);
      vqs.push(vQuant);
      x = clamp(x + vQuant * dtSim, -0.45, 0.45);
      xs.push(x);
    }
    vcs.push(clamp(-kp * x, -1, 1));
    vqs.push(quantizeToCenters(vcs[vcs.length - 1], ed, ct));

    const tail = xs.slice(-12);
    const amp = Math.max(...tail) - Math.min(...tail);
    const maxAbsEnd = Math.max(...tail.map((v) => Math.abs(v)));
    return {
      edges: ed,
      centers: ct,
      centerWidth: cw,
      pegTrace: xs,
      vCmdTrace: vcs,
      vQuantTrace: vqs,
      settled: maxAbsEnd < 0.028,
      chatterAmp: amp,
    };
  }, [bins, mode]);

  // Top-left panel: Peg-in-hole live animation & position trace x:[38..388], y:[108..276]
  const curPegX = pegTrace[stepIdx];
  const pegPx = (x: number) => 213 + x * 290;
  const holeHalfW = 14;
  const pegHalfW = 8;
  const curCmdV = vCmdTrace[stepIdx];
  const curQuantV = vQuantTrace[stepIdx];

  // Bottom-left panel: Position oscillation oscilloscope x:[38..388], y:[286..392]
  const oscX = (t: number) => 52 + (t / (SIM_STEPS_32 - 1)) * 322;
  const oscY = (x: number) => 342 - clamp(x, -0.35, 0.35) * 115;

  // Right panel: CDF F(a) & density p(a) bin-boundary mapping x:[402..684], y:[108..392]
  const cdfX = (a: number) => 543 + a * 124;
  const cdfY = (u: number) => 360 - u * 195;

  const cdfPath = useMemo(() => {
    const pts: string[] = [];
    for (let i = 0; i <= 100; i++) {
      const a = -1 + (2 * i) / 100;
      pts.push(`${i === 0 ? "M" : "L"}${cdfX(a).toFixed(1)},${cdfY(laplaceCdf(a)).toFixed(1)}`);
    }
    return pts.join(" ");
  }, []);

  const pdfSubPath = useMemo(() => {
    const pts: string[] = [];
    for (let i = 0; i <= 100; i++) {
      const a = -1 + (2 * i) / 100;
      const y = 360 - (laplacePdf(a) / 4.4) * 165;
      pts.push(`${i === 0 ? "M" : "L"}${cdfX(a).toFixed(1)},${y.toFixed(1)}`);
    }
    return pts.join(" ");
  }, []);

  return (
    <Stage
      innerRef={ref}
      title="Fig 3.2 · Coarse action bins make a robot tremble"
      ariaLabel={`A peg goes into a hole with ${bins} ${mode} bins; width of the middle bin ${centerWidth.toFixed(4)}`}
      controls={
        <>
          <Transport
            playing={playing}
            onPlay={togglePlay}
            onStep={() => setStepIdx((s) => (s + 1) % SIM_STEPS_32)}
            onReset={() => setStepIdx(0)}
          />
          <Tabs
            options={[
              { id: "uniform", label: "Equal width" },
              { id: "quantile", label: "Equal share of data" },
            ]}
            value={mode}
            onChange={setMode}
          />
          <Slider label="bins" min={8} max={256} step={8} value={bins} onChange={setBins} />
        </>
      }
    >
      <Readout
        x={24}
        y={32}
        rows={[
          { label: "middle bin width", value: centerWidth.toFixed(4), color: mode === "quantile" ? R.goal : R.error },
          {
            label: "trembling",
            value: `${(chatterAmp * 100).toFixed(1)} mm`,
            color: settled ? R.goal : R.error,
          },
          {
            label: "insertion",
            value: settled ? "in the hole" : "keeps trembling",
            color: settled ? R.goal : R.error,
          },
        ]}
      />
      <Legend
        x={490}
        y={30}
        items={[
          { color: R.signal, label: "peg" },
          { color: R.goal, label: "hole (±2.5 mm)" },
          { color: mode === "quantile" ? R.goal : R.plan, label: "edges of the bins" },
        ]}
      />

      {/* Top-Left: Live chamfered peg-in-hole rig */}
      <rect x={36} y={108} width={352} height={166} rx={2} fill={R.card} stroke={R.line} />
      <text x={48} y={126} fontFamily={MONO} fontSize={12} fill={R.world}>
        Putting a peg into a hole (step {stepIdx})
      </text>

      {/* Hole fixture block */}
      <rect x={68} y={214} width={213 - holeHalfW - 68} height={46} fill="#ffffff" stroke={R.line} />
      <rect x={213 + holeHalfW} y={214} width={358 - (213 + holeHalfW)} height={46} fill="#ffffff" stroke={R.line} />
      <rect x={213 - holeHalfW} y={214} width={holeHalfW * 2} height={46} fill={R.fillGreen} opacity={0.35} />
      <line x1={213} y1={144} x2={213} y2={262} stroke={R.goal} strokeDasharray="4 3" opacity={0.65} />

      {/* Moving peg + gripper carriage */}
      <g>
        <rect
          x={pegPx(curPegX) - 24}
          y={144}
          width={48}
          height={20}
          rx={2}
          fill={R.fillBlue}
          stroke={R.signal}
          strokeWidth={2}
        />
        <rect
          x={pegPx(curPegX) - pegHalfW}
          y={164}
          width={pegHalfW * 2}
          height={settled && stepIdx > 18 ? 64 : 46}
          rx={2}
          fill={settled ? R.goal : R.signal}
        />
      </g>
      <text x={50} y={150} fontFamily={MONO} fontSize={12} fill={R.world}>
        speed wanted {curCmdV.toFixed(3)}
      </text>
      <text x={50} y={168} fontFamily={MONO} fontSize={12} fill={R.world}>
        bin gives {curQuantV.toFixed(3)}
      </text>

      {/* Bottom-Left: Lateral error x(t) oscillation waveform */}
      <rect x={36} y={282} width={352} height={110} rx={2} fill={R.card} stroke={R.line} />
      <text x={48} y={300} fontFamily={MONO} fontSize={12} fill={R.world}>
        Sideways position of the peg over time
      </text>
      <rect x={52} y={oscY(0.028)} width={322} height={oscY(-0.028) - oscY(0.028)} fill={R.goal} opacity={0.14} />
      <line x1={52} y1={oscY(0)} x2={374} y2={oscY(0)} stroke={R.goal} strokeDasharray="4 3" />
      <path
        d={pegTrace
          .slice(0, stepIdx + 1)
          .map((x, t) => `${t === 0 ? "M" : "L"}${oscX(t).toFixed(1)},${oscY(x).toFixed(1)}`)
          .join(" ")}
        fill="none"
        stroke={settled ? R.goal : R.error}
        strokeWidth={2.6}
      />
      <circle cx={oscX(stepIdx)} cy={oscY(curPegX)} r={4.5} fill={R.signal} />

      {/* Right panel: Live CDF F(a) + Quantile Bin Mapping */}
      <rect x={400} y={108} width={286} height={284} rx={2} fill={R.card} stroke={R.line} />
      <text x={412} y={126} fontFamily={MONO} fontSize={12} fill={R.world}>
        Share of actions below a, and the {bins} bins
      </text>
      <line x1={419} y1={360} x2={667} y2={360} stroke={R.line} strokeWidth={1.3} />
      <line x1={543} y1={155} x2={543} y2={364} stroke={R.line} strokeDasharray="3 3" />

      {/* Underlying Laplace density */}
      <path d={pdfSubPath} fill="none" stroke={R.signal} strokeWidth={1.8} opacity={0.35} />
      {/* CDF curve */}
      <path d={cdfPath} fill="none" stroke={R.signal} strokeWidth={2.5} />

      {/* Bin boundary ticks mapped onto action axis */}
      {edges
        .filter((_, idx) => bins <= 32 || idx % Math.max(1, Math.floor(bins / 32)) === 0)
        .map((e, i) => (
          <line
            key={`ce${i}`}
            x1={cdfX(e)}
            y1={165}
            x2={cdfX(e)}
            y2={360}
            stroke={mode === "quantile" ? R.goal : R.plan}
            strokeWidth={1}
            opacity={0.45}
          />
        ))}

      {/* Active quantized velocity marker */}
      <line x1={cdfX(curQuantV)} y1={160} x2={cdfX(curQuantV)} y2={365} stroke={R.error} strokeWidth={2} />
      <circle cx={cdfX(curQuantV)} cy={cdfY(laplaceCdf(curQuantV))} r={4.5} fill={R.error} />
      <text x={419} y={380} fontFamily={MONO} fontSize={12} fill={R.world}>
        -1.0
      </text>
      <text x={543} y={380} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.world}>
        0.0
      </text>
      <text x={667} y={380} textAnchor="end" fontFamily={MONO} fontSize={12} fill={R.world}>
        +1.0
      </text>

      <text x={360} y={424} textAnchor="middle" fontFamily={MONO} fontSize={12.5} fill={R.world}>
        Bins of equal width are too coarse near zero speed; bins with equal shares of the data are finest there.
      </text>
    </Stage>
  );
}

// ===========================================================================
// Fig 3.3 · Draw a movement and compress it
// Draw directly on the 16-step time canvas or pick presets; computes orthonormal
// DCT-II, Parseval energy waterfall, rounding, real BPE bigram merges, and IDCT-II.
// ===========================================================================

type FastPreset = "reach" | "grasp" | "jitter" | "custom";

const FAST_H = 16;

function getPresetSignal(preset: FastPreset): number[] {
  const out: number[] = [];
  for (let t = 0; t < FAST_H; t++) {
    const u = t / (FAST_H - 1);
    if (preset === "reach") {
      out.push(0.85 * Math.tanh(4 * (u - 0.45)) + 0.12 * Math.sin(Math.PI * u));
    } else if (preset === "grasp") {
      out.push(-0.6 + 1.3 * (1 / (1 + Math.exp(-9 * (u - 0.5)))) + 0.14 * Math.sin(3 * Math.PI * u));
    } else if (preset === "jitter") {
      out.push(0.6 * Math.sin(Math.PI * u) + 0.25 * Math.sin(9 * Math.PI * u));
    } else {
      out.push(0.75 * Math.sin(2 * Math.PI * u));
    }
  }
  return out;
}

function dct2(a: number[]): number[] {
  const H = a.length;
  const C: number[] = [];
  for (let k = 0; k < H; k++) {
    const alpha = k === 0 ? Math.sqrt(1 / H) : Math.sqrt(2 / H);
    let s = 0;
    for (let t = 0; t < H; t++) {
      s += a[t] * Math.cos((Math.PI / H) * (t + 0.5) * k);
    }
    C.push(alpha * s);
  }
  return C;
}

function idct2(C: number[]): number[] {
  const H = C.length;
  const a: number[] = [];
  for (let t = 0; t < H; t++) {
    let s = 0;
    for (let k = 0; k < H; k++) {
      const alpha = k === 0 ? Math.sqrt(1 / H) : Math.sqrt(2 / H);
      s += alpha * C[k] * Math.cos((Math.PI / H) * (t + 0.5) * k);
    }
    a.push(s);
  }
  return a;
}

// Real iterative greedy BPE bigram-merging over quantized DCT integers
function realBpeCompress(q: number[]): {
  tokens: string[];
  count: number;
  merges: string[];
} {
  let end = q.length;
  while (end > 1 && q[end - 1] === 0) end--;
  let seq = q.slice(0, end).map((v) => String(v));
  const merges: string[] = [];

  for (let iter = 0; iter < 5; iter++) {
    if (seq.length < 2) break;
    const counts = new Map<string, number>();
    let bestPair = "";
    let bestCount = 1;
    for (let i = 0; i < seq.length - 1; i++) {
      const pair = `${seq[i]}|${seq[i + 1]}`;
      const c = (counts.get(pair) ?? 0) + 1;
      counts.set(pair, c);
      if (c > bestCount) {
        bestCount = c;
        bestPair = pair;
      }
    }
    if (!bestPair) break;
    const [a, b] = bestPair.split("|");
    const mergedTok = `[${a},${b}]`;
    merges.push(`${a}+${b}→${mergedTok}(×${bestCount})`);
    const next: string[] = [];
    for (let i = 0; i < seq.length; i++) {
      if (i + 1 < seq.length && seq[i] === a && seq[i + 1] === b) {
        next.push(mergedTok);
        i++;
      } else {
        next.push(seq[i]);
      }
    }
    seq = next;
  }
  if (end < q.length) seq.push("<EOS>");
  return { tokens: seq, count: seq.length, merges };
}

export function Fm3_3() {
  const [preset, setPreset] = useState<FastPreset>("reach");
  const [customSig, setCustomSig] = useState<number[]>(() => getPresetSignal("reach"));
  const [gamma, setGamma] = useState(10);
  const [keptModes, setKeptModes] = useState(6);
  const drawing = useRef(false);

  const activeSig = preset === "custom" ? customSig : getPresetSignal(preset);

  const { coeffs, quant, recon, rmse, bpe, energyCum } = useMemo(() => {
    const s = activeSig;
    const c = dct2(s);
    const q = c.map((val, k) => (k < keptModes ? Math.round(gamma * val) : 0));
    const deq = q.map((v) => v / gamma);
    const rec = idct2(deq);
    const err = Math.sqrt(s.reduce((acc, v, i) => acc + (v - rec[i]) ** 2, 0) / s.length);
    const totalE = c.reduce((acc, v) => acc + v * v, 0) || 1e-6;
    const ec: number[] = [];
    let run = 0;
    for (let k = 0; k < c.length; k++) {
      run += c[k] * c[k];
      ec.push(run / totalE);
    }
    return {
      coeffs: c,
      quant: q,
      recon: rec,
      rmse: err,
      bpe: realBpeCompress(q),
      energyCum: ec,
    };
  }, [activeSig, gamma, keptModes]);

  // Left canvas: x:[52..348], y:[142..344]
  const tx = (t: number) => 56 + (t / (FAST_H - 1)) * 288;
  const ty = (a: number) => 242 - clamp(a, -1.15, 1.15) * 82;

  const paintFromPointer = (sx: number, sy: number) => {
    if (sx < 44 || sx > 356 || sy < 132 || sy > 356) return;
    const tFloat = ((sx - 56) / 288) * (FAST_H - 1);
    const tIdx = clamp(Math.round(tFloat), 0, FAST_H - 1);
    const val = clamp((242 - sy) / 82, -1.1, 1.1);
    setPreset("custom");
    setCustomSig((prev) => {
      const next = [...prev];
      next[tIdx] = val;
      return next;
    });
  };

  // Right chart: spectrum bars k=0..15 in x:[394..672], y:[140..255]
  const barW = 14;
  const barGap = 3;
  const maxC = Math.max(1.5, ...coeffs.map((v) => Math.abs(v)));
  const energyKeptPct = energyCum[keptModes - 1] * 100;

  return (
    <Stage
      title="Fig 3.3 · Draw a movement and compress it"
      ariaLabel={`FAST tokens for the ${preset} movement with ${keptModes} waves kept at scale ${gamma}: ${energyKeptPct.toFixed(1)} percent of the energy kept`}
      svgProps={{
        onPointerDown: (e) => {
          const [sx, sy] = svgPoint(e);
          if (sx >= 44 && sx <= 356 && sy >= 132 && sy <= 356) {
            drawing.current = true;
            setCustomSig([...activeSig]);
            paintFromPointer(sx, sy);
            (e.currentTarget as SVGSVGElement).setPointerCapture(e.pointerId);
          }
        },
        onPointerMove: (e) => {
          if (!drawing.current) return;
          const [sx, sy] = svgPoint(e);
          paintFromPointer(sx, sy);
        },
        onPointerUp: (e) => {
          if (!drawing.current) return;
          drawing.current = false;
          (e.currentTarget as SVGSVGElement).releasePointerCapture(e.pointerId);
        },
      }}
      controls={
        <>
          <Tabs
            options={[
              { id: "reach", label: "Reach" },
              { id: "grasp", label: "Grasp" },
              { id: "jitter", label: "Fast shaking" },
              { id: "custom", label: "Your drawing" },
            ]}
            value={preset}
            onChange={(p) => {
              setPreset(p);
              if (p !== "custom") setCustomSig(getPresetSignal(p));
            }}
          />
          <Slider label="scale γ" min={2} max={24} step={1} value={gamma} onChange={setGamma} />
          <Slider label="waves kept" min={1} max={16} step={1} value={keptModes} onChange={setKeptModes} />
        </>
      }
    >
      <Readout
        x={24}
        y={32}
        rows={[
          { label: "FAST tokens", value: `${bpe.count} tokens (${(FAST_H / bpe.count).toFixed(1)}×)`, color: R.goal },
          { label: "energy kept", value: `${energyKeptPct.toFixed(1)}%`, color: energyKeptPct > 95 ? R.goal : R.plan },
          { label: "typical error", value: rmse.toFixed(4), color: rmse < 0.05 ? R.goal : R.error },
        ]}
      />
      <Legend
        x={490}
        y={30}
        items={[
          { color: R.goal, label: "movement" },
          { color: R.signal, label: "rebuilt from tokens" },
          { color: R.plan, label: "strength of each wave" },
        ]}
      />

      {/* Left panel: Interactive Drawable Time Domain Canvas */}
      <rect x={36} y={108} width={328} height={284} rx={2} fill={R.card} stroke={R.line} />
      <text x={48} y={126} fontFamily={MONO} fontSize={12} fill={R.world}>
        Movement, 16 steps: drag the points
      </text>
      <rect
        x={46}
        y={136}
        width={308}
        height={216}
        rx={2}
        fill="#ffffff"
        stroke={R.line}
        style={{ cursor: "crosshair" }}
      />
      <line x1={52} y1={242} x2={348} y2={242} stroke={R.line} strokeWidth={1.2} />
      <path
        d={activeSig.map((v, t) => `${t === 0 ? "M" : "L"}${tx(t).toFixed(1)},${ty(v).toFixed(1)}`).join(" ")}
        fill="none"
        stroke={R.goal}
        strokeWidth={2.5}
        strokeDasharray="5 3"
      />
      <path
        d={recon.map((v, t) => `${t === 0 ? "M" : "L"}${tx(t).toFixed(1)},${ty(v).toFixed(1)}`).join(" ")}
        fill="none"
        stroke={R.signal}
        strokeWidth={2.5}
      />
      {activeSig.map((v, t) => (
        <g key={`pt${t}`}>
          <line x1={tx(t)} y1={ty(v)} x2={tx(t)} y2={ty(recon[t])} stroke={R.error} strokeWidth={1.4} opacity={0.7} />
          <circle cx={tx(t)} cy={ty(v)} r={3.5} fill={R.goal} />
          <circle cx={tx(t)} cy={ty(recon[t])} r={3} fill={R.signal} />
        </g>
      ))}
      <text x={56} y={376} fontFamily={MONO} fontSize={12} fill={R.world}>
        step 0
      </text>
      <text x={344} y={376} textAnchor="end" fontFamily={MONO} fontSize={12} fill={R.world}>
        step 15
      </text>

      {/* Right panel: DCT Spectrum + Parseval Energy Waterfall + Real BPE Dictionary */}
      <rect x={378} y={108} width={308} height={284} rx={2} fill={R.card} stroke={R.line} />
      <text x={392} y={126} fontFamily={MONO} fontSize={12} fill={R.world}>
        Slow waves left, fast waves right
      </text>
      <line x1={392} y1={202} x2={670} y2={202} stroke={R.line} strokeWidth={1.2} />

      {/* Cumulative Parseval Energy curve across modes */}
      <path
        d={energyCum
          .map((e, k) => `${k === 0 ? "M" : "L"}${(394 + k * (barW + barGap) + barW / 2).toFixed(1)},${(255 - e * 48).toFixed(1)}`)
          .join(" ")}
        fill="none"
        stroke={R.goal}
        strokeWidth={1.8}
        opacity={0.75}
      />

      {coeffs.map((c, k) => {
        const x = 394 + k * (barW + barGap);
        const h = (Math.abs(c) / maxC) * 56;
        const y = c >= 0 ? 202 - h : 202;
        const kept = k < keptModes;
        return (
          <g key={`bar${k}`}>
            <rect
              x={x}
              y={y}
              width={barW}
              height={Math.max(2, h)}
              rx={2}
              fill={kept ? R.plan : R.world}
              opacity={kept ? 0.9 : 0.25}
            />
            <text
              x={x + barW / 2}
              y={278}
              textAnchor="middle"
              fontFamily={MONO}
              fontSize={12}
              fill={kept ? R.ink : R.world}
            >
              {quant[k]}
            </text>
          </g>
        );
      })}

      {/* BPE Dictionary & Token Stream Box */}
      <rect x={390} y={292} width={284} height={88} rx={2} fill="#ffffff" stroke={R.line} />
      <text x={400} y={310} fontFamily={MONO} fontSize={12} fill={R.world}>
        merged pairs: {bpe.merges.length > 0 ? bpe.merges.slice(0, 2).join(" ") : "none"}
      </text>
      <text x={400} y={334} fontFamily={MONO} fontSize={12} fill={R.goal}>
        tokens ({bpe.count}): {bpe.tokens.slice(0, 6).join(" ")}
        {bpe.tokens.length > 6 ? " …" : ""}
      </text>
      <text x={400} y={362} fontFamily={MONO} fontSize={12} fill={R.world}>
        error from the waves left out: {rmse.toFixed(4)}
      </text>

      <text x={360} y={424} textAnchor="middle" fontFamily={MONO} fontSize={12.5} fill={R.world}>
        A smooth movement needs only 3 or 4 waves; a jagged one needs many more tokens.
      </text>
    </Stage>
  );
}

// ===========================================================================
// Fig 3.4 · Blending overlapping plans
// Overlapping 2D H-step chunks blended by w_i = exp(-m i) with live jerk/accel
// oscilloscope and interactive cup-bump disturbance.
// ===========================================================================

const CHUNK_STEPS_34 = 30;
const CHUNK_NOISE_34: [number, number][][] = (() => {
  const rnd = mulberry32(3044);
  return Array.from({ length: CHUNK_STEPS_34 + 1 }, () =>
    Array.from({ length: 18 }, () => [(rnd() - 0.5) * 0.14, (rnd() - 0.5) * 0.14]),
  );
})();

function targetPos34(t: number, bumpAt: number | null): [number, number] {
  const u = t / (CHUNK_STEPS_34 - 1);
  let x = -0.65 + 1.3 * u;
  let y = 0.36 * Math.sin(u * Math.PI * 1.6);
  if (bumpAt !== null && t >= bumpAt) {
    const ramp = clamp((t - bumpAt) / 2.2, 0, 1);
    y -= 0.44 * ramp;
    x += 0.12 * ramp;
  }
  return [x, y];
}

export function Fm3_4() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [horizon, setHorizon] = useState(8);
  const [decay, setDecay] = useState(0.45);
  const [bumpStep, setBumpStep] = useState<number | null>(13);
  const [step, setStep] = useState(21);
  const [playing, togglePlay] = useReducer((p) => !p, false);
  const acc = useRef(0);

  useRafLoop(
    (dt) => {
      if (!playing) return;
      acc.current += dt;
      if (acc.current >= 0.25) {
        acc.current = 0;
        setStep((s) => (s + 1) % CHUNK_STEPS_34);
      }
    },
    { playing: playing && inView && !reduced },
  );

  const { chunks, blended, activeWeights, trackErr, accelTrace, peakJerk } = useMemo(() => {
    const allChunks: { t0: number; pts: [number, number][] }[] = [];
    for (let t0 = 0; t0 < CHUNK_STEPS_34; t0++) {
      const pts: [number, number][] = [];
      const biasX = (t0 % 2 === 0 ? 1 : -1) * 0.04;
      const biasY = (t0 % 3 === 0 ? 1 : -1) * 0.05;
      for (let i = 0; i < horizon; i++) {
        const t = Math.min(CHUNK_STEPS_34 - 1, t0 + i);
        // Chunk emitted before bumpStep cannot foresee the future impulse!
        const knownBump = bumpStep !== null && t0 >= bumpStep ? bumpStep : null;
        const [tx, ty] = targetPos34(t, knownBump);
        pts.push([
          tx + biasX + CHUNK_NOISE_34[t0][i][0],
          ty + biasY + CHUNK_NOISE_34[t0][i][1],
        ]);
      }
      allChunks.push({ t0, pts });
    }

    const blend: [number, number][] = [];
    let errSum = 0;
    for (let t = 0; t <= step; t++) {
      let nx = 0;
      let ny = 0;
      let den = 0;
      for (let i = 0; i < horizon; i++) {
        const t0 = t - i;
        if (t0 < 0) break;
        const w = Math.exp(-decay * i);
        nx += w * allChunks[t0].pts[i][0];
        ny += w * allChunks[t0].pts[i][1];
        den += w;
      }
      const p: [number, number] = [nx / den, ny / den];
      blend.push(p);
      const [gx, gy] = targetPos34(t, bumpStep);
      errSum += Math.hypot(p[0] - gx, p[1] - gy);
    }

    // Acceleration/jerk magnitude oscilloscope across executed path
    const accels: number[] = [0];
    let maxJ = 0;
    for (let t = 1; t < blend.length; t++) {
      const dx = blend[t][0] - blend[t - 1][0];
      const dy = blend[t][1] - blend[t - 1][1];
      const sp = Math.hypot(dx, dy);
      accels.push(sp);
      if (t >= 2) {
        const prevSp = Math.hypot(blend[t - 1][0] - blend[t - 2][0], blend[t - 1][1] - blend[t - 2][1]);
        maxJ = Math.max(maxJ, Math.abs(sp - prevSp));
      }
    }

    const aw: { i: number; w: number }[] = [];
    let wDen = 0;
    for (let i = 0; i < horizon; i++) {
      if (step - i < 0) break;
      wDen += Math.exp(-decay * i);
    }
    for (let i = 0; i < horizon; i++) {
      if (step - i < 0) break;
      aw.push({ i, w: Math.exp(-decay * i) / wDen });
    }

    return {
      chunks: allChunks,
      blended: blend,
      activeWeights: aw,
      trackErr: errSum / Math.max(blend.length, 1),
      accelTrace: accels,
      peakJerk: maxJ,
    };
  }, [horizon, decay, bumpStep, step]);

  // Left 2D arena: x:[36..412], y:[108..392]
  const ax = (x: number) => 224 + x * 195;
  const ay = (y: number) => 246 - y * 165;
  const curTarget = targetPos34(step, bumpStep);
  const curGripper = blended[step];

  // Top-right oscilloscope: x:[424..686], y:[108..236]
  const ox = (t: number) => 436 + (t / (CHUNK_STEPS_34 - 1)) * 236;
  const oy = (v: number) => 222 - clamp(v, 0, 0.35) * 220;

  return (
    <Stage
      innerRef={ref}
      title="Fig 3.4 · Blending overlapping plans"
      ariaLabel={`Following a moving cup with plans of ${horizon} steps and decay ${decay.toFixed(2)} at step ${step}`}
      controls={
        <>
          <Transport
            playing={playing}
            onPlay={togglePlay}
            onStep={() => setStep((s) => (s + 1) % CHUNK_STEPS_34)}
            onReset={() => setStep(0)}
          />
          <Slider label="steps per plan H" min={1} max={14} step={1} value={horizon} onChange={setHorizon} />
          <Slider
            label="decay m"
            min={0}
            max={1.2}
            step={0.05}
            value={decay}
            onChange={setDecay}
            fmt={(v) => v.toFixed(2)}
          />
          <Btn onClick={() => setBumpStep((b) => (b === null ? 13 : null))} active={bumpStep !== null}>
            Bump the cup
          </Btn>
        </>
      }
    >
      <Readout
        x={24}
        y={32}
        rows={[
          { label: "step", value: `${step} / ${CHUNK_STEPS_34 - 1}`, color: R.ink },
          { label: "average distance", value: `${(trackErr * 100).toFixed(1)} cm`, color: trackErr < 0.14 ? R.goal : R.error },
          { label: "jerkiness", value: peakJerk.toFixed(3), color: peakJerk < 0.08 ? R.goal : R.plan },
        ]}
      />
      <Legend
        x={490}
        y={30}
        items={[
          { color: R.goal, label: "path of the cup", dash: true },
          { color: R.plan, label: "predicted plans" },
          { color: R.signal, label: "gripper, plans blended" },
        ]}
      />

      {/* Left panel: 2D pursuit arena */}
      <rect x={36} y={108} width={376} height={284} rx={2} fill={R.card} stroke={R.line} />
      <text x={48} y={126} fontFamily={MONO} fontSize={12} fill={R.world}>
        The gripper follows the cup (step {step})
      </text>

      {/* Target path */}
      <path
        d={Array.from({ length: CHUNK_STEPS_34 }, (_, t) => {
          const [px, py] = targetPos34(t, bumpStep);
          return `${t === 0 ? "M" : "L"}${ax(px).toFixed(1)},${ay(py).toFixed(1)}`;
        }).join(" ")}
        fill="none"
        stroke={R.goal}
        strokeWidth={2}
        strokeDasharray="5 4"
      />

      {/* Active overlapping H-chunks */}
      {chunks
        .filter((c) => c.t0 <= step && c.t0 > step - horizon)
        .map((c) => (
          <path
            key={`ch${c.t0}`}
            d={c.pts
              .map(([px, py], i) => `${i === 0 ? "M" : "L"}${ax(px).toFixed(1)},${ay(py).toFixed(1)}`)
              .join(" ")}
            fill="none"
            stroke={R.plan}
            strokeWidth={c.t0 === step ? 2.4 : 1.3}
            opacity={c.t0 === step ? 0.9 : 0.36}
          />
        ))}

      {/* Executed blended trajectory */}
      <path
        d={blended
          .map(([px, py], t) => `${t === 0 ? "M" : "L"}${ax(px).toFixed(1)},${ay(py).toFixed(1)}`)
          .join(" ")}
        fill="none"
        stroke={R.signal}
        strokeWidth={3.2}
        strokeLinecap="round"
      />

      {/* Target cup & Gripper markers */}
      <circle cx={ax(curTarget[0])} cy={ay(curTarget[1])} r={10} fill={R.fillGreen} stroke={R.goal} strokeWidth={2} />
      <text x={ax(curTarget[0])} y={ay(curTarget[1]) - 14} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.goal}>
        cup
      </text>
      <circle cx={ax(curGripper[0])} cy={ay(curGripper[1])} r={6.5} fill={R.signal} />
      {bumpStep !== null && step >= bumpStep && (
        <text x={50} y={378} fontFamily={MONO} fontSize={12} fill={R.error}>
          the cup was bumped at step {bumpStep}
        </text>
      )}

      {/* Top-Right panel: Step speed / jerk oscilloscope */}
      <rect x={424} y={108} width={262} height={130} rx={2} fill={R.card} stroke={R.line} />
      <text x={436} y={126} fontFamily={MONO} fontSize={12} fill={R.world}>
        Change of speed at each step
      </text>
      <line x1={436} y1={222} x2={672} y2={222} stroke={R.line} />
      <path
        d={accelTrace
          .map((v, t) => `${t === 0 ? "M" : "L"}${ox(t).toFixed(1)},${oy(v).toFixed(1)}`)
          .join(" ")}
        fill="none"
        stroke={peakJerk > 0.08 ? R.error : R.signal}
        strokeWidth={2.2}
      />
      <circle cx={ox(step)} cy={oy(accelTrace[step] ?? 0)} r={4} fill={R.plan} />

      {/* Bottom-Right panel: Active exponential weights w_i */}
      <rect x={424} y={246} width={262} height={146} rx={2} fill={R.card} stroke={R.line} />
      <text x={436} y={264} fontFamily={MONO} fontSize={12} fill={R.world}>
        Weight of plans by age i (0 = newest)
      </text>
      {activeWeights.slice(0, 5).map((item, idx) => {
        const y = 278 + idx * 21;
        const bw = item.w * 135;
        return (
          <g key={`wt${item.i}`}>
            <text x={436} y={y + 12} fontFamily={MONO} fontSize={12} fill={R.world}>
              i={item.i}
            </text>
            <rect x={470} y={y + 1} width={Math.max(3, bw)} height={13} rx={2} fill={item.i === 0 ? R.signal : R.plan} />
            <text x={674} y={y + 12} textAnchor="end" fontFamily={MONO} fontSize={12} fill={R.ink}>
              {item.w.toFixed(2)}
            </text>
          </g>
        );
      })}

      <text x={360} y={424} textAnchor="middle" fontFamily={MONO} fontSize={12.5} fill={R.world}>
        With a small decay m the motion is smooth but slow to react to a bump; with a large m it reacts fast but jerks.
      </text>
    </Stage>
  );
}

// ===========================================================================
// Fig 3.5 · One hidden number pair chooses the style
// Drag z = (z1, z2) inside N(0, I) prior contours to steer a live two-arm
// bimanual peg handoff around a divider; adjust KL weight β to see collapse.
// ===========================================================================

type CvaeMode = "cvae" | "naive";

export function Fm3_5() {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useStageVisibility();
  const [z, setZ] = useState<[number, number]>([-1.1, 0.7]);
  const [beta, setBeta] = useState(10);
  const [mode, setMode] = useState<CvaeMode>("cvae");
  const [phase, setPhase] = useState(0.55);
  const [playing, togglePlay] = useReducer((p) => !p, false);
  const draggingZ = useRef(false);

  useRafLoop(
    (dt) => {
      if (!playing) return;
      setPhase((p) => {
        const nxt = p + dt * 0.45;
        return nxt > 1.0 ? 0.0 : nxt;
      });
    },
    { playing: playing && inView && !reduced },
  );

  // Posterior collapse shrinkage when beta becomes very large (> 25)
  const collapseFactor = clamp(1 - Math.max(0, beta - 18) / 28, 0.05, 1);
  const zEff: [number, number] =
    mode === "naive" ? [0, 0] : [z[0] * collapseFactor, z[1] * collapseFactor];

  // Posterior centers pull toward origin under strong beta
  const postACenter: [number, number] = [-1.1 * collapseFactor, 0.7 * collapseFactor];
  const postBCenter: [number, number] = [1.1 * collapseFactor, -0.7 * collapseFactor];

  // Compute ELBO metrics for current z
  const klDiv =
    mode === "naive"
      ? 0
      : 0.5 * (zEff[0] * zEff[0] + zEff[1] * zEff[1] + 0.25 + 0.25 - 2 - 2 * Math.log(0.5));
  // Smooth arch blending driven by zEff[0] and vertical loft zEff[1]
  const archAmp =
    mode === "naive"
      ? 0
      : Math.abs(zEff[0]) < 0.14 && Math.abs(zEff[1]) < 0.14
        ? collapseFactor < 0.35
          ? 0
          : -58
        : -64 * clamp(zEff[0] / -1.1, -1.35, 1.35) + 14 * zEff[1];

  // Bimanual peg trajectory from Left arm handoff -> Right arm socket
  const pathPts = useMemo(() => {
    const pts: [number, number][] = [];
    for (let i = 0; i <= 24; i++) {
      const u = i / 24;
      const x = lerp(378, 622, u);
      const y = 250 + archAmp * Math.sin(Math.PI * u);
      pts.push([x, y]);
    }
    return pts;
  }, [archAmp]);

  const dividerPos: [number, number] = [500, 250];
  const dividerR = 23;
  const minClearance = Math.min(
    ...pathPts.map(([x, y]) => Math.hypot(x - dividerPos[0], y - dividerPos[1]) - dividerR),
  );
  const crashed = minClearance < 0;
  const l1Err = crashed ? 0.142 : 0.015 + 0.008 * Math.abs(Math.hypot(zEff[0], zEff[1]) - 1.3);
  const elboLoss = l1Err + (beta / 10) * Math.max(0, klDiv);

  // Active peg coordinates at animation phase in [0..1]
  const pegX = lerp(378, 622, phase);
  const pegY = 250 + archAmp * Math.sin(Math.PI * phase);

  // Left arm (base at [330, 365]) & Right arm (base at [670, 365]) 2-link IK
  const leftArm = solve2LinkIK(330, 365, Math.min(pegX, 505), pegY, 130, 125);
  const rightArm = solve2LinkIK(670, 365, Math.max(pegX, 495), pegY, 130, 125);

  // Left latent pad mapping: z in [-2.5..2.5]^2 -> x:[52..276], y:[146..366]
  const lx = (v: number) => 164 + (v / 2.5) * 104;
  const ly = (v: number) => 256 - (v / 2.5) * 104;
  const invLx = (sx: number) => ((sx - 164) / 104) * 2.5;
  const invLy = (sy: number) => ((256 - sy) / 104) * 2.5;

  return (
    <Stage
      innerRef={ref}
      title="Fig 3.5 · One hidden number pair chooses the style"
      ariaLabel={`Style space with beta ${beta}; clearance from the post ${minClearance.toFixed(0)}`}
      svgProps={{
        onPointerDown: (e) => {
          const [sx, sy] = svgPoint(e);
          if (sx >= 44 && sx <= 284 && sy >= 136 && sy <= 376) {
            draggingZ.current = true;
            setMode("cvae");
            setZ([clamp(invLx(sx), -2.3, 2.3), clamp(invLy(sy), -2.3, 2.3)]);
            (e.currentTarget as SVGSVGElement).setPointerCapture(e.pointerId);
          }
        },
        onPointerMove: (e) => {
          if (!draggingZ.current) return;
          const [sx, sy] = svgPoint(e);
          setZ([clamp(invLx(sx), -2.3, 2.3), clamp(invLy(sy), -2.3, 2.3)]);
        },
        onPointerUp: (e) => {
          if (!draggingZ.current) return;
          draggingZ.current = false;
          (e.currentTarget as SVGSVGElement).releasePointerCapture(e.pointerId);
        },
      }}
      controls={
        <>
          <Transport
            playing={playing}
            onPlay={togglePlay}
            onStep={() => setPhase((p) => (p >= 0.98 ? 0 : +(p + 0.1).toFixed(2)))}
            onReset={() => setPhase(0.5)}
          />
          <Tabs
            options={[
              { id: "cvae", label: "With style z" },
              { id: "naive", label: "Without style" },
            ]}
            value={mode}
            onChange={setMode}
          />
          <Slider label="β" min={1} max={45} step={1} value={beta} onChange={setBeta} />
          <Btn onClick={() => { setMode("cvae"); setZ([0, 0]); }}>As at test time, z = 0</Btn>
        </>
      }
    >
      <Readout
        x={24}
        y={32}
        rows={[
          { label: "style z", value: mode === "naive" ? "not used" : `(${zEff[0].toFixed(1)}, ${zEff[1].toFixed(1)})`, color: R.signal },
          { label: "KL / total loss", value: `${klDiv.toFixed(2)} / ${elboLoss.toFixed(2)}`, color: collapseFactor < 0.35 ? R.error : R.plan },
          {
            label: "handoff",
            value: crashed ? `hits the post` : `passes the post`,
            color: crashed ? R.error : R.goal,
          },
        ]}
      />
      <Legend
        x={490}
        y={30}
        items={[
          { color: R.world, label: "usual range of z (1σ, 2σ)", dash: true },
          { color: R.signal, label: "left arm, style A" },
          { color: R.goal, label: "right arm, style B" },
        ]}
      />

      {/* Left panel: 2D Gaussian Prior & Draggable Latent Pad */}
      <rect x={36} y={108} width={256} height={284} rx={2} fill={R.card} stroke={R.line} />
      <text x={48} y={126} fontFamily={MONO} fontSize={12} fill={R.world}>
        Style z: drag the dot
      </text>
      <rect
        x={48}
        y={140}
        width={232}
        height={232}
        rx={2}
        fill="#ffffff"
        stroke={R.line}
        style={{ cursor: "crosshair" }}
      />
      <line x1={52} y1={256} x2={276} y2={256} stroke={R.line} />
      <line x1={164} y1={144} x2={164} y2={368} stroke={R.line} />

      {/* N(0, I) 1σ and 2σ prior rings */}
      <circle cx={164} cy={256} r={104 / 2.5} fill="none" stroke={R.world} strokeDasharray="4 3" />
      <circle cx={164} cy={256} r={(2 * 104) / 2.5} fill="none" stroke={R.world} strokeDasharray="4 3" opacity={0.55} />

      {/* Mode A & B posteriors */}
      <circle cx={lx(postACenter[0])} cy={ly(postACenter[1])} r={24} fill={R.signal} opacity={0.18} stroke={R.signal} />
      <text x={lx(postACenter[0])} y={ly(postACenter[1]) + 4} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.signal}>
        A
      </text>
      <circle cx={lx(postBCenter[0])} cy={ly(postBCenter[1])} r={24} fill={R.goal} opacity={0.18} stroke={R.goal} />
      <text x={lx(postBCenter[0])} y={ly(postBCenter[1]) + 4} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.goal}>
        B
      </text>

      {/* Active draggable z handle */}
      {mode === "cvae" && (
        <g style={{ cursor: "grab" }}>
          <circle cx={lx(zEff[0])} cy={ly(zEff[1])} r={7} fill={R.plan} stroke={R.card} strokeWidth={2} />
        </g>
      )}
      {collapseFactor < 0.45 && (
        <text x={164} y={385} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.error}>
          β too large: z carries no style
        </text>
      )}

      {/* Right panel: Bimanual Two-Arm Handoff Workspace */}
      <rect x={306} y={108} width={380} height={284} rx={2} fill={R.card} stroke={R.line} />
      <text x={320} y={126} fontFamily={MONO} fontSize={12} fill={R.world}>
        Two arms pass an object
      </text>

      {/* Reference demo arcs */}
      <path d="M378,250 Q500,126 622,250" fill="none" stroke={R.signal} strokeDasharray="4 4" opacity={0.45} />
      <path d="M378,250 Q500,374 622,250" fill="none" stroke={R.goal} strokeDasharray="4 4" opacity={0.45} />

      {/* Center divider post & socket */}
      <circle cx={dividerPos[0]} cy={dividerPos[1]} r={dividerR} fill={R.fillRed} stroke={R.error} strokeWidth={2} />
      <text x={dividerPos[0]} y={dividerPos[1] + 4} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.error}>
        post
      </text>
      <rect x={616} y={236} width={16} height={28} rx={2} fill={R.fillGreen} stroke={R.goal} strokeWidth={2} />

      {/* Decoded handoff path */}
      <path
        d={pathPts.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ")}
        fill="none"
        stroke={crashed ? R.error : R.plan}
        strokeWidth={3.5}
      />

      {/* Left Robot Arm (blue) & Right Robot Arm (green) */}
      <line x1={330} y1={365} x2={leftArm.elbow[0]} y2={leftArm.elbow[1]} stroke={R.signal} strokeWidth={5.5} strokeLinecap="round" opacity={0.7} />
      <line x1={leftArm.elbow[0]} y1={leftArm.elbow[1]} x2={leftArm.wrist[0]} y2={leftArm.wrist[1]} stroke={R.signal} strokeWidth={4} strokeLinecap="round" />
      <circle cx={leftArm.elbow[0]} cy={leftArm.elbow[1]} r={4.5} fill={R.card} stroke={R.signal} strokeWidth={2} />

      <line x1={670} y1={365} x2={rightArm.elbow[0]} y2={rightArm.elbow[1]} stroke={R.goal} strokeWidth={5.5} strokeLinecap="round" opacity={0.7} />
      <line x1={rightArm.elbow[0]} y1={rightArm.elbow[1]} x2={rightArm.wrist[0]} y2={rightArm.wrist[1]} stroke={R.goal} strokeWidth={4} strokeLinecap="round" />
      <circle cx={rightArm.elbow[0]} cy={rightArm.elbow[1]} r={4.5} fill={R.card} stroke={R.goal} strokeWidth={2} />

      {/* Carried peg */}
      <circle cx={pegX} cy={pegY} r={6} fill={crashed ? R.error : R.plan} stroke={R.card} strokeWidth={1.5} />

      <text x={360} y={424} textAnchor="middle" fontFamily={MONO} fontSize={12.5} fill={R.world}>
        Style A goes above the post, style B below. If β is too large, both merge and the object hits the post.
      </text>
    </Stage>
  );
}

// ===========================================================================
// Fig 3.6 · The average of two good paths
// Two pointer-draggable obstacles + live 2D KDE heatmap contours + exact
// L2 conditional expectation E[a|o] + 256-bin marginal grid + 16 particles.
// ===========================================================================

type Policy36 = "mse" | "discrete" | "generative";

const START_36: [number, number] = [265, 368];
const GOAL_36: [number, number] = [265, 132];
const OBS_R_36 = 22;

function evalQuad36(ctrlX: number, ctrlY: number, t: number): [number, number] {
  const u = 1 - t;
  const x = u * u * START_36[0] + 2 * u * t * ctrlX + t * t * GOAL_36[0];
  const y = u * u * START_36[1] + 2 * u * t * ctrlY + t * t * GOAL_36[1];
  return [x, y];
}

export function Fm3_6() {
  const [policy, setPolicy] = useState<Policy36>("mse");
  const [pLeft, setPLeft] = useState(0.5);
  const [obsA, setObsA] = useState<[number, number]>([252, 246]);
  const [obsB, setObsB] = useState<[number, number]>([298, 254]);
  const [sampleSeed, setSampleSeed] = useState(0);
  const dragObs = useRef<"A" | "B" | null>(null);

  // Left and right control points clear both obstacles
  const minObsX = Math.min(obsA[0], obsB[0]);
  const maxObsX = Math.max(obsA[0], obsB[0]);
  const leftCtrlX = minObsX - 96;
  const rightCtrlX = maxObsX + 96;
  const midObsY = 0.5 * (obsA[1] + obsB[1]);

  // Generate 24 expert demonstration samples + live 2D KDE contour grid
  const { demoMidPts, kdeCells, particlePaths, msePath, minClear, chosenLeft } = useMemo(() => {
    const rnd = mulberry32(3060 + sampleSeed * 29);
    const mids: [number, number][] = [];
    const nDemos = 24;
    for (let i = 0; i < nDemos; i++) {
      const isLeft = i / nDemos < pLeft;
      const baseC = isLeft ? leftCtrlX : rightCtrlX;
      const jitterX = (rnd() - 0.5) * 24;
      const jitterY = (rnd() - 0.5) * 18;
      mids.push(evalQuad36(baseC + jitterX, midObsY + jitterY, 0.5));
    }

    // Coarse 18x12 KDE heatmap over arena [52..460] x [134..374]
    const cells: { x: number; y: number; w: number; h: number; d: number }[] = [];
    const nx = 18;
    const ny = 12;
    const cw = 408 / nx;
    const ch = 240 / ny;
    let maxD = 1e-6;
    const rawCells: { x: number; y: number; d: number }[] = [];
    const bw = 26;
    for (let ix = 0; ix < nx; ix++) {
      for (let iy = 0; iy < ny; iy++) {
        const cx = 52 + (ix + 0.5) * cw;
        const cy = 134 + (iy + 0.5) * ch;
        let kde = 0;
        for (const [mx, my] of mids) {
          const d2 = (cx - mx) ** 2 + (cy - my) ** 2;
          kde += Math.exp(-d2 / (2 * bw * bw));
        }
        maxD = Math.max(maxD, kde);
        rawCells.push({ x: 52 + ix * cw, y: 134 + iy * ch, d: kde });
      }
    }
    for (const c of rawCells) {
      cells.push({ x: c.x, y: c.y, w: cw, h: ch, d: c.d / maxD });
    }

    // L2 conditional mean path
    const mse: [number, number][] = [];
    for (let i = 0; i <= 26; i++) {
      const t = i / 26;
      const [lx, ly] = evalQuad36(leftCtrlX, midObsY, t);
      const [rx, ry] = evalQuad36(rightCtrlX, midObsY, t);
      mse.push([lerp(rx, lx, pLeft), lerp(ry, ly, pLeft)]);
    }

    // 12 generative particles + 1 highlighted selected trajectory
    const pickLeft = rnd() < pLeft;
    const pPaths: [number, number][][] = [];
    for (let k = 0; k < 12; k++) {
      const isL = k === 0 ? pickLeft : rnd() < pLeft;
      const ctrl = (isL ? leftCtrlX : rightCtrlX) + (rnd() - 0.5) * 18;
      const pts: [number, number][] = [];
      for (let i = 0; i <= 26; i++) {
        const [x, y] = evalQuad36(ctrl, midObsY, i / 26);
        pts.push(policy === "discrete" ? [Math.round(x / 16) * 16, y] : [x, y]);
      }
      pPaths.push(pts);
    }

    const active = policy === "mse" ? mse : pPaths[0];
    const clear = Math.min(
      ...active.map(([x, y]) =>
        Math.min(
          Math.hypot(x - obsA[0], y - obsA[1]) - OBS_R_36,
          Math.hypot(x - obsB[0], y - obsB[1]) - OBS_R_36,
        ),
      ),
    );

    return {
      demoMidPts: mids,
      kdeCells: cells,
      particlePaths: pPaths,
      msePath: mse,
      minClear: clear,
      chosenLeft: pickLeft,
    };
  }, [pLeft, leftCtrlX, rightCtrlX, midObsY, obsA, obsB, policy, sampleSeed]);

  const crashed = minClear < 0;

  // Right panel: Conditional 1D KDE slice p(a_x | o)
  const kx = (wx: number) => 506 + ((wx - 65) / 400) * 166;
  const kdeSlicePath = useMemo(() => {
    const pts: string[] = [];
    for (let i = 0; i <= 60; i++) {
      const wx = 65 + (i / 60) * 400;
      let val = 0;
      for (const [mx] of demoMidPts) {
        val += Math.exp(-((wx - mx) ** 2) / (2 * 22 * 22));
      }
      const normY = 308 - clamp(val / 9, 0, 1) * 140;
      pts.push(`${i === 0 ? "M" : "L"}${kx(wx).toFixed(1)},${normY.toFixed(1)}`);
    }
    return pts.join(" ");
  }, [demoMidPts]);

  const meanMidX = lerp(evalQuad36(rightCtrlX, midObsY, 0.5)[0], evalQuad36(leftCtrlX, midObsY, 0.5)[0], pLeft);

  return (
    <Stage
      title="Fig 3.6 · The average of two good paths"
      ariaLabel={`Two obstacles, ${policy} policy, with ${Math.round(pLeft * 100)} percent of the demonstrations going left`}
      svgProps={{
        onPointerDown: (e) => {
          const [sx, sy] = svgPoint(e);
          if (Math.hypot(sx - obsA[0], sy - obsA[1]) <= OBS_R_36 + 14) {
            dragObs.current = "A";
            (e.currentTarget as SVGSVGElement).setPointerCapture(e.pointerId);
          } else if (Math.hypot(sx - obsB[0], sy - obsB[1]) <= OBS_R_36 + 14) {
            dragObs.current = "B";
            (e.currentTarget as SVGSVGElement).setPointerCapture(e.pointerId);
          }
        },
        onPointerMove: (e) => {
          if (!dragObs.current) return;
          const [sx, sy] = svgPoint(e);
          const nx = clamp(sx, 175, 365);
          const ny = clamp(sy, 185, 315);
          if (dragObs.current === "A") setObsA([nx, ny]);
          else setObsB([nx, ny]);
        },
        onPointerUp: (e) => {
          if (!dragObs.current) return;
          dragObs.current = null;
          (e.currentTarget as SVGSVGElement).releasePointerCapture(e.pointerId);
        },
      }}
      controls={
        <>
          <Tabs
            options={[
              { id: "mse", label: "Average (squared error)" },
              { id: "discrete", label: "256 bins" },
              { id: "generative", label: "Generative model" },
            ]}
            value={policy}
            onChange={setPolicy}
          />
          <Slider
            label="share going left"
            min={0.1}
            max={0.9}
            step={0.05}
            value={pLeft}
            onChange={setPLeft}
            fmt={(v) => `${Math.round(v * 100)}%`}
          />
          <Btn onClick={() => setSampleSeed((s) => s + 1)}>Sample again</Btn>
        </>
      }
    >
      <Readout
        x={24}
        y={32}
        rows={[
          { label: "policy", value: policy === "mse" ? "average" : policy === "discrete" ? "256 bins" : "generative", color: R.signal },
          { label: "demonstrations", value: `${Math.round(pLeft * 100)}% left, ${Math.round((1 - pLeft) * 100)}% right`, color: R.plan },
          {
            label: "path",
            value: crashed ? `hits an obstacle` : `${minClear.toFixed(0)} units of space`,
            color: crashed ? R.error : R.goal,
          },
        ]}
      />
      <Legend
        x={490}
        y={30}
        items={[
          { color: R.goal, label: "where people went" },
          { color: R.error, label: "obstacles (drag them)" },
          { color: crashed ? R.error : R.signal, label: "path of the robot" },
        ]}
      />

      {/* Left panel: Multi-obstacle KDE Workspace */}
      <rect x={36} y={108} width={440} height={284} rx={2} fill={R.card} stroke={R.line} />
      <text x={48} y={126} fontFamily={MONO} fontSize={12} fill={R.world}>
        Demonstrations and robot path
      </text>

      {/* KDE Density heatmap cells */}
      {kdeCells.map((c, i) => (
        <rect
          key={`kc${i}`}
          x={c.x}
          y={c.y}
          width={c.w + 0.5}
          height={c.h + 0.5}
          fill={R.goal}
          opacity={c.d * 0.24}
        />
      ))}

      {/* Obstacles A & B */}
      {[
        { pos: obsA, lbl: "A" },
        { pos: obsB, lbl: "B" },
      ].map((o) => (
        <g key={o.lbl} style={{ cursor: "grab" }}>
          <circle cx={o.pos[0]} cy={o.pos[1]} r={OBS_R_36} fill={R.fillRed} stroke={R.error} strokeWidth={2.5} />
          <text x={o.pos[0]} y={o.pos[1] + 4} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.error}>
            {o.lbl}
          </text>
        </g>
      ))}

      <circle cx={START_36[0]} cy={START_36[1]} r={5.5} fill={R.ink} />
      <circle cx={GOAL_36[0]} cy={GOAL_36[1]} r={6.5} fill={R.goal} />

      {/* Rollouts */}
      {policy === "mse" ? (
        <path
          d={msePath.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ")}
          fill="none"
          stroke={crashed ? R.error : R.plan}
          strokeWidth={3.8}
          strokeLinecap="round"
        />
      ) : (
        <g>
          {particlePaths.slice(1).map((pts, idx) => (
            <path
              key={`pp${idx}`}
              d={pts.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ")}
              fill="none"
              stroke={R.signal}
              strokeWidth={1.4}
              opacity={0.32}
            />
          ))}
          <path
            d={particlePaths[0].map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ")}
            fill="none"
            stroke={crashed ? R.error : R.signal}
            strokeWidth={3.5}
            strokeLinecap="round"
          />
        </g>
      )}

      {/* Right panel: Conditional KDE slice p(a_x | o) */}
      <rect x={490} y={108} width={196} height={284} rx={2} fill={R.card} stroke={R.line} />
      <text x={502} y={126} fontFamily={MONO} fontSize={12} fill={R.world}>
        How often people chose x
      </text>
      <line x1={504} y1={308} x2={674} y2={308} stroke={R.line} strokeWidth={1.4} />
      <path d={kdeSlicePath} fill="none" stroke={R.goal} strokeWidth={2.5} />

      {policy === "mse" ? (
        <g>
          <line
            x1={kx(meanMidX)}
            y1={160}
            x2={kx(meanMidX)}
            y2={312}
            stroke={crashed ? R.error : R.plan}
            strokeWidth={2.5}
          />
          <text x={588} y={348} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={crashed ? R.error : R.plan}>
            nobody ever went here
          </text>
        </g>
      ) : (
        <g>
          <circle
            cx={kx(chosenLeft ? evalQuad36(leftCtrlX, midObsY, 0.5)[0] : evalQuad36(rightCtrlX, midObsY, 0.5)[0])}
            cy={190}
            r={6}
            fill={R.signal}
          />
          <text x={588} y={348} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.signal}>
            chose {chosenLeft ? "left" : "right"}
          </text>
        </g>
      )}
      <text x={588} y={372} textAnchor="middle" fontFamily={MONO} fontSize={12} fill={R.world}>
        {policy === "mse" ? "the average path" : "12 sampled paths"}
      </text>

      <text x={360} y={424} textAnchor="middle" fontFamily={MONO} fontSize={12.5} fill={R.world}>
        The average of left and right runs into the middle. A generative model picks one side and stays with it.
      </text>
    </Stage>
  );
}
