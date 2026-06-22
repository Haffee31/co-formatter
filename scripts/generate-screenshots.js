/**
 * Generates 5 Chrome Web Store screenshots at 1280×800, 24-bit PNG.
 * Run: node scripts/generate-screenshots.js
 * (Playwright must be available via MCP — this file is used by generate-screenshots-render.js)
 */
const fs   = require("fs");
const path = require("path");

const OUT = path.join(__dirname, "..", "scripts");

// ─── shared nav bar ──────────────────────────────────────────────────────────
const NAV = `
<div class="nav">
  <div class="nav-logo">in</div>
  <div class="nav-search">
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" style="opacity:.5"><circle cx="6.5" cy="6.5" r="4.5" stroke="#666" stroke-width="1.4"/><path d="M10.5 10.5L14 14" stroke="#666" stroke-width="1.4" stroke-linecap="round"/></svg>
    <span style="font-size:14px;color:#888;">Search</span>
  </div>
  <div class="nav-items">
    <div class="nav-item active"><div class="ni-icon">⌂</div><span>Home</span></div>
    <div class="nav-item"><div class="ni-icon">👥</div><span>Network</span></div>
    <div class="nav-item"><div class="ni-icon">💼</div><span>Jobs</span></div>
    <div class="nav-item"><div class="ni-icon">💬</div><span>Messaging</span></div>
    <div class="nav-item"><div class="ni-icon">🔔</div><span>Notifications</span></div>
    <div class="nav-item"><div class="ni-icon" style="width:28px;height:28px;border-radius:50%;background:#0a66c2;color:white;font-size:13px;font-weight:700;display:flex;align-items:center;justify-content:center;">H</div><span>Me ▾</span></div>
  </div>
</div>`;

// ─── feed background (simplified, blurred behind overlay) ────────────────────
const FEED_BG = `
<div class="feed-bg">
  <div class="fb-left">
    <div class="fb-card" style="height:180px;border-radius:8px;overflow:hidden;">
      <div style="height:60px;background:linear-gradient(135deg,#0a66c2,#004182);"></div>
      <div style="padding:0 16px;margin-top:-20px;"><div style="width:40px;height:40px;border-radius:50%;background:#0a66c2;border:2px solid white;"></div></div>
      <div style="padding:8px 16px;"><div style="height:10px;width:120px;background:#e0e0e0;border-radius:4px;margin-bottom:6px;"></div><div style="height:8px;width:90px;background:#eee;border-radius:4px;"></div></div>
    </div>
    <div class="fb-card" style="height:80px;margin-top:8px;padding:12px;"><div style="height:8px;width:100px;background:#eee;border-radius:4px;margin-bottom:6px;"></div><div style="height:8px;width:130px;background:#eee;border-radius:4px;"></div></div>
  </div>
  <div class="fb-main">
    <div class="fb-card" style="height:60px;padding:16px;display:flex;align-items:center;gap:12px;">
      <div style="width:40px;height:40px;border-radius:50%;background:#bbb;flex-shrink:0;"></div>
      <div style="height:32px;flex:1;background:#eef3f8;border-radius:20px;"></div>
    </div>
    <div class="fb-card" style="height:220px;margin-top:8px;padding:16px;">
      <div style="display:flex;gap:10px;margin-bottom:12px;"><div style="width:40px;height:40px;border-radius:50%;background:#ccc;flex-shrink:0;"></div><div><div style="height:10px;width:120px;background:#ddd;border-radius:4px;margin-bottom:5px;"></div><div style="height:8px;width:80px;background:#eee;border-radius:4px;"></div></div></div>
      <div style="height:9px;width:90%;background:#eee;border-radius:4px;margin-bottom:6px;"></div>
      <div style="height:9px;width:75%;background:#eee;border-radius:4px;margin-bottom:6px;"></div>
      <div style="height:9px;width:82%;background:#eee;border-radius:4px;margin-bottom:6px;"></div>
      <div style="height:80px;background:#f5f5f5;border-radius:6px;margin-top:12px;"></div>
    </div>
    <div class="fb-card" style="height:140px;margin-top:8px;padding:16px;">
      <div style="display:flex;gap:10px;margin-bottom:12px;"><div style="width:38px;height:38px;border-radius:50%;background:#ddd;flex-shrink:0;"></div><div><div style="height:9px;width:110px;background:#ddd;border-radius:4px;margin-bottom:5px;"></div><div style="height:8px;width:70px;background:#eee;border-radius:4px;"></div></div></div>
      <div style="height:8px;width:85%;background:#eee;border-radius:4px;margin-bottom:5px;"></div>
      <div style="height:8px;width:70%;background:#eee;border-radius:4px;"></div>
    </div>
  </div>
  <div class="fb-right">
    <div class="fb-card" style="height:180px;padding:14px;"><div style="height:10px;width:140px;background:#ddd;border-radius:4px;margin-bottom:12px;"></div>${[0,1,2,3].map(()=>`<div style="display:flex;gap:8px;align-items:center;margin-bottom:10px;"><div style="width:32px;height:32px;border-radius:50%;background:#eee;flex-shrink:0;"></div><div><div style="height:8px;width:100px;background:#eee;border-radius:3px;margin-bottom:4px;"></div><div style="height:7px;width:70px;background:#f0f0f0;border-radius:3px;"></div></div></div>`).join('')}</div>
  </div>
</div>`;

