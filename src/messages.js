const express = require("express");
const { pool } = require("./db");
const { auth, checkMembership } = require("./auth");
const { sendTelegram, notifyAdmin, escapeHtml } = require("./telegram");

const router = express.Router();

router.get("/me", auth, async (req, res) => {
  const member = req.isAdmin || await checkMembership(req.user.id);
  res.json({ user: req.user, isAdmin: req.isAdmin, isMember: member });
});

router.post("/messages", auth, async (req, res) => {
  const body = String(req.body.body || "").trim();
  if (!body || body.length > 1000) {
    return res.status(400).json({ error: "bad_message" });
  }

  const { rows } = await pool.query(
    `INSERT INTO messages (user_id, sender, body)
     VALUES ($1,'user',$2) RETURNING id`,
    [req.user.id, body]
  );

  const sent = await notifyAdmin(
    "✉️ پیام جدید از کاربر\n" +
    "از: " + escapeHtml(req.user.first_name || "") +
    (req.user.username ? " @" + escapeHtml(req.user.username) : "") +
    "\n\n" + escapeHtml(body) +
    "\n\n↩️ برای جواب، روی همین پیام Reply بزن."
  );

  if (sent) {
    await pool.query(
      "UPDATE messages SET admin_chat_message_id=$1 WHERE id=$2",
      [sent.message_id, rows[0].id]
    );
  }

  res.json({ ok: true });
});

router.get("/messages", auth, async (req, res) => {
  const { rows } = await pool.query(
    `SELECT id, sender, body, created_at FROM messages
     WHERE user_id=$1 ORDER BY created_at ASC LIMIT 200`,
    [req.user.id]
  );
  await pool.query(
    "UPDATE messages SET is_read=TRUE WHERE user_id=$1 AND sender='admin'",
    [req.user.id]
  );
  res.json({ messages: rows });
});

router.get("/admin/conversations", auth, async (req, res) => {
  if (!req.isAdmin) return res.status(403).json({ error: "forbidden" });

  const { rows } = await pool.query(
    `SELECT DISTINCT ON (m.user_id)
       m.user_id, m.body, m.created_at, u.first_name, u.username
     FROM messages m JOIN users u ON u.telegram_id = m.user_id
     ORDER BY m.user_id, m.created_at DESC`
  );
  rows.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  res.json({ conversations: rows });
});

router.get("/admin/conversations/:userId", auth, async (req, res) => {
  if (!req.isAdmin) return res.status(403).json({ error: "forbidden" });

  const { rows } = await pool.query(
    `SELECT id, sender, body, created_at FROM messages
     WHERE user_id=$1 ORDER BY created_at ASC LIMIT 200`,
    [req.params.userId]
  );
  res.json({ messages: rows });
});

router.post("/admin/reply/:userId", auth, async (req, res) => {
  if (!req.isAdmin) return res.status(403).json({ error: "forbidden" });

  const body = String(req.body.body || "").trim();
  if (!body || body.length > 1000) {
    return res.status(400).json({ error: "bad_message" });
  }

  await pool.query(
    `INSERT INTO messages (user_id, sender, body)
     VALUES ($1,'admin',$2)`,
    [req.params.userId, body]
  );

  await sendTelegram(
    req.params.userId,
    "✉️ پاسخ مدیر دیوار:\n\n" + escapeHtml(body)
  );

  res.json({ ok: true });
});

module.exports = router;
