#!/usr/bin/env python3
"""電話帳プラス（ナウページ）の業者さま向け案内ページを地域ごとに作る。

使い方: python3 tools/make_denwacho_plus.py
- data/daikou/fukuoka.json（福岡県公安委員会認定の業者一覧）から、業者が載っている地域ごとに
  denwacho-plus-<地域>.html と、まとめの denwacho-plus.html を作る
- 見た目は denwacho.html の CSS をそのまま使う
- denwacho*.html の「運転代行業者の方へ」の枠に、その地域の案内ページへのリンクを入れる（build-daikou.mjs の後に実行）
- sitemap.xml の <!-- denwacho-plus --> 〜 <!-- /denwacho-plus --> を書き換える
何度実行しても同じ結果になる。
"""
import html, json, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
BASE = "https://daikounaw.com/"
LINE = "https://line.me/R/ti/p/@521tfdpi"

d = json.load(open("data/daikou/fukuoka.json", encoding="utf-8"))
ASOF, SRC = d["asof"], d["source"]

def region_of(slug):
    if re.match(r"^fukuoka-|^(kasuga|onojo|nakagawa|chikushino|dazaifu|itoshima|koga|fukutsu|munakata|umi|shime|sasaguri|sue|kasuya|shingu|hisayama)$", slug): return "福岡地区"
    if re.match(r"^kitakyushu-|^(nakama|onga|okagaki|mizumaki|ashiya|yukuhashi|buzen|kanda|miyako|chikujo|koge|yoshitomi)$", slug): return "北九州地区"
    if re.match(r"^(iizuka|nogata|tagawa|kama|kurate|kotake|itoda|fukuchi|keisen|oto|miyawaka|kawara|soeda|kawasaki|akamura)$", slug): return "筑豊地区"
    return "筑後地区"
REGIONS = ["福岡地区", "北九州地区", "筑後地区", "筑豊地区"]
short = lambda n: re.sub(r"^(糟屋郡|遠賀郡|田川郡|鞍手郡|朝倉郡|嘉穂郡|三井郡|八女郡|三潴郡|京都郡|築上郡)", "", n)

areas = {}
for r in d["rows"]:
    a = areas.setdefault(r["slug"], {"slug": r["slug"], "name": r["area"], "n": 0})
    a["n"] += 1
for a in areas.values():
    a["region"] = region_of(a["slug"])
    a["short"] = short(a["name"])
def key(a):
    big = a["slug"].startswith(("fukuoka-", "kitakyushu-"))
    return (REGIONS.index(a["region"]), 0 if big else 1, -a["n"])
AREAS = sorted(areas.values(), key=key)

css = re.search(r"<style>.*?</style>", open("denwacho.html", encoding="utf-8").read(), re.S).group(0)
EXTRA = """<style>
.feat{margin:6px 0 0;padding:0;list-style:none}
.feat li{padding:10px 0 10px 26px;border-bottom:1px solid var(--line);position:relative;font-size:14px;font-weight:700;line-height:1.6}
.feat li::before{content:'✓';position:absolute;left:4px;top:10px;color:var(--yel);font-weight:900}
.feat li small{display:block;color:var(--tx2);font-weight:500;font-size:12.5px}
.price{font-size:34px;font-weight:900;letter-spacing:-.01em;margin:4px 0 0}
.price small{font-size:14px;margin-left:4px}
</style>"""
e = html.escape

def ld(o):
    return '<script type="application/ld+json">' + json.dumps(o, ensure_ascii=False) + "</script>\n"

