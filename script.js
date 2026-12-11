/* ═══════════════════════════════════════════════════════
   FIND THE PROOF: LOOKING FOR SUPPORTING DETAILS AND EVIDENCE · script.js
   Marcos 12/7/2026 ("Yes, build it"; the name in his words): a site for ONE skill — finding the sentence that
   proves an idea, the "Supporting detail" and "Evidence for a claim" questions of the Smarter Balanced tests.
   Informational passages (biography · science article · history of a thing), seven levels: 2.0 to 4.5 like
   Inference Practice, then Level 7, the test level, at the real test's reading level. 70% opens the next level;
   a retry gets version 2, a new passage. Each passage asks six questions in the tests' words, easiest to
   hardest: prove the idea · prove the inference · prove the conclusion · Part A + Part B · Part A + pick two ·
   pick three. Every wrong choice is a TRUE sentence of the passage that does not prove the idea; the why lines
   say so, step by step, and the proof lights up in the passage.
   Built on Inference Practice's engine (sign-in, read aloud, timers, save and resume, share link, the Teacher
   screen, score sending). Data: data/ftp.js (levels, the question words), data/level-N.js (passages),
   data/engine.js (hands them to this engine). Game key: find-the-proof; the Form column says the level.
═══════════════════════════════════════════════════════ */

/* ── CONFIG ─────────────────────────────────────────── */
const REVIEW_OPEN   = true;      // OPENED to students 12/7/2026 (Marcos: "Open it now"). false = students locked out; only Teacher Access works.
const SHARE_MODE    = !!window.SHARE_MODE;   // set by share.js — a visitor's link, never a student's
// A refresh opens at the top of the page (Marcos 12/10, a picture of a refreshed cover cut off at the top: "when i refresh,
// why is it starting there … im referring to the spot on the page" → "Yes, the six now"). Chrome otherwise puts a
// refreshed page back near where it was scrolled; every screen change already starts at the top (show()).
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
const INSTRUCT_SECS = 15;   // (the old written directions' lock; How It Works is a video now — below)
/* ── HOW IT WORKS = A SHORT VIDEO (Marcos 12/11: "Im thinking of getting rid of the directions page in exchange for a
   short video. The directions get ignored" → "i want different ones for my students and ones for guests" → "go with
   it"). howto/students.* and howto/guests.* (WebM, then MP4 for a browser without WebM) are this site's real screens in
   Ava. The first time on this device the video plays and "I'm Ready" opens when it ends (no skipping ahead); after that
   the page is skipped and ▶ Watch How It Works on the menu plays it again in a pop-up. A guest link starts fresh every
   visit (share.js), so a guest always sees the guest video first. */
const HOWTO_SEEN_KEY = 'ftp_howto_seen_v1';
const HOWTO_FILES = SHARE_MODE ? 'howto/guests' : 'howto/students';
function howtoSeen() { try { return !!localStorage.getItem(HOWTO_SEEN_KEY); } catch (e) { return false; } }
function howtoSources(video) {
  if (!video || video.dataset.files === HOWTO_FILES) return;
  video.innerHTML = `<source src="${HOWTO_FILES}.webm?v=1" type="video/webm"><source src="${HOWTO_FILES}.mp4?v=1" type="video/mp4">`;
  video.dataset.files = HOWTO_FILES;
  video.load();
}
function howtoPlay(video) {
  try { video.currentTime = 0; } catch (e) { /* not loaded yet: it starts at 0 anyway */ }
  const p = video.play();
  if (p && p.catch) p.catch(() => {});   // a browser that will not start it by itself: the ▶ on the video does
}
// The guest note share.js puts on How It Works described the old written directions and read itself aloud over them;
// the guest video says what a guest needs, so the note comes off this page (taken off, it never reads itself).
document.querySelectorAll('#directions-screen .share-note').forEach(n => n.remove());
const READ_SECS     = 12;
const NEXT_SECS     = 6;
const STORAGE_KEY   = 'ftp_session_v1';
const SCORES_KEY    = 'ftp_scores_v1';
const AWOC_SESSION_ID_KEY = 'ftp_session_id_v1';
const SESSION_ID = (() => {
  let id = localStorage.getItem(AWOC_SESSION_ID_KEY);
  if (!id) { id = 'FTP-' + Math.random().toString(36).slice(2, 9).toUpperCase(); localStorage.setItem(AWOC_SESSION_ID_KEY, id); }
  return id;
})();

/* ── ACTIVITIES AND LEVELS ──────────────────────────
   One activity per entry in data/inference.js, in teaching order; its lesson cards
   and passages come from data/act-<kind>.js. The key (prove) names the saved
   scores; the game key (inference-practice-prove) names the tab the scores land
   in; the level rides in the sheet's Form column ("Level 3 · 3.0"). */
const PARTS = {
  R: { name: 'Restate', color: 'blue' },
  A: { name: 'Answer',  color: 'green' },
  D: { name: 'Detail',  color: 'red' }
};
const LEVELS = (window.INF_LEVELS || []).map(L => L.n);
const LEVEL_FK = Object.fromEntries((window.INF_LEVELS || []).map(L => [L.n, L.fk]));
const ACTIVITIES = {};
(window.INF_ACTIVITIES || []).forEach((a, i) => {
  const set = (window.INF_SETS || {})[a.kind];
  if (!set) return;   // an activity with no data file yet is left off the menu
  ACTIVITIES[a.kind] = {
    key: a.kind, n: Object.keys(ACTIVITIES).length + 1, kind: a.kind, letter: a.letter, icon: a.icon,
    sub: a.sub, short: a.label, data: Object.assign({}, a, set),
    get label() { return a.label; },   // one activity: no number in front
    game:  'find-the-proof'
  };
});
const GAME_KEYS = Object.fromEntries(Object.values(ACTIVITIES).map(a => [a.key, a.game]));
/* "Level 3 · 3.0" — what the sheet's Form column and the teacher see */
function levelLabel(level) { return `Level ${level} · ${Number(LEVEL_FK[level] || 0).toFixed(1)}`; }

/* ── SHEET SUBMISSION ───────────────────────────────── */
const SHEET_URL = 'https://script.google.com/macros/s/AKfycbzv8CWv1yyi8NeH04now9UxVL4IZm5yMqqsEGMcgGdrcAOWVB-aSp5siTvSSJXIUpzFMA/exec';
/* On this computer (localhost, a file) nothing is sent: a check or a preview must never put a row on the class's sheet.
   site-tests turn sending back on (window.FTP_TEST_SEND) to read what would be sent. */
const SEND_ROWS = !!window.FTP_TEST_SEND || !(location.protocol === 'file:' || /(^|\.)localhost$|^127\.0\.0\.1$/.test(location.hostname));

let tabSwitchCount = 0;

/* Question HTML → plain text */
function plainText(html) {
  return String(html || '').replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
}

/* One saved miss: "[ID] (Skill) question (picked: answer)" — the standard every
   review uses. Skill comes from data/skills.js by question id, so misses restored
   from an older saved attempt still get tagged. " | " separates entries, so it is
   swapped out of the pick just in case. */
function missEntry(m) {
  const skill  = m.skill || (window.SKILLS || {})[m.id] || 'Unsorted';
  const picked = m.yourAnswer == null || m.yourAnswer === '' ? '' :
    ` (picked: ${String(m.yourAnswer).replace(/\s*\|\s*/g, ' / ').replace(/\s+/g, ' ').trim()})`;
  return `[${m.id}] (${skill}) ${plainText(m.q)}${picked}`;
}

// Same id for the partial rows and the final row of one attempt, so the
// final row replaces the in-progress row instead of sitting beside it.
// The base id is saved with the progress, so a resume after closing the tab keeps it too.
function attemptSessionId() {
  return (app.sessionBase || SESSION_ID) + '-' + (app.currentSection || 'x') + '-L' + (app.level || 1) + '-A' + (app.currentAttemptNum || 1);
}

/* Teacher Access never sends a row (Marcos 10/19: "teacher mode allows me to preview the site") */
function submitScorePartial() {
  if (reviewMode || !SEND_ROWS) return;
  const pct = app.currentBank.length
    ? Math.round((app.score / app.currentBank.length) * 100) : 0;
  fetch(SHEET_URL, {
    method: 'POST', mode: 'no-cors',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      action:         'submit',
      game:           GAME_KEYS[app.currentSection] || 'find-the-proof',
      sessionId:      attemptSessionId(),
      name:           app.studentName || 'Unknown',
      form:           levelLabel(app.level || 1),
      section:        app.currentSection || '?',
      score:          app.score,
      total:          app.currentBank.length,
      percent:        pct,
      status:         `In Progress (Q${app.currentIndex + 1}/${app.currentBank.length})`,
      done:           false,
      elapsed:        app.timerSeconds,
      tabSwitches:    tabSwitchCount,
      wrongQuestions: (app.missedQuestions||[]).map(missEntry).join(' | '),
      startedAt:      app.startedAt || '',
      finishedAt:     app.finishedAt || '',
      // where the student is now, for the dashboard's 📍 Right Now (Marcos 11/9: "Yes, add it"). The sheet keeps no
      // status text, only the events, so the item rides at the end of this row's copy of the log (never in app.events).
      // While the lesson cards show, it says so (Marcos 11/11: "Yes, show it") — the dashboard reads "📖 Lesson cards".
      events:         JSON.stringify([...(app.events || []), { e: 'on', q: app.currentIndex + 1, of: app.currentBank.length, ...(app._needsCards() ? { cards: true } : {}) }]),
      timestamp:      new Date().toLocaleString('en-US', { timeZone: 'America/New_York' })
    })
  }).catch(() => {});
}

function submitScoreFinal() {
  if (reviewMode || !SEND_ROWS) return;
  const pct = app.currentBank.length
    ? Math.round((app.score / app.currentBank.length) * 100) : 0;
  fetch(SHEET_URL, {
    method: 'POST', mode: 'no-cors',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      action:         'submit',
      game:           GAME_KEYS[app.currentSection] || 'find-the-proof',
      sessionId:      attemptSessionId(),
      name:           app.studentName || 'Unknown',
      form:           levelLabel(app.level || 1),
      section:        app.currentSection || '?',
      level:          app.level || 1,
      attempt:        app.currentAttemptNum || 1,
      score:          app.score,
      total:          app.currentBank.length,
      percent:        pct,
      status:         'Complete',
      done:           true,
      elapsed:        app.timerSeconds,
      tabSwitches:    tabSwitchCount,
      wrongQuestions: (app.missedQuestions||[]).map(missEntry).join(' | '),
      startedAt:      app.startedAt || '',
      finishedAt:     app.finishedAt || '',
      events:         JSON.stringify(app.events || []),
      timestamp:      new Date().toLocaleString('en-US', { timeZone: 'America/New_York' })
    })
  }).catch(() => {});
}

/* ── ROSTER ─────────────────────────────────────────── */
const ROSTER = [
  { name: "Mr. O (Teacher)",           id: "9377" },
  { name: "Avery, Jo'Von",             id: "10053632" },
  { name: "Belasquez Bonilla, Eduin",  id: "10058674" },
  { name: "Castaneda, Kelvin",         id: "10053248" },
  { name: "Chicas-Santos, Allison",    id: "10066737" },
  { name: "Collado, Roniel",           id: "10060249" },
  { name: "Dejesus, Michael",          id: "10049434" },
  { name: "Dock, Fakeem",              id: "10059720" },
  { name: "Douglas, Isaac",            id: "10070979" },
  { name: "Douglas, Iyana",            id: "10070980" },
  { name: "Dumphrey, Christopher",     id: "10060696" },
  { name: "Flores, Kiara",             id: "10052834" },
  { name: "Johnson, Destiny",          id: "10052926" },
  { name: "Jones, Tahji",              id: "10060315" },
  { name: "Lawrence, Eric",            id: "10057451" },
  { name: "Madero, Jovany",            id: "10076374" },
  { name: "Pettway, Lanaura",          id: "10060616" },
  { name: "Polanco Soriano, Thiara",   id: "10060503" },
  { name: "Roberts, Robyn",            id: "10060925" },
  { name: "Rodriguez-Jimenez, Marcos", id: "10048936" },
  { name: "Rojas, Alanie",             id: "10076388" },
  { name: "Sanchez Rodriguez, Johanelyz", id: "10076767" },
  { name: "Vega, Taishmara",           id: "10054043" },
  { name: "Watts, Autumn",             id: "10039032" },
  { name: "Zelaya-Osorto, Nazareth",   id: "10053626" }
];

const GUEST_SLOTS = {
  '937701': 'Guest 1', '937702': 'Guest 2', '937703': 'Guest 3',
  '937704': 'Guest 4', '937705': 'Guest 5', '937706': 'Guest 6',
  '937707': 'Guest 7', '937708': 'Guest 8', '937709': 'Guest 9',
  '937710': 'Guest 10'
};

const SECTION_LABELS = Object.fromEntries(Object.values(ACTIVITIES).map(a => [a.key, a.label]));

/* ── THE QUESTIONS OF ONE LEVEL ─────────────────────
   A level is ONE passage and its six questions, easiest to hardest, in the real tests' words (data/ftp.js
   FTP_QUESTIONS): 1 prove the idea · 2 prove the inference · 3 prove the conclusion · 4 Part A + Part B ·
   5 Part A + pick two · 6 pick three = 8 answers, each one point. Every proof choice is a sentence of the
   passage, so after an answer the proof lights up in the passage (_lightProof).
   - mc: one answer of 4 (shuffled at start).
   - ms: pick two or three, checkboxes like the test; right only when every box is right (the test's scoring).
     Pick two keeps the writer's mixed order; pick three keeps passage order (the test's).
   - Part A then Part B, both on the screen, like the test. Part A's why waits for Part B (it names the proof). */
const FTP_TIPS = {
  q1: 'Find the sentence that PROVES the idea. Many sentences are true. Only one proves it.',
  q2: 'The question gives you the inference. Your job: find the detail that proves it.',
  q3: 'Read the conclusion first. Then test each sentence: does THIS prove THAT?',
  q4: 'Part A: make the inference. Part B: find the proof for YOUR Part A answer.',
  q5: 'Part B needs TWO sentences. Each one must prove the main message by itself.',
  q6: 'Pick THREE. Each one must prove the conclusion by itself. True is not enough.'
};
const FTP_SKILLS = { Q1: 'Evidence for a claim', Q2: 'Supporting detail', Q3: 'Evidence for a claim', 'Q4.A': 'Make an inference',
  'Q4.B': 'Supporting detail', 'Q5.A': 'Main idea', 'Q5.B': 'Supporting detail', Q6: 'Evidence for a claim' };

