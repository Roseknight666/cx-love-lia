# cx ❤ lia 恋爱日记

一个精美的恋爱记录网页：照片墙 + 视频 + 纪念日倒计时 + 「在一起多少天」。

## 一键启动 / 分享

双击 `start.bat`（保持窗口开着），会自动：
1. 启动本地服务器
2. 创建 Cloudflare 隧道
3. 打印出一个 `https://xxx.trycloudflare.com/cx爱lia/` 链接，并自动打开浏览器

把这个链接发给 ta 就能看。链接也会保存到 `link.txt`。
**注意**：隧道链接每次启动都会变；关闭窗口即停止分享。

## 改日期 / 名字 / 文案

编辑 `public/config.js` 即可：

```js
window.LOVE_CONFIG = {
  partnerA: 'cx',                 // 名字
  partnerB: 'lia',
  subtitle: 'cx和lia的恋爱日记',  // 副标题
  togetherDate: '2026-09-19',     // 在一起日期
  customTargetDate: '',           // 倒计时目标（留空=自动算下一个周年纪念日）
};
```

改完保存，刷新网页即可。

## 约会记录（按约会整理照片）

桌面上的「1」文件夹 = 第一次约会（已连接到 `media/dates/1`）。
每个约会一个文件夹，里面放：

```
media/dates/1/
├── 1.png        ← 照片（文件名随意，按名称排序）
├── 2.png
├── 说明.txt      ← 简介；首行写「标题：第一次约会」可改标题
└── 配文.txt      ← 每行一句话，按顺序对应每张照片
```

- 新增约会：在 `media/dates/`（或桌面）新建 `2`、`3`… 文件夹
- 改文字：双击 `说明.txt` / `配文.txt`，改完保存刷新网页即可

## 放视频 / 随手拍

- 视频 → `media/videos/`
- 不分类照片 → `media/photos/`

## 手机桌面（小组件）

- **iPhone**：`widgets/ios-scriptable.js`（配合 App「Scriptable」）
- **Android**：`widgets/android-小组件.txt`（配合 KWGT，或直接「添加到主屏幕」）
- **通用**：浏览器「添加到主屏幕」= 桌面 App 图标（已配好 PWA）

## 技术说明

- 服务器 `server.js`：Node 零依赖，支持视频 Range 拖动
- 启动器 `launch.js`：复用 `~/collab-server/cloudflared.exe` 建隧道
- 图标 `make-icon.js`：重新生成图标 `node make-icon.js`
