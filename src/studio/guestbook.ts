import { z } from "zod";
import { hash, privateFile } from "./files";
import { StudioError } from "./model";

export type Entry = {
  id: string;
  name: string;
  message: string;
  created: number;
  approved: boolean;
  reply?: string;
};
type Book = {
  entries: Entry[];
  salt: string;
  recent: { visitor: string; time: number }[];
};

const file = privateFile<Book>("guestbook", () => ({ entries: [], recent: [], salt: crypto.randomUUID() }));
// Render text nodes only. Allow line breaks in messages, never markup or control characters.
const plain = z
  .string()
  .trim()
  .max(500)
  .refine((s) => !/[<>\p{Cf}]/u.test(s.replaceAll("\u200d", "")) && !/\p{Cc}/u.test(s.replace(/\r?\n/g, "")));
const message = plain.refine((s) => s.length > 0);
const submission = z.strictObject({
  name: plain
    .max(24)
    .refine((s) => !/[\r\n]/.test(s))
    .optional(),
  message,
});
const command = z.discriminatedUnion("op", [
  z.object({ op: z.literal("list") }),
  z.object({ op: z.literal("approve"), id: z.uuid() }),
  z.object({ op: z.literal("reply"), id: z.uuid(), reply: message }),
  z.object({ op: z.literal("delete"), id: z.uuid() }),
]);

export class RateLimit extends Error {}

export async function submitEntry(input: unknown, address: string) {
  const { name, message } = submission.parse(input);
  await file.update((book) => {
    const time = Date.now();
    const visitor = hash(book.salt + ":" + address);
    const recent = book.recent.filter((r) => time - r.time < 3600000);
    const mine = recent.filter((r) => r.visitor === visitor);
    if (
      mine.length >= 5 ||
      mine.some((r) => time - r.time < 60000) ||
      book.entries.some((e) => time - e.created < 600000 && e.message === message) ||
      book.entries.filter((e) => !e.approved).length >= 100
    )
      throw new RateLimit();
    const entry = { id: crypto.randomUUID(), name: name || "", message, created: time, approved: false };
    return { ...book, recent: [...recent, { visitor, time }], entries: [entry, ...book.entries] };
  });
}

export async function publicEntries() {
  const { data } = await file.read();
  return data.entries
    .filter((e) => e.approved)
    .map(({ id, name, message, created, reply }) => ({ id, name, message, created, reply }));
}

export async function moderate(input: unknown) {
  const cmd = command.parse(input);
  if (cmd.op === "list") return (await file.read()).data.entries;
  const result = await file.update((book) => {
    const current = book.entries.find((e) => e.id === cmd.id);
    if (!current) throw new StudioError("该留言已删除，请重新打开留言簿。");
    if (cmd.op === "delete") return { ...book, entries: book.entries.filter((e) => e.id !== cmd.id) };
    const change = cmd.op === "approve" ? { approved: true } : { reply: cmd.reply };
    return { ...book, entries: book.entries.map((e) => (e.id === cmd.id ? { ...e, ...change } : e)) };
  });
  return result.entries;
}
