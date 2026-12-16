import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { eliminarCuenta } from '../miListaScript.js';
import { setSession, getToken } from '../../auth.js';

const BASE_URL = 'https://api.test.local/api';

beforeEach(() => {
    sessionStorage.clear();
    window.GameBoXDApi = { BASE_URL };
    setSession('jwt-test', { token: 'jwt-test', miId: 7, nombre: 'ana' });
});

afterEach(() => {
    globalThis.fetch = undefined;
    sessionStorage.clear();
    vi.restoreAllMocks();
});

describe('eliminarCuenta', () => {
    it('envía DELETE /usuarios/me con el token y limpia la sesión', async () => {
        const fetchMock = vi.fn(async () => new Response(null, { status: 204 }));
        globalThis.fetch = fetchMock;

        const resultado = await eliminarCuenta();

        expect(fetchMock).toHaveBeenCalledWith(`${BASE_URL}/usuarios/me`, {
            method: 'DELETE',
            headers: { Authorization: 'Bearer jwt-test' },
        });
        expect(resultado).toBe('deleted');
        expect(getToken()).toBeNull();
    });

    it('trata un 401 como sesión caducada y limpia la sesión', async () => {
        globalThis.fetch = vi.fn(async () => new Response(null, { status: 401 }));

        const resultado = await eliminarCuenta();

        expect(resultado).toBe('session-expired');
        expect(getToken()).toBeNull();
    });

    it('conserva la sesión si el servidor falla', async () => {
        globalThis.fetch = vi.fn(async () => new Response(
            JSON.stringify({ error: 'fallo' }),
            { status: 500, headers: { 'Content-Type': 'application/json' } }
        ));

        const resultado = await eliminarCuenta();

        expect(resultado).toBe('error');
        expect(getToken()).toBe('jwt-test');
    });
});
