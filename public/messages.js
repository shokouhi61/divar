function renderSuggestion() {
  const user = state.me ? state.me.user : {};
  const who = user.username ? "@" + user.username : (user.first_name || "کاربر دیوار");
  window.__msgPrefill = "پیشنهاد/ انتقاد از " + who + ": ";
  renderMessages();
}

async function renderMessages() {
  clearInterval(window.__msgTimer);

  const isSuggestion = !!window.__msgPrefill;

  appEl.innerHTML = `
    <header class="topbar"><h1>${isSuggestion ? "💡 پیشنهاد / انتقاد" : "پیام به مدیر"}</h1></header>
    ${isSuggestion ? `<p class="hint center" style="padding:0 12px">پیشنهاد یا انتقادت را بنویس و ارسال کن، مستقیم به مدیر می‌رسد.</p>` : ""}
    <div id="msgList" style="display:flex;flex-direction:column;gap:8px;padding:12px 12px 90px"></div>
    <div style="position:fixed;bottom:70px;right:12px;left:12px;display:flex;gap:8px">
      <input id="msgInput" placeholder="پیامت را بنویس..." style="flex:1;padding:12px;border-radius:12px;border:1px solid #ccc">
      <button id="msgSend">ارسال</button>
    </div>
    ${navHtml("me")}`;

  const list = document.getElementById("msgList");
  const input = document.getElementById("msgInput");

  if (window.__msgPrefill) {
    input.value = window.__msgPrefill;
    window.__msgPrefill = null;
    input.focus();
  }

  let lastCount = -1;

  async function load() {
    try {
      const data = await api("/messages");
      const msgs = data.messages || [];
      if (msgs.length === lastCount) return;
      lastCount = msgs.length;
      list.innerHTML = msgs.map(m => `
        <div style="align-self:${m.sender === "admin" ? "flex-start" : "flex-end"};background:${m.sender === "admin" ? "#eee" : "#dbeafe"};padding:10px 14px;border-radius:16px;max-width:80%">
          ${esc(m.body)}
        </div>`).join("");
      window.scrollTo(0, document.body.scrollHeight);
    } catch (e) {}
  }

  async function send() {
    const body = input.value.trim();
    if (!body) return;
    try {
      await api("/messages", { method: "POST", body: { body } });
      input.value = "";
      lastCount = -1;
      load();
    } catch (e) {
      showError("پیام ارسال نشد. دوباره تلاش کن.");
    }
  }

  document.getElementById("msgSend").onclick = send;
  input.addEventListener("keydown", e => {
    if (e.key === "Enter") send();
  });

  load();
  window.__msgTimer = setInterval(load, 2000);
}
