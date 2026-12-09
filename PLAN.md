# Vemu: plan maestro

Simulador web **100% frontend** de VEX Robotics V5. Empieza con soporte completo de **PROS 4 (C++)** y su arquitectura está preparada para añadir después VEXcode (C++/Python), vexide (Rust) y programación por bloques.

> Documento vivo. Se actualiza al cerrar cada versión.

---

## 0. Reglas de trabajo

1. **Incremental y estricto.** Se trabaja en una sola versión a la vez. No se pasa a la siguiente hasta validar la actual con sus criterios de aceptación (§4).
2. **Solo lo que el usuario pide.** Cada paso empieza cuando el usuario lo pide. No se adelanta trabajo de versiones futuras.
3. **Cada paquete se crea cuando hace falta.** La estructura de §3 es la meta; las carpetas vacías "para después" no se crean.
4. **Fidelidad de comportamiento, no de ciclos.** La API se comporta como PROS en el hardware real; la temporización es determinista, pero no es exacta a nivel de ciclo.

---

## 1. Arquitectura de 3 capas

```
┌──────────────────────────── Main thread (UI) ───────────────────────────┐
│  React: Monaco · árbol de archivos · consola · réplica del Brain ·      │
│  panel de puertos · controller virtual · pista 2D                       │
└───────────────▲───────────────────────────────────────────▲─────────────┘
                │ postMessage (comandos / snapshots / frames) │ postMessage
┌───────────────┴──────── Worker de simulación ───────┐  ┌──┴──── Worker compilador ───┐
│  CAPA 1 · ENGINE (TypeScript)                       │  │  clang + wasm-ld (Wasm)      │
│   reloj virtual · planificador FreeRTOS ·           │  │  binaryen.js (asyncify)      │
│   21 Smart Ports · 8 ADI · física · framebuffer     │  │  sysroot + libpros-vemu.a    │
│        ▲  imports C-ABI `vemu_*` (vemu_sdk.h)       │  │  caché: Cache API / IDB      │
│  ┌─────┴──────────────── user.wasm ──────────────┐  │  └──────────────────────────────┘
│  │ CAPA 2 · HANDLER PROS (libpros-vemu.a)        │  │
│  │ CAPA 3 · USER (src/*.cpp, include/*.h)        │  │
│  └───────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────┘
```

### Capa 1: Engine (núcleo)
- **Lenguaje:** TypeScript puro, sin DOM. Corre dentro del Worker de simulación, junto al módulo Wasm del usuario, para que las llamadas sean síncronas.
- **Responsabilidades:** estado del V5 Brain, 21 Smart Ports, 8 puertos ADI (A–H), física, reloj virtual, framebuffer de 480×272 y planificador estilo FreeRTOS.
- **Interfaz (C-ABI plana):** se define en `packages/abi/vemu_sdk.h`. Solo tiene funciones con argumentos numéricos o punteros a la memoria lineal del Wasm. No usa objetos, callbacks JS ni strings JS.
- **Idea clave:** la semántica del ABI imita la capa SDK del V5 (`vexDevice*`, `vexDisplay*`, `vexController*`, `vexSystem*`, `vexTask*`). En el hardware real, **PROS, VEXcode y vexide se apoyan en esa misma capa**, así que un único Engine sirve para todos los handlers futuros. La cabecera es propia; no se copia el `v5_api.h` propietario. Como referencia abierta de la semántica se usa el crate `vex-sdk` de vexide.

### Capa 2: Handler (adaptador de API)
- **Handler PROS:**
  - Cabeceras públicas de PROS 4: `api.h`, `pros/motors.hpp`, `rtos.hpp`, `imu.hpp`, `rotation.hpp`, `adi.hpp`, `misc.hpp`, `screen.hpp` y las demás. Licencia MPL-2.0: se conserva la atribución y se publican los cambios.
  - Clases C++ de PROS, construidas sobre la API C.
  - **Implementación propia de la API C** (`motor_move`, `task_create`, `imu_get_heading`, …), que llama a los imports `vemu_*` del Engine.
- **Distribución:** se precompila a `libpros-vemu.a` (wasm32) con wasi-sdk en CI y se sirve como asset estático junto con sus cabeceras. En el navegador **solo se compila el código del usuario** y se enlaza con la librería, lo que da compilaciones rápidas.
- **Escalabilidad:** `handler-vexcode`, `handler-vexide` y `handler-blocks` serán paquetes hermanos que solo dependen de `abi/`.

