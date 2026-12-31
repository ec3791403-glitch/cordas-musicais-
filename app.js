// Cordas de luz: estica cordas entre as mãos e toca com a ponta dos dedos.
// Partes: 1) notas  2) som  3) cordas  4) gestos  5) toque/mouse  6) desenho  7) câmera

const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- ajustes que valem a pena mexer ---------- */
const AJUSTE = {
  pinca: 0.24,        // abertura polegar-indicador (relativa à palma) que conta como "juntos"
  solta: 0.40,        // abertura que conta como "soltou"
  pegaPonta: 0.075,   // distância para agarrar a ponta de uma corda que já existe
  apaga: 0.075,       // corda menor que isso some ao soltar
  minToque: 0.45,     // velocidade mínima do dedo para tocar (telas por segundo)
  maoSome: 260,       // ms que uma mão pode sumir antes de soltar a corda
  maxCordas: 16,
};

/* ---------- 1) notas ---------- */
const NOMES = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];
const CORES = ['#ff62c8', '#ff7d7d', '#ff9f4a', '#4fe0ff', '#7dffb0', '#c9ff5e', '#ff8ad9', '#ffe45e', '#9a8cff', '#5ea8ff', '#ffb8f2', '#58ffe0'];
const ESCALAS = {
  hirajoshi: ['Hirajoshi', [0, 2, 3, 7, 8]],
  pentaMaior: ['Pentatônica maior', [0, 2, 4, 7, 9]],
  pentaMenor: ['Pentatônica menor', [0, 3, 5, 7, 10]],
  maior: ['Maior', [0, 2, 4, 5, 7, 9, 11]],
  menor: ['Menor', [0, 2, 3, 5, 7, 8, 10]],
};
let tom = 0, escala = 'hirajoshi', notas = [];
function montaNotas() {
  const graus = ESCALAS[escala][1];
  notas = [];
  const base = 48 + (tom > 6 ? tom - 12 : tom);
  for (let m = base; m <= base + 36; m++) if (graus.includes((m - base) % 12)) notas.push(m);
}
const nome = (m) => NOMES[m % 12] + (Math.floor(m / 12) - 1);
const cor = (m) => CORES[m % 12];
// Corda comprida = grave, corda curta = aguda.
function notaDoTamanho(L, atual) {
  const lo = 0.12 * U, hi = Math.min(0.62 * U, 0.86 * Math.max(W, H));
  const k = (1 - clamp((L - lo) / (hi - lo), 0, 1)) * (notas.length - 1);
  // folga para a nota não ficar piscando entre duas vizinhas
  const i = notas.indexOf(atual);
  if (i >= 0 && Math.abs(k - i) < 0.62) return atual;
  return notas[Math.round(k)];
}

