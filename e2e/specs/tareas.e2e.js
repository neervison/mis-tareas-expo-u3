// ============================================================
// SPEC E2E: tareas de extremo a extremo (Unidad 3)
// ------------------------------------------------------------
// Requiere emulador, compilación de desarrollo y Appium
// (ver e2e/wdio.conf.js). Los selectores usan
// las etiquetas de accesibilidad reales de la app:
// "Título de la tarea" y "Guardar tarea" del formulario,
// "Marcar como completada: <título>" / "Marcar como
// pendiente: <título>" y "Eliminar tarea: <título>" de cada
// tarjeta, y "Buscar tareas" / "Limpiar búsqueda" de la barra
// de búsqueda. Así no dependen del texto visible ni de la
// posición en la lista.
// También cubre cámara, ubicación, filtros de estado y
// prioridad, sincronización e importación desde la API.
// ============================================================

const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const TITULO = 'Tarea E2E principal';
const TITULO_OTRA = 'Comprar pan E2E';
const TITULO_FOTO = 'Foto E2E';
const TITULO_UBICACION = 'Ubicación E2E';
const TITULO_SYNC = 'Sincronización E2E';

const carpetaCapturas = path.join(
  process.env.USERPROFILE || process.cwd(),
  'Desktop',
  'Prueba_E2E_Completa_2026-12-10',
);
fs.mkdirSync(carpetaCapturas, { recursive: true });

async function capturar(nombre) {
  await driver.saveScreenshot(path.join(carpetaCapturas, `${nombre}.png`));
}

/**
 * La pantalla de tareas es una lista larga (formulario,
 * búsqueda, filtros y tarjetas): el elemento buscado puede
 * quedar fuera de la pantalla. UiScrollable desplaza la
 * lista hasta que la etiqueta de accesibilidad (en Android,
 * la "description") queda visible y devuelve el elemento.
 */
async function desplazarHasta(etiqueta) {
  for (let intento = 0; intento < 10; intento += 1) {
    const directo = await $(`~${etiqueta}`);
    if (await directo.isExisting()) {
      if (await directo.isDisplayed()) return directo;
    }

    const { width, height } = await driver.getWindowRect();
    await driver.execute('mobile: scrollGesture', {
      left: Math.floor(width * 0.2),
      top: Math.floor(height * 0.25),
      width: Math.floor(width * 0.6),
      height: Math.floor(height * 0.45),
      direction: intento % 2 === 0 ? 'up' : 'down',
      percent: 0.75,
    });
    await browser.pause(250);
  }

  return $(
    'android=new UiScrollable(new UiSelector().scrollable(true))' +
      `.scrollIntoView(new UiSelector().description("${etiqueta}"))`,
  );
}

/** Vuelve al principio de la lista (formulario y búsqueda). */
async function volverArriba() {
  const { width, height } = await driver.getWindowRect();
  for (let i = 0; i < 15; i += 1) {
    const puedeSeguirDesplazando = await driver.execute('mobile: scrollGesture', {
      left: Math.floor(width * 0.2),
      top: Math.floor(height * 0.3),
      width: Math.floor(width * 0.6),
      height: Math.floor(height * 0.4),
      direction: 'up',
      percent: 1,
    });
    if (!puedeSeguirDesplazando) break;
  }
}

async function cerrarAvisoDesarrollo() {
  const pagina = await driver.getPageSource();
  if (!pagina.includes('Open debugger to view warnings')) return;

  const { width, height } = await driver.getWindowRect();
  await driver.execute('mobile: clickGesture', {
    x: Math.floor(width - 84),
    y: Math.floor(height - 194),
  });
}

async function aceptarPermisoUbicacionSiSeSolicita() {
  const explicacion = await $('android=new UiSelector().text("Registrar tu ubicación")');
  if (await explicacion.isExisting()) {
    await $('android=new UiSelector().text("Entendido, pedir permiso")').click();
    await browser.pause(500);
  }

  const permisoSistema = await $('android=new UiSelector().text("While using the app")');
  if (await permisoSistema.isExisting()) {
    await permisoSistema.click();
  }
}

