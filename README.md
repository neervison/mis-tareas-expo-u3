# Mis Tareas

Aplicación móvil de gestión de tareas desarrollada con Expo, React Native y TypeScript para la asignatura **IF206IINF Desarrollo de Aplicaciones Móviles**.

**Integrantes**

- Neervison Bonny Laguna Sánchez
- Ignacio Arancibia Arce
- Joaquín Gallardo Larrere

**Docente:** Boris Marcelo Belmar Muñoz

## Descripción

Mis Tareas permite registrar usuarios y administrar una lista personal de tareas. Cada tarea puede incluir título, descripción, prioridad, fotografía y ubicación. La información se almacena localmente, por lo que la aplicación continúa funcionando sin conexión, y los cambios pendientes pueden sincronizarse posteriormente con una API externa.

## Funcionalidades

- Registro e inicio de sesión con listas separadas por usuario.
- Creación, edición, eliminación y finalización de tareas.
- Prioridades baja, media y alta.
- Búsqueda por texto y filtros por estado y prioridad.
- Fotografía adjunta mediante la cámara del dispositivo.
- Registro opcional de ubicación GPS.
- Almacenamiento local y funcionamiento sin conexión.
- Cola de sincronización para cambios pendientes.
- Importación de tareas desde JSONPlaceholder.
- Indicador de estado de conexión.
- Panel desplegable de filtros y sincronización.

## Tecnologías

- Expo SDK 58
- React Native
- TypeScript
- AsyncStorage
- Expo Camera
- Expo Location
- Expo SecureStore
- Expo Crypto
- Expo Network
- Expo Haptics
- Jest
- WebdriverIO y Appium

## Requisitos

- Node.js 20 o superior
- npm
- Expo Go para ejecutar la aplicación en un dispositivo físico, o Android Studio para utilizar un emulador

## Instalación

```bash
npm install
```

## Ejecución

```bash
npm start
```

Luego se puede abrir la aplicación escaneando el código QR con Expo Go o presionando `a` para utilizar un emulador Android disponible.

Para generar una compilación de desarrollo Android:

```bash
npx expo run:android
```

## Pruebas

Verificación de tipos:

```bash
npx tsc --noEmit
```

Pruebas unitarias y de servicios:

```bash
npm test
```

La suite contiene **64 pruebas distribuidas en 12 archivos**. Incluye autenticación, seguridad, auditoría, almacenamiento, filtrado, fotografía, ubicación, permisos, sincronización y comunicación con la API.

Las pruebas de extremo a extremo se encuentran en `e2e/` y utilizan WebdriverIO con Appium. Son **13 casos**: autenticación (3: registro, cierre y reingreso, clave débil) y tareas (10: crear, completar, editar, foto con la cámara, ubicación actual, búsqueda, filtros por estado y prioridad, sincronización, importación desde la API y eliminación). Se ejecutaron en el emulador Pixel_8_API_34 (Android 14). Para ejecutarlas se requiere un emulador Android, una compilación de desarrollo instalada y el servidor de Appium en ejecución:

```bash
npx appium
npx wdio run e2e/wdio.conf.js
```

## Seguridad

- Clave mínima de ocho caracteres, con letras y números.
- Hash SHA-256 con sal y 1000 iteraciones.
- Bloqueo temporal después de cinco intentos fallidos.
- Sesión con vigencia de 24 horas.
- Token almacenado mediante Expo SecureStore en dispositivos compatibles.
- Registro de auditoría de eventos de seguridad sin almacenar claves ni tokens.

La documentación complementaria se encuentra en `docs/seguridad.md` y `docs/emuladores.md`.

## Estructura del proyecto

```text
mis-tareas-expo-u3/
├── App.tsx
├── app.json
├── assets/
├── docs/
├── e2e/
│   └── specs/
├── src/
│   ├── componentes/
│   ├── constantes/
│   ├── hooks/
│   ├── modelos/
│   ├── pantallas/
│   ├── servicios/
│   ├── tema/
│   └── utilidades/
├── tests/
├── package.json
└── tsconfig.json
```

La interfaz está separada en pantallas y componentes reutilizables. La lógica de negocio y el acceso a periféricos se encuentran en hooks y servicios, lo que permite probar las reglas principales de forma independiente.

