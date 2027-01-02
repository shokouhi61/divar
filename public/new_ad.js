let selectedPhotos = [];

function categoryFieldsHtml(catId, sub) {
  const manual = !!catId;
  return `
    <label>دسته‌بندی آگهی</label>
    <div class="card" style="display:flex;flex-direction:column;gap:12px">
      <label style="display:flex;align-items:center;gap:10px;font-size:16px">
        <input type="radio" name="catMode" value="manual" ${manual ? "checked" : ""}
          onchange="updateCategoryMode()" style="width:22px;height:22px">
        خودم انتخاب می‌کنم
      </label>
      <label style="display:flex;align-items:center;gap:10px;font-size:16px">
        <input type="radio" name="catMode" value="auto" ${manual ? "" : "checked"}
          onchange="updateCategoryMode()" style="width:22px;height:22px">
        تشخیص سیستم از روی متن آگهی
      </label>
      <div id="manualCatBox" style="display:${manual ? "block" : "none"}">
        <label>دسته اصلی</label>
        <select id="fCategory" onchange="fillSubcategories()">
          ${state.categories.map(c =>
            `<option value="${c.id}" ${c.id === catId ? "selected" : ""}>${c.icon} ${c.name}</option>`).join("")}
        </select>
        <label>زیرشاخه</label>
        <select id="fSubcategory" data-selected="${esc(sub || "")}"></select>
      </div>
    </div>`;
}

function updateCategoryMode() {
  const mode = document.querySelector('input[name="catMode"]:checked').value;
  document.getElementById("manualCatBox").style.display =
    mode === "manual" ? "block" : "none";
}

function fillSubcategories() {
  const cat = state.categories.find(c =>
    c.id === document.getElementById("fCategory").value);
  const select = document.getElementById("fSubcategory");
  const wanted = select.dataset.selected;
  select.innerHTML = cat.subs.map(sub =>
    `<option value="${esc(sub)}" ${sub === wanted ? "selected" : ""}>${esc(sub)}</option>`).join("");
  select.dataset.selected = "";
}

