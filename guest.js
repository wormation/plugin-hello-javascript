import { schema, text } from "@wormation/plugin-sdk/forms";

// Share the default between the editor and runs that omit the setting.
const DEFAULT_GREETING = "Hello";

// The SDK checks the form once. Wormation expects the schema as a JSON string.
const configSchema = JSON.stringify(schema({
  fields: [
    // "greeting" is the saved key; "Greeting" is the label shown in the editor.
    text("greeting", "Greeting", {
      description: "Text to put before each name.",
      default: DEFAULT_GREETING,
      required: true,
    }),
  ],
}));

// Discovery: return one descriptor for each node this plugin provides.
function descriptors() {
  return [{
    kind: "example.hello-javascript", // Must match kinds in manifest.toml.
    displayName: "Hello World (JavaScript)",
    category: "Data", // Palette section for item transforms.
    description: "Writes a greeting to each item's message field.",
    icon: "message-square", // Built-in icon shown in the editor.
    inputs: ["main"],
    outputs: ["main"],
    dynamicOutputs: false,
    configSchema,
  }];
}

// Required by the interface. With fixed ports the host can use outputs above.
function outputPorts(_kind, _config) {
  return ["main"];
}

// Report bad settings as "config" errors and bad input data as "execution" errors.
function parseJson(raw, tag) {
  try {
    return JSON.parse(raw);
  } catch {
    throw { tag, val: "Invalid JSON" };
  }
}

// Execution: Wormation passes the node kind and a context for this run.
function execute(_kind, context) {
  // CLI callers can skip the editor, so apply defaults and validate here too.
  const config = parseJson(context.config, "config");
  if (!config || typeof config !== "object" || Array.isArray(config)) {
    throw { tag: "config", val: "config must be an object" };
  }
  const { greeting = DEFAULT_GREETING } = config;
  if (typeof greeting !== "string" || !greeting.trim()) {
    throw { tag: "config", val: "greeting must be a non-empty string" };
  }
  const prefix = greeting.trim();

  // Each port carries a JSON array of objects. A missing input means no items.
  const main = context.inputs.find(input => input.port === "main");
  const items = parseJson(main?.items ?? "[]", "execution");
  if (!Array.isArray(items)) {
    throw { tag: "execution", val: "expected an array of items" };
  }

  // Customize this loop first. Only message changes; order and other fields survive.
  for (const item of items) {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      throw { tag: "execution", val: "expected an object item" };
    }
    const name = typeof item.name === "string" ? item.name.trim() : "";
    item.message = `${prefix} ${name || "world"}`;
  }

  // An "output" result holds one JSON-encoded array per output port.
  return { tag: "output", val: [{ port: "main", items: JSON.stringify(items) }] };
}

// jco exposes these three functions to Wormation through the WASM node interface.
export const node = { descriptors, outputPorts, execute };