/* **word** in the tests' words = bold (the real tests bold "best", "detail", "sentence", "three") */
function boldHtml(t) { return escapeHtml(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>'); }
function unbold(t) { return String(t).replace(/\*\*/g, ''); }

/* What a miss saves: the question (with its part) and the passage */
function missText(q) {
  let t = q.part ? `Part ${q.part}: ${unbold(q.q)}` : unbold(q.q);
  if (q.part === 'B' && q.partA) t += ` (Part A: ${unbold(q.partA.q)})`;
  return `${t} — passage “${q.title}”`;
}

/* ── VERSIONS (Marcos 11/10: "New retry passages") ──
   data/act-<kind>.js is version 1 of every level; data/v2-<kind>.js holds more versions of a level
   (window.INF_VERSIONS[kind][version][level] = its passages). Try 1 of a level on this device = version 1,
   try 2 = version 2 … then version 1 again; a level with one version always gets version 1. Every version asks
   the same questions (ids, types, skills) in the same order, so the dashboard reads them slot by slot; the
   version rides in the start event (v). */
function versionCount(section, level) {
  const more = (window.INF_VERSIONS || {})[section] || {};
  let n = 1;
  while ((more[n + 1] || {})[level]) n++;
  return n;
}
/* The version a try gets: the next one after the tries of that level finished on this device */
function versionForTry(section, level, triesDone) {
  return (triesDone % versionCount(section, level)) + 1;
}

function levelData(section, level, version) {
  const v = version > 1 && (((window.INF_VERSIONS || {})[section] || {})[version] || {})[level];
  if (v) return v;
  const act = ACTIVITIES[section];
  return (act && act.data.levels && act.data.levels[level]) || [];
}

function sectionBank(section, level, version) {
  const out = [];
  levelData(section, level || 1, version).forEach((p, pi) => {
    const base = { passage: pi, title: p.title, genre: p.genre };
    const sents = p.paragraphs.flatMap(t => window.FTP_SPLIT(t));
    const step = (id, d, more) => {
      const ch = (d && d.choices) || [];
      const answers = ch.map((c, i) => (c.right ? i : -1)).filter(i => i >= 0);
      const s = Object.assign({}, base, {
        id, skill: FTP_SKILLS[id], choices: ch.map(c => c.t), whys: ch.map(c => c.why || []),
        answers, answer: answers[0], pick: answers.length, type: answers.length > 1 ? 'ms' : 'mc', fixed: false
      }, more);
      s.sents = s.proof ? s.choices.map(t => sents.indexOf(t)) : null;   // where each proof choice sits in the passage
      return s;
    };
    (window.FTP_QUESTIONS || []).forEach((Q, qi) => {
      const d = p[Q.key];
      if (!d) return;
      const id = `Q${qi + 1}`;
      const more = { tip: FTP_TIPS[Q.key], kind: Q.name, num: qi + 1 };
      if (Q.two) {
        const qa = Q.A.ask(d), qb = Q.B.ask(d);
        const A = step(`${id}.A`, d.A, Object.assign({ q: qa, part: 'A', group: id, proof: false, intro: window.FTP_TWO_PART_INTRO, partBq: qb }, more));
        out.push(A);
        out.push(step(`${id}.B`, d.B, Object.assign({ q: qb, part: 'B', group: id, proof: true, fixed: !!Q.B.mixed,
          partA: { q: qa, choices: A.choices, whys: A.whys, right: A.choices[A.answer] } }, more)));
      } else {
        out.push(step(id, d, Object.assign({ q: Q.ask(d), proof: true, fixed: !!Q.inOrder }, more)));
      }
    });
  });
  return out;
}

/* ── BUILD THE ACTIVITY MENU ──────────────────────────
   One card per activity: a big button that starts the student's next level, and a
   row of Level 1–6 buttons (locked ones say why when tapped). applyLocks fills in
   the words. */
(function buildMenu() {
  const menu = document.getElementById('activity-menu');
  if (!menu) return;
  menu.innerHTML = `<div class="rp-menu">${Object.values(ACTIVITIES).map(a => `
    <div class="ip-act">
      <button class="start-btn rp-act" id="btn-${a.key}" onclick="app.startNext('${a.key}')">
        <span class="rp-act-num" aria-hidden="true">${a.n}</span>
        <span class="rp-act-name">${a.icon} ${escapeHtml(a.short)}</span>
        <span class="form-btn-sub">${escapeHtml(a.sub)}</span>
      </button>
      <div class="ip-levels" role="group" aria-label="${escapeHtml(a.short)}: pick a level">
        ${LEVELS.map(L => `<button type="button" class="ip-lvl" id="lvl-${a.key}-${L}" onclick="app.attemptStart('${a.key}', ${L})">Level ${L}</button>`).join('')}
      </div>
    </div>`).join('')}</div>`;
})();

/* ── BUILD DROPDOWN ─────────────────────────────────── */
(function buildRoster() {
  const sel = document.getElementById('name-select');
  ROSTER.forEach(s => {
    const o = document.createElement('option');
    o.value = s.name; o.textContent = s.name;
    sel.appendChild(o);
  });
  const div = document.createElement('option');
  div.disabled = true; div.textContent = '── Guest Slots ──';
  sel.appendChild(div);
  Object.entries(GUEST_SLOTS).forEach(([code, label]) => {
    const o = document.createElement('option');
    o.value = `GUEST:${code}`; o.textContent = `🙋 ${label}`;
    sel.appendChild(o);
  });
})();

/* ── STATE ──────────────────────────────────────────── */
let loggedInName     = '';
let unlockedSections = new Set();
let pinModalCallback = null;
let activeSpeakBtn   = null;
let reviewMode       = false;   // the old Teacher Access look; nothing turns it on since the Teacher screen (11/5)
let reviewAutoRun    = false;

/* ── PICK UP ON ANY COMPUTER (Marcos 11/12: "the same experience that they have at home … like they were logging
   on at school") — spot-sync.js keeps a copy of this site's save (STORAGE_KEY) on the sheet and, at sign-in,
   brings back the copy that is further along, so "Welcome back! Resume Where I Left Off" shows on any computer. */
if (window.SpotSync) SpotSync.init({
  site: 'find-the-proof', key: STORAGE_KEY, url: SHEET_URL,
  who: () => loggedInName,
  skip: () => SHARE_MODE || reviewMode || !SEND_ROWS,
  usable: s => !!ACTIVITIES[s.currentSection] && Array.isArray(s.currentBank) && s.currentBank.length > 0
});

/* 🧑‍🏫 THE TEACHER SCREEN (Marcos 11/5: "make sure the inferences site has the new teacher access mode" — Parts of
   Speech HQ's screen, 10/28, and the Lab's, 10/30): Teacher Access asks the PIN in the page, then ONE screen: an
   activity and a level — any of them, nothing passed first. The PIN lasts for this tab (sessionStorage) until
   ✕ Exit teacher. 👀 Try it as a student opens the guest view (share.js: nothing reaches the sheet) on
   ?teach=<activity>.<level>[.<version>], started the way a first try starts (the lesson cards, then the passages).
   A level with a second version (a retry's passages, 11/10) gets a Version row. */
const TEACHER_KEY      = 'ftp_teacher';        // sessionStorage: '1' = the Teacher PIN was given in this tab
const TEACHER_PICK_KEY = 'ftp_teacher_pick';   // sessionStorage: the last activity, level and version picked
const TEACH = (() => {
  const m = /^([a-z]+)\.(\d+)(?:\.(\d+))?$/.exec(new URLSearchParams(location.search).get('teach') || '');
  const version = m ? Number(m[3] || 1) : 0;
  return SHARE_MODE && m && ACTIVITIES[m[1]] && LEVELS.includes(Number(m[2])) && version >= 1 && version <= versionCount(m[1], Number(m[2]))
    ? { section: m[1], level: Number(m[2]), version } : null;
})();
function teacherUnlocked() { try { return sessionStorage.getItem(TEACHER_KEY) === '1'; } catch (e) { return false; } }
/* The Answer key's small tag under a wrong choice: the trap's words (the dashboard's, for the Lab's same kinds) */
const TRAP_WORDS = {
  fact: 'a fact, not an inference', noclue: 'no clue in the passage', toofar: 'went too far', opposite: 'the opposite',
  notproof: 'true but not proof', onedetail: 'one detail, not the main idea', wrongwho: 'the wrong person',
  notknow: 'does not help answer it', wrongtime: 'the wrong part of the passage'
};

function letterGradeStudent(pct) {
  if (pct >= 97) return 'A+';
  if (pct >= 93) return 'A';
  if (pct >= 90) return 'A-';
  if (pct >= 87) return 'B+';
  if (pct >= 83) return 'B';
  if (pct >= 80) return 'B-';
  if (pct >= 77) return 'C+';
  if (pct >= 73) return 'C';
  if (pct >= 70) return 'C-';
  if (pct >= 67) return 'D+';
  if (pct >= 63) return 'D';
  if (pct >= 60) return 'D-';
  return 'F';
}

let hlTimer = null;
const liveUtterances = new Set();   // speech in progress, held so its events still arrive
/* ── LISTEN, THEN NEXT (copied from math-module-2, Marcos 10/11: "the kids have to hear
   something before they can move on to the next item") ──
   After a MISS, the Next button stays hidden until the note on the mistake and the right
   answer have been heard to the end. One big Listen button; stopping early does not count;
   a second tap while it is speaking does nothing. A device that will not speak (no sound
   started within 4 s, or the voice reports an error) gets a wait long enough to read it,
   then an "I read it" button. Not after a right answer, not in the teacher's look.
   What it proves: the audio played to the end. Not that the child listened. */
const LISTEN_START_WAIT = 4000;
const listenDwellMs = words => Math.min(15000, Math.max(3000, words * 450));
let listenJob = null;   // the forced listen now speaking, if any

function stopActiveSpeech() {
  clearTimeout(hlTimer);
  if (listenJob && !listenJob.settled) listenJob.abort();   // cut off before the end → it does not count
  window.speechSynthesis.cancel();
  document.querySelectorAll('.wrd.hl').forEach(e => e.classList.remove('hl'));
  if (activeSpeakBtn) { activeSpeakBtn.textContent = '🔊'; activeSpeakBtn = null; }
}

/* ── HIGHLIGHT FALLBACK ─────────────────────────────
   Some voices (and some browsers) never fire word-boundary
   events, so the highlight would never move. If no boundary
   arrives shortly after speaking starts, step through the
   words on a timer paced by word length and speech rate. */
function addHighlightFallback(u, spans) {
  let fired = false, i = 0, ended = false;
  const prevB = u.onboundary, prevE = u.onend;
  u.onboundary = e => { if (e.name === 'word' && !fired) { fired = true; clearTimeout(hlTimer); } if (prevB) prevB(e); };
  // The end of the speech always stops the highlight, however the voice reports it:
  // a normal end, an error or cancel, or (some Chromebook voices) no event at all,
  // which the watch below catches by seeing the voice go quiet AFTER it started.
  // A voice that never starts is left alone: the page's own no-sound wait handles that.
  const finish = e => {
    if (ended) return;
    ended = true;
    clearInterval(watch);
    clearTimeout(hlTimer);
    spans.forEach(s => s.classList.remove('hl'));
    liveUtterances.delete(u);
    if (prevE) prevE(e || {});
  };
  u.onend = finish;
  u.onerror = finish;
  // Chrome can drop an utterance's events if nothing else holds on to it.
  liveUtterances.add(u);
  let started = false, quietTicks = 0;
  const prevS = u.onstart;
  u.onstart = e => { started = true; if (prevS) prevS(e); };
  const watch = setInterval(() => {
    const voice = window.speechSynthesis;
    if (voice.speaking) { started = true; quietTicks = 0; return; }
    quietTicks = started && !voice.pending ? quietTicks + 1 : 0;
    if (quietTicks >= 2) finish();
  }, 400);
  const step = () => {
    if (fired || ended) return;
    spans.forEach(s => s.classList.remove('hl'));
    if (i >= spans.length) return;
    const w = spans[i++];
    w.classList.add('hl');
    const len = (w.textContent || '').replace(/[^A-Za-z0-9]/g, '').length;
    hlTimer = setTimeout(step, Math.max(280, len * 70 + 120) / (u.rate || 1));
  };
  clearTimeout(hlTimer);
  hlTimer = setTimeout(step, 500);
}

/* ── HELPERS ────────────────────────────────────────── */
function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
}

function getFirstName(name) {
  if (!name) return 'Student';
  const parts = name.split(',');
  return parts.length > 1 ? parts[1].trim().split(' ')[0] : name.split(' ')[0];
}

/* Light the word the voice is on. The voice says where it is in the text (charIndex); it does NOT signal every
   word — Samantha in Chrome gave no signal for "example:" after "For" (measured in Marcos's Chrome 10/28) — so
   moving one word per signal fell further behind with each skipped word ("the highlighting can't keep up").
   The spoken text has one token per span, joined by single spaces. */
function lightAt(spans, text, charIndex) {
  let j = 0, start = 0;
  String(text).split(' ').forEach((tok, k) => { if (start <= charIndex) j = k; start += tok.length + 1; });
  spans.forEach(sp => sp.classList.remove('hl'));
  if (spans[j]) spans[j].classList.add('hl');
}
function wrapWords(html) {
  const tmp = document.createElement('div');
  tmp.innerHTML = html;
  let idx = 0;
  function walk(node) {
    if (node.nodeType === 3) {
      const text = node.textContent.replace(/—/g, ' — ').replace(/  +/g, ' ');
      const words = text.split(/(\s+)/);
      const frag = document.createDocumentFragment();
      words.forEach(part => {
        if (/\S/.test(part)) {
          const sp = document.createElement('span');
          sp.className = 'wrd';
          sp.dataset.wi = idx++;
          sp.textContent = part;
          frag.appendChild(sp);
        } else if (part) {
          frag.appendChild(document.createTextNode(part));
        }
      });
      node.parentNode.replaceChild(frag, node);
    } else if (!(node.nodeType === 1 && node.hasAttribute('data-noread'))) {
      [...node.childNodes].forEach(walk);   // letter badges (data-noread) are shown, never read
    }
  }
  walk(tmp);
  return tmp.innerHTML;
}

function escapeHtml(t) {
  return String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/* A sentence in quote marks — unless it already starts or ends with one (dialogue) */
function quoted(text) {
  const t = escapeHtml(text);
  return /^["“‘]|["”’]$/.test(String(text)) ? t : `“${t}”`;
}

function choiceHtml(text) {
  return text.replace(/—/g, ' — ');
}

/* Finished tries of one activity at one level, on this device */
function triesOf(name, section, level) {
  const scores = JSON.parse(localStorage.getItem(SCORES_KEY) || '[]');
  return scores.filter(s => s.name === name && s.section === section && (s.level || 1) === level && s.done && s.total > 0);
}

function allSectionsCompletedOnce(name) {
  const scores = JSON.parse(localStorage.getItem(SCORES_KEY) || '[]');
  return Object.keys(ACTIVITIES).every(k => scores.some(s => s.name === name && s.section === k && s.done));
}

/* ── WORK FROM OTHER CHROMEBOOKS (Marcos 11/11: "Fix try count") ──
   This device remembers only the tries made on it, so a student at another Chromebook started over: the path,
   ▶ Continue, the merry-go-round's gates and a retry's version 2 all read this device alone. At sign-in the site
   asks the sheet for this ONE student's finished tries (the sheet script's 'progress' read, a POST so the name
   is not in the address — the same read Math Module 3 uses since 11/6). The level comes from the row's Form
   ("Level 3 · 3.0"). For each activity and level where the sheet has more finished tries than this device, the
   missing ones are added here, best first, so a pass on any Chromebook counts and the try count is the real one.
   No answer in 8 s, or no network: the site goes on with this device's own record, as before. A guest and the
   share link are never looked up. */
const SHEET_WAIT_MS = 8000;
function levelOfForm(form) {
  const m = /Level (\d+)/.exec(String(form || ''));
  return m ? Number(m[1]) : 1;
}
function addSheetTries(name, games) {
  const scores = JSON.parse(localStorage.getItem(SCORES_KEY) || '[]');
  let added = 0;
  Object.values(ACTIVITIES).forEach(act => {
    const byLevel = {};
    ((games || {})[act.game] || []).filter(t => Number(t.total) > 0).forEach(t => {
      const L = levelOfForm(t.form);
      (byLevel[L] = byLevel[L] || []).push(t);
    });
    Object.keys(byLevel).map(Number).filter(L => LEVELS.includes(L)).forEach(L => {
      const tries = byLevel[L].sort((a, b) => b.score / b.total - a.score / a.total);   // best first: the best score always comes over
      const here = scores.filter(s => s.name === name && s.section === act.key && (s.level || 1) === L && s.done && s.total > 0).length;
      tries.slice(0, Math.max(0, tries.length - here)).forEach((t, i) => {
        const at = new Date(t.finishedAt), when = isNaN(at) ? new Date() : at;
        scores.push({ name, section: act.key, level: L, attempt: here + i + 1, score: Number(t.score), total: Number(t.total),
          pct: Math.round(t.score / t.total * 100), elapsed: 0, date: when.toLocaleDateString(),
          time: when.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), done: true, fromSheet: true });
        added++;
      });
    });
  });
  if (added) localStorage.setItem(SCORES_KEY, JSON.stringify(scores));
  return added;
}
function loadSheetProgress(name) {
  if (SHARE_MODE || !name || /\(Guest\)$/.test(name)) return Promise.resolve(0);
  const ctl = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = setTimeout(() => { if (ctl) ctl.abort(); }, SHEET_WAIT_MS);
  return fetch(SHEET_URL, { method: 'POST', body: JSON.stringify({ action: 'progress', name, games: Object.values(ACTIVITIES).map(a => a.game) }), signal: ctl ? ctl.signal : undefined })
    .then(r => r.json())
    .then(d => (d && d.name === name ? addSheetTries(name, d.games) : 0))
    .catch(() => 0)
    .finally(() => clearTimeout(timer));
}
let sheetProgressToken = 0;

/* No try limit — a learning site. Every try is still its own row (Attempt 1, 2, 3 …).
   ── THE GATES (Marcos 10/20: "Everyone climbs from Level 1"; 11/11: "enforce the merri-go-round") ──
   One path in order, the class's order (FLOW, below): every activity at Level 1, then every activity at
   Level 2, … up to Level 6. A level opens when EVERY step before it on that path has a finished try at 70%
   or better (the BEST try counts). So Level 2 of anything waits for all eight Level 1s, and the menu's list
   follows the same order as ▶ Continue — it used to let a student climb one activity's levels ahead of the
   others (11/10: Level 2 of two activities before Nonfiction and Put It Together Level 1). A level passed
   before stays passed; a new try at it waits its turn. The same rule as Parts of Speech HQ.
   Scores are remembered on the device. The Teacher PIN lets one student past a gate.
   The share link and Teacher Access have no gates. */
const PASS_PCT = 70;
function bestScore(name, section, level) {
  return triesOf(name, section, level)
    .reduce((best, s) => (!best || s.score / s.total > best.score / best.total ? s : best), null);
}
function passed(name, section, level) {
  const best = bestScore(name, section, level);
  return !!best && best.score / best.total * 100 >= PASS_PCT;
}
/* How many right it takes: 70% of 8 questions = 6 */
function needFor(section, level) {
  return Math.ceil(PASS_PCT / 100 * sectionBank(section, level || 1).length);
}
function nextActivity(section) {
  const keys = Object.keys(ACTIVITIES);
  const i = keys.indexOf(section);
  return i >= 0 && i + 1 < keys.length ? ACTIVITIES[keys[i + 1]] : null;
}
/* Why this level is not open for this student yet ('' = it is open): names the FIRST gap */
function gateWait(name, section, level) {
  if (SHARE_MODE || reviewMode) return '';
  const at = FLOW.findIndex(st => st.section === section && st.level === (level || 1));
  for (let i = 0; i < at; i++) {
    const st = FLOW[i];
    if (!passed(name, st.section, st.level)) return `Get ${needFor(st.section, st.level)} of ${sectionBank(st.section, st.level).length} on ${ACTIVITIES[st.section].short} Level ${st.level} first`;
  }
  return '';
}
/* The level the big button starts: the lowest one not passed yet (all passed → the top one) */
function nextLevelFor(name, section) {
  for (const L of LEVELS) if (!passed(name, section, L)) return L;
  return LEVELS[LEVELS.length - 1];
}

/* ── THE FLOW (Marcos 10/20: "I'd prefer that they flow automatically" → "Next activity first") ──
   The class's order: every activity at Level 1, then every activity at Level 2, … up to Level 6.
   A student's next step is the first level in that order not passed yet (null = all 48 passed).
   The ▶ Continue button on the menu and the ▶ Next button on the end screen start it. The menu
   stays, so a student can still redo any open level. */
const FLOW = LEVELS.flatMap(L => Object.keys(ACTIVITIES).map(k => ({ section: k, level: L })));
function nextStep(name) {
  return FLOW.find(st => !passed(name, st.section, st.level)) || null;
}
/* The step after this one in the order (the share link and Teacher Access save no scores) */
function stepAfter(section, level) {
  const i = FLOW.findIndex(st => st.section === section && st.level === level);
  return i >= 0 && i + 1 < FLOW.length ? FLOW[i + 1] : null;
}
function stepLabel(st) { return `Level ${st.level}${st.level === LEVELS[LEVELS.length - 1] ? ' · the test level' : ''}`; }

/* ── YOUR PATH (Marcos 10/22: the activity grid was "slightly confusing to a kid" · "How would they
   know about finishing all level 1s") ──
   Under ▶ Continue: a strip of the six levels (✅ done · ▶ now · plain = later) and this level's 8
   activities (✅ done · ▶ you are here · ○ later), with how many are done and what comes after.
   The full list of activities and levels hides behind "🔁 Do an activity again". */
function levelDone(name, L) {
  return Object.keys(ACTIVITIES).every(k => passed(name, k, L));
}
function pathHTML(name) {
  const st = nextStep(name);
  const top = LEVELS[LEVELS.length - 1];
  const L = st ? st.level : top;
  const strip = LEVELS.map(n => {
    const state = levelDone(name, n) ? 'done' : st && n === L ? 'now' : 'later';
    const mark = state === 'done' ? '✅ ' : state === 'now' ? '▶ ' : '';
    return `<span class="ip-strip-lvl ip-strip-${state}">${mark}Level ${n}${n === top ? ' 🏁' : ''}</span>`;
  }).join('');
  const after = !st ? 'You passed every level, even the test level!'
    : L < top - 1 ? `Pass it to open Level ${L + 1}. Each level has a harder passage and the same six kinds of questions.`
    : L === top - 1 ? `Pass it to open Level ${top}, the test level. It reads like the real test.`
    : 'This is the test level. It reads like the real test!';
  const say = st ? `Your path. You are on Level ${L} of ${top}. ${after}` : `Your path. ${after}`;
  return sayBlockHTML('ip-path-say', escapeHtml(say).replace(/^Your path\./, '<strong>Your path.</strong>')) +
    `<div class="ip-strip" aria-label="The ${top} levels">${strip}</div>`;
}

function applyLocks(name) {
  const st = nextStep(name);
  const cont = document.getElementById('continue-btn');
  if (cont) {
    cont.classList.toggle('hidden', !st);
    if (st) cont.querySelector('.ip-continue-what').textContent = stepLabel(st);
    const done = document.getElementById('all-done-note');
    if (done) done.classList.toggle('hidden', !!st);
  }
  const path = document.getElementById('ip-path');
  if (path) path.innerHTML = pathHTML(name);
  Object.values(ACTIVITIES).forEach(act => {
    const btn = document.getElementById(`btn-${act.key}`);
    if (!btn) return;
    const sub  = btn.querySelector('.form-btn-sub');
    const L    = nextLevelFor(name, act.key);
    const why  = gateWait(name, act.key, L);
    const top  = LEVELS[LEVELS.length - 1];
    // A gated button looks locked but can still be tapped, so it can say why (and take the Teacher PIN)
    btn.classList.toggle('locked', !!why);
    if (why) sub.textContent = `🔒 ${why}`;
    else if (L === top && passed(name, act.key, top)) sub.textContent = `🏆 All ${top} levels passed · ▶ Level ${top} again`;
    else sub.textContent = `▶ Start Level ${L}`;
    LEVELS.forEach(n => {
      const chip = document.getElementById(`lvl-${act.key}-${n}`);
      if (!chip) return;
      const wait = gateWait(name, act.key, n);
      const best = bestScore(name, act.key, n);
      chip.classList.toggle('locked', !!wait);
      chip.classList.toggle('passed', !wait && passed(name, act.key, n));
      chip.classList.toggle('current', !wait && n === L && !passed(name, act.key, n));
      // the ONE level button that is the student's next step pulses, with ▶ Continue (Marcos 10/22)
      chip.classList.toggle('is-next', !!st && st.section === act.key && st.level === n);
      // a guest's one-activity menu: the top level says it's the test (Marcos 12/11, _shareSignIn)
      const isTest = SHARE_MODE && Object.keys(ACTIVITIES).length === 1 && n === top;
      const label = `Level ${n}${isTest ? ' 🏁 Test' : ''}`;
      chip.textContent = wait ? `🔒 ${label}` : passed(name, act.key, n) ? `✅ ${label}` : label;
      chip.title = wait ? (best ? `Best: ${best.score} of ${best.total} · next try: ` : '') + wait : best ? `Best: ${best.score} of ${best.total}` : 'Not tried yet';
      chip.setAttribute('aria-label', `Level ${n}${isTest ? ', the test level' : ''}. ${chip.title}.`);
    });
  });
}

/* ── SPEAK (directions) ─────────────────────────────── */
function speakDir(btn) {
  if (activeSpeakBtn === btn) { stopActiveSpeech(); return; }
  stopActiveSpeech();

  const p = btn.closest('.dir-section').querySelector('.dir-text');
  if (!p) return;
  if (!p.querySelector('.wrd')) p.innerHTML = wrapWords(p.innerHTML);

  const spans = Array.from(p.querySelectorAll('.wrd'));
  if (!spans.length) return;

  activeSpeakBtn = btn;
  btn.textContent = '⏹';

  const speechText = spans.map(s => s.textContent).join(' ');
  const u = new SpeechSynthesisUtterance(speechText);
  english(u);
  u.rate = READ_RATE;

  u.onboundary = e => {
    if (e.name !== 'word') return;
    document.querySelectorAll('.dir-text .wrd.hl').forEach(el => el.classList.remove('hl'));
    lightAt(spans, u.text, e.charIndex);
  };

  u.onend = () => {
    document.querySelectorAll('.dir-text .wrd.hl').forEach(el => el.classList.remove('hl'));
    if (activeSpeakBtn === btn) { btn.textContent = '🔊'; activeSpeakBtn = null; }
  };

  addHighlightFallback(u, spans);
  window.speechSynthesis.speak(u);
}

/* ── SPEAK ONE BLOCK ────────────────────────────────
   Every block a student reads (a lesson line, the question being answered, a
   story paragraph, a finished R.A.D. answer) has its own 🔊 on the left that
   reads just that block, word by word. Letter badges are data-noread. */
function blockSpans(el) {
  if (!el.querySelector('.wrd')) el.innerHTML = wrapWords(el.innerHTML);
  return Array.from(el.querySelectorAll('.wrd')).filter(sp => /[A-Za-z0-9]/.test(sp.textContent));
}
function spokenOf(spans) {
  return spans.map(s => s.textContent.replace(/[…]/g, '')).join(' ');
}
function speakEl(btn, el) {
  if (activeSpeakBtn === btn) { stopActiveSpeech(); return; }
  stopActiveSpeech();
  if (!el) return;
  const spans = blockSpans(el);
  if (!spans.length) return;
  activeSpeakBtn = btn;
  btn.textContent = '⏹';
  const u = new SpeechSynthesisUtterance(spokenOf(spans));
  english(u);
  u.rate = READ_RATE;
  u.onboundary = e => {
    if (e.name !== 'word') return;
    spans.forEach(s => s.classList.remove('hl'));
    lightAt(spans, u.text, e.charIndex);
  };
  u.onend = () => {
    spans.forEach(s => s.classList.remove('hl'));
    if (activeSpeakBtn === btn) { btn.textContent = '🔊'; activeSpeakBtn = null; }
  };
  addHighlightFallback(u, spans);
  window.speechSynthesis.speak(u);
}
/* Speaker for the block it sits in (onclick="speakBlock(this)") */
function speakBlock(btn) {
  speakEl(btn, btn.parentElement.querySelector('.rp-say'));
}
const SPEAK_HTML = '<button type="button" class="speak-btn rp-speak" onclick="speakBlock(this)" title="Read this aloud" aria-label="Read this aloud">🔊</button>';

/* ── A READING STOPPED EARLY SAYS WHAT TO DO NEXT ──────
   Marcos 10/30 ("Yes, read it aloud"): when a lesson card is stopped before the end, the line that says what to do
   gets its own 🔊 and reads itself as soon as nothing else is reading (a line the student tapped finishes first),
   and the 🔊 that reads the whole card pulses until it is tapped. The voice skips the icons, so the line says
   "the 🔊 speaker". */
let stoppedNoteTimer = null;
let readAloudHushed = false;   // the student left (hushReadAloud): a note shown after that is not read aloud
function sayStoppedNote(note, text, speaker) {
  if (!note || note.classList.contains('lc-stopped')) return;   // already saying it for this stop
  clearTimeout(stoppedNoteTimer);
  note.classList.add('lc-stopped');
  note.innerHTML = `${SPEAK_HTML}<span class="rp-say">${text}</span>`;
  if (speaker) speaker.classList.add('lc-pulse');
  let tries = 0;
  const say = () => {
    if (!note.isConnected || !note.classList.contains('lc-stopped') || (speaker && activeSpeakBtn === speaker)) return;
    if (readAloudHushed || document.hidden || !note.getClientRects().length) return;   // the student left: say nothing
    if (activeSpeakBtn || window.speechSynthesis.speaking) { if (++tries < 100) stoppedNoteTimer = setTimeout(say, 300); return; }
    speakBlock(note.querySelector('.rp-speak'));
  };
  stoppedNoteTimer = setTimeout(say, 300);
}
function clearStoppedNote(speaker, note) {
  clearTimeout(stoppedNoteTimer);
  readAloudHushed = false;   // a reading the student started
  if (speaker) speaker.classList.remove('lc-pulse');
  if (note) note.classList.remove('lc-stopped');
}

/* ── R.A.D. PICTURES ─────────────────────────────────
   An answer in the color check: each part underlined in its color, with its
   letter on the left (shown, not read). `mark` puts a yellow box around one
   part and hides the colors (Color-Check asks which part that is). `open`
   lists parts not picked yet, shown as empty slots (Build). */
function radPartHTML(key, text, opts) {
  const o = opts || {};
  if (o.slot) return `<span class="rm-part rm-slot rm-${key}"><span class="rm-tag" data-noread>${key}</span><span class="rm-slot-name" data-noread>${PARTS[key].name}</span></span>`;
  const cls = o.plain ? 'rm-part rm-plain' : `rm-part rm-${key}`;
  const mark = o.mark ? ' rm-mark' : '';
  const tag = o.plain ? '' : `<span class="rm-tag" data-noread>${key}</span>`;
  return `<span class="${cls}${mark}">${tag}${escapeHtml(text)}</span>`;
}
function radAnswerHTML(r, opts) {
  const o = opts || {};
  const keys = o.keys || ['R', 'A', 'D'];
  const body = keys.map(k => {
    if (r[k]) return radPartHTML(k, r[k], { plain: !!o.mark, mark: o.mark === k });
    return o.slots ? radPartHTML(k, '', { slot: true }) : '';
  }).join(' ');
  const para = r.para ? ` <span class="rm-para">(paragraph ${r.para})</span>` : '';
  return `<span class="rad-model${o.mark ? ' rad-marked' : ''}">${body}${para}</span>`;
}
/* A block with its speaker on the left: kind is the CSS class, label is read with it */
function sayBlockHTML(kind, inner, label) {
  return `<div class="rp-block ${kind}">${SPEAK_HTML}<div class="rp-say">${label ? `<span class="rp-label">${label}</span> ` : ''}${inner}</div></div>`;
}

/* Mr. O's chart, in his words: Facts From the Text + Things We Know = Conclusions We Draw */
function chartHTML(c) {
  return `<div class="ip-chart">
    ${sayBlockHTML('ip-cbox ip-facts', escapeHtml(c.facts), '📄 Facts From the Text:')}
    <div class="ip-op" aria-hidden="true">+</div>
    ${sayBlockHTML('ip-cbox ip-know', escapeHtml(c.know), '🧠 Things We Know:')}
    <div class="ip-op" aria-hidden="true">=</div>
    ${sayBlockHTML('ip-cbox ip-concl', escapeHtml(c.conclusion), '💡 Conclusions We Draw:')}
  </div>`;
}

/* ── READ-ALOUD INTRO SPEAKS ITSELF ─────────────────
   Marcos 10/6: the "Read Aloud is Available!" screen announces itself
   the moment it opens — no reading, no button. The click on "Let's Get
   Started!" is the user gesture the browser needs. The icons are said
   as words, and each word lights up as it is read. Leaving the screen
   (app.show) cancels the speech. */
const INTRO_SAY = { '🔊': 'the speaker button', '⏹': 'the stop button', '—': ',' };
const READ_RATE = 0.82;    // every read-aloud a student taps (Marcos 10/26: "I like the 0.82. It's clear and easy to listen to.")
/* The pause between one line and the next — QPS's lesson pause (qps-literacy-hub/practice.js PAUSE.line = 900 ms),
   as on Parts of Speech HQ. Marcos 10/28: "the speed still sounds faster than on QPS" — same voice, same 0.82, but
   lines 0.25 s apart ran together. */
const LINE_PAUSE_MS = 900;
/* THE SAME VOICE AS QPS (Marcos 10/28, on Parts of Speech HQ: "why can't this site talk like QPS" · "the reading
   speed also sounds different on QPS"; after the fix: "i like the sound and pacing of the read aloud"): every reading
   asks for English and uses the device's own default English voice, picked the way the QPS Literacy Hub picks it
   (qps-literacy-hub/readaloud.js). Asking only for "en-US" let the browser choose a different voice, which sounds
   different at the same 0.82. A device that lists no voices yet still gets English. */
let _enVoice = null;
function englishVoice() {
  if (_enVoice) return _enVoice;
  const all = (window.speechSynthesis && speechSynthesis.getVoices && speechSynthesis.getVoices()) || [];
  const isEn = v => /^en([-_]|$)/i.test((v && v.lang) || ''), us = v => /^en[-_]US$/i.test(v.lang || '');
  _enVoice = all.find(v => v.default && isEn(v)) || all.find(v => us(v) && v.localService) || all.find(us) || all.find(isEn) || null;
  return _enVoice;                         // null until the device lists its voices (Chrome lists them late): asked again next time
}
function english(u) {
  u.lang = 'en-US';
  const v = englishVoice();
  if (v) { try { u.voice = v; } catch (e) { /* a voice the browser won't take: en-US still asks for English */ } }
  return u;
}
const INTRO_RATE = 0.82;   // Marcos 10/6: 0.92 ran ahead of the highlight
let introToken = 0, introTimer = null;
let introMsPerChar = null, introMsPerWord = null;   // learned from this device's voice
function speakReadAloudIntro() {
  stopActiveSpeech();
  clearTimeout(introTimer);
  const screen = document.getElementById('readaloud-screen');
  const els = Array.from(screen.querySelectorAll('.ra-read'));
  els.forEach(el => { if (!el.querySelector('.wrd')) el.innerHTML = wrapWords(el.innerHTML); });
  // One piece per SENTENCE (Marcos 10/6: the end of a long sentence lost its
  // highlight). Each piece = the words to say + the on-screen word each one lights.
  const pieces = [];
  els.forEach(el => {
    let words = [], wordSpan = [];
    const flush = () => { if (words.length) pieces.push({ words, wordSpan }); words = []; wordSpan = []; };
    el.querySelectorAll('.wrd').forEach(sp => {
      const t = sp.textContent.replace(/\uFE0F/g, '').trim();
      const key = t.replace(/[.!?,]+$/, ''), punct = t.slice(key.length);   // "🔊." → icon + "."
      let say = INTRO_SAY[key] != null ? INTRO_SAY[key] + punct : (/[A-Za-z0-9]/.test(t) ? t : '');
      if (!say) return;
      if (say === ',') { if (words.length) words[words.length - 1] += ','; return; }
      if (/^the /.test(say) && /^(every|each)$/i.test(words[words.length - 1] || '')) say = say.slice(4);
      // past-tense "read" ("is read aloud") must sound like "red", not "reed" (Marcos 10/6)
      if (/^read[.!?,]?$/i.test(say) && /^(is|was|are|were|be|been|being)$/i.test(words[words.length - 1] || '')) say = say.replace(/^read/i, 'red');
      say.split(' ').forEach(w => { words.push(w); wordSpan.push(sp); });
      if (/[.!?]$/.test(say)) flush();
    });
    if (words.length && !/[.!?,]$/.test(words[words.length - 1])) words[words.length - 1] += '.';
    flush();
  });
  const factor = (typeof READ_SPEEDS !== 'undefined' && typeof readSpeed !== 'undefined' && READ_SPEEDS[readSpeed]) ? READ_SPEEDS[readSpeed].factor : 1;
  const rate = INTRO_RATE * factor;
  const token = ++introToken;
  const live = () => token === introToken && !screen.classList.contains('hidden');
  const sayPiece = k => {
    if (!live() || k >= pieces.length) return;
    const p = pieces[k];
    const text = p.words.join(' ');
    const starts = []; let pos = 0;
    p.words.forEach(w => { starts.push(pos); pos += w.length + 1; });
    const lit = new Set(p.wordSpan);
    let idx = -1, lastHeard = 0, startedAt = 0, viaVoice = false;
    const mark = j => {
      j = Math.max(0, Math.min(j, p.words.length - 1));
      if (j === idx) return;
      idx = j;
      lit.forEach(sp => sp.classList.remove('hl'));
      p.wordSpan[j].classList.add('hl');
    };
    // Watchdog: when the voice goes quiet about word positions (some voices
    // never report them, Chrome sometimes stops partway), step on at a
    // speaking pace — never past the last word, which stays lit until the end.
    // Pace comes from how long this voice really took on the sentences before
    // (first sentence: a guess), so the highlight keeps up on any voice.
    // (a hair quick on purpose: the last word stays lit until the voice ends, so early is safe, late is not)
    const wordMs = w => introMsPerChar ? 0.92 * (w.length + 1) * introMsPerChar : (120 + w.replace(/[^A-Za-z0-9]/g, '').length * 55) / rate;
    const tick = () => {
      if (!live()) return;
      // while the voice is reporting words it leads; step in only once it has gone quiet
      const base = wordMs(p.words[idx] || ''), quiet = Date.now() - lastHeard;
      const avg = Math.max(base, introMsPerWord || 0);   // a normal pause between reported words is never "quiet"
      if (idx >= 0 && viaVoice && quiet > avg * 1.8) {
        const n = Math.max(1, Math.floor(quiet / avg));   // catch up the words said while it was quiet
        viaVoice = false; mark(idx + n); lastHeard += n * avg;
      } else if (idx >= 0 && !viaVoice && quiet > base) {
        mark(idx + 1); lastHeard = Math.min(Date.now(), lastHeard + base);   // keep exact time between steps
      }
      introTimer = setTimeout(tick, 60);
    };
    const u = new SpeechSynthesisUtterance(text);
    english(u); u.rate = rate;
    u.onstart = () => { startedAt = lastHeard = Date.now(); mark(0); clearTimeout(introTimer); tick(); };
    u.onboundary = e => {
      if (e.name !== 'word') return;
      let j = 0;
      while (j + 1 < starts.length && starts[j + 1] <= e.charIndex) j++;
      mark(j); lastHeard = Date.now(); viaVoice = true;
    };
    u.onend = () => {
      clearTimeout(introTimer);
      const took = Date.now() - startedAt;
      if (startedAt && live() && took > 300) {   // learn the voice's real speed (skip cancelled/odd pieces)
        const perChar = took / (text.length + 1);
        introMsPerChar = introMsPerChar ? (introMsPerChar + perChar) / 2 : perChar;
        const perWord = took / p.words.length;
        introMsPerWord = introMsPerWord ? (introMsPerWord + perWord) / 2 : perWord;
      }
      lit.forEach(sp => sp.classList.remove('hl'));
      if (live()) introTimer = setTimeout(() => sayPiece(k + 1), 250);
    };
    window.speechSynthesis.speak(u);
  };
  sayPiece(0);
}

/* ── SESSION EVENT LOG ───────────────────────────────
   start · leave · return · resume · close · finish, each with the
   on-task clock. elapsed is time ON TASK: the timer pauses while the
   page is hidden and counts ticks, so a slept device cannot inflate it. */
function logEvent(kind, extra) {
  if (!app.events) app.events = [];
  app.events.push(Object.assign({
    at: new Date().toISOString(),
    e:  kind,
    q:  (app.currentIndex || 0) + 1,
    on: app.timerSeconds || 0
  }, extra || {}));
  if (app.events.length > 200) app.events.splice(0, app.events.length - 200);
}

/* ══════════════════════════════════════════════════════
   APP OBJECT
══════════════════════════════════════════════════════ */
document.addEventListener('keydown', e => {
  const m = document.getElementById('howto-modal');
  if (e.key === 'Escape' && m && !m.classList.contains('hidden')) app.howtoClose();
});

const app = {

  /* ── state ── */
  studentName:    '',
  currentSection: '',
  currentBank:    [],
  currentIndex:   0,
  score:          0,
  streak:         0,
  missedQuestions:[],
  responses:      {},
  currentAttemptNum: 1,
  selectedIndices:new Set(),
  questionLocked: false,
  timerSeconds:   0,
  timerInterval:  null,
  timerOn:        false,
  instructInterval: null,
  readInterval:   null,
  nextInterval:   null,

  /* ── screens ── */
  show(id) {
    ['start-screen','readaloud-screen','directions-screen','quiz-screen','end-screen','scoreboard-screen','slide-screen','teacher-screen','key-screen']
      .forEach(s => document.getElementById(s).classList.add('hidden'));
    document.getElementById(id).classList.remove('hidden');
    // a video on a screen that is going away stops (How It Works)
    document.querySelectorAll('video').forEach(v => { if (!document.getElementById(id).contains(v)) v.pause(); });
    // Leaving the quiz screen always drops the two-sided Comprehension layout
    if (id !== 'quiz-screen') this._applyCompLayout(false);
    window.scrollTo(0, 0);   // every new screen starts at the top
    hushReadAloud();
  },

  /* ── TWO-SIDED COMPREHENSION LAYOUT ── */
  _applyCompLayout(isComp) {
    const qs = document.getElementById('quiz-screen');
    if (qs) qs.classList.toggle('comp-mode', isComp);
    document.body.classList.toggle('comp-active', isComp);
  },

  /* ── INIT ── */
  init() {
    this.show('start-screen');
    document.getElementById('welcome-panel').classList.remove('hidden');
    document.getElementById('student-login-panel').classList.add('hidden');
  },

  /* ── READ ALOUD INTRO ── */
  showReadAloudIntro() {
    if (!REVIEW_OPEN && !SHARE_MODE) return;
    document.getElementById('welcome-panel').classList.add('hidden');
    this.show('readaloud-screen');
    introTimer = setTimeout(speakReadAloudIntro, 150);   // announces itself (show() just cancelled any speech; leaving first cancels this)
    const btn   = document.getElementById('readaloud-btn');
    const fill  = document.getElementById('readaloud-fill');
    const count = document.getElementById('readaloud-count');
    btn.disabled = true; btn.style.opacity = '0.45'; btn.style.cursor = 'not-allowed';
    count.textContent = 6;
    fill.style.transition = 'none';
    fill.style.width = '100%';
    requestAnimationFrame(() => requestAnimationFrame(() => {
      fill.style.transition = 'width 6s linear';
      fill.style.width = '0%';
    }));
    let remaining = 6;
    const iv = setInterval(() => {
      remaining--;
      count.textContent = remaining;
      if (remaining <= 0) {
        clearInterval(iv);
        btn.disabled = false; btn.style.opacity = '1';
        btn.style.cursor = 'pointer'; btn.textContent = howtoSeen() && !reviewMode ? "✅ Got It — Let's Go!" : "✅ Got It — Show Me How It Works!";
      }
    }, 1000);
  },

  /* ── DIRECTIONS ── */
  showDirections() {
    // How It Works was watched to the end on this device: straight to sign-in (▶ Watch How It Works is on the menu)
    if (!reviewMode && howtoSeen()) { this.showLogin(); return; }
    this.show('directions-screen');
    this.startInstructionsTimer();
  },

  /* ▶ Watch How It Works, again: the same video in a pop-up over the menu; ✕ (or Esc) closes it */
  howtoOpen() {
    stopActiveSpeech();
    const v = document.getElementById('howto-replay');
    howtoSources(v);
    document.getElementById('howto-modal').classList.remove('hidden');
    howtoPlay(v);
  },
  howtoClose() {
    const v = document.getElementById('howto-replay');
    if (v) v.pause();
    document.getElementById('howto-modal').classList.add('hidden');
  },

  showLogin() {
    if (this.instructInterval) { clearInterval(this.instructInterval); this.instructInterval = null; }
    window.speechSynthesis.cancel();
    document.querySelectorAll('.dir-text .wrd.hl').forEach(e => e.classList.remove('hl'));
    this.studentName = '';
    loggedInName = '';
    document.getElementById('resume-container').classList.add('hidden');
    document.getElementById('section-select').classList.add('hidden');
    const loginCard = document.getElementById('login-step-card');
    if (loginCard) loginCard.classList.remove('hidden');
    this.show('start-screen');
    document.getElementById('welcome-panel').classList.add('hidden');
    document.getElementById('student-login-panel').classList.remove('hidden');
    if (SHARE_MODE) this._shareSignIn();
  },

  /* Shared preview: no roster, no student number — straight to the parts. */
  _shareSignIn() {
    loggedInName     = 'Guest';
    this.studentName = 'Guest';
    const loginCard = document.getElementById('login-step-card');
    if (loginCard) loginCard.classList.add('hidden');
    const select = document.getElementById('section-select');
    select.classList.remove('hidden');
    // student-only pieces: the attempt rules and the score history
    select.querySelectorAll('div').forEach(el => {
      if (!el.querySelector('div, button') && /Rules:/.test(el.textContent)) el.style.display = 'none';
    });
    select.querySelectorAll('.score-btn').forEach(el => { el.style.display = 'none'; });
    applyLocks(this.studentName);
    // A guest sees the whole list open right away: every level, none locked
    // (Marcos 12/10: "so all sites similar to these with menus, will they all start for guests on the menu?" → "do now")
    const note = document.querySelector('#redo-list .ip-menu-note');
    if (note) note.textContent = 'Guests: every level is open. Tap any level to start.';
    this.toggleRedo(true);
    // …and ONLY the list: no step line, no Continue, no path, no fold button (style.css .guest-list-only). Marcos 12/10:
    // "wouldnt it be easier to skip the first photo and just have the second photo for guests?" → "Yes, all five"
    select.classList.add('guest-list-only');
    // One activity: its levels ARE the menu. The box goes (it only started Level 1, like the Level 1 button), a heading
    // says what to pick, and the top level says it's the test (applyLocks). Marcos 12/11: "Where is the menu?" → "this one too"
    const acts = Object.values(ACTIVITIES);
    const menu = select.querySelector('.rp-menu');
    if (acts.length === 1 && menu && !menu.querySelector('.guest-pick-head')) {
      menu.classList.add('one-act');
      const head = document.createElement('div');
      head.className = 'guest-pick-head';
      head.textContent = `${acts[0].icon} ${acts[0].short} · pick a level`;
      menu.querySelector('.ip-act').prepend(head);
    }
    this.checkResume();
  },

  /* ── NAME SELECT ── */
  onNameSelect() {
    const val = document.getElementById('name-select').value;
    const pinSec = document.getElementById('pin-section');
    const guestSec = document.getElementById('guest-name-section');
    document.getElementById('login-error').textContent = '';
    if (!val) { pinSec.classList.add('hidden'); return; }
    pinSec.classList.remove('hidden');
    if (val.startsWith('GUEST:')) {
      guestSec.classList.remove('hidden');
      document.getElementById('pin-label').textContent = '🔒 Enter guest code:';
    } else {
      guestSec.classList.add('hidden');
      document.getElementById('pin-label').textContent = '🔒 Enter your student number:';
    }
    setTimeout(() => document.getElementById('student-pin').focus(), 80);
  },

  /* ── LOGIN ── */
  attemptLogin() {
    const selVal = document.getElementById('name-select').value;
    const pin    = document.getElementById('student-pin').value.trim();
    const errEl  = document.getElementById('login-error');
    errEl.textContent = '';

    if (!selVal) { errEl.textContent = '⚠️ Please select your name.'; return; }
    if (!pin)    { errEl.textContent = '⚠️ Please enter your student number.'; return; }

    let matched = false;
    let displayName = '';

    if (selVal.startsWith('GUEST:')) {
      const code = selVal.replace('GUEST:', '');
      if (pin === code) {
        const firstName = (document.getElementById('guest-display-name').value || '').trim();
        if (!firstName) { errEl.textContent = '⚠️ Please enter your first name.'; return; }
        matched = true;
        displayName = firstName + ' (Guest)';
      } else {
        errEl.textContent = '❌ Incorrect guest code. Try again.'; return;
      }
    } else {
      const student = ROSTER.find(s => s.name === selVal);
      if (student && student.id === pin) {
        matched = true;
        displayName = selVal;
      } else {
        errEl.textContent = '❌ Incorrect student number. Try again.'; return;
      }
    }

    if (matched) {
      loggedInName       = displayName;
      this.studentName   = displayName;
      document.getElementById('student-pin').value = '';
      document.getElementById('login-error').textContent = '';
      const loginCard = document.getElementById('login-step-card');
      if (loginCard) loginCard.classList.add('hidden');
      document.getElementById('section-select').classList.remove('hidden');
      applyLocks(displayName);
      document.getElementById('resume-container').classList.add('hidden');   // shown once the sheet answers
      this.waitForSheetWork(displayName);
      const rmBtn = document.getElementById('review-mode-btn');
      if (rmBtn) rmBtn.classList.toggle('hidden', displayName !== 'Mr. O (Teacher)');
    }
  },

  /* The menu waits a moment while the sheet is asked for this student's work from other Chromebooks:
     their finished tries, and (11/12) their unfinished one — the resume card shows after both answers. */
  waitForSheetWork(name) {
    const menu = document.getElementById('section-select');
    const token = ++sheetProgressToken;
    menu.classList.add('loading-work');
    const spot = window.SpotSync ? SpotSync.restore(name) : Promise.resolve('skip');
    Promise.all([loadSheetProgress(name), spot]).then(([added]) => {
      if (token !== sheetProgressToken) return;           // another student signed in meanwhile
      menu.classList.remove('loading-work');
      if (loggedInName !== name) return;
      if (added) applyLocks(name);
      this.checkResume();
    });
  },

  /* ── ATTEMPT START ── */
  // "🔁 Do an activity again" opens (and closes) the full list of activities and levels
  toggleRedo(open) {
    const list = document.getElementById('redo-list');
    const btn = document.getElementById('redo-toggle');
    if (!list || !btn) return;
    const show = open == null ? list.classList.contains('hidden') : !!open;
    list.classList.toggle('hidden', !show);
    btn.setAttribute('aria-expanded', String(show));
    btn.textContent = show ? '✖ Hide the list' : '🔁 Do a level again';
  },

  // ▶ Continue: the student's next step in the class's order (see FLOW)
  continueFlow() {
    if (!this.studentName) return;
    const st = nextStep(this.studentName);
    if (st) this.attemptStart(st.section, st.level);
  },

  // The big button on an activity starts the student's next level
  startNext(section) {
    if (!this.studentName) return;
    this.attemptStart(section, nextLevelFor(this.studentName, section));
  },

  attemptStart(section, level) {
    if (!this.studentName) return;
    if (document.getElementById('section-select').classList.contains('loading-work')) return;   // still looking for their work
    level = level || nextLevelFor(this.studentName, section);
    // The gates (see PASS_PCT): no try limit, but a level waits for 70% on the one under it.
    // The Teacher PIN lets this one student past.
    const why = gateWait(this.studentName, section, level);
    if (why) {
      this.showPinModal(
        '🔒 Not Yet',
        `${getFirstName(this.studentName)}: ${why.charAt(0).toLowerCase() + why.slice(1)}. ` +
        `Teachers: enter your PIN to let this student start ${ACTIVITIES[section].short} Level ${level} now.`,
        () => this.startSession(section, level)
      );
      return;
    }
    this.startSession(section, level);
  },

  /* ── 🧑‍🏫 THE TEACHER SCREEN (see TEACHER_KEY) ── */
  promptTeacherReview() {
    if (teacherUnlocked()) { this.openTeacher(); return; }
    this.showPinModal('🧑‍🏫 Teacher', 'Enter the Teacher PIN.', () => {
      try { sessionStorage.setItem(TEACHER_KEY, '1'); } catch (e) {}
      this.openTeacher();
    });
  },

  _teacherPick() {
    let p = null;
    try { p = JSON.parse(sessionStorage.getItem(TEACHER_PICK_KEY) || 'null'); } catch (e) {}
    const section = p && ACTIVITIES[p.section] ? p.section : Object.keys(ACTIVITIES)[0];
    const level = p && LEVELS.includes(p.level) ? p.level : LEVELS[0];
    const version = p && p.version >= 1 && p.version <= versionCount(section, level) ? p.version : 1;
    return { section, level, version };
  },

  openTeacher() {
    stopActiveSpeech();
    this._renderTeacher(this._teacherPick());
    this.show('teacher-screen');
  },

  /* An activity and a level: one row of buttons each; the picked one is filled in. A level with a retry's
     passages (versionCount > 1) also shows a Version row. */
  teacherPick(change) {
    this._renderTeacher(Object.assign(this._teacherPick(), change));
  },

  _renderTeacher(t) {
    const vc = versionCount(t.section, t.level);
    if (!(t.version >= 1 && t.version <= vc)) t = Object.assign({}, t, { version: 1 });
    try { sessionStorage.setItem(TEACHER_PICK_KEY, JSON.stringify(t)); } catch (e) {}
    const btn = (on, label, change, id) =>
      `<button type="button" class="t-pick${on ? ' on' : ''}" data-id="${id}" aria-pressed="${on}" onclick='app.teacherPick(${JSON.stringify(change)})'>${label}</button>`;
    document.getElementById('t-sections').innerHTML = Object.values(ACTIVITIES)
      .map(a => btn(a.key === t.section, `${a.icon} ${escapeHtml(a.label)}`, { section: a.key }, a.key)).join('');
    document.getElementById('t-levels').innerHTML = LEVELS
      .map(L => btn(L === t.level, escapeHtml(levelLabel(L)), { level: L }, L)).join('');
    document.getElementById('t-version-row').classList.toggle('hidden', vc < 2);
    document.getElementById('t-versions').innerHTML = Array.from({ length: vc }, (_, i) =>
      btn(i + 1 === t.version, `Version ${i + 1}`, { version: i + 1 }, i + 1)).join('');
    document.getElementById('t-picked').textContent = this._teachLabel(t.section, t.level, t.version);
  },

  /* "Version N" only where a level has more than one */
  _teachLabel(section, level, version) {
    return `${ACTIVITIES[section].label} · ${levelLabel(level)}${versionCount(section, level) > 1 ? ` · Version ${version || 1}` : ''}`;
  },

  /* 👀 Try it as a student: the guest view, started on this activity and level */
  teacherTry() {
    const t = this._teacherPick();
    location.href = `${location.pathname}${window.SHARE_LINK}&teach=${t.section}.${t.level}${t.version > 1 ? '.' + t.version : ''}`;
  },

  /* 🖥️ Slide Mode: the activity's lesson cards — the same at every level, so the level picked does not matter */
  teacherSlides() {
    this.openSlides(this._teacherPick().section);
  },

  /* ✅ Answer key: every question of the picked activity and level, in order — each passage once (numbered
     paragraphs) before its questions; the right answer marked; a small trap tag under each wrong choice (the
     trap's words and the note a child sees after that miss, like the Lab's key); why; Part A and Part B with the
     R.A.D. answer they make. Click a sentence: the right sentence, and each sentence with its own note.
     Printed, it starts with a title that says which activity and level it is (Marcos 11/4: "every print version
     should have a title"). */
  teacherKey() {
    const t = this._teacherPick();
    const passages = levelData(t.section, t.level, t.version);
    const bank = sectionBank(t.section, t.level, t.version);
    const steps = lines => `<ol class="key-why-steps">${(lines || []).map(l => `<li>${escapeHtml(l)}</li>`).join('')}</ol>`;
    const label = this._teachLabel(t.section, t.level, t.version);
    const html = [`<div class="key-print-head"><h1>${escapeHtml(window.FTP_TITLE)} — Answer Key · ${escapeHtml(label)}</h1>` +
      `<p>Mr. O's 4th Grade · 6 questions, ${bank.length} answers · the right answer has a ✅</p></div>`,
      `<p class="key-note">Each child sees the one-answer choices in a shuffled order, so there are no letters here. ` +
      `Pick two keeps this order; pick three keeps passage order. Every wrong sentence is TRUE: its lines say what it tells instead.</p>`];
    passages.forEach(p => html.push(`<div class="key-story">${this._passageBodyHTML(p, true)}</div>`));
    bank.forEach(q => {
      const where = `Question ${q.num} of 6 · ${escapeHtml(q.kind)}${q.part ? ` · Part ${q.part}` : ''}${q.pick > 1 ? ` · pick ${q.pick}` : ''}`;
      const list = q.choices.map((x, i) => {
        const right = q.answers.includes(i);
        return `<li class="${right ? 'key-right' : ''}">${q.proof ? quoted(x) : escapeHtml(x)}${right ? ' ✅' : ''}${steps(q.whys[i])}</li>`;
      }).join('');
      html.push(`<div class="key-q"><p class="key-where">${where}</p><p class="key-ask">${q.part ? `<span class="part-pill">Part ${q.part}</span> ` : ''}${boldHtml(q.q)}</p><ul class="key-choices">${list}</ul></div>`);
    });
    document.getElementById('key-title').textContent = `✅ Answer key · ${label}`;
    document.getElementById('key-body').innerHTML = html.join('');
    this.show('key-screen');
  },

  backToTeacher() {
    stopActiveSpeech();
    if (TEACH) { location.href = `${location.pathname}${window.SHARE_TEACHER ? window.SHARE_LINK : ''}#teacher`; return; }   // a teacher/admin guest keeps the guest link
    this.openTeacher();
  },

  exitTeacher() {
    try { sessionStorage.removeItem(TEACHER_KEY); } catch (e) {}
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
    this.exitReviewMode();
  },

  /* A Try-it link: signed in as the guest, one tap to start (the tap also lets the device speak) */
  _teachReady() {
    const t = TEACH;
    this._shareSignIn();   // the guest, with the guest's path behind it (Back to My Menu at the end)
    document.getElementById('student-login-panel').classList.add('hidden');
    document.getElementById('welcome-panel').classList.add('hidden');
    document.getElementById('teach-bar').classList.remove('hidden');
    document.body.classList.add('teach-on');
    document.getElementById('teach-what').textContent = this._teachLabel(t.section, t.level, t.version);
    document.getElementById('teach-ready').classList.remove('hidden');
  },

  teachStart() {
    document.getElementById('teach-ready').classList.add('hidden');
    this.startSession(TEACH.section, TEACH.level, TEACH.version);
  },

  /* ⏩ Skip the wait: opens what a student is waiting on right now — a lesson card's Next, the passage's or the
     question's locked choices, the Listen after a miss and the pause after an answer. Each opens the way the
     wait running out (or hearing it to the end) does. */
  teacherSkipWait() {
    stopActiveSpeech();
    this._openCardNext();
    if (this._readOpen) this._readOpen();
    if (this.nextInterval) {
      clearInterval(this.nextInterval);
      this.nextInterval = null;
      document.getElementById('next-timer-bar').classList.add('hidden');
      this.soakDone = true;
    }
    if (this.mustHear) {
      this.mustHear = false;
      const listen = document.getElementById('listen-btn');
      if (listen) { listen.disabled = false; listen.classList.add('heard'); listen.textContent = '🔊 Listen again'; }
      const note = document.getElementById('listen-note');
      if (note) note.textContent = '';
    }
    if (this.questionLocked && !document.getElementById('quiz-screen').classList.contains('hidden')) {
      this.soakDone = true;
      this._maybeShowNext();
    }
  },

  /* Go anywhere in the run (Marcos 10/28: "teacher mode should be able to go anywhere" · "besides a drop down
     menu, have an arrow right or left to skip forward or backward"): the activity's lesson cards, then the
     level's questions. A question skipped is not scored. */
  _teachList() {
    const cards = ACTIVITIES[this.currentSection].data.cards || [];
    const bank = this.currentBank || [];
    return cards.map((c, i) => ({ kind: 'card', i, label: `📘 Lesson card ${i + 1}: ${c.title}` }))
      .concat(bank.map((q, i) => ({ kind: 'q', i, label: `❓ Question ${i + 1} of ${bank.length}${q.part ? ' · Part ' + q.part : ''}` })));
  },

  _teachAt() {
    const inCards = document.getElementById('quiz-screen').classList.contains('card-mode');
    return this._teachList().findIndex(it => inCards ? it.kind === 'card' && it.i === this._cardAt : it.kind === 'q' && it.i === this.currentIndex);
  },

  _teachSync() {
    const list = this._teachList();
    const jump = document.getElementById('teach-jump');
    document.getElementById('teach-bar').classList.add('started');
    if (jump.options.length !== list.length) jump.innerHTML = list.map((it, k) => `<option value="${k}">${escapeHtml(it.label)}</option>`).join('');
    const at = this._teachAt();
    jump.value = String(at);
    document.getElementById('teach-prev').disabled = at <= 0;
    document.getElementById('teach-next').disabled = at < 0 || at >= list.length - 1;
  },

  teachGo(k) {
    const it = this._teachList()[k];
    if (!it) return;
    stopActiveSpeech();
    stopConfetti();
    if (this.readInterval) { clearInterval(this.readInterval); this.readInterval = null; }
    this._readOpen = null;
    if (this.nextInterval) { clearInterval(this.nextInterval); this.nextInterval = null; }
    if (document.getElementById('quiz-screen').classList.contains('hidden')) this._enterQuiz();
    if (it.kind === 'card') {
      if (!document.getElementById('quiz-screen').classList.contains('card-mode')) this._showCards();
      this._cardAt = it.i;
      this._renderCard();
    } else {
      if (!(this.cardsSeen || []).includes(0)) (this.cardsSeen = this.cardsSeen || []).push(0);
      this.currentIndex = it.i;
      this.renderQuestion();
    }
  },

  teachStep(d) { const at = this._teachAt(); if (at >= 0) this.teachGo(at + d); },

  /* ── SLIDE MODE (Teacher Access) ──
     Marcos 10/19 (R.A.D. Practice): "can we add slide mode to teacher access in addition
     to review mode". The activity's lesson cards as big slides, in teaching order. TEACHING
     ONLY (Marcos 10/30, "make that the standard moving forward"): never a level's passages
     or questions — a child's try at a level gets that level's questions, so showing them on
     the board gave away the answers. For calling a kid up to the desk or the board with the
     real lesson to refer to. Next / Back, the arrow keys and a clicker's Page Down / Page Up,
     and a jump list. Nothing is timed, scored, saved or sent. */
  openSlides(section) {
    const act = ACTIVITIES[section];
    const list = (act.data.cards || []).map((card, i) => ({ kind: 'card', card, label: `📘 Lesson card ${i + 1}: ${card.title}` }));
    this._slides = { section, list, at: 0 };
    this.show('slide-screen');
    document.body.classList.add('slides-active');
    const jump = document.getElementById('sl-jump');
    jump.innerHTML = list.map((s, i) => `<option value="${i}">${i + 1}. ${escapeHtml(s.label)}</option>`).join('');
    document.getElementById('sl-title').textContent = `🖥️ Slide Mode · ${act.short}`;
    this._renderSlide();
  },

  _renderSlide() {
    const S = this._slides;
    const s = S.list[S.at];
    stopActiveSpeech();
    document.getElementById('sl-count').textContent = `Slide ${S.at + 1} of ${S.list.length}`;
    document.getElementById('sl-jump').value = String(S.at);
    const body = document.getElementById('sl-body');
    body.innerHTML = `<h2 class="sl-h rp-say">${escapeHtml(s.card.title)}</h2>` +
      `<div class="lc-blocks">${s.card.blocks.map(b => this._cardBlockHTML(b)).join('')}</div>`;
    const last = S.at + 1 >= S.list.length;
    const next = document.getElementById('sl-next');
    next.disabled = last;
    next.textContent = last ? '🏁 Last slide' : 'Next ▶';
    document.getElementById('sl-back').disabled = S.at === 0;
    document.getElementById('sl-prev').disabled = S.at === 0;
    document.getElementById('sl-fwd').disabled = last;
    window.scrollTo(0, 0);   // a new slide starts at the top
    this._fitSlide();
  },

  /* As big as fits above the Back / Next bar: at most 1.35×, never under 0.95× (the size
     students see), so a long card scrolls rather than shrinking past that. */
  _fitSlide() {
    const body = document.getElementById('sl-body');
    if (window.innerWidth <= 700) { body.style.zoom = '1'; return; }
    body.style.zoom = '1';
    const top = body.getBoundingClientRect().top + window.scrollY;
    const room = window.innerHeight - top - document.querySelector('.sl-nav').getBoundingClientRect().height - 8;
    const fit = v => Math.round(Math.max(0.95, Math.min(1.35, v)) * 100) / 100;
    let z = fit(room / Math.max(1, body.getBoundingClientRect().height));
    // Bigger text wraps into more lines, so measure again at that size and step down until it fits
    for (let k = 0; k < 10; k++) {
      body.style.zoom = String(z);
      const h = body.getBoundingClientRect().height;
      if (h <= room || z <= 0.95) break;
      z = fit(Math.min(z - 0.02, z * room / h));
    }
  },

  slideNext() {
    const S = this._slides;
    if (!S || S.at + 1 >= S.list.length) return;
    S.at += 1;
    this._renderSlide();
  },

  slideBack() {
    const S = this._slides;
    if (!S || S.at === 0) return;
    S.at -= 1;
    this._renderSlide();
  },

  slideGo(i) {
    const S = this._slides;
    if (!S || !(i >= 0 && i < S.list.length)) return;
    S.at = i;
    this._renderSlide();
  },

  exitSlides() {
    stopActiveSpeech();
    this._slides = null;
    document.getElementById('sl-body').innerHTML = '';
    document.body.classList.remove('slides-active');
    this.openTeacher();
  },

  exitReviewMode() {
    reviewMode    = false;
    reviewAutoRun = false;
    this.stopTimerEngine();
    const banner = document.getElementById('review-mode-banner');
    if (banner) banner.classList.add('hidden');
    this.show('start-screen');
    document.getElementById('welcome-panel').classList.remove('hidden');
    document.getElementById('student-login-panel').classList.add('hidden');
  },

  _autoAnswer() {
    const q = this.currentBank[this.currentIndex];
    if (q.type === 'hot') {
      const el = document.querySelector(`#q-show .hot-s[data-i="${q.answer}"]`);
      if (el) this._selectHot(q.answer, el, true);
    } else {
      document.querySelectorAll('.answer-btn').forEach((btn, i) => {
        if ((q.answers || [q.answer]).includes(i)) { this.selectedIndices.add(i); btn.classList.add('selected'); }
      });
    }
    setTimeout(() => this.confirmAnswer(), 600);
  },

  /* ── START SESSION ── */
  startSession(section, level, version) {
    level = level || 1;
    this.events = []; this.startedAt = new Date().toISOString();
    this.finishedAt = '';
    tabSwitchCount = 0;
    const warnBanner = document.getElementById('tab-warning-banner');
    if (warnBanner) warnBanner.classList.add('hidden');
    const banner = document.getElementById('review-mode-banner');
    if (banner) {
      banner.classList.toggle('hidden', !reviewMode);
      const label = banner.querySelector('span');
      if (label) label.textContent = reviewAutoRun
        ? '🔍 Teacher Review Mode — auto-run'
        : '🔍 Teacher Review Mode — tap Next to advance';
    }
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(AWOC_SESSION_ID_KEY);
    this.currentSection = section;
    this.level          = level;
    this.score          = 0;
    this.streak         = 0;
    this.missedQuestions= [];
    this.responses      = {};
    this.currentIndex   = 0;
    this.questionLocked = false;   // a finished section leaves it set
    this.timerSeconds   = 0;
    this.currentAttemptNum = reviewMode ? 1 : triesOf(this.studentName, section, level).length + 1;
    this.sessionBase = SESSION_ID;
    // Try 1 of a level → version 1, a retry → version 2 … (👀 Try it as a student runs the version picked)
    this.version = version || versionForTry(section, level, this.currentAttemptNum - 1);

    // Each choice keeps its why lines (and its place in the passage) when the choices are shuffled.
    // Pick two keeps the writer's mixed order; pick three keeps passage order (fixed).
    const shuffleQ = q => {
      const order = q.choices.map((_, i) => i);
      if (!q.fixed) shuffle(order);
      const answers = order.map((o, i) => (q.answers.includes(o) ? i : -1)).filter(i => i >= 0);
      return Object.assign({}, q, {
        choices: order.map(i => q.choices[i]), whys: order.map(i => q.whys[i]),
        sents: q.sents ? order.map(i => q.sents[i]) : null, answers, answer: answers[0]
      });
    };

    // The questions keep their order: passage 1's, then passage 2's, Part A before Part B.
    this.currentBank = sectionBank(section, level, this.version).map(shuffleQ);
    // The lesson cards play on a student's first try of an activity. After a finished try
    // (any level) the climb goes straight to the passage. Teacher Access always shows them.
    const triedBefore = !reviewMode && LEVELS.some(L => triesOf(this.studentName, section, L).length);
    this.cardsSeen = triedBefore ? [0] : [];

    this._enterQuiz();
    logEvent('start', { v: this.version, L: level });
    this.startTimer();
    this.renderQuestion();
    submitScorePartial();   // on the dashboard as In Progress the moment a student starts (11/9)
  },

  // Quiz screen in the test's layout: the passage on the left, the question on the right
  _enterQuiz() {
    this.show('quiz-screen');
    this._applyCompLayout(true);
  },

  /* ── RESUME ── */
  checkResume() {
    const saved = localStorage.getItem(STORAGE_KEY);
    const rc = document.getElementById('resume-container');
    const sectionSelect = document.getElementById('section-select');
    if (saved && rc) {
      const data = JSON.parse(saved);
      if (this.studentName && data.studentName === this.studentName) {
        rc.classList.remove('hidden');
        const qNum = Math.min(data.currentIndex + 1, data.currentBank.length);
        document.getElementById('resume-detail').textContent =
          `${SECTION_LABELS[data.currentSection]} · Level ${data.level || 1} — Q${qNum} of ${data.currentBank.length}`;
        if (sectionSelect) sectionSelect.classList.add('hidden');
      } else {
        rc.classList.add('hidden');
        if (sectionSelect && this.studentName) sectionSelect.classList.remove('hidden');
      }
    } else if (rc) {
      rc.classList.add('hidden');
      if (sectionSelect && this.studentName) sectionSelect.classList.remove('hidden');
    }
  },

  resumeSession() {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (!saved) return;
    this.studentName    = saved.studentName;
    this.currentSection = saved.currentSection;
    this.currentBank    = saved.currentBank;
    this.currentIndex   = saved.currentIndex;
    this.score          = saved.score;
    this.streak         = saved.streak || 0;
    this.missedQuestions= saved.missedQuestions || [];
    this.responses      = saved.responses || {};
    this.timerSeconds   = saved.timerSeconds || 0;
    this.currentAttemptNum = saved.currentAttemptNum || 1;
    this.sessionBase    = saved.sessionBase || SESSION_ID;
    this.questionLocked = false;
    tabSwitchCount      = saved.tabSwitches || 0;
    this.cardsSeen = saved.cardsSeen || [];
    this.version = saved.version || 1;           // the saved questions are already that version's
    this.level = saved.level || 1;
    this.events = saved.events || [];
    this.startedAt = saved.startedAt || new Date().toISOString();
    this.finishedAt = '';
    logEvent('resume');
    this._enterQuiz();
    this.startTimer();
    // Saved right after answering the last question → nothing left to ask
    if (this.currentIndex >= this.currentBank.length) { this._finishSession(); return; }
    this.renderQuestion();
    if (!this.currentIndex) submitScorePartial();   // a student who comes back shows up again right away (later items send their own)
  },

  saveProgress() {
    if (reviewMode) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      studentName:     this.studentName,
      currentSection:  this.currentSection,
      currentBank:     this.currentBank,
      currentIndex:    this.questionLocked ? this.currentIndex + 1 : this.currentIndex, // answered → resume at the next one
      score:           this.score,
      streak:          this.streak,
      missedQuestions: this.missedQuestions,
      responses:       this.responses,
      timerSeconds:    this.timerSeconds,
      currentAttemptNum: this.currentAttemptNum,
      sessionBase:     this.sessionBase,
      tabSwitches:     tabSwitchCount,
      cardsSeen: this.cardsSeen || [],
      version: this.version || 1,
      level: this.level || 1,
      events: this.events,
      startedAt: this.startedAt
    }));
  },

  discardProgress() {
    this.showPinModal(
      '🗑️ Discard Progress',
      'Enter Teacher PIN to clear the current in-progress session. The student will start fresh.',
      () => {
        localStorage.removeItem(STORAGE_KEY);
        document.getElementById('resume-container').classList.add('hidden');
        applyLocks(this.studentName);
        this.checkResume();
      }
    );
  },

  /* ── OVERALL TIMER ── */
  startTimer() {
    this.stopTimerEngine();
    this.timerOn = true;
    this.timerInterval = setInterval(() => {
      this.timerSeconds++;
      this._tickTimer();
      if (this.timerSeconds % 30 === 0) this.saveProgress();
    }, 1000);
  },

  stopTimerEngine() {
    if (this.timerInterval) { clearInterval(this.timerInterval); this.timerInterval = null; }
    this.timerOn = false;
  },

  _tickTimer() {
    const m = String(Math.floor(this.timerSeconds / 60)).padStart(2, '0');
    const s = String(this.timerSeconds % 60).padStart(2, '0');
    const el = document.getElementById('timer-display');
    if (el) el.textContent = `${m}:${s}`;
  },

  /* ── HOW IT WORKS LOCK: "I'm Ready" opens when the video ends (was a 15 s wait over written directions) ── */
  startInstructionsTimer() {
    if (this.instructInterval) { clearInterval(this.instructInterval); this.instructInterval = null; }
    const btn   = document.getElementById('ready-btn');
    const video = document.getElementById('howto-video');
    const wait  = document.getElementById('howto-wait');
    if (!btn || !video) return;
    howtoSources(video);
    const open = () => {
      btn.disabled = false; btn.style.opacity = '1'; btn.style.cursor = 'pointer';
      btn.textContent = "✅ I'm Ready — Let's Begin!";
      if (wait) wait.classList.add('hidden');
    };
    if (reviewMode) { open(); return; }
    btn.disabled = true; btn.style.opacity = '0.45'; btn.style.cursor = 'not-allowed';
    btn.textContent = '⏳ Watch the video first…';
    if (wait) wait.classList.remove('hidden');
    // no skipping ahead the first time: a jump past what has played goes back to it
    let furthest = 0;
    video.ontimeupdate = () => { if (!video.seeking && video.currentTime > furthest) furthest = video.currentTime; };
    video.onseeking = () => { if (!howtoSeen() && video.currentTime > furthest + 1) video.currentTime = furthest; };
    video.onended = () => {
      try { localStorage.setItem(HOWTO_SEEN_KEY, '1'); } catch (e) { /* private mode: it just plays again next time */ }
      open();
    };
    howtoPlay(video);
  },

  /* ── READING LOCK ──
     12 s on every question. The first question of each passage waits longer, so the
     passage gets read first: about 1 second for every 5 words, 20 to 60 seconds. */
  _readSecs() {
    const q = this.currentBank[this.currentIndex];
    const prev = this.currentBank[this.currentIndex - 1];
    if (prev && prev.passage === q.passage) return { secs: READ_SECS, first: false };
    const p = levelData(this.currentSection, this.level || 1, this.version)[q.passage];
    const words = p ? p.paragraphs.join(' ').split(/\s+/).length : 0;
    return { secs: Math.min(60, Math.max(20, Math.round(words / 5))), first: true };
  },

  startReadTimer() {
    if (this.readInterval) { clearInterval(this.readInterval); this.readInterval = null; }
    const bar   = document.getElementById('reading-timer-bar');
    const fill  = document.getElementById('reading-fill');
    const count = document.getElementById('reading-count');
    const label = document.getElementById('reading-label');
    const setLocked = on => {
      this._hotLocked = on;
      document.querySelectorAll('.answer-btn').forEach(b => { b.classList.toggle('locked-choice', on); b.disabled = on; });
      document.querySelectorAll('#q-show .hot-s').forEach(el => el.classList.toggle('locked-choice', on));
    };

    if (reviewMode) {
      bar.classList.add('hidden');
      setLocked(false);
      setTimeout(() => this._autoAnswer(), 300);
      return;
    }

    const { secs, first } = this._readSecs();
    if (label) label.textContent = first ? '📖 Read the passage first — answers unlock in' : '📖 Read carefully — answers unlock in';
    bar.classList.remove('hidden');
    count.textContent = secs;
    fill.style.transition = 'none';
    fill.style.width = '100%';
    requestAnimationFrame(() => requestAnimationFrame(() => {
      fill.style.transition = `width ${secs}s linear`;
      fill.style.width = '0%';
    }));

    setLocked(true);

    // the wait running out opens the choices; so does the teacher's ⏩ Skip the wait (teacherSkipWait)
    const open = () => {
      if (this.readInterval) { clearInterval(this.readInterval); this.readInterval = null; }
      this._readOpen = null;
      bar.classList.add('hidden');
      setLocked(false);
      document.getElementById('confirm-btn').classList.remove('hidden');
    };
    this._readOpen = open;
    let remaining = secs;
    this.readInterval = setInterval(() => {
      remaining--;
      count.textContent = remaining;
      if (remaining <= 0) open();
    }, 1000);
  },

  /* ── NEXT SOAK (6s) ── */
  startNextTimer(onDone) {
    if (this.nextInterval) { clearInterval(this.nextInterval); this.nextInterval = null; }
    const bar   = document.getElementById('next-timer-bar');
    const fill  = document.getElementById('next-fill');
    const count = document.getElementById('next-count');

    if (reviewMode) {
      bar.classList.add('hidden');
      if (reviewAutoRun) {
        setTimeout(() => this.nextQuestion(), 800);
      } else {
        document.getElementById('next-btn').classList.remove('hidden');
      }
      return;
    }

    this.soakDone = false;
    bar.classList.remove('hidden');
    count.textContent = NEXT_SECS;
    fill.style.transition = 'none';
    fill.style.width = '100%';
    requestAnimationFrame(() => requestAnimationFrame(() => {
      fill.style.transition = `width ${NEXT_SECS}s linear`;
      fill.style.width = '0%';
    }));

    let remaining = NEXT_SECS;
    this.nextInterval = setInterval(() => {
      remaining--;
      count.textContent = remaining;
      if (remaining <= 0) {
        clearInterval(this.nextInterval);
        this.nextInterval = null;
        bar.classList.add('hidden');
        this.soakDone = true;
        this._maybeShowNext();   // after a miss, Next also waits for the Listen
        if (onDone) onDone();
      }
    }, 1000);
  },

  /* ── LESSON CARDS ──
     Every activity opens with its lesson cards (data/rad.js `cards`), one card
     at a time. The card reads itself line by line, each word lighting up, and
     every line also has its own 🔊. Next opens when the voice reaches the end of
     the card — or, on a device with no voice, after a wait long enough to read
     the card. Cards are not scored. cardsSeen remembers the cards were shown,
     so a resume goes straight back to the questions. */
  _needsCards() {
    const act = ACTIVITIES[this.currentSection];
    return !!act && this.currentIndex === 0 && (act.data.cards || []).length > 0 &&
           !(this.cardsSeen || []).includes(0);
  },

  _showCards() {
    this._cards  = ACTIVITIES[this.currentSection].data.cards;
    this._cardAt = 0;
    this.questionLocked = false;   // a save during the cards must not skip the first question
    document.getElementById('quiz-screen').classList.add('card-mode');
    this._applyCompLayout(false);
    this._renderCard();
  },

  _cardBlockHTML(b) {
    const ex = (cls, icon, text, why) => sayBlockHTML(`rp-ex ${cls}`,
      `<span class="rp-ex-icon" aria-hidden="true">${icon}</span><span class="rp-ex-text">“${escapeHtml(text)}”</span><span class="rp-ex-why">${escapeHtml(why)}</span>`);
    if (b.p)      return sayBlockHTML('rp-p', escapeHtml(b.p));
    if (b.term)   return sayBlockHTML('ip-term', `<strong class="ip-term-word">${escapeHtml(b.term)}</strong> means ${escapeHtml(b.means || '')}`) +
                    (b.ex ? sayBlockHTML('ip-term-ex', escapeHtml(b.ex), 'For example:') : '');
    if (b.quote)  return sayBlockHTML('ip-excerpt', escapeHtml(b.quote), '📄 From the passage:');
    if (b.ask)    return sayBlockHTML('rp-ask', escapeHtml(b.ask), 'Test question:');
    if (b.chart)  return chartHTML(b.chart);
    if (b.rows)   return b.rows.map(r => sayBlockHTML('rp-step',
                    `<span class="rp-letter"${/[A-Za-z0-9]/.test(r[0]) && !/^\d+$/.test(r[0]) ? '' : ' data-noread'}>${escapeHtml(r[0])}</span>${escapeHtml(r[1])}`)).join('');
    if (b.rad)    return sayBlockHTML('rp-model', radAnswerHTML(b.rad), 'R.A.D. answer:');
    if (b.good)   return ex('rp-good', '✔', b.good, b.why);
    if (b.bad)    return ex('rp-bad', '✘', b.bad, b.why);
    return '';
  },

  _renderCard() {
    stopActiveSpeech();
    clearTimeout(this._cardUnlock);
    clearTimeout(this._cardSpeak);
    clearTimeout(this._cardPause);
    const c   = this._cards[this._cardAt];
    const box = document.getElementById('learn-card');
    const last = this._cardAt + 1 >= this._cards.length;
    document.getElementById('progress-text').textContent = `Lesson card ${this._cardAt + 1} of ${this._cards.length}`;
    document.getElementById('score-text').textContent    = `${getFirstName(this.studentName)} · ${this.score}`;
    document.getElementById('progress-fill').style.width = '0%';
    document.getElementById('streak-bar').textContent    = '';
    box.innerHTML = `
      <div class="lc-top">
        <button class="speak-btn" id="lc-speak" onclick="app.speakCard()" title="Hear this whole card" aria-label="Hear this whole card">🔊</button>
        <span class="lc-kicker">📘 Listen to the lesson</span>
      </div>
      <h2 class="lc-title rp-say">${escapeHtml(c.title)}</h2>
      <div class="lc-blocks">${c.blocks.map(b => this._cardBlockHTML(b)).join('')}</div>
      <p class="lc-note" id="lc-note" aria-live="polite">Listen to the end of the card. Then the Next button opens.</p>
      <div class="lc-btns">
        ${this._cardAt > 0 ? '<button class="action-btn lc-back" onclick="app.prevCard()">⬅️ Back</button>' : ''}
        <button id="lc-next" class="action-btn" onclick="app.nextCard()" disabled>⏳ Listen first…</button>
      </div>`;
    box.classList.remove('hidden');
    window.scrollTo(0, 0);
    this._cardLast = last;
    this.saveProgress();
    if (TEACH) this._teachSync();   // 👀 Try it as a student: the bar's menu follows the run
    if (reviewMode) { this._openCardNext(); if (reviewAutoRun) setTimeout(() => this.nextCard(), 500); return; }
    // The button opens when the voice finishes the card. Only a device with NO voice (nothing started within
    // 4 s) gets it after a wait long enough to read the card: the reading-time timer used to run even while the
    // voice was still reading, and opened Next before the card was heard (Marcos 10/30: "RAD practice i saw
    // allowed it"; Parts of Speech HQ's fix of 10/28).
    const words = Array.from(box.querySelectorAll('.rp-say')).reduce((n, el) => n + el.textContent.split(/\s+/).filter(w => /[A-Za-z0-9]/.test(w)).length, 0);
    this._cardVoiceStarted = false;
    this._cardUnlock = setTimeout(() => {
      if (this._cardVoiceStarted) return;
      this._cardUnlock = setTimeout(() => this._openCardNext(), Math.max(0, Math.min(40000, Math.max(10000, words * 450)) - LISTEN_START_WAIT));
    }, LISTEN_START_WAIT);
    this._cardSpeak = setTimeout(() => this.speakCard(), 250);
  },

  _openCardNext() {
    clearTimeout(this._cardUnlock);
    const btn = document.getElementById('lc-next');
    if (!btn || !btn.disabled) return;
    btn.disabled = false;
    btn.textContent = this._cardLast ? 'Start practicing ➡️' : 'Next card ➡️';
    clearStoppedNote(document.getElementById('lc-speak'));
    const note = document.getElementById('lc-note');
    if (note) { note.classList.remove('lc-stopped'); note.textContent = '✅ You can go on.'; }
  },

  /* Stopped before the end (⏹, or another 🔊): Next stays shut, and the note says what to do — read aloud (10/30) */
  _cardStoppedEarly() {
    const next = document.getElementById('lc-next');
    if (next && next.disabled) sayStoppedNote(document.getElementById('lc-note'), '👆 Tap the 🔊 speaker at the top to hear the whole card. Then the Next button opens.', document.getElementById('lc-speak'));
  },

  /* Reads the whole card, one block at a time, lighting each word */
  speakCard() {
    const btn = document.getElementById('lc-speak');
    const box = document.getElementById('learn-card');
    if (!btn || !box) return;
    // a stopped reading may still have its next line waiting out the pause: it must not come in on top of this one
    clearTimeout(this._cardPause);
    if (activeSpeakBtn === btn) { stopActiveSpeech(); this._cardStoppedEarly(); return; }
    stopActiveSpeech();
    // the card's own lines (not the note under it)
    const lines = Array.from(box.querySelectorAll('.rp-say')).filter(el => !el.closest('.lc-note')).map(blockSpans).filter(s => s.length);
    if (!lines.length) { this._openCardNext(); return; }
    activeSpeakBtn = btn; btn.textContent = '⏹';
    clearStoppedNote(btn, document.getElementById('lc-note'));
    const sayLine = k => {
      if (activeSpeakBtn !== btn) { this._cardStoppedEarly(); return; }   // stopped before the end: Next stays shut until the whole card is heard
      if (k >= lines.length) { btn.textContent = '🔊'; activeSpeakBtn = null; this._openCardNext(); return; }
      const spans = lines[k];
      let text = spokenOf(spans);
      if (!/[.!?:,]["”’]?$/.test(text)) text += '.';
      const u = new SpeechSynthesisUtterance(text);
      english(u); u.rate = 0.82;
      u.onstart = () => { this._cardVoiceStarted = true; };
      u.onboundary = e => {
        if (e.name !== 'word') return;
        box.querySelectorAll('.wrd.hl').forEach(el => el.classList.remove('hl'));
        lightAt(spans, u.text, e.charIndex);
      };
      u.onend = () => {
        box.querySelectorAll('.wrd.hl').forEach(el => el.classList.remove('hl'));
        this._cardPause = setTimeout(() => sayLine(k + 1), LINE_PAUSE_MS);
      };
      addHighlightFallback(u, spans);
      window.speechSynthesis.speak(u);
    };
    sayLine(0);
  },

  nextCard() {
    stopActiveSpeech();
    clearTimeout(this._cardUnlock);
    clearTimeout(this._cardPause);
    clearTimeout(this._cardSpeak);
    this._cardAt++;
    if (this._cardAt < this._cards.length) { this._renderCard(); return; }
    this.cardsSeen.push(0);
    this._leaveCards();
    this.saveProgress();
    this.renderQuestion();
    submitScorePartial();   // past the cards: the dashboard moves from "📖 Lesson cards" to question 1 (11/11)
  },

  prevCard() {
    if (this._cardAt <= 0) return;
    this._cardAt -= 1;
    this._renderCard();
  },

  _leaveCards() {
    clearTimeout(this._cardUnlock);
    clearTimeout(this._cardPause);
    clearTimeout(this._cardSpeak);
    document.getElementById('quiz-screen').classList.remove('card-mode');
    const box = document.getElementById('learn-card');
    if (box) { box.classList.add('hidden'); box.innerHTML = ''; }
  },

  /* ── RENDER QUESTION ── */
  renderQuestion() {
    if (this._needsCards()) { this._showCards(); return; }
    this._leaveCards();
    this._applyCompLayout(true);
    const q      = this.currentBank[this.currentIndex];
    const total  = this.currentBank.length;

    document.getElementById('progress-text').textContent =
      `Level ${this.level || 1} · Question ${q.num || this.currentIndex + 1} of ${q.num ? (window.FTP_QUESTIONS || []).length : total}` + (q.part ? ` · Part ${q.part}` : '');   // 6 questions (8 answers)
    document.getElementById('score-text').textContent =
      `${getFirstName(this.studentName)} · ${this.score}`;
    document.getElementById('progress-fill').style.width =
      `${(this.currentIndex / total) * 100}%`;

    this._renderStreak();

    document.getElementById('question-text').innerHTML =
      wrapWords((q.part ? `<span class="part-pill">Part ${q.part}</span> ` : '') + boldHtml(q.q));
    document.getElementById('q-before').innerHTML = this._beforeHTML(q);
    document.getElementById('q-show').innerHTML = this._showHTML(q);   // a sentence's tap is caught by #q-show (see BOOT)
    this._renderPassage(q);
    document.getElementById('q-after').innerHTML = q.part === 'A' ? this._partBWaitHTML(q) : '';
    const fb = document.getElementById('feedback');
    fb.className = 'feedback-box';
    fb.style.display = 'none';
    fb.textContent = '';

    document.getElementById('confirm-btn').classList.add('hidden');
    document.getElementById('next-btn').classList.add('hidden');
    document.getElementById('next-timer-bar').classList.add('hidden');

    this.selectedIndices = new Set();
    this.questionLocked  = false;
    this.mustHear = false;
    this.soakDone = false;
    const wrap = document.getElementById('answers');
    wrap.innerHTML = '';
    wrap.classList.toggle('ip-hot-answers', q.type === 'hot');
    wrap.setAttribute('role', q.type === 'ms' ? 'group' : 'radiogroup');

    if (q.type === 'hot') {
      // Click a sentence: the sentences are buttons in the passage; this box says how and shows the pick
      wrap.innerHTML = sayBlockHTML('ip-hot-help', '👆 Tap the sentence above that answers the question. The sentence turns yellow. Then tap That’s My Answer!') +
        `<div class="ip-hot-pick" id="hot-pick" aria-live="polite">No sentence picked yet.</div>`;
    } else {
      q.choices.forEach((text, i) => {
        const row = document.createElement('div');
        row.className = 'answer-row';
        const btn = document.createElement('button');
        const multi = q.type === 'ms';   // pick two / pick three: checkboxes, like the test
        btn.className = 'answer-btn' + (multi ? ' ms-btn' : '');
        if (multi) { btn.setAttribute('role', 'checkbox'); btn.setAttribute('aria-checked', 'false'); }
        btn.innerHTML = `${multi ? '<span class="ms-box" data-noread aria-hidden="true"></span>' : ''}<strong>${['A','B','C','D','E'][i]}.</strong>&nbsp;<span class="choice-text">${choiceHtml(escapeHtml(text))}</span>`;
        btn.onclick = () => this._selectChoice(i, btn, multi);
        const speakBtn = document.createElement('button');
        speakBtn.className = 'choice-speak-btn';
        speakBtn.textContent = '🔊';
        speakBtn.title = 'Read this choice aloud';
        speakBtn.setAttribute('aria-label', 'Read this choice aloud');
        speakBtn.onclick = (e) => {
          e.stopPropagation();
          speakEl(speakBtn, btn.querySelector('.choice-text'));
        };
        row.appendChild(speakBtn);
        row.appendChild(btn);
        wrap.appendChild(row);
      });
      if (q.type === 'ms') wrap.insertAdjacentHTML('beforeend', `<p class="ms-help" id="ms-help" aria-live="polite">Pick ${q.pick}. You picked 0.</p>`);
    }

    // a row at every question, so the dashboard follows each student question by question (11/9; was every 5th)
    if (this.currentIndex > 0) submitScorePartial();

    this.saveProgress();

    document.getElementById('answers').classList.remove('hidden');
    this.startReadTimer();
    if (TEACH) this._teachSync();
  },

  /* Above the question on Part B: Part A, answered (the right answer, and the student's
     pick if it was different) — the test shows Part A above Part B on one screen */
  _beforeHTML(q) {
    const tip = q.tip ? sayBlockHTML('ftp-tip', `💡 ${escapeHtml(q.tip)}`) : '';
    if (q.part === 'A') return (q.intro ? sayBlockHTML('ftp-intro', escapeHtml(q.intro)) : '') + tip;
    if (!(q.part === 'B' && q.partA)) return tip;
    const mine = (this.responses || {})[q.group + '.A'];
    const said = mine && !mine.correct ? `You picked: ${quoted(mine.pick)} · ` : '';
    return sayBlockHTML('ip-partA', `<span class="part-pill">Part A</span> ${boldHtml(q.partA.q)} ` +
      `<span class="ip-partA-ans">${said}✅ Answer: ${escapeHtml(q.partA.right)}</span>`) + tip;
  },

  /* Between the question and the choices: the sentences to click, or the paragraph the
     question is about in a "From the passage" box. Every block has a speaker. */
  _showHTML(q, opts) {
    const blocks = [];
    if (q.type === 'hot') blocks.push(this._hotAreaHTML(q, opts && opts.right));
    else if (q.para) {
      const p = levelData(this.currentSection || (this._slides || {}).section, this.level || (this._slides || {}).level || 1, this.version)[q.passage];
      const text = p && p.paragraphs[q.para - 1];
      if (text) blocks.push(sayBlockHTML('ip-excerpt', escapeHtml(text), `📄 From the passage — paragraph ${q.para}:`));
    }
    return blocks.join('');
  },

  /* Part B waits under Part A, like the test shows both parts on one screen */
  _partBWaitHTML(q) {
    return sayBlockHTML('ip-partB-wait', `<span class="part-pill">Part B</span> ${boldHtml((q && q.partBq) || '')} ` +
      `<span class="ip-wait-note">You answer Part B after Part A.</span>`);
  },

  /* The passage: title, numbered paragraphs, a speaker on each. A question about one
     paragraph rings it. The passage is for reading; clicking happens next to the question. */
  _passageHTML(p, q) {
    return `
      <div class="story-panel-header">📰 ${escapeHtml(p.title)}</div>
      <div class="story-scroll">${this._passageBodyHTML(p, false)}</div>`;
  },

  /* The passage the way the test shows it: the byline, section headings, numbered paragraphs (a speaker on
     each), footnotes, the credit. Every sentence is its own span (data-s, in FTP_SPLIT order — the order the
     checker used), so the proof can light up after an answer. The answer key prints the same passage. */
  _passageBodyHTML(p, forKey) {
    const fmt = s => escapeHtml(s).replace(/\*(.+?)\*/g, '<i>$1</i>')
      .replace(/[¹²³⁴⁵]/g, m => `<sup class="fn-mark" data-noread>${m}</sup>`);
    let si = 0, pn = 0;
    const body = (p.blocks || []).map(b => {
      if (typeof b.h === 'string') return `<h3 class="sp-head">${fmt(b.h)}</h3>`;
      if (typeof b.p !== 'string') return '';
      pn++;
      const sents = window.FTP_SPLIT(b.p, true).map(s => `<span class="ftp-s" data-s="${si++}">${fmt(s)}</span>`).join(' ');
      return forKey
        ? `<p class="key-para"><span class="key-para-n">${pn}</span>${sents}</p>`
        : `<div class="sp-para" data-para="${pn}"><span class="sp-num" aria-label="Paragraph ${pn}">${pn}</span>${SPEAK_HTML}<div class="rp-say">${sents}</div></div>`;
    }).join('');
    const notes = (p.footnotes || []).map((f, i) =>
      `<p class="sp-note"><sup>${'¹²³⁴⁵'[i]}</sup><b>${escapeHtml(f.word)}</b>: ${escapeHtml(f.means)}</p>`).join('');
    return (forKey ? `<p class="key-story-title">📰 ${escapeHtml(p.title)}</p>` : '') +
      `<p class="sp-by">${fmt(p.by || '')}</p>${body}` +
      (notes ? `<div class="sp-notes">${notes}</div>` : '') +
      `<p class="sp-credit">${escapeHtml(p.credit || '')}</p>`;
  },

  /* The proof lights up in the passage (the sample, 12/7): the right sentence(s) green, a wrong pick red,
     and the passage scrolls to the proof. The next question's passage starts plain again. */
  _lightProof(q, picks) {
    const panel = document.getElementById('story-panel');
    if (!panel || !q.sents) return;
    panel.querySelectorAll('.ftp-s').forEach(el => el.classList.remove('proof-right', 'proof-wrong'));
    let first = null;
    q.sents.forEach((s, i) => {
      const el = s >= 0 && panel.querySelector(`.ftp-s[data-s="${s}"]`);
      if (!el) return;
      if ((q.answers || [q.answer]).includes(i)) { el.classList.add('proof-right'); first = first || el; }
      else if (picks && picks.includes(i)) el.classList.add('proof-wrong');
    });
    const scroll = panel.querySelector('.story-scroll');
    if (first && scroll && scroll.scrollHeight > scroll.clientHeight)
      scroll.scrollTop += first.getBoundingClientRect().top - scroll.getBoundingClientRect().top - 40;
  },

  /* Click a sentence, like the test's hot text: the paragraph (or the whole passage) is shown
     again next to the question, every sentence a button. `right` marks the answer green
     (it was Slide Mode's Show Answer; since 10/30 Slide Mode shows no questions). */
  _hotAreaHTML(q, right) {
    const p = levelData(this.currentSection || (this._slides || {}).section, this.level || (this._slides || {}).level || 1, this.version)[q.passage];
    if (!p) return '';
    const nums = [...new Set(q.where.map(w => w[0]))];
    const label = q.para ? `📄 From the passage — paragraph ${q.para}:` : '📄 The passage:';
    return `<div class="ip-hot-area"><p class="ip-hot-label">${label}</p>${nums.map(n =>
      `<div class="ip-hot-para">${q.para ? '' : `<span class="sp-num" aria-label="Paragraph ${n}">${n}</span>`}${SPEAK_HTML}<div class="rp-say">${
        window.INF_SPLIT(p.paragraphs[n - 1]).map((t, k) => {
          const i = q.where.findIndex(w => w[0] === n && w[1] === k);
          return `<span class="hot-s${right === i ? ' hot-right' : ''}" role="button" tabindex="0" data-i="${i}">${escapeHtml(t)}</span>`;
        }).join(' ')}</div></div>`).join('')}</div>`;
  },

  _renderPassage(q) {
    const panel = document.getElementById('story-panel');
    if (!panel) return;
    const p = levelData(this.currentSection, this.level || 1, this.version)[q.passage];
    if (!p) { panel.innerHTML = ''; return; }
    const old = panel.querySelector('.story-scroll');
    const keep = old && this._panelPassage === q.passage ? old.scrollTop : 0;
    panel.innerHTML = this._passageHTML(p, q);
    this._panelPassage = q.passage;
    const scroll = panel.querySelector('.story-scroll');
    const focus = panel.querySelector('.sp-focus');
    if (scroll) scroll.scrollTop = focus ? Math.max(0, focus.offsetTop - 8) : keep;
  },

  _selectHot(i, el, auto) {
    if (this.questionLocked || (this._hotLocked && !auto)) return;
    document.querySelectorAll('#q-show .hot-s.selected').forEach(x => x.classList.remove('selected'));
    el.classList.add('selected');
    this.selectedIndices = new Set([i]);
    const q = this.currentBank[this.currentIndex];
    const pick = document.getElementById('hot-pick');
    if (pick) pick.innerHTML = `<span class="rp-label">Your pick:</span> ${quoted(q.choices[i])}`;
  },

  _selectChoice(i, btn, isMulti) {
    if (this.questionLocked) return;
    if (isMulti) {   // a box: tap to pick, tap again to take it back; never more than the question asks for
      const q = this.currentBank[this.currentIndex];
      const help = document.getElementById('ms-help');
      if (help) help.classList.remove('ms-help-warn');
      if (this.selectedIndices.has(i)) this.selectedIndices.delete(i);
      else if (this.selectedIndices.size >= q.pick) {
        if (help) { help.textContent = `You already picked ${q.pick}. Tap a box again to take it back.`; help.classList.add('ms-help-warn'); }
        return;
      } else this.selectedIndices.add(i);
      const on = this.selectedIndices.has(i);
      btn.classList.toggle('selected', on);
      btn.setAttribute('aria-checked', on ? 'true' : 'false');
      if (help && !help.classList.contains('ms-help-warn')) help.textContent = `Pick ${q.pick}. You picked ${this.selectedIndices.size}.`;
      return;
    }
    document.querySelectorAll('.answer-btn').forEach(b => b.classList.remove('selected'));
    this.selectedIndices = new Set([i]);
    btn.classList.add('selected');
  },

  _renderStreak() {
    const el = document.getElementById('streak-bar');
    if (this.streak >= 3) {
      el.textContent = '🔥'.repeat(Math.min(this.streak, 8)) + ` ${this.streak} in a row!`;
    } else {
      el.textContent = '';
    }
  },

  /* Next appears when the 6 second pause is over and — after a miss — the feedback has been heard */
  _maybeShowNext() {
    if (!this.soakDone || this.mustHear) return;
    const next = document.getElementById('next-btn');
    next.classList.remove('hidden');
    next.scrollIntoView({ block: 'nearest' });
    try { next.focus({ preventScroll: true }); } catch (e) {}
  },

  /* LISTEN, THEN NEXT — the big Listen button under the feedback after a miss (see LISTEN_START_WAIT) */
  _armListen(fb, smallBtn, spans, text, qid, onHeard) {
    smallBtn.style.display = 'none';              // one thing to press
    const row = document.createElement('div');
    row.className = 'listen-row';
    row.innerHTML = `<button type="button" class="listen-btn" id="listen-btn">🔊 Listen</button>` +
      `<span class="listen-note" id="listen-note" aria-live="polite">Listen to the end. Then you can go on.</span>`;
    fb.after(row);                                // right under the words it reads
    const btn = row.querySelector('#listen-btn'), note = row.querySelector('#listen-note');
    const words = text.split(/\s+/).filter(Boolean).length;
    const clearHl = () => spans.forEach(el => el.classList.remove('hl'));
    const idle = () => { btn.classList.remove('playing'); btn.textContent = this.mustHear ? '🔊 Listen' : '🔊 Listen again'; };

    const heard = how => {
      if (!this.mustHear || !btn.isConnected) return;
      this.mustHear = false;
      logEvent('heard', { id: qid, how });      // how: 'voice' or 'read' (no sound on the device)
      if (onHeard) onHeard();
      btn.disabled = false; btn.classList.add('heard'); btn.onclick = play; idle();
      note.textContent = '✅ Done. You can go on.';
      this.saveProgress();
      this._maybeShowNext();
    };

    // This device will not speak: wait long enough to read it, then an "I read it" button
    const noVoice = () => {
      clearHl();
      if (!this.mustHear) { idle(); return; }
      btn.classList.remove('playing'); btn.disabled = true; btn.textContent = '⏳ Read it first…';
      note.textContent = 'No sound here. Read it. Then tap the button.';
      setTimeout(() => {
        if (!this.mustHear || !btn.isConnected) return;
        btn.disabled = false; btn.textContent = '✅ I read it';
        btn.onclick = () => heard('read');
      }, listenDwellMs(words));
    };

    const play = () => {
      if (listenJob && !listenJob.settled && listenJob.btn === btn) return;   // a second tap must not cut the voice off
      stopActiveSpeech();
      if (!('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') { noVoice(); return; }
      const job = listenJob = { btn, settled: false, started: false, startTimer: null, watchdog: null };
      const settle = () => { job.settled = true; clearTimeout(job.startTimer); clearTimeout(job.watchdog); clearHl(); };
      const finish = ok => {
        if (job.settled) return;
        settle();
        if (!btn.isConnected) return;
        if (ok && this.mustHear) { heard('voice'); return; }
        idle();
        if (!ok && this.mustHear) note.textContent = 'It stopped early. Tap Listen. Hear it to the end.';
      };
      job.abort = () => finish(false);
      btn.classList.add('playing'); btn.textContent = '🔊 Listening…';
      const u = new SpeechSynthesisUtterance(text);
      english(u); u.rate = READ_RATE;
      u.onstart = () => {
        job.started = true;
        // Some voices never report that they finished. Generous on purpose (about 80 words a minute),
        // so it can only fire after a real voice would be done.
        job.watchdog = setTimeout(() => finish(true), words * 750 + 6000);
      };
      u.onboundary = e => {
        if (e.name !== 'word') return;
        clearHl();
        lightAt(spans, u.text, e.charIndex);
      };
      u.onend = () => finish(true);
      u.onerror = () => { if (job.settled) return; settle(); noVoice(); };
      addHighlightFallback(u, spans);
      job.startTimer = setTimeout(() => {
        if (job.started || job.settled) return;      // no sound started: this device cannot speak
        settle(); window.speechSynthesis.cancel(); noVoice();
      }, LISTEN_START_WAIT);
      window.speechSynthesis.speak(u);
    };
    btn.onclick = play;
  },

  /* ── CONFIRM ANSWER ──
     Every answer teaches: the right answer, why (and, after a miss, why the picked
     choice did not work), then the chart (Facts From the Text + Things We Know =
     Conclusions We Draw) or, after Part B, the R.A.D. answer Part A and Part B make. */
  confirmAnswer() {
    if (this.questionLocked) return;   // answered already: a second tap or key must not count it again (10/27)
    if (this.selectedIndices.size === 0) return;
    const q = this.currentBank[this.currentIndex];
    const answers = q.answers || [q.answer];
    if (q.type === 'ms' && this.selectedIndices.size !== q.pick) {   // pick two / three: the right number first
      const help = document.getElementById('ms-help');
      if (help) { help.textContent = `Pick ${q.pick}. You picked ${this.selectedIndices.size}.`; help.classList.add('ms-help-warn'); }
      return;
    }
    this.questionLocked = true;

    const picks = [...this.selectedIndices].sort((a, b) => a - b);
    const correct = picks.length === answers.length && picks.every(i => answers.includes(i));
    const picked    = picks.map(i => q.choices[i]).join(' + ');
    const rightText = answers.map(i => q.choices[i]).join(' + ');
    this.responses[q.id] = { stem: unbold(q.q), pick: picked, answer: rightText, correct };
    logEvent('answer', { id: q.id, ok: correct });   // the dashboard's 📍 Right Now draws a box per question from these

    if (correct) {
      this.score++;
      this.streak++;
    } else {
      this.streak = 0;
      this.missedQuestions.push({ id: q.id, q: missText(q), skill: q.skill, yourAnswer: picked, correct: rightText });
    }

    document.querySelectorAll('.answer-btn').forEach((btn, i) => {
      btn.disabled = true;
      if (answers.includes(i))              btn.classList.add('correct');
      else if (this.selectedIndices.has(i)) btn.classList.add('incorrect');
    });
    if (q.proof) this._lightProof(q, picks);

    const fb = document.getElementById('feedback');
    fb.className = 'feedback-box ' + (correct ? 'correct' : 'incorrect');
    fb.style.display = 'block';
    fb.innerHTML = this._answerHTML(q, correct, picks);

    // After a miss the student must HEAR why before Next shows
    const fbSpeak = fb.querySelector('.rp-fb .rp-speak');
    const fbSpans = blockSpans(fb.querySelector('.fb-text'));
    this.mustHear = !correct && !reviewMode;
    if (this.mustHear) this._armListen(fb.querySelector('.rp-fb'), fbSpeak, fbSpans, spokenOf(fbSpans), q.id);

    document.getElementById('confirm-btn').classList.add('hidden');
    document.getElementById('score-text').textContent = `${getFirstName(this.studentName)} · ${this.score}`;
    this._renderStreak();
    this.saveProgress();
    this.startNextTimer(null);
  },

  /* The feedback: right or not, why, and the chart / R.A.D. answer. With no pick (pickIdx null;
     it was Slide Mode's, which shows no questions since 10/30) it is always the "right" wording. */
  /* Part A's why names the clue — the very sentence Part B asks for — so, like the test, Part A
     gets no explanation until Part B is answered: only right or not (and the note on a wrong
     pick). After Part B the student sees why for both parts, then the R.A.D. answer. */
  _answerHTML(q, correct, picks) {
    // Marcos 12/6: explanations are numbered steps, never a paragraph
    const steps = lines => `<ol class="ftp-steps">${(lines || []).map(l => `<li>${escapeHtml(l)}</li>`).join('')}</ol>`;
    const show = t => (q.proof ? quoted(t) : escapeHtml(t));
    const answers = q.answers || [q.answer];
    const noPick = picks == null;
    let html;
    if (q.part === 'A' && !noPick) {
      // Part A's why names the proof — the very sentence Part B asks for — so, like the test, it waits for Part B
      html = (correct ? '✅ <strong>Correct!</strong>'
        : `❌ <strong>Not quite.</strong> The best answer is: <strong>${escapeHtml(q.choices[q.answer])}</strong>`) +
        ' <span class="ftp-wait">You will see why after Part B.</span>';
    } else if (q.type === 'ms') {
      const got = noPick ? answers.length : picks.filter(i => answers.includes(i)).length;
      html = noPick ? '✅ <strong>The proof:</strong>'
        : correct ? `✅ <strong>Correct!</strong> All ${q.pick} prove it.`
        : `❌ <strong>Not quite.</strong> You found ${got} of ${q.pick}.`;
      answers.forEach(i => {
        html += `<p class="ftp-line ftp-right">✅ ${show(q.choices[i])}${!noPick && !picks.includes(i) ? ' <em>You missed this one.</em>' : ''}</p>${steps(q.whys[i])}`;
      });
      (picks || []).filter(i => !answers.includes(i)).forEach(i => {
        html += `<p class="ftp-line ftp-wrong">❌ You picked: ${show(q.choices[i])}</p>${steps(q.whys[i])}`;
      });
    } else {
      const best = `The best ${q.proof ? 'sentence' : 'answer'} is: <strong>${show(q.choices[q.answer])}</strong>`;
      if (noPick)       html = `✅ ${best}${steps(q.whys[q.answer])}`;
      else if (correct) html = `✅ <strong>Correct!</strong>${steps(q.whys[q.answer])}`;
      else html = `❌ <strong>Not quite.</strong> You picked: ${show(q.choices[picks[0]])}${steps(q.whys[picks[0]])}` +
        `<p class="ftp-line ftp-right">✅ ${best}</p>${steps(q.whys[q.answer])}`;
    }
    let out = `<div class="rp-block rp-fb">${SPEAK_HTML}<div class="rp-say fb-text">${html}</div></div>`;
    if (q.part === 'B' && q.partA && !noPick) {   // now Part A's why, and why a wrong Part A pick did not work
      const a = q.partA, mine = (this.responses || {})[q.group + '.A'];
      let why = `<p class="ftp-line ftp-right">✅ ${escapeHtml(a.right)}</p>${steps(a.whys[a.choices.indexOf(a.right)])}`;
      if (mine && !mine.correct && a.choices.indexOf(mine.pick) >= 0)
        why += `<p class="ftp-line ftp-wrong">❌ You picked: ${escapeHtml(mine.pick)}</p>${steps(a.whys[a.choices.indexOf(mine.pick)])}`;
      out += `<div class="rp-after">${sayBlockHTML('ip-partA-why', why, 'Part A, step by step:')}</div>`;
    }
    return out;
  },

  /* ── NEXT QUESTION ── */
  nextQuestion() {
    stopActiveSpeech();
    this.currentIndex++;
    if (this.currentIndex >= this.currentBank.length) {
      this._finishSession();
    } else {
      this.renderQuestion();
    }
  },

  /* ── FINISH SESSION ── */
  _finishSession() {
    this.finishedAt = new Date().toISOString(); logEvent('finish');
    this.stopTimerEngine();
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(AWOC_SESSION_ID_KEY);

    const total = this.currentBank.length;
    const pct   = Math.round((this.score / total) * 100);
    const date  = new Date();

    // was this level already passed before this try? (the "you finished Level N" moment needs to know)
    this._passedBefore = !reviewMode && passed(this.studentName, this.currentSection, this.level || 1);
    const scores   = JSON.parse(localStorage.getItem(SCORES_KEY) || '[]');
    const attemptNum = this.currentAttemptNum || 1;
    // A GUEST'S VISIT ACTS LIKE A STUDENT'S (Marcos 10/25: "what about RAD and Inference" — the Lab's guest fix): a guest's tries are kept too, so "Your path",
    // ▶ Continue and the levels move on. share.js keeps them under share_ keys and wipes them on the next visit; nothing is
    // sent. There is no try limit here, so nothing locks.
    if (!reviewMode) {
      scores.push({
        name:    this.studentName,
        section: this.currentSection,
        level:   this.level || 1,
        attempt: attemptNum,
        score:   this.score,
        total,
        pct,
        elapsed: this.timerSeconds,
        date:    date.toLocaleDateString(),
        time:    date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        done:    true
      });
      localStorage.setItem(SCORES_KEY, JSON.stringify(scores));
    }

    submitScoreFinal();

    let letter = 'F', msg = "Let's study this again! 📚";
    if (pct === 100) { letter = 'A+'; msg = "⭐ PERFECT SCORE! ⭐"; }
    else if (pct >= 90) { letter = 'A'; msg = "Outstanding Work! 🌟"; }
    else if (pct >= 80) { letter = 'B'; msg = "Great Job! 👏"; }
    else if (pct >= 70) { letter = 'C'; msg = "Good Effort! 💪"; }
    else if (pct >= 60) { letter = 'D'; msg = "Keep Practicing! 🔄"; }

    this.show('end-screen');
    this._showAgainButton();

    document.getElementById('final-score-sub').textContent = SHARE_MODE
      ? `${SECTION_LABELS[this.currentSection]} · Level ${this.level || 1} · Guest view — kept for this visit only, not sent to Mr. O`
      : `${SECTION_LABELS[this.currentSection]} · Level ${this.level || 1} · Attempt ${attemptNum} · ${this.studentName}`;
    document.getElementById('final-msg').textContent = msg;

    const pctEl = document.getElementById('final-percent');
    pctEl.innerHTML =
      `${this.score}/${total}<br><small style="font-size:0.5em;color:${pct>=70?'var(--correct)':'var(--danger)'};">${pct}% · ${letter}</small>`;
    setTimeout(() => pctEl.classList.add('revealed'), 50);

    const missedSec = document.getElementById('missed-section');
    if (this.missedQuestions.length) {
      missedSec.classList.remove('hidden');
      document.getElementById('missed-items').innerHTML =
        this.missedQuestions.map(m =>
          `<div class="missed-item">
            <div class="mi-label">${m.id}</div>
            <div style="margin:3px 0;">${plainText(m.q)}</div>
            ${m.yourAnswer ? `<div>Your answer: <span style="color:var(--danger);">${m.yourAnswer}</span> &nbsp; ✅ Correct: <strong style="color:var(--correct);">${m.correct}</strong></div>` : ''}
          </div>`
        ).join('');
    } else {
      missedSec.classList.add('hidden');
    }

    if (pct >= 80) startConfetti(pct);

    // No automatic Score History here (R.A.D. Practice opens it 3 s after an end screen once every
    // activity is done). With six levels that is every finish after the first trip through Level 1,
    // and it would cover the next level the student just started from ▶ Next. The button stays.
    if (false && !reviewMode && !SHARE_MODE && allSectionsCompletedOnce(this.studentName)) {
      setTimeout(() => this.showScores(true), 3000);
    }
  },

  /* ── SPEAK QUESTION ── */
  speakQuestion() {
    const qBtn = document.getElementById('speak-q-btn');
    if (activeSpeakBtn === qBtn) { stopActiveSpeech(); return; }
    stopActiveSpeech();
    activeSpeakBtn = qBtn;
    qBtn.textContent = '⏹';

    const qtEl    = document.getElementById('question-text');
    const qtSpans = Array.from(qtEl.querySelectorAll('.wrd'));
    const qtText  = qtSpans.map(s => s.textContent).join(' ').replace(/_+/g, 'blank');

    const u = new SpeechSynthesisUtterance(qtText);
    english(u);
    u.rate = READ_RATE;
    u.onboundary = e => {
      if (e.name !== 'word') return;
      document.querySelectorAll('#question-text .wrd.hl').forEach(el => el.classList.remove('hl'));
      lightAt(qtSpans, u.text, e.charIndex);
    };
    u.onend = () => {
      document.querySelectorAll('#question-text .wrd.hl').forEach(e => e.classList.remove('hl'));
      const b = document.getElementById('speak-q-btn');
      if (activeSpeakBtn === b) { b.textContent = '🔊'; activeSpeakBtn = null; }
    };
    addHighlightFallback(u, qtSpans);
    window.speechSynthesis.speak(u);
  },

  /* ── SCORES ──
     One card per activity: every level, its best score and how many tries. */
  showScores(autoShow = false) {
    this.show('scoreboard-screen');
    const teacherBtns = document.getElementById('teacher-score-btns');
    if (teacherBtns) teacherBtns.style.display = this.studentName === 'Mr. O (Teacher)' ? 'flex' : 'none';
    if (!reviewMode) this._startScoreLock(autoShow ? 60 : 0);
    const all    = JSON.parse(localStorage.getItem(SCORES_KEY) || '[]').filter(s => s.done && (!this.studentName || s.name === this.studentName));
    const listEl = document.getElementById('score-list');
    const noEl   = document.getElementById('no-scores-msg');

    if (!all.length) {
      listEl.innerHTML = '';
      noEl.style.display = 'block';
      return;
    }
    noEl.style.display = 'none';

    listEl.innerHTML = Object.keys(ACTIVITIES).map(sec => {
      const rows = LEVELS.map(L => {
        const tries = all.filter(s => s.section === sec && (s.level || 1) === L);
        if (!tries.length) return `<tr><td>Level ${L}</td><td colspan="3" style="color:#666;">Not tried yet</td></tr>`;
        const best = tries.reduce((b, r) => (!b || r.pct > b.pct) ? r : b, null);
        const cls = best.pct >= 90 ? 'score-good' : best.pct >= 70 ? 'score-ok' : 'score-bad';
        return `<tr><td>${best.pct >= PASS_PCT ? '✅' : '🔁'} Level ${L}</td><td>${best.score}/${best.total}</td>` +
          `<td class="${cls}">${best.pct}%</td><td>${tries.length} ${tries.length === 1 ? 'try' : 'tries'}</td></tr>`;
      }).join('');
      return `<h3 style="color:var(--primary);margin:22px 0 8px;border-bottom:2px solid #e0e0e0;padding-bottom:6px;">${SECTION_LABELS[sec]}</h3>
        <table class="scoreboard-table"><thead><tr><th>Level</th><th>Best</th><th>%</th><th>Tries</th></tr></thead><tbody>${rows}</tbody></table>`;
    }).join('');
  },

  _startScoreLock(secs) {
    const bar     = document.getElementById('sb-lock-bar');
    const fill    = document.getElementById('sb-lock-fill');
    const count   = document.getElementById('sb-lock-count');
    const buttons = document.querySelectorAll('#scoreboard-screen button:not(#sb-lock-bar button)');
    if (!secs || secs <= 0) { if (bar) bar.classList.add('hidden'); return; }
    bar.classList.remove('hidden');
    count.textContent = secs;
    fill.style.transition = 'none';
    fill.style.width = '100%';
    requestAnimationFrame(() => requestAnimationFrame(() => {
      fill.style.transition = `width ${secs}s linear`;
      fill.style.width = '0%';
    }));
    buttons.forEach(b => { b.disabled = true; b.style.opacity = '0.4'; });
    let remaining = secs;
    const iv = setInterval(() => {
      remaining--;
      count.textContent = remaining;
      if (remaining <= 0) {
        clearInterval(iv);
        bar.classList.add('hidden');
        buttons.forEach(b => { b.disabled = false; b.style.opacity = '1'; });
      }
    }, 1000);
  },

  clearScores() {
    const panel = document.getElementById('clear-confirm-panel');
    panel.classList.remove('hidden');
    document.getElementById('clear-pin-input').value = '';
    document.getElementById('clear-pin-error').textContent = '';
    setTimeout(() => document.getElementById('clear-pin-input').focus(), 80);
  },

  confirmClearScores() {
    const pin = document.getElementById('clear-pin-input').value.trim();
    if (pin === '9377') {
      localStorage.removeItem(SCORES_KEY);
      document.getElementById('clear-confirm-panel').classList.add('hidden');
      this.showScores();
    } else {
      document.getElementById('clear-pin-error').textContent = '❌ Incorrect PIN. Try again.';
      document.getElementById('clear-pin-input').value = '';
      document.getElementById('clear-pin-input').focus();
    }
  },

  cancelClearScores() {
    document.getElementById('clear-confirm-panel').classList.add('hidden');
  },

  printResults() {
    const all = JSON.parse(localStorage.getItem(SCORES_KEY) || '[]');
    if (!all.length) { alert('No scores to print yet!'); return; }
    const rows = Object.keys(ACTIVITIES).flatMap(sec =>
      all.filter(s => s.section === sec).map(r => {
        const cc  = r.pct >= 80 ? 'good' : r.pct >= 60 ? 'ok' : 'bad';
        return `<tr>
          <td>${escapeHtml(r.name||'—')}</td>
          <td>${SECTION_LABELS[r.section]}</td>
          <td>${levelLabel(r.level || 1)}</td>
          <td>Attempt ${r.attempt || 1}</td>
          <td>${r.score}/${r.total}</td>
          <td class="${cc}">${r.pct}%</td>
          <td>${r.time||'—'}</td>
          <td>${r.date}</td>
        </tr>`;
      })
    ).join('');

    const html = `<html><head><title>Find The Proof Scores</title>
      <style>body{font-family:Arial;padding:20px;}h2{color:#1a3a6b;}
      table{width:100%;border-collapse:collapse;margin-top:12px;}
      th,td{border:1px solid #ccc;padding:8px 12px;text-align:center;}
      th{background:#1a3a6b;color:white;}
      .good{color:green;font-weight:bold;}.ok{color:orange;font-weight:bold;}.bad{color:red;font-weight:bold;}</style>
      </head><body>
      <h2>🔎 Find The Proof — Score Report</h2>
      <p>Printed: ${new Date().toLocaleString()}</p>
      <table><tr><th>Name</th><th>Activity</th><th>Level</th><th>Attempt</th><th>Score</th><th>%</th><th>Time</th><th>Date</th></tr>${rows}</table>
      </body></html>`;
    const w = window.open('', '_blank');
    w.document.write(html);
    w.document.close();
    w.print();
  },

  /* ── END SCREEN ACTIONS ──
     Marcos 10/14: the buttons say where they go. "Back to My Activities" keeps
     the student signed in; "Do This Activity Again" starts the same one (while a
     try is left); only "Sign Out" goes back to the very beginning. */
  /* 📋 Back to My Menu part way through — a guest only (the GUEST LEAVE block near the end builds the button and box) */
  guestLeaveAsk() {
    document.getElementById('guest-leave-btn').classList.add('hidden');
    document.getElementById('guest-leave-box').classList.remove('hidden');
  },
  guestLeaveStay() {
    if (activeSpeakBtn && activeSpeakBtn.closest('#guest-leave-box')) stopActiveSpeech();   // only the box's own 🔊
    document.getElementById('guest-leave-box').classList.add('hidden');
    document.getElementById('guest-leave-btn').classList.remove('hidden');
  },
  guestLeaveGo() {
    stopActiveSpeech();
    this.guestLeaveStay();                     // the box closes, so the next activity starts without it
    this.stopTimerEngine();
    Object.keys(this).forEach(k => { if (/Interval$/.test(k) && this[k]) { clearInterval(this[k]); this[k] = null; } });
    localStorage.removeItem(STORAGE_KEY);      // this try is dropped: no "Resume Where I Left Off", no Teacher PIN
    this.backToMenu();                         // → the full list (a guest's menu)
  },

  backToMenu() {
    if (!this.studentName) { this.restart(); return; }
    this.tryAgain();
  },

  doAgain() {
    stopConfetti();
    if (!this.studentName || !this.currentSection) { this.restart(); return; }
    this.attemptStart(this.currentSection, this.level || 1);
  },

  // This try finished the last activity of Level L (all 8 now passed at L, and this one was not before)
  _levelJustDone(L) {
    if (L >= LEVELS[LEVELS.length - 1]) return false;
    if (reviewMode) { const st = stepAfter(this.currentSection, L); return !!st && st.level > L; }
    return !this._passedBefore && levelDone(this.studentName, L);
  },

  // "▶ Next": the next step in the class's order (see FLOW)
  goNext() {
    stopConfetti();
    if (!this.studentName || !this._nextStep) { this.restart(); return; }
    this.attemptStart(this._nextStep.section, this._nextStep.level);
  },

  // The end screen's main button takes the student on: ▶ Next (the next step in the order) after a
  // pass, 🔄 Try Again while this level is still the next step. Back to My Activities stays.
  _showAgainButton() {
    const btn  = document.getElementById('again-btn');
    const next = document.getElementById('next-step-btn');
    const note = document.getElementById('again-note');
    if (!btn || !note) return;
    const L = this.level || 1;
    const total = this.currentBank.length;
    const thisTry = total ? this.score / total * 100 >= PASS_PCT : false;
    const need = needFor(this.currentSection, L);
    // Teacher Access saves no scores: it follows the order from this level (a guest's tries are kept, so a guest goes by them)
    const st = reviewMode
      ? (thisTry ? stepAfter(this.currentSection, L) : { section: this.currentSection, level: L })
      : nextStep(this.studentName);
    const same = !!st && st.section === this.currentSection && st.level === L;
    this._nextStep = st && !same ? st : null;
    if (next) {
      next.classList.toggle('hidden', !this._nextStep || reviewMode);
      if (this._nextStep) {
        next.querySelector('.ip-next-what').textContent = stepLabel(this._nextStep);
        const sub = document.getElementById('next-sub');
        if (sub) sub.textContent = this._nextStep.section === this.currentSection
          ? 'A harder passage, the same kinds of questions.'
          : `Level ${this._nextStep.level} · ${ACTIVITIES[this._nextStep.section].sub}`;
      }
    }
    // Marcos 10/22: "let's get rid of this option if the student has passed. There's no reason for it
    // if they passed." Passed = this level's best try is 70%+ (Teacher Access: this try).
    const passedHere = reviewMode ? thisTry : passed(this.studentName, this.currentSection, L);
    btn.classList.toggle('hidden', passedHere);
    btn.querySelector('.again-what').textContent = same ? `🔄 Try Level ${L} Again` : '🔄 Do This Level Again';
    const sub = document.getElementById('again-sub');
    if (sub) sub.textContent = same ? `Get ${need} of ${total} right to move on.` : 'Start this one over.';
    let text = '';
    // Marcos 12/11, "fix wording bugs": one activity on this site, so no "of every activity"
    const oneActivity = Object.keys(ACTIVITIES).length === 1;
    if (reviewMode) text = '';
    else if (!st) text = oneActivity ? '🏆 You finished every level! Do any level again anytime.'
      : '🏆 You finished every level of every activity! Do any of them again anytime.';
    else if (same) text = `Get ${need} of ${total} right to move on. Tap Try Again. You can do it!`;
    else if (thisTry && this._levelJustDone(L)) text = oneActivity
      ? `🎉 You finished Level ${L}! Level ${L + 1} starts now: a harder passage, the same kinds of questions.`
      : `🎉 You finished Level ${L} of every activity! Level ${L + 1} starts now: harder passages, the same kinds of questions.`;
    else if (thisTry) text = `🔓 You got ${need} or more right! Next up: ${stepLabel(st)}.`;
    else text = `Next up: ${stepLabel(st)}.`;
    note.classList.toggle('hidden', !text);
    note.textContent = text;
    // the main button goes first
    const first = this._nextStep && !reviewMode ? next : btn;
    if (first && first.parentElement && first.parentElement.firstElementChild !== first) first.parentElement.prepend(first);
  },

  tryAgain() {
    stopConfetti();
    this.toggleRedo(SHARE_MODE);   // back to the path, list folded away (a guest's list stays open)
    this.timerSeconds = 0;
    this.show('start-screen');
    document.getElementById('welcome-panel').classList.add('hidden');
    document.getElementById('student-login-panel').classList.remove('hidden');
    applyLocks(this.studentName);
    this.checkResume();
  },

  restart() {
    stopConfetti();
    this.stopTimerEngine();
    this.timerSeconds   = 0;
    this.studentName    = '';
    loggedInName        = '';
    unlockedSections    = new Set();
    document.getElementById('name-select').value = '';
    document.getElementById('student-pin').value = '';
    document.getElementById('pin-section').classList.add('hidden');
    document.getElementById('section-select').classList.add('hidden');
    document.getElementById('resume-container').classList.add('hidden');
    document.getElementById('login-error').textContent = '';
    const loginCard = document.getElementById('login-step-card');
    if (loginCard) loginCard.classList.remove('hidden');
    this.show('start-screen');
    document.getElementById('welcome-panel').classList.remove('hidden');
    document.getElementById('student-login-panel').classList.add('hidden');
  },

  /* ── GLOBAL PIN MODAL ── */
  showPinModal(title, msg, onSuccess) {
    pinModalCallback = onSuccess;
    document.getElementById('pin-modal-title').textContent = title;
    document.getElementById('pin-modal-msg').textContent   = msg;
    document.getElementById('pin-modal-input').value       = '';
    document.getElementById('pin-modal-error').textContent = '';
    document.getElementById('pin-modal').classList.remove('hidden');
    setTimeout(() => document.getElementById('pin-modal-input').focus(), 80);
  },

  confirmPinModal() {
    const pin = document.getElementById('pin-modal-input').value.trim();
    if (pin === '9377') {
      document.getElementById('pin-modal').classList.add('hidden');
      const cb = pinModalCallback;
      pinModalCallback = null;
      if (cb) cb();
    } else {
      document.getElementById('pin-modal-error').textContent = '❌ Incorrect PIN. Try again.';
      document.getElementById('pin-modal-input').value = '';
      document.getElementById('pin-modal-input').focus();
    }
  },

  cancelPinModal() {
    document.getElementById('pin-modal').classList.add('hidden');
    pinModalCallback = null;
  }
};

/* ── SLIDE MODE KEYS: arrows, a clicker's Page Down / Page Up, Space; Esc leaves ── */
document.addEventListener('keydown', e => {
  if (document.getElementById('slide-screen').classList.contains('hidden')) return;
  if (e.target && e.target.tagName === 'SELECT') return;     // the jump list uses the arrows itself
  const k = e.key;
  if (k === ' ' && e.target && e.target.tagName === 'BUTTON') return;   // Space on a button already presses it
  if (k === 'ArrowRight' || k === 'PageDown' || k === ' ') { e.preventDefault(); app.slideNext(); }
  else if (k === 'ArrowLeft' || k === 'PageUp') { e.preventDefault(); app.slideBack(); }
  else if (k === 'Escape') { e.preventDefault(); app.exitSlides(); }
});
// A new window size (the projector plugged in, full screen) fits the slide again
window.addEventListener('resize', () => {
  if (!app._slides || document.getElementById('slide-screen').classList.contains('hidden')) return;
  app._fitSlide();
});

/* ── LEAVING ENDS THE READ-ALOUD ──────────────────────
   Marcos 10/23 (the QPS hub): "if I leave I still hear the read aloud". A new screen, another tab
   or leaving the site ends everything being read — a whole lesson card, the Read Aloud screen, a
   Listen — for good, not just the line being said (the card used to go on to its next line). */
function hushReadAloud() {
  introToken++; clearTimeout(introTimer);
  clearTimeout(app._cardSpeak); clearTimeout(app._cardPause); clearTimeout(stoppedNoteTimer); readAloudHushed = true;
  stopActiveSpeech();
}
window.addEventListener('pagehide', hushReadAloud);
document.addEventListener('visibilitychange', () => { if (document.hidden) hushReadAloud(); });

/* ── VISIBILITY / UNLOAD ─────────────────────────────── */
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (!app.timerOn) return;
    tabSwitchCount++;
    logEvent('leave');
    app.stopTimerEngine();
    app.saveProgress();
    if (app.instructInterval) { clearInterval(app.instructInterval); }
    if (app.readInterval)     { clearInterval(app.readInterval); app.readInterval = null; app._readLockPaused = true; }
    app._wasTimerRunning = true;
  } else {
    if (!app._wasTimerRunning) return;
    app._wasTimerRunning = false;
    logEvent('return');
    const warnBanner = document.getElementById('tab-warning-banner');
    if (warnBanner) warnBanner.classList.remove('hidden');
    app.stopTimerEngine();
    app.timerInterval = setInterval(() => {
      app.timerSeconds++;
      app._tickTimer();
      if (app.timerSeconds % 30 === 0) app.saveProgress();
    }, 1000);
    app.timerOn = true;
    // The read lock stopped while the page was hidden; start it over so the
    // answers unlock again (left alone they stayed locked until a refresh).
    if (app._readLockPaused) { app._readLockPaused = false; app.startReadTimer(); }
  }
});