// ─── toolbar (full, matches the real extension) ───────────────────────────────
function toolbar({ highlight = [], counter = "0 chars", showTooltip = null } = {}) {
  const btn = (action, label, extraStyle = "") => {
    const isHL = highlight.includes(action);
    const cls = isHL ? "tb hi" : "tb";
    const tooltipEl = (showTooltip && showTooltip.action === action)
      ? `<div class="tooltip">${showTooltip.text}</div>` : "";
    return `<span class="${cls}" data-action="${action}" style="position:relative;${extraStyle}">${label}${tooltipEl}</span>`;
  };
  const sep = `<span class="tb-sep"></span>`;
  const bulletSvg = `<svg viewBox="0 0 14 12" width="13" height="12"><circle cx="1.5" cy="2" r="1.2" fill="currentColor"/><circle cx="1.5" cy="10" r="1.2" fill="currentColor"/><rect x="4.5" y="1.2" width="9" height="1.6" rx=".8" fill="currentColor"/><rect x="4.5" y="9.2" width="9" height="1.6" rx=".8" fill="currentColor"/></svg>`;
  const numSvg = `<svg viewBox="0 0 14 12" width="13" height="12"><text x="0" y="5.5" font-size="5.5" fill="currentColor" font-family="sans-serif">1</text><text x="0" y="11.5" font-size="5.5" fill="currentColor" font-family="sans-serif">2</text><rect x="5" y="1.2" width="9" height="1.6" rx=".8" fill="currentColor"/><rect x="5" y="9.2" width="9" height="1.6" rx=".8" fill="currentColor"/></svg>`;
  const clearSvg = `<svg viewBox="0 0 16 16" width="14" height="14"><text x="1" y="12" font-size="11" fill="currentColor" font-family="serif">T</text><path d="M9 4L14 13M14 4L9 13" stroke="currentColor" stroke-width="1.4" fill="none" stroke-linecap="round"/></svg>`;
  return `<div class="c-toolbar">
    ${btn("bold",`<b>B</b>`)}
    ${btn("italic",`<i>I</i>`)}
    ${btn("boldItalic",`<b><i>BI</i></b>`)}
    ${btn("strike",`<span style="text-decoration:line-through">S</span>`)}
    ${btn("underline",`<span style="text-decoration:underline">U</span>`)}
    ${btn("mono",`<span style="font-family:monospace;font-size:11px">M</span>`)}
    ${btn("script",`𝓢`)}
    ${sep}
    ${btn("title",`Tt`)}
    ${btn("upper",`<b style="font-size:10px">AA</b>`)}
    ${btn("lower",`<span style="font-size:10px">aa</span>`)}
    ${sep}
    ${btn("bullet", bulletSvg)}
    ${btn("number", numSvg)}
    ${btn("letter",`<span style="font-size:11px">a.</span>`)}
    ${btn("emoji",`<span style="font-size:12px">🔹▾</span>`)}
    ${sep}
    ${btn("clear", clearSvg)}
    <span class="tb-count">${counter}</span>
  </div>`;
}