/* ---------- 2) som: corda dedilhada (Karplus-Strong) + sala ---------- */
let ac = null, saida, sala, mudo = null, acordando = null;
const amostras = new Map();
function criaSom() {
  ac = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
  const comp = ac.createDynamicsCompressor();
  comp.threshold.value = -12; comp.ratio.value = 8; comp.attack.value = 0.003; comp.release.value = 0.2;
  saida = ac.createGain(); saida.gain.value = 1.5;
  saida.connect(comp); comp.connect(ac.destination);
  const sr = ac.sampleRate, n = Math.floor(sr * 2.4), ir = ac.createBuffer(2, n, sr);
  for (let c = 0; c < 2; c++) {
    const d = ir.getChannelData(c); let lp = 0;
    for (let i = 0; i < n; i++) { const t = i / n; lp += (Math.random() * 2 - 1 - lp) * (0.55 - 0.42 * t); d[i] = lp * Math.pow(1 - t, 3.2); }
  }
  const conv = ac.createConvolver(); conv.buffer = ir;
  sala = ac.createGain(); sala.gain.value = 0.42;
  sala.connect(conv); conv.connect(saida);
  ac.onstatechange = pintaSom;
}
// Pede ao iPhone para tocar mesmo com a chave no silencioso.
function modoMusica() {
  try {
    if (navigator.audioSession) { navigator.audioSession.type = 'auto'; navigator.audioSession.type = 'playback'; return; }
    if (!mudo && /iP(hone|ad|od)/.test(navigator.userAgent)) { // iOS antigo: um áudio mudo em laço faz o mesmo papel
      const b = new Uint8Array(44 + 800).fill(128), v = new DataView(b.buffer), w = (o, s) => [...s].forEach((c, k) => { b[o + k] = c.charCodeAt(0); });
      w(0, 'RIFF'); v.setUint32(4, 836, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); w(36, 'data'); v.setUint32(40, 800, true);
      mudo = new Audio('data:audio/wav;base64,' + btoa(String.fromCharCode(...b))); mudo.loop = true; mudo.setAttribute('playsinline', '');
    }
    mudo?.play().catch(() => {});
  } catch {}
}
function ligaSom() {
  if (!ac || ac.state === 'closed') { modoMusica(); criaSom(); }
  acorda();
}
// O iPhone interrompe o áudio ao abrir a câmera, ao trocar de app e em ligações: aqui ele volta.
function acorda() {
  if (!ac) return Promise.resolve(false);
  if (ac.state === 'running') return Promise.resolve(true);
  if (!acordando) {
    const este = ac;
    acordando = Promise.race([este.resume().catch(() => {}), new Promise((r) => setTimeout(r, 500))]).then(() => { acordando = null; pintaSom(); return este === ac && este.state === 'running'; });
  }
  return acordando;
}
// Recomeça o áudio do zero.
function refazSom() {
  const velho = ac; ac = null; acordando = null;
  if (velho) { velho.onstatechange = null; velho.close().catch(() => {}); }
  modoMusica(); criaSom(); vigia.t = -1; vigia.parado = 0;
  return acorda();
}
const vigia = { em: 0, t: -1, parado: 0 };
function vigiaSom(agora) {
  if (!ac || agora - vigia.em < 1000) return;
  vigia.em = agora;
  if (ac.state === 'running' && ac.currentTime !== vigia.t) { vigia.t = ac.currentTime; vigia.parado = 0; return; }
  vigia.parado++;
  if (vigia.parado % 6 === 4) refazSom(); else if (ac.state !== 'running') acorda();
}
function pintaSom() { const ok = ac?.state === 'running'; $('som').classList.toggle('parado', !ok); $('som').setAttribute('aria-label', ok ? 'Som ligado. Toque para testar' : 'Som parado. Toque para ligar'); }
function amostra(m) {
  if (amostras.has(m)) return amostras.get(m);
  const sr = ac.sampleRate, f = 440 * 2 ** ((m - 69) / 12);
  const dura = clamp(4.2 - (m - 40) * 0.045, 1.6, 4.2), n = Math.floor(sr * dura);
  const buf = ac.createBuffer(1, n, sr), out = buf.getChannelData(0);
  const S = 0.32, total = sr / f - S, N = Math.floor(total - 0.3), fr = total - N, ap = (1 - fr) / (1 + fr);
  const linha = new Float32Array(N + 1), exc = new Float32Array(N + 1);
  let lp = 0, media = 0;
  for (let i = 0; i <= N; i++) { lp += (Math.random() * 2 - 1 - lp) * 0.5; exc[i] = lp; media += lp / (N + 1); }
  const pal = Math.max(1, Math.round(N * 0.21)); // onde a "palheta" bate na corda
  for (let i = 0; i <= N; i++) linha[i] = exc[i] - media - (exc[(i + pal) % (N + 1)] - media) * 0.85;
  const rho = 10 ** (-3 / (f * dura * 0.95));
  let p = 0, xa = 0, x1 = 0, y1 = 0, pico = 0;
  for (let i = 0; i < n; i++) {
    const x = linha[p], filt = rho * ((1 - S) * x + S * xa); xa = x;
    const y = ap * filt + x1 - ap * y1; x1 = filt; y1 = y;
    linha[p] = y; p = p + 1 >= N ? 0 : p + 1;
    const t = i / sr, corpo = Math.sin(2 * Math.PI * f * t) * Math.exp(-t * 2.6) * Math.min(1, t * 400) * 0.16;
    out[i] = x + corpo; const a = Math.abs(out[i]); if (a > pico) pico = a;
  }
  const g = 0.85 / (pico || 1), fim = Math.floor(sr * 0.08);
  for (let i = 0; i < n; i++) out[i] *= g * (i > n - fim ? (n - i) / fim : 1);
  amostras.set(m, buf);
  return buf;
}
function toca(m, forca, pan) {
  if (!ac) return;
  if (ac.state !== 'running') { acorda().then((ok) => { if (ok) soa(m, forca, pan); }); return; }
  soa(m, forca, pan);
}
function soa(m, forca, pan) {
  const s = ac.createBufferSource(); s.buffer = amostra(m);
  const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700 + forca * 7500; lp.Q.value = 0.4;
  const g = ac.createGain(); g.gain.value = 0.12 + 0.6 * forca;
  s.connect(lp); lp.connect(g);
  let fim = g;
  if (ac.createStereoPanner) { fim = ac.createStereoPanner(); fim.pan.value = clamp(pan, -0.8, 0.8); g.connect(fim); }
  fim.connect(saida); fim.connect(sala);
  s.start();
}

/* ---------- 3) cordas (pontas guardadas em fração da tela) ---------- */
let W = 1, H = 1, U = 1, dpr = 1;
let cordas = [], faiscas = [], toques = 0, serie = 0;
const px = (p) => ({ x: p.x * W, y: p.y * H });
const fr = (p) => ({ x: p.x / W, y: p.y / H });
const tam = (c) => dist(px(c.a), px(c.b));
const numero = (c) => cordas.indexOf(c) + 1;

