const tg = window.Telegram && window.Telegram.WebApp;
if (tg) { tg.ready(); tg.expand(); }

const appEl = document.getElementById("app");

const state = {
  me: null,
  categories: [],
  cities: [],
  districts: [],
  ads: [],
  filterCategory: "",
  filterCity: "",
  search: ""
};

async function api(path, options = {}) {
  const res = await fetch("/api" + path, {
    method: options.method || "GET",
    headers: {
      "Content-Type": "application/json",
      "x-telegram-init-data": tg ? tg.initData : ""
    },
    body: options.body ? JSON.stringify(options.body) : undefined
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw data;
  return data;
}

function esc(text) {
  return String(text || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function formatPrice(price) {
  if (!price) return "توافقی";
  return Number(price).toLocaleString("fa-IR") + " درام";
}

function timeAgo(dateStr) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "همین الان";
  if (minutes < 60) return minutes.toLocaleString("fa-IR") + " دقیقه پیش";
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return hours.toLocaleString("fa-IR") + " ساعت پیش";
  const days = Math.floor(hours / 24);
  return days.toLocaleString("fa-IR") + " روز پیش";
}

function categoryName(id) {
  const found = state.categories.find(c => c.id === id);
  return found ? found.icon + " " + found.name : id;
}

function showError(text) {
  if (tg && tg.showAlert) tg.showAlert(text);
  else alert(text);
}

function loading() {
  appEl.innerHTML = `
    <div class="loading">
      <div class="spinner"></div>
      <p>در حال بارگذاری...</p>
      <p class="hint">اگر اولین بار است، ممکن است حدود یک دقیقه طول بکشد.</p>
    </div>`;
}
