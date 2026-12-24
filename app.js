(() => {
"use strict";
const CFG = window.PUZZEL;
const $ = (id) => document.getElementById(id);

// ---------- vaste gegevens ----------
// De puzzel is W x H groot en ligt midden op een grotere tafel. Punt (0,0) is de linkerbovenhoek van de puzzel.
const W = 2808, H = 1986, KOL = 10, RIJ = 5, N = KOL * RIJ, SPELERS = 14;
const PW = W / KOL, PH = H / RIJ, MARGE = Math.min(PW, PH) * 0.3;
const TAFEL = { x: -946, y: -1010, w: 4700, h: 4006 };
const SLEUTEL = { x: (2110 / 4200) * W, y: (1345 / 2970) * H };
const zoek = new URLSearchParams(location.search);
const kamer = (zoek.get("kamer") || "kerstavond").toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 40) || "kerstavond";
const kol = (i) => i % KOL, rij = (i) => Math.floor(i / KOL);
const thuis = (i) => ({ x: (kol(i) + 0.5) * PW, y: (rij(i) + 0.5) * PH });
const naam = (n) => CFG.namen[n - 1] || "Nummer " + n;
const klem = (v, a, b) => Math.min(b, Math.max(a, v));
const rustig = matchMedia("(prefers-reduced-motion: reduce)");

// Zelfde willekeur op elk apparaat: zelfde vormen en zelfde beginplekken.
function mulberry(a) {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- vorm van de stukjes ----------
const rnd = mulberry(20261224), horRand = [], verRand = [];
for (let i = 0; i < N; i++) { horRand.push(rnd() < 0.5 ? 1 : -1); verRand.push(rnd() < 0.5 ? 1 : -1); }
const KNOB = [[0, 0], [.25, -.02], [.48, .02], [.42, .10], [.34, .20], [.40, .27], [.5, .27], [.60, .27], [.66, .20], [.58, .10], [.52, .02], [.75, -.02], [1, 0]];
function zijde(ax, ay, bx, by, teken, omgekeerd) {
  const m = Math.min(PW, PH), dx = bx - ax, dy = by - ay, l = Math.hypot(dx, dy);
  const p = KNOB.map(([t, n]) => [ax + dx * t + (-dy / l) * n * m * teken, ay + dy * t + (dx / l) * n * m * teken]);
  return omgekeerd ? p.reverse() : p;
}
const vormen = [];
function vorm(i) {
  if (vormen[i]) return vormen[i];
  const c = kol(i), r = rij(i), x = c * PW, y = r * PH, p = new Path2D();
  p.moveTo(x, y);
  const lijn = (recht, ex, ey, maak) => {
    if (recht) return p.lineTo(ex, ey);
    const pts = maak();
    for (let k = 1; k < 13; k += 3) p.bezierCurveTo(...pts[k], ...pts[k + 1], ...pts[k + 2]);
  };
  lijn(r === 0, x + PW, y, () => zijde(x, y, x + PW, y, horRand[i], false));
  lijn(c === KOL - 1, x + PW, y + PH, () => zijde(x + PW, y, x + PW, y + PH, verRand[i], false));
  lijn(r === RIJ - 1, x, y + PH, () => zijde(x, y + PH, x + PW, y + PH, horRand[i + KOL], true));
  lijn(c === 0, x, y, () => zijde(x, y, x, y + PH, verRand[i - 1], true));
  p.closePath();
  return (vormen[i] = p);
}
const foto = new Image();
const poppen = new Image(); // veertien poppetjes naast elkaar, in de volgorde van de nummers
poppen.src = "poppetjes.webp"; poppen.onload = () => vraag();
const popStijl = (n) => `${((n - 1) / (SPELERS - 1)) * 100}% 0`;
function tekenStuk(ctx, i) {
  const x = kol(i) * PW - MARGE, y = rij(i) * PH - MARGE, sx = Math.max(0, x), sy = Math.max(0, y);
  const sw = Math.min(W, x + PW + 2 * MARGE) - sx, sh = Math.min(H, y + PH + 2 * MARGE) - sy, f = foto.naturalWidth / W;
  ctx.save(); ctx.clip(vorm(i)); ctx.drawImage(foto, sx * f, sy * f, sw * f, sh * f, sx, sy, sw, sh); ctx.restore();
  ctx.strokeStyle = "rgba(29,26,34,.6)"; ctx.lineWidth = 3; ctx.stroke(vorm(i));
}
// Losse stukjes worden één keer getekend, met schaduw, en daarna alleen nog verplaatst.
const BS = 0.7, BW = PW + 2 * MARGE, BH = PH + 2 * MARGE, beelden = [];
function beeld(i) {
  if (beelden[i]) return beelden[i];
  const c = document.createElement("canvas"); c.width = Math.ceil(BW * BS); c.height = Math.ceil(BH * BS);
  const ctx = c.getContext("2d"); ctx.scale(BS, BS); ctx.translate(MARGE - kol(i) * PW, MARGE - rij(i) * PH);
  ctx.save(); ctx.shadowColor = "rgba(10,20,16,.55)"; ctx.shadowBlur = 12 * BS; ctx.shadowOffsetY = 8 * BS; ctx.fillStyle = "#1d1a22"; ctx.fill(vorm(i)); ctx.restore();
  tekenStuk(ctx, i);
  return (beelden[i] = c);
}

// ---------- toestand ----------
// Per stukje: x,y = midden op de tafel, v = versie (hoogste wint), vast = ligt goed, n = wie het neerlegde.
let ik = 0, kijkt = false, klein = false, gekozen = -1, geladen = false, ronde = 1, stroomGeweest = false, klaarGemeld = false;
let stukken = [], hoogte = [];            // hoogte = tekenvolgorde van de losse stukjes
const online = new Set(), houders = new Map(); // stukje -> {n, i, t}: wie heeft het nu vast
let mijn = null;                          // {p, id, gx, gy, til, sx, sy, x0, y0} het stukje in mijn hand
const sessie = Math.random().toString(36).slice(2, 10);
const vastAantal = () => stukken.reduce((a, s) => a + (s.vast ? 1 : 0), 0);
const af = () => vastAantal() === N;
const inKader = (s) => s.x > -60 && s.x < W + 60 && s.y > -60 && s.y < H + 60;
// Op een telefoon laat het bord alleen de puzzel zien; stukjes die ernaast liggen, staan in de bak eronder.
const zichtbaar = () => (klein ? { x: -25, y: -25, w: W + 50, h: H + 50 } : TAFEL);

function beginStand(r) {
  const w = mulberry(777 + r * 31), plekken = [], cw = TAFEL.w / 10, ch = 505;
  for (let y = 0; y < 2; y++) for (let x = 0; x < 10; x++) plekken.push([TAFEL.x + (x + .5) * cw, TAFEL.y + (y + .5) * ch], [TAFEL.x + (x + .5) * cw, H + (y + .5) * ch]);
  for (let y = 0; y < 3; y++) for (const x of [TAFEL.x + 236, TAFEL.x + 700, W + 246, W + 710]) plekken.push([x, (y + .5) * (H / 3)]);
  for (let i = plekken.length - 1; i > 0; i--) { const j = Math.floor(w() * (i + 1)); [plekken[i], plekken[j]] = [plekken[j], plekken[i]]; }
  stukken = Array.from({ length: N }, (_, i) => {
    const x = Math.round(plekken[i][0] + (w() - .5) * 50), y = Math.round(plekken[i][1] + (w() - .5) * 44);
    return { x, y, zx: x, zy: y, v: 0, vast: false, n: 0 };
  });
  hoogte = [...stukken.keys()]; houders.clear(); mijn = null;
  ronde = r; stroomGeweest = false; klaarGemeld = false;
}

// ---------- beeld ----------
const bord = $("bord"), ctx = bord.getContext("2d");
const laag = document.createElement("canvas"); laag.width = W; laag.height = H;
const lctx = laag.getContext("2d");
let z = { s: .1, x: 0, y: 0 }, minS = .1, bw = 0, bh = 0, gepland = false, spiek = false, eigenZicht = false;

function maten() {
  const r = bord.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  if (!r.width || !r.height) return;
  const mid = bw ? { x: (bw / 2 - z.x) / z.s, y: (bh / 2 - z.y) / z.s } : null;
  bw = r.width; bh = r.height; bord.width = Math.round(bw * dpr); bord.height = Math.round(bh * dpr);
  const T = zichtbaar(); minS = Math.min(bw / T.w, bh / T.h);
  if (!eigenZicht || !mid) startZicht(); else { z.x = bw / 2 - mid.x * z.s; z.y = bh / 2 - mid.y * z.s; begrens(); }
  vraag();
}
function startZicht() {
  z.s = minS;
  if (af()) z.s = Math.min((bw - 20) / W, (bh - 20) / H);
  z.x = bw / 2 - (W / 2) * z.s; z.y = bh / 2 - (H / 2) * z.s; begrens();
}
function begrens() {
  z.s = klem(z.s, minS, Math.max(1.1, minS));
  const as = (p, b, t0, t) => { const l = t * z.s; return l <= b ? (b - l) / 2 - t0 * z.s : klem(p, b - (t0 + t) * z.s, -t0 * z.s); };
  const T = zichtbaar(); z.x = as(z.x, bw, T.x, T.w); z.y = as(z.y, bh, T.y, T.h);
}
function zoomOp(cx, cy, f) {
  const oud = z.s; z.s = klem(oud * f, minS, Math.max(1.1, minS)); eigenZicht = true;
  z.x = cx - (cx - z.x) * (z.s / oud); z.y = cy - (cy - z.y) * (z.s / oud); begrens(); vraag();
}
function vraag() { if (!gepland) { gepland = true; requestAnimationFrame(teken); } }

function teken(nu) {
  gepland = false;
  if (!bw || !stukken.length) return;
  let nog = false;
  if (mijn) nog = randSchuif() || nog;
  const dpr = bord.width / bw;
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, bord.width, bord.height);
  ctx.setTransform(dpr * z.s, 0, 0, dpr * z.s, dpr * z.x, dpr * z.y);
  ctx.fillStyle = "#e9dcb4"; ctx.fillRect(0, 0, W, H);
  const klaar = af();
  if (geladen) {
    if (spiek && !klaar) { ctx.globalAlpha = .3; ctx.drawImage(foto, 0, 0, W, H); ctx.globalAlpha = 1; }
    ctx.drawImage(klaar ? foto : laag, 0, 0, W, H);
  }
  ctx.strokeStyle = "#1d1a22"; ctx.lineWidth = Math.max(6, 2.5 / z.s); ctx.strokeRect(0, 0, W, H);
  if (geladen) for (const p of hoogte) {
    const s = stukken[p]; if (s.vast) continue;
    if (mijn && mijn.p === p) { s.zx = s.x; s.zy = s.y; }
    else {
      const dx = s.x - s.zx, dy = s.y - s.zy;
      const f = houders.has(p) ? klem(55 / zendPauze(), .03, .2) : .2; // langzamer glijden als er minder posities binnenkomen
      if (Math.abs(dx) + Math.abs(dy) > 1) { s.zx += dx * f; s.zy += dy * f; nog = true; } else { s.zx = s.x; s.zy = s.y; }
    }
    if (klein && !(mijn && mijn.p === p) && !houders.has(p) && !inKader(s)) continue;
    if (mijn && mijn.p === p && mijn.zweef) continue; // die hangt al los onder je vinger
    const h = houders.get(p), opgetild = h || (mijn && mijn.p === p), g = opgetild ? 1.07 : 1;
    ctx.drawImage(beeld(p), s.zx - (BW * g) / 2, s.zy - (BH * g) / 2, BW * g, BH * g);
  }
  // naamkaartjes bovenop alles
  for (const [p, h] of houders) {
    if (Date.now() - h.t > 10000) { houders.delete(p); setTimeout(toonBak); continue; }
    const s = stukken[p]; if (s.vast) { houders.delete(p); continue; }
    const g = (kijkt ? 20 : 13) / z.s; ctx.font = `700 ${g}px "Comic Relief",sans-serif`; ctx.textAlign = "center";
    const b = ctx.measureText(naam(h.n)).width, y = s.zy + BH / 2, pg = g * 2.9;
    if (poppen.naturalWidth) { // poppetje bij het stukje
      const px = s.zx + PW / 2 - pg * .3, py = s.zy - PH / 2 - pg * .7, m = poppen.naturalHeight;
      ctx.fillStyle = "#fff4cf"; ctx.strokeStyle = "#1d1a22"; ctx.lineWidth = g * .16; ctx.beginPath(); ctx.arc(px + pg / 2, py + pg / 2, pg / 2, 0, 7); ctx.fill();
      ctx.save(); ctx.clip(); ctx.drawImage(poppen, (h.n - 1) * m, 0, m, m, px, py, pg, pg); ctx.restore(); ctx.stroke();
    }
    ctx.fillStyle = "#1d1a22"; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(s.zx - b / 2 - g * .5, y, b + g, g * 1.6, g * .4) : ctx.rect(s.zx - b / 2 - g * .5, y, b + g, g * 1.6); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.fillText(naam(h.n), s.zx, y + g * 1.15);
  }
  if (klaar && geladen) {
    const p = rustig.matches ? .5 : (Math.sin(nu / 350) + 1) / 2, r = 62 + p * 26;
    const gl = ctx.createRadialGradient(SLEUTEL.x, SLEUTEL.y, 20, SLEUTEL.x, SLEUTEL.y, r * 2);
    gl.addColorStop(0, "rgba(255,230,90,0)"); gl.addColorStop(.45, "rgba(255,230,90,.55)"); gl.addColorStop(1, "rgba(255,216,59,0)");
    ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(SLEUTEL.x, SLEUTEL.y, r * 2, 0, 7); ctx.fill();
    ctx.strokeStyle = "#ffd83b"; ctx.lineWidth = 9; ctx.beginPath(); ctx.arc(SLEUTEL.x, SLEUTEL.y, r, 0, 7); ctx.stroke();
    if (!rustig.matches) nog = true;
  }
  if (nog) vraag(); else if (houders.size) setTimeout(vraag, 600);
}

// ---------- pakken, slepen, schuiven, knijpen ----------
const vingers = new Map(); let bewoog = false, muis = { x: 0, y: 0 };
const naarTafel = (x, y) => ({ x: (x - z.x) / z.s, y: (y - z.y) / z.s });
const lokaal = (e) => { const r = bord.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };

function raak(x, y) {
  const t = naarTafel(x, y), rx = Math.max(PW * .52, 20 / z.s), ry = Math.max(PH * .52, 20 / z.s);
  let beste = -1, afstand = 1e9;
  for (let k = hoogte.length - 1; k >= 0; k--) {
    const p = hoogte[k], s = stukken[p]; if (s.vast || (klein && !inKader(s))) continue;
    const dx = Math.abs(t.x - s.zx), dy = Math.abs(t.y - s.zy);
    if (dx < PW * .5 && dy < PH * .5) return p;              // bovenste stukje precies onder je vinger
    if (dx < rx && dy < ry && dx + dy < afstand) { beste = p; afstand = dx + dy; } // of het dichtstbijzijnde
  }
  return beste;
}
function volg() {
  if (!mijn) return;
  const t = naarTafel(muis.x, muis.y - mijn.til), s = stukken[mijn.p];
  s.x = klem(t.x + mijn.gx, TAFEL.x, TAFEL.x + TAFEL.w); s.y = klem(t.y + mijn.gy, TAFEL.y, TAFEL.y + TAFEL.h);
  vraag();
  if (performance.now() - laatsteZend > zendPauze()) zendSleep();
}
function randSchuif() {
  const r = 46, f = (v, m) => (v < r ? (r - v) / r : v > m - r ? (m - r - v) / r : 0);
  if (!mijn.los || muis.y < 0 || muis.y > bh || muis.x < 0 || muis.x > bw) return false;
  const vx = klem(f(muis.x, bw), -1, 1) * 9, vy = klem(f(muis.y, bh), -1, 1) * 9;
  if (!vx && !vy) return false;
  const ox = z.x, oy = z.y; z.x += vx; z.y += vy; begrens();
  if (ox === z.x && oy === z.y) return false;
  eigenZicht = true; volg(); return true;
}
bord.addEventListener("pointerdown", (e) => {
  if (e.button || !geladen) return;
  try { bord.setPointerCapture(e.pointerId); } catch {}
  const m = lokaal(e);
  if (vingers.size) { bewoog = true; if (mijn && !mijn.los) laatTerug(); }
  else {
    bewoog = false;
    if (ik && !kijkt && !af() && gekozen < 0) {
      const p = raak(m.x, m.y), h = houders.get(p);
      if (h) meld(naam(h.n) + " heeft dit stukje al vast.");
      else if (p >= 0) {
        const s = stukken[p], t = naarTafel(m.x, m.y);
        muis = m;
        mijn = { p, id: e.pointerId, gx: s.zx - t.x, gy: s.zy - t.y, til: 0, touch: e.pointerType !== "mouse", x0: s.x, y0: s.y, mx: m.x, my: m.y, los: false };
        s.x = s.zx; s.y = s.zy;
        naarBoven(p); vraag();
      }
    }
  }
  vingers.set(e.pointerId, { ...m, x0: m.x, y0: m.y });
});
bord.addEventListener("pointermove", (e) => {
  const v = vingers.get(e.pointerId); if (!v) return;
  const m = lokaal(e);
  if (mijn) {
    if (mijn.id !== e.pointerId) return;
    muis = m;
    if (!mijn.los && Math.hypot(m.x - mijn.mx, m.y - mijn.my) > 5) { mijn.los = true; zendSleep(); if (mijn.touch) mijn.til = 34; }
    if (mijn.los) volg();
    return;
  }
  if (Math.hypot(m.x - v.x0, m.y - v.y0) > 7) bewoog = true;
  if (bewoog) {
    eigenZicht = true;
    if (vingers.size === 1) { z.x += m.x - v.x; z.y += m.y - v.y; }
    else {
      const a = [...vingers].find(([id]) => id !== e.pointerId)[1];
      const voor = Math.hypot(v.x - a.x, v.y - a.y), na = Math.hypot(m.x - a.x, m.y - a.y);
      z.x += (m.x - v.x) / 2; z.y += (m.y - v.y) / 2;
      if (voor > 0) zoomOp((m.x + a.x) / 2, (m.y + a.y) / 2, na / voor);
    }
    begrens(); vraag();
  }
  v.x = m.x; v.y = m.y;
});
function omhoog(e) {
  if (!vingers.delete(e.pointerId)) return;
  if (mijn) { if (mijn.id === e.pointerId) (mijn.los ? laatLos : laatTerug)(); return; }
  if (e.type !== "pointerup" || bewoog) return;
  const m = lokaal(e), t = naarTafel(m.x, m.y);
  if (gekozen >= 0) { // aangetikt in de bak: leg het neer waar je tikt
    const p = gekozen, s = stukken[p]; gekozen = -1;
    if (!s.vast && !houders.has(p)) { mijn = { p, til: 0, x0: s.x, y0: s.y, touch: true, los: true }; s.x = t.x; s.y = t.y; naarBoven(p); laatLos(); } else toonBak();
    return;
  }
  if (!af()) return;
  if (Math.hypot(t.x - SLEUTEL.x, t.y - SLEUTEL.y) < Math.max(110, 32 / z.s)) $("slot").showModal();
}
bord.addEventListener("pointerup", omhoog);
bord.addEventListener("pointercancel", omhoog);
bord.addEventListener("wheel", (e) => { e.preventDefault(); const m = lokaal(e); zoomOp(m.x, m.y, Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0016))); }, { passive: false });
$("plus").onclick = () => zoomOp(bw / 2, bh / 2, 1.6);
$("min").onclick = () => zoomOp(bw / 2, bh / 2, 1 / 1.6);