// compact toolbar (for comments)
function toolbarCompact({ showOverflow = false } = {}) {
  const sep = `<span class="tb-sep"></span>`;
  const bulletSvg = `<svg viewBox="0 0 14 12" width="13" height="12"><circle cx="1.5" cy="2" r="1.2" fill="currentColor"/><circle cx="1.5" cy="10" r="1.2" fill="currentColor"/><rect x="4.5" y="1.2" width="9" height="1.6" rx=".8" fill="currentColor"/><rect x="4.5" y="9.2" width="9" height="1.6" rx=".8" fill="currentColor"/></svg>`;
  const numSvg = `<svg viewBox="0 0 14 12" width="13" height="12"><text x="0" y="5.5" font-size="5.5" fill="currentColor" font-family="sans-serif">1</text><text x="0" y="11.5" font-size="5.5" fill="currentColor" font-family="sans-serif">2</text><rect x="5" y="1.2" width="9" height="1.6" rx=".8" fill="currentColor"/><rect x="5" y="9.2" width="9" height="1.6" rx=".8" fill="currentColor"/></svg>`;
  const clearSvg = `<svg viewBox="0 0 16 16" width="14" height="14"><text x="1" y="12" font-size="11" fill="currentColor" font-family="serif">T</text><path d="M9 4L14 13M14 4L9 13" stroke="currentColor" stroke-width="1.4" fill="none" stroke-linecap="round"/></svg>`;
  const overflowMenu = showOverflow ? `
    <div class="overflow-menu">
      <span class="tb sm"><b><i>BI</i></b></span>
      <span class="tb sm"><span style="font-family:monospace;font-size:10px">M</span></span>
      <span class="tb sm">𝓢</span>
      <span class="tb sm"><span style="font-size:9px">Tt</span></span>
      <span class="tb sm"><b style="font-size:9px">AA</b></span>
      <span class="tb sm"><span style="font-size:9px">aa</span></span>
      <span class="tb sm"><span style="font-size:10px">a.</span></span>
      <span class="tb sm"><span style="font-size:11px">🔹▾</span></span>
    </div>` : "";
  return `<div class="c-toolbar" style="position:relative;">
    <span class="tb"><b>B</b></span>
    <span class="tb"><i>I</i></span>
    <span class="tb"><span style="text-decoration:line-through">S</span></span>
    <span class="tb"><span style="text-decoration:underline">U</span></span>
    ${sep}
    <span class="tb">${bulletSvg}</span>
    <span class="tb">${numSvg}</span>
    <span class="tb"><span style="font-size:12px">🔹▾</span></span>
    ${sep}
    <span class="tb">${clearSvg}</span>
    ${sep}
    <span class="tb hi" style="font-weight:700;font-size:16px;letter-spacing:-1px;position:relative;">⋮${overflowMenu}</span>
    <span class="tb-count">42 chars</span>
  </div>`;
}

