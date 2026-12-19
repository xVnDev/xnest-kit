import type { I18nModuleAsyncOptions } from '@nestjs/i18n';
import { JsonI18nLoader } from '@nestjs/i18n';
import { describe, expect, it } from 'vitest';

import { i18nConfig, resolveConfig } from './index.js';

describe('i18nConfig', () => {
  it('is a callable namespaced config factory', () => {
    expect(typeof i18nConfig).toBe('function');
    expect(typeof resolveConfig).toBe('function');
    expect(i18nConfig().KEY).toBe(i18nConfig.KEY);

    const provider = i18nConfig.asProvider();
    expect(provider).toMatchObject({
      inject: [i18nConfig.KEY],
      useFactory: expect.any(Function),
    });
    const resolved = i18nConfig()();
    expect(provider.useFactory(resolved)).toBe(resolved);

    const asyncOptions: I18nModuleAsyncOptions[] = [
      i18nConfig.asProvider(),
      i18nConfig().asProvider(),
      i18nConfig({ defaultLocale: 'fr' }).asProvider(),
    ];
    expect(asyncOptions).toHaveLength(3);
  });

  it('resolves defaults and env values', () => {
    const defaults = resolveConfig({}, {})();
    expect(defaults.loader).toBeInstanceOf(JsonI18nLoader);
    expect(defaults).toMatchObject({
      defaultLocale: 'en',
      missingKey: 'fallback',
      logMissingKeys: 'once',
      responseHeaders: true,
    });

    expect(
      resolveConfig(
        {},
        {
          I18N_PATH: 'locales',
          I18N_WATCH: 'true',
          I18N_DEFAULT_LOCALE: 'pl',
          I18N_SUPPORTED_LOCALES: 'en, pl ,de',
          I18N_MISSING_KEY: 'throw',
          I18N_LOG_MISSING_KEYS: 'never',
          I18N_RESPONSE_HEADERS: '0',
        },
      )(),
    ).toMatchObject({
      defaultLocale: 'pl',
      supportedLocales: ['en', ' pl ', 'de'],
      missingKey: 'throw',
      logMissingKeys: 'never',
      responseHeaders: false,
    });
  });

  it('applies caller overrides last', () => {
    expect(
      resolveConfig({ defaultLocale: 'fr' }, { I18N_DEFAULT_LOCALE: 'pl' })(),
    ).toMatchObject({ defaultLocale: 'fr' });
  });

  it('throws on invalid env values', () => {
    expect(() => resolveConfig({}, { I18N_MISSING_KEY: 'boom' })()).toThrow();
    expect(() =>
      resolveConfig({}, { I18N_RESPONSE_HEADERS: 'yes' })(),
    ).toThrow();
  });
});
