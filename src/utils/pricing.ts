/**
 * Pricing, Currency Conversion, Shipping & DAP Customs Calculations
 * Core business logic strictly decoupled from UI components.
 */

export type SupportedCurrency = 'MXN' | 'COP' | 'CLP' | 'PEN' | 'ARS';

export interface ExchangeRateConfig {
  rate: number; // e.g. 1 MXN = 208.5 COP
  marginPercent: number; // e.g. 3.5% buffer for fx fees
  symbol: string;
  flag: string;
  countryName: string;
  defaultShippingMxn: number;
  dapEstimatedRate: number; // estimated tariff + vat factor e.g. 0.15
}

export const DEFAULT_EXCHANGE_RATES: Record<SupportedCurrency, ExchangeRateConfig> = {
  MXN: {
    rate: 1.0,
    marginPercent: 0,
    symbol: '$',
    flag: '🇲🇽',
    countryName: 'México',
    defaultShippingMxn: 150,
    dapEstimatedRate: 0.0, // National delivery - no customs
  },
  COP: {
    rate: 208.5,
    marginPercent: 3.5,
    symbol: '$',
    flag: '🇨🇴',
    countryName: 'Colombia',
    defaultShippingMxn: 280,
    dapEstimatedRate: 0.19, // ~19% IVA
  },
  CLP: {
    rate: 45.6,
    marginPercent: 3.5,
    symbol: '$',
    flag: '🇨🇱',
    countryName: 'Chile',
    defaultShippingMxn: 310,
    dapEstimatedRate: 0.15,
  },
  PEN: {
    rate: 0.195,
    marginPercent: 3.5,
    symbol: 'S/',
    flag: '🇵🇪',
    countryName: 'Perú',
    defaultShippingMxn: 290,
    dapEstimatedRate: 0.18,
  },
  ARS: {
    rate: 54.0,
    marginPercent: 4.0,
    symbol: '$',
    flag: '🇦🇷',
    countryName: 'Argentina',
    defaultShippingMxn: 340,
    dapEstimatedRate: 0.21,
  },
};

export const FREE_SHIPPING_THRESHOLD_MXN = 1000;

/**
 * Checks whether the cart subtotal qualifies for free international shipping.
 * CA-14: Exactly >= 1000 MXN is free, 999.99 pays shipping.
 */
export function calculateShippingFee(subtotalMxn: number, currency: SupportedCurrency = 'MXN'): number {
  if (subtotalMxn >= FREE_SHIPPING_THRESHOLD_MXN) {
    return 0;
  }
  const config = DEFAULT_EXCHANGE_RATES[currency] || DEFAULT_EXCHANGE_RATES.MXN;
  return config.defaultShippingMxn;
}

/**
 * Converts MXN amount to target currency factoring in the buffer margin.
 */
export function convertMxnToLocal(
  amountMxn: number,
  currency: SupportedCurrency,
  rates: Record<SupportedCurrency, ExchangeRateConfig> = DEFAULT_EXCHANGE_RATES
): number {
  if (currency === 'MXN') return amountMxn;
  const config = rates[currency];
  if (!config) return amountMxn;

  // Factor in the margin: e.g. baseRate * (1 + margin/100)
  const adjustedRate = config.rate * (1 + (config.marginPercent || 0) / 100);
  const converted = amountMxn * adjustedRate;

  // For high-denomination currencies like COP and CLP, round to hundreds or thousands
  if (currency === 'COP') return Math.round(converted / 100) * 100;
  if (currency === 'CLP') return Math.round(converted / 50) * 50;
  if (currency === 'ARS') return Math.round(converted);
  return Math.round(converted * 10) / 10;
}

/**
 * Formats an amount into localized currency display string.
 */
export function formatCurrencyDisplay(
  amountMxn: number,
  currency: SupportedCurrency,
  rates: Record<SupportedCurrency, ExchangeRateConfig> = DEFAULT_EXCHANGE_RATES
): string {
  const config = rates[currency] || DEFAULT_EXCHANGE_RATES.MXN;
  const localVal = convertMxnToLocal(amountMxn, currency, rates);

  if (currency === 'MXN') {
    return `$${amountMxn.toLocaleString('es-MX')} MXN`;
  }
  return `${config.symbol}${localVal.toLocaleString('es-LA')} ${currency}`;
}

/**
 * Calculates estimated customs / arancel under DAP model.
 */
export function calculateDapEstimate(
  subtotalMxn: number,
  currency: SupportedCurrency,
  rates: Record<SupportedCurrency, ExchangeRateConfig> = DEFAULT_EXCHANGE_RATES
): { dapMxn: number; localFormatted: string } {
  const config = rates[currency] || DEFAULT_EXCHANGE_RATES.MXN;
  const dapMxn = Math.round(subtotalMxn * config.dapEstimatedRate);
  const localFormatted = formatCurrencyDisplay(dapMxn, currency, rates);
  return { dapMxn, localFormatted };
}

/**
 * Generates an idempotency key for checkout transactions.
 * CA-05: Single order execution guarantee.
 */
export function generateIdempotencyKey(): string {
  return 'idemp_' + Math.random().toString(36).substring(2, 11) + '_' + Date.now();
}
