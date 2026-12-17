import 'reflect-metadata';

import { Injectable, Module } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { z } from 'zod';
import { describe, expect, it } from 'vitest';

import type { InferEnv, XNestConfigModuleOptions } from './config.types.js';
import {
  XNEST_CONFIG,
  XNestConfigModule,
  XNestConfigService,
} from './config.module.js';
import { createEnvSchema, EnvValidationError } from './env.validator.js';

const schema = createEnvSchema({
  NODE_ENV: z.enum(['development', 'test', 'production']),
  PORT: z.coerce.number().int().positive(),
  API_SECRET: z.string().min(8),
});

type Env = InferEnv<typeof schema>;

const baseEnv = {
  NODE_ENV: 'test',
  PORT: '3000',
  API_SECRET: 'super-secret-value',
};

const compile = async (source: Record<string, string>) =>
  Test.createTestingModule({
    imports: [
      XNestConfigModule.forRoot({
        schema,
        source,
      }),
    ],
  }).compile();

describe('XNestConfigModule', () => {
  it('forRoot registers a dynamic module with DI exports', () => {
    const dynamicModule = XNestConfigModule.forRoot({
      schema,
      source: baseEnv,
    });

    expect(dynamicModule.module).toBe(XNestConfigModule);
    expect(dynamicModule.global).toBe(false);
    expect(dynamicModule.exports).toEqual([
      XNEST_CONFIG,
      XNestConfigService,
    ]);
  });

  it('forRoot compiles and exposes a typed getter', async () => {
    const moduleRef = await compile(baseEnv);
    const config = moduleRef.get<XNestConfigService<Env>>(XNestConfigService);

    expect(config.get('NODE_ENV')).toBe('test');
    expect(config.get('PORT')).toBe(3000);
    expect(config.get('API_SECRET')).toBe('super-secret-value');
    expect(config.all).toEqual({
      NODE_ENV: 'test',
      PORT: 3000,
      API_SECRET: 'super-secret-value',
    });
  });

  it('forRootAsync compiles with injected options', async () => {
    @Injectable()
    class OptionsProvider {
      readonly options: XNestConfigModuleOptions<typeof schema> = {
        schema,
        source: baseEnv,
      };
    }

    @Module({
      providers: [OptionsProvider],
      exports: [OptionsProvider],
    })
    class OptionsModule {}

    const moduleRef = await Test.createTestingModule({
      imports: [
        XNestConfigModule.forRootAsync({
          imports: [OptionsModule],
          inject: [OptionsProvider],
          useFactory: (options: unknown) =>
            (options as OptionsProvider).options,
        }),
      ],
    }).compile();

    const config = moduleRef.get<XNestConfigService<Env>>(XNestConfigService);
    expect(config.get('PORT')).toBe(3000);
  });

  it('keeps no shared mutable state across registrations', async () => {
    const first = await compile({ ...baseEnv, PORT: '3000' });
    const second = await compile({ ...baseEnv, PORT: '4000' });

    expect(
      first.get<XNestConfigService<Env>>(XNestConfigService).get('PORT'),
    ).toBe(3000);
    expect(
      second.get<XNestConfigService<Env>>(XNestConfigService).get('PORT'),
    ).toBe(4000);
  });

  it('fails fast on invalid env when registering forRoot', () => {
    expect(() =>
      XNestConfigModule.forRoot({ schema, source: { NODE_ENV: 'test' } }),
    ).toThrow(EnvValidationError);
  });

  it('supports global registration', () => {
    const dynamicModule = XNestConfigModule.forRoot({
      schema,
      source: baseEnv,
      isGlobal: true,
    });

    expect(dynamicModule.global).toBe(true);
  });

  it('forRootAsync compiles with minimal options', async () => {
    const dynamicModule = XNestConfigModule.forRootAsync({
      isGlobal: true,
      useFactory: async () => ({ schema, source: baseEnv }),
    });

    expect(dynamicModule.global).toBe(true);
    expect(dynamicModule.imports).toEqual([]);
    expect(dynamicModule.providers).toEqual([
      expect.objectContaining({ inject: [] }),
      XNestConfigService,
    ]);

    const moduleRef = await Test.createTestingModule({
      imports: [dynamicModule],
    }).compile();
    expect(
      moduleRef.get<XNestConfigService<Env>>(XNestConfigService).get('PORT'),
    ).toBe(3000);
  });
});
