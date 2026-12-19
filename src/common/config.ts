import { registerAs } from '@nestjs/config';
import type { ConfigFactoryKeyHost } from '@nestjs/config';

/** A `registerAs` namespace that is also callable as its config factory. */
export type ConfigNamespace<T> = ConfigFactoryKeyHost<T> & (() => T);

/**
 * Creates a lazy `registerAs` namespace for a resolved config object.
 *
 * @param namespace - ConfigModule key, also used by `asProvider()`.
 * @param factory - Resolves the config when Nest invokes the namespace.
 */
export function createConfigNamespace<T extends Record<string, any>>(
  namespace: string,
  factory: () => T,
): ConfigNamespace<T> {
  return registerAs(namespace, factory) as ConfigNamespace<T>;
}

/**
 * Exposes a default namespace's `KEY` and `asProvider()` on a resolver.
 *
 * `registerAs` defines those properties non-enumerably, so they must be copied
 * with their descriptors rather than through `Object.assign` alone.
 */
export function withDefaultNamespace<
  TResolver extends (...args: any[]) => ConfigNamespace<any>,
>(
  resolver: TResolver,
  defaultNamespace: ReturnType<TResolver>,
): TResolver & ReturnType<TResolver> {
  for (const key of [
    'PARTIAL_CONFIGURATION_KEY',
    'KEY',
    'asProvider',
  ] as const) {
    const descriptor = Object.getOwnPropertyDescriptor(defaultNamespace, key);
    if (descriptor) {
      Object.defineProperty(resolver, key, descriptor);
    }
  }

  return Object.assign(resolver, defaultNamespace) as TResolver &
    ReturnType<TResolver>;
}
