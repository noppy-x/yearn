'use client';

import { useEffect } from 'react';

// ── MODULE-LEVEL STATE ─────────────────────────────────────────────────────
const state = {
  name: '',
  arch: null as { key: string; name: string } | null,
  tropes: [] as string[],
  voice: 'velvet',
  currentScreen: 0,
  isPlaying: false,
  progress: 0,
  totalSecs: 0,
  storyTitle: '',
  storyText: '',
  audioElement: null as HTMLAudioElement | null,
  audioBlobUrl: '',
  paywallPaused: false,
};

const SCREEN_ORDER = [0, 1, 2, 3, 4, 35, 5, 6, 7];

const LOADING_MSGS = [
  'Your story is being written...',
  'He\'s finding the words...',
  'The pages are turning...',
  'He\'s ready for you.',
];

let loadingMsgTimer: ReturnType<typeof setInterval> | null = null;
let loadingAutoTimer: ReturnType<typeof setTimeout> | null = null;
let loadingApiDone    = false;
let loadingLastShown  = false;

// ── HELPERS ────────────────────────────────────────────────────────────────
function qs<T extends Element>(sel: string, root: Element | Document = document): T {
  return root.querySelector<T>(sel)!;
}
function id<T extends HTMLElement>(elemId: string): T {
  return document.getElementById(elemId) as T;
}

// ── LOADING + API CALL ─────────────────────────────────────────────────────
function tryAdvanceFromLoading() {
  if (loadingApiDone && loadingLastShown && state.currentScreen === 5) go(6);
}

async function startLoading() {
  loadingApiDone   = false;
  loadingLastShown = false;

  let idx = 0;
  const el = id('loading-msg');
  el.style.opacity = '1';
  el.textContent = LOADING_MSGS[0];

  loadingMsgTimer = setInterval(() => {
    if (idx >= LOADING_MSGS.length - 1) return;
    el.style.opacity = '0';
    setTimeout(() => {
      idx++;
      el.textContent = LOADING_MSGS[idx];
      el.style.opacity = '1';
      if (idx === LOADING_MSGS.length - 1) {
        loadingLastShown = true;
        tryAdvanceFromLoading();
      }
    }, 400);
  }, 3000);

  // Hard fallback if API stalls far beyond last message
  loadingAutoTimer = setTimeout(() => { if (state.currentScreen === 5) go(6); }, 45000);

  try {
    const detail = id<HTMLTextAreaElement>('detail-input')?.value ?? '';
    const res = await fetch('/api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: state.name, archetype: state.arch?.name ?? '', tropes: state.tropes, detail }),
    });
    if (res.ok) {
      const data = await res.json();
      console.log('[/api/generate] response:', data);
      const { title, story } = data;
      if (title) state.storyTitle = title;
      if (story) { state.storyText = story; renderStory(story, title); startNarration(story, state.voice); }
    } else {
      console.error('[/api/generate] error:', res.status, await res.text());
    }
  } catch (err) {
    console.error('Generation error:', err);
  }

  loadingApiDone = true;
  tryAdvanceFromLoading();
}

function stopLoading() {
  if (loadingMsgTimer) { clearInterval(loadingMsgTimer); loadingMsgTimer = null; }
  if (loadingAutoTimer) { clearTimeout(loadingAutoTimer); loadingAutoTimer = null; }
}

// ── NARRATION ──────────────────────────────────────────────────────────────
async function startNarration(story: string, voice: string) {
  try {
    console.log('[startNarration] fetching audio | voice:', voice, '| story length:', story.length);
    const res = await fetch('/api/narrate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ story, voice }),
    });
    console.log('[startNarration] response status:', res.status);
    if (!res.ok) {
      const err = await res.text();
      console.error('[startNarration] error:', err);
      return;
    }

    const blob = await res.blob();
    console.log('[startNarration] blob size:', blob.size, 'type:', blob.type);

    // Revoke previous blob URL to free memory
    if (state.audioBlobUrl) URL.revokeObjectURL(state.audioBlobUrl);
    state.audioBlobUrl = URL.createObjectURL(blob);

    // Reuse primed element if user already pressed play, else create fresh
    if (!state.audioElement) state.audioElement = new Audio();
    const audio = state.audioElement;
    audio.src = state.audioBlobUrl;
    audio.load(); // required after setting src on a primed element

    // If user already pressed play, play now — element is user-gesture primed
    if (state.isPlaying) {
      audio.play().catch((e) => {
        console.error('[startNarration] play() failed:', e);
        state.isPlaying = false;
        setPlayIcon(false);
      });
    }

    audio.onloadedmetadata = () => {
      state.totalSecs = Math.floor(audio.duration) || 0;
      const totalEl = document.querySelector<HTMLElement>('.audio-time.right');
      if (totalEl) totalEl.textContent = formatTime(state.totalSecs);
    };

    audio.ontimeupdate = () => {
      if (audio.duration) setProgress(audio.currentTime / audio.duration);
      // Auto-pause at 2 minutes on the free preview screen
      if (state.currentScreen === 6 && audio.currentTime >= 120 && !audio.paused) {
        audio.pause();
        state.isPlaying    = false;
        state.paywallPaused = true;
        setPlayIcon(false);
      }
    };

    audio.onended = () => {
      state.isPlaying = false;
      const icon = id('play-icon');
      if (icon) {
        icon.innerHTML = '<polygon points="5 3 19 12 5 21 5 3"/>';
        icon.setAttribute('fill', 'currentColor');
        icon.setAttribute('stroke', 'none');
      }
    };
  } catch (err) {
    console.error('Narration error:', err);
  }
}

