import { expect, test, type Page, type Route } from "@playwright/test";

const message = { id: "1", name: "Mia", message: "Published", created: 1761110001000 };

// Gate responses, rather than depending on how fast the local server happens to be.
async function openSite(page: Page) {
  const reads: Route[] = [];
  await page.route("**/api/guestbook", (route) => {
    if (route.request().method() === "GET") reads.push(route);
    else return route.fulfill({ status: 202, json: { ok: true } });
  });
  await page.goto("/about");
  const footer = page.locator("footer").getByRole("button", { name: "Guestbook" });
  const pet = page.getByRole("button", { name: "Desktop pet" });
  const dialog = page.getByRole("dialog");
  await expect(pet).toBeVisible();
  await footer.focus();
  expect(reads).toHaveLength(0);

  async function read(n: number) {
    await expect.poll(() => reads.length).toBe(n);
    return reads[n - 1];
  }
  async function close() {
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
  }
  return { footer, pet, dialog, read, close };
}

test("slow list leaves the form usable and both entry points share only public results", async ({ page }) => {
  const { footer, pet, dialog, read, close } = await openSite(page);
  await footer.click();
  const input = dialog.getByLabel("Message", { exact: true });
  await input.fill("Keep typing");
  const top = (await input.boundingBox())!.y;
  await (await read(1)).fulfill({ json: { entries: [message] } });
  await expect(dialog.getByText(message.message)).toBeVisible();
  await expect(input).toHaveValue("Keep typing");
  expect((await input.boundingBox())!.y).toBeCloseTo(top, 0);
  await close();

  await pet.click({ button: "right" });
  await page.locator('[data-state="interacting"]').getByText("Guestbook").click();
  const refresh = await read(2);
  await expect(dialog.getByText(message.message)).toBeVisible();
  await expect(input).toHaveValue("");
  await input.fill("Pending");
  await dialog.getByRole("button", { name: "Send" }).click();
  await expect(dialog.getByText("Sent for review.")).toBeVisible();
  await refresh.fulfill({ json: { entries: [] } });
  await expect(dialog.locator("article")).toHaveCount(0);
  await expect(dialog.getByText("Sent for review.")).toBeVisible();
  await expect(dialog.getByText("Pending")).toHaveCount(0);
  await close();

  await footer.click();
  await (await read(3)).fulfill({ status: 503, json: { error: "Unavailable" } });
  await dialog.getByRole("button", { name: "Retry" }).click();
  const anonymous = { ...message, id: "2", name: "", message: "No nickname" };
  await (await read(4)).fulfill({ json: { entries: [message, anonymous] } });
  await expect(dialog.locator("article header strong")).toHaveText([message.name, "匿名用户"]);
  await expect(dialog.getByText(message.message)).toBeVisible();
});

test("late reads cannot replace a newer result and the snapshot expires", async ({ page }) => {
  const { footer, dialog, read, close } = await openSite(page);
  const now = Date.now();
  await page.clock.setFixedTime(now);
  await footer.click();
  await expect(dialog).toBeVisible();
  const old = await read(1);
  await close();
  await footer.click();
  await (await read(2)).fulfill({ json: { entries: [message] } });
  await expect(dialog.getByText(message.message)).toBeVisible();
  await old.fulfill({ json: { entries: [] } });
  await close();
  await footer.click();
  await expect(dialog.getByText(message.message)).toBeVisible();
  await (await read(3)).fulfill({ json: { entries: [message] } });
  await close();
  await page.clock.setFixedTime(now + 61_000);
  await footer.click();
  await expect(dialog.getByRole("status", { name: "Loading messages" })).toBeVisible();
  await expect(dialog.locator("article")).toHaveCount(0);
  await (await read(4)).fulfill({ json: { entries: [] } });
});

test("Studio replies invalidate the public snapshot without sharing the moderation list", async ({
  page,
}) => {
  const { footer, dialog, read, close } = await openSite(page);
  await footer.click();
  await (await read(1)).fulfill({ json: { entries: [message] } });
  await expect(dialog.getByText(message.message)).toBeVisible();
  await close();

  await page.route("**/api/studio", (route) => {
    const { op, reply } = route.request().postDataJSON();
    const pending = { ...message, name: "", message: "Private", approved: false, reply };
    const library = { revision: 1, settings: {}, folders: [], drafts: [], published: [] };
    return route.fulfill({ json: op ? { entries: [pending] } : { library, sync: "disabled" } });
  });
  await page.getByRole("link", { name: "Write" }).click();
  const navigation = page.getByRole("navigation", { name: "内容管理" });
  await expect(navigation.getByRole("button")).toHaveText([/^草稿/, /^已发布/, "留言管理"]);
  await navigation.getByRole("button", { name: "留言管理" }).click();
  await expect(dialog.locator("article header strong")).toHaveText("匿名");
  await dialog.getByRole("button", { name: "回复" }).click();
  await dialog.getByLabel("回复内容").fill("Private reply");
  await dialog.getByRole("button", { name: "保存回复" }).click();
  await expect(dialog.locator("blockquote")).toContainText("Private reply");
  await close();

  await page.getByRole("link", { name: "About" }).click();
  await footer.click();
  await expect(dialog.getByRole("status", { name: "Loading messages" })).toBeVisible();
  await expect(dialog.locator("article")).toHaveCount(0);
  await (await read(2)).fulfill({ json: { entries: [] } });
  await expect(dialog.getByText("Private")).toHaveCount(0);
});
