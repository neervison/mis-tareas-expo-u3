// ============================================================
// PRUEBAS: registro de auditoría (Unidad 3)
// ------------------------------------------------------------
// AsyncStorage, expo-crypto y expo-secure-store se reemplazan
// por dobles en memoria. Se verifica que los eventos de
// seguridad se anoten en orden, que el registro tenga tope
// (200 eventos) y que nunca guarde claves ni tokens.
// ============================================================

import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { restablecerCacheAlmacenSeguro } from '../src/servicios/almacenSeguro';
import {
  cerrarSesion,
  iniciarSesion,
  registrarUsuario,
} from '../src/servicios/autenticacion';
import {
  leerEventos,
  limpiarAuditoria,
  registrarEvento,
} from '../src/servicios/auditoria';

jest.mock('@react-native-async-storage/async-storage', () => {
  const tienda = new Map<string, string>();
  return {
    __esModule: true,
    default: {
      getItem: jest.fn(async (clave: string) => tienda.get(clave) ?? null),
      setItem: jest.fn(async (clave: string, valor: string) => {
        tienda.set(clave, valor);
      }),
      removeItem: jest.fn(async (clave: string) => {
        tienda.delete(clave);
      }),
      __reset: () => tienda.clear(),
    },
  };
});

jest.mock('expo-crypto', () => {
  const nodeCrypto = require('node:crypto');
  return {
    __esModule: true,
    getRandomBytes: jest.fn(
      (cantidad: number) => new Uint8Array(nodeCrypto.randomBytes(cantidad)),
    ),
    digestStringAsync: jest.fn(async (_algoritmo: string, datos: string) =>
      nodeCrypto.createHash('sha256').update(datos).digest('hex'),
    ),
    CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
  };
});

jest.mock('expo-secure-store', () => {
  const tienda = new Map<string, string>();
  return {
    __esModule: true,
    isAvailableAsync: jest.fn(async () => true),
    setItemAsync: jest.fn(async (clave: string, valor: string) => {
      tienda.set(clave, valor);
    }),
    getItemAsync: jest.fn(async (clave: string) => tienda.get(clave) ?? null),
    deleteItemAsync: jest.fn(async (clave: string) => {
      tienda.delete(clave);
    }),
    __reset: () => tienda.clear(),
  };
});

beforeEach(() => {
  (AsyncStorage as unknown as { __reset: () => void }).__reset();
  const secureStore = require('expo-secure-store') as unknown as {
    __reset: () => void;
  };
  secureStore.__reset();
  restablecerCacheAlmacenSeguro();
  jest.clearAllMocks();
});

describe('registro de auditoría', () => {
  test('anota registro, entrada, fallo y cierre en orden y sin datos secretos', async () => {
    await registrarUsuario('Ana', 'Clave123');
    await expect(iniciarSesion('Ana', 'mala1234')).rejects.toThrow();
    await iniciarSesion('Ana', 'Clave123');
    await cerrarSesion();

    const eventos = await leerEventos();
    // El registro anota 'registro' (no un inicio de sesión aparte):
    // crear la cuenta ya deja la sesión iniciada.
    expect(eventos.map((evento) => evento.tipo)).toEqual([
      'registro',
      'inicio-sesion-fallo',
      'inicio-sesion-ok',
      'cierre-sesion',
    ]);
    expect(eventos.every((evento) => evento.usuario === 'Ana')).toBe(true);
    // Nunca se guardan la clave ni el token en la auditoría.
    const texto = JSON.stringify(eventos);
    expect(texto).not.toContain('Clave123');
    expect(texto).not.toContain('mala1234');
    const sesion = eventos.find((evento) => evento.tipo === 'inicio-sesion-ok');
    expect(sesion?.detalle).not.toMatch(/[0-9a-f]{64}/);
  });

  test('cinco fallos seguidos anotan el bloqueo de la cuenta', async () => {
    await registrarUsuario('Ana', 'Clave123');
    for (let intento = 0; intento < 5; intento += 1) {
      await expect(iniciarSesion('Ana', 'mala1234')).rejects.toThrow();
    }

    const eventos = await leerEventos();
    expect(eventos.some((evento) => evento.tipo === 'cuenta-bloqueada')).toBe(true);
    expect(
      eventos.filter((evento) => evento.tipo === 'inicio-sesion-fallo'),
    ).toHaveLength(5);
  });

  test('el registro conserva como máximo los 200 eventos más recientes', async () => {
    for (let i = 0; i < 205; i += 1) {
      await registrarEvento('inicio-sesion-fallo', 'Ana', `Evento ${i}`);
    }

    const eventos = await leerEventos();
    expect(eventos).toHaveLength(200);
    expect(eventos[0].detalle).toBe('Evento 5');
    expect(eventos[199].detalle).toBe('Evento 204');
  });

  test('limpiarAuditoria vacía el registro', async () => {
    await registrarEvento('registro', 'Ana', 'Cuenta creada.');
    expect(await leerEventos()).toHaveLength(1);

    await limpiarAuditoria();

    expect(await leerEventos()).toHaveLength(0);
  });
});
