'use strict';

(() => {
  const A = window.WGApp;
  const { wg, $, esc, humanIn, state, toast } = A;

  function reminderWhen(r) {
    if (!window.WGWhen) return 'unknown';
    const threshold = state.next ? state.next.nextFromMinutes : undefined;
    return window.WGWhen.whenOf(r.time, threshold);
  }

  function nextTargetMs() {
    const n = state.next;
    if (!n) return null;
    const [h, m] = String(n.time).split(':').map(Number);
    const now = new Date();
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, m, 0, 0);
    if (n.tomorrow || d.getTime() <= now.getTime()) d.setDate(d.getDate() + 1);
    return d.getTime();
  }

  function paintCountdown() {
    const el = $('#next-countdown');
    if (!el) return;
    const target = nextTargetMs();
    el.textContent = target ? humanIn(target - Date.now()) : '';
  }

  function dayTrackHtml(rows) {
    const now = new Date();
    const nowMin = now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;
    const nowPct = Math.min(100, (nowMin / 1440) * 100);
    const ticks = rows.map((r) => {
      const [h, m] = String(r.time).split(':').map(Number);
      if (!Number.isFinite(h)) return '';
      const pct = Math.min(100, ((h * 60 + m) / 1440) * 100);
      const w = reminderWhen(r);
      return `<span class="dt-tick ${w}" style="left:${pct.toFixed(2)}%" title="${esc(r.time)} · ${esc(r.label || '')}"></span>`;
    }).join('');
    const hours = [0, 6, 12, 18, 24].map((h) => {
      const pct = (h / 24) * 100;
      return `<span style="left:${pct}%">${h}:00</span>`;
    }).join('');
    return `<div class="day-track" aria-hidden="true">
      <div class="dt-line"></div>${ticks}
      <div class="dt-now" style="left:${nowPct.toFixed(2)}%"></div>
      <div class="dt-hours">${hours}</div>
    </div>`;
  }

  function pageReminders() {
    const rows = state.reminders || [];
    const next = state.next;
    const enabled = rows.filter((r) => r.enabled === 1).length;
    const checkin = state.checkin;

    const list = rows.length ? rows.map((r) => {
      const when = reminderWhen(r);
      const stateText = when === 'past' ? '已过' : when === 'next' ? '下一条' : when === 'future' ? '待发' : '';
      return `<div class="rem-row ${when}">
        <span class="r-time">${esc(r.time)}</span>
        <span class="r-dot"></span>
        <span class="r-label">${esc(r.label || '提醒')}</span>
        <span class="r-state">${r.enabled === 1 ? stateText : '已停用'}</span>
      </div>`;
    }).join('')
      : `<div class="empty">${state.remErr ? `读取提醒失败：<b>${esc(state.remErr)}</b>` : '数据库里还没有提醒。'}</div>`;

    const checkinLine = checkin
      ? `<span class="chip gold">连续 ${checkin.days} 天</span><span class="chip">${checkin.todayDone ? '今天已打卡' : '今天还没打卡'}</span>`
      : '';

    return `
      <div class="page-head">
        <div>
          <h1>提醒</h1>
          <p class="page-sub">到点弹出提醒窗，可以打开小督查看建议。</p>
        </div>

      </div>

      <section class="next-card">
        <div>
          <div class="next-label">${next ? (next.tomorrow ? '下一次提醒 · 明天' : '下一次提醒') : '下一次提醒'}</div>
          <div class="next-time">${next ? esc(next.time) : '—'}</div>
          <div class="next-name">${next ? esc(next.label || '提醒') : (rows.length ? '今天已经全部提醒过了' : '还没有提醒')}
            <span class="cd" id="next-countdown">${next ? '' : ''}</span></div>
          <div class="next-flow">
            <span class="chip">已启用 ${enabled} / ${rows.length}</span>
            ${checkinLine}
          </div>
        </div>
        ${dayTrackHtml(rows)}
      </section>

      <section class="rem-list">
        <div class="rem-list-head"><h2>今天的时间轴</h2><span>共 ${rows.length} 条 · 按时间排序</span></div>
        ${list}
      </section>

      <p class="page-foot">
        提醒时间存在本地数据库里，这一版是<b>只读</b>的：改时间 / 删除还没接上。
        免打扰只会暂停弹窗，提醒照常判定与记录。
      </p>`;
  }

  A.paintCountdown = paintCountdown;
  A.pages.reminders = pageReminders;
})();
