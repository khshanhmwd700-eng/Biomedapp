const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const test = require("node:test");

const repo = path.resolve(process.env.BIOMEDAPP_TEST_REPO || path.join(__dirname, ".."));
const sources = ["js/config.js", "js/sections.js", "js/app.js"].map(file => [file, fs.readFileSync(path.join(repo, file), "utf8")]);
const defaults = [
  { id: "term-a", en: "Amplifier", ar: "مُضخّم", def: "يقوي إشارة القياس", example: "تجربة الجهد" },
  { id: "term-a2", en: "Adapter", ar: "محوّل", def: "يربط واجهتين" },
  { id: "term-z", en: "Zero reference", ar: "مرجع الصفر", def: "يضبط خط الأساس" }
];

function fixture({ store = new Map(), dictionary = defaults, logs = [], alerts = [], edit = false, storageFailure = false } = {}) {
  const nodes = new Map();
  const node = id => {
    if (!nodes.has(id)) {
      const classes = new Set();
      nodes.set(id, { innerHTML: "", textContent: "", style: {}, value: "", classList: {
        add(name) { classes.add(name); }, remove(name) { classes.delete(name); }, contains(name) { return classes.has(name); }
      } });
    }
    return nodes.get(id);
  };
  const sandbox = {
    document: { readyState: "loading", addEventListener() {}, getElementById: node },
    navigator: {}, setTimeout: () => 1, clearTimeout() {},
    localStorage: { getItem: key => store.get(key) ?? null, setItem: (key, value) => store.set(key, value) },
    loadStore: () => JSON.parse(store.get("dictionary-fixture") ?? JSON.stringify({ dictionary })),
    saveLocalStore: value => {
      if (storageFailure) return false;
      store.set("dictionary-fixture", JSON.stringify(value));
      return true;
    },
    alert: message => alerts.push(message),
    canEditContent: () => edit,
    showToast() {}, closeBox() {}, scrollTo() {},
    recordCloudActivity: async message => { logs.push(message); },
    fetch: () => { throw new Error("Network is disabled in content fixtures"); }
  };
  sandbox.window = sandbox;
  const ctx = vm.createContext(sandbox);
  for (const [file, source] of sources) vm.runInContext(source, ctx, { filename: file });
  return {
    node, store, alerts, logs, app: sandbox,
    results: () => node("dictionaryListBox").innerHTML,
    search(query) { node("dictSearchInput").value = query; sandbox.renderDictionary(); }
  };
}
const term = { id: "term-a", title: "Amplifier (مُضخّم)", type: "مصطلح" };

test("dictionary matches English regardless of case or padding, Arabic definition, and example", () => {
  const f = fixture();
  f.app.openDictionarySection();
  for (const query of ["  AMPLIFIER  ", "يقوي إشارة", "تجربة الجهد"]) {
    f.search(query);
    assert.match(f.results(), /Amplifier/);
    assert.doesNotMatch(f.results(), /Adapter|Zero reference/);
  }
});

test("alphabet and text filters combine, clear correctly, and give an empty-state message", () => {
  const f = fixture();
  f.app.openDictionarySection();
  f.app.setDictLetter("A");
  assert.match(f.results(), /Amplifier/);
  assert.match(f.results(), /Adapter/);
  assert.doesNotMatch(f.results(), /Zero reference/);
  f.search("zero");
  assert.match(f.results(), /لا توجد مصطلحات مطابقة/);
  f.app.setDictLetter("ALL");
  assert.match(f.results(), /Zero reference/);
  f.app.openDictionarySection();
  assert.match(f.results(), /Amplifier/);
});

test("dictionary favourites reflect add/remove, preserve notes and persist through a reload", () => {
  const f = fixture();
  f.app.openDictionarySection("amplifier");
  assert.match(f.results(), /☆ مفضلة/);
  f.app.toggleFavorite(term);
  assert.match(f.results(), /★ محفوظ/);
  f.app.editFavoriteNote(term.id, "  ملاحظة تدريبية  ");
  const reloaded = fixture({ store: f.store });
  reloaded.app.openDictionarySection("amplifier");
  reloaded.app.openFavoritesModal();
  assert.match(reloaded.results(), /★ محفوظ/);
  assert.match(reloaded.node("favoritesListBox").innerHTML, /ملاحظة تدريبية/);
  reloaded.app.removeFavoriteById(term.id);
  assert.match(reloaded.results(), /☆ مفضلة/);
  assert.match(reloaded.node("favoritesListBox").innerHTML, /المفضلة فارغة/);
});

test("dictionary editor controls: denied for non-editor; editor must provide both languages", async () => {
  const denied = fixture();
  denied.node("termEnInput").value = "Oscillator";
  denied.node("termArInput").value = "مذبذب";
  await denied.app.addDictionaryTerm();
  assert.equal(denied.store.has("dictionary-fixture"), false);
  const editor = fixture({ edit: true });
  editor.node("termEnInput").value = "Oscillator";
  await editor.app.addDictionaryTerm();
  assert.match(editor.alerts[0], /مطلوبان/);
  assert.equal(editor.store.has("dictionary-fixture"), false);
});

test("editor adds a bilingual term locally; audit message is not content publication", async () => {
  const editor = fixture({ edit: true });
  editor.app.openDictionarySection();
  editor.node("termEnInput").value = "  Oscillator  ";
  editor.node("termArInput").value = "  مذبذب  ";
  await editor.app.addDictionaryTerm();
  assert.equal(editor.node("termEnInput").value, "");
  assert.match(editor.results(), /Oscillator/);
  assert.match(editor.logs[0], /إضافة مصطلح/);
  const localReload = fixture({ store: editor.store });
  const newDevice = fixture();
  localReload.app.openDictionarySection("مذبذب");
  newDevice.app.openDictionarySection("مذبذب");
  assert.match(localReload.results(), /Oscillator/);
  assert.match(newDevice.results(), /لا توجد مصطلحات مطابقة/);
});

test("alphabet navigation should expose an existing Z term", () => {
  const f = fixture();
  f.app.openDictionarySection();
  assert.match(f.node("dictAlphaFilter").innerHTML, />Z<\/button>/);
});

test("Arabic exact word search should ignore optional diacritics", () => {
  const f = fixture();
  f.app.openDictionarySection("مضخم");
  assert.match(f.results(), /Amplifier/);
});

test("dictionary form retains the draft if local storage rejects it", async () => {
  const f = fixture({ edit: true, storageFailure: true });
  f.node("termEnInput").value = "Oscillator";
  f.node("termArInput").value = "مذبذب";
  assert.equal(await f.app.addDictionaryTerm(), false);
  assert.equal(f.node("termEnInput").value, "Oscillator");
  assert.equal(f.store.has("dictionary-fixture"), false);
  assert.equal(f.logs.length, 0);
});
