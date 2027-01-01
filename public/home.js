function navHtml(active) {
  const item = (key, icon, label, fn) =>
    `<button class="nav-item ${active === key ? "active" : ""}" onclick="${fn}">
       <span>${icon}</span><small>${label}</small>
     </button>`;

  return `<nav class="bottom-nav">
    ${item("home", "🏠", "آگهی‌ها", "renderHome()")}
    ${item("new", "➕", "ثبت آگهی", "renderNewAd()")}
    ${item("fav", "❤️", "علاقه‌مندی", "renderFavorites()")}
    ${item("msg", "✉️", "پیام به مدیر", "renderMessages()")}
    ${item("me", "👤", "من", "renderProfile()")}
  </nav>`;
}

function adCard(ad) {
  const img = ad.images && ad.images[0]
    ? `<img class="ad-thumb" src="${esc(ad.images[0])}" alt="">`
    : `<div class="ad-thumb no-img">📷</div>`;

  return `<div class="ad-card" onclick="openAd(${ad.id})">
    <div class="ad-info">
      <div class="ad-title">${esc(ad.title)}</div>
      <div class="ad-price">${formatPrice(ad.price)}</div>
      <div class="ad-meta">
        ${esc(ad.city)}${ad.district ? "، " + esc(ad.district) : ""}
        · ${timeAgo(ad.created_at)}
      </div>
    </div>
    ${img}
  </div>`;
}

async function renderHome() {
  loading();
  try {
    const params = new URLSearchParams();
    if (state.filterCategory) params.set("category", state.filterCategory);
    if (state.filterCity) params.set("city", state.filterCity);
    if (state.search) params.set("q", state.search);

    const data = await api("/ads?" + params.toString());
    state.ads = data.ads;

    const chips = [`<button class="chip ${!state.filterCategory ? "active" : ""}"
        onclick="setCategory('')">همه</button>`]
      .concat(state.categories.map(c =>
        `<button class="chip ${state.filterCategory === c.id ? "active" : ""}"
          onclick="setCategory('${c.id}')">${c.icon} ${c.name}</button>`))
      .join("");

    const cityOptions = [`<option value="">کل ارمنستان (همه شهرها)</option>`]
      .concat(state.cities.map(city =>
        `<option value="${esc(city)}" ${state.filterCity === city ? "selected" : ""}>${esc(city)}</option>`))
      .join("");

    appEl.innerHTML = `
      <header class="topbar">
        <h1>دیوار</h1>
        <span class="subtitle">ایرانیان ارمنستان</span>
      </header>

      <button class="full" onclick="renderSuggestion()"
        style="background:#fef3c7;color:#92400e;font-weight:bold;margin-bottom:12px">
        💡 پیشنهاد بهبود برنامه
      </button>

      <div class="search-row">
        <input id="searchInput" placeholder="جستجو در آگهی‌ها..."
          value="${esc(state.search)}">
        <button onclick="doSearch()">🔍</button>
      </div>

      <select onchange="setCity(this.value)">${cityOptions}</select>

      <div class="chips">${chips}</div>

      ${state.ads.length
        ? state.ads.map(adCard).join("")
        : `<div class="card center">
             <p>هنوز آگهی‌ای اینجا نیست.</p>
             <p class="hint">اولین آگهی را تو ثبت کن.</p>
           </div>`}

      ${navHtml("home")}
    `;

    document.getElementById("searchInput")
      .addEventListener("keydown", e => {
        if (e.key === "Enter") doSearch();
      });
  } catch (e) {
    appEl.innerHTML = `<div class="card center">
      <p>اتصال برقرار نشد.</p>
      <button onclick="renderHome()">تلاش دوباره</button>
    </div>`;
  }
}

function setCategory(id) {
  state.filterCategory = id;
  renderHome();
}

function setCity(city) {
  state.filterCity = city;
  renderHome();
}

function doSearch() {
  state.search = document.getElementById("searchInput").value.trim();
  renderHome();
}
