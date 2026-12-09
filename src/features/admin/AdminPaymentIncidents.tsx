import { useEffect, useState } from 'react';
import { loadPaymentIncidents, updatePaymentIncident, type PaymentIncident } from '../../data/orderApi';

const labels: Record<string, string> = {
  PAYMENT_AFTER_EXPIRATION: 'Pago tras el vencimiento',
  ORDER_NOT_PENDING: 'Pago en un pedido cerrado',
  SECOND_APPROVED_PAYMENT: 'Segundo pago aprobado',
  PAYMENT_REVERSED: 'Reversión total',
  PAYMENT_PARTIALLY_REVERSED: 'Reversión parcial',
};

export function AdminPaymentIncidents() {
  const [entries, setEntries] = useState<PaymentIncident[]>([]);
  const [page, setPage] = useState(0);
  const [revision, setRevision] = useState(0);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    loadPaymentIncidents(page, controller.signal).then(setEntries).catch(error => {
      if (!controller.signal.aborted) setMessage(error.message);
    });
    return () => controller.abort();
  }, [page, revision]);

  async function update(entry: PaymentIncident, resolution?: string, reference?: string) {
    setBusy(true);
    setMessage('');
    try {
      await updatePaymentIncident(entry, resolution, reference);
      setRevision(value => value + 1);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'No se pudo actualizar la incidencia.');
    } finally {
      setBusy(false);
    }
  }

  return <section className="grid gap-3">
    <h3 className="text-sm font-bold">Conciliación de pagos</h3>
    {message && <p role="alert">{message}</p>}
    {!entries.length && <p>Esta página no tiene incidencias.</p>}
    {entries.map(entry => (
      <article className="grid gap-2 rounded-xl border border-outline-variant/30 p-3"
        key={`${entry.gateway}/${entry.paymentId}/${entry.reason}`}>
        <strong>{labels[entry.reason] ?? entry.reason}</strong>
        <p>{entry.orderNumber} · {entry.gateway} · {entry.paymentId} · {entry.amountMxn.toFixed(2)} MXN</p>
        <p>{entry.status === 'OPEN' ? 'Abierta' : 'Resuelta'} · {entry.assignedTo ?? 'Sin responsable'}</p>
        {entry.status === 'OPEN' ? <form className="grid gap-2" onSubmit={event => {
          event.preventDefault();
          const fields = new FormData(event.currentTarget);
          const resolution = String(fields.get('resolution')).trim();
          const reference = String(fields.get('reference')).trim() || undefined;
          if (resolution) void update(entry, resolution, reference);
        }}>
          <button type="button" className="justify-self-start font-semibold text-primary" disabled={busy}
            onClick={() => void update(entry)}>Asignarme la incidencia</button>
          <label>Resolución
            <textarea name="resolution" className="block w-full rounded-lg bg-surface-container p-2"
              maxLength={500} required />
          </label>
          <label>Referencia de devolución, si corresponde
            <input name="reference" className="block w-full rounded-lg bg-surface-container p-2"
              pattern="[A-Za-z0-9_\-]{1,191}" maxLength={191} />
          </label>
          <button className="justify-self-start font-semibold text-primary" disabled={busy}>Registrar resolución</button>
        </form> : <p>{entry.resolution} {entry.refundReference && `· Devolución ${entry.refundReference}`}</p>}
      </article>
    ))}
    <div className="flex gap-4">
      <button type="button" disabled={page === 0} onClick={() => setPage(value => value - 1)}>Anterior</button>
      <button type="button" disabled={entries.length < 50} onClick={() => setPage(value => value + 1)}>Siguiente</button>
    </div>
  </section>;
}
