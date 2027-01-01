function statusLabel(status) {
  return {
    pending: "⏳ در انتظار تأیید",
    active: "✅ منتشر شده",
    rejected: "❌ رد شده"
  }[status] || status;
}

let existingPhotos = [];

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
            <p class="hint">
              ${esc(ad.subcategory || "")} · ${esc(ad.city)}${ad.district ? "، " + esc(ad.district) : ""}
            </p>
            <p style="white-space:pre-wrap;line-height:1.9">${esc(ad.description)}</p>
            ${ad.images && ad.images.length
              ? `<div style="display:flex;gap:8px;flex-wrap:wrap;margin:8px 0">
                   ${ad.images.map(src =>
                     `<img src="${esc(src)}" style="width:72px;height:72px;object-fit:cover;border-radius:10px">`).join("")}
                 </div>`
              : ""}
            ${ad.status === "rejected" && ad.reject_reason
              ? `<p style="background:#fee2e2;color:#991b1b;padding:12px;border-radius:12px;line-height:1.9">
                   ❌ دلیل رد: ${esc(ad.reject_reason)}<br>
                   آگهی را ویرایش کن و دوباره بفرست.
                 </p>`
              : ""}
            <div style="display:flex;gap:8px">
              <button style="flex:1" onclick="renderEditAd(${ad.id})">✏️ ویرایش</button>
              <button class="secondary" style="flex:1" onclick="deleteAd(${ad.id})">حذف آگهی</button>
            </div>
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

async function renderEditAd(id) {
  loading();
  try {
    const data = await api("/my-ads");
    const ad = data.ads.find(a => a.id === id);
    if (!ad) {
      showError("آگهی پیدا نشد.");
      renderProfile();
      return;
    }

    selectedPhotos = [];
    existingPhotos = ad.images || [];
    const yerevan = ad.city === "ایروان" || ad.city === "کل ارمنستان";
    const other = ad.city === "سایر شهرهای ارمنستان" || ad.city === "کل ارمنستان";
    const selectedDistricts = ad.district
      ? ad.district.split("،").map(s => s.trim())
      : [];

    appEl.innerHTML = `
      <h2>✏️ ویرایش آگهی</h2>
      <p class="hint">${statusLabel(ad.status)}</p>
      ${ad.status === "rejected" && ad.reject_reason
        ? `<p style="background:#fee2e2;color:#991b1b;padding:12px;border-radius:12px;line-height:1.9">
             ❌ دلیل رد: ${esc(ad.reject_reason)}
           </p>`
        : ""}
      <p style="font-weight:bold;color:#d97706;background:#fef3c7;padding:12px;border-radius:12px;line-height:1.9">
        بعد از ویرایش، آگهی دوباره برای تأیید مدیر ارسال می‌شود.
      </p>

      <label>عنوان آگهی</label>
      <input id="fTitle" maxlength="80" value="${esc(ad.title)}">

      <label>قیمت (درام) - اگر توافقی است خالی بگذار</label>
      <input id="fPrice" type="number" inputmode="numeric" value="${ad.price || ""}">

      ${categoryFieldsHtml(ad.category, ad.subcategory)}

      <label>محدوده آگهی (می‌توانی هر دو را تیک بزنی)</label>
      <div class="card" style="display:flex;flex-direction:column;gap:12px">
        <label style="display:flex;align-items:center;gap:10px;font-size:16px">
          <input id="fCityYerevan" type="checkbox" ${yerevan ? "checked" : ""}
            onchange="updateDistrict()" style="width:22px;height:22px">
          ایروان
        </label>
        <label style="display:flex;align-items:center;gap:10px;font-size:16px">
          <input id="fCityOther" type="checkbox" ${other ? "checked" : ""}
            onchange="updateDistrict()" style="width:22px;height:22px">
          سایر شهرهای ارمنستان
        </label>
      </div>

      <div id="districtBox"></div>

      <label>عکس‌های فعلی</label>
      <div id="existingPreview" style="display:flex;gap:8px;flex-wrap:wrap;margin:8px 0"></div>

      <label>افزودن عکس جدید (مجموع حداکثر ۱۰ عکس)</label>
      <input id="fPhotos" type="file" accept="image/*" multiple onchange="handlePhotos(event)">
      <div id="photoPreview" style="display:flex;gap:8px;flex-wrap:wrap;margin:8px 0"></div>

      <label>توضیحات</label>
      <textarea id="fDescription" rows="6" maxlength="2000">${esc(ad.description)}</textarea>

      <button class="full" id="submitBtn" onclick="submitEditAd(${ad.id})">ذخیره و ارسال برای تأیید</button>
      <button class="secondary full" onclick="renderProfile()">بازگشت</button>

      ${navHtml("me")}
    `;

    fillSubcategories();
    updateDistrict(selectedDistricts);
    const districtInput = document.getElementById("fDistrict");
    if (districtInput && ad.district) districtInput.value = ad.district;
    renderExistingPreview();
    window.scrollTo(0, 0);
  } catch (e) {
    showError("بارگذاری آگهی انجام نشد.");
    renderProfile();
  }
}

