# 09 · Toolchain C++ → Wasm en el navegador

## Compilador
| Opción | Estado | Notas |
|---|---|---|
| **`@yowasp/clang`** | Activo; versión 22.0.0-git (LLVM 22) | Clang, LLD y un sysroot WASI compilados a Wasm. Su API `runClang(args, files)` trabaja con un FS en memoria. La documentación solo trae ejemplos para Node, aunque dice que también funciona en el navegador; el soporte de WASI es desigual según el host ([socket.dev](https://socket.dev/npm/package/@yowasp/clang)) |
| **browsercc** | Pensado explícitamente para el navegador | Unos 43 MB solo para clang ([pkgstats](https://www.pkgstats.com/pkg:browsercc)) |
| **Wasmer SDK + paquete clang** | Funciona en el navegador | Necesita `SharedArrayBuffer`, y por tanto las cabeceras COOP/COEP ([Wasmer](https://wasmer.io/posts/clang-in-browser)) |
| Emception (Emscripten completo en el navegador) | Muy pesado | Descartado |

**Decisión pendiente (spike de v0.2):** medir con las tres opciones el tamaño de descarga, el tiempo en frío y en caché de un `main.cpp` de 200 líneas, el soporte de libc++ (`<vector>`, `<functional>`, `<cmath>`) y la necesidad de COOP/COEP.

## Runtime de C y C++
- **wasi-sdk/wasi-libc** aporta `vsnprintf`, `malloc`, libc++ y `errno`, que PROS usa a fondo.
- **Excepciones de C++:** PROS, LemLib y EZ-Template no usan `throw`, así que se compila con `-fno-exceptions`. Asyncify solo soporta parcialmente `-fwasm-exceptions`: falla al desenrollar desde un `catch` ([Asyncify.cpp](https://chromium.googlesource.com/external/github.com/WebAssembly/binaryen/+/HEAD/src/passes/Asyncify.cpp)).
- **Estándar:** PROS 4.2.2 o superior usa C++26 (toolchain 15.2.1). Clang 22 debería cubrir `-std=gnu++2c`; hay que verificarlo con las cabeceras de PROS en el spike.

## Multitarea: Asyncify frente a JSPI
- **Asyncify** (Binaryen):
  - Pensado para corrutinas.
  - Ruby lo usa para implementar corrutinas en Wasm ([Context.h de Ruby](https://git.ruby-lang.org/ruby.git/plain/coroutine/asyncify/Context.h?h=v3_2_8)), que sirve de patrón para **varias pilas**: cada tarea tiene su propio buffer de asyncify y su propio `__stack_pointer`.
  - Coste: la autodetección de funciones a instrumentar puede crecer mucho. WordPress Playground llegó a unas 70 000 funciones y 4.5 s de arranque ([WordPress Playground](https://developer.wordpress.org/playground/developers/architecture/wasm-asyncify/)). **Mitigación:** declarar solo los imports que suspenden (`--pass-arg=asyncify-imports@vex.vexTaskYield,...`).
- **JSPI** (JS Promise Integration):
  - En Chrome y Edge desde la versión 137.
  - Firefox anunció su activación en la 153 ([intent to ship](https://groups.google.com/a/mozilla.org/g/dev-platform/c/8cOxM-dWaNs)).
  - Safari está en curso: es foco de Interop 2026 ([WebKit](https://webkit.org/blog/17818/announcing-interop-2026)).
  - No requiere transformar el binario.
- **WasmFX / stack switching:** propuesta del Community Group para cambio de pila nativo ([paper PLDI 2026](https://cs.au.dk/~birke/papers/2026-pldi-iris-wasmfx.pdf)). Es la solución a largo plazo y todavía no está disponible.
- **Decisión:** Asyncify como base, por ser portable, con JSPI como opción cuando el navegador lo soporte.

## Preempción (FreeRTOS real en Wasm)
Si se adopta el FreeRTOS de PROS con un port para Wasm (ver [01](01-pros-kernel.md)):
- **Puntos de preempción:**
  - Toda llamada `vex*` (el Engine comprueba si ya toca un tick y, si hay una tarea de mayor prioridad lista, cambia de contexto).
  - `delay`, `mutex_take`, etc.
  - Opcionalmente, un **pass de Binaryen** propio que inserte `call $vemu_tick_check` en las cabeceras de bucle. Con eso, `while(true){}` sin `delay` también cedería y el *time slicing* sería real. El pass se escribiría con la API de binaryen.js.
- **Coste:** cada punto de cesión instrumentado pasa a ser un punto de suspensión de Asyncify, con más tamaño y menos velocidad. Hay que medirlo en el spike de v0.3.

## LVGL
PROS 4 usa la plantilla `liblvgl` (LVGL **8.3.x**; el release 4.1.0 de PROS menciona 8.3.4). LVGL compila sin problemas para Wasm; tiene ports con SDL y Emscripten. En Vemu, el *flush* del driver de display llama a `vexDisplayCopyRect`, igual que en PROS. Repo de la plantilla: [purduesigbots/liblvgl](https://github.com/purduesigbots/liblvgl).

## Preguntas abiertas
- Si `@yowasp/clang` incluye libc++ para wasm32-wasi en su sysroot, o si hay que añadirla desde wasi-sdk.
- El coste real de Asyncify más el pass de cesión en bucles para un proyecto con LemLib.