// ---------- de bak op de telefoon ----------
const volgorde = [...Array(N).keys()]; // bij iedereen anders, zodat niet iedereen naar hetzelfde stukje grijpt
for (let i = N - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [volgorde[i], volgorde[j]] = [volgorde[j], volgorde[i]]; }
// Elk stukje heeft een vaste plek in de bak. Is het weg, dan blijft die plek leeg en verschuift er niets.
function toonBak() {
  if (!klein || !geladen) return;
  const doos = $("stapel");
  if (!doos.children.length) { doos.append(...volgorde.map(bakKnop)); bakMaat(); }
  let aantal = 0;
  if (gekozen >= 0 && (stukken[gekozen].vast || houders.has(gekozen))) gekozen = -1;
  for (const k of doos.children) {
    const p = +k.dataset.p, s = stukken[p], h = houders.get(p), hier = !s.vast && (!inKader(s) || !!(mijn && mijn.p === p && mijn.knop));
    k.classList.toggle("leeg", !hier); k.disabled = !hier; k.dataset.wie = h ? naam(h.n) : "";
    k.classList.toggle("bezet", !!h); k.classList.toggle("gekozen", p === gekozen); aantal += hier;
  }
  $("baktekst").textContent = aantal ? "Sleep een stukje omhoog" : "Alle stukjes liggen op het bord";
}
function bakMaat() { // zo groot mogelijk, maar wel alles tegelijk in beeld
  const doos = $("stapel"), b = doos.clientWidth - 12, h = doos.clientHeight - 6, cw = PW + 1.35 * MARGE, ch = PH + 1.35 * MARGE, rand = .7 * MARGE; // rand: ook de uitsteeksels van de buitenste stukjes passen erin
  if (b < 50 || h < 50) return;
  let g = 0, kol = 1;
  for (let c = 3; c <= N; c++) { const m = Math.min(b / (c * cw + rand), h / (Math.ceil(N / c) * ch + rand)); if (m > g) { g = m; kol = c; } }
  doos.style.setProperty("--kol", kol); doos.style.setProperty("--b", cw * g + "px"); doos.style.setProperty("--h", ch * g + "px"); doos.style.setProperty("--beeld", BW * g + "px");
}
new ResizeObserver(bakMaat).observe($("stapel"));
function bakKnop(p) {
  const k = document.createElement("button"); k.type = "button"; k.className = "stuk"; k.dataset.p = p; k.setAttribute("aria-label", "Puzzelstukje");
  k.append(beeld(p)); k.addEventListener("pointerdown", (e) => uitBak(e, p, k));
  k.addEventListener("click", () => {
    if (k.dataset.sleepte) return;
    if (houders.has(p)) return meld(naam(houders.get(p).n) + " heeft dit stukje al vast.");
    gekozen = gekozen === p ? -1 : p; toonBak(); if (gekozen >= 0) meld("Tik nu op de plek in de puzzel.");
  });
  return k;
}
function uitBak(e, p, knop) {
  if (e.button || mijn || !ik) return;
  const x0 = e.clientX, y0 = e.clientY; let zweef = null;
  const klaar = () => { removeEventListener("pointermove", schuif); removeEventListener("pointerup", los); removeEventListener("pointercancel", los); zweef?.remove(); knop.classList.remove("weg"); setTimeout(() => delete knop.dataset.sleepte, 80); };
  const schuif = (ev) => {
    if (ev.pointerId !== e.pointerId) return;
    if (!zweef) {
      if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < 8) return;
      const h = houders.get(p); if (h || stukken[p].vast) { if (h) meld(naam(h.n) + " heeft dit stukje al vast."); return klaar(); }
      const s = stukken[p]; gekozen = -1;
      mijn = { p, id: null, gx: 0, gy: 0, til: 40, touch: true, x0: s.x, y0: s.y, los: true, zweef: true, knop: true };
      zweef = document.createElement("canvas"); zweef.id = "zweef"; zweef.width = beeld(p).width; zweef.height = beeld(p).height; zweef.getContext("2d").drawImage(beeld(p), 0, 0);
      document.body.append(zweef); knop.dataset.sleepte = 1; knop.classList.add("weg"); naarBoven(p);
    }
    if (!mijn || mijn.p !== p) { klaar(); toonBak(); return; } // iemand anders was sneller
    muis = lokaal(ev); volg();
    const boven = muis.y - mijn.til < bh, g = boven ? z.s * 1.04 : Math.max(z.s, .2), b = BW * g, h = BH * g;
    zweef.style.width = b + "px"; zweef.style.height = h + "px"; zweef.style.transform = `translate(${ev.clientX - b / 2}px,${ev.clientY - mijn.til - h / 2}px)`;
  };
  const los = (ev) => {
    if (ev.pointerId !== e.pointerId) return;
    const bezig = zweef && mijn && mijn.p === p; klaar();
    if (bezig) {
      const s = stukken[p];
      if (muis.y - mijn.til < bh && muis.x < bw) { s.x = klem(s.x, 0, W); s.y = klem(s.y, 0, H); laatLos(); } // boven het bord: hier blijft het liggen
      else laatTerug(); // teruggelegd in de bak
    }
    toonBak();
  };
  addEventListener("pointermove", schuif); addEventListener("pointerup", los); addEventListener("pointercancel", los);
}
const smal = matchMedia("(max-width:700px),(max-height:480px)");
function indeling() {
  const nu = smal.matches && !kijkt;
  if (mijn) laatTerug();
  klein = nu; gekozen = -1; document.body.classList.toggle("klein", nu); $("bak").hidden = !nu;
  if (nu) { spiek = false; $("spiek").setAttribute("aria-pressed", false); } // spieken kan alleen op een groot scherm
  eigenZicht = false; maten(); toonBak();
}
smal.addEventListener("change", indeling);
$("spiek").onclick = () => { spiek = !spiek; $("spiek").setAttribute("aria-pressed", spiek); vraag(); };

