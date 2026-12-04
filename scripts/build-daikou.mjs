// 運転代行の電話帳（ナウページ）福岡県版を作る
// 福岡県警察が公開している「福岡県公安委員会認定 自動車運転代行業者一覧」（PDFをpdftotextで文字にしたもの）を読み、
// data/daikou/fukuoka.json と、地域別ページ denwacho*.html を作る。sitemap.xml も更新する。
// 使い方: node scripts/build-daikou.mjs
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const RAW = path.join(ROOT, "data/daikou/raw/fukuoka.txt");
const SRC = fs.readFileSync(path.join(ROOT, "data/daikou/raw/fukuoka.source"), "utf8").trim();
const txt = fs.readFileSync(RAW, "utf8");

const OWN = { nintei: "901131", tel: "050-1724-3179", url: "https://dnud.jp/" };

// ---------- 読み取り ----------
const z2h = (s) => s.replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0));
const asofM = z2h(txt).match(/令和\s*(\d+)\s*年\s*(\d+)\s*月末/);
const ASOF = asofM ? `令和${asofM[1]}年${asofM[2]}月末` : "";
const rows = [];
for (const line of txt.split("\n")) {
  const m = line.match(/^\s*(\d+)\s+(?:(\S+)\s+)?(9\d{5})\s+(\S+)\s+(.+?)\s*$/);
  if (!m) continue;
  const area = m[4].replace(/^福岡県/, "");
  rows.push({ no: +m[1], nintei: m[3], area, name: m[5] });
}
if (rows.length < 100) throw new Error("読み取れた件数が少なすぎます: " + rows.length);

// ---------- 地域 ----------
const SLUG = {
  "福岡市中央区": "fukuoka-chuo", "福岡市博多区": "fukuoka-hakata", "福岡市東区": "fukuoka-higashi", "福岡市南区": "fukuoka-minami",
  "福岡市早良区": "fukuoka-sawara", "福岡市城南区": "fukuoka-jonan", "福岡市西区": "fukuoka-nishi",
  "北九州市門司区": "kitakyushu-moji", "北九州市小倉北区": "kitakyushu-kokurakita", "北九州市小倉南区": "kitakyushu-kokuraminami",
  "北九州市若松区": "kitakyushu-wakamatsu", "北九州市八幡東区": "kitakyushu-yahatahigashi", "北九州市八幡西区": "kitakyushu-yahatanishi", "北九州市戸畑区": "kitakyushu-tobata",
  "久留米市": "kurume", "大牟田市": "omuta", "飯塚市": "iizuka", "大川市": "okawa", "八女市": "yame", "柳川市": "yanagawa", "春日市": "kasuga",
  "宗像市": "munakata", "那珂川市": "nakagawa", "大野城市": "onojo", "糸島市": "itoshima", "朝倉市": "asakura", "中間市": "nakama",
  "みやま市": "miyama", "古賀市": "koga", "福津市": "fukutsu", "豊前市": "buzen", "直方市": "nogata", "田川市": "tagawa", "小郡市": "ogori",
  "筑後市": "chikugo", "筑紫野市": "chikushino", "嘉麻市": "kama", "太宰府市": "dazaifu", "行橋市": "yukuhashi", "うきは市": "ukiha", "宮若市": "miyawaka",
  "鞍手郡鞍手町": "kurate", "鞍手郡小竹町": "kotake", "糟屋郡宇美町": "umi", "糟屋郡志免町": "shime", "糟屋郡篠栗町": "sasaguri", "糟屋郡須恵町": "sue",
  "糟屋郡粕屋町": "kasuya", "糟屋郡新宮町": "shingu", "糟屋郡久山町": "hisayama", "遠賀郡遠賀町": "onga", "遠賀郡岡垣町": "okagaki",
  "遠賀郡水巻町": "mizumaki", "遠賀郡芦屋町": "ashiya", "田川郡糸田町": "itoda", "田川郡福智町": "fukuchi", "田川郡大任町": "oto",
  "田川郡香春町": "kawara", "田川郡添田町": "soeda", "田川郡川崎町": "kawasaki", "田川郡赤村": "akamura", "朝倉郡筑前町": "chikuzen", "朝倉郡東峰村": "toho",
  "嘉穂郡桂川町": "keisen", "三井郡大刀洗町": "tachiarai", "八女郡広川町": "hirokawa", "三潴郡大木町": "oki",
  "京都郡苅田町": "kanda", "京都郡みやこ町": "miyako", "築上郡築上町": "chikujo", "築上郡上毛町": "koge", "築上郡吉富町": "yoshitomi",
};
const REGION_OF = (slug) =>
  /^fukuoka-|^(kasuga|onojo|nakagawa|chikushino|dazaifu|itoshima|koga|fukutsu|munakata|umi|shime|sasaguri|sue|kasuya|shingu|hisayama)$/.test(slug) ? "福岡地区" :
  /^kitakyushu-|^(nakama|onga|okagaki|mizumaki|ashiya|yukuhashi|buzen|kanda|miyako|chikujo|koge|yoshitomi)$/.test(slug) ? "北九州地区" :
  /^(iizuka|nogata|tagawa|kama|kurate|kotake|itoda|fukuchi|keisen|oto|miyawaka|kawara|soeda|kawasaki|akamura)$/.test(slug) ? "筑豊地区" : "筑後地区";