function selectedCategoryFields(title, description) {
  const mode = document.querySelector('input[name="catMode"]:checked').value;
  if (mode === "manual") {
    return {
      category: document.getElementById("fCategory").value,
      subcategory: document.getElementById("fSubcategory").value
    };
  }
  const fallback = detectCategory(title + " " + description);
  return {
    category: "auto",
    fallbackCategory: fallback.category,
    fallbackSubcategory: fallback.subcategory
  };
}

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
        <a class="btn full" href="https://t.me/divar_am_ch" target="_blank">عضویت در کانال</a>
        <button class="secondary full" onclick="refreshMe()">عضو شدم، بررسی کن</button>
      </div>
      ${navHtml("new")}`;
    return;
  }

  selectedPhotos = [];
  appEl.innerHTML = `
    <h2>ثبت آگهی جدید</h2>
    <label>عنوان آگهی</label>
    <input id="fTitle" maxlength="80" placeholder="مثلاً: آیفون ۱۳ تمیز">
    <label>قیمت (درام) - اگر توافقی است خالی بگذار</label>
    <input id="fPrice" type="number" inputmode="numeric" placeholder="مثلاً: 150000">
    ${categoryFieldsHtml("", "")}
    <label>محدوده آگهی (می‌توانی هر دو را تیک بزنی)</label>
    <div class="card" style="display:flex;flex-wrap:wrap;gap:8px">
      ${checkChip("cityCheck", "ایروان", true, "updateDistrict()")}
      ${checkChip("cityCheck", "سایر شهرهای ارمنستان", false, "updateDistrict()")}
    </div>
    <div id="districtBox"></div>
    <label>عکس‌ها (حداکثر ۱۰ عکس، هر کدام حداکثر ۵ مگابایت)</label>
    <input id="fPhotos" type="file" accept="image/*" multiple onchange="handlePhotos(event)">
    <div id="photoPreview" style="display:flex;gap:8px;flex-wrap:wrap;margin:8px 0"></div>
    <label>توضیحات</label>
    <textarea id="fDescription" rows="6" maxlength="2000"
      placeholder="وضعیت کالا، دلیل فروش، شرایط تحویل..."></textarea>
    <button class="full" id="submitBtn" onclick="submitAd()">ثبت آگهی</button>
    <p class="hint center">آگهی بعد از تأیید مدیر منتشر می‌شود.</p>
    ${navHtml("new")}`;

  document.querySelectorAll(".cityCheck")[0].id = "fCityYerevan";
  document.querySelectorAll(".cityCheck")[1].id = "fCityOther";
  fillSubcategories();
  updateDistrict();
  window.scrollTo(0, 0);
}
function selectedCity() {
  const yerevan = document.getElementById("fCityYerevan").checked;
  const other = document.getElementById("fCityOther").checked;
  if (yerevan && other) return "کل ارمنستان";
  if (yerevan) return "ایروان";
  if (other) return "سایر شهرهای ارمنستان";
  return "";
}

function districtCheckboxesHtml(selected) {
  const all = state.districts[0];
  const rest = state.districts.slice(1);
  const allChecked = !selected || selected.includes(all) ||
    rest.every(d => selected.includes(d));
  return `
    <label>محله‌های ایروان (می‌توانی چند تا را تیک بزنی)</label>
    <div class="card" style="display:flex;flex-wrap:wrap;gap:8px">
      ${checkChip("districtCheck", all, allChecked, "toggleAllDistricts(this)")}
      ${rest.map(d => checkChip("districtCheck", d,
        allChecked || selected.includes(d), "syncDistrictAll()")).join("")}
    </div>`;
}

function refreshChipColors(cls) {
  document.querySelectorAll("." + cls).forEach(c => {
    c.parentElement.style.background = c.checked ? "#2563eb" : "#e5e7eb";
    c.parentElement.style.color = c.checked ? "#fff" : "#111";
  });
}

function toggleAllDistricts(el) {
  document.querySelectorAll(".districtCheck").forEach(c => c.checked = el.checked);
  refreshChipColors("districtCheck");
}

function syncDistrictAll() {
  const checks = [...document.querySelectorAll(".districtCheck")];
  checks[0].checked = checks.slice(1).every(c => c.checked);
  refreshChipColors("districtCheck");
}

function selectedDistrictValue() {
  const checks = [...document.querySelectorAll(".districtCheck")];
  if (!checks.length) {
    const input = document.getElementById("fDistrict");
    return input ? input.value.trim() : "";
  }
  if (checks[0].checked) return checks[0].value;
  return checks.slice(1).filter(c => c.checked).map(c => c.value).join("، ");
}

function updateDistrict(selected) {
  refreshChipColors("cityCheck");
  const box = document.getElementById("districtBox");
  const yerevan = document.getElementById("fCityYerevan").checked;
  const other = document.getElementById("fCityOther").checked;
  if (yerevan) {
    box.innerHTML = districtCheckboxesHtml(selected || null);
  } else if (other) {
    box.innerHTML = `
      <label>اسم شهرت را بنویس</label>
      <input id="fDistrict" maxlength="40" placeholder="مثلاً: گیومری">`;
  } else {
    box.innerHTML = `<p class="hint">حداقل یکی از دو گزینه بالا را تیک بزن.</p>`;
  }
}

function handlePhotos(event) {
  for (const file of [...event.target.files]) {
    if (selectedPhotos.length >= 10) {
      showError("حداکثر ۱۰ عکس می‌توانی انتخاب کنی.");
      break;
    }
    if (file.size > 5 * 1024 * 1024) {
      showError("عکس «" + file.name + "» بیشتر از ۵ مگابایت است.");
      continue;
    }
    selectedPhotos.push(file);
  }
  event.target.value = "";
  renderPhotoPreview();
}

function removePhoto(index) {
  selectedPhotos.splice(index, 1);
  renderPhotoPreview();
}

function renderPhotoPreview() {
  document.getElementById("photoPreview").innerHTML =
    selectedPhotos.map((file, i) => `
      <div style="position:relative">
        <img src="${URL.createObjectURL(file)}"
             style="width:72px;height:72px;object-fit:cover;border-radius:10px">
        <button type="button" onclick="removePhoto(${i})"
          style="position:absolute;top:-6px;left:-6px;width:24px;height:24px;
                 border-radius:50%;padding:0;background:#dc2626;color:#fff">×</button>
      </div>`).join("");
}

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
function detectCategory(text) {
  const t = text.toLowerCase();
  const rules = [
    ["services", "تعمیرات", ["تعمیر", "تعمیرات"]],
    ["real-estate", "هم‌خانه", ["هم‌خانه", "همخانه", "هم‌اتاق"]],
    ["real-estate", "اجاره آپارتمان", ["اجاره آپارتمان", "آپارتمان اجاره", "اجاره واحد"]],
    ["real-estate", "فروش آپارتمان", ["فروش آپارتمان", "آپارتمان فروشی"]],
    ["real-estate", "اجاره خانه و ویلا", ["اجاره خانه", "اجاره ویلا"]],
    ["real-estate", "فروش خانه و ویلا", ["فروش خانه", "فروش ویلا", "خانه فروشی"]],
    ["real-estate", "زمین و باغ", ["زمین", "باغ"]],
    ["real-estate", "مغازه و دفتر", ["مغازه", "دفتر کار", "اجاره دفتر"]],
    ["vehicles", "اجاره خودرو", ["اجاره خودرو", "اجاره ماشین"]],
    ["vehicles", "موتورسیکلت", ["موتورسیکلت", "موتور سیکلت"]],
    ["vehicles", "دوچرخه", ["دوچرخه"]],
    ["vehicles", "قطعات و لوازم خودرو", ["لاستیک", "رینگ", "قطعات خودرو", "لوازم خودرو"]],
    ["vehicles", "خودرو", ["خودرو", "ماشین", "تویوتا", "هیوندای", "کیا", "بنز", "بی‌ام‌و", "اپل", "نیسان"]],
    ["digital", "موبایل", ["موبایل", "آیفون", "iphone", "سامسونگ", "شیائومی", "گوشی"]],
    ["digital", "لپ‌تاپ و کامپیوتر", ["لپ‌تاپ", "لپتاپ", "کامپیوتر", "مک‌بوک", "مانیتور"]],
    ["digital", "تبلت", ["تبلت", "آیپد", "ipad"]],
    ["digital", "کنسول بازی", ["پلی‌استیشن", "ps5", "ps4", "ایکس‌باکس", "xbox", "کنسول"]],
    ["digital", "دوربین", ["دوربین", "لنز"]],
    ["digital", "لوازم جانبی", ["هدفون", "هندزفری", "شارژر", "ایرپاد", "airpods", "کیبورد", "ماوس"]],
    ["home", "مبلمان", ["مبل", "کاناپه", "میز", "صندلی", "کمد", "تخت"]],
    ["home", "لوازم برقی", ["یخچال", "لباسشویی", "ظرفشویی", "اجاق", "مایکروویو", "جاروبرقی", "کولر", "تلویزیون"]],
    ["home", "فرش", ["فرش", "قالی"]],
    ["home", "آشپزخانه", ["قابلمه", "ظروف", "بشقاب", "لیوان"]],
    ["personal", "کیف و کفش", ["کیف", "کفش", "کتونی"]],
    ["personal", "ساعت و زیورآلات", ["ساعت", "طلا", "نقره", "انگشتر", "گردنبند"]],
    ["personal", "پوشاک", ["لباس", "پیراهن", "شلوار", "کت", "پالتو"]],
    ["personal", "کودک و نوزاد", ["کالسکه", "نوزاد", "بچه‌گانه"]],
    ["services", "حمل‌ونقل و اسباب‌کشی", ["اسباب‌کشی", "حمل بار", "باربری", "وانت"]],
    ["services", "نظافت", ["نظافت", "تمیزکاری", "خانه‌تکانی"]],
    ["services", "آموزش", ["آموزش", "تدریس", "کلاس زبان", "معلم"]],
    ["services", "ترجمه", ["ترجمه", "مترجم"]],
    ["services", "آرایشگری", ["آرایشگر", "آرایشگری", "کوتاهی مو"]],
    ["jobs", "کاریابی", ["کاریابی", "دفتر کاریابی", "مؤسسه کاریابی"]],
    ["jobs", "کارفرما", ["استخدام", "نیروی کار", "کارمند می‌خواهیم", "کارفرما"]],
    ["jobs", "کارجو", ["کارجو", "دنبال کار", "جویای کار"]],
    ["other", "گمشده و پیداشده", ["گمشده", "گم شده", "پیدا شده"]],
    ["other", "حیوانات", ["گربه", "سگ", "پرنده", "ماهی آکواریوم"]]
  ];
  for (const [category, subcategory, words] of rules) {
    if (words.some(w => t.includes(w))) return { category, subcategory };
  }
  return { category: "other", subcategory: "سایر موارد" };
}
async function submitAd() {
  const btn = document.getElementById("submitBtn");
  const title = document.getElementById("fTitle").value.trim();
  const description = document.getElementById("fDescription").value.trim();
  const city = selectedCity();
  const district = selectedDistrictValue();

  if (!title || !description) return showError("عنوان و توضیحات را کامل کن.");
  if (!city) return showError("حداقل یکی از گزینه‌های محدوده را تیک بزن.");
  if (document.getElementById("fCityYerevan").checked && !district) {
    return showError("حداقل یک محله را تیک بزن.");
  }

  btn.disabled = true;
  const imageUrls = [];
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

    btn.textContent = "در حال ثبت...";
    await api("/ads", {
      method: "POST",
      body: {
        ...selectedCategoryFields(title, description),
        title, description,
        price: document.getElementById("fPrice").value || null,
        city, district, images: imageUrls
      }
    });

    selectedPhotos = [];
    showError("آگهی‌ات ثبت شد و بعد از تأیید مدیر منتشر می‌شود ✅");
    renderProfile();
  } catch (e) {
    showError(e.error === "not_member"
      ? "اول عضو کانال شو."
      : "ثبت آگهی انجام نشد. دوباره تلاش کن.");
    btn.disabled = false;
    btn.textContent = "ثبت آگهی";
  }
}

async function refreshMe() {
  try { state.me = await api("/me"); } catch (e) { state.me = null; }
  renderNewAd();
}
