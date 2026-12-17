import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

import type {
  ResolvedOpenApiOptions,
  XNestOpenApiOptions,
} from './swagger.options.js';
import { resolveOpenApiOptions } from './swagger.options.js';

function buildDocumentConfig(options: ResolvedOpenApiOptions) {
  const builder = new DocumentBuilder()
    .setTitle(options.title)
    .setDescription(options.description)
    .setVersion(options.version);

  for (const tag of options.tags) {
    builder.addTag(tag);
  }

  const bearer = options.auth?.bearer;
  if (bearer) {
    const details = typeof bearer === 'object' ? bearer : {};
    builder.addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        ...(details.description ? { description: details.description } : {}),
      },
      details.name ?? 'bearer',
    );
  }

  const apiKey = options.auth?.apiKey;
  if (apiKey) {
    builder.addApiKey(
      {
        type: 'apiKey',
        name: apiKey.name,
        in: apiKey.in ?? 'header',
        ...(apiKey.description ? { description: apiKey.description } : {}),
      },
      apiKey.schemeName ?? 'apiKey',
    );
  }

  return builder.build();
}

/** Opt-in OpenAPI setup backed by Nest's built-in Swagger APIs. */
export function setupOpenApi(
  app: INestApplication,
  options: XNestOpenApiOptions,
): void {
  if (!options.enabled) {
    return;
  }

  const resolved = resolveOpenApiOptions(options);
  const documentFactory = () =>
    SwaggerModule.createDocument(app, buildDocumentConfig(resolved));

  SwaggerModule.setup(resolved.docsPath, app, documentFactory, {
    jsonDocumentUrl: resolved.path,
  });
}
