// Builds the standalone cabin page at public/cabin/index.html (generated, gitignored).
// Everything it reads lives under frontend/cabin, so `npm run cabin` works on a fresh clone.
import fs from "node:fs";
import { gzipSync } from "node:zlib";
import { Script } from "node:vm";
import crypto from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
const HERE = path.dirname(fileURLToPath(import.meta.url)), SRC = path.join(HERE, "src"), ASSETS = path.join(SRC, "assets");
const OUT = path.join(HERE, "..", "public", "cabin", "index.html");
const read = f => fs.readFileSync(path.join(SRC, f), "utf8");

// Fixed paintings and mid-transition plates, keyed by file name without extension.
const files = ["coast.png","reading.png","seat.png","far.png","near.png","a.png","b.png","c.png","hall.png","hallbase.png","panorama.png","valley.webp","ginger.webp","valley0.webp","valley1.webp","valley3.webp"];
const integratedArt = {};
for (const f of files) {
  const ext = f.endsWith(".webp") ? "webp" : "png";
  integratedArt[f.split(".")[0]] = "data:image/" + ext + ";base64," + fs.readFileSync(path.join(ASSETS, f)).toString("base64");
}

// Depth plates: one background plus sprite planes per scene (see assets/depth/manifest.json).
const PZ = path.join(ASSETS, "depth"), pzManifest = JSON.parse(fs.readFileSync(path.join(PZ, "manifest.json"), "utf8"));
for (const [scene, spec] of Object.entries(pzManifest)) {
  for (const file of [spec.bg, ...(spec.sprites || []).map(s => s.file)]) {
    const ext = path.extname(file).slice(1), key = path.basename(file, path.extname(file));
    if (!["png", "webp"].includes(ext) || !fs.existsSync(path.join(PZ, file))) throw Error("parallax asset " + file);
    if (integratedArt[key]) throw Error("duplicate art key " + key);
    integratedArt[key] = "data:image/" + ext + ";base64," + fs.readFileSync(path.join(PZ, file)).toString("base64");
  }
  if (!spec.bg || !(spec.sprites || []).length) throw Error("empty parallax scene " + scene);
}

let html = read("panel.html");
const put = (token, value) => { if (html.split(token).length !== 2) throw Error("placeholder count " + token); html = html.replace(token, () => value); };
put("/*skin*/", read("skin.css"));
put("/*candidate*/", read("integrated.css"));
const DATA = fs.readFileSync(path.join(HERE, "data.json"), "utf8");
JSON.parse(DATA);
put("__ART__", JSON.stringify(integratedArt));
put("__PARALLAX__", JSON.stringify(pzManifest));
put("__DATA__", DATA.replaceAll("<", String.fromCharCode(92) + "u003c"));
const logic = ["world.js", "almanac.js", "cabin-engine.js", "parallax.js", "effects.js"].map(read).join(String.fromCharCode(10));
new Script(logic);
put("/*logic*/", logic);
for (const token of ["__ART__", "__DATA__", "__PARALLAX__", "/*skin*/", "/*candidate*/", "/*logic*/"]) if (html.includes(token)) throw Error("unresolved placeholder " + token);
if (/<script[^>]+src=|<link[^>]+href=["']https?:/.test(html)) throw Error("external dependency");
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, html);
const hash = crypto.createHash("sha256").update(html).digest("hex");
console.log(JSON.stringify({ out: path.relative(process.cwd(), OUT), bytes: Buffer.byteLength(html), gzip: gzipSync(html).length, sha256: hash, assets: Object.keys(integratedArt).length }));
