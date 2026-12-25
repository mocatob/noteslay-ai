import { createRequire } from "node:module";
import assert from "node:assert";
const core = createRequire(import.meta.url)("./core.js");
const notes = `Photosynthesis is the process by which green plants convert sunlight, water, and carbon dioxide into glucose and oxygen. Chlorophyll is the green pigment in leaves that absorbs light energy. The Calvin cycle is the stage that uses ATP and NADPH to fix carbon dioxide into organic molecules. Stomata are small pores on the leaf surface that allow gas exchange while controlling water loss. Temperature, light intensity, and carbon dioxide concentration limit the rate of photosynthesis in crops.`;
const r = core.analyze(notes);
assert.ok(r.wordCount > 50, "wordCount");
assert.ok(r.summary.length >= 2 && r.summary.every(s => notes.includes(s)), "summary is extractive (no invented text)");
assert.ok(r.flashcards.some(c => /Photosynthesis/.test(c.front)), "definition flashcard");
assert.ok(r.keywords.some(k => k.word === "carbon"), "keyword carbon");
assert.ok(r.quiz.length >= 1 && r.quiz.every(q => q.options.length === 4 && q.options[q.answerIndex]), "quiz shape");
assert.deepStrictEqual(core.studyPlan(5).map(p => p.dayOffset), [0, 1, 2, 4]);
assert.strictEqual(core.analyze("").wordCount, 0, "empty input safe");
// XSS: pasted notes must never reach innerHTML unescaped
assert.strictEqual(core.esc('<img src=x onerror="alert(1)">'), "&lt;img src=x onerror=&quot;alert(1)&quot;&gt;", "esc neutralises HTML");
const evil = core.analyze(notes + " <script>alert(1)</script> is a payload students might paste from shared notes online today.");
assert.ok(evil.summary.every(s => !core.esc(s).includes("<script>")), "escaped summary has no live script tag");
// Indonesian definition cards ask in Indonesian
const idNotes = "Fotosintesis adalah proses tumbuhan hijau mengubah cahaya matahari, air, dan karbon dioksida menjadi glukosa dan oksigen. Klorofil adalah pigmen hijau pada daun yang menyerap energi cahaya untuk reaksi terang. Stomata merupakan pori kecil pada permukaan daun yang mengatur pertukaran gas dan kehilangan air. Suhu, intensitas cahaya, dan konsentrasi karbon dioksida membatasi laju fotosintesis pada tanaman budidaya.";
const idr = core.analyze(idNotes);
assert.ok(idr.flashcards.some(c => c.front.startsWith("Apa itu Fotosintesis")), "ID definition card");
// Quiz: 4 unique options, answerIndex points at the cloze answer
assert.ok(r.quiz.every(q => new Set(q.options).size === 4), "quiz options unique");
assert.ok(core.quiz(notes).every((q, i) => q.options[q.answerIndex]), "quiz answer present");
assert.ok(new Set(r.quiz.map(q => q.answerIndex)).size > 1, "quiz answer position varies");
// Anki TSV export: importable shape, tabs/newlines in notes cannot break columns
const tsv = core.toAnkiTSV(r.flashcards);
const tsvLines = tsv.trimEnd().split("\n");
assert.deepStrictEqual(tsvLines.slice(0, 3), ["#separator:tab", "#html:false", "#columns:Front\tBack\tTags"], "anki headers");
assert.strictEqual(tsvLines.length - 3, r.flashcards.length, "one anki row per card");
assert.ok(tsvLines.slice(3).every(l => l.split("\t").length === 3), "anki rows have exactly 3 fields");
assert.ok(tsv.includes("What is Photosynthesis?"), "anki row carries definition card");
const evilTsv = core.toAnkiTSV([{ front: "a\tb\nc", back: "x\ry", type: "definition" }, { front: "", back: "skip", type: "cloze" }]);
assert.strictEqual(evilTsv.trimEnd().split("\n").length, 4, "blank-front card skipped, embedded tab/newline flattened");
assert.ok(evilTsv.includes("a b c\tx y\tnoteslay definition"), "anki sanitisation");
assert.strictEqual(core.toAnkiTSV([]).trimEnd().split("\n").length, 3, "empty export is headers only");
// Sentence splitting must not mangle decimals or abbreviations
const dec = core.sentences("The value 3.14159 is used in circle geometry calculations for area and circumference problems today.");
assert.ok(dec.length === 1 && dec[0].startsWith("The value 3.14159"), "decimal stays inside its sentence");
const abbr = core.sentences("Dr. Smith explained that mitochondria generate most chemical energy needed to power cellular reactions.");
assert.ok(abbr.length === 1 && abbr[0].startsWith("Dr. Smith"), "abbreviation stays inside its sentence");
// Definition-heavy notes: cloze cards and quiz must not be crowded out
const defHeavy = Array.from({ length: 30 }, (_, i) =>
  `Concept${i} is the mechanism number ${i} that links energy transfer and carbon storage in living systems.`).join(" ");
const dh = core.analyze(defHeavy);
assert.ok(dh.flashcards.some(c => c.type === "cloze"), "cloze survives definition-heavy notes");
assert.ok(dh.quiz.length >= 1 && dh.quiz.every(q => q.options.length === 4), "quiz non-empty on definition-heavy notes");
console.log(JSON.stringify({ defHeavyQuiz: dh.quiz.length, defHeavyCards: dh.flashcards.map(c => c.type) }));
console.log(JSON.stringify({ ankiRows: tsvLines.length - 3 }));
console.log(JSON.stringify({ idCards: idr.flashcards.map(c => c.front), quizAnswerPositions: r.quiz.map(q => q.answerIndex) }));
console.log(JSON.stringify({ ok: true, words: r.wordCount, summary: r.summary.length, flashcards: r.flashcards.length, quiz: r.quiz.length, keywords: r.keywords.slice(0, 5) }, null, 2));
console.log("ALL TESTS PASSED");
