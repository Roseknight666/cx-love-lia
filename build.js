// build.js — 把本地约会照片打包成静态站点（用于 GitHub Pages 发布）
// 运行：node build.js   → 生成 dist/ 目录
const fs = require('fs');
const path = require('path');
const os = require('os');

const ROOT = __dirname;
const PUBLIC = path.join(ROOT, 'public');
const MEDIA = path.join(ROOT, 'media');
const DIST = path.join(ROOT, 'dist');

const IMAGE_EXT = ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.bmp', '.avif'];
const VIDEO_EXT = ['.mp4', '.webm', '.mov', '.m4v', '.avi', '.mkv'];

function getDatesDir() {
  const candidates = [
    path.join(os.homedir(), 'OneDrive', 'Desktop'),
    path.join(os.homedir(), 'Desktop'),
    path.join(MEDIA, 'dates'),
  ];
  for (const c of candidates) if (fs.existsSync(c)) return c;
  return path.join(MEDIA, 'dates');
}
const DATES_DIR = getDatesDir();
const FLAT_DIR = path.join(DATES_DIR, '随手拍');
const VIDEO_DIR = path.join(DATES_DIR, '视频');

function captionFromName(f) {
  let name = f.replace(/\.[^.]+$/, '');
  name = name.replace(/^\d+[-_.\s]+/, '').trim();
  return name;
}

function parseAlbumMeta(dirPath, dir) {
  let title = dir;
  let description = '';
  const descFile = path.join(dirPath, '说明.txt');
  if (fs.existsSync(descFile)) {
    const content = fs.readFileSync(descFile, 'utf8').replace(/\r\n/g, '\n').trim();
    const lines = content.split('\n');
    const m = lines[0].match(/^标题[:：]\s*(.+)$/);
    if (m) { title = m[1].trim(); description = lines.slice(1).join('\n').trim(); }
    else { description = content; }
  }
  return { title, description };
}

function parseCaptions(dirPath, count) {
  const arr = new Array(count).fill('');
  const capFile = path.join(dirPath, '配文.txt');
  if (fs.existsSync(capFile)) {
    const lines = fs.readFileSync(capFile, 'utf8').replace(/\r\n/g, '\n').split('\n');
    for (let i = 0; i < count && i < lines.length; i++) {
      const t = lines[i].trim();
      if (t) arr[i] = t;
    }
  }
  return arr;
}

function copyFile(src, dst) {
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.copyFileSync(src, dst);
}

// 清空 dist
fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(DIST, { recursive: true });

// 复制静态资源
for (const f of ['index.html', 'style.css', 'app.js', 'config.js', 'manifest.json', 'sw.js', 'favicon.svg', 'icon-192.png', 'icon-512.png']) {
  const src = path.join(PUBLIC, f);
  if (fs.existsSync(src)) copyFile(src, path.join(DIST, f));
}

// 扫描约会（桌面数字文件夹）
const albums = [];
if (fs.existsSync(DATES_DIR)) {
  const dirs = fs.readdirSync(DATES_DIR)
    .filter((f) => /^\d+$/.test(f) && fs.statSync(path.join(DATES_DIR, f)).isDirectory())
    .sort((a, b) => parseInt(a, 10) - parseInt(b, 10));
  for (const dir of dirs) {
    const dirPath = path.join(DATES_DIR, dir);
    const files = fs.readdirSync(dirPath)
      .filter((f) => !f.startsWith('.') && IMAGE_EXT.includes(path.extname(f).toLowerCase()))
      .sort((a, b) => a.localeCompare(b, 'zh', { numeric: true, sensitivity: 'base' }));
    if (files.length === 0) continue;
    const { title, description } = parseAlbumMeta(dirPath, dir);
    const captions = parseCaptions(dirPath, files.length);
    const photos = files.map((f, i) => {
      const rel = 'photos/dates/' + dir + '/' + f;
      copyFile(path.join(dirPath, f), path.join(DIST, rel));
      return { name: f, caption: captions[i], url: rel };
    });
    albums.push({ folder: dir, title, description, cover: photos[0].url, count: photos.length, photos });
  }
}

