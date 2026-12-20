# Swagger / OpenAPI

Config resolver for Nest Swagger setup, with optional Scalar UI. It centralizes path/auth/UI defaults; you still own `DocumentBuilder` and `SwaggerModule` setup.

## With xnest-kit

```ts
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { swaggerConfig } from 'xnest-kit/swagger';

const options = swaggerConfig({
  ui: 'scalar',
  auth: {
    bearer: true,
    cookie: true,
    apiKey: { name: 'x-api-key', in: 'header' },
  },
})();

const document = SwaggerModule.createDocument(
  app,
  new DocumentBuilder()
    .setTitle('My API')
    .setVersion('1.0.0')
    .addBearerAuth()
    .addCookieAuth('__Host-sid')
    .addApiKey({ type: 'apiKey', name: 'x-api-key', in: 'header' }, 'x-api-key')
    .build(),
);
SwaggerModule.setup(options.path, app, document);
```

`xnest-kit` gives you normalized UI/path/auth config (including Scalar/JSON-only choices) so app code stays small and consistent.

## Without xnest-kit (native NestJS)

```ts
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { apiReference } from '@scalar/nestjs-api-reference';

const config = new DocumentBuilder()
  .setTitle('My API')
  .setVersion('1.0.0')
  .addBearerAuth()
  .addCookieAuth('__Host-sid')
  .addApiKey({ type: 'apiKey', name: 'x-api-key', in: 'header' }, 'x-api-key')
  .build();

const document = SwaggerModule.createDocument(app, config);

// Swagger UI
SwaggerModule.setup('docs', app, document);

// OR Scalar (manual mounting / content-type / CDN / CSP nonce wiring)
app.use(
  '/docs',
  apiReference({
    content: document,
    cdn: 'https://cdn.jsdelivr.net/npm/@scalar/api-reference',
  }),
);
```

You also need to handle JSON-only mode, default paths (`/docs-json`), Scalar peer/CSP details, and auth-scheme naming consistently.

## Options

- `path` sets UI mount path (`docs` by default); JSON is served at `/${path}-json`.
- `ui: 'scalar'` mounts Scalar's API Reference (requires optional `@scalar/nestjs-api-reference`).
- `ui: false` serves JSON only.
- `scalar.cdn` pins/replaces Scalar browser bundle URL (jsDelivr by default). Allow it in CSP when needed.
- `scalar.nonce` supports nonce-based CSP.
- `auth` supports `bearer`, `apiKey` (`header`/`query`/`cookie`), and `cookie` (`__Host-sid` default; use `sid` when `cookie.secure` is disabled).
