// ナウページ・おばけバスターの地域別ページを作る（data/nowpage, data/obake から）
// 使い方: node scripts/build-nowpages.mjs
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
function pickArr(file, name) {
  const m = read(file).match(new RegExp("var " + name + " = (\\[[\\s\\S]*?\\n\\]);"));
  if (!m) throw new Error(name + " not found in " + file);
  return new Function("return " + m[1])();
}
function pickObj(file, name) {
  const m = read(file).match(new RegExp("var " + name + " = (\\{[\\s\\S]*?\\});"));
  return m ? new Function("return " + m[1])() : {};
}
const AREAS = pickArr("nowpage.html", "AREAS");
const CATS = pickArr("nowpage.html", "CATS").filter((c) => c.q && c.id !== "daikou");
const KIND = pickObj("nowpage.html", "KIND");

// 地域名 → ローマ字（運転代行の電話帳と同じ）
const SL = {
  東区: "fukuoka-higashi", 博多区: "fukuoka-hakata", 中央区: "fukuoka-chuo", 南区: "fukuoka-minami", 城南区: "fukuoka-jonan", 早良区: "fukuoka-sawara", 西区: "fukuoka-nishi",
  門司区: "kitakyushu-moji", 若松区: "kitakyushu-wakamatsu", 戸畑区: "kitakyushu-tobata", 小倉北区: "kitakyushu-kokurakita", 小倉南区: "kitakyushu-kokuraminami", 八幡東区: "kitakyushu-yahatahigashi", 八幡西区: "kitakyushu-yahatanishi",
  那珂川市: "nakagawa", 春日市: "kasuga", 大野城市: "onojo", 太宰府市: "dazaifu", 筑紫野市: "chikushino", 糸島市: "itoshima", 古賀市: "koga", 福津市: "fukutsu", 宗像市: "munakata",
  久留米市: "kurume", 大牟田市: "omuta", 飯塚市: "iizuka", 大川市: "okawa", 八女市: "yame", 柳川市: "yanagawa", 朝倉市: "asakura", 中間市: "nakama", みやま市: "miyama", 豊前市: "buzen",
  直方市: "nogata", 田川市: "tagawa", 小郡市: "ogori", 筑後市: "chikugo", 嘉麻市: "kama", 行橋市: "yukuhashi", うきは市: "ukiha", 宮若市: "miyawaka",
  鞍手町: "kurate", 小竹町: "kotake", 宇美町: "umi", 志免町: "shime", 篠栗町: "sasaguri", 須恵町: "sue", 粕屋町: "kasuya", 新宮町: "shingu", 久山町: "hisayama",
  遠賀町: "onga", 岡垣町: "okagaki", 水巻町: "mizumaki", 芦屋町: "ashiya", 糸田町: "itoda", 福智町: "fukuchi", 大任町: "oto", 香春町: "kawara", 添田町: "soeda", 川崎町: "kawasaki",
  赤村: "akamura", 筑前町: "chikuzen", 東峰村: "toho", 桂川町: "keisen", 大刀洗町: "tachiarai", 広川町: "hirokawa", 大木町: "oki", 苅田町: "kanda", みやこ町: "miyako",
  築上町: "chikujo", 上毛町: "koge", 吉富町: "yoshitomi",
};
const LIST = [];
let ex = 0;
for (const [grp, as] of AREAS) for (const a of as) {
  const name = a[0];
  const full = grp === "福岡市" || grp === "北九州市" ? grp + name : name;
  LIST.push({ name, full, grp, slug: SL[name] || "x" + (++ex) });
}
const DSLUG = new Set(JSON.parse(read("data/daikou/fukuoka.json")).rows.map((r) => r.slug));

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const ld = (o) => `<script type="application/ld+json">\n${JSON.stringify(o)}\n</script>\n`;
const crumbs = (items) => ({ "@context": "https://schema.org", "@type": "BreadcrumbList",
  itemListElement: items.map(([n, u], i) => ({ "@type": "ListItem", position: i + 1, name: n, item: "https://daikounaw.com/" + u })) });
