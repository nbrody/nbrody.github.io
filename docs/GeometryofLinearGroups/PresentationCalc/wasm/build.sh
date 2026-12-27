#!/usr/bin/env bash
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
EMSDK_DIR="${EMSDK:-$HOME/.cache/regina-wasm/emsdk}"

if ! command -v em++ >/dev/null 2>&1; then
  if [[ -f "$EMSDK_DIR/emsdk_env.sh" ]]; then
    # shellcheck disable=SC1091
    source "$EMSDK_DIR/emsdk_env.sh" >/dev/null 2>&1
  else
    echo "em++ not found and $EMSDK_DIR/emsdk_env.sh does not exist" >&2
    exit 1
  fi
fi

em++ -std=c++20 -O3 -DNDEBUG -fno-exceptions -fno-rtti \
  -sSTANDALONE_WASM=1 --no-entry \
  -sALLOW_MEMORY_GROWTH=1 -sINITIAL_MEMORY=16MB -sMAXIMUM_MEMORY=2GB -sSTACK_SIZE=2MB \
  -Wl,--export-dynamic \
  "$HERE/kernels.cpp" -o "$HERE/kernels.wasm"

ls -lh "$HERE/kernels.wasm"
