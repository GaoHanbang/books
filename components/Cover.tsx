/** Line drawings for the four covers, in the colours of the website. */

const wave = (y: number, a: number, phase: number) =>
  "M" +
  Array.from({ length: 49 }, (_, i) => {
    const x = 20 + (i * 260) / 48;
    return `${x.toFixed(1)} ${(y + a * Math.sin((i / 48) * Math.PI) * Math.sin(i / 5 + phase)).toFixed(1)}`;
  }).join("L");

/** A rod whose curvature grows along its length. */
const rod = (bend: number) => {
  let [x, y, angle] = [150, 345, -Math.PI / 2];
  const points = [[x, y]];
  for (let i = 0; i < 60; i++) {
    angle += (bend * i) / 1770;
    x += 4.1 * Math.cos(angle);
    y += 4.1 * Math.sin(angle);
    points.push([x, y]);
  }
  return points;
};
const path = (points: number[][]) => "M" + points.map((p) => p.map((v) => v.toFixed(1)).join(" ")).join("L");

function Rods() {
  const main = rod(2.4);
  return (
    <>
      {[-2.4, -1.5, -0.7, 0, 0.8, 1.6].map((b) => (
        <path key={b} d={path(rod(b))} className="faint" />
      ))}
      <path d={path(main)} className="gold" />
      {main.map(([x, y], i) => (i % 10 === 0 ? <circle key={i} cx={x.toFixed(1)} cy={y.toFixed(1)} r="4" className="dot" /> : null))}
      <path d="M110 345H190" className="line" />
    </>
  );
}

function Learning() {
  return (
    <>
      {[0, 1, 2, 3, 4, 5, 6].map((i) => (
        <circle key={i} cx="150" cy="210" r={18 + i * 18} className={i === 2 ? "gold" : "faint"} />
      ))}
      <path d="M36 350C70 330 60 280 96 286S120 330 142 300 96 250 128 236 190 262 176 226 158 216 150 210" className="line" />
      <circle cx="36" cy="350" r="4" className="dot" />
      <circle cx="150" cy="210" r="5" className="dot dot--gold" />
    </>
  );
}

function Models() {
  return (
    <>
      {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
        <path key={i} d={wave(110 + i * 25, 26 - Math.abs(4 - i) * 5, i * 0.5)} className={i === 4 ? "gold" : "faint"} />
      ))}
      {[60, 105, 150, 195, 240].map((x) => (
        <path key={x} d={`M${x} 80V340`} className="line line--thin" />
      ))}
    </>
  );
}

export function Cover({ slug }: { slug: string }) {
  return (
    <svg className="cover" viewBox="0 0 300 420" aria-hidden="true">
      <rect width="300" height="420" className="cover__ground" />
      {slug.startsWith("thinking") ? <Rods /> : slug.startsWith("reinforcement") ? <Learning /> : <Models />}
    </svg>
  );
}
