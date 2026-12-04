import React, { useMemo, useState } from 'react';
import {
  Clock,
  Compass,
  ExternalLink,
  Instagram,
  MapPin,
  MessageCircle,
  Search,
  Eye,
} from 'lucide-react';
import { CatalogCategory, StoreConfig, StoreProduct } from '../types/game';
import { buildWhatsappUrl, sanitizeImageOrLinkUrl } from '../utils/securityAndStorage';
import { DrumVisualCard } from './BrandLogo';

const CATALOG_CATEGORIES: Array<'Todos' | CatalogCategory> = [
  'Todos',
  'Baterias Acústicas',
  'Baterias Eletrônicas',
  'Caixas',
  'Pratos',
  'Ferragens',
  'Peles',
  'Acessórios',
  'Baterias Vintage e Raridades',
];

interface CatalogViewProps {
  products: StoreProduct[];
  config: StoreConfig;
  onNavigateShowroom: () => void;
}

export const CatalogView: React.FC<CatalogViewProps> = ({
  products,
  config,
  onNavigateShowroom,
}) => {
  const [catFilter, setCatFilter] = useState<'Todos' | CatalogCategory>('Todos');
  const [search, setSearch] = useState('');
  const [contactHint, setContactHint] = useState<string | null>(null);
  const [inspectProduct, setInspectProduct] = useState<StoreProduct | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      const catOk = catFilter === 'Todos' || p.category === catFilter;
      const searchOk =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q);
      return catOk && searchOk;
    });
  }, [catFilter, products, search]);

  const safeInstaUrl =
    sanitizeImageOrLinkUrl(config.instagramUrl) || 'https://www.instagram.com/jmdrumsabc/';
  const safeCatalogUrl =
    sanitizeImageOrLinkUrl(config.catalogUrl) || 'https://jmdrumsdd.netlify.app/';
  const safeMapUrl = sanitizeImageOrLinkUrl(config.showroomMapUrl);

  const openWhatsappForProduct = (product: StoreProduct, intent: 'disponibilidade' | 'negociar') => {
    const text =
      intent === 'disponibilidade'
        ? `Olá ${config.storeName}! Gostaria de consultar a disponibilidade do item "${product.name}" (${product.brand}) que vi no JM DRUMS CHALLENGE.`
        : `Olá ${config.storeName}! Gostaria de negociar diretamente o item "${product.name}" (${product.brand}).`;
    const wa = buildWhatsappUrl(config, text);
    if (wa) {
      window.open(wa, '_blank', 'noopener,noreferrer');
    } else {
      setContactHint(
        `Para ${intent === 'disponibilidade' ? 'consultar disponibilidade' : 'negociar'} "${product.name}", configure o WhatsApp oficial no Painel Administrativo ou acesse ${safeCatalogUrl} / ${config.instagramHandle}.`
      );
    }
  };

  return (
    <div className="space-y-6 pb-14">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-white/10 pb-5">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-white">
            Catálogo {config.storeName}
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            Integrado ao catálogo oficial JM DRUMS ABC. Fotografias, marcas e especificações originais preservadas sem alterações.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <a
            href={safeCatalogUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3.5 py-2 rounded-lg bg-[#D4AF37] hover:bg-[#E5C158] text-[#08080A] text-xs font-semibold flex items-center gap-1.5"
          >
            <ExternalLink className="w-4 h-4" />
            <span>Catálogo Oficial (jmdrumsdd.netlify.app)</span>
          </a>
          <a
            href={safeInstaUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3.5 py-2 rounded-lg bg-[#14151A] hover:bg-white/10 border border-white/15 text-xs font-medium text-white flex items-center gap-1.5"
          >
            <Instagram className="w-4 h-4 text-[#D4AF37]" />
            <span>{config.instagramHandle}</span>
          </a>
          <button
            type="button"
            onClick={onNavigateShowroom}
            className="px-3.5 py-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/15 text-xs font-medium text-zinc-200 flex items-center gap-1.5 cursor-pointer"
          >
            <MapPin className="w-4 h-4 text-[#D4AF37]" />
            <span>Visite nosso showroom</span>
          </button>
          {safeMapUrl && (
            <a
              href={safeMapUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3.5 py-2 rounded-lg bg-[#14151A] hover:bg-white/10 border border-white/15 text-xs font-medium text-zinc-300"
            >
              Mapa
            </a>
          )}
        </div>
      </div>

      {contactHint && (
        <div className="rounded-xl border border-[#D4AF37]/40 bg-[#17150E] p-4 flex items-center justify-between gap-3 text-sm text-zinc-200">
          <span>{contactHint}</span>
          <button
            type="button"
            onClick={() => setContactHint(null)}
            className="px-3 py-1 rounded-lg border border-white/15 text-xs cursor-pointer"
          >
            Ok
          </button>
        </div>
      )}

      {/* Search & Category Filter */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap gap-1.5">
          {CATALOG_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCatFilter(cat)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                catFilter === cat
                  ? 'bg-[#D4AF37] text-[#08080A] border-[#D4AF37]'
                  : 'bg-[#111216] text-zinc-300 border-white/10 hover:border-white/25'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-64 shrink-0">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar no catálogo..."
            className="w-full bg-[#111216] border border-white/15 rounded-lg pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
          />
        </div>
      </div>

      {/* Product Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-white/10 bg-[#111216] p-10 text-center text-sm text-zinc-400">
          Nenhum produto encontrado para o filtro selecionado.
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((product) => (
            <article
              key={product.id}
              className="rounded-xl border border-white/10 bg-[#111216] overflow-hidden flex flex-col justify-between"
            >
              <div>
                <DrumVisualCard
                  imageUrl={product.imageUrl}
                  brand={product.brand}
                  model={product.name}
                  finishHex={product.accentHex || '#D4AF37'}
                />
                <div className="p-5 space-y-2.5">
                  <div className="flex items-center justify-between text-xs text-zinc-400">
                    <span>{product.category}</span>
                    <span>{product.brand}</span>
                  </div>
                  <h2 className="font-display text-xl font-semibold text-white">
                    {product.name}
                  </h2>
                  <p className="text-xs text-zinc-300 leading-relaxed">{product.description}</p>
                  <p className="text-[11px] text-zinc-400">{product.specs}</p>
                </div>
              </div>

              <div className="px-5 pb-5 pt-3 border-t border-white/5 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-zinc-400">{product.availabilityLabel}</span>
                  {product.priceLabel && (
                    <span className="font-mono font-bold text-[#FDE68A] tabular-nums">
                      {product.priceLabel}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setInspectProduct(product)}
                    className="py-2 px-2.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-medium text-white flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5 text-[#D4AF37]" />
                    <span>Conheça esta bateria</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openWhatsappForProduct(product, 'disponibilidade')}
                    className="py-2 px-2.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-medium text-white cursor-pointer"
                  >
                    Consulte disponibilidade
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => openWhatsappForProduct(product, 'negociar')}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-[#08080A] font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>Negocie diretamente com a JM DRUMS ABC</span>
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Product Detail Modal */}
      {inspectProduct && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setInspectProduct(null)}
        >
          <div
            className="w-full max-w-xl rounded-2xl border border-white/15 bg-[#111216] overflow-hidden my-8"
            onClick={(e) => e.stopPropagation()}
          >
            <DrumVisualCard
              imageUrl={inspectProduct.imageUrl}
              brand={inspectProduct.brand}
              model={inspectProduct.name}
              finishHex={inspectProduct.accentHex || '#D4AF37'}
              aspectClass="aspect-[16/9]"
            />
            <div className="p-6 space-y-4">
              <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-3">
                <div>
                  <p className="text-xs text-[#D4AF37] uppercase tracking-wider font-semibold">
                    {inspectProduct.brand} · {inspectProduct.category}
                  </p>
                  <h2 className="font-display text-2xl font-bold text-white mt-0.5">
                    {inspectProduct.name}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setInspectProduct(null)}
                  className="px-3 py-1.5 rounded-lg border border-white/15 text-xs text-zinc-300 cursor-pointer"
                >
                  Fechar
                </button>
              </div>

              <p className="text-sm text-zinc-300 leading-relaxed">{inspectProduct.description}</p>
              <div className="p-3.5 rounded-lg bg-[#0B0C10] border border-white/10 text-xs text-zinc-300 space-y-1">
                <p><strong className="text-white">Especificações:</strong> {inspectProduct.specs}</p>
                <p><strong className="text-white">Disponibilidade:</strong> {inspectProduct.availabilityLabel}</p>
                {inspectProduct.priceLabel && (
                  <p><strong className="text-white">Valor informado:</strong> {inspectProduct.priceLabel}</p>
                )}
              </div>

              <div className="grid sm:grid-cols-2 gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => openWhatsappForProduct(inspectProduct, 'disponibilidade')}
                  className="py-2.5 px-3 rounded-xl bg-[#D4AF37] text-[#08080A] font-semibold text-xs cursor-pointer"
                >
                  Consulte disponibilidade
                </button>
                <button
                  type="button"
                  onClick={() => openWhatsappForProduct(inspectProduct, 'negociar')}
                  className="py-2.5 px-3 rounded-xl bg-white/10 text-white font-semibold text-xs cursor-pointer"
                >
                  Negocie diretamente com a JM DRUMS ABC
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setInspectProduct(null);
                    onNavigateShowroom();
                  }}
                  className="py-2.5 px-3 rounded-xl border border-white/15 text-zinc-200 text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Compass className="w-3.5 h-3.5 text-[#D4AF37]" />
                  <span>Visite nosso showroom</span>
                </button>
                <a
                  href={sanitizeImageOrLinkUrl(inspectProduct.productUrl) || safeCatalogUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="py-2.5 px-3 rounded-xl border border-white/15 text-zinc-200 text-xs flex items-center justify-center gap-1.5"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-[#D4AF37]" />
                  <span>Abrir no Catálogo Oficial</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

interface ShowroomViewProps {
  config: StoreConfig;
  onNavigateCatalog: () => void;
}

export const ShowroomView: React.FC<ShowroomViewProps> = ({ config, onNavigateCatalog }) => {
  const safeBanner =
    sanitizeImageOrLinkUrl(config.showroomBannerUrl) ||
    '/src/assets/images/showroom_jm_drums_1796414193672.jpg';
  const safeInsta = sanitizeImageOrLinkUrl(config.instagramUrl) || 'https://www.instagram.com/jmdrumsabc/';
  const safeMap = sanitizeImageOrLinkUrl(config.showroomMapUrl);
  const waVisit = buildWhatsappUrl(
    config,
    `Olá ${config.storeName}! Gostaria de agendar uma visita ao showroom para testar baterias.`
  );

  return (
    <div className="space-y-8 pb-14">
      <div className="border-b border-white/10 pb-5">
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-white">
          Conheça Nosso Showroom — {config.storeName}
        </h1>
        <p className="text-sm text-zinc-400 mt-1">
          Atendimento especializado para bateristas, testes acústicos e curadoria de instrumentos novos e vintage.
        </p>
      </div>

      <div className="rounded-2xl border border-white/10 bg-[#111216] overflow-hidden grid lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-7 relative min-h-[280px] sm:min-h-[380px]">
          <img
            src={safeBanner}
            alt={`Showroom ${config.storeName}`}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#08080A]/80 via-transparent to-transparent" />
        </div>

        <div className="lg:col-span-5 p-6 sm:p-8 flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <h2 className="font-display text-2xl font-semibold text-white">
              Experiência Presencial no Grande ABC
            </h2>
            <p className="text-sm text-zinc-300 leading-relaxed">
              {config.showroomDescription}
            </p>

            <div className="space-y-3 pt-2 border-t border-white/10 text-sm">
              <div className="flex items-start gap-3">
                <MapPin className="w-4 h-4 text-[#D4AF37] mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs text-zinc-400">Localização</p>
                  <p className="text-zinc-200">{config.showroomAddress}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Clock className="w-4 h-4 text-[#D4AF37] mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs text-zinc-400">Horário de Atendimento</p>
                  <p className="text-zinc-200">{config.showroomHours}</p>
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            {waVisit ? (
              <a
                href={waVisit}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-3 px-4 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-[#08080A] font-semibold text-sm flex items-center justify-center gap-2"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Agendar Visita pelo WhatsApp</span>
              </a>
            ) : (
              <button
                type="button"
                onClick={onNavigateCatalog}
                className="w-full py-3 px-4 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-[#08080A] font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>Ver Catálogo Completo</span>
              </button>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <a
                href={safeInsta}
                target="_blank"
                rel="noopener noreferrer"
                className="py-2.5 px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-xs font-medium text-white flex items-center justify-center gap-1.5"
              >
                <Instagram className="w-4 h-4 text-[#D4AF37]" />
                <span>{config.instagramHandle}</span>
              </a>
              {safeMap ? (
                <a
                  href={safeMap}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="py-2.5 px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-xs font-medium text-white flex items-center justify-center gap-1.5"
                >
                  <MapPin className="w-4 h-4 text-[#D4AF37]" />
                  <span>Abrir Mapa</span>
                </a>
              ) : (
                <button
                  type="button"
                  onClick={onNavigateCatalog}
                  className="py-2.5 px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-xs font-medium text-white cursor-pointer"
                >
                  Catálogo
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
