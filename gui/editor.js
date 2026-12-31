// The provider editor dialog: identity + connection fields, the package (flavor) choice,
// the error banner, the model list with search + selection, manual model entry, and the footer.

const ui = require("@opencode/ui");
const { T, TF, FULL } = require("./theme.js");
const { isChatModel, formatLimit, idValid, urlValid } = require("./helper.js");

function editor(v, ctl) {
  const I18n = ctl.I18n;
  const t = (key, args) => I18n.T(key, args);
  const e = ctl.editor;
  const E = ctl.E;

  const nameBad = e.touched && e.name.trim() === "";
  const idBad = e.touched && !idValid(e.id);
  const baseBad = e.touched && !urlValid(e.base);

  // Identity + connection -----------------------------------------------------------
  const identity = ui.box(
    { key: "ed-identity", w: "full", gap: 12, cols: 2 },
    [
      ui.col({ w: "full", minW: 0, gap: 6 }, [
        ui.text(t("name"), Object.assign({}, T.LABEL, FULL)),
        ui.field({ key: "ed-name", editor: E.name, placeholder: t("namePlaceholder"), w: "full", invalid: nameBad }),
        nameBad ? ui.text(t("invalidName"), TF.ERROR) : null,
      ]),
      ui.col({ w: "full", minW: 0, gap: 6 }, [
        ui.text(t("id"), Object.assign({}, T.LABEL, FULL)),
        ui.field({ key: "ed-id", editor: E.id, placeholder: t("idPlaceholder"), w: "full", mono: true, dir: "ltr", invalid: idBad }),
        idBad
          ? ui.text(t("invalidId"), TF.ERROR)
          : e.overwrite
            ? ui.text(t("idTaken"), TF.WARN)
            : ui.text(t("idHint"), TF.HINT),
      ]),
    ]
  );

  const connect = ui.box(
    { key: "ed-connect", w: "full", gap: 12, cols: 2 },
    [
      ui.col({ w: "full", minW: 0, gap: 6 }, [
        ui.text(t("baseURL"), Object.assign({}, T.LABEL, FULL)),
        ui.field({ key: "ed-base", editor: E.base, placeholder: t("baseURLPlaceholder"), w: "full", mono: true, dir: "ltr", invalid: baseBad }),
        baseBad ? ui.text(t("invalidURL"), TF.ERROR) : ui.text(t("baseURLHint"), TF.HINT),
      ]),
      ui.col({ w: "full", minW: 0, gap: 6 }, [
        ui.row({ gap: 6, align: "center", w: "full" }, [
          ui.text(t("apiKey"), T.LABEL),
          ui.text("(" + t("optional") + ")", T.HINT),
        ]),
        ui.row({ w: "full", gap: 4, align: "center" }, [
          ui.field({
            key: "ed-key",
            editor: E.key,
            placeholder: t("apiKeyPlaceholder"),
            w: "full",
            grow: 1,
            secure: !e.showKey,
            mono: true,
            dir: "ltr",
          }),
          ui.iconButton({
            key: "ed-key-eye",
            icon: e.showKey ? "eye-slash" : "eye",
            label: t(e.showKey ? "hideKey" : "showKey"),
            help: t(e.showKey ? "hideKey" : "showKey"),
            onPress: () => ctl.toggleShowKey(),
          }),
        ]),
        ui.text(t(e.existing ? "apiKeyKeep" : "apiKeyOptional"), TF.HINT),
      ]),
    ]
  );

  // Package (flavor) ----------------------------------------------------------------
  const flavor = ui.col(
    { key: "ed-flavor", w: "full", gap: 8 },
    [
      ui.row({ gap: 8, align: "center", w: "full" }, [
        ui.text(t("package"), T.SECTION),
        ui.text(t("packageHint"), T.HINT),
      ]),
      ui.segmented({
        key: "ed-flavor-seg",
        w: "full",
        showLabels: true,
        value: e.flavor,
        items: [
          { id: "openai", label: t("packageOpenAI") },
          { id: "responses", label: t("packageResponses") },
          { id: "anthropic", label: t("packageAnthropic") },
        ],
        onChange: (ev) => {
          if (ev && typeof ev.value === "string") ctl.setFlavor(ev.value);
        },
      }),
    ]
  );

  // Error banner --------------------------------------------------------------------
  let error = null;
  if (e.error) {
    error = ui.box(
      { key: "ed-error", w: "full", px: 14, py: 10, gap: 10, radius: 8, fill: "status-danger-bg", align: "start" },
      [
        ui.icon("warning", { color: "status-danger" }),
        ui.text(e.error, { w: "full", minW: 0, grow: 1, size: 13, lineHeight: 18, color: "status-danger-strong", wrap: true }),
      ]
    );
  }

  // Models section ------------------------------------------------------------------
  const modelsHead = ui.row(
    { key: "ed-models-head", w: "full", gap: 10, align: "center", justify: "between", wrap: true },
    [
      ui.col({ w: "full", minW: 0, grow: 1, gap: 2 }, [
        ui.text(t("models"), T.SECTION),
        ui.row({ gap: 6, wrap: true, align: "center" }, [
          ui.text(t("modelsHelp"), T.HINT),
          e.endpoint ? ui.text(e.endpoint, Object.assign({}, T.MONOSM, { help: e.endpoint })) : null,
        ]),
      ]),
      ui.button({
        key: "ed-fetch",
        text: e.fetching ? t("fetching") : t("fetch"),
        size: "small",
        variant: "outline",
        icon: "refresh",
        loading: e.fetching,
        disabled: e.fetching,
        onPress: () => ctl.fetchModels(),
      }),
    ]
  );

  const toolbar = ui.row(
    { key: "ed-toolbar", w: "full", gap: 8, wrap: true, align: "center" },
    [
      ui.field({
        key: "ed-search",
        editor: E.search,
        placeholder: t("searchModels"),
        icon: "magnifying-glass",
        w: "full",
        grow: 1,
        minW: 160,
      }),
      ui.button({ key: "ed-selectall", text: t("selectAll"), size: "small", variant: "ghost", onPress: () => ctl.selectVisible() }),
      ui.button({ key: "ed-clear", text: t("clear"), size: "small", variant: "ghost", onPress: () => ctl.clear() }),
      ui.row({ key: "ed-hide-wrap", gap: 6, align: "center" }, [
        ui.switch({
          key: "ed-hide",
          label: t("hideNonChat"),
          checked: e.hideNonChat,
          onChange: (ev) => ctl.setHideNonChat(ev && ev.checked === true),
        }),
        ui.text(t("hideNonChat"), { size: 12, color: "text-weak", truncate: true }),
      ]),
    ]
  );

  let modelsBody;
  if (e.models.length === 0) {
    modelsBody = ui.box(
      { key: "ed-nomodels", w: "full", px: 12, py: 12, gap: 8, radius: 8, fill: "surface-1", align: "center" },
      [ui.text(t("noModels"), TF.SUB), ui.text(t("emptyModelsHint"), TF.HINT)]
    );
  } else {
    const filtered = filterModels(e);
    if (filtered.length === 0) {
      modelsBody = ui.box(
        { key: "ed-nomatch", w: "full", px: 12, py: 12, radius: 8, fill: "surface-1" },
        [ui.text(t("noMatches"), TF.SUB)]
      );
    } else {
      const rows = [];
      for (let i = 0; i < filtered.length; i++) {
        const m = filtered[i];
        rows.push(v.Memo("model:" + m.id, modelVersion(ctl, m), () => modelRow(v, ctl, m)));
      }
      modelsBody = ui.col({ key: "ed-models", w: "full", maxH: 320, scrollY: true }, rows);
    }
  }

  // Manual add ----------------------------------------------------------------------
  const manual = ui.row(
    { key: "ed-manual", w: "full", gap: 8, align: "end" },
    [
      ui.col({ w: "full", minW: 0, grow: 1, gap: 6 }, [
        ui.text(t("manual"), Object.assign({}, T.LABEL, FULL)),
        ui.field({
          key: "ed-manual-field",
          editor: E.manual,
          placeholder: t("manualPlaceholder"),
          w: "full",
          mono: true,
          dir: "ltr",
        }),
      ]),
      ui.button({ key: "ed-manual-add", text: t("addManual"), icon: "plus", onPress: () => ctl.addManual() }),
    ]
  );

  const selectedCount = e.selected ? e.selected.size : 0;
  const footerNote = selectedCount > 0 ? t("selectedCount", { count: selectedCount }) : t("noModelsSelected");

  const footer = ui.row(
    { key: "ed-footer", w: "full", pad: 16, gap: 8, align: "center" },
    [
      ui.text(footerNote, { grow: 1, minW: 0, size: 11, color: "text-faint", truncate: true }),
      ui.button({ key: "ed-cancel", text: t("cancel"), variant: "neutral", onPress: () => ctl.close() }),
      ui.button({
        key: "ed-save",
        text: e.saving ? t("saving") : t("save"),
        variant: "contrast",
        loading: e.saving,
        disabled: e.saving,
        onPress: () => ctl.save(),
      }),
    ]
  );

  return ui.col({ key: "ed-root", w: "full", minW: 0 }, [
    ui.row({ w: "full", pad: 16, align: "center" }, [
      ui.text(e.existing ? t("editProvider") : t("newProvider"), {
        size: 13,
        weight: "medium",
        lineHeight: 16,
        tracking: -0.04,
        color: "text-chrome",
      }),
    ]),
    ui.box({ w: "full", h: 1, opacity: 0.5, fill: "border-strong" }),
    ui.col({ w: "full", px: 16, pt: 16, pb: 8, gap: 18, scrollY: true, minH: 0 }, [
      identity,
      connect,
      flavor,
      error,
      modelsHead,
      toolbar,
      modelsBody,
      manual,
    ]),
    ui.box({ w: "full", h: 1, opacity: 0.5, fill: "border-strong" }),
    footer,
  ]);
}