const REGIONS = ["福岡地区", "北九州地区", "筑後地区", "筑豊地区"];

const areas = new Map();
let extra = 0;
for (const r of rows) {
  if (!areas.has(r.area)) {
    let slug = SLUG[r.area];
    if (!slug) slug = "area" + (++extra);
    areas.set(r.area, { name: r.area, slug, region: REGION_OF(slug), list: [] });
  }
  const a = areas.get(r.area);
  r.slug = a.slug;
  a.list.push(r);
}
const short = (n) => n.replace(/^(糟屋郡|遠賀郡|田川郡|鞍手郡|朝倉郡|嘉穂郡|三井郡|八女郡|三潴郡|京都郡|築上郡)/, "");
const AREAS = [...areas.values()].sort((a, b) => {
  const ra = REGIONS.indexOf(a.region), rb = REGIONS.indexOf(b.region);
  if (ra !== rb) return ra - rb;
  const fa = a.slug.startsWith("fukuoka-") || a.slug.startsWith("kitakyushu-"), fb = b.slug.startsWith("fukuoka-") || b.slug.startsWith("kitakyushu-");
  if (fa !== fb) return fa ? -1 : 1;
  return b.list.length - a.list.length;
});

fs.mkdirSync(path.join(ROOT, "data/daikou"), { recursive: true });
fs.writeFileSync(path.join(ROOT, "data/daikou/fukuoka.json"),
  JSON.stringify({ asof: ASOF, source: SRC, count: rows.length, rows: rows.map(({ no, nintei, area, name, slug }) => ({ no, nintei, area, name, slug })) }, null, 0));

// ---------- ページ ----------
const CSS = fs.readFileSync(path.join(ROOT, "nowpage.html"), "utf8").match(/<style>([\s\S]*?)<\/style>/)[1] + `
.crumb{font-size:12px;color:var(--tx2);padding:12px 16px 0;font-weight:700}
.crumb a{color:var(--tx2)}
.cover h1.sm{font-size:28px;line-height:1.25}
.sec{padding:4px 16px}
.sec h2{font-size:16px;font-weight:900;margin:22px 0 10px;padding-left:10px;border-left:3px solid var(--yel)}
.sec p{font-size:13.5px;line-height:1.85;color:var(--tx);margin-bottom:10px}
.sec a{color:var(--yel)}
.chips{display:flex;flex-wrap:wrap;gap:8px;margin:6px 0 12px}
.chips a{font-size:13px;font-weight:800;text-decoration:none;color:var(--tx);background:var(--panel);border:1px solid var(--line);border-radius:999px;padding:8px 13px}
.chips a b{color:var(--yel);margin-left:4px}
.chips a.on{background:var(--yel);color:var(--ink);border-color:var(--yel)}
.chips a.on b{color:var(--ink)}
.co{background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:13px 14px;margin:0 16px 10px}
.co .nm{font-size:16px;font-weight:900}
.co .sub{font-size:12px;color:var(--tx2);margin-top:3px;font-weight:700}
.co .acts{display:flex;gap:8px;margin-top:10px}
.co .acts a{flex:1;text-align:center;text-decoration:none;font-size:13px;font-weight:800;border:1px solid var(--line);border-radius:10px;padding:10px 6px;color:var(--tx)}
.co .acts a.tel{background:var(--yel);color:var(--ink);border-color:var(--yel)}
.co.pr{border-color:var(--yel)}
.co .tag{display:inline-block;font-size:10.5px;font-weight:900;color:var(--ink);background:var(--yel);border-radius:4px;padding:1px 6px;margin-right:6px;vertical-align:2px}
.cnt{font-size:12px;color:var(--tx2);font-weight:800;padding:10px 16px}
.srch{padding:12px 16px 0}
.note{font-size:11.5px;color:var(--tx3);line-height:1.8;padding:8px 16px}
.ctaw{padding:0 16px}
`;

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const g = (q) => "https://www.google.com/search?q=" + encodeURIComponent(q);
const gm = (q) => "https://www.google.com/maps/search/" + encodeURIComponent(q);
const ld = (o) => `<script type="application/ld+json">\n${JSON.stringify(o)}\n</script>\n`;
const crumbs = (items) => ({ "@context": "https://schema.org", "@type": "BreadcrumbList",
  itemListElement: items.map(([n, u], i) => ({ "@type": "ListItem", position: i + 1, name: n, item: u })) });

