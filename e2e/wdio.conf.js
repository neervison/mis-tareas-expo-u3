// ============================================================
// CONFIGURACIÓN: pruebas de extremo a extremo con WebdriverIO
// y Appium (Unidad 3).
// ------------------------------------------------------------
// Requiere un emulador Android o un teléfono real, la
// compilación de desarrollo instalada y el servidor de
// Appium en ejecución. La configuración del emulador se
// describe en docs/emuladores.md.
//
// INSTALACIÓN (dentro de la carpeta del proyecto):
//   npm install --save-dev @wdio/cli @wdio/local-runner \
//     @wdio/mocha-framework @wdio/spec-reporter \
//     appium appium-uiautomator2-driver
//   npx wdio config  (solo si se quiere regenerar este archivo)
//
// REQUISITOS ANTES DE CORRER:
//   1. Emulador creado y encendido (docs/emuladores.md, sección 2).
//   2. Un development build instalado en el emulador:
//        npx expo run:android
//      (Expo Go no sirve para automatizar por paquete: Appium
//      necesita el APK propio de la app).
//   3. Appium en ejecución:  npx appium
//
// EJECUCIÓN:
//   npx wdio run e2e/wdio.conf.js
// ============================================================

const path = require('node:path');
const { execFileSync } = require('node:child_process');

function prepararUbicacionEmulador() {
  const dispositivos = execFileSync('adb', ['devices'], { encoding: 'utf8' });
  const seriales = dispositivos
    .split(/\r?\n/)
    .map((linea) => linea.match(/^(emulator-\d+)\s+device\b/))
    .filter(Boolean)
    .map((coincidencia) => coincidencia[1]);

  const serial = seriales.find((candidato) => {
    const nombre = execFileSync('adb', ['-s', candidato, 'emu', 'avd', 'name'], {
      encoding: 'utf8',
    })
      .split(/\r?\n/)[0]
      .trim();
    return nombre === 'Pixel_8_API_34';
  });

  if (!serial) {
    throw new Error('No se encontró el emulador conectado Pixel_8_API_34.');
  }

  process.env.E2E_ANDROID_SERIAL = serial;
  execFileSync('adb', ['-s', serial, 'emu', 'geo', 'fix', '-70.6693', '-33.4489'], {
    stdio: 'inherit',
  });
}

exports.config = {
  // Appium corre en local; WebdriverIO se conecta a él.
  runner: 'local',
  port: 4723,
  onPrepare() {
    prepararUbicacionEmulador();
  },
  before() {
    const serial = process.env.E2E_ANDROID_SERIAL;
    if (!serial) return;
    for (const permiso of [
      'android.permission.CAMERA',
      'android.permission.ACCESS_FINE_LOCATION',
      'android.permission.ACCESS_COARSE_LOCATION',
    ]) {
      try {
        execFileSync('adb', ['-s', serial, 'shell', 'pm', 'grant', 'com.anonymous.mistareasexpou3', permiso], {
          stdio: 'ignore',
        });
      } catch {
        // Appium/Android puede gestionar el permiso al instalar el APK.
      }
    }
  },
  specs: [path.join(__dirname, 'specs', '*.e2e.js')],
  exclude: [],
  maxInstances: 1,
  capabilities: [
    {
      platformName: 'Android',
      'appium:automationName': 'UiAutomator2',
      // Dispositivo virtual creado según docs/emuladores.md.
      'appium:deviceName': 'Pixel_8_API_34',
      'appium:platformVersion': '14',
      'appium:autoGrantPermissions': true,
      // APK del development build (lo genera `npx expo run:android`).
      // Ajustar la ruta al APK real antes de correr.
      'appium:app': path.join(
        __dirname,
        '..',
        'android',
        'app',
        'build',
        'outputs',
        'apk',
        'debug',
        'app-debug.apk',
      ),
      'appium:appWaitActivity': 'com.anonymous.mistareasexpou3.MainActivity',
      'appium:fullReset': true,
    },
  ],
  logLevel: 'info',
  bail: 0,
  waitforTimeout: 30000,
  connectionRetryTimeout: 120000,
  connectionRetryCount: 3,
  framework: 'mocha',
  reporters: ['spec'],
  mochaOpts: {
    ui: 'bdd',
    timeout: 180000,
  },
};
