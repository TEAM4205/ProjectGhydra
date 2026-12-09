# 01 · Kernel de PROS 4

> Fuente principal: el código fuente de `purduesigbots/pros`, rama `develop-pros-4`, versión **4.2.3** (`include/pros/version.h`), leído el 2026-12-08.
> En este documento, `[pros]/<ruta>` equivale a `https://github.com/purduesigbots/pros/blob/develop-pros-4/<ruta>`.

## Resumen
- PROS es un kernel de **FreeRTOS** con una capa de drivers llamada **VDML** (*V5 Device Management Layer*) sobre el **SDK de VEX** (`libv5rts`, funciones `vex*`).
- La API C de PROS (`motor_move`, `imu_get_heading`…) es una **envoltura fina** de esas funciones `vex*`: valida el puerto, toma un mutex por puerto, llama al SDK y devuelve el valor o `PROS_ERR` con `errno`.
- Las clases C++ (`pros::Motor`, `pros::Imu`…) son a su vez envolturas de la API C.
- **Consecuencia para Vemu:** el Handler puede **reutilizar casi tal cual** `src/devices/*.c(pp)` de PROS. Solo hay que implementar las ~200 funciones `vex*` en el Engine (ver [02-vex-sdk-abi.md](02-vex-sdk-abi.md)).

## Estructura del repositorio
| Ruta | Contenido | ¿Lo usa Vemu? |
|---|---|---|
| `include/api.h`, `include/pros/*.h(pp)` | API pública: motors, motor_group, abstract_motor, rtos, imu, rotation, distance, optical, gps, vision, ai_vision, adi, ext_adi, link, serial, screen, llemu, misc, device, colors, error, apix | **Sí**: son las cabeceras del Handler |
| `src/devices/*.c, *.cpp` | VDML: un archivo C y uno C++ por dispositivo, más `registry.c`, `vdml.c`, `screen.c`, `controller.c`, `battery.c` | **Sí**, casi sin cambios |
| `src/rtos/` | Port de FreeRTOS (`tasks.c`, `queue.c`, `timers.c`, `port.c`, `portASM.S`) y la capa `rtos.cpp` | `tasks.c`/`queue.c` se pueden reutilizar; `port.c` y `portASM.S` son ARM y se sustituyen (ver *Implicaciones*) |
| `src/system/` | `startup.c`, `system_daemon.c`, `user_functions.c`, `dev/ser_driver.c` (stdout/stderr), `newlib_stubs.c`, `hot.c` | Se adapta `system_daemon` y `ser_driver`; `startup.c`, `hot.c` y los vectores ARM no se usan |
| `firmware/` | `libc.a`, `libm.a` (ARM), scripts de enlazado `v5*.ld` y el submódulo **`libv5rts`** (SDK privado de VEX) | **No** |

## Arranque (`[pros]/src/system/startup.c`)
1. Un constructor global con prioridad 102 (`pros_init`) llama, en orden, a: `rtos_initialize()`, `vfs_initialize()`, `vdml_initialize()`, `graphical_context_daemon_initialize()`, `display_initialize()` (débil, para LVGL), `system_daemon_initialize()` e `invoke_install_hot_table()`.
2. `main()` llama a `rtos_sched_start()` y nunca vuelve.
3. Detalle importante: los **constructores globales del usuario** (por ejemplo `pros::Motor m(1);` a nivel de archivo) se ejecutan **antes** de que arranque el scheduler. VDML lo tiene en cuenta: `port_mutex_take` devuelve verdadero si el scheduler todavía no corre.

## System daemon y ciclo de competencia (`[pros]/src/system/system_daemon.c`)
- Es una tarea con prioridad `TASK_PRIORITY_MAX - 2` (14) que corre **cada 2 ms** (`task_delay_until(&time, 2)`).
- En cada ciclo hace `do_background_operations()`:
  1. Toma los mutex de todos los puertos.
  2. Vacía la salida serie (`ser_output_flush`).
  3. Llama a `vexBackgroundProcessing()` con el scheduler suspendido.
  4. Llama a `vdml_background_processing()`, que refresca los tipos de dispositivo conectados mediante `vexDeviceGetStatus`.
  5. Suelta los mutex.
- **Secuencia:**
  1. Crea la tarea `initialize` ("User Initialization (PROS)") con prioridad 8 y 0x2000 palabras de pila.
  2. Espera con `task_notify_take` a que termine, sin dejar de hacer las operaciones de fondo.
  3. Entra en un bucle que lee `competition_get_status()`. Cuando el estado cambia, **borra la tarea de competición actual y crea una nueva**: `opcontrol`, `autonomous`, `disabled` o `competition_initialize`.
- **Reglas de transición** (copiadas del código):
  - Si pasa de *disabled* a *disabled* (aunque cambien otros bits), no se reinicia nada.
  - `competition_initialize` corre solo si cambia el bit `CONNECTED` y el nuevo estado es `DISABLED | CONNECTED`.
  - Si no, se elige `disabled`, luego `autonomous` y, por defecto, `opcontrol`.
