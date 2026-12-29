const BOT_TOKEN = process.env.BOT_TOKEN;
const ADMIN_ID = process.env.ADMIN_ID;

async function sendTelegram(chatId, text, extra = {}) {
  try {
    const res = await fetch(
      "https://api.telegram.org/bot" + BOT_TOKEN + "/sendMessage",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: chatId,
          text: text,
          parse_mode: "HTML",
          ...extra
        })
      }
    );

    const data = await res.json();
    if (!data.ok) {
      console.error("Telegram send error:", data.description);
      return null;
    }
    return data.result;
  } catch (e) {
    console.error("Telegram send error:", e.message);
    return null;
  }
}

async function notifyAdmin(text) {
  if (!ADMIN_ID) return null;
  return sendTelegram(ADMIN_ID, text);
}

function escapeHtml(text) {
  return String(text || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

module.exports = { sendTelegram, notifyAdmin, escapeHtml };
