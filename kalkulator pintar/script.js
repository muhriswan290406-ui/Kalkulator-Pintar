/* ================================================
   CalcAI – Kalkulator Pintar dengan NLP Lokal
   Tidak ada fetch/API — semua berjalan di browser
   ================================================ */
'use strict';

// ─── STATE ───────────────────────────────────────
const state = {
  display: '0',
  expression: '',
  memory: 0,
  history: [],
  angleMode: 'deg',
  secondMode: false,
  waitingForOperand: false,
  lastAction: null,
  nlpLoading: false,
};

// ─── DOM REFS ────────────────────────────────────
const $result    = document.getElementById('displayResult');
const $expr      = document.getElementById('displayExpr');
const $feedback  = document.getElementById('nlpFeedback');
const $nlpInput  = document.getElementById('nlpInput');
const $memStatus = document.getElementById('memStatus');
const $histList  = document.getElementById('historyList');
const $histPanel = document.getElementById('historyPanel');
const $nlpSend   = document.getElementById('nlpSend');
const $aiPanel   = document.getElementById('aiAnswerPanel');
const $aiBody    = document.getElementById('aiAnswerBody');
const $aiClose   = document.getElementById('aiAnswerClose');

// ─── ICONS ───────────────────────────────────────
const ICON_SEND = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>';
const ICON_SPIN = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9" stroke-dasharray="40 20" stroke-dashoffset="0"><animateTransform attributeName="transform" type="rotate" from="0 12 12" to="360 12 12" dur="0.8s" repeatCount="indefinite"/></circle></svg>';

// ─── INIT ─────────────────────────────────────────
document.querySelectorAll('.calc-btn').forEach(btn => {
  btn.addEventListener('click', () => handleButton(btn.dataset.action, btn));
});
document.getElementById('btnDeg').addEventListener('click', () => setAngleMode('deg'));
document.getElementById('btnRad').addEventListener('click', () => setAngleMode('rad'));
document.getElementById('btn2nd').addEventListener('click', toggle2nd);
document.getElementById('btnHistory').addEventListener('click', () => $histPanel.classList.toggle('open'));
document.getElementById('clearHistory').addEventListener('click', clearHistory);
$nlpSend.addEventListener('click', processNLP);
$nlpInput.addEventListener('keydown', e => { if (e.key === 'Enter') processNLP(); });
$aiClose.addEventListener('click', () => { $aiPanel.style.display = 'none'; });
document.addEventListener('keydown', handleKeyboard);

// ─── DISPLAY ──────────────────────────────────────
function updateDisplay(value, expr) {
  const v = String(value);
  $result.classList.remove('long', 'very-long', 'error');
  $result.textContent = formatNumber(v);
  if (expr !== undefined) $expr.textContent = expr;
  if (v.length > 18) $result.classList.add('very-long');
  else if (v.length > 12) $result.classList.add('long');
}

function formatNumber(val) {
  if (['Error','Infinity','-Infinity','NaN'].includes(val)) {
    $result.classList.add('error');
    return val === 'NaN' ? 'Tidak Valid' : val;
  }
  return val;
}

function showFeedback(msg, duration) {
  $feedback.textContent = msg;
  $feedback.classList.add('show');
  clearTimeout(showFeedback._t);
  showFeedback._t = setTimeout(() => $feedback.classList.remove('show'), duration || 3500);
}

function updateMemDisplay() {
  $memStatus.textContent = state.memory !== 0 ? 'M: ' + state.memory : '';
}

// ─── AI PANEL ─────────────────────────────────────
function showAIPanel(stepsHTML, hasilText) {
  $aiPanel.style.display = 'block';
  $aiBody.className = 'ai-answer-body';
  let html = '<div class="ai-steps">' + stepsHTML + '</div>';
  if (hasilText) {
    html += '<div class="ai-hasil-row">' +
      '<span class="ai-hasil-label">Hasil</span>' +
      '<span class="ai-hasil-value">' + escHtml(hasilText) + '</span>' +
      '</div>';
  }
  $aiBody.innerHTML = html;
}

function showAIText(text) {
  $aiPanel.style.display = 'block';
  $aiBody.className = 'ai-answer-body';
  // Render newlines as line breaks
  const lines = text.split('\n');
  const linesHTML = lines.map(l =>
    '<div class="ai-step ai-step-chat"><span class="ai-step-bullet">🤖</span><span>' + escHtml(l) + '</span></div>'
  ).join('');
  $aiBody.innerHTML = '<div class="ai-steps">' + linesHTML + '</div>';
}

function showAILoading() {
  $aiPanel.style.display = 'block';
  $aiBody.className = 'ai-answer-body loading';
  $aiBody.innerHTML = '<div class="ai-typing-dots"><span></span><span></span><span></span></div><span>Menghitung soal…</span>';
}

function hideAIPanel() { $aiPanel.style.display = 'none'; }

function buildStepsHTML(steps) {
  return (steps || []).map((s, i) =>
    '<div class="ai-step" style="animation-delay:' + (i * 0.06) + 's">' +
    '<span class="ai-step-bullet">•</span>' +
    '<span>' + escHtml(s) + '</span>' +
    '</div>'
  ).join('');
}

