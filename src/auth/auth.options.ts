import type {
  AuthenticationModuleForRootOptions,
  AuthenticationModuleOptions,
} from '@nestjs/authentication';
import type { AuthorizationModuleOptions } from '@nestjs/authorization';
import { z } from 'zod';

import {
  createConfigNamespace,
  withDefaultNamespace,
  type ConfigNamespace,
} from '../common/config.js';
import { zodBooleanEnv } from '../common/env.js';

/** Environment shape accepted by auth config resolver. */
export type AuthEnv = NodeJS.ProcessEnv;

/** Extra xnest-kit auth options on top of Nest authentication options. */
export interface XNestApiKeyOptions {
  /** Prefix for generated keys, e.g. xnk_<id>_<secret>. */
  prefix?: string;
  /** WWW-Authenticate realm. */
  realm?: string;
}

export interface XNestAuthModuleOptions {
  /** Options passed to `AuthenticationModule.forRoot(...)`. */
  authentication?: AuthenticationModuleForRootOptions;
  /** Options passed to `AuthorizationModule.forRoot(...)`. */
  authorization?: AuthorizationModuleOptions & { enabled?: boolean };
  /** Register TypeORM entities/stores provided by xnest-kit. Default true. */
  useTypeormStores?: boolean;
  /** Route prefix for built-in controllers. Default 'auth'. */
  routePrefix?: string;
  /** Enable built-in controllers. Default true. */
  enableControllers?: boolean;
  /** Enable session cookie auth provider. Default true when session config exists. */
  enableSessionProvider?: boolean;
  /** Enable JWT bearer auth provider. Default true when accessToken config exists. */
  enableJwtProvider?: boolean;
  /** Enable API key provider. Default false. */
  enableApiKeyProvider?: boolean;
  /** API key provider options. */
  apiKey?: XNestApiKeyOptions;
}

const envSchema = z.object({
  AUTH_USE_TYPEORM_STORES: zodBooleanEnv.default(true),
  AUTH_ROUTE_PREFIX: z.string().min(1).default('auth'),
  AUTH_ENABLE_CONTROLLERS: zodBooleanEnv.default(true),
  AUTH_ENABLE_SESSION_PROVIDER: zodBooleanEnv.optional(),
  AUTH_ENABLE_JWT_PROVIDER: zodBooleanEnv.optional(),
  AUTH_ALLOW_IN_MEMORY_STORAGE: zodBooleanEnv.optional(),
  AUTH_JWT_SECRET: z.string().min(32).optional(),
  AUTH_JWT_ISSUER: z.string().min(1).optional(),
  AUTH_JWT_AUDIENCE: z.string().min(1).optional(),
  AUTH_ENABLE_API_KEY_PROVIDER: zodBooleanEnv.default(false),
  AUTH_API_KEY_PREFIX: z.string().min(1).max(16).optional(),
  AUTH_API_KEY_REALM: z.string().min(1).optional(),
});

/** Resolved options used by the auth module. */
export interface ResolvedXNestAuthModuleOptions extends XNestAuthModuleOptions {
  authentication: AuthenticationModuleForRootOptions;
  authorization: AuthorizationModuleOptions & { enabled?: boolean };
  useTypeormStores: boolean;
  routePrefix: string;
  enableControllers: boolean;
}

function resolveDefaults(
  options: XNestAuthModuleOptions,
  env: AuthEnv,
): ResolvedXNestAuthModuleOptions {
  const parsed = envSchema.parse(env);

  const accessTokenFromEnv: AuthenticationModuleOptions['accessToken'] =
    parsed.AUTH_JWT_SECRET
      ? {
          key: parsed.AUTH_JWT_SECRET,
          ...(parsed.AUTH_JWT_ISSUER ? { issuer: parsed.AUTH_JWT_ISSUER } : {}),
          ...(parsed.AUTH_JWT_AUDIENCE ? { audience: parsed.AUTH_JWT_AUDIENCE } : {}),
        }
      : undefined;

  const authentication: AuthenticationModuleForRootOptions = {
    ...(accessTokenFromEnv ? { accessToken: accessTokenFromEnv } : {}),
    ...(parsed.AUTH_ALLOW_IN_MEMORY_STORAGE === undefined
      ? {}
      : { allowInMemoryStorage: parsed.AUTH_ALLOW_IN_MEMORY_STORAGE }),
    ...options.authentication,
  };

  const enableSessionProvider =
    options.enableSessionProvider ??
    parsed.AUTH_ENABLE_SESSION_PROVIDER ??
    authentication.session !== undefined;
  const enableJwtProvider =
    options.enableJwtProvider ??
    parsed.AUTH_ENABLE_JWT_PROVIDER ??
    authentication.accessToken !== undefined;

  const enableApiKeyProvider =
    options.enableApiKeyProvider ?? parsed.AUTH_ENABLE_API_KEY_PROVIDER ?? false;

  return {
    ...options,
    authentication,
    authorization: { enabled: true, ...(options.authorization ?? {}) },
    useTypeormStores: options.useTypeormStores ?? parsed.AUTH_USE_TYPEORM_STORES,
    routePrefix: options.routePrefix ?? parsed.AUTH_ROUTE_PREFIX,
    enableControllers: options.enableControllers ?? parsed.AUTH_ENABLE_CONTROLLERS,
    enableSessionProvider,
    enableJwtProvider,
    enableApiKeyProvider,
    apiKey: {
      prefix: options.apiKey?.prefix ?? parsed.AUTH_API_KEY_PREFIX ?? 'xnk',
      realm: options.apiKey?.realm ?? parsed.AUTH_API_KEY_REALM ?? 'api',
    },
  };
}

/** Creates a namespaced auth config from env defaults and overrides. */
export const resolveConfig = (
  options: XNestAuthModuleOptions = {},
  env: AuthEnv = process.env,
): ConfigNamespace<ResolvedXNestAuthModuleOptions> =>
  createConfigNamespace('auth', () => resolveDefaults(options, env));

/** Callable config that also exposes the default namespace's `KEY`/`asProvider()`. */
export type AuthConfig = typeof resolveConfig &
  ConfigNamespace<ResolvedXNestAuthModuleOptions>;

const defaultNamespace = resolveConfig();

/**
 * Auth configuration for `xnest-kit/auth`.
 *
 * Wraps NestJS Authentication/Authorization options and keeps them pass-through.
 */
export const authConfig: AuthConfig = withDefaultNamespace(
  resolveConfig,
  defaultNamespace,
);
