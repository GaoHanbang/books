/**
 * Small numerical solvers that run in the browser for the figures of "Thinking in Strains":
 * strain reconstruction, constant-curvature shapes, tendon statics, stiffness and Jacobian.
 * Dynamics and contact are too heavy for this and come precomputed from `data/`.
 * Checked against reference values in `tests/solvers.test.ts`.
 */

export type Vec3 = [number, number, number];
export type Vec6 = [number, number, number, number, number, number];
export type Mat3 = [Vec3, Vec3, Vec3];
export type Mat4 = [
  [number, number, number, number],
  [number, number, number, number],
  [number, number, number, number],
  [number, number, number, number],
];
export type Mat6 = number[][]; // 6x6 row-major
export type BasisKind = "pcs" | "monomial" | "legendre" | "chebyshev";

export function zeros(r: number, c: number): number[][] {
  return Array.from({ length: r }, () => new Array<number>(c).fill(0));
}

export function eye(n: number): number[][] {
  const M = zeros(n, n);
  for (let i = 0; i < n; i++) M[i][i] = 1;
  return M;
}

export function matMul(A: number[][], B: number[][]): number[][] {
  const r = A.length;
  const kMax = A[0].length;
  const c = B[0].length;
  const out = zeros(r, c);
  for (let i = 0; i < r; i++) {
    for (let k = 0; k < kMax; k++) {
      const aik = A[i][k];
      if (aik === 0) continue;
      for (let j = 0; j < c; j++) out[i][j] += aik * B[k][j];
    }
  }
  return out;
}

export function matVec(A: number[][], v: number[]): number[] {
  return A.map((row) => row.reduce((s, a, j) => s + a * v[j], 0));
}

export function matAdd(A: number[][], B: number[][], scaleB = 1): number[][] {
  return A.map((row, i) => row.map((a, j) => a + scaleB * B[i][j]));
}

export function matScale(A: number[][], s: number): number[][] {
  return A.map((row) => row.map((a) => a * s));
}

export function matT(A: number[][]): number[][] {
  const r = A.length;
  const c = A[0].length;
  const out = zeros(c, r);
  for (let i = 0; i < r; i++) for (let j = 0; j < c; j++) out[j][i] = A[i][j];
  return out;
}

export function cross3(a: Vec3, b: Vec3): Vec3 {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

export function norm3(a: Vec3): number {
  return Math.hypot(a[0], a[1], a[2]);
}

export function skew3(w: readonly number[]): number[][] {
  return [
    [0, -w[2], w[1]],
    [w[2], 0, -w[0]],
    [-w[1], w[0], 0],
  ];
}

export function hat6(V: readonly number[]): Mat4 {
  return [
    [0, -V[2], V[1], V[3]],
    [V[2], 0, -V[0], V[4]],
    [-V[1], V[0], 0, V[5]],
    [0, 0, 0, 0],
  ];
}

export function AdSE3(g: number[][]): Mat6 {
  const R = [
    [g[0][0], g[0][1], g[0][2]],
    [g[1][0], g[1][1], g[1][2]],
    [g[2][0], g[2][1], g[2][2]],
  ];
  const r = [g[0][3], g[1][3], g[2][3]];
  const rR = matMul(skew3(r), R);
  const out = zeros(6, 6);
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      out[i][j] = R[i][j];
      out[i + 3][j] = rR[i][j];
      out[i + 3][j + 3] = R[i][j];
    }
  }
  return out;
}

export function AdInvSE3(g: number[][]): Mat6 {
  const RT = [
    [g[0][0], g[1][0], g[2][0]],
    [g[0][1], g[1][1], g[2][1]],
    [g[0][2], g[1][2], g[2][2]],
  ];
  const r = [g[0][3], g[1][3], g[2][3]];
  const negRTr = matScale(matMul(RT, skew3(r)), -1);
  const out = zeros(6, 6);
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      out[i][j] = RT[i][j];
      out[i + 3][j] = negRTr[i][j];
      out[i + 3][j + 3] = RT[i][j];
    }
  }
  return out;
}

export function adse3(V: readonly number[]): Mat6 {
  const W = skew3([V[0], V[1], V[2]]);
  const U = skew3([V[3], V[4], V[5]]);
  const out = zeros(6, 6);
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      out[i][j] = W[i][j];
      out[i + 3][j] = U[i][j];
      out[i + 3][j + 3] = W[i][j];
    }
  }
  return out;
}

