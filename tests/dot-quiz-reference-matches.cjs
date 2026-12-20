const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");

const source = fs.readFileSync(path.join(__dirname, "../js/quiz-bank.js"), "utf8");
const fixture = [
  { title: "Arabic", quizQ: "بماذا نقارن؟", quizA: "مِقْياس، مُعايَرة." },
  { title: "English", question: "Which method?", answer: "Signal filtering." },
  { title: "Unrelated", quizQ: "ما طريقة القياس؟", quizA: "قياس فرق الجهد." },
  { title: "Blank", quizQ: "ما قيمة الاختبار؟", quizA: "قيمة مرجعية." },
  { title: "Overview", description: "Generic overview." }
];

const values = new Map([["biomedapp_quiz_best_v1", "5"]]);
const nodes = new Map();
const document = {
  getElementById(id) {
    if (!nodes.has(id)) nodes.set(id, { innerHTML: "", textContent: "", classList: { add() {} } });
    return nodes.get(id);
  }
};
const window = {
  db: { departments: [{ key: "demo", title: "Demo" }], items: { demo: fixture } },
  addEventListener() {}
};
const math = Object.create(Math);
math.random = () => 0.999999;
Object.assign(window, { document, Math: math, window,
  localStorage: { length: 0, getItem: k => values.get(k), setItem: (k, v) => values.set(k, v) }
});
vm.runInNewContext(source, window);
window.openQuizBank();
assert.equal(nodes.get("quizBestBadge").textContent, "أعلى عدد مطابقات: 0");
const rendered = nodes.get("quizBankQuestionsBox").innerHTML;
const ids = [...rendered.matchAll(/oninput="window\.__setQuizAnswer\('([^']+)'/g)].map(m => m[1]);
assert.equal(ids.length, fixture.length);

window.__setQuizAnswer(ids[0], "مقياس مُعايرة؟");
window.__setQuizAnswer(ids[1], "SIGNAL   FILTERING");
window.__setQuizAnswer(ids[2], "طويل جداً وغير مرتبط بالمبدأ، حتى إن كررنا كلمة قياس.");
window.__setQuizAnswer(ids[4], "Generic overview.");
window.gradeQuizBankSession();

const feedback = ids.map(id => nodes.get("quiz_fb_" + id).innerHTML);
assert.match(feedback[0], /تطابق العبارة النموذجية/);
assert.match(feedback[1], /تطابق العبارة النموذجية/);
assert.match(feedback[2], /قد تكون صياغتك صحيحة دون أن تطابقه/);
assert.match(feedback[3], /لم تكتب إجابة/);
assert.match(feedback[4], /شرح للمراجعة/);
assert.doesNotMatch(feedback[4], /تطابق العبارة النموذجية/);
assert.match(nodes.get("quizBankResultBox").innerHTML, /مطابقات الإجابات النموذجية: 2 من 4/);
assert.match(nodes.get("quizBankResultBox").innerHTML, /لا تُعد درجة امتحان/);
assert.equal(values.get("biomedapp_quiz_best_reference_matches_v2"), "2");
assert.equal(values.get("biomedapp_quiz_best_v1"), "5");
console.log("PASS: blank, unrelated, normalized Arabic/English, generic fallback, non-exam feedback, and legacy-score isolation.");
