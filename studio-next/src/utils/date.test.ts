import { describe, expect, it } from "vitest";
import { timeAgo } from "./date";

const now = Date.parse("2026-12-31T12:00:00Z");
const ago = (secs: number) => timeAgo(new Date(now - secs * 1000).toISOString(), now);

describe("timeAgo", () => {
  it("counts whole units, so 59.6 minutes is never \"60 minutes ago\"", () => {
    expect(ago(20)).toBe("just now");
    expect(ago(59.6 * 60)).toBe("59 minutes ago");
    expect(ago(60 * 60)).toBe("1 hour ago");
    expect(ago(2.9 * 3600)).toBe("2 hours ago");
  });
});
