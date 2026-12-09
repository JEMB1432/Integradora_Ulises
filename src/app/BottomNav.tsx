import { Compass, Grid2X2, Heart, ReceiptText } from 'lucide-react';

export type NavTab = 'descubrir' | 'catalogo' | 'deseos' | 'rastreo' | 'compras' | 'cuenta';

interface NavigationProps {
  activeTab?: NavTab;
  onTabChange: (tab: NavTab) => void;
}

const destinations = [
  { tab: 'descubrir', label: 'Inicio', icon: Compass },
  { tab: 'catalogo', label: 'Catálogo', icon: Grid2X2 },
  { tab: 'deseos', label: 'Favoritos', icon: Heart },
  { tab: 'compras', label: 'Mis compras', icon: ReceiptText },
] as const;

export function NavigationItems({ activeTab, onTabChange }: NavigationProps) {
  return destinations.map(({ tab, label, icon: Icon }) =>
    <button key={tab} type="button" aria-current={tab === activeTab ? 'page' : undefined}
      onClick={() => onTabChange(tab)}>
      <Icon size={21} aria-hidden="true" /><span>{label}</span>
    </button>
  );
}

export function BottomNav(props: NavigationProps) {
  return <nav className="mobile-navigation" aria-label="Navegación principal"><NavigationItems {...props} /></nav>;
}

