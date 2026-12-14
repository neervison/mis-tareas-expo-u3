// ============================================================
// SERVICIO: autenticación básica multiusuario (local)
// ------------------------------------------------------------
// Buena práctica aplicada: SEPARACIÓN DE RESPONSABILIDADES.
// Todo lo que sabe de cuentas y sesiones vive aquí: la
// pantalla solo pide nombre y clave y muestra el resultado.
//
// CÓMO FUNCIONA (y cuál es su alcance):
// - Las cuentas se guardan SOLO en este dispositivo, con
//   AsyncStorage (ver almacenamiento.ts). NO hay un servidor
//   de cuentas: es una autenticación básica DEMOSTRABLE, que
//   separa las tareas por usuario y protege la lista con una
//   clave. En una versión con backend real, estas mismas
//   funciones llamarían a la API en vez de leer el
//   almacenamiento local, sin cambiar las pantallas.
// - La clave NUNCA se guarda: se guarda su HASH con sal.
// - El token de sesión vive en el ALMACÉN SEGURO del sistema
//   (Keychain/Keystore) cuando el dispositivo lo tiene; en la
//   web, donde no hay llavero, queda dentro de la sesión
//   guardada (ver almacenSeguro.ts y su decisión documentada).
//
// ENDURECIMIENTO DE LA UNIDAD 3 (sobre lo que ya existía):
// 1) HASH ITERADO: el SHA-256 se repite 1000 veces con la
//    misma sal. Un solo SHA-256 se prueba por fuerza bruta a
//    millones de intentos por segundo; 1000 iteraciones
//    multiplican ese costo por 1000 sin que el usuario lo
//    note al entrar. Las cuentas de la Unidad 2, con hash de
//    una sola iteración, se actualizan solas al entrar con
//    éxito (migración transparente).
// 2) CLAVE MÁS EXIGENTE: mínimo 8 caracteres, con al menos
//    una letra y un número. Solo se exige al REGISTRAR: al
//    entrar se acepta cualquier clave para comprobar su hash,
//    para no dejar fuera a las cuentas antiguas.
// 3) BLOQUEO TRAS INTENTOS FALLIDOS: 5 fallos seguidos con el
//    mismo nombre bloquean el inicio de sesión 5 minutos.
// 4) SESIÓN CON CADUCIDAD: 24 horas. Una sesión más vieja se
//    descarta y se anota en la auditoría.
// 5) AUDITORÍA: cada registro, entrada, fallo, bloqueo y
//    cierre queda anotado (sin claves ni tokens) en
//    auditoria.ts, para poder revisarlo después.
// ============================================================

import * as Crypto from 'expo-crypto';
import {
  BLOQUEO_INTENTOS_MS,
  DURACION_SESION_MS,
  ITERACIONES_HASH_CLAVE,
  LARGO_MIN_CLAVE,
  LARGO_MIN_NOMBRE_USUARIO,
  MAX_INTENTOS_FALLIDOS,
} from '../constantes/limites';
import { Sesion, Usuario } from '../modelos/usuario';
import { generarId } from '../utilidades/ids';
import {
  CLAVE_SESION,
  CLAVE_USUARIOS,
  eliminarClave,
  guardarJson,
  leerJson,
} from './almacenamiento';
import {
  almacenSeguroDisponible,
  borrarTokenSeguro,
  guardarTokenSeguro,
  leerTokenSeguro,
} from './almacenSeguro';
import { registrarEvento } from './auditoria';

/** Mensajes de error de autenticación (un solo lugar los define). */
export const MENSAJE_NOMBRE_CORTO = `El nombre de usuario debe tener al menos ${LARGO_MIN_NOMBRE_USUARIO} caracteres.`;
export const MENSAJE_CLAVE_CORTA = `La clave debe tener al menos ${LARGO_MIN_CLAVE} caracteres.`;
export const MENSAJE_CLAVE_DEBIL =
  'La clave debe tener al menos 8 caracteres, con al menos una letra y un número.';
export const MENSAJE_NOMBRE_EN_USO =
  'Ese nombre de usuario ya está registrado: elige otro o inicia sesión.';
export const MENSAJE_CREDENCIALES_INVALIDAS =
  'Nombre de usuario o clave incorrectos. Revisa los datos e inténtalo de nuevo.';
