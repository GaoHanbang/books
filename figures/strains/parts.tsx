"use client";

import { useRef, useState, type ReactNode } from "react";
import { Btn, MONO, R, useRafLoop } from "../kit";

/* Small pieces shared by the figures of "Thinking in Strains" (English and Chinese). */

export type FigureLang = "zh" | "en";

/** One line of text. `_{..}` and `^{..}` give subscripts and superscripts. */
export function Txt({
  x,
  y,
  children,
  size = 12,
  bold = false,
  color = R.ink,
  anchor,
}: {
  x: number;
  y: number;
  children: string;
  size?: number;
  bold?: boolean;
  color?: string;
  anchor?: "start" | "middle" | "end";
}) {
  let back = 0;
  return (
    <text x={x} y={y} fontFamily={MONO} fontSize={size} fontWeight={bold ? 700 : 400} fill={color} textAnchor={anchor}>
      {children.split(/([_^]\{[^}]*\})/).filter(Boolean).map((part, i) => {
        const mark = /^[_^]\{/.test(part) ? part[0] : "";
        const dy = back + (mark === "_" ? 3 : mark === "^" ? -4 : 0);
        back = mark === "_" ? -3 : mark === "^" ? 4 : 0;
        return (
          <tspan key={i} dy={dy || undefined} fontSize={mark ? Math.max(10, 0.8 * size) : undefined}>
            {mark ? part.slice(2, -1) : part}
          </tspan>
        );
      })}
    </text>
  );
}

export function Panel({
  x,
  y,
  w,
  h,
  title,
  children,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  title?: string;
  children?: ReactNode;
}) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={2} fill={R.card} stroke={R.line} />
      {title ? (
        <Txt x={x + 14} y={y + 22} size={12.5} bold>
          {title}
        </Txt>
      ) : null}
      {children}
    </g>
  );
}

/** A name on the left and its value on the right, with an optional colour mark. */
export function Row({
  x,
  y,
  w,
  label,
  value,
  mark,
  dash,
}: {
  x: number;
  y: number;
  w: number;
  label: string;
  value: string;
  mark?: string;
  dash?: boolean;
}) {
  return (
    <g>
      {mark ? (
        <line x1={x} x2={x + 14} y1={y - 4} y2={y - 4} stroke={mark} strokeWidth={dash ? 2.5 : 4} strokeDasharray={dash ? "4 3" : undefined} />
      ) : null}
      <Txt x={mark ? x + 21 : x} y={y} color={R.world}>
        {label}
      </Txt>
      <Txt x={x + w} y={y} bold anchor="end">
        {value}
      </Txt>
    </g>
  );
}

type Range = readonly [number, number];

/** Equal scale on both axes: fits the given world ranges into a box of the stage. */
export function fitPlane(box: { x: number; y: number; w: number; h: number }, xs: Range, ys: Range) {
  const k = Math.min(box.w / (xs[1] - xs[0]), box.h / (ys[1] - ys[0]));
  const left = box.x + (box.w - k * (xs[1] - xs[0])) / 2;
  const top = box.y + (box.h - k * (ys[1] - ys[0])) / 2;
  const mx = (x: number) => left + k * (x - xs[0]);
  const my = (y: number) => top + k * (ys[1] - y);
  const line = (pts: readonly (readonly number[])[]) =>
    pts.map((p) => `${mx(p[0]).toFixed(1)},${my(p[1]).toFixed(1)}`).join(" ");
  return { k, mx, my, line, xs, ys };
}

/** A smooth curve through a few recorded points (Catmull–Rom spline). */
export function smoothPath(plane: ReturnType<typeof fitPlane>, pts: readonly (readonly number[])[]) {
  const p = pts.map(([x, y]) => [plane.mx(x), plane.my(y)]);
  const at = (i: number) => p[Math.max(0, Math.min(p.length - 1, i))];
  const f = (v: number) => v.toFixed(1);
  return p.slice(1).reduce((d, b, i) => {
    const [z, a, c] = [at(i - 1), p[i], at(i + 2)];
    return `${d}C${f(a[0] + (b[0] - z[0]) / 6)} ${f(a[1] + (b[1] - z[1]) / 6)} ${f(b[0] - (c[0] - a[0]) / 6)} ${f(b[1] - (c[1] - a[1]) / 6)} ${f(b[0])} ${f(b[1])}`;
  }, `M${f(p[0][0])} ${f(p[0][1])}`);
}

