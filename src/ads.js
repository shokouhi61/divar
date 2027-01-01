const express = require("express");
const { pool } = require("./db");
const { auth, checkMembership } = require("./auth");
const { notifyAdmin, escapeHtml } = require("./telegram");
const { CATEGORIES, CITIES, YEREVAN_DISTRICTS } = require("./categories");

const router = express.Router();

router.get("/categories", (req, res) => {
  res.json({ categories: CATEGORIES, cities: CITIES, districts: YEREVAN_DISTRICTS });
});

router.get("/ads", async (req, res) => {
  const { q, category, subcategory, city } = req.query;
  const conditions = ["status='active'", "expires_at > NOW()"];
  const values = [];

  if (category) {
    values.push(category);
    conditions.push("category=$" + values.length);
  }
  if (subcategory) {
    values.push(subcategory);
    conditions.push("subcategory=$" + values.length);
  }
  if (city) {
    values.push(city);
    conditions.push("(city=$" + values.length + " OR city='کل ارمنستان')");
  }
  if (q) {
    values.push("%" + q + "%");
    conditions.push("(title ILIKE $" + values.length +
      " OR description ILIKE $" + values.length + ")");
  }

  const { rows } = await pool.query(
    `SELECT id, category, subcategory, title, price, city, district,
            images, views, created_at
     FROM ads WHERE ${conditions.join(" AND ")}
     ORDER BY created_at DESC LIMIT 100`,
    values
  );
  res.json({ ads: rows });
});

router.get("/ads/:id", async (req, res) => {
  const { rows } = await pool.query(
    `SELECT a.*, u.first_name, u.username
     FROM ads a JOIN users u ON u.telegram_id = a.user_id
     WHERE a.id=$1 AND a.status='active'`,
    [req.params.id]
  );
  if (!rows[0]) return res.status(404).json({ error: "not_found" });

  await pool.query("UPDATE ads SET views=views+1 WHERE id=$1", [req.params.id]);
  res.json({ ad: rows[0] });
});

function validateAd(body) {
  const { category, title, description, city } = body;
  if (!category || !title || !description || !city) return "missing_fields";
  if (title.length > 80 || description.length > 2000) return "too_long";
  if (!CITIES.includes(city) && city !== "کل ارمنستان") return "bad_city";
  return null;
}

function cleanImages(images) {
  return Array.isArray(images)
    ? images.filter(u => typeof u === "string" && u.startsWith("/api/photo/")).slice(0, 10)
    : [];
}

router.post("/ads", auth, async (req, res) => {
  const member = req.isAdmin || await checkMembership(req.user.id);
  if (!member) return res.status(403).json({ error: "not_member" });

  const error = validateAd(req.body);
  if (error) return res.status(400).json({ error });

  const { category, subcategory, title, description, price, city, district, images } = req.body;

  const { rows } = await pool.query(
    `INSERT INTO ads (user_id, category, subcategory, title, description,
                      price, city, district, images)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id`,
    [req.user.id, category, subcategory || null, title.trim(),
     description.trim(), price || null, city, district || null, cleanImages(images)]
  );

  await notifyAdmin(
    "🆕 آگهی جدید برای بررسی\n\n" +
    "<b>" + escapeHtml(title) + "</b>\n" +
    escapeHtml(city) + (district ? " - " + escapeHtml(district) : "") + "\n" +
    "از: " + escapeHtml(req.user.first_name || "") +
    (req.user.username ? " @" + escapeHtml(req.user.username) : "") +
    "\n\nبرای تأیید وارد پنل مدیریت برنامه شو."
  );

  res.json({ ok: true, id: rows[0].id });
});

router.put("/ads/:id", auth, async (req, res) => {
  const existing = await pool.query("SELECT user_id FROM ads WHERE id=$1", [req.params.id]);
  if (!existing.rows[0]) return res.status(404).json({ error: "not_found" });
  if (!req.isAdmin && String(existing.rows[0].user_id) !== String(req.user.id)) {
    return res.status(403).json({ error: "forbidden" });
  }

  const error = validateAd(req.body);
  if (error) return res.status(400).json({ error });

  const { category, subcategory, title, description, price, city, district, images } = req.body;

  await pool.query(
    `UPDATE ads SET category=$2, subcategory=$3, title=$4, description=$5,
       price=$6, city=$7, district=$8, images=$9,
       status='pending', reject_reason=NULL
     WHERE id=$1`,
    [req.params.id, category, subcategory || null, title.trim(),
     description.trim(), price || null, city, district || null, cleanImages(images)]
  );

  await notifyAdmin(
    "✏️ آگهی ویرایش شد و منتظر بررسی است\n\n" +
    "<b>" + escapeHtml(title) + "</b>\n" +
    escapeHtml(city) + (district ? " - " + escapeHtml(district) : "") +
    "\n\nبرای تأیید وارد پنل مدیریت برنامه شو."
  );

  res.json({ ok: true });
});

