import { describe, expect, it } from "vitest";
import { gcdNum, q, qAdd, qDiv, qMul, qSub, qText, qToNumber } from "./rational";

describe("rational", () => {
  it("keeps lowest terms and a positive denominator", () => {
    expect(qText(q(6, -4))).toBe("-3/2");
    expect(qText(q(0, 5))).toBe("0");
    expect(qText(q(8, 4))).toBe("2");
  });
  it("adds, subtracts, multiplies and divides exactly", () => {
    expect(qText(qAdd(q(1, 3), q(1, 6)))).toBe("1/2");
    expect(qText(qSub(q(1, 3), q(1, 2)))).toBe("-1/6");
    expect(qText(qMul(q(2, 3), q(3, 4)))).toBe("1/2");
    expect(qText(qDiv(q(1, 2), q(1, 4)))).toBe("2");
    expect(qToNumber(q(1, 4))).toBe(0.25);
  });
  it("refuses to divide by zero", () => {
    expect(() => q(1, 0)).toThrow();
  });
  it("gcd of whole numbers", () => {
    expect(gcdNum(12, -18)).toBe(6);
    expect(gcdNum(0, 5)).toBe(5);
  });
});