// ─── ANGLE HELPERS ────────────────────────────────
function toRad(deg) { return deg * Math.PI / 180; }
function toAngle(val) { return state.angleMode === 'deg' ? toRad(val) : val; }
function fromRad(rad) { return state.angleMode === 'deg' ? rad * 180 / Math.PI : rad; }

// ─── MODE ─────────────────────────────────────────
function setAngleMode(mode) {
  state.angleMode = mode;
  document.getElementById('btnDeg').classList.toggle('active', mode === 'deg');
  document.getElementById('btnRad').classList.toggle('active', mode === 'rad');
}

function toggle2nd() {
  state.secondMode = !state.secondMode;
  document.getElementById('btn2nd').classList.toggle('active', state.secondMode);
  const map = {
    'sin':['sin','asin'],'cos':['cos','acos'],'tan':['tan','atan'],
    'sinh':['sinh','asinh'],'cosh':['cosh','acosh'],'tanh':['tanh','atanh'],
    'sqrt':['√','x²'],'sq':['x²','√'],
    'lg':['lg','10ˣ'],'ln':['ln','eˣ'],
    '10x':['10ˣ','log₁₀'],'ex':['eˣ','ln'],
    'nthroot':['ʸ√x','yˣ'],
  };
  document.querySelectorAll('.calc-btn.fn').forEach(btn => {
    const a = btn.dataset.action;
    if (map[a]) btn.innerHTML = map[a][state.secondMode ? 1 : 0];
    btn.classList.toggle('second-active', state.secondMode);
  });
}

// ─── BUTTON HANDLER ───────────────────────────────
function handleButton(action, btnEl) {
  if (!action) return;
  if (state.secondMode) {
    const remap = {
      'sin':'asin','cos':'acos','tan':'atan',
      'sinh':'asinh','cosh':'acosh','tanh':'atanh',
      'sq':'sqrt','lg':'10x','ln':'ex','10x':'lg'
    };
    if (remap[action]) { action = remap[action]; toggle2nd(); }
  }
  const digits = ['0','1','2','3','4','5','6','7','8','9','.'];
  const ops    = ['+','−','×','÷'];
  if (digits.includes(action))   inputDigit(action);
  else if (ops.includes(action)) inputOp(action);
  else                           handleSpecial(action);
  state.lastAction = action;
}

function inputDigit(d) {
  if (d === '.' && state.display.includes('.')) return;
  if (state.waitingForOperand) {
    state.display = d === '.' ? '0.' : d;
    state.waitingForOperand = false;
  } else {
    state.display = state.display === '0' && d !== '.' ? d : state.display + d;
  }
  updateDisplay(state.display, state.expression);
}

function inputOp(op) {
  if (state.expression && !state.waitingForOperand) {
    const result = evalExpression(state.expression + ' ' + state.display);
    if (result !== null) {
      state.display = String(result);
      updateDisplay(state.display, state.display + ' ' + op);
      state.expression = state.display + ' ' + op;
      state.waitingForOperand = true;
      return;
    }
  }
  state.expression = (state.expression || state.display) + ' ' + op;
  state.waitingForOperand = true;
  updateDisplay(state.display, state.expression);
}

function handleSpecial(action) {
  const val = parseFloat(state.display);
  switch (action) {
    case '=':       compute(); break;
    case 'AC':      allClear(); break;
    case 'del':     deleteLast(); break;
    case 'sign':    state.display = String(-val); updateDisplay(state.display, state.expression); break;
    case 'percent': state.display = String(val/100); updateDisplay(state.display, val+'%'); break;
    case '(':
    case ')':       state.expression += action; updateDisplay(state.display, state.expression); break;
    case 'sin':     applyFn(v => Math.sin(toAngle(v)),  'sin('+val+')'); break;
    case 'cos':     applyFn(v => Math.cos(toAngle(v)),  'cos('+val+')'); break;
    case 'tan':     applyFn(v => Math.tan(toAngle(v)),  'tan('+val+')'); break;
    case 'asin':    applyFn(v => fromRad(Math.asin(v)), 'asin('+val+')'); break;
    case 'acos':    applyFn(v => fromRad(Math.acos(v)), 'acos('+val+')'); break;
    case 'atan':    applyFn(v => fromRad(Math.atan(v)), 'atan('+val+')'); break;
    case 'sinh':    applyFn(v => Math.sinh(v),          'sinh('+val+')'); break;
    case 'cosh':    applyFn(v => Math.cosh(v),          'cosh('+val+')'); break;
    case 'tanh':    applyFn(v => Math.tanh(v),          'tanh('+val+')'); break;
    case 'asinh':   applyFn(v => Math.asinh(v),         'asinh('+val+')'); break;
    case 'acosh':   applyFn(v => Math.acosh(v),         'acosh('+val+')'); break;
    case 'atanh':   applyFn(v => Math.atanh(v),         'atanh('+val+')'); break;
    case 'ln':      applyFn(v => Math.log(v),           'ln('+val+')'); break;
    case 'lg':      applyFn(v => Math.log10(v),         'log('+val+')'); break;
    case 'sqrt':    applyFn(v => Math.sqrt(v),          '√'+val); break;
    case 'sq':      applyFn(v => v*v,                   val+'²'); break;
    case 'cube':    applyFn(v => v*v*v,                 val+'³'); break;
    case 'inv':     applyFn(v => 1/v,                   '1/'+val); break;
    case 'fact':    applyFn(v => factorial(v),          val+'!'); break;
    case 'ex':      applyFn(v => Math.exp(v),           'e^'+val); break;
    case '10x':     applyFn(v => Math.pow(10,v),        '10^'+val); break;
    case 'pow':
      state.expression = state.display + ' ^';
      state.waitingForOperand = true;
      updateDisplay(state.display, state.expression); break;
    case 'nthroot':
      state.expression = state.display + ' nthroot';
      state.waitingForOperand = true;
      updateDisplay(state.display, state.expression); break;
    case 'pi':
      state.display = String(Math.PI);
      state.waitingForOperand = false;
      updateDisplay(state.display, 'π'); break;
    case 'EE':
      state.display += 'e';
      updateDisplay(state.display, state.expression); break;
    case 'rand':
      state.display = String(Math.random().toFixed(8));
      updateDisplay(state.display, 'Rand'); break;
    case 'mc':  state.memory = 0; updateMemDisplay(); showFeedback('Memori dihapus'); break;
    case 'm+':  state.memory += val; updateMemDisplay(); showFeedback('M = '+state.memory); break;
    case 'm-':  state.memory -= val; updateMemDisplay(); showFeedback('M = '+state.memory); break;
    case 'mr':
      state.display = String(state.memory);
      state.waitingForOperand = false;
      updateDisplay(state.display, 'MR: '+state.memory); break;
  }
}

