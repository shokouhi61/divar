async function renderAdmin() {
  clearInterval(window.__msgTimer);
  loading();
  try {
    const stats = await api("/admin/stats");
    const pending = await api("/admin/pending");
    const convs = await api("/admin/conversations");
    window.__adminUsers = stats.usersList || [];

    const num = n => Number(n || 0).toLocaleString("fa-IR");
    const statCard = (label, value) => `
      <div class="card" style="flex:1 1 28%;text-align:center;margin:0;padding:10px 4px">
        <div style="font-size:22px;font-weight:bold">${num(value)}</div>
        <div class="hint" style="margin:2px 0 0">${label}</div>
      </div>`;

    appEl.innerHTML = `
      <header class="topbar"><h1>پنل مدیریت</h1></header>
      <div style="padding:12px 12px 90px">
        <h3>آمار (فقط خودت می‌بینی)</h3>
        <div style="display:flex;flex-wrap:wrap;gap:8px">
          ${statCard("کل اعضا", stats.users)}
          ${statCard("عضو امروز", stats.usersToday)}
          ${statCard("عضو این هفته", stats.usersWeek)}
          ${statCard("فعال امروز", stats.activeToday)}
          ${statCard("آگهی فعال", stats.activeAds)}
          ${statCard("در انتظار", stats.pendingAds)}
        </div>
        <button style="width:100%;margin-top:10px" onclick="renderAdminMembers()">
          👥 مشاهده اعضا (${num(stats.users)})
        </button>

        <h3>آگهی‌های در انتظار</h3>
        ${(pending.ads || []).map(a => `
          <div class="card">
            <b>${esc(a.title)}</b>
            <p class="hint">
              ${esc(a.first_name || "کاربر")}${a.username ? " @" + esc(a.username) : ""}
              · ${esc(a.city || "")}${a.district ? "، " + esc(a.district) : ""}
              ${a.subcategory ? " · " + esc(a.subcategory) : ""}
            </p>
            <div class="ad-price">${formatPrice(a.price)}</div>
            <p style="white-space:pre-wrap;line-height:1.9">${esc(a.description || "")}</p>
            ${a.images && a.images.length
              ? `<div style="display:flex;gap:8px;flex-wrap:wrap;margin:8px 0">
                   ${a.images.map(src =>
                     `<img src="${esc(src)}" style="width:72px;height:72px;object-fit:cover;border-radius:10px">`).join("")}
                 </div>`
              : ""}
            <label>دلیل رد (اگر رد می‌کنی حتماً بنویس)</label>
            <textarea id="rejectReason-${a.id}" rows="2" maxlength="500"
              placeholder="مثلاً: قیمت را مشخص کن / عکس واضح‌تر بگذار / توضیحات کامل نیست"></textarea>
            <div style="display:flex;gap:8px;margin-top:8px">
              <button style="flex:1" onclick="adminApprove(${a.id})">✅ تأیید</button>
              <button class="secondary" style="flex:1;background:#fee2e2;color:#991b1b"
                onclick="adminReject(${a.id})">❌ رد با دلیل</button>
            </div>
          </div>`).join("") || "<p>آگهی در انتظاری نیست.</p>"}
        <h3>گفتگوها</h3>
        ${(convs.conversations || []).map(c => `
          <div class="card" onclick="renderAdminChat(${c.user_id})" style="cursor:pointer">
            <b>${esc(c.first_name || "کاربر")}</b>
            <p>${esc(c.body || "")}</p>
          </div>`).join("") || "<p>گفتگویی نیست.</p>"}
      </div>
      ${navHtml("me")}`;
  } catch (e) {
    appEl.innerHTML = `<div class="card center"><p>دسترسی نداری یا اتصال برقرار نشد.</p></div>${navHtml("me")}`;
  }
}