## Evidencias

Capturas reales del emulador, en orden por pasos. Se excluyeron capturas con códigos QR de desarrollo, coordenadas de ubicación o duplicados.

### 1. Emulador principal

![Emulador principal](evidencias/02-emulador-pixel8-api34.png)

Emulador Pixel 8 con Android 14 (API 34), donde se instaló y probó la aplicación.

### 2. Inicio de sesión

![Inicio de sesión](evidencias/04-login-emulador.png)

Pantalla de ingreso con nombre de usuario y clave; la clave no se muestra en texto plano.

### 3. Lista y progreso

![Lista y progreso](evidencias/06-lista-emulador.png)

Lista del usuario con estado de conexión, progreso y formulario de nueva tarea.

### 4. Tareas guardadas

![Tareas guardadas](evidencias/07-lista-tareas-emulador.png)

Tareas con prioridad, acciones de editar/eliminar y aviso de cambios pendientes de sincronizar.

### 5. Filtros

![Filtros](evidencias/08-filtros-emulador.png)

Panel de filtros por estado y prioridad, junto a sincronización e importación.

### 6. Importación desde la API

![Importación desde la API](evidencias/09-importacion-api.png)

Confirmación de 20 tareas nuevas importadas desde JSONPlaceholder.

### 7. Tareas importadas

![Tareas importadas](evidencias/10-tareas-importadas.png)

Las tareas traídas de la API quedan visibles en la misma lista local.

### 8. Bloqueo de seguridad

![Bloqueo de seguridad](evidencias/11-bloqueo-5-minutos.png)

Tras cinco claves fallidas, la cuenta queda bloqueada por cinco minutos.

### 9. Sincronización

![Sincronización](evidencias/17-sincronizacion-completa.jpg)

Confirmación de cinco cambios pendientes subidos a la API.

### 10. Búsqueda tras importar

![Búsqueda tras importar](evidencias/18-importacion-y-busqueda.jpg)

Lista tras importar, con búsqueda por texto de una tarea importada.

### 11. Pruebas Jest

![Pruebas Jest](evidencias/01-pruebas-64-de-64.png)

64 de 64 pruebas unitarias y de servicios en verde, en 12 suites.

### 12. Pruebas Appium

![Pruebas Appium](evidencias/19-appium-13-de-13.png)

Corrida E2E completa: 13 casos aprobados y Spec Files 2 passed.

### 13. Clave débil rechazada

![Clave débil rechazada](evidencias/32-clave-debil-manual.png)

El registro exige al menos 8 caracteres, con letra y número.

### 14. Segundo emulador

![Segundo emulador](evidencias/35-manual-api37-login.jpg)

Recorrido manual en Medium_Phone_API_37.0: pantalla de inicio de sesión.

### 15. Foto adjunta

![Foto adjunta](evidencias/39-manual-api37-foto-adjunta.jpg)

Formulario con fotografía de la cámara virtual adjunta a la tarea.

### 16. Editar tarea

![Editar tarea](evidencias/42-manual-api37-editar.jpg)

Edición de una tarea existente en el segundo emulador.

### 17. Buscar

![Buscar](evidencias/43-manual-api37-buscar.jpg)

Búsqueda por texto dentro de la lista.

### 18. Filtros en el segundo emulador

![Filtros en el segundo emulador](evidencias/44-manual-api37-filtros.jpg)

Panel de filtros por estado y prioridad.

### 19. Sincronización manual

![Sincronización manual](evidencias/45-manual-api37-sincronizacion.jpg)

Dos cambios subidos a la API.

### 20. Importación manual

![Importación manual](evidencias/46-manual-api37-importacion.jpg)

20 tareas nuevas importadas desde la API.

### 21. Cerrar sesión

![Cerrar sesión](evidencias/48-manual-api37-cerrar-sesion.jpg)

Diálogo de confirmación antes de salir.

## Pendientes

La matriz de escenarios (sin internet, sin GPS, permisos denegados, pantalla chica y tablet) y las mediciones de rendimiento con Android Studio Profiler siguen pendientes; no están incluidas como hechas en este repositorio.
