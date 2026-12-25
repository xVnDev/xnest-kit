import { getMetadataArgsStorage } from 'typeorm';
import { describe, expect, it } from 'vitest';

import {
  ApiKeyEntity,
  AUTH_TYPEORM_ENTITIES,
  EmailTokenEntity,
  HandoffEntity,
  MagicLinkCodeEntity,
  MagicLinkEntity,
  MfaEntity,
  MfaFailureEntity,
  MfaRecoveryCodeEntity,
  OidcStateEntity,
  PasskeyChallengeEntity,
  PasskeyEntity,
  RefreshTokenEntity,
  RefreshTokenFamilyEntity,
  SessionEntity,
  UserEntity,
  UserIdentityEntity,
} from './index.js';

const expectedEntities = [
  UserEntity,
  ApiKeyEntity,
  UserIdentityEntity,
  SessionEntity,
  RefreshTokenEntity,
  RefreshTokenFamilyEntity,
  EmailTokenEntity,
  MagicLinkEntity,
  MagicLinkCodeEntity,
  OidcStateEntity,
  HandoffEntity,
  PasskeyEntity,
  PasskeyChallengeEntity,
  MfaEntity,
  MfaRecoveryCodeEntity,
  MfaFailureEntity,
] as const;

describe('auth entities', () => {
  it('exports every entity in registration order without duplicates', () => {
    expect(AUTH_TYPEORM_ENTITIES).toEqual(expectedEntities);
    expect(new Set(AUTH_TYPEORM_ENTITIES).size).toBe(
      AUTH_TYPEORM_ENTITIES.length,
    );
  });

  it('can instantiate every entity', () => {
    for (const Entity of AUTH_TYPEORM_ENTITIES) {
      expect(new Entity()).toBeInstanceOf(Entity);
    }
  });

  it('registers TypeORM table metadata for every entity', () => {
    const tables = new Map(
      getMetadataArgsStorage().tables.map((table) => [
        table.target,
        table.name,
      ]),
    );

    expect(tables.get(UserEntity)).toBe('users');
    expect(tables.get(ApiKeyEntity)).toBe('auth_api_keys');
    expect(tables.get(UserIdentityEntity)).toBe('user_identities');
    expect(tables.get(SessionEntity)).toBe('auth_sessions');
    expect(tables.get(RefreshTokenEntity)).toBe('auth_refresh_tokens');
    expect(tables.get(RefreshTokenFamilyEntity)).toBe(
      'auth_refresh_token_families',
    );
    expect(tables.get(EmailTokenEntity)).toBe('auth_email_tokens');
    expect(tables.get(MagicLinkEntity)).toBe('auth_magic_links');
    expect(tables.get(MagicLinkCodeEntity)).toBe('auth_magic_link_codes');
    expect(tables.get(OidcStateEntity)).toBe('auth_oidc_states');
    expect(tables.get(HandoffEntity)).toBe('auth_handoffs');
    expect(tables.get(PasskeyEntity)).toBe('auth_passkeys');
    expect(tables.get(PasskeyChallengeEntity)).toBe('auth_passkey_challenges');
    expect(tables.get(MfaEntity)).toBe('auth_mfa');
    expect(tables.get(MfaRecoveryCodeEntity)).toBe('auth_mfa_recovery_codes');
    expect(tables.get(MfaFailureEntity)).toBe('auth_mfa_failures');
  });

  it('evaluates the default roles column expression', () => {
    const rolesColumn = getMetadataArgsStorage().columns.find(
      (column) =>
        column.target === UserEntity && column.propertyName === 'roles',
    );

    expect(rolesColumn).toBeDefined();
    const defaultValue = rolesColumn!.options.default;
    expect(defaultValue).toBeTypeOf('function');
    expect((defaultValue as () => string)()).toBe("'[]'");
  });

  it('resolves entity relation metadata callbacks', () => {
    const relations = getMetadataArgsStorage().relations;
    const findRelation = (target: Function, propertyName: string) => {
      const relation = relations.find(
        (entry) =>
          entry.target === target && entry.propertyName === propertyName,
      );
      expect(relation, `${target.name}.${propertyName}`).toBeDefined();
      return relation!;
    };

    const apiKeyUser = findRelation(ApiKeyEntity, 'user');
    expect((apiKeyUser.type as () => unknown)()).toBe(UserEntity);

    const identityUser = findRelation(UserIdentityEntity, 'user');
    expect((identityUser.type as () => unknown)()).toBe(UserEntity);
    const identityInverse = identityUser.inverseSideProperty as (user: {
      identities: UserIdentityEntity[];
    }) => unknown;
    const identities: UserIdentityEntity[] = [];
    expect(identityInverse({ identities })).toBe(identities);

    const userIdentities = findRelation(UserEntity, 'identities');
    expect((userIdentities.type as () => unknown)()).toBe(UserIdentityEntity);
    const userInverse = userIdentities.inverseSideProperty as (identity: {
      user: UserEntity;
    }) => unknown;
    const user = new UserEntity();
    expect(userInverse({ user })).toBe(user);
  });
});
