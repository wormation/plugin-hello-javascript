import { httpFetch, log } from "rustmation:node/host@0.2.0";

const POSTMAN_ECHO_URL = "https://postman-echo.com/post";
const MAX_ECHO_ITEMS = 10;

function descriptors() {
  return [{
    kind: "example.hello-javascript",
    displayName: "Hello World (JavaScript)",
    category: "Examples",
    description: "Formats a greeting using host-rendered fields, dynamic ports, and an optional Postman Echo call.",
    icon: "message-square",
    inputs: ["main"],
    outputs: ["main"],
    dynamicOutputs: true,
    configSchema: JSON.stringify({
      fields: [
        {
          name: "mode",
          label: "Greeting mode",
          type: "select",
          default: "standard",
          options: [
            { value: "standard", label: "Standard" },
            { value: "custom", label: "Custom" },
          ],
        },
        {
          name: "greeting",
          label: "Custom greeting",
          type: "string",
          default: "Hello",
          placeholder: "Welcome",
          showIf: { mode: ["custom"] },
        },
        {
          name: "note",
          label: "Note",
          type: "text",
          default: "",
          placeholder: "Optional note added to each item",
        },
        {
          name: "repeat",
          label: "Repeat count",
          type: "number",
          default: 1,
        },
        {
          name: "uppercase",
          label: "Uppercase",
          type: "boolean",
          default: false,
        },
        {
          name: "extraFields",
          label: "Extra fields",
          type: "keyValue",
          default: [],
        },
        {
          name: "splitUnnamed",
          label: "Route unnamed items separately",
          type: "boolean",
          default: false,
        },
        {
          name: "callPostmanEcho",
          label: "Send to Postman Echo",
          type: "boolean",
          default: false,
        },
      ],
    }),
  }];
}

function outputPorts(_kind, rawConfig) {
  try {
    const config = JSON.parse(rawConfig);
    if (config && typeof config === "object" && !Array.isArray(config) && config.splitUnnamed === true) {
      return ["main", "unnamed"];
    }
  } catch {
    // Fall back to default port when config is not valid JSON.
  }
  return ["main"];
}

function parseBool(value, name) {
  if (value === undefined || value === null) return false;
  if (typeof value === "boolean") return value;
  throw { tag: "config", val: `${name} must be a boolean` };
}

function parseRepeat(value) {
  if (value === undefined || value === null) return 1;
  if (typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 5) {
    return value;
  }
  throw { tag: "config", val: "repeat must be an integer between 1 and 5" };
}

function parseExtraFields(value) {
  if (value === undefined || value === null) return {};
  if (!Array.isArray(value)) {
    throw { tag: "config", val: "extraFields must be an array of {name, value} string pairs" };
  }
  const extras = {};
  for (const entry of value) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry) ||
        typeof entry.name !== "string" || typeof entry.value !== "string") {
      throw { tag: "config", val: "extraFields must be an array of {name, value} string pairs" };
    }
    const key = entry.name.trim();
    if (key.length > 0) extras[key] = entry.value;
  }
  return extras;
}

function callEcho(message, name, note, extras) {
  const payload = { message, name };
  if (note !== null) payload.note = note;
  if (Object.keys(extras).length > 0) payload.extras = extras;

  let response;
  try {
    response = httpFetch({
      method: "POST",
      url: POSTMAN_ECHO_URL,
      headers: [
        ["content-type", "application/json"],
        ["accept", "application/json"],
      ],
      body: new TextEncoder().encode(JSON.stringify(payload)),
    });
  } catch (error) {
    const detail = typeof error?.payload === "string"
      ? error.payload
      : (typeof error?.message === "string" ? error.message : String(error));
    throw { tag: "execution", val: detail };
  }

  if (response.status < 200 || response.status >= 300) {
    throw { tag: "execution", val: `Postman Echo returned HTTP ${response.status}` };
  }

  let parsed;
  try {
    parsed = JSON.parse(new TextDecoder().decode(response.body));
  } catch {
    throw { tag: "execution", val: "Postman Echo returned invalid JSON" };
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw { tag: "execution", val: "Postman Echo returned invalid JSON" };
  }

  const url = typeof parsed.url === "string" ? parsed.url : POSTMAN_ECHO_URL;
  const data = parsed.json !== undefined && parsed.json !== null
    ? parsed.json
    : (parsed.data !== undefined ? parsed.data : null);
  const headers = parsed.headers && typeof parsed.headers === "object" && !Array.isArray(parsed.headers)
    ? parsed.headers
    : {};

  return { status: response.status, url, data, headers };
}