// ─── base CSS ─────────────────────────────────────────────────────────────────
const BASE_CSS = `
* { margin:0; padding:0; box-sizing:border-box; }
body { width:1280px; height:800px; overflow:hidden; background:#f3f2ef;
  font-family:-apple-system,'Segoe UI',Roboto,system-ui,sans-serif; }
/* nav */
.nav { height:52px; background:#fff; border-bottom:1px solid rgba(0,0,0,.12);
  display:flex; align-items:center; padding:0 20px 0 20px; gap:0;
  box-shadow:0 1px 3px rgba(0,0,0,.08); position:relative; z-index:10; }
.nav-logo { width:34px; height:34px; background:#0a66c2; border-radius:5px;
  display:flex; align-items:center; justify-content:center;
  color:white; font-size:22px; font-weight:900; font-family:Georgia,serif;
  flex-shrink:0; margin-right:10px; letter-spacing:-1px; }
.nav-search { height:34px; width:260px; background:#eef3f8; border-radius:4px;
  display:flex; align-items:center; gap:8px; padding:0 12px; color:#888; font-size:14px; }
.nav-items { margin-left:auto; display:flex; }
.nav-item { display:flex; flex-direction:column; align-items:center; justify-content:center;
  width:74px; padding:6px 0 4px; cursor:pointer; border-bottom:2px solid transparent;
  font-size:11px; color:rgba(0,0,0,.55); gap:2px; }
.nav-item.active { color:rgba(0,0,0,.9); border-bottom-color:rgba(0,0,0,.85); }
.ni-icon { font-size:18px; line-height:1; }
/* feed background */
.feed-bg { position:absolute; top:52px; left:0; right:0; bottom:0;
  display:flex; justify-content:center; padding:20px 0; gap:20px; }
.fb-left { width:220px; flex-shrink:0; }
.fb-main { width:560px; }
.fb-right { width:310px; flex-shrink:0; }
.fb-card { background:#fff; border:1px solid rgba(0,0,0,.1); border-radius:8px; }
/* backdrop */
.backdrop { position:fixed; inset:0; z-index:50; background:rgba(0,0,0,.5); }
/* modal */
.modal { position:fixed; z-index:100; top:50%; left:50%;
  transform:translate(-50%, -50%);
  background:#fff; border-radius:10px; width:610px;
  box-shadow:0 0 0 1px rgba(0,0,0,.08),0 16px 48px rgba(0,0,0,.3); overflow:visible; }
/* modal header */
.m-head { padding:14px 18px 12px; border-bottom:1px solid #e8e8e8;
  display:flex; align-items:center; gap:12px; }
.m-avatar { width:40px; height:40px; border-radius:50%; flex-shrink:0;
  background:linear-gradient(135deg,#0a66c2,#004182);
  display:flex; align-items:center; justify-content:center;
  color:#fff; font-size:15px; font-weight:700; }
.m-name { font-size:14px; font-weight:600; color:#1a1a1a; }
.m-vis { font-size:12px; color:#666; margin-top:1px; }
.m-close { margin-left:auto; width:32px; height:32px; border-radius:50%;
  display:flex; align-items:center; justify-content:center;
  font-size:18px; color:#666; cursor:pointer; }
/* toolbar */
.c-toolbar { padding:5px 12px; background:#f8f8f8; border-bottom:1px solid #ebebeb;
  display:flex; align-items:center; gap:2px; }
.tb { width:28px; height:27px; border-radius:5px; display:inline-flex;
  align-items:center; justify-content:center; font-size:13px; color:#222;
  font-weight:500; flex-shrink:0; cursor:pointer; }
.tb.sm { width:26px; height:26px; font-size:12px; }
.tb.hi { background:rgba(10,102,194,.12); color:#0a66c2; }
.tb:hover { background:rgba(0,0,0,.06); }
.tb-sep { width:1px; height:18px; background:#ddd; margin:0 3px; flex-shrink:0; }
.tb-count { margin-left:auto; font-size:11px; color:#999; white-space:nowrap; }
/* tooltip */
.tooltip { position:absolute; bottom:calc(100% + 8px); left:50%; transform:translateX(-50%);
  background:#1a1a1a; color:#fff; font-size:11px; white-space:nowrap;
  padding:5px 9px; border-radius:5px; pointer-events:none; font-weight:400;
  box-shadow:0 2px 8px rgba(0,0,0,.25); z-index:200; }
.tooltip::after { content:''; position:absolute; top:100%; left:50%; transform:translateX(-50%);
  border:5px solid transparent; border-top-color:#1a1a1a; }
/* body */
.c-body { padding:14px 18px; font-size:14px; line-height:1.72; color:#1a1a1a; }
.c-body p { margin-bottom:5px; }
.c-body p:last-child { margin-bottom:0; }
/* modal footer */
.m-foot { padding:10px 18px; border-top:1px solid #e8e8e8;
  display:flex; align-items:center; gap:14px; }
.m-foot-icon { width:36px; height:36px; border-radius:50%;
  display:flex; align-items:center; justify-content:center; font-size:20px; cursor:pointer; }
.m-post-btn { margin-left:auto; background:#0a66c2; color:#fff; border:none;
  padding:8px 20px; border-radius:20px; font-size:14px; font-weight:600; cursor:pointer; }
/* overflow menu */
.overflow-menu { position:absolute; top:calc(100% + 6px); right:-4px;
  background:#fff; border:1px solid rgba(0,0,0,.12); border-radius:8px;
  padding:6px; box-shadow:0 4px 16px rgba(0,0,0,.15);
  display:flex; flex-wrap:wrap; gap:2px; width:130px; z-index:300; }
/* comment layout */
.comment-area { position:fixed; z-index:100; left:50%; bottom:80px;
  transform:translateX(-50%); width:680px; background:#fff;
  border-radius:10px; box-shadow:0 0 0 1px rgba(0,0,0,.08),0 8px 32px rgba(0,0,0,.2); overflow:visible; }
.comment-post { position:fixed; z-index:99; left:50%; top:50%;
  transform:translate(-50%,-50%); margin-top:-80px; width:680px; background:#fff;
  border-radius:10px; box-shadow:0 0 0 1px rgba(0,0,0,.1); padding:16px; }
/* badge */
.badge { position:absolute; top:-11px; left:50%; transform:translateX(-50%);
  background:#0a66c2; color:#fff; font-size:11px; font-weight:600;
  padding:3px 10px; border-radius:10px; white-space:nowrap; letter-spacing:.2px; }
`;

