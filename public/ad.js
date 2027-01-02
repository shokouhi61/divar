async function openAd(id) {
  loading();
  try {
    const data = await api("/ads/" + id);
    const ad = data.ad;

    const favData = await api("/favorites").catch(() => ({ ads: [] }));
    const isFav = (favData.ads || []).some(a => Number(a.id) === Number(ad.id));

    const images = ad.images && ad.images.length
      ? ad.images.map(src => `<img class="ad-photo" src="${esc(src)}" alt="">`).join("")
      : `<div class="ad-photo no-img big">📷<br>بدون عکس</div>`;

    const contact = ad.username
      ? `<a class="btn full" href="https://t.me/${esc(ad.username)}" target="_blank">
           💬 پیام به آگهی‌دهنده
         </a>`
      : `<div class="card center">
           <p class="hint">آگهی‌دهنده نام کاربری تلگرام ندارد.</p>
         </div>`;

    appEl.innerHTML = `
      <button class="back" onclick="renderHome()">→ بازگشت</button>

      <div class="gallery">${images}</div>

      <h2>${esc(ad.title)}</h2>
      <div class="ad-price big-price">${formatPrice(ad.price)}</div>

      <div class="card">
        <p>📂 ${categoryName(ad.category)}
          ${ad.subcategory ? " · " + esc(ad.subcategory) : ""}</p>
        <p>📍 ${esc(ad.city)}${ad.district ? "، " + esc(ad.district) : ""}</p>
        <p>🕐 ${timeAgo(ad.created_at)} · 👁️ ${Number(ad.views).toLocaleString("fa-IR")} بازدید</p>
        <p>👤 ${esc(ad.first_name || "کاربر دیوار")}</p>
      </div>

      <div class="card">
        <h3>توضیحات</h3>
        <p class="desc">${esc(ad.description)}</p>
      </div>

      ${contact}

      <button class="secondary full" onclick="toggleFavorite(${ad.id}, this)">
        ${isFav ? "💔 حذف از علاقه‌مندی‌ها" : "❤️ افزودن به علاقه‌مندی‌ها"}
      </button>

      <p class="hint center">
        قبل از پرداخت، کالا را از نزدیک ببین. دیوار واسطه معامله نیست.
      </p>

      ${navHtml("home")}
    `;
    window.scrollTo(0, 0);
  } catch (e) {
    showError("آگهی پیدا نشد.");
    renderHome();
  }
}

async function toggleFavorite(id, btn) {
  btn.disabled = true;
  try {
    const data = await api("/ads/" + id + "/favorite", { method: "POST" });
    btn.textContent = data.favorite
      ? "💔 حذف از علاقه‌مندی‌ها"
      : "❤️ افزودن به علاقه‌مندی‌ها";
  } catch (e) {
    showError("اول باید از داخل تلگرام وارد شوی.");
  }
  btn.disabled = false;
}

async function renderFavorites() {
  loading();
  try {
    const data = await api("/favorites");
    appEl.innerHTML = `
      <h2>❤️ علاقه‌مندی‌ها</h2>
      ${data.ads.length
        ? data.ads.map(adCard).join("")
        : `<div class="card center"><p>هنوز چیزی را نشان نکرده‌ای.</p></div>`}
      ${navHtml("fav")}
    `;
  } catch (e) {
    showError("اول باید از داخل تلگرام وارد شوی.");
    renderHome();
  }
}