- Nombres de las tareas: "User Operator Control (PROS)", "User Autonomous (PROS)", "User Disabled (PROS)" y "User Comp. Init. (PROS)".
- Bits de estado (`[pros]/include/pros/misc.h`): `COMPETITION_DISABLED = 1<<0`, `COMPETITION_AUTONOMOUS = 1<<1`, `COMPETITION_CONNECTED = 1<<2`, `COMPETITION_SYSTEM = 1<<3`.
- Las funciones del usuario son símbolos débiles con nombres `autonomous`, `initialize`, `opcontrol`, `disabled` y `competition_initialize` (`include/system/user_functions/c_list.h`). Si el usuario no define una, se usa un stub vacío.

## RTOS
**Configuración** (`[pros]/include/rtos/FreeRTOSConfig.h` y `[pros]/include/pros/rtos.h`):

| Parámetro | Valor |
|---|---|
| Tick | **1000 Hz** (1 ms) |
| Preempción | Sí (`configUSE_PREEMPTION 1`); *time slicing* activado por defecto, con round-robin cada tick entre tareas de igual prioridad |
| Prioridades | 1 (`TASK_PRIORITY_MIN`) a 16 (`TASK_PRIORITY_MAX`); por defecto **8** |
| Pila por defecto | `TASK_STACK_DEPTH_DEFAULT = 0x2000` palabras (32 KiB); mínimo `0x200` |
| Nombre de tarea | hasta 32 caracteres |
| Heap de FreeRTOS | 1 MiB (`configTOTAL_HEAP_SIZE 0x100000`) |
| Mutex, mutex recursivos, semáforos contadores, asignación estática | habilitados |
| Tarea de timers | prioridad 15 |
| `TIMEOUT_MAX` | `0xFFFFFFFF` |

