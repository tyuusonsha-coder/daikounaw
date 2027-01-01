// 福岡市の運転代行一覧（city-fukuoka.html）と7区のページ（city-chuo.html など）に、
// 県警の認定業者一覧から業者名を書き込む。検索エンジンが最初のHTMLで業者名を読めるようにするため。
// 料金・電話番号などの業者情報は変えない（業者名・認定番号・業者ページへのリンクだけ）。
// 毎月の電話帳更新のあとに動かす。使い方: node scripts/build-city-fukuoka.mjs
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const D = JSON.parse(fs.readFileSync(path.join(ROOT, "data/daikou/fukuoka.json"), "utf8"));
const OWN = "901131";
// 電話番号・営業時間・料金を載せている業者（代行なう・無料掲載・代行NOW登録）。一覧の前に並べて、最初のHTMLに書く
const J = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, "data/daikou", f), "utf8"));
const INFO = { ...J("registered.json") };
for (const [n, L] of Object.entries(J("listed.json"))) INFO[n] = { ...L, fare: `${L.fare}、以降${L.per_km}` };
INFO[OWN] = { company_id: "daikounaw", tel: "050-1724-3179", hours: "24時間・年中無休（お電話は21:00〜翌6:00、金・土は翌7:00まで）", fare: "初乗り400円（御願有）、以降1kmごと350円（20km超は1kmごと300円）" };
const rank = (r) => (r.nintei === OWN ? 0 : INFO[r.nintei] ? 1 : 2);
D.rows = D.rows.map((r, i) => [r, i]).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map((x) => x[0]);
const WARDS = [
  ["福岡市中央区", "chuo", "天神・大名・薬院・赤坂", "city-chuo.html"],
  ["福岡市博多区", "hakata", "中洲・博多駅・祇園", "city-hakataku.html"],
  ["福岡市東区", "higashi", "千早・香椎・箱崎", "city-higashi.html"],
  ["福岡市南区", "minami", "大橋・高宮・井尻", "city-minami.html"],
  ["福岡市早良区", "sawara", "西新・藤崎・野芥", "city-sawara.html"],
  ["福岡市城南区", "jonan", "七隈・別府・長尾", "city-jonan.html"],
  ["福岡市西区", "nishi", "姪浜・今宿・周船寺", "city-nishi.html"],
];
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const rows = D.rows.filter((r) => r.area.startsWith("福岡市"));
const by = (w) => rows.filter((r) => r.area === w);
const has = (n) => fs.existsSync(path.join(ROOT, `gyosha-${n}.html`));
const short = (w) => w.replace("福岡市", "");
const SRC = `<p class="src">出典：<a href="${esc(D.source)}" rel="nofollow noopener" target="_blank">福岡県警察 運転代行業者一覧</a>（${esc(D.asof)}現在）。営業所の所在地で区分けしています。営業エリアは業者ごとに違うため、ご利用前に各業者へご確認ください。</p>`;