export const MENSAJE_CUENTA_BLOQUEADA =
  'Demasiados intentos fallidos. Espera 5 minutos e inténtalo de nuevo.';

/** Clave del registro de intentos fallidos por nombre de usuario. */
export const CLAVE_INTENTOS = 'mis-tareas:intentos-fallidos';

/** Nombre normalizado (sin espacios ni mayúsculas) para comparar y contar. */
function normalizarNombre(nombre: string): string {
  return nombre.trim().toLowerCase();
}

/**
 * Convierte bytes aleatorios a texto hexadecimal, para guardar
 * la sal y el token como cadenas legibles.
 */
function bytesAHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

/** Genera una sal aleatoria de 16 bytes (32 caracteres hex). */
export function generarSal(): string {
  return bytesAHex(Crypto.getRandomBytes(16));
}

/** Genera un token de sesión aleatorio de 32 bytes (64 caracteres hex). */
export function generarTokenSesion(): string {
  return bytesAHex(Crypto.getRandomBytes(32));
}

/**
 * Calcula el hash de la clave repitiendo el SHA-256 las veces
 * indicadas (1000 por defecto). La primera vuelta mezcla
 * "sal:clave"; cada vuelta siguiente aplica el hash al
 * resultado anterior, siempre con la misma sal. Repetir el
 * hash es lo que encarece un ataque por fuerza bruta: el
 * atacante debe pagar las 1000 vueltas por cada clave que
 * prueba, mientras el usuario legítimo solo las paga una vez
 * al entrar.
 */
export async function calcularHash(
  clave: string,
  sal: string,
  iteraciones: number = ITERACIONES_HASH_CLAVE,
): Promise<string> {
  let actual = `${sal}:${clave}`;
  for (let vuelta = 0; vuelta < iteraciones; vuelta += 1) {
    actual = await Crypto.digestStringAsync(
      Crypto.CryptoDigestAlgorithm.SHA256,
      actual,
    );
  }
  return actual;
}

/**
 * ¿La clave cumple la política de la Unidad 3? Mínimo 8
 * caracteres, con al menos una letra y un número. Devuelve ''
 * si cumple, o el mensaje del primer problema.
 */
export function validarClaveFuerte(clave: string): string {
  if (clave.length < LARGO_MIN_CLAVE) return MENSAJE_CLAVE_CORTA;
  if (!/[A-Za-z]/.test(clave) || !/[0-9]/.test(clave)) return MENSAJE_CLAVE_DEBIL;
  return '';
}

/**
 * Valida nombre y clave al REGISTRAR (política completa).
 * Devuelve '' si ambos sirven, o el mensaje del primer
 * problema encontrado (la pantalla lo muestra tal cual).
 */
export function validarRegistro(nombre: string, clave: string): string {
  if (nombre.trim().length < LARGO_MIN_NOMBRE_USUARIO) return MENSAJE_NOMBRE_CORTO;
  return validarClaveFuerte(clave);
}

/**
 * Valida nombre y clave al ENTRAR. A propósito NO exige la
 * política de clave fuerte: una cuenta creada en la Unidad 2
 * con una clave corta debe poder entrar igual para comprobar
 * su hash (y migrarlo). Solo se pide que los campos no vengan
 * vacíos.
 */
export function validarCredenciales(nombre: string, clave: string): string {
  if (nombre.trim().length < LARGO_MIN_NOMBRE_USUARIO) return MENSAJE_NOMBRE_CORTO;
  if (clave.length === 0) return MENSAJE_CLAVE_CORTA;
  return '';
}

/** Lee todos los usuarios registrados (arreglo vacío si no hay ninguno). */
export async function leerUsuarios(): Promise<Usuario[]> {
  return (await leerJson<Usuario[]>(CLAVE_USUARIOS)) ?? [];
}

/** Guarda la lista completa de usuarios. */
async function guardarUsuarios(usuarios: Usuario[]): Promise<void> {
  await guardarJson(CLAVE_USUARIOS, usuarios);
}

/** Un registro de intentos fallidos por nombre normalizado. */
interface RegistroIntentos {
  [nombre: string]: { fallos: number; bloqueadoHasta: number | null };
}

async function leerIntentos(): Promise<RegistroIntentos> {
  return (await leerJson<RegistroIntentos>(CLAVE_INTENTOS)) ?? {};
}

async function guardarIntentos(intentos: RegistroIntentos): Promise<void> {
  await guardarJson(CLAVE_INTENTOS, intentos);
}

