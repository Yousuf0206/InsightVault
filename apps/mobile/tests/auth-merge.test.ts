// T090: linking a guest to a new identity keeps the same user (no merge); an identity that
// already has an account merges the guest's data via create_merge_token → sign in → claim_merge.
// The server-side merge itself is covered in supabase/tests/accounts.test.sql.
import { beforeEach, describe, expect, it, jest } from '@jest/globals';

type Fn = jest.Mock<(...args: any[]) => any>;

const mockCalls: string[] = [];
const mockGuestSession = { user: { id: 'guest-1', is_anonymous: true } };
let mockSession: unknown = mockGuestSession;

const mockAuth = {
  getSession: jest.fn(async () => ({ data: { session: mockSession } })) as Fn,
  linkIdentity: jest.fn() as Fn,
  signInWithIdToken: jest.fn() as Fn,
  refreshSession: jest.fn(async () => ({ data: {}, error: null })) as Fn,
  updateUser: jest.fn() as Fn,
  signInWithOtp: jest.fn() as Fn,
  verifyOtp: jest.fn() as Fn,
  signOut: jest.fn(async () => ({ error: null })) as Fn,
};
const mockRpc = jest.fn() as Fn;
const mockFrom = jest.fn(() => {
  const q: Record<string, unknown> = {};
  q.select = () => q;
  q.eq = () => q;
  q.maybeSingle = async () => ({ data: null, error: null });
  q.then = (r: (v: unknown) => unknown) => Promise.resolve({ data: [], error: null }).then(r);
  return q;
});

jest.mock('@/services/supabase', () => ({
  supabase: { auth: mockAuth, rpc: mockRpc, from: mockFrom },
  ensureSession: jest.fn(async () => mockSession),
}));
jest.mock('@/services/analytics', () => ({ identify: jest.fn(), resetAnalytics: jest.fn() }));
jest.mock('../src/features/onboarding/store', () => ({
  dispatch: jest.fn(),
  getOnboarding: jest.fn(() => ({})),
}));
jest.mock('../src/features/onboarding/sync', () => ({
  needsSync: jest.fn(() => false),
  syncOnboarding: jest.fn(async () => undefined),
}));
jest.mock('../src/features/progress/store', () => ({ resetProgress: jest.fn() }));
jest.mock('../src/features/stash/store', () => ({ resetStash: jest.fn() }));
jest.mock('../src/features/today/store', () => ({ resetToday: jest.fn(async () => undefined) }));

type Account = typeof import('../src/features/auth/account');
type Email = typeof import('../src/features/auth/email');
let account: Account;
let email: Email;

const accountSession = { user: { id: 'acct-1', is_anonymous: false } };

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  mockCalls.length = 0;
  mockSession = mockGuestSession;
  mockRpc.mockImplementation(async (fn: string) => {
    mockCalls.push(fn);
    if (fn === 'create_merge_token') return { data: 'tok', error: null };
    if (fn === 'claim_merge') return { data: { merged: true }, error: null };
    return { data: null, error: null };
  });
  mockAuth.signInWithIdToken.mockImplementation(async () => {
    mockCalls.push('signIn');
    mockSession = accountSession;
    return { data: { session: accountSession }, error: null };
  });
  account = require('../src/features/auth/account');
  email = require('../src/features/auth/email');
});

const creds = { provider: 'apple', token: 'id-token', nonce: 'n' } as const;

