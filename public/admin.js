async function renderAdmin() {
  clearInterval(window.__msgTimer);
  loading();
  try {
    const stats = await api("/admin/stats");
    const pending = await api("/admin/pending");
    const convs = await api("/admin/conversations");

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

        <h3>اعضا (${num((stats.usersList || []).length)})</h3>
        ${(stats.usersList || []).map(u => `
          <div class="card" style="padding:10px 12px">
            <b>${esc([u.first_name, u.last_name].filter(Boolean).join(" ") || "بدون نام")}</b>
            ${u.username ? `<span class="hint"> @${esc(u.username)}</span>` : ""}
            ${u.is_banned ? `<span style="color:#991b1b"> · مسدود</span>` : ""}
            <p class="hint" style="margin:4px 0 0">
              عضویت: ${new Date(u.created_at).toLocaleDateString("fa-IR")}
              · آخرین ورود: ${timeAgo(u.last_seen)}
              · آگهی: ${num(u.ads_count)} (فعال: ${num(u.active_ads_count)})
            </p>
          </div>`).join("") || "<p>هنوز عضوی نیست.</p>"}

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
