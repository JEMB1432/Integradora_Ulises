import { useState, type FormEvent } from 'react';
import { ArrowRight, Eye, EyeOff } from 'lucide-react';
import { loginBuyer, registerBuyer, type BuyerAccount } from '../../data/buyerApi';
import { Modal, ModalCloseButton } from '../../ui/Modal';

export function BuyerSignIn({ onClose, onSignedIn }: {
  onClose: () => void;
  onSignedIn: (account: BuyerAccount) => void;
}) {
  const [register, setRegister] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  function changeMode(nextRegister: boolean) {
    if (nextRegister === register) return;
    setRegister(nextRegister);
    setShowPassword(false);
    setError('');
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    const name = String(data.get('name') ?? '');
    const email = String(data.get('email')).trim();
    const password = String(data.get('password'));
    if (register && new TextEncoder().encode(password).length > 72) {
      setError('La contraseña admite hasta 72 bytes.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      onSignedIn(await (register ? registerBuyer(name, email, password) : loginBuyer(email, password)));
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'No se pudo abrir tu cuenta.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal labelledBy="buyer-dialog-title" onClose={onClose} dismissible={!busy} className="buyer-dialog shadow-lifted">
      <div className="buyer-dialog-layout">
        <ModalCloseButton className="buyer-dialog-close" label="Cerrar acceso a tu cuenta" disabled={busy} />
        <div className="buyer-welcome">
          <p className="buyer-welcome-title">Te damos la bienvenida.</p>
          <p>Entra para continuar tu compra y consultar tus pedidos.</p>
        </div>

        <div className="buyer-dialog-content" data-register={register}>
          <div className="buyer-mode-switch" role="group" aria-label="Acceso a tu cuenta">
            <button type="button" aria-pressed={!register} aria-controls="buyer-account-form" disabled={busy}
              onClick={() => changeMode(false)}>Iniciar sesión</button>
            <button type="button" aria-pressed={register} aria-controls="buyer-account-form" disabled={busy}
              onClick={() => changeMode(true)}>Crear cuenta</button>
          </div>

          <h2 id="buyer-dialog-title" key={String(register)} className="buyer-mode-heading">
            {register ? 'Crea tu cuenta' : 'Inicia sesión'}
          </h2>
          <form id="buyer-account-form" onSubmit={submit} aria-busy={busy} className="buyer-account-form">
            <div className="buyer-mode-field">
              <label htmlFor="buyer-name">Nombre</label>
              <input id="buyer-name" name="name" autoComplete="name" maxLength={120} disabled={!register} required={register} />
            </div>
            <div>
              <label htmlFor="buyer-email">Correo electrónico</label>
              <input id="buyer-email" name="email" type="email" autoComplete="email" maxLength={254} required />
            </div>
            <div>
              <label htmlFor="buyer-password">Contraseña</label>
              <div className="buyer-password-control">
                <input key={String(register)} id="buyer-password" name="password" type={showPassword ? 'text' : 'password'}
                  autoComplete={register ? 'new-password' : 'current-password'} minLength={register ? 15 : undefined}
                  aria-describedby={register ? 'buyer-password-hint' : undefined} maxLength={72} required />
                <button type="button" className="icon-button" aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  onClick={() => setShowPassword(visible => !visible)}>
                  {showPassword ? <EyeOff size={19} aria-hidden="true" /> : <Eye size={19} aria-hidden="true" />}
                </button>
              </div>
            </div>
            <p id="buyer-password-hint" className="buyer-input-hint">Usa al menos 15 caracteres.</p>
            {error && <p role="alert" className="text-error">{error}</p>}
            <button type="submit" disabled={busy} className="store-button store-button-primary buyer-submit">
              {busy ? (register ? 'Creando cuenta…' : 'Iniciando sesión…') : (register ? 'Crear cuenta' : 'Entrar')}
              <ArrowRight size={18} aria-hidden="true" />
            </button>
          </form>
        </div>
      </div>
    </Modal>
  );
}