// ─── page shell ───────────────────────────────────────────────────────────────
function page(css, body) {
  return `<!DOCTYPE html>
<html><head><meta charset="UTF-8"><style>${BASE_CSS}${css}</style></head>
<body>${NAV}${FEED_BG}${body}</body></html>`;
}

// ═══════════════════════════════════════════════════════════════════════════════
// SCREENSHOT 1 — Full text formatting showcase
// ═══════════════════════════════════════════════════════════════════════════════
const ss1 = page(``, `
<div class="backdrop"></div>
<div class="modal">
  <div class="badge">Co-formatter — Bold, Italic, Underline & more</div>
  <div class="m-head">
    <div class="m-avatar">H</div>
    <div><div class="m-name">Hafeez Mohamad</div><div class="m-vis">Post to Anyone ▾</div></div>
    <div class="m-close">✕</div>
  </div>
  ${toolbar({ highlight: ["bold","italic","boldItalic","underline","strike","number"], counter: "348 chars" })}
  <div class="c-body">
    <p>3 things that changed how I write on LinkedIn:</p>
    <p><strong>𝗖𝗼𝗻𝘀𝗶𝘀𝘁𝗲𝗻𝗰𝘆</strong> beats <em>𝘱𝘦𝘳𝘧𝘦𝘤𝘵𝘪𝘰𝘯</em> every time. Your story is your <strong><em>𝙨𝙩𝙧𝙤𝙣𝙜𝙚𝙨𝙩 𝙖𝙨𝙨𝙚𝙩</em></strong></p>
    <p>I used to <span style="text-decoration:line-through;">overthink</span> every post. Now I focus on <span style="text-decoration:underline;">value</span>.</p>
    <p style="margin-top:6px;font-weight:600;">Here's what actually worked:</p>
    <p>1. Start small.</p>
    <p>2. Stay consistent.</p>
    <p>3. Grow fast.</p>
    <p style="font-family:'Courier New',monospace;font-size:13px;color:#333;margin-top:4px;">growth_rate = engagement × consistency</p>
    <p style="font-family:Georgia,serif;font-style:italic;color:#555;margin-top:4px;">𝓣𝓱𝓪𝓷𝓴 𝔂𝓸𝓾 𝓯𝓸𝓻 𝓻𝓮𝓪𝓭𝓲𝓷𝓰. Share if it helped. <span style="font-style:normal;">🙌</span></p>
    <p style="color:#0a66c2;font-weight:600;font-size:13px;">#LinkedInTips &nbsp;#ContentCreator &nbsp;#PersonalBrand</p>
  </div>
  <div class="m-foot">
    <div class="m-foot-icon">🙂</div>
    <div style="font-size:13px;color:#666;border:1px solid #ccc;border-radius:16px;padding:5px 12px;cursor:pointer;">✦ Enhance with Premium</div>
    <div class="m-foot-icon">🖼</div>
    <button class="m-post-btn">Post</button>
  </div>
</div>`);

