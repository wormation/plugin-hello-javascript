# Hello World Wormation plugin (JavaScript)

A standalone **JavaScript** example and GitHub Template repository for building
custom [Wormation](https://docs.wormation.com/) WebAssembly workflow nodes.

Other languages:
[Rust](https://github.com/wormation/plugin-hello-rust) ·
[Python](https://github.com/wormation/plugin-hello-python)

[Wormation documentation](https://docs.wormation.com/) ·
[WASM plugin guide](https://docs.wormation.com/wormation/latest/plugins.html) ·
[Build your first plugin](https://docs.wormation.com/wormation/latest/plugin-tutorial.html) ·
[Wormation Agent Skills](https://github.com/wormation/agent-skills)

## What this example demonstrates

- **Host-rendered editor fields:** `select` (`mode`), conditional `string`
  (`greeting` with `showIf`), `text` (`note`), `number` (`repeat`, `1..=5`),
  `boolean` (`uppercase`, `splitUnnamed`, `callPostmanEcho`), and `keyValue`
  (`extraFields`), plus Wormation runtime expressions (`{{ $json.* }}`).
  `guest.js` builds and serializes the form once at module scope using
  `@wormation/plugin-sdk/forms` from SDK 0.3.0.
- **Dynamic output ports:** `outputPorts` returns `["main"]` by default and
  `["main", "unnamed"]` when **Route unnamed items separately** is enabled.
- **Host logging:** `log("info", ...)` from `wormation:node/host@0.2.0` emits
  structured info logs during execution.
- **Package and node icons:** `manifest.toml` declares `assets/hello.svg`
  under `[icons]` and uses it as the package icon (`icon = "plugin:hello"`);
  the node selects the same icon with `plugin:hello` in its descriptor. The
  Plugins page, the palette and the canvas show it (Wormation v0.20.0+).
- **Postman Echo & dummy HTTP credential:** `manifest.toml` requests
  `hosts = ["postman-echo.com"]` and `http_credential = true`. The node works
  offline with zero grants approved; approving those capabilities enables the
  host-injected **HTTP credential** picker and lets the optional **Send to
  Postman Echo** toggle call `POST https://postman-echo.com/post` with
  worker-side credential injection and automatic secret redaction.

## Try the prebuilt release

1. Download `hello-javascript-1.4.0.wormation-plugin` from
   [GitHub Releases](https://github.com/wormation/plugin-hello-javascript/releases).
2. In your Wormation tenant, open **Admin settings → Plugins → Upload package**
   and select the `.wormation-plugin` file (not a raw `.wasm` file).
3. Open **Manage capabilities** on the uploaded version:
   - For offline transforms only, leave host and credential grants unchecked
     and select **Enable**.
   - To try Postman Echo with a dummy credential, approve `postman-echo.com`
     and **HTTP credential**, then select **Enable**.
4. Open or reload the flow editor and add **Hello World (JavaScript)** after
   **Start**.

### Try Postman Echo with a dummy HTTP credential

1. Under **Credentials**, create an **HTTP Bearer** (or **HTTP Header** /
   **HTTP Basic**) credential for origin `https://postman-echo.com` with any
   dummy token such as `demo-secret-token`.
2. In **Admin settings → Plugins → Manage capabilities**, ensure both
   `postman-echo.com` and **HTTP credential** are approved for
   `hello-javascript`.
3. On the **Hello World (JavaScript)** node, select your dummy credential in
   the host-injected **HTTP credential** picker and turn on **Send to Postman
   Echo**.
4. Execute with `[{"name":"Ada"}]`. Inspect the output's `echo` object:
   `echo.status` is `200`, `echo.data` echoes the formatted greeting, and
   `echo.headers` shows that Wormation's worker redacted the dummy token before
   returning the response to the WASM guest.

## Start your own plugin from this template

Click **Use this template** on GitHub to create your own repository, then
update these identifiers together before your first release:

1. Replace `hello-javascript` in `manifest.toml` (`id`).
2. Replace `example.hello-javascript` with your own namespace (for example
   `acme.format`) in both `manifest.toml` (`kinds`) and `guest.js`
   (`descriptors()`). Avoid reserved namespaces (`core`, `trigger`, `ai`,
   `vector`, `tenantpkg`, `integration`).
3. Update `displayName`, `description`, `configSchema`, and `execute` in
   `guest.js`, and update `items.json`, `config.json`, `expected.json`, and
   `check.py`.
4. If your plugin needs no outbound HTTP calls or credentials, set `hosts = []`
   and `http_credential = false` in `manifest.toml` and remove the Postman Echo
   helper.
5. Reset `version = "1.0.0"` in `manifest.toml`. Keep the pinned
   [SDK](https://github.com/wormation/plugin-sdk), `package-lock.json`
   and `sdk-wit.sha256` aligned with the target host.
6. Replace `assets/hello.svg` with your own plain SVG icon, or remove `icon`
   and `[icons]` from `manifest.toml` and use a built-in icon name such as
   `message-square` in the descriptor.

## Try the optional 0.3 clock

With an extended host and SDK 0.2.0, `sh build.sh clock` selects the
`plugin-v3` world and verifies `clock-wit.sha256`. `clock.js` returns host
UTC milliseconds with each input's original index. Keep `clock.toml` in
sync with its descriptor. The default Hello build still uses the 0.2 world.

```sh
sh build.sh clock
"$WORMATION_SERVER" plugin pack --manifest clock.toml --component clock.wasm --output clock.wormation-plugin
"$WORMATION_SERVER" plugin test clock.wormation-plugin --items items.json
```

## Release on GitHub without a local compiler

This repository includes `.github/workflows/ci.yml` (read-only checks on
pushes and pull requests) and `.github/workflows/release.yml` (tag-triggered
releases via [wormation/plugin-release-action](https://github.com/wormation/plugin-release-action)).

```sh
git tag v1.0.0
git push origin v1.0.0
```

The tag must match `v<version>` from `manifest.toml` (canonical SemVer without
build metadata; a suffix such as `-rc.1` marks a GitHub prerelease). Check the
Actions job summary for the release link and SHA-256 hashes. Add the
`wormation-plugin` repository topic under **About** for public discovery.
Private repositories stay private; share their `.wormation-plugin` asset
manually. For signature-required installations, use a separate trusted signing
pipeline instead of unsigned GitHub releases.

## Build, test and pack locally

With [just](https://just.systems/), run `just package` to build and write
`<id>-<version>.wormation-plugin` in the repository root using `manifest.toml`.
Run `just build` for WASM only, `just test` for standard checks, or
`just validate` for the full suite. Run `just` to list recipes.
The recipes look for `WORMATION_SERVER`, then `wormation-server` on `PATH`,
then `../wormation/target/debug/wormation-server`.

Prerequisites: Node.js 26 with `npm`/`npx` (`build.sh` runs
`@bytecodealliance/jco@1.43.0` with `--disable all`), Python 3.11+, and
`wormation-server` on `PATH` (or `WORMATION_SERVER=/abs/path/to/wormation-server`).
Use a packer, CI verifier and runtime supporting `wormation:node@0.2.0`.

Package and node icons need Wormation v0.20.0 or later on the packer,
servers and workers; older versions reject `icon` and `[icons]`.

```sh
sh build.sh
python3 check.py
```

`build.sh` installs dependencies with `npm ci`, verifies the SDK contract
and bundles `guest.js` with `@wormation/plugin-sdk` into `plugin.wasm` without
WASI imports. `check.py` verifies both `plugin.wasm` and a temporary package
offline (defaults, rich fields, dynamic ports, hidden field handling, invalid
configs, and denied HTTP). Initial compilation of the embedded JS runtime can
take a minute on a debug host. To create a distributable package:

```sh
cli="${WORMATION_SERVER:-wormation-server}"
"$cli" plugin pack \
  --manifest manifest.toml \
  --component plugin.wasm \
  --output hello-javascript-1.4.0.wormation-plugin

"$cli" plugin test hello-javascript-1.4.0.wormation-plugin \
  --items items.json \
  --config config.json
```

- **Signing:** Add `--signing-key /path/to/ed25519-seed` if your Wormation
  instance sets `WORMATION_PLUGIN_SIGNING_KEY`. Never commit private seeds.
- **Upgrades:** Installed versions are immutable and saved nodes stay pinned to
  their version and component SHA-256. Bump `version` in `manifest.toml`,
  rebuild, upload, and replace the node in a draft before retiring old versions.
- **Directory installation:** To share the node across all tenants without a
  manifest, place `plugin.wasm` in `WORMATION_PLUGIN_DIR` on the server and
  every worker (and set `WORMATION_PLUGIN_HTTP_ALLOW=example.hello-javascript=postman-echo.com`
  if enabling Postman Echo) and restart them.