function resetAudio() {
  if (state.audioElement) { state.audioElement.pause(); state.audioElement.src = ''; }
  if (state.audioBlobUrl) { URL.revokeObjectURL(state.audioBlobUrl); state.audioBlobUrl = ''; }
  state.audioElement  = null;
  state.paywallPaused = false;
  state.totalSecs     = 0;
  setProgress(0);
}

function resetAllState() {
  resetAudio();
  state.name       = '';
  state.arch       = null;
  state.tropes     = [];
  state.voice      = 'velvet';
  state.storyTitle = '';
  state.storyText  = '';

  // Clear DOM selections
  document.querySelectorAll('.arch-card').forEach((c) => c.classList.remove('selected'));
  document.querySelectorAll('.trope-row').forEach((r) => r.classList.remove('selected'));
  document.querySelectorAll('.voice-card').forEach((c, i) => {
    c.classList.remove('selected', 'previewing');
    if (i === 0) c.classList.add('selected');
  });

  const nameInput = id<HTMLInputElement>('name-input');
  if (nameInput) nameInput.value = '';

  const detailInput = id<HTMLTextAreaElement>('detail-input');
  if (detailInput) detailInput.value = '';

  const disable = (btnId: string) => {
    const btn = id<HTMLButtonElement>(btnId);
    if (btn) { btn.disabled = true; btn.style.opacity = '0.35'; btn.style.cursor = 'not-allowed'; }
  };
  disable('name-continue');
  disable('arch-continue');
  disable('trope-continue');
}

function renderStory(storyText: string, title?: string) {
  console.log('[renderStory] raw length:', storyText.length, '| first 120 chars:', storyText.slice(0, 120));

  // Add story-p class to every <p> tag (handles any whitespace/attribute variants)
  const styled = storyText.replace(/<p(\s[^>]*)?>/gi, '<p$1 class="story-p">');

  // Extract individual <p>…</p> blocks for the 400-word preview
  const paraMatches = [...storyText.matchAll(/<p[\s\S]*?<\/p>/gi)];
  console.log('[renderStory] paraMatches count:', paraMatches.length);

  let wordCount = 0;
  const previewParas: string[] = [];
  for (const m of paraMatches) {
    previewParas.push(m[0].replace(/<p(\s[^>]*)?>/i, '<p$1 class="story-p">'));
    wordCount += m[0].replace(/<[^>]+>/g, '').split(/\s+/).filter(Boolean).length;
    if (wordCount >= 400) break;
  }

  const previewHtml = previewParas.length
    ? previewParas.join('') + '<div class="story-fade"></div>'
    : `<p class="story-p">${storyText.replace(/<[^>]+>/g, '').slice(0, 2000)}</p><div class="story-fade"></div>`;

  const s6Body = document.querySelector('#s6-right .story-body');
  console.log('[renderStory] s6Body found:', !!s6Body, '| previewWords:', wordCount, '| previewParas:', previewParas.length);
  if (s6Body) s6Body.innerHTML = previewHtml;

  const s7Body = document.querySelector('#s7-right .story-body');
  console.log('[renderStory] s7Body found:', !!s7Body);
  if (s7Body) s7Body.innerHTML = styled || `<p class="story-p">${storyText}</p>`;

  if (title) document.querySelectorAll('.cover-title').forEach((el) => { (el as HTMLElement).textContent = title; });

  const totalWords = storyText.replace(/<[^>]+>/g, '').split(/\s+/).length;
  const listenMin = Math.round(totalWords / 150);
  document.querySelectorAll('.cover-byline').forEach((el) => {
    (el as HTMLElement).textContent = `Generated for you · ${listenMin} min listen`;
  });
}

