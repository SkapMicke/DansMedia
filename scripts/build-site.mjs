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

import { readFile,writeFile } from "node:fs/promises";
import sharp from "sharp";
await cp(new URL("admin.webmanifest",root),new URL("admin.webmanifest",output));
for (const size of [192,512]) {
  await sharp("assets/logo.png").resize(size,size,{fit:"contain",background:"#18120d"}).png().toFile("public/icon-"+size+".png");
}
const url = process.env.SUPABASE_URL?.replace(/\/$/,"");
const key = process.env.SUPABASE_PUBLISHABLE_KEY;
if (url || key) {
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url) || !/^sb_publishable_[\w-]+$/.test(key))
    throw Error("Kontrollera Supabase-adress och publik nyckel.");
  for (const name of ["admin.html","portfolio.html"]) {
    const file = new URL(name,output);
    await writeFile(file,(await readFile(file,"utf8"))
      .replace('name="gallery-url" content=""','name="gallery-url" content="'+url+'"')
      .replace('name="gallery-key" content=""','name="gallery-key" content="'+key+'"'));
  }
}