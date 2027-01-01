const appEl = document.getElementById("app");

const state = {
  categories: [],
  cities: [],
  districts: [],
  me: null,
  filters: { q: "", category: "", subcategory: "", cities: [], districts: [] }
};

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
}

function formatPrice(price) {
  if (!price) return "توافقی";
  return Number(price).toLocaleString("fa-IR") + " درام";
}

function timeAgo(date) {
  const diff = Date.now() - new Date(date).getTime();
  const min = Math.floor(diff / 60000);
  if (min < 1) return "همین حالا";
  if (min < 60) return min.toLocaleString("fa-IR") + " دقیقه پیش";
  const hour = Math.floor(min / 60);
  if (hour < 24) return hour.toLocaleString("fa-IR") + " ساعت پیش";
  const day = Math.floor(hour / 24);
  if (day < 30) return day.toLocaleString("fa-IR") + " روز پیش";
  return new Date(date).toLocaleDateString("fa-IR");
}

function loading() {
  appEl.innerHTML = `<div class="card center"><p>در حال بارگذاری...</p></div>`;
}

function navHtml(active) {
  const item = (key, icon, label, action) =>
    `<button class="${active === key ? "active" : ""}" onclick="${action}">
       <span>${icon}</span>${label}
     </button>`;
  return `
    <nav class="bottom-nav">
      ${item("home", "🏠", "خانه", "goHome()")}
      ${item("cats", "🗂️", "دسته‌ها", "renderCategories()")}
      ${item("new", "➕", "ثبت آگهی", "renderNewAd()")}
      ${item("fav", "❤️", "علاقه‌مندی‌ها", "renderFavorites()")}
      ${item("me", "👤", "من", "renderProfile()")}
    </nav>`;
}

function goHome() {
  state.filters = { q: "", category: "", subcategory: "", cities: [], districts: [] };
  renderHome();
}

function searchCategory(categoryId) {
  state.filters = { q: "", category: categoryId, subcategory: "", cities: [], districts: [] };
  renderHome();
}

function checkItem(cls, value, checked, onchange) {
  return `
    <label style="display:flex;align-items:center;gap:10px;font-size:16px">
      <input type="checkbox" class="${cls}" value="${esc(value)}"
        ${checked ? "checked" : ""} onchange="${onchange}"
        style="width:22px;height:22px">
      ${esc(value)}
    </label>`;
}

function filterPanelHtml() {
  const cities = state.cities;
  const selectedCities = state.filters.cities;
  const allCities = !selectedCities.length || selectedCities.length === cities.length;

  const districts = state.districts;
  const selectedDistricts = state.filters.districts;
  const allDistricts = !selectedDistricts.length ||
    selectedDistricts.includes(districts[0]) ||
    selectedDistricts.length === districts.length - 1;
  const showDistricts = allCities || selectedCities.includes("ایروان");

  return `
    <div class="card" style="display:flex;flex-direction:column;gap:12px">
      <strong>شهرها</strong>
      ${checkItem("filterCityCheck", "همه شهرها", allCities, "toggleAllFilterCities(this)")}
      ${cities.map(c => checkItem("filterCityCheck", c,
        allCities || selectedCities.includes(c), "syncFilterCities()")).join("")}
    </div>
    ${showDistricts ? `
    <div class="card" style="display:flex;flex-direction:column;gap:12px">
      <strong>محله‌های ایروان</strong>
      ${checkItem("filterDistrictCheck", districts[0], allDistricts, "toggleAllFilterDistricts(this)")}
      ${districts.slice(1).map(d => checkItem("filterDistrictCheck", d,
        allDistricts || selectedDistricts.includes(d), "syncFilterDistricts()")).join("")}
    </div>` : ""}`;
}

function toggleAllFilterCities(el) {
  document.querySelectorAll(".filterCityCheck").forEach(c => c.checked = el.checked);
  applyCityDistrictFilters();
}

function syncFilterCities() {
  const checks = [...document.querySelectorAll(".filterCityCheck")];
  checks[0].checked = checks.slice(1).every(c => c.checked);
  applyCityDistrictFilters();
}

function toggleAllFilterDistricts(el) {
  document.querySelectorAll(".filterDistrictCheck").forEach(c => c.checked = el.checked);
  applyCityDistrictFilters();
}

function syncFilterDistricts() {
  const checks = [...document.querySelectorAll(".filterDistrictCheck")];
  checks[0].checked = checks.slice(1).every(c => c.checked);
  applyCityDistrictFilters();
}

