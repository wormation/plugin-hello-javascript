set -eu
npx --yes --package @bytecodealliance/jco@1.43.0 jco componentize guest.js --wit wit --world-name plugin --disable all -o plugin.wasm
