"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode, type Ref, type SVGProps } from "react";

/* Figure kit: the colours, controls, clock and small 3D engine shared by every figure. */

// ---- Colours -------------------------------------------------------------
// Each hue has one meaning throughout the books. The four hues were checked
// together for contrast on white and for colour-vision deficiencies.

export const R = {
  signal: "#2f62b5", // what is controlled or measured
  plan: "#b8821f", // what is commanded or predicted
  goal: "#2a9470", // target, reference, success
  error: "#a8324a", // error, contact, failure
  world: "#5a6070", // everything that simply exists
  line: "#dcdfe6",
  ink: "#14171f",
  card: "#eff2f7",
  fillBlue: "#dfe8f6",
  fillGreen: "#dcefe8",
  fillAmber: "#f5ead3",
  fillRed: "#f4dfe3",
} as const;

export const MONO = '"Libertinus Sans", Optima, "PingFang SC", "Hiragino Sans", "Segoe UI Symbol", sans-serif';

export const STAGE_W = 720;
export const STAGE_H = 440;

// ---- Numbers -------------------------------------------------------------

export const lerp = (from: number, to: number, t: number) => from + t * (to - from);
export const clamp = (x: number, min: number, max: number) => (x < min ? min : x > max ? max : x);

/** Moves `value` towards `target`; `rate` is the share covered in one 60 Hz frame. */
export const approach = (value: number, target: number, rate = 0.15, dt = 1 / 60) =>
  target + (value - target) * (1 - rate) ** (60 * dt);

/** Mulberry32 (public domain, T. Ettinger): the same seed always gives the same sequence. */
export function mulberry32(seed: number) {
  let state = seed | 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let z = Math.imul(state ^ (state >>> 15), state | 1);
    z ^= z + Math.imul(z ^ (z >>> 7), z | 61);
    return ((z ^ (z >>> 14)) >>> 0) / 2 ** 32;
  };
}

// ---- Clock ---------------------------------------------------------------

export function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const query = matchMedia("(prefers-reduced-motion: reduce)");
    const read = () => setReduced(query.matches);
    read();
    query.addEventListener("change", read);
    return () => query.removeEventListener("change", read);
  }, []);
  return reduced;
}

/** Calls `step(dt)` every frame while playing, unless the reader asked for less motion. */
export function useRafLoop(step: (dt: number) => void, { playing = true }: { playing?: boolean } = {}) {
  const reduced = usePrefersReducedMotion();
  const latest = useRef(step);
  useEffect(() => {
    latest.current = step;
  });
  const running = playing && !reduced;
  useEffect(() => {
    if (!running) return;
    let previous: number | null = null;
    let frame = requestAnimationFrame(function draw(now) {
      // A tab that was in the background must not jump ahead when it comes back.
      const dt = previous === null ? 0 : Math.min((now - previous) / 1000, 0.05);
      previous = now;
      latest.current(dt);
      frame = requestAnimationFrame(draw);
    });
    return () => cancelAnimationFrame(frame);
  }, [running]);
}

