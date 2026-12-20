// A read-only integration derived from Hello, for the default `plugin` world.
import { httpFetch } from "@wormation/plugin-sdk";
import { schema, toggle } from "@wormation/plugin-sdk/forms";

export const configSchema = JSON.stringify(schema({ fields: [
  toggle("useRawData", "Raw data (full response)", {
    default: false, widget: "checkbox", runtimeExpression: false,
  }),
] }));

const MAX_REQUESTS = 10;
const MAX_ITEMS = 100_000;
const MAX_BYTES = 16 * 1024 * 1024;

function fetchRecords(id) {
  let response;
  try {
    response = httpFetch({
      method: "GET",
      url: `https://api.example.com/records?id=${id}`,
      headers: [["accept", "application/json"]],
    });
  } catch {
    throw { tag: "execution", val: "Record request failed" };
  }
  if (response.status < 200 || response.status >= 300) {
    throw { tag: "execution", val: `Records returned HTTP ${response.status}` };
  }

  // The host limits each reply to 2 MiB and redacts credentials before delivery.
  const { status, headers, body } = response;
  try {
    const text = new TextDecoder("utf-8", { fatal: true }).decode(body);
    return { status, headers, body: text === "" ? null : JSON.parse(text) };
  } catch {
    throw { tag: "execution", val: "Records returned invalid JSON" };
  }
}

function fullResponse({ status, headers, body }) {
  const fields = Object.create(null);
  for (const [key, value] of headers) {
    fields[key] = key in fields ? `${fields[key]}, ${value}` : value;
  }
  return { status, headers: fields, body };
}

export function execute(_kind, context) {
  let config;
  try {
    config = JSON.parse(context.config);
  } catch {
    throw { tag: "config", val: "Invalid configuration JSON" };
  }
  if (!config || typeof config !== "object" || Array.isArray(config)) {
    throw { tag: "config", val: "Expected a configuration object" };
  }
  const { useRawData = false } = config;
  if (typeof useRawData !== "boolean") {
    throw { tag: "config", val: "useRawData must be a boolean" };
  }
  const inputs = JSON.parse(context.inputs.find(({ port }) => port === "main")?.items ?? "[]");
  if (!Array.isArray(inputs)) {
    throw { tag: "execution", val: "Expected an array of items" };
  }
  if (inputs.length > MAX_REQUESTS) {
    throw { tag: "config", val: `At most ${MAX_REQUESTS} requests per run` };
  }
  if (inputs.some(item => !Number.isSafeInteger(item?.id))) {
    throw { tag: "execution", val: "Expected items with integer IDs" };
  }

  const rows = [];
  const encoder = new TextEncoder();
  let bytes = 2; // The brackets of the one JSON array on main.
  for (const { id } of inputs) {
    const response = fetchRecords(id);
    const { body } = response;
    const values = useRawData ? [fullResponse(response)] : Array.isArray(body) ? body : [body ?? {}];
    if (rows.length + values.length > MAX_ITEMS) {
      throw { tag: "execution", val: "Output exceeds 100,000 items" };
    }
    for (const value of values) {
      const object = value !== null && typeof value === "object" && !Array.isArray(value);
      const row = JSON.stringify(object ? value : { value });
      bytes += encoder.encode(row).length + (rows.length ? 1 : 0);
      if (bytes > MAX_BYTES) {
        throw { tag: "execution", val: "Output exceeds 16 MiB" };
      }
      rows.push(row);
    }
  }
  return { tag: "output", val: [{ port: "main", items: `[${rows.join(",")}]` }] };
}
