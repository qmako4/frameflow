/* App shell: Templates / Record screens, floating tab bar, and the dark editor
   that opens once a take is recorded. It only drives the DOM that prototype.js
   already owns (preset buttons, #result, #preview, #dl ...), so the recording
   logic stays untouched. */

var $ = function(id){ return document.getElementById(id); };
var SVG = function(name){ return '<svg class="i" aria-hidden="true"><use href="#i-' + name + '"/></svg>'; };

/* ---------- template catalogue ---------- */
var CATEGORIES = [
  { id: 'all', label: 'All', icon: 'grid' },
  { id: 'tiers', label: 'Tier lists', icon: 'tiers' },
  { id: 'rankings', label: 'Rankings', icon: 'podium' },
  { id: 'versus', label: 'Versus', icon: 'versus' },
  { id: 'ratings', label: 'Ratings', icon: 'star' }
];
var ROW = ['#ee7f8a', '#f2b27d', '#f4de8c', '#bfef95', '#8fd3f4'];
function rows(labels, fills){
  return labels.map(function(l, i){
    return '<div class="mr"><div class="lab" style="background:' + ROW[i % ROW.length] + '">' + l + '</div><div class="slot">' + (fills[i] || '') + '</div></div>';
  }).join('');
}
/* Known presets get a drawn preview; anything new still shows as a card. */
var CATALOGUE = {
  'Tier list': { cat: 'tiers', sub: 'Rank anything from S to D', art: function(){ return rows(['S', 'A', 'B', 'C', 'D'], ['🍕🍣', '🍔', '🌮🍜', '', '🥗']); } },
  'Top 5': { cat: 'rankings', sub: 'Your five favourites, in order', art: function(){ return rows(['1', '2', '3', '4', '5'], ['🏆', '', '', '', '']); } },
  'Top N countdown': { cat: 'rankings', sub: 'Reveal ranks one at a time', art: function(){ return '<div class="big">#5</div>' + rows(['#1', '#2', '#3'], ['???', '???', '???']); } },
  'This or that': { cat: 'versus', sub: 'Pick a side, live on camera', art: function(){ return '<div class="vs"><div style="background:#7fb8ee">THIS</div><div style="background:#ee7f8a">THAT</div></div>'; } },
  'Rate it': { cat: 'ratings', sub: 'Score things out of 10', art: function(){ return rows(['10/10', '7/10', '5/10', '2/10'], ['⭐', '', '', '']); } }
};

var state = { screen: 'templates', cat: 'all', query: '', current: 'Tier list', hasTake: false };

function presetButtons(){ return [].slice.call(document.querySelectorAll('#presets button')); }

function renderTiles(){
  var box = $('categoryTiles'); box.textContent = '';
  CATEGORIES.forEach(function(c){
    var b = document.createElement('button');
    b.className = 'tile'; b.setAttribute('role', 'tab');
    b.setAttribute('aria-selected', String(state.cat === c.id));
    b.innerHTML = '<span class="box">' + SVG(c.icon) + '</span>';
    b.appendChild(document.createTextNode(c.label));
    b.addEventListener('click', function(){ state.cat = c.id; renderTiles(); renderCards(); });
    box.appendChild(b);
  });
}

function renderCards(){
  var box = $('templateCards'); box.textContent = '';
  var q = state.query.trim().toLowerCase(), shown = 0;
  presetButtons().forEach(function(btn){
    var label = btn.textContent.trim(), info = CATALOGUE[label] || { cat: 'all', sub: 'Ranking template', art: function(){ return rows(['1', '2', '3'], []); } };
    if (state.cat !== 'all' && info.cat !== state.cat) return;
    if (q && (label + ' ' + info.sub).toLowerCase().indexOf(q) < 0) return;
    var card = document.createElement('button');
    card.className = 'card' + (label === state.current ? ' current' : '');
    card.innerHTML = '<div class="art" aria-hidden="true">' + info.art() + '</div><div class="meta"><b></b><span></span></div>' + (label === state.current ? '<span class="badge">In use</span>' : '');
    card.querySelector('b').textContent = label;
    card.querySelector('.meta span').textContent = info.sub;
    card.setAttribute('aria-label', label + '. ' + info.sub + (label === state.current ? '. In use' : ''));
    card.addEventListener('click', function(){
      btn.click();
      state.current = label; renderCards();
      showScreen('record');
      toast(label + ' is ready. Hit Record when you are.');
    });
    box.appendChild(card); shown++;
  });
  $('templateEmpty').hidden = shown > 0;
}

