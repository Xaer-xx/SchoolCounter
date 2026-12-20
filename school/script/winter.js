const el = id => document.getElementById(id);
const pad = n => String(n).padStart(2, "0");

// Cieľ: utorok 22.12.2026 o 13:15 (lokálny čas)
const TARGET = new Date(2026, 11, 22, 13, 15, 0, 0);
const TEST = new URLSearchParams(location.search).has("test"); // ?test = ukáž oslavu hneď
function getTarget() { return TARGET; }

// "Nástenný" čas v ms (ignoruje posun letného/zimného času)
const wall = d => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(),
                           d.getHours(), d.getMinutes(), d.getSeconds(), d.getMilliseconds());

// Pripočíta n mesiacov; ak mesiac nemá taký deň, použije jeho posledný deň
function addMonths(d, n) {
  const y = d.getFullYear(), m = d.getMonth() + n;
  const lastDay = new Date(y, m + 1, 0).getDate();
  return new Date(y, m, Math.min(d.getDate(), lastDay),
                  d.getHours(), d.getMinutes(), d.getSeconds(), d.getMilliseconds());
}

function tick() {
  const now = new Date();
  const target = getTarget(now);

  if (TEST || now >= target) {
    el("countdown").style.display = "none";
    el("subtitle").style.display = "none";
    el("message").style.display = "block";
    startCelebration();
    return;
  }
  el("countdown").style.display = "";
  el("message").style.display = "none";

  // Celé kalendárne mesiace
  let months = (target.getFullYear() - now.getFullYear()) * 12 +
               (target.getMonth() - now.getMonth());
  while (months > 0 && addMonths(now, months) > target) months--;

  // Zvyšok po mesiacoch
  let rest = wall(target) - wall(addMonths(now, months));

  const SEC = 1000, MIN = 60 * SEC, HOUR = 60 * MIN,
        DAY = 24 * HOUR, WEEK = 7 * DAY;

  const weeks = Math.floor(rest / WEEK);  rest -= weeks * WEEK;
  const days = Math.floor(rest / DAY);    rest -= days * DAY;
  const hours = Math.floor(rest / HOUR);  rest -= hours * HOUR;
  const minutes = Math.floor(rest / MIN); rest -= minutes * MIN;
  // zaokrúhlenie nahor, aby sa pri zobrazení nezastavilo na 0 sekundách o sekundu skôr
  const seconds = Math.ceil(rest / SEC);

  // ošetrenie preklopenia 60 s -> +1 minúta
  let s = seconds, m = minutes, h = hours, d = days, w = weeks;
  if (s === 60) { s = 0; m++; }
  if (m === 60) { m = 0; h++; }
  if (h === 24) { h = 0; d++; }
  if (d === 7)  { d = 0; w++; }

  el("months").textContent = months;
  el("weeks").textContent = w;
  el("days").textContent = d;
  el("hours").textContent = pad(h);
  el("minutes").textContent = pad(m);
  el("seconds").textContent = pad(s);
}

// Aktualizácia presne na začiatku každej sekundy
function loop() {
  tick();
  setTimeout(loop, 1000 - (Date.now() % 1000));
}

// Sneženie
function snowflake() {
  const s = document.createElement("div");
  s.className = "snow";
  s.textContent = "❄";
  s.style.left = Math.random() * 100 + "vw";
  s.style.fontSize = (10 + Math.random() * 18) + "px";
  s.style.opacity = .4 + Math.random() * .6;
  const dur = 6 + Math.random() * 8;
  s.style.animationDuration = dur + "s";
  document.body.appendChild(s);
  setTimeout(() => s.remove(), dur * 1000);
}
setInterval(snowflake, 350);



/* ===================== OSLAVA ===================== */
let celebrating = false, actx = null, master = null, fxRunning = false;
const rnd = (a, b) => a + Math.random() * (b - a);

