import { load } from "cheerio";
import { z } from "zod";
import { sourceUrl, StudioError } from "./model";

export function sourceKind(url: URL) {
  const host = url.hostname.toLowerCase();
  if (["chatgpt.com", "chat.openai.com"].includes(host)) return "ChatGPT";
  if (host === "claude.ai") return "Claude";
  return "Web";
}

const message = z.object({ role: z.enum(["user", "assistant"]), content: z.string() });
function dialogue(messages: unknown) {
  const rows = z.array(message).safeParse(messages);
  if (!rows.success || !rows.data.some(r => r.role === "user") ||
      !rows.data.some(r => r.role === "assistant") || rows.data.some(r => !r.content.trim())) return "";
  return rows.data.map(r => r.role + ": " + r.content.trim()).join("\n\n");
}

export function extract(html: string, address: string) {
  const kind = sourceKind(new URL(sourceUrl.parse(address)));
  const $ = load(html);
  let text = "";
  if (kind !== "Web") {
    for (const script of $('script[type="application/json"]').toArray()) {
      try {
        const data = JSON.parse($(script).text());
        text = dialogue(data?.conversation?.messages);
        if (text) break;
      } catch { /* Ignore non-conversation JSON. */ }
    }
  }
  $("script,style,noscript,svg,nav,footer,aside,form,button,iframe,[hidden],[aria-hidden=true]").remove();
  $("pre").each((_, node) => { $(node).text("\n\n```\n" + $(node).text() + "\n```\n"); });
  $("p,li,pre,h1,h2,h3,h4,br,blockquote,tr").after("\n");
  if (!text && kind !== "Web") {
    const rows = $("[data-message-author-role], [data-conversation-transcript] [data-message-role], [data-testid=user-message], .font-claude-response, [data-testid=assistant-message]")
      .toArray().map(node => {
        const el = $(node);
        const role = el.attr("data-message-author-role") || el.attr("data-message-role") ||
          (el.attr("data-testid") === "user-message" ? "user" : "assistant");
        return { role, content: el.text().trim() };
      });
    text = dialogue(rows);
  }
  if (kind === "Web") {
    const root = $("article").first().length ? $("article").first() : $("main").first().length ? $("main").first() : $("body");
    if (root.find("p,pre,li").length) text = root.text().replace(/\n{3,}/g, "\n\n").trim();
  }
  if (text.length < 40) throw new StudioError("没有读到完整正文，请确认链接公开可访问，或粘贴原文。");
  if (text.length > 100000) throw new StudioError("来源过长，请手动粘贴需要的部分。");
  return { kind, text };
}