const BASE = read("nowpage.html").match(/<style>([\s\S]*?)<\/style>/)[1];
const CSS = BASE + `
.crumb{font-size:12px;color:var(--tx2);padding:12px 16px 0;font-weight:700}.crumb a{color:var(--tx2)}
.cover h1.sm{font-size:27px;line-height:1.25}
.sec{padding:4px 16px}.sec h2{font-size:16px;font-weight:900;margin:22px 0 8px;padding-left:10px;border-left:3px solid var(--yel)}
.sec p{font-size:13px;line-height:1.8;margin-bottom:8px}.sec a{color:var(--yel)}
.chips{display:flex;flex-wrap:wrap;gap:8px;margin:6px 0 12px}
.chips a{font-size:13px;font-weight:800;text-decoration:none;color:var(--tx);background:var(--panel);border:1px solid var(--line);border-radius:999px;padding:8px 13px}
.chips a b{color:var(--yel);margin-left:4px}.chips a.on{background:var(--yel);color:var(--ink);border-color:var(--yel)}
.e{border-bottom:1px solid var(--line);padding:11px 16px}
.e .n{font-size:15px;font-weight:800}.e .k{font-size:11.5px;color:var(--tx2);font-weight:700;margin-top:2px}
.e .a{display:flex;gap:8px;margin-top:7px}
.e .a a{font-size:12.5px;font-weight:800;text-decoration:none;border:1px solid var(--line);border-radius:8px;padding:6px 10px}
.e .a a.t{background:var(--yel);color:var(--ink);border-color:var(--yel)}
.more2{display:block;margin:10px 16px;text-align:center;text-decoration:none;font-weight:800;font-size:13px;border:1px solid var(--line);border-radius:10px;padding:11px;color:var(--yel)}
.ban{display:block;margin:12px 14px 0;text-decoration:none;background:var(--panel);border:2px solid var(--yel);border-radius:14px;padding:13px 15px;color:var(--tx)}
.ban b{color:var(--yel)}
.note{font-size:11.5px;color:var(--tx3);line-height:1.8;padding:8px 16px}`;

function write(file, { title, desc, lds, body, back, brand, robots }) {
  const url = "https://daikounaw.com/" + file;
  fs.writeFileSync(path.join(ROOT, file), `<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta name="theme-color" content="#0a0a0e">
<meta property="og:site_name" content="代行NOW">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}">
${robots ? `<meta name="robots" content="${robots}">\n` : ""}<link rel="canonical" href="${url}">
${lds.map(ld).join("")}<style>${CSS}</style>
<script src="/calltrack.js" defer></script>
</head>
<body>
<div class="wrap">
<div class="top"><a class="back" href="${back[0]}">${back[1]}</a><div class="brand">${brand}</div></div>
${body}
</div>
</body>
</html>
`);
}