function naarBoven(p) { const k = hoogte.indexOf(p); if (k >= 0 && k !== hoogte.length - 1) { hoogte.splice(k, 1); hoogte.push(p); } }
function laatTerug() { // niet echt versleept: terug naar waar het lag
  const { p, x0, y0, sx } = mijn, s = stukken[p]; mijn = null; s.x = x0; s.y = y0;
  if (sx !== undefined) net.stuur("laat", { p, ...pak(s), n: ik }); vraag(); // alleen melden als anderen het zagen bewegen
}
function laatLos() {
  const { p, touch: raakt } = mijn, s = stukken[p], t = thuis(p); mijn = null;
  const ruim = Math.max(PH * .34, Math.min(PH * .6, (raakt ? 26 : 15) / z.s));
  s.v++; s.n = ik; s.x = Math.round(s.x); s.y = Math.round(s.y);
  if (Math.hypot(s.x - t.x, s.y - t.y) < ruim) { s.x = t.x; s.y = t.y; s.v += 1000; s.vast = true; legVast(p); }
  net.stuur("laat", { p, ...pak(s), n: ik }); bewaar(); ververs();
}
function legVast(p) { houders.delete(p); if (geladen) tekenStuk(lctx, p); }
const pak = (s) => ({ x: s.x, y: s.y, v: s.v, vast: s.vast });

