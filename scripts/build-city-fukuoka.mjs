// 福岡市の運転代行一覧（city-fukuoka.html）に、県警の認定業者一覧から福岡市の業者を区別で書き込む。
// 検索エンジンが最初のHTMLで業者名を読めるようにするため。毎月の電話帳更新のあとに動かす。
// 使い方: node scripts/build-city-fukuoka.mjs
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const FILE = path.join(ROOT, "city-fukuoka.html");
const D = JSON.parse(fs.readFileSync(path.join(ROOT, "data/daikou/fukuoka.json"), "utf8"));
const OWN = "901131";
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
const N = rows.length;
const by = (w) => rows.filter((r) => r.area === w);
const has = (n) => fs.existsSync(path.join(ROOT, `gyosha-${n}.html`));

const sum = `<!--CITYSUM--><p class="intro">福岡市には、福岡県公安委員会の認定を受けた運転代行業者が <b>${N}社</b> あります（${esc(D.asof)}現在・福岡県警察の認定業者一覧より）。区ごとの内訳：${WARDS.map(([w, k]) => `<a href="#ward-${k}">${esc(w.replace("福岡市", ""))}${by(w).length}社</a>`).join("・")}</p><!--/CITYSUM-->`;

const lists = WARDS.map(([w, k, town, cityPage]) => {
  const L = by(w);
  const lis = L.map((r) => {
    const nm = has(r.nintei) ? `<a href="gyosha-${r.nintei}.html">${esc(r.name)}</a>` : esc(r.name);
    const tag = r.nintei === OWN ? ' <span class="own">運営会社</span>' : "";
    return `<li>${nm}${tag}<span>第${r.nintei}号</span></li>`;
  }).join("");
  return `<h3 id="ward-${k}">${esc(w)}の運転代行（${L.length}社）</h3><p class="wt">${esc(town)}ほか｜<a href="${cityPage}">${esc(w.replace("福岡市", ""))}の空車・料金を見る</a>｜<a href="denwacho-fukuoka-${k}.html">電話帳で見る</a></p><ul class="wl">${lis}</ul>`;
}).join("\n");
const list = `<!--CITYLIST--><div class="sec" id="all">
<h2>福岡市の運転代行 認定業者一覧（区別・${N}社）</h2>
<p>福岡県警察が公表している認定業者一覧（${esc(D.asof)}現在）から、福岡市内に営業所がある運転代行業者を区ごとに並べました。業者名を押すと、その業者のページ（電話番号・料金を掲載している業者はその情報）を開きます。</p>
${lists}
<p class="src">出典：<a href="${esc(D.source)}" rel="nofollow noopener" target="_blank">福岡県警察 運転代行業者一覧</a>。営業所の所在地で区分けしています。営業エリアは業者ごとに違うため、ご利用前に各業者へご確認ください。</p>
</div><!--/CITYLIST-->`;

const itemList = {
  "@context": "https://schema.org", "@type": "ItemList",
  name: `福岡市の運転代行一覧（認定${N}社）`,
  url: "https://daikounaw.com/city-fukuoka.html",
  numberOfItems: N,
  itemListElement: rows.map((r, i) => ({ "@type": "ListItem", position: i + 1, name: r.name, url: `https://daikounaw.com/gyosha-${r.nintei}.html` })),
};
const ld = `<!--CITYLD--><script type="application/ld+json">\n${JSON.stringify(itemList)}\n</script><!--/CITYLD-->`;

const title = `福岡市の運転代行一覧｜認定${N}社の料金・電話番号を区別に比較｜代行NOW`;
const desc = `福岡市の運転代行${N}社（福岡県公安委員会認定）を区別に一覧で紹介。中洲・天神・博多ほか福岡市全域の空車状況・料金相場・安い順・電話番号を比較して、そのまま電話できます。`;

let s = fs.readFileSync(FILE, "utf8");
const put = (re, val, label) => { if (!re.test(s)) throw new Error("見つからない: " + label); s = s.replace(re, val); };
put(/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`, "title");
put(/<meta name="description" content="[^"]*">/, `<meta name="description" content="${esc(desc)}">`, "description");
put(/<meta property="og:title" content="[^"]*">/, `<meta property="og:title" content="${esc(title)}">`, "og:title");
put(/<meta property="og:description" content="[^"]*">/, `<meta property="og:description" content="${esc(desc)}">`, "og:description");
put(/<h1>[^<]*<\/h1>/, `<h1>福岡市の運転代行一覧（認定${N}社）</h1>`, "h1");
put(/<!--CITYSUM-->[\s\S]*?<!--\/CITYSUM-->/, sum, "CITYSUM");
put(/<!--CITYLIST-->[\s\S]*?<!--\/CITYLIST-->/, list, "CITYLIST");
put(/<!--CITYLD-->[\s\S]*?<!--\/CITYLD-->/, ld, "CITYLD");
put(/福岡市に運転代行業者は何社ありますか？","acceptedAnswer":\{"@type":"Answer","text":"[^"]*"/,
  `福岡市に運転代行業者は何社ありますか？","acceptedAnswer":{"@type":"Answer","text":"${D.asof}現在、福岡県公安委員会の認定を受けて福岡市内に営業所がある運転代行業者は${N}社です（福岡県警察の認定業者一覧より）。区ごとの業者はこのページの一覧で見られます。"`, "FAQ count");
put(/<h3>福岡市に運転代行業者は何社ありますか？<\/h3><p>[^<]*<\/p>/,
  `<h3>福岡市に運転代行業者は何社ありますか？</h3><p>${esc(D.asof)}現在、福岡県公安委員会の認定を受けて福岡市内に営業所がある運転代行業者は${N}社です（福岡県警察の認定業者一覧より）。区ごとの業者はこのページの一覧で見られます。</p>`, "FAQ count html");
fs.writeFileSync(FILE, s);
console.log("city-fukuoka.html: " + N + "社");
