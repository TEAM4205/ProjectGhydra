# 02 · Capa SDK del V5 (jump table): el ABI del Engine

> Fuentes principales:
> - [`vexide/vex-sdk`](https://github.com/vexide/vex-sdk) (MIT): paquetes `vex-sdk` (tipos), `vex-sdk-jumptable` (direcciones) y `vex-sdk-mock` (stubs).
> - [`vexide/vex-v5-qemu`](https://github.com/vexide/vex-v5-qemu) (MIT).
> - Llamadas `vex*` dentro de [`purduesigbots/pros`](https://github.com/purduesigbots/pros/tree/develop-pros-4/src).

## Resumen
- En el V5, los programas de usuario no hacen *syscalls*. **VEXos carga una tabla de punteros a función en `0x037FC000`**, 0x4000 bytes antes de la memoria del usuario, y cada función del SDK (`vexDeviceMotorVelocitySet`, `vexDisplayRectFill`…) es un salto a un desplazamiento fijo de esa tabla ([README de vex-v5-qemu](https://github.com/vexide/vex-v5-qemu#the-vexos-userspace), [`jumptable/src/lib.rs`](https://github.com/vexide/vex-sdk/blob/main/packages/vex-sdk-jumptable/src/lib.rs)).
- **PROS, VEXcode y vexide se apoyan en esta misma tabla**:
  - PROS a través de `libv5rts.a`, el SDK de partners de VEX.
  - VEXcode a través de su propio SDK.
  - vexide a través de `vex-sdk-jumptable`, que la reimplementa en código abierto.
- **Por eso la superficie de esta tabla es el ABI natural del Engine de Vemu**: si el Engine la implementa, cualquier handler funciona encima.
- Vemu **no necesita las direcciones**, porque en Wasm las funciones son *imports* por nombre. Sí necesita los **nombres, las firmas, los tipos y la semántica**.

## Familias de funciones (según los módulos de `vex-sdk`)
`abs_enc` (Rotation), `adi`, `ai_vision`, `arm`, `battery`, `competition`, `controller`, `device`, `display`, `distance`, `file`, `generic_radio`, `generic_serial`, `gps`, `imu`, `led`, `light_tower`, `magnet`, `motor`, `optical`, `pneumatic`, `range`, `serial`, `system`, `task`, `touch`, `vision`.

### Firmas clave (de `vex-sdk-jumptable/src/*.rs`)
```
// system / tiempo
vexSystemTimeGet() -> u32                      // ms
vexSystemHighResTimeGet() -> u64               // µs
vexSystemPowerupTimeGet() -> u64
vexSystemExitRequest()
vexSystemTimerReinitForRtos(priority, handler) // VEXos registra el tick de FreeRTOS
vexSystemWatchdogReinitRtos() / vexSystemWatchdogGet()
// tareas de VEXos (las usa VEXcode; PROS usa FreeRTOS)
vexTaskSleep(ms); vexTasksRun(); vexBackgroundProcessing()
// competencia
vexCompetitionStatus() -> u32                  // bits: DISABLED|AUTONOMOUS|CONNECTED|SYSTEM
// controller
vexControllerGet(id, index) -> i32
vexControllerConnectionStatusGet(id) -> V5_ControllerStatus
vexControllerTextSet(id, line, col, *buf) -> bool
// touch
vexTouchDataGet(*V5_TouchStatus) -> bool; vexTouchUserCallbackSet(cb)
// dispositivos
vexDevicesGetNumber(); vexDeviceGetByIndex(i) -> V5_DeviceT
vexDeviceGetStatus(*V5_DeviceType[]) -> i32   // tipo conectado por puerto
vexDeviceGetTimestamp(dev) -> i32
// display (desplazamientos 0x640..0x7a8)
vexDisplayForegroundColor(u32) / BackgroundColor / Erase / Scroll / ScrollRect / CopyRect /
PixelSet / LineDraw / RectDraw / RectFill / CircleDraw / CircleFill / *Clear /
VString / VStringAt / VSmallStringAt / VBigString... / TextSize / FontNamedSet /
StringWidthGet / StringHeightGet / Render(vsyncWait, runScheduler) / DoubleBufferDisable
vexImageBmpRead / vexImagePngRead
```

### Enumeraciones (de `vex-sdk/src/*.rs`)
- **`V5_DeviceType`:**

  | Valor | Tipo |
  |---|---|
  | 0 | NoSensor |
  | 2 | Motor |
  | 3 | Led |
  | 4 | AbsEnc (Rotation) |
  | 5 | CrMotor |
  | 6 | Imu |
  | 7 | Distance |
  | 8 | Radio |
  | 9 | Tether |
  | 10 | Brain |
  | 11 | Vision |
  | 12 | Adi (expansor de 3 cables) |
  | 16 | Optical |
  | 17 | Magnet |
  | 20 | Gps |
  | 26 | AiCamera |
  | 27 | LightTower |
  | 28 | Arm |
  | 29 | AiVision |
  | 30 | Pneumatic |
  | 31 | **MC55 (motor de 5.5W)** |
  | 0x40 | Bumper |
  | 0x46 | Gyro |
  | 0x47 | Sonar |
  | 128 | GenericSensor |
  | 129 | GenericSerial |
  | 255 | Undefined |

- **Motor:**
  - `V5MotorBrakeMode`: Coast = 0, Brake = 1, Hold = 2.
  - `V5MotorGearset`: `_36` = 0 (100 rpm), `_18` = 1 (200 rpm), `_06` = 2 (600 rpm).
  - `V5MotorEncoderUnits`: Degrees = 0, Rotations = 1, Counts = 2.
  - `V5MotorControlMode`: OFF, BRAKE, HOLD, SERVO, PROFILE, VELOCITY.
- **Controller:**
  - Ids: Master = 0, Partner = 1.
  - `V5_ControllerStatus`: Offline = 0, Tethered = 1, Vexnet = 2.
  - Índices de `vexControllerGet`: `AnaLeftX` = 0, `AnaLeftY` = 1, `AnaRightX` = 2, `AnaRightY` = 3, `Button5U/5D` (L1/L2) = 6/7, `6U/6D` (R1/R2) = 8/9, `7U/7D/7L/7R` (Up/Down/Left/Right) = 10–13, `8U/8D/8L/8R` (X/B/Y/A) = 14–17, `SEL` = 18, `BatteryLevel` = 19, `ButtonAll` = 20, `Flags` = 21, `BatteryCapacity` = 22.
- **Touch:** Release = 0, Press = 1, PressAuto = 2.

## Funciones `vex*` que usa PROS 4.2.3 (≈200)
Lista obtenida con un `grep` sobre `src/` de PROS. Es la **lista mínima que debe implementar el Engine** para correr PROS completo.

- **System:** `vexSystemHighResTimeGet` `vexSystemExitRequest` `vexSystemLinkAddrGet` `vexSystemVersion` `vexSystemTimerReinitForRtos` `vexSystemTimerStop` `vexSystemTimerClearInterrupt` `vexSystemWatchdogReinitRtos` `vexSystemApplicationIRQHandler` `vexSystemBoot` `vexSystemFIQInterrupt`, además de `vexStartup`, `vexBackgroundProcessing` y `vexCompetitionStatus`. Las funciones de IRQ y boot son específicas de ARM y en Wasm no hacen nada.
- **Serial (USB):** `vexSerialWriteBuffer` `vexSerialWriteFree` `vexSerialReadChar`
- **Battery:** `vexBatteryVoltageGet` `vexBatteryCurrentGet` `vexBatteryCapacityGet` `vexBatteryTemperatureGet`
- **Controller:** `vexControllerGet` `vexControllerConnectionStatusGet` `vexControllerTextSet`
- **Touch:** `vexTouchDataGet`
- **Device:** `vexDeviceGetByIndex` `vexDeviceGetStatus`
- **Motor (36):** `vexDeviceMotor` + {`VoltageSet/Get`, `VoltageLimitSet/Get`, `VelocitySet/Get`, `VelocityUpdate`, `ActualVelocityGet`, `AbsoluteTargetSet`, `RelativeTargetSet`, `TargetGet`, `PositionGet/Set/Reset/RawGet`, `CurrentGet`, `CurrentLimitSet/Get`, `CurrentLimitFlagGet`, `PowerGet`, `TorqueGet`, `EfficiencyGet`, `TemperatureGet`, `OverTempFlagGet`, `FaultsGet`, `FlagsGet`, `DirectionGet`, `BrakeModeSet/Get`, `GearingSet/Get`, `EncoderUnitsSet/Get`, `ReverseFlagSet/Get`, `TypeGet`}
- **IMU:** `vexDeviceImu` + {`Reset`, `StatusGet`, `HeadingGet`, `DegreesGet`, `AttitudeGet`, `RawGyroGet`, `RawAccelGet`, `DataRateSet`}
- **Rotation (AbsEnc):** `vexDeviceAbsEnc` + {`Reset`, `PositionGet/Set`, `AngleGet`, `VelocityGet`, `ReverseFlagGet/Set`, `StatusGet`, `DataRateSet`}
- **Distance:** `vexDeviceDistance` + {`DistanceGet`, `ConfidenceGet`, `ObjectSizeGet`, `ObjectVelocityGet`, `StatusGet`}
- **Optical:** `vexDeviceOptical` + {`HueGet`, `SatGet`, `BrightnessGet`, `ProximityGet`, `RgbGet`, `RawGet`, `LedPwmGet/Set`, `IntegrationTimeGet/Set`, `GestureEnable/Disable/Get`}
- **ADI:** `vexDeviceAdi` + {`PortConfigSet/Get`, `ValueSet/Get`, `AddrLedSet`}
- **GPS (10), Vision (12), AI Vision (13), GenericSerial y GenericRadio (16, para VEXlink):** se implementan en versiones posteriores o como stubs.
- **Display (29):** `vexDisplay` + {`ForegroundColor(Get)`, `BackgroundColor(Get)`, `Erase`, `Scroll`, `ScrollRect`, `CopyRect`, `PixelSet/Clear`, `LineDraw/Clear`, `RectDraw/Fill/Clear`, `CircleDraw/Fill/Clear`, `String`, `CenteredString`, `Printf`, `VString`, `VStringAt`, `VSmallStringAt`, `VBigString(At)`, `VCenteredString`, `VBigCenteredString`}
- **File (13, microSD):** `vexFile` + {`MountSD`, `DriveStatus`, `Open`, `OpenWrite`, `OpenCreate`, `Read`, `Write`, `Seek`, `Tell`, `Size`, `Sync`, `Close`, `DirectoryGet`}

## Puntos delicados del ABI
- **`va_list`:** las variantes `vexDisplayV*` reciben un `va_list`. En Wasm conviene formatear la cadena en el lado C (con `vsnprintf` de wasi-libc) y pasar al Engine solo la cadena ya formateada (`vemu_display_string_at(x, y, ptr, len, size)`). Es el único sitio donde `vemu_sdk.h` se aparta de la firma original.
- **`V5_DeviceT`** es un puntero opaco a una estructura interna de VEXos. En Vemu será un índice o *handle* entero, y el Handler nunca lo desreferencia.
- **Punteros de salida** (`vexDeviceImuAttitudeGet(dev, *V5_ImuAttitude)`, `vexTouchDataGet(*status)`): el Engine escribe directamente en la memoria lineal del Wasm, a través de un `DataView` sobre `memory.buffer`.
- **Callbacks** (`vexTouchUserCallbackSet`): se llaman mediante la tabla de funciones de Wasm (`__indirect_function_table`).

## Implicaciones para Vemu
1. `packages/abi/vemu_sdk.h` **declara las funciones con los mismos nombres y semántica** que `vex-sdk` (por ejemplo `vexDeviceMotorVelocitySet`), como imports de Wasm en el módulo `"vex"`. No hay que copiar el `v5_api.h` propietario: la referencia es el crate MIT de vexide.
2. **Orden de implementación por versión:**
   - v0.3: system, tiempo, task y serial.
   - v0.4: display y touch.
   - v0.5: device, motor, controller, competition y battery.
   - v0.6: imu, abs_enc, distance, optical y adi.
   - Más adelante: gps, vision y file.
3. Un futuro **handler-vexide** solo necesitaría enlazar `vex-sdk` contra estos imports. `vex-sdk-mock` muestra que vexide ya contempla targets que no son VEXos.

## Preguntas abiertas
- Las unidades exactas de cada getter. Por ejemplo, `vexDeviceMotorCurrentGet` devuelve mA y `vexDeviceAbsEncPositionGet` centigrados; hay que confirmarlo leyendo cada `vdml_*.c` de PROS cuando se implemente cada dispositivo.
- La semántica de `vexDisplayRender` y del doble buffer cuando PROS o LVGL dibujan (ver [04-vexos.md](04-vexos.md)).