// ─── COMPUTE ──────────────────────────────────────
function compute() {
  if (!state.expression) return;
  const fullExpr = state.expression + ' ' + state.display;
  const result   = evalExpression(fullExpr);
  if (result === null) { updateDisplay('Error'); $result.classList.add('error'); return; }
  const res = precise(result);
  addHistory(fullExpr, res, false);
  state.expression = '';
  state.display    = res;
  state.waitingForOperand = true;
  updateDisplay(res, fullExpr + ' =');
}

function evalExpression(expr) {
  try {
    expr = expr.replace(/(\S+)\s+nthroot\s+(\S+)/g, (_, b, n) => 'Math.pow('+b+',1/'+n+')');
    expr = expr.replace(/(\S+)\s+\^\s+(\S+)/g,      (_, a, b) => 'Math.pow('+a+','+b+')');
    expr = expr.replace(/×/g,'*').replace(/÷/g,'/').replace(/−/g,'-');
    const r = Function('"use strict"; return (' + expr + ')')();
    if (!isFinite(r) && r !== Infinity && r !== -Infinity) return null;
    return r;
  } catch { return null; }
}

function applyFn(fn, label) {
  const val = parseFloat(state.display);
  try {
    const r = fn(val);
    if (!isFinite(r)) { updateDisplay('Error'); $result.classList.add('error'); return; }
    const res = precise(r);
    addHistory(label, res, false);
    state.display = res;
    state.waitingForOperand = false;
    updateDisplay(res, label + ' =');
  } catch { updateDisplay('Error'); $result.classList.add('error'); }
}

function allClear() {
  state.display    = '0';
  state.expression = '';
  state.waitingForOperand = false;
  updateDisplay('0', '');
  $feedback.classList.remove('show');
  hideAIPanel();
}

function deleteLast() {
  if (state.waitingForOperand) return;
  state.display = state.display.length > 1 ? state.display.slice(0,-1) : '0';
  updateDisplay(state.display, state.expression);
}

function factorial(n) {
  n = Math.floor(n);
  if (n < 0) return NaN;
  if (n <= 1) return 1;
  if (n > 170) return Infinity;
  let r = 1;
  for (let i = 2; i <= n; i++) r *= i;
  return r;
}

function precise(n) {
  if (Number.isInteger(n)) return String(n);
  return String(parseFloat(n.toPrecision(12)));
}

// ══════════════════════════════════════════════════
//  NLP – HELPER FUNCTIONS
// ══════════════════════════════════════════════════

// Ubah kata angka bahasa Indonesia → angka digit
function katakeAngka(t) {
  const map = {
    'nol':0,'satu':1,'dua':2,'tiga':3,'empat':4,'lima':5,
    'enam':6,'tujuh':7,'delapan':8,'sembilan':9,'sepuluh':10,
    'sebelas':11,'dua belas':12,'tiga belas':13,'empat belas':14,
    'lima belas':15,'enam belas':16,'tujuh belas':17,'delapan belas':18,
    'sembilan belas':19,'dua puluh':20,'tiga puluh':30,'empat puluh':40,
    'lima puluh':50,'enam puluh':60,'tujuh puluh':70,'delapan puluh':80,
    'sembilan puluh':90,'seratus':100,'seribu':1000
  };
  let result = t;
  Object.keys(map).sort((a,b) => b.length - a.length).forEach(k => {
    result = result.replace(new RegExp('\\b' + k + '\\b', 'g'), ' ' + map[k] + ' ');
  });
  return result;
}

function normNum(t) {
  // Normalize Indonesian thousands separator: 500.000 → 500000
  return t.replace(/(\d{1,3})\.(\d{3})(?!\d)/g, '$1$2');
}

