/* NOTE: <<- Summary ->>
 * Exact fractions on bigint, for the line equations and the curve through a
 * few picked points when the coordinates are whole numbers. Always stored in
 * lowest terms with a positive denominator.
 */

export interface Q {
  n: bigint;
  d: bigint;
}

const gcd = (a: bigint, b: bigint): bigint => {
  a = a < 0n ? -a : a;
  b = b < 0n ? -b : b;
  while (b) [a, b] = [b, a % b];
  return a;
};

export function q(n: bigint | number, d: bigint | number = 1n): Q {
  let nn = BigInt(n);
  let dd = BigInt(d);
  if (dd === 0n) throw new Error("division by zero");
  if (dd < 0n) {
    nn = -nn;
    dd = -dd;
  }
  const g = gcd(nn, dd) || 1n;
  return { n: nn / g, d: dd / g };
}

export const qAdd = (a: Q, b: Q): Q => q(a.n * b.d + b.n * a.d, a.d * b.d);
export const qSub = (a: Q, b: Q): Q => q(a.n * b.d - b.n * a.d, a.d * b.d);
export const qMul = (a: Q, b: Q): Q => q(a.n * b.n, a.d * b.d);
export const qDiv = (a: Q, b: Q): Q => q(a.n * b.d, a.d * b.n);
export const qNeg = (a: Q): Q => ({ n: -a.n, d: a.d });
export const qIsZero = (a: Q): boolean => a.n === 0n;
export const qIsInt = (a: Q): boolean => a.d === 1n;
export const qEq = (a: Q, b: Q): boolean => a.n === b.n && a.d === b.d;
export const qSign = (a: Q): -1 | 0 | 1 => (a.n > 0n ? 1 : a.n < 0n ? -1 : 0);
export const qToNumber = (a: Q): number => Number(a.n) / Number(a.d);

/* NOTE: "7/3" or "2" */
export const qText = (a: Q): string => (a.d === 1n ? `${a.n}` : `${a.n}/${a.d}`);

/* NOTE: the greatest common divisor of two whole numbers (as numbers) */
export function gcdNum(a: number, b: number): number {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b) [a, b] = [b, a % b];
  return a;
}
