import React from 'react';

export type NavTab = 'descubrir' | 'catalogo' | 'deseos' | 'rastreo';

interface BottomNavProps {
  activeTab: NavTab;
  onTabChange: (tab: NavTab) => void;
  wishlistCount: number;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  activeTab,
  onTabChange,
  wishlistCount,
}) => {
  return (
    <nav className="fixed bottom-0 w-full z-40 pb-safe bg-surface/85 backdrop-blur-2xl shadow-[0_-2px_12px_rgba(0,0,0,0.06)] border-t border-outline-variant/30">
      <div className="flex justify-around items-center h-16 max-w-md mx-auto px-gutter-mobile">
        <button
          onClick={() => onTabChange('descubrir')}
          className={`flex flex-col items-center justify-center gap-0.5 min-w-[52px] min-h-[44px] transition-all ${
            activeTab === 'descubrir' ? 'text-primary font-bold scale-105' : 'text-on-surface-variant hover:text-on-surface'
          }`}
          aria-label="Descubrir"
        >
          <span
            className="material-symbols-outlined text-[24px]"
            style={{ fontVariationSettings: activeTab === 'descubrir' ? "'FILL' 1" : "'FILL' 0" }}
          >
            local_fire_department
          </span>
          <span className="font-label-sm text-[11px]">Descubrir</span>
        </button>

        <button
          onClick={() => onTabChange('catalogo')}
          className={`flex flex-col items-center justify-center gap-0.5 min-w-[52px] min-h-[44px] transition-all ${
            activeTab === 'catalogo' ? 'text-primary font-bold scale-105' : 'text-on-surface-variant hover:text-on-surface'
          }`}
          aria-label="Catálogo"
        >
          <span
            className="material-symbols-outlined text-[24px]"
            style={{ fontVariationSettings: activeTab === 'catalogo' ? "'FILL' 1" : "'FILL' 0" }}
          >
            grid_view
          </span>
          <span className="font-label-sm text-[11px]">Catálogo</span>
        </button>

        <button
          onClick={() => onTabChange('deseos')}
          className={`flex flex-col items-center justify-center gap-0.5 min-w-[52px] min-h-[44px] relative transition-all ${
            activeTab === 'deseos' ? 'text-primary font-bold scale-105' : 'text-on-surface-variant hover:text-on-surface'
          }`}
          aria-label="Deseos"
        >
          <span
            className="material-symbols-outlined text-[24px]"
            style={{ fontVariationSettings: activeTab === 'deseos' ? "'FILL' 1" : "'FILL' 0" }}
          >
            favorite
          </span>
          <span className="font-label-sm text-[11px]">Deseos</span>
          {wishlistCount > 0 && (
            <span className="absolute top-1 right-2 w-3.5 h-3.5 bg-secondary text-on-secondary rounded-full text-[9px] flex items-center justify-center font-bold">
              {wishlistCount}
            </span>
          )}
        </button>

        <button
          onClick={() => onTabChange('rastreo')}
          className={`flex flex-col items-center justify-center gap-0.5 min-w-[52px] min-h-[44px] transition-all ${
            activeTab === 'rastreo' ? 'text-primary font-bold scale-105' : 'text-on-surface-variant hover:text-on-surface'
          }`}
          aria-label="Rastreo y Cuenta"
        >
          <span
            className="material-symbols-outlined text-[24px]"
            style={{ fontVariationSettings: activeTab === 'rastreo' ? "'FILL' 1" : "'FILL' 0" }}
          >
            local_shipping
          </span>
          <span className="font-label-sm text-[11px]">Rastreo</span>
        </button>
      </div>
    </nav>
  );
};
