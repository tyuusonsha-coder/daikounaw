#!/usr/bin/env python3
"""「代行ナビ 掲載 料金」「代行ナビ求人」「代行ナビアプリ」で検索する人向けのページを3つ作る。
使い方: python3 tools/make_navi_pages.py（何度実行しても同じ結果）
代行ナビについては、公開されている事実だけを書く。提携しているように見える書き方はしない。
"""
import html, json, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
guide = open("guide.html", encoding="utf-8").read()
STYLE = re.search(r"<style>[\s\S]*?</style>", guide).group(0)
NOTE = ('<p style="font-size:11.5px;color:var(--muted)">代行NOWは代行ナビ（株式会社ヒラコー運営）とは関係のない別のサービスです。'
        '代行ナビの内容は、公開されている情報をもとに記載しています（2026年12月時点）。最新の内容は代行ナビの公式サイトでご確認ください。'
        '代行NOWの運営者は、福岡県公安委員会の認定を受けた運転代行業者（代行なう運転代行・第901131号）も営んでいます。</p>')


def build(fname, title, desc, crumb, h1, sub, intro, body, faqs):
    e = html.escape
    url = "https://daikounaw.com/" + fname
    faq_ld = {"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [
        {"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": re.sub(r"<[^>]+>", "", a)}} for q, a in faqs]}
    crumb_ld = {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
        {"@type": "ListItem", "position": 1, "name": "代行NOW", "item": "https://daikounaw.com/"},
        {"@type": "ListItem", "position": 2, "name": crumb, "item": url}]}
    faq_html = "".join("<h3>%s</h3><p>%s</p>" % (e(q), a) for q, a in faqs)
    return f"""<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{e(title)}</title>
<meta name="description" content="{e(desc)}">
<meta name="theme-color" content="#0B1220">
<meta property="og:site_name" content="代行NOW">
<meta property="og:title" content="{e(title)}">
<meta property="og:description" content="{e(desc)}">
<meta property="og:type" content="article">
<meta property="og:url" content="{url}">
<link rel="canonical" href="{url}">
<script type="application/ld+json">
{json.dumps(crumb_ld, ensure_ascii=False)}
</script>
<script type="application/ld+json">
{json.dumps(faq_ld, ensure_ascii=False)}
</script>
{STYLE}
<style>
.sec h3{{font-size:15px;font-weight:800;margin:20px 0 6px;color:var(--amber)}}
.cta{{display:block;text-align:center;text-decoration:none;background:var(--amber);color:#241400;border-radius:14px;padding:17px;margin:22px 0 10px;font-size:16px;font-weight:800}}
</style>
</head>
<body>
<div class="wrapx">
<div class="crumb"><a href="index.html">代行NOW</a> ＞ {e(crumb)}</div>
<div class="bar" style="border-bottom:0">
  <h1>{h1}</h1>
  <p>{sub}</p>
</div>
<p class="intro">{intro}</p>
<div class="sec">
{body}
<h2 id="faq">よくあるご質問</h2>
{faq_html}
<p><a href="keisai-ryoukin.html">運転代行の掲載料金 ›</a>　<a href="kyujin-sagashikata.html">運転代行の求人の探し方 ›</a>　<a href="app-hikaku.html">運転代行アプリの比較 ›</a>　<a href="guide.html">運転代行の比較ガイド ›</a></p>
{NOTE}
</div>
</div>
</body>
</html>
"""


PAGES = []

