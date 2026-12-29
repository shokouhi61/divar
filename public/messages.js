async function renderMessages() {
  loading();
  try {
    const data = await api("/messages");

    const bubbles = data.messages.length
      ? data.messages.map(m => `
          <div class="bubble ${m.sender === "user" ? "mine" : "theirs"}">
            <div>${esc(m.body)}</div>
            <small>${m.sender === "admin" ? "مدیر · " : ""}${timeAgo(m.created_at)}</small>
          </div>`).join("")
      : `<div class="card center">
           <p>سؤال یا مشکلی داری؟ اینجا برای مدیر بنویس.</p>
           <p class="hint">جواب مدیر همین‌جا و در تلگرام برایت می‌آید.</p>
         </div>`;

    appEl.innerHTML = `
      <h2>✉️ پیام به مدیر</h2>
      <div id="chatBox">${bubbles}</div>

      <textarea id="msgInput" rows="3" maxlength="1000"
        placeholder="پیامت را بنویس..."></textarea>
      <button class="full" id="sendBtn" onclick="sendMessage()">ارسال پیام</button>

      ${navHtml("msg")}
    `;

    window.scrollTo(0, document.body.scrollHeight);
  } catch (e) {
    showError("اول باید از داخل تلگرام وارد شوی.");
    renderHome();
  }
}

async function sendMessage() {
  const input = document.getElementById("msgInput");
  const body = input.value.trim();
  if (!body) return;

  const btn = document.getElementById("sendBtn");
  btn.disabled = true;
  btn.textContent = "در حال ارسال...";

  try {
    await api("/messages", { method: "POST", body: { body } });
    renderMessages();
  } catch (e) {
    showError("ارسال انجام نشد. دوباره تلاش کن.");
    btn.disabled = false;
    btn.textContent = "ارسال پیام";
  }
}