function so3Coeffs(theta: number): [number, number, number] {
  const t2 = theta * theta;
  if (theta < 1e-4) {
    const t4 = t2 * t2;
    const t6 = t4 * t2;
    return [
      1 - t2 / 6 + t4 / 120 - t6 / 5040,
      0.5 - t2 / 24 + t4 / 720 - t6 / 40320,
      1 / 6 - t2 / 120 + t4 / 5040 - t6 / 362880,
    ];
  }
  const s = Math.sin(theta);
  const c = Math.cos(theta);
  return [s / theta, (1 - c) / t2, (theta - s) / (t2 * theta)];
}

export function expSE3(V: readonly number[]): Mat4 {
  const w: Vec3 = [V[0], V[1], V[2]];
  const v: Vec3 = [V[3], V[4], V[5]];
  const theta = norm3(w);
  const [c1, c2, c3] = so3Coeffs(theta);
  const W = skew3(w);
  const W2 = matMul(W, W);
  const R = matAdd(matAdd(eye(3), W, c1), W2, c2);
  const Jl = matAdd(matAdd(eye(3), W, c2), W2, c3);
  const p = matVec(Jl, v);
  return [
    [R[0][0], R[0][1], R[0][2], p[0]],
    [R[1][0], R[1][1], R[1][2], p[1]],
    [R[2][0], R[2][1], R[2][2], p[2]],
    [0, 0, 0, 1],
  ];
}

export function Tse3(V: readonly number[]): Mat6 {
  const adV = adse3(V);
  const theta = norm3([V[0], V[1], V[2]]);
  const I6 = eye(6);
  if (theta < 1e-3) {
    let out = I6.map((r) => [...r]);
    let term = I6.map((r) => [...r]);
    for (let k = 1; k < 8; k++) {
      term = matScale(matMul(term, adV), -1 / (k + 1));
      out = matAdd(out, term);
    }
    return out;
  }
  const t = theta;
  const t2 = t * t;
  const t3 = t2 * t;
  const t4 = t2 * t2;
  const t5 = t4 * t;
  const s = Math.sin(t);
  const c = Math.cos(t);
  const f1 = -(4 - 4 * c - t * s) / (2 * t2);
  const f2 = (4 * t - 5 * s + t * c) / (2 * t3);
  const f3 = -(2 - 2 * c - t * s) / (2 * t4);
  const f4 = (2 * t - 3 * s + t * c) / (2 * t5);
  const ad2 = matMul(adV, adV);
  const ad3 = matMul(ad2, adV);
  const ad4 = matMul(ad3, adV);
  let out = matAdd(I6, adV, f1);
  out = matAdd(out, ad2, f2);
  out = matAdd(out, ad3, f3);
  out = matAdd(out, ad4, f4);
  return out;
}

export function rotToQuat(g: number[][]): [number, number, number, number] {
  const r00 = g[0][0], r01 = g[0][1], r02 = g[0][2];
  const r10 = g[1][0], r11 = g[1][1], r12 = g[1][2];
  const r20 = g[2][0], r21 = g[2][1], r22 = g[2][2];
  const tr = r00 + r11 + r22;
  let q: [number, number, number, number];
  if (tr > 0) {
    const S = Math.sqrt(tr + 1) * 2;
    q = [0.25 * S, (r21 - r12) / S, (r02 - r20) / S, (r10 - r01) / S];
  } else if (r00 > r11 && r00 > r22) {
    const S = Math.sqrt(1 + r00 - r11 - r22) * 2;
    q = [(r21 - r12) / S, 0.25 * S, (r01 + r10) / S, (r02 + r20) / S];
  } else if (r11 > r22) {
    const S = Math.sqrt(1 + r11 - r00 - r22) * 2;
    q = [(r02 - r20) / S, (r01 + r10) / S, 0.25 * S, (r12 + r21) / S];
  } else {
    const S = Math.sqrt(1 + r22 - r00 - r11) * 2;
    q = [(r10 - r01) / S, (r02 + r20) / S, (r12 + r21) / S, 0.25 * S];
  }
  const n = Math.hypot(q[0], q[1], q[2], q[3]) || 1;
  if (q[0] < 0) return [-q[0] / n, -q[1] / n, -q[2] / n, -q[3] / n];
  return [q[0] / n, q[1] / n, q[2] / n, q[3] / n];
}