describe('Apple / Google (ID token)', () => {
  it('links a new identity to the guest: same user, no merge', async () => {
    mockAuth.linkIdentity.mockResolvedValue({ data: {}, error: null });
    await expect(account.linkOrSignInWithIdToken(creds)).resolves.toBe('linked');
    expect(mockAuth.linkIdentity).toHaveBeenCalledWith(creds);
    expect(mockAuth.refreshSession).toHaveBeenCalled();
    expect(mockCalls).toEqual([]); // no token, no sign-in, no claim
  });

  it('identity already has an account → token as guest, then sign in, then claim', async () => {
    mockAuth.linkIdentity.mockResolvedValue({
      data: {},
      error: { code: 'identity_already_exists', message: 'Identity is already linked' },
    });
    await expect(account.linkOrSignInWithIdToken(creds)).resolves.toBe('merged');
    expect(mockCalls).toEqual(['create_merge_token', 'signIn', 'claim_merge']);
    expect(mockRpc).toHaveBeenCalledWith('claim_merge', { p_token: 'tok' });
  });

  it('a failed claim still leaves the user signed in and says so', async () => {
    mockAuth.linkIdentity.mockResolvedValue({
      data: {},
      error: { code: 'identity_already_exists' },
    });
    mockRpc.mockImplementation(async (fn: string) => {
      mockCalls.push(fn);
      if (fn === 'create_merge_token') return { data: 'tok', error: null };
      return { data: null, error: { message: 'expired' } };
    });
    await expect(account.linkOrSignInWithIdToken(creds)).rejects.toMatchObject({ kind: 'failed' });
    expect(mockCalls).toEqual(['create_merge_token', 'signIn', 'claim_merge']);
  });

  it('other link errors are not treated as "already taken"', async () => {
    mockAuth.linkIdentity.mockResolvedValue({
      data: {},
      error: { code: 'bad_jwt', message: 'invalid' },
    });
    await expect(account.linkOrSignInWithIdToken(creds)).rejects.toMatchObject({ kind: 'failed' });
    expect(mockCalls).toEqual([]);
  });

  it('no session at all (offline first launch) → plain sign-in', async () => {
    mockSession = null;
    await expect(account.linkOrSignInWithIdToken(creds)).resolves.toBe('signed_in');
    expect(mockAuth.linkIdentity).not.toHaveBeenCalled();
    expect(mockCalls).toEqual(['signIn']);
  });
});

describe('isTakenError', () => {
  it.each([
    [{ code: 'identity_already_exists' }, true],
    [{ code: 'email_exists' }, true],
    [{ message: 'User already registered' }, true],
    [{ code: 'over_email_send_rate_limit', message: 'rate limit' }, false],
    [null, false],
  ])('%j → %s', (e, expected) => {
    expect(account.isTakenError(e as never)).toBe(expected);
  });
});

describe('email one-time code', () => {
  it('guest with a new email: the code confirms it on the guest user (no merge)', async () => {
    mockAuth.updateUser.mockResolvedValue({ data: {}, error: null });
    mockAuth.verifyOtp.mockResolvedValue({ data: { session: mockGuestSession }, error: null });
    await expect(email.sendEmailCode('  Me@Example.com ')).resolves.toBe('link');
    expect(mockAuth.updateUser).toHaveBeenCalledWith({ email: 'me@example.com' });
    await expect(email.verifyEmailCode('me@example.com', '123456', 'link')).resolves.toBe('linked');
    expect(mockAuth.verifyOtp).toHaveBeenCalledWith({
      email: 'me@example.com',
      token: '123456',
      type: 'email_change',
    });
    expect(mockCalls).toEqual([]);
  });

  it('email that already has an account: sign-in code, then the guest data is merged', async () => {
    mockAuth.updateUser.mockResolvedValue({ data: {}, error: { code: 'email_exists' } });
    mockAuth.signInWithOtp.mockResolvedValue({ data: {}, error: null });
    mockAuth.verifyOtp.mockImplementation(async () => {
      mockCalls.push('verify');
      return { data: { session: accountSession }, error: null };
    });
    await expect(email.sendEmailCode('me@example.com')).resolves.toBe('sign_in');
    await expect(email.verifyEmailCode('me@example.com', '654321', 'sign_in')).resolves.toBe(
      'merged',
    );
    expect(mockCalls).toEqual(['create_merge_token', 'verify', 'claim_merge']);
  });

  it('a wrong code is reported as invalid_code and nothing is claimed', async () => {
    mockAuth.verifyOtp.mockResolvedValue({
      data: { session: null },
      error: { message: 'expired' },
    });
    await expect(
      email.verifyEmailCode('me@example.com', '000000', 'sign_in'),
    ).rejects.toMatchObject({
      kind: 'invalid_code',
    });
    expect(mockCalls).not.toContain('claim_merge');
  });

  it('validates input before calling the server', async () => {
    await expect(email.sendEmailCode('not-an-email')).rejects.toBeTruthy();
    await expect(email.verifyEmailCode('me@example.com', '12', 'link')).rejects.toMatchObject({
      kind: 'invalid_code',
    });
    expect(mockAuth.updateUser).not.toHaveBeenCalled();
    expect(mockAuth.verifyOtp).not.toHaveBeenCalled();
  });
});