// ---------- live berichten ----------
// Supabase Pro staat 500 berichten per seconde toe (gratis: 100), verzonden en ontvangen samen.
// Hoe meer mensen tegelijk slepen, hoe minder vaak we een positie sturen; het beeld glijdt er vloeiend tussendoor.
let laatsteZend = 0, laatsteStand = 0, gewijzigd = false;
// Tussenposities krijgen hooguit 250 per seconde; de rest is ruimte voor oppakken, neerleggen en binnenkomen.
// Terug naar gratis Supabase? Zet dan eerst 60 op 200 en 250 op 20.
const zendPauze = () => Math.max(60, ((houders.size + 1) * net.verbindingen() * 1000) / 250);
function zendSleep() { if (!mijn) return; laatsteZend = performance.now(); const s = stukken[mijn.p]; mijn.sx = s.x; mijn.sy = s.y; net.stuur("sleep", { p: mijn.p, x: Math.round(s.x), y: Math.round(s.y), n: ik, r: ronde }); }
setInterval(() => { // ook de laatste plek doorgeven als je stil blijft hangen
  if (!mijn) return;
  const s = stukken[mijn.p], wacht = performance.now() - laatsteZend;
  if (wacht > 4000 || (wacht > zendPauze() && (s.x !== mijn.sx || s.y !== mijn.sy))) zendSleep();
}, 100);

