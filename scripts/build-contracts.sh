#!/usr/bin/env bash
# Builds the three contracts and copies the optimised files the tests and the demo use.
set -euo pipefail
cd "$(dirname "$0")/../contracts"
stellar contract build --optimize=true
mkdir -p wasm
for name in guard vault vault_replaced; do
  cp "target/wasm32v1-none/release/linchpin_${name}.wasm" "wasm/${name}.wasm"
done
shasum -a 256 wasm/*.wasm
