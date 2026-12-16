/*
  Map layout probe - renders the SHIPPED Risk Topology page in Chromium at the
  height main.py gives its iframe (820px) and the widths a visitor can have,
  and reports what a person would hit: glass panels on top of each other or of
  the plot, the bottom chips covering the beta tick labels, buttons that are
  painted but cannot be clicked, a plot too small to read, a canvas stretched
  to a width it was not drawn for, and sideways scrolling.

  It needs playwright (npm i -g playwright && npx playwright install chromium);
  without it it exits 3 so the caller can skip, the way tests/map_probe.mjs's
  caller skips without node.

  usage: node tests/map_layout.mjs <page.html> [width,width,...]
  A width written mNNN is a phone: touch, 3x pixels, mobile viewport - the
  iframe Streamlit gives the map on an iPhone (screen minus the 8px edges
  static/app.css leaves it: 359 on an SE, 374 on a 13-16, 414 on a Pro Max).
*/
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

// 1456 and 1220 sit inside bands where the HUD tiles once spilled under the inspector while every round width passed.
// The m-widths are iPhone frames: the map shipped 278px wide on a 390 iPhone (56px page gutters) and was cut off.
// 1488 and 1476 are what the app really gives the map on a desktop (the page's 1600px cap minus its
// gutters): the chips spilled out of the HUD there (John, 2026-10-19) while 1920 and 1456 passed;
// 1688 is where a chip column next to three tiles still spilled with a Windows-width font.
const [pagePath, widthArg = '1920,1688,1600,1488,1476,1456,1440,1280,1220,1180,1024,1000,790,600,390,m414,m374,m359,m320'] = process.argv.slice(2);
let pw;
try {
  pw = await import('playwright');
} catch {
  try {
    const at = createRequire(import.meta.url).resolve('playwright', { paths: [process.env.NODE_PATH || ''] });
    pw = await import(pathToFileURL(at).href);
  } catch {
    console.error('playwright not installed');
    process.exit(3);
  }
}
const { chromium } = pw.chromium ? pw : pw.default;
const browser = await chromium.launch().catch(() => chromium.launch({ channel: 'msedge' }));
const out = [];
for (const spec of widthArg.split(',')) {
  const phone = spec.startsWith('m'), width = Number(spec.replace('m', ''));
  const ctx = await browser.newContext({ viewport: { width, height: 820 }, reducedMotion: 'reduce',
    ...(phone ? { deviceScaleFactor: 3, isMobile: true, hasTouch: true } : {}) });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(pathToFileURL(pagePath).href);
  await page.waitForFunction(() => typeof S !== 'undefined' && S.cloud);
  await page.waitForTimeout(400);
  // Worst case for the HUD: the longest calibration name, and chip text widened by ~24px - CI's
  // Liberation Serif draws Georgia narrower than a Windows laptop does, which hid the spill.
  await page.addStyleTag({ content: '.chip { letter-spacing: 0.22em !important; }' });
  await page.evaluate(() => { const s = document.getElementById('selCal'); s.value = 'stress'; S.cal = 'stress'; updateHUD(); });
  const m = await page.evaluate((phone) => {
    const box = (el) => { const r = el.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; };
    const hit = (a, b) => Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l)) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t));
    const panels = { side: '#sidePanel', hud: '.hud', inspector: '#inspPanel', chips: '.chipbar' };
    const P = Object.fromEntries(Object.entries(panels).map(([k, s]) => [k, box(document.querySelector(s))]));
    const found = [];
    const names = Object.keys(P);
    names.forEach((a, i) => names.slice(i + 1).forEach((b) => {
      const area = hit(P[a], P[b]);
      if (area > 4) found.push(`${a} overlaps ${b} (${Math.round(area)} px²)`);
    }));
    // a panel's content spilling out of the panel (it paints over whatever is next to it)
    for (const k of ['side', 'hud', 'inspector']) {
      for (const el of document.querySelector(panels[k]).querySelectorAll('.tile, .chip, .verdict, .runbtn, .explbtn, .srow, .dcell')) {
        const e = box(el);
        if (e.r > P[k].r + 1 || e.l < P[k].l - 1 || e.b > P[k].b + 1) found.push(`${k}: ${el.className} spills out of its panel`);
        // the HUD's chips and tiles must also stay inside its padding: running into it is what
        // read as "overlapping outside its section" on John's laptop
        else if (k === 'hud') {
          const pad = parseFloat(getComputedStyle(document.querySelector(panels.hud)).paddingRight) || 0;
          if (e.r > P.hud.r - pad + 1) found.push(`hud: ${el.className} runs into the band's padding (${Math.round(e.r - (P.hud.r - pad))} px)`);
        }
      }
    }
    // the plot, in page coordinates: nothing may lie on it, and the chips may not cover its tick labels
    const cv = document.getElementById('cvBase').getBoundingClientRect();
    const sx = cv.width / W, sy = cv.height / H;
    const plot = { l: cv.left + PAD.l * sx, r: cv.left + (W - PAD.r) * sx, t: cv.top + PAD.t * sy, b: cv.top + (H - PAD.b) * sy };
    for (const k of ['side', 'hud', 'inspector', 'chips']) if (hit(plot, P[k]) > 4) found.push(`${k} lies on the plot`);
    const ticks = { l: plot.l - 20, r: plot.r + 20, t: cv.top + (H - PAD.b + 5) * sy, b: cv.top + (H - PAD.b + 20) * sy };
    if (hit(ticks, P.chips) > 4) found.push('chips cover the beta tick labels');
    const nameOverlaps = (tag) => {
      const proto = CanvasRenderingContext2D.prototype, real = proto.fillText, realClear = proto.clearRect;
      const names = new Set([...DEMO.assets.flatMap((a) => [a.t, a.f]), 'Portfolio']);
      const guides = /^(\d+(\.\d+)?%|68% of runs end inside|A bad day loses.*|Danger line)$/;
      const lists = new Map();
      proto.clearRect = function (...args) { lists.delete(this.canvas); return realClear.apply(this, args); };
      proto.fillText = function (txt, x, y, ...rest) {
        if (names.has(txt) || guides.test(txt)) {
          const w = this.measureText(txt).width, left = this.textAlign === 'center' ? x - w / 2 : this.textAlign === 'right' ? x - w : x;
          if (!lists.has(this.canvas)) lists.set(this.canvas, []);
          lists.get(this.canvas).push({ txt, cv: this.canvas, l: left, r: left + w, t: y - 9, b: y + 2 });
        }
        return real.call(this, txt, x, y, ...rest);
      };
      try { drawFog(); drawIntel(); } finally { proto.fillText = real; proto.clearRect = realClear; }
      const boxes = [...lists.values()].flat(), bad = [];
      boxes.forEach((a, i) => boxes.slice(i + 1).forEach((c) => {
        if (hit(a, c) > 1) bad.push(`${a.txt}/${c.txt}`);
      }));
      if (bad.length) found.push(`names${tag}: labels drawn over each other: ${bad.slice(0, 6).join(', ')}`);
      const low = new Set(boxes.filter((x) => Number(getComputedStyle(x.cv).zIndex) <= Number(getComputedStyle(document.getElementById('cvAnim')).zIndex)).map((x) => x.cv.id));
      if (low.size) found.push(`names${tag}: labels are painted under the trails (${[...low].join(', ')})`);
    };
    nameOverlaps('');
    const real = DEMO.assets.slice();
    const seed = real[0];
    const base0 = { ...DEMO.base };
    const kinds = ['Archetype', 'Chimera', 'Anchor Names'];
    const mid = S.cloud.mean;
    for (let i = 1; i <= 6; i++) DEMO.assets.push({ ...seed, t: `CL${i}`, f: kinds[i % 3], b: mid[0] + 0.015 * i, v: mid[1] + 0.006 * (i % 3) });
    const isoY = toY(ISO_LEVELS[0] * Math.sqrt(252) / 1.645);
    for (let i = 1; i <= 3; i++) DEMO.assets.push({ ...seed, t: `LN${i}`, f: kinds[i % 3], b: fromX(PAD.l + 30 + 30 * i), v: fromY(isoY - 2) });
    DEMO.base.beta = mid[0] + 0.02; DEMO.base.vol = mid[1] - 0.01;
    nameOverlaps(' (names on the rings and the guide line)');
    Object.assign(DEMO.base, base0);
    DEMO.assets.length = 0;
    DEMO.assets.push(...real);
    drawFog(); drawIntel();
    // every control must take a click where it is painted
    for (const id of ['btnRun', 'btnExplain', 'selCal', 'tgAtmo', 'tgMarks', 'tgLinks']) {
      const el = document.getElementById(id);
      const target = el.type === 'checkbox' ? el.closest('label') : el;
      target.scrollIntoView({ block: 'center' });
      const r = target.getBoundingClientRect();
      const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      if (!top || !(target === top || target.contains(top))) found.push(`#${id} is covered and cannot be clicked`);
    }
    window.scrollTo(0, 0);
    const pw_ = (W - PAD.l - PAD.r) * sx, ph = (H - PAD.t - PAD.b) * sy;
    // 320 is narrower than any phone's frame: there only overflow and covering are checked
    if ((pw_ < 260 || ph < 260) && innerWidth >= 340) found.push(`plot too small to read: ${Math.round(pw_)} x ${Math.round(ph)} px`);
    // a phone shows ~660-750px of the frame at once: the map comes first and its x-axis is on that first screen
    if (phone && innerWidth <= 520) {
      const st = document.getElementById('stage').getBoundingClientRect();
      const first = ['.hud', '#sidePanel', '#inspPanel', '.chipbar'].every((s) => document.querySelector(s).getBoundingClientRect().top >= st.bottom - 1);
      if (!first) found.push('phone: the map is not the first panel');
      if (plot.b + 20 > 700) found.push(`phone: x-axis below an iPhone screen (${Math.round(plot.b)}px of the frame)`);
    }
    if (Math.abs(cv.width - W) > 1 || Math.abs(cv.height - H) > 1) found.push(`canvas drawn at ${W}x${H} but shown at ${Math.round(cv.width)}x${Math.round(cv.height)} (stretched)`);
    // stacked (narrow) layout: the x-axis must be on the frame's first screen, not below the fold of the iframe
    if (getComputedStyle(document.querySelector('.stage')).position !== 'absolute' && plot.b + 20 > innerHeight)
      found.push(`x-axis below the fold (${Math.round(plot.b)}px of ${innerHeight})`);
    // explain mode reads the MAP: a pointer outside it (below the plot, over the stacked panels) shows nothing
    const wasExplain = S.explain;
    S.explain = true;
    document.getElementById('stage').dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: cv.left + cv.width / 2, clientY: cv.bottom + 40 }));
    if (document.getElementById('tip').style.display === 'block') found.push('explain tooltip shows outside the map');
    document.getElementById('tip').style.display = 'none';
    S.explain = wasExplain;
    const rc = document.getElementById('pairReceipt');
    if (!rc) found.push('receipt: there is no #pairReceipt');
    else if (!DEMO.pairs.length) {
      if (!rc.hidden) found.push('receipt: shown with no pairs');
    } else {
      const sideEl = document.querySelector(panels.side);
      const figures = () => {
        const pr = DEMO.pairs[S.selPair], w = pr.wFlyer, cu = pr.real.cushion;
        return [`${Math.round(w * 100)}% of the money`, `${Math.round((1 - w) * 100)}% of the money`,
          `${Math.abs(cu * 100).toFixed(1)} points ${cu >= 0 ? 'smaller' : 'bigger'}`, pr.real.nDays.toLocaleString('en-US'), pr.fl, pr.an];
      };
      const readReceipt = (tag) => {
        if (rc.hidden || rc.getBoundingClientRect().height < 40) { found.push(`receipt${tag}: not shown after the run`); return; }
        const t = rc.innerText;
        for (const f of figures()) if (!t.includes(f)) found.push(`receipt${tag}: "${f}" is not on the card`);
      };
      readReceipt('');
      sideEl.scrollTop = 0;
      const rr = box(rc), sb = box(sideEl);
      if (rr.l < sb.l - 1 || rr.r > sb.r + 1 || rr.b > sb.b + 1) found.push('receipt: spills out of the side panel');
      if (rr.r > innerWidth + 1) found.push('receipt: runs off the frame');
      for (const el of sideEl.children) if (el !== rc && !el.hidden && hit(rr, box(el)) > 4) found.push(`receipt overlaps .${el.className || el.tagName}`);
      for (const k of ['hud', 'inspector', 'chips']) if (hit(rr, P[k]) > 4) found.push(`receipt overlaps ${k}`);
      if (getComputedStyle(sideEl).position === 'absolute' && innerWidth >= 1476 && sideEl.scrollHeight > sideEl.clientHeight + 1)
        found.push(`receipt: the side panel needs scrolling (${sideEl.scrollHeight} of ${sideEl.clientHeight})`);
      const rows = [...document.querySelectorAll('.srow')];
      const sel = document.getElementById('selCal'), cal0 = sel.value;
      for (const mood of [...sel.options].map((o) => o.value)) {
        sel.value = mood; sel.dispatchEvent(new Event('change'));
        for (const i of DEMO.pairs.keys()) {
          document.querySelector(`.srow[data-i="${i}"]`).click();
          readReceipt(` (${mood}, pair ${i + 1} of ${DEMO.pairs.length})`);
          const d = document.getElementById('detail').innerText;
          if (/NaN|undefined|Infinity/.test(d) || !d.includes(DEMO.pairs[i].an)) found.push(`detail (${mood}, pair ${i + 1}): ${d.slice(0, 60)}`);
          if (/NaN|undefined|Infinity/.test(document.querySelector(panels.hud).innerText)) found.push(`hud (${mood}): not a number`);
        }
      }
      sel.value = cal0; sel.dispatchEvent(new Event('change'));
      document.querySelector('.srow[data-i="0"]')?.click();
    }
    // Explain opens the glossary under itself: it must appear on a click alone, in view, inside the
    // side panel, without pushing anything sideways (John, 2026-10-19: "a dead button")
    document.getElementById('btnExplain').click();
    const g = document.getElementById('glossary'), gr = g.getBoundingClientRect(), sr = document.querySelector(panels.side).getBoundingClientRect();
    if (g.hidden || gr.height < 40) found.push('Explain: the glossary did not open');
    else if (!(gr.top < Math.min(innerHeight, sr.bottom) - 40 && gr.bottom > 0)) found.push(`Explain: the glossary opened out of view (top ${Math.round(gr.top)} of ${innerHeight})`);
    if (gr.left < sr.left - 1 || gr.right > sr.right + 1) found.push('Explain: the glossary spills out of the side panel');
    const sidewaysOpen = document.documentElement.scrollWidth - document.documentElement.clientWidth;
    if (sidewaysOpen > 0) found.push(`Explain: the open glossary scrolls the frame sideways by ${sidewaysOpen} px`);
    document.getElementById('btnExplain').click();
    document.querySelector(panels.side).scrollTop = 0;
    window.scrollTo(0, 0);
    const sideways = document.documentElement.scrollWidth - document.documentElement.clientWidth;
    if (sideways > 0) found.push(`scrolls sideways by ${sideways} px`);
    return { plot: [Math.round(pw_), Math.round(ph)], found };
  }, phone);
  out.push({ width: spec, ...m, errors });
  await ctx.close();
}
{
  const ctx = await browser.newContext({ viewport: { width: 1476, height: 820 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(pathToFileURL(pagePath).href);
  await page.waitForFunction(() => typeof S !== 'undefined' && S.cloud);
  const found = [];
  if (!(await page.evaluate(() => !!document.getElementById('pairReceipt')))) found.push('receipt: there is no #pairReceipt');
  else if (await page.evaluate(() => DEMO.pairs.length)) {
    const state = () => page.evaluate(() => ({ hidden: document.getElementById('pairReceipt').hidden, busy: document.getElementById('btnRun').disabled }));
    let s = await state();
    if (!s.busy || !s.hidden) found.push(`receipt: during the boot run hidden=${s.hidden} busy=${s.busy}`);
    await page.waitForFunction(() => !document.getElementById('btnRun').disabled, null, { timeout: 15000 });
    s = await state();
    if (s.hidden) found.push('receipt: not shown when the trails ended');
    await page.click('#btnRun');
    await page.waitForTimeout(300);
    s = await state();
    if (!s.hidden) found.push('receipt: still shown while a new run plays');
    await page.waitForFunction(() => !document.getElementById('btnRun').disabled, null, { timeout: 15000 });
    s = await state();
    if (s.hidden) found.push('receipt: not shown after the second run');
  }
  out.push({ width: '1476 (motion on, receipt life)', found, errors });
  await ctx.close();
}
await browser.close();
console.log(JSON.stringify(out));