function startCelebration() {
  if (celebrating) return;
  celebrating = true;
  document.body.classList.add("party");
  el("hint").style.display = "none";
  startVisuals();
  playFireworks();                              // zlyhá, ak prehliadač zablokuje -> zobrazí tlačidlo
  if (actx && actx.state === "running") scheduleAudio();
  else el("soundBtn").style.display = "block";   // zvuk ešte nebol odomknutý klikom
}

// vlastná pieseň: vlož súbor sound/vianoce.mp3 (alebo .ogg) – ak existuje, hrá namiesto syntetizovanej koledy
let hasSong = false;
const SONG_START = 46;   // sekundy: hrá od refrénu (0:46)
const song = new Audio(); song.loop = false; song.volume = 1; song.preload = "auto";
// koniec skladby -> vráť sa na refrén
song.addEventListener("ended", () => { song.currentTime = SONG_START; song.play().catch(() => {}); });
song.addEventListener("canplaythrough", () => { hasSong = true; });
(function pickSong() {
  const srcs = ["./sound/vianoce.mp3", "./sound/vianoce.ogg", "./sound/vianoce.m4a"];
  let i = 0;
  song.addEventListener("error", () => { if (++i < srcs.length) song.src = srcs[i]; });
  song.src = srcs[0];
})();

function playFireworks() {
  if (hasSong) {
    if (song.paused && !(song.currentTime > SONG_START)) song.currentTime = SONG_START;
    song.play().catch(() => { el("soundBtn").style.display = "block"; });
  }
}

function hideBtn() { el("soundBtn").style.display = "none"; }

/* ---------- ZVUK (WebAudio, žiadne súbory) ---------- */
function initAudio() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  actx = new AC();
  const comp = actx.createDynamicsCompressor();
  master = actx.createGain();
  master.gain.value = 0.9;
  master.connect(comp); comp.connect(actx.destination);

  const onRunning = () => {
    if (actx.state !== "running") return;
    el("hint").style.display = "none";
    hideBtn();
    if (celebrating) scheduleAudio();   // oslava už beží -> hneď zvuk
  };
  actx.onstatechange = onRunning;

  // akýkoľvek prvý gest na stránke odomkne zvuk (potom sa oslava ozve sama)
  const unlock = () => {
    if (celebrating) playFireworks();
    actx.resume().then(onRunning);
    if (actx.state === "running") {
      ["pointerdown", "mousedown", "click", "keydown", "touchstart", "touchend"].forEach(e => removeEventListener(e, unlock, true));
    }
  };
  ["pointerdown", "mousedown", "click", "keydown", "touchstart", "touchend"].forEach(e => addEventListener(e, unlock, true));
  el("soundBtn").onclick = unlock;

  actx.resume().then(onRunning).catch(() => {});   // niekde to prejde aj bez kliku
  if (actx.state !== "running" && !TEST) el("hint").style.display = "block";
}

let audioScheduled = false;
function scheduleAudio() {
  if (audioScheduled) return;
  audioScheduled = true;
  playTrack(actx.currentTime + 0.1);
}

function osc(type, f1, f2, t, dur, vol, dest) {
  const o = actx.createOscillator(), g = actx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f1, t);
  if (f2 !== f1) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(dest || master);
  o.start(t); o.stop(t + dur + 0.05);
}

