'use strict';
(() => {
  const form = document.querySelector('#assistant-form'), input = document.querySelector('#assistant-input');
  const messages = document.querySelector('#assistant-messages'), statusLine = document.querySelector('#assistant-status');
  const send = document.querySelector('#assistant-send'), fresh = document.querySelector('#assistant-new');
  const thread = document.querySelector('#assistant-thread');
  const prompts = document.querySelector('#assistant-prompts');
  prompts.onclick = event => {
    const button = event.target.closest('[data-prompt]');
    if (!button || sending || send.disabled) return;
    input.value = button.dataset.prompt;
    input.focus();
  };
  let sending = false;
  const markdown = window.markdownit({html:false, breaks:true}).disable(["image","link","autolink"]);
  function bubble(role, text) {
    const article = document.createElement('article'), label = document.createElement('small'), p = document.createElement(role === 'user' ? 'p' : 'div');
    article.className = role; label.textContent = role === 'user' ? '我' : '小督'; p.className = 'message-body';
    if (role === 'assistant') p.innerHTML = markdown.render(text);
    else p.textContent = text;
    article.append(label, p); return article;
  }
  function render(state) {
    const bottom = thread.scrollHeight - thread.clientHeight - thread.scrollTop < 48;
    if (state.context) {
      const c = state.context;
      document.querySelector('#usage-min').textContent = c.usageMinutes;
      document.querySelector('#focus-min').textContent = c.focusMinutes;
      document.querySelector('#todo-count').textContent = c.activeTodos;
      const date = document.querySelector('#assistant-date');
      date.dateTime = c.date;
      date.textContent = new Date(c.date + 'T12:00:00').toLocaleDateString('zh-CN', {month:'long',day:'numeric',weekday:'long'});
      document.querySelector('#assistant-tip').textContent = c.todos.length ? '可以先从「' + c.todos[0].title + '」开始，留出一段不切换应用的时间。' :
        c.pomodoros ? '今天已完成 ' + c.pomodoros + ' 个番茄。下一轮想推进哪件事？' : '还没有今天的专注记录。选一件小事，从一个番茄开始吧。';
    }
    prompts.hidden = !!state.pending || !!state.turns?.length || !!input.value;
    messages.replaceChildren();
    for (const turn of state.turns || []) messages.append(bubble('user', turn.message), bubble('assistant', turn.answer));
    if (state.pending) messages.append(bubble('user', state.pending), bubble('assistant', state.partial || '小督正在思考…'));
    fresh.disabled = send.disabled = input.disabled = !!state.pending || sending;
    if (bottom) thread.scrollTop = thread.scrollHeight;
  }
  window.api.onAssistantState(render);
  window.WGApp.refreshAssistant = async () => {
    try { render(await window.api.assistantState()); } catch { statusLine.textContent = '读取当天记录失败。'; }
  };
  form.onsubmit = async event => {
    event.preventDefault();
    if (sending || !input.value.trim()) return;
    sending = true; send.disabled = fresh.disabled = input.disabled = true; statusLine.textContent = '';
    try {
      const result = await window.api.assistantSend(input.value);
      if (result.ok) { input.value = ''; await window.WGApp.refreshAssistant(); }
      statusLine.textContent = result.error || result.warning || '';
    } catch { statusLine.textContent = '连接中断，请重新打开小督。'; }
    finally { sending = false; send.disabled = fresh.disabled = input.disabled = false; input.focus(); }
  };
  fresh.onclick = async () => { if (await window.api.assistantNew()) { statusLine.textContent = ''; input.focus(); } };
  input.onkeydown = event => { if (event.ctrlKey && event.key === 'Enter' && !event.isComposing) form.requestSubmit(); };
})();
