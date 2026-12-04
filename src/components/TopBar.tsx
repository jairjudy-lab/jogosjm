import React, { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { AppView, StoreConfig } from '../types/game';
import { BrandLogo } from './BrandLogo';

interface TopBarProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  config: StoreConfig;
}

const NAV_ITEMS: { id: AppView; label: string }[] = [
  { id: 'home', label: 'Início' },
  { id: 'free-drums', label: 'Bateria Livre' },
  { id: 'rhythm', label: 'Desafio' },
  { id: 'collection', label: 'Coleção' },
  { id: 'catalog', label: 'Catálogo' },
];

export const TopBar: React.FC<TopBarProps> = ({ activeView, onNavigate, config }) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleSelect = (view: AppView) => {
    onNavigate(view);
    setMobileOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#08080A]/92 backdrop-blur-md border-b border-white/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Brand mark */}
        <button
          type="button"
          onClick={() => handleSelect('home')}
          className="text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] rounded-md shrink-0 cursor-pointer"
        >
          <BrandLogo logoUrl={config.logoUrl} storeName={config.storeName} size="sm" />
        </button>

        {/* Zone 2: 5 concise single-line nav links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-zinc-300" aria-label="Navegação principal">
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                  isActive
                    ? 'text-[#FDE68A] border-[#D4AF37]'
                    : 'border-transparent text-zinc-300 hover:text-white hover:border-white/30'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action + mobile menu toggle */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => handleSelect('rhythm')}
            className="px-4 py-2 text-xs sm:text-sm font-semibold text-[#08080A] bg-[#D4AF37] hover:bg-[#E5C158] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Jogar Agora
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden p-2 text-zinc-300 hover:text-white rounded-lg border border-white/10 cursor-pointer"
            aria-label={mobileOpen ? 'Fechar menu' : 'Abrir menu'}
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile navigation sheet */}
      {mobileOpen && (
        <div className="md:hidden border-t border-white/10 bg-[#0D0E12] px-4 py-3 grid grid-cols-2 gap-2">
          {[
            ...NAV_ITEMS,
            { id: 'legend' as AppView, label: 'Modo Lenda & Palcos' },
            { id: 'championship' as AppView, label: 'Campeonato' },
            { id: 'guess' as AppView, label: 'Adivinhe a Bateria' },
            { id: 'quiz' as AppView, label: 'Quiz do Baterista' },
            { id: 'ranking' as AppView, label: 'Ranking' },
            { id: 'showroom' as AppView, label: 'Showroom' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              className={`px-3 py-2.5 text-left text-sm font-medium rounded-lg transition-colors cursor-pointer ${
                activeView === item.id
                  ? 'bg-[#D4AF37]/15 text-[#FDE68A] border border-[#D4AF37]/40'
                  : 'text-zinc-300 hover:bg-white/5 border border-white/5'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}
    </header>
  );
};