const phoneOf = (t) => t.phone || t["contact:phone"] || t.mobile || t["contact:mobile"] || "";
const addrOf = (t) => [t["addr:province"], t["addr:city"], t["addr:quarter"], t["addr:neighbourhood"], t["addr:block_number"], t["addr:housenumber"]].filter(Boolean).join("") || t["addr:full"] || "";
const kindOf = (t) => KIND[t.amenity] || KIND[t.shop] || KIND[t.healthcare] || KIND[t.office] || KIND[t.tourism] || KIND[t.leisure] || "";
const map = (e) => `https://www.google.com/maps/search/?api=1&query=${e.lat},${e.lon}`;
const ent = (e) => {
  const t = e.tags, ph = phoneOf(t).split(";")[0].trim(), ad = addrOf(t), w = t.website || t["contact:website"];
  return `<div class="e"><div class="n">${esc(t.name)}${t.branch ? " " + esc(t.branch) : ""}</div>
<div class="k">${esc([kindOf(t), ad, ph].filter(Boolean).join("｜"))}</div>
<div class="a">${ph ? `<a class="t" href="tel:${esc(ph.replace(/[^\d+]/g, ""))}">電話</a>` : ""}<a href="${map(e)}" target="_blank" rel="noopener">地図</a>${w ? `<a href="${esc(w)}" target="_blank" rel="nofollow noopener">サイト</a>` : ""}</div></div>`;
};
const catOf = (t) => {
  for (const c of CATS) if (c.q.some(([k, re]) => t[k] && new RegExp(re).test(t[k]))) return c.id;
  return null;
};
const score = (e) => (phoneOf(e.tags) ? 2 : 0) + (addrOf(e.tags) ? 1 : 0);
const FOOT = `<div class="note">掲載データ：© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener" style="color:var(--tx3)">OpenStreetMap</a> contributors（ODbL）。地域の中心から一定の範囲にあるお店・会社を載せているため、となりの市区町村のものが含まれることがあります。掲載内容は最新でない場合があります。<br>掲載・修正・取りやめは無料：<a href="https://line.me/R/ti/p/@521tfdpi" style="color:var(--tx3)">LINEで依頼</a>｜運営：合同会社中尊社（代行NOW）</div>`;
const NB = { back: ["nowpage.html", "← ナウページ"], brand: "ナウ<span>ページ</span>" };
const areaChips = (cur, pre) => AREAS.map(([g, as]) => `<h3 style="font-size:13px;color:var(--tx2);margin:12px 0 4px">${g === "市" ? "そのほかの市" : g === "町村" ? "町村" : g}</h3><div class="chips">` +
  as.map((a) => { const x = LIST.find((l) => l.name === a[0]); return `<a href="${pre}${x.slug}.html"${x.slug === cur ? ' class="on"' : ""}>${esc(a[0])}</a>`; }).join("") + "</div>").join("");

