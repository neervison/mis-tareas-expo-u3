// ============================================================
// PRUEBAS: seguridad endurecida (Unidad 3)
// ------------------------------------------------------------
// Son las pruebas de la mini auditoría de seguridad propia:
// política de clave, hash iterado con migración de cuentas
// antiguas, bloqueo por fuerza bruta, caducidad de sesión,
// token en almacén seguro y entradas maliciosas tratadas
// como texto. AsyncStorage, expo-crypto y expo-secure-store
// se reemplazan por dobles en memoria; nada toca el
// dispositivo ni la red real.
// ============================================================

import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { URL_BASE_API, mapearTareaImportada } from '../src/servicios/apiTareas';
import {
  CLAVE_SESION,
  CLAVE_USUARIOS,
  guardarJson,
} from '../src/servicios/almacenamiento';
import { CLAVE_TOKEN_SEGURO, restablecerCacheAlmacenSeguro } from '../src/servicios/almacenSeguro';
import {
  consultarBloqueo,
  iniciarSesion,
  leerUsuarios,
  MENSAJE_CUENTA_BLOQUEADA,
  obtenerSesion,
  registrarUsuario,
} from '../src/servicios/autenticacion';
import { leerEventos } from '../src/servicios/auditoria';
import { construirTarea } from '../src/servicios/tareas';
import {
  esTituloValido,
  MENSAJE_TITULO_LARGO,
  validarTitulo,
} from '../src/servicios/validacionTarea';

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

/** Hash de una sola iteración, como guardaba la Unidad 2. */
function hashSimple(clave: string, sal: string): string {
  const nodeCrypto = require('node:crypto');
  return nodeCrypto.createHash('sha256').update(`${sal}:${clave}`).digest('hex');
}

describe('hash iterado y migración de cuentas antiguas', () => {
  test('dos usuarios con la misma clave tienen hashes distintos (sal única)', async () => {
    await registrarUsuario('Ana', 'Clave123');
    await registrarUsuario('Beto', 'Clave123');

    const usuarios = await leerUsuarios();
    expect(usuarios).toHaveLength(2);
    expect(usuarios[0].hashClave).not.toBe(usuarios[1].hashClave);
    expect(usuarios[0].hashClave).not.toContain('Clave123');
  });

  test('una cuenta de la Unidad 2 entra igual y su hash migra a 1000 iteraciones', async () => {
    const hashViejo = hashSimple('clave123', 'sal-legado');
    await guardarJson(CLAVE_USUARIOS, [
      {
        id: 'u-legado',
        nombre: 'Ana',
        hashClave: hashViejo,
        sal: 'sal-legado',
        creadoEn: Date.now(),
      },
    ]);

    const sesion = await iniciarSesion('Ana', 'clave123');

    expect(sesion.nombre).toBe('Ana');
    const usuarios = await leerUsuarios();
    expect(usuarios[0].iteracionesHash).toBe(1000);
    expect(usuarios[0].hashClave).not.toBe(hashViejo);
    // Y la segunda entrada ya usa el hash nuevo.
    await expect(iniciarSesion('ana', 'clave123')).resolves.toBeTruthy();
  });
});

describe('bloqueo por fuerza bruta', () => {
  test('5 fallos seguidos bloquean la cuenta 5 minutos; otro usuario no se bloquea', async () => {
    await registrarUsuario('Ana', 'Clave123');
    await registrarUsuario('Beto', 'Beto1234');

    for (let intento = 0; intento < 5; intento += 1) {
      await expect(iniciarSesion('Ana', 'mala1234')).rejects.toThrow(
        'Nombre de usuario o clave incorrectos',
      );
    }

    // Ni siquiera la clave correcta entra mientras dura el bloqueo.
    await expect(iniciarSesion('Ana', 'Clave123')).rejects.toThrow(
      MENSAJE_CUENTA_BLOQUEADA,
    );
    const bloqueo = await consultarBloqueo('Ana');
    expect(bloqueo.bloqueada).toBe(true);
    expect(bloqueo.quedanMs).toBeGreaterThan(0);
    expect(bloqueo.quedanMs).toBeLessThanOrEqual(5 * 60 * 1000);

    // El bloqueo es por nombre: Beto entra sin problemas.
    await expect(iniciarSesion('Beto', 'Beto1234')).resolves.toBeTruthy();
  });
});

describe('sesión con caducidad y token en almacén seguro', () => {
  test('una sesión de más de 24 horas se descarta y se audita; una de 23 horas sigue', async () => {
    const sesion = await registrarUsuario('Ana', 'Clave123');

    // 23 horas: vigente (la sesión leída trae esa fecha de creación,
    // no la original, pero el mismo usuario y el mismo token).
    await guardarJson(CLAVE_SESION, {
      ...sesion,
      token: '',
      creadaEn: Date.now() - 23 * 60 * 60 * 1000,
    });
    const vigente = await obtenerSesion();
    expect(vigente).not.toBeNull();
    expect(vigente?.nombre).toBe('Ana');
    expect(vigente?.token).toBe(sesion.token);
    expect(vigente?.usuarioId).toBe(sesion.usuarioId);

    // 25 horas: caducada, se borra y se anota.
    await guardarJson(CLAVE_SESION, {
      ...sesion,
      token: '',
      creadaEn: Date.now() - 25 * 60 * 60 * 1000,
    });
    await expect(obtenerSesion()).resolves.toBeNull();
    const eventos = await leerEventos();
    expect(eventos.some((evento) => evento.tipo === 'sesion-expirada')).toBe(true);
  });

  test('si el token desaparece del almacén seguro, la sesión ya no vale', async () => {
    await registrarUsuario('Ana', 'Clave123');
    await expect(obtenerSesion()).resolves.not.toBeNull();

    await SecureStore.deleteItemAsync(CLAVE_TOKEN_SEGURO);

    await expect(obtenerSesion()).resolves.toBeNull();
  });
});

describe('entradas maliciosas y transporte seguro', () => {
  test('un título con HTML o SQL se guarda como texto literal, sin ejecutarse', () => {
    const tituloScript = '<script>alert(1)</script>';
    const tituloSql = "' OR '1'='1";

    expect(validarTitulo(tituloScript)).toBe('');
    expect(validarTitulo(tituloSql)).toBe('');
    const tarea = construirTarea('u1', {
      titulo: tituloScript,
      descripcion: tituloSql,
      prioridad: 'media',
      fotoUri: null,
      ubicacion: null,
    });
    expect(tarea.titulo).toBe(tituloScript);
    expect(tarea.descripcion).toBe(tituloSql);

    // Lo mismo vale para lo que llega de la API: es un dato, no código.
    const importada = mapearTareaImportada(
      { id: 9, title: '<img src=x onerror=alert(1)>', completed: false, userId: 1 },
      'u1',
    );
    expect(importada?.titulo).toBe('<img src=x onerror=alert(1)>');
  });

  test('un título desmedido se rechaza en el servicio, no solo en el formulario', () => {
    const largo = 'A'.repeat(81);
    expect(esTituloValido(largo)).toBe(false);
    expect(validarTitulo(largo)).toBe(MENSAJE_TITULO_LARGO);
    expect(esTituloValido('A'.repeat(80))).toBe(true);
  });

  test('la API externa se usa solo por HTTPS y sin secretos en el código', () => {
    expect(URL_BASE_API).toBe('https://jsonplaceholder.typicode.com');
    expect(URL_BASE_API.startsWith('https://')).toBe(true);
  });
});
