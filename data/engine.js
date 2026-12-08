/* ═══════════════════════════════════════════════════════
   FIND THE PROOF — hands the passages to the engine.
   The site runs on Inference Practice's engine (sign-in, levels, read aloud, timers, save and resume,
   the Teacher screen, score sending). That engine reads one activity's lesson cards and its levels
   (window.INF_SETS[kind]) and more versions of a level (window.INF_VERSIONS[kind][version][level]).
   Find The Proof is ONE activity, 'proof', with 7 levels; each level is one passage with six questions,
   version 1 on a first try and version 2 on a retry (data/level-N.js, window.FTP_SETS[N] = [v1, v2]).
   Load after data/ftp.js and data/level-*.js, before script.js.
═══════════════════════════════════════════════════════ */
(function () {
  const S = window.FTP_SETS || {};
  window.INF_LEVELS = window.FTP_LEVELS.map(L => ({ n: L.n, fk: L.fk, words: L.words, test: !!L.test }));
  window.INF_ACTIVITIES = [
    { kind: 'proof', letter: 'P', icon: '🔎', label: 'Find The Proof', sub: 'Does THIS sentence prove THAT idea?' }
  ];
  window.INF_SPLIT = window.FTP_SPLIT;
  window.INF_KIND_NOTES = {};

  // the engine's passage: the same object, plus its paragraphs (for the reading timer)
  const passage = P => Object.assign({}, P, {
    genre: 'nonfiction',
    paragraphs: (P.blocks || []).filter(b => typeof b.p === 'string').map(b => b.p)
  });
  const levels = {}, retry = {};
  Object.keys(S).forEach(n => {
    const set = S[n] || [];
    if (set[0]) levels[n] = [passage(set[0])];
    if (set[1]) retry[n] = [passage(set[1])];
  });

  /* The lesson: heard on a student's first try, and in Slide Mode. Grade 2–3 words; the example is not
     from any passage on the site. */
  const cards = [
    { title: 'Find The Proof', blocks: [
      { term: 'proof', means: 'a sentence from the passage that shows an idea is true',
        ex: 'The test calls it a detail, a sentence, or evidence. It all means the proof.' },
      { p: 'On the test, the question gives you an idea about the passage. Your job is to find the sentence that proves it.' }
    ] },
    { title: 'True Is Not Enough', blocks: [
      { quote: 'Dogs are popular pets. Many dogs like to play fetch. A dog\'s nose can smell things that people cannot smell at all.' },
      { ask: 'Which sentence from the passage best supports the idea that dogs have a strong sense of smell?' },
      { good: 'A dog\'s nose can smell things that people cannot smell at all.', why: 'This proves it. It is about smell, and it shows the nose is strong.' },
      { bad: 'Dogs are popular pets.', why: 'This is true. But it is about pets, not smell.' },
      { bad: 'Many dogs like to play fetch.', why: 'This is true too. But playing does not prove a strong nose.' }
    ] },
    { title: 'Does THIS Prove THAT?', blocks: [
      { rows: [
        ['1', 'Read the idea in the question.'],
        ['2', 'Go back to the passage.'],
        ['3', 'Read each choice. Ask: Does THIS sentence prove THAT idea?'],
        ['4', 'Every choice is true. Pick the one that proves the idea.']
      ] },
      { p: 'After you answer, the proof lights up in the passage. Look at where it is.' }
    ] },
    { title: 'Part A and Part B', blocks: [
      { p: 'Some questions have two parts. Part A asks about the passage.' },
      { p: 'Part B asks for the proof of YOUR answer to Part A. So get Part A right first. Then find the sentence that proves it.' }
    ] },
    { title: 'Pick Two, Pick Three', blocks: [
      { p: 'Some questions ask for two sentences or three sentences. Each box you pick must prove the idea by itself.' },
      { rows: [
        ['☐', 'Tap a box to pick a sentence.'],
        ['☑', 'Tap it again to take it back.'],
        ['✔', 'Pick the right number. Then tap That\'s My Answer!']
      ] }
    ] }
  ];

  window.INF_SETS = { proof: { cards, levels } };
  window.INF_VERSIONS = { proof: { 2: retry } };
})();
