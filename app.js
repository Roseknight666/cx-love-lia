/* 恋爱日记 · 交互逻辑 */
(function () {
  const cfg = window.LOVE_CONFIG || {};
  const partnerA = cfg.partnerA || 'cx';
  const partnerB = cfg.partnerB || 'lia';
  const together = new Date((cfg.togetherDate || '2026-09-19') + 'T00:00:00');

  // ---------- 云端后端（Supabase）----------
  const SB_URL = 'https://lnjahwwvobivpocprvdq.supabase.co';
  const SB_KEY = 'sb_publishable_ZYTmIkr65AlNoYnYFSH8Lg_nrKteDU2';
  function sbHeaders(extra) {
    const h = { apikey: SB_KEY, Authorization: 'Bearer ' + SB_KEY };
    if (extra) Object.assign(h, extra);
    return h;
  }
  function getEditPwd() { try { return localStorage.getItem('love_edit_pwd') || ''; } catch (e) { return ''; } }
  function setEditPwd(v) { try { localStorage.setItem('love_edit_pwd', v); } catch (e) {} }
  function clearEditPwd() { try { localStorage.removeItem('love_edit_pwd'); } catch (e) {} }
  function askPwd() {
    const el = document.getElementById('editPwd');
    if (!el) return;
    el.focus();
    try { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) {}
    el.classList.add('pwd-flash');
    setTimeout(() => el.classList.remove('pwd-flash'), 1200);
  }

  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function fmt(d) { return d.getFullYear() + '.' + pad(d.getMonth() + 1) + '.' + pad(d.getDate()); }

  // 精确到天/月/年的差值
  function diffYMD(from, to) {
    let years = to.getFullYear() - from.getFullYear();
    let months = to.getMonth() - from.getMonth();
    let days = to.getDate() - from.getDate();
    if (days < 0) {
      months--;
      days += new Date(to.getFullYear(), to.getMonth(), 0).getDate();
    }
    if (months < 0) { years--; months += 12; }
    return { years, months, days };
  }

  // 倒计时目标：下次约会日期（网页可设置），否则自动算下一个周年纪念日
  let nextDate = '';
  let editingDate = false;
  function getTarget(now) {
    if (nextDate) return new Date(nextDate + 'T00:00:00');
    if (cfg.customTargetDate) return new Date(cfg.customTargetDate + 'T00:00:00');
    let year = now.getFullYear();
    let cand = new Date(year, together.getMonth(), together.getDate());
    if (cand <= now) cand = new Date(year + 1, together.getMonth(), together.getDate());
    return cand;
  }

  // ---------- 基本信息 ----------
  document.getElementById('nameA').textContent = partnerA;
  document.getElementById('nameB').textContent = partnerB;
  document.getElementById('subtitle').textContent = cfg.subtitle || (partnerA + '和' + partnerB + '的恋爱日记');
  document.getElementById('dateNote').textContent = '始于 ' + fmt(together);
  document.title = partnerA + ' ❤ ' + partnerB + ' · 恋爱日记';

  // ---------- 倒计时 ----------
  const elDays = document.getElementById('daysTogether');
  const elDetail = document.getElementById('togetherDetail');
  const elNextLabel = document.getElementById('nextLabel');
  const elTargetDate = document.getElementById('targetDate');
  const cdD = document.getElementById('cd-d');
  const cdH = document.getElementById('cd-h');
  const cdM = document.getElementById('cd-m');
  const cdS = document.getElementById('cd-s');

  function tick() {
    const now = new Date();
    const days = Math.max(0, Math.floor((now - together) / 86400000));
    elDays.textContent = days;
    const ymd = diffYMD(together, now);
    elDetail.textContent = '已相伴 ' + ymd.years + ' 年 ' + ymd.months + ' 个月 ' + ymd.days + ' 天';

    const target = getTarget(now);
    elNextLabel.textContent = '距离下次约会';
    if (!editingDate) {
      elTargetDate.textContent = nextDate ? fmt(target) : '点击设置日期 ✏️';
      elTargetDate.classList.toggle('meta-placeholder', !nextDate);
    }

    const diff = Math.max(0, target - now);
    const totalSec = Math.floor(diff / 1000);
    cdD.textContent = Math.floor(totalSec / 86400);
    cdH.textContent = pad(Math.floor((totalSec % 86400) / 3600));
    cdM.textContent = pad(Math.floor((totalSec % 3600) / 60));
    cdS.textContent = pad(totalSec % 60);
  }
  tick();
  setInterval(tick, 1000);

  // ---------- 灯箱（通用放大查看） ----------
  const lightbox = document.getElementById('lightbox');
  const lbImg = document.getElementById('lbImg');
  const lbCaption = document.getElementById('lbCaption');
  let curIndex = 0;
  let lbList = [];
  let lbCaptionCtx = null;

  function renderLbCaption() {
    if (!lbCaptionCtx) { lbCaption.style.display = 'none'; return; }
    lbCaption.style.display = '';
    const t = lbCaptionCtx.get(curIndex) || '';
    lbCaption.innerHTML = '';
    if (t) { lbCaption.textContent = t; lbCaption.classList.remove('c-placeholder'); }
    else { lbCaption.textContent = '点这里写一句话 ✏️'; lbCaption.classList.add('c-placeholder'); }
  }

  function openLightbox(list, i, captionCtx) {
    lbList = list || [];
    lbCaptionCtx = captionCtx || null;
    curIndex = i;
    lbImg.src = lbList[i];
    renderLbCaption();
    lightbox.classList.add('open');
    lightbox.setAttribute('aria-hidden', 'false');
  }
  function closeLightbox() {
    lightbox.classList.remove('open');
    lightbox.setAttribute('aria-hidden', 'true');
  }
  function step(dir) {
    if (!lbList.length) return;
    curIndex = (curIndex + dir + lbList.length) % lbList.length;
    lbImg.src = lbList[curIndex];
    renderLbCaption();
  }

  lbCaption.addEventListener('click', () => {
    if (!lbCaptionCtx || window.ALBUMS) return;
    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'lb-caption-input';
    input.value = lbCaptionCtx.get(curIndex) || '';
    input.maxLength = 120;
    lbCaption.innerHTML = '';
    lbCaption.appendChild(input);
    input.focus();
    let saved = false;
    const save = () => {
      if (saved) return;
      saved = true;
      lbCaptionCtx.set(curIndex, input.value.trim());
      renderLbCaption();
      lbCaptionCtx.save();
    };
    input.addEventListener('blur', save);
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') input.blur(); });
  });

  document.getElementById('lbClose').addEventListener('click', closeLightbox);
  document.getElementById('lbPrev').addEventListener('click', (e) => { e.stopPropagation(); step(-1); });
  document.getElementById('lbNext').addEventListener('click', (e) => { e.stopPropagation(); step(1); });
  lightbox.addEventListener('click', (e) => { if (e.target === lightbox) closeLightbox(); });
  document.addEventListener('keydown', (e) => {
    if (!lightbox.classList.contains('open')) return;
    if (e.key === 'Escape') closeLightbox();
    if (e.key === 'ArrowLeft') step(-1);
    if (e.key === 'ArrowRight') step(1);
  });

  // 触屏左右滑动（灯箱）
  let touchX = 0;
  lightbox.addEventListener('touchstart', (e) => { touchX = e.touches[0].clientX; }, { passive: true });
  lightbox.addEventListener('touchend', (e) => {
    const dx = e.changedTouches[0].clientX - touchX;
    if (Math.abs(dx) > 48) step(dx < 0 ? 1 : -1);
  }, { passive: true });

  // ---------- 约会记录 ----------
  const albumGrid = document.getElementById('albumGrid');
  const albumEmpty = document.getElementById('albumEmpty');
  const albumCount = document.getElementById('albumCount');
  const albumView = document.getElementById('albumView');
  const avTitle = document.getElementById('avTitle');
  const avDesc = document.getElementById('avDesc');
  const avStage = document.getElementById('avStage');
  const avTrack = document.getElementById('avTrack');
  const avDots = document.getElementById('avDots');
  const avArrowPrev = document.getElementById('avArrowPrev');
  const avArrowNext = document.getElementById('avArrowNext');
  const avPrev = document.getElementById('avPrev');
  const avNext = document.getElementById('avNext');

  let albums = [];
  let curAlbum = 0;
  let currentAlbum = null;
  let slideIndex = 0;
  let slideCount = 0;
  let slideUrls = [];

  function renderAlbums(list) {
    albums = list || [];
    albumGrid.innerHTML = '';
    if (albums.length === 0) { albumEmpty.classList.add('show'); return; }
    albumEmpty.classList.remove('show');
    albumCount.textContent = '(' + albums.length + ')';
    albums.forEach((a, i) => {
      const card = document.createElement('div');
      card.className = 'album-card';
      card.style.animationDelay = (i * 0.06) + 's';

      const cover = document.createElement('div');
      cover.className = 'album-cover';
      const img = document.createElement('img');
      img.src = a.cover;
      img.alt = a.title;
      img.loading = 'lazy';
      cover.appendChild(img);

      const info = document.createElement('div');
      info.className = 'album-info';
      const title = document.createElement('div');
      title.className = 'album-title';
      title.textContent = a.title;
      a._titleEl = title;
      const meta = document.createElement('div');
      meta.className = 'album-meta';
      meta.textContent = a.count + ' 张照片';
      info.appendChild(title);
      info.appendChild(meta);

      card.appendChild(cover);
      card.appendChild(info);
      card.addEventListener('click', () => openAlbum(i));
      albumGrid.appendChild(card);
    });
  }

  // 手动左右滑动的照片轮播
  function renderAlbumView(album) {
    avTitle.textContent = album.title;
    const descText = album.description || '';
    avDesc.textContent = descText || (window.ALBUMS ? '' : '点这里写简介 ✏️');
    avDesc.classList.toggle('meta-placeholder', !descText);
    avTrack.innerHTML = '';
    avDots.innerHTML = '';
    slideIndex = 0;
    slideCount = album.photos.length;
    slideUrls = album.photos.map((p) => p.url);

    album.photos.forEach((p, idx) => {
      const slide = document.createElement('div');
      slide.className = 'av-slide';

      const img = document.createElement('img');
      img.src = p.url;
      img.alt = p.caption;
      img.loading = 'eager';
      img.addEventListener('click', () => openLightbox(slideUrls, idx));

      slide.appendChild(img);
      slide.appendChild(makeCaption(album, idx));
      avTrack.appendChild(slide);

      const dot = document.createElement('button');
      dot.className = 'av-dot' + (idx === 0 ? ' active' : '');
      dot.setAttribute('aria-label', '第 ' + (idx + 1) + ' 张');
      dot.addEventListener('click', () => goToSlide(idx));
      avDots.appendChild(dot);
    });

    updateSlide();
  }

  // 每张照片下方的可编辑配文（点击即可输入，自动保存）
  function makeCaption(album, idx) {
    const cap = document.createElement('div');
    cap.className = 'av-caption';
    const heart = document.createElement('span');
    heart.className = 'c-heart';
    heart.textContent = '❤';
    const content = document.createElement('span');
    content.className = 'c-content';
    cap.appendChild(heart);
    cap.appendChild(content);
    if (window.ALBUMS) {
      // 静态模式：只读展示
      const t = album.photos[idx].caption || '';
      if (t) { content.textContent = t; }
      else { cap.style.display = 'none'; }
    } else {
      cap.addEventListener('click', () => startEdit(cap, content, album, idx));
      renderCaptionContent(content, album, idx);
    }
    return cap;
  }

  function renderCaptionContent(content, album, idx) {
    content.innerHTML = '';
    const text = album.photos[idx].caption || '';
    if (text) {
      content.textContent = text;
      content.classList.remove('c-placeholder');
    } else {
      content.textContent = '点这里写一句话 ✏️';
      content.classList.add('c-placeholder');
    }
  }

  function startEdit(cap, content, album, idx) {
    const current = album.photos[idx].caption || '';
    content.innerHTML = '';
    content.classList.remove('c-placeholder');
    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'c-input';
    input.maxLength = 120;
    input.placeholder = '写一句话…';
    input.value = current;
    content.appendChild(input);
    input.focus();

    let saved = false;
    const save = () => {
      if (saved) return;
      saved = true;
      album.photos[idx].caption = input.value.trim();
      renderCaptionContent(content, album, idx);
      saveCaptions(album);
    };
    input.addEventListener('blur', save);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') input.blur();
      if (e.key === 'Escape') { input.value = current; input.blur(); }
    });
  }

  async function saveCaptions(album) {
    try {
      await fetch('/api/caption', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ album: album.folder, captions: album.photos.map((p) => p.caption) }),
      });
    } catch (e) {
      console.warn('保存配文失败', e);
    }
  }

  function updateSlide() {
    avTrack.style.transform = 'translateX(-' + (slideIndex * 100) + '%)';
    const dots = avDots.children;
    for (let i = 0; i < dots.length; i++) dots[i].classList.toggle('active', i === slideIndex);
    avArrowPrev.classList.toggle('hidden', slideCount <= 1);
    avArrowNext.classList.toggle('hidden', slideCount <= 1);
  }

  function goToSlide(i) {
    if (i < 0 || i >= slideCount) return;
    slideIndex = i;
    updateSlide();
  }

  function openAlbum(i) {
    curAlbum = i;
    currentAlbum = albums[i];
    renderAlbumView(albums[i]);
    albumView.classList.add('open');
    albumView.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    updateAlbumNav();
  }
  function closeAlbum() {
    albumView.classList.remove('open');
    albumView.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  }
  function updateAlbumNav() {
    avPrev.disabled = albums.length <= 1 || curAlbum === 0;
    avNext.disabled = albums.length <= 1 || curAlbum === albums.length - 1;
  }

  // ---- 重命名照片集 / 编辑简介（点标题即可改）----
  function editMeta(el, kind) {
    if (!currentAlbum) return;
    const original = kind === 'title' ? currentAlbum.title : (currentAlbum.description || '');
    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'av-meta-input';
    input.value = original;
    input.placeholder = kind === 'title' ? '给这次约会起个名字' : '写点简介…';
    input.maxLength = kind === 'title' ? 40 : 200;
    el.innerHTML = '';
    el.appendChild(input);
    input.focus();
    let saved = false;
    const save = () => {
      if (saved) return;
      saved = true;
      const val = input.value.trim();
      if (kind === 'title') {
        currentAlbum.title = val || original;
        el.textContent = currentAlbum.title;
      } else {
        currentAlbum.description = val;
        el.textContent = val || '点这里写简介 ✏️';
        el.classList.toggle('meta-placeholder', !val);
      }
      saveAlbumMeta(currentAlbum);
    };
    input.addEventListener('blur', save);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') input.blur();
      if (e.key === 'Escape') { input.value = original; input.blur(); }
    });
  }

  async function saveAlbumMeta(album) {
    try {
      await fetch('/api/album', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ album: album.folder, title: album.title, description: album.description || '' }),
      });
      if (album._titleEl) album._titleEl.textContent = album.title;
    } catch (e) {
      console.warn('保存失败', e);
    }
  }

  // 只在本地模式（有服务器）开启标题/简介编辑
  if (!window.ALBUMS) {
    avTitle.classList.add('editable');
    avTitle.addEventListener('click', () => editMeta(avTitle, 'title'));
    avDesc.classList.add('editable');
    avDesc.addEventListener('click', () => editMeta(avDesc, 'desc'));
  }

  document.getElementById('avClose').addEventListener('click', closeAlbum);
  avPrev.addEventListener('click', () => { if (curAlbum > 0) { curAlbum--; renderAlbumView(albums[curAlbum]); updateAlbumNav(); } });
  avNext.addEventListener('click', () => { if (curAlbum < albums.length - 1) { curAlbum++; renderAlbumView(albums[curAlbum]); updateAlbumNav(); } });

  avArrowPrev.addEventListener('click', () => goToSlide(slideIndex - 1));
  avArrowNext.addEventListener('click', () => goToSlide(slideIndex + 1));

  // 键盘左右切换照片
  document.addEventListener('keydown', (e) => {
    if (!albumView.classList.contains('open')) return;
    if (e.key === 'Escape') closeAlbum();
    if (e.key === 'ArrowLeft') goToSlide(slideIndex - 1);
    if (e.key === 'ArrowRight') goToSlide(slideIndex + 1);
  });

  // 手动左右滑动（触屏）
  let startX = 0, startY = 0;
  avStage.addEventListener('touchstart', (e) => {
    startX = e.touches[0].clientX;
    startY = e.touches[0].clientY;
  }, { passive: true });
  avStage.addEventListener('touchend', (e) => {
    const dx = e.changedTouches[0].clientX - startX;
    const dy = e.changedTouches[0].clientY - startY;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy)) {
      goToSlide(slideIndex + (dx < 0 ? 1 : -1));
    }
  }, { passive: true });

  // ---------- 随手拍 / 视频 ----------
  const photoGrid = document.getElementById('photoGrid');
  const videoGrid = document.getElementById('videoGrid');
  const photoEmpty = document.getElementById('photoEmpty');
  const videoEmpty = document.getElementById('videoEmpty');
  const photoCount = document.getElementById('photoCount');
  const videoCount = document.getElementById('videoCount');

  const photoList = [];

  async function loadMedia() {
    if (window.ALBUMS) {
      // 静态模式：直接读 data.js
      renderAlbums(window.ALBUMS || []);
      renderPhotos(window.PHOTOS || []);
      renderVideos(window.VIDEOS || []);
      return;
    }
    try {
      const res = await fetch('/api/media');
      const data = await res.json();
      renderAlbums(data.albums || []);
      renderPhotos(data.photos || []);
      renderVideos(data.videos || []);
    } catch (e) {
      photoEmpty.textContent = '暂时无法加载照片（请确认服务器已启动）';
      photoEmpty.classList.add('show');
    }
  }

  // 通用可编辑配文（照片/视频下方）
  function makeCaptionBox(getText, setText, saveAll) {
    const cap = document.createElement('div');
    cap.className = 'cap-box';
    if (!window.ALBUMS) {
      cap.addEventListener('click', () => {
        const input = document.createElement('input');
        input.type = 'text';
        input.className = 'cap-input';
        input.value = getText() || '';
        input.maxLength = 120;
        input.placeholder = '写一句话…';
        cap.innerHTML = '';
        cap.appendChild(input);
        input.focus();
        let saved = false;
        const save = () => {
          if (saved) return;
          saved = true;
          setText(input.value.trim());
          renderCapBox();
          saveAll();
        };
        input.addEventListener('blur', save);
        input.addEventListener('keydown', (e) => { if (e.key === 'Enter') input.blur(); });
      });
    }
    function renderCapBox() {
      cap.innerHTML = '';
      const t = getText() || '';
      if (t) { cap.textContent = t; cap.classList.remove('c-placeholder'); }
      else if (window.ALBUMS) { cap.style.display = 'none'; }
      else { cap.textContent = '写一句话 ✏️'; cap.classList.add('c-placeholder'); }
    }
    renderCapBox();
    return cap;
  }

  async function saveFlatCaptions(photos) {
    if (window.ALBUMS) return;
    try {
      await fetch('/api/flat-caption', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ captions: photos.map((p) => p.caption || '') }),
      });
    } catch (e) {}
  }

  async function saveVideoCaptions(videos) {
    if (window.ALBUMS) return;
    try {
      await fetch('/api/video-caption', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ captions: videos.map((v) => v.caption || '') }),
      });
    } catch (e) {}
  }

  function renderPhotos(photos) {
    photoGrid.innerHTML = '';
    photoList.length = 0;
    if (photos.length === 0) { photoEmpty.classList.add('show'); return; }
    photoEmpty.classList.remove('show');
    photoCount.textContent = '(' + photos.length + ')';
    photos.forEach((p, i) => {
      photoList.push(p.url);
      const item = document.createElement('div');
      item.className = 'photo-item';
      item.style.animationDelay = (i * 0.05) + 's';
      const img = document.createElement('img');
      img.src = p.url;
      img.alt = p.caption || p.name;
      img.loading = 'lazy';
      img.addEventListener('click', () => openLightbox(photoList, i, {
        get: (idx) => photos[idx].caption,
        set: (idx, v) => { photos[idx].caption = v; },
        save: () => saveFlatCaptions(photos),
      }));
      item.appendChild(img);
      photoGrid.appendChild(item);
    });
  }

  function renderVideos(videos) {
    videoGrid.innerHTML = '';
    if (videos.length === 0) { videoEmpty.classList.add('show'); return; }
    videoEmpty.classList.remove('show');
    videoCount.textContent = '(' + videos.length + ')';
    videos.forEach((v, i) => {
      const item = document.createElement('div');
      item.className = 'video-item';
      item.style.animationDelay = (i * 0.05) + 's';
      const video = document.createElement('video');
      video.src = v.url;
      video.controls = true;
      video.playsInline = true;
      video.preload = 'metadata';
      item.appendChild(video);
      item.appendChild(makeCaptionBox(
        () => videos[i].caption,
        (val) => { videos[i].caption = val; },
        () => saveVideoCaptions(videos)
      ));
      videoGrid.appendChild(item);
    });
  }

  // ---------- 飘落爱心 ----------
  const canvas = document.getElementById('hearts');
  const ctx = canvas.getContext('2d');
  let hearts = [];

  function resizeCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }
  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);

  function drawHeart(x, y, size, color, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.translate(x, y);
    const s = size / 40;
    ctx.scale(s, s);
    ctx.beginPath();
    ctx.moveTo(0, 35);
    ctx.bezierCurveTo(0, 20, -25, 0, -25, -22);
    ctx.bezierCurveTo(-25, -42, -2, -46, 0, -18);
    ctx.bezierCurveTo(2, -46, 25, -42, 25, -22);
    ctx.bezierCurveTo(25, 0, 0, 20, 0, 35);
    ctx.fill();
    ctx.restore();
  }

  function spawnHeart() {
    return {
      x: Math.random() * canvas.width,
      y: canvas.height + 40,
      size: 12 + Math.random() * 26,
      speed: 0.4 + Math.random() * 1.1,
      sway: 0.6 + Math.random() * 1.6,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.12 + Math.random() * 0.4,
      color: Math.random() < 0.7 ? '255,122,162' : '243,201,139',
    };
  }

  function initHearts() {
    hearts = [];
    for (let i = 0; i < 26; i++) {
      const h = spawnHeart();
      h.y = Math.random() * canvas.height;
      hearts.push(h);
    }
  }
  initHearts();

  function animateHearts() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (let i = 0; i < hearts.length; i++) {
      const h = hearts[i];
      h.y -= h.speed;
      h.phase += 0.012;
      const x = h.x + Math.sin(h.phase) * h.sway * 18;
      drawHeart(x, h.y, h.size, 'rgb(' + h.color + ')', h.alpha);
      if (h.y < -50) hearts[i] = spawnHeart();
    }
    requestAnimationFrame(animateHearts);
  }
  animateHearts();

  // ---------- 下次约会日期（网页可设置）----------
  async function loadConfig() {
    if (window.ALBUMS) { nextDate = window.NEXT_DATE || ''; tick(); return; }
    try {
      const res = await fetch('/api/config');
      const cfg = await res.json();
      nextDate = cfg.nextDate || '';
      tick();
    } catch (e) {}
  }
  async function saveConfigDate() {
    if (window.ALBUMS) return;
    try {
      await fetch('/api/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nextDate }),
      });
    } catch (e) {}
  }

  document.getElementById('targetDate').addEventListener('click', () => {
    if (editingDate) return;
    editingDate = true;
    const el = document.getElementById('targetDate');
    const input = document.createElement('input');
    input.type = 'date';
    input.className = 'date-input';
    const t = nextDate ? new Date(nextDate + 'T00:00:00') : getTarget(new Date());
    input.value = t.getFullYear() + '-' + pad(t.getMonth() + 1) + '-' + pad(t.getDate());
    el.innerHTML = '';
    el.appendChild(input);
    input.focus();
    let saved = false;
    const save = () => {
      if (saved) return;
      saved = true;
      editingDate = false;
      if (input.value) nextDate = input.value;
      saveConfigDate();
      tick();
    };
    input.addEventListener('change', save);
    input.addEventListener('blur', save);
  });

  // ---------- 留言板 ----------
  const msgName = document.getElementById('msgName');
  const msgText = document.getElementById('msgText');
  const msgSend = document.getElementById('msgSend');
  const msgList = document.getElementById('msgList');
  const msgCount = document.getElementById('msgCount');

  function timeAgo(t) {
    const s = Math.floor((Date.now() - t) / 1000);
    if (s < 60) return '刚刚';
    if (s < 3600) return Math.floor(s / 60) + ' 分钟前';
    if (s < 86400) return Math.floor(s / 3600) + ' 小时前';
    const d = Math.floor(s / 86400);
    if (d < 30) return d + ' 天前';
    const m = Math.floor(d / 30);
    if (m < 12) return m + ' 个月前';
    return Math.floor(m / 12) + ' 年前';
  }

  function renderMessages(list) {
    msgList.innerHTML = '';
    msgCount.textContent = list.length ? '(' + list.length + ')' : '';
    if (!list.length) {
      msgList.innerHTML = '<p class="empty show" style="display:block">还没有留言，来做第一个留言的人吧 💌</p>';
      return;
    }
    list.forEach((m) => {
      const card = document.createElement('div');
      card.className = 'msg-card';
      const head = document.createElement('div');
      head.className = 'msg-head';
      const nm = document.createElement('span');
      nm.className = 'msg-author';
      nm.textContent = m.name || '匿名';
      const tm = document.createElement('span');
      tm.className = 'msg-time';
      tm.textContent = timeAgo(m.time);
      head.appendChild(nm);
      head.appendChild(tm);
      const body = document.createElement('div');
      body.className = 'msg-body';
      body.textContent = m.text;
      card.appendChild(head);
      card.appendChild(body);
      msgList.appendChild(card);
    });
  }

  async function loadMessages() {
    if (window.ALBUMS) {
      try {
        const res = await fetch(SB_URL + '/rest/v1/messages?select=*&order=time.desc', { headers: sbHeaders() });
        if (res.ok) { renderMessages(await res.json()); return; }
      } catch (e) {}
      renderMessages(window.MESSAGES || []);
      return;
    }
    try {
      const res = await fetch('/api/messages');
      renderMessages(await res.json());
    } catch (e) {}
  }

  async function sendMessage() {
    const text = msgText.value.trim();
    if (!text) return;
    if (window.ALBUMS) {
      const pwd = getEditPwd();
      if (!pwd) { alert('请先在上方输入「编辑密码」🔒（你们俩的专属口令）'); askPwd(); return; }
      try {
        const res = await fetch(SB_URL + '/rest/v1/messages', {
          method: 'POST',
          headers: sbHeaders({ 'Content-Type': 'application/json', 'x-edit-password': pwd }),
          body: JSON.stringify({ id: Date.now(), name: msgName.value.trim(), text, time: Date.now() }),
        });
        if (res.ok) {
          msgText.value = '';
          msgName.value = '';
          loadMessages();
        } else if (res.status === 401 || res.status === 403) {
          alert('编辑密码不对，请重新输入 🔒');
          clearEditPwd(); askPwd();
        } else {
          alert('发送失败，请检查网络后重试');
        }
      } catch (e) { alert('发送失败，请检查网络后重试'); }
      return;
    }
    try {
      const res = await fetch('/api/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: msgName.value.trim(), text }),
      });
      const data = await res.json();
      if (data.ok) {
        msgText.value = '';
        msgName.value = '';
        loadMessages();
      }
    } catch (e) {}
  }

  msgSend.addEventListener('click', sendMessage);
  msgText.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); }
  });

  // 编辑密码：输一次就记住（存在本机浏览器里，换设备需重新输）
  const editPwd = document.getElementById('editPwd');
  if (editPwd) {
    editPwd.value = getEditPwd();
    editPwd.addEventListener('change', () => setEditPwd(editPwd.value.trim()));
  }

  loadConfig();
  loadMessages();

  // ---------- 碎碎念（朋友圈式） ----------
  function catAvatar(type, color) {
    const c = color || '#fff4ef';
    const female = type === 'female';
    const lashes = female ? '<path d="M39 49 l-3 -5 M46 49 l0 -5 M54 49 l0 -5 M61 49 l3 -5" stroke-width="2"/>' : '';
    const bow = female
      ? '<path d="M67 22 c7 -7 15 -2 11 4 c-2 3 -8 4 -11 5 c-3 -1 -9 -2 -11 -5 c-4 -6 4 -11 11 -4 z" fill="#ff7aa2" stroke="none"/>'
      : '<path d="M50 72 l-9 -6 l9 3 l9 -3 z" fill="#ff7aa2" stroke="none"/>';
    return '<svg viewBox="0 0 100 100" fill="none" stroke="' + c + '" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">' +
      '<circle cx="50" cy="56" r="25"/><path d="M31 38 L27 20 L43 32"/><path d="M69 38 L73 20 L57 32"/>' +
      '<circle cx="42" cy="54" r="2.6" fill="' + c + '" stroke="none"/><circle cx="58" cy="54" r="2.6" fill="' + c + '" stroke="none"/>' +
      '<path d="M50 60 q-2.5 3.5 -4.5 2.2 M50 60 q2.5 3.5 4.5 2.2"/>' +
      '<path d="M25 54 h-8 M25 62 h-8 M75 54 h8 M75 62 h8"/>' + lashes + bow + '</svg>';
  }

  let profile = { nickname: '', avatar: 'male' };
  const avatarPicker = document.getElementById('avatarPicker');
  const profileName = document.getElementById('profileName');
  const momentText = document.getElementById('momentText');
  const momentPreview = document.getElementById('momentPreview');
  const momentFile = document.getElementById('momentFile');
  const momentSend = document.getElementById('momentSend');
  const momentList = document.getElementById('momentList');
  const momentCount = document.getElementById('momentCount');
  let pendingPhotos = [];

  function renderAvatarPicker() { avatarPicker.innerHTML = catAvatar(profile.avatar); }
  async function loadProfile() {
    if (window.ALBUMS) {
      let saved = null;
      try { saved = JSON.parse(localStorage.getItem('love_profile')); } catch (e) {}
      profile = (saved && saved.nickname !== undefined) ? saved : (window.PROFILE || profile);
      renderAvatarPicker();
      profileName.value = profile.nickname || '';
      return;
    }
    try {
      const cfg = await (await fetch('/api/config')).json();
      profile = cfg.profile || profile;
      renderAvatarPicker();
      profileName.value = profile.nickname || '';
    } catch (e) {}
  }
  async function saveProfile() {
    if (window.ALBUMS) { try { localStorage.setItem('love_profile', JSON.stringify(profile)); } catch (e) {} return; }
    try { await fetch('/api/profile', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(profile) }); } catch (e) {}
  }
  avatarPicker.addEventListener('click', () => { profile.avatar = profile.avatar === 'female' ? 'male' : 'female'; renderAvatarPicker(); saveProfile(); });
  profileName.addEventListener('change', () => { profile.nickname = profileName.value.trim().slice(0, 12); saveProfile(); });

  function renderPosts(posts) {
    momentList.innerHTML = '';
    momentCount.textContent = posts.length ? '(' + posts.length + ')' : '';
    if (!posts.length) {
      momentList.innerHTML = '<p class="empty show" style="display:block">还没有碎碎念，发第一条吧 🐾</p>';
      return;
    }
    posts.forEach((p) => {
      const card = document.createElement('div');
      card.className = 'moment-card';
      const head = document.createElement('div');
      head.className = 'moment-head';
      const av = document.createElement('div');
      av.className = 'moment-avatar';
      av.innerHTML = catAvatar(p.avatar);
      head.appendChild(av);
      const meta = document.createElement('div');
      meta.className = 'moment-meta';
      const nm = document.createElement('div');
      nm.className = 'moment-author';
      nm.textContent = p.nickname || '匿名';
      const tm = document.createElement('div');
      tm.className = 'moment-time';
      tm.textContent = timeAgo(p.time);
      meta.appendChild(nm);
      meta.appendChild(tm);
      head.appendChild(meta);
      card.appendChild(head);
      if (p.text) {
        const txt = document.createElement('div');
        txt.className = 'moment-body';
        txt.textContent = p.text;
        card.appendChild(txt);
      }
      if (p.photos && p.photos.length) {
        const grid = document.createElement('div');
        grid.className = 'moment-photos-grid' + (p.photos.length === 1 ? ' single' : '');
        p.photos.forEach((url) => {
          const img = document.createElement('img');
          img.src = url;
          img.loading = 'lazy';
          img.addEventListener('click', () => openLightbox(p.photos, p.photos.indexOf(url)));
          grid.appendChild(img);
        });
        card.appendChild(grid);
      }
      momentList.appendChild(card);
    });
  }
  async function loadPosts() {
    if (window.ALBUMS) {
      try {
        const res = await fetch(SB_URL + '/rest/v1/posts?select=*&order=time.desc', { headers: sbHeaders() });
        if (res.ok) { renderPosts(await res.json()); return; }
      } catch (e) {}
      renderPosts(window.POSTS || []);
      return;
    }
    try { renderPosts(await (await fetch('/api/posts')).json()); } catch (e) {}
  }

  function compressImage(file, maxDim, quality) {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          try {
            let w = img.naturalWidth || img.width;
            let h = img.naturalHeight || img.height;
            const scale = Math.min(1, maxDim / Math.max(w, h));
            w = Math.max(1, Math.round(w * scale));
            h = Math.max(1, Math.round(h * scale));
            const canvas = document.createElement('canvas');
            canvas.width = w; canvas.height = h;
            canvas.getContext('2d').drawImage(img, 0, 0, w, h);
            resolve(canvas.toDataURL('image/jpeg', quality));
          } catch (e) { resolve(reader.result); }
        };
        img.onerror = () => resolve(reader.result);
        img.src = reader.result;
      };
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(file);
    });
  }
  momentFile.addEventListener('change', () => {
    const files = Array.from(momentFile.files).slice(0, 9 - pendingPhotos.length);
    files.forEach((file) => {
      compressImage(file, 1280, 0.82).then((dataUrl) => {
        if (dataUrl) { pendingPhotos.push({ name: file.name, data: dataUrl }); renderMomentPreview(); }
      });
    });
    momentFile.value = '';
  });
  function renderMomentPreview() {
    momentPreview.innerHTML = '';
    if (!pendingPhotos.length) { momentPreview.style.display = 'none'; return; }
    momentPreview.style.display = '';
    pendingPhotos.forEach((p, i) => {
      const wrap = document.createElement('div');
      wrap.className = 'moment-preview-item';
      const img = document.createElement('img');
      img.src = p.data;
      const del = document.createElement('button');
      del.className = 'moment-preview-del';
      del.textContent = '✕';
      del.addEventListener('click', () => { pendingPhotos.splice(i, 1); renderMomentPreview(); });
      wrap.appendChild(img);
      wrap.appendChild(del);
      momentPreview.appendChild(wrap);
    });
  }
  async function sendPost() {
    const text = momentText.value.trim();
    if (!text && !pendingPhotos.length) return;
    if (window.ALBUMS) {
      const pwd = getEditPwd();
      if (!pwd) { alert('请先在上方输入「编辑密码」🔒（你们俩的专属口令）'); askPwd(); return; }
      try {
        const photos = pendingPhotos.map((p) => p.data);
        const res = await fetch(SB_URL + '/rest/v1/posts', {
          method: 'POST',
          headers: sbHeaders({ 'Content-Type': 'application/json', 'x-edit-password': pwd }),
          body: JSON.stringify({ id: Date.now(), nickname: profile.nickname, avatar: profile.avatar, text, photos, time: Date.now() }),
        });
        if (res.ok) {
          momentText.value = '';
          pendingPhotos = [];
          renderMomentPreview();
          loadPosts();
        } else if (res.status === 401 || res.status === 403) {
          alert('编辑密码不对，请重新输入 🔒');
          clearEditPwd(); askPwd();
        } else {
          alert('发布失败，请检查网络后重试');
        }
      } catch (e) { alert('发布失败，请检查网络后重试'); }
      return;
    }
    try {
      const res = await fetch('/api/posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nickname: profile.nickname, avatar: profile.avatar, text, photos: pendingPhotos }),
      });
      const data = await res.json();
      if (data.ok) { momentText.value = ''; pendingPhotos = []; renderMomentPreview(); loadPosts(); }
    } catch (e) {}
  }
  momentSend.addEventListener('click', sendPost);

  loadProfile();
  loadPosts();

  // ---------- 加载媒体 & 注册 Service Worker ----------
  loadMedia();
  if ('serviceWorker' in navigator && location.protocol === 'https:' && !window.ALBUMS) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
})();
