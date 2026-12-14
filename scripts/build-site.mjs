import { cp, mkdir, readdir } from "node:fs/promises";

const root = new URL("../", import.meta.url);
const output = new URL("../public/", import.meta.url);
const entries = await readdir(root, { withFileTypes: true });

await mkdir(output, { recursive: true });
for (const entry of entries) {
  if (entry.isFile() && (/\.(?:html|css|js)$/.test(entry.name) || ["robots.txt", "sitemap.xml"].includes(entry.name))) {
    await cp(new URL(entry.name, root), new URL(entry.name, output));
  }
}
await cp(new URL("assets/", root), new URL("assets/", output), { recursive: true });
console.log("Webbplatsen är klar i public/.");