def page(file, title, desc, crumbs, body):
    url = BASE + file
    crumb_ld = {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
        {"@type": "ListItem", "position": i + 1, "name": n, "item": BASE + f} for i, (n, f) in enumerate(crumbs)]}
    crumb_html = " ＞ ".join(f'<a href="{f}">{e(n)}</a>' for n, f in crumbs[:-1]) + " ＞ " + e(crumbs[-1][0])
    s = f"""<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{e(title)}</title>
<meta name="description" content="{e(desc)}">
<meta name="theme-color" content="#0a0a0e">
<meta property="og:site_name" content="代行NOW">
<meta property="og:title" content="{e(title)}">
<meta property="og:description" content="{e(desc)}">
<meta property="og:type" content="website">
<meta property="og:url" content="{url}">
<link rel="canonical" href="{url}">
{ld(crumb_ld)}{css}
{EXTRA}
<script src="/calltrack.js" defer></script>
</head>
<body>
<div class="wrap">
<div class="top">
  <a class="back" href="denwacho.html">← 運転代行の電話帳</a>
  <div class="brand">ナウ<span>ページ</span>　電話帳プラス</div>
</div>
<div class="crumb">{crumb_html}</div>
{body}
</div>
</body>
</html>
"""
    open(file, "w", encoding="utf-8").write(s)

FEAT = """<ul class="feat">
<li>地域ページの上位枠<small>1地域3社まで。「PR」と表示して、一覧の上に載せます。</small></li>
<li>写真と料金表の掲載<small>初乗り料金や距離ごとの料金を、お客様が電話の前に確かめられます。</small></li>
<li>空車・受付中・受付停止の表示<small>今すぐ行けるかどうかを、一覧で伝えられます。</small></li>
<li>毎月の電話回数レポート<small>電話帳で御社の電話ボタンが押された回数を、毎月お知らせします。</small></li>
</ul>"""
PRICE = """<div class="sec">
<h2>料金</h2>
<div class="price">3,300円<small>／月（税込）</small></div>
<p style="font-size:13px;color:var(--tx2);margin:8px 0 0;line-height:1.8">業者名・認定番号・電話番号・ホームページ・料金・営業時間の掲載は、これまでどおり無料です。代行NOWのスタンダード・プロには電話帳プラスが含まれます。先着30社の業者さまは、電話帳プラスも登録から1年間無料です。受付の開始は、準備ができしだいサイトとLINEでお知らせします。<br><a href="ryoukin.html#denwacho-plus" style="color:var(--yel)">料金ページで詳しく見る ›</a></p>
</div>"""
FOOT = f"""<div class="info">
  <h2>お問い合わせ・お知らせの受け取り</h2>
  <p>電話帳プラスの受付開始のお知らせ、掲載内容の追加・修正のご依頼は、LINEでお気軽にどうぞ。</p>
  <a class="cta" href="{LINE}" target="_blank" rel="noopener">LINEで問い合わせる</a>
</div>
<div class="note">業者数は、福岡県警察「福岡県公安委員会認定 自動車運転代行業者一覧」（{ASOF}現在）をもとに数えています。<a href="{SRC}" target="_blank" rel="noopener" style="color:var(--tx2)">元の一覧（PDF）</a><br>
料金・内容は事前にお知らせのうえ変更することがあります。<br>
運営：合同会社中尊社（代行NOW・代行なう運転代行 第901131号）</div>"""

def chips(cur, region=None):
    out = []
    for rg in REGIONS:
        if region and rg != region: continue
        items = [a for a in AREAS if a["region"] == rg]
        out.append(f'<h3 style="font-size:13px;color:var(--tx2);margin:14px 0 4px">{rg}</h3><div class="chips">' +
                   "".join(f'<a href="denwacho-plus-{a["slug"]}.html"{" class=\"on\"" if a["slug"] == cur else ""}>{e(a["short"])}<b>{a["n"]}</b></a>' for a in items) + "</div>")
    return "".join(out)

