// Builds the cabin — the site root document — into public/cabin/ (generated, gitignored).
// Output is a small index.html plus content-hashed scripts and stylesheets, all same-origin,
// so the page passes the production CSP (script-src 'self': no inline script is left).
// Everything it reads lives under frontend/cabin, so `npm run cabin` works on a fresh clone — except
// the Markdown renderer, which is bundled from the SPA's own source (src/utils/markdown.ts) through
// markdown-entry.ts, so an article reads the same inside the cabin as it did in the SPA.
import fs from "node:fs";
import { gzipSync } from "node:zlib";
import { Script } from "node:vm";
import { build } from "esbuild";
import crypto from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
const HERE = path.dirname(fileURLToPath(import.meta.url)), SRC = path.join(HERE, "src"), ASSETS = path.join(SRC, "assets");
const OUT_DIR = path.join(HERE, "..", "public", "cabin"), OUT = path.join(OUT_DIR, "index.html"), URL_BASE = "/cabin/";
const read = f => fs.readFileSync(path.join(SRC, f), "utf8").replace(/\r\n/g, "\n");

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

const DATA = fs.readFileSync(path.join(HERE, "data.json"), "utf8");
JSON.parse(DATA);
const logic = ["world.js", "almanac.js", "cabin-engine.js", "parallax.js", "effects.js", "pages.js"].map(read).join("\n");
new Script(logic);

// Every emitted part carries 8 hex of its sha256 in the name: cached for a year, and new
// content always gets a new URL. Scripts stay classic and load in document order, so the
// top-level consts they declare are shared through the global lexical scope.
const parts = {};
const part = (name, ext, body) => {
  const file = name + "." + crypto.createHash("sha256").update(body).digest("hex").slice(0, 8) + "." + ext;
  parts[file] = body;
  return URL_BASE + file;
};
// The Markdown renderer is a module of its own, fetched by pages.js when the first article is opened.
const mdText = (await build({ entryPoints: [path.join(HERE, "markdown-entry.ts")], bundle: true, minify: true, format: "esm", target: "es2020", write: false, legalComments: "none", charset: "utf8", logLevel: "silent" })).outputFiles[0].text;
const markdownUrl = part("markdown", "js", mdText);
const swap = (from, to) => { if (html.split(from).length !== 2) throw Error("placeholder count " + from); html = html.replace(from, () => to); };

let html = read("panel.html");
swap("<style>/*skin*/\n/*candidate*/</style>", '<link rel="stylesheet" href="' + part("skin", "css", read("skin.css") + "\n" + read("integrated.css") + "\n" + read("pages.css")) + '">');
const script = file => '<script src="' + file + '"></script>';
const scriptTag = (name, body) => script(part(name, "js", "const " + ({ art: "integratedArt", depth: "parallaxManifest", data: "data" })[name] + "=" + body + ";"));
swap('<script>window.CABIN={api:"/api/v1"};const data=__DATA__, integratedArt=__ART__, parallaxManifest=__PARALLAX__;</script>',
  scriptTag("art", JSON.stringify(integratedArt)) + scriptTag("depth", JSON.stringify(pzManifest)) + scriptTag("data", DATA.replaceAll("<", String.fromCharCode(92) + "u003c")));
swap("<script>/*logic*/</script>", script(part("app", "js", "window.CABIN=" + JSON.stringify({ api: "/api/v1", markdown: markdownUrl }) + ";\n" + logic)));

for (const token of ["__ART__", "__DATA__", "__PARALLAX__", "/*skin*/", "/*candidate*/", "/*logic*/"]) if (html.includes(token)) throw Error("unresolved placeholder " + token);
if (/<script(?![^>]*\ssrc=)/.test(html)) throw Error("inline script");
if (/(?:src|href)=["'](?:https?:)?\/\//.test(html)) throw Error("external dependency");

fs.mkdirSync(OUT_DIR, { recursive: true });
for (const f of fs.readdirSync(OUT_DIR)) if (f === "index.html" || /^[a-z]+\.[0-9a-f]{8}\.(js|css)$/.test(f)) fs.unlinkSync(path.join(OUT_DIR, f));
fs.writeFileSync(OUT, html);
for (const [f, body] of Object.entries(parts)) fs.writeFileSync(path.join(OUT_DIR, f), body);
const size = s => ({ bytes: Buffer.byteLength(s), gzip: gzipSync(s).length });
console.log(JSON.stringify({ out: path.relative(process.cwd(), OUT), sha256: crypto.createHash("sha256").update(html).digest("hex"), html: size(html), assets: Object.keys(integratedArt).length, parts: Object.fromEntries(Object.entries(parts).map(([f, body]) => [f, size(body)])) }));