function extractNumbers(text) {
  const t = normNum(katakeAngka(text));
  return [...t.matchAll(/\d+(?:[,]\d+)?/g)].map(m => parseFloat(m[0].replace(',','.')));
}

function extractSpeeds(t) {
  const n = normNum(t);
  return [...n.matchAll(/(\d+)\s*km\s*\/\s*jam/g)].map(m => parseInt(m[1]));
}

function extractDistances(t) {
  const n = normNum(t);
  return [...n.matchAll(/(\d+)\s*km(?!\s*\/)/g)].map(m => parseInt(m[1]));
}

function detectSatuan(t) {
  const map = [
    ['penumpang','penumpang'],['orang','orang'],['siswa','siswa'],
    ['murid','murid'],['anak','anak'],['pekerja','pekerja'],
    ['apel','buah'],['mangga','buah'],['jeruk','buah'],['durian','buah'],
    ['buah','buah'],['buku','buku'],['permen','permen'],['roti','roti'],
    ['kue','kue'],['pensil','pensil'],['pulpen','pulpen'],
    ['ayam','ekor'],['sapi','ekor'],['kambing','ekor'],['ekor','ekor'],
    ['mobil','mobil'],['motor','motor'],['sepeda','sepeda'],
    ['rupiah','rupiah'],['ribu','rupiah'],['juta','rupiah'],
    ['km','km'],['meter','meter'],['cm','cm'],
    ['kg','kg'],['gram','gram'],['ton','ton'],
    ['liter','liter'],['ml','ml'],
    ['jam','jam'],['menit','menit'],['detik','detik'],
    ['hari','hari'],['minggu','minggu'],['bulan','bulan'],['tahun','tahun'],
  ];
  for (const [kw, sat] of map) if (t.includes(kw)) return sat;
  return '';
}

// ══════════════════════════════════════════════════
//  NLP – SPECIAL CHAT RESPONSES
//  (siapa namamu, halo, apa itu, dll)
// ══════════════════════════════════════════════════
function trySpecialChat(raw) {
  const t = raw.toLowerCase();

  // Siapa namamu?
  if (/siapa\s*(nama|kamu|anda|namamu|kau)/i.test(t) || /nama\s*(kamu|anda|mu)/i.test(t)) {
    return { chat: 'Nama saya CalcAI 🤖\nSaya adalah Kalkulator Pintar berbasis web dengan kemampuan NLP Bahasa Indonesia!' };
  }
  // Halo / salam
  if (/^(halo|hai|hello|hi|hey|selamat\s*(pagi|siang|sore|malam))/i.test(t.trim())) {
    return { chat: 'Halo! Saya CalcAI 👋\nSilakan ketik soal cerita matematika, saya siap membantu menghitungnya!' };
  }
  // Terima kasih
  if (/terima\s*kasih|makasih|thanks/i.test(t)) {
    return { chat: 'Sama-sama! 😊\nKetik soal lain jika masih butuh bantuan.' };
  }
  // Bisa apa?
  if (/bisa\s*apa|apa\s*yang\s*(bisa|dapat)|kemampuan/i.test(t)) {
    return { chat: 'Saya CalcAI, bisa menyelesaikan:\n• Soal cerita penjumlahan & pengurangan\n• Soal kecepatan & pertemuan dua kendaraan\n• Soal berlawanan arah\n• Soal diskon tunggal & diskon ganda\n• Soal penumpang naik-turun\n• Soal pekerja & hari\n• Dan soal cerita umum lainnya!' };
  }
  return null;
}

// ══════════════════════════════════════════════════
//  NLP – SOAL CERITA SOLVERS (100% LOKAL)
// ══════════════════════════════════════════════════

// ── Berlawanan arah dari titik yang sama ──
function tryOppositeDirFull(t) {
  if (!/arah berlawanan|berlawanan arah/.test(t)) return null;
  const speeds    = extractSpeeds(t);
  const timeMatch = t.match(/setelah\s+(\d+)\s*jam|dalam\s+(\d+)\s*jam/);
  if (speeds.length < 2 || !timeMatch) return null;
  const vA = speeds[0], vB = speeds[1];
  const time = parseInt(timeMatch[1] || timeMatch[2]);
  const vGab = vA + vB;
  const dist = vGab * time;
  return {
    jawaban: dist, satuan: 'km',
    hasilText: dist + ' km',
    label: 'Jarak dua kendaraan (berlawanan arah)',
    steps: [
      'Kecepatan A = ' + vA + ' km/jam',
      'Kecepatan B = ' + vB + ' km/jam',
      'Kecepatan gabungan = ' + vA + ' + ' + vB + ' = ' + vGab + ' km/jam',
      'Jarak setelah ' + time + ' jam = ' + vGab + ' × ' + time + ' = ' + dist + ' km'
    ]
  };
}

