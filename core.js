// NoteSlay AI core — local extractive NLP, no API key, no network.
// Works in browser (window.NoteSlay) and Node (module.exports).
(function (root) {
  "use strict";
  const STOP = new Set(("the a an and or but if then else of at by for with about into through after over between out against during without before under around among is are was were be been being have has had do does did will would shall should can could may might must i you he she it we they this that these those as to in on from not no yes so than too very just dan yang di ke dari untuk dengan adalah ini itu pada tidak akan juga atau sebagai dalam dapat telah oleh karena tersebut mereka kita saya anda ada lebih sudah jika maka saat antara menjadi hanya").split(" "));
  function esc(s) {
    return String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }
  function words(text) {
    return (String(text || "").toLowerCase().match(/[a-z0-9][a-z0-9\-']*/g) || []);
  }
  function sentences(text) {
    // Protect decimals (3.14159) and abbreviations (Dr., e.g.) so the
    // splitter does not mangle them into fake sentence starts; the
    // placeholder is restored afterwards, keeping text extractive.
    const DOT = "\u0001";
    const safe = String(text || "").replace(/\s+/g, " ")
      .replace(/(\d)\.(\d)/g, "$1" + DOT + "$2")
      .replace(/\b(Dr|Mr|Mrs|Ms|Prof|Sr|Jr|St|vs|etc|approx|e\.g|i\.e)\./gi, m => m.replace(/\./g, DOT));
    return safe.match(/[^.!?]+[.!?]+|[^.!?]+$/g)?.map(s => s.split(DOT).join(".").trim()).filter(s => s.length > 25) || [];
  }
  function frequencies(text) {
    const f = new Map();
    for (const w of words(text)) if (w.length > 2 && !STOP.has(w)) f.set(w, (f.get(w) || 0) + 1);
    return f;
  }
  function keywords(text, n = 10) {
    return [...frequencies(text).entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, n).map(([word, count]) => ({ word, count }));
  }
  function summarize(text, n = 3) {
    const sents = sentences(text), freq = frequencies(text), max = Math.max(1, ...freq.values());
    const scored = sents.map((s, i) => {
      const ws = words(s).filter(w => freq.has(w));
      const score = ws.reduce((a, w) => a + freq.get(w) / max, 0) / Math.sqrt(Math.max(1, ws.length));
      const positionBonus = i === 0 ? 0.35 : i === 1 ? 0.15 : 0;
      return { s, i, score: score + positionBonus };
    });
    return scored.sort((a, b) => b.score - a.score).slice(0, n).sort((a, b) => a.i - b.i).map(x => x.s);
  }
  function definitionCards(text, limit) {
    const cards = [], seen = new Set();
    // Definition pattern: "Photosynthesis is the process ..." / "X adalah ..."
    for (const s of sentences(text)) {
      if (cards.length >= limit) break;
      const m = s.match(/^([A-Z][A-Za-z0-9 \-]{2,40}?)\s+(is|are|means|refers to|adalah|ialah|merupakan)\s+(.+)$/);
      if (m && !seen.has(m[1].toLowerCase())) {
        seen.add(m[1].toLowerCase());
        const id = /^(adalah|ialah|merupakan)$/.test(m[2]);
        cards.push({ front: id ? `Apa itu ${m[1].trim()}?` : `What is ${m[1].trim()}?`, back: s, type: "definition" });
      }
    }
    return cards;
  }
  function clozeCards(text, limit) {
    // Cloze cards from top keywords in summary sentences. Generated
    // independently of definitions: definition-heavy notes used to fill
    // every flashcard slot, leaving the quiz with zero questions.
    const cards = [], seen = new Set();
    for (const s of summarize(text, Math.max(6, limit * 2))) {
      if (cards.length >= limit) break;
      const kw = keywords(s, 5).find(k => s.toLowerCase().includes(k.word) && !seen.has("cloze:" + k.word));
      if (kw) {
        seen.add("cloze:" + kw.word);
        const re = new RegExp("\\b" + kw.word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\b", "i");
        cards.push({ front: s.replace(re, "_____"), back: kw.word, type: "cloze" });
      }
    }
    return cards;
  }
  function flashcards(text, n = 8) {
    const defs = definitionCards(text, n);
    const cloze = clozeCards(text, n);
    // Reserve room for cloze when both kinds exist, then backfill.
    const defTake = cloze.length ? Math.min(defs.length, Math.ceil(n / 2)) : defs.length;
    const cards = [...defs.slice(0, defTake), ...cloze.slice(0, n - defTake)];
    if (cards.length < n) cards.push(...defs.slice(defTake, defTake + (n - cards.length)));
    return cards.slice(0, n);
  }
  function quiz(text, n = 5) {
    const cards = clozeCards(text, n);
    const pool = keywords(text, 30).map(k => k.word);
    return cards.slice(0, n).map((c, i) => {
      const distractors = [...new Set(pool.filter(w => w !== c.back))].slice(i * 3, i * 3 + 3);
      for (const f of ["none of the above", "all of the above", "not stated in the notes"])
        if (distractors.length < 3 && !distractors.includes(f)) distractors.push(f);
      // Deterministic shuffle seeded by the question, so the correct
      // answer is not always at position i % 4 but tests stay stable.
      const options = [c.back, ...distractors];
      let seed = 2166136261; for (const ch of c.front) { seed ^= ch.charCodeAt(0); seed = Math.imul(seed, 16777619) >>> 0; }
      for (let k = options.length - 1; k > 0; k--) {
        seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; seed >>>= 0;
        const j = (seed >>> 16) % (k + 1); [options[k], options[j]] = [options[j], options[k]];
      }
      return { question: c.front, options, answerIndex: options.indexOf(c.back) };
    });
  }
  function studyPlan(cardCount, days = 7) {
    // Simple spaced-repetition schedule (expanding intervals).
    const intervals = [0, 1, 2, 4, 7, 14, 30].filter(d => d < days || d === 0);
    return intervals.map((d, i) => ({ dayOffset: d, session: i + 1, cards: cardCount, focus: i === 0 ? "Learn new cards" : "Recall before re-reading" }));
  }
  function analyze(text) {
    const ws = words(text);
    return {
      wordCount: ws.length,
      sentenceCount: sentences(text).length,
      readingMinutes: Math.max(1, Math.round(ws.length / 180)),
      keywords: keywords(text),
      summary: summarize(text),
      flashcards: flashcards(text),
      quiz: quiz(text),
      plan: studyPlan(flashcards(text).length),
    };
  }
  function toAnkiTSV(cards) {
    // Anki plain-text import format: tab-separated Front/Back/Tags.
    // Header directives tell Anki the separator and that fields are
    // plain text, so pasted HTML in notes stays literal, never markup.
    const clean = s => String(s ?? "").replace(/[\t\r\n]+/g, " ").trim();
    const rows = (cards || []).filter(c => clean(c.front) && clean(c.back))
      .map(c => [clean(c.front), clean(c.back), "noteslay " + clean(c.type || "card").replace(/\s+/g, "-")].join("\t"));
    return ["#separator:tab", "#html:false", "#columns:Front\tBack\tTags", ...rows].join("\n") + "\n";
  }
  const api = { esc, words, sentences, keywords, summarize, flashcards, quiz, studyPlan, analyze, toAnkiTSV };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.NoteSlay = api;
})(typeof window !== "undefined" ? window : globalThis);
