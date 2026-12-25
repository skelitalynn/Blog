import { expect, test, type Locator, type Page, type Route } from "@playwright/test";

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

test("settings keep sync, confirmed backup, writing and account actions separate", async ({ page }) => {
  const syncs: Route[] = [];
  let loggedOut = false;
  const actions: string[] = [];
  await page.route("**/api/studio", (route) => {
    const { action, settings } = route.request().postDataJSON();
    actions.push(action);
    if (action === "syncNote") {
      syncs.push(route);
      return;
    }
    if (action === "settings") return route.fulfill({ json: { library: { ...library, settings } } });
    if (action === "logout") loggedOut = true;
    if (action !== "read") return route.fulfill({ json: { ok: true } });
    if (loggedOut) return route.fulfill({ status: 401, json: { error: "请先登录。" } });
    return route.fulfill({ json: { library, sync: "synced" } });
  });
  await page.goto("/studio#setup=fixture");
  await page.getByLabel("新密码", { exact: true }).fill("old-fixture");
  await page.getByLabel("再次输入新密码").fill("old-fixture");
  await page.getByRole("button", { name: "设置密码并登录" }).click();
  await page.getByRole("button", { name: "设置", exact: true }).click();
  await expect(page).toHaveURL(/\/studio$/);
  await expect(page.getByRole("heading", { level: 3 })).toHaveText(["同步与备份", "写作偏好", "账号"]);
  const sync = page.getByRole("region", { name: "同步与备份" });
  const retry = sync.getByRole("button");
  const status = sync.getByRole("status");
  await expect(sync.getByRole("link", { name: "skelitalynn/note/blog" })).toHaveAttribute(
    "href",
    "https://github.com/skelitalynn/note/tree/master/blog",
  );
  await expect(status).toHaveText("已同步");
  await expect(retry).toHaveText("重新同步");
  await retry.click();
  await expect(retry).toBeDisabled();
  await expect(status).toHaveText("同步中…");
  await expect.poll(() => syncs.length).toBe(1);
  await syncs[0].fulfill({ json: { sync: "failed" } });
  await expect(status).toHaveText("同步失败");
  await retry.click();
  await expect.poll(() => syncs.length).toBe(2);
  await syncs[1].fulfill({ json: { sync: "synced" } });
  await expect(status).toHaveText("已同步");

  const backup = sync.getByRole("link", { name: "导出备份" });
  await expect(backup).toHaveAttribute("href", "/api/studio/backup");
  await expect(backup).toHaveAttribute("download", "");
  page.once("dialog", (dialog) => dialog.dismiss());
  const canceled = await backup.evaluate(
    (link) => !link.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true })),
  );
  expect(canceled).toBe(true);

  const preferences = page.getByRole("form", { name: "写作偏好" });
  await preferences.getByLabel("个人风格").fill("简洁");
  await preferences.getByRole("button", { name: "保存设置" }).click();
  await expect(preferences.getByRole("status")).toContainText("已保存");
  await expect(status).toHaveText("已同步");
  const account = page.getByRole("region", { name: "账号" });
  await account.getByRole("button", { name: "修改密码" }).click();
  await expect(account.getByLabel("当前密码")).toBeFocused();
  await account.getByLabel("当前密码").fill("old-fixture");
  await account.getByLabel("新密码", { exact: true }).fill("new-fixture");
  await account.getByLabel("再次输入新密码").fill("new-fixture");
  await account.getByRole("button", { name: "保存新密码" }).click();
  await expect(account.getByText(/密码已修改/)).toBeVisible();
  await account.getByRole("button", { name: "退出登录" }).click();
  await expect(page.getByRole("button", { name: "登录", exact: true })).toBeVisible();
  expect(actions).toEqual([
    "setup",
    "read",
    "syncNote",
    "syncNote",
    "settings",
    "password",
    "logout",
    "read",
  ]);
});

test("mobile moderation preserves settings and the directory works with large type", async ({ page }) => {
  await studio(page);
  await page.getByRole("button", { name: "设置", exact: true }).click();
  const style = page.getByLabel("个人风格");
  await style.fill("保留未保存的输入");
  for (const [width, font] of [
    [1366, 16],
    [1024, 20],
    [768, 24],
    [390, 16],
    [320, 24],
  ]) {
    await resize(page, width, font);
    await checkLabels(page.locator(".settings-group button, .setting-row > a"));
    if (width <= 760) await page.locator(".directory").click();
    await checkLabels(page.getByRole("navigation", { name: "内容管理" }).getByRole("button"));
    if (width <= 760) await page.locator(".directory").click();
  }
  await page.locator(".directory").click();
  await page.getByRole("button", { name: "留言管理" }).click();
  await expect(page.getByRole("dialog").getByText(entry.message)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.locator(".directory")).toHaveAttribute("aria-expanded", "false");
  await expect(style).toHaveValue("保留未保存的输入");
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
