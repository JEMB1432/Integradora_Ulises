import { useEffect, useState, type FormEvent } from 'react';
import { loadOrderForPayment, loadPurchases, sendBuyerVerification, verifyBuyerEmail,
  type BuyerAccount, type Purchase } from '../../data/buyerApi';
import type { Order } from '../../types';
import { formatCurrencyDisplay } from '../../utils/pricing';

export function PurchasesScreen({ account, onSignIn, onSignOut, onAccountChange, onPayment, onTrackLegacy }: {
  account: BuyerAccount | null;
  onSignIn: () => void;
  onSignOut: () => Promise<void>;
  onAccountChange: (account: BuyerAccount) => void;
  onPayment: (order: Order) => Promise<void>;
  onTrackLegacy: () => void;
}) {
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const buyerId = account?.id;
  const emailVerified = account?.emailVerified;

  useEffect(() => {
    if (!buyerId) return;
    const controller = new AbortController();
    setLoading(true);
    loadPurchases(page, controller.signal).then(setPurchases).catch(failure => {
      if (!controller.signal.aborted) setError(failure.message);
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [buyerId, emailVerified, page]);

  async function perform(action: () => Promise<void>) {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await action();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Intenta de nuevo.');
    } finally {
      setBusy(false);
    }
  }

  function confirmVerification(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const code = String(new FormData(event.currentTarget).get('code')).trim().toLowerCase();
    void perform(async () => {
      onAccountChange(await verifyBuyerEmail(code));
      setMessage('Correo verificado. Se vinculó el historial disponible.');
    });
  }

  const link = 'store-text-button';
  return <section className="store-container store-section grid gap-4">
    <div className="store-section-heading !mb-0">
      <h1>Mis compras</h1>
      {account && <button disabled={busy} onClick={() => void perform(onSignOut)} className={link}>Cerrar sesión</button>}
    </div>
    {error && <p role="alert" className="text-error">{error}</p>}
    {message && <p role="status">{message}</p>}
    {account ? <>
      <p className="text-sm">{account.name} · {account.email}</p>
      {loading && <p role="status">Consultando tus pedidos…</p>}
      {!loading && !purchases.length && <p className="store-empty">Tus pedidos aparecerán aquí después de reservar.</p>}
      {purchases.map(({ tracking, createdAt, totalMxn, items }) => (
        <article key={tracking.orderNumber} className="grid gap-2 rounded-xl border border-outline-variant/30 bg-surface-container-lowest p-4 text-sm">
          <div className="flex flex-wrap justify-between gap-2">
            <strong>{tracking.status}</strong>
            <span>{createdAt && new Date(createdAt).toLocaleDateString('es-MX')} · {formatCurrencyDisplay(totalMxn, 'MXN')}</span>
          </div>
          <p className="break-all font-mono text-xs">{tracking.orderNumber}</p>
          <ul>{items.map((item, index) => <li key={index}>{item.quantity} × {item.name}</li>)}</ul>
          {tracking.trackingNumber && <p>Guía {tracking.trackingNumber} · {tracking.courier}</p>}
          {tracking.status === 'Pendiente de pago' && Date.parse(tracking.reservationExpiresAt ?? '') > Date.now() &&
            <button className={`${link} justify-self-start`} type="button" disabled={busy}
              onClick={() => void perform(async () => onPayment(await loadOrderForPayment(tracking.orderNumber)))}>
              Continuar pago
            </button>}
        </article>
      ))}
      {(page > 0 || purchases.length === 20) && <div className="flex justify-between">
        <button className={link} disabled={loading || page === 0} onClick={() => setPage(value => value - 1)}>Anterior</button>
        <button className={link} disabled={loading || purchases.length < 20} onClick={() => setPage(value => value + 1)}>Siguiente</button>
      </div>}
      {!account.emailVerified && <details className="rounded-xl border border-outline-variant/30 p-4 text-sm">
        <summary className="cursor-pointer font-semibold">Vincular pedidos anteriores</summary>
        <p className="my-2">Verifica este correo para vincular las compras anteriores hechas con la misma dirección.</p>
        <button className={link} disabled={busy} onClick={() => void perform(async () => {
          await sendBuyerVerification();
          setMessage('Revisa tu correo y copia el código de verificación.');
        })}>Enviar código</button>
        <form onSubmit={confirmVerification} className="mt-3 grid gap-2">
          <label>Código de verificación
            <input name="code" autoComplete="one-time-code" maxLength={32} required
              className="mt-1 w-full rounded-lg border border-outline bg-surface-container-lowest p-2" />
          </label>
          <button className={`${link} justify-self-start`} disabled={busy}>Verificar correo</button>
        </form>
      </details>}
    </> : <>
      <p>Entra a tu cuenta para consultar tu historial y el estado de tus pedidos.</p>
      <button className="store-button store-button-primary justify-self-start" onClick={onSignIn}>Iniciar sesión o crear cuenta</button>
    </>}
    <button className={`${link} justify-self-start`} type="button" onClick={onTrackLegacy}>Rastrear un pedido por número</button>
  </section>;
}

