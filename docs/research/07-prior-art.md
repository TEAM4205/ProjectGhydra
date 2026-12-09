# 07 · Simuladores existentes (prior art)

## vex-v5-qemu (vexide), MIT
Repo: <https://github.com/vexide/vex-v5-qemu>. Último push: abril de 2026.

**Cómo funciona:**
- Emula **CPU1** (la CPU del usuario) en QEMU, con la máquina `xilinx-zynq-a9`.
- Un "kernel" propio en Rust arranca el chip como lo hace VEXos:
  - instala la tabla de vectores,
  - habilita la FPU,
  - configura `XScuTimer`, `XScuWdt` y `XScuGic`,
  - **carga su propia jump table en `0x037FC000`**.
- La mayoría de las funciones del SDK son *stubs* que devuelven 0; por ejemplo, `vexDeviceMotorVelocitySet` no hace nada.
- **Corre binarios reales de PROS** (monolíticos y *hot/cold*) y de vexide, con FreeRTOS auténtico: los hooks de RTOS (`vexSystemTimerReinitForRtos`…) se reimplementan con el SDK de Xilinx.
- La comunicación entre el programa simulado y el host va por el UART emulado.
- El host (`packages/host`) modela el Brain, la batería, el display, el touch, los Smart Ports y un Distance Sensor.
- El cliente es de escritorio (Tauri con Svelte), con un editor de nodos para conectar dispositivos (`SmartPortHandle`, `AdiEdge`, `DraggableDevice`), más una CLI.
- Planean usar el [Vexide Simulator Protocol](https://github.com/vexide/simulator-protocol) para la física.
- Display: 480×272 con `HEADER_HEIGHT = 32` y el color de cabecera `0x0099CC` (`packages/display/src/lib.rs`).

**Lecciones para Vemu:**
1. Confirma la tesis de [02](02-vex-sdk-abi.md): **la jump table es la frontera correcta** entre el simulador y el código del usuario.
2. Su fidelidad es máxima (binario ARM real), pero necesita QEMU, Rust y una app de escritorio. **No es 100% web** y su física es casi nula. Vemu cambia la ejecución ARM por Wasm a cambio de funcionar en el navegador, compilar al instante y tener física.
3. Referencias útiles: el renderizado del display (`packages/display`), la idea de un panel de dispositivos en forma de grafo y la lista de stubs por familia (`packages/kernel/src/sdk/*.rs`), que sirve de checklist.

## vex-sdk-mock (vexide), MIT
Es una implementación vacía del SDK para correr programas de vexide en el host, sin VEXos ([`packages/vex-sdk-mock`](https://github.com/vexide/vex-sdk/tree/main/packages/vex-sdk-mock)). Sirve de **checklist de las firmas** y de punto de partida para un futuro `handler-vexide`, compilando vexide a `wasm32` contra los imports de Vemu.

## VEXcode VR (VEX, oficial)
Es un simulador web oficial de VEX, con bloques y Python sobre robots y campos virtuales propios. **No ejecuta código PROS ni C++ del usuario** y no emula el Brain V5. No se investigó a fondo en esta ronda. Su relevancia para Vemu es solo como referencia de experiencia de usuario en la parte de bloques, para una fase futura.

## Otras búsquedas
No se encontró un simulador web que **compile PROS C++ en el navegador** y simule el Brain y la física. Ese hueco es el que ocupa Vemu. La búsqueda fue limitada: queda pendiente revisar GitHub con los términos "pros simulator", "v5 simulator wasm" y "vex sim".

## Alternativa descartada (por ahora): ejecutar binarios ARM en el navegador
Se podría emular un ARMv7 en JavaScript o Wasm (al estilo de unicorn.js) para correr el `.bin` real de PROS, como hace vex-v5-qemu. Ventaja: fidelidad total, incluido FreeRTOS. Desventajas:
- Compilar a ARM en el navegador exige un clang con el backend ARM, más grande.
- Hay que cargar `libpros.a` en ARM.
- El rendimiento es menor.
- No da los beneficios de Wasm: depuración sencilla e integración con el Engine en TypeScript.

**Se mantiene Wasm.** Se reconsideraría solo si la fidelidad de Wasm resultara insuficiente.
