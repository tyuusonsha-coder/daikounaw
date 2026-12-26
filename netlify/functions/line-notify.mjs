// 受付から90秒たっても受注されていない予約を、グループLINEにお知らせする（1分ごとに実行）
// お客様の名前・電話番号は送らない
const TOKEN = process.env.LINE_CHANNEL_ACCESS_TOKEN || "";
const GROUP = process.env.LINE_GROUP_ID || "";
const SB = "https://kjfmcpwstubgezebmstt.supabase.co/rest/v1/";
const SK = process.env.SUPABASE_ANON_KEY || "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImtqZm1jcHdzdHViZ2V6ZWJtc3R0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzg1ODU3MTksImV4cCI6MjA5NDE2MTcxOX0.GF5QPVI4AUCfIqdmApplwOAEDBoESZTfadi-hbOb7Gs";

// 出発地のカッコ内（お客様メモ・割引表示）はグループに出さない
function place(s) { return String(s || "?").replace(/（.*$/, "").replace(/\(.*$/, "").trim() || "?"; }
function yen(n) { n = Number(n); return isFinite(n) && n > 0 ? n.toLocaleString("ja-JP") + "円" : "未定"; }
function jst(iso) {
  const d = new Date(new Date(iso).getTime() + 9 * 3600 * 1000);
  return (d.getUTCMonth() + 1) + "/" + d.getUTCDate() + " " +
    String(d.getUTCHours()).padStart(2, "0") + ":" + String(d.getUTCMinutes()).padStart(2, "0");
}

// 代行なうの営業時間（21:00〜翌6:00、金・土の夜は翌7:00まで、木・日の夜は休み）。アイブリー振り分けと同じ決まり
function inBusinessHours(ms) {
  const j = new Date(ms + 9 * 3600 * 1000);
  const dow = j.getUTCDay(), h = j.getUTCHours();
  if (h >= 21) return dow !== 4 && dow !== 0;
  if (h < 7) {
    const night = (dow + 6) % 7;
    if (night === 4 || night === 0) return false;
    return h < ((night === 5 || night === 6) ? 7 : 6);
  }
  return false;
}

export default async () => {
  if (!TOKEN || !GROUP) return new Response("not configured");
  const now = Date.now();
  // 一時的な確認（2026-12-27 10:00 JSTまで）：ライトプランに上げた後、LINEの送信できる数が増えたかを記録する（送信はしない）
  if (now < Date.parse("2026-12-27T01:00:00Z")) {
    for (const path of ["message/quota", "message/quota/consumption"]) {
      try {
        const r = await fetch("https://api.line.me/v2/bot/" + path, { headers: { Authorization: "Bearer " + TOKEN } });
        console.log("LINE点検", path, r.status, (await r.text()).slice(0, 200));
      } catch (e) { console.log("LINE点検", path, "error", String(e)); }
    }
  }
  // 1分ごとに実行するので、「90秒〜150秒前に受付」の分だけを拾う（同じ予約を何度も送らないため）
  const from = new Date(now - 150 * 1000).toISOString();
  const to = new Date(now - 90 * 1000).toISOString();
  // 依頼の表は直接読めないので、名前・電話を返さない関数 recent_orders で新しい分を取り、ここで絞る
  const r = await fetch(SB + "rpc/recent_orders", {
    method: "POST",
    headers: { apikey: SK, Authorization: "Bearer " + SK, "Content-Type": "application/json" },
    body: JSON.stringify({ p_limit: 50 }),
  });
  const got = r.ok ? await r.json() : [];
  const fromT = Date.parse(from), toT = Date.parse(to);
  const list = (Array.isArray(got) ? got : [])
    .filter((o) => (o.status === "open" || o.status === "pending") &&
      Date.parse(o.created_at) >= fromT && Date.parse(o.created_at) < toT)
    .sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
  if (!Array.isArray(list) || list.length === 0) return new Response("none");

  // どこから来た予約か（ivry＝電話のAI受付。それ以外＝サイト・アプリの配車）
  // 中さんの決まり（2026-12-23）：どちらもグループに流す。「受けます」の文は電話の予約にだけ付け、アプリ配車の予約には付けない
  let src = {};
  try {
    const rs = await fetch(SB + "rpc/recent_order_sources", {
      method: "POST",
      headers: { apikey: SK, Authorization: "Bearer " + SK, "Content-Type": "application/json" },
      body: JSON.stringify({ p_limit: 50 }),
    });
    const rows = rs.ok ? await rs.json() : [];
    if (Array.isArray(rows)) rows.forEach((x) => { src[x.id] = x.source || ""; });
  } catch (e) {}
  const isPhone = (o) => src[o.id] === "ivry";
  const phoneCount = list.filter(isPhone).length;
  const mixed = phoneCount > 0 && phoneCount < list.length;

  const lines = list.map((o) =>
    (mixed && isPhone(o) ? "📞" : "🚗") + " " + place(o.pickup) + " → " + place(o.dropoff) + "\n" +
    "　約" + (o.km ?? "?") + "km ／ " + yen(o.price) + "（" + jst(o.created_at) + " 受付）");
  let tail = "";
  if (phoneCount > 0) {
    tail = "\n\n" + (mixed ? "📞の予約を" : "") + "受けられる方は、このグループに「受けます」と返信してください（先着順）。代行なう（中）から詳細をお送りします。";
  }
  const text = "【代行NOW】受け手がまだいない予約があります（" + list.length + "件）\n\n" +
    lines.join("\n\n") + tail;

  // 中さん（line_settings の admin_user_id）に名前を付けて知らせる。グループの通知を切っていても鳴るように
  let adminId = "";
  try {
    const sr = await fetch(SB + "line_settings?select=value&key=eq.admin_user_id",
      { headers: { apikey: SK, Authorization: "Bearer " + SK } });
    const rows = sr.ok ? await sr.json() : [];
    if (Array.isArray(rows) && rows[0] && /^U[0-9a-f]{32}$/.test(rows[0].value || "")) adminId = rows[0].value;
  } catch (e) {}

  // 営業時間外は音なしで送り、@中さんも付けない（2026-12-27 中さんの選択「1 音なし」）
  const quiet = !inBusinessHours(now);
  if (quiet) adminId = "";
  const body = adminId
    ? { type: "textV2", text: "{admin}\n" + text.slice(0, 4800).replace(/\{/g, "{{").replace(/\}/g, "}}"),
        substitution: { admin: { type: "mention", mentionee: { type: "user", userId: adminId } } } }
    : { type: "text", text: text.slice(0, 4900) };
  let pr = await fetch("https://api.line.me/v2/bot/message/push", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + TOKEN },
    body: JSON.stringify({ to: GROUP, messages: [body], notificationDisabled: quiet }),
  });
  let firstErr = "";
  if (!pr.ok) { firstErr = (await pr.text()).slice(0, 300); console.log("LINEグループ送信失敗（メンション付き）", pr.status, firstErr); }
  // メンション付きで送れなかったときは、普通の文で送り直す
  if (!pr.ok && adminId) {
    pr = await fetch("https://api.line.me/v2/bot/message/push", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + TOKEN },
      body: JSON.stringify({ to: GROUP, messages: [{ type: "text", text: text.slice(0, 4900) }], notificationDisabled: quiet }),
    });
  }
  if (!pr.ok) {
    const t = adminId ? (await pr.text()).slice(0, 300) : firstErr;
    console.log("LINEグループ送信失敗", pr.status, t);
    // 500を返すとNetlifyが同じ回をやり直し、同じ予約を何度も送ろうとするので、200で終える（記録は上のログ）
    return new Response("send failed " + pr.status);
  }
  return new Response("sent " + list.length);
};

export const config = { schedule: "* * * * *" };