// ═══════════════════════════════════════════════════════════════════════════════
// SCREENSHOT 2 — Text style transformations (case + mono + script)
// ═══════════════════════════════════════════════════════════════════════════════
const ss2 = page(``, `
<div class="backdrop"></div>
<div class="modal">
  <div class="badge">Co-formatter — Monospace, Script, UPPERCASE & more</div>
  <div class="m-head">
    <div class="m-avatar">H</div>
    <div><div class="m-name">Hafeez Mohamad</div><div class="m-vis">Post to Anyone ▾</div></div>
    <div class="m-close">✕</div>
  </div>
  ${toolbar({ highlight: ["mono","script","upper","lower","title"], counter: "284 chars" })}
  <div class="c-body">
    <p style="font-weight:600;">5 ways to style your LinkedIn text:</p>
    <p style="margin-top:4px;"><span style="font-size:12px;background:#f0f0f0;border-radius:3px;padding:1px 4px;font-family:monospace;color:#555;">Tt</span> &nbsp;<strong>Title Case</strong> &nbsp;→ &nbsp;This Is Great For Post Headings</p>
    <p><span style="font-size:12px;background:#f0f0f0;border-radius:3px;padding:1px 4px;font-weight:700;color:#555;">AA</span> &nbsp;<strong>UPPERCASE</strong> &nbsp;→ &nbsp;GREAT FOR STRONG EMPHASIS</p>
    <p><span style="font-size:12px;background:#f0f0f0;border-radius:3px;padding:1px 4px;color:#555;">aa</span> &nbsp;<strong>lowercase</strong> &nbsp;→ &nbsp;great for a calm, casual tone</p>
    <p><span style="font-size:12px;background:#f0f0f0;border-radius:3px;padding:1px 4px;font-family:monospace;color:#555;">M</span> &nbsp;<strong>Monospace</strong> &nbsp;→ &nbsp;<span style="font-family:'Courier New',monospace;font-size:13.5px;">engagement_rate = likes / reach</span></p>
    <p><span style="font-size:12px;background:#f0f0f0;border-radius:3px;padding:1px 4px;font-style:italic;font-family:Georgia,serif;color:#555;">𝓢</span> &nbsp;<strong>Script</strong> &nbsp;→ &nbsp;<span style="font-family:Georgia,serif;font-style:italic;font-size:14.5px;">𝓣𝓱𝓪𝓷𝓴 𝔂𝓸𝓾 𝓯𝓸𝓻 𝓻𝓮𝓪𝓭𝓲𝓷𝓰</span></p>
    <p style="margin-top:8px;color:#555;font-size:13px;">Select any text, click a style button, and it transforms instantly.</p>
    <p style="color:#555;font-size:13px;">Apply multiple styles to the same text — they stack.</p>
  </div>
  <div class="m-foot">
    <div class="m-foot-icon">🙂</div>
    <div style="font-size:13px;color:#666;border:1px solid #ccc;border-radius:16px;padding:5px 12px;cursor:pointer;">✦ Enhance with Premium</div>
    <div class="m-foot-icon">🖼</div>
    <button class="m-post-btn">Post</button>
  </div>
</div>`);

// ═══════════════════════════════════════════════════════════════════════════════
// SCREENSHOT 3 — Lists showcase
// ═══════════════════════════════════════════════════════════════════════════════
const ss3 = page(`
.modal { width:660px; }
.c-body { display:grid; grid-template-columns:1fr 1fr; gap:0 24px; padding:14px 20px; }
.list-block { margin-bottom:4px; }
.list-title { font-size:12px; font-weight:700; color:#0a66c2; text-transform:uppercase;
  letter-spacing:.5px; margin-bottom:6px; display:flex; align-items:center; gap:6px; }
.list-title .lbadge { background:rgba(10,102,194,.1); padding:2px 7px;
  border-radius:10px; font-size:10px; }
`, `
<div class="backdrop"></div>
<div class="modal">
  <div class="badge">Co-formatter — Bullet, Numbered, Lettered &amp; Emoji Lists</div>
  <div class="m-head">
    <div class="m-avatar">H</div>
    <div><div class="m-name">Hafeez Mohamad</div><div class="m-vis">Post to Anyone ▾</div></div>
    <div class="m-close">✕</div>
  </div>
  ${toolbar({ highlight: ["bullet","number","letter","emoji"], counter: "312 chars" })}
  <div class="c-body">
    <div class="list-block">
      <div class="list-title">• Bullet list <span class="lbadge">≡</span></div>
      <p>• Build in public every day</p>
      <p>• Share what you learn</p>
      <p>• Engage with your network</p>
    </div>
    <div class="list-block">
      <div class="list-title">Numbered list <span class="lbadge">1≡</span></div>
      <p>1. Define your niche</p>
      <p>2. Post consistently</p>
      <p>3. Grow your audience</p>
    </div>
    <div class="list-block" style="margin-top:10px;">
      <div class="list-title">Lettered list <span class="lbadge">a.</span></div>
      <p>a. Craft a strong hook</p>
      <p>b. Share one clear idea</p>
      <p>c. End with a question</p>
    </div>
    <div class="list-block" style="margin-top:10px;">
      <div class="list-title">Emoji bullets <span class="lbadge">🔹</span></div>
      <p>🔹 Bold hook that stops the scroll</p>
      <p>🔹 Story that builds connection</p>
      <p>🔹 Call to action at the end</p>
    </div>
  </div>
  <div class="m-foot">
    <div class="m-foot-icon">🙂</div>
    <div style="font-size:13px;color:#666;border:1px solid #ccc;border-radius:16px;padding:5px 12px;cursor:pointer;">✦ Enhance with Premium</div>
    <div class="m-foot-icon">🖼</div>
    <button class="m-post-btn">Post</button>
  </div>
</div>`);