const getal = (v) => typeof v === "number" && Number.isFinite(v);
const goedStuk = (p) => Number.isInteger(p) && p >= 0 && p < N;
const goedN = (n) => (Number.isInteger(n) && n >= 1 && n <= SPELERS ? n : 0);
function neemOver(p, m) { // hoogste versie wint, zodat iedereen op dezelfde stand uitkomt
  const s = stukken[p];
  if (!getal(m.x) || !getal(m.y) || !getal(m.v) || m.v < s.v) return false;
  if (m.v === s.v && (s.vast || (m.x === s.x && m.y === s.y))) return false;
  if (m.v === s.v && !houders.has(p) && !s.q && !m.vast && s.x * 1e4 + s.y >= m.x * 1e4 + m.y) return false;
  const t = thuis(p), vast = !!m.vast;
  s.q = false; s.v = m.v; s.n = goedN(m.n); s.x = vast ? t.x : klem(m.x, TAFEL.x, TAFEL.x + TAFEL.w); s.y = vast ? t.y : klem(m.y, TAFEL.y, TAFEL.y + TAFEL.h);
  if (vast && !s.vast) { s.vast = true; if (mijn && mijn.p === p) { mijn = null; meld("Iemand was je net voor!"); } legVast(p); }
  return true;
}
function ontvang(soort, m) {
  if (!m || m.i === sessie) return;
  if (soort === "hallo") {
    // De eerste in de lijst antwoordt meteen; de rest alleen als er geen antwoord kwam.
    const eerst = net.leider(m.i), vraagt = performance.now();
    setTimeout(() => { if (laatsteStand < vraagt) zendStand(); }, eerst ? 60 + Math.random() * 60 : 900 + Math.random() * 900);
  } else if (soort === "stand") {
    laatsteStand = performance.now(); leesStand(m);
  } else if (m.r === ronde && goedStuk(m.p) && goedN(m.n)) {
    const s = stukken[m.p];
    if (soort === "sleep") {
      if (s.vast || !getal(m.x) || !getal(m.y)) return;
      if (mijn && mijn.p === m.p) { if (String(m.i) < sessie) { mijn = null; meld(naam(m.n) + " was je net voor!"); } else return; }
      for (const [p, h] of houders) if (h.i === m.i && p !== m.p) houders.delete(p);
      if (!houders.has(m.p)) naarBoven(m.p);
      const nieuw = !houders.has(m.p); houders.set(m.p, { n: m.n, i: m.i, t: Date.now() }); if (nieuw) setTimeout(toonBak);
      s.q = true; // plek onderweg: nog niet definitief
      s.x = klem(m.x, TAFEL.x, TAFEL.x + TAFEL.w); s.y = klem(m.y, TAFEL.y, TAFEL.y + TAFEL.h); vraag();
    } else if (soort === "laat") {
      if (mijn && mijn.p === m.p && !m.vast) return;
      neemOver(m.p, m); houders.delete(m.p); gewijzigd = true; bewaar(); ververs();
    }
  }
}
const maakStand = () => ({ r: ronde, st: stukken.map((s, p) => { const o = mijn && mijn.p === p ? { x: mijn.x0, y: mijn.y0 } : s; return [Math.round(o.x), Math.round(o.y), s.v, s.vast ? 1 : 0, s.n]; }) });
function zendStand() { if (stukken.length) { laatsteStand = performance.now(); gewijzigd = false; net.stuur("stand", maakStand()); } }
// Een nieuwe ronde krijgt een nummer op basis van de tijd, zodat ze altijd wint van een oude stand op een ander apparaat.
const volgendeRonde = () => Math.max(ronde + 1, Math.floor((Date.now() - Date.UTC(2026, 11, 22)) / 1000));
function leesStand(m) {
  if (!Number.isInteger(m.r) || m.r < ronde || m.r > volgendeRonde() + 86400 || !Array.isArray(m.st) || m.st.length !== N) return;
  if (m.r > ronde) nieuweRonde(m.r);
  m.st.forEach((a, p) => { if (Array.isArray(a) && !(mijn && mijn.p === p && !a[3]) && !houders.has(p) | a[3]) neemOver(p, { x: a[0], y: a[1], v: a[2], vast: a[3], n: a[4] }); });
  bewaar(); ververs();
}
// Kleine herstelronde: wie bovenaan staat, stuurt af en toe de hele stand, zodat een gemist bericht vanzelf goedkomt.
setInterval(() => { if (gewijzigd && geladen && !document.hidden && net.leider() && performance.now() - laatsteStand > 9000) zendStand(); }, 3000);

