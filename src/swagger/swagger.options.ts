export interface OpenApiBearerAuthOptions {
  /** Security scheme name; defaults to `bearer`. */
  readonly name?: string;
  readonly description?: string;
}

export interface OpenApiApiKeyAuthOptions {
  readonly name: string;
  readonly in?: 'header' | 'query' | 'cookie';
  readonly description?: string;
  readonly schemeName?: string;
}

export interface OpenApiAuthOptions {
  /** Enable bearer/JWT auth, optionally with scheme metadata. */
  readonly bearer?: boolean | OpenApiBearerAuthOptions;
  /** Add an API-key security scheme. */
  readonly apiKey?: OpenApiApiKeyAuthOptions;
}

export interface XNestOpenApiOptions {
  /** Docs are opt-in; disabled calls are no-ops. */
  readonly enabled?: boolean;
  readonly title: string;
  readonly version: string;
  readonly description?: string;
  readonly tags?: readonly string[];
  /** OpenAPI JSON path. Defaults to `/openapi.json`. */
  readonly path?: string;
  /** UI mount path. Defaults to `docs`. */
  readonly docsPath?: string;
  readonly auth?: OpenApiAuthOptions;
}

export interface ResolvedOpenApiOptions {
  readonly enabled: boolean;
  readonly title: string;
  readonly version: string;
  readonly description: string;
  readonly tags: readonly string[];
  readonly path: string;
  readonly docsPath: string;
  readonly auth?: OpenApiAuthOptions;
}

export function normalizeOpenApiPath(path: string, fallback: string): string {
  const value = path.trim() || fallback;
  return value.startsWith('/') ? value : `/${value}`;
}

export function resolveOpenApiOptions(
  options: XNestOpenApiOptions,
): ResolvedOpenApiOptions {
  return {
    enabled: options.enabled === true,
    title: options.title,
    version: options.version,
    description: options.description ?? 'API documentation',
    tags: options.tags ?? [],
    path: normalizeOpenApiPath(options.path ?? '', '/openapi.json'),
    docsPath: (options.docsPath?.trim() || 'docs').replace(/^\/+|\/+$/g, ''),
    ...(options.auth ? { auth: options.auth } : {}),
  };
}
