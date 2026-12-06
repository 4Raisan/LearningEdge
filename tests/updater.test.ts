import { describe, expect, it } from "vitest";
import { APP_VERSION, formatBytes, formatSpeed } from "../frontend/lib/updater";

describe("Updater formatting helpers", () => {
  it("formats download speeds in KB/s and MB/s", () => {
    expect(formatSpeed(0)).toBe("0 KB/s");
    expect(formatSpeed(-100)).toBe("0 KB/s");
    expect(formatSpeed(50 * 1024)).toBe("50.0 KB/s");
    expect(formatSpeed(640 * 1024)).toBe("640 KB/s");
    expect(formatSpeed(1.85 * 1024 * 1024)).toBe("1.85 MB/s");
    expect(formatSpeed(12.4 * 1024 * 1024)).toBe("12.4 MB/s");
  });

  it("formats byte sizes in KB and MB and exposes APP_VERSION", () => {
    expect(formatBytes(0)).toBe("0 KB");
    expect(formatBytes(512 * 1024)).toBe("512 KB");
    expect(formatBytes(6.7 * 1024 * 1024)).toBe("6.7 MB");
    expect(typeof APP_VERSION).toBe("string");
    expect(APP_VERSION.length).toBeGreaterThan(0);
  });
});
