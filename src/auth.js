const crypto = require("crypto");
const { pool } = require("./db");

const BOT_TOKEN = process.env.BOT_TOKEN;
const CHANNEL = process.env.CHANNEL_USERNAME;
const ADMIN_ID = String(process.env.ADMIN_ID || "");

function verifyInitData(initData) {
  if (!initData || !BOT_TOKEN) return null;

  const params = new URLSearchParams(initData);
  const hash = params.get("hash");
  if (!hash) return null;
  params.delete("hash");

  const dataCheckString = [...params.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([k, v]) => k + "=" + v)
    .join("\n");

  const secretKey = crypto
    .createHmac("sha256", "WebAppData")
    .update(BOT_TOKEN)
    .digest();

  const calcHash = crypto
    .createHmac("sha256", secretKey)
    .update(dataCheckString)
    .digest("hex");

  if (calcHash !== hash) return null;

  try {
    return {
      user: JSON.parse(params.get("user")),
      startParam: params.get("start_param") || ""
    };
  } catch {
    return null;
  }
}

async function checkMembership(userId) {
  try {
    const url =
      "https://api.telegram.org/bot" + BOT_TOKEN +
      "/getChatMember?chat_id=" + encodeURIComponent(CHANNEL) +
      "&user_id=" + userId;

    const res = await fetch(url);
    const data = await res.json();
    if (!data.ok) return false;

    const status = data.result.status;
    return ["creator", "administrator", "member"].includes(status);
  } catch {
    return false;
  }
}

async function auth(req, res, next) {
  const verified = verifyInitData(req.headers["x-telegram-init-data"]);
  if (!verified) return res.status(401).json({ error: "unauthorized" });
  const user = verified.user;

  let referredBy = null;
  if (verified.startParam.startsWith("ref_")) {
    const refId = verified.startParam.slice(4);
    if (/^\d+$/.test(refId) && refId !== String(user.id)) {
      const { rows } = await pool.query(
        "SELECT telegram_id FROM users WHERE telegram_id=$1", [refId]
      );
      if (rows[0]) referredBy = refId;
    }
  }

  await pool.query(
    `INSERT INTO users (telegram_id, first_name, last_name, username, referred_by)
     VALUES ($1,$2,$3,$4,$5)
     ON CONFLICT (telegram_id) DO UPDATE
     SET first_name=$2, last_name=$3, username=$4, last_seen=NOW(),
         referred_by = COALESCE(users.referred_by, $5)`,
    [user.id, user.first_name || null, user.last_name || null,
     user.username || null, referredBy]
  );

  const { rows } = await pool.query(
    "SELECT is_banned FROM users WHERE telegram_id=$1",
    [user.id]
  );

  if (rows[0] && rows[0].is_banned) {
    return res.status(403).json({ error: "banned" });
  }

  req.user = user;
  req.isAdmin = String(user.id) === ADMIN_ID;
  next();
}

module.exports = { auth, checkMembership, ADMIN_ID, BOT_TOKEN };
