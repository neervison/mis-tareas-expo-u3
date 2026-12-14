// ============================================================
// SERVICIO: almacenamiento seguro del token de sesión
// ------------------------------------------------------------
// Buena práctica aplicada: SEPARACIÓN DE RESPONSABILIDADES +
// DEFENSA EN PROFUNDIDAD. El token de sesión es lo único que
// demuestra que alguien ya entró: en el teléfono no debe vivir
// junto a los datos comunes, sino en el almacén del sistema
// (Keychain en iOS, Keystore en Android), cifrado por el
// propio sistema operativo. Eso es lo que hace expo-secure-store.
//
// LÍMITE REAL DE LA WEB (decisión documentada, no forzada):
// expo-secure-store solo está disponible en Android e iOS; su
// módulo web está vacío y `isAvailableAsync()` resuelve false.
// Por eso este servicio decide en tiempo de ejecución: si el
// almacén seguro no está disponible (web), devuelve false y
// quien llama guarda el token dentro de la sesión de
// AsyncStorage, como en la Unidad 2. La web no tiene llavero
// del sistema, así que forzar SecureStore ahí no añadiría
// seguridad y rompería el build web. En el teléfono, en
// cambio, el token nunca pasa por AsyncStorage.
//
// Solo el TOKEN vive aquí: el resto de la sesión (usuario,
// nombre, fecha) sigue en AsyncStorage, porque no es secreto.
// ============================================================

import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

/** Clave del token de sesión dentro del almacén seguro. */
export const CLAVE_TOKEN_SEGURO = 'mis-tareas.token-sesion';

/**
 * ¿Está disponible el almacén seguro en este dispositivo?
 * Se pregunta una sola vez y se guarda la respuesta: en la
 * web es siempre false (no hay llavero del sistema).
 */
let disponible: boolean | null = null;

export async function almacenSeguroDisponible(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  if (disponible !== null) return disponible;
  try {
    disponible = await SecureStore.isAvailableAsync();
  } catch {
    disponible = false;
  }
  return disponible;
}

/** Solo para pruebas: olvida la respuesta guardada. */
export function restablecerCacheAlmacenSeguro(): void {
  disponible = null;
}

/**
 * Guarda el token en el almacén seguro. Devuelve true si
 * quedó guardado ahí, false si no había almacén seguro
 * (quien llama usa entonces el almacenamiento común).
 */
export async function guardarTokenSeguro(token: string): Promise<boolean> {
  if (!(await almacenSeguroDisponible())) return false;
  await SecureStore.setItemAsync(CLAVE_TOKEN_SEGURO, token);
  return true;
}

/** Lee el token del almacén seguro, o null si no hay. */
export async function leerTokenSeguro(): Promise<string | null> {
  if (!(await almacenSeguroDisponible())) return null;
  return SecureStore.getItemAsync(CLAVE_TOKEN_SEGURO);
}

/** Borra el token del almacén seguro (al cerrar sesión). */
export async function borrarTokenSeguro(): Promise<void> {
  if (!(await almacenSeguroDisponible())) return;
  try {
    await SecureStore.deleteItemAsync(CLAVE_TOKEN_SEGURO);
  } catch {
    // El token ya no estaba: no hay nada que borrar.
  }
}