router.get("/my-ads", auth, async (req, res) => {
  const { rows } = await pool.query(
    "SELECT * FROM ads WHERE user_id=$1 ORDER BY created_at DESC",
    [req.user.id]
  );
  res.json({ ads: rows });
});

router.delete("/ads/:id", auth, async (req, res) => {
  const { rows } = await pool.query("SELECT user_id FROM ads WHERE id=$1", [req.params.id]);
  if (!rows[0]) return res.status(404).json({ error: "not_found" });
  if (!req.isAdmin && String(rows[0].user_id) !== String(req.user.id)) {
    return res.status(403).json({ error: "forbidden" });
  }
  await pool.query("DELETE FROM ads WHERE id=$1", [req.params.id]);
  res.json({ ok: true });
});

router.post("/ads/:id/favorite", auth, async (req, res) => {
  const existing = await pool.query(
    "SELECT 1 FROM favorites WHERE user_id=$1 AND ad_id=$2",
    [req.user.id, req.params.id]
  );
  if (existing.rows[0]) {
    await pool.query("DELETE FROM favorites WHERE user_id=$1 AND ad_id=$2",
      [req.user.id, req.params.id]);
    return res.json({ favorite: false });
  }
  await pool.query("INSERT INTO favorites (user_id, ad_id) VALUES ($1,$2)",
    [req.user.id, req.params.id]);
  res.json({ favorite: true });
});

router.get("/favorites", auth, async (req, res) => {
  const { rows } = await pool.query(
    `SELECT a.* FROM favorites f JOIN ads a ON a.id=f.ad_id
     WHERE f.user_id=$1 AND a.status='active'
     ORDER BY f.created_at DESC`,
    [req.user.id]
  );
  res.json({ ads: rows });
});

router.post("/upload-photo", auth, async (req, res) => {
  const member = req.isAdmin || await checkMembership(req.user.id);
  if (!member) return res.status(403).json({ error: "not_member" });

  const dataUrl = String(req.body.image || "");
  const match = dataUrl.match(/^data:image\/(jpeg|png|webp);base64,(.+)$/);
  if (!match) return res.status(400).json({ error: "bad_image" });

  const buffer = Buffer.from(match[2], "base64");
  if (buffer.length > 5 * 1024 * 1024) {
    return res.status(400).json({ error: "too_big" });
  }

  const form = new FormData();
  form.append("chat_id", process.env.ADMIN_ID);
  form.append("disable_notification", "true");
  form.append("photo", new Blob([buffer], { type: "image/" + match[1] }), "photo.jpg");

  const tgRes = await fetch(
    "https://api.telegram.org/bot" + process.env.BOT_TOKEN + "/sendPhoto",
    { method: "POST", body: form }
  );
  const tgData = await tgRes.json();
  if (!tgData.ok) return res.status(502).json({ error: "upload_failed" });

  const photos = tgData.result.photo;
  const fileId = photos[photos.length - 1].file_id;
  res.json({ url: "/api/photo/" + fileId });
});

router.get("/photo/:fileId", async (req, res) => {
  const infoRes = await fetch(
    "https://api.telegram.org/bot" + process.env.BOT_TOKEN +
    "/getFile?file_id=" + encodeURIComponent(req.params.fileId)
  );
  const info = await infoRes.json();
  if (!info.ok) return res.status(404).end();

  const fileRes = await fetch(
    "https://api.telegram.org/file/bot" + process.env.BOT_TOKEN + "/" + info.result.file_path
  );
  if (!fileRes.ok) return res.status(404).end();

  res.setHeader("Content-Type", "image/jpeg");
  res.setHeader("Cache-Control", "public, max-age=86400");
  res.send(Buffer.from(await fileRes.arrayBuffer()));
});

module.exports = router;
