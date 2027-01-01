#!/usr/bin/env python3
"""運転代行の電話帳から、業者1社ごとのページ（gyosha-認定番号.html）を作る。

使い方: python3 tools/make_gyosha.py
- denwacho-*.html の業者一覧を読み取り、1社1ページを作る（代行ナビの業者詳細ページと同じ考え方）
- 電話帳の業者名を、その業者のページへのリンクにする
- sitemap.xml に追加する
何度実行しても同じ結果になる。
"""
import glob, html, json, os, re, urllib.parse

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)

CO_RE = re.compile(
    r'<div class="co"><div class="nm">(?:<a href="gyosha-\d+\.html">)?(.*?)(?:</a>)?</div>\n'
    r'<div class="sub">(.*?)｜認定番号 第(\d+)号((?:｜[^<]*)?)</div>')


def read(f):
    with open(f, encoding="utf-8") as fh:
        return fh.read()


def write(f, s):
    with open(f, "w", encoding="utf-8") as fh:
        fh.write(s)


def q(s):
    return urllib.parse.quote(s)


# 1. 電話帳から業者を集める
ops = {}      # 番号 -> dict
by_page = {}  # 電話帳ページ -> [番号]
for f in sorted(glob.glob("denwacho-*.html")):
    s = read(f)
    city = re.search(r'<div class="cnt">(.*?)　\d+社</div>', s)
    if not city:
        continue
    city = city.group(1)
    nums = []
    for m in CO_RE.finditer(s):
        name, sub, num = html.unescape(m.group(1)), html.unescape(m.group(2)), m.group(3)
        ops.setdefault(num, {"name": name, "city": sub, "num": num, "page": f, "pcity": city})
        nums.append(num)
    by_page[f] = nums

tpl = read("denwacho-kasuga.html")
head_style = re.search(r"<style>[\s\S]*?</style>", tpl).group(0)
info = re.search(r'<div class="info">[\s\S]*?</div>\n<div class="note">[\s\S]*?</div>', tpl).group(0)
# 電話帳プラスの案内は春日市向けのリンクなので、業者ページには入れない
info = re.sub(r'\n<p class="plus-link".*?</p>', "", info)

EXTRA_CSS = """<style>
.dt{width:100%;border-collapse:collapse;margin:6px 0 16px;font-size:14px}
.dt th,.dt td{text-align:left;padding:11px 8px;border-bottom:1px solid var(--line);vertical-align:top}
.dt th{width:32%;color:var(--tx2);font-weight:700;font-size:12.5px}
.dt td{font-weight:700}
</style>"""