function noise(t, dur, vol, f1, f2, dest) {
  const len = Math.floor(actx.sampleRate * dur);
  const buf = actx.createBuffer(1, len, actx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const src = actx.createBufferSource(); src.buffer = buf;
  const fl = actx.createBiquadFilter(); fl.type = "lowpass";
  fl.frequency.setValueAtTime(f1, t);
  fl.frequency.exponentialRampToValueAtTime(f2, t + dur);
  const g = actx.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(fl); fl.connect(g); g.connect(dest || master);
  src.start(t);
}

const kick  = t => { osc("sine", 160, 40, t, 0.25, 1.0); };
const snare = t => { noise(t, 0.15, 0.5, 6000, 1500); osc("triangle", 220, 120, t, 0.1, 0.4); };
const hat   = t => { noise(t, 0.04, 0.18, 9000, 7000); };
const boom  = t => { noise(t, 1.2, 1.0, 1800, 60); osc("sine", 90, 30, t, 0.8, 0.9); };
const crackle = t => { for (let i = 0; i < 8; i++) noise(t + rnd(0.1, 0.8), 0.03, 0.35, 8000, 3000); };
const whistle = t => osc("sine", 700, 3200, t, 0.7, 0.25);

function airHorn(t, dur) {
  [233, 311, 392, 466].forEach(f => {
    osc("sawtooth", f * 1.03, f, t, dur, 0.16);
    osc("square", f / 2, f / 2, t, dur, 0.1);
  });
}

const N = { C5: 523, D5: 587, E5: 659, G5: 784, A5: 880, C6: 1047, E6: 1319, G6: 1568 };
function fanfare(t) {
  [["C5", 0], ["E5", .13], ["G5", .26], ["C6", .39], ["G5", .6], ["C6", .73], ["E6", .95], ["G6", 1.2]]
    .forEach(([n, o]) => { osc("square", N[n], N[n], t + o, o > 1 ? 0.6 : 0.18, 0.2); osc("sawtooth", N[n] / 2, N[n] / 2, t + o, 0.2, 0.12); });
}

// Jingle Bells (koleda): [nota, dĺžka v dobách]
const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7 };
const hz = n => 261.63 * Math.pow(2, (SEMI[n] + 12) / 12);   // oktáva C5
const CAROL = [
  ["E",1],["E",1],["E",2], ["E",1],["E",1],["E",2], ["E",1],["G",1],["C",1.5],["D",.5], ["E",4],
  ["F",1],["F",1],["F",1.5],["F",.5], ["F",1],["E",1],["E",1],["E",.5],["E",.5], ["E",1],["D",1],["D",1],["E",1], ["D",2],["G",2],
  ["E",1],["E",1],["E",2], ["E",1],["E",1],["E",2], ["E",1],["G",1],["C",1.5],["D",.5], ["E",4],
  ["F",1],["F",1],["F",1.5],["F",.5], ["F",1],["E",1],["E",1],["E",.5],["E",.5], ["G",1],["G",1],["F",1],["D",1], ["C",4]
];

function playCarol(t, beat) {
  let at = t;
  CAROL.forEach(([n, d]) => {
    const f = hz(n), len = d * beat;
    osc("triangle", f, f, at, len * 0.9, 0.9);            // hlavný hlas
    osc("square", f * 2, f * 2, at, Math.min(len, .25), 0.2);
    osc("sawtooth", f / 2, f / 2, at, len * 0.9, 0.25); // zvonček
    at += len;
  });
  return at;
}

function playTrack(t0) {
  const beat = 60 / 128;
  boom(t0);                                   // štart výbuchom, melódia ide hneď
  let end2;
  if (hasSong) {
    end2 = t0 + 32;                           // hrá vlastná pieseň, syntetizované len výbuchy
  } else {
    const end1 = playCarol(t0, beat);         // koleda hneď od nuly a nahlas
    end2 = playCarol(end1, beat);
    for (let t = t0, i = 0; t < end2; t += beat, i++) {
      kick(t); hat(t + beat / 2);
      if (i % 2 === 1) snare(t);
    }
  }

  // záver
  fanfare(end2 + 0.2); boom(end2 + 1.4);
  setTimeout(() => { audioScheduled = false; if (actx.state === "running") scheduleAudio(); }, (end2 - t0 + 3) * 1000);
}

