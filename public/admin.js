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
  appEl.innerHTML = `
    <header class="topbar"><h1>اعضا</h1></header>
    <div style="padding:12px 12px 90px">
      <button class="secondary" onclick="renderAdmin()">⬅️ بازگشت به پنل</button>
      <input id="memberSearch" placeholder="جستجو: اسم یا آیدی..."
        oninput="drawMembers()" style="margin-top:10px">
      <div style="display:flex;gap:8px;margin-top:8px">
        <select id="memberFilter" onchange="drawMembers()" style="flex:1">
          <option value="all">همه</option>
          <option value="today">عضو امروز</option>
          <option value="week">عضو این هفته</option>
          <option value="hasAd">آگهی دارد</option>
          <option value="noAd">بدون آگهی</option>
          <option value="banned">مسدود</option>
        </select>
        <select id="memberSort" onchange="drawMembers()" style="flex:1">
          <option value="newest">جدیدترین عضو</option>
          <option value="oldest">قدیمی‌ترین عضو</option>
          <option value="lastSeen">آخرین ورود</option>
          <option value="activeAds">بیشترین آگهی فعال</option>
          <option value="ads">بیشترین آگهی</option>
        </select>
      </div>
      <p class="hint" id="memberCount"></p>
      <div id="memberList"></div>
      <button id="memberMore" class="secondary" style="width:100%;display:none"
        onclick="window.__memberShown += 50; drawMembers(true)">نمایش بیشتر</button>
    </div>
    ${navHtml("me")}`;
  window.__memberShown = 50;
  drawMembers();
  window.scrollTo(0, 0);
}

function drawMembers(keepShown) {
  if (!keepShown) window.__memberShown = 50;
  const q = document.getElementById("memberSearch").value.trim().toLowerCase();
  const filter = document.getElementById("memberFilter").value;
  const sort = document.getElementById("memberSort").value;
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
  if (filter === "banned") list = list.filter(u => u.is_banned);

  const by = {
    newest: (a, b) => new Date(b.created_at) - new Date(a.created_at),
    oldest: (a, b) => new Date(a.created_at) - new Date(b.created_at),
    lastSeen: (a, b) => new Date(b.last_seen) - new Date(a.last_seen),
    activeAds: (a, b) => b.active_ads_count - a.active_ads_count,
    ads: (a, b) => b.ads_count - a.ads_count
  };
  list.sort(by[sort]);

  const num = n => Number(n || 0).toLocaleString("fa-IR");
  document.getElementById("memberCount").textContent =
    num(list.length) + " نفر";
  document.getElementById("memberList").innerHTML =
    list.slice(0, window.__memberShown).map(u => `
      <div class="card" style="padding:8px 12px;margin-bottom:6px">
        <b>${esc([u.first_name, u.last_name].filter(Boolean).join(" ") || "بدون نام")}</b>
        ${u.username ? `<span class="hint"> @${esc(u.username)}</span>` : ""}
        ${u.is_banned ? `<span style="color:#991b1b"> · مسدود</span>` : ""}
        <p class="hint" style="margin:2px 0 0">
          عضویت: ${new Date(u.created_at).toLocaleDateString("fa-IR")}
          · ورود: ${timeAgo(u.last_seen)}
          · آگهی فعال: ${num(u.active_ads_count)} از ${num(u.ads_count)}
        </p>
      </div>`).join("") || "<p>کسی پیدا نشد.</p>";
  document.getElementById("memberMore").style.display =
    list.length > window.__memberShown ? "block" : "none";
}

async function adminApprove(id) {
  try {
    await api("/admin/ads/" + id + "/approve", { method: "POST" });
    renderAdmin();
  } catch (e) {
    showError("تأیید انجام نشد.");
  }
}

async function adminReject(id) {
  const reason = document.getElementById("rejectReason-" + id).value.trim();
  if (!reason) {
    showError("اول دلیل رد را بنویس تا کاربر بداند چه چیزی را اصلاح کند.");
    return;
  }
  try {
    await api("/admin/ads/" + id + "/reject", {
      method: "POST",
      body: { reason }
    });
    renderAdmin();
  } catch (e) {
    showError("رد کردن انجام نشد.");
  }
}

async function renderAdminChat(userId) {
  clearInterval(window.__msgTimer);

  appEl.innerHTML = `
    <header class="topbar"><h1>گفتگو با کاربر</h1></header>
    <div style="padding:12px"><button onclick="renderAdmin()">بازگشت</button></div>
    <div id="msgList" style="display:flex;flex-direction:column;gap:8px;padding:12px 12px 90px"></div>
    <div style="position:fixed;bottom:70px;right:12px;left:12px;display:flex;gap:8px">
      <input id="msgInput" placeholder="پاسخت را بنویس..." style="flex:1;padding:12px;border-radius:12px;border:1px solid #ccc">
      <button id="msgSend">ارسال</button>
    </div>
    ${navHtml("me")}`;

  const list = document.getElementById("msgList");
  const input = document.getElementById("msgInput");
  let lastCount = -1;

  async function load() {
    try {
      const data = await api("/admin/conversations/" + userId);
      const msgs = data.messages || [];
      if (msgs.length === lastCount) return;
      lastCount = msgs.length;
      list.innerHTML = msgs.map(m => `
        <div style="align-self:${m.sender === "admin" ? "flex-end" : "flex-start"};background:${m.sender === "admin" ? "#dbeafe" : "#eee"};padding:10px 14px;border-radius:16px;max-width:80%">
          ${esc(m.body)}
        </div>`).join("");
      window.scrollTo(0, document.body.scrollHeight);
    } catch (e) {}
  }

  async function send() {
    const body = input.value.trim();
    if (!body) return;
    try {
      await api("/admin/reply/" + userId, { method: "POST", body: { body } });
      input.value = "";
      lastCount = -1;
      load();
    } catch (e) {
      showError("پاسخ ارسال نشد. دوباره تلاش کن.");
    }
  }

  document.getElementById("msgSend").onclick = send;
  input.addEventListener("keydown", e => {
    if (e.key === "Enter") send();
  });

  load();
  window.__msgTimer = setInterval(load, 2000);
}