// ═══════════════════════════════════════════════════════════════════════════════
// SCREENSHOT 4 — Comment toolbar (compact + overflow open)
// ═══════════════════════════════════════════════════════════════════════════════
const ss4 = page(`
.post-card { background:#fff; border:1px solid rgba(0,0,0,.1); border-radius:8px;
  padding:16px 18px; }
`, `
<div class="backdrop"></div>
<div style="position:fixed;z-index:100;top:50%;left:50%;transform:translate(-50%,-57%);width:660px;">
  <div class="badge" style="position:relative;top:auto;left:auto;transform:none;display:inline-block;margin-bottom:10px;">Co-formatter — Works in comments too</div>
  <!-- a fake post above the comment box -->
  <div style="background:#fff;border-radius:10px 10px 0 0;border:1px solid rgba(0,0,0,.1);border-bottom:none;padding:14px 18px 10px;">
    <div style="display:flex;gap:10px;margin-bottom:10px;align-items:center;">
      <div style="width:40px;height:40px;border-radius:50%;background:#ccc;flex-shrink:0;"></div>
      <div><div style="font-size:13px;font-weight:600;">Sarah Chen</div><div style="font-size:11px;color:#888;">Senior Product Manager · 2nd</div></div>
    </div>
    <p style="font-size:13.5px;line-height:1.55;color:#1a1a1a;"><strong>𝗣𝗿𝗼𝗱𝘂𝗰𝘁𝗶𝘃𝗶𝘁𝘆</strong> tip: Block 90 minutes each morning for <em>𝗱𝗲𝗲𝗽 𝘄𝗼𝗿𝗸</em>. No meetings, no Slack. Just focused work. Changed everything for me.</p>
    <div style="display:flex;gap:16px;margin-top:10px;padding-top:8px;border-top:1px solid #f0f0f0;font-size:12px;color:#666;">
      <span>👍 142 reactions</span><span>💬 38 comments</span><span style="margin-left:auto;">↗ Share</span>
    </div>
  </div>
  <!-- comment box -->
  <div style="background:#fff;border-radius:0 0 10px 10px;border:1px solid rgba(0,0,0,.1);border-top:1px solid #ebebeb;overflow:visible;">
    ${toolbarCompact({ showOverflow: true })}
    <div style="padding:10px 16px 12px;display:flex;align-items:flex-start;gap:10px;">
      <div style="width:34px;height:34px;border-radius:50%;background:linear-gradient(135deg,#0a66c2,#004182);display:flex;align-items:center;justify-content:center;color:#fff;font-size:13px;font-weight:700;flex-shrink:0;">H</div>
      <div style="flex:1;min-height:48px;font-size:13.5px;line-height:1.65;color:#1a1a1a;">
        <strong>𝗔𝗯𝘀𝗼𝗹𝘂𝘁𝗲𝗹𝘆</strong> this. I call it my <span style="text-decoration:underline;">golden hour</span>.<br>
        1. Phone on do not disturb<br>
        2. One task only<br>
        3. No exceptions
      </div>
    </div>
    <div style="padding:6px 16px 10px;display:flex;justify-content:flex-end;gap:8px;">
      <span style="font-size:20px;cursor:pointer;">🙂</span>
      <span style="font-size:20px;cursor:pointer;">🎞</span>
      <button style="background:#0a66c2;color:#fff;border:none;padding:6px 18px;border-radius:20px;font-size:13px;font-weight:600;cursor:pointer;margin-left:auto;">Comment</button>
    </div>
  </div>
</div>`);