const CSS = `.intro a{font-weight:800}
.wt{font-size:12px!important;color:var(--muted);margin:0 0 8px!important}
.wl{list-style:none;margin:0 0 6px;padding:0;display:grid;grid-template-columns:1fr 1fr;gap:6px}
.wl li{background:var(--surface);border:1px solid var(--line);border-radius:10px;padding:9px 10px;font-size:13px;font-weight:800;line-height:1.4}
.wl li a{color:var(--text)!important;text-decoration:none}
.wl li span{display:block;font-size:10.5px;color:var(--muted);font-weight:700;margin-top:2px}
.wl li span.own{display:inline-block;font-size:10px;color:#241400;background:var(--amber);border-radius:5px;padding:1px 5px;margin:0 0 0 4px}
.wl li.reg{grid-column:1/-1;border-color:#3ddc84}
.wl li.reg a.t{color:var(--amber)!important;font-weight:900;white-space:nowrap}
.src{font-size:11px!important;color:var(--muted)}
`;
const ul = (L) => `<ul class="wl">${L.map((r) => {
  const nm = has(r.nintei) ? `<a href="gyosha-${r.nintei}.html">${esc(r.name)}</a>` : esc(r.name);
  const tag = r.nintei === OWN ? ' <span class="own">運営会社</span>' : "";
  const I = INFO[r.nintei];
  if (I) return `<li class="reg">${nm}${tag}<span>第${r.nintei}号</span>${I.hours ? `<span>営業：${esc(I.hours)}</span>` : ""}${I.fare ? `<span>料金：${esc(I.fare)}</span>` : ""}<span>電話：<a class="t" href="tel:${I.tel}" data-co="${I.company_id}">${I.tel}</a></span></li>`;
  return `<li>${nm}${tag}<span>第${r.nintei}号</span></li>`;
}).join("")}</ul>`;
const itemList = (name, url, L) => ({
  "@context": "https://schema.org", "@type": "ItemList", name, url, numberOfItems: L.length,
  itemListElement: L.map((r, i) => ({ "@type": "ListItem", position: i + 1, name: r.name, url: `https://daikounaw.com/gyosha-${r.nintei}.html` })),
});