def page(o):
    name, city, num = o["name"], o["city"], o["num"]
    e = html.escape
    L = LISTED.get(num)
    R = REG.get(num)
    url = "https://daikounaw.com/gyosha-%s.html" % num
    if L or num == OWN:
        title = "%s｜%sの運転代行 料金・電話番号｜代行NOW" % (name, city)
    elif R:
        title = "%s｜%sの運転代行 %s電話番号%s｜代行NOW" % (name, city, "料金・" if R["fare"] else "", "・営業時間" if R["hours"] else "")
    else:
        title = "%s｜%sの運転代行（認定 第%s号）｜代行NOW" % (name, city, num)
    desc = ("%sは%sに営業所がある運転代行業者です（福岡県公安委員会認定 第%s号）。"
            "電話番号・場所の調べ方と、%sのほかの運転代行業者を掲載しています。") % (name, city, num, city)
    if L:
        desc = desc.replace("電話番号・場所の調べ方と、", "電話番号・料金・営業時間と、")
    elif R:
        desc = desc.replace("電話番号・場所の調べ方と、", "電話番号%s%sと、" % ("・営業時間" if R["hours"] else "", "・料金" if R["fare"] else ""))
    same = [n for n in by_page[o["page"]] if n != num]
    same_html = "".join('<a href="gyosha-%s.html">%s</a>' % (n, e(ops[n]["name"])) for n in same)
    crumb_ld = ('{"@context":"https://schema.org","@type":"BreadcrumbList","itemListElement":['
                '{"@type":"ListItem","position":1,"name":"ナウページ","item":"https://daikounaw.com/nowpage.html"},'
                '{"@type":"ListItem","position":2,"name":"運転代行の電話帳 福岡県版","item":"https://daikounaw.com/denwacho.html"},'
                '{"@type":"ListItem","position":3,"name":"%s","item":"https://daikounaw.com/%s"},'
                '{"@type":"ListItem","position":4,"name":"%s","item":"%s"}]}') % (
        e(o["pcity"]), o["page"], e(name), url)
    biz = {"@context": "https://schema.org", "@type": "LocalBusiness", "@id": url + "#business",
           "name": name, "url": url, "description": "%sに営業所がある運転代行業者（福岡県公安委員会認定 第%s号）" % (city, num),
           "address": {"@type": "PostalAddress", "addressRegion": "福岡県", "addressLocality": city.replace("福岡県", ""), "addressCountry": "JP"},
           "identifier": {"@type": "PropertyValue", "propertyID": "福岡県公安委員会 運転代行業 認定番号", "value": "第%s号" % num}}
    if L or R:
        biz["telephone"] = (L or R)["tel"]
    elif num == OWN:
        biz["telephone"] = "050-1724-3179"
        biz["sameAs"] = ["https://dnud.jp/"]
    biz_ld = json.dumps(biz, ensure_ascii=False, separators=(",", ":"))
    cp = CITY_PAGES.get(city)
    city_html = ""
    if cp:
        city_html = '<a href="%s">%sの運転代行一覧（空車・料金）›</a>　' % (cp, e(city))
    if city.startswith("福岡市") and cp != "city-fukuoka.html":
        city_html += '<a href="city-fukuoka.html">福岡市の運転代行一覧 ›</a>　'
    if cp:
        city_html += '<a href="yasui-fukuoka.html">福岡市の安い運転代行ランキング ›</a>　'
    tel_q = "https://www.google.com/search?q=" + q("%s %s 運転代行 電話番号" % (name, city))
    map_q = "https://www.google.com/maps/search/" + q("%s %s" % (name, city))
    tel_a = ('<a href="%s" target="_blank" rel="noopener">電話番号を調べる</a>' % tel_q if not (L or R) else
             '<a class="tel" href="tel:%s" data-co="%s">電話する</a>' % ((L or R)["tel"], (L or R)["company_id"]))
    return f"""<!DOCTYPE html>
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
<meta property="og:type" content="article">
<meta property="og:url" content="{url}">
<link rel="canonical" href="{url}">
<script type="application/ld+json">
{crumb_ld}
</script>
<script type="application/ld+json">
{biz_ld}
</script>
{head_style}
{EXTRA_CSS}
<script src="/calltrack.js" defer></script>
<script src="/touroku.js" defer></script>
</head>
<body>
<div class="wrap">
<div class="top">
  <a class="back" href="{o['page']}">← {e(o['pcity'])}の電話帳</a>
  <div class="brand">ナウ<span>ページ</span>　運転代行の電話帳</div>
</div>
<div class="crumb"><a href="nowpage.html">ナウページ</a> ＞ <a href="denwacho.html">運転代行の電話帳</a> ＞ <a href="{o['page']}">{e(o['pcity'])}</a> ＞ {e(name)}</div>
<div class="cover">
  <div class="ed">運転代行の電話帳　福岡県版</div>
  <h1 class="sm">{e(name)}</h1>
  <p>{e(city)}に営業所がある、福岡県公安委員会認定の運転代行業者です。</p>
</div>
<div class="sec">
<h2>基本情報</h2>
<table class="dt">
<tr><th>業者名</th><td>{e(name)}</td></tr>
<tr><th>営業所の所在地</th><td>{e(city)}</td></tr>
<tr><th>認定番号</th><td>福岡県公安委員会 第{num}号</td></tr>
{o.get('rows') or listed_rows(L) or reg_rows(R) or DEFAULT_ROWS}
</table>
<div class="acts">{tel_a}<a href="{map_q}" target="_blank" rel="noopener">地図で探す</a></div>
</div>
<div class="sec">
<h2>{e(o['pcity'])}のほかの運転代行</h2>
<div class="chips">{same_html or '<span>ほかの掲載業者はありません</span>'}</div>
<p>{city_html}<a href="{o['page']}">{e(o['pcity'])}の運転代行 電話帳を見る ›</a>　<a href="denwacho.html">福岡県のすべての地域を見る ›</a></p>
</div>
{info}
</div>
</body>
</html>
"""


CITY_PAGES = {"福岡市中央区": "city-chuo.html", "福岡市博多区": "city-hakataku.html", "福岡市東区": "city-higashi.html",
              "福岡市南区": "city-minami.html", "福岡市早良区": "city-sawara.html", "福岡市城南区": "city-jonan.html",
              "福岡市西区": "city-nishi.html", "那珂川市": "city-nakagawa.html", "春日市": "city-kasuga.html",
              "大野城市": "city-onojo.html", "太宰府市": "city-dazaifu.html"}

DEFAULT_ROWS = """<tr><th>電話番号</th><td>未掲載（業者の方からのご連絡で掲載します）</td></tr>
<tr><th>料金・営業時間</th><td>未掲載（各業者へご確認ください）</td></tr>"""

# 業者さんから連絡をもらって載せている情報（無料掲載）。電話帳の地域ページは scripts/build-daikou.mjs が同じファイルを読む
with open("data/daikou/listed.json", encoding="utf-8") as fh:
    LISTED = json.load(fh)