function novaCorda(a, b) {
  if (cordas.length >= AJUSTE.maxCordas) { const velha = cordas.find((x) => !x.presa); if (!velha) return null; cordas = cordas.filter((x) => x !== velha); }
  const c = { id: ++serie, a: fr(a), b: fr(b), nota: 60, amp: 0, onde: 0.5, lado: 1, t0: -1e9, presa: 0, ultimo: 0 };
  c.nota = notaDoTamanho(tam(c));
  cordas.push(c);
  return c;
}
function dedilha(c, onde, forca, lado, em, vel) {
  const t = performance.now();
  if (t - c.ultimo < 85) return false;
  c.ultimo = t; c.t0 = t; c.amp = forca; c.onde = clamp(onde, 0.08, 0.92); c.lado = lado;
  toca(c.nota, forca, ((c.a.x + c.b.x) / 2 - 0.5) * 1.4);
  if (em && !calmo) for (let i = 0, n = 6 + forca * 14; i < n; i++) {
    const v = vel || { x: 0, y: lado * 200 };
    faiscas.push({ x: em.x, y: em.y, vx: v.x * (0.05 + Math.random() * 0.16) + (Math.random() - 0.5) * 160, vy: v.y * (0.05 + Math.random() * 0.16) + (Math.random() - 0.7) * 160, v: 1, c: cor(c.nota) });
  }
  return true;
}
function movePonta(c, ponta, p) {
  c[ponta] = fr(p);
  const n = notaDoTamanho(tam(c), c.nota);
  if (n !== c.nota) { c.nota = n; dedilha(c, 0.5, 0.22, 1); }
}
function soltaPonta(c) {
  c.presa = Math.max(0, c.presa - 1);
  if (c.presa) return;
  const L = tam(c);
  if (L < AJUSTE.apaga * U) { const n = numero(c); cordas = cordas.filter((x) => x !== c); log(`juntou as pontas`, `apagou ${n}`); }
  else log(`soltou, ${Math.round(L)} px`, `corda ${numero(c)} é ${nome(c.nota)}`, cor(c.nota));
  botoes();
}
function pontaPerto(p, raio) {
  let m = null, md = raio;
  for (const c of cordas) for (const e of ['a', 'b']) {
    if (c['pega' + e]) continue;
    const d = dist(px(c[e]), p); if (d < md) { md = d; m = { c, e }; }
  }
  return m;
}
const agarra = (c, e) => { c['pega' + e] = true; c.presa++; return { c, e }; };
const larga = (g) => { if (!g) return; g.c['pega' + g.e] = false; soltaPonta(g.c); };

// O caminho p→q cruzou a corda? Devolve onde (0 a 1) e para que lado.
function cruza(p, q, c) {
  const a = px(c.a), b = px(c.b), rx = q.x - p.x, ry = q.y - p.y, sx = b.x - a.x, sy = b.y - a.y;
  const d = rx * sy - ry * sx; if (Math.abs(d) < 1e-6) return null;
  const t = ((a.x - p.x) * sy - (a.y - p.y) * sx) / d, u = ((a.x - p.x) * ry - (a.y - p.y) * rx) / d;
  if (t < 0 || t > 1 || u < 0.02 || u > 0.98) return null;
  return { u, lado: d > 0 ? -1 : 1, em: { x: p.x + rx * t, y: p.y + ry * t } };
}
function passaDedo(p, q, dt, minimo) {
  if (dt <= 0) return;
  const v = { x: (q.x - p.x) / dt, y: (q.y - p.y) / dt }, vel = Math.hypot(v.x, v.y);
  if (vel < minimo * U) return;
  for (const c of cordas) {
    if (c.presa > 1) continue;
    const k = cruza(p, q, c); if (!k) continue;
    if (dedilha(c, k.u, clamp(vel / U / 5, 0.18, 1), k.lado, k.em, v)) {
      toques++; log(`toque ${Math.round(vel)} px/s`, `nota ${nome(c.nota)}`, cor(c.nota));
    }
  }
}

/* ---------- 4) gestos das mãos ---------- */
// Filtro "one euro": firme com a mão parada, rápido quando ela corre.
class Filtro {
  constructor() { this.x = null; this.dx = 0; }
  passa(x, dt) {
    if (this.x === null) { this.x = x; return x; }
    const al = (fc) => { const r = 2 * Math.PI * fc * dt; return r / (r + 1); };
    this.dx += ((x - this.x) / dt - this.dx) * al(1.2);
    this.x += (x - this.x) * al(2.2 + 9 * Math.abs(this.dx));
    return this.x;
  }
}
const maos = [null, null];
const novaMao = () => ({ f: Array.from({ length: 21 }, () => [new Filtro(), new Filtro()]), pts: null, ant: null, visto: 0, pinca: false, abertura: 1, pega: null, soltouEm: 0 });
const meio = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
let lerIndicador = 0;

