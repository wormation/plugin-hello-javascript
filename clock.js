import { nowMs } from "@wormation/plugin-sdk/v3";

export const node = {
  descriptors: () => [{
    kind: "example.clock", displayName: "Clock", category: "Examples",
    description: "Read execution time", icon: "clock", inputs: ["main"],
    outputs: ["main"], dynamicOutputs: false, configSchema: '{"fields":[]}',
    automaticRetry: false, requires: ["clock"],
  }],
  outputPorts: () => ["main"],
  execute(_kind, context) {
    const ms = Number(nowMs());
    const val = context.inputs.flatMap(({ port, items }) =>
      JSON.parse(items).map((_, index) => ({
        tag: "item",
        val: { port: "main", item: JSON.stringify({ ms }), origin: { port, index } },
      })));
    return { tag: "output", val };
  },
};
