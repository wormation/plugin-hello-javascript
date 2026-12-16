set -eu
npm ci --no-audit --no-fund
if [ -n "${SDK_TARBALL:-}" ]; then
    npm install --no-save --no-audit --no-fund "$SDK_TARBALL"
fi
wit=$(node --input-type=module -e 'import { witPath } from "@wormation/plugin-sdk/build"; console.log(witPath)')
printf '%s  %s\n' "$(cat sdk-wit.sha256)" "$wit/node.wit" | shasum -a 256 -c -
mkdir -p target
node_modules/.bin/esbuild guest.js --bundle --format=esm --external:wormation:* --outfile=target/guest.js
node_modules/.bin/jco componentize target/guest.js --wit "$wit" --world-name plugin --disable all -o plugin.wasm
