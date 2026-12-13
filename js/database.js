function normalizeStore(raw) {
  const depts = Array.isArray(raw?.departments) && raw.departments.length
    ? raw.departments
    : structuredClone(DEFAULT_DEPARTMENTS);
  const items = {};
  depts.forEach((d) => {
    items[d.key] = Array.isArray(raw?.items?.[d.key])
      ? raw.items[d.key]
      : structuredClone(SEED_DATA.items[d.key] || []);
  });
  return {
    departments: depts,
    items,
    dictionary: Array.isArray(raw?.dictionary) && raw.dictionary.length
      ? raw.dictionary
      : structuredClone(SEED_DATA.dictionary),
    projects: Array.isArray(raw?.projects) && raw.projects.length
      ? raw.projects
      : structuredClone(SEED_DATA.projects),
    library: Array.isArray(raw?.library) && raw.library.length
      ? raw.library
      : structuredClone(SEED_DATA.library),
    virtualLabs: Array.isArray(raw?.virtualLabs) && raw.virtualLabs.length
      ? raw.virtualLabs
      : structuredClone(SEED_DATA.virtualLabs),
    users: Array.isArray(raw?.users) ? raw.users : [],
    auditLog: Array.isArray(raw?.auditLog) ? raw.auditLog : [],
    pendingRequests: Array.isArray(raw?.pendingRequests) ? raw.pendingRequests : [],
    teamIdeas: Array.isArray(raw?.teamIdeas) && raw.teamIdeas.length
      ? raw.teamIdeas
      : structuredClone(SEED_DATA.teamIdeas)
  };
}

function loadStore() {
  try {
    const str = localStorage.getItem(STORAGE_KEY);
    if (!str) return normalizeStore(SEED_DATA);
    return normalizeStore(JSON.parse(str));
  } catch {
    return normalizeStore(SEED_DATA);
  }
}

function saveLocalStore(data) {
  const normalized = normalizeStore(data);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
  } catch {}
  updateStatsAndCounters(normalized);
  renderDepartmentsGrid(normalized);
}

function getActiveRoleKey() {
  if (!currentSessionUser || !currentProfile || currentProfile.is_active === false) {
    return "student";
  }
  return currentProfile.role || "contributor";
}

function getRoleMeta(roleKey) {
  return ROLE_META[roleKey] || ROLE_META.student;
}

function getActorDisplayName() {
  if (!currentSessionUser) return "الطالب";
  return currentProfile?.full_name || currentSessionUser.email || "عضو الفريق";
}

function canEditContent() { return getRoleMeta(getActiveRoleKey()).canEditContent; }
function canManageDepts() { return getRoleMeta(getActiveRoleKey()).canManageDepts; }
function canReview() { return getRoleMeta(getActiveRoleKey()).canReview; }
function canSuperAdmin() { return getRoleMeta(getActiveRoleKey()).canSuperAdmin; }

async function recordCloudActivity(actionText) {
  const store = loadStore();
  const entry = {
    actor: getActorDisplayName(),
    roleLabel: getRoleMeta(getActiveRoleKey()).label,
    action: actionText,
    time: new Date().toLocaleString("ar-IQ")
  };
  store.auditLog = [entry, ...(store.auditLog || [])].slice(0, 150);
  saveLocalStore(store);

  if (sbClient && currentSessionUser) {
    try {
      await sbClient.from("activity_logs").insert({
        actor: entry.actor,
        role_label: entry.roleLabel,
        action: entry.action
      });
    } catch {}
  }
}

async function upsertItemToCloud(deptKey, itemObj, statusVal) {
  const store = loadStore();
  store.items[deptKey] = store.items[deptKey] || [];
  const idx = store.items[deptKey].findIndex((x) => x.id === itemObj.id);
  if (idx >= 0) store.items[deptKey][idx] = itemObj;
  else store.items[deptKey].unshift(itemObj);
  saveLocalStore(store);

  if (sbClient && currentSessionUser && canEditContent()) {
    setSyncStatus("جاري الحفظ في السحابة...", "normal");
    const { error } = await sbClient.from("encyclopedia_items").upsert({
      id: itemObj.id,
      dept_key: deptKey,
      title: itemObj.title,
      en_title: itemObj.enTitle || "",
      acronym: itemObj.acronym || "",
      sub_branch: itemObj.subBranch || "",
      clinical_role: itemObj.clinicalRole || "",
      essential: Boolean(itemObj.essential),
      status: statusVal || "approved",
      created_by: itemObj.createdBy || getActorDisplayName(),
      updated_by: itemObj.updatedBy || getActorDisplayName(),
      approved_by: itemObj.approvedBy || "",
      payload: itemObj,
      updated_at: new Date().toISOString()
    });
    if (error) {
      hasUnsyncedChanges = true;
      setSyncStatus("حُفظ محلياً — تعذر المزامنة السحابية", "warn");
    } else {
      hasUnsyncedChanges = false;
      setSyncStatus("متصل ومزامن مع قاعدة البيانات السحابية", "ok");
    }
  } else {
    hasUnsyncedChanges = true;
    setSyncStatus("حُفظ محلياً", "warn");
  }
}

