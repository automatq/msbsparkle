import { expect, test } from "@playwright/test";

test("admin gets around by the bar, the place tabs and Find", async ({ page }) => {
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill("admin@msbsparkle.local");
  await page.getByLabel("Password").fill("admin12345!");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL(/\/admin$/);

  // Five places along the bottom, Today lit.
  const bar = page.getByRole("navigation", { name: "Admin" });
  for (const place of ["Today", "Bookings", "Team", "Money", "Settings"])
    await expect(bar.getByRole("link", { name: place, exact: true })).toBeVisible();
  await expect(bar.getByRole("link", { name: "Today" })).toHaveAttribute("aria-current", "page");

  // A place opens on its first page, with its other pages along the top.
  await bar.getByRole("link", { name: "Bookings", exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/bookings$/);
  const tabs = page.getByRole("navigation", { name: "Bookings" });
  await tabs.getByRole("link", { name: "Visits" }).click();
  await expect(page).toHaveURL(/\/admin\/jobs$/);
  await expect(tabs.getByRole("link", { name: "Visits" })).toHaveAttribute("aria-current", "page");
  await expect(bar.getByRole("link", { name: "Bookings", exact: true })).toHaveAttribute(
    "aria-current",
    "page",
  );

  // Find a cleaner by name: Enter opens the first thing found.
  await page.keyboard.press("ControlOrMeta+k");
  const find = page.getByRole("dialog", { name: "Find" });
  await find.getByRole("combobox").fill("amara");
  const amara = find.getByRole("option", { name: /Amara Okafor/ });
  await expect(amara).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/admin\/cleaners\/[\w-]+$/);
  await expect(find).toHaveCount(0);

  // Or a page by its name.
  await page.getByTestId("find-open").click();
  await find.getByRole("combobox").fill("pricing");
  await expect(find.getByRole("option", { name: /Pricing in Money/ })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/admin\/pricing$/);

  // Escape closes it without going anywhere.
  await page.keyboard.press("ControlOrMeta+k");
  await expect(find).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(find).toHaveCount(0);
  await expect(page).toHaveURL(/\/admin\/pricing$/);
});