export function magnusZannaStep(xi1: Vec6, xi2: Vec6, h: number): Vec6 {
  const adXi1Xi2 = matVec(adse3(xi1), xi2);
  const c = (Math.sqrt(3) * h * h) / 12;
  return [0, 1, 2, 3, 4, 5].map(
    (i) => 0.5 * h * (xi1[i] + xi2[i]) + c * adXi1Xi2[i],
  ) as Vec6;
}

export function magnusZannaJacobian(
  xi1: Vec6,
  xi2: Vec6,
  Phi1: number[][],
  Phi2: number[][],
  h: number,
): number[][] {
  const c = (Math.sqrt(3) * h * h) / 12;
  const t1 = matMul(adse3(xi1), Phi2);
  const t2 = matMul(adse3(xi2), Phi1);
  return Phi1.map((row, i) =>
    row.map((_, j) => 0.5 * h * (Phi1[i][j] + Phi2[i][j]) + c * (t1[i][j] - t2[i][j])),
  );
}

export function scalarBasis(kind: BasisKind, nModes: number, x: number, L: number): number[] {
  const s = Math.max(0, Math.min(1, x / L));
  const u = 2 * s - 1;
  if (kind === "pcs") {
    const out = new Array<number>(nModes).fill(0);
    const idx = Math.min(Math.floor(s * nModes), nModes - 1);
    out[idx] = 1;
    return out;
  }
  if (kind === "monomial") {
    return Array.from({ length: nModes }, (_, k) => Math.pow(s, k));
  }
  if (kind === "legendre") {
    const vals = new Array<number>(nModes).fill(0);
    if (nModes > 0) vals[0] = 1;
    if (nModes > 1) vals[1] = u;
    for (let k = 1; k < nModes - 1; k++) {
      vals[k + 1] = ((2 * k + 1) * u * vals[k] - k * vals[k - 1]) / (k + 1);
    }
    const normL = Math.sqrt(2 / L);
    return vals.map((v, k) => v * Math.sqrt(0.5 * (2 * k + 1)) * normL);
  }
  // chebyshev
  const vals = new Array<number>(nModes).fill(0);
  if (nModes > 0) vals[0] = 1;
  if (nModes > 1) vals[1] = u;
  for (let k = 1; k < nModes - 1; k++) {
    vals[k + 1] = 2 * u * vals[k] - vals[k - 1];
  }
  return vals;
}

export function buildStrainBasis(
  kind: BasisKind,
  modeCounts: readonly [number, number, number, number, number, number],
  L: number,
): { nModes: number; Phi: (x: number) => number[][] } {
  const nModes = modeCounts.reduce((a, b) => a + b, 0);
  return {
    nModes,
    Phi: (x: number) => {
      const M = zeros(6, nModes);
      let col = 0;
      for (let row = 0; row < 6; row++) {
        const cnt = modeCounts[row];
        if (cnt > 0) {
          const vals = scalarBasis(kind, cnt, x, L);
          for (let j = 0; j < cnt; j++) M[row][col + j] = vals[j];
          col += cnt;
        }
      }
      return M;
    },
  };
}

export function reconstructRodMagnus(
  xiFn: (x: number) => Vec6,
  L: number,
  nElem: number,
): { xs: number[]; poses: Mat4[]; xis: Vec6[] } {
  let g: Mat4 = eye(4) as Mat4;
  const h = L / nElem;
  const c1 = 0.5 - Math.sqrt(3) / 6;
  const c2 = 0.5 + Math.sqrt(3) / 6;
  const xs = [0];
  const poses: Mat4[] = [g];
  const xis: Vec6[] = [xiFn(0)];
  for (let i = 0; i < nElem; i++) {
    const x0 = i * h;
    const xi1 = xiFn(x0 + c1 * h);
    const xi2 = xiFn(x0 + c2 * h);
    const om = magnusZannaStep(xi1, xi2, h);
    g = matMul(g, expSE3(om)) as Mat4;
    const x1 = (i + 1) * h;
    xs.push(x1);
    poses.push(g);
    xis.push(xiFn(x1));
  }
  return { xs, poses, xis };
}

