import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

import type { SwaggerOptions } from './swagger.config.js';
import { resolveSwaggerConfig } from './swagger.config.js';

type ScalarApiReference = (
  configuration: Record<string, unknown>,
) => (...args: unknown[]) => void;

/**
 * Loader for the optional Scalar middleware, injectable so setups can be
 * tested without installing the package.
 *
 * @see https://www.npmjs.com/package/@scalar/nestjs-api-reference
 */
export type ScalarModuleLoader = () => Promise<{
  apiReference: ScalarApiReference;
}>;

/** Shared metadata for boolean-or-object auth schemes. */
type SchemeDetails = {
  readonly name?: string;
  readonly schemeName?: string;
  readonly description?: string;
};

function schemeDetails(
  value: boolean | SchemeDetails | undefined,
): SchemeDetails {
  return typeof value === 'object' ? value : {};
}

function descriptionField(description?: string) {
  return description ? { description } : {};
}

/**
 * Internal OpenAPI setup backed by Nest's built-in `SwaggerModule`.
 *
 * This helper is not part of the package's public exports. It applies the
 * options resolved by `swaggerConfig` and is kept here so setup behavior can
 * be tested without a bootstrap wrapper. The document is served as a factory
 * so generation is deferred until first request, and the UI is chosen by
 * `options.ui`: Nest's Swagger UI, the optional Scalar UI, or no UI at all.
 * The JSON document keeps Nest's default `/${path}-json` URL. Auth schemes are
 * registered through `DocumentBuilder` so `@ApiSecurity()` / `@ApiCookieAuth()`
 * decorators can reference them by name.
 *
 * @internal
 *
 * @param app Nest application to mount the routes on.
 * @param options OpenAPI overrides, typically from `swaggerConfig(...)`.
 * @param loadScalar Optional Scalar peer loader, injectable for tests.
 * @see https://docs.nestjs.com/openapi/introduction.md#bootstrap
 * @see https://docs.nestjs.com/openapi/introduction.md#setup-options
 * @see https://docs.nestjs.com/openapi/security.md
 * @see https://www.npmjs.com/package/@scalar/nestjs-api-reference
 * @see https://scalar.com/products/api-references/integrations/html-js#content-security-policy-csp
 */
export async function setupOpenApi(
  app: INestApplication,
  options: SwaggerOptions,
  loadScalar: ScalarModuleLoader = async () =>
    (await import('@scalar/nestjs-api-reference')) as unknown as {
      apiReference: ScalarApiReference;
    },
): Promise<void> {
  const resolved = resolveSwaggerConfig(options);

  SwaggerModule.setup(
    resolved.path,
    app,
    () => {
      const builder = new DocumentBuilder()
        .setTitle(resolved.title)
        .setDescription(resolved.description)
        .setVersion(resolved.version);

      for (const tag of resolved.tags) {
        builder.addTag(tag);
      }

      const bearer = resolved.auth?.bearer;
      if (bearer) {
        const details = schemeDetails(bearer);
        builder.addBearerAuth(
          {
            type: 'http',
            scheme: 'bearer',
            bearerFormat: 'JWT',
            ...descriptionField(details.description),
          },
          details.name ?? 'bearer',
        );
      }

      const apiKey = resolved.auth?.apiKey;
      if (apiKey) {
        builder.addApiKey(
          {
            type: 'apiKey',
            name: apiKey.name,
            in: apiKey.in ?? 'header',
            ...descriptionField(apiKey.description),
          },
          apiKey.schemeName ?? 'apiKey',
        );
      }

      const cookie = resolved.auth?.cookie;
      if (cookie) {
        const details = schemeDetails(cookie);
        builder.addCookieAuth(
          details.name ?? '__Host-sid',
          {
            type: 'apiKey',
            ...descriptionField(details.description),
          },
          details.schemeName ?? 'cookie',
        );
      }

      return SwaggerModule.createDocument(app, builder.build());
    },
    { ui: resolved.ui === 'swagger' },
  );

  if (resolved.ui === 'scalar') {
    // Scalar loads its browser bundle from jsDelivr by default; `scalar.cdn`
    // pins that URL and `scalar.nonce` authorizes its inline bootstrap under a
    // strict CSP.
    const scalarOptions = resolved.scalar ?? {};
    const scalar = await loadScalar().catch((cause) => {
      throw new Error(
        'Scalar UI is selected but "@scalar/nestjs-api-reference" is not available. Install it or set ui to "swagger"/false.',
        { cause },
      );
    });
    const adapter = app.getHttpAdapter() as { getType?: () => string };

    app.use(
      `/${resolved.path}`,
      scalar.apiReference({
        url: `/${resolved.path}-json`,
        ...(scalarOptions.theme ? { theme: scalarOptions.theme } : {}),
        ...(scalarOptions.cdn ? { cdn: scalarOptions.cdn } : {}),
        ...(scalarOptions.nonce ? { nonce: scalarOptions.nonce } : {}),
        withFastify:
          scalarOptions.withFastify ?? adapter.getType?.() === 'fastify',
      }),
    );
  }
}
