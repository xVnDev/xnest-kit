import { z } from 'zod';

export const emailSchema = z.object({ email: z.email() });
export type EmailDto = z.infer<typeof emailSchema>;

export const signUpSchema = z.object({
  email: z.email(),
  password: z.string().min(12).max(128),
  name: z.string().min(1).max(200).optional(),
});
export type SignUpDto = z.infer<typeof signUpSchema>;

export const signInSchema = z.object({
  email: z.email(),
  password: z.string(),
});
export type SignInDto = z.infer<typeof signInSchema>;

export const tokenSchema = z.object({
  token: z.string().min(1),
});
export type TokenDto = z.infer<typeof tokenSchema>;

export const resetPasswordSchema = z.object({
  token: z.string().min(1),
  password: z.string().min(12).max(128),
  signIn: z.boolean().optional(),
});
export type ResetPasswordDto = z.infer<typeof resetPasswordSchema>;

export const refreshSchema = z.object({
  refreshToken: z.string().min(1),
});
export type RefreshDto = z.infer<typeof refreshSchema>;

export const mfaCodeSchema = z.object({
  code: z.string().min(1).optional(),
  recoveryCode: z.string().min(1).optional(),
});
export type MfaCodeDto = z.infer<typeof mfaCodeSchema>;

export const confirmMfaSchema = z.object({
  code: z.string().min(1),
});
export type ConfirmMfaDto = z.infer<typeof confirmMfaSchema>;

export const createApiKeySchema = z.object({
  name: z.string().min(1).max(200).optional(),
  expiresInDays: z.number().int().positive().max(3650).optional(),
});
export type CreateApiKeyDto = z.infer<typeof createApiKeySchema>;