window.addEventListener('beforeunload', () => {
  if (app.timerOn) logEvent('close');
  if (app.timerOn) app.saveProgress();
});

/* ── CONFETTI ────────────────────────────────────────── */
const canvas = document.getElementById('confetti-canvas');
const ctx    = canvas.getContext('2d');
let particles = [], animId = null;

function resize() { canvas.width = window.innerWidth; canvas.height = window.innerHeight; }
window.addEventListener('resize', resize); resize();

function startConfetti(pct) {
  particles = [];
  let count, cols;
  if (pct === 100) {
    count = 300;
    cols = ['#FFD700','#c0392b','#FFFACD','#FFA500','#ffffff','#FFD700'];
  } else if (pct >= 90) {
    count = 220;
    cols = ['#1a3a6b','#c0392b','#2ecc71','#3498db','#9b59b6','#e74c3c','#FFD700'];
  } else if (pct >= 80) {
    count = 160;
    cols = ['#1a3a6b','#c0392b','#2ecc71','#3498db','#e74c3c','#9b59b6'];
  } else {
    count = 80;
    cols = ['#1a3a6b','#c0392b','#7f8c8d','#95a5a6','#bdc3c7'];
  }
  for (let i = 0; i < count; i++) {
    particles.push({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height - canvas.height,
      c: cols[~~(Math.random() * cols.length)],
      s: Math.random() * 5 + 3,
      d: Math.random() * 5 + 2,
      r: Math.random() * Math.PI * 2
    });
  }
  animateConfetti();
}