// ── NAVIGATION ─────────────────────────────────────────────────────────────
function go(screenId: number) {
  const current = id('s' + state.currentScreen);
  const next    = id('s' + screenId);
  const bar     = id('audio-bar');
  if (!current || !next || !bar) return;

  if (state.currentScreen === 5) stopLoading();

  const isForward = SCREEN_ORDER.indexOf(screenId) > SCREEN_ORDER.indexOf(state.currentScreen);
  current.classList.add(isForward ? 'exit-left' : '');
  current.classList.remove('active');

  next.scrollTop = 0;
  id('s6-right')?.scrollTo(0, 0);
  id('s7-right')?.scrollTo(0, 0);

  requestAnimationFrame(() => {
    next.classList.add('active');
    next.classList.remove('exit-left');
    current.classList.remove('exit-left');
  });

  state.currentScreen = screenId;

  if (screenId === 4)  updateSummary();
  if (screenId === 5)  { updateAllCovers(); setTimeout(startLoading, 420); }
  if (screenId === 6 || screenId === 7) updateAllCovers();

  // Unlock: resume audio from where the paywall paused it
  if (screenId === 7 && state.audioElement && state.paywallPaused) {
    state.paywallPaused = false;
    state.isPlaying     = true;
    setPlayIcon(true);
    state.audioElement.play().catch(console.error);
  }

  const onPlayer = screenId === 6 || screenId === 7;
  bar.classList.toggle('visible', onPlayer);
  bar.classList.toggle('locked',  screenId === 6);

  if (!onPlayer) {
    state.isPlaying = false;
    state.audioElement?.pause();
    const icon = id('play-icon');
    if (icon) {
      icon.innerHTML = '<polygon points="5 3 19 12 5 21 5 3"/>';
      icon.setAttribute('fill', 'currentColor');
      icon.setAttribute('stroke', 'none');
    }
  }

  if (screenId === 0) resetAllState();
}

// ── ARCHETYPE ──────────────────────────────────────────────────────────────
function pickArch(card: HTMLElement, key: string, name: string) {
  document.querySelectorAll('.arch-card').forEach((c) => c.classList.remove('selected'));
  card.classList.add('selected');
  state.arch = { key, name };
  const btn = id<HTMLButtonElement>('arch-continue');
  btn.disabled = false;
  btn.style.opacity = '1';
  btn.style.cursor = 'pointer';
}

// ── TROPES ─────────────────────────────────────────────────────────────────
function pickTrope(row: HTMLElement) {
  const trope = row.dataset.trope!;
  const idx   = state.tropes.indexOf(trope);
  if (idx > -1) {
    state.tropes.splice(idx, 1);
    row.classList.remove('selected');
  } else {
    if (state.tropes.length >= 3) {
      const oldest = state.tropes.shift()!;
      document.querySelectorAll<HTMLElement>('.trope-row').forEach((r) => {
        if (r.dataset.trope === oldest) r.classList.remove('selected');
      });
    }
    state.tropes.push(trope);
    row.classList.add('selected');
  }
  const btn = id<HTMLButtonElement>('trope-continue');
  if (state.tropes.length > 0) {
    btn.disabled = false; btn.style.opacity = '1'; btn.style.cursor = 'pointer';
  } else {
    btn.disabled = true;  btn.style.opacity = '0.35'; btn.style.cursor = 'not-allowed';
  }
}

// ── SUMMARY ────────────────────────────────────────────────────────────────
function updateSummary() {
  const container = id('chips-container');
  if (!container) return;
  const items = [
    ...(state.name ? [state.name] : []),
    ...(state.arch ? [state.arch.name] : []),
    ...state.tropes,
  ];
  container.innerHTML = items.length
    ? items.map((t) => `<span class="chip">${t}</span>`).join('')
    : '<span class="chip-empty">Nothing chosen yet.</span>';
}

// ── VOICE ──────────────────────────────────────────────────────────────────
function pickVoice(card: HTMLElement, key: string) {
  document.querySelectorAll('.voice-card').forEach((c) => {
    c.classList.remove('selected', 'previewing');
    const icon = c.querySelector('.vp-icon');
    if (icon) icon.innerHTML = '<polygon points="5 3 19 12 5 21 5 3"/>';
  });
  card.classList.add('selected');
  state.voice = key;
}

function previewVoice(btn: HTMLElement, e: Event) {
  e.stopPropagation();
  const card     = btn.closest('.voice-card') as HTMLElement;
  const wasPlaying = card.classList.contains('previewing');
  document.querySelectorAll('.voice-card').forEach((c) => {
    c.classList.remove('previewing');
    const icon = c.querySelector('.vp-icon');
    if (icon) icon.innerHTML = '<polygon points="5 3 19 12 5 21 5 3"/>';
  });
  pickVoice(card, card.dataset.voice!);
  if (!wasPlaying) {
    card.classList.add('previewing');
    const icon = btn.querySelector('.vp-icon');
    if (icon) icon.innerHTML = '<rect x="6" y="4" width="3" height="14"/><rect x="13" y="4" width="3" height="14"/>';
  }
}

