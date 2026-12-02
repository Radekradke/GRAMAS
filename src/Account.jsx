import React, { useEffect, useState } from 'react';
import { CloudCheck, CloudOff, Eye, EyeOff, LogOut, RefreshCw, Trash2 } from 'lucide-react';
import { deleteAccount, friendlyError, resendSignupCode, sendPasswordReset, setPassword, signIn, signInWithGoogle, signUp, verifyCode } from './cloud.js';

export const consentVersion = '2026-12';
const consentKey = 'grama-consent';

// The consent ticked before a Google redirect is kept so it can be recorded once the person is back.
export function pendingConsent() {
  try { return localStorage.getItem(consentKey); } catch { return null; }
}

export function clearPendingConsent() {
  try { localStorage.removeItem(consentKey); } catch {}
}

function rememberConsent() {
  try { localStorage.setItem(consentKey, new Date().toISOString()); } catch {}
}

const clock = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' });
const dateTime = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

function lastSyncText(iso) {
  if (!iso) return 'Ainda não sincronizado.';
  const date = new Date(iso);
  const sameDay = date.toDateString() === new Date().toDateString();
  return `Sincronizado ${sameDay ? `às ${clock.format(date)}` : `em ${dateTime.format(date)}`}.`;
}

function GoogleLogo() {
  return <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/>
    <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/>
    <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/>
    <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/>
  </svg>;
}

function PasswordField({ label, value, onChange, autoComplete }) {
  const [visible, setVisible] = useState(false);
  return <label>{label}
    <span className="password-field">
      <input type={visible ? 'text' : 'password'} required minLength={8} maxLength={72} autoComplete={autoComplete} value={value} onChange={(event) => onChange(event.target.value)}/>
      <button type="button" className="icon-button" aria-label={visible ? 'Ocultar senha' : 'Mostrar senha'} aria-pressed={visible} onClick={() => setVisible(!visible)}>
        {visible ? <EyeOff size={18}/> : <Eye size={18}/>}
      </button>
    </span>
  </label>;
}

function strongEnough(password) {
  return password.length >= 8 && /[a-zA-Z]/.test(password) && /\d/.test(password);
}

function Consent({ checked, onChange }) {
  return <label className="consent-check">
    <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)}/>
    <span>Autorizo o GRAMA a guardar meus registros de alimentação, hidratação, atividade e perfil na nuvem para sincronizar entre aparelhos, conforme a <a href="/privacidade.html" target="_blank" rel="noopener">Política de Privacidade</a>.</span>
  </label>;
}

function CodeField({ value, onChange }) {
  return <label>Código recebido por e-mail
    <input className="code-input" required inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6,10}" maxLength={10}
      value={value} onChange={(event) => onChange(event.target.value.replace(/\D/g, ''))}/>
  </label>;
}

