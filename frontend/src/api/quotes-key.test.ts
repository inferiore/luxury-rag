import { afterEach, describe, expect, it, vi } from 'vitest';
import { installMemoryStorage } from '../test/mocks';
import {
  clearQuotesKey,
  getQuotesKey,
  QUOTES_KEY_STORAGE,
  quotesAuthHeaders,
  setQuotesKey,
} from './quotes-key';

afterEach(() => vi.unstubAllGlobals());

describe('quotes-key', () => {
  it('getQuotesKey devuelve "" si no hay key', () => {
    installMemoryStorage();
    expect(getQuotesKey()).toBe('');
  });

  it('getQuotesKey devuelve "" si localStorage no está disponible', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('blocked');
      },
    });
    expect(getQuotesKey()).toBe('');
  });

  it('setQuotesKey guarda la key sin espacios', () => {
    const storage = installMemoryStorage();
    setQuotesKey('  abc  ');
    expect(storage.setItem).toHaveBeenCalledWith(QUOTES_KEY_STORAGE, 'abc');
    expect(getQuotesKey()).toBe('abc');
  });

  it('clearQuotesKey elimina la key', () => {
    installMemoryStorage({ [QUOTES_KEY_STORAGE]: 'abc' });
    clearQuotesKey();
    expect(getQuotesKey()).toBe('');
  });

  it('quotesAuthHeaders arma el header Bearer', () => {
    installMemoryStorage({ [QUOTES_KEY_STORAGE]: 'k1' });
    expect(quotesAuthHeaders()).toEqual({ Authorization: 'Bearer k1' });
  });
});
