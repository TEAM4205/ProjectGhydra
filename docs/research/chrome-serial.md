# VEX V5 Field Application Loader: análisis del código

Bundle webpack minificado que carga el firmware **Field Control 1.0.3b2** en un cerebro VEX V5 por USB, usando Web Serial desde Chrome.

---

## 1. Qué hace el código

1. **Verifica el navegador.** Exige Chrome (`window.chrome`). Si la versión es menor a 89 muestra una advertencia, porque necesita Web Serial.
2. **Conecta por USB.** Usa `navigator.serial.requestPort` con vendor ID `10376` (0x2888) y product IDs `1281` y `1283`. Abre el puerto a 115200 baudios.
3. **Descarga el firmware** por XHR desde su propia carpeta `resources/`:
   - `button_1` → `resources/field_1_0_3_2.bin` (nombre "FC Match")
   - `button_2` → `resources/field_skills_1_0_3_2.bin` (nombre "FC Skills")
   - `button_3` se elimina al cargar la página.
4. **Lo escribe en el cerebro** en el slot elegido en el menú desplegable, en paquetes de 228 bytes.
5. **Muestra el estado** en el botón: "Loading...", "Done" o "Error".

No envía datos a servidores externos.

### Componentes internos

| Clase | Función |
|---|---|
| `vexcdc` | Construye los paquetes del protocolo CDC/CDC2 |
| `vexcrc` | CRC8, CRC16 y CRC32 |
| `vexv5` | Lógica del cerebro: listar, escribir y borrar programas, ejecutar y detener, nombre y equipo, batería y radio, errores NACK |
| `vexinifile` | Genera el `.ini` de metadatos |
| Config final | Versión y rutas de los `.bin` |

---

## 2. Estructura de los paquetes

- **Cabecera PC → cerebro:** `C9 36 B8 47`
- **Cabecera cerebro → PC:** `AA 55`

**CDC simple**
```
C9 36 B8 47 | CMD
C9 36 B8 47 | CMD | LEN | DATOS...
```

**CDC2**
```
C9 36 B8 47 | CMD | EXT_CMD | LEN | DATOS... | CRC16_hi | CRC16_lo
```

- `LEN` ocupa 1 byte si los datos son menores a 128 bytes. Si no, ocupa 2 bytes: `(len>>8)|0x80` y `len&0xFF`.
- **CRC16:** polinomio `0x1021`, valor inicial 0, cubre todo lo anterior incluida la cabecera. Se envía big-endian.
- **CRC32:** polinomio `0x04C11DB7`. Se usa solo para el CRC del archivo en `FileInitialize`.
- Los enteros dentro de los datos son **little-endian**, salvo que se indique lo contrario.

---

## 3. Comandos CDC simples

| Función | CMD | Datos | Significado |
|---|---|---|---|
| `query1` | `0x21` | ninguno | Versiones de joystick, cerebro y bootloader (14 bytes) |
| `systemVersion` | `0xA4` | ninguno | Versión del sistema y hardware V1/V2 (12 bytes) |
| `playSlot(n)` | `0x67` | `[n]` | Ejecuta el slot n (método antiguo) |
| `stopProgram` | `0x68` | ninguno | Detiene el programa |
| `downloadExit` | `0x66` | ninguno | Termina una descarga (antiguo) |
| `flashErase(addr,size)` | `0x63` | addr u32 + size u16 (6 bytes) | Borra una región de flash |
| `flashWrite(addr,data)` | `0x64` | u16 (len+4), addr u32, data | Escribe en flash |
| `userProgramSlotsGet` | `0x78` | ninguno | Lee la tabla de slots (44 bytes) |
| `userProgramSlotsSet(slot,val)` | `0x79` | `[slot]` + val u32 | Escribe en la tabla de slots |
| `eraseCatalog` | `0x31` | `[0x01]` | Borra el catálogo (EEPROM) |

Definidos sin función propia: `USER_ENTER 0x60`, `USER_CATALOG 0x61`, `FLASH_READ 0x65`, `COMPONENT_GET 0x69`, `ACK 0x33`.

---

## 4. Comandos CDC2 de archivos (CMD `0x56`)

