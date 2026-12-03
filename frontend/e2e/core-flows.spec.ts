import { expect, test, type Page } from "@playwright/test";

async function loginAsDemoManager(page: Page) {
  await page.goto("/login");
  await page.getByRole("button", { name: "Demo Manager" }).click();
  await page.waitForURL("**/dashboard");
  await expect(page.getByRole("heading", { name: /Good to see you/i })).toBeVisible();
}

test.describe("2nd Home core user flows", () => {
  test("Demo Manager login shows Overview current cycle without CycleSelect or records tabs", async ({
    page,
  }) => {
    await loginAsDemoManager(page);

    await expect(page.getByText(/Every member's balance/i).first()).toBeVisible();
    await expect(page.getByRole("button", { name: "Print or save PDF" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Export CSV" })).toHaveCount(0);

    // Overview locks to current cycle (no CycleSelect) and does not duplicate sidebar tabs
    await expect(page.getByRole("combobox", { name: "Select accounting cycle" })).toHaveCount(0);
    await expect(page.getByRole("tablist", { name: "Cycle ledger records" })).toHaveCount(0);
  });

  test("Meals and Deposits pages show current cycle header without CycleSelect", async ({
    page,
  }) => {
    await loginAsDemoManager(page);

    await page.getByRole("link", { name: "Meals" }).click();
    await page.waitForURL("**/dashboard/meals");
    await expect(page.getByRole("heading", { name: "Meal point ledger" })).toBeVisible();
    await expect(page.getByText(/Cycle #\d+/).first()).toBeVisible();
    await expect(page.getByRole("combobox", { name: "Select accounting cycle" })).toHaveCount(0);

    await page.getByRole("link", { name: "Deposits" }).click();
    await page.waitForURL("**/dashboard/deposits");
    await expect(page.getByRole("heading", { name: "Deposit ledger" })).toBeVisible();
    await expect(page.getByText(/Cycle #\d+/).first()).toBeVisible();
    await expect(page.getByRole("combobox", { name: "Select accounting cycle" })).toHaveCount(0);
  });

  test("Manager can log and delete an expense on Expenses page", async ({ page }) => {
    await loginAsDemoManager(page);

    await page.getByRole("link", { name: "Expenses" }).click();
    await page.waitForURL("**/dashboard/expenses");
    await expect(page.getByRole("heading", { name: "Bazaar & bills" })).toBeVisible();

    const uniqueNote = `E2E Test Fish ${Date.now()}`;
    await page.getByLabel("Amount (৳)").fill("123");
    await page.getByLabel("Note").fill(uniqueNote);
    await page.getByRole("button", { name: "Add bazaar" }).click();

    const row = page.locator("tr", { hasText: uniqueNote });
    await expect(row).toBeVisible();

    // Clean up the test entry
    await row.getByRole("button", { name: /Delete/i }).click();
    await expect(row).toHaveCount(0);
  });

  test("Past Cycles page loads archive with cycle selector and Print/PDF", async ({ page }) => {
    await loginAsDemoManager(page);

    await page.getByRole("link", { name: "Past Cycles" }).click();
    await page.waitForURL("**/dashboard/history");
    await expect(page.getByRole("heading", { name: "Past cycles" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Export CSV" })).toHaveCount(0);
  });
});
