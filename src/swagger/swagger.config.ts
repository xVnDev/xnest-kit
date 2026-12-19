/**
 * UI provider mounted alongside the OpenAPI document.
 *
 * `swagger` uses the UI shipped with `@nestjs/swagger`, `scalar` mounts the
 * optional `@scalar/nestjs-api-reference` peer, and `false` serves the JSON
 * document only. Nest's own `ui` setup option is a boolean; this value adds a
 * third choice so the docs can switch providers without changing code.
 *
 * @see https://docs.nestjs.com/openapi/introduction.md#setup-options
 * @see https://www.npmjs.com/package/@scalar/nestjs-api-reference
 */
export type OpenApiUi = 'swagger' | 'scalar' | false;

/**
 * Options forwarded to Scalar's `apiReference()` when `ui` is `scalar`.
 *
 * Scalar loads its browser bundle from jsDelivr by default; `cdn` pins or
 * replaces that URL. The default security headers allow jsDelivr and the
 * inline bootstrap script. A CSP `nonce` can be supplied for a stricter policy.
 *
 * @see https://www.npmjs.com/package/@scalar/nestjs-api-reference
 * @see https://scalar.com/products/api-references/integrations/nestjs
 * @see https://scalar.com/products/api-references/integrations/html-js#content-security-policy-csp
 */
export interface ScalarUiOptions {
  /** Built-in Scalar theme. Omit to keep Scalar's own default. */
  readonly theme?:
    'alternate' | 'default' | 'moon' | 'purple' | 'solarized' | 'none';
  /** CDN base URL for Scalar's standalone bundle. Omit for jsDelivr's latest. */
  readonly cdn?: string;
  /** CSP nonce for Scalar's inline scripts and styles. */
  readonly nonce?: string;
  /**
   * Override HTTP adapter detection. Set explicitly when the adapter does not
   * report `fastify` through `getHttpAdapter().getType()`.
   */
  readonly withFastify?: boolean;
}

/** Bearer/JWT security scheme added to the generated document. */
export interface OpenApiBearerAuthOptions {
  /** Security scheme name; defaults to `bearer`. */
  readonly name?: string;
  readonly description?: string;
}

/**
 * API-key security scheme added to the generated document.
 *
 * `in` controls where the client sends the key: an HTTP header, a query
 * parameter, or the `Cookie` header.
 *
 * @see https://docs.nestjs.com/openapi/security.md
 */
export interface OpenApiApiKeyAuthOptions {
  /** Header, query parameter or cookie name that carries the key. */
  readonly name: string;
  readonly in?: 'header' | 'query' | 'cookie';
  readonly description?: string;
  /** Security scheme name; defaults to `apiKey`. */
  readonly schemeName?: string;
}

/**
 * Cookie security scheme added to the generated document.
 *
 * `DocumentBuilder.addCookieAuth()` registers an `apiKey` scheme with
 * `in: 'cookie'`. The default cookie name matches the secure session cookie
 * issued by `@nestjs/authentication`; use `name: 'sid'` when `cookie.secure`
 * is disabled.
 *
 * @see https://docs.nestjs.com/openapi/security.md#cookie-authentication
 * @see https://docs.nestjs.com/security/authentication
 */
export interface OpenApiCookieAuthOptions {
  /** Cookie name sent in the `Cookie` header; defaults to `__Host-sid`. */
  readonly name?: string;
  /** Security scheme name; defaults to `cookie`. */
  readonly schemeName?: string;
  readonly description?: string;
}

/**
 * Security schemes registered through `DocumentBuilder`.
 *
 * @see https://docs.nestjs.com/openapi/security.md
 */
export interface OpenApiAuthOptions {
  /** Enable bearer/JWT auth, optionally with scheme metadata. */
  readonly bearer?: boolean | OpenApiBearerAuthOptions;
  /** Add an API-key security scheme in a header, query string or cookie. */
  readonly apiKey?: OpenApiApiKeyAuthOptions;
  /** Add a cookie security scheme for session cookies. */
  readonly cookie?: boolean | OpenApiCookieAuthOptions;
}

/**
 * Overrides accepted by the callable form of {@link swaggerConfig}.
 *
 * All fields are optional: unspecified values fall back to the same safe
 * defaults used by the static value. This is a plain config/resolver, not a
 * module or bootstrap helper: apply the resolved options in your own OpenAPI
 * setup after creating the Nest application. There is no `enabled` flag —
 * calling the resolver with overrides simply opts into the defaults.
 *
 * @see https://docs.nestjs.com/openapi/introduction.md#setup-options
 */
