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
  const summary = await pool.query(`
    SELECT
      (SELECT COUNT(*) FROM users) AS users,
      (SELECT COUNT(*) FROM users
        WHERE created_at >= date_trunc('day', NOW() AT TIME ZONE 'Asia/Yerevan')
                              AT TIME ZONE 'Asia/Yerevan') AS users_today,
      (SELECT COUNT(*) FROM users
        WHERE created_at >= NOW() - INTERVAL '7 days') AS users_week,
      (SELECT COUNT(*) FROM users
        WHERE last_seen >= date_trunc('day', NOW() AT TIME ZONE 'Asia/Yerevan')
                             AT TIME ZONE 'Asia/Yerevan') AS active_today,
      (SELECT COUNT(*) FROM ads WHERE status='active') AS active_ads,
      (SELECT COUNT(*) FROM ads WHERE status='pending') AS pending_ads,
      (SELECT COUNT(*) FROM messages WHERE sender='user') AS user_messages
  `);

  const { rows: usersList } = await pool.query(`
    SELECT u.telegram_id, u.first_name, u.last_name, u.username,
           u.is_banned, u.created_at, u.last_seen, u.referred_by,
           COUNT(DISTINCT a.id) AS ads_count,
           COUNT(DISTINCT a.id) FILTER (WHERE a.status='active') AS active_ads_count,
           (SELECT COUNT(*) FROM users r
             WHERE r.referred_by = u.telegram_id) AS invites_count
    FROM users u
    LEFT JOIN ads a ON a.user_id = u.telegram_id
    GROUP BY u.telegram_id
    ORDER BY u.created_at DESC
    LIMIT 2000
  `);

  const s = summary.rows[0];
  res.json({
    users: Number(s.users),
    usersToday: Number(s.users_today),
    usersWeek: Number(s.users_week),
    activeToday: Number(s.active_today),
    activeAds: Number(s.active_ads),
    pendingAds: Number(s.pending_ads),
    userMessages: Number(s.user_messages),
    usersList: usersList.map(u => ({
      ...u,
      ads_count: Number(u.ads_count),
      active_ads_count: Number(u.active_ads_count),
      invites_count: Number(u.invites_count)
    }))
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
