# 10 · Licencias y marcas

> No es asesoramiento legal; es un resumen técnico para tomar decisiones de diseño.

| Componente | Licencia | Obligación práctica para Vemu |
|---|---|---|
| PROS kernel (`purduesigbots/pros`) | **MPL-2.0** (con partes de FreeRTOS bajo MIT; ver `src/rtos/LICENSE`) ([LICENSE](https://github.com/purduesigbots/pros/blob/develop-pros-4/LICENSE)) | Copyleft **a nivel de archivo**: los archivos de PROS que se modifiquen deben seguir bajo MPL-2.0 y su código fuente debe estar disponible. Se pueden combinar con código propio bajo otra licencia. Hay que conservar los avisos de copyright |
| `libv5rts` (SDK de partners de VEX, submódulo privado) | Propietaria | **No se usa ni se copia.** El Engine reimplementa la semántica a partir de fuentes abiertas |
| vex-sdk, vex-v5-qemu (vexide) | MIT | Uso libre con atribución. Son la referencia de firmas y tipos |
| LemLib | MIT | Atribución si se distribuye como plantilla |
| EZ-Template | MPL-2.0 | Igual que PROS |
| pros-cli | MPL-2.0 | Solo como referencia |
| LVGL | MIT | Atribución |
| FreeRTOS | MIT | Atribución |

## Marcas
- "VEX", "V5", "VEXos" y "VEXcode" son marcas de VEX Robotics / Innovation First. Vemu debe:
  - mostrar un aviso del tipo "No afiliado ni respaldado por VEX Robotics", como hacen vexide y vex-v5-qemu;
  - **no usar logos, iconos ni artes de VEX**;
  - usar los nombres solo de forma descriptiva ("compatible con PROS para VEX V5").
- La réplica del Brain debe ser **genérica**: forma y distribución de puertos sí; logotipos y estilo gráfico exacto de los menús de VEXos, no.

## Implicaciones para Vemu
1. Vemu puede tener su propia licencia, por ejemplo MIT, si mantiene `packages/handler-pros` como **MPL-2.0** con los avisos originales de PROS y publica su código fuente.
2. Hay que añadir un `NOTICE` o `THIRD_PARTY.md` en el repositorio cuando se incorpore código de terceros (v0.3 en adelante).
3. Pendiente: revisar las guías públicas de uso de marcas de VEX antes de publicar.
