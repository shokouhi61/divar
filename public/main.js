async function startApp() {
  loading();
  try {
    const data = await api("/categories");
    state.categories = data.categories;
    state.cities = data.cities;
    state.districts = data.districts;
  } catch (e) {
    appEl.innerHTML = `
      <div class="card center">
        <p>اتصال به سرور برقرار نشد.</p>
        <p class="hint">اگر اولین بار است حدود یک دقیقه صبر کن.</p>
        <button onclick="startApp()">تلاش دوباره</button>
      </div>`;
    return;
  }

  try {
    state.me = await api("/me");
  } catch (e) {
    state.me = null;
  }

  renderHome();
}

startApp();
