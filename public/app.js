const app = document.getElementById("app");
const tg = window.Telegram && window.Telegram.WebApp;

if (tg) {
  tg.ready();
  tg.expand();
}

function escapeHtml(text) {
  return String(text || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

async function start() {
  try {
    const res = await fetch("/health");
    const data = await res.json();

    if (!data.ok) throw new Error("bad_health");

    app.innerHTML = `
      <h1>دیوار</h1>
      <div class="card">
        <p>برنامه با موفقیت وصل شد.</p>
        <p class="hint">به‌زودی آگهی‌ها اینجا نمایش داده می‌شوند.</p>
      </div>
    `;
  } catch (e) {
    app.innerHTML = `
      <div class="card">
        <p>اتصال برقرار نشد.</p>
        <p class="hint">چند لحظه صبر کن و دوباره تلاش کن.</p>
        <button onclick="location.reload()">تلاش دوباره</button>
      </div>
    `;
  }
}

start();
