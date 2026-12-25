/**
 * Breached-password check using the Pwned Passwords k-anonymity API.
 *
 * Only the first five characters of the password's SHA-1 hash are sent over
 * HTTP; the response is cached by prefix so common hashes are looked up once.
 * Requires `@nestjs/http-client` and `@nestjs/cache-manager` (`CacheModule`).
 *
 * @see https://docs.nestjs.com/application/http-client.md
 * @see https://docs.nestjs.com/data/caching.md
 * @see https://haveibeenpwned.com/API/v3#PwnedPasswords
 */
import { createHash } from 'node:crypto';
import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
} from '@nestjs/common';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import type { Cache } from 'cache-manager';
import {
  HttpClient,
  InjectHttpClient,
  toHttpException,
} from '@nestjs/http-client';

import {
  XNEST_AUTH_OPTIONS,
  XNEST_PASSWORD_BREACH_CACHE_PREFIX,
  XNEST_PASSWORD_BREACH_HTTP_CLIENT,
} from '../auth.constants.js';
import type { ResolvedXNestAuthModuleOptions } from '../auth.options.js';

/** Result of a breached-password lookup. */
export interface PasswordBreachResult {
  /** Whether the password appeared in a known data breach. */
  breached: boolean;
  /** Number of breaches the password appeared in, or `0` when unknown. */
  count: number;
  /** `false` when the upstream check failed and `failOpen` allowed the password. */
  checked: boolean;
}

/**
 * Reads the breach count for a SHA-1 suffix from a Pwned Passwords range body.
 *
 * Each line has the form `SUFFIX:COUNT`. Unknown or malformed lines resolve to
 * `0`, which treats the password as not found in that range.
 */
function parseBreachCount(ranges: string, suffix: string): number {
  for (const line of ranges.split(/\r?\n/)) {
    const colon = line.indexOf(':');
    if (colon < 0) continue;
    if (line.slice(0, colon).toUpperCase() !== suffix) continue;
    const count = Number(line.slice(colon + 1));
    return Number.isFinite(count) ? count : 0;
  }
  return 0;
}

/**
 * Checks passwords against known data breaches with caching and HTTP requests.
 *
 * The `Cache` instance is injected with `CACHE_MANAGER`, and the upstream call
 * uses the named `HttpClient` registered by {@link XNestAuthModule}.
 *
 * @see https://docs.nestjs.com/data/caching.md#interacting-with-the-cache-store
 * @see https://docs.nestjs.com/application/http-client.md#named-clients
 */
@Injectable()
export class PasswordBreachService {
  private readonly logger = new Logger(PasswordBreachService.name);

  /**
   * Creates the service with the cache, HTTP client, and resolved options.
   *
   * @param cache - Cache manager used to store prefix ranges.
   * @param http - Named HTTP client pointed at the Pwned Passwords API.
   * @param authOptions - Resolved auth module options.
   * @see https://docs.nestjs.com/data/caching.md
   * @see https://docs.nestjs.com/application/http-client.md
   */
  constructor(
    @Inject(CACHE_MANAGER) private readonly cache: Cache,
    @InjectHttpClient(XNEST_PASSWORD_BREACH_HTTP_CLIENT)
    private readonly http: HttpClient,
    @Inject(XNEST_AUTH_OPTIONS)
    private readonly authOptions: ResolvedXNestAuthModuleOptions,
  ) {}

  /**
   * Checks whether a password has appeared in a known data breach.
   *
   * The SHA-1 hash is computed locally and split into its 5-character prefix
   * and remaining suffix. Only the prefix is sent to the API; the suffix is
   * matched against the cached response. When the upstream call fails and
   * `failOpen` is enabled, the password is treated as unchecked rather than
   * blocking the request.
   *
   * @param password - Plain-text password to check.
   * @returns Whether the password is breached, its breach count, and whether the lookup succeeded.
   * @see https://haveibeenpwned.com/API/v3#PwnedPasswords
   */
  async check(password: string): Promise<PasswordBreachResult> {
    const options = this.authOptions.passwordBreach!;
    // SHA-1 is mandated by the Pwned Passwords k-anonymity API. This digest is
    // never stored or used for authentication; only its first 5 hex characters
    // are sent upstream.
    // lgtm[js/insufficient-password-hash]
    const digest = createHash('sha1').update(password).digest('hex'); // codeql[js/insufficient-password-hash] k-anonymity HIBP lookup, not password storage
    const hash = digest.toUpperCase();
    const prefix = hash.slice(0, 5);
    const suffix = hash.slice(5);
    const cacheKey = `${XNEST_PASSWORD_BREACH_CACHE_PREFIX}${prefix}`;

    let ranges = await this.cache.get<string>(cacheKey);
    if (ranges === undefined || ranges === null) {
      try {
        const { data } = await this.http.get('/range/:prefix', {
          params: { prefix },
          responseType: 'text',
        });
        ranges = data;
        await this.cache.set(cacheKey, ranges, options.cacheTtl);
      } catch (error) {
        if (!options.failOpen) {
          throw toHttpException(error);
        }
        this.logger.warn(
          `Breached-password lookup failed: ${(error as Error).message}`,
        );
        return { breached: false, count: 0, checked: false };
      }
    }

    const count = parseBreachCount(ranges, suffix);
    return { breached: count >= options.minBreachCount, count, checked: true };
  }

  /**
   * Rejects a breached password with a `400 Bad Request`.
   *
   * @param password - Plain-text password to validate.
   * @returns A promise resolving when the password is not known to be breached.
   * @throws {BadRequestException} When the password appears in a known data breach.
   */
  async assertNotBreached(password: string): Promise<void> {
    const { breached } = await this.check(password);
    if (breached) {
      throw new BadRequestException(
        'This password has appeared in a known data breach; choose a different password',
      );
    }
  }
}