function filterModels(e) {
  const q = e.search.trim().toLowerCase();
  const list = [];
  for (let i = 0; i < e.models.length; i++) {
    const m = e.models[i];
    if (e.hideNonChat && !isChatModel(m)) continue;
    if (!q || m.id.toLowerCase().indexOf(q) !== -1 || (m.name || "").toLowerCase().indexOf(q) !== -1) {
      list.push(m);
    }
  }
  return list;
}

function modelVersion(ctl, m) {
  const e = ctl.editor;
  const sel = e.selected ? e.selected.has(m.id) : false;
  const exp = ctl.modelExpanded ? ctl.modelExpanded.has(m.id) : false;
  return [m.id, sel ? 1 : 0, exp ? 1 : 0, m.context, m.output, m.tools, m.vision, m.reasoning, m.legacy, ctl.I18n.Locale().id].join(
    "\u001f"
  );
}

function modelRow(v, ctl, m) {
  const I18n = ctl.I18n;
  const t = (key) => I18n.T(key);
  const e = ctl.editor;
  const E = ctl.E;
  const sel = e.selected ? e.selected.has(m.id) : false;
  const exp = ctl.modelExpanded ? ctl.modelExpanded.has(m.id) : false;

  const meta = [];
  const ctx = formatLimit(m.context);
  if (ctx) meta.push(ui.text(ctx + " " + t("contextHint"), { size: 10, color: "text-faint" }));
  if (m.tools) meta.push(ui.badge({ text: t("tools"), variant: "neutral" }));
  if (m.vision) meta.push(ui.badge({ text: t("vision"), variant: "neutral" }));
  if (m.reasoning) meta.push(ui.badge({ text: t("reasoning"), variant: "neutral" }));
  if (m.legacy) meta.push(ui.badge({ text: t("legacy"), variant: "subtle" }));

  const main = ui.box(
    { key: "ed-model-" + m.id, w: "full", px: 12, py: 10, gap: 10, align: "center" },
    [
      ui.switch({
        key: "ed-model-sel-" + m.id,
        label: m.name || m.id,
        checked: sel,
        onChange: (ev) => ctl.toggleModel(m.id),
      }),
      ui.col({ w: "full", minW: 0, grow: 1, gap: 2 }, [
        ui.row({ key: "ed-model-name-" + m.id, gap: 6, align: "center" }, [
          ui.text(m.name || m.id, {
            size: 12,
            weight: "medium",
            lineHeight: 16,
            color: "text-strong",
            truncate: true,
            grow: 1,
            minW: 0,
          }),
          ui.iconButton({
            key: "ed-model-exp-" + m.id,
            icon: exp ? "chevron-down" : "chevron-right",
            label: t("advanced"),
            help: t("advanced"),
            size: "small",
            expanded: exp,
            onPress: () => ctl.toggleModelLimits(m.id),
          }),
        ]),
        ui.text(m.id, TF.MONOSM),
        meta.length ? ui.row({ key: "ed-model-meta-" + m.id, gap: 5, wrap: true, align: "center" }, meta) : null,
      ]),
    ]
  );

  if (!exp) return main;

  const limits = ui.box(
    { key: "ed-model-limits-" + m.id, w: "full", px: 12, py: 10, gap: 10, cols: 2, fill: "surface-2", radius: 8, mb: 6 },
    [
      ui.col({ w: "full", minW: 0, gap: 6 }, [
        ui.text(t("context"), Object.assign({}, T.LABEL, FULL)),
        ui.field({ key: "ed-limctx-" + m.id, editor: E.limCtx, placeholder: t("contextHint"), w: "full", mono: true, dir: "ltr" }),
      ]),
      ui.col({ w: "full", minW: 0, gap: 6 }, [
        ui.text(t("output"), Object.assign({}, T.LABEL, FULL)),
        ui.field({ key: "ed-limout-" + m.id, editor: E.limOut, placeholder: t("outputHint"), w: "full", mono: true, dir: "ltr" }),
      ]),
    ]
  );

  return ui.col({ key: "ed-model-wrap-" + m.id, w: "full", gap: 0 }, [main, limits]);
}

module.exports = { editor };