function apply(file, { title, desc, h1, sum, list, ld, faqQ, faqA, extra = [] }) {
  const P = path.join(ROOT, file);
  let s = fs.readFileSync(P, "utf8");
  const put = (re, val, label) => { if (!re.test(s)) throw new Error(file + " 見つからない: " + label); s = s.replace(re, () => val); };
  // 初回だけ：目印とCSSを入れる
  if (s.includes(".wl{") && !s.includes(".wl li.reg{")) s = s.replace(".src{font-size:11px!", ".wl li.reg{grid-column:1/-1;border-color:#3ddc84}\n.wl li.reg a.t{color:var(--amber)!important;font-weight:900;white-space:nowrap}\n.src{font-size:11px!");
  if (!s.includes("/calltrack.js")) s = s.replace("</head>", `<script src="/calltrack.js" defer></script>\n</head>`);
  if (!s.includes(".wl{")) s = s.replace("</style>", CSS + "</style>");
  if (!s.includes('rel="preconnect" href="https://kjfmcpwstubgezebmstt.supabase.co"')) s = s.replace('<link rel="canonical"', '<link rel="preconnect" href="https://kjfmcpwstubgezebmstt.supabase.co" crossorigin>\n<link rel="canonical"');
  if (!s.includes("<!--CITYSUM-->")) put(/(<p class="intro">[\s\S]*?<\/p>\n)/, "$1<!--CITYSUM--><!--/CITYSUM-->\n".replace("$1", s.match(/<p class="intro">[\s\S]*?<\/p>\n/)[0]), "intro");
  if (!s.includes("<!--CITYLIST-->")) put(/(<div class="note">空車状況[^\n]*\n)/, s.match(/<div class="note">空車状況[^\n]*\n/)[0] + "<!--CITYLIST--><!--/CITYLIST-->\n", "note");
  // よくある質問（構造化データ）：「何社」の質問を先頭に入れる／更新する
  const fm = s.match(/<script type="application\/ld\+json">\s*(\{[^<]*?"FAQPage"[\s\S]*?)<\/script>/);
  if (!fm) throw new Error(file + " FAQPage なし");
  const faq = JSON.parse(fm[1]);
  const qs = [[faqQ, faqA], ...extra];
  faq.mainEntity = faq.mainEntity.filter((q) => !qs.some(([n]) => n === q.name));
  faq.mainEntity.unshift(...qs.map(([n, t]) => ({ "@type": "Question", name: n, acceptedAnswer: { "@type": "Answer", text: t } })));
  s = s.replace(fm[0], () => `<script type="application/ld+json">\n${JSON.stringify(faq)}\n</script>`);
  if (!s.includes("<!--CITYLD-->")) s = s.replace(/(<script type="application\/ld\+json">\n\{"@context":"https:\/\/schema.org","@type":"FAQPage"[^\n]*\n<\/script>)/, "$1\n<!--CITYLD--><!--/CITYLD-->");
  // よくある質問（本文）
  const qh = `<h3>${esc(faqQ)}</h3><p>`;
  if (s.includes(qh)) put(new RegExp(qh.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "[^<]*</p>"), `${qh}${esc(faqA)}</p>`, "faq html");
  else put(/<h2>よくあるご質問<\/h2>\n/, `<h2>よくあるご質問</h2>\n${qh}${esc(faqA)}</p>`, "faq h2");
  let prev = `${qh}${esc(faqA)}</p>`;
  for (const [n, t] of extra) {
    const h = `<h3>${esc(n)}</h3><p>`;
    const re = new RegExp(h.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "[^<]*</p>");
    if (re.test(s)) s = s.replace(re, () => `${h}${esc(t)}</p>`);
    else s = s.replace(prev, () => `${prev}${h}${esc(t)}</p>`);
    prev = `${h}${esc(t)}</p>`;
  }
  put(/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`, "title");
  put(/<meta name="description" content="[^"]*">/, `<meta name="description" content="${esc(desc)}">`, "description");
  put(/<meta property="og:title" content="[^"]*">/, `<meta property="og:title" content="${esc(title)}">`, "og:title");
  put(/<meta property="og:description" content="[^"]*">/, `<meta property="og:description" content="${esc(desc)}">`, "og:description");
  put(/<h1>[^<]*<\/h1>/, `<h1>${esc(h1)}</h1>`, "h1");
  put(/<!--CITYSUM-->[\s\S]*?<!--\/CITYSUM-->/, `<!--CITYSUM-->${sum}<!--/CITYSUM-->`, "CITYSUM");
  put(/<!--CITYLIST-->[\s\S]*?<!--\/CITYLIST-->/, `<!--CITYLIST-->${list}<!--/CITYLIST-->`, "CITYLIST");
  put(/<!--CITYLD-->[\s\S]*?<!--\/CITYLD-->/, `<!--CITYLD--><script type="application/ld+json">\n${JSON.stringify(ld)}\n</script><!--/CITYLD-->`, "CITYLD");
  fs.writeFileSync(P, s);
  console.log(file + " ok");
}

// ---------- 福岡市全体 ----------
{
  const N = rows.length;
  const lists = WARDS.map(([w, k, town, cityPage]) => {
    const L = by(w);
    return `<h3 id="ward-${k}">${esc(w)}の運転代行（${L.length}社）</h3><p class="wt">${esc(town)}ほか｜<a href="${cityPage}">${esc(short(w))}の空車・料金を見る</a>｜<a href="denwacho-fukuoka-${k}.html">電話帳で見る</a></p>${ul(L)}`;
  }).join("\n");
  apply("city-fukuoka.html", {
    title: `福岡市の代行・運転代行一覧（認定${N}社）｜中洲・天神・博多の料金と電話番号｜代行NOW`,
    desc: `福岡市で代行（運転代行）を探す方へ。福岡県公安委員会の認定を受けた${N}社を区別に一覧で紹介。中洲・天神・博多駅・西新ほか福岡市全域の空車状況・料金相場・電話番号を比べて、そのまま電話できます。`,
    h1: `福岡市の代行・運転代行一覧（認定${N}社）`,
    sum: `<p class="intro">福岡市には、福岡県公安委員会の認定を受けた運転代行業者が <b>${N}社</b> あります（${esc(D.asof)}現在・福岡県警察の認定業者一覧より）。区ごとの内訳：${WARDS.map(([w, k]) => `<a href="#ward-${k}">${esc(short(w))}${by(w).length}社</a>`).join("・")}</p>`,
    list: `<div class="sec" id="all">
<h2>福岡市の運転代行 認定業者一覧（区別・${N}社）</h2>
<p>福岡県警察が公表している認定業者一覧（${esc(D.asof)}現在）から、福岡市内に営業所がある運転代行業者を区ごとに並べました。業者名を押すと、その業者のページ（電話番号・料金を掲載している業者はその情報）を開きます。</p>
${lists}
${SRC}
</div>`,
    ld: itemList(`福岡市の運転代行一覧（認定${N}社）`, "https://daikounaw.com/city-fukuoka.html", rows),
    faqQ: "福岡市に運転代行業者は何社ありますか？",
    faqA: `${D.asof}現在、福岡県公安委員会の認定を受けて福岡市内に営業所がある運転代行業者は${N}社です（福岡県警察の認定業者一覧より）。区ごとの業者はこのページの一覧で見られます。`,
  });
}

// ---------- 7区 ----------
for (const [w, k, town, cityPage] of WARDS) {
  const L = by(w), N = L.length;
  const others = WARDS.filter((x) => x[0] !== w).map(([w2, , , p2]) => `<a href="${p2}">${esc(short(w2))}${by(w2).length}社</a>`).join("・");
  apply(cityPage, {
    title: `${w}の代行・運転代行一覧（認定${N}社）｜${town}の料金と電話番号｜代行NOW`,
    desc: `${w}で代行（運転代行）を探す方へ。${town}ほか${short(w)}の認定業者${N}社（福岡県公安委員会認定）を一覧で紹介。空車状況・料金を比較して、そのまま電話できます。`,
    h1: `${w}の代行・運転代行一覧（認定${N}社）`,
    sum: `<p class="intro">${esc(w)}には、福岡県公安委員会の認定を受けた運転代行業者が <b>${N}社</b> あります（${esc(D.asof)}現在・福岡県警察の認定業者一覧より）。<a href="#all">${esc(short(w))}の業者一覧を見る</a>・<a href="city-fukuoka.html">福岡市全体（${rows.length}社）</a></p>`,
    list: `<div class="sec" id="all">
<h2>${esc(w)}の運転代行 認定業者一覧（${N}社）</h2>
<p>福岡県警察が公表している認定業者一覧（${esc(D.asof)}現在）から、${esc(w)}に営業所がある運転代行業者を並べました。業者名を押すと、その業者のページ（電話番号・料金を掲載している業者はその情報）を開きます。<a href="denwacho-fukuoka-${k}.html">電話帳で見る</a></p>
${ul(L)}
<p class="wt">福岡市のほかの区：${others}</p>
${SRC}
</div>`,
    ld: itemList(`${w}の運転代行一覧（認定${N}社）`, `https://daikounaw.com/${cityPage}`, L),
    faqQ: `${w}に運転代行業者は何社ありますか？`,
    faqA: `${D.asof}現在、福岡県公安委員会の認定を受けて${w}に営業所がある運転代行業者は${N}社です（福岡県警察の認定業者一覧より）。業者名はこのページの一覧で見られます。`,
    extra: [
      ...(k === "hakata" || k === "chuo" ? [[`${town.split("・")[0]}で24時間呼べる代行はありますか？`, `代行NOWを運営する合同会社中尊社の「代行なう運転代行」は、サイトからのご依頼を24時間・年中無休で受け付けています。お電話は21:00〜翌6:00（金・土は翌7:00まで）で、木曜・日曜の夜は電話受付がお休みです。ほかの業者の営業時間は、一覧または各業者へご確認ください。`]] : []),
      [`${w}で安い運転代行を探すには？`, `初乗り料金だけでなく、深夜割増・迎車料金・高速代を含めた総額で比べるのがおすすめです。福岡市・那珂川市の運転代行40社を調べた距離別の総額は、代行NOWの「福岡市の安い運転代行ランキング」で見られます（2026年9月・自社調べ）。代行なう運転代行は初乗り400円（御願有）、以降1kmごと350円で、高速代は無料です。`],
      [`${w}で運転代行を呼ぶときに伝えることは？`, `今いる場所（お店の名前や近くの目印）、帰り先、車の種類、乗る人数を伝えるとスムーズです。この一覧から業者を選んで電話するか、代行NOWの地図から呼べます。`],
    ],
  });
}

// ---------- 福岡市の近くの市（代行なうの営業エリア） ----------
const CITIES = [
  ["那珂川市", "nakagawa", "博多南駅・片縄・松木", "city-nakagawa.html"],
  ["春日市", "kasuga", "春日原・白水・須玖", "city-kasuga.html"],
  ["大野城市", "onojo", "白木原・下大利・雑餉隈", "city-onojo.html"],
  ["太宰府市", "dazaifu", "西鉄太宰府・都府楼・五条", "city-dazaifu.html"],
];
for (const [w, k, town, cityPage] of CITIES) {
  const L = D.rows.filter((r) => r.area === w), N = L.length;
  if (!N || !fs.existsSync(path.join(ROOT, cityPage))) continue;
  const others = CITIES.filter((x) => x[0] !== w).map(([w2, , , p2]) => `<a href="${p2}">${esc(w2)}</a>`).join("・");
  apply(cityPage, {
    title: `${w}の運転代行一覧｜認定${N}社の料金・電話番号を比較｜代行NOW`,
    desc: `${w}（${town}ほか）の運転代行${N}社（福岡県公安委員会認定）を一覧で紹介。空車状況・料金を比較して、そのまま電話できます。`,
    h1: `${w}の運転代行一覧（認定${N}社）`,
    sum: `<p class="intro">${esc(w)}には、福岡県公安委員会の認定を受けた運転代行業者が <b>${N}社</b> あります（${esc(D.asof)}現在・福岡県警察の認定業者一覧より）。<a href="#all">${esc(w)}の業者一覧を見る</a>・<a href="city-fukuoka.html">福岡市の運転代行一覧（${rows.length}社）</a></p>`,
    list: `<div class="sec" id="all">
<h2>${esc(w)}の運転代行 認定業者一覧（${N}社）</h2>
<p>福岡県警察が公表している認定業者一覧（${esc(D.asof)}現在）から、${esc(w)}に営業所がある運転代行業者を並べました。業者名を押すと、その業者のページ（電話番号・料金を掲載している業者はその情報）を開きます。<a href="denwacho-${k}.html">電話帳で見る</a></p>
${ul(L)}
<p class="wt">近くの市：${others}・<a href="city-fukuoka.html">福岡市</a></p>
${SRC}
</div>`,
    ld: itemList(`${w}の運転代行一覧（認定${N}社）`, `https://daikounaw.com/${cityPage}`, L),
    faqQ: `${w}に運転代行業者は何社ありますか？`,
    faqA: `${D.asof}現在、福岡県公安委員会の認定を受けて${w}に営業所がある運転代行業者は${N}社です（福岡県警察の認定業者一覧より）。業者名はこのページの一覧で見られます。`,
    extra: [
      [`${w}で安い運転代行を探すには？`, `初乗り料金だけでなく、深夜割増・迎車料金・高速代を含めた総額で比べるのがおすすめです。福岡市・那珂川市の運転代行40社を調べた距離別の総額は、代行NOWの「福岡市の安い運転代行ランキング」で見られます（2026年9月・自社調べ）。代行なう運転代行は初乗り400円（御願有）、以降1kmごと350円で、高速代は無料です。`],
      [`${w}で運転代行を呼ぶときに伝えることは？`, `今いる場所（お店の名前や近くの目印）、帰り先、車の種類、乗る人数を伝えるとスムーズです。この一覧から業者を選んで電話するか、代行NOWの地図から呼べます。`],
    ],
  });
}

// ---------- 電話帳から一覧ページへのリンク ----------
function link(file, before, html) {
  const P = path.join(ROOT, file);
  if (!fs.existsSync(P)) return;
  let s = fs.readFileSync(P, "utf8");
  s = s.replace(/<!--CITYLINK-->[\s\S]*?<!--\/CITYLINK-->\n?/, "");
  if (!s.includes(before)) { console.log(file + " 目印なし（スキップ）"); return; }
  s = s.replace(before, `<!--CITYLINK-->${html}<!--/CITYLINK-->\n` + before);
  fs.writeFileSync(P, s);
  console.log(file + " link ok");
}
for (const [w, k, , cityPage] of WARDS) {
  link(`denwacho-fukuoka-${k}.html`, '<div class="sec">\n<h2>福岡地区のほかの地域</h2>',
    `<p class="note"><a href="${cityPage}" style="color:var(--yel)">${esc(w)}の運転代行一覧（空車・料金で比較） ›</a>　<a href="city-fukuoka.html" style="color:var(--yel)">福岡市の運転代行一覧（${rows.length}社） ›</a></p>`);
}
for (const [w, k, , cityPage] of CITIES) {
  link(`denwacho-${k}.html`, '<div class="sec">\n<h2>福岡地区のほかの地域</h2>',
    `<p class="note"><a href="${cityPage}" style="color:var(--yel)">${esc(w)}の運転代行一覧（空車・料金で比較） ›</a>　<a href="city-fukuoka.html" style="color:var(--yel)">福岡市の運転代行一覧 ›</a></p>`);
}
link("denwacho.html", '<div class="sec">\n<h2>地域から探す</h2>',
  `<p class="note"><a href="city-fukuoka.html" style="color:var(--yel)">福岡市の運転代行一覧（認定${rows.length}社を区別に） ›</a>　<a href="yasui-fukuoka.html" style="color:var(--yel)">福岡市の安い運転代行ランキング ›</a></p>`);

// ---------- 福岡県の運転代行を探す（area.html）：社数のよくある質問 ----------
{
  const P = path.join(ROOT, "area.html");
  if (fs.existsSync(P)) {
    let s = fs.readFileSync(P, "utf8");
    const total = D.rows.length, nF = rows.length;
    const cnt = (a) => D.rows.filter((r) => r.area === a).length;
    const qa = [
      ["福岡県に運転代行業者は何社ありますか？", `${D.asof}現在、福岡県公安委員会の認定を受けた運転代行業者は${total}社です（福岡県警察の認定業者一覧より）。地域ごとの業者は運転代行の電話帳で見られます。`],
      ["福岡市と近くの市には何社ありますか？", `${D.asof}現在、福岡市に営業所がある認定業者は${nF}社、那珂川市${cnt("那珂川市")}社、春日市${cnt("春日市")}社、大野城市${cnt("大野城市")}社、太宰府市${cnt("太宰府市")}社です（福岡県警察の認定業者一覧より）。`],
    ];
    const faq = { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: qa.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) };
    const ldb = `<!--AREAFAQLD--><script type="application/ld+json">\n${JSON.stringify(faq)}\n</script><!--/AREAFAQLD-->`;
    const html = `<!--AREAFAQ--><div class="sec">\n<h2>よくあるご質問</h2>\n${qa.map(([q, a]) => `<h3>${esc(q)}</h3><p>${esc(a)}</p>`).join("")}\n<p><a href="city-fukuoka.html">福岡市の運転代行一覧（${nF}社）</a>・<a href="denwacho.html">運転代行の電話帳（${total}社）</a></p>\n</div><!--/AREAFAQ-->\n`;
    s = s.replace(/<!--AREAFAQLD-->[\s\S]*?<!--\/AREAFAQLD-->\n?/, "").replace(/<!--AREAFAQ-->[\s\S]*?<!--\/AREAFAQ-->\n?/, "");
    if (s.includes('<link rel="canonical"') && s.includes('<div class="biz">')) {
      s = s.replace('<link rel="canonical"', ldb + "\n" + '<link rel="canonical"');
      s = s.replace('<div class="biz">', html + '<div class="biz">');
      fs.writeFileSync(P, s);
      console.log("area.html faq ok");
    } else console.log("area.html 目印なし（スキップ）");
  }
}
