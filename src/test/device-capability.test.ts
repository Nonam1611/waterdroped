import { describe, expect, it } from "vitest";
import { limitFishCount } from "@/lib/device-capability";

describe("device fish limits", () => {
  it("limits a requested eight fish to four on a low-capability device", () => {
    expect(limitFishCount(8, 4)).toBe(4);
  });

  it("keeps all eight fish on a device that supports eight", () => {
    expect(limitFishCount(8, 8)).toBe(8);
  });

  it("never returns a negative fish count", () => {
    expect(limitFishCount(-2, 4)).toBe(0);
  });
});