# 1. 掲載料金（業者向け）
PAGES.append(("keisai-ryoukin.html",
  "運転代行の掲載サイト 料金比較｜代行ナビの掲載料金を調べている業者様へ｜代行NOW",
  "運転代行業者向け。代行ナビなど運転代行の掲載サイトを選ぶときに比べたい項目（月額料金・成約手数料・表示順）と、代行NOWの料金（先着30社は登録から1年間無料）をまとめました。",
  "運転代行の掲載料金",
  "運転代行の掲載料金<br>掲載サイトの選び方",
  "代行ナビの掲載料金を調べている業者様へ｜代行NOW",
  "「代行ナビ 掲載 料金」で調べている運転代行業者の方へ。運転代行の掲載サイトを選ぶときに比べたい項目と、代行NOWの料金をまとめました。代行NOWは<b>先着30社まで、登録から1年間すべて無料</b>です。",
  """<h2>掲載サイトを比べるときの5つのポイント</h2>
<table><thead><tr><th>項目</th><th>確認すること</th></tr></thead><tbody>
<tr><td>月額料金</td><td>毎月いくらかかるか。無料プランがあるか</td></tr>
<tr><td>成約手数料</td><td>予約1件ごとに手数料がかかるか。自社で受けた電話にもかかるか</td></tr>
<tr><td>表示順</td><td>一覧の何番目に出るか。上位表示が有料かどうか</td></tr>
<tr><td>予約の受け方</td><td>電話だけか、サイトから直接予約が入るか</td></tr>
<tr><td>解約</td><td>違約金や最低契約期間があるか</td></tr>
</tbody></table>
<div class="box">代行ナビの掲載料金は、<b>代行ナビへ直接お問い合わせ</b>ください。料金を比べるときは、上の5つのポイントを同じ条件で確認すると違いが分かりやすくなります。</div>

<h2>代行NOWの料金</h2>
<table><thead><tr><th>プラン</th><th>月額</th><th>成約手数料</th></tr></thead><tbody>
<tr><td><b>先着30社</b></td><td><b>登録から1年間0円</b></td><td><b>0円</b></td></tr>
<tr><td>フリー</td><td>0円</td><td>1件330円</td></tr>
<tr><td>スタンダード</td><td>5,500円</td><td>1件110円</td></tr>
<tr><td>プロ</td><td>16,500円</td><td>0円</td></tr>
</tbody></table>
<p>表示はすべて税込です。成約手数料は、代行NOWのサイト経由で予約が成立した件数だけにかかります。自社で受けた電話予約にはかかりません。先着30社は導入設定費33,000円もずっと無料です。無料期間が終わる1か月以上前にお知らせし、続けるかどうかを選べます。違約金はありません。詳しくは<a href="ryoukin.html">料金ページ</a>をご覧ください。</p>
<div class="box">あわせて、福岡県の認定業者330社を載せた<a href="denwacho.html">運転代行の電話帳</a>にも御社のページがあります。電話番号・料金・営業時間の掲載は無料です。</div>
<p><a class="cta" href="touroku.html">無料で業者登録する</a></p>""",
  [("代行ナビと代行NOWの両方に掲載できますか？", "はい、できます。代行NOWには掲載先を1つに限る決まりはありません。"),
   ("代行NOWの掲載は本当に無料ですか？", "先着30社までの業者さまは、登録した日から1年間、月額料金・成約手数料がすべて0円です。お客様の利用料はいつでも無料です。"),
   ("代行ナビの掲載料金はいくらですか？", "代行ナビの掲載料金は、代行ナビへ直接お問い合わせください。"),
   ("代行NOWの一覧の表示順はどう決まりますか？", "無料期間中は、登録の早い順です。上位表示などの有料オプションは無料期間中は受け付けていません。")]))

# 2. 求人の探し方
PAGES.append(("kyujin-sagashikata.html",
  "運転代行の求人の探し方｜代行ナビ求人を探している方へ（福岡）｜代行NOW",
  "運転代行ドライバー・随伴ドライバーの求人の探し方をまとめました。求人ナウ（福岡県の運転代行会社330社を市町村別に掲載）、求人サイト、ハローワーク、運転代行会社への直接の問い合わせまで。",
  "運転代行の求人の探し方",
  "運転代行の求人の探し方",
  "代行ナビ求人を探している方へ｜福岡県版",
  "運転代行ドライバーや随伴ドライバーの仕事を探している方へ。代行ナビは運転代行を探すための検索サイトです。このページでは、運転代行の<b>求人</b>を探す方法をまとめました。",
  """<h2>求人を探す4つの方法</h2>
<table><thead><tr><th>方法</th><th>特徴</th></tr></thead><tbody>
<tr><td><a href="kyujin.html">求人ナウ</a></td><td>福岡県の運転代行会社330社を市町村ごとに掲載。家の近くの会社が分かります</td></tr>
<tr><td>求人サイト（Indeedなど）</td><td>求人を出している会社がまとめて見られます</td></tr>
<tr><td>ハローワーク</td><td>窓口で相談しながら探せます</td></tr>
<tr><td>会社に直接問い合わせる</td><td><a href="denwacho.html">運転代行の電話帳</a>で近くの会社を探して、募集があるか聞く方法です。求人を出していない会社でも、人手が足りないことがあります</td></tr>
</tbody></table>

<h2>運転代行の仕事と必要な免許</h2>
<p>運転代行の仕事は、お客様の車を運転して自宅まで送る「代行運転」と、その車を後ろから追いかけて運転者を乗せて帰る「随伴車」の2つです。お客様の車を運転するには<b>普通第二種免許</b>が必要です。随伴車は普通免許で運転できます。仕事は夜の時間帯が中心です。</p>

<h2>ドライバー募集中（PR）</h2>
<div class="box"><b>代行なう運転代行</b>（那珂川市・福岡県公安委員会認定 第901131号）<br>
夜21時〜翌6時・副業OK。普通免許で随伴車からスタートでき、二種免許は取得を支援します。完全歩合（純利益の40%）・業務委託。福岡市・福岡市近郊。<br>
<a href="kyujin.html">求人ナウで募集要項を見る ›</a></div>""",
  [("代行ナビで求人は探せますか？", "代行ナビは運転代行を呼びたい人が業者を探すための検索サイトです。求人を探すときは、求人ナウや求人サイト、ハローワークをご利用ください。"),
   ("普通免許だけでも働けますか？", "随伴車のドライバーは普通免許で働けます。お客様の車を運転するには普通第二種免許が必要です。"),
   ("副業でもできますか？", "夜の仕事が中心なので、副業で働く人もいます。条件は会社によって違うので、応募する会社にご確認ください。")]))

