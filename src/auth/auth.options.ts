/**
 * Configuration surface for `xnest-kit/auth`.
 *
 * The resolver merges environment variables with explicit options and keeps
 * the full `AuthenticationModuleForRootOptions` object pass-through, so every
 * NestJS Authentication feature remains available. It also resolves the
 * xnest-kit additions: TypeORM stores, built-in controllers, and default
 * credential providers.
 *
 * @see https://docs.nestjs.com/application/configuration.md
 * @see https://docs.nestjs.com/security/authentication.md
 * @see https://docs.nestjs.com/security/authorization.md
 * @see https://docs.nestjs.com/data/typeorm.md
 */

import type {
  AuthenticationModuleForRootOptions,
  AuthenticationModuleOptions,
} from '@nestjs/authentication';
import type { Duration } from '@nestjs/http-client';
import type { AuthorizationModuleOptions } from '@nestjs/authorization';
import { z } from 'zod';

import {
  createConfigNamespace,
  withDefaultNamespace,
  type ConfigNamespace,
} from '../common/config.js';
import { zodBooleanEnv, zodIntegerEnv } from '../common/env.js';

/**
 * Environment shape accepted by the auth config resolver.
 *
 * @see https://docs.nestjs.com/application/configuration.md
 */
export type AuthEnv = NodeJS.ProcessEnv;

/**
 * Options for the xnest-kit API key credential provider.
 *
 * @see https://docs.nestjs.com/security/authentication.md
 * @see https://docs.nestjs.com/security/authorization.md
 */
export interface XNestApiKeyOptions {
  /**
   * Prefix for generated keys, e.g. `xnk_<id>_<secret>`.
   *
   * @see https://docs.nestjs.com/security/authentication.md
   */
  prefix?: string;
  /**
   * Realm used in the `WWW-Authenticate` challenge.
   *
   * @see https://docs.nestjs.com/security/authentication.md
   */
  realm?: string;
}

/**
 * Breached-password check options accepted by {@link XNestAuthModule.forRoot}.
 *
 * @see https://docs.nestjs.com/application/http-client.md
 * @see https://docs.nestjs.com/data/caching.md
 */
export interface XNestPasswordBreachOptions {
  /** Check passwords against the Pwned Passwords API on sign-up. Default false. */
  enabled?: boolean;
  /**
   * Base URL of the Pwned Passwords k-anonymity API.
   *
   * @default 'https://api.pwnedpasswords.com'
   */
  baseUrl?: string;
  /**
   * Timeout for each lookup, in milliseconds or as a duration string such as `'5s'`.
   *
   * @default '5s'
   */
  timeout?: Duration;
  /** TTL of cached prefix-range results, in milliseconds. Default 5 minutes. */
  cacheTtl?: number;
  /** Minimum number of breaches before a password is considered breached. Default 1. */
  minBreachCount?: number;
  /** Allow sign-up when the upstream API is unavailable. Default true. */
  failOpen?: boolean;
}

/**
 * Fully resolved password-breach check options used at runtime.
 *
 * @see https://docs.nestjs.com/application/http-client.md
 * @see https://docs.nestjs.com/data/caching.md
 */
export interface ResolvedPasswordBreachOptions extends Required<XNestPasswordBreachOptions> {}

/**
 * Options accepted by {@link XNestAuthModule.forRoot}.
 *
 * `authentication` is the complete NestJS Authentication options object and is
 * intentionally pass-through. The remaining fields control xnest-kit defaults
 * such as TypeORM-backed storage and built-in controllers/providers.
 *
 * @see https://docs.nestjs.com/security/authentication.md
 * @see https://docs.nestjs.com/security/authorization.md
 * @see https://docs.nestjs.com/data/typeorm.md
 * @see https://docs.nestjs.com/controllers.md
 */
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
  /** Breached-password check options. */
  passwordBreach?: XNestPasswordBreachOptions;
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
  AUTH_PASSWORD_BREACH_ENABLED: zodBooleanEnv.optional(),
  AUTH_PASSWORD_BREACH_BASE_URL: z.url().optional(),
  AUTH_PASSWORD_BREACH_TIMEOUT: z
    .union([zodIntegerEnv, z.string().regex(/^\d+(ms|s|m|h|d|w)$/)])
    .optional(),
  AUTH_PASSWORD_BREACH_CACHE_TTL: zodIntegerEnv.optional(),
  AUTH_PASSWORD_BREACH_MIN_BREACH_COUNT: zodIntegerEnv.optional(),
  AUTH_PASSWORD_BREACH_FAIL_OPEN: zodBooleanEnv.optional(),
});