function animateConfetti() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  particles.forEach(p => {
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r += 0.05);
    ctx.fillStyle = p.c; ctx.fillRect(-p.s/2, -p.s/2, p.s, p.s);
    ctx.restore();
    p.y += p.d; p.x += Math.sin(p.r) * 1.5;
    if (p.y > canvas.height) { p.y = -10; p.x = Math.random() * canvas.width; }
  });
  animId = requestAnimationFrame(animateConfetti);
}

function stopConfetti() {
  if (animId) cancelAnimationFrame(animId);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  animId = null;
}

/* ── BOOT ────────────────────────────────────────────── */
/* Click-a-sentence taps are caught by the question box, which is never redrawn. The 🔊 beside the sentences
   rebuilds them to light each word as it reads, and taps tied to the sentences themselves were lost with them
   until a restart (Marcos 11/10: "they would try to pick a sentence and it wouldn't highlight"). */
const qShow = document.getElementById('q-show');
const tappedSentence = e => { const el = e.target.closest && e.target.closest('.hot-s'); return el && qShow.contains(el) ? el : null; };
qShow.addEventListener('click', e => { const el = tappedSentence(e); if (el) app._selectHot(Number(el.dataset.i), el); });
qShow.addEventListener('keydown', e => {
  if (e.key !== 'Enter' && e.key !== ' ') return;
  const el = tappedSentence(e);
  if (el) { e.preventDefault(); app._selectHot(Number(el.dataset.i), el); }
});
app.init();
if (TEACH) app._teachReady();
else if (location.hash === '#teacher' && teacherUnlocked()) app.openTeacher();

