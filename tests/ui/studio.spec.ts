import { expect, test, type Locator, type Page } from "@playwright/test";

const folder = "AI / Agent 学习与系统设计笔记及其他内容";
const entry = {
  id: "1",
  name: "读者".repeat(12),
  created: 1761110001000,
  message: "Pending",
  approved: false,
};
const draft = {
  id: "1",
  title: "代码示例",
  tags: [],
  slug: "",
  folder,
  source: "",
  body: "正文\n\n```typescript\nconst n = 1;\n```",
};
const library = { revision: 1, settings: {}, folders: [folder], drafts: [draft], published: [] };

async function studio(page: Page) {
  await page.route("**/api/studio", (route) =>
    route.fulfill({ json: { library, sync: "synced", enabled: true, model: "deepseek", entries: [entry] } }),
  );
  await page.goto("/studio");
  await expect(page.locator(".article-link")).toBeVisible();
}

// A button can be tall enough to fit two lines and still be broken. Check its text, not just scrollWidth.
async function checkLabels(controls: Locator) {
  await expect(controls.first()).toBeVisible();
  const problems = await controls.evaluateAll((nodes) =>
    nodes
      .filter((button) => {
        const range = document.createRange();
        range.selectNodeContents(button);
        const rects = Array.from(range.getClientRects()).filter((rect) => rect.width && rect.height);
        const box = button.getBoundingClientRect();
        return (
          !rects.length ||
          rects.some((r) => r.top > rects[0].top + 8 || r.left < box.left - 1 || r.right > box.right + 1) ||
          button.scrollWidth > button.clientWidth + 1 ||
          box.right > innerWidth ||
          box.left < 0
        );
      })
      .map((node) => node.textContent),
  );
  expect(problems).toEqual([]);
}

async function resize(page: Page, width: number, font: number) {
  await page.setViewportSize({ width, height: 860 });
  await page.evaluate((size) => {
    document.documentElement.style.fontSize = size + "px";
  }, font);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
}

test("folder and moderation actions survive long names and enlarged type", async ({ page }) => {
  await studio(page);
  await page.getByRole("button", { name: folder }).click();
  await page.getByRole("button", { name: "管理文件夹" }).click();
  for (const [width, font] of [
    [1280, 16],
    [1024, 20],
    [768, 24],
    [320, 24],
  ]) {
    await resize(page, width, font);
    await checkLabels(page.locator(".heading button, .folder-actions button"));
    expect((await page.getByLabel("搜索文章").boundingBox())!.width).toBeGreaterThan(140);
  }
  await resize(page, 1280, 16);
  await page.getByRole("button", { name: "设置", exact: true }).click();
  await page.getByRole("button", { name: "留言管理" }).click();
  await page.getByRole("button", { name: "回复", exact: true }).click();
  for (const [width, font] of [
    [1280, 16],
    [1024, 20],
    [390, 16],
    [320, 24],
  ]) {
    await resize(page, width, font);
    await checkLabels(page.locator("dialog time, dialog small, dialog article button"));
  }
});

test("editor, code tools and publishing actions keep each label on one line", async ({ page }) => {
  await studio(page);
  await page.getByText(draft.title).click();
  const tools = page.locator(".md-tools");
  await expect(tools).toBeVisible();
  await tools.getByRole("button", { name: "行号" }).click();
  await expect(tools.locator("button").first()).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "发布", exact: true }).click();
  await page.locator(".source summary").click();
  for (const [width, font] of [
    [1440, 16],
    [1280, 20],
    [1024, 24],
    [768, 20],
    [601, 16],
    [390, 16],
    [320, 24],
  ]) {
    await resize(page, width, font);
    await checkLabels(page.locator(".tools button, .publishing button, .source button"));
    await expect(tools.getByText("复制")).toBeVisible();
    await checkLabels(tools.locator("button"));
  }
});