function page({ file, title, desc, lds, body, back = ["nowpage.html", "← ナウページ"], brand = "ナウ<span>ページ</span>　運転代行の電話帳" }) {
  const url = "https://daikounaw.com/" + file;
  const html = `<!DOCTYPE html>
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
<meta property="og:type" content="website">
<meta property="og:url" content="${url}">
<link rel="canonical" href="${url}">
${lds.map(ld).join("")}<style>${CSS}</style>
</head>
<body>
<div class="wrap">
<div class="top">
  <a class="back" href="${back[0]}">${back[1]}</a>
  <div class="brand">${brand}</div>
</div>
${body}
</div>
</body>
</html>
`;
  fs.writeFileSync(path.join(ROOT, file), html);
}

const card = (r) => {
  if (r.nintei === OWN.nintei) {
    return `<div class="co pr"><div class="nm"><span class="tag">掲載元</span>${esc(r.name)}</div>
<div class="sub">${esc(r.area)}｜認定番号 第${r.nintei}号｜初乗り400円（御願有）</div>
<div class="acts"><a class="tel" href="tel:${OWN.tel}">電話する</a><a href="${OWN.url}">ホームページ</a></div></div>`;
  }
  return `<div class="co"><div class="nm">${esc(r.name)}</div>
<div class="sub">${esc(r.area)}｜認定番号 第${r.nintei}号</div>
<div class="acts"><a href="${g(r.name + " " + short(r.area) + " 運転代行 電話番号")}" target="_blank" rel="noopener">電話番号を調べる</a><a href="${gm(r.name + " " + r.area)}" target="_blank" rel="noopener">地図で探す</a></div></div>`;
};

const regionChips = (cur) => REGIONS.map((rg) => {
  const as = AREAS.filter((a) => a.region === rg);
  if (!as.length) return "";
  return `<h3 style="font-size:13px;color:var(--tx2);margin:14px 0 4px">${rg}</h3><div class="chips">` +
    as.map((a) => `<a href="denwacho-${a.slug}.html"${a.slug === cur ? ' class="on"' : ""}>${esc(short(a.name))}<b>${a.list.length}</b></a>`).join("") + "</div>";
}).join("");

const FOOT = `<div class="info">
  <h2>運転代行業者の方へ（掲載・修正は無料）</h2>
  <p>電話番号・ホームページの掲載、名称の修正、掲載の取りやめは無料で承ります。代行NOWに登録すると、空車状況を出して直接ご依頼を受けられます。</p>
  <a class="cta" href="https://line.me/R/ti/p/@521tfdpi" target="_blank" rel="noopener">LINEで依頼する</a>
</div>
<div class="note">出典：福岡県警察「福岡県公安委員会認定 自動車運転代行業者一覧」（${ASOF}現在）をもとに作成。<a href="${SRC}" target="_blank" rel="noopener" style="color:var(--tx2)">元の一覧（PDF）</a><br>
業者の都合により営業していない場合があります。料金や営業時間は各業者へご確認ください。<br>
運営：代行NOW（daikounaw.com）。掲載元の代行なう運転代行（第901131号）も運転代行業者です。</div>`;

// ハブ
const total = rows.length;
const hubFile = "denwacho.html";
page({
  file: hubFile,
  title: `運転代行の電話帳 福岡県版｜公安委員会認定の${total}社を地域から探す｜ナウページ`,
  desc: `福岡県の運転代行の電話帳。福岡県公安委員会が認定した運転代行業者${total}社（${ASOF}現在）を、市区町村から探せます。福岡市・北九州市・久留米市・飯塚市ほか${AREAS.length}地域。全国版も順次掲載予定。`,
  lds: [crumbs([["代行NOW", "https://daikounaw.com/"], ["ナウページ", "https://daikounaw.com/nowpage.html"], ["運転代行の電話帳 福岡県版", "https://daikounaw.com/" + hubFile]]),
    { "@context": "https://schema.org", "@type": "ItemList", name: "運転代行の電話帳 福岡県版",
      itemListElement: AREAS.map((a, i) => ({ "@type": "ListItem", position: i + 1, name: `${a.name}の運転代行`, url: `https://daikounaw.com/denwacho-${a.slug}.html` })) }],
  body: `<div class="crumb"><a href="index.html">代行NOW</a> ＞ <a href="nowpage.html">ナウページ</a> ＞ 運転代行の電話帳</div>
<div class="cover">
  <div class="ed">福岡県版　${ASOF}現在</div>
  <h1 class="sm">運転代行の<br>電話帳</h1>
  <p>福岡県公安委員会が認定した運転代行業者 <b>${total}社</b> を、地域から探せます。全国版も順次掲載予定です。</p>
</div>
<div class="srch"><input type="search" id="q" placeholder="業者名・地域で探す（例：久留米　博多）" enterkeyhint="search"></div>
<div class="cnt" id="cnt"></div>
<div id="res"></div>
<div class="sec">
<h2>地域から探す</h2>
${regionChips("")}
<h2>この電話帳について</h2>
<p>運転代行業は、都道府県公安委員会の認定が必要です。この電話帳は、福岡県警察が公開している認定業者の一覧をもとに、地域ごとに見やすくまとめたものです。業者を比べるときは<a href="guide.html">運転代行の比較ガイド</a>、福岡市の料金は<a href="yasui-fukuoka.html">安い運転代行ランキング</a>もご覧ください。</p>
</div>
${FOOT}
<script>
var D=null;
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
function run(){
  var q=document.getElementById('q').value.trim(), res=document.getElementById('res'), cnt=document.getElementById('cnt');
  if(!D||!q){res.innerHTML='';cnt.textContent='';return;}
  var ws=q.split(/\\s+/), out=D.rows.filter(function(r){var s=r.name+' '+r.area;return ws.every(function(w){return s.indexOf(w)>=0;});});
  cnt.textContent=out.length+'件';
  res.innerHTML=out.slice(0,60).map(function(r){return '<a class="co" style="display:block;text-decoration:none" href="denwacho-'+r.slug+'.html"><div class="nm">'+esc(r.name)+'</div><div class="sub">'+esc(r.area)+'｜認定番号 第'+r.nintei+'号</div></a>';}).join('');
}
fetch('data/daikou/fukuoka.json').then(function(r){return r.json();}).then(function(d){D=d;run();});
document.getElementById('q').addEventListener('input',run);
</script>`,
});