/* ── CLOSED-TO-STUDENTS LOCK ────────────────────────── */
(function applyReviewLock() {
  if (REVIEW_OPEN || SHARE_MODE) return;
  const btn = document.querySelector('.lgs-btn');
  if (!btn) return;
  btn.disabled = true;
  btn.classList.add('locked');
  btn.textContent = '🔒 Not Open Yet';
  const note = document.createElement('p');
  note.className = 'locked-note';
  note.textContent = "Mr. O will let you know when Find The Proof is ready!";
  btn.insertAdjacentElement('afterend', note);
})();

/* ── A KEY ON A HIDDEN BUTTON DOES NOTHING (10/27/2026) ──
   After a tap the keyboard stays on that button, even once it is hidden, so Enter or Space pressed it
   again: a right answer counted twice (13 of 12 on Vocab Practice) and Next skipped a question.
   Enter and Space on a button that is hidden or turned off are now ignored. */
['keydown', 'keyup'].forEach(type => document.addEventListener(type, e => {
  if (e.key !== 'Enter' && e.key !== ' ') return;
  const el = document.activeElement;
  if (el && el.tagName === 'BUTTON' && (el.disabled || !el.getClientRects().length)) {
    e.preventDefault();
    e.stopPropagation();
  }
}, true));

/* the teacher/admin guest link (share.js, Marcos 11/13): its 🧑‍🏫 Teacher / admin guest button opens the Teacher screen, no PIN */
/* ── 📋 BACK TO MY MENU, PART WAY THROUGH (guests only) ─────────────
   Marcos 12/10 (a picture of a guest on a lesson card): "should these guest sites have a back to menu button? I dont see
   a back button available or any kind of navigation button" → "maybe also a reminder than they will lose their progress
   if they head back to menu before finishing" → "Yes, add it". A guest (share link, not a teacher's 👀 Try it) sees
   "📋 Back to My Menu" at the top of every lesson card and question — the same words as the end screen's button. It opens
   a box on the page (no pop-up): "Go back to the menu? You will lose your answers in this activity." with its own 🔊
   (Ava: guest-leave.webm next to the page, made like share.js's guest-note.webm), then "📋 Yes, go to the menu" (this try
   is dropped and the full list shows) or "▶ No, keep going" (nothing changes). A signed-in student never sees it. */
