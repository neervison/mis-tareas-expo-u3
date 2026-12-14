# Emuladores y depuración

Este documento describe la configuración del emulador Android y los escenarios utilizados para revisar Mis Tareas en distintos tamaños de pantalla y condiciones de uso.

## Configuración

- Android Studio con Android 14 (API 34).
- Android SDK Build-Tools 34.0.0.
- Android Emulator, Platform-Tools y Command-line Tools.
- Dispositivo virtual **Pixel_9_API_34**, con imagen Google APIs x86_64.
- JDK 17 para la compilación de desarrollo.

Variables de entorno recomendadas en Windows:

```powershell
[Environment]::SetEnvironmentVariable("ANDROID_HOME", "$env:LOCALAPPDATA\Android\Sdk", "User")
[Environment]::SetEnvironmentVariable("ANDROID_SDK_ROOT", "$env:LOCALAPPDATA\Android\Sdk", "User")
```

También deben agregarse al `PATH` las carpetas `platform-tools`, `emulator` y `cmdline-tools\latest\bin` del SDK.

## Ejecución en el emulador

```bash
emulator -avd Pixel_9_API_34
adb devices
npm install
npx expo run:android
```

La compilación de desarrollo es necesaria para ejecutar las pruebas de extremo a extremo con Appium. Expo Go se utiliza para revisar la aplicación en un dispositivo físico.

## Escenarios de revisión

| Código | Escenario | Comportamiento esperado |
|---|---|---|
| E1 | Pixel 9, API 34 | Registro, creación de tarea con foto y GPS, finalización, sincronización e importación. |
| E2 | Pantalla pequeña de 4,7 pulgadas | La interfaz se adapta sin cortar controles ni textos. |
| E3 | Pantalla grande o tablet, API 34 | La lista y el formulario mantienen una distribución legible. |
| E4 | Sin ubicación GPS | La tarea se guarda sin ubicación y la aplicación informa la situación. |
| E5 | Sin cámara disponible | La tarea se guarda sin fotografía. |
| E6 | Sin conexión | Los cambios quedan pendientes y se sincronizan al recuperar la red. |
| E7 | Permiso de cámara denegado | La aplicación no insiste y permite guardar sin foto. |
| E8 | Permiso de ubicación denegado | La aplicación permite guardar sin ubicación. |
| E9 | Cámara virtual | La fotografía de prueba queda adjunta a la tarea. |

## Pruebas automatizadas

Las pruebas unitarias y de servicios se ejecutan con Jest:

```bash
npm test
```

Las pruebas de extremo a extremo utilizan WebdriverIO y Appium:

```bash
npx appium
npx wdio run e2e/wdio.conf.js
```

La suite E2E cubre registro, cierre y reapertura de sesión, rechazo de una clave débil, y creación, finalización, búsqueda y eliminación de una tarea.

## Depuración

Durante la revisión se pueden utilizar Android Studio Profiler para observar CPU y memoria, y Logcat para revisar mensajes de React Native:

```bash
adb logcat -v threadtime ReactNativeJS:V
```