// 地域ページ
for (const a of AREAS) {
  const file = `denwacho-${a.slug}.html`;
  const n = a.list.length;
  const sameRegion = AREAS.filter((x) => x.region === a.region && x !== a).slice(0, 12);
  const list = [...a.list].sort((x, y) => (x.nintei === OWN.nintei ? -1 : y.nintei === OWN.nintei ? 1 : x.no - y.no));
  page({
    file,
    title: `${a.name}の運転代行 電話帳｜認定業者${n}社｜ナウページ`,
    desc: `${a.name}に営業所がある運転代行業者${n}社の一覧（福岡県公安委員会認定・${ASOF}現在）。業者名・認定番号から、電話番号や場所を調べられます。`,
    lds: [crumbs([["代行NOW", "https://daikounaw.com/"], ["運転代行の電話帳 福岡県版", "https://daikounaw.com/" + hubFile], [a.name, "https://daikounaw.com/" + file]]),
      { "@context": "https://schema.org", "@type": "ItemList", name: `${a.name}の運転代行業者`, numberOfItems: n,
        itemListElement: list.map((r, i) => ({ "@type": "ListItem", position: i + 1, name: r.name })) }],
    body: `<div class="crumb"><a href="nowpage.html">ナウページ</a> ＞ <a href="${hubFile}">運転代行の電話帳</a> ＞ ${esc(a.name)}</div>
<div class="cover">
  <div class="ed">運転代行の電話帳　福岡県版</div>
  <h1 class="sm">${esc(a.name)}の<br>運転代行</h1>
  <p>${esc(a.name)}に営業所がある、福岡県公安委員会認定の運転代行業者 <b>${n}社</b>（${ASOF}現在）。</p>
</div>
<div class="cnt">${esc(a.name)}　${n}社</div>
${list.map(card).join("\n")}
<div class="sec">
<h2>${esc(a.region)}のほかの地域</h2>
<div class="chips">${sameRegion.map((x) => `<a href="denwacho-${x.slug}.html">${esc(short(x.name))}<b>${x.list.length}</b></a>`).join("")}</div>
<p><a href="${hubFile}">福岡県のすべての地域を見る ›</a>　<a href="guide.html">運転代行の比較ガイド ›</a></p>
</div>
${FOOT}`,
  });
}