# 代行NOWに登録している業者の電話番号・営業時間・料金（companies の登録内容の写し）。検索エンジンが最初のHTMLで読めるようにする
with open("data/daikou/registered.json", encoding="utf-8") as fh:
    REG = {k: v for k, v in json.load(fh).items() if k not in LISTED}


def reg_rows(R):
    if not R:
        return ""
    e = html.escape
    # company_id が空の業者は代行NOWに未登録で、業者の方から連絡をもらって電話番号だけ載せている
    return ('<tr><th>電話番号</th><td data-reg="tel"><a href="tel:%s" data-co="%s" style="color:inherit">%s</a>%s</td></tr>\n'
            '<tr><th>営業時間</th><td data-reg="hours">%s</td></tr>\n'
            '<tr><th>料金</th><td data-reg="fare">%s</td></tr>') % (
        R["tel"], R["company_id"], R["tel"], "（代行NOWに登録）" if R["company_id"] else "（業者の方からのご連絡で掲載）",
        e(R["hours"] or "未掲載（業者へご確認ください）"), e(R["fare"] or "未掲載（業者へご確認ください）"))


def listed_rows(L):
    if not L:
        return ""
    e = html.escape
    return ('<tr><th>電話番号</th><td><a href="tel:%s" data-co="%s" style="color:inherit">%s</a></td></tr>\n'
            '<tr><th>営業時間</th><td>%s</td></tr>\n'
            '<tr><th>初乗り料金</th><td>%s</td></tr>\n'
            '<tr><th>追加料金</th><td>%s</td></tr>\n'
            '<tr><th>対応エリア</th><td>%s</td></tr>\n'
            '<tr><th>料金の決まり</th><td>%s</td></tr>') % (
        L["tel"], L["company_id"], L["tel"], e(L["hours"]), e(L["fare"].replace("初乗り", "")), e(L["per_km"]),
        e(L["area"]), "<br>".join(e(x) for x in L["notes"]))

# 掲載元の代行なう運転代行（電話帳の一覧には入っていないため、ここで追加）
OWN = "901131"
if OWN not in ops:
    ops[OWN] = {"name": "代行なう運転代行", "city": "那珂川市", "num": OWN,
                "page": "denwacho-nakagawa.html", "pcity": "那珂川市",
                "rows": '''<tr><th>電話番号</th><td><a href="tel:050-1724-3179" style="color:inherit">050-1724-3179</a>（21:00〜翌6:00、金・土は翌7:00まで）</td></tr>
<tr><th>営業時間</th><td>24時間・年中無休（電話受付時間外はサイトからご依頼ください）</td></tr>
<tr><th>初乗り料金</th><td>400円（御願有＝アンケートへのご協力をお願いしています）</td></tr>
<tr><th>追加料金</th><td>1kmごと350円／20km超は1kmごと300円</td></tr>
<tr><th>その他</th><td>高速代無料・深夜割増なし・迎車料金なし／福岡エリア最安保証</td></tr>
<tr><th>対応エリア</th><td>福岡市全域・春日市・那珂川市・大野城市・太宰府市ほか</td></tr>
<tr><th>公式サイト</th><td><a href="https://dnud.jp/" style="color:inherit">https://dnud.jp/</a></td></tr>'''}
    by_page.setdefault("denwacho-nakagawa.html", []).insert(0, OWN)

# 2. 業者ページを書く
for o in ops.values():
    write("gyosha-%s.html" % o["num"], page(o))

# 3. 電話帳の業者名をリンクにする
for f in by_page:
    s = read(f)
    s2 = CO_RE.sub(lambda m: '<div class="co"><div class="nm"><a href="gyosha-%s.html">%s</a></div>\n<div class="sub">%s｜認定番号 第%s号%s</div>'
                   % (m.group(3), m.group(1), m.group(2), m.group(3), m.group(4)), s)
    if ".co .nm a{" not in s2:
        s2 = s2.replace("</style>", ".co .nm a{color:inherit;text-decoration:none;border-bottom:1px solid var(--line)}\n</style>", 1)
    if s2 != s:
        write(f, s2)

# 4. sitemap.xml
s = read("sitemap.xml")
s = re.sub(r"\n  <!-- gyosha -->[\s\S]*?<!-- /gyosha -->", "", s)
block = "\n  <!-- gyosha -->\n" + "".join(
    "  <url><loc>https://daikounaw.com/gyosha-%s.html</loc><changefreq>monthly</changefreq><priority>0.5</priority></url>\n" % n
    for n in sorted(ops)) + "  <!-- /gyosha -->"
s = s.replace("\n</urlset>", block + "\n</urlset>")
write("sitemap.xml", s)
print("業者ページ: %d件" % len(ops))

# 5. 電話帳プラスの案内ページと、電話帳からのリンクを作り直す（build-daikou.mjs で電話帳を作り直すとリンクが消えるため）
import subprocess, sys
subprocess.run([sys.executable, "tools/make_denwacho_plus.py"], check=True)
