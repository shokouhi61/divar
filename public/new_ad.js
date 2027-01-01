let selectedPhotos = [];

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

  selectedPhotos = [];

  appEl.innerHTML = `
    <h2>ثبت آگهی جدید</h2>

    <p style="font-weight:bold;color:#d97706;background:#fef3c7;padding:12px;border-radius:12px;line-height:1.9">
      دسته‌بندی را خودمان از متن آگهی‌ات تشخیص می‌دهیم، پس عنوان و توضیحات را کامل و با جزئیات بنویس تا آگهی‌ات در دسته درست قرار بگیرد.
    </p>

    <label>عنوان آگهی</label>
    <input id="fTitle" maxlength="80" placeholder="مثلاً: آیفون ۱۳ تمیز">

    <label>قیمت (درام) - اگر توافقی است خالی بگذار</label>
    <input id="fPrice" type="number" inputmode="numeric" placeholder="مثلاً: 150000">

    <label>محدوده آگهی (می‌توانی هر دو را تیک بزنی)</label>
    <div class="card" style="display:flex;flex-direction:column;gap:12px">
      <label style="display:flex;align-items:center;gap:10px;font-size:16px">
        <input id="fCityYerevan" type="checkbox" checked onchange="updateDistrict()"
          style="width:22px;height:22px">
        ایروان
      </label>
      <label style="display:flex;align-items:center;gap:10px;font-size:16px">
        <input id="fCityOther" type="checkbox" onchange="updateDistrict()"
          style="width:22px;height:22px">
        سایر شهرهای ارمنستان
      </label>
      <p class="hint" style="margin:0">هر دو را تیک بزنی یعنی کل کشور، و آگهی‌ات در جستجوی هر دو دیده می‌شود.</p>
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

    ${navHtml("new")}
  `;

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

function updateDistrict() {
  const box = document.getElementById("districtBox");
  const yerevan = document.getElementById("fCityYerevan").checked;
  const other = document.getElementById("fCityOther").checked;

  if (yerevan) {
    box.innerHTML = `
      <label>محله ایروان</label>
      <select id="fDistrict">
        ${state.districts.map(d =>
          `<option value="${esc(d)}">${esc(d)}</option>`).join("")}
      </select>`;
  } else if (other) {
    box.innerHTML = `
      <label>اسم شهرت را بنویس</label>
      <input id="fDistrict" maxlength="40" placeholder="مثلاً: گیومری">`;
  } else {
    box.innerHTML = `<p class="hint">حداقل یکی از دو گزینه بالا را تیک بزن.</p>`;
  }
}

function handlePhotos(event) {
  const files = [...event.target.files];
  for (const file of files) {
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
    ["services", "تعمیرات", ["تعمیر", "تعمیرات"]],
    ["services", "آموزش", ["آموزش", "تدریس", "کلاس زبان", "معلم"]],
    ["services", "ترجمه", ["ترجمه", "مترجم"]],
    ["services", "آرایشگری", ["آرایشگر", "آرایشگری", "کوتاهی مو"]],
    ["jobs", "کاریابی", ["کاریابی", "دفتر کاریابی", "مؤسسه کاریابی"]],
    ["jobs", "کارفرما", ["استخدام", "نیروی کار", "کارمند می‌خواهیم", "کارفرما"]],
    ["jobs", "کارجو", ["کارجو", "دنبال کار", "جویای کار"]], ["fun", "حیوانات", ["سگ", "گربه", "پرنده", "ماهی"]],
    ["fun", "کتاب و مجله", ["کتاب", "مجله"]],
    ["fun", "موسیقی", ["گیتار", "پیانو", "ویولن", "ساز"]],
    ["fun", "ورزشی", ["دمبل", "تردمیل", "وزنه", "توپ"]],
    ["business", "ابزار", ["دریل", "ابزار", "اره", "جوشکاری"]],
    ["business", "تجهیزات صنعتی", ["صنعتی", "دستگاه تولید"]],
    ["business", "عمده‌فروشی", ["عمده"]]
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

  if (!title || !description) {
    showError("عنوان و توضیحات را کامل کن.");
    return;
  }
  if (!city) {
    showError("حداقل یکی از گزینه‌های محدوده را تیک بزن.");
    return;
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
  } catch (e) {
    showError("آپلود عکس انجام نشد. دوباره تلاش کن.");
    btn.disabled = false;
    btn.textContent = "ثبت آگهی";
    return;
  }

  btn.textContent = "در حال ثبت...";
  const detected = detectCategory(title + " " + description);
  const districtEl = document.getElementById("fDistrict");

  const body = {
    category: detected.category,
    subcategory: detected.subcategory,
    title,
    description,
    price: document.getElementById("fPrice").value || null,
    city,
    district: districtEl ? districtEl.value.trim() : "",
    images: imageUrls
  };

  try {
    await api("/ads", { method: "POST", body });
    selectedPhotos = [];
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