function processaMaos(lista, agora) {
  // casa cada mão vista com a mão mais próxima do quadro anterior
  const livres = [0, 1], dadas = lista.slice(0, 2), par = [];
  const custo = (i, m) => maos[i]?.cru ? dist(maos[i].cru, m[9]) : 5;
  if (dadas.length === 2) par.push(...(custo(0, dadas[0]) + custo(1, dadas[1]) <= custo(0, dadas[1]) + custo(1, dadas[0]) ? [[0, dadas[0]], [1, dadas[1]]] : [[0, dadas[1]], [1, dadas[0]]]));
  else if (dadas.length) par.push([custo(0, dadas[0]) <= custo(1, dadas[0]) ? 0 : 1, dadas[0]]);
  for (const [i, m] of par) {
    livres.splice(livres.indexOf(i), 1);
    const h = maos[i] || (maos[i] = novaMao());
    const dt = h.visto ? clamp((agora - h.visto) / 1000, 0.008, 0.2) : 0.033;
    h.dt = dt; h.visto = agora; h.cru = { x: m[9].x, y: m[9].y };
    h.ant = h.pts;
    h.pts = m.map((p, k) => paraTela(h.f[k][0].passa(p.x, dt), h.f[k][1].passa(p.y, dt)));
    const P = h.pts, palma = (dist(P[0], P[9]) + dist(P[5], P[17]) * 1.4) / 2;
    h.abertura = dist(P[4], P[8]) / (palma || 1);
    h.ponto = meio(P[4], P[8]); h.ponto.x = clamp(h.ponto.x, 10, W - 10); h.ponto.y = clamp(h.ponto.y, 10, H - 10);
    if (!h.pinca && h.abertura < AJUSTE.pinca) {
      h.pinca = true; log(`dedos juntos, ${h.abertura.toFixed(2)}`, 'pinça', '#7fd4ff');
      const perto = pontaPerto(h.ponto, AJUSTE.pegaPonta * U);
      if (perto) h.pega = agarra(perto.c, perto.e);
    } else if (h.pinca && h.abertura > AJUSTE.solta) soltaMao(h, agora);
  }
  for (const i of livres) if (maos[i] && agora - maos[i].visto > AJUSTE.maoSome) { soltaMao(maos[i], agora); maos[i] = null; }

  const [m0, m1] = maos;
  if (m0?.pinca && m1?.pinca && !m0.pega && !m1.pega) {
    const c = novaCorda(m0.ponto, m1.ponto);
    if (c) { m0.pega = agarra(c, 'a'); m1.pega = agarra(c, 'b'); dedilha(c, 0.5, 0.25, 1); botoes(); }
  }
  for (const h of maos) {
    if (!h || h.visto !== agora) continue;
    if (h.pega) movePonta(h.pega.c, h.pega.e, h.ponto);
    else if (!h.pinca && h.ant && agora - h.soltouEm > 180) {
      for (const k of [8, 12, 16, 20]) {
        if (dist(h.pts[k], h.pts[0]) < dist(h.pts[k - 2], h.pts[0])) continue; // dedo dobrado não toca
        passaDedo(h.ant[k], h.pts[k], h.dt, AJUSTE.minToque);
      }
    }
  }
  if (agora - lerIndicador > 700) {
    const h = maos.find((x) => x && x.visto === agora);
    if (h) { lerIndicador = agora; log(`indicador ${(h.pts[8].x / W).toFixed(2)}, ${(h.pts[8].y / H).toFixed(2)}`, `abre ${h.abertura.toFixed(2)}`, '#9a9aa6'); }
  }
}
function soltaMao(h, agora) { h.pinca = false; h.soltouEm = agora; const g = h.pega; h.pega = null; larga(g); }

/* ---------- 5) toque na tela e mouse ---------- */
const dedos = new Map();
const palco = $('palco');
const pos = (e) => ({ x: e.clientX, y: e.clientY });
let rato = null;
palco.addEventListener('pointerdown', (e) => {
  ligaSom(); tocouTela = true;
  const p = pos(e), t = performance.now(), d = { p, t, pega: null };
  try { palco.setPointerCapture(e.pointerId); } catch {}
  const perto = pontaPerto(p, e.pointerType === 'mouse' ? 18 : 30);
  if (perto && !naEntrada) d.pega = agarra(perto.c, perto.e);
  else {
    const outro = [...dedos.values()].find((o) => !o.pega);
    if (outro && !naEntrada) {
      const c = novaCorda(outro.p, p);
      if (c) { outro.pega = agarra(c, 'a'); d.pega = agarra(c, 'b'); botoes(); }
    } else if (e.pointerType === 'mouse' && !naEntrada) d.riscar = p;
    else for (const c of cordas) { // encostar em cima da corda também toca
      const a = px(c.a), b = px(c.b), L = tam(c) || 1, u = ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / (L * L);
      const h = Math.abs((p.x - a.x) * (b.y - a.y) - (p.y - a.y) * (b.x - a.x)) / L;
      if (u > 0 && u < 1 && h < 14 && dedilha(c, u, 0.55, 1, p)) { toques++; log('toque na tela', `nota ${nome(c.nota)}`, cor(c.nota)); }
    }
  }
  dedos.set(e.pointerId, d);
});
palco.addEventListener('pointermove', (e) => {
  const t = performance.now(), q = pos(e), d = dedos.get(e.pointerId);
  if (!d) {
    if (e.pointerType === 'mouse') { if (rato && t - rato.t < 120) passaDedo(rato.p, q, (t - rato.t) / 1000 || 0.008, 0.15); rato = { p: q, t }; }
    return;
  }
  if (d.riscar && !d.pega && dist(d.riscar, q) > 12) {
    const c = novaCorda(d.riscar, q);
    if (c) { d.pega = agarra(c, 'b'); botoes(); } d.riscar = null;
  }
  if (d.pega) movePonta(d.pega.c, d.pega.e, q);
  else passaDedo(d.p, q, Math.max(0.008, (t - d.t) / 1000), 0.1);
  d.p = q; d.t = t;
});
for (const n of ['pointerup', 'pointercancel']) palco.addEventListener(n, (e) => { const d = dedos.get(e.pointerId); dedos.delete(e.pointerId); rato = null; if (d) larga(d.pega); });

