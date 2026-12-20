import assert from "node:assert/strict";
import { mock, test } from "node:test";
import fixtures from "./http-items.json" with { type: "json" };

// Replace the host imports only. Both modules still use the installed SDK forms.
const httpFetch = mock.fn();
mock.module("@wormation/plugin-sdk", { exports: { httpFetch, log() {} } });
const { configSchema, execute } = await import("./http-items.js");
const { node: hello } = await import("../guest.js");

const headers = [["x-token", "[redacted]"]];
const reply = (body, status = 200) => ({ status, headers, body: new TextEncoder().encode(body) });
const json = body => reply(JSON.stringify(body));

function stub(...responses) {
  httpFetch.mock.resetCalls();
  httpFetch.mock.mockImplementation(() => {
    const response = responses.shift();
    if (!response) throw new Error("Request denied");
    return response;
  });
}

function run(config = {}, items = [{ id: 1 }], guest = execute) {
  const result = guest("example.hello-javascript", {
    config: JSON.stringify(config),
    inputs: [{ port: "main", items: JSON.stringify(items) }],
  });
  assert.equal(result.tag, "output");
  return Object.fromEntries(result.val.map(({ port, items }) => [port, JSON.parse(items)]));
}

test("only the integration offers a static, opt-in full response", () => {
  assert.deepEqual(JSON.parse(configSchema).fields, [{
    name: "useRawData", label: "Raw data (full response)", type: "boolean",
    default: false, widget: "checkbox", runtimeExpression: false,
  }]);
  assert.ok(!JSON.parse(hello.descriptors()[0].configSchema).fields.some(f => f.name === "useRawData"));
  stub();
  for (const useRawData of [null, 0, "false", [], {}]) {
    assert.throws(() => run({ useRawData }), { tag: "config", val: /useRawData/ });
  }
  assert.throws(() => run({}, Array(11).fill({ id: 1 })), { tag: "config", val: /10 requests/ });
  assert.throws(() => run({}, [{ id: 1 }, {}]), { tag: "execution", val: /integer IDs/ });
  assert.deepEqual(run({}, []), { main: [] });
  assert.equal(httpFetch.mock.callCount(), 0);
});

for (const { body, items } of fixtures) {
  test(`direct and full responses: ${JSON.stringify(body)}`, () => {
    stub(json(body), json(body), json(body));
    assert.deepEqual(run(), { main: items });
    assert.deepEqual(run({ useRawData: false }), { main: items });
    assert.deepEqual(run({ useRawData: true }), {
      main: [{ status: 200, headers: { "x-token": "[redacted]" }, body }],
    });
    assert.deepEqual(httpFetch.mock.calls.map(call => call.arguments[0]), Array(3).fill({
      method: "GET", url: "https://api.example.com/records?id=1", headers: [["accept", "application/json"]],
    }));
  });
}

test("keep order across inputs, including an empty first result and an empty response", () => {
  const inputs = [{ id: 5 }, { id: 4 }, { id: 3 }, { id: 2 }];
  stub(json([]), json([2, 1]), json({ id: 7 }), reply("", 204));
  assert.deepEqual(run({}, inputs), { main: [{ value: 2 }, { value: 1 }, { id: 7 }, {}] });
  assert.deepEqual(httpFetch.mock.calls.map(call => call.arguments[0].url),
    inputs.map(({ id }) => `https://api.example.com/records?id=${id}`));
  stub(json([]), { ...reply("", 204), headers: [...headers, ["x-token", "second"]] });
  assert.deepEqual(run({ useRawData: true }, inputs.slice(0, 2)), { main: [
    { status: 200, headers: { "x-token": "[redacted]" }, body: [] },
    { status: 204, headers: { "x-token": "[redacted], second" }, body: null },
  ] });
  assert.equal(httpFetch.mock.callCount(), 2);
});

test("stop on the first failure without exposing the response or retrying", () => {
  for (const useRawData of [false, true]) {
    for (const [response, val] of [
      [undefined, "Record request failed"],
      [reply("private", 403), "Records returned HTTP 403"],
      [reply("{"), "Records returned invalid JSON"],
    ]) {
      stub(response, json("unused"));
      assert.throws(() => run({ useRawData }, [{ id: 1 }, { id: 2 }]), { tag: "execution", val });
      assert.equal(httpFetch.mock.callCount(), 1);
    }
  }
});

test("check the item ceiling before expanding a second reply", () => {
  const inputs = [{ id: 1 }, { id: 2 }];
  const many = json(Array(99_999).fill(1));
  stub(many, json(2));
  assert.equal(run({}, inputs).main.length, 100_000);
  stub(many, json([2, 3]));
  assert.throws(() => run({}, inputs), { tag: "execution", val: /100,000 items/ });
  assert.equal(httpFetch.mock.callCount(), 2);
});

test("count UTF-8 bytes, wrappers, commas and brackets across replies in both modes", () => {
  const inputs = Array(8).fill({ id: 1 });
  for (const useRawData of [false, true]) {
    const empty = useRawData ? { status: 200, headers: { "x-token": "[redacted]" }, body: "" } : { value: "" };
    const room = 2 * 1024 * 1024 - JSON.stringify(empty).length - 1;
    const text = "é".repeat(Math.floor(room / 2)) + "x".repeat(room % 2);
    const seven = Array(7).fill(json(text));
    stub(...seven, json(text.slice(1) + "x"));
    assert.equal(run({ useRawData }, inputs).main.length, 8);
    stub(...seven, json(text));
    assert.throws(() => run({ useRawData }, inputs), { tag: "execution", val: /16 MiB/ });
    assert.equal(httpFetch.mock.callCount(), 8);
  }
});

test("Hello keeps the greeting, split routing and host-redacted Echo enrichment", () => {
  const input = [{ id: 42 }];
  const greeting = { id: 42, message: "Hello world", credentialConfigured: false };
  stub();
  assert.deepEqual(run({}, input, hello.execute), { main: [greeting] });
  assert.equal(httpFetch.mock.callCount(), 0);

  const data = { name: "world", message: greeting.message };
  const redacted = { authorization: "[redacted]" };
  stub(json({ json: data, headers: redacted }));
  const url = "https://postman-echo.com/post";
  const config = { splitUnnamed: true, callPostmanEcho: true, credential: "dummy-id" };
  assert.deepEqual(run(config, input, hello.execute), {
    main: [], unnamed: [{ ...greeting, credentialConfigured: true, echo: { status: 200, url, data, headers: redacted } }],
  });
  assert.equal(httpFetch.mock.callCount(), 1);
  const [request] = httpFetch.mock.calls[0].arguments;
  assert.equal(request.method, "POST");
  assert.equal(request.url, url);
  assert.deepEqual(JSON.parse(new TextDecoder().decode(request.body)), data);
  stub(reply("{"));
  assert.throws(() => run(config, input, hello.execute), { tag: "execution", val: "Postman Echo returned invalid JSON" });
  assert.equal(httpFetch.mock.callCount(), 1);
});
