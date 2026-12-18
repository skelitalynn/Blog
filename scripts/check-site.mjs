import assert from "node:assert/strict";

const host = new URL(process.argv[2] || "http://localhost:3000").origin;
const origin = new URL(process.argv[3] || host).origin;

async function read(path) {
  const response = await fetch(host + path, { signal: AbortSignal.timeout(15000) });
  assert.equal(response.status, 200, path);
  return response.text();
}

const [feed, sitemap, robots] = await Promise.all(
  ["/rss.xml", "/sitemap.xml", "/robots.txt"].map(read),
);
assert.ok(robots.includes(`Sitemap: ${origin}/sitemap.xml`));
assert.ok(feed.includes(`<link>${origin}</link>`));
const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
for (const path of ["/about", "/projects", "/blog"]) {
  assert.ok(urls.includes(origin + path), path);
}
const articles = urls.filter((url) => url.startsWith(origin + "/blog/"));
if (host === "https://skelita.com") assert.ok(articles.length > 0);
for (const slug of ["building-a-writing-first-blog", "from-backend-to-frontend", "minimal-ui-notes"]) {
  const path = "/blog/" + slug;
  assert.ok(!articles.includes(origin + path) && !feed.includes(origin + path));
  const response = await fetch(host + path, { redirect: "manual" });
  assert.equal(response.status, 308, path);
  assert.equal(new URL(response.headers.get("location"), host).href, host + "/blog");
}
for (const url of articles) {
  assert.ok(feed.includes(`<link>${url}</link>`), url);
}

if (host === "https://skelita.com") {
  const article = new URL(articles[0]);
  article.search = "?source=domain-check";
  const www = new URL(article);
  www.hostname = "www.skelita.com";
  const response = await fetch(www, { redirect: "manual", signal: AbortSignal.timeout(15000) });
  assert.equal(response.status, 308, "www should permanently redirect to the apex");
  assert.equal(response.headers.get("location"), article.href, "Preserve path and query");
  console.log("Verified www HTTPS redirect and article URL");
}

for (const url of urls) {
  const { origin: actual, pathname } = new URL(url);
  assert.equal(actual, origin);
  const html = await read(pathname);
  assert.ok(html.includes(`rel="canonical" href="${url}"`), url);
  assert.ok(html.includes(`property="og:url" content="${url}"`), url);
  assert.ok(html.includes(`href="${origin}/rss.xml"`), url);
}
console.log(`Verified ${urls.length} pages, RSS, sitemap and robots for ${origin}`);
