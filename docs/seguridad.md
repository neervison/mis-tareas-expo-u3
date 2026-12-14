# Auditoría de seguridad propia — Mis Tareas (Unidad 3)

> Mini auditoría y pruebas de penetración propias, hechas el 4 de
> diciembre de 2026 sobre el código de esta entrega. No es una auditoría
> externa: son ataques simulados con pruebas automatizadas y revisión de
> código. Los resultados están en `tests/seguridad.test.ts` y
> `tests/auditoria.test.ts` (64 pruebas en total, 12 suites, todas en
> verde). Alcance: autenticación local en el dispositivo; la app no tiene
> backend propio y la API externa es JSONPlaceholder, una API de pruebas.

## 1. Qué se endureció respecto a la Unidad 2

| Medida | Antes (U2) | Ahora (U3) | Dónde |
|---|---|---|---|
| Hash de la clave | SHA-256, una iteración | SHA-256 repetido 1000 veces con la misma sal | `src/servicios/autenticacion.ts` (`calcularHash`) |
| Clave mínima | 4 caracteres | 8 caracteres, con al menos una letra y un número (solo al registrar) | `src/constantes/limites.ts`, `validarClaveFuerte` |
| Intentos fallidos | Sin límite | 5 fallos seguidos bloquean 5 minutos | `registrarFallo`, `consultarBloqueo` |
| Sesión | Sin caducidad | 24 horas; al caducar se borra y se audita | `sesionVigente`, `obtenerSesion` |
| Token de sesión | En AsyncStorage | En el almacén seguro del sistema (Keychain/Keystore) en el teléfono; en AsyncStorage solo en web | `src/servicios/almacenSeguro.ts` |
| Auditoría | No existía | Registro de eventos (máx. 200), sin claves ni tokens | `src/servicios/auditoria.ts` |
| Título de tarea | Sin tope en el servicio | Máximo 80 caracteres también en el servicio | `src/servicios/validacionTarea.ts` |

Migración: una cuenta creada en la Unidad 2 (hash de una iteración)
entra igual con su clave y su hash se recalcula a 1000 iteraciones al
entrar, sin pedir nada al usuario (prueba en `seguridad.test.ts`).

## 2. Resultados de las pruebas de penetración propias

| # | Ataque simulado | Resultado real |
|---|---|---|
| P1 | Clave débil al registrar (`abcdefgh`, `12345678`, `Abc123`) | Rechazadas las tres; `clave123` (8, letra+número) aceptada |
| P2 | Misma clave en dos usuarios | Hashes distintos (sal única por usuario); el hash nunca contiene la clave |
| P3 | Fuerza bruta: 5 intentos con clave incorrecta | Al quinto se bloquea; ni la clave correcta entra durante el bloqueo (5 min); otro usuario no se bloquea |
| P4 | Sesión robada/vieja: sesión de 25 horas | Descartada y auditada como `sesion-expirada`; una de 23 horas sigue vigente |
| P5 | Token eliminado del almacén seguro | `obtenerSesion()` devuelve `null`: sin token no hay sesión |
| P6 | Entrada maliciosa en el título (`<script>alert(1)</script>`, `' OR '1'='1`, `<img onerror=...>`) | Se guarda como texto literal; React Native `Text` no interpreta HTML ni ejecuta nada; la importación desde la API trata el título igual, como dato |
| P7 | Título desmedido (81 caracteres) | Rechazado por el servicio con su mensaje; 80 caracteres aceptados |
| P8 | Intercepción de red (HTTP) | La API externa es solo `https://jsonplaceholder.typicode.com`; no hay ninguna URL `http://` en `src/` |
| P9 | Secretos en el código | Revisión con búsqueda de `http://`, `password`, `secret`, `apiKey` en `src/`: sin claves, tokens ni secretos escritos en el código |
| P10 | Revelar usuarios registrados | El error de entrada es el mismo exista o no el usuario |
| P11 | Auditoría con datos sensibles | El registro no contiene ninguna clave ni ningún token (verificado en la prueba: el JSON de eventos no contiene la clave usada) |
| P12 | Crecimiento sin límite del registro | Tope de 200 eventos: al registrar 205, quedan los 200 más recientes |

## 3. Decisiones documentadas (límites honestos)

- **La autenticación es local.** No hay servidor de cuentas: si alguien
  tiene el teléfono desbloqueado, puede leer AsyncStorage. El hash
  iterado y el token en el llavero suben el costo del ataque, pero no
  convierten esto en un sistema de cuentas en la nube. Con un backend
  real, estas mismas funciones llamarían a la API.
- **Expo SecureStore no existe en web.** Su módulo web está vacío y
  `isAvailableAsync()` resuelve `false`; por eso el token queda en
  AsyncStorage solo en web, con guarda por plataforma. Forzarlo en web
  no añadiría seguridad y rompería el build web (verificado: el
  empaquetado web con Metro sigue funcionando).
- **La API de pruebas no persiste.** Por eso la mezcla de importación ya
  no confía en la fecha de importación (ver `docs/emuladores.md`,
  sección 5): con esta API no se puede saber si la versión remota es
  más nueva.
- **El token es aleatorio, no firmado.** No hay servidor que lo verifique:
  su valor es demostrar que alguien entró en este dispositivo. Si se
  borra del llavero, la sesión se pierde (P5).
- **La auditoría vive en el dispositivo.** No se envía a ningún lado:
  es un registro local para revisar qué pasó, no un sistema de
  monitoreo remoto.