function renderAdminMembers() {
  window.__memberSort = { key: "created_at", dir: -1 };
  window.__memberShown = 50;
  appEl.innerHTML = `
    <header class="topbar"><h1>اعضا</h1></header>
    <div style="padding:12px 12px 90px">
      <button class="secondary" onclick="renderAdmin()">⬅️ بازگشت به پنل</button>
      <input id="memberSearch" placeholder="جستجو: اسم یا آیدی..."
        oninput="drawMembers()" style="margin-top:10px">
      <select id="memberFilter" onchange="drawMembers()" style="width:100%;margin-top:8px">
        <option value="all">همه</option>
        <option value="today">عضو امروز</option>
        <option value="week">عضو این هفته</option>
        <option value="hasAd">آگهی دارد</option>
        <option value="noAd">بدون آگهی</option>
        <option value="inviter">دعوت کرده</option>
        <option value="banned">مسدود</option>
      </select>
      <div style="display:flex;gap:8px;margin-top:8px">
        <button style="flex:1" onclick="exportMembersExcel()">📥 خروجی اکسل</button>
        <button class="secondary" style="flex:1" onclick="exportMembersPdf()">📄 خروجی PDF</button>
      </div>
      <p class="hint" id="memberCount"></p>
      <div style="overflow-x:auto;background:#fff;border-radius:12px">
        <table style="border-collapse:collapse;width:100%;min-width:640px;font-size:13px">
          <thead id="memberHead"></thead>
          <tbody id="memberBody"></tbody>
        </table>
      </div>
      <button id="memberMore" class="secondary" style="width:100%;margin-top:8px;display:none"
        onclick="window.__memberShown += 50; drawMembers(true)">نمایش بیشتر</button>
    </div>
    ${navHtml("me")}`;
  drawMembers();
  window.scrollTo(0, 0);
}

const MEMBER_COLS = [
  ["name", "اسم"],
  ["username", "آیدی"],
  ["created_at", "عضویت"],
  ["last_seen", "آخرین ورود"],
  ["active_ads_count", "آگهی فعال"],
  ["ads_count", "کل آگهی"],
  ["invites_count", "دعوت"]
];

function memberValue(u, key) {
  if (key === "name")
    return [u.first_name, u.last_name].filter(Boolean).join(" ") || "بدون نام";
  if (key === "username") return u.username ? "@" + u.username : "";
  if (key === "created_at" || key === "last_seen")
    return new Date(u[key]).toLocaleDateString("fa-IR");
  return Number(u[key] || 0);
}

function sortMembersBy(key) {
  const s = window.__memberSort;
  if (s.key === key) s.dir = -s.dir;
  else window.__memberSort = { key, dir: key === "name" || key === "username" ? 1 : -1 };
  drawMembers();
}

function drawMembers(keepShown) {
  if (!keepShown) window.__memberShown = 50;
  const q = document.getElementById("memberSearch").value.trim().toLowerCase();
  const filter = document.getElementById("memberFilter").value;
  const now = Date.now();
  const dayStart = new Date(); dayStart.setHours(0, 0, 0, 0);

  let list = [...(window.__adminUsers || [])];
  if (q) list = list.filter(u =>
    ((u.first_name || "") + " " + (u.last_name || "") + " " + (u.username || ""))
      .toLowerCase().includes(q));
  if (filter === "today") list = list.filter(u => new Date(u.created_at) >= dayStart);
  if (filter === "week") list = list.filter(u => now - new Date(u.created_at) < 7 * 864e5);
  if (filter === "hasAd") list = list.filter(u => u.ads_count > 0);
  if (filter === "noAd") list = list.filter(u => !u.ads_count);
  if (filter === "inviter") list = list.filter(u => u.invites_count > 0);
  if (filter === "banned") list = list.filter(u => u.is_banned);

  const { key, dir } = window.__memberSort;
  list.sort((a, b) => {
    let va, vb;
    if (key === "name" || key === "username") {
      va = memberValue(a, key); vb = memberValue(b, key);
      return dir * va.localeCompare(vb, "fa");
    }
    if (key === "created_at" || key === "last_seen") {
      va = new Date(a[key]); vb = new Date(b[key]);
    } else {
      va = Number(a[key] || 0); vb = Number(b[key] || 0);
    }
    return dir * (va - vb);
  });
  window.__memberRows = list;

  const num = n => Number(n || 0).toLocaleString("fa-IR");
  document.getElementById("memberCount").textContent =
    num(list.length) + " نفر · روی عنوان ستون بزن تا مرتب شود";

  document.getElementById("memberHead").innerHTML = "<tr>" +
    MEMBER_COLS.map(([k, label]) => `
      <th onclick="sortMembersBy('${k}')"
        style="padding:10px 8px;text-align:right;cursor:pointer;white-space:nowrap;
              
