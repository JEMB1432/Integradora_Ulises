import React, { useState } from 'react';
import { lookupOrder, TrackingOrder } from '../data/orderApi';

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

  const steps = ['Pagado', 'En preparación', 'Enviado', 'Entregado'];
  const stepIndex = selectedOrder ? steps.indexOf(selectedOrder.status) : -1;
  return (
    <div className="flex flex-col relative w-full pt-20 px-gutter-mobile min-h-screen pb-28 max-w-xl mx-auto">
      {/* Header */}
      <div className="flex items-center gap-3 mb-4">
        <button
          onClick={onBack}
          className="w-10 h-10 rounded-full flex items-center justify-center text-on-surface hover:text-primary transition-colors cursor-pointer"
        >
          <span className="material-symbols-outlined text-[20px]">arrow_back</span>
        </button>
        <div>
          <h1 className="font-headline-sm text-xl text-on-surface font-bold">Rastreo Satelital</h1>
          <p className="font-body-sm text-xs text-on-surface-variant">Consulta el estado de tu guía y envío</p>
        </div>
      </div>

      {/* Lookup Form */}
      <div className="p-4 rounded-xl bg-surface-container-lowest/90 backdrop-blur-xl shadow-sm border border-white/80 mb-5">
        <form onSubmit={handleSearch} className="flex flex-col gap-3">
          <div>
            <label className="font-label-sm text-[11px] text-on-surface-variant block mb-1">
              Número de Pedido
            </label>
            <input
              value={orderQuery}
              onChange={(e) => { setOrderQuery(e.target.value); setSelectedOrder(null); setMessage(''); }}
              placeholder="Ej. AURA-2026-88192"
              className="w-full px-3.5 py-2.5 rounded-full bg-surface-container-low text-xs border border-outline-variant/30 focus:outline-none font-mono"
              disabled={loading} required
            />
          </div>

          <div>
            <label className="font-label-sm text-[11px] text-on-surface-variant block mb-1">
              Correo Electrónico
            </label>
            <input
              value={emailQuery}
              onChange={(e) => { setEmailQuery(e.target.value); setSelectedOrder(null); setMessage(''); }}
              placeholder="correo@ejemplo.com"
              type="email"
              className="w-full px-3.5 py-2.5 rounded-full bg-surface-container-low text-xs border border-outline-variant/30 focus:outline-none"
              disabled={loading} required
            />
          </div>

          <button
            type="submit" disabled={loading}
            className="w-full py-2.5 rounded-full bg-primary text-on-primary font-label-md text-xs font-semibold shadow-sm hover:bg-primary/95 transition-all cursor-pointer flex items-center justify-center gap-1.5"
          >
            <span className="material-symbols-outlined text-[16px]">search</span>
            <span>{loading ? 'Consultando…' : 'Consultar pedido'}</span>
          </button>
        </form>

      </div>

      {message && (
        <p role="alert" className="p-6 rounded-xl bg-surface-container-low text-center border border-outline-variant/30">
          {message}
        </p>
      )}
      {selectedOrder && (
        <div className="flex flex-col gap-4">
          {/* Stepper Card */}
          <div className="p-5 rounded-xl bg-surface-container-lowest/90 backdrop-blur-2xl shadow-sm border border-white/80 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-[10px] text-on-surface-variant uppercase tracking-wider block">
                  Estado Actual
                </span>
                <span className="font-headline-sm text-lg font-bold text-primary">
                  {selectedOrder.status}
                </span>
              </div>
              <div className="text-right">
                <span className="text-[10px] text-on-surface-variant block">Guía Satelital</span>
                <span className="font-mono text-xs font-bold text-on-surface">
                  {selectedOrder.trackingNumber || 'En asignación'}
                </span>
              </div>
            </div>

            {/* Stepper progress */}
            <div className="relative flex items-center justify-between py-2">
              <div className="absolute left-2 right-2 top-1/2 -translate-y-1/2 h-1 bg-surface-container-high -z-0">
                <div
                  className="h-full bg-primary transition-all duration-500"
                  style={{
                    width: `${(Math.max(0, stepIndex) / (steps.length - 1)) * 100}%`,
                  }}
                />
              </div>

              {steps.map((st, idx) => {

                const isPassed = idx <= stepIndex;
                return (
                  <div key={st} className="flex flex-col items-center gap-1 z-10">
                    <div
                      className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold transition-all ${
                        isPassed
                          ? 'bg-primary text-on-primary ring-4 ring-primary-fixed/40'
                          : 'bg-surface-container text-on-surface-variant'
                      }`}
                    >
                      {isPassed ? (
                        <span className="material-symbols-outlined text-[14px]">check</span>
                      ) : (
                        idx + 1
                      )}
                    </div>
                    <span className="text-[9px] font-medium text-on-surface text-center max-w-[60px]">
                      {st}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Timeline Events */}
          <div className="p-5 rounded-xl bg-surface-container-lowest/90 backdrop-blur-2xl shadow-sm border border-white/80 flex flex-col gap-3">
            <h3 className="font-headline-sm text-sm font-semibold text-on-surface">
              Bitácora de Despacho
            </h3>

            <div className="flex flex-col gap-3 relative before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-outline-variant/30">
              {selectedOrder.timeline.map((event, idx) => (
                <div key={idx} className="flex items-start gap-3 pl-6 relative">
                  <div className="absolute left-1 top-1.5 w-2.5 h-2.5 rounded-full bg-primary ring-2 ring-primary-fixed" />
                  <div className="flex flex-col flex-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-on-surface">{event.status}</span>
                      <span className="text-[10px] text-on-surface-variant">{new Date(event.timestamp).toLocaleString('es-MX')}</span>
                    </div>
                    {event.location && (
                      <span className="text-[11px] text-primary font-medium">{event.location}</span>
                    )}
                    <p className="text-[11px] text-on-surface-variant mt-0.5 leading-snug">
                      {event.note}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {selectedOrder.courier && (
            <p className="text-xs text-on-surface-variant">Paquetería: {selectedOrder.courier}</p>
          )}
          {selectedOrder.cancellationReason === 'FAILED_EXPIRED' && (
            <p className="text-xs text-on-surface-variant">La reserva de inventario venció.</p>
          )}
        </div>
      )}
    </div>
  );
};
