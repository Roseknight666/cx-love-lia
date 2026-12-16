// publish.js — 一键发布恋爱日记：重建静态站 + 推送到 GitHub
// 用法：双击 publish.bat，或在命令行 node publish.js
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');

const ROOT = __dirname;
const TMP = path.join(os.tmpdir(), 'love-site-ghpages-tmp');
const REPO = 'https://github.com/Roseknight666/cx-love-lia.git';
const SITE = 'https://roseknight666.github.io/cx-love-lia/';

function run(cmd, cwd) {
  console.log('> ' + cmd);
  execSync(cmd, { cwd: cwd || ROOT, stdio: 'inherit' });
}

console.log('===== 1/3 重建静态站（扫描桌面约会照片）=====');
run('node build.js');

console.log('===== 2/3 提交源码到 main =====');
try { run('git add -A'); } catch (e) {}
try {
  run('git commit -m "update: ' + new Date().toISOString().slice(0, 10) + '"');
} catch (e) {
  console.log('（源码无变更，跳过提交）');
}
run('git push');

console.log('===== 3/3 部署网站到 gh-pages =====');
fs.rmSync(TMP, { recursive: true, force: true });
fs.mkdirSync(TMP, { recursive: true });
for (const f of fs.readdirSync(path.join(ROOT, 'dist'))) {
  fs.cpSync(path.join(ROOT, 'dist', f), path.join(TMP, f), { recursive: true });
}
run('git init -q', TMP);
run('git checkout -q -b gh-pages', TMP);
run('git add -A', TMP);
run('git commit -q -m "deploy ' + Date.now() + '"', TMP);
run('git remote add origin ' + REPO, TMP);
run('git push -f origin gh-pages', TMP);
fs.rmSync(TMP, { recursive: true, force: true });

console.log('\n===== 发布完成！=====');
console.log('网址: ' + SITE);
console.log('GitHub Pages 约 1 分钟后自动更新（刷新网页即可看到）。');
