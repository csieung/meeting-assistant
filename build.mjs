// Only the browser app belongs in the public deployment.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

const root = fileURLToPath(new URL(".", import.meta.url));
const output = join(process.cwd(), "dist");
const files = ["index.html", "style.css", "browser.js", "meeting.js", "recorder.js", "review.js"];
const page = readFileSync(join(root, "public", "index.html"), "utf8");
if (!page.includes('id="rec-start"') || !page.includes('id="analyze"')) {
  throw new Error("Invalid meeting assistant entry page");
}
mkdirSync(output, { recursive: true });
for (const name of files) {
  if (name !== "index.html" && !page.includes(`"./${name}"`)) {
    throw new Error(`Missing HTML reference to ${name}`);
  }
  const bytes = readFileSync(join(root, "public", name));
  if (!bytes.length) throw new Error(`Empty web asset: ${name}`);
  writeFileSync(join(output, name), bytes);
  console.log(`dist/${name} (${bytes.length} bytes)`);
}