/**
 * ¿Está bloqueado el inicio de sesión para este nombre, y
 * cuánto bloqueo queda? Un bloqueo vencido se limpia solo.
 */
export async function consultarBloqueo(
  nombre: string,
): Promise<{ bloqueada: boolean; quedanMs: number }> {
  const intentos = await leerIntentos();
  const registro = intentos[normalizarNombre(nombre)];
  if (!registro || registro.bloqueadoHasta === null) {
    return { bloqueada: false, quedanMs: 0 };
  }
  const quedanMs = registro.bloqueadoHasta - Date.now();
  if (quedanMs <= 0) {
    delete intentos[normalizarNombre(nombre)];
    await guardarIntentos(intentos);
    return { bloqueada: false, quedanMs: 0 };
  }
  return { bloqueada: true, quedanMs };
}

/** Anota un intento fallido; al quinto, bloquea 5 minutos. */
async function registrarFallo(nombre: string): Promise<void> {
  const clave = normalizarNombre(nombre);
  const intentos = await leerIntentos();
  const registro = intentos[clave] ?? { fallos: 0, bloqueadoHasta: null };
  registro.fallos += 1;
  if (registro.fallos >= MAX_INTENTOS_FALLIDOS) {
    registro.bloqueadoHasta = Date.now() + BLOQUEO_INTENTOS_MS;
    await registrarEvento(
      'cuenta-bloqueada',
      nombre.trim(),
      `Bloqueo de 5 minutos tras ${registro.fallos} intentos fallidos.`,
    );
  }
  intentos[clave] = registro;
  await guardarIntentos(intentos);
}

/** Limpia los intentos fallidos de un nombre (al entrar con éxito). */
async function limpiarIntentos(nombre: string): Promise<void> {
  const intentos = await leerIntentos();
  delete intentos[normalizarNombre(nombre)];
  await guardarIntentos(intentos);
}

/** Verdadero si la sesión sigue dentro de sus 24 horas. */
export function sesionVigente(sesion: Sesion, ahora: number = Date.now()): boolean {
  return ahora - sesion.creadaEn <= DURACION_SESION_MS;
}

/**
 * Crea y guarda la sesión de un usuario que acaba de entrar.
 * El token va al almacén seguro cuando el dispositivo lo
 * tiene; en ese caso la copia guardada en AsyncStorage lleva
 * el token vacío, para que el token no viva en dos lugares.
 * En la web, sin almacén seguro, la sesión guardada lleva
 * el token, como en la Unidad 2.
 */
async function crearSesion(usuario: Usuario): Promise<Sesion> {
  const sesion: Sesion = {
    usuarioId: usuario.id,
    nombre: usuario.nombre,
    token: generarTokenSesion(),
    creadaEn: Date.now(),
  };
  const enSeguro = await guardarTokenSeguro(sesion.token);
  await guardarJson(CLAVE_SESION, enSeguro ? { ...sesion, token: '' } : sesion);
  return sesion;
}

/**
 * Registra un usuario nuevo y deja su sesión iniciada.
 * Falla si los datos no pasan la validación o si el nombre
 * ya está en uso (la comparación no distingue mayúsculas).
 */
export async function registrarUsuario(nombre: string, clave: string): Promise<Sesion> {
  const problema = validarRegistro(nombre, clave);
  if (problema !== '') throw new Error(problema);

  const nombreLimpio = nombre.trim();
  const usuarios = await leerUsuarios();
  const enUso = usuarios.some(
    (usuario) => usuario.nombre.toLowerCase() === nombreLimpio.toLowerCase(),
  );
  if (enUso) throw new Error(MENSAJE_NOMBRE_EN_USO);

  const sal = generarSal();
  const nuevo: Usuario = {
    id: generarId(),
    nombre: nombreLimpio,
    hashClave: await calcularHash(clave, sal),
    sal,
    iteracionesHash: ITERACIONES_HASH_CLAVE,
    creadoEn: Date.now(),
  };
  await guardarUsuarios([...usuarios, nuevo]);
  await registrarEvento('registro', nombreLimpio, 'Cuenta creada en este dispositivo.');
  return crearSesion(nuevo);
}