const out = [];
const noSitemap = new Set(); // 中身が空のページ：検索に出さず、サイトマップにも入れない（ソフト404対策）
const MIN = 8;
const BIG = {};
for (const a of LIST) {
  const f = path.join(ROOT, "data/nowpage", a.name + ".json");
  if (!fs.existsSync(f)) continue;
  const cnt = {};
  for (const e of JSON.parse(fs.readFileSync(f, "utf8")).elements) if (e.tags && e.tags.name) { const c = catOf(e.tags); if (c) cnt[c] = (cnt[c] || 0) + 1; }
  BIG[a.slug] = new Set(Object.keys(cnt).filter((c) => cnt[c] >= MIN));
}
for (const a of LIST) {
  const f = path.join(ROOT, "data/nowpage", a.name + ".json");
  if (!fs.existsSync(f)) continue;
  const els = JSON.parse(fs.readFileSync(f, "utf8")).elements.filter((e) => e.tags && e.tags.name);
  const by = {};
  for (const e of els) { const c = catOf(e.tags); if (c) (by[c] ||= []).push(e); }
  for (const c in by) by[c].sort((x, y) => score(y) - score(x) || x.tags.name.localeCompare(y.tags.name, "ja"));
  const cats = CATS.filter((c) => by[c.id] && by[c.id].length);
  const big = cats.filter((c) => by[c.id].length >= MIN);
  const file = `nowpage-${a.slug}.html`;
  const daikouBan = DSLUG.has(a.slug) ? `<a class="ban" href="denwacho-${a.slug}.html"><b>📒 ${esc(a.full)}の運転代行の電話帳 ›</b><br><small style="color:var(--tx2);font-weight:700">公安委員会認定の業者を一覧で</small></a>` : `<a class="ban" href="denwacho.html"><b>📒 運転代行の電話帳 福岡県版 ›</b></a>`;
  write(file, { ...NB,
    title: `${a.full}のお店・会社の電話帳｜飲食店・病院・美容室ほか${els.length}件｜ナウページ`,
    desc: `${a.full}周辺のお店・会社の電話帳。${cats.slice(0, 6).map((c) => c.name).join("・")}など${els.length}件を業種別に掲載。電話・地図・サイトへすぐ飛べます。`,
    lds: [crumbs([["ナウページ", "nowpage.html"], [a.full, file]])],
    body: `<div class="crumb"><a href="nowpage.html">ナウページ</a> ＞ ${esc(a.full)}</div>
<div class="cover"><div class="ed">ナウページ　福岡県版</div><h1 class="sm">${esc(a.full)}の<br>お店・会社</h1><p>${esc(a.full)}周辺の ${els.length}件 を業種別に掲載。</p></div>
${daikouBan}
<div class="sec"><h2>業種から探す</h2><div class="chips">${cats.map((c) => big.includes(c) ? `<a href="nowpage-${a.slug}-${c.id}.html">${c.name}<b>${by[c.id].length}</b></a>` : `<a href="#${c.id}">${c.name}<b>${by[c.id].length}</b></a>`).join("")}</div></div>
${cats.map((c) => `<div class="sec" id="${c.id}"><h2>${c.name}</h2></div>${by[c.id].slice(0, 8).map(ent).join("")}${big.includes(c) ? `<a class="more2" href="nowpage-${a.slug}-${c.id}.html">${esc(a.name)}の${c.name}をもっと見る（${by[c.id].length}件）</a>` : ""}`).join("\n")}
<div class="sec"><h2>ほかの地域</h2>${areaChips(a.slug, "nowpage-")}<p><a href="nowpage.html">ナウページで検索する ›</a>　<a href="obake-${a.slug}.html">${esc(a.name)}の神社・お寺 ›</a></p></div>
${FOOT}` });
  out.push(file);
  for (const c of big) {
    const cf = `nowpage-${a.slug}-${c.id}.html`, list = by[c.id];
    write(cf, { ...NB,
      title: `${a.full}の${c.name} ${list.length}件｜電話番号・地図｜ナウページ`,
      desc: `${a.full}周辺の${c.name}の電話帳。${list.slice(0, 5).map((e) => e.tags.name).join("、")}など${list.length}件。電話・地図・サイトへすぐ飛べます。`,
      lds: [crumbs([["ナウページ", "nowpage.html"], [a.full, file], [c.name, cf]]),
        { "@context": "https://schema.org", "@type": "ItemList", name: `${a.full}の${c.name}`, numberOfItems: list.length,
          itemListElement: list.slice(0, 100).map((e, i) => ({ "@type": "ListItem", position: i + 1, name: e.tags.name })) }],
      body: `<div class="crumb"><a href="nowpage.html">ナウページ</a> ＞ <a href="${file}">${esc(a.full)}</a> ＞ ${c.name}</div>
<div class="cover"><div class="ed">ナウページ　${esc(a.full)}</div><h1 class="sm">${esc(a.full)}の<br>${c.name}</h1><p>${esc(a.full)}周辺の${c.name} ${list.length}件。</p></div>
${list.slice(0, 300).map(ent).join("")}
<div class="sec"><h2>${esc(a.name)}のほかの業種</h2><div class="chips">${big.filter((x) => x !== c).map((x) => `<a href="nowpage-${a.slug}-${x.id}.html">${x.name}<b>${by[x.id].length}</b></a>`).join("")}</div>
<h2>ほかの地域の${c.name}</h2><div class="chips">${LIST.filter((l) => l !== a && BIG[l.slug] && BIG[l.slug].has(c.id)).slice(0, 30).map((l) => `<a href="nowpage-${l.slug}-${c.id}.html">${esc(l.name)}</a>`).join("")}</div>
<p><a href="${file}">${esc(a.full)}のお店・会社一覧に戻る ›</a></p></div>
${FOOT}` });
    out.push(cf);
  }
}