### Capa 3: User
- Es lo único que el usuario ve y edita: un proyecto PROS estándar con `include/main.h` y `src/main.cpp` (`initialize`, `disabled`, `competition_initialize`, `autonomous`, `opcontrol`).
- Se compila en el navegador a Wasm, sin backend.

### Multitarea (emulación de FreeRTOS)
- Cada `pros::Task` es una **corrutina** basada en **Asyncify**: binaryen.js ejecuta `wasm-opt --asyncify` en el navegador después de enlazar.
- Cada tarea tiene su propia pila C (región de memoria lineal) y su propio buffer de asyncify. Al cambiar de tarea se guarda y se restaura `__stack_pointer`.
- Las llamadas `delay`, `delay_until`, `mutex_take`, `sem_wait` y `notify_take` **ceden el control** al planificador del Engine.
- **Planificación:** corre la tarea lista de mayor prioridad (1–16, como en PROS). Entre tareas de igual prioridad hay round-robin en cada punto de cesión.
- **Reloj virtual determinista:** tick de 1 ms; los dispositivos se actualizan cada 10 ms, como en el V5. Si todas las tareas están bloqueadas, el reloj salta al siguiente despertar. El ritmo se sincroniza con el reloj real y admite un multiplicador de velocidad (pausa, 1×, 4×, paso a paso).
- **JSPI** (JS Promise Integration) es una optimización posterior que eliminaría la transformación asyncify. Ya está en Chrome 137+ y en Firefox 153+; en Safari todavía no está confirmado.
- **Limitación conocida:** un `while(true)` sin `delay` no se puede interrumpir porque no hay preempción real. Un watchdog del worker lo detecta, avisa con "La tarea X no cede la CPU (¿falta `pros::delay`?)" y permite detener la ejecución.

---

## 2. Stack tecnológico

| Área | Elección | Motivo |
|---|---|---|
| Lenguaje | TypeScript (strict) | Engine y UI tipados de punta a punta |
| Bundler / dev server | **Vite** | Soporte nativo de Workers (`?worker`), Wasm y HMR |
| Framework UI | **React 19** | Mejor ecosistema para Monaco y layouts tipo IDE |
| Estado UI | **Zustand** | Mínimo; el estado del Engine vive en el worker y llega como snapshots |
| Paneles | `react-resizable-panels` | Layout redimensionable tipo VS Code |
| Editor | `monaco-editor` **servido localmente** (sin CDN) | Funciona offline y es 100% frontend |
| Persistencia de proyectos | IndexedDB (`idb-keyval`) | Sin backend |
| Caché del toolchain | Cache API | Descarga única del compilador (decenas de MB) |
| Compilador C++ → Wasm (v0.2) | **`@yowasp/clang`** (Clang + LLD compilados a WASI) en un Web Worker. Alternativas: `browsercc`, Wasmer SDK. **Se valida con un spike al inicio de v0.2.** | Activo, sin servidor, apunta a wasm32 |
| Post-proceso | `binaryen` (binaryen.js) | `--asyncify` para las corrutinas de las tareas |
| Runtime C/C++ | sysroot de wasi-sdk (libc, libc++) con `-fno-exceptions` | Ruta estándar a wasm32 |
| Gráficos del usuario (v0.4) | LVGL 8.3, la versión de `liblvgl` en PROS 4, precompilado a Wasm; el flush llama a `vexDisplayCopyRect` | Fidelidad con PROS 4 |
| GitHub (v0.7) | API REST con Octokit; la Git Data API (trees, blobs, commits, refs) admite CORS | Evita el proxy CORS que exigiría isomorphic-git |
| Auth GitHub (v0.7) | PAT fine-grained (sin servidor) y OAuth opcional mediante un proxy mínimo en Cloudflare Worker | El endpoint de token de GitHub no admite CORS |
| Tests | **Vitest** (el Engine es TS puro y fácil de probar) | — |
| Monorepo | **pnpm workspaces** | Las fronteras entre paquetes imponen la separación de capas |
| Hosting | Cloudflare Pages | Permite cabeceras COOP/COEP si más adelante hace falta `SharedArrayBuffer`; GitHub Pages no lo permite |