/**
 * Inicia sesión con nombre y clave. El mensaje de error es
 * el mismo exista o no el usuario, para no revelar qué
 * nombres están registrados (buena práctica de seguridad).
 * Cada fallo se cuenta: al quinto, la cuenta se bloquea 5
 * minutos y el bloqueo también se anota en la auditoría.
 */
export async function iniciarSesion(nombre: string, clave: string): Promise<Sesion> {
  const nombreLimpio = nombre.trim();
  const bloqueo = await consultarBloqueo(nombreLimpio);
  if (bloqueo.bloqueada) {
    await registrarEvento(
      'intento-bloqueado',
      nombreLimpio,
      'Intento de entrada con la cuenta bloqueada.',
    );
    throw new Error(MENSAJE_CUENTA_BLOQUEADA);
  }

  const usuarios = await leerUsuarios();
  const indice = usuarios.findIndex(
    (candidato) => candidato.nombre.toLowerCase() === nombreLimpio.toLowerCase(),
  );
  const usuario = indice === -1 ? undefined : usuarios[indice];
  // Sin valor = hash heredado de la Unidad 2 (una sola iteración).
  const iteraciones = usuario?.iteracionesHash ?? 1;
  const hashIntento =
    usuario === undefined ? '' : await calcularHash(clave, usuario.sal, iteraciones);
  if (usuario === undefined || hashIntento !== usuario.hashClave) {
    await registrarFallo(nombreLimpio);
    await registrarEvento(
      'inicio-sesion-fallo',
      nombreLimpio,
      'Clave incorrecta o usuario inexistente.',
    );
    throw new Error(MENSAJE_CREDENCIALES_INVALIDAS);
  }

  // Migración transparente: un hash heredado de una sola
  // iteración se recalcula con 1000 y se guarda, sin pedir
  // nada al usuario (la clave escrita era la correcta).
  let migroHash = false;
  if (iteraciones !== ITERACIONES_HASH_CLAVE) {
    usuario.hashClave = await calcularHash(clave, usuario.sal);
    usuario.iteracionesHash = ITERACIONES_HASH_CLAVE;
    usuarios[indice] = usuario;
    await guardarUsuarios(usuarios);
    migroHash = true;
  }

  await limpiarIntentos(nombreLimpio);
  const sesion = await crearSesion(usuario);
  await registrarEvento(
    'inicio-sesion-ok',
    nombreLimpio,
    migroHash
      ? 'Entrada correcta; hash actualizado a 1000 iteraciones.'
      : 'Entrada correcta.',
  );
  return sesion;
}

/** Cierra la sesión: borra el token guardado en el dispositivo. */
export async function cerrarSesion(): Promise<void> {
  const sesion = await obtenerSesionSinAuditar();
  await eliminarClave(CLAVE_SESION);
  await borrarTokenSeguro();
  await registrarEvento(
    'cierre-sesion',
    sesion?.nombre ?? '',
    'Sesión cerrada por el usuario.',
  );
}

/**
 * Devuelve la sesión guardada, o null si nadie ha entrado,
 * si caducó (más de 24 horas) o si el token ya no está en el
 * almacén seguro. Una sesión caducada se borra y se anota.
 */
export async function obtenerSesion(): Promise<Sesion | null> {
  const sesion = await obtenerSesionSinAuditar();
  if (sesion === null) return null;
  if (!sesionVigente(sesion)) {
    await eliminarClave(CLAVE_SESION);
    await borrarTokenSeguro();
    await registrarEvento(
      'sesion-expirada',
      sesion.nombre,
      'La sesión superó las 24 horas y se cerró.',
    );
    return null;
  }
  return sesion;
}

/**
 * Lectura de la sesión sin el control de caducidad (uso
 * interno: cerrar sesión y la propia comprobación de
 * caducidad). En el teléfono, el token manda desde el
 * almacén seguro: si no está ahí, la sesión no vale.
 */
async function obtenerSesionSinAuditar(): Promise<Sesion | null> {
  const guardada = await leerJson<Sesion>(CLAVE_SESION);
  if (guardada === null) return null;
  if (!(await almacenSeguroDisponible())) {
    // Sin almacén seguro (web): la sesión guardada lleva el token.
    return guardada.token === '' ? null : guardada;
  }
  // Con almacén seguro (teléfono): el token manda desde ahí;
  // si no está, la sesión no vale.
  const tokenSeguro = await leerTokenSeguro();
  if (tokenSeguro === null) return null;
  return { ...guardada, token: tokenSeguro };
}
