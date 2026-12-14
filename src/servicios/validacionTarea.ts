// ============================================================
// SERVICIO: validación de los datos de una tarea
// ------------------------------------------------------------
// Buena práctica aplicada: SEPARACIÓN DE RESPONSABILIDADES.
// Antes, la regla "el título es obligatorio" vivía dentro del
// componente del formulario. Ahora vive aquí, como FUNCIONES
// PURAS (no dependen de React ni de la pantalla): reciben un
// texto y devuelven un resultado. Ventajas:
// - El formulario solo dibuja; la REGLA es del servicio.
// - La misma regla se puede probar sola, sin pantalla, y
//   reutilizar en cualquier otra pantalla que cree tareas.
//
// El servicio también NORMALIZA el texto (quita los espacios
// de los extremos, "trim") y lo usa el hook useTareas al
// guardar, para que nunca queden títulos como "  Comprar  ".
// ============================================================

import { LARGO_MAX_TITULO } from '../constantes/limites';

/** Mensaje que se muestra cuando se intenta guardar sin título. */
export const MENSAJE_TITULO_OBLIGATORIO = 'El título es obligatorio: escribe qué tienes que hacer.';

/** Mensaje cuando el título supera el largo máximo permitido. */
export const MENSAJE_TITULO_LARGO = `El título no puede tener más de ${LARGO_MAX_TITULO} caracteres.`;

/**
 * Quita los espacios del principio y del final de un texto.
 * Es la normalización que se aplica a título y descripción
 * antes de guardar la tarea.
 */
export function normalizarTexto(texto: string): string {
  return texto.trim();
}

/**
 * Verdadero si el título sirve para crear una tarea:
 * debe tener al menos un carácter que no sea espacio y no
 * superar el largo máximo. El tope también se aplica aquí
 * (no solo en el maxLength del formulario), para que ningún
 * otro camino —importación, edición programática— guarde un
 * título desmedido que rompa el diseño de la lista.
 */
export function esTituloValido(titulo: string): boolean {
  const largo = normalizarTexto(titulo).length;
  return largo > 0 && largo <= LARGO_MAX_TITULO;
}

/**
 * Devuelve el mensaje de error del título, o '' (vacío) si el
 * título es válido. El formulario muestra este mensaje tal cual
 * bajo el campo, así la regla y su texto viven en un solo lugar.
 */
export function validarTitulo(titulo: string): string {
  const largo = normalizarTexto(titulo).length;
  if (largo === 0) return MENSAJE_TITULO_OBLIGATORIO;
  if (largo > LARGO_MAX_TITULO) return MENSAJE_TITULO_LARGO;
  return '';
}
