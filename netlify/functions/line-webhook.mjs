// LINE Messaging API の Webhook（福岡代行ネットワーク用）
// ・ボットがグループに招待されたら、そのグループIDを返信する
// ・グループで「グループID」と送ると、IDを返信する
// ・「わたしのID」と送ると、送った人のLINEのIDを返信する（自動投稿のメンション用）
import crypto from "node:crypto";

const TOKEN = process.env.LINE_CHANNEL_ACCESS_TOKEN || "";
const SECRET = process.env.LINE_CHANNEL_SECRET || "";

async function reply(replyToken, text) {
  if (!TOKEN || !replyToken) return;
  await fetch("https://api.line.me/v2/bot/message/reply", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + TOKEN },
    body: JSON.stringify({ replyToken, messages: [{ type: "text", text }] }),
  });
}

export default async (req) => {
  if (req.method !== "POST") return new Response("ok");
  const body = await req.text();

  // 署名チェック（Channel secret が設定されているときだけ）
  if (SECRET) {
    const sig = req.headers.get("x-line-signature") || "";
    const mac = crypto.createHmac("sha256", SECRET).update(body).digest("base64");
    if (sig !== mac) return new Response("bad signature", { status: 401 });
  }

  let data = {};
  try { data = JSON.parse(body); } catch (e) { return new Response("ok"); }

  for (const ev of data.events || []) {
    const src = ev.source || {};
    const gid = src.groupId || src.roomId || "";
    if (ev.type === "join" && gid) {
      await reply(ev.replyToken,
        "代行NOW 連携ボットです。このグループに参加しました。\n受け手がつかなかった予約をここにお知らせします。\n\nグループID：\n" + gid);
    } else if (ev.type === "message" && ev.message && ev.message.type === "text" &&
               ev.message.text.trim() === "グループID" && gid) {
      await reply(ev.replyToken, "グループID：\n" + gid);
    } else if (ev.type === "message" && ev.message && ev.message.type === "text" &&
               ev.message.text.trim() === "わたしのID") {
      // 自動投稿で名前を付けて知らせる（メンション）相手のIDを調べる用
      await reply(ev.replyToken, src.userId
        ? "あなたのLINEのID：\n" + src.userId
        : "IDを取得できませんでした。スマホのLINEアプリから送ってください。");
    }
  }
  return new Response("ok");
};

export const config = { path: "/api/line-webhook" };
