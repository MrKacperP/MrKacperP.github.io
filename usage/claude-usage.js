// Claude usage: Home Screen widget for Scriptable (free, App Store).
// Bolek and Lolek: how much of the 5-hour window and the week is left, in plain text
// with a thin bar under each number. Grayscale only, the system font, nothing else.
// Small: both accounts, numbers only. Medium: both accounts, numbers and bars.
// Reads Ben's public feed (percentages and times only); tap opens the /usage page.
// Setup: Scriptable → + → paste this → name it "Claude usage". Home Screen → add a
// Scriptable widget (Small or Medium) → long-press → Edit Widget → Script: Claude usage.

const FEED = "https://gist.githubusercontent.com/MrKacperP/51d2e18060fb93ca8a96967b3027a91d/raw/ben-public.json";
const PAGE = "https://mrkacperp.github.io/usage/";
const ORDER = ["Bolek", "Lolek"];
// Grayscale palette (iOS system grays on a near-black tile).
const G = { bg: "#1C1C1E", text: "#F2F2F7", soft: "#8E8E93", track: "#3A3A3C", bar: "#D1D1D6" };
const CACHE = "claude-usage-cache.json";

// Small widget size in points by phone screen width (portrait).
function smallSize() {
  const w = Math.min(Device.screenSize().width, Device.screenSize().height);
  if (w >= 428) return new Size(170, 170);
  if (w >= 414) return new Size(169, 169);
  if (w >= 390) return new Size(158, 158);
  if (w >= 375) return new Size(155, 155);
  return new Size(148, 148);
}
function mediumSize() {
  const w = Math.min(Device.screenSize().width, Device.screenSize().height);
  if (w >= 428) return new Size(364, 170);
  if (w >= 414) return new Size(360, 169);
  if (w >= 390) return new Size(338, 158);
  if (w >= 375) return new Size(329, 155);
  return new Size(321, 148);
}

async function feed() {
  const fm = FileManager.local(), path = fm.joinPath(fm.cacheDirectory(), CACHE);
  try {
    const r = new Request(FEED + "?t=" + Math.floor(Date.now() / 60000));
    r.timeoutInterval = 10;
    const d = await r.loadJSON();
    if (d && d.usage) fm.writeString(path, JSON.stringify(d));
    return d;
  } catch (e) {
    return fm.fileExists(path) ? JSON.parse(fm.readString(path)) : null;
  }
}

// % left in one window; a window past its reset is full again.
function left(w, now) {
  if (!w || w.pct == null) return null;
  if (w.resetsAt && now >= w.resetsAt) return 100;
  return Math.round(Math.max(0, Math.min(100, 100 - w.pct)));
}

function fill(ctx, path, color) { ctx.addPath(path); ctx.setFillColor(color); ctx.fillPath(); }
function rrect(x, y, w, h, r) { const p = new Path(); p.addRoundedRect(new Rect(x, y, w, h), r, r); return p; }
function text(ctx, s, x, y, w, h, font, color, align) {
  ctx.setFont(font); ctx.setTextColor(color);
  if (align === "center") ctx.setTextAlignedCenter(); else if (align === "right") ctx.setTextAlignedRight(); else ctx.setTextAlignedLeft();
  ctx.drawTextInRect(s, new Rect(x, y, w, h));
}

const pct = (v) => (v == null ? "–" : v + "%");

// Thin bar: gray track, lighter fill for the % left.
function bar(ctx, x, y, w, v) {
  fill(ctx, rrect(x, y, w, 3, 1.5), new Color(G.track));
  if (v) fill(ctx, rrect(x, y, Math.max(3, (w * v) / 100), 3, 1.5), new Color(G.bar));
}
// Label above, number below.
function stat(ctx, label, v, x, y, w, big) {
  text(ctx, label, x, y, w, 14, Font.systemFont(11), new Color(G.soft), "left");
  text(ctx, pct(v), x, y + 13, w, big + 6, Font.semiboldSystemFont(big), new Color(G.text), "left");
}

function render(d, size, now, family) {
  const ctx = new DrawContext();
  ctx.size = size; ctx.opaque = false; ctx.respectScreenScale = true;
  const accts = (d && d.usage && d.usage.accounts) || [];
  const get = (n) => accts.find((a) => a.name === n) || null;
  const W = size.width, H = size.height;
  fill(ctx, rrect(0, 0, W, H, 22), new Color(G.bg));
  if (family === "small") {
    // Two rows, one per account: name, then 5 hours and week side by side.
    const p = 14, col = (W - p * 2 - 8) / 2, rowH = (H - p * 2) / 2;
    ORDER.forEach((n, i) => {
      const a = get(n), y = p + i * rowH;
      text(ctx, n, p, y, W - p * 2, 16, Font.semiboldSystemFont(13), new Color(G.text), "left");
      stat(ctx, "5 hours", a ? left(a.fiveHour, now) : null, p, y + 19, col, 18);
      stat(ctx, "Week", a ? left(a.week, now) : null, p + col + 8, y + 19, col, 18);
    });
    return ctx.getImage();
  }
  // Medium: one column per account; 5 hours on top, week below, a bar under each number.
  const p = 16, gap = 24, col = (W - p * 2 - gap) / 2;
  ctx.setFillColor(new Color(G.track)); ctx.fillRect(new Rect(W / 2 - 0.5, p, 1, H - p * 2));
  ORDER.forEach((n, i) => {
    const a = get(n), x = p + i * (col + gap);
    text(ctx, n, x, p - 2, col, 18, Font.semiboldSystemFont(14), new Color(G.text), "left");
    [["5 hours", "fiveHour"], ["Week", "week"]].forEach(([label, k], j) => {
      const y = p + 24 + j * ((H - p * 2 - 24) / 2), v = a ? left(a[k], now) : null;
      stat(ctx, label, v, x, y, col, 20);
      bar(ctx, x, y + 41, col, v);
    });
  });
  return ctx.getImage();
}

const now = Date.now();
const data = await feed();
const family = config.widgetFamily === "small" ? "small" : "medium";
const widget = new ListWidget();
widget.setPadding(0, 0, 0, 0);
widget.backgroundColor = new Color(G.bg);
widget.backgroundImage = render(data, family === "small" ? smallSize() : mediumSize(), now, family);
widget.url = PAGE;
widget.refreshAfterDate = new Date(now + 10 * 60000);
if (config.runsInWidget) Script.setWidget(widget);
else await widget.presentMedium();
Script.complete();
