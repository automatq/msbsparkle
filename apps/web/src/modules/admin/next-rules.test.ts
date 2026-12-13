import { describe, expect, it } from "vitest";
import { RANK, count, keyOf, orderNext, whenFor, type NextItem } from "./next-rules";

const item = (
  id: string,
  when: "now" | "soon",
  at: number,
  actions = true,
  rank = 1,
): NextItem => ({
  id,
  when,
  rank,
  at,
  title: id,
  detail: "",
  actions: actions ? [{ kind: "link", label: "Open", href: `/${id}` }] : [],
});

describe("orderNext", () => {
  it("puts now before soon, then the earliest first", () => {
    const out = orderNext([item("a", "soon", 1), item("b", "now", 5), item("c", "now", 2)]);
    expect(out.map((i) => i.id)).toEqual(["c", "b", "a"]);
  });

  it("ranks by kind before time within a group", () => {
    const applicant = item("applicant", "soon", 1, true, RANK.applicants);
    const visit = item("visit", "soon", 9, true, RANK.assign);
    expect(orderNext([applicant, visit]).map((i) => i.id)).toEqual(["visit", "applicant"]);
  });

  it("keeps the rules' order for ties", () => {
    const out = orderNext([item("x", "now", 1), item("y", "now", 1), item("z", "now", 1)]);
    expect(out.map((i) => i.id)).toEqual(["x", "y", "z"]);
  });
});

describe("whenFor", () => {
  it("counts up to the horizon as now", () => {
    expect(whenFor("2026-12-12", "2026-12-14")).toBe("now");
    expect(whenFor("2026-12-14", "2026-12-14")).toBe("now");
    expect(whenFor("2026-12-15", "2026-12-14")).toBe("soon");
  });
});

describe("keyOf", () => {
  it("is the first action of the first item that has one", () => {
    const k = keyOf([item("empty", "now", 0, false), item("b", "now", 1)]);
    expect(k?.item.id).toBe("b");
    expect(k?.action).toEqual({ kind: "link", label: "Open", href: "/b" });
  });

  it("is null when nothing waits", () => {
    expect(keyOf([])).toBeNull();
  });
});

describe("count", () => {
  it("says one or many", () => {
    expect(count(1, "visit")).toBe("1 visit");
    expect(count(3, "visit")).toBe("3 visits");
    expect(count(2, "person", "people")).toBe("2 people");
  });
});
