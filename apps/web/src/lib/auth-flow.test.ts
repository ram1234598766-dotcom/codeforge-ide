import { describe, expect, it } from 'vitest';
import { getFriendlyAuthError, readAuthRedirectState } from './auth-flow';

describe('readAuthRedirectState', () => {
  it('turns provider cancellation into a safe message and removes callback errors', () => {
    const state = readAuthRedirectState('https://codeforge-ide.vasudevaya.workers.dev/?error=access_denied&error_description=The%20user%20denied%20access&invite=keep-me');
    expect(state.message).toBe('Sign-in was cancelled. Choose a sign-in method to try again.');
    expect(state.isPasswordRecovery).toBe(false);
    expect(state.cleanUrl).toBe('/?invite=keep-me');
  });
  it('removes one-time authorization codes while preserving ordinary app query values', () => {
    const state = readAuthRedirectState('https://codeforge-ide.vasudevaya.workers.dev/projects?code=one-time-code&tab=files#editor');
    expect(state.message).toBeNull();
    expect(state.cleanUrl).toBe('/projects?tab=files#editor');
  });
  it('recognizes password recovery before removing callback parameters', () => {
    const state = readAuthRedirectState('https://codeforge-ide.vasudevaya.workers.dev/?code=one-time-code&type=recovery');
    expect(state.isPasswordRecovery).toBe(true);
    expect(state.cleanUrl).toBe('/');
  });
  it('removes token-like hash fragments without disturbing ordinary anchors', () => {
    const state = readAuthRedirectState('https://codeforge-ide.vasudevaya.workers.dev/#access_token=secret&refresh_token=secret&state=editor');
    expect(state.cleanUrl).toBe('/#state=editor');
  });
});

describe('getFriendlyAuthError', () => {
  it('does not reveal whether an email exists when credentials are invalid', () => {
    expect(getFriendlyAuthError({ message: 'Invalid login credentials' })).toBe('Email or password is incorrect. Check your details and try again.');
  });
  it('explains how to recover an unconfirmed account', () => {
    expect(getFriendlyAuthError({ message: 'Email not confirmed' })).toBe('Confirm your email address before signing in. You can request a new confirmation email below.');
  });
  it('handles rate limits without exposing provider internals', () => {
    expect(getFriendlyAuthError({ message: 'over_email_send_rate_limit' })).toBe('Too many attempts. Please wait a moment before trying again.');
  });
  it('explains leaked-password rejection using Supabase weak_password reasons', () => {
    expect(getFriendlyAuthError({
      code: 'weak_password',
      message: 'Password is known to be weak and easy to guess, please choose a different one.',
      reasons: ['pwned'],
    })).toBe('This password has appeared in a known data breach. Choose a different password you have not used elsewhere.');
  });
  it('distinguishes minimum-length and character-set password requirements', () => {
    expect(getFriendlyAuthError({ code: 'weak_password', reasons: ['length'] }))
      .toBe('Choose a longer password to meet the minimum length requirement.');
    expect(getFriendlyAuthError({ code: 'weak_password', reasons: ['characters'] }))
      .toBe('Add the required mix of letters, numbers, or symbols to your password.');
    expect(getFriendlyAuthError({ code: 'weak_password', reasons: ['length', 'characters'] }))
      .toBe('Choose a longer password and include the required mix of letters, numbers, or symbols.');
  });
  it('uses a safe password-policy fallback for unknown weak-password reasons', () => {
    expect(getFriendlyAuthError({ code: 'weak_password', reasons: ['future-policy'] }))
      .toBe('Choose a stronger password that meets your account’s password requirements.');
  });
  it('recognizes the leaked-password message when structured reasons are unavailable', () => {
    expect(getFriendlyAuthError({ message: 'Password is known to be weak and easy to guess, please choose a different one.' }))
      .toBe('This password has appeared in a known data breach. Choose a different password you have not used elsewhere.');
  });
  it('does not treat unrelated provider metadata as a weak-password error', () => {
    expect(getFriendlyAuthError({
      code: 'internal_error',
      message: 'internal upstream diagnostic',
      reasons: ['pwned'],
    })).toBe('Authentication could not be completed. Please try again or choose another sign-in method.');
  });
  it('uses a safe fallback for unknown provider errors', () => {
    expect(getFriendlyAuthError(new Error('internal upstream diagnostic'))).toBe('Authentication could not be completed. Please try again or choose another sign-in method.');
  });
});

describe('readAuthRedirectState hash callbacks', () => {
  it('detects a password recovery type in the token hash and removes it after capture', () => {
    const state = readAuthRedirectState(
      'https://codeforge-ide.vasudevaya.workers.dev/#access_token=secret&refresh_token=secret&type=recovery',
    );
    expect(state.isPasswordRecovery).toBe(true);
    expect(state.cleanUrl).toBe('/');
  });

  it('removes OAuth state query values while retaining normal workspace parameters', () => {
    const state = readAuthRedirectState(
      'https://codeforge-ide.vasudevaya.workers.dev/?code=once&state=one-time-state&invite=valid-invite',
    );
    expect(state.cleanUrl).toBe('/?invite=valid-invite');
  });
});
