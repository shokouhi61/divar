const express = require("express");
const { pool } = require("./db");
const { auth } = require("./auth");
const { sendTelegram, escapeHtml } = require("./telegram");

const router = express.Router();

function onlyAdmin(req, res, next) {
  if (!req.isAdmin) return res.status(403).json({ error: "forbidden" });
  next();
}

router.get("/admin/pending", auth, onlyAdmin, async (req, res) => {
  const { rows } = await pool.query(
    `SELECT a.*, u.first_name, u.username
     FROM ads a JOIN users u ON u.telegram_id = a.user_id
     WHERE a.status='pending'
     ORDER BY a.created_at ASC`
  );
  res.json({ ads: rows });
});

router.post("/admin/ads/:id/approve", auth, onlyAdmin, async (req, res) => {
  const { rows } = await pool.query(
    `UPDATE ads SET status='active', reject_reason=NULL,
       expires_at = NOW() + INTERVAL '30 days'
     WHERE id=$1 RETURNING user_id, title`,
    [req.params.id]
  );
  if (!rows[0]) return res.status(404).json({ error: "not_found" });

  await sendTelegram(rows[0].user_id,
    "✅ آگهی‌ات منتشر شد:\n<b>" + escapeHtml(rows[0].title) + "</b>");

  res.json({ ok: true });
});

router.post("/admin/ads/:id/reject", auth, onlyAdmin, async (req, res) => {
  const reason = String(req.body.reason || "").trim();
  if (!reason) return res.status(400).json({ error: "reason_required" });

  const { rows } = await pool.query(
    `UPDATE ads SET status='rejected', reject_reason=$2
     WHERE id=$1 RETURNING user_id, title`,
    [req.params.id, reason.slice(0, 500)]
  );
  if (!rows[0]) return res.status(404).json({ error: "not_found" });

  await sendTelegram(rows[0].user_id,
    "❌ آگهی‌ات تأیید نشد:\n<b>" + escapeHtml(rows[0].title) + "</b>" +
    "\n\nدلیل رد: " + escapeHtml(reason) +
    "\n\nاز بخش «من» آگهی را ویرایش کن و دوباره بفرست.");

  res.json({ ok: true });
});

router.get("/admin/stats", auth, onlyAdmin, async (req, res) => {
  const users = await pool.query("SELECT COUNT(*) FROM users");
  const active = await pool.query("SELECT COUNT(*) FROM ads WHERE status='active'");
  const pending = await pool.query("SELECT COUNT(*) FROM ads WHERE status='pending'");
  const messages = await pool.query("SELECT COUNT(*) FROM messages WHERE sender='user'");

  res.json({
    users: Number(users.rows[0].count),
    activeAds: Number(active.rows[0].count),
    pendingAds: Number(pending.rows[0].count),
    userMessages: Number(messages.rows[0].count)
  });
});

router.post("/admin/users/:id/ban", auth, onlyAdmin, async (req, res) => {
  await pool.query(
    "UPDATE users SET is_banned = NOT is_banned WHERE telegram_id=$1",
    [req.params.id]
  );
  res.json({ ok: true });
});

module.exports = router;
