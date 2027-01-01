async function renderMessages(el) {
  clearInterval(window.__msgTimer);

  el.innerHTML = `
    <h2>پیام به مدیر</h2>
    <div id="msgList" style="display:flex;flex-direction:column;gap:8px;margin-bottom:12px"></div>
    <div style="display:flex;gap:8px">
      <input id="msgInput" placeholder="پیامت را بنویس..." style="flex:1;padding:12px;border-radius:12px;border:1px solid #ccc">
      <button id="msgSend" class="btn">ارسال</button>
    </div>`;

  const list = el.querySelector('#msgList');
  const input = el.querySelector('#msgInput');
  let lastCount = -1;

  async function load() {
    try {
      const data = await api('/messages');
      const msgs = data.messages || [];
      if (msgs.length === lastCount) return;
      lastCount = msgs.length;
      list.innerHTML = msgs.map(m => `
        <div style="align-self:${m.from_admin ? 'flex-start' : 'flex-end'};background:${m.from_admin ? '#eee' : '#dbeafe'};padding:10px 14px;border-radius:16px;max-width:80%">
          ${escapeHtml(m.body)}
        </div>`).join('');
      window.scrollTo(0, document.body.scrollHeight);
    } catch (e) {}
  }

  el.querySelector('#msgSend').onclick = async () => {
    const body = input.value.trim();
    if (!body) return;
    input.value = '';
    await api('/messages', { method: 'POST', body: JSON.stringify({ body }) });
    lastCount = -1;
    load();
  };

  load();
  window.__msgTimer = setInterval(load, 2000);
}
