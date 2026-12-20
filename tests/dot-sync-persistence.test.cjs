const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const database = readFileSync(path.join(root, "js/database.js"), "utf8");
const app = readFileSync(path.join(root, "js/app.js"), "utf8");
const contentKey = "biomed_encyclopedia_v25";

function harness(options = {}) {
  const statuses = [], toasts = [], queries = [], ranges = [], format = { textContent: "" };
  const user = { id: "fictional-session" }, other = { id: "fixture-replacement" };
  let current = options.guest ? null : user;
  let profile = { id: user.id, role: options.owner ? "owner" : "reviewer" };
  const publishedNotice = { id: "old", title: "Fictional notice", target_user: null };
  const source = { departments: [{ key: "devices", title: "Fictional devices" }], items: {devices:[{id:"local-keep",title:"Fictional local material"}]}, notifications: [publishedNotice], auditLog: [{id:"saved-local"}] };
  const local = new Map([[contentKey, JSON.stringify(source)]]);
  const state = { failedWrites: false, syncCalls: 0, localAuditCalls: 0 };
  const doc = { readyState: "loading", addEventListener() {}, getElementById(id) { return id === "lastSyncedLabel" ? format : null; } };
  class FileReader {
    readAsText(f) { state.fileResult = this.onload({ target: { result: f.content } }); }
  }
  const conn = {
    auth: {
      async getUser() {
        queries.push("live-session");
        return { data: { user: options.wrongLiveId ? other : current } };
      }
    },
    from(table) {
      queries.push(table);
      let window = null;
      const chain = {
        select: () => chain, eq: () => chain, order: () => chain, limit: () => chain,
        range: (first, last) => { window = [first,last];ranges.push(window);return chain; },
        maybeSingle: async () => ({ data: { ...profile, is_active: true } }),
        then(ok, bad) {
          return Promise.resolve().then(async () => {
            if (table === "notifications" && options.pauseOnNotifications) await options.pauseOnNotifications();
            if (table === "notifications" && options.notificationsFail) return { error: Error("fictional offline") };
            if (table === "encyclopedia_items") {
              assert.ok(window,"catalogue pages must use a range");
              const [start,end]=window;
              const items=options.items||[];
              if(options.failPageAt===start)return {error:Error("fictional missing page")};
              const limit=options.serverPageSize||items.length||1;
              const data=options.repeatAt===start?[items[0]]:items.slice(start,Math.min(end+1,start+limit));
              return {data,count:options.changeCountAt===start?items.length+1:items.length};
            }
            if (table === "profiles") return { data: [profile] };
            if (table === "notifications") return { data: options.notifications || [] };
            if (table === "review_queue") return { data: [{ id: "review-fixture", title: "Fictional review" }] };
            return { data: [] };
          }).then(ok,bad);
        }
      };
      return chain;
    },
    async rpc(name) { queries.push(name); return { data: [{ id: "live-owner-fixture" }] }; }
  };
  const ctx = vm.createContext({
    window: {}, document: doc, FileReader, sbClient: conn,
    console: { warn() {}, error() {} },
    isSyncingNow: false, hasUnsyncedChanges: true,
    getSessionUserSafe: () => current, getProfileSafe: () => profile,
    setProfileSafe: (value) => { profile = value; },
    isOwnerAccount: () => Boolean(options.owner),
    hasPermission: (key) => key === "canOwner" ? Boolean(options.owner) : key === "canReview",
    setSyncStatus: (message, kind) => statuses.push({ message, kind }),
    showToast: (message) => toasts.push(message),
    localStorage: { getItem: (k) => local.get(k) ?? null, setItem: (k, v) => {
      if (state.failedWrites) throw Error("Fictional quota");
      local.set(k, v);
    } }
  });
  vm.runInContext(database, ctx);
  vm.runInContext(app, ctx);
  // The browser import helper calls functions defined in app.js.
  ctx.renderExternalNotifications = () => {};
  ctx.setSyncStatus = (message, kind) => statuses.push({ message, kind });
  return {
    ctx, state, statuses, toasts, queries, ranges, format, source,
    replaceSession: () => { current = other; },
    saved: () => JSON.parse(local.get(contentKey))
  };
}

test("review sync fetches the review queue without querying owner-only logs", async () => {
  const h = harness();
  await h.ctx.syncCloudNow();
  assert.equal(h.saved().pendingRequests[0].id, "review-fixture");
  assert.equal(h.queries.includes("biomedapp_get_activity_logs"), false);
  assert.equal(h.queries.includes("rank_requests"), false);
  assert.equal(h.statuses.at(-1).kind, "ok");
});

test("owner sync confirms the current session, then reads owner sections", async () => {
  const h = harness({ owner: true });
  await h.ctx.syncCloudNow();
  assert.equal(h.queries.filter((n) => n === "live-session").length, 1);
  assert.equal(h.queries.includes("biomedapp_get_activity_logs"), true);
  assert.equal(h.queries.includes("rank_requests"), true);
  assert.equal(h.saved().auditLog[0].id, "live-owner-fixture");
});

