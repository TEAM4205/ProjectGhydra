# 04 · VEXos: interfaz del Brain y competencia

## Resumen
VEXos es el firmware cerrado del Brain. Para Vemu interesan tres cosas: **(a)** su interfaz (Home, Programs, Devices y Settings), **(b)** cómo presenta un programa en ejecución y **(c)** cómo comunica el estado de competencia. Su implementación interna no es pública y no se le aplica ingeniería inversa; solo se usan fuentes públicas.

## Interfaz del sistema
- **Encendido:** se mantiene pulsado el botón Home ([KB Start Screen](https://kb.vex.com/hc/en-us/articles/360035951731-Using-the-Start-Screen-on-the-V5-Brain)).
- **Pantalla Home:**
  - Carpeta de usuario ("Programs" en algunas versiones) con los **8 slots** ([KB Running User Programs](https://kb.vex.com/hc/en-us/articles/360035590812-Running-User-Programs-with-the-V5-Brain)).
  - **Devices**, **Settings** y el programa integrado **Drive**.
  - Programas integrados de VEX, *wiring lists*, *program controls* y prácticas de partido ([KB Using the V5 Brain UI](https://kb.vex.com/hc/en-us/articles/360044287712-Using-the-V5-Robot-Brain-User-Interface)).
- **Settings:**
  - Opciones visibles: Language, Start at Home, Backlight (porcentaje), Theme (Dark), Rotation, Radio (VEXnet o Bluetooth).
  - Opciones de sistema: Reset settings, Delete programs, Regulatory.
  - Fuente: KB Start Screen.
- **Devices** ([KB Devices Screen](https://kb.vex.com/hc/en-us/articles/360035590752-Viewing-the-Devices-Screen-on-the-V5-Brain)):
  - Muestra los puertos 1–21 con el icono del dispositivo conectado. Los dispositivos de 3 cables aparecen bajo un icono de triángulo.
  - Al tocar un icono se abre la pantalla de información de ese dispositivo.
  - La del Brain muestra Team Number, Event Log, Description, Unique ID, Current, USB, si hay tarjeta SD y la versión de VEXos.
  - VEX describe un *dashboard* para "cada sensor y dispositivo conectado", desde interruptores hasta motores y la batería ([KB Overview](https://kb.vex.com/hc/en-us/articles/360035953631-V5-Robot-Brain-Overview)).
  - La pantalla de la IMU muestra el giro por eje, la aceleración por eje, pitch, roll y heading ([KB Inertial Sensor](https://kb.vex.com/hc/en-us/articles/360037382272-Using-the-Inertial-Sensor-with-VEX-V5)).
  - La del Rotation Sensor tiene un "Set Zero" que persiste al apagar ([KB Rotation](https://kb.vex.com/hc/en-us/articles/360051368331-Using-the-V5-Rotation-Sensor)).
- **Programa en ejecución** (KB Running User Programs):
  - Si el programa dibuja en la pantalla, se ve su contenido.
  - Si no, aparecen arriba un botón **Stop**, un **temporizador** y un botón **Devices**, y debajo datos como Program State, Game Control, Battery Level, Brain Current y Game State.
  - Para salir se pulsa el botón físico Power/Back.
  - La barra superior de 32 px es de VEXos y el usuario no puede dibujar en ella (ver [03](03-v5-brain-hardware.md)).

## Competencia
- **Tiempos de partido (V5RC 2026-2027 "Override"):** **15 s de autónomo y 1:45 de driver control**. El driver continúa desde el estado del campo al terminar el autónomo, después de una cuenta atrás ([manual de Override](https://www.vexrobotics.com/override-manual), [CMU Robotics Academy](https://www.cmu.edu/roboticsacademy/news/cmra-news-2026/vex_resources_2026.html)). En VEX U, el autónomo de un partido Head-to-Head dura 30 s.
- **Skills:** Driver Skills y Autonomous Coding Skills duran **60 s**. El controller puede correr el programa con un temporizador de 1 minuto ([KB Skills on Controller](https://kb.vex.com/hc/en-us/articles/50685149640340-Running-a-Robot-Skills-Match-on-a-VEX-V5-Controller)).
- **Control de campo** ([KB Competition Field](https://kb.vex.com/hc/en-us/articles/360036168431-Connecting-to-the-VEX-V5-Competition-Field)):
  - El Field Control System decide cuándo empieza el autónomo y cuándo se pasa a driver.
  - El controller muestra un icono de pausa en Disabled, uno de código en Autonomous y uno de play en Driver.
  - La Field Control App hace una cuenta atrás de 3 s y deshabilita el robot al llegar a 0:00 ([KB Field Control](https://kb.vex.com/hc/en-us/articles/360044865591-Using-a-VEX-V5-Robot-Brain-for-Robot-Skills-Challenge-Field-Control)).
- **Lo que ve el programa:** solo el valor de `vexCompetitionStatus()`, con los bits DISABLED, AUTONOMOUS, CONNECTED y SYSTEM. El daemon de PROS reacciona a sus cambios cada 2 ms (ver [01](01-pros-kernel.md)).

## Implicaciones para Vemu
1. **v0.4: menús VEXos de Vemu.**
   - Se implementan Home (8 slots, aunque Vemu tendrá un solo programa: el proyecto actual), Devices (rejilla 1–21 más el icono ADI), el detalle por dispositivo y Settings (solo lo visual: tema y brillo).
   - Cuando corre un programa se muestran la barra de estado y la vista de Stop, temporizador y Devices.
   - El diseño debe ser **inspirado, no copiado**: sin iconos ni logos de VEX (ver [10](10-legal.md)).
2. **v0.6: pantallas de diagnóstico.** VEX no documenta las gráficas por dispositivo. Vemu diseña las suyas: series temporales de rpm, corriente, temperatura, par y potencia para los motores, y los ejes para la IMU. Así se cumple el requisito sin pretender ser una réplica exacta.
3. **v1.0: selector de competencia.** Es una máquina de estados en el Engine: Disabled → Autonomous (15 s) → Disabled → Driver (1:45) → Disabled, con el bit CONNECTED activo. También habrá modos Skills de 60 s. Lo único que cambia es el valor de `vexCompetitionStatus()`; el resto lo hace el daemon de PROS.

## Preguntas abiertas
- El aspecto visual exacto de las pantallas de Devices por tipo de dispositivo. Habrá que revisar el artículo [Troubleshooting V5 Smart Motors](https://kb.vex.com/hc/en-us/articles/14116035521812-Troubleshooting-VEX-V5-Smart-Motors) y [Viewing Values of 3-Wire Ports](https://kb.vex.com/hc/en-us/articles/360035590252-Viewing-Values-of-3-Wire-Ports-on-the-V5-Brain), que no se leyeron en esta ronda.
- El manual vigente de Override no se pudo descargar (HTTP 403). Los tiempos de 15 s y 1:45 coinciden en varias fuentes secundarias.