/** Light lines through the origin, with the scale written along the left and lower edges of the plot. */
export function Axes({
  plane,
  step,
  xLabel = "x (m)",
  yLabel = "y (m)",
}: {
  plane: ReturnType<typeof fitPlane>;
  step: number;
  xLabel?: string;
  yLabel?: string;
}) {
  const { mx, my, xs, ys, k } = plane;
  const ticks = ([lo, hi]: Range) => {
    const out: number[] = [];
    for (let i = Math.ceil(lo / step - 1e-6); i * step <= hi + 1e-6; i++) out.push(i * step);
    return out;
  };
  const name = (v: number) => String(Number(v.toFixed(3)) + 0).replace("-", "−");
  const [left, right, top, bottom] = [mx(xs[0]), mx(xs[1]), my(ys[1]), my(ys[0])];
  return (
    <g>
      <path d={`M${left} ${top}V${bottom}H${right}`} fill="none" stroke={R.world} strokeWidth={0.8} />
      <path d={`M${left} ${my(0)}H${right}M${mx(0)} ${top}V${bottom}`} fill="none" stroke={R.line} />
      {ticks(xs).map((v) => (
        <g key={`x${v}`}>
          <line x1={mx(v)} x2={mx(v)} y1={bottom} y2={bottom + 4} stroke={R.world} strokeWidth={0.8} />
          {k * (xs[1] - v) > 44 ? (
            <Txt x={mx(v)} y={bottom + 17} size={11} color={R.world} anchor="middle">
              {name(v)}
            </Txt>
          ) : null}
        </g>
      ))}
      {ticks(ys).map((v) => (
        <g key={`y${v}`}>
          <line x1={left - 4} x2={left} y1={my(v)} y2={my(v)} stroke={R.world} strokeWidth={0.8} />
          <Txt x={left - 8} y={my(v) + 4} size={11} color={R.world} anchor="end">
            {name(v)}
          </Txt>
        </g>
      ))}
      <Txt x={right} y={bottom + 17} size={11} color={R.world} anchor="end">
        {xLabel}
      </Txt>
      <Txt x={left} y={top - 8} size={11} color={R.world} anchor="middle">
        {yLabel}
      </Txt>
    </g>
  );
}

/** Steps through recorded frames, `fps` of them per second. */
export function useFrames(count: number, fps: number, visible: boolean) {
  const [frame, setFrame] = useState(0);
  const [playing, setPlaying] = useState(false);
  const waited = useRef(0);
  const advance = (by = 1) => setFrame((f) => (Math.min(f, count - 1) + by) % count);
  useRafLoop(
    (dt) => {
      waited.current += dt * fps;
      const whole = Math.floor(waited.current);
      if (whole < 1) return;
      waited.current -= whole;
      advance(whole);
    },
    { playing: playing && visible },
  );
  return {
    frame: Math.min(frame, count - 1),
    playing,
    toggle: () => setPlaying((p) => !p),
    step: () => advance(),
    show: (f: number) => {
      setPlaying(false);
      setFrame(f);
    },
  };
}

export function PlayButtons({ player, lang }: { player: ReturnType<typeof useFrames>; lang: FigureLang }) {
  const [play, pause, step, reset] =
    lang === "en" ? ["Play", "Pause", "Step", "Reset"] : ["播放", "暂停", "单步", "重置"];
  return (
    <div className="tabs">
      <Btn onClick={player.toggle}>{player.playing ? pause : play}</Btn>
      <Btn onClick={player.step}>{step}</Btn>
      <Btn onClick={() => player.show(0)}>{reset}</Btn>
    </div>
  );
}

export const resetView = (lang: FigureLang) => (lang === "en" ? "Reset view" : "重置视角");