export function reconstructRodEuler1(
  xiFn: (x: number) => Vec6,
  L: number,
  nElem: number,
): { xs: number[]; poses: Mat4[] } {
  let g: Mat4 = eye(4) as Mat4;
  const h = L / nElem;
  const xs = [0];
  const poses: Mat4[] = [g];
  for (let i = 0; i < nElem; i++) {
    const xi = xiFn(i * h);
    const scaled = xi.map((v) => v * h);
    g = matMul(g, expSE3(scaled)) as Mat4;
    xs.push((i + 1) * h);
    poses.push(g);
  }
  return { xs, poses };
}

export function reconstructRigidChain(
  jointAngles: readonly number[],
  L: number,
): { pts: Vec3[]; frames: Mat4[] } {
  const N = jointAngles.length;
  const dl = L / N;
  let g: Mat4 = eye(4) as Mat4;
  const pts: Vec3[] = [[0, 0, 0]];
  const frames: Mat4[] = [g];
  for (let i = 0; i < N; i++) {
    // Rotate about local z by jointAngles[i], then translate dl along local x
    const dR = expSE3([0, 0, jointAngles[i], 0, 0, 0]);
    const dT: Mat4 = [
      [1, 0, 0, dl],
      [0, 1, 0, 0],
      [0, 0, 1, 0],
      [0, 0, 0, 1],
    ];
    g = matMul(matMul(g, dR), dT) as Mat4;
    pts.push([g[0][3], g[1][3], g[2][3]]);
    frames.push(g);
  }
  return { pts, frames };
}

// 16-point Gauss-Legendre rule on [-1, 1]
const GL16_X = [
  -0.9894009349916499, -0.9445750230732326, -0.8656312023878318, -0.755404408355003,
  -0.6178762444026438, -0.4580167776572274, -0.2816035507792589, -0.0950125098376374,
  0.0950125098376374, 0.2816035507792589, 0.4580167776572274, 0.6178762444026438,
  0.755404408355003, 0.8656312023878318, 0.9445750230732326, 0.9894009349916499,
];
const GL16_W = [
  0.0271524594117541, 0.0622535239386479, 0.0951585116824928, 0.1246289712555339,
  0.1495959888165767, 0.1691565193950025, 0.1826034150449236, 0.1894506104550685,
  0.1894506104550685, 0.1826034150449236, 0.1691565193950025, 0.1495959888165767,
  0.1246289712555339, 0.0951585116824928, 0.0622535239386479, 0.0271524594117541,
];

export function computeStiffnessMatrix(
  basisKind: BasisKind,
  modeCounts: readonly [number, number, number, number, number, number],
  L: number,
  sigmaDiag: readonly [number, number, number, number, number, number],
  nSections = 1,
): number[][] {
  const { nModes, Phi } = buildStrainBasis(basisKind, modeCounts, L);
  const K = zeros(nModes, nModes);
  const sec = basisKind === "pcs" ? Math.max(nSections, ...modeCounts) : nSections;
  const ds = L / sec;
  for (let s = 0; s < sec; s++) {
    const a = s * ds;
    const b = (s + 1) * ds;
    for (let q = 0; q < GL16_X.length; q++) {
      const x = 0.5 * (b - a) * GL16_X[q] + 0.5 * (a + b);
      const w = 0.5 * (b - a) * GL16_W[q];
      const P = Phi(x);
      for (let i = 0; i < nModes; i++) {
        for (let j = i; j < nModes; j++) {
          let sum = 0;
          for (let r = 0; r < 6; r++) sum += P[r][i] * sigmaDiag[r] * P[r][j];
          K[i][j] += w * sum;
        }
      }
    }
  }
  for (let i = 0; i < nModes; i++) for (let j = 0; j < i; j++) K[i][j] = K[j][i];
  return K;
}

export function computeGeometricJacobian(
  basisKind: BasisKind,
  modeCounts: readonly [number, number, number, number, number, number],
  q: readonly number[],
  xiStar: Vec6,
  L: number,
  nElem: number,
): { poses: Mat4[]; Jtip: number[][] } {
  const { nModes, Phi } = buildStrainBasis(basisKind, modeCounts, L);
  let g: Mat4 = eye(4) as Mat4;
  let J = zeros(6, nModes);
  const poses: Mat4[] = [g];
  const h = L / nElem;
  const c1 = 0.5 - Math.sqrt(3) / 6;
  const c2 = 0.5 + Math.sqrt(3) / 6;
  for (let i = 0; i < nElem; i++) {
    const x0 = i * h;
    const P1 = Phi(x0 + c1 * h);
    const P2 = Phi(x0 + c2 * h);
    const q1 = matVec(P1, q as number[]);
    const q2 = matVec(P2, q as number[]);
    const xi1 = xiStar.map((v, r) => v + q1[r]) as Vec6;
    const xi2 = xiStar.map((v, r) => v + q2[r]) as Vec6;
    const om = magnusZannaStep(xi1, xi2, h);
    const Z = magnusZannaJacobian(xi1, xi2, P1, P2, h);
    const S = matMul(Tse3(om), Z);
    const dg = expSE3(om);
    g = matMul(g, dg) as Mat4;
    J = matAdd(matMul(AdInvSE3(dg), J), S);
    poses.push(g);
  }
  return { poses, Jtip: J };
}