function SignedOut({ onSignedIn }) {
  // signin, signup, confirm (code after sign-up), reset (ask for the e-mail), newPassword (code and new password)
  const [mode, setMode] = useState('signin');
  const [email, setEmail] = useState('');
  const [password, setPasswordValue] = useState('');
  const [code, setCode] = useState('');
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState('');
  const [message, setMessage] = useState(null);
  const address = email.trim();

  function go(next, note = null) {
    setMode(next);
    setMessage(note);
    setCode('');
  }

  async function attempt(kind, action) {
    setBusy(kind);
    setMessage(null);
    try {
      await action();
    } catch (error) {
      setMessage({ error: true, text: friendlyError(error) });
    } finally {
      setBusy('');
    }
  }

  const needConsent = () => setMessage({ error: true, text: 'Marque a autorização para guardar seus dados na nuvem.' });

  function google() {
    if (!consent) return needConsent();
    rememberConsent();
    attempt('google', signInWithGoogle);
  }

  function submit(event) {
    event.preventDefault();
    if (mode === 'signin') return attempt('email', async () => onSignedIn(await signIn(address, password)));
    if (mode === 'signup') {
      if (!consent) return needConsent();
      if (!strongEnough(password)) return setMessage({ error: true, text: 'Use pelo menos 8 caracteres, com letras e números.' });
      rememberConsent();
      return attempt('email', async () => {
        const user = await signUp(address, password);
        if (user) onSignedIn(user);
        else go('confirm', { text: `Enviamos um código para ${address}. Digite-o abaixo para ativar a conta.` });
      });
    }
    if (mode === 'confirm') return attempt('email', async () => onSignedIn(await verifyCode(address, code, 'signup')));
    if (mode === 'reset') {
      return attempt('email', async () => {
        await sendPasswordReset(address);
        go('newPassword', { text: `Se houver uma conta com ${address}, enviamos um código. Digite-o com a nova senha.` });
      });
    }
    if (!strongEnough(password)) return setMessage({ error: true, text: 'Use pelo menos 8 caracteres, com letras e números.' });
    return attempt('email', async () => {
      const user = await verifyCode(address, code, 'recovery');
      await setPassword(password);
      onSignedIn(user, 'Nova senha salva. Conta conectada.');
    });
  }

  const submitLabel = { signin: 'Entrar', signup: 'Criar conta', confirm: 'Ativar conta', reset: 'Enviar código', newPassword: 'Salvar nova senha' }[mode];
  const choosing = mode === 'signin' || mode === 'signup';
  return <div className="account-panel">
    {choosing && <>
      <div className="account-intro">
        <CloudOff size={22} aria-hidden="true"/>
        <p>Sem conta, o GRAMA funciona normalmente e guarda tudo neste aparelho. Entre para ter uma cópia na nuvem e usar o mesmo diário no iPhone, no iPad ou no computador.</p>
      </div>
      <Consent checked={consent} onChange={setConsent}/>
      <button type="button" className="button google-button" disabled={!!busy} onClick={google}><GoogleLogo/> {busy === 'google' ? 'Abrindo o Google…' : 'Continuar com Google'}</button>
      <p className="account-divider"><span>ou com e-mail</span></p>
      <fieldset className="segmented"><legend className="sr-only">Já tem conta?</legend>
        {[['signin', 'Entrar'], ['signup', 'Criar conta']].map(([id, label]) => <label key={id} className={mode === id ? 'selected' : undefined}>
          <input type="radio" name="account-mode" value={id} checked={mode === id} onChange={() => go(id)}/>{label}</label>)}
      </fieldset>
    </>}
    <form className="editor account-form" onSubmit={submit}>
      {mode === 'reset' && <p className="small muted">Informe o e-mail da conta. Enviaremos um código para criar uma nova senha.</p>}
      {(choosing || mode === 'reset') && <label>E-mail<input type="email" required autoComplete="email" inputMode="email" autoCapitalize="none" spellCheck={false} value={email} onChange={(event) => setEmail(event.target.value)}/></label>}
      {(mode === 'confirm' || mode === 'newPassword') && <CodeField value={code} onChange={setCode}/>}
      {mode !== 'reset' && mode !== 'confirm' && <PasswordField label={{ signin: 'Senha', signup: 'Crie uma senha', newPassword: 'Nova senha' }[mode]} value={password} onChange={setPasswordValue} autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}/>}
      {(mode === 'signup' || mode === 'newPassword') && <p className="small muted">Pelo menos 8 caracteres, com letras e números.</p>}
      {message && <p className={message.error ? 'feedback' : 'feedback success'} role={message.error ? 'alert' : 'status'}>{message.text}</p>}
      <button className="button primary" disabled={!!busy}>{busy === 'email' ? 'Aguarde…' : submitLabel}</button>
      {mode === 'signin' && <button type="button" className="button text-button" onClick={() => go('reset')}>Esqueci a senha</button>}
      {mode === 'confirm' && <button type="button" className="button text-button" disabled={!!busy} onClick={() => attempt('resend', async () => {
        await resendSignupCode(address);
        setMessage({ text: 'Enviamos um novo código.' });
      })}>Reenviar código</button>}
      {!choosing && <button type="button" className="button text-button" onClick={() => go('signin')}>Voltar para entrar</button>}
    </form>
  </div>;
}