// ── Pertemuan dua kendaraan ──
function tryMeetingFull(t) {
  if (!/bertemu|berpapasan|bertabrakan/.test(t)) return null;
  const delayMatch = t.match(/(\d+)\s*jam\s*kemudian|kemudian.*?(\d+)\s*jam/);
  const speeds = extractSpeeds(t);
  const dists  = extractDistances(t);

  // Berangkat berbeda waktu
  if (delayMatch && speeds.length >= 2 && dists.length >= 1) {
    const delay   = parseInt(delayMatch[1] || delayMatch[2]);
    const D = dists[0], vA = speeds[0], vB = speeds[1];
    const covered = vA * delay;
    const sisa    = D - covered;
    const tMeet   = parseFloat((sisa / (vA + vB)).toFixed(4));
    return {
      jawaban: tMeet, satuan: 'jam',
      hasilText: tMeet + ' jam (setelah B berangkat)',
      label: 'Waktu bertemu (berangkat berbeda waktu)',
      steps: [
        'Jarak total = ' + D + ' km',
        'Mobil A jalan ' + delay + ' jam lebih dulu → jarak = ' + vA + ' × ' + delay + ' = ' + covered + ' km',
        'Sisa jarak = ' + D + ' − ' + covered + ' = ' + sisa + ' km',
        'Kecepatan gabungan = ' + vA + ' + ' + vB + ' = ' + (vA+vB) + ' km/jam',
        'Waktu bertemu = ' + sisa + ' ÷ ' + (vA+vB) + ' = ' + tMeet + ' jam'
      ]
    };
  }

  // Berangkat bersamaan, arah berlawanan
  if (dists.length >= 1 && speeds.length >= 2) {
    const D = dists[0], vA = speeds[0], vB = speeds[1];
    const vGab  = vA + vB;
    const tMeet = parseFloat((D / vGab).toFixed(4));
    return {
      jawaban: tMeet, satuan: 'jam',
      hasilText: tMeet + ' jam',
      label: 'Waktu pertemuan dua kendaraan',
      steps: [
        'Jarak total = ' + D + ' km',
        'Kecepatan A = ' + vA + ' km/jam',
        'Kecepatan B = ' + vB + ' km/jam',
        'Kecepatan gabungan = ' + vA + ' + ' + vB + ' = ' + vGab + ' km/jam',
        'Waktu bertemu = ' + D + ' ÷ ' + vGab + ' = ' + tMeet + ' jam'
      ]
    };
  }
  return null;
}

// ── Diskon ganda/bertingkat ──
function tryDoubleDiscountFull(t) {
  if (!/diskon.*lagi|diskon.*kedua|dua\s*kali\s*diskon|bertingkat/.test(t)) return null;
  const pctMatches = [...t.matchAll(/(\d+)\s*%/g)];
  if (pctMatches.length < 2) return null;
  const pct1 = parseInt(pctMatches[0][1]);
  const pct2 = parseInt(pctMatches[1][1]);
  const n = normNum(t);
  const priceMatch = n.match(/(?:harga\s*awal|harga\s*asli|harga\s*(?:barang)?)\s*(?:rp\.?\s*)?(\d+)/i);
  const allNums = [...n.matchAll(/\d+/g)].map(m => parseInt(m[0]));
  const price  = priceMatch ? parseInt(priceMatch[1]) : Math.max(...allNums);
  const disc1  = pct1 / 100 * price;
  const after1 = price - disc1;
  const disc2  = pct2 / 100 * after1;
  const after2 = after1 - disc2;
  const fmt    = x => 'Rp' + x.toLocaleString('id-ID');
  return {
    jawaban: after2, satuan: 'rupiah',
    hasilText: fmt(after2),
    label: 'Harga akhir setelah diskon ' + pct1 + '% + ' + pct2 + '%',
    steps: [
      'Harga awal = ' + fmt(price),
      'Diskon pertama = ' + pct1 + '% × ' + fmt(price) + ' = ' + fmt(disc1),
      'Harga setelah diskon 1 = ' + fmt(price) + ' − ' + fmt(disc1) + ' = ' + fmt(after1),
      'Diskon kedua = ' + pct2 + '% × ' + fmt(after1) + ' = ' + fmt(disc2),
      'Harga akhir = ' + fmt(after1) + ' − ' + fmt(disc2) + ' = ' + fmt(after2)
    ]
  };
}

// ── Diskon tunggal ──
function tryDiscountFull(t) {
  if (!/diskon|potongan|hemat/.test(t)) return null;
  const pctMatch = t.match(/(\d+)\s*%/);
  if (!pctMatch) return null;
  const n = normNum(t);
  const nums = [...n.matchAll(/\d+/g)].map(m => parseInt(m[0])).filter(x => x > 0);
  if (nums.length < 2) return null;
  const pct   = parseInt(pctMatch[1]);
  const price = Math.max(...nums.filter(x => x !== pct));
  const disc  = pct / 100 * price;
  const bayar = price - disc;
  const fmt   = x => 'Rp' + x.toLocaleString('id-ID');
  return {
    jawaban: bayar, satuan: 'rupiah',
    hasilText: fmt(bayar),
    label: 'Harga setelah diskon ' + pct + '%',
    steps: [
      'Harga awal = ' + fmt(price),
      'Diskon = ' + pct + '% × ' + fmt(price) + ' = ' + fmt(disc),
      'Harga bayar = ' + fmt(price) + ' − ' + fmt(disc) + ' = ' + fmt(bayar)
    ]
  };
}

