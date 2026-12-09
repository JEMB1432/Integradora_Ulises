import type { ReactNode } from 'react';
import { Mail } from 'lucide-react';
import type { CheckoutConfig, CheckoutCountry } from '../../data/checkoutApi';
import type { SupportedCurrency } from '../../utils/pricing';
import type { CheckoutField, CheckoutDraft } from './CheckoutScreen';

interface CheckoutDeliveryProps {
  email: string;
  fields: Required<Omit<CheckoutDraft, 'quoted'>>;
  config: CheckoutConfig | null;
  country?: CheckoutCountry;
  countryCode: SupportedCurrency;
  disabled: boolean;
  inputAttrs: (field: CheckoutField) => { id: string; 'aria-invalid'?: boolean; 'aria-describedby'?: string };
  fieldError: (field: CheckoutField) => ReactNode;
  onCountryChange: (country: SupportedCurrency) => void;
  onFieldChange: (field: Exclude<CheckoutField, 'country'>, value: string) => void;
}

export function CheckoutDelivery({ email, fields: { name, street, city, postalCode, region, phone }, config, country, countryCode,
  disabled, inputAttrs, fieldError, onCountryChange, onFieldChange }: CheckoutDeliveryProps) {
  return (
    <section aria-labelledby="checkout-delivery-title"
      className="flex flex-col gap-4 rounded-xl border border-outline-variant bg-surface-container-lowest p-4 sm:p-5">
      <h2 id="checkout-delivery-title" className="font-semibold text-on-surface">Datos de entrega</h2>
      <div className="flex flex-col gap-space-xs">
        <label className="text-sm font-semibold text-on-surface-variant" htmlFor="guest-email">
          Correo electrónico para guía y confirmación
        </label>
        <div className="relative flex items-center">
          <Mail aria-hidden="true" className="pointer-events-none absolute left-4 size-5 text-on-surface-variant" />
          <input
            className="w-full pl-11 pr-4 py-3 rounded-lg bg-surface-container-lowest text-on-surface placeholder:text-on-surface-variant font-body-md text-base focus:bg-surface-container-lowest transition-all border border-outline"
            id="guest-email"
            type="email"
            value={email}
            readOnly
          />
        </div>
        <p className="text-sm font-medium text-on-surface-variant px-2">
          Usaremos este correo para enviarte la confirmación y el número de seguimiento.
        </p>
      </div>
      <fieldset disabled={disabled} className="flex min-w-0 flex-col gap-space-sm pt-2">
        <legend className="text-sm text-on-surface font-semibold">Dirección de entrega</legend>
        <div className="flex flex-col gap-space-xs">
          <label className="text-sm font-medium text-on-surface-variant" htmlFor="country-selector">
            País de entrega
          </label>
            <select
              {...inputAttrs('country')}
              value={country ? countryCode : ''}
              onChange={(e) => onCountryChange(e.target.value as SupportedCurrency)}
              className="store-select w-full px-4 py-3 rounded-lg bg-surface-container-lowest text-on-surface font-body-md text-base focus-visible:outline-2 focus-visible:outline-[var(--color-primary)] cursor-pointer font-medium border border-outline aria-invalid:border-[var(--color-error)]"
            >
              {!country && <option value="">Sin países disponibles</option>}
              {config?.countries.map((option) => (
                <option key={option.code} value={option.currency}>
                  {option.name}
                </option>
              ))}
            </select>
          {fieldError('country')}
        </div>
        <div className="flex flex-col gap-space-xs">
          <label className="text-sm font-medium text-on-surface-variant" htmlFor="guest-name">
            Nombre del destinatario
          </label>
          <input
            className="w-full px-4 py-3 rounded-lg bg-surface-container-lowest text-on-surface placeholder:text-on-surface-variant font-body-md text-base focus-visible:outline-2 focus-visible:outline-[var(--color-primary)] border border-outline aria-invalid:border-[var(--color-error)]"
            {...inputAttrs('name')}
            type="text"
            autoComplete="shipping name"
            maxLength={120}
            value={name}
            onChange={(e) => onFieldChange('name', e.target.value)}
            placeholder="Nombre y Apellidos"
            required
          />
          {fieldError('name')}
        </div>
        <div className="flex flex-col gap-space-xs">
          <label className="text-sm font-medium text-on-surface-variant" htmlFor="guest-street">
            Calle, número exterior e interior
          </label>
          <input
            className="w-full px-4 py-3 rounded-lg bg-surface-container-lowest text-on-surface placeholder:text-on-surface-variant font-body-md text-base focus-visible:outline-2 focus-visible:outline-[var(--color-primary)] border border-outline aria-invalid:border-[var(--color-error)]"
            {...inputAttrs('street')}
            type="text"
            autoComplete="shipping street-address"
            maxLength={255}
            value={street}
            onChange={(e) => onFieldChange('street', e.target.value)}
            placeholder="Ej. Álvaro Obregón 154, Int 3B"
            required
          />
          {fieldError('street')}
        </div>
        <div className="grid grid-cols-2 gap-space-xs">
          <div className="flex flex-col gap-space-xs">
            <label className="text-sm font-medium text-on-surface-variant" htmlFor="guest-city">
              Ciudad
            </label>
            <input
              className="w-full px-4 py-3 rounded-lg bg-surface-container-lowest text-on-surface placeholder:text-on-surface-variant font-body-md text-base focus-visible:outline-2 focus-visible:outline-[var(--color-primary)] border border-outline aria-invalid:border-[var(--color-error)]"
              {...inputAttrs('city')}
              type="text"
              autoComplete="shipping address-level2"
              maxLength={120}
              value={city}
              onChange={(e) => onFieldChange('city', e.target.value)}
              placeholder="CDMX"
              required
            />
            {fieldError('city')}
          </div>
          <div className="flex flex-col gap-space-xs">
            <label className="text-sm font-medium text-on-surface-variant" htmlFor="guest-zip">
              Código Postal
            </label>
            <input
              className="w-full px-4 py-3 rounded-lg bg-surface-container-lowest text-on-surface placeholder:text-on-surface-variant font-body-md text-base focus-visible:outline-2 focus-visible:outline-[var(--color-primary)] border border-outline aria-invalid:border-[var(--color-error)]"
              {...inputAttrs('postalCode')}
              type="text"
              autoComplete="shipping postal-code"
              maxLength={20}
              value={postalCode}
              onChange={(e) => onFieldChange('postalCode', e.target.value)}
              placeholder="06700"
              required
            />
            {fieldError('postalCode')}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-space-xs">
          <div className="flex min-w-0 flex-col gap-1">
            <label htmlFor="guest-region" className="text-sm">Estado, región o provincia</label>
            <input {...inputAttrs('region')} className="w-full rounded-lg border border-outline bg-surface-container-lowest px-4 py-3 text-base focus-visible:outline-2 focus-visible:outline-[var(--color-primary)] aria-invalid:border-[var(--color-error)]"
              autoComplete="shipping address-level1" value={region} onChange={event => onFieldChange('region', event.target.value)}
              maxLength={120} required={country?.requireRegion} />
            {fieldError('region')}
          </div>
          <div className="flex min-w-0 flex-col gap-1">
            <label htmlFor="guest-phone" className="text-sm">Teléfono para la entrega</label>
            <input {...inputAttrs('phone')} className="w-full rounded-lg border border-outline bg-surface-container-lowest px-4 py-3 text-base focus-visible:outline-2 focus-visible:outline-[var(--color-primary)] aria-invalid:border-[var(--color-error)]"
              type="tel" autoComplete="shipping tel" value={phone} onChange={event => onFieldChange('phone', event.target.value)}
              maxLength={24} required={country?.requirePhone} />
            {fieldError('phone')}
          </div>
        </div>
      </fieldset>
    </section>
  );
}