| Función | EXT | Datos | Significado |
|---|---|---|---|
| `FileControl(e,t)` | `0x10` | `[e, t]` | Control del sistema de archivos |
| `FileInitialize` | `0x11` | 52 bytes (ver 4.1) | Abre una transferencia |
| `FileExit(a)` | `0x12` | `[a]` | Cierra. `1`=ejecutar, `3`=detener, `0`=nada |
| `FileDataWrite(addr,data)` | `0x13` | addr u32 + datos | Escribe un bloque (228 bytes, relleno a múltiplo de 4) |
| `FileDataRead(addr,n)` | `0x14` | addr u32 + n u16 | Lee n bytes |
| `FileLinkFile(vid,opt,name)` | `0x15` | `[vid, opt]` + nombre (23 bytes) | Enlaza archivos |
| `FileDir(vid,opt)` | `0x16` | `[vid, opt]` | Cantidad de archivos del volumen |
| `FileDirEntry(i)` | `0x17` | `[i, 0]` | Entrada i del directorio |
| `FileLoadAndRun(vid,opt,name)` | `0x18` | `[vid, opt]` + nombre | Carga y ejecuta. `opt=0x80` y nombre `"null"` = detener |
| `FileMetadataGet(vid,opt,name)` | `0x19` | igual | Metadatos de un archivo |
| `FileMetadataSet(...)` | `0x1A` | 42 bytes (ver 4.2) | Cambia metadatos |
| `FileErase(vid,opt,name)` | `0x1B` | `[vid, opt]` + nombre | Borra. `opt=0x80` = borrar por nombre sin extensión |
| `FileUserStatus(vid,opt,name)` | `0x1C` | igual | Slot asignado y slot solicitado |

**Volúmenes (`vid`):** `1`=USER, `15`=SYS, `16/24/32/40/48/56`=DEV1 a DEV6, `64`=VEXVM, `240`=VEX.

### 4.1 Los 52 bytes de `FileInitialize`

| Bytes | Contenido |
|---|---|
| 0 | Función: `1`=guardar, `2`=leer |
| 1 | Destino: `0`=DDR, `1`=QSPI, `13/14/15`=flash A1/B1/B2 |
| 2 | `vid` |
| 3 | Opciones (`1`=sobrescribir) |
| 4-7 | Tamaño del archivo (u32) |
| 8-11 | Dirección de carga (u32). Por defecto `0x03800000` |
| 12-15 | CRC32 del archivo (u32) |
| 16-18 | Extensión de 3 letras (`gz` se convierte en `bin`) |
| 19 | Tipo extendido: 0 para `.ini`, 115 (`0x73`) para el `.bin` de este loader |
| 20-23 | Fecha, segundos desde J2000 (u32) |
| 24-27 | Versión del archivo (u32, por defecto 1) |
| 28-50 | Nombre (últimos 23 caracteres) |
| 51 | `0` |

Si el archivo supera 2 MB y el destino es QSPI, se cambia automáticamente a DDR.

### 4.2 Los 42 bytes de `FileMetadataSet`

| Bytes | Contenido |
|---|---|
| 0 | `vid` |
| 1 | Opciones |
| 2-5 y 6-9 | El mismo valor u32 escrito en ambos |
| 10-13 | Fecha J2000 (u32) |
| 14-17 | Versión (u32 **big-endian**) |
| 18-40 | Nombre (23 bytes) |

---

## 5. Comandos CDC2 de sistema (CMD `0x56`)

| Función | EXT | Datos | Significado |
|---|---|---|---|
| `FlagsStatus` | `0x20` | ninguno | Flags, batería del cerebro y control, radio, programa actual |
| `DeviceStatus` | `0x21` | ninguno | Dispositivos en los puertos |
| `SystemStatus` | `0x22` | ninguno | Versiones, ID único, flags, bootloader |
| `DashSelect(screen,port)` | `0x2B` | `[screen, port o 0]` | Cambia la pantalla del cerebro |
| `SysKVRead(key)` | `0x2E` | clave UTF-8 (máx. 30 bytes) + `00` | Lee un valor (`robotname`, `teamnumber`) |
| `SysKVSave(key,value)` | `0x2F` | clave + `00` + valor + `00` | Guarda un valor |

---

## 6. Comandos CDC2 de control (CMD `0x58`)

| Función | EXT | Datos | Significado |
|---|---|---|---|
| `ControllerCompControl(e,t)` | `0xC1` | `[e & 0x0F]` + t u32 | Control de competencia: modo/estado y valor de tiempo |
| `IQ2_ControllerVersions` | `0x67` | ninguno | Versiones del control IQ2 |

Otros EXT definidos sin función propia: `0x60` a `0x68` (estado, pair ID, calibración, datos de test, estado de dispositivos).

---

## 7. Comandos de fábrica (CMD `0x56`)

> ⚠️ Pueden borrar o dejar inutilizable el cerebro.

| Función | EXT | Datos | Significado |
|---|---|---|---|
| `FactoryEnable` | `0xFF` | `4D 4C 4B 4A` ("MLKJ") | Desbloquea los comandos de fábrica |
| `FactoryStatus` | `0xF1` | ninguno | Progreso de programación de flash (porcentaje) |
| `FactoryReset(full)` | `0xF2` | `56 35 56 35` ("V5V5"); con `full` añade `4B 39` ("K9") | Restablece el sistema |
| `FactoryPing(data)` | `0xF4` | opcional | Ping |
| `FactoryPong(n)` | `0xF5` | n u16 | Pong |
| `FactorySpecial(cmd,bytes)` | `0xFE` | `[cmd, ...bytes]` | Comando especial |

Este loader solo usa `FactoryEnable` y `FactoryStatus` si el destino es flash del sistema.

---

## 8. Metadatos del programa (archivo `.ini`)