// De stand blijft ook op je eigen apparaat staan, voor als je de pagina ververst.
let bewaarTijd = 0;
function bewaar() { clearTimeout(bewaarTijd); bewaarTijd = setTimeout(() => { try { localStorage.setItem("tafel50-" + kamer, JSON.stringify(maakStand())); } catch {} }, 300); }
function nieuweRonde(r) { beginStand(r); lctx.clearRect(0, 0, W, H); if ($("slot").open) $("slot").close(); eigenZicht = false; maten(); }

function supabaseNet() {
  const db = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseKey, { auth: { persistSession: false }, realtime: { params: { eventsPerSecond: 10 } } });
  const kanaal = db.channel("tafel50-" + kamer, { config: { presence: { key: sessie }, broadcast: { self: false } } });
  let verbonden = false, gemeld = false;
  const aanwezig = () => { if (verbonden && (ik || kijkt)) kanaal.track({ speler: ik }); }; // een kijkscherm telt mee als speler 0
  const ids = () => Object.keys(kanaal.presenceState()).sort();
  const n = {
    start() {
      for (const s of ["sleep", "laat", "stand", "hallo"]) kanaal.on("broadcast", { event: s }, (m) => ontvang(s, m.payload));
      kanaal.on("presence", { event: "sync" }, () => zetOnline(Object.values(kanaal.presenceState()).flat().map((p) => p.speler)))
        .subscribe((st) => {
          verbonden = st === "SUBSCRIBED";
          if (verbonden) {
            aanwezig(); n.stuur("hallo", {}); setTimeout(() => { if (vastAantal()) zendStand(); }, 2500);
            if (gemeld) meld("Weer verbonden."); gemeld = false;
          } else if (!gemeld) { gemeld = true; meld("Geen verbinding. Ik probeer het opnieuw."); }
        });
      return new Promise((r) => setTimeout(r, 900));
    },
    aanwezig,
    verbindingen: () => Math.max(2, ids().length),
    leider: (zonder) => { const l = ids().filter((i) => i !== zonder); return !l.length || l[0] === sessie; },
    stuur(soort, m) { if (verbonden) kanaal.send({ type: "broadcast", event: soort, payload: { r: ronde, ...m, i: sessie } }); },
  };
  return n;
}
function proefNet() { // zonder Supabase: samenspelen tussen tabbladen op één apparaat
  const zender = "BroadcastChannel" in window ? new BroadcastChannel("tafel50-" + kamer) : null, wie = new Map();
  const n = {
    start() {
      zender?.addEventListener("message", ({ data: d }) => { if (d.soort === "hier") { wie.set(d.m.i, { n: d.m.n, t: Date.now() }); sync(); } else ontvang(d.soort, d.m); });
      const sync = () => { for (const [k, v] of wie) if (Date.now() - v.t > 7000) wie.delete(k); zetOnline([...wie.values()].map((v) => v.n)); };
      setInterval(() => { n.aanwezig(); sync(); }, 2500); n.stuur("hallo", {});
      return new Promise((r) => setTimeout(r, 250));
    },
    verbindingen: () => 2,
    aanwezig() { if (ik) n.stuur("hier", { n: ik }); },
    leider: (zonder) => { const l = [...wie.keys(), ...(ik ? [sessie] : [])].filter((i) => i !== zonder).sort(); return !l.length || l[0] === sessie; },
    stuur(soort, m) { zender?.postMessage({ soort, m: { r: ronde, ...m, i: sessie } }); },
  };
  return n;
}
const echt = !!(CFG.supabaseUrl && CFG.supabaseKey);
const net = echt ? supabaseNet() : proefNet();
$("proef").hidden = echt;

