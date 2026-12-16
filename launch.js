// 一键启动：本地服务器 + Cloudflare 隧道，自动生成公开链接并打开浏览器
// 遇到 Cloudflare 限流(429)会自动等待重试；日志写到 tunnel.log
const { start } = require('./server');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');

const PORT = parseInt(process.env.PORT || '5678', 10);
const SITE_PATH = 'cx爱lia';
const MAX_ATTEMPTS = 20;        // 最多重试次数（限流时约 30 分钟）
const RATE_LIMIT_DELAY = 90000; // 限流时每次等 90 秒
const TRANSIENT_DELAY = 3000;   // 普通失败等 3 秒

function findCloudflared() {
  const candidates = [
    path.join(os.homedir(), 'collab-server', 'cloudflared.exe'),
    path.join(__dirname, 'cloudflared.exe'),
  ];
  for (const c of candidates) if (fs.existsSync(c)) return c;
  return 'cloudflared';
}

console.log('');
console.log('  正在启动恋爱记录网页 ...');
console.log('  (保持这个窗口开着，链接才有效；关闭窗口即停止分享)');
console.log('');

start(PORT);

const cfBin = findCloudflared();
let publicUrl = null;
let attempts = 0;
let rateLimited = false;
const logStream = fs.createWriteStream(path.join(__dirname, 'tunnel.log'), { flags: 'a' });

function onData(chunk) {
  logStream.write(chunk);
  const s = chunk.toString();
  if (/429|Too Many Requests|1015/.test(s)) rateLimited = true;
  if (publicUrl) return;
  const m = s.match(/https:\/\/[a-z0-9]+-[a-z0-9-]+\.trycloudflare\.com/);
  if (m) {
    publicUrl = m[0];
    const full = publicUrl + '/' + SITE_PATH + '/';
    const line = '='.repeat(56);
    console.log(line);
    console.log('  你的恋爱记录网页链接（发给 ta 即可）：');
    console.log('');
    console.log('  ' + full);
    console.log('');
    console.log(line);
    console.log('');
    try {
      fs.writeFileSync(path.join(__dirname, 'link.txt'), full);
      console.log('  (链接已同时保存到 link.txt)');
      console.log('');
    } catch (e) {}
    try { spawn('cmd', ['/c', 'start', '', full], { stdio: 'ignore' }); } catch (e) {}
  }
}

function startTunnel() {
  attempts++;
  rateLimited = false;
  let cf;
  try {
    cf = spawn(cfBin, ['tunnel', '--url', 'http://localhost:' + PORT, '--no-autoupdate']);
  } catch (e) {
    console.error('[错误] 无法启动 cloudflared：' + e.message);
    process.exit(1);
  }
  cf.stdout.on('data', onData);
  cf.stderr.on('data', onData);
  cf.on('exit', (code) => {
    if (publicUrl) {
      console.log('[tunnel] 隧道已断开 (code ' + code + ')。如需再次分享，重新双击 start.bat。');
      process.exit(0);
      return;
    }
    if (attempts >= MAX_ATTEMPTS) {
      console.log('[tunnel] 已重试 ' + attempts + ' 次仍未成功。可能被 Cloudflare 限流，请过十几分钟再双击 start.bat。');
      process.exit(0);
      return;
    }
    if (rateLimited) {
      console.log('[tunnel] 被 Cloudflare 限流(429)，90 秒后自动重试 (' + attempts + '/' + MAX_ATTEMPTS + ')...');
      setTimeout(startTunnel, RATE_LIMIT_DELAY);
    } else {
      console.log('[tunnel] 启动失败 (code ' + code + ')，3 秒后重试 (' + attempts + '/' + MAX_ATTEMPTS + ')...');
      setTimeout(startTunnel, TRANSIENT_DELAY);
    }
  });
}

startTunnel();

process.on('SIGINT', () => process.exit(0));