// ── Bus / penumpang naik-turun ──
function tryBusFull(t) {
  const isTransport = /bus|penumpang|kereta|angkot|kapal|kendaraan/.test(t);
  const hasMovement = /turun|naik|keluar|masuk/.test(t);
  if (!isTransport || !hasMovement) return null;
  const initMatch = t.match(/(?:membawa|berisi|ada|terdapat|bawa)\s+(\d+)|(\d+)\s*(?:orang\s*)?penumpang/);
  const initial   = initMatch ? parseInt(initMatch[1] || initMatch[2]) : extractNumbers(t)[0];
  if (isNaN(initial)) return null;
  let current = initial;
  const steps = ['Penumpang awal = ' + initial + ' orang'];
  const events = [];
  const downRe = /(\d+)\s*(?:orang\s*)?(?:turun|keluar|pergi)/g;
  const upRe   = /(\d+)\s*(?:orang\s*)?(?:naik|masuk|datang)/g;
  let m;
  while ((m = downRe.exec(t)) !== null) events.push({ op:'-', num: parseInt(m[1]), pos: m.index });
  while ((m = upRe.exec(t))   !== null) events.push({ op:'+', num: parseInt(m[1]), pos: m.index });
  events.sort((a,b) => a.pos - b.pos);
  for (const ev of events) {
    if (ev.op === '-') { current -= ev.num; steps.push('Turun ' + ev.num + ' orang → sisa ' + current + ' orang'); }
    else               { current += ev.num; steps.push('Naik ' + ev.num + ' orang → total ' + current + ' orang'); }
  }
  const sat = t.includes('penumpang') ? 'penumpang' : 'orang';
  return {
    jawaban: current, satuan: sat,
    hasilText: current + ' ' + sat,
    label: 'Jumlah penumpang',
    steps
  };
}

// ── Dua segmen kecepatan berbeda ──
function tryTwoSegmentFull(t) {
  if (!(/pertama/.test(t) && /sisa|kedua|lanjut/.test(t))) return null;
  if (!/km\/jam/.test(t)) return null;
  const speeds = extractSpeeds(t);
  const dists  = extractDistances(t);
  if (speeds.length < 2 || dists.length < 2) return null;
  const total = dists[0], seg1 = dists[1], seg2 = total - seg1;
  const v1 = speeds[0], v2 = speeds[1];
  if (seg2 <= 0) return null;
  const t1 = seg1 / v1, t2 = seg2 / v2;
  const tot = parseFloat((t1 + t2).toFixed(4));
  return {
    jawaban: tot, satuan: 'jam',
    hasilText: tot + ' jam',
    label: 'Total waktu perjalanan (2 segmen)',
    steps: [
      'Segmen 1: ' + seg1 + ' km ÷ ' + v1 + ' km/jam = ' + parseFloat(t1.toFixed(4)) + ' jam',
      'Segmen 2: ' + seg2 + ' km ÷ ' + v2 + ' km/jam = ' + parseFloat(t2.toFixed(4)) + ' jam',
      'Total waktu = ' + parseFloat(t1.toFixed(4)) + ' + ' + parseFloat(t2.toFixed(4)) + ' = ' + tot + ' jam'
    ]
  };
}

// ── Kecepatan / Jarak / Waktu ──
function trySpeedFull(t) {
  if (!/kecepatan|km\/jam|km per jam/.test(t)) return null;
  const nums = extractNumbers(t);
  if (nums.length < 2) return null;
  if (/jarak|menempuh|sejauh/.test(t) && /berapa\s*(lama|waktu|jam)/.test(t)) {
    const d = nums[0], v = nums[1], time = parseFloat((d/v).toFixed(4));
    return {
      jawaban: time, satuan: 'jam', hasilText: time + ' jam',
      label: 'Waktu tempuh',
      steps: ['Jarak = ' + d + ' km', 'Kecepatan = ' + v + ' km/jam', 'Waktu = ' + d + ' ÷ ' + v + ' = ' + time + ' jam']
    };
  }
  if (/selama|dalam\s+waktu/.test(t) && /jarak|berapa\s*km/.test(t)) {
    const v = nums[0], time = nums[1], d = v * time;
    return {
      jawaban: d, satuan: 'km', hasilText: d + ' km',
      label: 'Jarak tempuh',
      steps: ['Kecepatan = ' + v + ' km/jam', 'Waktu = ' + time + ' jam', 'Jarak = ' + v + ' × ' + time + ' = ' + d + ' km']
    };
  }
  return null;
}

// ── Pekerja & Hari ──
function tryWorkFull(t) {
  if (!/pekerja|hari|selesai|menyelesaikan|mengerjakan/.test(t)) return null;
  const nums = extractNumbers(t);
  if (nums.length < 3) return null;
  const [w1, d1, d2] = nums;
  const w2 = Math.ceil((w1 * d1) / d2);
  return {
    jawaban: w2, satuan: 'pekerja', hasilText: w2 + ' pekerja',
    label: 'Kebutuhan pekerja',
    steps: [
      w1 + ' pekerja menyelesaikan dalam ' + d1 + ' hari',
      'Total pekerjaan = ' + w1 + ' × ' + d1 + ' = ' + (w1*d1) + ' orang-hari',
      'Untuk ' + d2 + ' hari: ' + (w1*d1) + ' ÷ ' + d2 + ' = ' + w2 + ' pekerja'
    ]
  };
}

