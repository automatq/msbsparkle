import { readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { locate, makingsFor, pagesOf, placesFor, PLACES } from "./places";

/** Every admin page's address, with each [param] filled in. */
function adminPages(): string[] {
  const root = path.resolve(__dirname, "../../../app/(admin)/admin");
  const found: string[] = [];
  const walk = (dir: string, url: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        const seg = entry.name.startsWith("[") ? "x1" : entry.name;
        walk(path.join(dir, entry.name), `${url}/${seg}`);
      } else if (entry.name === "page.tsx") {
        found.push(url);
      }
    }
  };
  walk(root, "/admin");
  return found;
}

describe("admin places", () => {
  it("puts every admin page in a place", () => {
    const pages = adminPages();
    expect(pages.length).toBeGreaterThan(20);
    for (const url of pages) expect(locate(url), url).not.toBeNull();
  });

  it("finds the page under which an address is", () => {
    expect(locate("/admin")?.place.key).toBe("today");
    expect(locate("/admin/jobs/abc")?.page.label).toBe("Visits");
    expect(locate("/admin/cities/abc")?.page.label).toBe("Regions");
    expect(locate("/admin/catalog/extras")?.page.label).toBe("Catalog");
    expect(locate("/admin/settings/team")?.place.key).toBe("settings");
    // A prefix of another word is not under it.
    expect(locate("/admin/jobsite")).toBeNull();
    expect(locate("/account")).toBeNull();
  });

  it("leaves super-admin pages out for a region admin", () => {
    const settings = PLACES.find((p) => p.key === "settings")!;
    expect(pagesOf(settings, false).map((p) => p.label)).toEqual([
      "Regions",
      "Website widget",
      "Security",
    ]);
    expect(pagesOf(settings, true)).toHaveLength(7);
    expect(makingsFor(false).map((m) => m.label)).toEqual(["Booking", "Cleaner"]);
  });

  it("sends each place to its first page the admin may open", () => {
    expect(placesFor(false).map((p) => [p.label, p.href])).toEqual([
      ["Today", "/admin"],
      ["Bookings", "/admin/bookings"],
      ["Team", "/admin/cleaners"],
      ["Money", "/admin/payments"],
      ["Settings", "/admin/regions"],
    ]);
  });
});