// 随手拍照片
const flatPhotos = [];
const flatDir = FLAT_DIR;
if (fs.existsSync(flatDir)) {
  const files = fs.readdirSync(flatDir)
    .filter((f) => !f.startsWith('.') && IMAGE_EXT.includes(path.extname(f).toLowerCase()))
    .sort((a, b) => a.localeCompare(b, 'zh', { numeric: true, sensitivity: 'base' }));
  const caps = (() => { try { return fs.readFileSync(path.join(flatDir, '配文.txt'), 'utf8').replace(/\r\n/g, '\n').split('\n').map((s) => s.trim()); } catch (e) { return []; } })();
  files.forEach((f, i) => {
    const rel = 'photos/flat/' + f;
    copyFile(path.join(flatDir, f), path.join(DIST, rel));
    flatPhotos.push({ name: f, caption: caps[i] || '', url: rel });
  });
}

// 视频
const videos = [];
const videoDir = VIDEO_DIR;
if (fs.existsSync(videoDir)) {
  const files = fs.readdirSync(videoDir)
    .filter((f) => !f.startsWith('.') && VIDEO_EXT.includes(path.extname(f).toLowerCase()))
    .sort((a, b) => a.localeCompare(b, 'zh', { numeric: true, sensitivity: 'base' }));
  const caps = (() => { try { return fs.readFileSync(path.join(videoDir, '配文.txt'), 'utf8').replace(/\r\n/g, '\n').split('\n').map((s) => s.trim()); } catch (e) { return []; } })();
  files.forEach((f, i) => {
    const rel = 'videos/' + f;
    copyFile(path.join(videoDir, f), path.join(DIST, rel));
    videos.push({ name: f, caption: caps[i] || '', url: rel });
  });
}

// 生成 data.js
let nextDate = '';
let profile = { nickname: '', avatar: 'male' };
try {
  const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'site-config.json'), 'utf8'));
  nextDate = cfg.nextDate || '';
  profile = cfg.profile || profile;
} catch (e) {}
let messages = [];
try { messages = JSON.parse(fs.readFileSync(path.join(ROOT, 'messages.json'), 'utf8')); } catch (e) {}
messages = (Array.isArray(messages) ? messages : []).sort((a, b) => b.time - a.time);
let posts = [];
try { posts = JSON.parse(fs.readFileSync(path.join(ROOT, 'posts.json'), 'utf8')); } catch (e) {}
posts = (Array.isArray(posts) ? posts : []).sort((a, b) => b.time - a.time).map((p) => {
  const photos = (p.photos || []).map((url) => {
    const name = path.basename(url);
    const src = path.join(ROOT, 'post-photos', name);
    if (fs.existsSync(src)) { copyFile(src, path.join(DIST, 'post-photos', name)); return 'post-photos/' + name; }
    return url;
  });
  return { id: p.id, nickname: p.nickname, avatar: p.avatar, text: p.text, photos, time: p.time };
});

const dataJs =
  '// 自动生成，勿手动编辑\n' +
  'window.ALBUMS = ' + JSON.stringify(albums, null, 2) + ';\n' +
  'window.PHOTOS = ' + JSON.stringify(flatPhotos, null, 2) + ';\n' +
  'window.VIDEOS = ' + JSON.stringify(videos, null, 2) + ';\n' +
  'window.NEXT_DATE = ' + JSON.stringify(nextDate) + ';\n' +
  'window.PROFILE = ' + JSON.stringify(profile) + ';\n' +
  'window.POSTS = ' + JSON.stringify(posts, null, 2) + ';\n' +
  'window.MESSAGES = ' + JSON.stringify(messages, null, 2) + ';\n';
fs.writeFileSync(path.join(DIST, 'data.js'), dataJs, 'utf8');

// 统计
let photoCount = 0;
for (const a of albums) photoCount += a.count;
console.log('构建完成 → dist/');
console.log('  约会数:', albums.length, '| 约会照片:', photoCount, '张 | 随手拍:', flatPhotos.length, '张 | 视频:', videos.length, '个');
for (const a of albums) console.log('   -', a.title, '(' + a.count + '张)');