/* ---------- ZVUKY ZVIAZANÉ S OHŇOSTROJOM NA OBRAZE ---------- */
function fxReady() { return actx && actx.state === "running" && audioScheduled; }
function pannerFor(x) {
  const p = actx.createStereoPanner ? actx.createStereoPanner() : actx.createGain();
  if (p.pan) p.pan.value = Math.max(-1, Math.min(1, x * 2 - 1));
  p.connect(master);
  return p;
}
// štart rakety: sykot nahor
function fxLaunch(xr) {
  if (!fxReady()) return;
  const t = actx.currentTime, d = pannerFor(xr);
  noise(t, 0.5, 0.25, 6000, 1500, d);
  osc("sine", 500, 1700, t, 0.5, 0.1, d);
}
// výbuch: tlak + praskanie, vyššie = tichšie a svetlejšie, strany = panning
function fxBurst(xr, yr) {
  if (!fxReady()) return;
  const t = actx.currentTime, d = pannerFor(xr), v = 0.6 + 0.6 * (1 - yr);
  noise(t, 1.1, 1.0 * v, 2200 + 1500 * (1 - yr), 80, d);
  osc("sine", 110, 35, t, 0.7, 0.9 * v, d);
  for (let i = 0; i < 8; i++) noise(t + rnd(0.08, 0.9), 0.03, 0.3 * v, 9000, 3500, d);
}

/* ---------- VIZUÁL: ohňostroj + konfety ---------- */
function startVisuals() {
  if (fxRunning) return;
  fxRunning = true;
  const cv = el("fx"), ctx = cv.getContext("2d");
  const resize = () => { cv.width = innerWidth; cv.height = innerHeight; };
  resize(); addEventListener("resize", resize);
  const parts = [], rockets = [], conf = [];
  const colors = ["#ff3b3b", "#ffd86b", "#3bff8a", "#3bc9ff", "#c03bff", "#ff3bd4", "#ffffff"];

  const burst = (x, y) => {
    const c = colors[Math.floor(Math.random() * colors.length)], n = 90;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, v = rnd(1.5, 7);
      parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, c: Math.random() < .3 ? "#fff" : c });
    }
  };
  setInterval(() => {
    const x = rnd(.1, .9) * cv.width;
    rockets.push({ x, y: cv.height, vy: -rnd(9, 15), ty: rnd(.12, .5) * cv.height });
    fxLaunch(x / cv.width);
  }, 420);
  const confetti = () => {
    for (let i = 0; i < 6; i++) conf.push({ x: rnd(0, cv.width), y: -10, vx: rnd(-1.5, 1.5), vy: rnd(2, 5), r: rnd(0, 6), vr: rnd(-.2, .2),
      w: rnd(6, 12), h: rnd(4, 8), c: colors[Math.floor(Math.random() * colors.length)] });
  };
  setInterval(confetti, 40);

  (function frame() {
    ctx.globalCompositeOperation = "destination-out";
    ctx.fillStyle = "rgba(0,0,0,.2)"; ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.globalCompositeOperation = "lighter";
    for (let i = rockets.length - 1; i >= 0; i--) {
      const r = rockets[i]; r.y += r.vy; r.vy *= 0.985;
      ctx.fillStyle = "#fff"; ctx.fillRect(r.x, r.y, 3, 8);
      if (r.y <= r.ty) { burst(r.x, r.y); fxBurst(r.x / cv.width, r.y / cv.height); rockets.splice(i, 1); }
    }
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]; p.x += p.vx; p.y += p.vy; p.vy += 0.07; p.vx *= .985; p.life -= 0.014;
      if (p.life <= 0) { parts.splice(i, 1); continue; }
      ctx.globalAlpha = p.life; ctx.fillStyle = p.c; ctx.fillRect(p.x, p.y, 3, 3);
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
    for (let i = conf.length - 1; i >= 0; i--) {
      const f = conf[i]; f.x += f.vx + Math.sin(f.y / 30); f.y += f.vy; f.r += f.vr;
      if (f.y > cv.height + 20) { conf.splice(i, 1); continue; }
      ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.r);
      ctx.fillStyle = f.c; ctx.fillRect(-f.w / 2, -f.h / 2, f.w, f.h); ctx.restore();
    }
    requestAnimationFrame(frame);
  })();
}

initAudio();
loop(); // spustiť až po deklarácii všetkých premenných oslavy