files = []
for a in AREAS:
    f = f'denwacho-plus-{a["slug"]}.html'
    nm, n = a["name"], a["n"]
    title = f"{nm}の運転代行業者さまへ｜電話帳プラス（上位表示）のご案内｜ナウページ"
    desc = f"運転代行の電話帳（ナウページ）の{nm}のページには、福岡県公安委員会認定の運転代行業者{n}社が載っています。電話帳プラス（月3,300円・税込）なら、{a['short']}のページの上位枠に御社を「PR」付きで載せられます。"
    body = f"""<div class="cover">
  <div class="ed">運転代行業者さま向けのご案内</div>
  <h1 class="sm">{e(nm)}の<br>運転代行業者さまへ</h1>
  <p>運転代行の電話帳（ナウページ）の{e(nm)}のページには、福岡県公安委員会認定の運転代行業者 <b>{n}社</b> が載っています（{ASOF}現在）。電話帳プラスなら、その一覧の上位枠に御社を載せられます。</p>
</div>
<div class="sec">
<h2>電話帳プラスでできること</h2>
{FEAT}
<p style="font-size:13px;margin:12px 0 0"><a href="denwacho-{a['slug']}.html" style="color:var(--yel)">{e(nm)}の運転代行の電話帳を見る ›</a></p>
</div>
{PRICE}
<div class="sec">
<h2>{a['region']}のほかの地域</h2>
{chips(a['slug'], a['region'])}
<p style="font-size:13px;margin:10px 0 0"><a href="denwacho-plus.html" style="color:var(--yel)">福岡県のすべての地域を見る ›</a></p>
</div>
{FOOT}"""
    page(f, title, desc, [("ナウページ", "nowpage.html"), ("運転代行の電話帳", "denwacho.html"), ("電話帳プラス", "denwacho-plus.html"), (nm, f)], body)
    files.append(f)

total = sum(a["n"] for a in AREAS)
body = f"""<div class="cover">
  <div class="ed">運転代行業者さま向けのご案内</div>
  <h1 class="sm">電話帳プラス</h1>
  <p>運転代行の電話帳（ナウページ）福岡県版には、福岡県公安委員会認定の運転代行業者 <b>{total}社</b> が{len(AREAS)}の地域に分けて載っています（{ASOF}現在）。電話帳プラスは、御社の地域のページで御社を目立たせて載せるオプションです。</p>
</div>
<div class="sec">
<h2>電話帳プラスでできること</h2>
{FEAT}
</div>
{PRICE}
<div class="sec">
<h2>地域ごとのご案内</h2>
{chips(None)}
</div>
{FOOT}"""
page("denwacho-plus.html", "電話帳プラス｜運転代行の電話帳で上位表示（月3,300円）｜ナウページ",
     f"運転代行の電話帳（ナウページ）福岡県版の業者さま向けオプション「電話帳プラス」のご案内。地域ページの上位枠・写真と料金表・空車表示・毎月の電話回数レポートで月3,300円（税込）。",
     [("ナウページ", "nowpage.html"), ("運転代行の電話帳", "denwacho.html"), ("電話帳プラス", "denwacho-plus.html")], body)
files.insert(0, "denwacho-plus.html")

# 電話帳の各ページから案内ページへリンクする
CTA = '<a class="cta" href="%s" target="_blank" rel="noopener">LINEで依頼する</a>' % LINE
def add_link(f, target):
    s = open(f, encoding="utf-8").read()
    s = re.sub(r'\n<p class="plus-link".*?</p>', "", s)
    link = f'\n<p class="plus-link" style="margin:10px 0 0;font-size:13px"><a href="{target}" style="color:var(--yel)">一覧の上位に載せる「電話帳プラス」のご案内 ›</a></p>'
    assert s.count(CTA) == 1, f
    s = s.replace(CTA, CTA + link)
    open(f, "w", encoding="utf-8").write(s)
add_link("denwacho.html", "denwacho-plus.html")
for a in AREAS:
    add_link(f'denwacho-{a["slug"]}.html', f'denwacho-plus-{a["slug"]}.html')

sm = open("sitemap.xml", encoding="utf-8").read()
block = "  <!-- denwacho-plus -->\n" + "".join(
    f"  <url><loc>{BASE}{f}</loc><changefreq>monthly</changefreq><priority>0.5</priority></url>\n" for f in files) + "  <!-- /denwacho-plus -->\n"
if "<!-- denwacho-plus -->" in sm:
    sm = re.sub(r"  <!-- denwacho-plus -->\n.*?  <!-- /denwacho-plus -->\n", lambda m: block, sm, flags=re.S)
else:
    sm = sm.replace("</urlset>", block + "</urlset>")
open("sitemap.xml", "w", encoding="utf-8").write(sm)
print("pages", len(files))