function applyCityDistrictFilters() {
  const cityChecks = [...document.querySelectorAll(".filterCityCheck")];
  state.filters.cities = cityChecks[0].checked
    ? []
    : cityChecks.slice(1).filter(c => c.checked).map(c => c.value);

  const districtChecks = [...document.querySelectorAll(".filterDistrictCheck")];
  state.filters.districts = !districtChecks.length || districtChecks[0].checked
    ? []
    : districtChecks.slice(1).filter(c => c.checked).map(c => c.value);

  renderHome(false);
}

function renderHome(scrollTop = true) {
  const f = state.filters;
  const currentCat = state.categories.find(c => c.id === f.category);

  appEl.innerHTML = `
    <h1>دیوار ارمنستان</h1>

    <input id="searchBox" placeholder="جستجو در آگهی‌ها..."
      value="${esc(f.q)}" oninput="onSearch(this.value)">

    <div class="chips">
      <button class="chip ${!f.category ? "active" : ""}"
        onclick="setCategory('')">همه</button>
      ${state.categories.map(c => `
        <button class="chip ${f.category === c.id ? "active" : ""}"
          onclick="setCategory('${c.id}')">${c.icon} ${c.name}</button>`).join("")}
    </div>

    ${currentCat ? `
      <div class="chips">
        <button class="chip ${!f.subcategory ? "active" : ""}"
          onclick="setSubcategory('')">همه زیرشاخه‌ها</button>
        ${currentCat.subs.map(sub => `
          <button class="chip ${f.subcategory === sub ? "active" : ""}"
            onclick="setSubcategory('${esc(sub)}')">${esc(sub)}</button>`).join("")}
      </div>` : ""}

    ${filterPanelHtml()}

    <div id="adsList"><div class="card center"><p>در حال بارگذاری...</p></div></div>

    ${navHtml("home")}
  `;

  if (scrollTop) window.scrollTo(0, 0);
  loadAds();
}

let searchTimer;
function onSearch(value) {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    state.filters.q = value.trim();
    loadAds();
  }, 400);
}

function setCategory(id) {
  state.filters.category = id;
  state.filters.subcategory = "";
  renderHome(false);
}

function setSubcategory(sub) {
  state.filters.subcategory = sub;
  renderHome(false);
}

async function loadAds() {
  const listEl = document.getElementById("adsList");
  if (!listEl) return;

  const f = state.filters;
  const params = new URLSearchParams();
  if (f.q) params.set("q", f.q);
  if (f.category) params.set("category", f.category);
  if (f.subcategory) params.set("subcategory", f.subcategory);
  if (f.cities.length) params.set("cities", f.cities.join(","));
  if (f.districts.length) params.set("districts", f.districts.join(","));

  try {
    const data = await api("/ads?" + params.toString());
    listEl.innerHTML = data.ads.length
      ? data.ads.map(adCardHtml).join("")
      : `<div class="card center"><p>آگهی‌ای پیدا نشد.</p></div>`;
  } catch (e) {
    listEl.innerHTML = `<div class="card center"><p>بارگذاری انجام نشد.</p></div>`;
  }
}

function adCardHtml(ad) {
  const cover = ad.images && ad.images.length
    ? `<img src="${esc(ad.images[0])}" alt=""
         style="width:100%;height:200px;object-fit:cover;border-radius:12px;margin-bottom:10px">`
    : "";
  return `
    <div class="card" onclick="renderAdDetail(${ad.id})" style="cursor:pointer">
      ${cover}
      <div class="ad-title">${esc(ad.title)}</div>
      <div class="ad-price">${formatPrice(ad.price)}</div>
      <p class="hint">
        ${esc(ad.subcategory || "")} · ${esc(ad.city)}${ad.district ? "، " + esc(ad.district) : ""}
        · ${timeAgo(ad.created_at)} · 👁️ ${Number(ad.views).toLocaleString("fa-IR")}
      </p>
    </div>`;
}

async function renderFavorites() {
  loading();
  try {
    const data = await api("/favorites");
    appEl.innerHTML = `
      <h2>❤️ علاقه‌مندی‌های من</h2>
      ${data.ads.length
        ? data.ads.map(adCardHtml).join("")
        : `<div class="card center"><p>هنوز آگهی‌ای را ذخیره نکرده‌ای.</p></div>`}
      ${navHtml("fav")}
    `;
  } catch (e) {
    showError("اول باید از داخل تلگرام وارد شوی.");
    renderHome();
  }
}
