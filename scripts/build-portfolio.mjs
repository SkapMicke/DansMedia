import { createHash } from "node:crypto";
import { mkdir, readFile, readdir, rename, stat, unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = new URL("../assets/portfolio/", import.meta.url);
const previewRoot = new URL("../assets/portfolio-previews/v1/", import.meta.url);
const imagePattern = /\.(?:avif|gif|jpe?g|png|svg|webp)$/i;
const videoPattern = /\.(?:mp4|webm|ogv)$/i;
const order = new Intl.Collator("sv", { numeric: true });
const albums = new Map([
  ["Sannex", ["Sannex", "sannex", "DSC03506.JPG"]],
  ["Scotts", ["Scotts", "scotts", "scotts (4).png"]],
  ["LarsKristers", ["Larz-Kristerz", "larz-kristerz", "LarzKristerz (2).png"]],
  ["Framed", ["Framed", "framed", "Framed (11).png"]],
  ["LasseStefanz", ["Lasse Stefanz", "lasse-stefanz", "grupp.png"]],
  ["Donnez", ["Donnez", "donnez", "Donnezgrupp.jpg"]],
  ["Streaplers", ["Streaplers", "streaplers", "vm.jpg"]],
  ["NorthLake Shivers", ["Northlake Shivers", "northlake-shivers", "north.png"]],
  ["AlingsasCountryFest2026", ["Alingsås Country Fest 2026", "alingsascountryfest2026"]],
  ["Allstars", ["Allstars", "allstars", "allstarsgrupp.jpg"]],
  ["BlackJack", ["BlackJack", "blackjack", "BlackJackgrupp.png"]],
  ["Blender", ["Blender", "blender", "nygrupp.jpg"]],
  ["Casanovas", ["Casanovas", "casanovas", "casanovas.jpg"]],
  ["Engdahls", ["Engdahls", "engdahls", "engdahlstrum.jpg"]],
  ["Excess", ["Excess", "excess", "ExcessGrupp.jpg"]],
  ["Martinez", ["Martinez", "martinez", "grupp.jpg"]],
  ["MickeAhlgrens", ["Micke Ahlgrens", "mickeahlgrens", "MickeGrupp.png"]],
  ["MSB", ["The Mule Skinner Band", "msb", "msb.png"]],
  ["Perhåkans", ["Perhåkans", "perhakans", "ph.jpg"]],
  ["Sandins", ["Sandins", "sandins", "grupp.jpg"]],
  ["Sounders", ["Sounders Dansorkester", "sounders", "sounders.png"]],
  ["Streaks", ["Streaks", "streaks", "Streaks.png"]],
  ["Whalströms", ["Wahlströms", "whalstroms", "Wahlströms.png"]],
  ["ovrigt", ["Övriga bilder", "ovrigt"]],
]);
const sectionNames = { enkvällijuni: "En kväll i juni", Sägnernas: "Sägnernas hus" };
const mediaByAlbum = new Map();

async function scan(directory = "") {
  const entries = await readdir(join(fileURLToPath(root), directory), { withFileTypes: true });
  for (const entry of entries.sort((a, b) => order.compare(a.name, b.name))) {
    const path = directory ? directory + "/" + entry.name : entry.name;
    if (entry.isDirectory()) {
      await scan(path);
      continue;
    }

    const video = videoPattern.test(entry.name);
    if (!entry.isFile() || (!video && !imagePattern.test(entry.name))) continue;

    if (!video) {
      const source = join(fileURLToPath(root), path);
      if ((await stat(source)).size < 128) {
        const content = await readFile(source);
        const text = content[0] === 0xff && content[1] === 0xfe
          ? content.toString("utf16le").trim() : content.toString("utf8").trim();
        if (/^Placeholder (?:thumbnail|image file)$/i.test(text)) {
          console.warn(`Hoppar över platshållare som inte är en bild: ${path}`);
          continue;
        }
      }
    }

    const segments = directory.split("/");
    let key = segments[0] === "albums" ? segments.slice(0, 2).join("/") : segments[0];
    if (key === "albums/sounders") key = "Sounders";
    if (!key) key = "ovrigt";

    const group = mediaByAlbum.get(key) ?? [];
    const section = key === "Streaplers" ? segments[1] : "";
    group.push({
      src: path,
      ...(section && { section: sectionNames[section] ?? section }),
      ...(video && { video }),
    });
    mediaByAlbum.set(key, group);
  }
}

await scan();

const catalog = [];
const homepageBands = [];
const excludedHomepageIds = new Set(["alingsascountryfest2026", "livefoto", "promo", "ovrigt"]);
for (const key of new Set([...albums.keys(), ...mediaByAlbum.keys()])) {
  const media = mediaByAlbum.get(key) ?? [];
  const [title, id, cover] = albums.get(key) ?? [key.split("/").at(-1), "mapp-" + key];
  const images = media.filter(item => !item.video);
  const videos = media.filter(item => item.video).map(item => item.src);
  if (!images.length && !videos.length) continue;

  if (key === "Sannex") {
    // Bildserien från sista spelningen har kameranummer 02230–03733.
    const latestShowNumber = image => {
      const match = /^Sannex\/DSC(\d{5})\.JPG$/i.exec(image.src);
      const number = match ? Number(match[1]) : 0;
      return number >= 2230 && number <= 3733 ? number : 0;
    };
    images.sort((a, b) => latestShowNumber(b) - latestShowNumber(a));
  }

  const coverIndex = images.findIndex(item => item.src === key + "/" + cover);
  if (coverIndex > 0) images.unshift(...images.splice(coverIndex, 1));
  catalog.push({ id, title, images, ...(videos.length && { videos }) });

  if (!excludedHomepageIds.has(id) && images.length) {
    const sizes = await Promise.all(images.map(async image => ({
      src: image.src,
      size: (await stat(join(fileURLToPath(root), image.src))).size,
    })));
    const ordered = sizes.filter(image => image.size > 0).sort((a, b) => a.size - b.size);
    const usable = ordered.filter(image => image.size >= 50 * 1024);
    const previews = usable.length ? usable : ordered;
    if (previews.length) homepageBands.push({ id, title, images: previews.slice(0, 8).map(image => image.src) });
  }
}

await mkdir(previewRoot, { recursive: true });
const photos = catalog.flatMap(album => album.images);
let nextPhoto = 0;
async function createPreviews() {
  while (nextPhoto < photos.length) {
    const photo = photos[nextPhoto++];
    const source = join(fileURLToPath(root), photo.src);
    const sourceStat = await stat(source);
    const key = createHash("sha256")
      .update(`${photo.src}:${sourceStat.size}:${sourceStat.mtimeMs}`)
      .digest("hex").slice(0, 24);
    for (const [field, width] of [["preview", 480], ["display", 1600]]) {
      const name = `${key}-${width}.webp`;
      const destination = join(fileURLToPath(previewRoot), name);
      let exists = false;
      try {
        exists = (await stat(destination)).size > 0;
      } catch (error) {
        if (error.code !== "ENOENT") throw error;
      }
      if (!exists) {
        const temporary = `${destination}.${process.pid}.tmp`;
        try {
          await sharp(source).rotate().resize({
            width, height: width, fit: "inside", withoutEnlargement: true,
          }).webp({ quality: 78 }).toFile(temporary);
          await rename(temporary, destination);
        } catch (error) {
          try {
            await unlink(temporary);
          } catch (cleanupError) {
            if (cleanupError.code !== "ENOENT") throw cleanupError;
          }
          throw new Error(`Kunde inte skapa bildversion för ${photo.src}`, { cause: error });
        }
      }
      photo[field] = `assets/portfolio-previews/v1/${name}`;
    }
  }
}
await Promise.all([createPreviews(), createPreviews()]);

const output = "// Generated by npm run build.\nconst portfolioCatalog = [\n" +
  catalog.map(album => "  " + JSON.stringify(album)).join(",\n") + "\n];\n";
await writeFile(new URL("gallery-data.js", root), output);
const homepageOutput = "// Generated by npm run build.\nconst homepageBands = " +
  JSON.stringify(homepageBands, null, 2) + ";\n";
await writeFile(new URL("home-data.js", root), homepageOutput);
console.log(catalog.length + " albums, " + catalog.reduce((sum, album) => sum + album.images.length, 0) + " images");
