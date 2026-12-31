// Shared, frozen text style objects. Frozen props are decoded once by the host,
// so keep styles many nodes share in frozen objects made once (see ui.* docs).
// The TF.* variants are full-width and flexible-width versions of the same styles.
const F = Object.freeze;

const T = {
  H2: F({ size: 20, weight: "bold", lineHeight: 28, color: "text-strong", wrap: true }),
  SUB: F({ size: 13, weight: "regular", lineHeight: 18, color: "text-weak", wrap: true }),
  LABEL: F({ size: 12, weight: "medium", lineHeight: 16, color: "text-weak" }),
  HINT: F({ size: 12, weight: "regular", lineHeight: 16, color: "text-weaker", wrap: true }),
  ERROR: F({ size: 12, weight: "regular", lineHeight: 16, color: "status-danger", wrap: true }),
  WARN: F({ size: 12, weight: "regular", lineHeight: 16, color: "status-warning", wrap: true }),
  MONO: F({ size: 13, mono: true, color: "text-base", truncate: true, dir: "ltr" }),
  MONOSM: F({ size: 12, mono: true, color: "text-weak", truncate: true, dir: "ltr" }),
  ROWN: F({ size: 14, weight: "semibold", lineHeight: 20, color: "text-strong", truncate: true }),
  SECTION: F({ size: 14, weight: "semibold", lineHeight: 20, color: "text-strong" }),
  BODY: F({ size: 13, weight: "regular", lineHeight: 18, color: "text-base", wrap: true }),
  STRONG: F({ size: 14, weight: "semibold", lineHeight: 20, color: "text-strong", wrap: true }),
  CREDIT: F({ size: 11, weight: "regular", color: "text-faint", textAlign: "center" }),
};

const TF = {
  H2: F({ size: 20, weight: "bold", lineHeight: 28, color: "text-strong", wrap: true, w: "full" }),
  SUB: F({ size: 13, weight: "regular", lineHeight: 18, color: "text-weak", wrap: true, w: "full" }),
  HINT: F({ size: 12, weight: "regular", lineHeight: 16, color: "text-weaker", wrap: true, w: "full" }),
  ERROR: F({ size: 12, weight: "regular", lineHeight: 16, color: "status-danger", wrap: true, w: "full" }),
  WARN: F({ size: 12, weight: "regular", lineHeight: 16, color: "status-warning", wrap: true, w: "full" }),
  MONO: F({ size: 13, mono: true, color: "text-base", truncate: true, dir: "ltr", w: "full" }),
  MONOSM: F({ size: 12, mono: true, color: "text-weak", truncate: true, dir: "ltr", w: "full" }),
  ROWN: F({ size: 14, weight: "semibold", lineHeight: 20, color: "text-strong", truncate: true, minW: 0, grow: 1 }),
};

const FULL = F({ w: "full" });

module.exports = { T, TF, FULL };
