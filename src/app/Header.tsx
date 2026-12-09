import { Globe, Moon, Search, ShoppingBag, Sun, UserRound } from 'lucide-react';
import { DEFAULT_EXCHANGE_RATES, type SupportedCurrency } from '../utils/pricing';
import { NavigationItems, type NavTab } from './BottomNav';

interface HeaderProps {
  currentCurrency: SupportedCurrency;
  onCurrencyChange: (currency: SupportedCurrency) => void;
  cartCount: number;
  onCartClick: () => void;
  onSearchClick: () => void;
  onAccountClick: () => void;
  accountSignedIn: boolean;
  accountLoading: boolean;
  activeTab?: NavTab;
  onTabChange: (tab: NavTab) => void;
  editorial?: boolean;
  darkMode: boolean;
  onToggleTheme: () => void;
}

export function Header({ currentCurrency, onCurrencyChange, cartCount, onCartClick, onSearchClick,
  onAccountClick, accountSignedIn, accountLoading, activeTab, onTabChange, editorial, darkMode, onToggleTheme }: HeaderProps) {
  const ThemeIcon = darkMode ? Sun : Moon;
  return <header className={`store-header ${editorial ? 'dark-surface' : ''}`}>
    <div className="store-container store-header-layout">
      <button onClick={() => onTabChange('descubrir')} type="button" className="store-wordmark" aria-label="AURA LATAM, inicio">
        AURA<span> LATAM</span>
      </button>
      <nav className="desktop-navigation" aria-label="Navegación principal">
        <NavigationItems activeTab={activeTab} onTabChange={onTabChange} />
      </nav>
      <div className="store-tools">
        <button className="icon-button" aria-label="Buscar productos" type="button" onClick={onSearchClick}>
          <Search size={21} aria-hidden="true" />
        </button>
        <div className="store-currency">
          <Globe size={16} aria-hidden="true" />
          <select className="store-select" aria-label="Moneda de visualización" value={currentCurrency}
            onChange={event => onCurrencyChange(event.target.value as SupportedCurrency)}>
            {(Object.keys(DEFAULT_EXCHANGE_RATES) as SupportedCurrency[]).map(currency =>
              <option key={currency} value={currency}>{currency}</option>)}
          </select>
        </div>
        <button className="icon-button" type="button" aria-label="Modo oscuro" aria-pressed={darkMode}
          title={darkMode ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'} onClick={onToggleTheme}>
          <ThemeIcon size={21} aria-hidden="true" />
        </button>
        <button type="button" className="icon-button store-account" onClick={onAccountClick} disabled={accountLoading}
          aria-label={accountSignedIn ? 'Mi cuenta' : 'Iniciar sesión'}
          aria-haspopup={accountSignedIn ? undefined : 'dialog'} aria-current={activeTab === 'cuenta' ? 'page' : undefined}>
          <UserRound size={21} aria-hidden="true" />
        </button>
        <button type="button" className="icon-button store-bag" onClick={onCartClick}
          aria-label={cartCount ? `Bolsa de compra, ${cartCount} ${cartCount === 1 ? 'prenda' : 'prendas'}` : 'Bolsa de compra'}>
          <ShoppingBag size={21} aria-hidden="true" />
          {cartCount > 0 && <span key={cartCount} aria-hidden="true">{cartCount}</span>}
        </button>
      </div>
    </div>
  </header>;
}


