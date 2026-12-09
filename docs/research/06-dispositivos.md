# 06 · Dispositivos: especificaciones y comportamiento

> Todas las cifras se toman de páginas de VEX (kb.vex.com) o de las cabeceras de PROS. Las cifras que son cálculos propios se marcan con **(cálculo)**. Las páginas vexrobotics.com/276-4840 y el hilo del VEX Forum con curvas medidas devolvieron **HTTP 403** y no se usaron.

## Smart Motor 11W (276-4840)
Fuentes: [KB 11W Performance](https://kb.vex.com/hc/en-us/articles/360044325872-Understanding-V5-Smart-Motor-Performance), [KB Understanding V5 Smart Motors](https://kb.vex.com/hc/en-us/articles/360060929971-Understanding-V5-Smart-Motors).

| Parámetro | Valor |
|---|---|
| Cartuchos | 36:1 → ~100 rpm (rojo), 18:1 → ~200 rpm (verde) y 6:1 → ~600 rpm (azul) |
| Par de bloqueo | **2.1 N·m con el cartucho de 100 rpm**. Para 200 y 600 rpm no se publica: con la proporción de engranajes serían 1.05 y 0.35 N·m **(cálculo)** |
| Potencia | 11 W de pico y 11 W continuos; la potencia se regula a ±1% |
| Corriente | Limitada a **2.5 A** en bloqueo |
| Velocidad máxima | **Limitada por software**: puede mantener la velocidad máxima bajo carga. El control PWM directo también respeta los límites de rpm, corriente y voltaje |
| Curva | "11W+ en el 30% del rango de velocidad"; las curvas caen a partir del 60% de las rpm máximas. Un modelo DC lineal de 2.1 N·m a 0 rpm solo da 5.5 W de pico, así que **el motor real no es lineal**: tiene un tramo de par limitado por corriente y otro de velocidad limitada por software **(cálculo)** |
| Temperatura | Hay un aviso cerca del límite. Después se reduce la corriente en 4 niveles: **50%, 25%, 12.5% y 0%**. No se publican las temperaturas en °C |
| Encoder | **1800 / 900 / 300 ticks por vuelta** (36:1 / 18:1 / 6:1); precisión de 0.02° |
| Control interno | Cortex-M0 con un **PID de 10 ms** de velocidad, posición y par, más *feedforward* y *motion planning*. Las ganancias no se publican |
| Batería baja | Mantiene el 100% de la potencia |
| Masa | 155 g |

**API de PROS:** `motor_move` (−127..127 → ±12000 mV), `move_voltage` (mV), `move_velocity` (rpm del cartucho), `move_absolute` y `move_relative` (posición con velocidad máxima), y los modos de freno coast, brake y hold. Los getters devuelven posición, velocidad real, corriente (mA), voltaje, potencia (W), par (N·m), eficiencia (%), temperatura (°C), flags y faults.

## Smart Motor 5.5W (276-4842)
Fuente: [KB 5.5W Performance](https://kb.vex.com/hc/en-us/articles/10002101702932-Understanding-V5-Smart-Motor-5-5W-Performance).

| Parámetro | Valor |
|---|---|
| Velocidad | **Fija en 200 rpm**; no admite cartuchos |
| Par de bloqueo | **0.5 N·m** |
| Potencia | 5.5 W |
| Corriente | Limitada a 2.5 A en bloqueo |
| Curva | Cae a partir de 120 rpm y termina en 200 rpm. Con un modelo lineal, el pico sería de unos 5.24 W **(cálculo)** |
| Encoder | 900 ticks por vuelta |
| Control | El mismo PID de 10 ms |
| Tipo SDK y PROS | `kDeviceTypeMC55MotorSensor` = 31; `E_MOTOR_TYPE_EXP` = 1 (el de 11W es `E_MOTOR_TYPE_V5` = 0) |

## Sensores
| Dispositivo | Datos | Fuente |
|---|---|---|
| **IMU (Inertial)** 276-4855 | Acelerómetro de 3 ejes hasta **4 g** y giroscopio de 3 ejes hasta **1000 °/s** (por encima, las lecturas son erróneas). **Calibración de unos 2 s** (el ejemplo de PROS imprime "about 2000 ms"). Se puede montar en 6 orientaciones y se re-referencia al calibrar. En reposo, los ejes horizontales leen 0 g y el vertical 1 g. Heading en [0, 360); rotation sin límite; pitch, roll y yaw en (−180, 180). Tasa de datos mínima de 5 ms | [KB Inertial](https://kb.vex.com/hc/en-us/articles/360037382272-Using-the-Inertial-Sensor-with-VEX-V5), `[pros]/include/pros/imu.h` |
| **Rotation** 276-6050 | Ángulo de 0 a 360° con 0.088° de precisión. PROS devuelve **centigrados**: ángulo de 0 a 36000, posición acumulada y velocidad en centigrados por segundo. Sensor de efecto Hall; el ángulo absoluto se conserva al apagar y el contador de vueltas no. Tiene flag de inversión. Tasa mínima de 5 ms | [KB Rotation](https://kb.vex.com/hc/en-us/articles/360051368331-Using-the-V5-Rotation-Sensor), `[pros]/include/pros/rotation.h` |
| **Distance** | De 20 a 2000 mm. Precisión de ±15 mm por debajo de 200 mm y del 5% por encima. Láser de clase 1 con campo de visión estrecho. También da la velocidad del objeto (m/s, positiva si se acerca), su tamaño (pequeño, mediano o grande) y un valor de confianza | [KB Distance](https://kb.vex.com/hc/en-us/articles/360050696511-Using-the-Distance-Sensor-with-VEX-V5) |
| **Optical** 276-7043 | Hue de 0 a 359°, saturación, brillo, RGB y gris. El color es fiable por debajo de 100 mm. Proximidad por IR reflejado. LED blanco con PWM. Gestos (en el SDK: `vexDeviceOpticalGesture*`) y tiempo de integración configurable | [KB Optical](https://kb.vex.com/hc/en-us/articles/360051005291-Using-the-V5-Optical-Sensor), [02](02-vex-sdk-abi.md) |
| **GPS** | X e Y en metros, con el origen en el centro del campo (unos ±1.8 m). Heading de 0 a 359.9 en sentido horario (la pantalla del Brain muestra de −180 a 180). Calidad de señal. Funciona leyendo el código del perímetro del campo | [KB GPS](https://kb.vex.com/hc/en-us/articles/360061932711-Using-the-GPS-Sensor-with-VEX-V5) |
| **ADI analógico** | 12 bits (0–4095 para 0–5 V). Calibración de 0.5 s y lectura de alta resolución (`_HR`, 16 bits) | `[pros]/include/pros/adi.h` |
| **ADI digital** | Entrada por umbral; salida de 5 V o 0 V para solenoides neumáticos y LEDs | [KB 3-Wire DI/DO](https://kb.vex.com/hc/en-us/articles/4402846880788-Using-3-Wire-Digital-In-Digital-Out-Devices) |
| **ADI encoder** (cuadratura) | Ocupa 2 puertos. Se usa el valor convencional de 360 ticks por vuelta, pendiente de confirmar en [KB Optical Shaft Encoder](https://kb.vex.com/hc/en-us/articles/360039512851-Optical-Shaft-Encoder-Sensors-for-VEX-V5) | — |
| **V5 Controller** | Ejes de −127 a 127 y 12 botones. LCD de 3 líneas. Rumble | ver [05](05-comunicacion.md) |

## Implicaciones para Vemu (modelo físico, v0.5–v0.8)
1. **Modelo de motor propuesto** **(cálculo; hay que validarlo)**:
   - El par es el menor de dos límites: el límite de corriente (con 2.5 A da el par de bloqueo) y el par de un motor DC, `k_t·(V − k_e·ω)/R`.
   - La velocidad se recorta al límite de software: 100, 200 o 600 rpm (200 en el de 5.5W).
   - El PID interno de velocidad y posición corre cada 10 ms con ganancias ajustadas a mano. `move_voltage` lo salta, pero sigue respetando los límites.
   - El modelo térmico es de primer orden, con los niveles de corriente 50/25/12.5/0%.
   - Todos los parámetros deben poder verse y editarse en el panel.
2. **Encoders:** se integra la posición del eje con la resolución de ticks de cada cartucho, para que haya cuantización realista en la odometría.
3. **IMU:**
   - Al calibrar, `is_calibrating` vale verdadero durante unos 2 s; mientras, las lecturas no son válidas.
   - Deriva y ruido opcionales, configurables.
   - Si el robot gira a más de 1000 °/s, la lectura se satura.
4. **Distance y Optical en la pista 2D:** se calculan por *raycast* contra las paredes y los objetos del campo, con el ruido de las especificaciones. En v0.6, sin pista, se controlan con sliders manuales.

## Preguntas abiertas
- Las curvas de par y velocidad reales medidas (el hilo del VEX Forum dio 403). Se puede buscar otra fuente comunitaria, como las wikis de Purdue SIGBots o BLRS.
- Las temperaturas en °C de cada nivel de reducción.
- Las tasas de datos por defecto de cada sensor.