// ── COVERS ─────────────────────────────────────────────────────────────────
function updateAllCovers() {
  if (!state.arch) return;
  const src = '/images/' + state.arch.key + '.png';
  const tag = [state.arch.name, ...state.tropes.slice(0, 2)].join(' · ');

  const lp = id<HTMLImageElement>('loading-portrait');
  if (lp) { lp.src = src; lp.alt = state.arch.name; }

  const img6 = id<HTMLImageElement>('cover-img-6');
  if (img6) { img6.src = src; img6.alt = state.arch.name; }
  const tag6 = id('cover-tag-6');
  if (tag6) tag6.textContent = tag;

  const img7 = id<HTMLImageElement>('cover-img-7');
  if (img7) { img7.src = src; img7.alt = state.arch.name; }
  const tag7 = id('cover-tag-7');
  if (tag7) tag7.textContent = tag;
}

// ── AUDIO ──────────────────────────────────────────────────────────────────
function formatTime(secs: number) {
  return Math.floor(secs / 60) + ':' + String(Math.floor(secs % 60)).padStart(2, '0');
}
function setProgress(p: number) {
  state.progress = Math.max(0, Math.min(1, p));
  const fill = id('audio-fill');
  const cur  = id('audio-current');
  if (fill) fill.style.width = state.progress * 100 + '%';
  if (cur)  cur.textContent  = formatTime(state.progress * state.totalSecs);
}
function setPlayIcon(playing: boolean) {
  const icon = id('play-icon');
  if (!icon) return;
  icon.innerHTML = playing
    ? '<rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/>'
    : '<polygon points="5 3 19 12 5 21 5 3"/>';
  icon.setAttribute('fill', 'currentColor');
  icon.setAttribute('stroke', 'none');
}

function togglePlay() {
  state.isPlaying = !state.isPlaying;
  setPlayIcon(state.isPlaying);

  if (state.audioElement && state.audioElement.src) {
    // Audio is ready — play or pause directly
    if (state.isPlaying) {
      state.audioElement.play().catch((e) => {
        console.error('[togglePlay] play() failed:', e);
        state.isPlaying = false;
        setPlayIcon(false);
      });
    } else {
      state.audioElement.pause();
    }
  } else if (state.isPlaying) {
    // Audio not ready yet — create and prime the element inside this user gesture
    // so the browser grants autoplay permission for when the blob arrives
    if (!state.audioElement) state.audioElement = new Audio();
    state.audioElement.play().catch(() => {
      // Expected: no src yet. The gesture is now captured by the element.
    });
  }
}
function skipBack() {
  const audio = state.audioElement;
  if (audio) audio.currentTime = Math.max(0, audio.currentTime - 15);
  else setProgress(state.progress - 15 / (state.totalSecs || 1));
}
function skipFwd() {
  const audio = state.audioElement;
  if (audio) audio.currentTime = Math.min(audio.duration || 0, audio.currentTime + 15);
  else setProgress(state.progress + 15 / (state.totalSecs || 1));
}
function skipToStart() {
  if (state.audioElement) state.audioElement.currentTime = 0;
  else setProgress(0);
}
function skipToEnd() {
  const audio = state.audioElement;
  if (audio) audio.currentTime = audio.duration || 0;
  else setProgress(1);
}

