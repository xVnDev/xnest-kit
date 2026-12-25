/**
 * Zod request schemas and inferred DTO types for built-in auth controllers.
 *
 * These schemas are passed to NestJS `@Body({ schema })` validation, using
 * Standard Schema validation instead of decorator metadata.
 *
 * @see https://docs.nestjs.com/application/validation.md
 * @see https://docs.nestjs.com/controllers.md
 * @see https://docs.nestjs.com/security/authentication.md
 * @see https://docs.nestjs.com/security/rate-limiting.md
 */

import { z } from 'zod';

/** Request body containing an email address. @see https://docs.nestjs.com/application/validation.md */
export const emailSchema = z.object({ email: z.email() });
/** Inferred type of {@link emailSchema}. @see https://docs.nestjs.com/application/validation.md */
export type EmailDto = z.infer<typeof emailSchema>;

/** Password sign-up request body. @see https://docs.nestjs.com/security/authentication.md */
export const signUpSchema = z.object({
  email: z.email(),
  password: z.string().min(12).max(128),
  name: z.string().min(1).max(200).optional(),
});
/** Inferred type of {@link signUpSchema}. @see https://docs.nestjs.com/application/validation.md */
export type SignUpDto = z.infer<typeof signUpSchema>;

/** Email/password sign-in request body. @see https://docs.nestjs.com/security/authentication.md */
export const signInSchema = z.object({
  email: z.email(),
  password: z.string(),
});
/** Inferred type of {@link signInSchema}. @see https://docs.nestjs.com/application/validation.md */
export type SignInDto = z.infer<typeof signInSchema>;

/** Request body containing a generic single-use token. @see https://docs.nestjs.com/security/authentication.md */
export const tokenSchema = z.object({
  token: z.string().min(1),
});
/** Inferred type of {@link tokenSchema}. @see https://docs.nestjs.com/application/validation.md */
export type TokenDto = z.infer<typeof tokenSchema>;

/** Password reset request body. @see https://docs.nestjs.com/security/authentication.md */
export const resetPasswordSchema = z.object({
  token: z.string().min(1),
  password: z.string().min(12).max(128),
  signIn: z.boolean().optional(),
});
/** Inferred type of {@link resetPasswordSchema}. @see https://docs.nestjs.com/application/validation.md */
export type ResetPasswordDto = z.infer<typeof resetPasswordSchema>;

/** Refresh token request body. @see https://docs.nestjs.com/security/authentication.md */
export const refreshSchema = z.object({
  refreshToken: z.string().min(1),
});
/** Inferred type of {@link refreshSchema}. @see https://docs.nestjs.com/application/validation.md */
export type RefreshDto = z.infer<typeof refreshSchema>;

/** MFA completion body, accepting either a TOTP code or a recovery code. @see https://docs.nestjs.com/security/authentication.md */
export const mfaCodeSchema = z.object({
  code: z.string().min(1).optional(),
  recoveryCode: z.string().min(1).optional(),
});
/** Inferred type of {@link mfaCodeSchema}. @see https://docs.nestjs.com/application/validation.md */
export type MfaCodeDto = z.infer<typeof mfaCodeSchema>;

/** MFA enrollment confirmation body. @see https://docs.nestjs.com/security/authentication.md */
export const confirmMfaSchema = z.object({
  code: z.string().min(1),
});
/** Inferred type of {@link confirmMfaSchema}. @see https://docs.nestjs.com/application/validation.md */
export type ConfirmMfaDto = z.infer<typeof confirmMfaSchema>;

/** API key creation body. @see https://docs.nestjs.com/security/authentication.md */
export const createApiKeySchema = z.object({
  name: z.string().min(1).max(200).optional(),
  expiresInDays: z.number().int().positive().max(3650).optional(),
});
/** Inferred type of {@link createApiKeySchema}. @see https://docs.nestjs.com/application/validation.md */
export type CreateApiKeyDto = z.infer<typeof createApiKeySchema>;

/** PKCE details supplied by a token client that wants a magic-link handoff. @see https://docs.nestjs.com/security/authentication.md */
export const handoffRequestSchema = z.object({
  redirectUri: z.string().min(1),
  codeChallenge: z.string().length(43),
  state: z.string().max(512).optional(),
});
/** Inferred type of {@link handoffRequestSchema}. @see https://docs.nestjs.com/application/validation.md */
export type HandoffRequestDto = z.infer<typeof handoffRequestSchema>;

/** Magic-link request body, including the optional handoff target. @see https://docs.nestjs.com/security/authentication.md */
export const magicLinkRequestSchema = emailSchema.extend({
  redirectTo: z.string().optional(),
  handoff: handoffRequestSchema.optional(),
});
/** Inferred type of {@link magicLinkRequestSchema}. @see https://docs.nestjs.com/application/validation.md */
export type MagicLinkRequestDto = z.infer<typeof magicLinkRequestSchema>;

/** Code from a magic-link email, typed in the requesting browser. @see https://docs.nestjs.com/security/authentication.md */
export const signInCodeSchema = emailSchema.extend({ code: z.string().min(1) });
/** Inferred type of {@link signInCodeSchema}. @see https://docs.nestjs.com/application/validation.md */
export type SignInCodeDto = z.infer<typeof signInCodeSchema>;

/** Handoff values carried by the link URL and posted back by its page. @see https://docs.nestjs.com/security/authentication.md */
export const handoffSchema = z.object({
  token: z.string().min(1),
  handoff: handoffRequestSchema,
});
/** Inferred type of {@link handoffSchema}. @see https://docs.nestjs.com/application/validation.md */
export type HandoffDto = z.infer<typeof handoffSchema>;
