// Spinach Vest Dinghy — validator for the four Boost-X quote addresses.
// Reads POSTS.json, enforces one public account (never @makefunai),
// at most four distinct status URLs, then writes a small summary.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const botDir = process.env.MAKEFUN_BOT_DIR ?? ".";
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? ".";

type PostList = { posts?: unknown };

function fail(message: string): never {
  console.error(`invalid POSTS.json: ${message}`);
  process.exit(1);
}

const raw = readFileSync(join(botDir, "POSTS.json"), "utf8");
let parsed: PostList;
try {
  parsed = JSON.parse(raw) as PostList;
} catch {
  fail("not valid JSON");
}
if (!Array.isArray(parsed.posts)) fail("posts must be an array");
const posts = parsed.posts as unknown[];
if (posts.length < 1 || posts.length > 4) fail("expected between 1 and 4 posts");

const pattern = /^https:\/\/x\.com\/([A-Za-z0-9_]{1,15})\/status\/(\d+)$/;
const handles = new Set<string>();
const ids = new Set<string>();
for (const entry of posts) {
  if (typeof entry !== "string") fail("every post must be a string URL");
  const match = pattern.exec(entry.trim());
  if (!match) fail(`not an X status URL: ${entry}`);
  const handle = match[1].toLowerCase();
  if (handle === "makefunai") fail("posts must not come from @makefunai");
  handles.add(handle);
  if (ids.has(match[2])) fail(`duplicate status id ${match[2]}`);
  ids.add(match[2]);
}
if (handles.size !== 1) fail("all posts must share one account");

// Keep the summary deterministic: sort ids numerically (BigInt, since
// X status ids exceed Number.MAX_SAFE_INTEGER) so re-runs diff cleanly.
const sortedIds = [...ids].sort((a, b) =>
  BigInt(a) < BigInt(b) ? -1 : BigInt(a) > BigInt(b) ? 1 : 0,
);
const summary = {
  account: [...handles][0],
  count: posts.length,
  status_ids: sortedIds,
};
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, "posts-summary.json"), JSON.stringify(summary, null, 2) + "\n");
console.log(`ok: ${summary.count} post(s) from @${summary.account}`);
