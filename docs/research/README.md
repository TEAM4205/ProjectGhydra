# Investigación técnica: índice y conclusiones

Realizada el 2026-12-08. La fuente principal es el **código fuente** de PROS 4.2.3, vex-sdk y vex-v5-qemu, complementado con la documentación de VEX (kb.vex.com, api.vex.com) y de PROS.

| # | Documento | Tema |
|---|---|---|
| 01 | [01-pros-kernel.md](01-pros-kernel.md) | Arquitectura de PROS: arranque, daemon, RTOS, VDML y stdout |
| 02 | [02-vex-sdk-abi.md](02-vex-sdk-abi.md) | Jump table del SDK, tipos y las ~200 funciones que usa PROS |
| 03 | [03-v5-brain-hardware.md](03-v5-brain-hardware.md) | Hardware del Brain, pantalla y puertos |
| 04 | [04-vexos.md](04-vexos.md) | Interfaz de VEXos y competencia |
| 05 | [05-comunicacion.md](05-comunicacion.md) | USB, radio, controller y Smart Ports |
| 06 | [06-dispositivos.md](06-dispositivos.md) | Motores 11W y 5.5W, sensores y ADI |
| 07 | [07-prior-art.md](07-prior-art.md) | vex-v5-qemu, vex-sdk-mock, VEXcode VR |
| 08 | [08-lemlib-ezt.md](08-lemlib-ezt.md) | APIs que necesitan LemLib y EZ-Template |
| 09 | [09-toolchain-wasm.md](09-toolchain-wasm.md) | Compilador, Asyncify/JSPI, preempción y LVGL |
| 10 | [10-legal.md](10-legal.md) | Licencias y marcas |

## Conclusiones que afectan al diseño
1. **El ABI del Engine son las funciones `vex*` del SDK.** PROS (≈200 funciones), VEXcode y vexide se apoyan en ellas, y vex-v5-qemu valida este enfoque. → [02](02-vex-sdk-abi.md), [07](07-prior-art.md)
2. **El Handler PROS puede ser el propio código de PROS.** `src/devices/*` es una envoltura fina de `vex*`, así que se compila tal cual (MPL-2.0) y solo se escribe el Engine. Se obtienen gratis `errno`, `PROS_ERR`, los puertos negativos y la detección de tipo. → [01](01-pros-kernel.md)
3. **Se puede usar el FreeRTOS real de PROS en Wasm** con un port propio basado en Asyncify, con el tick entregado por `vexSystemTimerReinitForRtos`. El Engine no tendría que reimplementar el planificador, y las prioridades, la herencia de prioridad en mutex, las notificaciones y los timers serían idénticos a los reales. → [01](01-pros-kernel.md), [09](09-toolchain-wasm.md)
4. **Tiempos reales:** tick de 1 ms con *time slicing*; el daemon de PROS corre cada 2 ms; los motores y sensores se actualizan cada 10 ms (5 ms como mínimo configurable). → [01](01-pros-kernel.md), [05](05-comunicacion.md)
5. **Pantalla:** el panel es de 480×272, pero **el usuario dibuja en 480×240** por debajo de una barra de VEXos de 32 px, y el touch también usa coordenadas de usuario. → [03](03-v5-brain-hardware.md)
6. **Competencia:** el programa solo ve `vexCompetitionStatus()`. El daemon de PROS **borra y recrea** la tarea de competición en cada cambio. Partido: 15 s + 1:45; Skills: 60 s. → [01](01-pros-kernel.md), [04](04-vexos.md)
7. **Motor:** no es un modelo DC lineal. Tiene un límite de corriente de 2.5 A, velocidad limitada por software, un PID interno de 10 ms y reducción térmica en 4 niveles. Encoders de 1800, 900 y 300 ticks por vuelta. El de 5.5W va fijo a 200 rpm con 0.5 N·m. → [06](06-dispositivos.md)
8. **EZ-Template necesita LLEMU, y LLEMU necesita LVGL 8.3.** LVGL no puede esperar más allá de v0.4. LemLib y EZ-Template no usan excepciones. → [08](08-lemlib-ezt.md)
9. **Toolchain:** `@yowasp/clang` (LLVM 22) sigue siendo el candidato principal, aunque solo está documentado para Node. Hay que hacer el spike con browsercc y Wasmer. Se compila con `-fno-exceptions`. → [09](09-toolchain-wasm.md)
10. **Un `while(true)` sin `delay`** puede ceder si se instrumentan los bucles con un pass de Binaryen. Queda por medir el coste. → [09](09-toolchain-wasm.md)
11. **Licencias:** `handler-pros` debe ser MPL-2.0 y `libv5rts` (propietario) no se toca. Hace falta un aviso de no afiliación y no usar logos de VEX. → [10](10-legal.md)

## Cambios propuestos a `PLAN.md` (pendientes de aprobación, no aplicados)
| Sección | Cambio |
|---|---|
| §1 Engine/ABI | Definir el ABI como **los mismos nombres y semántica de `vex*`** (módulo de import `"vex"`), en vez de "imitar"; `vemu_sdk.h` solo se aparta en las funciones con `va_list` |
| §1 Handler PROS | "**Reutilizar** `src/devices`, `src/system/system_daemon.c` y `ser_driver.c` de PROS (MPL-2.0)" en lugar de "implementación propia de la API C" |
| §1 Multitarea | Sustituir "planificador del Engine en TS" por "**FreeRTOS de PROS compilado a Wasm con un port Asyncify**; el Engine aporta el tiempo virtual, el tick y el cambio de pila". Añadir el pass opcional de cesión en bucles |
| §1 Reloj | Precisar: tick de 1 ms, daemon de 2 ms, dispositivos cada 10 ms |
| §4 v0.3 | El criterio de aceptación pasa a incluir la herencia de prioridad y el *time slicing* entre tareas de igual prioridad |
| §4 v0.4 | El framebuffer es de 480×272 con barra de 32 px; las API de usuario usan 480×240 desplazado; LLEMU entra en el alcance (lo necesita EZ-Template) |
| §4 v0.5 | Modelo de motor según [06](06-dispositivos.md): límite de corriente, límite de velocidad, PID de 10 ms y reducción térmica; 5.5W fijo a 200 rpm y 0.5 N·m |
| §5 v0.1 | Criterio táctil: las coordenadas **de usuario** van de (0,0) a (479,239), y las del panel hasta (479,271) |
| §6 Riesgos | Añadir el coste de Asyncify con instrumentación de bucles, y que la documentación de `@yowasp/clang` solo cubre Node |

## Lagunas que siguen abiertas
- Curvas de par y velocidad medidas del motor y temperaturas en °C de la reducción térmica (el foro dio 403).
- Tasas de datos por defecto de los sensores y tasa de paquetes del controller.
- Aspecto exacto de las pantallas de Devices de VEXos (hacen falta capturas de referencia).
- Manual vigente de V5RC Override (dio 403; los tiempos coinciden en fuentes secundarias).
