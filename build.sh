set -eu
npm ci --no-audit --no-fund
if [ -n "${SDK_TARBALL:-}" ]; then
    npm install --no-save --no-audit --no-fund "$SDK_TARBALL"
fi
case "${1:-hello}" in
  hello) entry=guest; output=plugin; world=plugin; pin=sdk-wit.sha256 ;;
  clock) entry=clock; output=clock; world=plugin-v3; pin=clock-wit.sha256 ;;
  *) exit 2 ;;
esac
wit=$(node --input-type=module -e 'import { witPath, witV3Path } from "@wormation/plugin-sdk/build"; console.log(process.argv[1] === "plugin-v3" ? witV3Path : witPath)' "$world")
printf '%s  %s\n' "$(cat "$pin")" "$wit/node.wit" | shasum -a 256 -c -
mkdir -p target
node_modules/.bin/esbuild "$entry.js" --bundle --format=esm --external:wormation:* --outfile="target/$entry.js"
node_modules/.bin/jco componentize "target/$entry.js" --wit "$wit" --world-name "$world" --disable all -o "$output.wasm"
