# 05 · Comunicación: USB, radio, controller y Smart Ports

## Resumen
El Brain se comunica por cuatro vías:
- **USB CDC** con el PC: subida de programas y terminal.
- **Radio VEXnet 3.0 o Bluetooth** con el controller y el control de campo.
- **RS-485** con los Smart Ports.
- **Cable de 3 hilos** con los dispositivos ADI.

Para Vemu solo importa el **comportamiento que ve el programa del usuario**: latencias, tasas de actualización, límites de tasa y la salida estándar. El transporte en sí no se simula.

## USB (PC ⇄ Brain)
- **Identificadores USB:** VID `0x2888`; PID `0x0501` (Brain) y `0x0503` (Controller); 115200 baudios en el canal serie ([docs de vex-cdc / vex-v5-serial](https://docs.rs/vex-v5-serial), [vex-cdc](https://docs.rs/vex-cdc/0.0.5/vex_cdc)).
- **Implementaciones abiertas del protocolo:** `vex-cdc` y `vex-v5-serial` de vexide, derivadas de **pros-cli** y de la ingeniería inversa *v5-serial-protocol* ([lib.rs](https://lib.rs/crates/vex-v5-serial)). Se usan para subir programas, gestionar archivos y abrir la terminal.
- **Salida del usuario:** PROS escribe en el canal *user* con streams codificados en COBS (`sout`, `serr`…). `pros terminal` los decodifica (ver [01](01-pros-kernel.md)).

## Controller ⇄ Brain
- **Transporte:** radio VEXnet 3.0 o Bluetooth 4.2, o un cable *tethered* (Smart Cable). Todo el tráfico inalámbrico, incluido el control de competencia, pasa por la V5 Robot Radio ([KB V5 Radio](https://kb.vex.com/hc/en-us/articles/360061110671-Understanding-the-V5-Robot-Radio)).
- **Controller** ([KB V5 Controller](https://kb.vex.com/hc/en-us/articles/360060527672-Understanding-the-V5-Controller)):
  - 2 joysticks y 12 botones: L1, L2, R1, R2, Up, Down, Left, Right, X, B, Y y A.
  - LCD monocromo de 128×64 con **hasta 3 líneas de texto**.
  - Motor de vibración (rumble) y batería de ion de litio.
  - Descarga y depuración inalámbrica a 200 kbps.
- **Rangos** ([PROS controller tutorial](https://pros.cs.purdue.edu/v5/tutorials/topical/controller.html)): los ejes analógicos van de −127 a 127 y los botones digitales valen 0 o 1.
- **Escrituras al LCD:** se aplica un límite de tasa. PROS espera 55 ms entre líneas en `controller_clear`, lo que sugiere un límite práctico de unos 50 ms por actualización. Más rápido, los mensajes se pierden.
- **Tasa de actualización del controller:** VEX no la publica. Por convención de la comunidad se usan bucles de 10–20 ms.

## Smart Ports
- RS-485, gestionados por la FPGA y los Cortex-M0 de VEXos.
- El SDK expone el estado más reciente de cada dispositivo. `vexDeviceGetTimestamp(dev)` da la marca de tiempo de la última actualización.
- **Motores:** el PID interno corre cada **10 ms** ([KB motor 11W](https://kb.vex.com/hc/en-us/articles/360044325872-Understanding-V5-Smart-Motor-Performance)). Un `*Set` tiene efecto en el siguiente ciclo y un `*Get` devuelve la última muestra.
- **Sensores:** la tasa de datos es configurable (`vexDeviceImuDataRateSet`, `vexDeviceAbsEncDataRateSet`). PROS permite bajar hasta 5 ms (`IMU_MINIMUM_DATA_RATE` y `ROTATION_MINIMUM_DATA_RATE` = 5); el valor por defecto se supone de 10 ms.

## VEXlink (radio entre robots)
Se usa a través de `vexDeviceGenericRadio*` (`pros::Link`). Queda fuera del alcance de v1.0, pero el ABI ya lo contempla.

## Implicaciones para Vemu
1. **No se emula USB ni COBS.** `write(1|2)` va directo a la consola de la UI, con colores por stream.
2. **Latencia de los dispositivos:** el Engine actualiza el estado de los motores y sensores **cada 10 ms de tiempo virtual** (5 ms si el usuario pide esa tasa). Los `*Set` se guardan y se aplican en el siguiente paso. Así se reproduce la latencia real que afecta al ajuste de un PID.
3. **Controller virtual:**
   - Los valores se muestrean cada 10 ms.
   - El LCD de 3 líneas tiene un límite de tasa de unos 50 ms, y las escrituras más rápidas se descartan como en el real.
   - Rumble con un patrón de `.`, `-` y espacio, que se puede mostrar visualmente y con la Gamepad API (`vibrationActuator`).
4. **Estado de conexión:** el panel debe permitir simular *Offline*, *Tethered* y *VEXnet* (`vexControllerConnectionStatusGet`).

## Preguntas abiertas
- La tasa real de paquetes del controller por VEXnet. Si se encuentra un dato fiable de la comunidad, se ajusta el muestreo.
- La latencia real de VEXnet: no se simula por ahora.
