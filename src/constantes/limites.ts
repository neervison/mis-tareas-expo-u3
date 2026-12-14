// ============================================================
// CONSTANTES: límites de la aplicación
// ------------------------------------------------------------
// Buena práctica aplicada: NADA DE "NÚMEROS MÁGICOS". Los
// valores que podrían cambiar (cuánto texto acepta cada campo)
// se definen UNA vez, con nombre, y el resto del código los
// importa. Si mañana el título aceptara más letras, se cambia
// solo aquí.
//
// Estos límites se APLICAN de verdad: el formulario los usa
// como maxLength de cada TextInput, para que ningún campo
// reciba un texto desmedido que rompa el diseño de la lista.
// ============================================================

/** Máximo de caracteres del título de una tarea. */
export const LARGO_MAX_TITULO = 80;

/** Máximo de caracteres de la descripción de una tarea. */
export const LARGO_MAX_DESCRIPCION = 240;

/** Mínimo de caracteres del nombre de usuario al registrarse. */
export const LARGO_MIN_NOMBRE_USUARIO = 3;

/** Máximo de caracteres del nombre de usuario. */
export const LARGO_MAX_NOMBRE_USUARIO = 30;

/**
 * Mínimo de caracteres de la clave al registrarse (Unidad 3: se subió
 * de 4 a 8 y se exige además al menos una letra y un número; ver
 * validarClaveFuerte en el servicio de autenticación).
 */
export const LARGO_MIN_CLAVE = 8;

/** Máximo de caracteres de la clave. */
export const LARGO_MAX_CLAVE = 64;

/**
 * Veces que se repite el SHA-256 al calcular el hash de la clave
 * (Unidad 3): un solo SHA-256 es rápido de probar por fuerza bruta;
 * repetirlo 1000 veces con la misma sal multiplica el costo del
 * ataque sin que el usuario lo note al entrar.
 */
export const ITERACIONES_HASH_CLAVE = 1000;

/** Intentos fallidos seguidos antes de bloquear el inicio de sesión. */
export const MAX_INTENTOS_FALLIDOS = 5;

/** Tiempo de bloqueo tras agotar los intentos fallidos (5 minutos). */
export const BLOQUEO_INTENTOS_MS = 5 * 60 * 1000;

/** Duración máxima de una sesión antes de pedir la clave de nuevo (24 h). */
export const DURACION_SESION_MS = 24 * 60 * 60 * 1000;