// ── Persentase tunggal ──
function tryPercentFull(t) {
  if (!/persen|%/.test(t)) return null;
  const pctMatch = t.match(/(\d+(?:[.,]\d+)?)\s*%/);
  if (!pctMatch) return null;
  const n    = normNum(katakeAngka(t));
  const nums = [...n.matchAll(/\d+(?:[,]\d+)?/g)].map(m => parseFloat(m[0].replace(',','.')));
  if (nums.length < 2) return null;
  const pct  = parseFloat(pctMatch[1].replace(',','.'));
  const base = nums.find(x => x !== pct && x > 0) || nums[1];
  const res  = parseFloat((pct / 100 * base).toFixed(4));
  const sat  = detectSatuan(t);
  return {
    jawaban: res, satuan: sat,
    hasilText: res + (sat ? ' ' + sat : ''),
    label: pct + '% dari ' + base,
    steps: [pct + '% × ' + base + ' = ' + (pct/100) + ' × ' + base + ' = ' + res]
  };
}

// ── Aritmatika umum (soal cerita penjumlahan, pengurangan, kali, bagi) ──
function trySimpleFull(t) {
  const tExpanded = katakeAngka(t);
  const nums = extractNumbers(tExpanded);
  if (nums.length === 0) return { error: 'Tidak ada angka dalam soal.' };

  const satuan = detectSatuan(t);

  const addKw = ['ditambah','tambah','dan','memberi','diberi','mendapat','mendapatkan',
                 'punya lagi','lagi','bertambah','membeli','membawa','plus','total','jumlah',
                 'menerima','diterima','dikasih','mengumpulkan','ada lagi','ditambahkan'];
  const subKw = ['dikurangi','kurang','hilang','dijual','dimakan','pergi','berkurang',
                 'sisa','dikurang','minus','diambil','diberikan','habis','keluar','turun',
                 'rusak','pecah','digunakan','terpakai','tersisa'];
  const mulKw = ['dikali','kali','setiap','per orang','tiap','masing-masing','dikalikan'];
  const divKw = ['dibagi','bagi','rata-rata','dibagikan'];

  if (nums.length === 1) {
    return {
      jawaban: nums[0], satuan,
      hasilText: nums[0] + (satuan ? ' ' + satuan : ''),
      steps: ['Nilai = ' + nums[0] + (satuan ? ' ' + satuan : '')],
      label: 'Hasil'
    };
  }

  const tNorm = normNum(tExpanded);
  const numMatches = [...tNorm.matchAll(/\d+(?:[,]\d+)?/g)];
  let result = parseFloat(numMatches[0][0].replace(',','.'));
  const steps = ['Nilai awal = ' + result + (satuan ? ' ' + satuan : '')];

  for (let i = 1; i < numMatches.length; i++) {
    const pos  = numMatches[i].index;
    const num  = parseFloat(numMatches[i][0].replace(',','.'));
    const ctx  = tNorm.slice(Math.max(0, pos - 100), pos + 5);
    const prev = parseFloat(result.toFixed(6));
    const isSub = subKw.some(k => ctx.includes(k));
    const isDiv = divKw.some(k => ctx.includes(k));
    const isMul = mulKw.some(k => ctx.includes(k));
    if      (isDiv) { result /= num; steps.push(prev + ' ÷ ' + num + ' = ' + parseFloat(result.toFixed(6)) + (satuan ? ' ' + satuan : '')); }
    else if (isMul) { result *= num; steps.push(prev + ' × ' + num + ' = ' + parseFloat(result.toFixed(6)) + (satuan ? ' ' + satuan : '')); }
    else if (isSub) { result -= num; steps.push(prev + ' − ' + num + ' = ' + parseFloat(result.toFixed(6)) + (satuan ? ' ' + satuan : '')); }
    else            { result += num; steps.push(prev + ' + ' + num + ' = ' + parseFloat(result.toFixed(6)) + (satuan ? ' ' + satuan : '')); }
  }

  const final  = parseFloat(result.toFixed(6));
  const hasSub = subKw.some(k => t.includes(k));
  const hasMul = mulKw.some(k => t.includes(k));
  const hasDiv = divKw.some(k => t.includes(k));
  return {
    jawaban: final, satuan,
    hasilText: final + (satuan ? ' ' + satuan : ''),
    label: hasSub ? 'Hasil pengurangan' : hasMul ? 'Hasil perkalian' : hasDiv ? 'Hasil pembagian' : 'Total',
    steps
  };
}

// ── Master solver ──
function solveWordProblemFull(rawText) {
  const t = rawText.toLowerCase().replace(/rp\.?\s*/g, '').replace(/,(?=\s)/g, '');
  return (
    tryOppositeDirFull(t)    ||
    tryDoubleDiscountFull(t) ||
    tryMeetingFull(t)        ||
    tryBusFull(t)            ||
    tryDiscountFull(t)       ||
    tryTwoSegmentFull(t)     ||
    trySpeedFull(t)          ||
    tryWorkFull(t)           ||
    tryPercentFull(t)        ||
    trySimpleFull(t)         ||
    { error: 'Soal tidak dikenali. Pastikan ada angka dan kata operasi (tambah/kurang/kali/bagi).' }
  );
}