---

## 3. Estructura del repositorio (meta)

```
Vemu/
├─ PLAN.md
├─ package.json · pnpm-workspace.yaml · tsconfig.base.json
├─ apps/
│  └─ web/                        # UI (Vite + React)
│     ├─ index.html
│     └─ src/
│        ├─ main.tsx · App.tsx
│        ├─ layout/               # Toolbar, paneles
│        ├─ editor/               # Monaco, pestañas, árbol de archivos
│        ├─ console/              # Consola inferior
│        ├─ brain/                # Réplica del V5 Brain + canvas 480×272
│        ├─ devices/              # (v0.5) panel de puertos, controller virtual
│        ├─ field/                # (v0.8) pista 2D, constructor de chasis
│        ├─ github/               # (v0.7) login, repos, commit & push
│        └─ store/                # Zustand: proyecto, UI, consola
├─ packages/
│  ├─ abi/                        # vemu_sdk.h: contrato C-ABI Engine ⇄ Handlers
│  ├─ engine/                     # CAPA 1 (TS puro, sin DOM)
│  │  └─ src/
│  │     ├─ scheduler/            # tareas, mutex, semáforos, notificaciones
│  │     ├─ devices/              # motor, imu, rotation, distance, optical, adi…
│  │     ├─ physics/              # modelo DC del motor, chasis diferencial
│  │     ├─ display/              # framebuffer 480×272, primitivas, táctil
│  │     ├─ abi/                  # implementación JS de los imports vemu_*
│  │     └─ sim.worker.ts         # punto de entrada del worker
│  ├─ compiler/                   # Worker: clang + lld + binaryen, caché
│  ├─ handler-pros/               # CAPA 2
│  │  ├─ include/                 # api.h, pros/*.h(pp)
│  │  ├─ src/                     # implementación de la API C → vemu_*
│  │  └─ build/                   # script CI → libpros-vemu.a
│  └─ (futuro) handler-vexcode/ · handler-vexide/ · handler-blocks/
└─ templates/
   └─ pros-default/               # CAPA 3: plantilla de proyecto del usuario
      ├─ include/main.h
      └─ src/main.cpp
```

**Reglas de dependencias**
- `apps/web` se comunica con `engine` y `compiler` **solo por mensajes** al worker; nunca importa su lógica interna.
- `engine` no importa nada de la UI ni de ningún handler.
- Cada `handler-*` solo conoce `abi/`.
- Cada paquete se crea en la versión que lo necesita. En v0.1 solo existen `apps/web` y `templates/`.

---

## 4. Hoja de ruta

### v0.1: El Esqueleto (UI + Editor + Brain)
Ver el plan técnico en §5.

### v0.2: Compilador frontend (C++ → Wasm)
- **Spike:** comparar `@yowasp/clang`, `browsercc` y Wasmer según tamaño de descarga, tiempo de compilación en frío y en caché, soporte de libc++ y necesidad de `SharedArrayBuffer`. Elegir uno y documentar la decisión aquí.
- Crear `packages/compiler`: Worker con compilación por archivo, enlazado, caché del toolchain (Cache API) y de los `.o` (hash del contenido).
- Errores del compilador en la consola y como marcadores en Monaco.
- Runtime mínimo con WASI propio (`fd_write` → consola).
- **Acepta:** un hola mundo con `printf` y con `std::cout`, y un programa con `std::vector`, `std::string` y `std::map`, muestran su salida en la consola. La segunda compilación usa la caché.

### v0.3: Núcleo del Engine y FreeRTOS
- Crear `packages/abi` (primeras funciones: tiempo y tareas) y `packages/engine` (reloj virtual, planificador, `sim.worker.ts`).
- Crear `packages/handler-pros` con `pros/rtos.hpp`: `Task`, `delay`, `delay_until`, `millis`, `micros`, `Mutex`, `RecursiveMutex`, semáforos, notificaciones y `Task::current`/`get_state`.
- Asyncify integrado en el pipeline del compilador.
- Toolbar: Run, Stop, Pause y velocidad.
- **Acepta:** 3 tareas con prioridades distintas producen una traza intercalada **idéntica en cada ejecución** (test de Vitest), un mutex protege una sección crítica y el watchdog detecta un bucle sin `delay`.

