import React, { useState } from 'react';
import { AdminCountry, saveAdminCountry } from '../../data/orderApi';

const FIELDS = [
  ['shippingMxn', 'Costo de envío (MXN)', '0.01'],
  ['indirectTaxPercent', 'Impuesto indirecto (%)', '0.0001'],
  ['tariffPercent', 'Arancel (%)', '0.0001'],
  ['franchiseUsd', 'Franquicia (USD)', '0.01'],
  ['exchangeRate', 'Tipo de cambio por MXN', '0.00000001'],
  ['exchangeRateMargin', 'Margen de cambio (0.02 = 2 %)', '0.00000001'],
] as const;

export function AdminRates({ countries, onSaved, onError }: {
  countries: AdminCountry[];
  onSaved: (country: AdminCountry) => void;
  onError: (error: unknown) => void;
}) {
  const [saving, setSaving] = useState<string | null>(null);
  const fieldClass = 'w-full rounded-lg border border-outline-variant/40 bg-surface-container-lowest p-2';
  return <div className="grid gap-3">
    <h3 className="text-sm font-semibold">Tarifas de envío, aduana y cambio</h3>
    {countries.map(country => <form key={country.code} className="grid gap-3 rounded-xl border border-outline-variant/30 bg-surface-container-low p-3"
      onSubmit={async event => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const values = Object.fromEntries(FIELDS.map(([key]) => [key, Number(data.get(key))]));
        setSaving(country.code);
        try {
          onSaved(await saveAdminCountry({ ...country, ...values,
            active: data.has('active'), lastVerifiedDate: String(data.get('lastVerifiedDate')) || null,
            verificationSource: String(data.get('verificationSource')).trim() || null,
            requireRegion: data.has('requireRegion'), requirePhone: data.has('requirePhone') }));
        } catch (error) {
          onError(error);
        } finally {
          setSaving(null);
        }
      }}>
      <div className="flex justify-between gap-2">
        <strong>{country.name} · {country.currency}</strong>
        <label className="flex items-center gap-2"><input name="active" type="checkbox" defaultChecked={country.active} /> Habilitar compras</label>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {FIELDS.map(([key, label, step]) => {
          const base = country.currency === 'MXN' && (key === 'exchangeRate' || key === 'exchangeRateMargin');
          return <label key={key}>{label}<input name={key} type="number" step={step}
            min={key === 'exchangeRate' ? step : '0'}
            max={key === 'exchangeRateMargin' ? 1 : key.endsWith('Percent') ? 100 : undefined}
            required readOnly={base} defaultValue={base ? (key === 'exchangeRate' ? 1 : 0) : country[key] ?? ''}
            className={fieldClass} /></label>;
        })}
        <label>Fecha de verificación<input name="lastVerifiedDate" type="date"
          defaultValue={country.lastVerifiedDate ?? ''} className={fieldClass} /></label>
        <label>Fuente de verificación<input name="verificationSource" type="url" maxLength={500}
          defaultValue={country.verificationSource ?? ''} className={fieldClass} /></label>
        <label className="flex items-center gap-2"><input name="requireRegion" type="checkbox"
          defaultChecked={country.requireRegion} /> Solicitar estado o región</label>
        <label className="flex items-center gap-2"><input name="requirePhone" type="checkbox"
          defaultChecked={country.requirePhone} /> Solicitar teléfono</label>
      </div>
      <button disabled={!!saving} className="justify-self-start rounded-full bg-primary px-3 py-2 font-semibold text-on-primary disabled:opacity-50">
        {saving === country.code ? 'Guardando…' : 'Guardar tarifas'}
      </button>
    </form>)}
  </div>;
}