# 3. アプリの比較
PAGES.append(("app-hikaku.html",
  "運転代行アプリの比較｜代行ナビアプリと代行NOW（福岡）｜代行NOW",
  "運転代行を呼べるアプリの違いをまとめました。代行ナビアプリ（近くの業者を一覧で探して電話）と、代行NOW（地図でタップして呼ぶ・料金が先にわかる・インストール不要）の比較。福岡市・福岡市近郊。",
  "運転代行アプリの比較",
  "運転代行アプリの比較",
  "代行ナビアプリと代行NOW｜福岡",
  "運転代行を呼べるアプリは、しくみが大きく2つに分かれます。<b>近くの業者を一覧から選んで電話する</b>タイプと、<b>地図で場所を決めて、その場で呼ぶ</b>タイプです。代行ナビアプリと代行NOWを例に、違いをまとめました。",
  """<h2>2つのアプリの違い</h2>
<table><thead><tr><th></th><th>代行ナビアプリ</th><th>代行NOW</th></tr></thead><tbody>
<tr><td>しくみ</td><td>近くの業者を一覧で表示し、選んだ業者に依頼する</td><td>地図で迎えの場所をタップして、その場で呼ぶ</td></tr>
<tr><td>料金</td><td>業者ごとに確認</td><td>行き先を入れると、呼ぶ前に料金の目安がわかる</td></tr>
<tr><td>インストール</td><td>App Store / Google Playから</td><td>不要（スマホのブラウザで開くだけ）</td></tr>
<tr><td>対応エリア</td><td>全国</td><td>福岡市・福岡市近郊</td></tr>
<tr><td>利用料</td><td>無料</td><td>無料</td></tr>
</tbody></table>
<div class="box">いつも使う業者が決まっていない方や、旅行先・出張先で探す方は<b>一覧タイプ</b>が便利です。福岡で、料金を先に知ってすぐ呼びたい方は<b>地図タイプ</b>が便利です。</div>
<p><a class="cta" href="index.html">代行NOWで今すぐ呼ぶ（インストール不要）</a></p>

<h2>呼ぶ前に確認したいこと</h2>
<p>どのアプリで呼ぶ場合も、業者が<b>公安委員会の認定</b>を受けているか確認しましょう。認定業者は認定番号を持っています。福岡県の認定業者は<a href="denwacho.html">運転代行の電話帳</a>で確認できます。追加料金（深夜料金・迎車料金・待ち時間料金など）は<a href="guide.html">運転代行の比較ガイド</a>にまとめています。</p>""",
  [("代行NOWはアプリのインストールが必要ですか？", "必要ありません。スマホのブラウザでdaikounaw.comを開くだけで使えます。ホーム画面に追加すると、アプリのように開けます。"),
   ("代行ナビアプリと代行NOWは同じ会社ですか？", "違います。代行NOWは代行ナビとは関係のない別のサービスです。"),
   ("福岡以外でも代行NOWで呼べますか？", "代行NOWの対応エリアは福岡市・福岡市近郊です。ほかの地域では、各地の運転代行業者へ直接ご依頼ください。")]))

for p in PAGES:
    with open(p[0], "w", encoding="utf-8") as fh:
        fh.write(build(*p))

# 比較ガイドから3ページへリンク
g = open("guide.html", encoding="utf-8").read()
LINKS = ('<p class="navi-links"><a href="keisai-ryoukin.html">運転代行の掲載料金（業者向け） ›</a>　'
         '<a href="kyujin-sagashikata.html">運転代行の求人の探し方 ›</a>　<a href="app-hikaku.html">運転代行アプリの比較 ›</a></p>\n')
if 'class="navi-links"' not in g:
    mark = '<p style="font-size:11.5px;color:var(--muted)">このガイドは'
    assert g.count(mark) == 1
    g = g.replace(mark, LINKS + mark)
    open("guide.html", "w", encoding="utf-8").write(g)

# sitemap.xml
s = open("sitemap.xml", encoding="utf-8").read()
s = re.sub(r"\n  <!-- navi-pages -->[\s\S]*?<!-- /navi-pages -->", "", s)
block = "\n  <!-- navi-pages -->\n" + "".join(
    "  <url><loc>https://daikounaw.com/%s</loc><changefreq>monthly</changefreq><priority>0.7</priority></url>\n" % p[0]
    for p in PAGES) + "  <!-- /navi-pages -->"
s = s.replace("\n</urlset>", block + "\n</urlset>")
open("sitemap.xml", "w", encoding="utf-8").write(s)
print("作成:", ", ".join(p[0] for p in PAGES))