// ---------- scherm eromheen ----------
function ververs() {
  $("stand").textContent = `${vastAantal()} van ${N}`; toonSpelers(); toonBak(); vraag();
  document.body.classList.toggle("af", af());
  if (!geladen || !(ik || kijkt)) return;
  if (vastAantal() >= N / 2 && !af() && !stroomGeweest) { stroomGeweest = true; stroomUit(); }
  if (af() && !klaarGemeld) { klaarGemeld = true; feest(); }
}
function toonSpelers() {
  const doos = $("spelers");
  if (!doos.children.length) for (let n = 1; n <= SPELERS; n++) { const d = document.createElement("div"); d.className = "trui"; d.setAttribute("role", "listitem"); d.style.backgroundPosition = popStijl(n); doos.append(d); }
  [...doos.children].forEach((d, k) => {
    const n = k + 1, a = stukken.filter((s) => s.vast && s.n === n).length;
    d.classList.toggle("er", online.has(n)); d.classList.toggle("klaar", !!stukken.length && af()); d.classList.toggle("ik", n === ik);
    const t = `${naam(n)}: ${online.has(n) ? "speelt mee" : "nog niet hier"}, ${a} goed gelegd`; d.title = t; d.setAttribute("aria-label", t);
  });
}
function zetOnline(l) { online.clear(); if (ik) online.add(ik); for (const n of l) if (goedN(n)) online.add(n); toonSpelers(); if ($("start").open) toonKies(); }
let meldTijd;
function meld(t) { const m = $("melding"); m.textContent = t; m.classList.add("aan"); clearTimeout(meldTijd); meldTijd = setTimeout(() => m.classList.remove("aan"), 2600); }
function stroomUit() {
  if (mijn) laatTerug();
  $("donker").hidden = false;
  if (kijkt) { setTimeout(() => $("kaars").click(), 9000); return; }
  $("app").inert = true; $("kaars").focus();
}
$("kaars").onclick = () => { $("donker").hidden = true; $("app").inert = false; if (!af()) meld("Halverwege! Samen gaat het sneller."); };
function feest() {
  $("donker").hidden = true; $("app").inert = false;
  eigenZicht = false; spiek = false; $("spiek").setAttribute("aria-pressed", false); maten();
  meld("De puzzel is af! Tik op de sleutel.");
  if (rustig.matches) return;
  const k = ["#d7262b", "#ffd83b", "#2f9c62", "#3a62b8", "#fff", "#e8781e"];
  for (let i = 0; i < 90; i++) {
    const s = document.createElement("i"); s.className = "snipper";
    s.style.cssText = `left:${Math.random() * 100}vw;background:${k[i % 6]};animation-duration:${2.4 + Math.random() * 2.6}s;animation-delay:${Math.random() * 1.4}s`;
    s.addEventListener("animationend", () => s.remove()); document.body.append(s);
  }
}
$("slottitel").textContent = CFG.slot.titel; $("slottekst").textContent = CFG.slot.tekst;
$("slotdicht").onclick = () => $("slot").close();
function begintOpnieuw() { nieuweRonde(volgendeRonde()); zendStand(); bewaar(); ververs(); }
$("opnieuw").onclick = begintOpnieuw;
$("resetnee").onclick = () => $("reset").close();
$("resetja").onclick = () => { $("reset").close(); begintOpnieuw(); setTimeout(zendStand, 1500); meld("De tafel is leeg. Iedereen begint opnieuw."); };
function vraagReset() { // via ?reset=1; het adres wordt meteen weer gewoon, zodat verversen niet nog eens reset
  if (!zoek.has("reset")) return;
  const u = new URL(location.href); u.searchParams.delete("reset"); history.replaceState(null, "", u);
  $("reset").showModal();
}

