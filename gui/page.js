// Settings > Custom providers page: native settings sections for the providers and the
// config file, plus the "By Sina Asemani" credit. The host draws the page title,
// description and header actions (Add / Refresh) from the AddSettingsPage spec, and
// scrolls/pads the page itself; this view only returns the section stack.

const ui = require("@opencode/ui");
const { T } = require("./theme.js");

// `text-13-regular` as the page's alerts draw it (same as the host's other settings pages).
const ALERT = Object.freeze({
  size: 13,
  weight: "regular",
  lineHeight: 20,
  color: "status-danger",
  role: "alert",
  wrap: true,
});

function flavorLabel(t, flavor) {
  if (flavor === "anthropic") return t("packageAnthropic");
  if (flavor === "responses") return t("packageResponses");
  return t("packageOpenAI");
}

function page(v, ctl) {
  const I18n = ctl.I18n;
  const t = (key, args) => I18n.T(key, args);
  const p = ctl.page;
  const info = p.info;

  const sections = [];

  if (p.loading && p.providers.length === 0) {
    sections.push(
      ui.row({ key: "cp-loading", w: "full", gap: 8, align: "center", pad: 8 }, [
        ui.loader({ key: "cp-loader", size: 16 }),
        ui.text(t("loading"), T.SUB),
      ])
    );
  } else {
    const rows = [];
    if (p.providers.length === 0) {
      rows.push(
        ui.settingsRow(
          { id: "cp-empty", title: t("noProviders"), description: t("noProvidersHint") },
          ui.button({
            key: "cp-empty-add",
            text: t("add"),
            variant: "neutral",
            icon: "plus",
            onPress: () => ctl.openEditor(null),
          })
        )
      );
    } else {
      for (let i = 0; i < p.providers.length; i++) {
        const prov = p.providers[i];
        rows.push(v.Memo("prov:" + prov.id, provVersion(ctl, prov), () => providerRow(v, ctl, prov)));
      }
    }
    sections.push(ui.settingsList({ key: "cp-providers", title: t("providersSection") }, rows));
  }

  if (info) sections.push(configSection(ctl, info));

  if (p.error) {
    sections.push(
      ui.row({ key: "cp-error", w: "full", gap: 8, align: "center", wrap: true }, [
        ui.text(p.error, ALERT),
        ui.button({ key: "cp-retry", text: t("retry"), variant: "ghost", size: "small", onPress: () => ctl.refresh() }),
      ])
    );
  }

  sections.push(ui.text("By Sina Asemani", Object.assign({ key: "cp-credit", mt: 8 }, T.CREDIT)));
  return ui.col({ key: "cp-page", w: "full", gap: 16 }, sections);
}

function provVersion(ctl, prov) {
  const models = prov.models || [];
  return [
    prov.id,
    prov.name,
    prov.baseURL,
    prov.flavor,
    prov.hasKey ? 1 : 0,
    prov.enabled === false ? 0 : 1,
    models.length,
    ctl.I18n.Locale().id,
  ].join("\u001f");
}

function configSection(ctl, info) {
  const I18n = ctl.I18n;
  const t = (key, args) => I18n.T(key, args);
  const description = info.exists ? info.path : info.path + " — " + t("configMissing");

  const control = ui.row({ key: "cp-config-actions", shrink: false, gap: 4, align: "center" }, [
    ui.badge({ key: "cp-format", text: String(info.format).toUpperCase(), mono: true, variant: "subtle" }),
    ui.iconButton({
      key: "cp-copy",
      icon: "copy",
      label: t("copyPath"),
      help: t("copyPath"),
      onPress: () => ctl.copyPath(info.path),
    }),
    ui.iconButton({
      key: "cp-reveal",
      icon: "folder",
      label: t("reveal"),
      help: t("reveal"),
      onPress: () => ctl.revealPath(info.path),
    }),
  ]);

  return ui.settingsList({ key: "cp-config-list", title: t("configSection") }, [
    ui.settingsRow({ id: "cp-config", title: t("configPath"), description }, control),
  ]);
}

function providerRow(v, ctl, prov) {
  const I18n = ctl.I18n;
  const t = (key, args) => I18n.T(key, args);
  const label = prov.name || prov.id;
  const enabled = prov.enabled !== false;
  const count = (prov.models || []).length;
  const bits = [prov.baseURL || "—", t("modelCount", { count }), flavorLabel(t, prov.flavor)];
  if (!prov.hasKey) bits.push(t("keyMissing"));

  const control = ui.row({ key: "cp-prov-actions-" + prov.id, shrink: false, gap: 4, align: "center" }, [
    ui.iconButton({
      key: "cp-prov-edit-" + prov.id,
      icon: "edit",
      label: t("edit"),
      help: t("edit"),
      onPress: () => ctl.openEditor(prov),
    }),
    ui.iconButton({
      key: "cp-prov-del-" + prov.id,
      icon: "trash",
      label: t("delete"),
      help: t("delete"),
      color: "status-danger",
      onPress: () => ctl.remove(prov.id),
    }),
    ui.switch({
      key: "cp-prov-switch-" + prov.id,
      label: t("enableProvider", { name: label }),
      checked: enabled,
      onChange: (ev) => ctl.setEnabled(prov.id, ev.checked === true),
    }),
  ]);

  const props = {
    key: "cp-prov-" + prov.id,
    id: "cp-provider-" + prov.id,
    title: label,
    description: bits.join(" · "),
  };
  if (!enabled) props.opacity = 0.55;

  return ui.settingsRow(props, control);
}

module.exports = { page };