// ---------- 求人ナウ ----------
const KCSS = `.job{background:var(--panel);border:2px solid var(--green);border-radius:14px;padding:14px 16px;margin:12px 16px 4px}
.job .h{font-size:11px;font-weight:900;color:var(--green);letter-spacing:.06em}
.job .t{font-size:17px;font-weight:900;margin:4px 0}
.job p{font-size:12.5px;color:var(--tx2);font-weight:700;line-height:1.7}
.job a{display:block;text-align:center;margin-top:10px;background:var(--green);color:#04120a;font-weight:900;text-decoration:none;border-radius:10px;padding:12px}
.srcs{display:flex;gap:8px;padding:6px 16px 4px}
.srcs a{flex:1;text-align:center;text-decoration:none;font-size:13px;font-weight:800;background:var(--panel);border:1px solid var(--line);border-radius:10px;padding:11px 6px;color:var(--tx)}`;
const OWN_AREAS = new Set(["fukuoka-chuo","fukuoka-hakata","fukuoka-higashi","fukuoka-minami","fukuoka-sawara","fukuoka-jonan","fukuoka-nishi","nakagawa","kasuga","onojo","dazaifu","chikushino"]);
const JOB = `<div class="job"><div class="h">PR　ドライバー募集中</div><div class="t">代行なう運転代行</div>
<p>夜21時〜翌6時・副業OK。普通免許で随伴車からスタート、二種免許は取得支援あり。完全歩合（純利益の40%）・業務委託。福岡市・福岡市近郊。</p>
<a href="saiyo.html">募集要項を見る</a></div>`;
const indeed = (q, l) => "https://jp.indeed.com/jobs?q=" + encodeURIComponent(q) + "&l=" + encodeURIComponent(l);
const hw = (q) => g(q + " ハローワーク 求人");
const kcard = (r) => `<div class="co"><div class="nm">${esc(r.name)}</div>
<div class="sub">${esc(r.area)}｜認定番号 第${r.nintei}号</div>
<div class="acts"><a href="${g(r.name + " " + short(r.area) + " 求人")}" target="_blank" rel="noopener">この会社の求人を探す</a><a href="${g(r.name + " " + short(r.area) + " 運転代行")}" target="_blank" rel="noopener">会社を調べる</a></div></div>`;
const kChips = (cur) => REGIONS.map((rg) => {
  const as = AREAS.filter((a) => a.region === rg);
  return `<h3 style="font-size:13px;color:var(--tx2);margin:14px 0 4px">${rg}</h3><div class="chips">` +
    as.map((a) => `<a href="kyujin-${a.slug}.html"${a.slug === cur ? ' class="on"' : ""}>${esc(short(a.name))}<b>${a.list.length}</b></a>`).join("") + "</div>";
}).join("");
const KFOOT = `<div class="info">
  <h2>求人を載せたい事業者の方へ（無料）</h2>
  <p>運転代行ドライバー・随伴ドライバー・配車係などの求人を、求人ナウに無料で掲載できます。LINEで募集内容をお送りください。</p>
  <a class="cta" href="https://line.me/R/ti/p/@521tfdpi" target="_blank" rel="noopener">LINEで求人を載せる</a>
</div>
<div class="note">会社の一覧は、福岡県警察「福岡県公安委員会認定 自動車運転代行業者一覧」（${ASOF}現在）をもとにしています。各社が求人を出しているとは限りません。応募の前に、条件を各社へご確認ください。<br>運営：代行NOW（daikounaw.com）</div>`;
const KTOP = (back) => `<style>${KCSS}</style>`;
const kHub = "kyujin.html";
page({
  file: kHub,
  title: `求人ナウ｜福岡県の運転代行ドライバー求人を市町村から探す｜代行NOW`,
  desc: `運転代行ドライバー・随伴ドライバーの求人を、福岡県の市町村から探せる「求人ナウ」。公安委員会認定の運転代行会社${total}社を${AREAS.length}地域に分けて掲載。夜だけ・副業の仕事探しに。`,
  lds: [crumbs([["代行NOW", "https://daikounaw.com/"], ["求人ナウ", "https://daikounaw.com/" + kHub]]),
    { "@context": "https://schema.org", "@type": "ItemList", name: "求人ナウ 福岡県版",
      itemListElement: AREAS.map((a, i) => ({ "@type": "ListItem", position: i + 1, name: `${a.name}の運転代行ドライバー求人`, url: `https://daikounaw.com/kyujin-${a.slug}.html` })) }],
  back: ["index.html", "← 代行NOW"], brand: "求人<span style=\"color:var(--green)\">ナウ</span>",
  body: `${KTOP()}<div class="crumb"><a href="index.html">代行NOW</a> ＞ 求人ナウ</div>
<div class="cover" style="background:var(--green);box-shadow:inset 8px 0 0 #1e9a58">
  <div class="ed">福岡県版　${ASOF}現在</div>
  <h1 class="sm">求人ナウ</h1>
  <p>運転代行ドライバー・随伴ドライバーの仕事を、福岡県の市町村から探せます。運転代行会社 <b>${total}社</b> を掲載。</p>
</div>
${JOB}
<div class="sec"><h2>まとめて探す</h2></div>
<div class="srcs"><a href="${indeed("運転代行", "福岡県")}" target="_blank" rel="noopener">Indeedで探す</a><a href="${hw("運転代行 福岡県")}" target="_blank" rel="noopener">ハローワーク求人</a></div>
<div class="sec">
<h2>市町村から探す</h2>
${kChips("")}
<h2>運転代行の仕事とは</h2>
<p>お酒を飲んだお客様の車を運転して自宅まで送る「代行運転」と、その車を後ろから追いかけて運転者を乗せて帰る「随伴車」の2つの役割があります。お客様の車を運転するには普通第二種免許が必要で、随伴車は普通免許で運転できます。夜の時間帯の仕事が中心です。</p>
<p>運転代行会社の一覧は<a href="denwacho.html">運転代行の電話帳</a>でも見られます。</p>
</div>
${KFOOT}`,
});
for (const a of AREAS) {
  const file = `kyujin-${a.slug}.html`;
  const n = a.list.length, nm = short(a.name);
  const sameRegion = AREAS.filter((x) => x.region === a.region && x !== a).slice(0, 14);
  const list = a.list.filter((r) => r.nintei !== OWN.nintei);
  page({
    file,
    title: `${a.name}の運転代行ドライバー求人｜求人ナウ`,
    desc: `${a.name}で運転代行ドライバー・随伴ドライバーの仕事を探すなら求人ナウ。${a.name}に営業所がある運転代行会社${n}社と、求人サイトでの探し方をまとめました。`,
    lds: [crumbs([["代行NOW", "https://daikounaw.com/"], ["求人ナウ", "https://daikounaw.com/" + kHub], [a.name, "https://daikounaw.com/" + file]])],
    back: [kHub, "← 求人ナウ"], brand: "求人<span style=\"color:var(--green)\">ナウ</span>",
    body: `${KTOP()}<div class="crumb"><a href="${kHub}">求人ナウ</a> ＞ ${esc(a.name)}</div>
<div class="cover" style="background:var(--green);box-shadow:inset 8px 0 0 #1e9a58">
  <div class="ed">求人ナウ　福岡県版</div>
  <h1 class="sm">${esc(a.name)}の<br>運転代行の求人</h1>
  <p>${esc(a.name)}に営業所がある運転代行会社 <b>${n}社</b>。夜だけ・副業の仕事探しに。</p>
</div>
${OWN_AREAS.has(a.slug) ? JOB : ""}
<div class="sec"><h2>${esc(nm)}の求人をまとめて探す</h2></div>
<div class="srcs"><a href="${indeed("運転代行", a.name.replace(/^.+郡/, ""))}" target="_blank" rel="noopener">Indeedで探す</a><a href="${hw("運転代行 " + nm)}" target="_blank" rel="noopener">ハローワーク求人</a></div>
<div class="sec"><h2>${esc(nm)}の運転代行会社</h2></div>
${list.map(kcard).join("\n")}
<div class="sec">
<h2>${esc(a.region)}のほかの地域</h2>
<div class="chips">${sameRegion.map((x) => `<a href="kyujin-${x.slug}.html">${esc(short(x.name))}<b>${x.list.length}</b></a>`).join("")}</div>
<p><a href="${kHub}">福岡県のすべての地域を見る ›</a>　<a href="denwacho-${a.slug}.html">${esc(nm)}の運転代行の電話帳 ›</a></p>
</div>
${KFOOT}`,
  });
}