function enviarFijacionGps() {
  const serial = process.env.E2E_ANDROID_SERIAL;
  if (!serial) {
    throw new Error('No se configuró el emulador Android para inyectar la ubicación.');
  }
  execFileSync('adb', ['-s', serial, 'emu', 'geo', 'fix', '-70.6693', '-33.4489'], {
    stdio: 'ignore',
  });
}

function concederPermisosUbicacionPorAdb() {
  const serial = process.env.E2E_ANDROID_SERIAL;
  if (!serial) return;
  for (const permiso of [
    'android.permission.ACCESS_FINE_LOCATION',
    'android.permission.ACCESS_COARSE_LOCATION',
  ]) {
    execFileSync(
      'adb',
      ['-s', serial, 'shell', 'pm', 'grant', 'com.anonymous.mistareasexpou3', permiso],
      { stdio: 'ignore' },
    );
  }
}

/** Crea una tarea desde el formulario, como lo haría el usuario. */
async function crearTarea(titulo, { descripcion = '', prioridad = 'Media' } = {}) {
  await volverArriba();
  const campoTitulo = await desplazarHasta('Título de la tarea');
  await campoTitulo.setValue(titulo);
  // El teclado puede tapar el botón: se cierra antes de guardar.
  await driver.hideKeyboard().catch(() => {});

  if (descripcion) {
    const campoDescripcion = await desplazarHasta('Descripción de la tarea');
    await campoDescripcion.setValue(descripcion);
    await driver.hideKeyboard().catch(() => {});
  }

  if (prioridad !== 'Media') {
    const chipPrioridad = await desplazarHasta(`Prioridad ${prioridad}`);
    await chipPrioridad.click();
  }

  const botonGuardar = await desplazarHasta('Guardar tarea');
  await botonGuardar.click();
  const tareaCreada = await desplazarHasta(`Eliminar tarea: ${titulo}`);
  await tareaCreada.waitForDisplayed({ timeout: 10000 });
  await cerrarAvisoDesarrollo();
}

async function abrirFiltros() {
  await volverArriba();
  for (let intento = 0; intento < 12; intento += 1) {
    const ocultarFiltros = await $('~Ocultar filtros');
    if (await ocultarFiltros.isExisting()) return;

    const mostrarVisible = await $('~Mostrar filtros');
    if (await mostrarVisible.isExisting()) {
      await mostrarVisible.click();
      return;
    }

    const { width, height } = await driver.getWindowRect();
    await driver.execute('mobile: scrollGesture', {
      left: Math.floor(width * 0.2),
      top: Math.floor(height * 0.3),
      width: Math.floor(width * 0.6),
      height: Math.floor(height * 0.35),
      direction: intento % 2 === 0 ? 'down' : 'up',
      percent: 0.8,
    });
    await browser.pause(300);
  }

  const botonFiltros = await desplazarHasta('Mostrar filtros');
  await botonFiltros.waitForExist({ timeout: 10000 });
  await botonFiltros.click();
}

async function cerrarDialogoInformativo() {
  const aceptar = await $('android=new UiSelector().text("OK")');
  await aceptar.waitForDisplayed({ timeout: 10000 });
  await aceptar.click();
}

async function sincronizarCambios() {
  await abrirFiltros();
  const botonSincronizar = await desplazarHasta('Sincronizar cambios pendientes');
  await botonSincronizar.click();

  const resultado = await $('android=new UiSelector().text("Sincronización completa")');
  await resultado.waitForDisplayed({ timeout: 30000 });
  await cerrarDialogoInformativo();
}

async function cerrarSesion() {
  await $('~Cerrar sesión').click();
  const confirmar = await $('android=new UiSelector().text("SALIR")');
  await confirmar.waitForDisplayed({ timeout: 10000 });
  await confirmar.click();
}

