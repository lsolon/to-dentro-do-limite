export interface MappedAuthError {
  message: string;
  needsEmailConfirmation: boolean;
}

export interface PasswordStrengthResult {
  valid: boolean;
  hasMinLength: boolean;
  hasLetter: boolean;
  hasNumber: boolean;
  label: 'Fraca' | 'Média' | 'Forte';
}

const AUTH_QUERY_KEYS = [
  'code',
  'state',
  'error',
  'error_code',
  'error_description',
  'token_hash',
  'type',
];

const AUTH_HASH_KEYS = [
  'access_token',
  'refresh_token',
  'expires_in',
  'expires_at',
  'token_type',
  'provider_token',
  'provider_refresh_token',
  'type',
  'error',
  'error_code',
  'error_description',
];

const ADMIN_HASH_STORAGE_KEY = 'tdl_preserve_admin_hash';

export function mapSupabaseAuthError(err: unknown): MappedAuthError {
  const raw =
    err && typeof err === 'object' && 'message' in err && typeof err.message === 'string'
      ? err.message
      : err instanceof Error
        ? err.message
        : '';
  const code =
    err && typeof err === 'object' && 'code' in err && typeof err.code === 'string'
      ? err.code
      : '';
  const status =
    err && typeof err === 'object' && 'status' in err && typeof err.status === 'number'
      ? err.status
      : 0;

  const normalized = `${code} ${raw}`.toLowerCase();

  if (
    status === 429 ||
    normalized.includes('email rate limit exceeded') ||
    normalized.includes('rate limit') ||
    normalized.includes('over_email_send_rate_limit') ||
    normalized.includes('over_request_rate_limit') ||
    normalized.includes('too many requests') ||
    normalized.includes('only request this after')
  ) {
    return {
      message:
        'Muitas tentativas por e-mail agora. Entre com o Google ou tente de novo em alguns minutos.',
      needsEmailConfirmation: false,
    };
  }

  if (
    normalized.includes('invalid login credentials') ||
    normalized.includes('invalid_credentials')
  ) {
    return {
      message: 'E-mail ou senha incorretos.',
      needsEmailConfirmation: false,
    };
  }

  if (
    normalized.includes('email not confirmed') ||
    normalized.includes('email_not_confirmed')
  ) {
    return {
      message: 'Confirme seu e-mail pelo link que enviamos antes de entrar.',
      needsEmailConfirmation: true,
    };
  }

  if (
    normalized.includes('user already registered') ||
    normalized.includes('already been registered') ||
    normalized.includes('user_already_exists') ||
    normalized.includes('email_exists')
  ) {
    return {
      message: 'Este e-mail já tem conta. Use Entrar ou Entrar com Google.',
      needsEmailConfirmation: false,
    };
  }

  if (
    normalized.includes('weak_password') ||
    normalized.includes('weak password') ||
    normalized.includes('password should be at least') ||
    normalized.includes('at least 6 characters') ||
    normalized.includes('at least 8 characters')
  ) {
    return {
      message: 'Use pelo menos 8 caracteres, misturando letras e números.',
      needsEmailConfirmation: false,
    };
  }

  return {
    message: 'Não foi possível entrar agora. Tente de novo.',
    needsEmailConfirmation: false,
  };
}

export function validatePasswordStrength(password: string): PasswordStrengthResult {
  const hasMinLength = password.length >= 8;
  const hasLetter = /[A-Za-z]/.test(password);
  const hasNumber = /\d/.test(password);
  const valid = hasMinLength && hasLetter && hasNumber;

  let label: PasswordStrengthResult['label'] = 'Fraca';
  if (valid && (password.length >= 12 || /[^A-Za-z0-9]/.test(password))) {
    label = 'Forte';
  } else if (valid) {
    label = 'Média';
  }

  return {
    valid,
    hasMinLength,
    hasLetter,
    hasNumber,
    label,
  };
}

export function isRunningInIframe(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export function markAdminHashBeforeRedirect(): void {
  if (typeof window === 'undefined') return;
  try {
    if (window.location.hash === '#admin') {
      window.sessionStorage.setItem(ADMIN_HASH_STORAGE_KEY, '1');
    }
  } catch {
    // ignore storage errors
  }
}

export function consumePreservedAdminHash(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const val = window.sessionStorage.getItem(ADMIN_HASH_STORAGE_KEY);
    if (val === '1') {
      window.sessionStorage.removeItem(ADMIN_HASH_STORAGE_KEY);
      return true;
    }
  } catch {
    // ignore storage errors
  }
  return false;
}

export function buildCleanedAuthUrl(
  pathname: string,
  search: string,
  hash: string,
  keepAdminHash = false
): string | null {
  let changed = false;

  const searchParams = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  for (const key of AUTH_QUERY_KEYS) {
    if (searchParams.has(key)) {
      searchParams.delete(key);
      changed = true;
    }
  }

  const rawHash = hash.startsWith('#') ? hash.slice(1) : hash;
  const wasAdmin = keepAdminHash || rawHash === 'admin';
  let cleanedHash = '';

  if (rawHash && rawHash !== 'admin') {
    const hashParams = new URLSearchParams(rawHash);
    const hasAuthHashKey = AUTH_HASH_KEYS.some((key) => hashParams.has(key));
    if (hasAuthHashKey) {
      changed = true;
      for (const key of AUTH_HASH_KEYS) {
        hashParams.delete(key);
      }
      const remaining = hashParams.toString();
      if (wasAdmin) {
        cleanedHash = '#admin';
      } else if (remaining) {
        cleanedHash = `#${remaining}`;
      }
    } else {
      cleanedHash = hash.startsWith('#') ? hash : `#${hash}`;
    }
  } else if (wasAdmin) {
    cleanedHash = '#admin';
  }

  if (!changed) {
    if (wasAdmin && hash !== '#admin') {
      const nextSearch = searchParams.toString();
      return `${pathname}${nextSearch ? `?${nextSearch}` : ''}#admin`;
    }
    return null;
  }

  const nextSearch = searchParams.toString();
  return `${pathname}${nextSearch ? `?${nextSearch}` : ''}${cleanedHash}`;
}

export function cleanAuthParamsFromBrowserUrl(keepAdminHash = false): boolean {
  if (typeof window === 'undefined') return false;
  const restoredAdmin = consumePreservedAdminHash();
  const nextUrl = buildCleanedAuthUrl(
    window.location.pathname,
    window.location.search,
    window.location.hash,
    keepAdminHash || restoredAdmin
  );
  if (!nextUrl) return false;
  window.history.replaceState(null, '', nextUrl);
  return true;
}
