import { describe, expect, it } from "vitest";
import { calendarDayCount, isWeekend, workingDayCount } from "./workingDays";

describe("working-day calculator (Mon–Fri)", () => {
  it("counts a midweek same-day request as 1 working day", () => {
    expect(calendarDayCount("2026-12-09", "2026-12-09")).toBe(1);
    expect(workingDayCount("2026-12-09", "2026-12-09")).toBe(1);
  });

  it("counts Saturday-only as calendar time with 0 working days", () => {
    expect(calendarDayCount("2026-12-05", "2026-12-05")).toBe(1);
    expect(isWeekend("2026-12-05")).toBe(true);
    expect(workingDayCount("2026-12-05", "2026-12-05")).toBe(0);
  });

  it("excludes Saturday and Sunday from a Fri–Mon span", () => {
    // Fri 18, Sat 19, Sun 20, Mon 21 December 2026
    expect(calendarDayCount("2026-12-18", "2026-12-21")).toBe(4);
    expect(workingDayCount("2026-12-18", "2026-12-21")).toBe(2);
  });

  it("counts a full Mon–Fri week as 5 working days", () => {
    expect(calendarDayCount("2026-12-14", "2026-12-18")).toBe(5);
    expect(workingDayCount("2026-12-14", "2026-12-18")).toBe(5);
  });

  it("returns 0 for an inverted range", () => {
    expect(calendarDayCount("2026-12-18", "2026-12-14")).toBe(0);
    expect(workingDayCount("2026-12-18", "2026-12-14")).toBe(0);
  });
});