async function deleteItemFromCloud(deptKey, itemId) {
  const store = loadStore();
  store.items[deptKey] = (store.items[deptKey] || []).filter((x) => x.id !== itemId);
  saveLocalStore(store);
  if (sbClient && currentSessionUser && canManageDepts()) {
    await sbClient.from("encyclopedia_items").delete().eq("id", itemId);
  }
}

async function addQueueRequestToCloud(reqObj) {
  const store = loadStore();
  store.pendingRequests = [reqObj, ...(store.pendingRequests || [])];
  saveLocalStore(store);
  if (sbClient && currentSessionUser) {
    await sbClient.from("review_queue").insert({
      id: reqObj.id,
      req_type: reqObj.reqType,
      dept_key: reqObj.deptKey || "",
      target_item_id: reqObj.targetItemId || "",
      contributor: reqObj.contributor || reqObj.author || getActorDisplayName(),
      title: reqObj.title,
      summary: reqObj.description || reqObj.problem || "",
      payload: reqObj
    });
  }
}

async function removeQueueRequestFromCloud(reqId) {
  const store = loadStore();
  store.pendingRequests = (store.pendingRequests || []).filter((r) => r.id !== reqId);
  saveLocalStore(store);
  if (sbClient && currentSessionUser && canReview()) {
    await sbClient.from("review_queue").delete().eq("id", reqId);
  }
}

async function syncCloudNow() {
  if (isSyncingNow) return;
  isSyncingNow = true;
  setSyncStatus("جاري المزامنة مع السحابة...", "normal");
  try {
    if (!sbClient) {
      setSyncStatus("وضع محلي", "warn");
      return;
    }
    const store = loadStore();

    const { data: profRows } = await sbClient
      .from("profiles")
      .select("*")
      .order("created_at", { ascending: true });
    if (Array.isArray(profRows)) {
      store.users = profRows.map((p) => ({
        id: p.id,
        fullName: p.full_name,
        username: p.username,
        stage: p.stage || "",
        bio: p.bio || "",
        avatar: p.avatar_url || "",
        role: p.role || "contributor",
        active: p.is_active !== false
      }));
      if (currentSessionUser) {
        const mine = profRows.find((p) => p.id === currentSessionUser.id);
        if (mine) currentProfile = mine;
      }
    }

    const { data: itemRows } = await sbClient
      .from("encyclopedia_items")
      .select("*")
      .eq("status", "approved")
      .order("updated_at", { ascending: false });
    if (Array.isArray(itemRows) && itemRows.length) {
      const grouped = {};
      store.departments.forEach((d) => { grouped[d.key] = []; });
      itemRows.forEach((r) => {
        const dk = grouped[r.dept_key] ? r.dept_key : "devices";
        const obj = {
          ...(r.payload || {}),
          id: r.id,
          title: r.title,
          enTitle: r.en_title || r.payload?.enTitle || "",
          acronym: r.acronym || r.payload?.acronym || "",
          subBranch: r.sub_branch || r.payload?.subBranch || "",
          clinicalRole: r.clinical_role || r.payload?.clinicalRole || "",
          essential: Boolean(r.essential),
          createdBy: r.created_by || r.payload?.createdBy || "",
          updatedBy: r.updated_by || r.payload?.updatedBy || "",
          approvedBy: r.approved_by || r.payload?.approvedBy || ""
        };
        grouped[dk].push(obj);
      });
      store.items = grouped;
    }

    if (canReview()) {
      const { data: qRows } = await sbClient
        .from("review_queue")
        .select("*")
        .order("created_at", { ascending: false });
      if (Array.isArray(qRows)) {
        store.pendingRequests = qRows.map((q) => ({
          ...(q.payload || {}),
          id: q.id,
          reqType: q.req_type,
          deptKey: q.dept_key,
          targetItemId: q.target_item_id,
          contributor: q.contributor,
          title: q.title,
          description: q.summary
        }));
      }

      const { data: logRows } = await sbClient
        .from("activity_logs")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(150);
      if (Array.isArray(logRows)) {
        store.auditLog = logRows.map((l) => ({
          id: l.id,
          actor: l.actor,
          roleLabel: l.role_label,
          action: l.action,
          time: new Date(l.created_at).toLocaleString("ar-IQ")
        }));
      }
    }

    saveLocalStore(store);
    applyRolePermissions();
    hasUnsyncedChanges = false;
    const lastEl = document.getElementById("lastSyncedLabel");
    if (lastEl) lastEl.textContent = `آخر مزامنة: ${new Date().toLocaleTimeString("ar-IQ")}`;
    setSyncStatus("متصل ومزامن مع Supabase", "ok");
  } catch {
    setSyncStatus("تعذر الاتصال بالسحابة — عرض البيانات المحلية", "warn");
  } finally {
    isSyncingNow = false;
  }
}