// ── WIRE UP ALL HANDLERS (called once after mount) ─────────────────────────
function setupHandlers() {
  const ARCHETYPES: [string, string][] = [
    ['fae-lord',      'The Fae Lord'],
    ['cursed-prince', 'The Cursed Prince'],
    ['shadow-wraith', 'The Shadow Wraith'],
    ['dark-warlock',  'The Dark Warlock'],
    ['fallen-god',    'The Fallen God'],
    ['immortal',      'The Immortal'],
  ];

  // S0 Hero
  qs<HTMLButtonElement>('#s0 .btn-crimson').onclick = () => go(1);

  // S1 Name Input
  const nameInput   = id<HTMLInputElement>('name-input');
  const nameContinue = id<HTMLButtonElement>('name-continue');
  qs<HTMLButtonElement>('#s1 .back-btn').onclick = () => go(0);
  nameInput.oninput = () => {
    state.name = nameInput.value.trim();
    const has = state.name.length > 0;
    nameContinue.disabled       = !has;
    nameContinue.style.opacity  = has ? '1' : '0.35';
    nameContinue.style.cursor   = has ? 'pointer' : 'not-allowed';
  };
  nameContinue.onclick = () => go(2);

  // S2 Archetype
  qs<HTMLButtonElement>('#s2 .back-btn').onclick = () => go(1);
  document.querySelectorAll<HTMLElement>('.arch-card').forEach((card, i) => {
    card.onclick = () => pickArch(card, ARCHETYPES[i][0], ARCHETYPES[i][1]);
  });
  id('arch-continue').onclick = () => go(3);

  // S3 Tropes
  qs<HTMLButtonElement>('#s3 .back-btn').onclick = () => go(2);
  document.querySelectorAll<HTMLElement>('.trope-row').forEach((row) => {
    row.onclick = () => pickTrope(row);
  });
  id('trope-continue').onclick = () => go(4);

  // S4 Detail
  qs<HTMLButtonElement>('#s4 .back-btn').onclick = () => go(3);
  qs<HTMLButtonElement>('#s4 .btn-crimson').onclick = () => go(35);

  // S35 Voice
  qs<HTMLButtonElement>('#s35 .back-btn').onclick = () => go(4);
  document.querySelectorAll<HTMLElement>('.voice-card').forEach((card) => {
    card.onclick = () => pickVoice(card, card.dataset.voice!);
  });
  document.querySelectorAll<HTMLElement>('.voice-play-btn').forEach((btn) => {
    btn.onclick = (e) => previewVoice(btn, e);
  });
  qs<HTMLButtonElement>('#s35 .btn-crimson').onclick = () => go(5);

  // S6 Player / paywall
  document.querySelectorAll<HTMLElement>('.cover-new-story').forEach((btn) => {
    btn.onclick = () => go(0);
  });
  qs<HTMLButtonElement>('.paywall-card .btn-crimson').onclick = async () => {
    const btn = qs<HTMLButtonElement>('.paywall-card .btn-crimson');
    const original = btn.textContent ?? '';
    btn.disabled = true;
    btn.textContent = 'Redirecting…';
    try {
      const res = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      const { checkoutUrl, error } = await res.json();
      if (checkoutUrl) {
        window.location.href = checkoutUrl;
      } else {
        console.error('[checkout]', error);
        btn.disabled = false;
        btn.textContent = original;
      }
    } catch (err) {
      console.error('[checkout]', err);
      btn.disabled = false;
      btn.textContent = original;
    }
  };

  // Audio bar
  id('audio-track').onclick = (e: MouseEvent) => {
    const track = id('audio-track');
    const rect  = track.getBoundingClientRect();
    const p = (e.clientX - rect.left) / rect.width;
    setProgress(p);
    if (state.audioElement) state.audioElement.currentTime = p * (state.audioElement.duration || 0);
  };
  const controls = document.querySelectorAll<HTMLButtonElement>('.audio-controls .audio-btn');
  // Order: skip-start, skip-back, play, skip-fwd, skip-end
  if (controls[0]) controls[0].onclick = skipToStart;
  if (controls[1]) controls[1].onclick = skipBack;
  if (controls[2]) controls[2].onclick = togglePlay;
  if (controls[3]) controls[3].onclick = skipFwd;
  if (controls[4]) controls[4].onclick = skipToEnd;
}

