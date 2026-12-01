// ナウページ・お化けページ用のデータを作る
// OpenStreetMap の地図データ（Geofabrik の九州データを福岡県周辺で切り出したもの）を
// osmium で GeoJSONSeq に変換したファイルを読み、地域ごとの JSON を data/ に保存する。
// 混雑しやすい検索サーバー（Overpass）は使わない。
// 使い方: node scripts/build-places.mjs places.geojsonseq
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const SRC = process.argv[2];
if (!SRC) throw new Error("usage: node scripts/build-places.mjs <file.geojsonseq>");

// ページ内の定義（AREAS・CATS）をそのまま読み込み、ページと設定を一致させる
function pick(file, name) {
  const src = fs.readFileSync(path.join(ROOT, file), "utf8");
  const m = src.match(new RegExp("var " + name + " = (\\[[\\s\\S]*?\\n\\]);"));
  if (!m) throw new Error(name + " not found in " + file);
  return new Function("return " + m[1])();
}

const KEEP = ["name", "name:ja-Hira", "name:ja-Kana", "branch", "amenity", "shop", "healthcare", "office", "tourism", "leisure",
  "religion", "cuisine", "opening_hours", "phone", "contact:phone", "mobile", "contact:mobile", "website", "contact:website"];
function slim(p) {
  const o = {};
  for (const k of Object.keys(p.tags)) if (KEEP.includes(k) || k.startsWith("addr:")) o[k] = p.tags[k];
  return { lat: +p.lat.toFixed(5), lon: +p.lon.toFixed(5), tags: o };
}
function save(rel, data) {
  const f = path.join(ROOT, rel);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, JSON.stringify(data));
}

// ナウページの条件（以前の検索サーバーへの問い合わせと同じ条件）
const ALLQ = [["shop", "."], ["amenity", "^(restaurant|cafe|bar|pub|fast_food|clinic|dentist|pharmacy|bank)$"], ["office", "."]];
const CATS = pick("nowpage.html", "CATS");
const clauses = new Map();
for (const q of [ALLQ, ...CATS.map((c) => c.q || [])]) for (const [k, re] of q) clauses.set(k + "\u0000" + re, [k, new RegExp(re)]);
const isNowpage = (t) => { for (const [k, re] of clauses.values()) if (t[k] !== undefined && re.test(t[k])) return true; return false; };
const isObake = (t) => t.amenity === "place_of_worship" && /^(shinto|buddhist)$/.test(t.religion || "");

const npAreas = pick("nowpage.html", "AREAS").flatMap((g) => g[1]);
const obAreas = pick("obake.html", "AREAS").flatMap((g) => g[1]);

// 図形の中心（座標の平均）
function center(g) {
  let sx = 0, sy = 0, n = 0;
  (function walk(c) {
    if (typeof c[0] === "number") { sx += c[0]; sy += c[1]; n++; return; }
    for (const x of c) walk(x);
  })(g.coordinates);
  return n ? { lon: sx / n, lat: sy / n } : null;
}
function dist(lat1, lon1, lat2, lon2) {
  const R = 6371000, r = Math.PI / 180;
  const a = Math.sin((lat2 - lat1) * r / 2) ** 2 + Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin((lon2 - lon1) * r / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

// 読み込み（同じ場所の同じ名前は1件にまとめる）
const np = [], ob = [], seen = new Set();
let total = 0;
const rl = readline.createInterface({ input: fs.createReadStream(SRC), crlfDelay: Infinity });
for await (let line of rl) {
  line = line.replace(/^\x1e/, "").trim();
  if (!line) continue;
  total++;
  const f = JSON.parse(line);
  const t = f.properties || {};
  if (!t.name || !f.geometry) continue;
  const a = isNowpage(t), b = isObake(t);
  if (!a && !b) continue;
  const c = center(f.geometry);
  if (!c) continue;
  const key = t.name + "|" + c.lat.toFixed(3) + "|" + c.lon.toFixed(3);
  if (seen.has(key)) continue;
  seen.add(key);
  const tags = {};
  for (const k of Object.keys(t)) if (!k.startsWith("@")) tags[k] = t[k];
  const p = { id: f.id || "", lat: c.lat, lon: c.lon, tags };
  if (a) np.push(p);
  if (b) ob.push(p);
}
console.log("features:", total, "nowpage候補:", np.length, "お化け候補:", ob.length);
if (np.length < 1000 || ob.length < 100) throw new Error("データが少なすぎるため保存を中止しました");

// 並び順を固定して、毎週の変更を小さくする
const byId = (x, y) => (x.tags.name + x.id).localeCompare(y.tags.name + y.id);
np.sort(byId); ob.sort(byId);

const t = Date.now();
for (const [name, lat, lon, r] of npAreas) {
  const els = np.filter((p) => dist(lat, lon, p.lat, p.lon) <= r).map(slim);
  save(`data/nowpage/${name}.json`, { t, elements: els });
  console.log("nowpage", name, els.length);
}
for (const [name, lat, lon, r] of obAreas) {
  const els = ob.filter((p) => dist(lat, lon, p.lat, p.lon) <= r).map(slim);
  save(`data/obake/${name}.json`, { t, elements: els });
  console.log("obake", name, els.length);
}
console.log("done");