/* ---------- screens + tab bar ---------- */
function showScreen(name){
  if (name === 'editor'){ openEditor(); return; }
  state.screen = name;
  $('screen-templates').hidden = name !== 'templates';
  $('screen-record').hidden = name !== 'record';
  syncTabbar();
  window.scrollTo(0, 0);
}
function syncTabbar(){
  [].forEach.call($('tabbar').children, function(b){
    b.setAttribute('aria-selected', String(b.dataset.screen === state.screen));
    if (b.dataset.screen === 'editor') b.disabled = !state.hasTake;
  });
}

var toastTimer = null;
function toast(msg){
  var t = $('toast'); t.textContent = msg; t.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(function(){ t.hidden = true; }, 2600);
}

/* ---------- editor ---------- */
var PPS = 56; /* timeline pixels per second */
var ed = { built: null, dur: 0, playing: false, raf: 0 };
var preview, scroller;

function mmss(s){
  s = Math.max(0, Math.floor(s || 0));
  return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
}
function setPlayIcon(){
  var b = $('edPlay');
  b.innerHTML = SVG(ed.playing ? 'pause' : 'play');
  b.setAttribute('aria-label', ed.playing ? 'Pause' : 'Play');
}
function updateTime(){ $('edCur').textContent = mmss(preview.currentTime); }

function openEditor(){
  var r = $('result');
  if (r.hidden) r.hidden = false; /* reopening from the tab bar; the observer calls back in */
  document.body.classList.add('editing');
  if (!$('edName').dataset.touched) $('edName').value = ($('title') && $('title').value) || 'New take';
  if (preview.currentSrc && ed.built !== preview.currentSrc) buildTimeline();
}
function closeEditor(){
  pause();
  $('exportSheet').hidden = true;
  document.body.classList.remove('editing');
  $('result').hidden = true;
}

function play(){
  if (ed.dur && preview.currentTime >= ed.dur - 0.05) preview.currentTime = 0;
  preview.play().then(function(){
    ed.playing = true; setPlayIcon();
    var step = function(){
      if (!ed.playing) return;
      scroller.scrollLeft = preview.currentTime * PPS; updateTime();
      ed.raf = requestAnimationFrame(step);
    };
    ed.raf = requestAnimationFrame(step);
  }).catch(function(){});
}
function pause(){
  if (!preview) return;
  preview.pause(); ed.playing = false; cancelAnimationFrame(ed.raf); setPlayIcon();
}

/* WebM from MediaRecorder often reports an Infinity duration until it is seeked to the end. */
function probeDuration(v){
  return new Promise(function(resolve){
    var finished = false;
    var done = function(d){ if (finished) return; finished = true; resolve(d); };
    var ok = function(){ return isFinite(v.duration) && v.duration > 0; };
    var go = function(){
      if (ok()) return done(v.duration);
      var onChange = function(){ if (ok()){ v.removeEventListener('durationchange', onChange); v.currentTime = 0; done(v.duration); } };
      v.addEventListener('durationchange', onChange);
      try { v.currentTime = 1e101; } catch (e) {}
    };
    if (v.readyState >= 1) go(); else v.addEventListener('loadedmetadata', go, { once: true });
    setTimeout(function(){ done(ok() ? v.duration : 0); }, 5000);
  });
}
function fallbackDuration(){
  var t = ($('timer').textContent || '0:00').split(':');
  return Math.max(1, (+t[0] || 0) * 60 + (+t[1] || 0));
}
function sizeCanvas(c, w, h){
  var dpr = Math.min(2, window.devicePixelRatio || 1);
  if (w * dpr > 8000) dpr = Math.max(0.5, 8000 / w);
  c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
  c.style.width = w + 'px'; c.style.height = h + 'px';
  var g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); return g;
}

