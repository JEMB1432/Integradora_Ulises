import React from 'react';
import { SupportedCurrency, DEFAULT_EXCHANGE_RATES } from '../utils/pricing';

interface HeaderProps {
  currentCurrency: SupportedCurrency;
  onCurrencyChange: (currency: SupportedCurrency) => void;
  cartCount: number;
  onCartClick: () => void;
  onSearchClick: () => void;
  onAdminClick: () => void;
  isAdmin: boolean;
  onLogoClick: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentCurrency,
  onCurrencyChange,
  cartCount,
  onCartClick,
  onSearchClick,
  onAdminClick,
  isAdmin,
  onLogoClick,
}) => {
  return (
    <header className="fixed top-0 w-full z-50 pt-safe bg-surface/85 backdrop-blur-xl shadow-[0_1px_8px_rgba(0,0,0,0.04)] border-b border-outline-variant/20">
      {/* Top micro banner */}
      <div className="bg-surface-container-low px-gutter-mobile py-space-xs flex items-center justify-between text-xs">
        <div className="flex items-center gap-1.5">
          <span className="material-symbols-outlined text-[16px] text-primary">local_shipping</span>
          <span className="font-label-sm uppercase tracking-wider text-on-surface-variant font-bold">
            Consulta los costos de envío al cotizar
          </span>
        </div>

        {/* Currency Switcher */}
        <div className="flex items-center gap-1 bg-surface-container-highest px-2 py-0.5 rounded-full border border-outline-variant/30">
          <span className="material-symbols-outlined text-[14px] text-primary">public</span>
          <select
            aria-label="Seleccionar País y Moneda"
            value={currentCurrency}
            onChange={(e) => onCurrencyChange(e.target.value as SupportedCurrency)}
            className="bg-transparent font-label-sm text-on-surface focus:outline-none cursor-pointer pr-1"
          >
            {(Object.keys(DEFAULT_EXCHANGE_RATES) as SupportedCurrency[]).map((cur) => (
              <option key={cur} value={cur} className="bg-surface text-on-surface">
                {DEFAULT_EXCHANGE_RATES[cur].flag} {cur}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Main Brand & Action Bar */}
      <div className="h-16 px-gutter-mobile flex items-center justify-between gap-space-sm max-w-7xl mx-auto">
        {/* Brand Lockup */}
        <button
          onClick={onLogoClick}
          className="flex items-center gap-2 shrink-0 group focus:outline-none"
          aria-label="Ir a Inicio"
        >
          <img
            alt="AURA Latam Logo"
            className="h-8 w-auto object-contain transition-transform group-hover:scale-105"
            src="https://lh3.googleusercontent.com/aida-public/AB6AXuDPcpvLYOBuwXH6AEtWj-wvGKh7IhFMdGBBu2ysDTjl1CdKwdmjWGPAj_txtMN32QlzLdCm9czgj_vQmZ_Ax8Pp0aLiFRwDOm-u4dOzkxVkJeK9VYNu6VSSPIwPx0PoJVG15M30qqRBTj4t3YIcki4pA0u_9e3ywCV9kBJlwm-Oavcv6ntrX5kkkupAsvVid_Q3DPpo0-dXzQYv8josMi7E_rbvPbXbOxdtWzncaA"
          />
          <span className="font-headline-sm text-2xl tracking-tight text-on-surface font-semibold group-hover:text-primary transition-colors">
            AURA
          </span>
        </button>

        {/* Action Controls */}
        <div className="flex items-center gap-2 ml-auto">
          <button
            aria-label="Buscar productos"
            onClick={onSearchClick}
            className="w-10 h-10 rounded-full flex items-center justify-center text-on-surface hover:text-primary hover:bg-surface-container transition-all"
          >
            <span className="material-symbols-outlined text-[22px]">search</span>
          </button>

          <button
            aria-label="Bolsa de compra"
            onClick={onCartClick}
            className="w-10 h-10 relative rounded-full flex items-center justify-center text-on-surface hover:text-primary hover:bg-surface-container transition-all"
          >
            <span className="material-symbols-outlined text-[22px]">shopping_bag</span>
            {cartCount > 0 && (
              <span className="absolute top-1 right-1 min-w-[18px] h-[18px] px-1 bg-primary text-on-primary font-label-sm text-[10px] leading-tight rounded-full flex items-center justify-center shadow-sm">
                {cartCount}
              </span>
            )}
          </button>

          <button
            aria-label="Panel de Administración"
            onClick={onAdminClick}
            title={isAdmin ? "Panel Admin activo" : "Acceder a Panel de Administración"}
            className={`w-8 h-8 rounded-full flex items-center justify-center transition-all ${
              isAdmin
                ? 'bg-secondary text-on-secondary shadow-md ring-2 ring-secondary-fixed'
                : 'bg-primary text-on-primary hover:bg-primary/90'
            }`}
          >
            <span className="material-symbols-outlined text-[18px]">
              {isAdmin ? 'admin_panel_settings' : 'person'}
            </span>
          </button>
        </div>
      </div>
    </header>
  );
};
