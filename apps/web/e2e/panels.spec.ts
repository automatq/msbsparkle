import { expect, test, type Page } from "@playwright/test";

async function login(page: Page, email: string) {
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("admin12345!");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL(/\/admin$/);
}

/** The id a list row opens beside the list (its `?open=`). */
async function openIdOf(page: Page, path: string, rowText: string | RegExp) {
  await page.goto(path);
  const href = await page
    .locator("table tbody tr", { hasText: rowText })
    .first()
    .locator("td a")
    .first()
    .getAttribute("href");
  const id = new URL(href!, "http://x").searchParams.get("open");
  expect(id).toBeTruthy();
  return id!;
}

test("customers, bookings and cleaners open beside their lists", async ({ page }) => {
  await login(page, "admin@msbsparkle.local");
  const inspector = page.getByTestId("inspector");

  // A cleaner: the list stays, the row is lit, and Escape puts it back as it was.
  await page.goto("/admin/cleaners");
  await page.getByRole("link", { name: "Sofia Marchetti" }).click();
  await expect(page).toHaveURL(/[?&]open=/);
  await expect(inspector.getByRole("heading", { name: "Sofia Marchetti" })).toBeVisible();
  await expect(inspector).toContainText("Works");
  await expect(page.locator("tr", { hasText: "Sofia Marchetti" })).toHaveAttribute(
    "aria-current",
    "true",
  );
  await page.keyboard.press("Escape");
  await expect(inspector).toHaveCount(0);
  await expect(page).not.toHaveURL(/[?&]open=/);

  // A booking: what it is, its next visits, and the whole booking one press away.
  await page.goto("/admin/bookings");
  const number = page.locator("table tbody tr td a.font-mono").first();
  const bookingNumber = (await number.textContent())!.trim();
  await number.click();
  await expect(inspector).toContainText(bookingNumber);
  await expect(inspector).toContainText("Coming up");
  await expect(page.getByTestId("inspector-status")).toHaveAttribute("data-status", /.+/);
  await inspector.getByTestId("inspector-full").click();
  await expect(page).toHaveURL(/\/admin\/bookings\/[\w-]+$/);
  await expect(page.getByRole("heading", { name: new RegExp(bookingNumber) })).toBeVisible();

  // A customer: reached, booked, charged.
  await page.goto("/admin/customers");
  const name = page.locator("table tbody tr td a").first();
  const customer = (await name.textContent())!.trim();
  await name.click();
  await expect(inspector.getByRole("heading", { name: customer })).toBeVisible();
  await expect(inspector).toContainText("Money");
  await inspector.getByTestId("inspector-full").click();
  await expect(page).toHaveURL(/\/admin\/customers\/[\w-]+$/);
});

test("a region admin can't open another region's booking, customer or cleaner beside a list", async ({
  page,
}) => {
  // Toronto's, found as the super admin in another window.
  const other = await page.context().browser()!.newContext();
  const admin = await other.newPage();
  await login(admin, "admin@msbsparkle.local");
  const booking = await openIdOf(admin, "/admin/bookings", "Toronto");
  const customer = await openIdOf(admin, "/admin/customers", "Toronto");
  const cleaner = await openIdOf(admin, "/admin/cleaners", "Amara Okafor");
  await other.close();

  await login(page, "calgary.admin@msbsparkle.local");
  for (const url of [
    `/admin/bookings?open=${booking}`,
    `/admin/customers?open=${customer}`,
    `/admin/cleaners?open=${cleaner}`,
  ]) {
    await page.goto(url);
    await expect(page.getByTestId("inspector")).toContainText("isn't in your list");
  }
});