// ---------- FCナウ ----------
const PREFS = [["hokkaido","北海道"],["aomori","青森県"],["iwate","岩手県"],["miyagi","宮城県"],["akita","秋田県"],["yamagata","山形県"],["fukushima","福島県"],
["ibaraki","茨城県"],["tochigi","栃木県"],["gunma","群馬県"],["saitama","埼玉県"],["chiba","千葉県"],["tokyo","東京都"],["kanagawa","神奈川県"],
["niigata","新潟県"],["toyama","富山県"],["ishikawa","石川県"],["fukui","福井県"],["yamanashi","山梨県"],["nagano","長野県"],["gifu","岐阜県"],["shizuoka","静岡県"],["aichi","愛知県"],
["mie","三重県"],["shiga","滋賀県"],["kyoto","京都府"],["osaka","大阪府"],["hyogo","兵庫県"],["nara","奈良県"],["wakayama","和歌山県"],
["tottori","鳥取県"],["shimane","島根県"],["okayama","岡山県"],["hiroshima","広島県"],["yamaguchi","山口県"],
["tokushima","徳島県"],["kagawa","香川県"],["ehime","愛媛県"],["kochi","高知県"],
["fukuoka","福岡県"],["saga","佐賀県"],["nagasaki","長崎県"],["kumamoto","熊本県"],["oita","大分県"],["miyazaki","宮崎県"],["kagoshima","鹿児島県"],["okinawa","沖縄県"]];
const PREF_REGION = (i) => i === 0 ? "北海道" : i < 7 ? "東北" : i < 14 ? "関東" : i < 23 ? "中部" : i < 30 ? "近畿" : i < 35 ? "中国" : i < 39 ? "四国" : "九州・沖縄";
const NEAR = new Set(["fukuoka","saga","nagasaki","kumamoto","oita","miyazaki","kagoshima","yamaguchi"]);
const FCSS = `.cond{margin:8px 16px;background:var(--panel);border:1px solid var(--line);border-radius:14px;overflow:hidden}
.cond div{display:flex;justify-content:space-between;gap:10px;padding:12px 14px;border-bottom:1px solid var(--line);font-size:13.5px}
.cond div:last-child{border-bottom:0}
.cond span{color:var(--tx2);font-weight:800}
.cond b{font-weight:900;text-align:right}
.cond b.y{color:#c9b8ff;font-size:16px}
.big80{margin:12px 16px 4px;text-align:center;background:var(--panel);border:2px solid #c9b8ff;border-radius:16px;padding:16px}
.big80 .n{font-size:46px;font-weight:900;color:#c9b8ff;line-height:1.1}
.big80 .n small{font-size:16px}
.big80 p{font-size:12.5px;color:var(--tx2);font-weight:700}`;
const FCOV = "background:#c9b8ff;box-shadow:inset 8px 0 0 #a58ef5";
const FBR = { back: ["fcnow.html", "← FCナウ"], brand: 'FC<span style="color:#c9b8ff">ナウ</span>' };
const COND = `<div class="big80"><div class="n">80<small>%</small></div><p>純利益の80%が加盟店の取り分です（本部へのロイヤリティは20%）</p></div>
<div class="cond">
<div><span>加盟金</span><b>300,000円</b></div>
<div><span>保証金</span><b>200,000円<br><small style="color:var(--tx2)">契約終了時に清算のうえ返金</small></b></div>
<div><span>開業時のご負担</span><b>合計 500,000円</b></div>
<div><span>加盟店の取り分</span><b class="y">純利益の80%</b></div>
<div><span>ロイヤリティ</span><b>純利益の20%</b></div>
<div><span>契約期間</span><b>1ヶ月（以降は自動更新）</b></div>
<div><span>必要なもの</span><b>随伴用の車両・ドライバー</b></div>
</div>`;
const FCFOOT = `<div class="sec">
<h2>加盟店ごとに必要なこと</h2>
<p>運転代行業を営むには、営業所を管轄する都道府県公安委員会の認定が必要です。お客様の車を運転するドライバーには普通第二種免許、代行中の事故に備えた保険への加入も必要です。くわしくは<a href="guide.html">運転代行の比較ガイド</a>をご覧ください。</p>
<h2>加盟までの流れ</h2>
<p>1. LINEか電話で「FCに興味がある」とご連絡 → 2. 面談・説明 → 3. 契約 → 4. 研修・準備 → 5. 開業</p>
<p style="font-size:12px;color:var(--tx3)">※ 収益は地域や運営によって変わります。具体的な見込みや契約の内容は、契約前に面談でご説明します。</p>
</div>
<div class="info">
  <h2>まずは話を聞いてみませんか</h2>
  <p>本部：代行なう（福岡県那珂川市）　電話 050-1724-3179</p>
  <a class="cta" href="https://line.me/R/ti/p/@521tfdpi" target="_blank" rel="noopener">LINEで相談する</a>
  <a class="cta" style="margin-top:8px;background:#c9b8ff;color:#141008" href="tel:050-1724-3179">電話で相談する</a>
</div>`;
const prefChips = (cur) => ["北海道","東北","関東","中部","近畿","中国","四国","九州・沖縄"].map((rg) =>
  `<h3 style="font-size:13px;color:var(--tx2);margin:14px 0 4px">${rg}</h3><div class="chips">` +
  PREFS.filter((p, i) => PREF_REGION(i) === rg).map(([sl, nm]) => `<a href="fcnow-${sl}.html"${sl === cur ? ' class="on"' : ""}>${nm}</a>`).join("") + "</div>").join("");
