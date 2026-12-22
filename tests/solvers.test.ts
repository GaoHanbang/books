import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  AdSE3,
  Tse3,
  buildStrainBasis,
  computeGeometricJacobian,
  computeStiffnessMatrix,
  expSE3,
  matVec,
  reconstructRigidChain,
  reconstructRodEuler1,
  reconstructRodMagnus,
  solveTendonConstantCurvature,
  solveTrivializedTendonPointwise,
  symCondNumber,
  type Vec3,
  type Vec6,
} from "@/lib/solvers";

const fixturePath = path.resolve(
  process.cwd(),
  "data/ts_fixtures.json",
);
const fixtures = JSON.parse(fs.readFileSync(fixturePath, "utf-8"));

function maxAbsDiff(A: number[][], B: number[][]): number {
  let mx = 0;
  for (let i = 0; i < A.length; i++) {
    for (let j = 0; j < A[0].length; j++) {
      mx = Math.max(mx, Math.abs(A[i][j] - B[i][j]));
    }
  }
  return mx;
}

describe("continuum-robot real-time TS solvers vs Python ground truth", () => {
  it("matches expSE3, AdSE3, and Tse3 (finite and small angle)", () => {
    const { V_test, g_test, Ad_test, T_test, V_small, g_small, T_small } = fixtures.lie;
    expect(maxAbsDiff(expSE3(V_test), g_test)).toBeLessThan(1e-12);
    expect(maxAbsDiff(AdSE3(g_test), Ad_test)).toBeLessThan(1e-12);
    expect(maxAbsDiff(Tse3(V_test), T_test)).toBeLessThan(1e-12);
    expect(maxAbsDiff(expSE3(V_small), g_small)).toBeLessThan(1e-12);
    expect(maxAbsDiff(Tse3(V_small), T_small)).toBeLessThan(1e-12);
  });

  it("matches 4th-order Zanna-Magnus and 1st-order Euler1 rod reconstruction", () => {
    const { L, basis, mode_counts, q, xi_star, n_elem, magnus_tip, euler1_tip, ode_ref_tip } =
      fixtures.rod;
    const { Phi } = buildStrainBasis(basis, mode_counts, L);
    const xiFn = (x: number): Vec6 => {
      const dq = matVec(Phi(x), q);
      return [0, 1, 2, 3, 4, 5].map((i) => xi_star[i] + dq[i]) as Vec6;
    };
    const m = reconstructRodMagnus(xiFn, L, n_elem);
    const e1 = reconstructRodEuler1(xiFn, L, n_elem);
    expect(maxAbsDiff(m.poses[m.poses.length - 1], magnus_tip)).toBeLessThan(1e-11);
    expect(maxAbsDiff(e1.poses[e1.poses.length - 1], euler1_tip)).toBeLessThan(1e-11);
    // Magnus beats Euler1 by orders of magnitude against DOP853 reference
    expect(maxAbsDiff(m.poses[m.poses.length - 1], ode_ref_tip)).toBeLessThan(1e-6);
    expect(maxAbsDiff(e1.poses[e1.poses.length - 1], ode_ref_tip)).toBeGreaterThan(1e-3);
  });

  it("matches stiffness matrices and Hilbert vs Legendre conditioning", () => {
    const { L, R, E, G, K_legendre, K_monomial_4kz } = fixtures.stiffness;
    const A = Math.PI * R * R;
    const Iy = 0.25 * Math.PI * Math.pow(R, 4);
    const Jx = 2 * Iy;
    const sig: [number, number, number, number, number, number] = [
      G * Jx, E * Iy, E * Iy, E * A, G * A, G * A,
    ];
    const Kl = computeStiffnessMatrix("legendre", [1, 1, 2, 0, 0, 0], L, sig);
    const Km = computeStiffnessMatrix("monomial", [0, 0, 4, 0, 0, 0], L, sig);
    expect(maxAbsDiff(Kl, K_legendre)).toBeLessThan(1e-10);
    expect(maxAbsDiff(Km, K_monomial_4kz)).toBeLessThan(1e-10);
    expect(symCondNumber(Kl)).toBeLessThan(3);
    expect(symCondNumber(Km)).toBeGreaterThan(1e4);
  });

  it("matches tip geometric Jacobian J(q, L)", () => {
    const { L, basis, mode_counts, q, xi_star, n_elem, J_tip } = fixtures.rod;
    const { Jtip } = computeGeometricJacobian(basis, mode_counts, q, xi_star, L, n_elem);
    expect(maxAbsDiff(Jtip, J_tip)).toBeLessThan(1e-10);
  });

  it("matches constant-curvature and pointwise trivialized tendon statics", () => {
    const { L, R, d_y, E, G, tau_renda, kz_exact, ux_exact, triv_tip, triv_xi_mid } =
      fixtures.tendon_a1;
    const A = Math.PI * R * R;
    const Iy = 0.25 * Math.PI * Math.pow(R, 4);
    const Jx = 2 * Iy;
    const cc = solveTendonConstantCurvature(tau_renda, d_y, L, E * Iy, E * A);
    expect(Math.abs(cc.kz - kz_exact)).toBeLessThan(1e-10);
    expect(Math.abs(cc.ux - ux_exact)).toBeLessThan(1e-10);

    const sig: Vec6 = [G * Jx, E * Iy, E * Iy, E * A, G * A, G * A];
    const triv = solveTrivializedTendonPointwise(
      tau_renda,
      () => [0, d_y, 0] as Vec3,
      () => [0, 0, 0] as Vec3,
      () => sig,
      [0, 0, 0, 1, 0, 0],
      L,
      20,
    );
    expect(maxAbsDiff(triv.poses[triv.poses.length - 1], triv_tip)).toBeLessThan(1e-10);
    for (let i = 0; i < 6; i++) {
      expect(Math.abs(triv.xis[10][i] - triv_xi_mid[i])).toBeLessThan(1e-10);
    }
  });

  it("reconstructRigidChain approaches constant-curvature arc as N grows", () => {
    const L = 1.0;
    const totalAngle = Math.PI / 2;
    const exactTip: Vec3 = [L / totalAngle, L / totalAngle, 0];
    const r4 = reconstructRigidChain(new Array(4).fill(totalAngle / 4), L);
    const r32 = reconstructRigidChain(new Array(32).fill(totalAngle / 32), L);
    const e4 = Math.hypot(
      r4.pts[r4.pts.length - 1][0] - exactTip[0],
      r4.pts[r4.pts.length - 1][1] - exactTip[1],
    );
    const e32 = Math.hypot(
      r32.pts[r32.pts.length - 1][0] - exactTip[0],
      r32.pts[r32.pts.length - 1][1] - exactTip[1],
    );
    expect(e32).toBeLessThan(e4);
  });
});
