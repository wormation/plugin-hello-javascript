#!/bin/sh
set -eu

if [ "${1:-hello}" != hello ]; then
    echo "Usage: sh build.sh [hello]" >&2
    exit 2
fi

# Install the exact SDK and build tools from package-lock.json.
npm ci --no-audit --no-fund
# SDK maintainers can test an unpublished tarball without changing the lockfile.
if [ -n "${SDK_TARBALL:-}" ]; then
    npm install --no-save --no-audit --no-fund "$SDK_TARBALL"
fi

# WIT describes the functions shared by the guest and host. Check the installed
# SDK's contract against the hash from the SDK release before compiling.
wit=$(node --input-type=module -e '
    import { witPath } from "@wormation/plugin-sdk/build";
    console.log(witPath);
')
printf '%s  %s\n' "$(cat sdk-wit.sha256)" "${wit%/}/node.wit" | shasum -a 256 -c -

# Bundle JavaScript dependencies. Wormation supplies any wormation:* imports.
mkdir -p target
node_modules/.bin/esbuild guest.js --bundle --format=esm \
    '--external:wormation:*' --outfile=target/guest.js

# Turn the bundle into a WebAssembly component without direct WASI access.
node_modules/.bin/jco componentize target/guest.js \
    --wit "$wit" --world-name plugin --disable all -o plugin.wasm