const fcAreaChips = (cur) => REGIONS.map((rg) => `<h3 style="font-size:13px;color:var(--tx2);margin:14px 0 4px">${rg}</h3><div class="chips">` +
  AREAS.filter((a) => a.region === rg).map((a) => `<a href="fcnow-fukuoka-${a.slug}.html"${a.slug === cur ? ' class="on"' : ""}>${esc(short(a.name))}</a>`).join("") + "</div>").join("");
const fcHub = "fcnow.html";
page({ file: fcHub, ...FBR, back: ["index.html", "← 代行NOW"],
  title: "FCナウ｜運転代行のフランチャイズ 純利益の80%が加盟店に｜代行なう",
  desc: "運転代行「代行なう」のフランチャイズ募集。純利益の80%が加盟店の取り分（ロイヤリティ20%）。加盟金300,000円・保証金200,000円。全国の都道府県・福岡県の市町村から募集エリアを探せます。",
  lds: [crumbs([["代行NOW", "https://daikounaw.com/"], ["FCナウ", "https://daikounaw.com/" + fcHub]])],
  body: `<style>${FCSS}</style><div class="crumb"><a href="index.html">代行NOW</a> ＞ FCナウ</div>
<div class="cover" style="${FCOV}"><div class="ed">FRANCHISE OWNER 募集</div><h1 class="sm">FCナウ</h1>
<p>運転代行「代行なう」を、あなたの街で。配車アプリ・集客の仕組みごと使って独立できます。</p></div>
${COND}
<div class="sec"><h2>都道府県から探す</h2>${prefChips("")}
<h2>福岡県の市町村から探す</h2>${fcAreaChips("")}
<p><a href="fc.html">フランチャイズの詳しい説明 ›</a></p></div>
${FCFOOT}` });
PREFS.forEach(([sl, nm], i) => {
  const file = `fcnow-${sl}.html`;
  const near = NEAR.has(sl);
  page({ file, ...FBR,
    title: `${nm}で運転代行のフランチャイズ・独立開業｜FCナウ`,
    desc: `${nm}で運転代行を独立開業したい方へ。代行なうのFCは純利益の80%が加盟店の取り分。加盟金300,000円・保証金200,000円。${near ? "九州・近県は重点募集エリアです。" : "全国から相談を受け付けています。"}`,
    lds: [crumbs([["FCナウ", "https://daikounaw.com/" + fcHub], [nm, "https://daikounaw.com/" + file]])],
    body: `<style>${FCSS}</style><div class="crumb"><a href="${fcHub}">FCナウ</a> ＞ ${nm}</div>
<div class="cover" style="${FCOV}"><div class="ed">FCナウ　${PREF_REGION(i)}</div><h1 class="sm">${nm}で<br>運転代行を開業</h1>
<p>${near ? `${nm}は、本部（福岡県那珂川市）から近い重点募集エリアです。` : `${nm}での開業も、まずはご相談ください。本部は福岡県那珂川市です。`}</p></div>
${COND}
<div class="sec">${sl === "fukuoka" ? `<h2>福岡県の市町村から探す</h2>${fcAreaChips("")}` : ""}<h2>ほかの都道府県</h2>${prefChips(sl)}</div>
${FCFOOT}` });
});
for (const a of AREAS) {
  const file = `fcnow-fukuoka-${a.slug}.html`;
  const nm = short(a.name), n = a.list.length;
  page({ file, ...FBR,
    title: `${a.name}で運転代行のフランチャイズ・独立開業｜FCナウ`,
    desc: `${a.name}で運転代行を開業したい方へ。代行なうのFCは純利益の80%が加盟店の取り分。加盟金300,000円・保証金200,000円。${a.name}に営業所がある認定業者は${n}社（${ASOF}現在）。`,
    lds: [crumbs([["FCナウ", "https://daikounaw.com/" + fcHub], ["福岡県", "https://daikounaw.com/fcnow-fukuoka.html"], [a.name, "https://daikounaw.com/" + file]])],
    body: `<style>${FCSS}</style><div class="crumb"><a href="${fcHub}">FCナウ</a> ＞ <a href="fcnow-fukuoka.html">福岡県</a> ＞ ${esc(a.name)}</div>
<div class="cover" style="${FCOV}"><div class="ed">FCナウ　福岡県 ${esc(a.region)}</div><h1 class="sm">${esc(a.name)}で<br>運転代行を開業</h1>
<p>${esc(a.name)}で「代行なう」の看板を掲げませんか。配車アプリと集客の仕組みを、そのまま使えます。</p></div>
${COND}
<div class="sec">
<h2>${esc(nm)}の運転代行の状況</h2>
<p>${esc(a.name)}に営業所がある公安委員会認定の運転代行業者は <b>${n}社</b> です（${ASOF}現在・福岡県警察の公表資料より）。地域の業者は<a href="denwacho-${a.slug}.html">運転代行の電話帳</a>で、ドライバーの集め方は<a href="kyujin-${a.slug}.html">求人ナウ</a>で確認できます。</p>
<h2>福岡県のほかの市町村</h2>${fcAreaChips(a.slug)}
<p><a href="${fcHub}">全国の都道府県から探す ›</a></p></div>
${FCFOOT}` });
}
const keepF = new Set([fcHub, ...PREFS.map(([sl]) => `fcnow-${sl}.html`), ...AREAS.map((a) => `fcnow-fukuoka-${a.slug}.html`)]);

