async function renderAdmin() {
  clearInterval(window.__msgTimer);
  loading();
  try {
    const pending = await api("/admin/pending");
    const convs = await api("/admin/conversations");

    appEl.innerHTML = `
      <header class="topbar"><h1>پنل مدیریت</h1></header>
      <div style="padding:12px 12px 90px">
        <h3>آگهی‌های در انتظار</h3>
        ${(pending.ads || []).map(a => `
          <div class="card">
            <b>${esc(a.title)}</b>
            <p>${esc(a.description || "")}</p>
            <button onclick="adminApprove(${a.id})">تأیید</button>
            <button onclick="adminReject(${a.id})">رد</button>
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
  await api("/admin/ads/" + id + "/approve", { method: "POST" });
  renderAdmin();
}

async function adminReject(id) {
  await api("/admin/ads/" + id + "/reject", { method: "POST" });
  renderAdmin();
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
