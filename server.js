// 恋爱记录网页 · 本地服务器（零依赖，仅用 Node 内置模块）
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { URL } = require('url');

const ROOT = __dirname;
const PUBLIC_DIR = path.join(ROOT, 'public');
const MEDIA_DIR = path.join(ROOT, 'media');
const PORT = parseInt(process.env.PORT || '5678', 10);
const SITE_PATH = 'cx爱lia';

// 约会照片来源目录：用户真实桌面（OneDrive 优先），只识别数字命名的文件夹（1、2、3…）
function getDatesDir() {
  const candidates = [
    path.join(os.homedir(), 'OneDrive', 'Desktop'),
    path.join(os.homedir(), 'Desktop'),
    path.join(MEDIA_DIR, 'dates'),
  ];
  for (const c of candidates) if (fs.existsSync(c)) return c;
  return path.join(MEDIA_DIR, 'dates');
}
const DATES_DIR = process.env.DATES_DIR || getDatesDir();
const FLAT_DIR = path.join(DATES_DIR, '随手拍');
const VIDEO_DIR = path.join(DATES_DIR, '视频');
const CONFIG_FILE = path.join(ROOT, 'site-config.json');
const MESSAGES_FILE = path.join(ROOT, 'messages.json');
const POSTS_FILE = path.join(ROOT, 'posts.json');
const POST_PHOTOS_DIR = path.join(ROOT, 'post-photos'); // 网址路径里会包含这个名字

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.m4v': 'video/x-m4v',
  '.avi': 'video/x-msvideo',
  '.mkv': 'video/x-matroska',
  '.mp3': 'audio/mpeg',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
};

const IMAGE_EXT = ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.bmp', '.avif'];
const VIDEO_EXT = ['.mp4', '.webm', '.mov', '.m4v', '.avi', '.mkv'];

function mimeOf(file) {
  return MIME[path.extname(file).toLowerCase()] || 'application/octet-stream';
}

function listFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((f) => !f.startsWith('.'));
}

function naturalSort(a, b) {
  return a.name.localeCompare(b.name, 'zh', { numeric: true, sensitivity: 'base' });
}

// 从文件名提取配文：去掉扩展名和开头的 "01- " 这类序号前缀
function captionFromName(f) {
  let name = f.replace(/\.[^.]+$/, '');
  name = name.replace(/^\d+[-_.\s]+/, '').trim();
  return name;
}

// 读取约会元信息：说明.txt 首行可写「标题：xxx」覆盖文件夹名，其余为简介
function parseAlbumMeta(dirPath, dir) {
  let title = dir;
  let description = '';
  const descFile = path.join(dirPath, '说明.txt');
  if (fs.existsSync(descFile)) {
    const content = fs.readFileSync(descFile, 'utf8').replace(/\r\n/g, '\n').trim();
    const lines = content.split('\n');
    const m = lines[0].match(/^标题[:：]\s*(.+)$/);
    if (m) {
      title = m[1].trim();
      description = lines.slice(1).join('\n').trim();
    } else {
      description = content;
    }
  }
  return { title, description };
}

// 读取配文.txt：一行对应一张照片（按文件名顺序），空白行则回退到文件名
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

// 扫描 media/dates/ 下的子文件夹，每个文件夹 = 一次约会
function scanAlbums() {
  const datesDir = DATES_DIR;
  if (!fs.existsSync(datesDir)) return [];
  return fs.readdirSync(datesDir)
    .filter((f) => !f.startsWith('.') && /^\d+$/.test(f) && fs.statSync(path.join(datesDir, f)).isDirectory())
    .sort((a, b) => parseInt(a, 10) - parseInt(b, 10))
    .map((dir) => {
      const dirPath = path.join(datesDir, dir);
      const files = fs.readdirSync(dirPath)
        .filter((f) => !f.startsWith('.') && IMAGE_EXT.includes(path.extname(f).toLowerCase()))
        .sort((a, b) => a.localeCompare(b, 'zh', { numeric: true, sensitivity: 'base' }));
      if (files.length === 0) return null;
      const { title, description } = parseAlbumMeta(dirPath, dir);
      const captions = parseCaptions(dirPath, files.length);
      const photos = files.map((f, i) => ({
        name: f,
        caption: captions[i],
        url: '/' + SITE_PATH + '/media/dates/' + encodeURIComponent(dir) + '/' + encodeURIComponent(f),
      }));
      return {
        id: encodeURIComponent(dir),
        folder: dir,
        title,
        description,
        cover: photos[0].url,
        count: photos.length,
        photos,
      };
    })
    .filter(Boolean);
}