async function buildTimeline(){
  var src = preview.currentSrc || preview.src; if (!src) return;
  ed.built = src;
  var probe = document.createElement('video');
  probe.muted = true; probe.playsInline = true; probe.setAttribute('playsinline', ''); probe.preload = 'auto'; probe.src = src;
  var d = await probeDuration(probe);
  if (ed.built !== src) return;
  ed.dur = d || fallbackDuration();
  $('edDur').textContent = mmss(ed.dur);
  layoutTimeline();
  drawRuler();
  drawFilmstrip(probe, src);
  drawWaveform(src);
}
function layoutTimeline(){
  var pad = scroller.clientWidth / 2, w = Math.max(40, ed.dur * PPS);
  var inner = $('tlInner');
  inner.style.width = (pad * 2 + w) + 'px';
  ['clipA', 'clipV'].forEach(function(id){ var c = $(id); c.style.left = pad + 'px'; c.style.width = w + 'px'; });
  $('edAdd').style.left = (pad + w + 8) + 'px';
  $('tlRuler').style.left = pad + 'px';
  scroller.scrollLeft = preview.currentTime * PPS;
}
function drawRuler(){
  var w = ed.dur * PPS + scroller.clientWidth / 2, g = sizeCanvas($('tlRuler'), w, 26);
  g.clearRect(0, 0, w, 26); g.fillStyle = '#8b93a1'; g.font = '500 12px ui-monospace,Menlo,monospace'; g.textAlign = 'center';
  for (var i = 0; i * PPS / 4 <= w; i++){
    var x = i * PPS / 4;
    if (i % 4 === 0){ if (i) g.fillText((i / 4) + 's', x, 11); }
    else { var h = i % 2 ? 6 : 10; g.fillRect(x - 0.75, 26 - h, 1.5, h); }
  }
}
function seekTo(v, t){
  return new Promise(function(resolve){
    var timer = setTimeout(resolve, 1500);
    v.addEventListener('seeked', function(){ clearTimeout(timer); resolve(); }, { once: true });
    try { v.currentTime = t; } catch (e) { clearTimeout(timer); resolve(); }
  });
}
async function drawFilmstrip(v, src){
  var w = Math.max(40, ed.dur * PPS), h = 56, g = sizeCanvas($('tlStrip'), w, h);
  g.fillStyle = '#2a2f38'; g.fillRect(0, 0, w, h);
  var cell = h * 9 / 16, n = Math.max(1, Math.min(36, Math.ceil(w / cell)));
  var slotW = w / n;
  try { await v.play(); v.pause(); } catch (e) {} /* iOS only decodes frames after a play() */
  for (var i = 0; i < n; i++){
    if (ed.built !== src) return;
    await seekTo(v, Math.min(ed.dur - 0.05, (i + 0.5) * ed.dur / n));
    if (!v.videoWidth) continue;
    var sw = v.videoWidth, sh = v.videoHeight, dr = slotW / h, sx = 0, sy = 0, sW = sw, sH = sh;
    if (sw / sh > dr){ sW = sh * dr; sx = (sw - sW) / 2; } else { sH = sw / dr; sy = (sh - sH) / 2; }
    try { g.drawImage(v, sx, sy, sW, sH, i * slotW, 0, slotW + 0.5, h); } catch (e) { return; }
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(Math.round((i + 1) * slotW) - 1, 0, 1, h);
  }
  v.removeAttribute('src'); v.load();
}
async function drawWaveform(src){
  var w = Math.max(40, ed.dur * PPS), h = 38, g = sizeCanvas($('tlWave'), w, h);
  g.clearRect(0, 0, w, h);
  var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  var ac;
  try {
    var buf = await (await fetch(src)).arrayBuffer();
    ac = new AC();
    var audio = await new Promise(function(res, rej){ var p = ac.decodeAudioData(buf, res, rej); if (p && p.catch) p.catch(rej); });
    if (ed.built !== src) return;
    var data = audio.getChannelData(0), bars = Math.floor(w / 3), per = Math.max(1, Math.floor(data.length / bars)), peaks = [], max = 0;
    for (var b = 0; b < bars; b++){
      var m = 0;
      for (var j = b * per, e = Math.min(data.length, j + per); j < e; j += 8){ var a = Math.abs(data[j]); if (a > m) m = a; }
      peaks.push(m); if (m > max) max = m;
    }
    if (max < 0.01) return; /* silent take: keep the plain bar */
    g.fillStyle = 'rgba(255,255,255,.28)';
    peaks.forEach(function(p, k){ var bh = Math.max(2, (p / max) * (h - 8)); g.fillRect(k * 3, h - bh, 2, bh); });
  } catch (e) { /* no audio track or codec the browser cannot decode: plain bar */ }
  finally { if (ac && ac.close) ac.close().catch(function(){}); }
}