const GUEST_LEAVE_TEXT = 'Go back to the menu? You will lose your answers in this activity.';
const GUEST_LEAVE_AVA  = ['../guest-leave', 3.69, [0, 0.0, 3, 0.146, 8, 0.373, 11, 0.472, 15, 0.572, 21, 1.431, 25, 1.658, 30, 1.829, 35, 2.042, 40, 2.184, 48, 2.667, 51, 2.766, 56, 2.922]];
(function guestLeave() {
  if (!SHARE_MODE || TEACH) return;
  if (window.KOKORO_LINES && !Object.prototype.hasOwnProperty.call(window.KOKORO_LINES, GUEST_LEAVE_TEXT)) window.KOKORO_LINES[GUEST_LEAVE_TEXT] = GUEST_LEAVE_AVA;
  const qs = document.getElementById('quiz-screen');
  if (!qs) return;
  const wrap = document.createElement('div');
  wrap.className = 'guest-leave';
  wrap.innerHTML = '<button type="button" class="guest-leave-btn" id="guest-leave-btn" onclick="app.guestLeaveAsk()">📋 Back to My Menu</button>' +
    '<div class="guest-leave-box hidden" id="guest-leave-box" role="group" aria-label="Go back to the menu?">' +
      `<div class="guest-leave-say">${SPEAK_HTML}<p class="rp-say" id="guest-leave-text">${GUEST_LEAVE_TEXT}</p></div>` +
      '<div class="guest-leave-btns">' +
        '<button type="button" class="guest-leave-yes" id="guest-leave-yes" onclick="app.guestLeaveGo()">📋 Yes, go to the menu</button>' +
        '<button type="button" class="guest-leave-no" id="guest-leave-no" onclick="app.guestLeaveStay()">▶ No, keep going</button>' +
      '</div></div>';
  qs.insertBefore(wrap, qs.querySelector('.q-badge') || qs.firstChild);
})();

/* GUEST END SCREEN (Marcos 12/11, "fix wording bugs"): a guest never signs in, so the end screen says nothing about
   staying signed in and has no 🚪 Sign Out (for a guest it only went back to the cover). 📋 Back to My Menu says what a
   guest's menu is: the full list, every part open. A signed-in student's end screen is unchanged. */
const GUEST_MENU_SUB = 'Pick any level.';
(function guestEndScreen() {
  if (!SHARE_MODE) return;
  const end = document.getElementById('end-screen');
  if (!end) return;
  end.querySelectorAll('.signout-btn').forEach(b => {
    const wrap = b.parentElement;
    (wrap && wrap !== end && wrap.children.length === 1 ? wrap : b).classList.add('hidden');
  });
  end.querySelectorAll('button[onclick^="app.backToMenu"] .form-btn-sub').forEach(el => { el.textContent = GUEST_MENU_SUB; });
})();

if (window.SHARE_TEACHER) window.SHARE_OPEN_TEACHER = () => app.openTeacher();