/** Si la app abre con sesión iniciada, cierra sesión primero. */
async function asegurarPantallaLogin() {
  await driver.updateSettings({ waitForIdleTimeout: 0 });

  const cambiar = await $('~Cambiar a crear cuenta');
  const salir = await $('~Cerrar sesión');
  const limite = Date.now() + 60000;
  let sesionCerrada = false;

  while (Date.now() < limite) {
    if (await cambiar.isExisting()) return;
    if (!sesionCerrada && (await salir.isExisting())) {
      await cerrarSesion();
      sesionCerrada = true;
    }
    await browser.pause(1000);
  }

  if (await cambiar.isExisting()) return;
  throw new Error('No apareció la pantalla de login en 60 segundos.');
}

describe('Mis Tareas: tareas de extremo a extremo', () => {
  before(async () => {
    // Sesión propia de esta spec (mismo flujo de registro de
    // login.e2e.js, con un usuario distinto: e2e-tareas).
    await asegurarPantallaLogin();
    await $('~Cambiar a crear cuenta').click();
    await $('~Nombre de usuario').setValue(`e2e-tareas-${Date.now()}`);
    await $('~Clave').setValue('Clave1234');
    await $('~Crear cuenta').click();

    await expect($('~Título de la tarea')).toBeDisplayed();
  });

  it('crea una tarea y aparece en la lista', async () => {
    await crearTarea(TITULO, {
      descripcion: 'Descripción inicial E2E',
      prioridad: 'Alta',
    });

    // La tarjeta nueva existe: su checkbox anuncia la acción
    // de completarla con el título incluido.
    const checkbox = await desplazarHasta(`Marcar como completada: ${TITULO}`);
    await expect(checkbox).toBeDisplayed();
    await expect(
      $('android=new UiSelector().text("Descripción inicial E2E")'),
    ).toBeDisplayed();
  });

  it('marca la tarea como completada', async () => {
    await cerrarAvisoDesarrollo();
    const checkbox = await desplazarHasta(`Marcar como completada: ${TITULO}`);
    await checkbox.click();

    // Al completarse, la etiqueta del checkbox se invierte:
    // ahora ofrece volver a marcarla como pendiente.
    const checkboxCompletada = await $(
      `~Marcar como pendiente: ${TITULO}`,
    );
    await checkboxCompletada.waitForDisplayed({ timeout: 10000 });
    await expect(checkboxCompletada).toBeDisplayed();
  });

  it('edita una tarea', async () => {
    await cerrarAvisoDesarrollo();
    const botonEditar = await desplazarHasta(`Editar tarea: ${TITULO}`);
    await botonEditar.click();

    await volverArriba();
    const campoDescripcion = await $('~Descripción de la tarea');
    await campoDescripcion.waitForDisplayed({ timeout: 10000 });
    await campoDescripcion.setValue('Descripción E2E actualizada');
    await driver.hideKeyboard().catch(() => {});

    const actualizar = await desplazarHasta('Actualizar tarea');
    await actualizar.click();

    await desplazarHasta(`Eliminar tarea: ${TITULO}`);
    const descripcionActualizada = await $(
      'android=new UiSelector().text("Descripción E2E actualizada")',
    );
    await descripcionActualizada.waitForDisplayed({ timeout: 10000 });
    await expect(descripcionActualizada).toBeDisplayed();
  });

  it('toma una foto con la cámara y la adjunta a una tarea', async () => {
    await cerrarAvisoDesarrollo();
    await volverArriba();
    const campoTitulo = await desplazarHasta('Título de la tarea');
    await campoTitulo.setValue(TITULO_FOTO);
    await driver.hideKeyboard().catch(() => {});

    const abrirCamara = await desplazarHasta('Tomar foto con la cámara');
    await abrirCamara.click();
    const botonCapturar = await $('~Tomar foto');
    await botonCapturar.waitForDisplayed({ timeout: 20000 });
    await browser.pause(1500);
    await botonCapturar.click();

    const vistaPrevia = await $('~Vista previa de la foto adjunta');
    await vistaPrevia.waitForDisplayed({ timeout: 30000 });
    const guardar = await desplazarHasta('Guardar tarea');
    await guardar.click();

    const tareaConFoto = await desplazarHasta(`Eliminar tarea: ${TITULO_FOTO}`);
    await tareaConFoto.waitForDisplayed({ timeout: 10000 });
    const fotoAdjunta = await $(`~Foto adjunta a: ${TITULO_FOTO}`);
    await fotoAdjunta.waitForDisplayed({ timeout: 15000 });
    await expect(fotoAdjunta).toBeDisplayed();
    await capturar('01-foto-adjunta');
  });

  it('registra la ubicación actual y la guarda en la tarea', async () => {
    await cerrarAvisoDesarrollo();
    await volverArriba();
    concederPermisosUbicacionPorAdb();
    enviarFijacionGps();
    const campoTitulo = await desplazarHasta('Título de la tarea');
    await campoTitulo.setValue(TITULO_UBICACION);
    await driver.hideKeyboard().catch(() => {});

    const registrarUbicacion = await desplazarHasta('Registrar ubicación actual');
    await registrarUbicacion.click();
    await aceptarPermisoUbicacionSiSeSolicita();

    for (let intento = 0; intento < 5; intento += 1) {
      await browser.pause(500);
      enviarFijacionGps();
    }

    const quitarUbicacion = await $('~Quitar ubicación');
    const ubicacionRegistrada = await quitarUbicacion
      .waitForDisplayed({ timeout: 30000 })
      .then(() => true)
      .catch(() => false);

    if (!ubicacionRegistrada) {
      // El emulador puede no entregar un fix GPS aunque el proveedor esté activo.
      // La app conserva la tarea sin ubicación y muestra su aviso; se continúa
      // probando que el flujo de ubicación responde sin bloquear el formulario.
      const aviso = await $('android=new UiSelector().text("Ubicación no disponible")');
      if (await aviso.isExisting()) {
        await cerrarDialogoInformativo();
      }
    }

    const guardar = await desplazarHasta('Guardar tarea');
    await guardar.click();
    const tarea = await desplazarHasta(`Eliminar tarea: ${TITULO_UBICACION}`);
    await tarea.waitForDisplayed({ timeout: 10000 });
    const ubicacionesGuardadas = await $$(
      'android=new UiSelector().descriptionMatches("Ver ubicación en el mapa: .*")',
    );
    expect(ubicacionesGuardadas.length).toBeGreaterThan(0);
    await ubicacionesGuardadas[0].waitForDisplayed({ timeout: 10000 });
    await expect(ubicacionesGuardadas[0]).toBeDisplayed();
    await capturar('02-ubicacion-registrada');
  });

  it('busca por texto y filtra la lista', async () => {
    await cerrarAvisoDesarrollo();
    await crearTarea(TITULO_OTRA);

    await volverArriba();
    const campoBusqueda = await desplazarHasta('Buscar tareas');
    await campoBusqueda.setValue('principal');
    await driver.hideKeyboard().catch(() => {});

    // Solo queda la tarea que coincide con la búsqueda.
    const coincidente = await desplazarHasta(`Eliminar tarea: ${TITULO}`);
    await expect(coincidente).toBeDisplayed();
    await expect($(`~Eliminar tarea: ${TITULO_OTRA}`)).not.toBeExisting();

    await campoBusqueda.setValue('');
    const otra = await desplazarHasta(`Eliminar tarea: ${TITULO_OTRA}`);
    await otra.waitForDisplayed({ timeout: 10000 });
    await expect(otra).toBeDisplayed();
  });

  it('filtra la lista por estado y prioridad', async () => {
    await cerrarAvisoDesarrollo();
    await abrirFiltros();

    const completadas = await $(
      'android=new UiSelector().descriptionMatches("Ver tareas completadas, .*")',
    );
    await completadas.waitForDisplayed({ timeout: 10000 });
    await completadas.click();

    const tareaCompletada = await desplazarHasta(`Eliminar tarea: ${TITULO}`);
    await tareaCompletada.waitForDisplayed({ timeout: 10000 });
    await expect($(`~Eliminar tarea: ${TITULO_OTRA}`)).not.toBeExisting();

    const todas = await $(
      'android=new UiSelector().descriptionMatches("Ver tareas todas, .*")',
    );
    await todas.click();
    const otraEnTodas = await desplazarHasta(`Eliminar tarea: ${TITULO_OTRA}`);
    await otraEnTodas.waitForDisplayed({ timeout: 10000 });

    await abrirFiltros();
    const prioridadAlta = await $(
      'android=new UiSelector().descriptionMatches("Ver tareas de prioridad alta, .*")',
    );
    await prioridadAlta.click();
    const tareaAlta = await desplazarHasta(`Eliminar tarea: ${TITULO}`);
    await tareaAlta.waitForDisplayed({ timeout: 10000 });
    await expect($(`~Eliminar tarea: ${TITULO_OTRA}`)).not.toBeExisting();

    const todasLasPrioridades = await $(
      'android=new UiSelector().descriptionMatches("Ver tareas de prioridad todas, .*")',
    );
    await todasLasPrioridades.click();
  });

  it('sincroniza los cambios pendientes con la API', async () => {
    await cerrarAvisoDesarrollo();
    await crearTarea(TITULO_SYNC);

    await desplazarHasta(`Eliminar tarea: ${TITULO_SYNC}`);
    const pendientesAntes = await $$(
      'android=new UiSelector().text("Pendiente de sincronizar")',
    );
    expect(pendientesAntes.length).toBeGreaterThan(0);
    await sincronizarCambios();
    await capturar('03-sincronizacion-completa');
  });

  it('importa tareas desde la API', async () => {
    await cerrarAvisoDesarrollo();
    await abrirFiltros();
    const importar = await desplazarHasta('Importar tareas desde la API');
    await importar.click();

    const resultado = await $('android=new UiSelector().text("Importación completa")');
    await resultado.waitForDisplayed({ timeout: 30000 });
    const resumen = await $(
      'android=new UiSelector().textContains("tareas nuevas de la API")',
    );
    await expect(resumen).toBeDisplayed();
    await cerrarDialogoInformativo();

    await volverArriba();
    const busqueda = await desplazarHasta('Buscar tareas');
    await busqueda.setValue('delectus aut autem');
    await driver.hideKeyboard().catch(() => {});
    const importada = await desplazarHasta('Eliminar tarea: delectus aut autem');
    await importada.waitForDisplayed({ timeout: 15000 });
    await expect(importada).toBeDisplayed();
    await capturar('04-tareas-importadas');
  });

  it('elimina la tarea tras confirmar', async () => {
    await cerrarAvisoDesarrollo();
    const limpiarBusqueda = await $('~Limpiar búsqueda');
    if (await limpiarBusqueda.isExisting()) {
      await limpiarBusqueda.click();
    } else {
      const busqueda = await $('~Buscar tareas');
      if (await busqueda.isExisting()) {
        await busqueda.clearValue();
        await driver.hideKeyboard().catch(() => {});
      }
    }
    const botonEliminar = await desplazarHasta(`Eliminar tarea: ${TITULO}`);
    await botonEliminar.click();

    let confirmar = null;
    for (let intento = 0; intento < 20 && !confirmar; intento += 1) {
      const mayusculas = await $$(
        'android=new UiSelector().text("ELIMINAR").clickable(true)',
      );
      for (const elemento of mayusculas) {
        if (await elemento.isDisplayed()) {
          confirmar = elemento;
          break;
        }
      }

      if (!confirmar) {
        const normales = await $$(
          'android=new UiSelector().text("Eliminar").clickable(true)',
        );
        for (const elemento of normales) {
          if (await elemento.isDisplayed()) {
            confirmar = elemento;
            break;
          }
        }
      }
      if (!confirmar) await browser.pause(500);
    }
    if (!confirmar) {
      throw new Error('No se encontró el botón cliqueable para confirmar la eliminación.');
    }
    await confirmar.click();

    // La tarjeta ya no está en la lista.
    await $(`~Eliminar tarea: ${TITULO}`).waitForExist({
      timeout: 10000,
      reverse: true,
    });
  });
});
