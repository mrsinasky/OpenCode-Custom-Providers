// Shared helpers for the Custom providers GUI: the server RPC client and pure model
// utilities. Psychoscript has no DOM or node built-ins, so these stay plain.

const RPC_ID = "custom-providers";

// Calls a `custom-providers.*` server RPC and unwraps the `{ output }` envelope.
// Rejects with an Error whose message is the provider/server error text.
function makeRpc(server) {
  return async function call(method, input) {
    const res = await server.RpcAsync(RPC_ID, method, input);
    if (!res || !res.ok) {
      throw new Error(res && res.error ? res.error : "Request failed");
    }
    const json = res.json;
    if (!json || typeof json !== "object") {
      throw new Error("Empty response");
    }
    if (json.output === undefined) {
      const message = typeof json.message === "string" ? json.message : "RPC failed";
      throw new Error(message);
    }
    return json.output;
  };
}

const ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

function idValid(id) {
  return ID_PATTERN.test(id.trim());
}

function urlValid(url) {
  const value = url.trim();
  if (!value) return false;
  return /^https?:\/\/[^\s/]/i.test(value) && !/\s/.test(value);
}

const NON_CHAT = /(^|[-_./:])(embed|embedding|embeddings|whisper|tts|audio|image|dall-e|dalle|moderation|rerank|transcribe|transcription|speech|voice|sora|ocr)([-_./:]|$)/i;
const NON_CHAT_MODE = /embed|image|audio|video|moderation|rerank|tts|speech|transcri/i;

function isChatModel(model) {
  const mode = (model.mode || "").trim().toLowerCase();
  if (mode && NON_CHAT_MODE.test(mode)) return false;
  if (mode === "completion" || mode === "chat" || mode === "responses") return true;
  return !NON_CHAT.test(model.id) && !NON_CHAT.test(model.name);
}

function formatLimit(value) {
  if (value === undefined || value === null || !isFinite(value) || value <= 0) return "";
  if (value >= 1000000) {
    const millions = value / 1000000;
    return (Number.isInteger(millions) ? millions : millions.toFixed(1)) + "M";
  }
  if (value >= 1000) {
    const thousands = value / 1000;
    return (Number.isInteger(thousands) ? thousands : thousands.toFixed(1)) + "K";
  }
  return String(value);
}

function limitDigits(value) {
  const digits = String(value === undefined ? "" : value).replace(/\D/g, "");
  return digits ? Number(digits) : undefined;
}

module.exports = { makeRpc, idValid, urlValid, isChatModel, formatLimit, limitDigits, RPC_ID };
