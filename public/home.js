state.filters = { q: "", category: "", subcategory: "", cities: null, districts: null };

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
  state.filters = { q: "", category: "", subcategory: "", cities: null, districts: null };
  renderHome();
}

function searchCategory(categoryId) {
  state.filters = { q: "", category: categoryId, subcategory: "", cities: null, districts: null };
  renderHome();
}

function renderCategories() {
  appEl.innerHTML = `
    <h2>🗂️ دسته‌ها</h2>
    ${state.categories.map(c => `
      <div class="card" onclick="searchCategory('${c.id}')" style="cursor:pointer">
        <div class="ad-title">${c.icon} ${c.name}</div>
        <p class="hint">${c.subs.map(esc).join("، ")}</p>
      </div>`).join("")}
    ${navHtml("cats")}
  `;
  window.scrollTo(0, 0);
}

function checkChip(cls, value, checked, onchange) {
  return `
    <label style="display:inline-flex;align-items:center;gap:5px;padding:5px 9px;
      border-radius:999px;font-size:13px;cursor:pointer;
      background:${checked ? "#2563eb" : "#e5e7eb"};
      color:${checked ? "#fff" : "#111"}">
      <input type="checkbox" class="${cls}" value="${esc(value)}"
        ${checked ? "checked" : ""} onchange="${onchange}"
        style="width:15px;height:15px;margin:0">
      ${esc(value)}
    </label>`;
}

function filterPanelHtml() {
  const cities = state.cities;
  const selCities = state.filters.cities;
  const allCities = selCities === null;
  const cityChecked = c => allCities || selCities.includes(c);

  const districts = state.districts;
  const selDistricts = state.filters.districts;
  const allDistricts = selDistricts === null;
  const districtChecked = d => allDistricts || selDistricts.includes(d);

  return `
    <div class="card" style="padding:10px 12px">
      <strong style="font-size:14px">شهرها</strong>
      <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px">
        ${cities.map(c => checkChip("filterCityCheck", c, cityChecked(c), "syncFilterCities()")).join("")}
      </div>
    </div>
    <div class="card" style="padding:10px 12px">
      <strong style="font-size:14px">محله‌های ایروان</strong>
      <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px">
        ${checkChip("filterDistrictCheck", districts[0], allDistricts, "toggleAllFilterDistricts(this)")}
        ${districts.slice(1).map(d => checkChip("filterDistrictCheck", d, districtChecked(d), "syncFilterDistricts()")).join("")}
      </div>
    </div>`;
}

function setFilterCity(city, selected) {
  let cities = state.filters.cities === null
    ? [...state.cities]
    : [...state.filters.cities];
  if (selected && !cities.includes(city)) cities.push(city);
  if (!selected) cities = cities.filter(c => c !== city);
  state.filters.cities = cities.length === state.cities.length ? null : cities;
}

function syncFilterCities() {
  const checks = [...document.querySelectorAll(".filterCityCheck")];
  const selected = checks.filter(c => c.checked).map(c => c.value);
  state.filters.cities = selected.length === checks.length ? null : selected;
  if (!selected.includes("ایروان")) {
    state.filters.districts = [];
  } else if (state.filters.districts && !state.filters.districts.length) {
    state.filters.districts = null;
  }
  renderHome(false);
}

function toggleAllFilterDistricts(el) {
  if (el.checked) {
    state.filters.districts = null;
    setFilterCity("ایروان", true);
  } else {
    state.filters.districts = [];
    setFilterCity("ایروان", false);
  }
  renderHome(false);
}

function syncFilterDistricts() {
  const checks = [...document.querySelectorAll(".filterDistrictCheck")].slice(1);
  const selected = checks.filter(c => c.checked).map(c => c.value);
  state.filters.districts = selected.length === checks.length ? null : selected;
  setFilterCity("ایروان", selected.length > 0);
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
  const yerevanSelected = f.cities === null || f.cities.includes("ایروان");

  if ((f.cities && !f.cities.length) ||
      (yerevanSelected && f.districts && !f.districts.length)) {
    listEl.innerHTML = `<div class="card center"><p>هیچ شهری یا محله‌ای انتخاب نشده.</p></div>`;
    return;
  }

  const params = new URLSearchParams();
  if (f.q) params.set("q", f.q);
  if (f.category) params.set("category", f.category);
  if (f.subcategory) params.set("subcategory", f.subcategory);
  if (f.cities) params.set("cities", f.cities.join(","));
  if (yerevanSelected && f.districts) params.set("districts", f.districts.join(","));

  try {
    const data = await api("/ads?" + params.toString());
    listEl.innerHTML = data.ads.length
      ? data.ads.map(adCard).join("")
      : `<div class="card center"><p>آگهی‌ای پیدا نشد.</p></div>`;
  } catch (e) {
    listEl.innerHTML = `<div class="card center"><p>بارگذاری انجام نشد.</p></div>`;
  }
}

function adCard(ad) {
  const cover = ad.images && ad.images.length
    ? `<img src="${esc(ad.images[0])}" alt=""
         style="width:128px;height:128px;object-fit:cover;border-radius:12px;flex-shrink:0">`
    : `<div style="width:128px;height:128px;border-radius:12px;flex-shrink:0;
         background:#e5e7eb;display:flex;align-items:center;justify-content:center;
         font-size:44px">📦</div>`;
  return `
    <div class="card" onclick="openAd(${ad.id})"
      style="cursor:pointer;display:flex;gap:12px;align-items:center">
      <div style="flex:1;min-width:0">
        <div class="ad-title">${esc(ad.title)}</div>
        <div class="ad-price">${formatPrice(ad.price)}</div>
        <p class="hint" style="margin:4px 0 0">
          ${esc(ad.subcategory || "")} · ${esc(ad.city)}${ad.district ? "، " + esc(ad.district) : ""}
        </p>
        <p class="hint" style="margin:2px 0 0">
          ${timeAgo(ad.created_at)} · 👁️ ${Number(ad.views).toLocaleString("fa-IR")}
        </p>
      </div>
      ${cover}
    </div>`;
}