function renderExistingPreview() {
  document.getElementById("existingPreview").innerHTML =
    existingPhotos.length
      ? existingPhotos.map((src, i) => `
          <div style="position:relative">
            <img src="${esc(src)}" style="width:72px;height:72px;object-fit:cover;border-radius:10px">
            <button type="button" onclick="removeExistingPhoto(${i})"
              style="position:absolute;top:-6px;left:-6px;width:24px;height:24px;
                     border-radius:50%;padding:0;background:#dc2626;color:#fff">×</button>
          </div>`).join("")
      : `<p class="hint">عکسی ندارد.</p>`;
}

function removeExistingPhoto(index) {
  existingPhotos.splice(index, 1);
  renderExistingPreview();
}

async function submitEditAd(id) {
  const btn = document.getElementById("submitBtn");
  const title = document.getElementById("fTitle").value.trim();
  const description = document.getElementById("fDescription").value.trim();
  const city = selectedCity();
  const district = selectedDistrictValue();

  if (!title || !description) {
    showError("عنوان و توضیحات را کامل کن.");
    return;
  }
  if (!city) {
    showError("حداقل یکی از گزینه‌های محدوده را تیک بزن.");
    return;
  }
  if (document.getElementById("fCityYerevan").checked && !district) {
    showError("حداقل یک محله را تیک بزن.");
    return;
  }
  if (existingPhotos.length + selectedPhotos.length > 10) {
    showError("مجموع عکس‌ها حداکثر ۱۰ تا می‌تواند باشد.");
    return;
  }

  btn.disabled = true;
  const imageUrls = [...existingPhotos];

  try {
    for (let i = 0; i < selectedPhotos.length; i++) {
      btn.textContent = "در حال آپلود عکس " + (i + 1) + " از " + selectedPhotos.length + "...";
      const dataUrl = await fileToDataUrl(selectedPhotos[i]);
      const uploaded = await api("/upload-photo", {
        method: "POST",
        body: { image: dataUrl }
      });
      imageUrls.push(uploaded.url);
    }

    btn.textContent = "در حال ذخیره...";

    await api("/ads/" + id, {
      method: "PUT",
      body: {
        ...selectedCategoryFields(title, description),
        title,
        description,
        price: document.getElementById("fPrice").value || null,
        city,
        district,
        images: imageUrls
      }
    });

    selectedPhotos = [];
    existingPhotos = [];
    showError("ویرایش ذخیره شد و آگهی برای تأیید مدیر ارسال شد ✅");
    renderProfile();
  } catch (e) {
    showError("ویرایش انجام نشد. دوباره تلاش کن.");
    btn.disabled = false;
    btn.textContent = "ذخیره و ارسال برای تأیید";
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
