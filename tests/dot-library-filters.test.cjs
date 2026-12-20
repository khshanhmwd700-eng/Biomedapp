const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const test = require("node:test");
const path = require("node:path");

const source = fs.readFileSync(path.join(__dirname, "../js/learning-hub.js"), "utf8");

function fixture(resources) {
  const results = { innerHTML: "" };
  const status = { textContent: "" };
  const controls = {};
  const lib = {
    style: {},
    set innerHTML(markup) {
      for (const key of ["stage", "category"]) {
        const select = markup.match(new RegExp("<select data-library-" + key + ">([\\s\\S]*?)</select>"))[1];
        const entries = [...select.matchAll(/<option value="([^"]+)">([^<]*)<\/option>/g)]
          .map((m) => ({ value: m[1], textContent: m[2].replaceAll("&amp;", "&") }));
        controls[key] = {
          entries, value: "all",
          addEventListener(event, handler) { assert.equal(event, "change"); this.change = handler; },
          get selectedOptions() { return entries.filter((o) => o.value === this.value); }
        };
      }
    },
    querySelector(selector) {
      if (selector === "[data-library-results]") return results;
      if (selector === "[data-library-status]") return status;
      return controls[selector.match(/-([a-z]+)\]/)[1]];
    }
  };
  const sections = { learningTabLibrary: lib, learningTabTracks: {style: {}}, learningTabReview: {style: {}} };
  const window = { addEventListener() {} };
  const document = { getElementById: (id) => sections[id], querySelectorAll: () => [] };
  const loadStore = () => ({ library: resources });
  vm.runInNewContext(source, { window, document, loadStore, URL, fetch() { throw Error("unexpected network"); } });
  window.switchLearningTab("library");
  const choose = (key, label) => {
    const control = controls[key];
    const selected = control.entries.find((o) => o.textContent === label);
    assert.ok(selected, "Missing option: " + label);
    control.value = selected.value;
    control.change();
  };
  return { results, status, choose };
}

const books = [
  { title: "Alpha", stage: "الأولى", category: "كتاب" },
  { title: "Beta", academicStage: "الثانية", cat: "محاضرة", url: "https://example.invalid/lecture.pdf" },
  { title: "Gamma", stage: "الثانية", category: "كتاب" },
  { title: "Legacy", cat: "مرجع", year: 2025 },
  { title: "Untagged", stage: " ", category: null },
  null
];

test("shows two academic stages and combines stage and category", () => {
  const v = fixture(books);
  assert.match(v.status.textContent, /5 من 5/);
  v.choose("stage", "الأولى");
  assert.match(v.results.innerHTML, /Alpha/);
  assert.doesNotMatch(v.results.innerHTML, /Beta|Gamma|Legacy/);
  v.choose("stage", "الثانية");
  assert.match(v.results.innerHTML, /Beta/);
  assert.match(v.results.innerHTML, /Gamma/);
  v.choose("category", "كتاب");
  assert.match(v.results.innerHTML, /Gamma/);
  assert.doesNotMatch(v.results.innerHTML, /Beta/);
  v.choose("category", "محاضرة");
  assert.match(v.results.innerHTML, /Beta/);
  assert.match(v.results.innerHTML, /https:\/\/example\.invalid\/lecture\.pdf/);
  v.choose("stage", "كل المراحل");
  assert.match(v.status.textContent, /1 من 5/);
});

test("exposes missing metadata without guessing a stage from a publication year", () => {
  const v = fixture(books);
  v.choose("stage", "المرحلة غير محددة");
  assert.match(v.results.innerHTML, /Legacy/);
  assert.match(v.results.innerHTML, /Untagged/);
  assert.doesNotMatch(v.results.innerHTML, /2025|Alpha|Beta|Gamma/);
  v.choose("category", "التصنيف غير محدد");
  assert.match(v.results.innerHTML, /Untagged/);
  assert.doesNotMatch(v.results.innerHTML, /Legacy/);
  assert.match(v.results.innerHTML, /المرحلة: غير محددة • التصنيف: غير محدد/);
});

test("distinguishes a filtered-empty view from an empty library", () => {
  const v = fixture(books);
  v.choose("stage", "الأولى");
  v.choose("category", "محاضرة");
  assert.match(v.status.textContent, /0 من 5/);
  assert.match(v.results.innerHTML, /لا توجد مصادر تطابق اختيارك/);
  const empty = fixture([]);
  assert.match(empty.status.textContent, /0 من 0/);
  assert.match(empty.results.innerHTML, /لا توجد مصادر مضافة/);
});
