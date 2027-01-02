const MEMBER_COLS = [
  ["name", "اسم"], ["username", "آیدی"], ["created_at", "عضویت"],
  ["last_seen", "آخرین ورود"], ["active_ads_count", "آگهی فعال"],
  ["ads_count", "کل آگهی"], ["invites_count", "دعوت"]
];

function memberValue(u, key) {
  if (key === "name")
    return [u.first_name, u.last_name].filter(Boolean).join(" ") || "بدون نام";
  if (key === "username") return u.username ? "@" + u.username : "";
  if (key === "created_at" || key === "last_seen")
    return new Date(u[key]).toLocaleDateString("fa-IR");
  return Number(u[key] || 0);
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
    if (key === "name" || key === "username")
      return dir * memberValue(a, key).localeCompare(memberValue(b, key), "fa");
    const va = key === "created_at" || key === "last_seen"
      ? new Date(a[key]) : Number(a[key] || 0);
    const vb = key === "created_at" || key === "last_seen"
      ? new Date(b[key]) : Number(b[key] || 0);
    return dir * (va - vb);
  });
  window.__memberRows = list;

  const num = n => Number(n || 0).toLocaleString("fa-IR");
  document.getElementById("memberCount").textContent =
    num(list.length) + " نفر · روی عنوان ستون بزن تا مرتب شود";

  document.getElementById("memberHead").innerHTML = "<tr>" +
    MEMBER_COLS.map(([k, label]) => `
      <th onclick="sortMembersBy('${k}')"
        style="padding:10px 8px;text-align:right;cursor:pointer;white-space:nowrap;background:#f3f4f6;border-bottom:2px solid #e5e7eb">
        ${label}${key === k ? (dir === 1 ? " ▲" : " ▼") : ""}
      </th>`).join("") + "</tr>";

  document.getElementById("memberBody").innerHTML =
    list.slice(0, window.__memberShown).map(u => `
      <tr style="border-bottom:1px solid #f0f0f0">
        <td style="padding:8px;white-space:nowrap"><b>${esc(memberValue(u, "name"))}</b>
          ${u.is_banned ? `<span style="color:#991b1b">مسدود</span>` : ""}</td>
        <td style="padding:8px;direction:ltr;text-align:right">${esc(memberValue(u, "username"))}</td>
        <td style="padding:8px;white-space:nowrap">${memberValue(u, "created_at")}</td>
        <td style="padding:8px;white-space:nowrap">${timeAgo(u.last_seen)}</td>
        <td style="padding:8px;text-align:center">${num(u.active_ads_count)}</td>
        <td style="padding:8px;text-align:center">${num(u.ads_count)}</td>
        <td style="padding:8px;text-align:center">${num(u.invites_count)}</td>
      </tr>`).join("") ||
    `<tr><td colspan="7" style="padding:12px">کسی پیدا نشد.</td></tr>`;

  document.getElementById("memberMore").style.display =
    list.length > window.__memberShown ? "block" : "none";
}

function exportMembersExcel() {
  const rows = window.__memberRows || [];
  const head = MEMBER_COLS.map(c => c[1]).join(";");
  const lines = rows.map(u => MEMBER_COLS.map(([k]) =>
    '"' + String(memberValue(u, k)).replace(/"/g, '""') + '"').join(";"));
  const blob = new Blob(["\uFEFF" + head + "\n" + lines.join("\n")],
    { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "divar-members.csv";
  a.click();
  URL.revokeObjectURL(a.href);
}

function exportMembersPdf() {
  const rows = window.__memberRows || [];
  const html = "<html lang='fa' dir='rtl'><head><meta charset='UTF-8'>" +
    "<title>اعضای دیوار</title><style>" +
    "body{font-family:Tahoma,sans-serif;padding:16px}" +
    "table{border-collapse:collapse;width:100%;font-size:12px}" +
    "th,td{border:1px solid #ccc;padding:6px;text-align:right}" +
    "th{background:#f3f4f6}</style></head><body>" +
    "<h3>اعضای دیوار ایرانیان ارمنستان (" + rows.length + " نفر)</h3>" +
    "<table><tr>" + MEMBER_COLS.map(c => "<th>" + c[1] + "</th>").join("") + "</tr>" +
    rows.map(u => "<tr>" + MEMBER_COLS.map(([k]) =>
      "<td>" + esc(String(memberValue(u, k))) + "</td>").join("") + "</tr>").join("") +
    "</table></body></html>";
  const w = window.open("", "_blank");
  if (!w) { showError("پنجره خروجی باز نشد. خروجی اکسل را بگیر."); return; }
  w.document.write(html);
  w.document.close();
  w.focus();
  setTimeout(() => w.print(), 500);
}
