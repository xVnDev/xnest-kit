# Compatibility matrix (NestJS 12)

Verified: 2026-12-16 (npm registry lookups from this repository).

## Scope

Phase 0 records the verified NestJS 12 package line, official module APIs, and
replica-client assumptions used by `xnest-kit`. This document is evidence, not a
promise that every module is already implemented in this package.

## NestJS 12 core packages (P0-07a)

| Package                    | Latest verified 12.x | Engines (npm metadata)                 | Peer highlights (npm metadata)                                                                                                            | Notes                                                                       |
| -------------------------- | -------------------- | -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| `@nestjs/common`           | `12.7.2`             | `node >=20.11`                         | `rxjs ^7.1.0`, `reflect-metadata ^0.1.12 \|\| ^0.2.0`, optional `class-validator >=0.13.2`, optional `class-transformer >=0.4.1`          | Core Nest package.                                                          |
| `@nestjs/core`             | `12.7.2`             | `node >=20`                            | `@nestjs/common ^12.0.0`, `reflect-metadata ^0.1.12 \|\| ^0.2.0`, `rxjs ^7.1.0`, optional platform/websocket/microservice peers `^12.0.0` | Core Nest package.                                                          |
| `@nestjs/platform-express` | `12.7.2`             | _(not declared; follows Nest 12 line)_ | Nest 12 platform peer line                                                                                                                | Express HTTP adapter.                                                       |
| `@nestjs/platform-fastify` | `12.7.2`             | _(not declared; follows Nest 12 line)_ | Nest 12 platform peer line                                                                                                                | Fastify HTTP adapter.                                                       |
| `@nestjs/platform-node`    | `12.7.2`             | _(not declared; follows Nest 12 line)_ | `@nestjs/common ^12.0.0`, `@nestjs/core ^12.0.0`, `rxjs ^7.1.0`                                                                           | Node `node:http` adapter (recommended by Nest docs for new apps in v12.3+). |
| `@nestjs/testing`          | `12.7.2`             | _(not declared; follows Nest 12 line)_ | Nest 12 testing peer line                                                                                                                 | Used by tests/examples.                                                     |
| `@nestjs/cli`              | `12.0.15`            | _(not declared)_                       | CLI/tooling package                                                                                                                       | Latest 12.x CLI at verification time.                                       |

Evidence commands:

```bash
npm view @nestjs/core@^12 version
npm view @nestjs/common@^12 version
npm view @nestjs/platform-express@^12 version
npm view @nestjs/platform-fastify@^12 version
npm view @nestjs/platform-node@^12 version
npm view @nestjs/testing@^12 version
npm view @nestjs/cli@^12 version
npm view @nestjs/common@12.7.2 engines peerDependencies
npm view @nestjs/core@12.7.2 peerDependencies
npm view @nestjs/platform-node@12.7.2 peerDependencies
```

## Peer/range decision

- **Library target:** NestJS major 12 only (`12.x`).
- **Current package runtime deps:** `@nestjs/common ^12.0.1`, `@nestjs/core ^12.0.1` (kept as-is for now; compatible with verified 12.7.2).
- **Recommended app/dev alignment:** pin or range to the latest verified Nest 12 line when integrating (`^12.7.2` at the time of this record) to avoid mixing older 12.x framework packages with newer platform packages.
- **Node runtime:** `^20.19.0 || >=22.12.0` (package `engines`), which is stricter than Nest core's minimum and compatible with Nest Swagger's declared engine.
- **No speculative ranges:** any package not verified by an npm/docs check is marked `TBD`/`unverified` below; do not publish or document it as supported until verified.

## Official NestJS 12 modules / built-ins (P0-07b)

_Status: to be completed in P0-07b._

## Replica-client assumptions (P0-07c)

_Status: to be completed in P0-07c._
