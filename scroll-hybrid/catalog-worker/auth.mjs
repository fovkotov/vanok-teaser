const cookieName = '__Host-vanok-editor';
const sessionSeconds = 8 * 60 * 60;
const windowSeconds = 10 * 60;
const maxAttempts = 8;
const encoder = new TextEncoder();
const fromHex = value => Uint8Array.from(value.match(/../g), byte => parseInt(byte, 16));
const toHex = bytes => Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, '0')).join('');

function signingKey(env) {
  return crypto.subtle.importKey('raw', encoder.encode(env.ADMIN_SESSION_SECRET),
    {name:'HMAC', hash:'SHA-256'}, false, ['sign','verify']);
}

function sessionCookie(value, duration) {
  return `${cookieName}=${value}; Path=/; Max-Age=${duration}; Secure; HttpOnly; SameSite=Strict`;
}

export async function isEditor(request, env) {
  const match = new RegExp(`(?:^|;\\s*)${cookieName}=(\\d+)\\.([a-f0-9-]{36})\\.([a-f0-9]{64})(?:;|$)`)
    .exec(request.headers.get('Cookie') || '');
  if (!env.ADMIN_SESSION_SECRET || !match || Number(match[1]) <= Date.now() / 1000) return false;
  const [,expires,nonce,signature] = match;
  return crypto.subtle.verify('HMAC', await signingKey(env), fromHex(signature),
    encoder.encode(`session:${expires}:${nonce}`));
}

export function loginPage(message = '', status = 200, next = '/admin') {
  return new Response(`<!doctype html>
<html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Vanök · Вход</title><link rel="stylesheet" href="/catalog/admin.css">
<link rel="stylesheet" href="/catalog/admin-switcher.css"><script type="module" src="/catalog/admin-switcher.mjs"></script>
<main><form method="post" action="/admin/login"><h1>Вход в админку</h1>
<input type="hidden" name="next" value="${next}">
<label>Пароль <input type="password" name="password" autocomplete="current-password" maxlength="128" required autofocus></label>
${message ? '<p role="alert">' + message + '</p>' : ''}
<button>Войти</button></form></main></html>`, {
    status,
    headers: {'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'},
  });
}

export async function login(request, env) {
  if (!env.ADMIN_SESSION_SECRET || !/^[a-f0-9]{64}$/.test(env.ADMIN_PASSWORD_MAC || '')) {
    return loginPage('Sign-in is unavailable.', 503);
  }
  const form = await request.formData();
  const next = form.get('next') === '/admin/signatures' ? '/admin/signatures' : '/admin';
  const password = form.get('password');
  if (typeof password !== 'string' || password.length > 128) return loginPage('Invalid password.', 400, next);
  const window = Math.floor(Date.now() / 1000 / windowSeconds);
  const slot = await env.DB.prepare(
    `INSERT INTO admin_login_limit (id, window, attempts) VALUES (1, ?, 1)
      ON CONFLICT(id) DO UPDATE SET window=excluded.window,
      attempts=CASE WHEN admin_login_limit.window=excluded.window THEN attempts+1 ELSE 1 END
      WHERE admin_login_limit.window<>excluded.window OR attempts<?
      RETURNING attempts`
  ).bind(window, maxAttempts).first();
  if (!slot) return loginPage('Too many attempts. Try again in a few minutes.', 429, next);
  const key = await signingKey(env);
  if (!await crypto.subtle.verify('HMAC', key, fromHex(env.ADMIN_PASSWORD_MAC), encoder.encode('password:' + password))) {
    return loginPage('Incorrect password.', 401, next);
  }
  await env.DB.prepare('UPDATE admin_login_limit SET attempts=0 WHERE id=1 AND window=?').bind(window).run();
  const expires = Math.floor(Date.now() / 1000) + sessionSeconds;
  const nonce = crypto.randomUUID();
  const signature = toHex(await crypto.subtle.sign('HMAC', key, encoder.encode(`session:${expires}:${nonce}`)));
  return new Response(null, {status:303,headers:{Location:next,
    'Cache-Control':'no-store','Set-Cookie':sessionCookie(`${expires}.${nonce}.${signature}`, sessionSeconds)}});
}

export function logout() {
  return new Response(null, {status:303,headers:{Location:'/admin',
    'Cache-Control':'no-store','Set-Cookie':sessionCookie('', 0)}});
}
