// Account and cloud copy, backed by Supabase. Everything here is optional:
// without the two build variables the app stays fully local and this module loads nothing.

const url = import.meta.env?.VITE_SUPABASE_URL;
const key = import.meta.env?.VITE_SUPABASE_ANON_KEY;
const pageSize = 1000;

export const cloudAvailable = Boolean(url && key);

let clientPromise = null;

export function client() {
  if (!cloudAvailable) return Promise.resolve(null);
  clientPromise ||= import('@supabase/supabase-js').then(({ createClient }) => createClient(url, key, {
    auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  }));
  return clientPromise;
}

const redirect = () => `${location.origin}${location.pathname}`;

// Supabase answers in English; these are the messages people actually meet.
export function friendlyError(error) {
  const text = String(error?.message || error || '');
  if (/invalid login credentials/i.test(text)) return 'E-mail ou senha incorretos.';
  if (/email not confirmed/i.test(text)) return 'Confirme o seu e-mail pelo link que enviamos antes de entrar.';
  if (/already registered|already been registered/i.test(text)) return 'Este e-mail já tem conta. Tente entrar.';
  if (/password should be at least|weak password/i.test(text)) return 'A senha precisa ter pelo menos 8 caracteres, com letras e números.';
  if (/rate limit|too many/i.test(text)) return 'Muitas tentativas seguidas. Espere um minuto e tente de novo.';
  if (/invalid email|unable to validate email/i.test(text)) return 'Confira o e-mail digitado.';
  if (/same password|different from the old/i.test(text)) return 'Escolha uma senha diferente da anterior.';
  if (/failed to fetch|network|offline/i.test(text)) return 'Sem conexão. Verifique a internet e tente de novo.';
  return 'Não foi possível concluir agora. Tente de novo em instantes.';
}

async function check(promise) {
  const { data, error } = await promise;
  if (error) throw error;
  return data;
}

export async function currentUser() {
  const supabase = await client();
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session?.user || null;
}

export async function onAuthChange(listener) {
  const supabase = await client();
  if (!supabase) return () => {};
  const { data } = supabase.auth.onAuthStateChange((event, session) => {
    // Supabase holds a lock during this callback, so the app reacts after it returns.
    setTimeout(() => listener(event, session?.user || null), 0);
  });
  return () => data.subscription.unsubscribe();
}

export async function signInWithGoogle() {
  const supabase = await client();
  await check(supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: redirect() } }));
}

export async function signIn(email, password) {
  const supabase = await client();
  return (await check(supabase.auth.signInWithPassword({ email, password }))).user;
}

// Returns the user when the project signs people in right away, or null when the e-mail must be confirmed first.
export async function signUp(email, password) {
  const supabase = await client();
  const data = await check(supabase.auth.signUp({ email, password, options: { emailRedirectTo: redirect() } }));
  return data.session ? data.user : null;
}

export async function sendPasswordReset(email) {
  const supabase = await client();
  await check(supabase.auth.resetPasswordForEmail(email, { redirectTo: redirect() }));
}

// Codes typed in the app work even when the e-mail link opens in Safari instead of the installed app,
// which keeps its own storage on iPhone.
export async function verifyCode(email, token, type) {
  const supabase = await client();
  return (await check(supabase.auth.verifyOtp({ email, token, type }))).user;
}

export async function resendSignupCode(email) {
  const supabase = await client();
  await check(supabase.auth.resend({ type: 'signup', email, options: { emailRedirectTo: redirect() } }));
}

export async function recordConsent(at, version) {
  const supabase = await client();
  await check(supabase.auth.updateUser({ data: { health_consent: at, consent_version: version } }));
}

export async function setPassword(password) {
  const supabase = await client();
  await check(supabase.auth.updateUser({ password }));
}

export async function signOut() {
  const supabase = await client();
  await supabase?.auth.signOut({ scope: 'local' });
}

export async function deleteAccount() {
  const supabase = await client();
  await check(supabase.rpc('delete_account'));
  await supabase.auth.signOut({ scope: 'local' });
}

// The table the sync engine reads and writes.
export const remote = {
  async pull(since) {
    const supabase = await client();
    const rows = [];
    for (let from = 0; ; from += pageSize) {
      let query = supabase.from('records').select('id,data,client_updated,updated_at')
        .order('updated_at', { ascending: true }).order('id', { ascending: true }).range(from, from + pageSize - 1);
      if (since) query = query.gt('updated_at', since);
      const page = await check(query);
      for (const row of page) rows.push({ ...row, client_updated: Number(row.client_updated), updated_at: new Date(row.updated_at).toISOString() });
      if (page.length < pageSize) return rows;
    }
  },
  async push(rows) {
    const supabase = await client();
    // Batches stay small so a long offline period never hits the request size limit.
    for (let start = 0; start < rows.length; start += 200) {
      await check(supabase.rpc('push_records', { rows: rows.slice(start, start + 200) }));
    }
  },
};

// True when this device may hold a session or is coming back from a sign-in link,
// so the Supabase library is only downloaded for people who use an account.
export function maybeSignedIn() {
  if (!cloudAvailable) return false;
  const params = new URLSearchParams(location.search);
  if (params.has('code') || params.has('error_description') || location.hash.includes('access_token')) return true;
  try {
    return Object.keys(localStorage).some((name) => name.startsWith('sb-') && name.endsWith('-auth-token'));
  } catch {
    return false;
  }
}