export function solveTendonConstantCurvature(
  tauRenda: number,
  dY: number,
  L: number,
  EI: number,
  EA: number,
): { kz: number; ux: number; tip: Vec3 } {
  const kz = (-dY * tauRenda) / EI;
  const ux = 1 + tauRenda / EA;
  const gL = expSE3([0, 0, kz * L, ux * L, 0, 0]);
  return { kz, ux, tip: [gL[0][3], gL[1][3], gL[2][3]] };
}

export function solveTrivializedTendonPointwise(
  tauRenda: number,
  dFn: (x: number) => Vec3,
  dpFn: (x: number) => Vec3,
  sigmaDiagFn: (x: number) => Vec6,
  xiStar: Vec6,
  L: number,
  nElem: number,
): { xs: number[]; poses: Mat4[]; xis: Vec6[] } {
  const solvePoint = (x: number): Vec6 => {
    const sig = sigmaDiagFn(x);
    const d = dFn(x);
    const dp = dpFn(x);
    let xi: Vec6 = [...xiStar];
    for (let it = 0; it < 25; it++) {
      const k: Vec3 = [xi[0], xi[1], xi[2]];
      const p: Vec3 = [xi[3], xi[4], xi[5]];
      const kxd = cross3(k, d);
      const gc: Vec3 = [p[0] + kxd[0] + dp[0], p[1] + kxd[1] + dp[1], p[2] + kxd[2] + dp[2]];
      const nrm = norm3(gc) || 1;
      const t: Vec3 = [gc[0] / nrm, gc[1] / nrm, gc[2] / nrm];
      const dxt = cross3(d, t);
      const btau: Vec6 = [dxt[0], dxt[1], dxt[2], t[0], t[1], t[2]];
      const xiNew = [0, 1, 2, 3, 4, 5].map(
        (i) => xiStar[i] + (btau[i] * tauRenda) / sig[i],
      ) as Vec6;
      const err = Math.max(...xiNew.map((v, i) => Math.abs(v - xi[i])));
      xi = xiNew;
      if (err < 1e-12) break;
    }
    return xi;
  };
  return reconstructRodMagnus(solvePoint, L, nElem);
}

/** Simple symmetric matrix condition number estimate via Jacobi eigenvalues. */
export function symCondNumber(A: number[][]): number {
  const n = A.length;
  if (n === 0) return 1;
  const M = A.map((r) => [...r]);
  for (let sweep = 0; sweep < 50; sweep++) {
    let maxOff = 0;
    let p = 0, q = 1;
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const av = Math.abs(M[i][j]);
        if (av > maxOff) {
          maxOff = av;
          p = i;
          q = j;
        }
      }
    }
    if (maxOff < 1e-14) break;
    const diff = M[q][q] - M[p][p];
    const phi = 0.5 * Math.atan2(2 * M[p][q], diff);
    const c = Math.cos(phi);
    const s = Math.sin(phi);
    const app = M[p][p], aqq = M[q][q], apq = M[p][q];
    M[p][p] = c * c * app - 2 * s * c * apq + s * s * aqq;
    M[q][q] = s * s * app + 2 * s * c * apq + c * c * aqq;
    M[p][q] = 0;
    M[q][p] = 0;
    for (let k = 0; k < n; k++) {
      if (k === p || k === q) continue;
      const mkp = M[k][p], mkq = M[k][q];
      M[k][p] = M[p][k] = c * mkp - s * mkq;
      M[k][q] = M[q][k] = s * mkp + c * mkq;
    }
  }
  const eigs = M.map((row, i) => Math.abs(row[i]));
  const mn = Math.min(...eigs);
  const mx = Math.max(...eigs);
  return mn < 1e-18 ? Infinity : mx / mn;
}