// ══════════════════════════════════════════════════
//  NLP – PROCESS  (100% LOCAL, ZERO API CALLS)
// ══════════════════════════════════════════════════
async function processNLP() {
  const raw = $nlpInput.value.trim();
  if (!raw || state.nlpLoading) return;

  state.nlpLoading   = true;
  $nlpSend.innerHTML = ICON_SPIN;
  $nlpSend.disabled  = true;
  $nlpInput.disabled = true;

  const snapDisplay = state.display;
  const snapExpr    = state.expression;

  showAILoading();
  showFeedback('🧮 Menghitung soal cerita…', 60000);

  // Tiny UX delay so loading indicator shows
  await new Promise(r => setTimeout(r, 300));

  try {
    // ── 1. Cek pertanyaan chat (bukan soal hitung) ──
    const chat = trySpecialChat(raw);
    if (chat) {
      showAIText(chat.chat);
      showFeedback('✓ CalcAI menjawab!', 4000);
      $nlpInput.value = '';
      return;
    }

    // ── 2. Selesaikan soal cerita ──
    const parsed = solveWordProblemFull(raw);
    if (parsed.error) throw new Error(parsed.error);

    const numVal = parseFloat(parsed.jawaban);
    if (isNaN(numVal)) throw new Error('Hasil bukan angka yang valid.');

    const resStr    = precise(numVal);
    const stepsHTML = buildStepsHTML(parsed.steps || []);

    // Tampilkan panel jawaban
    showAIPanel(stepsHTML, parsed.hasilText || resStr);

    // Update layar kalkulator
    state.display           = resStr;
    state.waitingForOperand = false;
    state.expression        = (parsed.label || raw).slice(0, 50);
    updateDisplay(parsed.hasilText || resStr, state.expression + ' =');
    addHistory((parsed.label || raw).slice(0, 60), parsed.hasilText || resStr, true);
    showFeedback('✓ Selesai dihitung!', 4000);
    $nlpInput.value = '';

  } catch (err) {
    hideAIPanel();
    updateDisplay(snapDisplay, snapExpr);
    showFeedback('✗ ' + (err.message || 'Gagal memproses. Coba tulis soal lebih lengkap.'), 5000);
    $nlpInput.select();
  } finally {
    $nlpSend.innerHTML = ICON_SEND;
    $nlpSend.disabled  = false;
    $nlpInput.disabled = false;
    state.nlpLoading   = false;
  }
}

// ─── HISTORY ──────────────────────────────────────
function addHistory(expr, result, isNLP) {
  state.history.unshift({
    id: Date.now(), expr, result, isNLP,
    time: new Date().toLocaleTimeString('id-ID', { hour:'2-digit', minute:'2-digit' })
  });
  if (state.history.length > 50) state.history.pop();
  renderHistory();
}

function renderHistory() {
  if (!state.history.length) {
    $histList.innerHTML = '<div class="history-empty"><svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.2" opacity=".3"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg><p>Belum ada riwayat</p></div>';
    return;
  }
  $histList.innerHTML = state.history.map(item =>
    '<div class="history-item ' + (item.isNLP ? 'nlp-type' : '') + '" data-id="' + item.id + '">' +
    '<div class="history-item-expr">'   + escHtml(item.expr)   + '</div>' +
    '<div class="history-item-result">' + escHtml(item.result) + '</div>' +
    '<div class="history-item-time">'   + item.time + (item.isNLP ? ' · NLP' : '') + '</div>' +
    '</div>'
  ).join('');
  $histList.querySelectorAll('.history-item').forEach(el => {
    el.addEventListener('click', () => {
      const item = state.history.find(h => h.id === parseInt(el.dataset.id));
      if (!item) return;
      const n = parseFloat(item.result);
      state.display           = isNaN(n) ? '0' : String(n);
      state.waitingForOperand = false;
      updateDisplay(item.result, item.expr);
    });
  });
}

function clearHistory() { state.history = []; renderHistory(); }

function escHtml(s) {
  return String(s)
    .replace(/&/g,'&amp;').replace(/</g,'&lt;')
    .replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

// ─── KEYBOARD ─────────────────────────────────────
function handleKeyboard(e) {
  if (document.activeElement === $nlpInput) return;
  const map = {
    '0':'0','1':'1','2':'2','3':'3','4':'4','5':'5','6':'6','7':'7','8':'8','9':'9',
    '.':'.',',':'.', '+':'+','-':'−','*':'×','/':'÷',
    'Enter':'=','=':'=','Escape':'AC','Backspace':'del','%':'percent','(':'(',')':')',
  };
  if (map[e.key]) { e.preventDefault(); handleButton(map[e.key], null); }
  if (e.ctrlKey && e.key === 'h') { e.preventDefault(); $histPanel.classList.toggle('open'); }
}

// ─── BOOT ─────────────────────────────────────────
updateDisplay('0', '');
updateMemDisplay();
renderHistory();
setTimeout(() => showFeedback('🧮 Ketik soal cerita di kotak NLP, lalu tekan Enter!', 5000), 800);