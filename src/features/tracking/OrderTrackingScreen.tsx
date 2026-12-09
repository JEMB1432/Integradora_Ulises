import { ArrowLeft, Search } from 'lucide-react';
import React, { useState } from 'react';
import { lookupOrder, TrackingOrder } from '../../data/orderApi';

interface OrderTrackingScreenProps {
  initialOrderNumber?: string;
  initialEmail?: string;
  onBack: () => void;
}

export const OrderTrackingScreen: React.FC<OrderTrackingScreenProps> = ({
  initialOrderNumber = '',
  initialEmail = '',
  onBack,
}) => {
  const [orderQuery, setOrderQuery] = useState(initialOrderNumber);
  const [emailQuery, setEmailQuery] = useState(initialEmail);
  const [selectedOrder, setSelectedOrder] = useState<TrackingOrder | null>(null);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setSelectedOrder(null);
    setMessage('');
    setLoading(true);
    try {
      setSelectedOrder(await lookupOrder(emailQuery.trim(), orderQuery.trim()));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'No se pudo consultar el pedido.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="store-container store-section">
      <button type="button" onClick={onBack} className="store-text-button inline-flex items-center gap-2">
        <ArrowLeft size={18} aria-hidden="true" /> Volver a Inicio
      </button>
      <div className="store-section-heading"><h1>Rastrea tu pedido</h1></div>
      <div className="grid max-w-5xl items-start gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <form onSubmit={handleSearch} className="grid gap-4 rounded-xl bg-surface-container-lowest p-4 sm:p-6" aria-busy={loading}>
          <label className="grid gap-1 text-sm font-semibold">Número de pedido
            <input value={orderQuery} onChange={event => { setOrderQuery(event.target.value); setSelectedOrder(null); setMessage(''); }}
              placeholder="Ej. AURA-2026-88192" className="w-full rounded-lg border border-outline px-3 text-base"
              disabled={loading} required />
          </label>
          <label className="grid gap-1 text-sm font-semibold">Correo electrónico de la compra
            <input type="email" value={emailQuery} onChange={event => { setEmailQuery(event.target.value); setSelectedOrder(null); setMessage(''); }}
              className="w-full rounded-lg border border-outline px-3 text-base" disabled={loading} required />
          </label>
          <button type="submit" disabled={loading} className="store-button store-button-primary justify-self-start">
            <Search size={17} aria-hidden="true" /> {loading ? 'Consultando…' : 'Consultar pedido'}
          </button>
          {message && <p role="alert" className="text-sm text-error">{message}</p>}
        </form>

        {selectedOrder && (
          <section className="min-w-0 rounded-xl bg-surface-container-lowest p-4 sm:p-6" aria-labelledby="tracking-result">
            <h2 id="tracking-result" className="break-words text-2xl font-semibold">Pedido {orderQuery.trim()}</h2>
            <p role="status" className="mt-2 font-semibold">{selectedOrder.status}</p>
            {selectedOrder.cancellationReason === 'FAILED_EXPIRED' && <p className="text-sm">La reserva de inventario venció.</p>}
            {selectedOrder.courier && <p className="mt-2 text-sm">Paquetería: {selectedOrder.courier}</p>}
            {selectedOrder.trackingNumber && <p className="break-words text-sm tabular-nums">Guía: {selectedOrder.trackingNumber}</p>}
            <h3 className="mb-3 mt-6 text-lg font-semibold">Historial del pedido</h3>
            {selectedOrder.timeline.length === 0 ? <p className="text-sm text-on-surface-variant">Aún no hay movimientos registrados.</p> :
              <ol className="grid gap-4 border-l border-outline-variant pl-4">
                {selectedOrder.timeline.map((event, index) => (
                  <li key={index} className="relative grid min-w-0 gap-1 before:absolute before:-left-[21px] before:top-1.5 before:size-2.5 before:rounded-full before:bg-primary">
                    <div className="flex flex-wrap justify-between gap-x-3 gap-y-1">
                      <p className="font-semibold">{event.status}</p>
                      <time dateTime={event.timestamp} className="text-sm text-on-surface-variant">
                        {new Date(event.timestamp).toLocaleString('es-MX')}
                      </time>
                    </div>
                    {event.location && <p className="text-sm">{event.location}</p>}
                    {event.note && <p className="break-words text-sm text-on-surface-variant">{event.note}</p>}
                  </li>
                ))}
              </ol>}
          </section>
        )}
      </div>
    </section>
  );
};
