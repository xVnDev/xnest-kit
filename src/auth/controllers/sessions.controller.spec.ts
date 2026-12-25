import { NotFoundException, UnauthorizedException } from '@nestjs/common';
import type {
  SessionRecord,
  SessionService,
  SignInService,
} from '@nestjs/authentication';
import { describe, expect, it, vi } from 'vitest';

import { SessionsController } from './sessions.controller.js';

function createController() {
  const list = vi.fn().mockResolvedValue([]);
  const revoke = vi.fn().mockResolvedValue(true);
  const signOut = vi.fn().mockResolvedValue(true);
  const signOutEverywhere = vi.fn().mockResolvedValue(undefined);
  const sessionService = { list, revoke } as unknown as SessionService;
  const signInService = {
    signOut,
    signOutEverywhere,
  } as unknown as SignInService;

  return {
    controller: new SessionsController(sessionService, signInService),
    list,
    revoke,
    signOut,
    signOutEverywhere,
  };
}

function session(
  id: string,
  metadata?: Record<string, unknown>,
): SessionRecord {
  const createdAt = new Date('2026-01-01T00:00:00.000Z');
  return {
    id,
    userId: 'user-1',
    createdAt,
    expiresAt: new Date('2026-02-01T00:00:00.000Z'),
    lastActiveAt: new Date('2026-01-02T00:00:00.000Z'),
    ...(metadata ? { metadata } : {}),
  };
}

describe('SessionsController', () => {
  it('lists sessions with user agents and current marker', async () => {
    const { controller, list } = createController();
    const current = session('session-current', { userAgent: 'Browser A' });
    const other = session('session-other');
    list.mockResolvedValueOnce([current, other]);

    await expect(controller.list('user-1', current)).resolves.toEqual([
      {
        id: 'session-current',
        createdAt: current.createdAt,
        lastActiveAt: current.lastActiveAt,
        userAgent: 'Browser A',
        current: true,
      },
      {
        id: 'session-other',
        createdAt: other.createdAt,
        lastActiveAt: other.lastActiveAt,
        userAgent: null,
        current: false,
      },
    ]);
    expect(list).toHaveBeenCalledWith('user-1');
  });

  it('revokes a session belonging to the user', async () => {
    const { controller, revoke } = createController();

    await expect(
      controller.revoke('user-1', 'session-1'),
    ).resolves.toBeUndefined();
    expect(revoke).toHaveBeenCalledWith('session-1', { userId: 'user-1' });
  });

  it('reports a missing session on revoke', async () => {
    const { controller, revoke } = createController();
    revoke.mockResolvedValue(false);

    await expect(
      controller.revoke('user-1', 'missing-session'),
    ).rejects.toThrow(NotFoundException);
  });

  it('signs out the current browser session', async () => {
    const { controller, signOut } = createController();

    await expect(controller.signOut()).resolves.toBeUndefined();
    expect(signOut).toHaveBeenCalledWith();
  });

  it('rejects sign out when there is no session cookie', async () => {
    const { controller, signOut } = createController();
    signOut.mockResolvedValue(false);

    await expect(controller.signOut()).rejects.toThrow(UnauthorizedException);
  });

  it('signs out every session of the user', async () => {
    const { controller, signOutEverywhere } = createController();

    await expect(
      controller.signOutEverywhere('user-1'),
    ).resolves.toBeUndefined();
    expect(signOutEverywhere).toHaveBeenCalledWith('user-1');
  });
});