function mountEditor(){
  preview = $('preview'); scroller = $('tlScroll');
  setPlayIcon();
  new MutationObserver(function(){
    if (!$('result').hidden){
      state.hasTake = true; syncTabbar();
      $('exportSheet').hidden = true;
      if (ed.built !== (preview.currentSrc || preview.src)) { ed.built = null; preview.currentTime = 0; }
      openEditor();
    }
  }).observe($('result'), { attributes: true, attributeFilter: ['hidden'] });
  preview.addEventListener('loadedmetadata', function(){ if (document.body.classList.contains('editing') && ed.built !== preview.currentSrc) buildTimeline(); });
  preview.addEventListener('ended', function(){ ed.playing = false; cancelAnimationFrame(ed.raf); setPlayIcon(); updateTime(); });
  preview.addEventListener('click', function(){ ed.playing ? pause() : play(); });
  $('edPlay').addEventListener('click', function(){ ed.playing ? pause() : play(); });
  scroller.addEventListener('scroll', function(){
    if (ed.playing || !ed.dur) return;
    var t = Math.min(ed.dur, scroller.scrollLeft / PPS);
    if (Math.abs(preview.currentTime - t) > 0.02) preview.currentTime = t;
    $('edCur').textContent = mmss(t);
  }, { passive: true });
  scroller.addEventListener('pointerdown', function(){ if (ed.playing) pause(); });
  scroller.addEventListener('touchstart', function(){ if (ed.playing) pause(); }, { passive: true });
  $('edMute').addEventListener('click', function(){
    preview.muted = !preview.muted;
    this.innerHTML = SVG(preview.muted ? 'muted' : 'sound');
    this.setAttribute('aria-pressed', String(preview.muted));
    this.setAttribute('aria-label', preview.muted ? 'Unmute original sound' : 'Mute original sound');
    $('clipA').classList.toggle('muted', preview.muted);
  });
  $('edClose').addEventListener('click', function(){ closeEditor(); showScreen('record'); });
  $('edAdd').addEventListener('click', function(){ closeEditor(); showScreen('record'); toast('Record a new take. It replaces the current one.'); });
  $('edNext').addEventListener('click', function(){ pause(); $('exportSheet').hidden = false; });
  $('sheetDone').addEventListener('click', function(){ $('exportSheet').hidden = true; });
  $('exportSheet').addEventListener('click', function(e){ if (e.target === this) this.hidden = true; });
  $('edName').addEventListener('input', function(){ this.dataset.touched = '1'; });
  $('edName').addEventListener('change', function(){
    var dl = $('dl'), name = this.value.trim(); if (!name || !dl.download) return;
    var ext = (dl.download.match(/\.\w+$/) || ['.mp4'])[0];
    dl.download = name.replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-').toLowerCase().slice(0, 40) + ext;
  });
  $('edTools').addEventListener('click', function(e){
    var b = e.target.closest('button'); if (!b) return;
    toast(b.dataset.tool + ' is coming soon. Your take is unchanged.');
  });
  window.addEventListener('resize', function(){ if (ed.dur) { layoutTimeline(); drawRuler(); } });
}

/* ---------- full-screen record mode ----------
   Tapping Record zooms the canvas to fill the screen (camera + template),
   turns the camera on if it is off, and drops back when the take stops. */
function mountRecordMode(){
  var btn = $('recBtn'), wasLive = false, guard = null;
  var exit = function(){ document.body.classList.remove('recmode'); clearTimeout(guard); };
  btn.addEventListener('click', function(){
    if (btn.classList.contains('live') || document.body.classList.contains('recmode')) return;
    document.body.classList.add('recmode');
    window.scrollTo(0, 0);
    if ($('camBtn').textContent.indexOf('Start') === 0) $('camBtn').click();
    /* recording never started (no MediaRecorder): don't strand the user */
    clearTimeout(guard);
    guard = setTimeout(function(){ if (!btn.classList.contains('live')) exit(); }, 6000);
  }, true);
  new MutationObserver(function(){
    var live = btn.classList.contains('live');
    if (live) clearTimeout(guard);
    if (wasLive && !live) exit();
    wasLive = live;
  }).observe(btn, { attributes: true, attributeFilter: ['class'] });
}

/* ---------- boot ---------- */
export function mountUI(){
  renderTiles(); renderCards();
  $('presets').addEventListener('click', function(e){
    var b = e.target.closest('button'); if (!b) return;
    state.current = b.textContent.trim(); renderCards();
  });
  $('searchBtn').addEventListener('click', function(){
    var s = $('templateSearch'), open = s.hidden;
    s.hidden = !open; this.setAttribute('aria-expanded', String(open));
    if (open) s.focus(); else { s.value = ''; state.query = ''; renderCards(); }
  });
  $('templateSearch').addEventListener('input', function(){ state.query = this.value; renderCards(); });
  $('goRecordBtn').addEventListener('click', function(){ showScreen('record'); });
  $('tabbar').addEventListener('click', function(e){
    var b = e.target.closest('button'); if (!b || b.disabled) return;
    showScreen(b.dataset.screen);
  });
  /* header shortcuts proxy the existing camera controls */
  $('topCamBtn').addEventListener('click', function(){ $('camBtn').click(); });
  $('topFlipBtn').addEventListener('click', function(){
    if ($('flipBtn').disabled) toast('Start the camera first.'); else $('flipBtn').click();
  });
  new MutationObserver(function(){
    var on = $('camBtn').textContent.indexOf('Stop') === 0;
    $('topCamBtn').setAttribute('aria-label', on ? 'Stop camera' : 'Start camera');
    $('topCamBtn').style.color = on ? 'var(--accent)' : '';
  }).observe($('camBtn'), { childList: true, characterData: true, subtree: true });
  mountRecordMode();
  mountEditor();
  showScreen('templates');
}