/**
 * Fully resolved options used by {@link XNestAuthModule} at runtime.
 *
 * @see https://docs.nestjs.com/application/configuration.md
 * @see https://docs.nestjs.com/security/authentication.md
 */
export interface ResolvedXNestAuthModuleOptions extends XNestAuthModuleOptions {
  authentication: AuthenticationModuleForRootOptions;
  authorization: AuthorizationModuleOptions & { enabled?: boolean };
  useTypeormStores: boolean;
  routePrefix: string;
  enableControllers: boolean;
  passwordBreach?: ResolvedPasswordBreachOptions;
}

/**
 * Merges environment defaults with explicit options into a resolved config.
 *
 * @param options Explicit xnest-kit and pass-through Nest auth options.
 * @param env Environment variables to parse with the auth env schema.
 * @returns Fully resolved options used by the auth module.
 * @see https://docs.nestjs.com/application/configuration.md
 * @see https://docs.nestjs.com/security/authentication.md
 */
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
          ...(parsed.AUTH_JWT_AUDIENCE
            ? { audience: parsed.AUTH_JWT_AUDIENCE }
            : {}),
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
    options.enableApiKeyProvider ??
    parsed.AUTH_ENABLE_API_KEY_PROVIDER ??
    false;

  const passwordBreachEnabled =
    options.passwordBreach?.enabled ??
    parsed.AUTH_PASSWORD_BREACH_ENABLED ??
    false;
  const passwordBreach: ResolvedPasswordBreachOptions | undefined =
    passwordBreachEnabled || options.passwordBreach !== undefined
      ? {
          enabled: passwordBreachEnabled,
          baseUrl:
            options.passwordBreach?.baseUrl ??
            parsed.AUTH_PASSWORD_BREACH_BASE_URL ??
            'https://api.pwnedpasswords.com',
          timeout:
            options.passwordBreach?.timeout ??
            (parsed.AUTH_PASSWORD_BREACH_TIMEOUT as Duration | undefined) ??
            '5s',
          cacheTtl:
            options.passwordBreach?.cacheTtl ??
            parsed.AUTH_PASSWORD_BREACH_CACHE_TTL ??
            300_000,
          minBreachCount:
            options.passwordBreach?.minBreachCount ??
            parsed.AUTH_PASSWORD_BREACH_MIN_BREACH_COUNT ??
            1,
          failOpen:
            options.passwordBreach?.failOpen ??
            parsed.AUTH_PASSWORD_BREACH_FAIL_OPEN ??
            true,
        }
      : undefined;

  const { passwordBreach: _passwordBreachOption, ...rest } = options;

  return {
    ...rest,
    authentication,
    authorization: { enabled: true, ...options.authorization },
    useTypeormStores:
      options.useTypeormStores ?? parsed.AUTH_USE_TYPEORM_STORES,
    routePrefix: options.routePrefix ?? parsed.AUTH_ROUTE_PREFIX,
    enableControllers:
      options.enableControllers ?? parsed.AUTH_ENABLE_CONTROLLERS,
    enableSessionProvider,
    enableJwtProvider,
    enableApiKeyProvider,
    apiKey: {
      prefix: options.apiKey?.prefix ?? parsed.AUTH_API_KEY_PREFIX ?? 'xnk',
      realm: options.apiKey?.realm ?? parsed.AUTH_API_KEY_REALM ?? 'api',
    },
    ...(passwordBreach === undefined ? {} : { passwordBreach }),
  };
}

/**
 * Creates a namespaced auth config from environment defaults and overrides.
 *
 * @param options Explicit options overriding environment defaults.
 * @param env Environment variables; defaults to `process.env`.
 * @returns A config namespace whose value is the resolved auth options.
 * @see https://docs.nestjs.com/application/configuration.md
 */
export const resolveConfig = (
  options: XNestAuthModuleOptions = {},
  env: AuthEnv = process.env,
): ConfigNamespace<ResolvedXNestAuthModuleOptions> =>
  createConfigNamespace('auth', () => resolveDefaults(options, env));

/**
 * Callable config that also exposes the default namespace's `KEY`/`asProvider()`.
 *
 * @see https://docs.nestjs.com/application/configuration.md
 * @see https://docs.nestjs.com/fundamentals/custom-providers.md
 */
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
