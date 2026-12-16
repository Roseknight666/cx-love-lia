// ============================================================
//  iOS 桌面小组件（Scriptable）
//  用法：
//   1. App Store 搜索下载「Scriptable」
//   2. 打开后点右上角 + 新建脚本，把本文件全部内容粘贴进去，命名如「恋爱日记」
//   3. 回到桌面 → 长按空白处 → 左上角 + → 搜索「Scriptable」
//   4. 添加小组件（小/中号都行）→ 长按小组件 → 编辑 → Script 选「恋爱日记」
//  改日期/名字：改下面 TOGETHER / A / B 即可。
// ============================================================

const A = 'cx';
const B = 'lia';
const TOGETHER = new Date('2026-09-19T00:00:00');
const DAY = 86400000;

function pad(n) { return n < 10 ? '0' + n : '' + n; }
function fmt(d) { return d.getFullYear() + '.' + pad(d.getMonth() + 1) + '.' + pad(d.getDate()); }

function nextAnniversary(now) {
  let c = new Date(now.getFullYear(), TOGETHER.getMonth(), TOGETHER.getDate());
  if (c <= now) c = new Date(now.getFullYear() + 1, TOGETHER.getMonth(), TOGETHER.getDate());
  return c;
}

const now = new Date();
const days = Math.floor((now - TOGETHER) / DAY);
const target = nextAnniversary(now);
const nth = target.getFullYear() - TOGETHER.getFullYear();
const left = Math.ceil((target - now) / DAY);

const w = new ListWidget();
w.backgroundColor = new Color('#1a0f1a', 1);

const title = w.addText(A + ' ❤ ' + B);
title.font = Font.boldSystemFont(w.widgetFamily === 'small' ? 20 : 26);
title.textColor = new Color('#ff7aa2');
title.centerAlignText();

w.addSpacer(8);

const line1 = w.addText('在一起 ' + days + ' 天');
line1.font = Font.systemFont(w.widgetFamily === 'small' ? 14 : 17);
line1.textColor = new Color('#fff4ef');
line1.centerAlignText();

w.addSpacer(6);

const line2 = w.addText('距离 ' + nth + ' 周年还有 ' + left + ' 天');
line2.font = Font.systemFont(w.widgetFamily === 'small' ? 11 : 13);
line2.textColor = new Color('#f3c98b');
line2.centerAlignText();

w.addSpacer(6);

const line3 = w.addText('始于 ' + fmt(TOGETHER));
line3.font = Font.systemFont(10);
line3.textColor = new Color('#9a8a90');
line3.centerAlignText();

Script.setWidget(w);
Script.complete();
