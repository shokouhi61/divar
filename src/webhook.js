const express = require("express");
const { pool } = require("./db");
const { sendTelegram, notifyAdmin, escapeHtml } = require("./telegram");

const router = express.Router();
const ADMIN_ID = String(process.env.ADMIN_ID || "");
const APP_URL = process.env.APP_URL || "https://divar-omzt.onrender.com";

let botUsername = process.env.BOT_USERNAME || "";
async function getBotUsername() {
  if (botUsername) return botUsername;
  try {
    const res = await fetch(
      "https://api.telegram.org/bot" + process.env.BOT_TOKEN + "/getMe"
    );
    const data = await res.json();
    if (data.ok) botUsername = data.result.username;
  } catch (e) {}
  return botUsername;
}

router.post("/telegram-webhook", async (req, res) => {
  res.json({ ok: true });

  try {
    const msg = req.body.message;
    if (!msg || !msg.text || !msg.from) return;

    const fromId = String(msg.from.id);
    const text = msg.text.trim();

    if (text === "/start" || text.startsWith("/start ")) {
      const param = text.split(/\s+/)[1] || "";
      let referredBy = null;
      if (param.startsWith("ref_")) {
        const refId = param.slice(4);
        if (/^\d+$/.test(refId) && refId !== fromId) {
          const { rows } = await pool.query(
            "SELECT telegram_id FROM users WHERE telegram_id=$1", [refId]
          );
          if (rows[0]) referredBy = refId;
        }
      }

      const { rows: inserted } = await pool.query(
        `INSERT INTO users (telegram_id, first_name, last_name, username, referred_by)
         VALUES ($1,$2,$3,$4,$5)
         ON CONFLICT (telegram_id) DO NOTHING
         RETURNING telegram_id`,
        [msg.from.id, msg.from.first_name || null, msg.from.last_name || null,
         msg.from.username || null, referredBy]
      );

      if (inserted[0] && referredBy) {
        await sendTelegram(referredBy,
          "🎉 یک نفر با لینک دعوت تو به دیوار آمد. ممنون!");
      }

      await sendTelegram(msg.chat.id,
        "سلام 👋\nبه دیوار ایرانیان ارمنستان خوش آمدی.\n\nبرای دیدن و ثبت آگهی دکمه زیر را بزن:",
        { reply_markup: { inline_keyboard: [[
          { text: "🛍️ باز کردن دیوار", web_app: { url: APP_URL } }
        ]] } }
      );
      return;
    }

    if (text === "/invite") {
      const username = await getBotUsername();
      await sendTelegram(msg.chat.id,
        username
          ? "🔗 لینک دعوت شخصی تو:\nhttps://t.me/" + username +
            "?start=ref_" + fromId +
            "\n\nبرای دوستانت بفرست تا با لینک تو وارد دیوار شوند."
          : "لینک دعوت فعلاً آماده نیست، کمی بعد دوباره تلاش کن.");
      return;
    }

    if (text === "/myid") {
      await sendTelegram(msg.chat.id, "آیدی عددی تو:\n" + fromId);
      return;
    }

    if (fromId === ADMIN_ID && msg.reply_to_message) {
      const { rows } = await pool.query(
        "SELECT user_id FROM messages WHERE admin_chat_message_id=$1",
        [msg.reply_to_message.message_id]
      );
      if (!rows[0]) {
        await sendTelegram(msg.chat.id, "این پیام پیدا نشد. از داخل برنامه جواب بده.");
        return;
      }

      await pool.query(
        `INSERT INTO messages (user_id, sender, body)
         VALUES ($1,'admin',$2)`,
        [rows[0].user_id, text]
      );

      await sendTelegram(rows[0].user_id,
        "✉️ پاسخ مدیر دیوار:\n\n" + escapeHtml(text));

      await sendTelegram(msg.chat.id, "✅ جوابت برای کاربر ارسال شد.");
      return;
    }

    if (fromId !== ADMIN_ID) {
      await pool.query(
        `INSERT INTO users (telegram_id, first_name, username)
         VALUES ($1,$2,$3)
         ON CONFLICT (telegram_id) DO NOTHING`,
        [msg.from.id, msg.from.first_name || null, msg.from.username || null]
      );

      const { rows } = await pool.query(
        `INSERT INTO messages (user_id, sender, body)
         VALUES ($1,'user',$2) RETURNING id`,
        [msg.from.id, text]
      );

      const sent = await notifyAdmin(
        "✉️ پیام جدید از کاربر (از طریق ربات)\n" +
        "از: " + escapeHtml(msg.from.first_name || "") +
        (msg.from.username ? " @" + escapeHtml(msg.from.username) : "") +
        "\n\n" + escapeHtml(text) +
        "\n\n↩️ برای جواب، روی همین پیام Reply بزن."
      );

      if (sent) {
        await pool.query(
          "UPDATE messages SET admin_chat_message_id=$1 WHERE id=$2",
          [sent.message_id, rows[0].id]
        );
      }

      await sendTelegram(msg.chat.id, "پیامت برای مدیر ارسال شد ✅");
    }
  } catch (e) {
    console.error("Webhook error:", e.message);
  }
});

async function setWebhook() {
  try {
    const res = await fetch(
      "https://api.telegram.org/bot" + process.env.BOT_TOKEN + "/setWebhook",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: APP_URL + "/telegram-webhook" })
      }
    );
    const data = await res.json();
    console.log("Webhook:", data.description || data.ok);
  } catch (e) {
    console.error("setWebhook error:", e.message);
  }
}

module.exports = { router, setWebhook };
