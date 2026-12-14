// ============================================================
// SPEC E2E: registro e inicio de sesión (Unidad 3)
// ------------------------------------------------------------
// Requiere emulador, compilación de desarrollo y Appium
// (ver e2e/wdio.conf.js). Los selectores usan
// las etiquetas de accesibilidad reales de la pantalla de
// autenticación (accessibilityLabel="Nombre de usuario",
// "Clave", y botones "Crear cuenta" / "Iniciar sesión"), así
// que no dependen del texto visible ni de la posición.
// ============================================================

const USUARIO = `e2e-usuario-${Date.now()}`;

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

describe('Mis Tareas: autenticación de extremo a extremo', () => {
  it('registra un usuario nuevo y muestra su lista', async () => {
    await asegurarPantallaLogin();
    await $('~Cambiar a crear cuenta').click();

    await $('~Nombre de usuario').setValue(USUARIO);
    await $('~Clave').setValue('Clave1234');
    await $('~Crear cuenta').click();

    // La lista aparece: el campo "Título de la tarea" del
    // formulario solo existe en la pantalla de tareas, así que
    // es la señal de que la entrada funcionó.
    await expect($('~Título de la tarea')).toBeDisplayed();
  });

  it('cierra la sesión y vuelve a entrar con la misma cuenta', async () => {
    // Salir (botón con etiqueta "Salir" en la barra de sesión).
    await asegurarPantallaLogin();

    await $('~Nombre de usuario').setValue(USUARIO);
    await $('~Clave').setValue('Clave1234');
    await $('~Iniciar sesión').click();

    await expect($('~Título de la tarea')).toBeDisplayed();
  });

  it('rechaza una clave débil al registrar', async () => {
    await asegurarPantallaLogin();
    await $('~Cambiar a crear cuenta').click();

    await $('~Nombre de usuario').setValue(`otro-usuario-${Date.now()}`);
    await $('~Clave').setValue('solamenteletras');
    await $('~Crear cuenta').click();

    await expect(
      $('android=new UiSelector().text("La clave debe tener al menos 8 caracteres, con al menos una letra y un número.")'),
    ).toBeDisplayed();
    await expect($('~Crear cuenta')).toBeDisplayed();
  });
});
