import { useEffect, useRef, useState } from 'react';
import { loadCheckoutConfig, type CheckoutConfig } from '../data/checkoutApi';
import { formatCurrencyDisplay } from '../utils/pricing';

export function DapModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [config, setConfig] = useState<CheckoutConfig | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const element = dialog.current;
    if (!isOpen || !element) return;
    element.showModal();
    const controller = new AbortController();
    setFailed(false);
    loadCheckoutConfig(controller.signal).then(setConfig).catch(() => {
      if (!controller.signal.aborted) setFailed(true);
    });
    return () => {
      controller.abort();
      element.close();
    };
  }, [isOpen]);

  const currency = (amount: number) => formatCurrencyDisplay(amount, 'MXN');
  const percent = new Intl.NumberFormat('es-MX', { style: 'percent', maximumFractionDigits: 2 });
  const contact = config?.supportEmail;

  return <dialog ref={dialog} aria-labelledby="store-help-title"
    onCancel={event => { event.preventDefault(); onClose(); }}
    className="m-auto max-h-[90vh] w-[calc(100%-2rem)] max-w-lg rounded-xl bg-surface-container-lowest
      p-5 text-on-surface shadow-xl backdrop:bg-inverse-surface/50">
    <header className="mb-4 flex items-center justify-between gap-3">
      <h2 id="store-help-title" className="text-lg font-bold">Ayuda para tu compra</h2>
      <button type="button" onClick={onClose} className="rounded-full bg-surface-container px-3 py-2 text-sm">
        Cerrar
      </button>
    </header>
    <div className="grid gap-4 text-sm">
      <section className="grid gap-2">
        <h3 className="font-bold">Envíos e impuestos</h3>
        <p>La cotización indica el importe del envío y el total que se cobra en MXN. En los envíos internacionales
          bajo DAP, la paquetería puede cobrar impuestos y aranceles de importación al entregar el pedido.
          La estimación de aduana se muestra por separado en el checkout.</p>
        {failed && <p role="status">No pudimos consultar las tarifas vigentes. Puedes volver a abrir esta sección.</p>}
        {config && config.countries.length === 0 && <p>Por el momento no hay destinos habilitados.</p>}
        {!!config?.countries.length && <ul className="grid gap-2">
          {config.countries.map(country => <li key={country.code} className="rounded-lg bg-surface-container-low p-3">
            <strong>{country.name}</strong>
            <p>Envío base {currency(country.shippingMxn)} · Tasa DAP estimada {percent.format(country.dapRate)}</p>
            {country.lastVerifiedDate && <p>Verificada el {country.lastVerifiedDate}</p>}
            {country.verificationSource && <a href={country.verificationSource} target="_blank"
              rel="noreferrer" className="font-semibold text-primary">Consultar fuente</a>}
          </li>)}
        </ul>}
        {!!config?.countries.length && <p>El envío es gratis desde {currency(config.freeShippingThresholdMxn)} de subtotal.</p>}
      </section>
      <section>
        <h3 className="font-bold">Rastreo y devoluciones</h3>
        <p>Consulta el estado y la guía en Rastreo con el número de pedido y el correo de compra.
          Para solicitar una devolución, indica el número de pedido y el motivo. Espera las instrucciones antes de enviar la prenda.</p>
      </section>
      <section>
        <h3 className="font-bold">Datos de tu pedido</h3>
        <p>Usamos el correo para avisos y rastreo, y la dirección y el teléfono para coordinar la entrega.
          Introduce los datos de pago directamente en la pasarela. Para consultas sobre tus datos, contacta con atención al cliente.</p>
      </section>
      {contact && <section>
        <h3 className="font-bold">Contacto</h3>
        <a href={`mailto:${contact}`} className="font-semibold text-primary">{contact}</a>
      </section>}
    </div>
  </dialog>;
}
