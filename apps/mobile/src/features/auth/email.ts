// T089: email sign-in with a 6-digit one-time code, so there is no password (FR-034, US8
// scenario 4). Two steps, with the code screen in between:
//   1. sendEmailCode(email)
//        guest  → updateUser({ email }): the code confirms the email on the guest user itself
//                 (same user id, nothing to merge) — flow 'link'.
//        email already has an account, or no guest session → signInWithOtp — flow 'sign_in'.
//   2. verifyEmailCode(email, code, flow)
//        'link'    → verifyOtp type 'email_change'
//        'sign_in' → verifyOtp type 'email', merging the guest's data if there is a guest.
// The email templates (supabase/templates/) show {{ .Token }}, so a code works on any device.
import {
  AuthError,
  afterAccountChange,
  isTakenError,
  signInAndMerge,
  type LinkOutcome,
} from './account';

import { supabase } from '@/services/supabase';

export type EmailFlow = 'link' | 'sign_in';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isValidEmail(email: string): boolean {
  return EMAIL_RE.test(normalizeEmail(email));
}

export function isValidCode(code: string): boolean {
  return /^\d{6}$/.test(code.trim());
}

export async function sendEmailCode(rawEmail: string): Promise<EmailFlow> {
  const email = normalizeEmail(rawEmail);
  if (!isValidEmail(email)) throw new AuthError('Enter a valid email address', 'failed');

  const { data } = await supabase.auth.getSession();
  if (data.session?.user.is_anonymous) {
    const { error } = await supabase.auth.updateUser({ email });
    if (!error) return 'link';
    if (!isTakenError(error)) throw new AuthError(rateLimitAware(error.message), 'failed');
  }

  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { shouldCreateUser: true },
  });
  if (error) throw new AuthError(rateLimitAware(error.message), 'failed');
  return 'sign_in';
}

export async function verifyEmailCode(
  rawEmail: string,
  rawCode: string,
  flow: EmailFlow,
): Promise<LinkOutcome> {
  const email = normalizeEmail(rawEmail);
  const token = rawCode.trim();
  if (!isValidCode(token))
    throw new AuthError('Enter the 6-digit code from the email', 'invalid_code');

  if (flow === 'link') {
    const { error } = await supabase.auth.verifyOtp({ email, token, type: 'email_change' });
    if (error)
      throw new AuthError('That code didn’t work. Check it or send a new one.', 'invalid_code');
    await supabase.auth.refreshSession();
    return 'linked';
  }

  const signIn = async () => {
    const { data, error } = await supabase.auth.verifyOtp({ email, token, type: 'email' });
    if (error || !data.session) {
      throw new AuthError('That code didn’t work. Check it or send a new one.', 'invalid_code');
    }
    return data.session;
  };

  const { data } = await supabase.auth.getSession();
  if (data.session?.user.is_anonymous) return signInAndMerge(signIn);
  await signIn();
  await afterAccountChange();
  return 'signed_in';
}

function rateLimitAware(message: string): string {
  return /rate limit|too many|security purposes/i.test(message)
    ? 'Please wait a minute before asking for another code.'
    : 'We couldn’t send the code. Please try again.';
}
