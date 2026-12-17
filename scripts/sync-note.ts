import { spawn } from "node:child_process";
import { mirror, MirrorConflict, type Graph } from "../src/studio/mirror";

// Operator fallback uses the local GitHub CLI session. No CLI credentials are copied to the site.
const graph: Graph = (query, variables) =>
  new Promise((resolve, reject) => {
    const child = spawn("gh", ["api", "graphql", "--input", "-"], { stdio: ["pipe", "pipe", "ignore"] });
    let output = "";
    child.stdout.on("data", (chunk) => (output += chunk));
    child.on("error", reject);
    child.on("close", (code) => {
      try {
        const response = JSON.parse(output);
        if (code || response.errors) reject(new Error());
        else resolve(response.data);
      } catch {
        reject(new Error());
      }
    });
    child.stdin.on("error", reject);
    child.stdin.end(JSON.stringify({ query, variables }));
  });
async function main() {
  if (!process.env.BLOB_READ_WRITE_TOKEN || process.env.NEXT_PUBLIC_SITE_URL !== "https://skelita.com")
    throw new Error();
  const actor = (await graph("query { viewer { login } }", {})) as { viewer: { login: string } };
  if (actor.viewer.login !== "skelitalynn") throw new Error();
  console.log("skelitalynn/note master", await mirror(graph));
}
main().catch((e) => {
  console.error(
    e instanceof MirrorConflict ? "请核对 blog 目录中的手动修改。" : "未完成同步，请检查环境和 GitHub 授权。",
  );
  process.exitCode = 1;
});
