import type { DynamicModule, InjectionToken } from '@nestjs/common';
import type { z } from 'zod';

/** Raw environment record. Values are strings or undefined (missing). */
export type EnvRecord = Readonly<Record<string, string | undefined>>;

/** Any Zod schema accepted by the config helpers. */
export type EnvSchema<T extends z.ZodType = z.ZodType> = T;

/** Inferred, validated env object for a schema. */
export type InferEnv<T extends z.ZodType> = z.output<T>;

export interface EnvValidationIssue {
  readonly path: string;
  readonly message: string;
}

export interface EnvValidationErrorOptions {
  /**
   * When true, include received values in validation errors.
   * Defaults to false to avoid leaking secrets.
   */
  readonly includeValues?: boolean;
  readonly label?: string;
  /** Source values used to redact secrets from messages; set by validateEnv. */
  readonly source?: EnvRecord;
}

export interface ValidateEnvOptions<
  T extends z.ZodType,
> extends EnvValidationErrorOptions {
  readonly schema: T;
  readonly source?: EnvRecord;
}

export interface XNestConfigModuleOptions<
  T extends z.ZodType = z.ZodType,
> extends ValidateEnvOptions<T> {
  /** Register the module globally, like `ConfigModule.forRoot({ isGlobal })`. */
  readonly isGlobal?: boolean;
}

export interface XNestConfigModuleAsyncOptions<
  T extends z.ZodType = z.ZodType,
> {
  readonly useFactory: (
    ...args: unknown[]
  ) => XNestConfigModuleOptions<T> | Promise<XNestConfigModuleOptions<T>>;
  readonly inject?: InjectionToken[];
  readonly imports?: DynamicModule['imports'];
  readonly isGlobal?: boolean;
}
