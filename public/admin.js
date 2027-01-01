async function renderAdmin(el) {
  clearInterval(window.__msgTimer);
  el.innerHTML = '<h2>پنل مدیریت</h2><div id="adminBox">در حال بارگذاری...</div>';
  const box = el.querySelector('#adminBox');

  const [pending, convs] = await Promise.all([
    api('/admin/ads/pending').catch(() => ({ ads: [] })),
    api('/admin/conversations').catch(() => ({ conversations: [] }))
  ]);

  box.innerHTML = `
    <h3>آگهی‌های در انتظار</h3>
    ${(pending.ads || []).map(a => `
      <div class="card">
        <b>${escapeHtml(a.title)}</b>
        <p>${escapeHtml(a.description || '')}</p>
        <button class="btn" onclick="adminApprove(${a.id})">تأیید</button>
        <button class="btn" onclick="adminReject(${a.id})">رد</button>
      </div>`).join('') || '<p>آگهی در انتظاری نیست.</p>'}
    <h3>گفتگوها</h3>
    ${(convs.conversations || []).map(c => `
      <div class="card" onclick="renderAdminChat(document.getElementById('app'), ${c.user_id})" style="cursor:pointer">
        <b>${escapeHtml(c.first_name || 'کاربر')}</b>
        <p>${escapeHtml(c.last_body || '')}</p>
      </div>`).join('') || '<p>گفتگویی نیست.</p>'}`;
}

async function adminApprove(id) {
  await api('/admin/ads/' + id + '/approve', { method: 'POST' });
  renderAdmin(document.getElementById('app'));
}

async function adminReject(id) {
  await api('/admin/ads/' + id + '/reject', { method: 'POST' });
  renderAdmin(document.getElementById('app'));
}

async function renderAdminChat(el, userId) {
  clearInterval(window.__msgTimer);
  el.innerHTML = `
    <button class="btn" onclick="renderAdmin(document.getElementById('app'))">بازگشت</button>
    <h2>گفتگو با کاربر</h2>
    <div id="msgList" style="display:flex;flex-direction:column;gap:8px;margin-bottom:12px"></div>
    <div style="display:flex;gap:8px">
      <input id="msgInput" placeholder="پاسخت را بنویس..." style="flex:1;padding:12px;border-radius:12px;border:1px solid #ccc">
      <button id="msgSend" class="btn">ارسال</button>
    </div>`;

  const list = el.querySelector('#msgList');
  const input = el.querySelector('#msgInput');
  let lastCount = -1;

  async function load() {
    try {
      const data = await api('/admin/conversations/' + userId);
      const msgs = data.messages || [];
      if (msgs.length === lastCount) return;
      lastCount = msgs.length;
      list.innerHTML = msgs.map(m => `
        <div style="align-self:${m.from_admin ? 'flex-end' : 'flex-start'};background:${m.from_admin ? '#dbeafe' : '#eee'};padding:10px 14px;border-radius:16px;max-width:80%">
          ${escapeHtml(m.body)}
        </div>`).join('');
      window.scrollTo(0, document.body.scrollHeight);
    } catch (e) {}
  }

  el.querySelector('#msgSend').onclick = async () => {
    const body = input.value.trim();
    if (!body) return;
    input.value = '';
    await api('/admin/conversations/' + userId, { method: 'POST', body: JSON.stringify({ body }) });
    lastCount = -1;
    load();
  };

  load();
  window.__msgTimer = setInterval(load, 2000);
}