/** Lets a figure stop its clock while it is scrolled out of sight. */
export function useStageVisibility() {
  const ref = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(true);
  useEffect(() => {
    if (!ref.current) return;
    const observer = new IntersectionObserver((entries) => setInView(entries[entries.length - 1].isIntersecting), {
      rootMargin: "100px 0px",
    });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  return { ref, inView } as const;
}

// ---- Stage and controls --------------------------------------------------

export function Stage({
  title,
  ariaLabel,
  children,
  controls,
  viewBox = `0 0 ${STAGE_W} ${STAGE_H}`,
  innerRef,
  svgProps,
}: {
  title: ReactNode;
  ariaLabel: string;
  children: ReactNode;
  controls?: ReactNode;
  viewBox?: string;
  innerRef?: Ref<HTMLDivElement>;
  svgProps?: SVGProps<SVGSVGElement>;
}) {
  const draggable = Boolean(svgProps?.onPointerDown);
  return (
    <div ref={innerRef} className="stage">
      <p className="stage__title">{title}</p>
      <div className="stage__scroll">
        <svg
          viewBox={viewBox}
          role="img"
          aria-label={ariaLabel}
          {...svgProps}
          style={{ touchAction: draggable ? "none" : "auto", ...svgProps?.style }}
        >
          {children}
        </svg>
      </div>
      {controls ? <div className="stage__controls">{controls}</div> : null}
    </div>
  );
}

export function Btn({
  onClick,
  active = false,
  children,
  title,
}: {
  onClick: () => void;
  active?: boolean;
  children: ReactNode;
  title?: string;
}) {
  return (
    <button type="button" className="btn" data-on={active || undefined} onClick={onClick} title={title}>
      {children}
    </button>
  );
}

export function Tabs<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { id: T; label: string }[];
  value: T;
  onChange: (id: T) => void;
}) {
  return (
    <div className="tabs" role="group">
      {options.map(({ id, label }) => (
        <button
          key={id}
          type="button"
          className="btn"
          aria-pressed={id === value}
          data-on={id === value || undefined}
          onClick={() => onChange(id)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

export function Slider({
  label,
  min,
  max,
  step = 1,
  value,
  onChange,
  fmt = String,
}: {
  label: string;
  min: number;
  max: number;
  step?: number;
  value: number;
  onChange: (value: number) => void;
  fmt?: (value: number) => string;
}) {
  return (
    <label className="slider">
      <span>{label}</span>
      <input
        type="range"
        {...{ min, max, step, value }}
        aria-valuetext={fmt(value)}
        onChange={(event) => onChange(event.target.valueAsNumber)}
      />
      <output>{fmt(value)}</output>
    </label>
  );
}

export function Transport({
  playing,
  onPlay,
  onStep,
  onReset,
  stepLabel = "Step",
}: {
  playing: boolean;
  onPlay: () => void;
  onStep?: () => void;
  onReset: () => void;
  stepLabel?: string;
}) {
  return (
    <div className="tabs">
      <Btn onClick={onPlay}>{playing ? "Pause" : "Play"}</Btn>
      {onStep ? <Btn onClick={onStep}>{stepLabel}</Btn> : null}
      <Btn onClick={onReset}>Reset</Btn>
    </div>
  );
}

// ---- Drawing helpers -----------------------------------------------------

/** Colour key. Text stays in ink; the mark beside it carries the colour. */
export function Legend({
  items,
  x = STAGE_W - 200,
  y = 30,
}: {
  items: { color: string; label: string; dash?: boolean }[];
  x?: number;
  y?: number;
}) {
  return (
    <g fontFamily={MONO} fontSize={12.5} fill={R.world}>
      {items.map(({ color, label, dash }, row) => {
        const base = y + 22 * row;
        return (
          <g key={row}>
            <line
              x1={x}
              x2={x + 18}
              y1={base - 4}
              y2={base - 4}
              stroke={color}
              strokeWidth={dash ? 2.5 : 5}
              strokeDasharray={dash ? "4 3" : undefined}
            />
            <text x={x + 26} y={base}>
              {label}
            </text>
          </g>
        );
      })}
    </g>
  );
}

/** Live numbers: a column of names with their values. */
export function Readout({
  rows,
  x = 24,
  y = 32,
}: {
  rows: { label: string; value: string; color?: string }[];
  x?: number;
  y?: number;
}) {
  return (
    <g fontFamily={MONO} fontSize={13} style={{ fontVariantNumeric: "lining-nums tabular-nums" }}>
      {rows.map(({ label, value, color = R.ink }, row) => (
        <text key={row} y={y + 21 * row} fill={R.world}>
          <tspan x={x}>{label}</tspan>
          <tspan x={x + 118} fill={color} fontWeight={700}>
            {value}
          </tspan>
        </text>
      ))}
    </g>
  );
}

export function svgArrow(x1: number, y1: number, x2: number, y2: number, color: string, width = 3, head = 10) {
  const length = Math.hypot(x2 - x1, y2 - y1) || 1;
  const [ux, uy] = [(x2 - x1) / length, (y2 - y1) / length];
  const [bx, by] = [x2 - 0.91 * head * ux, y2 - 0.91 * head * uy];
  const half = 0.41 * head;
  return (
    <g>
      <line {...{ x1, y1, x2, y2 }} stroke={color} strokeWidth={width} strokeLinecap="round" />
      <path d={`M${x2} ${y2}L${bx - half * uy} ${by + half * ux}L${bx + half * uy} ${by - half * ux}Z`} fill={color} />
    </g>
  );
}

/** Pointer position in stage units. */
export function svgPoint(event: React.PointerEvent<SVGElement>, w = STAGE_W, h = STAGE_H): [number, number] {
  const box = event.currentTarget.getBoundingClientRect();
  return [(w * (event.clientX - box.left)) / box.width, (h * (event.clientY - box.top)) / box.height];
}

// ---- Vectors and rotations -----------------------------------------------

export type V3 = readonly [number, number, number];
/** Unit quaternion (w, x, y, z). */
export type Quat = readonly [number, number, number, number];

const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const scale = (a: V3, k: number): V3 => [k * a[0], k * a[1], k * a[2]];
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const cross = ([a, b, c]: V3, [x, y, z]: V3): V3 => [b * z - c * y, c * x - a * z, a * y - b * x];
const len = (a: V3) => Math.sqrt(dot(a, a));

export const v3 = {
  add,
  scale,
  dot,
  cross,
  len,
  sub: (a: V3, b: V3) => add(a, scale(b, -1)),
  norm: (a: V3) => scale(a, 1 / (len(a) || 1)),
  lerp: (a: V3, b: V3, t: number) => add(scale(a, 1 - t), scale(b, t)),
};

const qmul = (p: Quat, q: Quat): Quat => {
  const [pv, qv]: V3[] = [[p[1], p[2], p[3]], [q[1], q[2], q[3]]];
  const v = add(add(scale(qv, p[0]), scale(pv, q[0])), cross(pv, qv));
  return [p[0] * q[0] - dot(pv, qv), ...v];
};
const qnorm = (q: Quat): Quat => {
  const k = 1 / (Math.hypot(...q) || 1);
  return [k * q[0], k * q[1], k * q[2], k * q[3]];
};
const axisAngle = (axis: V3, angle: number): Quat => [
  Math.cos(angle / 2),
  ...scale(v3.norm(axis), Math.sin(angle / 2)),
];

export const quat = {
  id: [1, 0, 0, 0] as Quat,
  mul: qmul,
  norm: qnorm,
  conj: ([w, x, y, z]: Quat): Quat => [w, -x, -y, -z],
  fromAxisAngle: axisAngle,
  /** Yaw about z, then pitch about y, then roll about x (moving axes). */
  fromEuler: (roll: number, pitch: number, yaw: number): Quat =>
    qmul(axisAngle([0, 0, 1], yaw), qmul(axisAngle([0, 1, 0], pitch), axisAngle([1, 0, 0], roll))),
  /** Rodrigues' formula in quaternion form. */
  rotate: (q: Quat, p: V3): V3 => {
    const v: V3 = [q[1], q[2], q[3]];
    const t = scale(cross(v, p), 2);
    return add(p, add(scale(t, q[0]), cross(v, t)));
  },
  slerp: (a: Quat, b: Quat, t: number): Quat => {
    const cosine = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
    const sign = cosine < 0 ? -1 : 1; // take the short way round
    const angle = Math.acos(Math.min(1, Math.abs(cosine)));
    const near = angle < 0.03;
    const wa = near ? 1 - t : Math.sin((1 - t) * angle) / Math.sin(angle);
    const wb = sign * (near ? t : Math.sin(t * angle) / Math.sin(angle));
    return qnorm([wa * a[0] + wb * b[0], wa * a[1] + wb * b[1], wa * a[2] + wb * b[2], wa * a[3] + wb * b[3]]);
  },
};

// ---- Camera --------------------------------------------------------------

export type Camera3D = {
  yawDeg: number;
  pitchDeg: number;
  dist: number;
  fov?: number; // larger is flatter
  zoom?: number; // stage units per world unit at the target
  cx?: number;
  cy?: number;
  target?: V3;
};
export type P2 = { x: number; y: number; depth: number; scale: number };

const RAD = Math.PI / 180;

/** World point (z up) to stage position. */
export function project(cam: Camera3D, p: V3): P2 {
  const { fov = 5, zoom = 150, cx = STAGE_W / 2, cy = STAGE_H / 2 + 10, target = [0, 0, 0] } = cam;
  const [sy, cyaw] = [Math.sin(cam.yawDeg * RAD), Math.cos(cam.yawDeg * RAD)];
  const [sp, cp] = [Math.sin(cam.pitchDeg * RAD), Math.cos(cam.pitchDeg * RAD)];
  const [x, y, z] = v3.sub(p, target);
  const right = cyaw * x - sy * y;
  const away = sy * x + cyaw * y;
  const towards = cp * away - sp * z;
  const up = sp * away + cp * z;
  const perspective = fov / Math.max(0.05, fov + towards / cam.dist);
  return {
    x: cx + zoom * perspective * right,
    y: cy - zoom * perspective * up,
    depth: cam.dist - towards,
    scale: perspective,
  };
}

/** Drag to look around; spread `svgProps` onto the stage. */
export function useOrbit(initialYaw = -30, initialPitch = 22) {
  const [yawDeg, setYaw] = useState(initialYaw);
  const [pitchDeg, setPitch] = useState(initialPitch);
  const from = useRef<[number, number] | null>(null);
  const reset = useCallback(() => {
    setYaw(initialYaw);
    setPitch(initialPitch);
  }, [initialYaw, initialPitch]);
  const release = () => {
    from.current = null;
  };
  const svgProps: SVGProps<SVGSVGElement> = {
    style: { cursor: "grab", touchAction: "none" },
    onPointerDown: (event) => {
      event.currentTarget.setPointerCapture(event.pointerId);
      from.current = [event.clientX, event.clientY];
    },
    onPointerMove: (event) => {
      if (!from.current) return;
      const [x, y] = from.current;
      from.current = [event.clientX, event.clientY];
      setYaw((a) => a + 0.45 * (event.clientX - x));
      setPitch((a) => clamp(a + 0.45 * (event.clientY - y), -5, 80));
    },
    onPointerUp: release,
    onPointerCancel: release,
  };
  return { yawDeg, pitchDeg, setYaw, setPitch, reset, svgProps } as const;
}

/** Moves `p` along the horizontal plane so that it follows a pointer move of (dx, dy) on the stage. */
export function groundDrag(cam: Camera3D, p: V3, dx: number, dy: number): V3 {
  const h = 0.01;
  const at = project(cam, p);
  const alongX = project(cam, add(p, [h, 0, 0]));
  const alongY = project(cam, add(p, [0, h, 0]));
  const [a, b] = [(alongX.x - at.x) / h, (alongY.x - at.x) / h];
  const [c, d] = [(alongX.y - at.y) / h, (alongY.y - at.y) / h];
  const det = a * d - b * c;
  return Math.abs(det) < 1e-6 ? p : add(p, [(d * dx - b * dy) / det, (a * dy - c * dx) / det, 0]);
}

// ---- 3D scenes -----------------------------------------------------------

export type Seg3D = { kind: "seg"; a: V3; b: V3; color: string; width?: number; dash?: string; opacity?: number };
export type Dot3D = { kind: "dot"; p: V3; color: string; r?: number; stroke?: string };
export type Poly3D = { kind: "poly"; pts: V3[]; fill: string; opacity?: number; stroke?: string };
export type Label3D = {
  kind: "label";
  p: V3;
  text: string;
  color: string;
  size?: number;
  dx?: number;
  dy?: number;
  anchor?: "start" | "middle" | "end";
};
export type Prim3D = Seg3D | Dot3D | Label3D | Poly3D;

export const seg3 = (a: V3, b: V3, color: string, more: Partial<Seg3D> = {}): Seg3D => ({ kind: "seg", a, b, color, ...more });
export const dot3 = (p: V3, color: string, more: Partial<Dot3D> = {}): Dot3D => ({ kind: "dot", p, color, ...more });
export const label3 = (p: V3, text: string, color: string, more: Partial<Label3D> = {}): Label3D => ({
  kind: "label",
  p,
  text,
  color,
  ...more,
});

/** A curve f(t) as short segments, so that it can pass behind and in front of other shapes. */
export function curve3(
  f: (t: number) => V3,
  color: string,
  { n = 64, t0 = 0, t1 = 1, ...more }: Partial<Seg3D> & { n?: number; t0?: number; t1?: number } = {},
): Seg3D[] {
  const points = Array.from({ length: n + 1 }, (_, i) => f(lerp(t0, t1, i / n)));
  return points.slice(1).map((p, i) => seg3(points[i], p, color, more));
}

export function ring3(
  centre: V3,
  normal: V3,
  radius: number,
  color: string,
  more: Partial<Seg3D> & { n?: number } = {},
): Seg3D[] {
  const axis = v3.norm(normal);
  const u = v3.norm(cross(Math.abs(axis[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], axis));
  const w = cross(axis, u);
  const at = (t: number) =>
    add(centre, add(scale(u, radius * Math.cos(2 * Math.PI * t)), scale(w, radius * Math.sin(2 * Math.PI * t))));
  return curve3(at, color, { n: 72, ...more });
}

export function grid3(half = 1.2, step = 0.4, color: string = R.line): Seg3D[] {
  const lines = Math.floor((2 * half) / step + 1e-6) + 1;
  return Array.from({ length: lines }, (_, i) => i * step - half).flatMap((k) => [
    seg3([k, -half, 0], [k, half, 0], color, { width: 1 }),
    seg3([-half, k, 0], [half, k, 0], color, { width: 1 }),
  ]);
}

/** Coordinate frame: x red, y green, z blue. */
export function triad3(
  origin: V3,
  q: Quat,
  length = 0.5,
  labels: [string, string, string] | null = ["x", "y", "z"],
  colors: [string, string, string] = [R.error, R.goal, R.signal],
): Prim3D[] {
  const basis: V3[] = [[length, 0, 0], [0, length, 0], [0, 0, length]];
  const axes = basis.flatMap((e, i): Prim3D[] => {
    const tip = add(origin, quat.rotate(q, e));
    const parts: Prim3D[] = [seg3(origin, tip, colors[i], { width: 3 }), dot3(tip, colors[i], { r: 3 })];
    return labels ? [...parts, label3(tip, labels[i], colors[i], { dx: 8, dy: -6 })] : parts;
  });
  return [...axes, dot3(origin, R.ink, { r: 3.5 })];
}

export function box3(centre: V3, q: Quat, sx: number, sy: number, sz: number, color: string): Seg3D[] {
  // Corner i has its x, y, z side given by bits 2, 1, 0; an edge joins corners that differ in one bit.
  const corner = (i: number) =>
    add(centre, quat.rotate(q, [((i & 4) / 4 - 0.5) * sx, ((i & 2) / 2 - 0.5) * sy, ((i & 1) - 0.5) * sz]));
  return [1, 2, 4].flatMap((bit) =>
    [0, 1, 2, 3, 4, 5, 6, 7]
      .filter((i) => !(i & bit))
      .map((i) => seg3(corner(i), corner(i | bit), color, { width: 1.5 })),
  );
}

const round = (value: number, digits: number) => Number(value.toFixed(digits));

/** Paints far shapes first, and makes them lighter; labels always stay on top. */
export function Scene3D({ cam, prims }: { cam: Camera3D; prims: Prim3D[] }) {
  const items = prims.map((prim, key) => {
    const world = prim.kind === "seg" ? [prim.a, prim.b] : prim.kind === "poly" ? prim.pts : [prim.p];
    // Rounded, so that the server and the browser write exactly the same numbers.
    const at = world.map((p) => {
      const { x, y, depth, scale: size } = project(cam, p);
      return { x: round(x, 2), y: round(y, 2), depth: round(depth, 5), scale: round(size, 5) };
    });
    return { prim, key, at, depth: at.reduce((sum, p) => sum + p.depth, 0) / at.length };
  });
  const depths = items.flatMap((item) => item.at.map((p) => p.depth));
  const nearest = depths.reduce((a, b) => Math.min(a, b), Infinity);
  const range = Math.max(depths.reduce((a, b) => Math.max(a, b), -Infinity) - nearest, 1e-6);
  const order = (kind: Prim3D["kind"]) => (kind === "label" ? 1 : 0);
  items.sort((m, n) => order(m.prim.kind) - order(n.prim.kind) || n.depth - m.depth);

  return (
    <g>
      {items.map(({ prim, key, at, depth }) => {
        const closeness = 1 - (depth - nearest) / range;
        const fade = 0.35 + 0.65 * closeness;
        const [p, q] = at;
        switch (prim.kind) {
          case "seg":
            return (
              <line
                key={key}
                x1={p.x}
                y1={p.y}
                x2={q.x}
                y2={q.y}
                stroke={prim.color}
                strokeWidth={(prim.width ?? 2) * (0.6 + 0.4 * closeness)}
                strokeDasharray={prim.dash}
                strokeLinecap="round"
                opacity={(prim.opacity ?? 1) * fade}
              />
            );
          case "dot":
            return (
              <circle key={key} cx={p.x} cy={p.y} r={(prim.r ?? 4) * p.scale} fill={prim.color} stroke={prim.stroke} opacity={fade} />
            );
          case "poly":
            return (
              <polygon
                key={key}
                points={at.map((c) => `${c.x},${c.y}`).join(" ")}
                fill={prim.fill}
                stroke={prim.stroke}
                opacity={prim.opacity ?? 0.25}
              />
            );
          case "label":
            return (
              <text
                key={key}
                x={p.x + (prim.dx ?? 0)}
                y={p.y + (prim.dy ?? 0)}
                fill={prim.color}
                fontFamily={MONO}
                fontSize={prim.size ?? 13}
                textAnchor={prim.anchor}
              >
                {prim.text}
              </text>
            );
        }
      })}
    </g>
  );
}
