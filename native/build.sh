#!/bin/bash
# Compiles the path tracer and the physics core and puts them into ../src as text. Needs clang 18 or newer with lld, and python3.
set -e
cd "$(dirname "$0")"
FLAGS="--target=wasm32 -O3 -fno-math-errno -fno-trapping-math -fno-signed-zeros -mbulk-memory -mnontrapping-fptoint -nostdlib -Wall -Wno-unused-function -Wno-missing-braces -Wl,--no-entry -Wl,--export-memory -Wl,-z,stack-size=262144 -Wl,--strip-all"
clang $FLAGS -msimd128 -o pt.wasm pt.c
clang $FLAGS -o sim.wasm sim.c
python3 - <<'PY'
import base64, re
for wasm, page, name in (('pt.wasm', '../src/supreme-pt.js', 'SUP_PT'), ('sim.wasm', '../src/supreme-simcore.js', 'SUP_SIM')):
    data = base64.b64encode(open(wasm, 'rb').read()).decode()
    text = open(page, encoding='utf-8').read()
    text, n = re.subn(r"(window\.%s=')[^']*(')" % name, lambda m: m.group(1) + data + m.group(2), text)
    assert n == 1, page
    open(page, 'w', encoding='utf-8').write(text)
    print(page, len(data))
PY
rm -f pt.wasm sim.wasm