/* ---------- 6) desenho ---------- */
const g = palco.getContext('2d', { alpha: false });
const LIGA = [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12], [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [17, 18], [18, 19], [19, 20], [0, 17]];
function mede() {
  W = innerWidth; H = innerHeight; U = Math.sqrt(W * H); dpr = Math.min(devicePixelRatio || 1, 2);
  palco.width = Math.round(W * dpr); palco.height = Math.round(H * dpr);
  if (naEntrada) cordasDaEntrada();
}
const video = $('cam');
let quadro = { s: 1, x: 0, y: 0 };
const paraTela = (x, y) => ({ x: (1 - x) * video.videoWidth * quadro.s + quadro.x, y: y * video.videoHeight * quadro.s + quadro.y });
function encaixe() {
  const vw = video.videoWidth || 1, vh = video.videoHeight || 1, s = Math.max(W / vw, H / vh);
  quadro = { s, x: (W - vw * s) / 2, y: (H - vh * s) / 2 };
}
function curva(c, t, fase, escalaAmp) {
  const a = px(c.a), b = px(c.b), L = tam(c) || 1, nx = -(b.y - a.y) / L, ny = (b.x - a.x) / L;
  const idade = (t - c.t0) / 1000, A = c.amp * c.lado * Math.min(0.055 * L, 26) * Math.exp(-idade * 2.3) * escalaAmp;
  g.beginPath(); g.moveTo(a.x, a.y);
  if (Math.abs(A) > 0.25) {
    const w = 2 * Math.PI * (5.5 + (c.nota - 48) * 0.09), pesos = [];
    for (let n = 1; n <= 5; n++) pesos.push(Math.sin(n * Math.PI * c.onde) / n ** 1.3 * Math.cos(w * n * idade + fase * n) * Math.exp(-idade * (n - 1) * 1.1));
    const passos = 36;
    for (let i = 1; i < passos; i++) {
      const u = i / passos; let y = 0;
      for (let n = 0; n < 5; n++) y += pesos[n] * Math.sin((n + 1) * Math.PI * u);
      g.lineTo(a.x + (b.x - a.x) * u + nx * y * A, a.y + (b.y - a.y) * u + ny * y * A);
    }
  }
  g.lineTo(b.x, b.y);
}
function desenhaCorda(c, t) {
  const a = px(c.a), b = px(c.b), L = tam(c) || 1, k = cor(c.nota), idade = (t - c.t0) / 1000;
  const viva = c.amp * Math.exp(-idade * 2.3), nx = -(b.y - a.y) / L, ny = (b.x - a.x) / L;
  g.lineCap = 'butt'; g.strokeStyle = k;
  curva(c, t, 0, 1);
  const larg = 1 + 0.5 * viva;
  for (const [w, al] of [[30, 0.035], [23, 0.05], [17, 0.07], [12, 0.11], [8, 0.2], [5, 0.8]]) { g.lineWidth = w * larg; g.globalAlpha = Math.min(1, al * (1 + viva)); g.stroke(); }
  g.strokeStyle = '#fff'; g.globalAlpha = 0.96; g.lineWidth = 1.7; g.stroke();
  if (viva > 0.03) { g.strokeStyle = '#fff'; g.lineWidth = 0.8; g.globalAlpha = Math.min(0.55, viva * 1.4); for (const [f, e] of [[0.9, 1.5], [2.1, 1.9], [3.6, 1.2]]) { curva(c, t, f, e); g.stroke(); } }
  g.globalAlpha = 1; g.lineCap = 'round'; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath();
  for (const p of [a, b]) { g.moveTo(p.x - nx * 6, p.y - ny * 6); g.lineTo(p.x + nx * 6, p.y + ny * 6); }
  g.stroke();
}
function rotulo(c, t) {
  const idade = (t - c.t0) / 1000, v = c.presa ? 1 : clamp(1.3 - idade, 0, 1); if (!v) return;
  const u = c.presa ? 0.5 : c.onde, a = px(c.a), b = px(c.b), x = a.x + (b.x - a.x) * u, y = a.y + (b.y - a.y) * u - 20;
  g.globalAlpha = v; g.font = '700 19px "Familjen Grotesk",system-ui,sans-serif'; g.textAlign = 'center';
  g.lineWidth = 4; g.strokeStyle = '#0a0d33'; g.lineJoin = 'round'; g.strokeText(nome(c.nota), x, y); g.fillStyle = '#fff'; g.fillText(nome(c.nota), x, y); g.globalAlpha = 1;
}
let antes = 0, painelAberto = true, proximaIdeia = 1200, tocouTela = false;
function desenha(t) {
  const dt = Math.min(0.05, (t - antes) / 1000); antes = t;
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  if (camera && video.videoWidth) {
    encaixe();
    g.save(); g.translate(W, 0); g.scale(-1, 1);
    g.drawImage(video, quadro.x, quadro.y, video.videoWidth * quadro.s, video.videoHeight * quadro.s); g.restore();
    g.fillStyle = 'rgba(8,10,40,.22)'; g.fillRect(0, 0, W, H);
  } else { g.fillStyle = '#17227d'; g.fillRect(0, 0, W, H); }

  if (camera && painelAberto) for (const h of maos) {
    if (!h?.pts) continue;
    g.strokeStyle = '#ff2a1f'; g.lineWidth = 2; g.beginPath();
    for (const [a, b] of LIGA) { g.moveTo(h.pts[a].x, h.pts[a].y); g.lineTo(h.pts[b].x, h.pts[b].y); } g.stroke();
    g.fillStyle = '#3dff3a'; for (const p of h.pts) { g.beginPath(); g.arc(p.x, p.y, 3.6, 0, 7); g.fill(); }
  }
  for (const h of maos) if (h?.pinca && h.ponto) { g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(h.ponto.x, h.ponto.y, 13, 0, 7); g.stroke(); }

  for (const c of cordas) desenhaCorda(c, t);
  g.globalCompositeOperation = 'lighter';
  faiscas = faiscas.filter((f) => (f.v -= dt * 1.5) > 0).slice(-260);
  g.lineWidth = 1.6;
  for (const f of faiscas) { f.vy += 620 * dt; f.vx *= 0.985; f.x += f.vx * dt; f.y += f.vy * dt; g.globalAlpha = f.v; g.strokeStyle = f.v > 0.6 ? '#fff' : f.c; g.beginPath(); g.moveTo(f.x, f.y); g.lineTo(f.x - f.vx * 0.018, f.y - f.vy * 0.018); g.stroke(); }
  g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  if (!naEntrada) for (const c of cordas) rotulo(c, t);

  // na entrada, uma corda treme de vez em quando para mostrar que dá para mexer
  if (naEntrada && !tocouTela && !calmo && t > proximaIdeia && cordas.length) {
    proximaIdeia = t + 1700; const c = cordas[Math.floor(Math.random() * cordas.length)];
    c.t0 = t; c.amp = 0.6; c.onde = 0.3 + Math.random() * 0.4;
  }
}

