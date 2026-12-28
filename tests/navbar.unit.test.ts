import { coveredByBar } from "../src/ui/navbar";

describe("Unit: coveredByBar", () => {
  it("is 0 without a bar", () => {
    expect(coveredByBar(null, 1000)).toBe(0);
  });

  it("is 0 for a hidden bar (measures 0 × 0 at the top, as on an iPad)", () => {
    expect(coveredByBar({ top: 0, height: 0, width: 0 }, 1279)).toBe(0);
  });

  it("is the part of a visible bar inside the viewport", () => {
    expect(coveredByBar({ top: 940, height: 60, width: 400 }, 1000)).toBe(60);
    expect(coveredByBar({ top: 980, height: 60, width: 400 }, 1000)).toBe(20);
  });

  it("is 0 for a bar below the viewport", () => {
    expect(coveredByBar({ top: 1100, height: 60, width: 400 }, 1000)).toBe(0);
  });

  it("never exceeds the bar's own height", () => {
    expect(coveredByBar({ top: 0, height: 60, width: 400 }, 1000)).toBe(60);
  });
});