function scanMedia() {
  const photoFiles = listFiles(FLAT_DIR)
    .filter((f) => IMAGE_EXT.includes(path.extname(f).toLowerCase()))
    .sort((a, b) => a.localeCompare(b, 'zh', { numeric: true, sensitivity: 'base' }));
  const photoCaptions = readCaptionLines(path.join(FLAT_DIR, '配文.txt'));
  const photos = photoFiles.map((f, i) => ({
    name: f,
    caption: photoCaptions[i] || '',
    url: '/' + SITE_PATH + '/media/photos/' + encodeURIComponent(f),
  }));

  const videoFiles = listFiles(VIDEO_DIR)
    .filter((f) => VIDEO_EXT.includes(path.extname(f).toLowerCase()))
    .sort((a, b) => a.localeCompare(b, 'zh', { numeric: true, sensitivity: 'base' }));
  const videoCaptions = readCaptionLines(path.join(VIDEO_DIR, '配文.txt'));
  const videos = videoFiles.map((f, i) => ({
    name: f,
    caption: videoCaptions[i] || '',
    url: '/' + SITE_PATH + '/media/videos/' + encodeURIComponent(f),
  }));

  const albums = scanAlbums();
  return { photos, videos, albums };
}

// 支持 HTTP Range（视频拖动进度条必需）
function serveFile(req, res, filePath, mime) {
  fs.stat(filePath, (err, stat) => {
    if (err || stat.isDirectory()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return;
    }
    const total = stat.size;
    const range = req.headers.range;
    if (range) {
      const m = /bytes=(\d*)-(\d*)/.exec(range);
      let start = m && m[1] ? parseInt(m[1], 10) : 0;
      let end = m && m[2] ? parseInt(m[2], 10) : total - 1;
      if (Number.isNaN(start)) start = 0;
      if (Number.isNaN(end) || end >= total) end = total - 1;
      if (start > end || start >= total) {
        res.writeHead(416, { 'Content-Range': 'bytes */' + total });
        res.end();
        return;
      }
      res.writeHead(206, {
        'Content-Type': mime,
        'Content-Range': 'bytes ' + start + '-' + end + '/' + total,
        'Accept-Ranges': 'bytes',
        'Content-Length': end - start + 1,
        'Cache-Control': 'no-cache',
      });
      const stream = fs.createReadStream(filePath, { start, end });
      stream.on('error', () => res.destroy());
      stream.pipe(res);
    } else {
      res.writeHead(200, {
        'Content-Type': mime,
        'Content-Length': total,
        'Accept-Ranges': 'bytes',
        'Cache-Control': 'no-cache',
      });
      fs.createReadStream(filePath).on('error', () => res.destroy()).pipe(res);
    }
  });
}

function readBody(req, cb) {
  let data = '';
  req.on('data', (c) => { data += c; if (data.length > 1000000) req.destroy(); });
  req.on('end', () => cb(data));
}

// 保存某次约会的所有配文（写入 配文.txt）
function saveCaptions(req, res) {
  readBody(req, (body) => {
    try {
      const parsed = JSON.parse(body);
      const album = parsed.album;
      const captions = parsed.captions;
      if (typeof album !== 'string' || !Array.isArray(captions)) throw new Error('bad');
      if (!/^\d+$/.test(album)) throw new Error('bad album');
      const albumDir = path.join(DATES_DIR, album);
      if (!fs.existsSync(albumDir) || !fs.statSync(albumDir).isDirectory()) throw new Error('no album');
      const content = captions.map((c) => String(c).replace(/[\r\n]+/g, ' ').trim()).join('\n');
      fs.writeFileSync(path.join(albumDir, '配文.txt'), content + '\n', 'utf8');
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: true }));
    } catch (e) {
      res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: false }));
    }
  });
}

// 保存约会的标题/简介（写入 说明.txt）
function saveAlbumMeta(req, res) {
  readBody(req, (body) => {
    try {
      const parsed = JSON.parse(body);
      const album = parsed.album;
      const title = String(parsed.title || '').trim();
      const description = String(parsed.description || '').trim();
      if (!/^\d+$/.test(album)) throw new Error('bad album');
      const albumDir = path.join(DATES_DIR, album);
      if (!fs.existsSync(albumDir) || !fs.statSync(albumDir).isDirectory()) throw new Error('no album');
      let content = '';
      if (title) content += '标题：' + title + '\n';
      if (description) content += description + '\n';
      fs.writeFileSync(path.join(albumDir, '说明.txt'), content, 'utf8');
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: true, title, description }));
    } catch (e) {
      res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: false }));
    }
  });
}

