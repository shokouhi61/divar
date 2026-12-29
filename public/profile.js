function statusLabel(status) {
  return {
    pending: "⏳ در انتظار تأیید",
    active: "✅ منتشر شده",
    rejected: "❌ رد شده"
  }[status] || status;
}

async function renderProfile() {
  loading();
  try {
    const data = await api("/my-ads");
    const user = state.me ? state.me.user : {};

    const myAds = data.ads.length
      ? data.ads.map(ad => `
          <div class="card">
            <div class="ad-title">${esc(ad.title)}</div>
            <div class="ad-price">${formatPrice(ad.price)}</div>
            <p class="hint">
              ${statusLabel(ad.status)} · ${timeAgo(ad.created_at)}
              · 👁️ ${Number(ad.views).toLocaleString("fa-IR")}
            </p>
            <button class="secondary" onclick="deleteAd(${ad.id})">حذف آگهی</button>
          </div>`).join("")
      : `<div class="card center"><p>هنوز آگهی ثبت نکرده‌ای.</p></div>`;

    appEl.innerHTML = `
      <h2>👤 ${esc(user.first_name || "کاربر دیوار")}</h2>
      ${user.username ? `<p class="hint">@${esc(user.username)}</p>` : ""}

      ${state.me && state.me.isAdmin ? `
        <button class="full" onclick="renderAdmin()">🛠️ پنل مدیریت</button>
      ` : ""}

      <h3>آگهی‌های من</h3>
      ${myAds}

      ${navHtml("me")}
    `;
  } catch (e) {
    showError("اول باید از داخل تلگرام وارد شوی.");
    renderHome();
  }
}

async function deleteAd(id) {
  const ok = tg && tg.showConfirm
    ? await new Promise(resolve => tg.showConfirm("این آگهی حذف شود؟", resolve))
    : confirm("این آگهی حذف شود؟");

  if (!ok) return;

  try {
    await api("/ads/" + id, { method: "DELETE" });
    renderProfile();
  } catch (e) {
    showError("حذف انجام نشد.");
  }
}