test("an identity mismatch ends the owner-privileged part of a sync", async () => {
  const h = harness({ owner: true, wrongLiveId: true });
  await h.ctx.syncCloudNow();
  assert.equal(h.queries.includes("biomedapp_get_activity_logs"), false);
  assert.equal(h.queries.includes("rank_requests"), false);
  assert.equal(h.statuses.at(-1).kind, "warn");
});

test("a successful empty notifications response is an exact empty snapshot", async () => {
  const h = harness();
  await h.ctx.syncCloudNow();
  assert.deepEqual(h.saved().notifications, []);
  assert.equal(h.statuses.at(-1).kind, "ok");
});

test("an unavailable notifications request does not masquerade as an empty response", async () => {
  const h = harness({ notificationsFail: true });
  await h.ctx.syncCloudNow();
  assert.equal(h.saved().notifications[0].id, "old");
  assert.equal(h.statuses.at(-1).kind, "warn");
});

test("changing sessions while a read is pending cancels the local sync commit", async () => {
  let proceed, blocked;
  const wait = new Promise((r) => { proceed = r; });
  const started = new Promise((r) => { blocked = r; });
  const h = harness({ pauseOnNotifications: () => { blocked(); return wait; } });
  const inProcess = h.ctx.syncCloudNow();
  await started;
  h.replaceSession();
  proceed();
  await inProcess;
  assert.deepEqual(h.saved(), h.source);
  assert.match(h.statuses.at(-1).message, /تغيّر الحساب/);
  assert.equal(h.ctx.isSyncingNow, false);
});

test("storage failure never reports successful sync or clears the dirty flag", async () => {
  const h = harness();
  h.state.failedWrites = true;
  await h.ctx.syncCloudNow();
  assert.deepEqual(h.saved(), h.source);
  assert.equal(h.ctx.hasUnsyncedChanges, true);
  assert.equal(h.statuses.at(-1).kind, "warn");
  assert.equal(h.format.textContent, "");
});

test("backup import reports local only and does not trigger a cloud pull", async () => {
  const h = harness();
  h.ctx.ensureActionAllowed = async () => true; // A fictional authorized import workflow.
  h.ctx.updateStatsAndCounters = () => {};
  h.ctx.recordCloudActivity = async () => { h.state.localAuditCalls++; };
  h.ctx.syncCloudNow = async () => { h.state.syncCalls++; };
  const e = { target: { value: "fixture.json", files: [{ content: '{"items":{"devices":[]}}' }] } };
  await h.ctx.importBackupJson(e);
  await h.state.fileResult;
  assert.equal(h.state.syncCalls, 0);
  assert.equal(h.state.localAuditCalls, 1);
  assert.match(h.toasts.at(-1), /محلياً/);
  assert.equal(e.target.value, "");
});

test("a failed local backup write cannot report import success", async () => {
  const h = harness();
  h.ctx.ensureActionAllowed = async () => true;
  h.state.failedWrites = true;
  h.ctx.syncCloudNow = async () => { h.state.syncCalls++; };
  await h.ctx.importBackupJson({ target: { files: [{ content: '{"items":{}}' }] } });
  await h.state.fileResult;
  assert.deepEqual(h.saved(), h.source);
  assert.equal(h.state.syncCalls, 0);
  assert.match(h.toasts.at(-1), /تعذّر حفظ/);
});

function approved(id,dept_key="devices",date="2020-01-01"){
  return {id,dept_key,updated_at:date,status:"approved",title:"Fictional "+id};
}

test("catalogue paging uses exact response lengths, including a smaller server cap",async()=>{
  const h=harness({items:[approved("a"),approved("b"),approved("c","devices","2022-01-02")],serverPageSize:2});
  await h.ctx.syncCloudNow();
  assert.deepEqual(h.ranges,[[0,99],[2,101]]);
  assert.deepEqual(h.saved().items.devices.map(x=>x.id),["c","a","b"]);
  assert.equal(h.statuses.at(-1).kind,"ok");
});

test("a failed later catalogue page preserves the whole previous catalogue",async()=>{
  const h=harness({items:[approved("a"),approved("b")],serverPageSize:1,failPageAt:1});
  await h.ctx.syncCloudNow();
  assert.deepEqual(h.saved().items.devices.map(x=>x.id),["local-keep"]);
  assert.equal(h.statuses.at(-1).kind,"warn");
});

test("an unknown department never silently becomes a device",async()=>{
  const h=harness({items:[approved("a"),approved("other","unmapped")]});
  await h.ctx.syncCloudNow();
  assert.deepEqual(h.saved().items.devices.map(x=>x.id),["local-keep"]);
  assert.equal(h.statuses.at(-1).kind,"warn");
});

test("changing counts or duplicate page identifiers are not accepted as complete",async()=>{
  for(const breakingChange of [{changeCountAt:1},{repeatAt:1}]){
    const h=harness({items:[approved("a"),approved("b")],serverPageSize:1,...breakingChange});
    await h.ctx.syncCloudNow();
    assert.deepEqual(h.saved().items.devices.map(x=>x.id),["local-keep"]);
    assert.equal(h.statuses.at(-1).kind,"warn");
  }
});