// ── COMPONENT ──────────────────────────────────────────────────────────────
export default function YearnApp() {
  useEffect(() => {
    setupHandlers();
    if (new URLSearchParams(window.location.search).get('unlocked') === '1') {
      window.history.replaceState({}, '', window.location.pathname);
      go(7);
    }
  }, []);

  return (
    <div id="app">

      {/* ══ SCREEN 0 — HERO ══ */}
      <div className="screen active" id="s0">
        <div className="hero-bg"></div>
        <div className="hero-content">
          <div className="hero-top">
            <div className="wordmark">Yearn<span>.</span></div>
          </div>
          <div className="hero-center">
            <div className="hero-eyebrow">Dark romantasy · AI narrated</div>
            <h1 className="hero-title">
              Your story.<br />
              <em>His voice.</em><br />
              Your longing.
            </h1>
            <div className="hero-rule"></div>
            <p className="hero-subtitle">
              A dark romantasy written for you, narrated just for you. All you have to do is choose.
            </p>
            <button className="btn-crimson" style={{ maxWidth: '280px' }}>Enter your story.</button>
          </div>
          <div className="hero-footer">First 2 minutes free · No account needed</div>
        </div>
      </div>

      {/* ══ SCREEN 1 — NAME INPUT ══ */}
      <div className="screen" id="s1">
        <div className="screen-inner screen-narrow">
          <div className="screen-nav">
            <button className="back-btn">
              <svg viewBox="0 0 24 24"><polyline points="15 18 9 12 15 6" /></svg>
              Back
            </button>
            <div className="step-dots">
              <span className="dot active"></span><span className="dot"></span>
              <span className="dot"></span><span className="dot"></span>
            </div>
            <div className="wordmark">Yearn<span>.</span></div>
          </div>
          <h2 className="screen-headline">This story is<br /><em>yours.</em></h2>
          <p className="screen-subtext">Every story needs a heroine.</p>
          <div className="name-wrap">
            <input
              className="name-input"
              id="name-input"
              type="text"
              placeholder="your name"
              autoComplete="off"
            />
          </div>
          <div className="sticky-cta">
            <button className="btn-crimson" id="name-continue" disabled style={{ opacity: 0.35, cursor: 'not-allowed' }}>
              Continue
            </button>
          </div>
        </div>
      </div>

      {/* ══ SCREEN 2 — ARCHETYPE PICKER ══ */}
      <div className="screen" id="s2">
        <div className="screen-inner">
          <div className="screen-nav">
            <button className="back-btn">
              <svg viewBox="0 0 24 24"><polyline points="15 18 9 12 15 6" /></svg>
              Back
            </button>
            <div className="step-dots">
              <span className="dot"></span><span className="dot active"></span>
              <span className="dot"></span><span className="dot"></span>
            </div>
            <div className="wordmark">Yearn<span>.</span></div>
          </div>
          <h2 className="screen-headline">Who are you<br /><em>drawn to?</em></h2>
          <p className="screen-subtext">Choose the archetype at the centre of your story.</p>
          <div className="arch-grid">
            {([
              ['fae-lord',      'The Fae Lord'],
              ['cursed-prince', 'The Cursed Prince'],
              ['shadow-wraith', 'The Shadow Wraith'],
              ['dark-warlock',  'The Dark Warlock'],
              ['fallen-god',    'The Fallen God'],
              ['immortal',      'The Immortal'],
            ] as const).map(([key, name]) => (
              <div key={key} className="arch-card">
                <img src={`/images/${key}.png`} alt={name} />
                <div className="arch-overlay"></div>
                <div className="arch-label">{name}</div>
                <div className="arch-check">
                  <svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12" /></svg>
                </div>
              </div>
            ))}
          </div>
          <div className="sticky-cta">
            <button className="btn-crimson" id="arch-continue" disabled style={{ opacity: 0.35, cursor: 'not-allowed' }}>
              Continue
            </button>
          </div>
        </div>
      </div>

      {/* ══ SCREEN 3 — TROPE PICKER ══ */}
      <div className="screen" id="s3">
        <div className="screen-inner screen-narrow">
          <div className="screen-nav">
            <button className="back-btn">
              <svg viewBox="0 0 24 24"><polyline points="15 18 9 12 15 6" /></svg>
              Back
            </button>
            <div className="step-dots">
              <span className="dot"></span><span className="dot"></span>
              <span className="dot active"></span><span className="dot"></span>
            </div>
            <div className="wordmark">Yearn<span>.</span></div>
          </div>
          <h2 className="screen-headline">What does<br /><em>your heart crave?</em></h2>
          <p className="screen-subtext">Choose up to three tropes. They&apos;ll shape the tension.</p>
          <div className="trope-list">
            {([
              ['ti-swords', 'Enemies to Lovers',  'Hatred that curdles into something far more dangerous.'],
              ['ti-eye',    "He's Been Watching",  'She had no idea. He had always known.'],
              ['ti-lock',   'Forbidden Bargain',   'The price seemed small. It never is.'],
              ['ti-heart',  'Fated Mates',          'The universe chose. Neither of them asked.'],
              ['ti-flame',  'Slow Burn',            'Every almost-touch is its own kind of agony.'],
              ['ti-shield', 'Touch Her and Die',    'He is possessive in ways that should not feel like safety.'],
            ] as const).map(([icon, name, desc]) => (
              <div key={name} className="trope-row" data-trope={name}>
                <div className="trope-icon"><i className={`ti ${icon}`}></i></div>
                <div className="trope-info">
                  <div className="trope-name">{name}</div>
                  <div className="trope-desc">{desc}</div>
                </div>
                <div className="trope-check">
                  <svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12" /></svg>
                </div>
              </div>
            ))}
          </div>
          <div className="sticky-cta">
            <button className="btn-crimson" id="trope-continue" disabled style={{ opacity: 0.35, cursor: 'not-allowed' }}>
              Continue
            </button>
          </div>
        </div>
      </div>

      {/* ══ SCREEN 4 — DETAIL INPUT ══ */}
      <div className="screen" id="s4">
        <div className="screen-inner screen-narrow">
          <div className="screen-nav">
            <button className="back-btn">
              <svg viewBox="0 0 24 24"><polyline points="15 18 9 12 15 6" /></svg>
              Back
            </button>
            <div className="step-dots">
              <span className="dot"></span><span className="dot"></span>
              <span className="dot"></span><span className="dot active"></span>
            </div>
            <div className="wordmark">Yearn<span>.</span></div>
          </div>
          <h2 className="screen-headline">One last<br /><em>whisper.</em></h2>
          <p className="screen-subtext">Add a detail — or leave it to fate.</p>
          <div className="summary-box">
            <div className="summary-label">Your story so far</div>
            <div className="chips" id="chips-container">
              <span className="chip-empty">Nothing chosen yet.</span>
            </div>
          </div>
          <textarea
            className="detail-textarea"
            id="detail-input"
            rows={5}
            placeholder="she doesn't know he's been watching her for centuries... he left a thornrose on her windowsill every new moon..."
          />
          <p className="detail-hint">
            &ldquo;The best stories begin with the things you can&apos;t say out loud.&rdquo;
          </p>
          <div className="sticky-cta" style={{ paddingTop: 0 }}>
            <button className="btn-crimson">Continue</button>
          </div>
        </div>
      </div>

      {/* ══ SCREEN 3.5 — VOICE SELECTOR ══ */}
      <div className="screen" id="s35">
        <div className="screen-inner screen-narrow">
          <div className="screen-nav">
            <button className="back-btn">
              <svg viewBox="0 0 24 24"><polyline points="15 18 9 12 15 6" /></svg>
              Back
            </button>
            <div className="wordmark">Yearn<span>.</span></div>
          </div>
          <h2 className="screen-headline">Who tells<br /><em>your story?</em></h2>
          <p className="screen-subtext">Choose the voice that narrates your dark romantasy.</p>
          <div className="voice-list">
            {([
              ['velvet', 'The Velvet Narrator', 'Deep, slow, intimate. He reads to you like a secret.'],
              ['raw',    'The Raw Narrator',    'Rough, low, breathless. He tells it like a confession.'],
              ['cold',   'The Cold Narrator',   'Crisp, controlled, aristocratic. He never raises his voice.'],
            ] as const).map(([key, name, desc], i) => (
              <div key={key} className={`voice-card${i === 0 ? ' selected' : ''}`} data-voice={key}>
                <button className="voice-play-btn" aria-label={`Preview ${name}`} style={{ display: 'none' }}>
                  <svg className="vp-icon" viewBox="0 0 24 24" fill="currentColor" stroke="none">
                    <polygon points="5 3 19 12 5 21 5 3" />
                  </svg>
                </button>
                <div className="voice-info">
                  <div className="voice-name">{name}</div>
                  <div className="voice-desc">{desc}</div>
                </div>
                <div className="voice-radio">
                  <svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12" /></svg>
                </div>
              </div>
            ))}
          </div>
          <div className="sticky-cta" style={{ paddingTop: 0 }}>
            <button className="btn-crimson">Weave my story</button>
          </div>
        </div>
      </div>

      {/* ══ SCREEN 5 — GENERATION LOADING ══ */}
      <div className="screen" id="s5">
        <div className="loading-wrap">
          <p className="loading-headline">Close your eyes.</p>
          <div className="loading-portrait-wrap">
            <img className="loading-portrait" id="loading-portrait" src="/images/fae-lord.png" alt="" />
          </div>
          <p className="loading-msg" id="loading-msg">Your story is being written...</p>
          <p className="loading-hint">Great stories take a moment. Yours will be ready in about a minute.</p>
        </div>
      </div>

      {/* ══ SCREEN 6 — PLAYER / FREE PREVIEW ══ */}
      <div className="screen" id="s6">
        <div className="player-layout">
          <div className="player-left">
            <img className="cover-img" id="cover-img-6" src="/images/fae-lord.png" alt="Story cover" />
            <div className="cover-overlay"></div>
            <div className="cover-nav-row">
              <div className="wordmark" style={{ fontSize: '13px' }}>Yearn<span>.</span></div>
            </div>
            <div className="cover-meta">
              <div className="cover-byline">Generated for you · 14 min listen</div>
            </div>
          </div>
          <div className="player-right" id="s6-right">
            <div className="player-nav">
              <button className="cover-new-story player-nav-new">← New story</button>
            </div>
            <div className="player-meta">
              <div className="cover-tag" id="cover-tag-6">The Fae Lord · Enemies to Lovers</div>
              <div className="cover-title">The Court of <em>Unspoken Things</em></div>
            </div>
            <div className="story-body">
              <p className="story-p"><strong>She had been warned about the Fae Lord of the Thornwood.</strong> Every elder in the village had carved that warning into her childhood like a scar — do not look at his court, do not accept his fruit, do not let his name rest too long on your tongue.</p>
              <p className="story-p"><strong>Maren had done all three before her seventeenth winter.</strong></p>
              <p className="story-p">Now, a decade later, she stood at the border of his forest with a debt she had not made and a name she could not stop saying. The trees did not behave like trees. They leaned. They listened.</p>
              <p className="story-p">She was not afraid. She was, however, <strong>furious</strong> — which her mother had always said amounted to the same thing.</p>
              <div className="story-fade"></div>
            </div>
            <div className="paywall-card">
              <div className="paywall-eyebrow">Your preview has ended</div>
              <div className="paywall-title">Don&apos;t leave her<br />at the border.</div>
              <p className="paywall-subtitle">Unlock the full 14-minute story and hear how this ends.</p>
              <button className="btn-crimson" style={{ borderRadius: '4px' }}>Unlock this story — €2.49</button>
              <p className="paywall-alt">or <span>€7.99 / month</span> for unlimited stories</p>
            </div>
          </div>
        </div>
      </div>

      {/* ══ SCREEN 7 — UNLOCKED FULL STORY ══ */}
      <div className="screen" id="s7">
        <div className="player-layout">
          <div className="player-left">
            <img className="cover-img" id="cover-img-7" src="/images/fae-lord.png" alt="Story cover" />
            <div className="cover-overlay"></div>
            <div className="cover-nav-row">
              <div className="wordmark" style={{ fontSize: '13px' }}>Yearn<span>.</span></div>
            </div>
            <div className="cover-meta">
              <div className="cover-byline">Generated for you · 14 min listen</div>
              <div className="unlocked-badge">
                <svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12" /></svg>
                Unlocked
              </div>
            </div>
          </div>
          <div className="player-right" id="s7-right">
            <div className="player-nav">
              <button className="cover-new-story player-nav-new">← New story</button>
            </div>
            <div className="player-meta">
              <div className="cover-tag" id="cover-tag-7">The Fae Lord · Enemies to Lovers</div>
              <div className="cover-title">The Court of <em>Unspoken Things</em></div>
            </div>
            <div className="story-body">
              <p className="story-p"><strong>She had been warned about the Fae Lord of the Thornwood.</strong> Every elder in the village had carved that warning into her childhood like a scar — do not look at his court, do not accept his fruit, do not let his name rest too long on your tongue.</p>
              <p className="story-p"><strong>Maren had done all three before her seventeenth winter.</strong></p>
              <p className="story-p">Now, a decade later, she stood at the border of his forest with a debt she had not made and a name she could not stop saying. The trees did not behave like trees. They leaned. They listened.</p>
              <p className="story-p">She was not afraid. She was, however, <strong>furious</strong> — which her mother had always said amounted to the same thing.</p>
              <p className="story-p">The Fae Lord stepped from the shadow of the oldest oak as though he had been part of it. He wore no crown. He needed none. Power did not require announcement — it simply occupied space, the way cold did, the way dark did, the way he did.</p>
              <p className="story-p">&ldquo;You came back,&rdquo; he said. Not a question. Never a question from him.</p>
              <p className="story-p">Maren lifted her chin. <strong>&ldquo;The debt isn&apos;t mine to carry.&rdquo;</strong> Her voice only shook a little. She counted that as a victory.</p>
              <p className="story-p">Something moved in his expression — not quite amusement, not quite hunger, but something that lived in the country between them. &ldquo;No,&rdquo; he agreed softly. &ldquo;It was your grandmother&apos;s. But you came anyway.&rdquo; He tilted his head, studying her the way old things studied mortal ones: <strong>with patience that felt like its own kind of threat.</strong> &ldquo;Why?&rdquo;</p>
              <p className="story-p">She had rehearsed this answer for three days. She had it perfect. Every word measured, every inflection correct. She opened her mouth.</p>
              <p className="story-p">What came out was the truth.</p>
              <p className="story-p">&ldquo;Because I wanted to see you again.&rdquo;</p>
              <p className="story-p">The forest went very still. Even the light seemed to hold its breath. And the Fae Lord of the Thornwood — who had not been surprised by anything in four hundred years — went quiet in a way that was different from his usual silence. <strong>Softer. More dangerous.</strong></p>
              <p className="story-p">He crossed the distance between them in three steps that felt like falling.</p>
            </div>
          </div>
        </div>
      </div>

      {/* ══ SHARED AUDIO BAR ══ */}
      <div className="audio-bar locked" id="audio-bar">
        <div className="audio-inner">
          <div className="audio-progress-row">
            <span className="audio-time" id="audio-current">1:52</span>
            <div className="audio-track" id="audio-track">
              <div className="audio-fill" id="audio-fill"></div>
            </div>
            <span className="audio-time right">14:00</span>
            <span className="audio-preview">free preview</span>
          </div>
          <div className="audio-controls">
            <button className="audio-btn" title="Skip to start">
              <svg viewBox="0 0 24 24"><polygon points="19 20 9 12 19 4 19 20" /><line x1="5" y1="19" x2="5" y2="5" /></svg>
            </button>
            <div className="audio-skip-wrap">
              <button className="audio-btn" title="-15s">
                <svg viewBox="0 0 24 24"><polyline points="1 4 1 10 7 10" /><path d="M3.51 15a9 9 0 1 0 .49-3.45" /></svg>
              </button>
              <div className="audio-skip-label">15</div>
            </div>
            <button className="audio-btn play-btn">
              <svg id="play-icon" viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <polygon points="5 3 19 12 5 21 5 3" />
              </svg>
            </button>
            <div className="audio-skip-wrap">
              <button className="audio-btn" title="+15s">
                <svg viewBox="0 0 24 24"><polyline points="23 4 23 10 17 10" /><path d="M20.49 15a9 9 0 1 1-.49-3.45" /></svg>
              </button>
              <div className="audio-skip-label">15</div>
            </div>
            <button className="audio-btn" title="Skip to end">
              <svg viewBox="0 0 24 24"><polygon points="5 4 15 12 5 20 5 4" /><line x1="19" y1="5" x2="19" y2="19" /></svg>
            </button>
          </div>
        </div>
      </div>

    </div>
  );
}
