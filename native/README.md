# Compiled parts

The heavy calculations are written in C without any library and compiled to WebAssembly.

| Source | What it does | Where the result is |
| --- | --- | --- |
| `pt.c`, `denoise.c` | path tracer and noise filter of the high-quality 3D render | `src/supreme-pt.js` |
| `sim.c`, `strands.c` | cloth, hair and particles | `src/supreme-simcore.js` |
| `net.c` | runs the small neural networks | `src/bin/net.js` |
| `seam.c` | content-aware scaling | `src/supreme-photo3.js` |

`build.sh` compiles the first two and puts them into the page. With clang 18 the result is the same, byte for byte, as what is in `src`.
