import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import AxeBuilder from "@axe-core/playwright";
import os from "node:os";

test("brings the warning into view on a phone", async ({
  page,
  browserName,
}) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto("./");
  await page.evaluate(() => document.fonts.ready.then(() => true));
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(360);
  if (browserName === "chromium" && process.env.CAPTURE)
    await page.screenshot({ path: "docs/layoutStart360.png", fullPage: true });
  await page.getByText("Try sample reports").click();
  await expect(page.getByText("Possible lost zeros")).toBeInViewport();
  await expect(page.getByText("Inspect original rows")).toBeInViewport();
});

test("sample investigation and local export", async ({ page, browserName }) => {
  const requests: string[] = [];
  page.on("request", (r) => {
    if (
      !/^http:\/\/127\.0\.0\.1:4193\/rowproof\/(assets\/[\w.-]+)?$/.test(
        r.url(),
      ) ||
      r.method() !== "GET"
    )
      requests.push(r.url());
  });
  await page.goto("./");
  await page.getByText("Try sample reports").click();
  await expect(page.getByText("Possible lost zeros")).toBeVisible();
  async function shot(name: string) {
    await page.evaluate(() => document.fonts.ready.then(() => true));
    if (browserName === "chromium" && process.env.CAPTURE)
      await page.screenshot({
        animations: "disabled",
        path: "docs/" + name + ".png",
      });
  }
  await shot("warning");
  await page.getByText("Inspect original rows").click();
  await expect(page.getByText('"Ana"').first()).toBeVisible();
  await page.getByText("Inspect original rows").click();
  await page.getByRole("button", { name: "modified 1" }).click();
  await page.locator(".record summary").filter({ hasText: "B7" }).click();
  await expect(page.getByText('"Paid"').first()).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await shot("change");
  await page.getByText("Export JSON").click();
  await shot("export");
  const pending = page.waitForEvent("download");
  await page.getByText("Download JSON").click();
  const report = JSON.parse(
    await readFile(await (await pending).path(), "utf8"),
  );
  expect(report).toMatchObject({
    schemaVersion: 1,
    key: "id",
    totals: { added: 2, modified: 1, removed: 2, unchanged: 1 },
    warnings: [{ normalizedId: "123" }],
  });
  expect(requests).toEqual([]);
  await page.getByLabel("Search by ID").fill("absent");
  await expect(page.getByText("No matching records")).toBeVisible();
  await page.getByLabel("Search by ID").fill("");
  await page.evaluate(() => window.scrollTo(0, 0));
  for (const width of [360, 768, 1440, 720, 320]) {
    await page.setViewportSize({ width, height: 850 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBeTruthy();
    await shot("layout" + width);
  }
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.evaluate(() => {
    document.body.style.zoom = "200%";
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
  await page.evaluate(() => {
    document.body.style.zoom = "100%";
  });
  await page.keyboard.press("Tab");
  expect(
    await page.evaluate(() =>
      document.activeElement?.matches(":focus-visible"),
    ),
  ).toBeTruthy();
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(violations.map((v) => v.id)).toEqual([]);
});
test("replacement, recovery, scale and cancellation", async ({
  page,
  browser,
}) => {
  await page.goto("./");
  const file = (text: string) => ({
    name: "synthetic.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(text),
  });
  const left = page.getByLabel("Yesterday", { exact: true });
  await left.setInputFiles(file("id,id\n1,a"));
  await expect(page.getByRole("alert")).toContainText("Duplicate");
  const bulk = file(
    "id,value\n" +
      Array.from({ length: 25000 }, (_, i) => i + ",sample").join("\n"),
  );
  await left.setInputFiles(bulk);
  await page.getByLabel("Today", { exact: true }).setInputFiles(bulk);
  await expect(page.getByLabel("Shared key")).toBeEnabled();
  await page.getByLabel("Shared key").selectOption("id");
  const start = Date.now();
  await page.getByRole("button", { name: "Compare files" }).click();
  await expect(page.getByText("unchanged 25000")).toBeVisible();
  console.log(
    os.cpus()[0].model,
    browser.version(),
    bulk.buffer.length,
    Date.now() - start,
  );
  await page.getByRole("button", { name: "Edit files" }).click();
  await left.setInputFiles(file("id,x\n1,a"));
  await expect(page.getByText("Record changes")).toHaveCount(0);
  await left.setInputFiles(bulk);
  await page.getByRole("button", { name: /reset/i }).click();
  await expect(page.getByLabel("Shared key")).toBeDisabled();
  await expect(page.getByText("Preview", { exact: false })).toHaveCount(0);
});
test("renders source cells only for open records", async ({ page }) => {
  await page.goto("./");
  await page.getByText("Try sample reports").click();
  await expect(page.locator(".record")).toHaveCount(6);
  await expect(page.locator(".evidence")).toHaveCount(0);
  const record = page.locator(".record summary").filter({ hasText: "B7" });
  await record.click();
  await expect(page.locator(".evidence dd")).toHaveCount(8);
  await record.click();
  await expect(page.locator(".evidence")).toHaveCount(0);
});

test("keeps both reports when file selections complete together", async ({
  page,
}) => {
  await page.goto("./");
  await page.locator('input[type="file"]').evaluateAll((inputs) => {
    inputs.forEach((input, index) => {
      const data = new DataTransfer();
      data.items.add(
        new File(["id,item\n1," + index], index + ".csv", { type: "text/csv" }),
      );
      (input as HTMLInputElement).files = data.files;
      input.dispatchEvent(new Event("change", { bubbles: true }));
    });
  });
  await expect(page.getByText("0.csv", { exact: true })).toBeVisible({
    timeout: 5000,
  });
  await expect(page.getByText("1.csv", { exact: true })).toBeVisible({
    timeout: 5000,
  });
  await expect(page.getByLabel("Shared key")).toBeEnabled();
});

test("choose, preview and swap tab and comma separated reports", async ({
  page,
  browserName,
}) => {
  await page.goto("./");
  await page.evaluate(() => document.fonts.ready.then(() => true));
  if (browserName === "chromium" && process.env.CAPTURE)
    await page.screenshot({ path: "docs/start.png" });
  await page.getByRole("button", { name: "How it works" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByLabel("Yesterday", { exact: true }).setInputFiles({
    name: "first.tsv",
    mimeType: "text/tab-separated-values",
    buffer: Buffer.from("id\titem\n1\told"),
  });
  await page.getByLabel("Today", { exact: true }).setInputFiles({
    name: "second.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("id,item\n1,new"),
  });
  await expect(page.getByLabel("Shared key")).toBeEnabled();
  await page.getByRole("button", { name: "Swap files" }).click();
  await page.getByRole("button", { name: "Preview" }).first().click();
  await expect(page.getByRole("cell", { name: "new" })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByLabel("Shared key").selectOption("id");
  await page.getByRole("button", { name: "Compare files" }).click();
  await page.locator(".record summary").click();
  await expect(page.locator(".record p")).toContainText('Before "new"');
});

test("drop one file per report and recover from a multiple drop", async ({
  page,
}) => {
  await page.goto("./");
  const zone = page.getByRole("group", { name: "Yesterday report" });
  for (const count of [2, 1]) {
    const dataTransfer = await page.evaluateHandle((n) => {
      const data = new DataTransfer();
      for (let i = 0; i < n; i++)
        data.items.add(
          new File(["id,item\n1,old"], "report" + i + ".csv", {
            type: "text/csv",
          }),
        );
      return data;
    }, count);
    await zone.dispatchEvent("drop", { dataTransfer });
    await dataTransfer.dispose();
    if (count === 2)
      await expect(page.getByRole("alert")).toHaveText(
        "Choose one file at a time.",
      );
  }
  await expect(zone.getByText("report0.csv")).toBeVisible();
  await expect(page.getByRole("alert")).toHaveCount(0);
});