Formato de cada línea: `clave       = "valor"` (clave rellenada a 12 caracteres).

### `[project]`
| Clave | Por defecto | Significado |
|---|---|---|
| `version` | `"1"` | Versión del formato |
| `ide` | `"Unknown"` | Programa creador (máx. 16) |
| `file` | `"none"` | Archivo de proyecto |

### `[program]`
| Clave | Por defecto | Significado |
|---|---|---|
| `version` | `"1"` | Versión del formato |
| `name` | `"program"` | Nombre en el cerebro (máx. 32) |
| `slot` | `"1"` | Ranura (0 si es negativo) |
| `icon` | `"default.bmp"` | Icono (máx. 16) |
| `iconalt` | omitido si vacío | Icono alternativo |
| `description` | `""` | Descripción (máx. 256) |
| `date` | fecha actual ISO | Ej. `2026-12-09T01:15:00.000Z` (UTC) |
| `timezone` | calculado | Ej. `-05:00` |

### `[config]`
- `port_22 = "adi"` por defecto. Si se configuran puertos ADI, se reemplaza por `port_22A` a `port_22H`.
- Puertos 1 a 21: `port_01`, `port_02`... con valores `motor`, `camera`, `range`, `imu`, `adi`, `radio`.

### Secciones opcionales
- `[controller_1]` y `[controller_2]`: pares nombre/descripción.
- `[options]`: por ejemplo `autorun`.

### Ejemplo generado por esta página
```ini
;
; V5 program ini file
; Copyright (c) 2017 VEX Robotics
;
[project]
version      = "1"
ide          = "Unknown"
file         = "none"
;
[program]
version      = "1"
name         = "FC Match"
slot         = "0"
icon         = "USER926x.bmp"
description  = "Field Control: 1.0.3b2"
date         = "2026-12-09T01:15:00.000Z"
timezone     = "-05:00"
;
[config]
port_22      = "adi"
```

- Con el botón de Skills: `name = "FC Skills"` y `description = "Field Control Skills:   1.0.3b2"` (tres espacios).
- `slot` viene del menú desplegable (`data-id`).
- Los archivos se llaman `slot_N.ini` y `slot_N.bin`, con N = slot + 1.

---

## 9. Secuencia exacta al pulsar el botón

1. `query1` → `C9 36 B8 47 21`
2. `FileInitialize` del `.ini` (byte 19 = 0)
3. `FileDataWrite` del `.ini`
4. `FileExit(3)` (el programa se guarda sin ejecutarse)
5. `FileInitialize` del `.bin` (byte 19 = 115)
6. Varios `FileDataWrite` de 228 bytes, con la dirección avanzando de 228 en 228
7. `FileExit(3)`

Cada paso empieza con `query1` en `downloadData`. El paso del `.prj` se omite porque no hay archivo de proyecto.

**Nota sobre autorun:** el loader pasa `autorun = false`, así que el cierre es `FileExit(3)` (`EXIT_HALT`) y no `FileExit(1)`. El código solo restaura autorun a `true` cuando termina la descarga.

---

## 10. Códigos de respuesta (ACK/NACK)

Las respuestas deben empezar con `AA 55`. En CDC2 también se valida el CRC16.

| Código | Hex | Significado |
|---|---|---|
| ACK | `0x76` | Éxito |
| NACK | `0xFF` | Error general |
| NACK_PACKET_CRC | `0xCE` | CRC de paquete incorrecto |
| NACK_CMD_LENGTH | `0xD0` | Error de longitud |
| NACK_SIZE | `0xD1` | Tamaño de transferencia demasiado grande |
| NACK_CRC | `0xD2` | CRC de programa incorrecto |
| NACK_FILE | `0xD3` | Archivo no encontrado |
| NACK_INIT | `0xD4` | Transferencia no inicializada |
| NACK_FUNC | `0xD5` | Inicialización inválida para esta función |
| NACK_ALIGN | `0xD6` | Datos no alineados a 4 bytes |
| NACK_ADDR | `0xD7` | Dirección de paquete inválida |
| NACK_INCOMPLETE | `0xD8` | Descarga incompleta |
| NACK_DIR_INDEX | `0xD9` | Índice de directorio inexistente |
| NACK_MAX_USER_FILES | `0xDA` | Máximo de archivos de usuario |
| NACK_FILE_EXISTS | `0xDB` | El archivo existe y no se pidió sobrescribir |
| NACK_FILE_SYS_FULL | `0xDC` | Sistema de archivos lleno |

---

## 11. Respuestas a `query1` y `systemVersion`

**`query1`** (`decodeQuery1String`):
- Bytes 4-5: versión de Joystick
- Bytes 6-7: versión de Brain
- Bytes 10-11: versión de Bootloader

**`systemVersion`** (`decodeSystemVersionString`):
- Bytes 4-6 y 8: versión `X.Y.Z` y número de beta
- Byte 7: hardware (`1`=V1, otro valor=V2)