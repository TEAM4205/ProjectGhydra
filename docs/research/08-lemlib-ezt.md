# 08 · LemLib y EZ-Template (objetivo de v1.0)

> Método: se descargaron los `src/**/*.cpp` de ambos repos (rama por defecto, 2026-12-08) y se contaron con `grep` las APIs de PROS que usan.

| | LemLib | EZ-Template |
|---|---|---|
| Repo | [LemLib/LemLib](https://github.com/LemLib/LemLib) (rama `master`) | [EZ-Robotics/EZ-Template](https://github.com/EZ-Robotics/EZ-Template) (rama `main`) |
| Licencia | **MIT** | **MPL-2.0** |
| Distribución | Plantilla de PROS (`project.pros`, `Makefile` y un workflow `depot.yml` que la publica como *depot*) | Plantilla de PROS, con un proyecto de ejemplo |
| Archivos `.cpp` | 10 | 21 |
| Usa `throw`/`try` | No | No |

## APIs de PROS que usan
- **LemLib:**
  - `pros::millis`, `pros::delay`, `pros::Task` (y `notify_take`, `delay_until`, `get_state`, `E_TASK_STATE_*`).
  - `pros::c::competition_get_status`.
  - Motores mediante `move` y `brake`, sobre `pros::MotorGroup` o `AbstractMotor`.
  - Además, en sus cabeceras: `pros::Imu`, `pros::Rotation` y `pros::adi::Encoder` (*tracking wheels*), que no aparecen en el `grep` de los `.cpp` porque se llaman a través de punteros o referencias.
- **EZ-Template:**
  - Motores: `pros::Motor`/`MotorGroup` con `move_voltage`, `get_position`, `tare_position`, `set_brake_mode`, `set_current_limit`, `get_actual_velocity`, `get_current_draw`, `is_over_current` y `set_reversed`.
  - IMU: `get_rotation`, `set_rotation`, `is_calibrating`, `get_accel` y `set_data_rate`.
  - ADI: `pros::adi::DigitalIn` y `set_value` para la neumática.
  - Controller: `get_analog`, `get_digital`, `get_digital_new_press` y `set_text`.
  - Pantalla: **`pros::lcd`** (LLEMU: `initialize`, `set_text`, `register_btn`, `clear_line`, `shutdown`) y `pros::screen` (`set_pen`, `fill_rect`, `draw_rect`).
  - RTOS: `pros::Task`, `pros::delay` y `pros::millis`.

## Implicaciones para Vemu
1. Como el Handler reutiliza las fuentes de PROS (ver [01](01-pros-kernel.md)), **toda esta API queda cubierta automáticamente** en cuanto el Engine implemente las familias `vex*` correspondientes:
   - Motor, IMU y AbsEnc (Rotation): v0.5 y v0.6.
   - ADI: v0.6.
   - Display y touch: v0.4.
   - Controller: v0.5.
2. **LLEMU necesita LVGL**, porque en PROS 4 está construido sobre `liblvgl`. Por eso EZ-Template depende de que LVGL funcione desde v0.4.
3. **Compilación desde el código fuente:** se compilan los `src/` de las dos librerías junto al proyecto del usuario. Los `.a` que se publican en `firmware/` son ARM y no sirven. Para cargar la plantilla en Vemu, la opción más simple es importar su carpeta `src/` e `include/`, o bien descargarla del *depot* y extraer las fuentes.
4. **Estrategia de pruebas de v1.0:** compilar sus proyectos de ejemplo tal como están y ejecutar un autónomo de referencia en la pista 2D.

## Preguntas abiertas
- Si LemLib en su versión estable actual (0.5.x / 0.6.x) usa `pros::Imu` y `Rotation` directamente o a través de `AbstractMotor`. Hay que revisar sus cabeceras al llegar a v1.0.
- Licencias: hay que conservar los avisos de MIT y MPL al distribuir las plantillas dentro de Vemu (ver [10](10-legal.md)).
