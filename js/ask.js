// Asking Claude. Inside Claude the page asks on the viewer's own account, with their
// permission. Anywhere else there is no key and no network call: the page offers the
// question as text to copy instead.
(function () {
  'use strict';
  const ZL = (window.ZL = window.ZL || {});
  let sample = null;
  const waiters = [];
  let settled = false;

  const RULES = [
    'You are helping a careful adult learner of Mandarin who writes Traditional characters (Taiwan usage) and studies how each character is built from parts. The learner reads characters contemplatively and has a Theosophical interest, with Daoist and Buddhist texts in view.',
    '',
    'How to answer:',
    '- Plain text, under 190 words. You may put a few key terms in **bold**. No headings, tables or long lists.',
    '- Use Traditional characters. Give pinyin with tone marks and a short English meaning for every character you mention.',
    '- Keep two things apart and say which is which: how scholars think the character was formed (most characters join a meaning part with a sound part), and a reading of the picture as an aid to memory or contemplation. Never present the second as history.',
    '- If the question is whether a character with a certain arrangement exists, answer only from what you are sure of. Name a rare or variant character only if you are confident it exists; otherwise say that none is in common use, and then say what the picture would suggest.',
    '- The facts below come from the learner\'s dictionary. Build on them; if one is wrong, say so briefly.',
  ].join('\n');

  ZL.askReady = function () {
    if (settled) return Promise.resolve(!!sample);
    return new Promise((res) => waiters.push(res));
  };
  (async function init() {
    try {
      if (window.claude && typeof window.claude.use === 'function') sample = await window.claude.use('sample');
    } catch (e) { sample = null; }
    settled = true;
    waiters.forEach((w) => w(!!sample));
  })();

  ZL.prompt = (facts, question) => RULES + '\n\nFacts:\n' + facts + '\n\nQuestion: ' + question;

  ZL.ask = function (prompt, onText, signal, fresh) {
    if (!sample) return Promise.reject({ code: 'unavailable' });
    const opts = { onText: ({ text }) => onText(text), signal };
    if (fresh) opts.cache = false;
    return sample(prompt, opts);
  };

  // ---- "why does it mean this?" for a character that has no written note
  const EXPLAIN = [
    'You are writing the explanation on a study card for a careful adult learner of Mandarin who writes Traditional characters (Taiwan usage) and studies how each character is built from parts. The learner is copying a Daoist repentance liturgy (瑤池金母消愆解罪報恩功德懺) and reads with a Theosophical interest.',
    '',
    'Reply in exactly this form: five lines, each starting with its label, and nothing before or after.',
    'WHY: two to four plain sentences on why this character means what it means. Say how it was really formed and what each part contributes (most characters join a meaning part with a sound part; say which is which). If the parts listed in the facts are only a way of grouping the strokes and not the true formation, say so and give the true one. If you add a memory picture that is not history, begin that sentence with "As a picture".',
    'EXAMPLE: one short phrase or line that uses the character, at most 14 characters, in Traditional characters. Prefer a line from a Daoist, Buddhist or Confucian classic, or a sentence in the spirit of the liturgy or of Theosophy. Quote a classic only if you are sure of the exact wording; otherwise write a simple sentence of your own.',
    'PINYIN: the example in pinyin with tone marks, one syllable per character, separated by spaces, no punctuation.',
    'ENGLISH: its translation.',
    'SOURCE: where the example is from in a few words, or "a plain sentence".',
    '',
    'No Markdown, no asterisks. Give pinyin with tone marks for any character you mention in WHY.',
  ].join('\n');
  ZL.explainPrompt = (facts) => EXPLAIN + '\n\nFacts from the learner\'s dictionary (correct them if wrong):\n' + facts;
  ZL.parseExplain = function (text) {
    const out = {};
    const re = /^(WHY|EXAMPLE|PINYIN|ENGLISH|SOURCE):[ \t]*/gm;
    const marks = [];
    let m;
    while ((m = re.exec(text))) marks.push({ key: m[1], at: m.index, from: re.lastIndex });
    marks.forEach((k, i) => { out[k.key] = text.slice(k.from, i + 1 < marks.length ? marks[i + 1].at : text.length).trim(); });
    if (!marks.length) out.WHY = text.trim();
    return { why: out.WHY || '', zh: out.EXAMPLE || '', py: out.PINYIN || '', en: out.ENGLISH || '', src: out.SOURCE || '' };
  };
  const EKEY = 'zl-explained-v1';
  const eread = () => { try { return JSON.parse(localStorage.getItem(EKEY) || '{}'); } catch (e) { return {}; } };
  ZL.explained = {
    get: (c) => eread()[c] || null,
    set(c, v) { const all = eread(); all[c] = v; try { localStorage.setItem(EKEY, JSON.stringify(all)); } catch (e) { /* private window */ } },
    remove(c) { const all = eread(); delete all[c]; try { localStorage.setItem(EKEY, JSON.stringify(all)); } catch (e) { /* private window */ } },
  };

  ZL.askMessage = function (code) {
    switch (code) {
      case 'cancelled': return '';
      case 'not_granted': case 'sampling_disabled': case 'not_declared': case 'capability_disabled': case 'capability_removed': case 'unavailable':
        return 'Claude is not available in this view. Copy the question and paste it into a Claude chat instead.';
      case 'rate_limited': return 'Claude is busy or your usage limit is reached. Try again in a while.';
      case 'session_expired': return 'Sign in to Claude again, then ask once more.';
      case 'refused': return 'Claude declined this question. Try wording it differently.';
      default: return 'The answer was interrupted. Ask again.';
    }
  };

  // ---- notes kept on this device
  const KEY = 'zl-notes-v1';
  function read() { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } }
  function write(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); return true; } catch (e) { return false; } }
  ZL.notes = {
    get: (k) => read()[k] || [],
    add(k, q, a) { const all = read(); (all[k] = all[k] || []).unshift({ q, a, t: Date.now() }); return write(all); },
    remove(k, t) { const all = read(); all[k] = (all[k] || []).filter((n) => n.t !== t); if (!all[k].length) delete all[k]; write(all); },
    all: read,
  };
})();
