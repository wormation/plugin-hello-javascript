"""Run Hello locally as a WebAssembly component and as a tenant package."""
import argparse
import json
import os
from pathlib import Path
import subprocess
import tempfile

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--full", action="store_true", help="Check additional input and config cases")
args = parser.parse_args()
full = args.full or os.getenv("CHECK_FULL") == "1"
cli = [os.getenv("WORMATION_SERVER", "wormation-server"), "plugin"]


def test(artifact, items="items.json", config=None):
    """Run the actual guest with input on main. Omit --config to test defaults."""
    command = [*cli, "test", artifact, "--items", items]
    if config:
        command.extend(["--config", config])
    output = subprocess.check_output(command, text=True)
    # If you add host logging, the CLI prints those lines before the result.
    lines = output.splitlines(keepends=True)
    start = next(i for i, line in enumerate(lines) if line.lstrip().startswith("{"))
    return json.loads("".join(lines[start:]))


# Pack into a fresh directory so checks leave existing releases untouched.
with tempfile.TemporaryDirectory() as tmp:
    bundle = Path(tmp) / "hello.wormation-plugin"
    subprocess.run(
        [*cli, "pack", "--manifest", "manifest.toml", "--component", "plugin.wasm", "--output", bundle],
        check=True,
    )
    manifest = json.loads(bundle.read_text())["manifest"]
    assert not manifest.get("hosts") and not manifest.get("http_credential")

    # Both artifacts should return the same items, in order, for each setting.
    expected = json.loads(Path("expected.json").read_text())
    for artifact in ("plugin.wasm", bundle):
        assert test(artifact) == expected
        assert test(artifact, config="config.json") == {"main": [
            {"name": "Ada", "message": "Hi Ada"},
            {"name": "Lin", "id": 2, "message": "Hi Lin"},
            {"id": 3, "message": "Hi world"},
        ]}

    # A missing greeting gets the default. Explicit invalid values must fail.
    config = Path(tmp) / "invalid.json"
    for value in (["   ", 42, None, False] if full else ["   "]):
        config.write_text(json.dumps({"greeting": value}))
        result = subprocess.run(
            [*cli, "test", bundle, "--items", "items.json", "--config", config],
            capture_output=True, text=True,
        )
        assert result.returncode != 0 and "greeting must be a non-empty string" in result.stderr, result

    if full:
        items = Path(tmp) / "items.json"
        items.write_text("[]")
        assert test(bundle, items) == {"main": []}
        items.write_text('[{"name":"  "},{"name":7},{"name":" Ada ","message":"old"}]')
        assert test(bundle, items) == {"main": [
            {"name": "  ", "message": "Hello world"},
            {"name": 7, "message": "Hello world"},
            {"name": " Ada ", "message": "Hello Ada"},
        ]}

print("All plugin checks passed.")
