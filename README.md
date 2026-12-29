# Hello World: a Wormation plugin in JavaScript

This template builds one WebAssembly node, **Hello World (JavaScript)**.
It reads items on `main`, sets `message` on each object and returns them in
order on `main`. It needs no network access or credentials.

```text
Input                 Default output
{"name":"Ada"}   →    {"name":"Ada","message":"Hello Ada"}
{"id":3}         →    {"id":3,"message":"Hello world"}
```

## Build and run

Use Node.js 26 with npm. From the repository root, run:

```sh
sh build.sh
```

[build.sh](build.sh) installs the locked dependencies, checks the SDK interface
and compiles [guest.js](guest.js) into `plugin.wasm`. The
[Wormation SDK 0.12.0](https://github.com/wormation/plugin-sdk/releases/tag/v0.12.0)
uses protocol `0.2.0` for this node.

To run it locally, put `wormation-server` (0.26+) on `PATH` or set
`WORMATION_SERVER` to the binary's absolute path. You can leave the server
and database stopped.

```sh
cli="${WORMATION_SERVER:-wormation-server}"
"$cli" plugin test plugin.wasm --items items.json
"$cli" plugin test plugin.wasm --items items.json --config config.json
```

The first run matches [expected.json](expected.json). The second uses
`{"greeting":"Hi"}` from [config.json](config.json). Change `Hi` to `Welcome`
and rerun the second command without rebuilding. Restore `Hi` before testing.

## Your first code change

Wormation is the **host**. Your JavaScript runs inside the **guest**, the
compiled WebAssembly component. Start at the `node` export at the bottom of
[guest.js](guest.js). It exposes three entry points:

| Function | What it does |
| --- | --- |
| `descriptors()` | Tells the editor how to display the node, its ports and the **Greeting** text field. |
| `outputPorts(kind, config)` | Lists available outputs for dynamic routing. Hello always has one fixed `main` output. |
| `execute(kind, context)` | Reads the settings and input items, formats each message and returns the output. |

Try adding `!` after the name in `execute`. A missing, blank or non-string
name becomes `world` in the message. The original `name` and other fields
stay intact. An omitted greeting defaults to `Hello`; blank or non-string
greetings produce a configuration error.

After editing JavaScript, update the expected messages in
[expected.json](expected.json) and [check.py](check.py). Rebuild and test
with Python 3.11+:

```sh
sh build.sh
python3 check.py --full
```

With [just](https://just.systems/), `just run` builds and runs the configured
example. `just validate` builds and runs the full checks. Run `just` to list
all recipes.

## Make it your own

1. Select **Use this template** on GitHub. Give your package a new `id` and
   set `version = "1.0.0"` in [manifest.toml](manifest.toml).
2. Replace `example.hello-javascript` with a namespaced kind such as `acme.greet`
   in both `kinds` and `descriptors()`. Change the display name and description.
   The package and node use the built-in `message-square` icon. To change it,
   update `icon` in both files.
3. Adapt the form, item loop and test fixtures. Keep the grants empty for
   offline nodes.

When upgrading the SDK, compare `sdk-wit.sha256` with the `sha256` in the
[SDK release manifest](https://github.com/wormation/plugin-sdk/releases/download/v0.12.0/release.json)
for your version. Run `wasm-tools component wit plugin.wasm` to verify the
export is `wormation:node/node@0.2.0`.

## Package and install

Run `just package` or, after building this template:

```sh
"${WORMATION_SERVER:-wormation-server}" plugin pack \
  --manifest manifest.toml --component plugin.wasm \
  --output hello-javascript-2.0.0.wormation-plugin
```

The CLI requires a fresh output path. `just package` replaces a local build
after packing succeeds. Upload the `.wormation-plugin` under **Admin settings
→ Plugins**, enable it, reload the editor and look under **Data**. Check that
the node shows only **Greeting** and returns the expected messages.

GitHub CI checks pushes to `main` and pull requests. A `v<version>` tag matching
the manifest triggers an unsigned release. See the [plugin guide](https://docs.wormation.com/wormation/latest/plugins.html)
for signing and installation options.

**Upgrading from 1.x:** Keep [1.4.1](https://github.com/wormation/plugin-hello-javascript/tree/v1.4.1)
enabled for pinned flows. Version 2 uses `greeting` directly, including any
previously hidden value. It removes the mode selector, note, repeat, uppercase,
extra fields, `unnamed` output, Postman Echo and `credentialConfigured`.
Check settings, routing and downstream expressions in a draft before switching.

[Plugin tutorial](https://docs.wormation.com/wormation/latest/plugin-tutorial.html) ·
[Rust template](https://github.com/wormation/plugin-hello-rust) ·
[Python template](https://github.com/wormation/plugin-hello-python) ·
[Agent skills](https://github.com/wormation/agent-skills)
