import { useRef, useState, type FormEvent } from 'react';
import { LogOut, Shield } from 'lucide-react';
import type { BuyerAccount } from '../../data/buyerApi';

interface AccountScreenProps {
  account: BuyerAccount | null;
  status: 'loading' | 'ready' | 'error';
  onRetry: () => void;
  onSignOut: () => Promise<void>;
  onSave: (name: string) => Promise<BuyerAccount | undefined>;
  onPurchases: () => void;
  administration?: { email: string; onOpen: () => void };
}

export function AccountScreen({ account, status, onRetry, onSignOut, onSave, onPurchases, administration }: AccountScreenProps) {
  return <section className="store-container store-section" aria-labelledby="account-title">
    <div className="store-section-heading"><h1 id="account-title">Cuenta</h1></div>
    {account && <AccountProfile key={account.id} account={account} onSave={onSave}
      onSignOut={onSignOut} onPurchases={onPurchases} />}
    {administration && (
      <section aria-labelledby="account-admin-title"
        className={`grid max-w-xl justify-items-start gap-3 rounded-xl bg-surface-container-lowest p-5 sm:p-8 ${account ? 'mt-4 sm:mt-6' : ''}`}>
        <h2 id="account-admin-title" className="text-xl font-semibold">Administración</h2>
        <p className="break-all text-sm text-on-surface-variant">{administration.email}</p>
        <button type="button" aria-haspopup="dialog" className="store-button store-button-primary" onClick={administration.onOpen}>
          <Shield size={18} aria-hidden="true" /> Abrir panel de administración
        </button>
      </section>
    )}
    {!account && !administration && (
      <div className="grid max-w-xl justify-items-start gap-3 rounded-xl bg-surface-container-lowest p-5 sm:p-8">
        {status === 'loading' ? <p role="status">Consultando tu sesión…</p> : status === 'error' ? <>
          <p role="alert">No pudimos consultar tu sesión.</p>
          <button type="button" className="store-button" onClick={onRetry}>Reintentar</button>
        </> : <p className="text-on-surface-variant">Sesión cerrada.</p>}
      </div>
    )}
  </section>;
}

function AccountProfile({ account, onSave, onSignOut, onPurchases }:
  Pick<AccountScreenProps, 'onSave' | 'onSignOut' | 'onPurchases'> & { account: BuyerAccount }) {
  const [draftName, setDraftName] = useState(account.name);
  const [pending, setPending] = useState<'save' | 'logout' | null>(null);
  const [profileError, setProfileError] = useState('');
  const [sessionError, setSessionError] = useState('');
  const [message, setMessage] = useState('');
  const nameInput = useRef<HTMLInputElement>(null);
  const name = draftName.trim();

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || name === account.name) return;
    setProfileError('');
    setMessage('');
    if (!name) {
      setProfileError('Escribe tu nombre.');
      nameInput.current?.focus();
      return;
    }
    setPending('save');
    try {
      const profile = await onSave(name);
      if (profile) {
        setDraftName(profile.name);
        setMessage('Perfil actualizado.');
      }
    } catch (failure) {
      setProfileError(failure instanceof Error ? failure.message : 'No pudimos guardar el perfil.');
    } finally {
      setPending(null);
    }
  }

  async function signOut() {
    if (pending) return;
    setSessionError('');
    setPending('logout');
    try {
      await onSignOut();
    } catch (failure) {
      setSessionError(failure instanceof Error ? failure.message : 'No pudimos cerrar tu sesión.');
    } finally {
      setPending(null);
    }
  }

  return <div className="grid max-w-5xl items-start gap-4 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] md:gap-6">
    <section aria-labelledby="buyer-profile-title" className="grid min-w-0 gap-5 rounded-xl bg-surface-container-lowest p-5 sm:p-8">
      <h2 id="buyer-profile-title" className="text-2xl font-semibold">Perfil</h2>
      <dl className="grid gap-1 text-sm">
        <dt className="font-semibold">Correo electrónico</dt>
        <dd className="break-all text-base">{account.email}</dd>
        <dd className={account.emailVerified ? 'text-secondary' : 'text-on-surface-variant'}>
          {account.emailVerified ? 'Correo verificado' : 'Verificación pendiente'}
        </dd>
      </dl>
      <form onSubmit={save} aria-busy={pending === 'save'} className="grid gap-3 border-t border-outline-variant pt-5">
        <div className="grid gap-1">
          <label htmlFor="buyer-profile-name" className="text-sm font-semibold">Nombre</label>
          <input id="buyer-profile-name" ref={nameInput} value={draftName} autoComplete="name" maxLength={120} required
            readOnly={pending !== null} aria-invalid={!!profileError}
            aria-describedby={profileError ? 'buyer-profile-error' : undefined}
            onChange={event => { setDraftName(event.target.value); setProfileError(''); setMessage(''); }}
            className="w-full min-w-0 rounded-lg border border-outline px-3 py-2 text-base aria-invalid:border-error" />
        </div>
        {profileError && <p id="buyer-profile-error" role="alert" className="text-sm text-error">{profileError}</p>}
        {message && <p role="status" className="text-sm text-secondary">{message}</p>}
        <button type="submit" disabled={pending !== null || name === account.name}
          className="store-button store-button-primary justify-self-start">
          {pending === 'save' ? 'Guardando…' : 'Guardar cambios'}
        </button>
      </form>
    </section>
    <section aria-labelledby="buyer-session-title" className="grid gap-2 rounded-xl bg-surface-container-lowest p-5 sm:p-6">
      <h2 id="buyer-session-title" className="text-xl font-semibold">Sesión</h2>
      <button type="button" className="store-text-button justify-self-start" onClick={onPurchases}>Ir a Mis compras</button>
      {sessionError && <p role="alert" className="text-sm text-error">{sessionError}</p>}
      <button type="button" disabled={pending !== null} className="store-button justify-self-start" onClick={() => void signOut()}>
        <LogOut size={18} aria-hidden="true" /> {pending === 'logout' ? 'Cerrando sesión…' : 'Cerrar sesión'}
      </button>
    </section>
  </div>;
}