let vorige = 0; try { vorige = +localStorage.getItem("puzzel-wie"); } catch {}
function toonKies() {
  $("kies").replaceChildren(...CFG.namen.slice(0, SPELERS).map((_, k) => {
    const n = k + 1, b = document.createElement("button"), c = document.createElement("b"), s = document.createElement("span");
    b.type = "button"; b.className = "wie"; c.className = "pop"; c.style.backgroundPosition = popStijl(n); s.textContent = naam(n);
    const uitleg = n === ik ? "dit ben jij nu" : online.has(n) ? "speelt al mee" : n === vorige ? "vorige keer" : "";
    if (uitleg) { const e = document.createElement("small"); e.textContent = uitleg; s.append(e); }
    b.append(c, s); b.onclick = () => begin(n); return b;
  }));
}
function begin(n) {
  if (ik && ik !== n) online.delete(ik);
  ik = vorige = n; try { localStorage.setItem("puzzel-wie", n); } catch {}
  if ($("start").open) $("start").close();
  $("app").inert = false; online.add(n); net.aanwezig(); maten(); ververs();
  if (!af()) meld(`Je speelt als ${naam(n)}. Klopt dat niet? Tik op de poppetjes.`);
}
function kijk() {
  kijkt = true; document.body.classList.add("kijkt"); if ($("start").open) $("start").close();
  $("app").inert = false; net.aanwezig(); indeling(); ververs();
}
function wissel() { if (!ik || mijn) return; toonKies(); $("start").showModal(); $("start").focus(); }
$("spelers").onclick = wissel;
$("spelers").onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); wissel(); } };
$("kijk").onclick = kijk;
$("start").addEventListener("cancel", (e) => e.preventDefault());

async function start() {
  beginStand(1);
  new ResizeObserver(maten).observe($("tafel"));
  toonSpelers(); toonKies(); $("start").showModal(); $("start").focus(); indeling();
  foto.src = "puzzel.webp";
  try { await foto.decode(); } catch { meld("De tekening laadt niet. Ververs de pagina."); return; }
  try { const b = JSON.parse(localStorage.getItem("tafel50-" + kamer)); if (b) leesStand(b); } catch {}
  await net.start();
  for (const [p, s] of stukken.entries()) if (s.vast) tekenStuk(lctx, p);
  stroomGeweest = vastAantal() >= N / 2; geladen = true;
  if (kijkt || zoek.has("scherm")) { kijk(); return vraagReset(); }
  const w = +zoek.get("wie"); // zonder ?wie= kies je na elke keer verversen opnieuw
  if (goedN(w) && !ik) begin(w); else ververs();
  vraagReset();
}
start();
})();