### v0.4: Pantalla del Brain y LVGL
- Framebuffer del Engine → canvas a 60 Hz (frames transferibles).
- `pros/screen.hpp` completo: primitivas, texto, colores y `touch_callback`.
- LVGL 8.3 precompilado y enlazable.
- Menús del sistema estilo VEXos: inicio, lista de programas, consola y pantalla de dispositivos (base).
- Eventos táctiles: press, release y drag.
- **Acepta:** un selector de autónomo hecho con LVGL funciona con clics y la selección llega a `autonomous()`.

### v0.5: Puertos, motores y controller
- Modelo de 21 Smart Ports y 8 ADI en el Engine.
- **Panel dual:**
  - Manual: elegir un dispositivo por puerto.
  - Por código: en ejecución, el constructor `pros::Motor(1)` registra el dispositivo y el panel lo muestra. Si hay conflicto con la configuración manual, se avisa.
- `pros::Motor` y `MotorGroup`: motor de 11W o 5.5W, cartuchos rojo (100 RPM), verde (200 RPM) y azul (600 RPM), modelo DC de primer orden (voltaje → corriente → par → velocidad), temperatura, límites de corriente, `brake_mode` y encoders.
- Controller V5 virtual (joysticks, botones, pantalla LCD de 3 líneas) manejable con ratón, teclado y la Gamepad API.
- Sliders y botones para manipular valores en tiempo real.
- Autocompletado básico de la API de PROS en Monaco (snippets).
- **Acepta:** un arcade drive en `opcontrol()` responde al controller virtual y el panel muestra RPM, voltaje, corriente y temperatura coherentes.

### v0.6: Sensores y pantallas de diagnóstico
- IMU (heading, rotation, pitch, roll, yaw, aceleración, calibración de unos 2 s), Rotation, Distance, Optical (hue, proximidad, gesto), Bumper, ADI Digital/Analog y ADI Encoder.
- Pantallas de inspección en el Brain al tocar cada puerto: gráficas de voltaje, temperatura y RPM, y valores crudos.
- **Acepta:** cada sensor se lee correctamente desde el código y se manipula desde el panel; las pantallas de diagnóstico se actualizan en vivo.

### v0.7: Conexión con GitHub
- Login con PAT y OAuth opcional mediante proxy.
- Listar repos e importar un proyecto PROS al FS virtual.
- Editar, ver el diff, y hacer commit & push con la Git Data API.
- **Nota:** los repos PROS incluyen `include/pros/*` y `firmware/*.a` compilados para ARM. Las cabeceras del handler tienen prioridad y los `.a` se ignoran.
- **Acepta:** importar un repo real de PROS, compilarlo, modificar un archivo y verlo commiteado en GitHub.

### v0.8: Pista 2D beta y constructor de chasis
- Botón **"New Robot"**: perfiles guardados en IndexedDB.
- Configurador:
  - Motores por lado y sus puertos.
  - 11W o 5.5W, cartucho y relación de engranajes.
  - Ruedas de tracción (diámetro, track width).
  - **Tracking wheels**: cantidad, diámetro y offsets respecto al *tracking center*.
  - **IMU**: puerto y orientación.
- Física diferencial 2D: los motores mueven el robot y su movimiento alimenta encoders, Rotation e IMU (ruido opcional).
- Vista superior de la cancha: robot, trayectoria y pose real frente a la estimada.
- Herramientas para calibrar odometría (APS), PID y Pure Pursuit.
- **Acepta:** una odometría de 3 ruedas escrita por el usuario sigue la pose real con error acotado y un PID de giro se puede ajustar visualmente.

### v1.0: Release oficial
- **LemLib y EZ-Template compilados desde el código fuente** a wasm32, porque sus `.a` publicados son ARM. Se ofrecen como plantillas.
- Selector de modo competición: Disabled, Autonomous (15 s) y Driver (1:45).
- Exportar e importar proyectos en `.zip`.
- **Acepta:** los ejemplos oficiales de LemLib y EZ-Template compilan y corren, y un partido completo simulado respeta los tiempos.

---

## 5. Plan técnico de v0.1: El Esqueleto

