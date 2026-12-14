// ============================================================
// SERVICIO: registro de auditoría (eventos de seguridad)
// ------------------------------------------------------------
// Buena práctica aplicada: SEPARACIÓN DE RESPONSABILIDADES.
// Todo lo que la app registra sobre seguridad vive aquí y no
// en el servicio de autenticación: un archivo, una razón de
// cambio. La auditoría no decide nada (no bloquea ni permite);
// solo ANOTA lo que pasó, con fecha, para poder revisarlo
// después: quién entró, quién falló, qué cuenta se bloqueó y
// qué sesión caducó.
//
// QUÉ SE GUARDA Y QUÉ NO: se guardan el tipo de evento, la
// fecha y el nombre de usuario, nunca la clave ni el token ni
// el hash. El registro vive en el dispositivo, junto al resto
// de los datos locales, y se conservan como máximo los 200
// eventos más recientes para que no crezca sin límite.
// ============================================================

import { generarId } from '../utilidades/ids';
import { guardarJson, leerJson } from './almacenamiento';

/** Clave del registro de auditoría en el almacenamiento local. */
export const CLAVE_AUDITORIA = 'mis-tareas:auditoria';

/** Máximo de eventos guardados (los más antiguos se descartan). */
export const MAX_EVENTOS_AUDITORIA = 200;

/** Tipos de evento que registra la auditoría. */
export type TipoEventoAuditoria =
  | 'registro'
  | 'inicio-sesion-ok'
  | 'inicio-sesion-fallo'
  | 'cuenta-bloqueada'
  | 'intento-bloqueado'
  | 'cierre-sesion'
  | 'sesion-expirada';

/** Un evento de auditoría: qué pasó, cuándo y a quién. */
export interface EventoAuditoria {
  /** Identificador único del evento. */
  id: string;
  /** Fecha del evento, en milisegundos. */
  fecha: number;
  /** Qué ocurrió. */
  tipo: TipoEventoAuditoria;
  /** Nombre de usuario implicado ('' si no se conoce). */
  usuario: string;
  /** Detalle corto en español, sin datos secretos. */
  detalle: string;
}

/** Lee todos los eventos guardados (arreglo vacío si no hay). */
export async function leerEventos(): Promise<EventoAuditoria[]> {
  return (await leerJson<EventoAuditoria[]>(CLAVE_AUDITORIA)) ?? [];
}

/**
 * Anota un evento al final del registro y descarta los más
 * antiguos si se supera el máximo. Nunca guarda claves,
 * tokens ni hashes: solo el tipo, la fecha y el usuario.
 */
export async function registrarEvento(
  tipo: TipoEventoAuditoria,
  usuario: string,
  detalle: string,
): Promise<void> {
  const eventos = await leerEventos();
  eventos.push({
    id: generarId(),
    fecha: Date.now(),
    tipo,
    usuario,
    detalle,
  });
  await guardarJson(
    CLAVE_AUDITORIA,
    eventos.slice(-MAX_EVENTOS_AUDITORIA),
  );
}

/** Borra el registro completo (solo se usa en las pruebas). */
export async function limpiarAuditoria(): Promise<void> {
  await guardarJson(CLAVE_AUDITORIA, []);
}
