# Common

Shared Zod env helpers used by `xnest-kit` config subpaths for parsing/validating env values.

## With xnest-kit

```ts
import { zodBooleanEnv, zodCsvEnv, zodIntegerEnv } from 'xnest-kit/common';
import { z } from 'zod';

const envSchema = z.object({
  FEATURE_ENABLED: zodBooleanEnv().default(false),
  PORT: zodIntegerEnv().default(3000),
  ALLOWED_HOSTS: zodCsvEnv().default([]),
});
```

## Without xnest-kit (manual parsing)

```ts
import { z } from 'zod';

const bool = z.preprocess((v) => {
  if (typeof v === 'boolean') return v;
  if (v === 'true' || v === '1') return true;
  if (v === 'false' || v === '0') return false;
  return v;
}, z.boolean());

const envSchema = z.object({
  FEATURE_ENABLED: bool.default(false),
  PORT: z.coerce.number().int(),
  ALLOWED_HOSTS: z.preprocess(
    (v) => (typeof v === 'string' ? v.split(',') : v),
    z.array(z.string()),
  ),
});
```

## Public API

- `zodBooleanEnv()` ? parses boolean-like env values (`true`/`1`/`false`/`0`).
- `zodCsvEnv()` ? parses comma-separated env values.
- `zodIntegerEnv()` ? parses integer env values.

Other helpers in this folder are internal implementation details and may change.
