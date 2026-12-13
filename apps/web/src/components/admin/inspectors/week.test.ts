import { describe, expect, it } from "vitest";
import { weekLabel } from "./week";

const slot = (weekday: number, startLocal = "08:00", endLocal = "16:00") => ({
  weekday,
  startLocal,
  endLocal,
});

describe("weekLabel", () => {
  it("is empty with no hours", () => {
    expect(weekLabel([])).toBe("");
  });

  it("joins three or more days in a row, Monday first", () => {
    expect(weekLabel([5, 1, 3, 2, 4].map((d) => slot(d)))).toBe("Mon–Fri 08:00–16:00");
  });

  it("lists two days in a row one by one, Sunday last", () => {
    expect(weekLabel([slot(0), slot(6)])).toBe("Sat, Sun 08:00–16:00");
  });

  it("gives each set of hours its own part, in the order the week reaches them", () => {
    expect(weekLabel([slot(6, "09:00", "13:00"), slot(1), slot(2), slot(3), slot(5)])).toBe(
      "Mon–Wed, Fri 08:00–16:00 · Sat 09:00–13:00",
    );
  });

  it("counts a day once", () => {
    expect(weekLabel([slot(2), slot(2)])).toBe("Tue 08:00–16:00");
  });
});
