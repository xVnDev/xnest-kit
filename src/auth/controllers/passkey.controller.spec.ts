import { UnauthorizedException } from '@nestjs/common';
import type {
  PasskeyAuthenticationResponse,
  PasskeyRegistrationResponse,
  PasskeyService,
} from '@nestjs/authentication';
import { describe, expect, it, vi } from 'vitest';

import type { AuthUser } from '../interfaces/user.interface.js';
import { PasskeyController } from './passkey.controller.js';

const user: AuthUser = {
  id: 'user-1',
  email: 'user@example.com',
  emailVerified: false,
  roles: ['customer'],
  name: null,
  isActive: true,
  createdAt: new Date(),
  updatedAt: new Date(),
};

const registration: PasskeyRegistrationResponse = {
  id: 'cred-1',
  rawId: 'cred-1',
  type: 'public-key',
  response: {
    clientDataJSON: 'client-data',
    attestationObject: 'attestation',
  },
};

const authentication: PasskeyAuthenticationResponse = {
  id: 'cred-1',
  rawId: 'cred-1',
  type: 'public-key',
  response: {
    clientDataJSON: 'client-data',
    authenticatorData: 'auth-data',
    signature: 'signature',
  },
};

function createController() {
  const registrationOptions = vi.fn().mockResolvedValue({
    rp: { id: 'example.com', name: 'Example' },
  });
  const verifyRegistration = vi.fn().mockResolvedValue({
    id: 'cred-1',
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
  });
  const listPasskeys = vi.fn().mockResolvedValue([]);
  const removePasskey = vi.fn().mockResolvedValue(true);
  const authenticationOptions = vi.fn().mockResolvedValue({
    rpId: 'example.com',
    challenge: 'challenge',
    timeout: 60_000,
    userVerification: 'required',
    allowCredentials: [],
  });
  const authenticate = vi
    .fn()
    .mockResolvedValue({ session: { mfa: 'verified' } });
  const service = {
    registrationOptions,
    verifyRegistration,
    listPasskeys,
    removePasskey,
    authenticationOptions,
    authenticate,
  } as unknown as PasskeyService;

  return {
    controller: new PasskeyController(service),
    registrationOptions,
    verifyRegistration,
    listPasskeys,
    removePasskey,
    authenticationOptions,
    authenticate,
  };
}

describe('PasskeyController', () => {
  it('creates registration options for the authenticated user', async () => {
    const { controller, registrationOptions } = createController();

    await expect(controller.registrationOptions(user)).resolves.toEqual({
      rp: { id: 'example.com', name: 'Example' },
    });
    expect(registrationOptions).toHaveBeenCalledWith({
      id: user.id,
      name: user.email,
    });
  });

  it('verifies and returns the saved passkey metadata', async () => {
    const { controller, verifyRegistration } = createController();

    await expect(controller.register(user, registration)).resolves.toEqual({
      id: 'cred-1',
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
    });
    expect(verifyRegistration).toHaveBeenCalledWith(user.id, registration);
  });

  it('lists public passkey metadata', async () => {
    const { controller, listPasskeys } = createController();
    const createdAt = new Date('2026-01-01T00:00:00.000Z');
    const lastUsedAt = new Date('2026-01-02T00:00:00.000Z');
    listPasskeys.mockResolvedValueOnce([
      {
        id: 'cred-1',
        userId: user.id,
        userHandle: 'handle',
        publicKey: 'public-key',
        algorithm: 'ES256',
        counter: 1,
        transports: ['internal'],
        createdAt,
        lastUsedAt,
      },
      {
        id: 'cred-2',
        userId: user.id,
        userHandle: 'handle',
        publicKey: 'public-key-2',
        algorithm: 'ES256',
        counter: 0,
        createdAt,
      },
    ]);

    await expect(controller.list(user)).resolves.toEqual([
      { id: 'cred-1', createdAt, lastUsedAt },
      { id: 'cred-2', createdAt, lastUsedAt: undefined },
    ]);
    expect(listPasskeys).toHaveBeenCalledWith(user.id);
  });

  it('removes a passkey for the authenticated user', async () => {
    const { controller, removePasskey } = createController();

    await expect(controller.remove(user, 'cred-1')).resolves.toBeUndefined();
    expect(removePasskey).toHaveBeenCalledWith(user.id, 'cred-1');
  });

  it('returns authentication options', async () => {
    const { controller, authenticationOptions } = createController();

    await expect(controller.authenticationOptions()).resolves.toEqual({
      rpId: 'example.com',
      challenge: 'challenge',
      timeout: 60_000,
      userVerification: 'required',
      allowCredentials: [],
    });
    expect(authenticationOptions).toHaveBeenCalledWith();
  });

  it('authenticates a passkey and reports pending MFA', async () => {
    const { controller, authenticate } = createController();
    authenticate.mockResolvedValueOnce({ session: { mfa: 'pending' } });

    await expect(controller.authenticate(authentication)).resolves.toEqual({
      mfaRequired: true,
    });
    expect(authenticate).toHaveBeenCalledWith(authentication);
  });

  it('authenticates a passkey without a pending second factor', async () => {
    const { controller } = createController();

    await expect(controller.authenticate(authentication)).resolves.toEqual({
      mfaRequired: false,
    });
  });

  it('rejects a refused passkey assertion', async () => {
    const { controller, authenticate } = createController();
    authenticate.mockResolvedValue(null);

    await expect(controller.authenticate(authentication)).rejects.toThrow(
      UnauthorizedException,
    );
    await expect(controller.authenticate(authentication)).rejects.toThrow(
      'Passkey refused',
    );
  });
});
