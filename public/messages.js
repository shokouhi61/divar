async function renderMessages() {
  clearInterval(window.__msgTimer);

  appEl.innerHTML = `
    <header class="topbar"><h1>پیام به مدیر</h1></header>
    <div id="msgList" style="display:flex;flex-direction:column;gap:8px;padding:12px 12px 90px"></div>
    <div style="position:fixed;bottom:70px;right:12px;left:12px;display:flex;gap:8px">
      <input id="msgInput" placeholder="پیامت را بنویس..." style="flex:1;padding:12px;border-radius:12px;border:1px solid #ccc">
      <button id="msgSend">ارسال</button>
    </div>
    ${navHtml("msg")}`;

  const list = document.getElementById("msgList");
  const input = document.getElementById("msgInput");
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

  document.getElementById("msgSend").onclick = async () => {
    const body = input.value.trim();
    if (!body) return;
    input.value = "";
    await api("/messages", { method: "POST", body: JSON.stringify({ body }) });
    lastCount = -1;
    load();
  };

  load();
  window.__msgTimer = setInterval(load, 2000);
}
