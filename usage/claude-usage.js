// Claude usage: medium Home Screen widget for Scriptable (free, App Store).
// Two tiles, one per account (clay = Bolek, dark = Lolek), each with only the
// 5-hour and weekly limit left. Claude's palette, serif numbers and a spark mark.
// Reads Ben's public feed (percentages and times only); tap opens the /usage page.
// Setup: Scriptable → + → paste this → name it "Claude usage". Home Screen → add a
// Scriptable widget, size Medium → long-press → Edit Widget → Script: Claude usage.

const FEED = "https://gist.githubusercontent.com/MrKacperP/51d2e18060fb93ca8a96967b3027a91d/raw/ben-public.json";
const PAGE = "https://mrkacperp.github.io/usage/";
const ORDER = ["Bolek", "Lolek"]; // left tile, right tile
const LOW = 20; // % left that turns a bar amber
// Claude's colours: clay #D97757 and its deep #C15F3C, ivory #F0EEE6, warm darks #262624 / #1A1918.
const TILES = [
  { c: "#C15F3C", hi: "#E89A7C", spark: "#FFFFFF", blob: 0.07 },
  { c: "#1F1E1D", hi: "#D97757", spark: "#D97757", blob: 0.035 },
];
const GROUND = { light: "#F0EEE6", dark: "#262624" };
const AMBER = "#F2B450";
const CACHE = "claude-usage-cache.json";

// Medium widget size in points by phone screen width (portrait).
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

// % left; a window whose reset time has passed is full again.
function left(w, now) {
  if (!w || w.pct == null) return null;
  if (w.resetsAt && now >= w.resetsAt) return 100;
  return Math.max(0, 100 - w.pct);
}

function rrect(ctx, x, y, w, h, r, color) {
  const p = new Path(); p.addRoundedRect(new Rect(x, y, w, h), r, r);
  ctx.addPath(p); ctx.setFillColor(color); ctx.fillPath();
}
// Soft blob: stacked ellipses, sized to stay inside the tile (DrawContext can't clip).
function blob(ctx, cx, cy, r, hi, alpha) {
  for (let k = 0; k < 12; k++) {
    const rr = r * (1 - k * 0.07);
    ctx.setFillColor(new Color(hi, alpha));
    ctx.fillEllipse(new Rect(cx - rr, cy - rr * 0.9, rr * 2, rr * 1.8));
  }
}
// Spark mark: 8 tapered rays of uneven length around a centre.
function spark(ctx, cx, cy, r, color) {
  const len = [1, 0.78, 0.95, 0.72, 1, 0.8, 0.9, 0.74];
  ctx.setFillColor(new Color(color));
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 - Math.PI / 2, l = r * len[i], wd = r * 0.17;
    const px = Math.cos(a + Math.PI / 2) * wd, py = Math.sin(a + Math.PI / 2) * wd;
    const p = new Path();
    p.move(new Point(cx + px, cy + py));
    p.addLine(new Point(cx + Math.cos(a) * l, cy + Math.sin(a) * l));
    p.addLine(new Point(cx - px, cy - py));
    p.closeSubpath();
    ctx.addPath(p); ctx.fillPath();
  }
  ctx.fillEllipse(new Rect(cx - r * 0.2, cy - r * 0.2, r * 0.4, r * 0.4));
}
function text(ctx, s, x, y, w, h, font, color, align) {
  ctx.setFont(font); ctx.setTextColor(color);
  if (align === "right") ctx.setTextAlignedRight(); else ctx.setTextAlignedLeft();
  ctx.drawTextInRect(s, new Rect(x, y, w, h));
}

// Label on top, serif number under it, bar along the bottom.
function row(ctx, label, v, x, y, w) {
  text(ctx, label, x, y, w, 14, Font.boldRoundedSystemFont(11), new Color("#FFFFFF", 0.8));
  text(ctx, v == null ? "—" : Math.round(v) + "%", x, y + 12, w, 30, Font.custom("Georgia-Bold", 24), Color.white());
  const by = y + 43;
  rrect(ctx, x, by, w, 6, 3, new Color("#FFFFFF", 0.2));
  if (v) rrect(ctx, x, by, Math.max(6, (w * v) / 100), 6, 3, v <= LOW ? new Color(AMBER) : Color.white());
}

function tile(ctx, a, i, x, y, w, h, now) {
  const t = TILES[i % TILES.length];
  rrect(ctx, x, y, w, h, 18, new Color(t.c));
  const r1 = h * 0.36; blob(ctx, x + w - r1 - 4, y + r1 * 0.9 + 4, r1, t.hi, t.blob);
  const r2 = h * 0.2; blob(ctx, x + r2 + 6, y + h - r2 * 0.9 - 6, r2, t.hi, t.blob);
  const pad = 14, iw = w - pad * 2;
  spark(ctx, x + w - pad - 7, y + pad + 7, 8, t.spark);
  row(ctx, "5-HOUR", a ? left(a.fiveHour, now) : null, x + pad, y + 13, iw);
  row(ctx, "WEEK", a ? left(a.week, now) : null, x + pad, y + h - 13 - 49, iw);
}

function render(d, size, now) {
  const ctx = new DrawContext();
  ctx.size = size; ctx.opaque = false; ctx.respectScreenScale = true;
  const accts = (d && d.usage && d.usage.accounts) || [];
  const m = 8, gap = 8, w = (size.width - m * 2 - gap) / 2, h = size.height - m * 2;
  ORDER.forEach((name, i) => tile(ctx, accts.find((a) => a.name === name) || accts[i], i, m + i * (w + gap), m, w, h, now));
  return ctx.getImage();
}

const now = Date.now();
const data = await feed();
const widget = new ListWidget();
widget.setPadding(0, 0, 0, 0);
widget.backgroundColor = Color.dynamic(new Color(GROUND.light), new Color(GROUND.dark));
widget.backgroundImage = render(data, mediumSize(), now);
widget.url = PAGE;
widget.refreshAfterDate = new Date(now + 10 * 60000);
if (config.runsInWidget) Script.setWidget(widget); else await widget.presentMedium();
Script.complete();