/* ---------- painel, dicas e botões ---------- */
const linhas = [];
function log(oque, efeito, corDaLinha) {
  if (naEntrada) return;
  linhas.push([oque, efeito, corDaLinha]); if (linhas.length > 7) linhas.shift();
  $('linhas').replaceChildren(...linhas.map(([o, e, k], i) => {
    const li = document.createElement('li'), s = document.createElement('span'), b = document.createElement('b');
    s.textContent = '> ' + o; if (k) s.style.color = k; b.textContent = e; li.style.opacity = 0.45 + 0.55 * (i + 1) / linhas.length; li.append(s, b); return li;
  }));
}
let contaAntes = '';
function contagem() {
  const m = maos.filter((h) => h?.pts).length, s = camera ? `mãos ${m}|pontos ${m * 21}|cordas ${cordas.length}` : `cordas ${cordas.length}|toques ${toques}`;
  if (s === contaAntes) return; contaAntes = s;
  $('conta').replaceChildren(...s.split('|').map((x) => { const e = document.createElement('span'); e.textContent = x; return e; }));
}
function botoes() { $('desfazer').disabled = $('limpar').disabled = !cordas.length; }
let dicaAntes = null;
function dica() {
  let d = '';
  if (performance.now() < recadoAte) { if (dicaAntes !== recado) { dicaAntes = recado; $('dica').hidden = false; $('dica').textContent = recado; } return; }
  const m = maos.filter((h) => h?.pts).length, presas = cordas.some((c) => c.presa);
  if (camera) {
    if (!cordas.length) d = m === 0 ? 'Mostre as duas mãos para a câmera' : m === 1 ? 'Falta a outra mão' : 'Junte polegar e indicador nas duas mãos e afaste';
    else if (presas && toques < 1) d = 'Abra os dedos de uma mão para prender a corda';
    else if (toques < 3) d = 'Passe o dedo rápido pela corda';
    else if (cordas.length > 3 && toques < 25) d = 'Para apagar uma corda, junte as duas pontas';
  } else if (!cordas.length) d = matchMedia('(pointer: fine)').matches ? 'Clique e arraste para esticar uma corda' : 'Encoste dois dedos e afaste para esticar uma corda';
  else if (toques < 3) d = matchMedia('(pointer: fine)').matches ? 'Passe o mouse pelas cordas' : 'Passe um dedo pelas cordas';
  if (d === dicaAntes) return; dicaAntes = d; $('dica').hidden = !d; $('dica').textContent = d;
}
function limpaTudo() { for (const h of maos) if (h) h.pega = null; for (const d of dedos.values()) d.pega = null; cordas = []; botoes(); }
$('limpar').onclick = () => { limpaTudo(); log('limpar', 'sem cordas'); };
let recado = '', recadoAte = 0;
$('som').onclick = () => {
  refazSom().then(() => { [0, 2, 4].forEach((k, i) => setTimeout(() => ac && toca(notas[Math.min(notas.length - 1, 5 + k)], 0.7, 0), i * 170)); });
  recado = 'Ouviu três notas? Se não, aumente o volume'; recadoAte = performance.now() + 4500;
};
$('desfazer').onclick = () => { const c = cordas[cordas.length - 1]; if (!c) return; for (const h of [...maos, ...dedos.values()]) if (h?.pega?.c === c) h.pega = null; cordas.pop(); botoes(); };
$('abre').onclick = () => { painelAberto = !painelAberto; $('corpo').hidden = !painelAberto; $('abre').setAttribute('aria-expanded', painelAberto); };
$('tom').append(...NOMES.map((n, i) => new Option(n, i)));
$('escala').append(...Object.entries(ESCALAS).map(([k, v]) => new Option(v[0], k)));
const guarda = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
try {
  const t = +localStorage.getItem('cordas.tom'), e = localStorage.getItem('cordas.escala');
  if (t > 0 && t < 12) tom = t; if (ESCALAS[e]) escala = e;
} catch {}
$('tom').value = tom; $('escala').value = escala;
function mudaEscala() { tom = +$('tom').value; escala = $('escala').value; guarda('cordas.tom', tom); guarda('cordas.escala', escala); montaNotas(); for (const c of cordas) c.nota = notaDoTamanho(tam(c)); }
$('tom').onchange = $('escala').onchange = mudaEscala;

