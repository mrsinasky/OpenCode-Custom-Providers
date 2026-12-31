// Custom providers — window half. Adds a Settings page to manage OpenAI-compatible
// providers (list / add / edit / delete), with the provider editor as a dialog. Talks to
// the `custom-providers` server plugin over RPC; the server reads/writes opencode.json.

const plugin = require("@opencode/plugin");
const ui = require("@opencode/ui");
const { makeRpc, idValid, urlValid, isChatModel, limitDigits } = require("./helper.js");

let _page = null;
let _editor = null;
function getPageView() {
  return _page || (_page = require("./page.js"));
}
function getEditorView() {
  return _editor || (_editor = require("./editor.js"));
}

module.exports = plugin.defineWindow((ctx) => {
  const I18n = ctx.GetService("I18n");
  const Server = ctx.GetService("Server");
  const Toast = ctx.GetService("Toast");
  const Dialog = ctx.GetService("Dialog");
  const System = ctx.GetService("System");
  const Layout = ctx.GetService("Layout");
  const App = ctx.GetService("App");
  const changed = ctx.CreateSignal();
  const call = makeRpc(Server);
  const t = (key, args) => I18n.T(key, args);

  // Host-owned text fields (fixed set, stable across hot reload).
  const name = ctx.CreateEditor("");
  const id = ctx.CreateEditor("");
  const base = ctx.CreateEditor("");
  const key = ctx.CreateEditor("");
  const search = ctx.CreateEditor("");
  const manual = ctx.CreateEditor("");
  const limCtx = ctx.CreateEditor("");
  const limOut = ctx.CreateEditor("");

  // ---- Page state -----------------------------------------------------------------
  const page = { loading: false, error: null, info: null, providers: [] };

  // ---- Editor state ----------------------------------------------------------------
  const editor = {
    existing: false,
    baseId: null,
    flavor: "openai",
    showKey: false,
    touched: false,
    fetching: false,
    saving: false,
    hideNonChat: true,
    error: null,
    endpoint: null,
    models: [],
    selected: new Set(),
    selRev: 0,
  };
  const modelExpanded = new Set(); // at most one model, sharing limCtx/limOut

  const ctl = {
    I18n,
    page,
    modelExpanded,
    E: { name, id, base, key, search, manual, limCtx, limOut },
    editor: null,
    // methods assigned below
  };

  // ---- helpers ---------------------------------------------------------------------
  function findModel(mid) {
    for (const m of editor.models) if (m.id === mid) return m;
    return null;
  }

  function listHash() {
    let s = "";
    for (const p of page.providers) {
      s +=
        p.id +
        "|" +
        p.name +
        "|" +
        (p.hasKey ? 1 : 0) +
        "|" +
        (p.enabled === false ? 0 : 1) +
        "|" +
        (p.models || []).length +
        ";";
    }
    return s;
  }

  function pageVersion() {
    return [
      changed.Version(),
      page.loading ? 1 : 0,
      page.error || "",
      page.info ? page.info.path + (page.info.exists ? 1 : 0) + page.info.format : "",
      listHash(),
      I18n.Locale().id,
    ].join("\u001f");
  }

  function editorVersion() {
    return [
      changed.Version(),
      editor.existing ? 1 : 0,
      editor.flavor,
      editor.showKey ? 1 : 0,
      editor.touched ? 1 : 0,
      editor.fetching ? 1 : 0,
      editor.saving ? 1 : 0,
      editor.hideNonChat ? 1 : 0,
      name.Version(),
      id.Version(),
      base.Version(),
      key.Version(),
      search.Version(),
      manual.Version(),
      limCtx.Version(),
      limOut.Version(),
      editor.models.length,
      editor.selRev,
      modelExpanded.size,
      editor.error || "",
      editor.endpoint || "",
      I18n.Locale().id,
    ].join("\u001f");
  }

  function buildEditor() {
    const idv = id.Text().trim();
    let overwrite = false;
    if (idv) {
      const self = editor.baseId === idv;
      for (const p of page.providers) if (p.id === idv && !self) overwrite = true;
    }
    return {
      existing: editor.existing,
      baseId: editor.baseId,
      name: name.Text(),
      id: id.Text(),
      base: base.Text(),
      key: key.Text(),
      search: search.Text(),
      flavor: editor.flavor,
      showKey: editor.showKey,
      touched: editor.touched,
      fetching: editor.fetching,
      saving: editor.saving,
      hideNonChat: editor.hideNonChat,
      error: editor.error,
      endpoint: editor.endpoint,
      models: editor.models,
      selected: editor.selected,
      overwrite,
    };
  }

  // ---- page actions ----------------------------------------------------------------
  async function refresh() {
    page.loading = true;
    page.error = null;
    changed.Fire();
    try {
      const out = await call("list", {});
      page.info = out.info || null;
      page.providers = Array.isArray(out.providers) ? out.providers : [];
      if (out.error) page.error = out.error;
    } catch (err) {
      page.error = err instanceof Error ? err.message : t("serverError");
    } finally {
      page.loading = false;
      changed.Fire();
    }
  }

  function copyPath(path) {
    if (path) System.CopyText(path);
    Toast.Success(t("copied"));
  }

  function revealPath(path) {
    if (!path) return;
    if (App.Platform && App.Platform !== "web") {
      try {
        System.Reveal(path);
        return;
      } catch (e) {
        // fall through to copy
      }
    }
    copyPath(path);
  }

  async function remove(providerId) {
    let prov = null;
    for (const p of page.providers) if (p.id === providerId) prov = p;
    const label = prov ? prov.name || prov.id : providerId;
    const confirmed = await Dialog.ConfirmAsync({
      title: t("deleteTitle"),
      body: t("deleteDescription", { name: label }),
      confirmLabel: t("deleteConfirm"),
      cancelLabel: t("cancel"),
      destructive: true,
    });
    if (!confirmed) return;
    try {
      const out = await call("remove", { id: providerId });
      if (!out.ok) {
        page.error = out.error || t("configError");
        changed.Fire();
        return;
      }
      Toast.Success(t("deleted"));
      await refresh();
    } catch (err) {
      page.error = err instanceof Error ? err.message : t("serverError");
      changed.Fire();
    }
  }

  async function setEnabled(providerId, value) {
    let prov = null;
    for (const p of page.providers) if (p.id === providerId) prov = p;
    if (!prov) return;
    const prev = prov.enabled !== false;
    if (prev === value) return;
    prov.enabled = value;
    changed.Fire();
    try {
      const out = await call("setEnabled", { id: providerId, enabled: value });
      if (!out.ok) {
        prov.enabled = prev;
        page.error = out.error || t("configError");
        changed.Fire();
        return;
      }
      page.error = null;
      changed.Fire();
    } catch (err) {
      prov.enabled = prev;
      page.error = err instanceof Error ? err.message : t("serverError");
      changed.Fire();
    }
  }

  // ---- editor actions --------------------------------------------------------------
  function openEditor(prov) {
    editor.existing = !!prov;
    editor.baseId = prov ? prov.id : null;
    name.SetText(prov ? prov.name || "" : "");
    id.SetText(prov ? prov.id : "");
    base.SetText(prov ? prov.baseURL || "" : "");
    key.SetText("");
    search.SetText("");
    manual.SetText("");
    limCtx.SetText("");
    limOut.SetText("");
    editor.flavor = prov ? prov.flavor || "openai" : "openai";
    editor.showKey = false;
    editor.touched = false;
    editor.fetching = false;
    editor.saving = false;
    editor.hideNonChat = true;
    editor.error = null;
    editor.endpoint = null;
    editor.models = prov
      ? (prov.models || []).map((m) => Object.assign({}, m, { legacy: true }))
      : [];
    const sel = new Set();
    for (const m of editor.models) sel.add(m.id);
    editor.selected = sel;
    editor.selRev = 0;
    for (const x of [...modelExpanded]) modelExpanded.delete(x);
    Dialog.Open("editor");
    changed.Fire();
  }

  function close() {
    Dialog.Close();
    changed.Fire();
  }

  function toggleShowKey() {
    editor.showKey = !editor.showKey;
    changed.Fire();
  }

  function setFlavor(value) {
    editor.flavor = value;
    changed.Fire();
  }

  function setHideNonChat(value) {
    editor.hideNonChat = value;
    changed.Fire();
  }

  function toggleModel(mid) {
    const sel = editor.selected;
    if (sel.has(mid)) sel.delete(mid);
    else sel.add(mid);
    editor.selRev += 1;
    changed.Fire();
  }

  function selectVisible() {
    const q = search.Text().trim().toLowerCase();
    const sel = editor.selected;
    for (const m of editor.models) {
      if (editor.hideNonChat && !isChatModel(m)) continue;
      if (!q || m.id.toLowerCase().indexOf(q) !== -1 || (m.name || "").toLowerCase().indexOf(q) !== -1) {
        sel.add(m.id);
      }
    }
    editor.selRev += 1;
    changed.Fire();
  }

  function clearSelection() {
    editor.selected = new Set();
    editor.selRev += 1;
    changed.Fire();
  }

  function toggleModelLimits(mid) {
    if (modelExpanded.has(mid)) {
      modelExpanded.delete(mid);
      limCtx.SetText("");
      limOut.SetText("");
    } else {
      for (const x of [...modelExpanded]) modelExpanded.delete(x);
      modelExpanded.add(mid);
      const m = findModel(mid);
      limCtx.SetText(m && m.context ? String(m.context) : "");
      limOut.SetText(m && m.output ? String(m.output) : "");
    }
    changed.Fire();
  }

  function writeLimit() {
    if (modelExpanded.size === 0) return;
    let mid = null;
    modelExpanded.forEach((x) => {
      mid = x;
    });
    const m = findModel(mid);
    if (!m) return;
    const c = limitDigits(limCtx.Text());
    const o = limitDigits(limOut.Text());
    if (m.context !== c) m.context = c;
    if (m.output !== o) m.output = o;
    changed.Fire();
  }

  function addManual() {
    const value = manual.Text().trim();
    if (!value) return;
    let exists = false;
    for (const m of editor.models) if (m.id === value) exists = true;
    if (!exists) editor.models.push({ id: value, name: value, legacy: true });
    editor.selected.add(value);
    manual.SetText("");
    editor.selRev += 1;
    changed.Fire();
  }

  async function fetchModels() {
    editor.touched = true;
    if (!urlValid(base.Text())) {
      editor.error = t("invalidURL");
      changed.Fire();
      return;
    }
    editor.fetching = true;
    editor.error = null;
    changed.Fire();
    try {
      const input = {
        baseURL: base.Text().trim(),
        apiKey: key.Text().trim() || undefined,
        flavor: editor.flavor,
      };
      if (editor.baseId) input.providerID = editor.baseId;
      const out = await call("discover", input);
      if (!out.ok) {
        editor.error = out.error || t("discoverFailed");
      } else {
        const fetched = Array.isArray(out.models) ? out.models : [];
        const fetchedIDs = new Set();
        for (const m of fetched) fetchedIDs.add(m.id);
        const keep = [];
        for (const m of editor.models) {
          if (!fetchedIDs.has(m.id) && (m.legacy || editor.selected.has(m.id))) keep.push(m);
        }
        const next = [];
        for (const m of fetched) next.push(Object.assign({}, m, { legacy: false }));
        for (const m of keep) next.push(m);
        editor.models = next;
        editor.endpoint = out.endpoint || null;
        const valid = new Set();
        for (const m of next) valid.add(m.id);
        const sel = new Set();
        for (const mid of editor.selected) if (valid.has(mid)) sel.add(mid);
        editor.selected = sel;
        editor.selRev += 1;
        editor.error = null;
      }
    } catch (err) {
      editor.error = err instanceof Error ? err.message : t("serverError");
    } finally {
      editor.fetching = false;
      changed.Fire();
    }
  }

  async function save() {
    editor.touched = true;
    const namev = name.Text().trim();
    const idv = id.Text().trim();
    const basev = base.Text().trim();
    if (!namev) {
      editor.error = t("invalidName");
      changed.Fire();
      return;
    }
    if (!idValid(idv)) {
      editor.error = t("invalidId");
      changed.Fire();
      return;
    }
    if (!urlValid(basev)) {
      editor.error = t("invalidURL");
      changed.Fire();
      return;
    }
    editor.error = null;
    editor.saving = true;
    changed.Fire();
    const specs = [];
    for (const m of editor.models) {
      if (!editor.selected.has(m.id)) continue;
      const s = { id: m.id, name: m.name || m.id };
      if (m.context !== undefined) s.context = m.context;
      if (m.output !== undefined) s.output = m.output;
      if (m.tools !== undefined) s.tools = m.tools;
      if (m.vision !== undefined) s.vision = m.vision;
      if (m.reasoning !== undefined) s.reasoning = m.reasoning;
      if (m.cost) s.cost = m.cost;
      specs.push(s);
    }
    const input = {
      id: idv,
      name: namev,
      baseURL: basev,
      flavor: editor.flavor,
      models: specs,
    };
    const kv = key.Text().trim();
    if (kv) input.apiKey = kv;
    if (editor.baseId) input.previousID = editor.baseId;
    try {
      const out = await call("save", input);
      if (!out.ok) {
        editor.error = out.error || t("saveFailed");
      } else {
        Toast.Success(t("saved"), t("savedHint"));
        Dialog.Close();
        await refresh();
        return;
      }
    } catch (err) {
      editor.error = err instanceof Error ? err.message : t("serverError");
    } finally {
      editor.saving = false;
      changed.Fire();
    }
  }

  // ---- editor field wiring ---------------------------------------------------------
  for (const ed of [name, id, base, key, search, manual]) {
    ed.Changed.Connect(() => changed.Fire());
  }
  limCtx.Changed.Connect(() => writeLimit());
  limOut.Changed.Connect(() => writeLimit());
  manual.Submitted.Connect(() => addManual());

  // ---- controller methods ----------------------------------------------------------
  ctl.refresh = refresh;
  ctl.copyPath = copyPath;
  ctl.revealPath = revealPath;
  ctl.remove = remove;
  ctl.setEnabled = setEnabled;
  ctl.openEditor = openEditor;
  ctl.close = close;
  ctl.toggleShowKey = toggleShowKey;
  ctl.setFlavor = setFlavor;
  ctl.setHideNonChat = setHideNonChat;
  ctl.toggleModel = toggleModel;
  ctl.selectVisible = selectVisible;
  ctl.clear = clearSelection;
  ctl.toggleModelLimits = toggleModelLimits;
  ctl.addManual = addManual;
  ctl.fetchModels = fetchModels;
  ctl.save = save;

  // ---- contributions ---------------------------------------------------------------
  ctx.AddSettingsPage({
    id: "custom-providers",
    title: t("title"),
    description: t("description"),
    icon: "providers",
    entries: [
      {
        id: "custom-providers",
        title: t("title"),
        description: t("description"),
        keywords: t("command.manage.keywords"),
      },
    ],
    render(v) {
      return v.Memo("cp-page", pageVersion(), () => {
        ctl.editor = null;
        return getPageView().page(v, ctl);
      });
    },
    renderActions(v) {
      return v.Memo("cp-actions", pageVersion(), () => {
        const p = ctl.page;
        return ui.row({ key: "cp-actions-row", gap: 8, align: "center", shrink: false }, [
          ui.iconButton({
            key: "cp-refresh",
            icon: "refresh",
            label: t("refresh"),
            help: t("refresh"),
            disabled: p.loading === true,
            onPress: () => ctl.refresh(),
          }),
          ui.button({
            key: "cp-add",
            text: t("add"),
            variant: "contrast",
            icon: "plus",
            disabled: p.loading === true,
            onPress: () => ctl.openEditor(null),
          }),
        ]);
      });
    },
  });

  ctx.AddDialog({
    id: "editor",
    title: t("editProvider"),
    size: "x-large",
    render(v) {
      return v.Memo("cp-editor", editorVersion(), () => {
        ctl.editor = buildEditor();
        return getEditorView().editor(v, ctl);
      });
    },
    onDismiss() {
      changed.Fire();
    },
  });

  ctx.AddCommand({
    id: "manage",
    title: t("command.manage"),
    description: t("command.manage.description"),
    keywords: t("command.manage.keywords"),
    group: t("command.category"),
    run() {
      Layout.OpenSettings("custom-providers");
    },
  });

  refresh();
});