// ═══════════════════════════════════════════════════════════════════════════════
// SCREENSHOT 5 — Keyboard shortcuts
// ═══════════════════════════════════════════════════════════════════════════════
const ss5 = page(`
.shortcut-table { margin-top:10px; border:1px solid #ebebeb; border-radius:8px; overflow:hidden; }
.sc-row { display:flex; align-items:center; padding:8px 14px; border-bottom:1px solid #f2f2f2; font-size:13px; }
.sc-row:last-child { border-bottom:none; }
.sc-action { color:#1a1a1a; width:150px; flex-shrink:0; }
.sc-key { margin-left:auto; }
.kbd { display:inline-block; background:#f4f4f4; border:1px solid #d0d0d0;
  border-bottom-width:2px; border-radius:4px; padding:2px 7px; font-size:11px;
  font-family:'Courier New',monospace; color:#333; }
`, `
<div class="backdrop"></div>
<div class="modal" style="width:640px;">
  <div class="badge">Co-formatter — Full keyboard shortcut support</div>
  <div class="m-head">
    <div class="m-avatar">H</div>
    <div><div class="m-name">Hafeez Mohamad</div><div class="m-vis">Post to Anyone ▾</div></div>
    <div class="m-close">✕</div>
  </div>
  ${toolbar({ highlight: ["bold"], counter: "112 chars",
    showTooltip: { action: "bold", text: "Bold  (⌘B)" } })}
  <div class="c-body">
    <p style="font-size:13px;color:#555;margin-bottom:2px;">Select text, then use any shortcut:</p>
    <div class="shortcut-table">
      <div class="sc-row"><span class="sc-action"><b>Bold</b></span><span class="sc-key"><span class="kbd">⌘</span> + <span class="kbd">B</span></span></div>
      <div class="sc-row"><span class="sc-action"><i>Italic</i></span><span class="sc-key"><span class="kbd">⌘</span> + <span class="kbd">I</span></span></div>
      <div class="sc-row"><span class="sc-action"><b><i>Bold Italic</i></b></span><span class="sc-key"><span class="kbd">⌘</span> + <span class="kbd">⇧</span> + <span class="kbd">B</span></span></div>
      <div class="sc-row"><span class="sc-action"><span style="text-decoration:underline">Underline</span></span><span class="sc-key"><span class="kbd">⌘</span> + <span class="kbd">U</span></span></div>
      <div class="sc-row"><span class="sc-action"><span style="text-decoration:line-through">Strikethrough</span></span><span class="sc-key"><span class="kbd">⌘</span> + <span class="kbd">⇧</span> + <span class="kbd">X</span></span></div>
      <div class="sc-row"><span class="sc-action"><span style="font-family:monospace">Monospace</span></span><span class="sc-key"><span class="kbd">⌘</span> + <span class="kbd">⇧</span> + <span class="kbd">M</span></span></div>
      <div class="sc-row"><span class="sc-action">• Bullet list</span><span class="sc-key"><span class="kbd">⌘</span> + <span class="kbd">⇧</span> + <span class="kbd">8</span></span></div>
      <div class="sc-row"><span class="sc-action">1. Numbered list</span><span class="sc-key"><span class="kbd">⌘</span> + <span class="kbd">⇧</span> + <span class="kbd">7</span></span></div>
      <div class="sc-row"><span class="sc-action">Clear formatting</span><span class="sc-key"><span class="kbd">⌘</span> + <span class="kbd">\\</span></span></div>
    </div>
  </div>
  <div class="m-foot">
    <div class="m-foot-icon">🙂</div>
    <div style="font-size:13px;color:#666;border:1px solid #ccc;border-radius:16px;padding:5px 12px;">✦ Enhance with Premium</div>
    <div class="m-foot-icon">🖼</div>
    <button class="m-post-btn">Post</button>
  </div>
</div>`);

// ─── write files ─────────────────────────────────────────────────────────────
const screens = [
  ["ss1-main.html", ss1],
  ["ss2-styles.html", ss2],
  ["ss3-lists.html", ss3],
  ["ss4-comments.html", ss4],
  ["ss5-shortcuts.html", ss5],
];
screens.forEach(([name, html]) => {
  fs.writeFileSync(path.join(OUT, name), html, "utf8");
  console.log("wrote", name);
});