function readJSON(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); }
  catch (e) { return fallback; }
}
function writeJSON(file, data) {
  fs.writeFileSync(file, JSON.stringify(data, null, 2), 'utf8');
}
function readCaptionLines(file) {
  if (!fs.existsSync(file)) return [];
  return fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n').split('\n').map((s) => s.trim());
}
function saveCaptionsTo(file, req, res) {
  readBody(req, (body) => {
    try {
      const captions = JSON.parse(body).captions;
      if (!Array.isArray(captions)) throw new Error('bad');
      const content = captions.map((c) => String(c).replace(/[\r\n]+/g, ' ').trim()).join('\n');
      fs.writeFileSync(file, content + '\n', 'utf8');
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: true }));
    } catch (e) {
      res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: false }));
    }
  });
}

// 配置：下次约会日期
function getConfig(req, res) {
  res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(readJSON(CONFIG_FILE, {})));
}
function saveConfig(req, res) {
  readBody(req, (body) => {
    try {
      const parsed = JSON.parse(body);
      const cfg = readJSON(CONFIG_FILE, {});
      if (typeof parsed.nextDate === 'string') cfg.nextDate = parsed.nextDate.trim();
      writeJSON(CONFIG_FILE, cfg);
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: true, nextDate: cfg.nextDate || '' }));
    } catch (e) {
      res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: false }));
    }
  });
}

// 留言板
function getMessages(req, res) {
  const msgs = readJSON(MESSAGES_FILE, []);
  msgs.sort((a, b) => b.time - a.time);
  res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(msgs));
}
function saveMessage(req, res) {
  readBody(req, (body) => {
    try {
      const parsed = JSON.parse(body);
      const name = String(parsed.name || '').trim().slice(0, 20);
      const text = String(parsed.text || '').trim().slice(0, 500);
      if (!text) throw new Error('empty');
      const msgs = readJSON(MESSAGES_FILE, []);
      const msg = { id: Date.now(), name, text, time: Date.now() };
      msgs.push(msg);
      writeJSON(MESSAGES_FILE, msgs);
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: true, msg }));
    } catch (e) {
      res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: false }));
    }
  });
}

// 用户资料（昵称 + 猫头像）
function saveProfile(req, res) {
  readBody(req, (body) => {
    try {
      const parsed = JSON.parse(body);
      const cfg = readJSON(CONFIG_FILE, {});
      cfg.profile = {
        nickname: String(parsed.nickname || '').trim().slice(0, 12),
        avatar: parsed.avatar === 'female' ? 'female' : 'male',
      };
      writeJSON(CONFIG_FILE, cfg);
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: true, profile: cfg.profile }));
    } catch (e) {
      res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: false }));
    }
  });
}

// 碎碎念
function getPosts(req, res) {
  const posts = readJSON(POSTS_FILE, []);
  posts.sort((a, b) => b.time - a.time);
  res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(posts));
}
function savePost(req, res) {
  readBody(req, (body) => {
    try {
      const parsed = JSON.parse(body);
      const text = String(parsed.text || '').trim().slice(0, 2000);
      const nickname = String(parsed.nickname || '匿名').trim().slice(0, 12);
      const avatar = parsed.avatar === 'female' ? 'female' : 'male';
      const photos = Array.isArray(parsed.photos) ? parsed.photos.slice(0, 9) : [];
      if (!text && photos.length === 0) throw new Error('empty');
      fs.mkdirSync(POST_PHOTOS_DIR, { recursive: true });
      const savedPhotos = photos.map((p, idx) => {
        const data = String(p.data || '');
        const m = data.match(/^data:image\/(png|jpe?g|gif|webp);base64,(.+)$/);
        if (!m) throw new Error('bad photo');
        const ext = m[1] === 'jpeg' ? 'jpg' : m[1];
        const filename = Date.now() + '-' + idx + '.' + ext;
        fs.writeFileSync(path.join(POST_PHOTOS_DIR, filename), Buffer.from(m[2], 'base64'));
        return '/' + SITE_PATH + '/media/post-photos/' + filename;
      });
      const posts = readJSON(POSTS_FILE, []);
      const post = { id: Date.now(), nickname, avatar, text, photos: savedPhotos, time: Date.now() };
      posts.push(post);
      writeJSON(POSTS_FILE, posts);
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: true, post }));
    } catch (e) {
      res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: false }));
    }
  });
}