export interface SwaggerOptions {
  /** Document title. Defaults to `API`. */
  readonly title?: string;
  /** Document version. Defaults to `1.0.0`. */
  readonly version?: string;
  /** Document description. Defaults to `API documentation`. */
  readonly description?: string;
  /** Tags added to the base document. */
  readonly tags?: readonly string[];
  /** UI mount path. Defaults to `docs`; JSON is served at `/${path}-json`. */
  readonly path?: string;
  /** UI provider. Defaults to `swagger`. */
  readonly ui?: OpenApiUi;
  /** Scalar-specific settings, used only when `ui` is `scalar`. */
  readonly scalar?: ScalarUiOptions;
  /** Security schemes: bearer, API key and cookie. */
  readonly auth?: OpenApiAuthOptions;
}

/**
 * Fully resolved options, with every default filled in.
 *
 * @see https://docs.nestjs.com/openapi/introduction.md#document-options
 */
export interface ResolvedSwaggerOptions {
  readonly title: string;
  readonly version: string;
  readonly description: string;
  readonly tags: readonly string[];
  /** UI mount path, the bare segment passed to `SwaggerModule.setup()`. */
  readonly path: string;
  readonly ui: OpenApiUi;
  readonly scalar?: ScalarUiOptions;
  readonly auth?: OpenApiAuthOptions;
}

/**
 * `ResolvedSwaggerOptions` extended with a callable form that re-resolves the
 * defaults. Use the value directly or call it with overrides.
 *
 * @see https://docs.nestjs.com/openapi/introduction.md#setup-options
 */
export type SwaggerConfig = ResolvedSwaggerOptions &
  ((options?: SwaggerOptions) => ResolvedSwaggerOptions);

/**
 * Resolve one complete OpenAPI configuration from caller overrides.
 *
 * `path` is trimmed to the bare segment `SwaggerModule.setup()` expects, and
 * the JSON URL is derived as `/${path}-json`, matching Nest's default
 * `jsonDocumentUrl`. Auth and Scalar settings are only included when supplied,
 * keeping the document clean.
 *
 * @param options Caller overrides; unspecified values use the defaults above.
 * @returns Resolved options ready for the internal setup step.
 * @see https://docs.nestjs.com/openapi/introduction.md#setup-options
 * @see https://docs.nestjs.com/openapi/security.md
 */
export function resolveSwaggerConfig(
  options: SwaggerOptions = {},
): ResolvedSwaggerOptions {
  const rawPath = (options.path ?? '').trim();
  let start = 0;
  let end = rawPath.length;
  while (rawPath.charAt(start) === '/') {
    start++;
  }
  while (end > start && rawPath.charAt(end - 1) === '/') {
    end--;
  }
  const path = rawPath.slice(start, end) || 'docs';
  return {
    title: options.title?.trim() || 'API',
    version: options.version?.trim() || '1.0.0',
    description: options.description ?? 'API documentation',
    tags: options.tags ?? [],
    path,
    ui: options.ui ?? 'swagger',
    ...(options.scalar ? { scalar: options.scalar } : {}),
    ...(options.auth ? { auth: options.auth } : {}),
  };
}

/**
 * Ready-to-use OpenAPI configuration, also callable as a resolver.
 *
 * Use the static value where resolved OpenAPI options are expected, or call it
 * to get a fresh object with overrides. `ui: 'scalar'` selects the optional
 * Scalar provider and `ui: false` serves the JSON document only; both use the
 * same `/${path}-json` URL. This package no longer provides a bootstrap
 * wrapper, so pass the resolved options to your own OpenAPI setup (for example
 * a local call to `SwaggerModule.setup`) after creating the Nest application.
 *
 * @example
 * ```ts
 * import { swaggerConfig } from 'xnest-kit/swagger';
 *
 * const docs = swaggerConfig({
 *   title: 'API',
 *   version: '1.0.0',
 *   ui: 'scalar',
 * });
 * // docs.path === 'docs', docs.ui === 'scalar'
 * ```
 *
 * @see https://docs.nestjs.com/openapi/introduction.md#setup-options
 * @see https://docs.nestjs.com/openapi/introduction.md#document-options
 */
export const swaggerConfig = Object.assign(
  resolveSwaggerConfig,
  resolveSwaggerConfig(),
) as SwaggerConfig;
