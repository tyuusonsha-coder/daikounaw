// ナウページ・お化けページ用のデータを OpenStreetMap（Overpass）から取得して保存する
// GitHub Actions から週1回実行される。手元では `node scripts/build-places.mjs` で実行可。
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const EP = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ページ内の定義（AREAS・CATS）をそのまま読み込み、ページと設定を一致させる
function pick(file, name) {
  const src = fs.readFileSync(path.join(ROOT, file), "utf8");
  const m = src.match(new RegExp("var " + name + " = (\\[[\\s\\S]*?\\n\\]);"));
  if (!m) throw new Error(name + " not found in " + file);
  return new Function("return " + m[1])();
}

async function overpass(q) {
  for (let round = 0; round < 2; round++) {
    for (const url of EP) {
      try {
        const r = await fetch(url, {
          method: "POST",
          body: "data=" + encodeURIComponent(q),
          headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": "daikounaw.com places builder" },
          signal: AbortSignal.timeout(60000),
        });
        if (!r.ok) throw new Error("HTTP " + r.status);
        const d = await r.json();
        if (!d || !Array.isArray(d.elements)) throw new Error("bad json");
        return d.elements;
      } catch (e) {
        console.log("  retry", url, e.message);
        await sleep(5000);
      }
    }
    await sleep(15000);
  }
  throw new Error("all endpoints failed");
}

const KEEP = ["name", "name:ja-Hira", "name:ja-Kana", "branch", "amenity", "shop", "healthcare", "office", "tourism", "leisure",
  "religion", "cuisine", "opening_hours", "phone", "contact:phone", "mobile", "contact:mobile", "website", "contact:website"];
function slim(e) {
  const t = e.tags || {}, o = {};
  for (const k of Object.keys(t)) if (KEEP.includes(k) || k.startsWith("addr:")) o[k] = t[k];
  const lat = e.lat ?? e.center?.lat, lon = e.lon ?? e.center?.lon;
  return { lat: lat && +lat.toFixed(5), lon: lon && +lon.toFixed(5), tags: o };
}
// 6日以内に取得済みの地域は飛ばす（途中で止まっても次回は続きから）
function fresh(rel) {
  try { return Date.now() - JSON.parse(fs.readFileSync(path.join(ROOT, rel), "utf8")).t < 6 * 864e5; } catch { return false; }
}
function save(rel, data) {
  const f = path.join(ROOT, rel);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, JSON.stringify(data));
}

// ナウページ：全カテゴリーをまとめた1回の問い合わせで地域ごとに取得
const ALLQ = [["shop", "."], ["amenity", "^(restaurant|cafe|bar|pub|fast_food|clinic|dentist|pharmacy|bank)$"], ["office", "."]];
const CATS = pick("nowpage.html", "CATS");
const clauses = new Map();
for (const q of [ALLQ, ...CATS.map((c) => c.q || [])]) for (const [k, re] of q) clauses.set(k + "\u0000" + re, [k, re]);
const npAreas = pick("nowpage.html", "AREAS").flatMap((g) => g[1]);
const obAreas = pick("obake.html", "AREAS").flatMap((g) => g[1]);

let fail = 0;
// 小さくて速いお化けを先に取得
for (const [name, lat, lon, r] of obAreas) {
  if (fresh(`data/obake/${name}.json`)) continue;
  const q = `[out:json][timeout:55];nwr(around:${r},${lat},${lon})["amenity"="place_of_worship"]["religion"~"^(shinto|buddhist)$"]["name"];out center tags;`;
  try {
    const els = await overpass(q);
    save(`data/obake/${name}.json`, { t: Date.now(), elements: els.map(slim) });
    console.log("obake", name, els.length);
  } catch (e) { fail++; console.log("FAILED obake", name, e.message); }
  await sleep(3000);
}
for (const [name, lat, lon, r] of npAreas) {
  if (fresh(`data/nowpage/${name}.json`)) continue;
  const at = `(around:${r},${lat},${lon})`;
  const body = [...clauses.values()].map(([k, re]) => (re === "." ? `nwr${at}["${k}"]["name"];` : `nwr${at}["${k}"~"${re}"]["name"];`)).join("");
  const q = `[out:json][timeout:55];(${body});out center tags;`;
  try {
    const els = await overpass(q);
    save(`data/nowpage/${name}.json`, { t: Date.now(), elements: els.map(slim) });
    console.log("nowpage", name, els.length);
  } catch (e) { fail++; console.log("FAILED nowpage", name, e.message); }
  await sleep(3000);
}
console.log("done, failed:", fail);
// 一部の地域が失敗しても、前回のデータが残るので処理は止めない
