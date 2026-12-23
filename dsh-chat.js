'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');
const readline = require('node:readline');

// DSH owns the durable agent session. Only the main process starts the CLI.
function launchOptions(cwd) {
  const prefixes = [path.join(process.env.APPDATA || '', 'npm'), ...(process.env.PATH || '').split(path.delimiter)];
  const entry = prefixes.map(p => path.join(p, 'node_modules', '@deepseek-ai', 'dsh', 'lib', 'bin.js')).find(fs.existsSync);
  if (!entry) throw new Error('未找到 DSH 命令行，请安装 DeepSeek Harness CLI。');
  const desktop = path.join(process.env.DSH_HOME || path.join(os.homedir(), '.dsh'), 'profiles', 'desktop');
  const plugin = path.join(desktop, 'node_modules', 'dsh-providers-hub', 'lib', 'index.js');
  const config = path.join(desktop, 'cordis.patch.yml');
  const args = [entry, 'headless'];
  fs.mkdirSync(cwd, { recursive: true });
  if (fs.existsSync(plugin) && fs.existsSync(config)) {
    const block = fs.readFileSync(config, 'utf8').split(/^(?=- )/m).find(s => /^- id: agent-default-model\s*$/m.test(s));
    const provider = block?.match(/^\s+provider:\s*([\w.-]+)\s*$/m)?.[1];
    const model = block?.match(/^\s+model:\s*([\w./:-]+)\s*$/m)?.[1];
    if (provider && model) {
      const patch = path.join(cwd, 'report-model.yml');
      fs.writeFileSync(patch, ['- insert:', '    - id: report-model-provider', '      name: ' + JSON.stringify(plugin.replaceAll('\\', '/')),
        '- id: agent-default-model', '  config:', '    provider: ' + JSON.stringify(provider), '    model: ' + JSON.stringify(model)].join('\n'));
      args.push('--patch', patch);
    }
  }
  return args;
}

async function runTurn({ cwd, sessionId, message, signal, onText }) {
  const args = launchOptions(cwd);
  args.push('--json');
  if (sessionId) args.push('--session-id', sessionId);
  args.push('-');
  const child = spawn('node.exe', args, {cwd, windowsHide: true, shell: false, signal, stdio: ['pipe', 'pipe', 'ignore']});
  child.stdin.on('error', () => {}); // Early exit is reported by close/error.
  child.stdin.end(message, 'utf8');
  let id = sessionId, answer = '', failure = '';
  const stream = readline.createInterface({input: child.stdout});
  stream.on('line', line => {
    let e;
    try { e = JSON.parse(line); } catch { return; } // Plugins can log diagnostics.
    if (e.type === 'session') id = e.sessionId;
    if (e.type === 'text' && typeof e.text === 'string') onText?.(e.text);
    if (e.type === 'final') answer = e.text;
    if (e.type === 'error' || e.reason?.kind === 'error') {
      const reason = e.reason?.error;
      failure = reason?.status === 401 ? 'DSH 模型鉴权失败，请检查 DSH 的模型配置。' :
        String(reason?.code || e.message || 'DSH 本轮未完成。').slice(0, 180);
    }
  });
  const code = await new Promise((resolve, reject) => { child.once('error', reject); child.once('close', resolve); });
  if (code !== 0 || failure || !id || !answer?.trim()) throw new Error(failure || 'DSH 未返回回复，请检查 DSH 的模型连接后重试。');
  return { sessionId: id, answer };
}

module.exports = { runTurn };