**Semántica documentada** ([tutorial de multitarea](https://pros.cs.purdue.edu/v5/tutorials/topical/multitasking.html), [notificaciones](https://pros.cs.purdue.edu/v5/tutorials/topical/notifications.html)):
- El planificador es preemptivo, por prioridad y con round-robin. Las tareas se interrumpen cada milisegundo.
- Una tarea de mayor prioridad que esté lista siempre corre antes que una de menor prioridad.
- Cada tarea tiene un valor de notificación de 32 bits: `notify` lo incrementa y `notify_take(clear, timeout)` lo lee y opcionalmente lo pone a cero.
- La documentación advierte que hacer `remove` o `suspend` de una tarea que tiene un mutex tomado puede provocar un deadlock.

## VDML: patrón de cada llamada (`[pros]/include/vdml/vdml.h`, `src/devices/vdml.c`, `registry.c`)
```c
int32_t motor_move_velocity(int8_t port, int32_t velocity) {
  uint8_t abs_port = abs(port);                     // puerto negativo = invertido
  claim_port_i(abs_port - 1, E_DEVICE_MOTOR);       // valida + registry + mutex
  if (port < 0) velocity = -velocity;
  vexDeviceMotorVelocitySet(device->device_info, velocity);
  return_port(abs_port - 1, PROS_SUCCESS);          // suelta el mutex
}
```
- **`claim_port`** hace tres cosas: `registry_validate_binding(port, tipo)`, `registry_get_device(port)` y `port_mutex_take(port)`. Si falla, devuelve `PROS_ERR` (`INT32_MAX`) o `PROS_ERR_F` (`INFINITY`) y fija `errno`.
- **Valores de `errno`:**
  - `ENXIO`: puerto fuera de rango.
  - `ENODEV`: el dispositivo conectado no es del tipo esperado.
  - `EADDRINUSE`: el puerto ya está registrado como otro tipo.
  - `EACCES`: no se pudo tomar el mutex.
- **Registry:** cada 2 ms `registry_update_types()` lee `vexDeviceGetStatus(types[])`. Los puertos son 0..20 (21 Smart Ports) más el puerto interno 21 (`NUM_V5_PORTS = 22`); la batería es el 24 y los controllers el 25 y el 26.
- **`motor_move(port, -127..127)`** se convierte en `motor_move_voltage` con la fórmula `((v+127)*12000/127) - 12000`, es decir, ±12000 mV.

## Salida estándar (`[pros]/src/system/dev/ser_driver.c`)
- `stdout`, `stderr`, `stdin` y `kdbg` son **streams** identificados por 4 bytes:
  - `'sout'` = `0x74756f73`
  - `'serr'` = `0x72726573`
  - `'sinp'` = `0x706e6973`
  - `'kdbg'` = `0x6762646b`
- Cada escritura se codifica en **COBS**, con el id del stream como prefijo y un `0` como terminador. Después va al buffer USB con `vexSerialWriteBuffer`. COBS está activado por defecto y se desactiva con `serctl`.
- `stdout` no garantiza la entrega; `stderr` sí (el escritor se bloquea hasta que haya espacio).
- **Para Vemu:** basta con mapear `write(fd=1/2)` a la consola por stream. COBS solo hará falta si algún día se emula una conexión `pros terminal` real.

## Controller y pantalla
- `controller_print` y `controller_set_text` llaman a `vexControllerTextSet`. `controller_clear` escribe línea a línea con `delay(55)` entre líneas (`[pros]/src/devices/controller.c`). Hay un límite de tasa de unos 50 ms por actualización del LCD del controller.
- `screen.c` es una envoltura directa de `vexDisplay*`. Formatos de texto: `E_TEXT_SMALL`, `MEDIUM`, `LARGE`, `MEDIUM_CENTER` y `LARGE_CENTER`. Estados táctiles: `RELEASED`, `PRESSED`, `HELD`.
- **LLEMU** (`pros::lcd`) emula una LCD de 8 líneas con 3 botones. En PROS 4 está hecho con LVGL y no puede coexistir con una UI LVGL propia del usuario ([tutorial de display](https://pros.cs.purdue.edu/v5/tutorials/topical/display.html)).

## Proyecto PROS y enlazado (`[pros]/firmware/v5.ld`, `v5-hot.ld`)
- **Modelo hot/cold:**
  - La parte *cold* (kernel y librerías) va en `0x03800000`, con algo menos de 19 MB.
  - El heap empieza en `0x04A00000`.
  - La parte *hot* (código del usuario) va en `0x07800000`, con algo más de 8 MB.
  - Así, un upload solo envía el código del usuario.
- Un proyecto contiene `project.pros`, `Makefile` y `common.mk`, `firmware/libpros.a` más las librerías de las plantillas (ARM), `include/` (con una copia de las cabeceras de PROS) y `src/`.
- **Para Vemu:** se ignoran `firmware/*.a` y los scripts `.ld`, y las cabeceras del Handler tienen prioridad.

## Cambios de PROS 3 a PROS 4 ([releases](https://github.com/purduesigbots/pros/releases))
- C++20 (y C++26 desde 4.2.2, con el toolchain 15.2.1).
- LVGL pasa a ser la plantilla **`liblvgl` 8.3.x**; se puede volver a 5.3.
- Se eliminan el operador `=` de motores y motor groups, y la API legacy.
- Se usan `enum class`; los archivos de la SD ya no necesitan el prefijo `/usd/`; hay una API nueva de GPS, una pantalla LLEMU nueva y `AbstractMotor`/`MotorGroup`.

## Implicaciones para Vemu
1. **Handler PROS = las fuentes de PROS (MPL-2.0) + nuestras implementaciones de `vex*`.** No hay que reescribir `motor_*`, `imu_*`, etc.; se compila `src/devices/*` de PROS contra `vemu_sdk.h`. La fidelidad de los errores (`errno`, `PROS_ERR`, puertos negativos) sale gratis.
2. **FreeRTOS real en Wasm.** En vez de reimplementar el scheduler en TypeScript, se puede compilar el `tasks.c`, `queue.c` y `timers.c` de PROS a Wasm con un **port propio** (`port.c` para wasm32). El cambio de contexto se haría con Asyncify, y el tick de 1 ms lo entregaría el Engine a través de `vexSystemTimerReinitForRtos`, como hace VEXos en el hardware. Esto da prioridades, herencia de prioridad en mutex, notificaciones y timers idénticos a los reales. Precedentes: FreeRTOS tiene ports para simulación en POSIX y Win32. Requiere aprobar el cambio en `PLAN.md` (ver el [README](README.md)).
3. **Preempción:** un tick solo puede entregarse en puntos seguros: llamadas `vex*`, `delay` o un *back-edge* de bucle instrumentado. Ver [09-toolchain-wasm.md](09-toolchain-wasm.md).
4. **El daemon de 2 ms y el reinicio de tareas de competición** se reproducen ejecutando el mismo `system_daemon.c` adaptado. El selector de modo de competición de v1.0 solo tiene que cambiar el valor que devuelve `vexCompetitionStatus()`.
5. **Constructores globales:** el runtime tiene que llamar a `__wasm_call_ctors` antes de arrancar el scheduler, igual que en PROS.

## Preguntas abiertas
- Cómo maneja exactamente `vexBackgroundProcessing` el flush de los dispositivos en el V5 real, y qué latencia hay entre un `*Set` y el efecto físico. Por ahora se supone el siguiente ciclo de 10 ms del motor.
- Qué hace PROS con las excepciones de C++ (`src/system/unwind.c`) y si hace falta soportarlas en Wasm. LemLib y EZ-Template no usan `throw` (ver [08-lemlib-ezt.md](08-lemlib-ezt.md)).