/* ---------- entrada ---------- */
let naEntrada = true;
function cordasDaEntrada() {
  cordas = [];
  const y0 = H * (H > W ? 0.42 : 0.3), alt = H * (H > W ? 0.24 : 0.46), x0 = H > W ? 0.06 : 0.42, x1 = H > W ? 0.94 : 0.95;
  [[0, 0.98, 0.10, 0], [0.05, 0.88, 0.34, 0.2], [0.02, 0.74, 0.62, 0.42], [0.16, 0.72, 0.86, 0.68], [0.5, 0.98, 1, 0.62]].forEach(([a, b, ya, yb], i) => {
    const X = (u) => (x0 + (x1 - x0) * u) * W, c = novaCorda({ x: X(a), y: y0 + alt * ya }, { x: X(b), y: y0 + alt * yb });
    c.nota = notas[[4, 6, 8, 10, 12][i] % notas.length];
  });
}
function abrePalco() { naEntrada = false; toques = 0; dicaAntes = null; $('entrada').hidden = true; $('hud').hidden = false;  $('nomepainel').textContent = camera ? 'rastreamento ao vivo' : 'cordas ao vivo'; if (!camera) $('fps').textContent = ''; botoes(); }
function diz(txt) { $('aviso').hidden = !txt; $('aviso').textContent = txt || ''; }
$('semcam').onclick = () => { ligaSom(); limpaTudo(); abrePalco(); };

