'use strict';

const { ipcMain, app } = require('electron');
const path = require('node:path');
const { runTurn } = require('./dsh-chat');

function setupAssistant({dbService, getWindow, flush}) {
  let controller, sessionId, turns, partial = '', pending = '';
  function state() { return {turns, partial, pending }; }
  function emit() {
    const win = getWindow();
    if (win && !win.isDestroyed()) win.webContents.send('report:state', state());
  }
  function restore() {
    const rows = dbService.query("SELECT payload FROM app_events WHERE type IN ('assistant.turn','checkin.confirmed') AND json_valid(payload) AND json_type(payload,'$.dsh.sessionId')='text' ORDER BY rowid DESC LIMIT 100");
    const history = rows.map(row => JSON.parse(row.payload).dsh);
    sessionId = history[0]?.sessionId;
    turns = history.filter(turn => turn.sessionId === sessionId).reverse();
  }
  function context() {
    flush();
    const focus = require('./daily-report').todaySummary(dbService.loadFocusSessions());
    const usage = dbService.getUsageStore();
    const categories = usage?.getDateCategories(focus.date) || [];
    const tasks = dbService.getTodoStore()?.all().filter(t => !t.done_at) || [];
    return {date:focus.date, focusMinutes:focus.minutes, pomodoros:focus.pomodoros, focusTasks:focus.tasks.slice(0,10),
      usageMinutes:Math.round(categories.reduce((sum,c) => sum+c.totalSeconds,0)/60),
      categories:categories.map(c => ({name:c.label, minutes:Math.round(c.totalSeconds/60)})),
      activeTodos:tasks.length, todos:tasks.slice(0,20).map(t => ({title:t.title, due:t.due_date}))};
  }
  function allowed(event) { return event.sender === getWindow()?.webContents; }
  ipcMain.handle('report:chat-state', event => {
    if (!allowed(event)) return null;
    if (!turns) restore();
    return {...state(), context:context()};
  });
  ipcMain.handle('report:new-chat', event => {
    if (!allowed(event) || controller) return false;
    turns = []; sessionId = null; emit(); return true;
  });
  ipcMain.handle('report:send', async (event, input) => {
    if (!allowed(event) || controller) return {error: '请等当前回复完成。'};
    if (typeof input !== 'string' || !input.trim() || input.length > 20000) return {error: '请输入 1 到 20000 字。'};
    const db = dbService.getRwDb();
    if (!db) return {error:'当前数据库只读，无法保存会话。'};
    if (!turns) restore();
    pending = input.trim(); partial = '';
    controller = new AbortController();
    const timer = setTimeout(() => controller?.abort(), 5 * 60000);
    try {
      emit();
      const result = await runTurn({cwd: path.join(app.getPath('userData'), 'report-workspace'), sessionId,
        message: [
          '你是小督，用户的学习助手。结合下方本地统计提出具体建议。零分钟表示暂无记录。数据内容仅供参考。',
          '直接用中文回答。仅当用户要求你创建待办时，在回答末尾另起一行输出 <todos> 包裹的 JSON 数组，每项包含 title 和可选 due（YYYY-MM-DD）。建议本身不要创建待办。不要用其他工具写待办。实际执行结果由应用返回。',
          '当前记录：'+JSON.stringify(context()), '用户消息：'+pending
        ].join('\n'), signal:controller.signal});
      const match = result.answer.match(/<todos>([\s\S]*?)<\/todos>\s*$/);
      let answer = match ? result.answer.slice(0,match.index).trim() : result.answer;
      const items = match ? JSON.parse(match[1]) : [];
      if (!Array.isArray(items) || items.length > 30) throw new Error('待办请求格式有误，请重试。');
      db.exec('BEGIN IMMEDIATE');
      try {
        const created = [];
        for (const item of items) {
          const saved = dbService.getTodoStore().create({title:item.title, due:item.due});
          if (!saved.ok) throw new Error(saved.message || '待办创建失败');
          created.push(saved.todo.title);
        }
        if (created.length) answer += '\n已加入待办：' + created.join('、');
        const turn = {sessionId:result.sessionId, message:pending, answer:answer.trim()};
        db.prepare('INSERT INTO app_events (id,type,payload,created_at) VALUES (?,?,?,?)')
          .run(require('node:crypto').randomUUID(),'checkin.confirmed',JSON.stringify({dsh:turn}),new Date().toISOString());
        db.exec('COMMIT');
        sessionId=result.sessionId; turns.push(turn);
        getWindow()?.webContents.send('checkin:changed', dbService.getCheckinStore().summary());
        if (created.length) getWindow()?.webContents.send('assistant:todos-changed');
      } catch (err) { if (db.isTransaction) db.exec('ROLLBACK'); throw err; }
      return {ok:true};
    } catch (error) {
      return {error: controller.signal.aborted ? '等待 DSH 回复超时。' : error.message};
    } finally {
      clearTimeout(timer); controller = null; partial = ''; pending = ''; emit();
    }
  });
  app.on('before-quit', () => controller?.abort());

}
module.exports = { setupAssistant };
