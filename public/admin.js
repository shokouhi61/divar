async function renderAdmin() {
  loading();
  try {
    const stats = await api("/admin/stats");
    const pending = await api("/admin/pending");
    const convs = await api("/admin/conversations");

    const pendingHtml = pending.ads.length
      ? pending.ads.map(ad => `
          <div class="card">
            <div class="ad-title">${esc(ad.title)}</div>
            <div class="ad-price">${formatPrice(ad.price)}</div>
            <p class="hint">
              ${categoryName(ad.category)} · ${esc(ad.city)}
              ${ad.district ? "، " + esc(ad.district) : ""}
              <br>از: ${esc(ad.first_name || "")}
              ${ad.username ? "@" + esc(ad.username) : ""}
            </p>
            <p class="desc">${esc(ad.description)}</p>
            <div class="row">
              <button onclick="approveAd(${ad.id})">✅ تأیید</button>
              <button class="danger" onclick="rejectAd(${ad.id})">❌ رد</button>
            </div>
          </div>`).join("")
      : `<div class="card center"><p>آگهی در انتظار تأیید نداری 🎉</p></div>`;

    const convHtml = convs.conversations.length
      ? convs.conversations.map(c => `
          <div class="card" onclick="openConversation(${c.user_id}, '${esc(c.first_name || "")}')">
            <b>${esc(c.first_name || "کاربر")}</b>
            ${c.username ? `<span class="hint">@${esc(c.username)}</span>` : ""}
            <p class="hint">${esc(c.body.slice(0, 80))}</p>
            <p class="hint">${timeAgo(c.created_at)}</p>
          </div>`).join("")
      : `<div class="card center"><p>هنوز پیامی نیامده.</p></div>`;

    appEl.innerHTML = `
      <button class="back" onclick="renderProfile()">→ بازگشت</button>
      <h2>🛠️ پنل مدیریت</h2>

      <div class="stats">
        <div class="stat"><b>${stats.users.toLocaleString("fa-IR")}</b><small>کاربر</small></div>
        <div class="stat"><b>${stats.activeAds.toLocaleString("fa-IR")}</b><small>آگهی فعال</small></div>
        <div class="stat"><b>${stats.pendingAds.toLocaleString("fa-IR")}</b><small>در انتظار</small></div>
        <div class="stat"><b>${stats.userMessages.toLocaleString("fa-IR")}</b><small>پیام</small></div>
      </div>

      <h3>آگهی‌های در انتظار تأیید</h3>
      ${pendingHtml}

      <h3>گفتگو با کاربران</h3>
      ${convHtml}

      ${navHtml("me")}
    `;
  } catch (e) {
    showError("دسترسی مدیریت نداری.");
    renderHome();
  }
}

async function approveAd(id) {
  await api("/admin/ads/" + id + "/approve", { method: "POST" });
  renderAdmin();
}

async function rejectAd(id) {
  await api("/admin/ads/" + id + "/reject", { method: "POST" });
  renderAdmin();
}

async function openConversation(userId, name) {
  loading();
  const data = await api("/admin/conversations/" + userId);

  const bubbles = data.messages.map(m => `
    <div class="bubble ${m.sender === "admin" ? "mine" : "theirs"}">
      <div>${esc(m.body)}</div>
      <small>${timeAgo(m.created_at)}</small>
    </div>`).join("");

  appEl.innerHTML = `
    <button class="back" onclick="renderAdmin()">→ بازگشت</button>
    <h2>✉️ ${esc(name)}</h2>
    <div>${bubbles}</div>
    <textarea id="replyInput" rows="3" maxlength="1000"
      placeholder="جوابت را بنویس..."></textarea>
    <button class="full" onclick="sendReply(${userId}, '${esc(name)}')">ارسال جواب</button>
    ${navHtml("me")}
  `;
  window.scrollTo(0, document.body.scrollHeight);
}

async function sendReply(userId, name) {
  const body = document.getElementById("replyInput").value.trim();
  if (!body) return;
  await api("/admin/reply/" + userId, { method: "POST", body: { body } });
  openConversation(userId, name);
}