function handler(req, res) {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  } catch (e) {
    res.writeHead(400); res.end('Bad request'); return;
  }

  if (pathname === '/api/caption' && req.method === 'POST') {
    saveCaptions(req, res);
    return;
  }

  if (pathname === '/api/album' && req.method === 'POST') {
    saveAlbumMeta(req, res);
    return;
  }

  if (pathname === '/api/config' && req.method === 'GET') {
    getConfig(req, res);
    return;
  }
  if (pathname === '/api/config' && req.method === 'POST') {
    saveConfig(req, res);
    return;
  }
  if (pathname === '/api/messages' && req.method === 'GET') {
    getMessages(req, res);
    return;
  }
  if (pathname === '/api/messages' && req.method === 'POST') {
    saveMessage(req, res);
    return;
  }
  if (pathname === '/api/flat-caption' && req.method === 'POST') {
    saveCaptionsTo(path.join(FLAT_DIR, '配文.txt'), req, res);
    return;
  }
  if (pathname === '/api/video-caption' && req.method === 'POST') {
    saveCaptionsTo(path.join(VIDEO_DIR, '配文.txt'), req, res);
    return;
  }
  if (pathname === '/api/profile' && req.method === 'POST') {
    saveProfile(req, res);
    return;
  }
  if (pathname === '/api/posts' && req.method === 'GET') {
    getPosts(req, res);
    return;
  }
  if (pathname === '/api/posts' && req.method === 'POST') {
    savePost(req, res);
    return;
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405); res.end(); return;
  }

  if (pathname === '/api/media') {
    const body = JSON.stringify(scanMedia());
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-cache' });
    res.end(body);
    return;
  }

  const prefix = '/' + SITE_PATH;

  // 统一重定向到带斜杠的路径，保证相对路径资源正确加载
  if (pathname === '/' || pathname === prefix) {
    res.writeHead(302, { Location: encodeURI(prefix + '/') });
    res.end();
    return;
  }

  let rel = pathname;
  if (rel.startsWith(prefix + '/')) {
    rel = rel.slice(prefix.length);
  }
  if (rel === '/') rel = '/index.html';

  if (rel.startsWith('/media/dates/')) {
    const fp = path.normalize(path.join(DATES_DIR, rel.slice('/media/dates/'.length)));
    if (fp !== DATES_DIR && !fp.startsWith(DATES_DIR + path.sep)) {
      res.writeHead(403); res.end('Forbidden'); return;
    }
    serveFile(req, res, fp, mimeOf(fp));
    return;
  }
  if (rel.startsWith('/media/post-photos/')) {
    const fp = path.normalize(path.join(POST_PHOTOS_DIR, rel.slice('/media/post-photos/'.length)));
    if (fp !== POST_PHOTOS_DIR && !fp.startsWith(POST_PHOTOS_DIR + path.sep)) {
      res.writeHead(403); res.end('Forbidden'); return;
    }
    serveFile(req, res, fp, mimeOf(fp));
    return;
  }
  if (rel.startsWith('/media/photos/')) {
    const fp = path.normalize(path.join(FLAT_DIR, rel.slice('/media/photos/'.length)));
    if (fp !== FLAT_DIR && !fp.startsWith(FLAT_DIR + path.sep)) {
      res.writeHead(403); res.end('Forbidden'); return;
    }
    serveFile(req, res, fp, mimeOf(fp));
    return;
  }
  if (rel.startsWith('/media/videos/')) {
    const fp = path.normalize(path.join(VIDEO_DIR, rel.slice('/media/videos/'.length)));
    if (fp !== VIDEO_DIR && !fp.startsWith(VIDEO_DIR + path.sep)) {
      res.writeHead(403); res.end('Forbidden'); return;
    }
    serveFile(req, res, fp, mimeOf(fp));
    return;
  }
  if (rel.startsWith('/media/')) {
    const fp = path.normalize(path.join(MEDIA_DIR, rel.slice('/media/'.length)));
    if (fp !== MEDIA_DIR && !fp.startsWith(MEDIA_DIR + path.sep)) {
      res.writeHead(403); res.end('Forbidden'); return;
    }
    serveFile(req, res, fp, mimeOf(fp));
    return;
  }

  const fp = path.normalize(path.join(PUBLIC_DIR, rel.slice(1)));
  if (fp !== PUBLIC_DIR && !fp.startsWith(PUBLIC_DIR + path.sep)) {
    res.writeHead(403); res.end('Forbidden'); return;
  }
  serveFile(req, res, fp, mimeOf(fp));
}

function start(port = PORT) {
  const server = http.createServer(handler);
  server.listen(port, () => {
    console.log('[server] 恋爱记录网页已启动 → http://localhost:' + port + '/' + SITE_PATH + '/');
  });
  return server;
}

if (require.main === module) {
  start();
}

module.exports = { start };