/* ---------- 7) câmera e rastreador ---------- */
let trava = null, camera = null, rastreador = null, ultimoTempo = -1, relogio = 0;
async function baixa(url, total, avanca) {
  const r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`);
  if (!r.body?.getReader) { const b = new Uint8Array(await r.arrayBuffer()); avanca(total); return b; }
  const leitor = r.body.getReader(), partes = []; let n = 0;
  for (;;) { const { done, value } = await leitor.read(); if (done) break; partes.push(value); n += value.length; avanca(Math.min(n, total)); }
  const tudo = new Uint8Array(n); let o = 0; for (const p of partes) { tudo.set(p, o); o += p.length; } return tudo;
}
async function carregaRastreador() {
  if (rastreador) return;
  const V = new URL('vendor/', import.meta.url).href, tm = 10423632, tw = 13793926, feito = { m: 0, w: 0 };
  const pinta = () => { $('barra').firstElementChild.style.width = 100 * (feito.m + feito.w) / (tm + tw) + '%'; };
  $('barra').hidden = false; diz('Baixando o rastreador de mãos (24 MB, só na primeira vez)');
  const [lib, texto, wasm] = await Promise.all([
    import('./vendor/vision.js'),
    baixa(V + 'modelo-maos.txt', tm, (n) => { feito.m = n; pinta(); }),
    baixa(V + 'vision_wasm_internal.wasm', tw, (n) => { feito.w = n; pinta(); }),
  ]);
  diz('Preparando. A primeira vez demora mais.');
  // o modelo vai em base64 porque nem toda hospedagem serve arquivos .task
  const cru = atob(new TextDecoder().decode(texto)), modelo = new Uint8Array(cru.length);
  for (let i = 0; i < cru.length; i++) modelo[i] = cru.charCodeAt(i);
  let bin = URL.createObjectURL(new Blob([wasm], { type: 'application/wasm' }));
  try { await (await fetch(bin)).arrayBuffer(); } catch { bin = V + 'vision_wasm_internal.wasm'; }
  const cria = (delegate) => lib.HandLandmarker.createFromOptions(
    { wasmLoaderPath: V + 'vision_wasm_internal.js', wasmBinaryPath: bin },
    { baseOptions: { modelAssetBuffer: modelo.slice(), delegate }, runningMode: 'VIDEO', numHands: 2, minHandDetectionConfidence: 0.5, minHandPresenceConfidence: 0.5, minTrackingConfidence: 0.5 });
  if (location.hash === '#cpu') rastreador = await cria('CPU');
  else try { rastreador = await cria('GPU'); } catch (e) { console.warn('GPU indisponível, usando CPU', e); rastreador = await cria('CPU'); }
}
const ERROS = {
  NotAllowedError: 'A câmera não foi liberada. Se você está dentro de um aplicativo, abra esta página no Safari ou no Chrome e permita a câmera.',
  NotFoundError: 'Não achei câmera neste aparelho.',
  NotReadableError: 'A câmera está ocupada em outro aplicativo. Feche-o e tente de novo.',
};
$('ligar').onclick = async () => {
  ligaSom(); $('ligar').disabled = true; diz('Pedindo a câmera');
  try {
    if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error('sem câmera'), { name: 'NotAllowedError' });
    const fluxo = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } } });
    video.srcObject = fluxo; await video.play().catch(() => {});
    try { await carregaRastreador(); } catch (e) { fluxo.getTracks().forEach((x) => x.stop()); throw e; }
    limpaTudo(); camera = fluxo; fluxo.getVideoTracks()[0].onended = () => desliga('A câmera foi desligada.');
    diz(''); $('barra').hidden = true; abrePalco(); refazSom(); acordado();
  } catch (e) {
    console.error(e); $('barra').hidden = true;
    diz(ERROS[e.name] || 'Não consegui carregar o rastreador de mãos. Confira a internet e tente de novo.');
  }
  $('ligar').disabled = false;
};
function desliga(msg) {
  camera?.getTracks().forEach((x) => { x.onended = null; x.stop(); }); camera = null; video.srcObject = null; maos[0] = maos[1] = null; trava?.release().catch(() => {}); trava = null;
  naEntrada = true; tocouTela = false; $('hud').hidden = $('dica').hidden = true; $('entrada').hidden = false; diz(msg || ''); limpaTudo(); cordasDaEntrada();
}
$('desligar').onclick = () => desliga('');
async function acordado() { try { trava = await navigator.wakeLock?.request('screen'); } catch {} }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && camera) { acordado(); video.play().catch(() => {}); } if (document.visibilityState === 'visible' && ac) ac.suspend().catch(() => {}).then(acorda); });
// no iPhone, só o fim do toque conta como permissão para ligar o som
for (const n of ['touchend', 'pointerup', 'click', 'keydown']) document.addEventListener(n, () => { if (ac && ac.state !== 'running') acorda(); }, { capture: true, passive: true });

let nq = 0, tq = 0;
function laco(t) {
  requestAnimationFrame(laco);
  if (camera && rastreador && video.readyState >= 2 && video.currentTime !== ultimoTempo) {
    ultimoTempo = video.currentTime; encaixe();
    relogio = Math.max(relogio + 1, Math.round(t));
    try { processaMaos(rastreador.detectForVideo(video, relogio).landmarks, t); } catch (e) { console.error(e); }
    nq++; if (t - tq > 1000) { $('fps').textContent = Math.round(nq * 1000 / (t - tq)) + ' fps'; nq = 0; tq = t; }
  }
  vigiaSom(t);
  desenha(t);
  if (!naEntrada) { contagem(); dica(); }
}
montaNotas(); addEventListener('resize', mede); mede();
if (!navigator.mediaDevices?.getUserMedia) diz('A câmera não abre dentro deste aplicativo. Abra no Safari ou no Chrome, ou toque só na tela.');
window.__cordas = () => ({ cordas: cordas.map((c) => ({ n: nome(c.nota), L: Math.round(tam(c)), presa: c.presa })), toques, maos: maos.map((h) => h && { pinca: h.pinca, abertura: +h.abertura.toFixed(2), pega: !!h.pega }), linhas: linhas.map((l) => l[0] + ' → ' + l[1]), som: ac?.state });
requestAnimationFrame(laco);
