function renderNewAd() {
  if (!state.me) {
    showError("برای ثبت آگهی از داخل تلگرام وارد شو.");
    return;
  }

  if (!state.me.isMember) {
    appEl.innerHTML = `
      <h2>ثبت آگهی</h2>
      <div class="card center">
        <p>برای ثبت آگهی اول باید عضو کانال دیوار شوی.</p>
        <a class="btn full" href="https://t.me/divar_am_ch" target="_blank">
          عضویت در کانال
        </a>
        <button class="secondary full" onclick="refreshMe()">عضو شدم، بررسی کن</button>
      </div>
      ${navHtml("new")}
    `;
    return;
  }

  const catOptions = state.categories.map(c =>
    `<option value="${c.id}">${c.icon} ${c.name}</option>`).join("");

  const cityOptions = state.cities.map(city =>
    `<option value="${esc(city)}">${esc(city)}</option>`).join("");

  appEl.innerHTML = `
    <h2>ثبت آگهی جدید</h2>

    <label>دسته‌بندی</label>
    <select id="fCategory" onchange="updateSubs()">${catOptions}</select>

    <label>زیرمجموعه</label>
    <select id="fSubcategory"></select>

    <label>عنوان آگهی</label>
    <input id="fTitle" maxlength="80" placeholder="مثلاً: آیفون ۱۳ تمیز">

    <label>قیمت (درام) - اگر توافقی است خالی بگذار</label>
    <input id="fPrice" type="number" inputmode="numeric" placeholder="مثلاً: 150000">

    <label>شهر</label>
    <select id="fCity" onchange="updateDistrict()">${cityOptions}</select>

    <div id="districtBox"></div>

    <label>توضیحات</label>
    <textarea id="fDescription" rows="6" maxlength="2000"
      placeholder="وضعیت کالا، دلیل فروش، شرایط تحویل..."></textarea>

    <button class="full" id="submitBtn" onclick="submitAd()">ثبت آگهی</button>
    <p class="hint center">آگهی بعد از تأیید مدیر منتشر می‌شود.</p>

    ${navHtml("new")}
  `;

  updateSubs();
  updateDistrict();
  window.scrollTo(0, 0);
}

function updateSubs() {
  const cat = state.categories.find(
    c => c.id === document.getElementById("fCategory").value
  );
  document.getElementById("fSubcategory").innerHTML =
    (cat ? cat.subs : []).map(s =>
      `<option value="${esc(s)}">${esc(s)}</option>`).join("");
}

function updateDistrict() {
  const city = document.getElementById("fCity").value;
  const box = document.getElementById("districtBox");

  if (city === "ایروان") {
    box.innerHTML = `
      <label>محله</label>
      <select id="fDistrict">
        ${state.districts.map(d =>
          `<option value="${esc(d)}">${esc(d)}</option>`).join("")}
      </select>`;
  } else {
    box.innerHTML = `
      <label>اسم شهرت را بنویس</label>
      <input id="fDistrict" maxlength="40" placeholder="مثلاً: گیومری">`;
  }
}

async function submitAd() {
  const btn = document.getElementById("submitBtn");
  btn.disabled = true;
  btn.textContent = "در حال ثبت...";

  const body = {
    category: document.getElementById("fCategory").value,
    subcategory: document.getElementById("fSubcategory").value,
    title: document.getElementById("fTitle").value.trim(),
    description: document.getElementById("fDescription").value.trim(),
    price: document.getElementById("fPrice").value || null,
    city: document.getElementById("fCity").value,
    district: document.getElementById("fDistrict").value.trim(),
    images: []
  };

  if (!body.title || !body.description) {
    showError("عنوان و توضیحات را کامل کن.");
    btn.disabled = false;
    btn.textContent = "ثبت آگهی";
    return;
  }

  try {
    await api("/ads", { method: "POST", body });
    showError("آگهی‌ات ثبت شد و بعد از تأیید مدیر منتشر می‌شود ✅");
    renderProfile();
  } catch (e) {
    if (e.error === "not_member") {
      showError("اول عضو کانال شو.");
      await refreshMe();
    } else {
      showError("ثبت آگهی انجام نشد. دوباره تلاش کن.");
    }
    btn.disabled = false;
    btn.textContent = "ثبت آگهی";
  }
}

async function refreshMe() {
  try {
    state.me = await api("/me");
  } catch (e) {
    state.me = null;
  }
  renderNewAd();
}