### Entregables
1. **Workspace:** `pnpm-workspace.yaml`, `tsconfig.base.json` y `apps/web` con Vite, React y TypeScript strict.
2. **Layout** con `react-resizable-panels`:
   - Toolbar arriba: nombre del proyecto y botones Build, Run y Stop, **desactivados hasta v0.2 y v0.3**.
   - Izquierda: árbol de archivos.
   - Centro: Monaco con pestañas.
   - Derecha: réplica del Brain.
   - Abajo: consola.
3. **Proyecto virtual:**
   - `Record<ruta, contenido>` en Zustand, persistido en IndexedDB (`idb-keyval`).
   - La primera vez se carga desde `templates/pros-default`.
4. **Árbol de archivos:**
   - Crear, renombrar y borrar archivos y carpetas (`src/`, `include/`).
   - Abrir en pestañas, con indicador de cambios sin guardar y Ctrl+S.
5. **Monaco:**
   - Un modelo por archivo, para conservar el undo de cada pestaña.
   - Resaltado de C++ y autocompletado basado en palabras.
   - El IntelliSense real (clangd-wasm) queda **fuera de alcance**.
6. **Réplica del Brain:**
   - Carcasa en SVG o CSS con diseño **genérico (sin logos ni marcas de VEX)**.
   - Etiquetas de los puertos 1–21 y A–H.
   - `<canvas>` de **480×272** escalado con `image-rendering: pixelated` y con una pantalla de arranque estática.
   - Los clics y toques se convierten a coordenadas del Brain (0–479, 0–271) y se registran en la consola. Así se valida pronto el mapeo táctil que usará v0.4.
7. **Consola:**
   - Líneas con tipo (stdout, stderr o sistema), con color por tipo.
   - Botón para limpiar y autoscroll.

### Plantilla inicial (`templates/pros-default`)
- `include/main.h`: `#include "api.h"` y prototipos de las funciones de competición.
- `src/main.cpp`: `initialize`, `disabled`, `competition_initialize`, `autonomous` y un `opcontrol` con el ejemplo típico de arcade drive.

### Criterios de aceptación
- [ ] `pnpm install && pnpm dev` abre el IDE sin errores en la consola del navegador.
- [ ] Se pueden crear, editar, renombrar y borrar varios archivos, y los cambios **persisten al recargar**.
- [ ] Las pestañas indican cambios sin guardar y Ctrl+S guarda.
- [ ] Al tocar las esquinas del canvas del Brain, la consola muestra `(0,0)` y `(479,271)`, también con el panel redimensionado.
- [ ] `pnpm build` termina sin errores de TypeScript.

### Fuera de alcance en v0.1
Compilación, ejecución, Engine, handler, LVGL, dispositivos y GitHub.

---

## 6. Riesgos y decisiones abiertas

| Riesgo | Mitigación |
|---|---|
| Toolchain pesado (40 MB o más) y arranque lento | Descarga perezosa al pulsar Build por primera vez, caché en la Cache API y barra de progreso |
| Bucles sin `delay` (no hay preempción real) | Watchdog que avisa y permite detener; JSPI no cambia esto |
| Coste de asyncify (tamaño y velocidad, alrededor de +50%) | Lista de funciones que pueden ceder (`asyncify-imports`) para reducir la instrumentación; JSPI más adelante |
| Licencias | PROS es MPL-2.0: atribución y publicación de las fuentes modificadas del handler. No se copian cabeceras propietarias de VEX. No se usan logos ni marcas de VEX en la UI |
| OAuth de GitHub sin backend | PAT por defecto; proxy mínimo en Cloudflare Worker si se quiere OAuth |
| Proyectos de usuario con cabeceras de PROS de otra versión | Las cabeceras del handler tienen prioridad y se avisa si no coinciden |
| Fidelidad física | Modelos documentados y parámetros visibles y ajustables |

---

## 7. Referencias
- PROS 4: documentación y código fuente del kernel (MPL-2.0).
- vexide `vex-sdk`: referencia abierta de la semántica de la capa SDK del V5.
- FreeRTOS: semántica de tareas, prioridades, mutex y notificaciones.
- LVGL 8.3: la versión de `liblvgl` de PROS 4.
- Binaryen Asyncify y WebAssembly JSPI.
- `@yowasp/clang`, browsercc y Wasmer SDK: candidatos de compilador para el spike de v0.2.
