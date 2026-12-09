# 03 · Hardware del V5 Brain

## Resumen
El V5 Brain se basa en un SoC **Xilinx Zynq** con dos Cortex-A9 y una FPGA. Uno de los núcleos ejecuta VEXos y el otro **ejecuta el programa del usuario**. Tiene una pantalla táctil de **480×272** píxeles, de la que el usuario dibuja en **480×240**, por debajo de una barra de estado de 32 px. Tiene 21 Smart Ports, 8 puertos de 3 cables y 8 slots de programa.

## Datos técnicos
| Concepto | Valor | Fuente |
|---|---|---|
| Procesadores | VEXos: 1× Cortex-A9 a 667 MHz, 2× Cortex-M0 a 32 MHz y una FPGA. Usuario: 1× Cortex-A9 (1333 MIPS). La FPGA gestiona los Smart Ports y la pantalla | [KB Understanding the V5 Robot Brain](https://kb.vex.com/hc/en-us/articles/360060662352-Understanding-the-V5-Robot-Brain) |
| SoC | Xilinx Zynq zc7020, 2× Cortex-A9; el usuario corre en CPU1 | [vex-v5-qemu README](https://github.com/vexide/vex-v5-qemu) |
| RAM / Flash | 128 MB / 32 MB | KB Understanding the V5 Robot Brain |
| Memoria del usuario | Código *cold* en `0x03800000` (≈19 MB), heap en `0x04A00000` y código *hot* en `0x07800000` (≈8 MB). La jump table está en `0x037FC000` | `[pros]/firmware/v5.ld`, vex-v5-qemu |
| Pantalla | 4.25", 480×272, 65 k colores (RGB565 en el panel), táctil | KB Understanding the V5 Robot Brain, [KB Using the V5 Brain UI](https://kb.vex.com/hc/en-us/articles/360044287712-Using-the-V5-Robot-Brain-User-Interface) |
| Refresco | La FPGA refresca a 60 Hz; el usuario dibuja en memoria con doble buffer | [KB V5 Robot Brain Overview](https://kb.vex.com/hc/en-us/articles/360035953631-V5-Robot-Brain-Overview) |
| **Área de dibujo del usuario** | **480×240**, de (0,0) arriba a la izquierda a (479,239). El touch reporta x de 0 a 479 e y de 0 a 239 | [api.vex.com Brain/Screen](https://api.vex.com/v5/home/cpp/Brain/Screen.html) |
| Barra de estado | **32 px** de alto, color de fondo `0x0099CC`; la pantalla total es de 480×272 | [vex-v5-qemu `packages/display/src/lib.rs`](https://github.com/vexide/vex-v5-qemu/blob/main/packages/display/src/lib.rs) (`HEADER_HEIGHT = 32`) |
| Smart Ports | 21: 20 en dos filas al frente y 1 en el lateral; RS-485; detección automática del dispositivo | KB Understanding the V5 Robot Brain |
| Puertos de 3 cables (ADI) | 8, de la A a la H. Funcionan como entrada analógica o digital, salida digital, servo o motor legacy, solenoide neumático o LED. Un expansor añade 8 más y ocupa un Smart Port | KB Understanding the V5 Robot Brain, [KB 3-Wire DI/DO](https://kb.vex.com/hc/en-us/articles/4402846880788-Using-3-Wire-Digital-In-Digital-Out-Devices) |
| Entrada analógica ADI | 12 bits, de 0 a 4095 para 0 a 5 V; PROS calibra durante 0.5 s con muestreo a 1 ms | `[pros]/include/pros/adi.h` |
| Salida digital ADI | 5 V en alto y 0 V en bajo | KB 3-Wire DI/DO |
| Batería | 12.8 V nominales; los motores reciben potencia completa aunque la batería esté baja | KB Understanding the V5 Robot Brain, [KB motor 11W](https://kb.vex.com/hc/en-us/articles/360044325872-Understanding-V5-Smart-Motor-Performance) |
| USB / microSD | USB 2.0 HS; microSD de hasta 16 GB en FAT32 | KB Understanding the V5 Robot Brain |
| Slots de programa | 8 | ídem |
| Inalámbrico | VEXnet 3.0 y Bluetooth 4.2, a través de la V5 Robot Radio | ídem, [KB V5 Radio](https://kb.vex.com/hc/en-us/articles/360061110671-Understanding-the-V5-Robot-Radio) |
| Tamaño y peso | 4.0"×5.5"×1.3", 285 g | ídem |

## Implicaciones para Vemu
1. **Corrección a `PLAN.md`:** el framebuffer físico es de 480×272, pero **la API del usuario dibuja en 480×240 con y=0 justo debajo de la barra**. El Engine debe guardar el framebuffer de 480×272, desplazar 32 px las coordenadas que llegan de `vexDisplay*`, y dibujar la barra de VEXos (nombre del programa, tiempo y batería) en las filas 0–31. El touch del usuario también tiene que restar 32. Los criterios de v0.1 ("(479,271)") deben aclarar si se habla de coordenadas del panel o del usuario.
2. **Formato de color:** las funciones del SDK reciben `0x00RRGGBB` y el panel tiene 65 k colores. Se renderiza en RGBA, y la cuantización a RGB565 es opcional y solo serviría para imitar el aspecto exacto.
3. **Memoria:** el límite de unos 8 MB para el código *hot* y el heap de PROS pueden imitarse limitando `memory.maximum` en Wasm. Es opcional.
4. **Batería simulada:** un valor de 12.8 V con caída lenta. No afecta a la potencia de los motores, según VEX.

## Preguntas abiertas
- Si el panel es táctil capacitivo o resistivo. Solo importaría para un posible gesto multitáctil, que no se usa.
- El contenido exacto de la barra de estado mientras corre un programa (fuente, iconos). Se resolverá con capturas o fotos de referencia al llegar a v0.4.