// ---------- おばけバスター（神社・お寺） ----------
const OB = { back: ["obake.html", "← おばけバスター"], brand: '<span style="color:#8cffc6">おばけ</span>バスター' };
const REL = { shinto: "神社", buddhist: "お寺", christian: "教会" };
for (const a of LIST) {
  const f = path.join(ROOT, "data/obake", a.name + ".json");
  if (!fs.existsSync(f)) continue;
  const els = JSON.parse(fs.readFileSync(f, "utf8")).elements.filter((e) => e.tags && e.tags.name);
  const sh = els.filter((e) => e.tags.religion === "shinto"), bu = els.filter((e) => e.tags.religion === "buddhist"), ot = els.filter((e) => !["shinto", "buddhist"].includes(e.tags.religion));
  const file = `obake-${a.slug}.html`;
  const sec = (t, l) => l.length ? `<div class="sec"><h2>${t}（${l.length}）</h2></div>` + l.map((e) => `<div class="e"><div class="n">${esc(e.tags.name)}</div><div class="k">${esc(REL[e.tags.religion] || "")}</div><div class="a"><a href="${map(e)}" target="_blank" rel="noopener">地図</a><a href="https://www.google.com/search?q=${encodeURIComponent(e.tags.name + " " + a.name + " お祓い")}" target="_blank" rel="noopener">お祓いを調べる</a></div></div>`).join("") : "";
  const empty = els.length === 0;
  if (empty) noSitemap.add(file);
  write(file, { ...OB,
    robots: empty ? "noindex,follow" : "",
    title: empty ? `${a.full}の神社・お寺｜お祓い・厄除けの相談先｜おばけバスター` : `${a.full}の神社・お寺｜お祓い・厄除けの相談先${els.length}件｜おばけバスター`,
    desc: empty ? `${a.full}の神社・お寺は、まだ掲載がありません。となりの地域からお祓い・厄除けの相談先を探せます。` : `${a.full}周辺の神社${sh.length}件・お寺${bu.length}件。お祓い・厄除け・ご祈祷の相談先を地図つきで探せます。`,
    lds: [crumbs([["おばけバスター", "obake.html"], [a.full, file]])],
    body: `<div class="crumb"><a href="obake.html">おばけバスター</a> ＞ ${esc(a.full)}</div>
<div class="cover" style="background:#8cffc6"><div class="ed">おばけバスター　福岡県版</div><h1 class="sm">${esc(a.full)}の<br>神社・お寺</h1><p>お祓い・厄除けの相談先を探せます。受付の有無や日時は各寺社へご確認ください。</p></div>
${empty ? `<div class="sec"><p>${esc(a.full)}の神社・お寺は、まだ地図データに載っていません。下のほかの地域から探してください。</p></div>` : ""}${sec("神社", sh)}${sec("お寺", bu)}${sec("そのほか", ot)}
<div class="sec"><h2>ほかの地域</h2>${areaChips(a.slug, "obake-")}<p><a href="obake.html">おばけバスターのトップへ ›</a>　<a href="nowpage-${a.slug}.html">${esc(a.name)}のお店・会社 ›</a></p></div>
${FOOT}` });
  out.push(file);
}

// 古いページを消す
const keep = new Set(out);
for (const f of fs.readdirSync(ROOT)) if (/^(nowpage-|obake-).+\.html$/.test(f) && !keep.has(f)) fs.unlinkSync(path.join(ROOT, f));

// サイトマップ
const smPath = path.join(ROOT, "sitemap.xml");
let sm = read("sitemap.xml").replace(/\s*<!-- nowpages -->[\s\S]*?<!-- \/nowpages -->/, "");
sm = sm.replace(/\s*<\/urlset>\s*$/, "\n  <!-- nowpages -->\n" + out.filter((f) => !noSitemap.has(f)).map((f) => `  <url>\n    <loc>https://daikounaw.com/${f}</loc>\n    <changefreq>weekly</changefreq>\n    <priority>0.5</priority>\n  </url>`).join("\n") + "\n  <!-- /nowpages -->\n</urlset>\n");
fs.writeFileSync(smPath, sm);
console.log(out.length + " pages（検索に出さない空のページ " + noSitemap.size + "）" + (ex ? ` / ローマ字未設定 ${ex}` : ""));