// 古い地域ページを消す
const keep = new Set([hubFile, ...AREAS.map((a) => `denwacho-${a.slug}.html`)]);
const keepK = new Set([kHub, ...AREAS.map((a) => `kyujin-${a.slug}.html`)]);
for (const f of fs.readdirSync(ROOT)) if (/^denwacho.*\.html$/.test(f) && !keep.has(f)) fs.unlinkSync(path.join(ROOT, f));
for (const f of fs.readdirSync(ROOT)) if (/^kyujin.*\.html$/.test(f) && !keepK.has(f)) fs.unlinkSync(path.join(ROOT, f));
for (const f of fs.readdirSync(ROOT)) if (/^fcnow.*\.html$/.test(f) && !keepF.has(f)) fs.unlinkSync(path.join(ROOT, f));

// サイトマップ
const smPath = path.join(ROOT, "sitemap.xml");
let sm = fs.readFileSync(smPath, "utf8").replace(/\s*<!-- denwacho -->[\s\S]*?<!-- \/denwacho -->/, "");
const add = "\n  <!-- denwacho -->\n" + [...keep, ...keepK, ...keepF].map((f) => `  <url>\n    <loc>https://daikounaw.com/${f}</loc>\n    <changefreq>monthly</changefreq>\n    <priority>${f === hubFile || f === kHub || f === fcHub ? "0.9" : "0.6"}</priority>\n  </url>`).join("\n") + "\n  <!-- /denwacho -->\n";
sm = sm.replace(/\s*<\/urlset>\s*$/, add + "</urlset>\n");
fs.writeFileSync(smPath, sm);
console.log(`${rows.length}社 / ${AREAS.length}地域 / ${ASOF}` + (extra ? ` / ローマ字未設定 ${extra}地域` : ""));