function execute(_kind, context) {
  let config;
  try {
    config = JSON.parse(context.config);
  } catch (error) {
    throw { tag: "config", val: String(error) };
  }
  if (!config || typeof config !== "object" || Array.isArray(config)) {
    throw { tag: "config", val: "config must be a JSON object" };
  }

  const mode = config.mode === undefined || config.mode === null ? "standard" : config.mode;
  if (mode !== "standard" && mode !== "custom") {
    throw { tag: "config", val: "mode must be 'standard' or 'custom'" };
  }

  let prefix = "Hello";
  if (mode === "custom") {
    if (typeof config.greeting !== "string" || config.greeting.trim().length === 0) {
      throw { tag: "config", val: "greeting must be a non-empty string" };
    }
    prefix = config.greeting.trim();
  }

  let note = null;
  if (config.note !== undefined && config.note !== null) {
    if (typeof config.note !== "string") {
      throw { tag: "config", val: "note must be a string" };
    }
    const trimmed = config.note.trim();
    if (trimmed.length > 0) note = trimmed;
  }

  const repeat = parseRepeat(config.repeat);
  const uppercase = parseBool(config.uppercase, "uppercase");
  const extras = parseExtraFields(config.extraFields);
  const splitUnnamed = parseBool(config.splitUnnamed, "splitUnnamed");
  const callPostmanEcho = parseBool(config.callPostmanEcho, "callPostmanEcho");
  const credentialConfigured = typeof config.credential === "string" && config.credential.trim().length > 0;

  const mainInput = context.inputs.find(({ port }) => port === "main");
  let items;
  try {
    items = JSON.parse(mainInput?.items ?? "[]");
  } catch (error) {
    throw { tag: "execution", val: String(error) };
  }
  if (!Array.isArray(items)) {
    throw { tag: "execution", val: "expected an array of items" };
  }
  if (callPostmanEcho && items.length > MAX_ECHO_ITEMS) {
    throw { tag: "config", val: `callPostmanEcho supports at most ${MAX_ECHO_ITEMS} items per run` };
  }

  log("info", `Processing ${items.length} item(s) in ${mode} mode (postman_echo=${callPostmanEcho})`);

  const mainItems = [];
  const unnamedItems = [];
  const hasExtras = Object.keys(extras).length > 0;

  for (const item of items) {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      throw { tag: "execution", val: "expected an object item" };
    }
    const hasName = typeof item.name === "string" && item.name.trim().length > 0;
    const name = hasName ? item.name.trim() : "world";
    const single = `${prefix} ${name}`;
    let message = Array.from({ length: repeat }, () => single).join(", ");
    if (uppercase) message = message.toUpperCase();

    const out = { ...item, message, credentialConfigured };
    if (note !== null) out.note = note;
    if (hasExtras) out.extras = { ...extras };
    if (callPostmanEcho) out.echo = callEcho(message, name, note, extras);

    if (splitUnnamed && !hasName) unnamedItems.push(out);
    else mainItems.push(out);
  }

  const outputs = [{ port: "main", items: JSON.stringify(mainItems) }];
  if (splitUnnamed) outputs.push({ port: "unnamed", items: JSON.stringify(unnamedItems) });
  return { tag: "output", val: outputs };
}

export const node = { descriptors, outputPorts, execute };