function NewPassword({ onDone }) {
  const [password, setPasswordValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  return <form className="editor account-form" onSubmit={async (event) => {
    event.preventDefault();
    if (!strongEnough(password)) return setError('Use pelo menos 8 caracteres, com letras e números.');
    setBusy(true);
    setError('');
    try {
      await setPassword(password);
      onDone();
    } catch (cause) {
      setError(friendlyError(cause));
      setBusy(false);
    }
  }}>
    <p className="small muted">Escolha a nova senha da sua conta.</p>
    <PasswordField label="Nova senha" value={password} onChange={setPasswordValue} autoComplete="new-password"/>
    {error && <p className="feedback" role="alert">{error}</p>}
    <button className="button primary" disabled={busy}>{busy ? 'Salvando…' : 'Salvar nova senha'}</button>
  </form>;
}

function SignedIn({ user, status, onSync, onSignOut, onDeleted }) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const provider = user.app_metadata?.provider === 'google' ? 'Google' : 'e-mail e senha';
  const syncing = status?.state === 'syncing';

  async function remove() {
    setBusy('delete');
    setError('');
    try {
      await deleteAccount();
      onDeleted();
    } catch (cause) {
      setError(friendlyError(cause));
      setBusy('');
    }
  }

  return <div className="account-panel">
    <div className="account-card">
      <CloudCheck size={22} aria-hidden="true"/>
      <div>
        <strong>{user.email}</strong>
        <small>Conectado com {provider}</small>
      </div>
    </div>
    <p className="small muted account-status" role="status">
      {syncing ? 'Sincronizando…' : status?.state === 'error' ? `Não foi possível sincronizar agora. ${navigator.onLine ? 'Tentaremos de novo em instantes.' : 'Você está sem internet; as mudanças ficam guardadas aqui até a conexão voltar.'}` : lastSyncText(status?.lastSync)}
      {status?.pending > 0 && !syncing ? ` ${status.pending} ${status.pending === 1 ? 'alteração aguardando' : 'alterações aguardando'} envio.` : ''}
    </p>
    <div className="actions wrap">
      <button type="button" className="button secondary" disabled={syncing} onClick={onSync}><RefreshCw size={17} className={syncing ? 'spin' : undefined}/> Sincronizar agora</button>
      <button type="button" className="button secondary" disabled={!!busy} onClick={async () => { setBusy('out'); await onSignOut(); }}><LogOut size={17}/> Sair</button>
    </div>
    <p className="small muted">Ao sair, o diário continua neste aparelho. Lembretes, tema e o arquivo da dieta ficam só neste aparelho.</p>
    <section className="account-danger" aria-labelledby="account-danger-title">
      <h3 id="account-danger-title">Excluir conta</h3>
      {!confirming ? <>
        <p className="small muted">Apaga a conta e a cópia na nuvem de forma definitiva. Os registros deste aparelho são mantidos.</p>
        <button type="button" className="button text-button danger" onClick={() => setConfirming(true)}><Trash2 size={17}/> Excluir minha conta</button>
      </> : <div className="feedback backup-confirm" role="alert">
        <p>Excluir a conta {user.email} e todos os dados guardados na nuvem? Não é possível desfazer.</p>
        <div className="actions wrap">
          <button type="button" className="button secondary" disabled={!!busy} onClick={() => setConfirming(false)}>Cancelar</button>
          <button type="button" className="button danger-button" disabled={!!busy} onClick={remove}>{busy === 'delete' ? 'Excluindo…' : 'Excluir definitivamente'}</button>
        </div>
      </div>}
      {error && <p className="feedback" role="alert">{error}</p>}
    </section>
  </div>;
}

export default function Account({ user, status, recovery, onConnect, onSignedIn, onSync, onSignOut, onDeleted, onPasswordSaved }) {
  useEffect(() => { onConnect(); }, []);
  if (recovery && user) return <NewPassword onDone={onPasswordSaved}/>;
  if (user) return <SignedIn user={user} status={status} onSync={onSync} onSignOut={onSignOut} onDeleted={onDeleted}/>;
  return <SignedOut onSignedIn={onSignedIn}/>;
}
