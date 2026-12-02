import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildCleanedAuthUrl,
  mapSupabaseAuthError,
  validatePasswordStrength,
} from './auth';

test('mapSupabaseAuthError traduz todos os erros exigidos para português sem vazar texto técnico', () => {
  assert.equal(
    mapSupabaseAuthError({message: 'email rate limit exceeded', status: 429}).message,
    'Muitas tentativas por e-mail agora. Entre com o Google ou tente de novo em alguns minutos.'
  );
  assert.equal(
    mapSupabaseAuthError({message: 'Too many requests', status: 429}).message,
    'Muitas tentativas por e-mail agora. Entre com o Google ou tente de novo em alguns minutos.'
  );

  assert.equal(
    mapSupabaseAuthError({message: 'Invalid login credentials'}).message,
    'E-mail ou senha incorretos.'
  );

  const notConfirmed = mapSupabaseAuthError({message: 'Email not confirmed'});
  assert.equal(
    notConfirmed.message,
    'Confirme seu e-mail pelo link que enviamos antes de entrar.'
  );
  assert.equal(notConfirmed.needsEmailConfirmation, true);

  assert.equal(
    mapSupabaseAuthError({message: 'User already registered'}).message,
    'Este e-mail já tem conta. Use Entrar ou Entrar com Google.'
  );

  assert.equal(
    mapSupabaseAuthError({code: 'weak_password', message: 'Password should be at least 6 characters'})
      .message,
    'Use pelo menos 8 caracteres, misturando letras e números.'
  );

  assert.equal(
    mapSupabaseAuthError({message: 'Unexpected upstream database timeout'}).message,
    'Não foi possível entrar agora. Tente de novo.'
  );
});

test('validatePasswordStrength exige no mínimo 8 caracteres com letras e números', () => {
  assert.equal(validatePasswordStrength('abc123').valid, false);
  assert.equal(validatePasswordStrength('abcdefgh').valid, false);
  assert.equal(validatePasswordStrength('12345678').valid, false);
  assert.equal(validatePasswordStrength('senha123').valid, true);
  assert.equal(validatePasswordStrength('SenhaForte99!').label, 'Forte');
});

test('buildCleanedAuthUrl remove #access_token e ?code preservando #admin quando presente', () => {
  assert.equal(
    buildCleanedAuthUrl('/', '?code=abc123&state=xyz', ''),
    '/'
  );

  assert.equal(
    buildCleanedAuthUrl('/', '', '#access_token=tok&refresh_token=ref&type=recovery'),
    '/'
  );

  assert.equal(
    buildCleanedAuthUrl('/', '?code=pkce123', '#admin'),
    '/#admin'
  );

  assert.equal(
    buildCleanedAuthUrl('/app', '?code=pkce123&foo=bar', '', true),
    '/app?foo=bar#admin'
  );

  assert.equal(
    buildCleanedAuthUrl('/', '', '#admin'),
    null
  );
});
