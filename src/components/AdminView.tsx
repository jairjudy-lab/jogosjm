import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  Database,
  Drum,
  HelpCircle,
  Lock,
  LogOut,
  Music,
  Plus,
  Save,
  Settings,
  ShoppingBag,
  Tag,
  Trash2,
  Trophy,
  Upload,
  RefreshCw,
} from 'lucide-react';
import { DRUM_PIECES, drumEngine } from '../audio/drumEngine';
import { DIFFICULTY_CONFIG, RHYTHM_TRACKS } from '../data/rhythmTracks';
import { QUIZ_CATEGORIES } from '../data/quizData';
import {
  AppCatalogAndGameData,
  CatalogCategory,
  Championship,
  CollectionCategory,
  DifficultyLevel,
  DrumInstrument,
  DrumPieceId,
  MusicStyle,
  QuizCategory,
  RankingEntry,
  RarityTier,
  StoreProduct,
} from '../types/game';
import { sanitizeAudioDataUrl, sanitizeImageOrLinkUrl } from '../utils/securityAndStorage';

interface AdminViewProps {
  appData: AppCatalogAndGameData;
  rankings: RankingEntry[];
  serverAvailable: boolean;
  persistenceMode: 'file-local' | 'ephemeral-tmp' | null;
  onSaveAppData: (next: AppCatalogAndGameData, adminToken: string | null) => Promise<boolean>;
  onDeleteRanking: (id: string, adminToken: string | null) => Promise<void>;
  onResetRankings: (adminToken: string | null) => Promise<void>;
}

type AdminTab =
  | 'stats'
  | 'identity'
  | 'drums'
  | 'catalog'
  | 'sounds'
  | 'questions'
  | 'campaigns'
  | 'championships'
  | 'rankings';

export const AdminView: React.FC<AdminViewProps> = ({
  appData,
  rankings,
  serverAvailable,
  persistenceMode,
  onSaveAppData,
  onDeleteRanking,
  onResetRankings,
}) => {
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [needsSetup, setNeedsSetup] = useState<boolean>(false);
  const [adminLocked, setAdminLocked] = useState<boolean>(false);
  const [statusLoading, setStatusLoading] = useState<boolean>(true);
  const [password, setPassword] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);

  const [tab, setTab] = useState<AdminTab>('stats');
  const [draft, setDraft] = useState<AppCatalogAndGameData>(appData);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [stats, setStats] = useState<{ totalVisits: number; totalGamesSubmitted: number; lastVisitAt: string | null } | null>(null);

  // Forms state
  const [newDrum, setNewDrum] = useState<Partial<DrumInstrument>>({
    brand: '',
    model: '',
    category: 'Profissionais',
    rarity: 'Rara',
    decade: '2020s',
    finish: '',
    shellMaterial: '',
    constructionFeatures: '',
    soundProfile: '',
    history: '',
    unlockCostXp: 300,
    finishHex: '#D4AF37',
    imageUrl: '',
  });

  const [newProduct, setNewProduct] = useState<Partial<StoreProduct>>({
    name: '',
    brand: '',
    category: 'Baterias Acústicas',
    description: '',
    specs: '',
    priceLabel: '',
    availabilityLabel: 'Consultar disponibilidade na JM DRUMS ABC',
    imageUrl: '',
  });
  const [bulkImportText, setBulkImportText] = useState('');

  const [newQuizQ, setNewQuizQ] = useState({
    category: QUIZ_CATEGORIES[0] as QuizCategory,
    difficulty: 'Médio' as 'Fácil' | 'Médio' | 'Difícil',
    question: '',
    opt0: '',
    opt1: '',
    opt2: '',
    opt3: '',
    correctIndex: 0,
    explanation: '',
  });

  const [newCampaign, setNewCampaign] = useState({
    title: '',
    description: '',
    couponCode: '',
    rules: '',
    validUntil: '2026-12-31',
    minLevel: 1,
  });

  const [newChallenge, setNewChallenge] = useState({
    title: '',
    description: '',
    period: 'Diário' as 'Diário' | 'Semanal',
    targetType: 'rhythm_score' as 'rhythm_score' | 'rhythm_combo' | 'quiz_correct' | 'free_hits',
    targetValue: 3000,
    rewardXp: 150,
  });

  const [newChamp, setNewChamp] = useState({
    title: '',
    description: '',
    rules: '',
    startDate: '2026-12-01',
    endDate: '2026-12-31',
    style: 'Rock' as MusicStyle,
    difficulty: 'intermediario' as DifficultyLevel,
    prizeDescription: '',
    prizeAuthorized: false,
  });

  const [syncingFeed, setSyncingFeed] = useState(false);

  useEffect(() => {
    setDraft(appData);
  }, [appData]);

  useEffect(() => {
    let active = true;
    const checkStatus = async () => {
      if (!serverAvailable) {
        setStatusLoading(false);
        return;
      }
      try {
        const res = await fetch('/api/admin/status');
        const ct = (res.headers.get('content-type') || '').toLowerCase();
        if (res.ok && ct.includes('application/json')) {
          const json = (await res.json()) as { needsSetup?: boolean; adminLocked?: boolean };
          if (active) {
            setNeedsSetup(Boolean(json.needsSetup));
            setAdminLocked(Boolean(json.adminLocked));
          }
        }
      } catch {
        // Ignore
      } finally {
        if (active) setStatusLoading(false);
      }
    };
    void checkStatus();
    return () => {
      active = false;
    };
  }, [serverAvailable]);

  useEffect(() => {
    if (!adminToken || !serverAvailable) return;
    fetch('/api/admin/stats', {
      headers: { Authorization: `Bearer ${adminToken}` },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.stats) setStats(data.stats);
      })
      .catch(() => {});
  }, [adminToken, serverAvailable]);

  const handleClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (password.length < 6) {
      setAuthError('A senha deve ter pelo menos 6 caracteres.');
      return;
    }
    if (password !== confirmPass) {
      setAuthError('As senhas digitadas não conferem.');
      return;
    }
    try {
      const res = await fetch('/api/admin/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const json = (await res.json()) as { token?: string; error?: string };
      if (!res.ok || !json.token) {
        setAuthError(json.error || 'Não foi possível configurar o administrador.');
        return;
      }
      setAdminToken(json.token);
      setNeedsSetup(false);
      setPassword('');
      setConfirmPass('');
    } catch {
      setAuthError('Falha de comunicação com o servidor.');
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (!serverAvailable) {
      setAuthError('Servidor backend indisponível neste ambiente estático. Configure via servidor Node ou Firebase.');
      return;
    }
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const json = (await res.json()) as { token?: string; error?: string };
      if (!res.ok || !json.token) {
        setAuthError(json.error || 'Senha incorreta.');
        return;
      }
      setAdminToken(json.token);
      setPassword('');
    } catch {
      setAuthError('Falha de comunicação com o servidor.');
    }
  };

  const persistDraft = async (next: AppCatalogAndGameData, message = 'Alterações salvas com sucesso.') => {
    setDraft(next);
    const ok = await onSaveAppData(next, adminToken);
    setSaveNotice(ok ? message : 'Erro ao salvar no servidor. Verifique sua sessão.');
    window.setTimeout(() => setSaveNotice(null), 3200);
  };

  const handleImageFileUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    onResult: (dataUrl: string) => void
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1_800_000) {
      setSaveNotice('Imagem muito grande (máx. 1.8MB).');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const clean = sanitizeImageOrLinkUrl(reader.result);
        if (clean) onResult(clean);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAudioFileUpload = (piece: DrumPieceId, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1_500_000) {
      setSaveNotice('Arquivo de áudio muito grande (máx. 1.5MB).');
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result === 'string') {
        const clean = sanitizeAudioDataUrl(reader.result);
        if (!clean) {
          setSaveNotice('Formato de áudio não suportado.');
          return;
        }
        await drumEngine.loadCustomSample(piece, clean);
        const next: AppCatalogAndGameData = {
          ...draft,
          customSamples: {
            ...draft.customSamples,
            [piece]: { name: file.name, dataUrl: clean },
          },
        };
        await persistDraft(next, `Som personalizado aplicado para ${piece}.`);
      }
    };
    reader.readAsDataURL(file);
  };

  if (statusLoading) {
    return (
      <div className="py-16 text-center text-sm text-zinc-400">
        Verificando autenticação administrativa...
      </div>
    );
  }

  if (!adminToken) {
    return (
      <div className="max-w-md mx-auto py-12">
        <div className="rounded-2xl border border-white/10 bg-[#111216] p-6 sm:p-8 space-y-6">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-lg bg-[#D4AF37]/15 text-[#D4AF37]">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-display text-2xl font-bold text-white">
                {needsSetup ? 'Configuração Inicial do Admin' : 'Painel Administrativo'}
              </h1>
              <p className="text-xs text-zinc-400">
                Área restrita da {appData.config.storeName}
              </p>
            </div>
          </div>

          {!serverAvailable && (
            <div className="p-3.5 rounded-lg bg-amber-950/50 border border-amber-500/40 text-xs text-amber-200 leading-relaxed">
              Servidor backend indisponível no momento. Para habilitar autenticação e gravação segura no servidor, certifique-se de que as funções `/api/*` ou o servidor Node estejam ativos e com <code className="font-mono">ADMIN_PASSCODE</code> configurado.
            </div>
          )}

          {serverAvailable && adminLocked ? (
            <div className="p-4 rounded-xl bg-red-950/40 border border-red-500/40 text-xs text-red-200 leading-relaxed space-y-2">
              <p className="font-semibold text-white">Acesso administrativo bloqueado em produção</p>
              <p>
                Por segurança, a variável de ambiente <code className="font-mono text-[#FDE68A]">ADMIN_PASSCODE</code> (e <code className="font-mono text-[#FDE68A]">SESSION_SECRET</code>) deve ser configurada no painel do Netlify/servidor antes de liberar o acesso administrativo. A área pública do jogo continua operando normalmente.
              </p>
            </div>
          ) : needsSetup ? (
            <form onSubmit={handleClaim} className="space-y-4">
              <p className="text-xs text-zinc-300 leading-relaxed">
                Defina a senha inicial do administrador (ou configure <code className="font-mono text-[#FDE68A]">ADMIN_PASSCODE</code> no painel de Secrets). Esta configuração inicial é única.
              </p>
              <div className="space-y-1.5">
                <label className="text-xs text-zinc-300 block">Nova senha administrativa</label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  minLength={6}
                  required
                  className="w-full bg-[#08080A] border border-white/15 rounded-lg px-3 py-2 text-sm text-white"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs text-zinc-300 block">Confirmar senha</label>
                <input
                  type="password"
                  value={confirmPass}
                  onChange={(e) => setConfirmPass(e.target.value)}
                  minLength={6}
                  required
                  className="w-full bg-[#08080A] border border-white/15 rounded-lg px-3 py-2 text-sm text-white"
                />
              </div>
              {authError && <p className="text-xs text-red-400">{authError}</p>}
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-[#08080A] font-semibold text-sm cursor-pointer"
              >
                Definir Senha e Entrar
              </button>
            </form>
          ) : (
            <form onSubmit={handleLogin} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs text-zinc-300 block">Senha Administrativa</label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="w-full bg-[#08080A] border border-white/15 rounded-lg px-3 py-2 text-sm text-white"
                />
              </div>
              {authError && <p className="text-xs text-red-400">{authError}</p>}
              <button
                type="submit"
                disabled={!serverAvailable}
                className="w-full py-2.5 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] disabled:opacity-40 text-[#08080A] font-semibold text-sm cursor-pointer"
              >
                Entrar no Painel
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-16">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-5">
        <div>
          <h1 className="font-display text-3xl font-bold text-white">
            Painel Administrativo — {draft.config.storeName}
          </h1>
          <p className="text-xs text-zinc-400 mt-1">
            Gerencie identidade visual, baterias, catálogo, sons, perguntas, campanhas e rankings.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setAdminToken(null)}
          className="px-3.5 py-2 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 text-xs text-zinc-200 flex items-center gap-1.5 cursor-pointer self-start"
        >
          <LogOut className="w-4 h-4" />
          <span>Encerrar Sessão</span>
        </button>
      </div>

      {saveNotice && (
        <div className="rounded-xl border border-[#D4AF37]/50 bg-[#17150E] px-4 py-3 text-sm text-[#FDE68A]">
          {saveNotice}
        </div>
      )}

      {/* Admin Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-white/10 pb-4">
        {[
          { id: 'stats', label: 'Estatísticas & Firebase', icon: <BarChart3 className="w-3.5 h-3.5" /> },
          { id: 'identity', label: 'Logo, Banners & Links', icon: <Settings className="w-3.5 h-3.5" /> },
          { id: 'drums', label: 'Baterias & Coleção', icon: <Drum className="w-3.5 h-3.5" /> },
          { id: 'catalog', label: 'Catálogo & Importação', icon: <ShoppingBag className="w-3.5 h-3.5" /> },
          { id: 'sounds', label: 'Sons dos Kits', icon: <Music className="w-3.5 h-3.5" /> },
          { id: 'questions', label: 'Perguntas & Quiz', icon: <HelpCircle className="w-3.5 h-3.5" /> },
          { id: 'campaigns', label: 'Desafios & Cupons', icon: <Tag className="w-3.5 h-3.5" /> },
          { id: 'championships', label: 'Campeonatos', icon: <Trophy className="w-3.5 h-3.5" /> },
          { id: 'rankings', label: 'Rankings', icon: <Trophy className="w-3.5 h-3.5" /> },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id as AdminTab)}
            className={`px-3 py-2 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer ${
              tab === item.id
                ? 'bg-[#D4AF37] text-[#08080A]'
                : 'bg-[#111216] text-zinc-300 border border-white/10 hover:border-white/25'
            }`}
          >
            {item.icon}
            <span>{item.label}</span>
          </button>
        ))}
      </div>

      {/* TAB 1: STATS & FIREBASE */}
      {tab === 'stats' && (
        <div className="space-y-6">
          <div className="grid sm:grid-cols-3 gap-4">
            <div className="p-5 rounded-xl border border-white/10 bg-[#111216]">
              <p className="text-xs text-zinc-400">Acessos Registrados</p>
              <p className="font-mono text-2xl font-bold text-white tabular-nums mt-1">
                {stats?.totalVisits ?? 0}
              </p>
            </div>
            <div className="p-5 rounded-xl border border-white/10 bg-[#111216]">
              <p className="text-xs text-zinc-400">Partidas Enviadas ao Placar</p>
              <p className="font-mono text-2xl font-bold text-[#FDE68A] tabular-nums mt-1">
                {stats?.totalGamesSubmitted ?? rankings.length}
              </p>
            </div>
            <div className="p-5 rounded-xl border border-white/10 bg-[#111216]">
              <p className="text-xs text-zinc-400">Itens no Catálogo / Coleção</p>
              <p className="font-mono text-2xl font-bold text-white tabular-nums mt-1">
                {draft.products.length} / {draft.drums.length}
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-[#111216] p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Database className="w-5 h-5 text-[#D4AF37]" />
              <h2 className="font-display text-xl font-semibold text-white">
                Integração Opcional com Firebase & Publicação no Netlify
              </h2>
            </div>
            {persistenceMode === 'ephemeral-tmp' && (
              <div className="p-3.5 rounded-lg bg-amber-950/45 border border-amber-500/40 text-xs text-amber-200 leading-relaxed">
                <strong>Aviso de Persistência Serverless (/tmp):</strong> No ambiente Netlify Functions padrão, alterações salvas em <code className="font-mono">/tmp</code> são temporárias e podem ser reiniciadas em novos cold starts. Para persistência definitiva multi-instância de rankings, campeonatos, imagens e catálogo, conecte um banco externo (como Firebase/Firestore ou Postgres).
              </div>
            )}
            <p className="text-xs text-zinc-300 leading-relaxed">
              O projeto opera com API validada em servidor Express ou Netlify Functions (<code className="font-mono text-[#FDE68A]">netlify.toml</code> + <code className="font-mono text-[#FDE68A]">netlify/functions/api.ts</code>). Configure abaixo as credenciais Web do Firebase caso deseje preparar a integração em nuvem.
            </p>
            <div className="grid sm:grid-cols-2 gap-3 text-xs">
              <input
                placeholder="Firebase API Key"
                value={draft.firebaseConfig.apiKey}
                onChange={(e) =>
                  setDraft({ ...draft, firebaseConfig: { ...draft.firebaseConfig, apiKey: e.target.value } })
                }
                className="bg-[#08080A] border border-white/15 rounded-lg px-3 py-2 text-white"
              />
              <input
                placeholder="Firebase Project ID"
                value={draft.firebaseConfig.projectId}
                onChange={(e) =>
                  setDraft({ ...draft, firebaseConfig: { ...draft.firebaseConfig, projectId: e.target.value } })
                }
                className="bg-[#08080A] border border-white/15 rounded-lg px-3 py-2 text-white"
              />
              <input
                placeholder="Auth Domain"
                value={draft.firebaseConfig.authDomain}
                onChange={(e) =>
                  setDraft({ ...draft, firebaseConfig: { ...draft.firebaseConfig, authDomain: e.target.value } })
                }
                className="bg-[#08080A] border border-white/15 rounded-lg px-3 py-2 text-white"
              />
              <input
                placeholder="App ID"
                value={draft.firebaseConfig.appId}
                onChange={(e) =>
                  setDraft({ ...draft, firebaseConfig: { ...draft.firebaseConfig, appId: e.target.value } })
                }
                className="bg-[#08080A] border border-white/15 rounded-lg px-3 py-2 text-white"
              />
            </div>
            <button
              type="button"
              onClick={() => persistDraft(draft, 'Configurações de integração salvas.')}
              className="px-4 py-2 rounded-lg bg-[#D4AF37] text-[#08080A] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Salvar Configurações</span>
            </button>
          </div>
        </div>
      )}

      {/* TAB 2: IDENTITY, LOGO, BANNERS & LINKS */}
      {tab === 'identity' && (
        <div className="rounded-xl border border-white/10 bg-[#111216] p-6 space-y-5">
          <h2 className="font-display text-xl font-semibold text-white">
            Logomarca Oficial, Banners e Links Comerciais
          </h2>

          <div className="grid md:grid-cols-2 gap-4 text-xs">
            <div className="space-y-1.5">
              <label className="text-zinc-300">Nome da Loja</label>
              <input
                value={draft.config.storeName}
                onChange={(e) => setDraft({ ...draft, config: { ...draft.config, storeName: e.target.value } })}
                className="w-full bg-[#08080A] border border-white/15 rounded-lg px-3 py-2 text-white"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-zinc-300">Slogan do Jogo</label>
              <input
                value={draft.config.slogan}
                onChange={(e) => setDraft({ ...draft, config: { ...draft.config, slogan: e.target.value } })}
                className="w-full bg-[#08080A] border border-white/15 rounded-lg px-3 py-2 text-white"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-zinc-300">Logomarca Oficial (URL ou Upload)</label>
              <div className="flex gap-2">
                <input
                  value={draft.config.logoUrl}
                  onChange={(e) => setDraft({ ...draft, config: { ...draft.config, logoUrl: e.target.value } })}
                  placeholder="https://... ou envie o arquivo ao lado"
                  className="flex-1 bg-[#08080A] border border-white/15 rounded-lg px-3 py-2 text-white"
                />
                <label className="px-3 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-white cursor-pointer flex items-center gap-1">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Enviar</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) =>
                      handleImageFileUpload(e, (url) =>
                        setDraft({ ...draft, config: { ...draft.config, logoUrl: url } })
                      )
                    }
                  />
                </label>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-zinc-300">Banner do Showroom (URL ou Upload)</label>
              <div className="flex gap-2">
                <input
                  value={draft.config.showroomBannerUrl}
                  onChange={(e) =>
                    setDraft({ ...draft, config: { ...draft.config, showroomBannerUrl: e.target.value } })
                  }
                  className="flex-1 bg-[#08080A] border border-white/15 rounded-lg px-3 py-2 text-white"
                />
                <label className="px-3 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-white cursor-pointer flex items-center gap-1">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Enviar</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) =>
                      handleImageFileUpload(e, (url) =>
                        setDraft({ ...draft, config: { ...draft.config, showroomBannerUrl: url } })
                      )
                    }
                  />
                </label>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-zinc-300">WhatsApp Comercial (DDD + Número)</label>
              <input
                value={draft.config.whatsappNumber}
                onChange={(e) =>
                  setDraft({ ...draft, config: { ...draft.config, whatsappNumber: e.target.value } })
                }
                placeholder="Ex: 11999999999"
                className="w-full bg-[#08080A] border border-white/15 rounded-lg px-3 py-2 text-white"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-zinc-300">Link do Catálogo Online</label>
              <input
                value={draft.config.catalogUrl}
                onChange={(e) =>
                  setDraft({ ...draft, config: { ...draft.config, catalogUrl: e.target.value } })
                }
                placeholder="https://..."
                className="w-full bg-[#08080A] border border-white/15 rounded-lg px-3 py-2 text-white"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-zinc-300">Endereço do Showroom</label>
              <input
                value={draft.config.showroomAddress}
                onChange={(e) =>
                  setDraft({ ...draft, config: { ...draft.config, showroomAddress: e.target.value } })
                }
                className="w-full bg-[#08080A] border border-white/15 rounded-lg px-3 py-2 text-white"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-zinc-300">Horário de Funcionamento</label>
              <input
                value={draft.config.showroomHours}
                onChange={(e) =>
                  setDraft({ ...draft, config: { ...draft.config, showroomHours: e.target.value } })
                }
                className="w-full bg-[#08080A] border border-white/15 rounded-lg px-3 py-2 text-white"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-zinc-300">Link Google Maps do Showroom</label>
              <input
                value={draft.config.showroomMapUrl}
                onChange={(e) =>
                  setDraft({ ...draft, config: { ...draft.config, showroomMapUrl: e.target.value } })
                }
                className="w-full bg-[#08080A] border border-white/15 rounded-lg px-3 py-2 text-white"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-zinc-300">Instagram Oficial</label>
              <input
                value={draft.config.instagramUrl}
                onChange={(e) =>
                  setDraft({ ...draft, config: { ...draft.config, instagramUrl: e.target.value } })
                }
                className="w-full bg-[#08080A] border border-white/15 rounded-lg px-3 py-2 text-white"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => persistDraft(draft, 'Identidade visual e links comerciais salvos.')}
            className="px-5 py-2.5 rounded-xl bg-[#D4AF37] text-[#08080A] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>Salvar Identidade e Links</span>
          </button>
        </div>
      )}

      {/* TAB 3: DRUMS & COLLECTION */}
      {tab === 'drums' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-white/10 bg-[#111216] p-6 space-y-4">
            <h2 className="font-display text-xl font-semibold text-white">
              Cadastrar Nova Bateria na Coleção
            </h2>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
              <input
                placeholder="Marca (ex: Pearl, Ludwig, Odery)"
                value={newDrum.brand}
                onChange={(e) => setNewDrum({ ...newDrum, brand: e.target.value })}
                className="bg-[#08080A] border border-white/15 rounded-lg px-3 py-2 text-white"
              />
              <input
                placeholder="Modelo"
                value={newDrum.model}
                onChange={(e) => setNewDrum({ ...newDrum, model: e.target.value })}
                className="bg-[#08080A] border border-white/15 rounded-lg px-3 py-2 text-white"
              />
              <select
                value={newDrum.category}
                onChange={(e) => setNewDrum({ ...newDrum, category: e.target.value as CollectionCategory })}
                className="bg-[#08080A] border border-white/15 rounded-lg px-3 py-2 text-white"
              >
                {(['Clássicas', 'Vintage', 'Profissionais', 'Raridades', 'Edições Especiais', 'Lendárias'] as CollectionCategory[]).map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <select
                value={newDrum.rarity}
                onChange={(e) => setNewDrum({ ...newDrum, rarity: e.target.value as RarityTier })}
                className="bg-[#08080A] border border-white/15 rounded-lg px-3 py-2 text-white"
              >
                {(['Comum', 'Rara', 'Épica', 'Lendária'] as RarityTier[]).map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
              <input
                placeholder="Década (ex: 1970s)"
                value={newDrum.decade}
                onChange={(e) => setNewDrum({ ...newDrum, decade: e.target.value })}
                className="bg-[#08080A] border border-white/15 rounded-lg px-3 py-2 text-white"
              />
              <input
                type="number"
                placeholder="XP para desbloquear"
                value={newDrum.unlockCostXp}
                onChange={(e) => setNewDrum({ ...newDrum, unlockCostXp: Number(e.target.value) })}
                className="bg-[#08080A] border border-white/15 rounded-lg px-3 py-2 text-white"
              />
              <input
                placeholder="Material dos cascos"
                value={newDrum.shellMaterial}
                onChange={(e) => setNewDrum({ ...newDrum, shellMaterial: e.target.value })}
                className="bg-[#08080A] border border-white/15 rounded-lg px-3 py-2 text-white"
              />
              <input
                placeholder="Acabamento"
                value={newDrum.finish}
                onChange={(e) => setNewDrum({ ...newDrum, finish: e.target.value })}
                className="bg-[#08080A] border border-white/15 rounded-lg px-3 py-2 text-white"
              />
              <div className="flex gap-2">
                <input
                  placeholder="URL da foto real"
                  value={newDrum.imageUrl}
                  onChange={(e) => setNewDrum({ ...newDrum, imageUrl: e.target.value })}
                  className="flex-1 bg-[#08080A] border border-white/15 rounded-lg px-3 py-2 text-white"
                />
                <label className="px-3 py-2 rounded-lg bg-white/10 text-white cursor-pointer">
                  Foto
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleImageFileUpload(e, (url) => setNewDrum({ ...newDrum, imageUrl: url }))}
                  />
                </label>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                if (!newDrum.brand || !newDrum.model) return;
                const item: DrumInstrument = {
                  id: `drum-${Date.now()}`,
                  brand: newDrum.brand,
                  model: newDrum.model,
                  category: newDrum.category || 'Profissionais',
                  rarity: newDrum.rarity || 'Rara',
                  decade: newDrum.decade || 'Atual',
                  finish: newDrum.finish || 'Original de fábrica',
                  shellMaterial: newDrum.shellMaterial || 'Especificação cadastrada pelo administrador',
                  constructionFeatures: newDrum.constructionFeatures || 'Padrão original do fabricante.',
                  soundProfile: newDrum.soundProfile || 'Timbre característico da série.',
                  history: newDrum.history || 'Instrumento cadastrado no acervo JM DRUMS ABC.',
                  unlockCostXp: Number(newDrum.unlockCostXp) || 250,
                  finishHex: newDrum.finishHex || '#D4AF37',
                  imageUrl: sanitizeImageOrLinkUrl(newDrum.imageUrl),
                };
                void persistDraft({ ...draft, drums: [item, ...draft.drums] }, 'Bateria adicionada à coleção.');
                setNewDrum({ ...newDrum, brand: '', model: '', imageUrl: '' });
              }}
              className="px-4 py-2 rounded-lg bg-[#D4AF37] text-[#08080A] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Adicionar Bateria</span>
            </button>
          </div>

          <div className="rounded-xl border border-white/10 bg-[#111216] divide-y divide-white/5">
            {draft.drums.map((d) => (
              <div key={d.id} className="p-4 flex items-center justify-between gap-4 text-xs">
                <div>
                  <span className="font-semibold text-white">{d.brand} {d.model}</span>
                  <span className="text-zinc-400 ml-2">· {d.category} · {d.rarity} · {d.unlockCostXp} XP</span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    persistDraft({ ...draft, drums: draft.drums.filter((x) => x.id !== d.id) }, 'Bateria removida.')
                  }
                  className="p-1.5 text-red-400 hover:bg-red-500/10 rounded cursor-pointer"
                  aria-label="Remover bateria"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: CATALOG & BULK IMPORT */}
      {tab === 'catalog' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-white/10 bg-[#111216] p-6 space-y-4">
            <h2 className="font-display text-xl font-semibold text-white">
              Cadastrar Produto Real no Catálogo
            </h2>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
              <input
                placeholder="Nome do produto"
                value={newProduct.name}
                onChange={(e) => setNewProduct({ ...newProduct, name: e.target.value })}
                className="bg-[#08080A] border border-white/15 rounded-lg px-3 py-2 text-white"
              />
              <input
                placeholder="Marca"
                value={newProduct.brand}
                onChange={(e) => setNewProduct({ ...newProduct, brand: e.target.value })}
                className="bg-[#08080A] border border-white/15 rounded-lg px-3 py-2 text-white"
              />
              <select
                value={newProduct.category}
                onChange={(e) => setNewProduct({ ...newProduct, category: e.target.value as CatalogCategory })}
                className="bg-[#08080A] border border-white/15 rounded-lg px-3 py-2 text-white"
              >
                {(
                  [
                    'Baterias Acústicas',
                    'Baterias Eletrônicas',
                    'Caixas',
                    'Pratos',
                    'Ferragens',
                    'Peles',
                    'Acessórios',
                    'Baterias Vintage e Raridades',
                  ] as CatalogCategory[]
                ).map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <input
                placeholder="Preço (opcional, ex: R$ 6.800,00)"
                value={newProduct.priceLabel}
                onChange={(e) => setNewProduct({ ...newProduct, priceLabel: e.target.value })}
                className="bg-[#08080A] border border-white/15 rounded-lg px-3 py-2 text-white"
              />
              <input
                placeholder="Disponibilidade (ex: Pronta entrega)"
                value={newProduct.availabilityLabel}
                onChange={(e) => setNewProduct({ ...newProduct, availabilityLabel: e.target.value })}
                className="bg-[#08080A] border border-white/15 rounded-lg px-3 py-2 text-white"
              />
              <div className="flex gap-2">
                <input
                  placeholder="URL da foto"
                  value={newProduct.imageUrl}
                  onChange={(e) => setNewProduct({ ...newProduct, imageUrl: e.target.value })}
                  className="flex-1 bg-[#08080A] border border-white/15 rounded-lg px-3 py-2 text-white"
                />
                <label className="px-3 py-2 rounded-lg bg-white/10 text-white cursor-pointer">
                  Foto
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleImageFileUpload(e, (url) => setNewProduct({ ...newProduct, imageUrl: url }))}
                  />
                </label>
              </div>
              <input
                placeholder="Descrição técnica"
                value={newProduct.description}
                onChange={(e) => setNewProduct({ ...newProduct, description: e.target.value })}
                className="sm:col-span-2 lg:col-span-3 bg-[#08080A] border border-white/15 rounded-lg px-3 py-2 text-white"
              />
            </div>

            <button
              type="button"
              onClick={() => {
                if (!newProduct.name || !newProduct.brand) return;
                const item: StoreProduct = {
                  id: `prod-${Date.now()}`,
                  name: newProduct.name,
                  brand: newProduct.brand,
                  category: newProduct.category || 'Baterias Acústicas',
                  description: newProduct.description || 'Produto cadastrado pela administração JM DRUMS ABC.',
                  specs: newProduct.specs || 'Especificações verificadas na loja.',
                  priceLabel: newProduct.priceLabel || undefined,
                  availabilityLabel: newProduct.availabilityLabel || 'Consultar disponibilidade',
                  imageUrl: sanitizeImageOrLinkUrl(newProduct.imageUrl),
                };
                void persistDraft({ ...draft, products: [item, ...draft.products] }, 'Produto adicionado.');
                setNewProduct({ ...newProduct, name: '', brand: '', description: '', priceLabel: '', imageUrl: '' });
              }}
              className="px-4 py-2 rounded-lg bg-[#D4AF37] text-[#08080A] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Adicionar Produto</span>
            </button>
          </div>

          {/* Official Catalog Integration (jmdrumsdd.netlify.app) & Bulk Import */}
          <div className="rounded-xl border border-[#D4AF37]/35 bg-[#14120B] p-6 space-y-4">
            <div className="flex items-center gap-2">
              <RefreshCw className="w-4 h-4 text-[#D4AF37]" />
              <h3 className="font-display text-lg font-semibold text-white">
                Integração com Catálogo Oficial (jmdrumsdd.netlify.app)
              </h3>
            </div>
            <p className="text-xs text-zinc-300 leading-relaxed">
              Informe a URL direta de um endpoint ou arquivo <strong>JSON público (HTTPS)</strong> do catálogo (não use a URL da página HTML inicial). O servidor valida HTTPS/JSON e preserva fotografias, marcas e especificações originais sem inventar preços.
            </p>
            <div className="flex flex-wrap gap-2">
              <input
                placeholder="URL do Feed JSON (ex: https://jmdrumsdd.netlify.app/catalog.json)"
                value={draft.config.catalogFeedUrl}
                onChange={(e) =>
                  setDraft({ ...draft, config: { ...draft.config, catalogFeedUrl: e.target.value } })
                }
                className="flex-1 min-w-[240px] bg-[#08080A] border border-white/15 rounded-lg px-3 py-2 text-xs text-white"
              />
              <button
                type="button"
                disabled={syncingFeed || !draft.config.catalogFeedUrl}
                onClick={async () => {
                  if (!adminToken || !serverAvailable) {
                    setSaveNotice('Sincronização remota requer sessão administrativa ativa no servidor.');
                    return;
                  }
                  setSyncingFeed(true);
                  try {
                    const res = await fetch('/api/admin/catalog-sync', {
                      method: 'POST',
                      headers: {
                        'Content-Type': 'application/json',
                        Authorization: `Bearer ${adminToken}`,
                      },
                      body: JSON.stringify({ feedUrl: draft.config.catalogFeedUrl }),
                    });
                    const json = (await res.json()) as { products?: StoreProduct[]; error?: string };
                    if (!res.ok || !json.products) {
                      setSaveNotice(json.error || 'Não foi possível sincronizar o feed informado.');
                    } else {
                      await persistDraft(
                        { ...draft, products: [...json.products, ...draft.products] },
                        `${json.products.length} instrumento(s) sincronizado(s) do catálogo oficial.`
                      );
                    }
                  } catch {
                    setSaveNotice('Falha ao consultar URL do catálogo.');
                  } finally {
                    setSyncingFeed(false);
                  }
                }}
                className="px-4 py-2 rounded-lg bg-[#D4AF37] text-[#08080A] text-xs font-semibold disabled:opacity-40 cursor-pointer"
              >
                {syncingFeed ? 'Sincronizando...' : 'Sincronizar Feed'}
              </button>
            </div>
          </div>

          {/* Bulk JSON Import */}
          <div className="rounded-xl border border-white/10 bg-[#111216] p-6 space-y-3">
            <h3 className="font-display text-lg font-semibold text-white">
              Importar Produtos do Catálogo (JSON)
            </h3>
            <p className="text-xs text-zinc-400">
              Cole um array JSON com objetos contendo <code className="font-mono">name, brand, category, description, imageUrl, productUrl, availabilityLabel</code>.
            </p>
            <textarea
              rows={4}
              value={bulkImportText}
              onChange={(e) => setBulkImportText(e.target.value)}
              placeholder='[{"name": "Caixa Brass 14x6.5", "brand": "Pearl", "category": "Caixas", "description": "Casco em latão", "availabilityLabel": "Consultar disponibilidade"}]'
              className="w-full bg-[#08080A] border border-white/15 rounded-lg p-3 font-mono text-xs text-white"
            />
            <button
              type="button"
              onClick={() => {
                try {
                  const parsed = JSON.parse(bulkImportText) as Array<Partial<StoreProduct>>;
                  if (!Array.isArray(parsed)) throw new Error('JSON inválido');
                  const imported: StoreProduct[] = parsed
                    .slice(0, 100)
                    .filter((x) => x.name && x.brand)
                    .map((x, idx) => ({
                      id: `imp-${Date.now()}-${idx}`,
                      name: String(x.name),
                      brand: String(x.brand),
                      category: (x.category as CatalogCategory) || 'Acessórios',
                      description: String(x.description || ''),
                      specs: String(x.specs || ''),
                      priceLabel: x.priceLabel ? String(x.priceLabel) : undefined,
                      availabilityLabel: String(x.availabilityLabel || 'Consultar disponibilidade'),
                      imageUrl: sanitizeImageOrLinkUrl(x.imageUrl),
                      productUrl: sanitizeImageOrLinkUrl(x.productUrl),
                    }));
                  void persistDraft(
                    { ...draft, products: [...imported, ...draft.products] },
                    `${imported.length} produto(s) importado(s).`
                  );
                  setBulkImportText('');
                } catch {
                  setSaveNotice('JSON inválido. Verifique a formatação.');
                }
              }}
              className="px-4 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-white text-xs font-semibold cursor-pointer"
            >
              Importar Lista JSON
            </button>
          </div>

          <div className="rounded-xl border border-white/10 bg-[#111216] divide-y divide-white/5">
            {draft.products.map((p) => (
              <div key={p.id} className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div>
                  <span className="font-semibold text-white">{p.name}</span>
                  <span className="text-zinc-400 ml-2">
                    · {p.category} · {p.priceLabel || p.availabilityLabel}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const exists = draft.drums.some((d) => d.id === `col-${p.id}`);
                      if (exists) {
                        setSaveNotice('Este item já está na Coleção Virtual.');
                        return;
                      }
                      const drumItem: DrumInstrument = {
                        id: `col-${p.id}`,
                        brand: p.brand,
                        model: p.name,
                        category: 'Profissionais',
                        rarity: 'Rara',
                        decade: 'Catálogo Oficial',
                        finish: 'Original do Catálogo JM DRUMS ABC',
                        shellMaterial: p.specs || 'Conforme ficha do catálogo',
                        constructionFeatures: p.description,
                        soundProfile: 'Instrumento oficial da loja JM DRUMS ABC.',
                        history: 'Integrado diretamente do catálogo comercial JM DRUMS ABC.',
                        unlockCostXp: 250,
                        imageUrl: sanitizeImageOrLinkUrl(p.imageUrl),
                        catalogProductUrl: sanitizeImageOrLinkUrl(p.productUrl),
                        finishHex: '#D4AF37',
                      };
                      void persistDraft(
                        { ...draft, drums: [drumItem, ...draft.drums] },
                        `"${p.name}" adicionado à Coleção Virtual.`
                      );
                    }}
                    className="px-2.5 py-1.5 rounded bg-white/10 hover:bg-white/15 text-zinc-200 cursor-pointer"
                  >
                    Enviar à Coleção
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      persistDraft({ ...draft, products: draft.products.filter((x) => x.id !== p.id) }, 'Produto removido.')
                    }
                    className="p-1.5 text-red-400 hover:bg-red-500/10 rounded cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 5: CUSTOM INSTRUMENT SOUNDS */}
      {tab === 'sounds' && (
        <div className="rounded-xl border border-white/10 bg-[#111216] p-6 space-y-4">
          <h2 className="font-display text-xl font-semibold text-white">
            Cadastrar Sons Personalizados dos Instrumentos
          </h2>
          <p className="text-xs text-zinc-400">
            Envie arquivos de áudio (.wav, .mp3, .ogg) para substituir o sintetizador em qualquer peça da bateria virtual.
          </p>
          <div className="grid sm:grid-cols-2 gap-3">
            {DRUM_PIECES.map((piece) => {
              const custom = draft.customSamples[piece.id];
              return (
                <div
                  key={piece.id}
                  className="p-4 rounded-xl bg-[#08080A] border border-white/10 flex items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <p className="font-semibold text-white">{piece.label}</p>
                    <p className="text-zinc-400 mt-0.5">
                      {custom ? `Custom: ${custom.name}` : 'Motor Web Audio padrão'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        drumEngine.unlock();
                        drumEngine.trigger(piece.id);
                      }}
                      className="px-2.5 py-1.5 rounded bg-white/10 text-white cursor-pointer"
                    >
                      Testar
                    </button>
                    <label className="px-2.5 py-1.5 rounded bg-[#D4AF37] text-[#08080A] font-semibold cursor-pointer">
                      Enviar
                      <input
                        type="file"
                        accept="audio/*"
                        className="hidden"
                        onChange={(e) => handleAudioFileUpload(piece.id, e)}
                      />
                    </label>
                    {custom && (
                      <button
                        type="button"
                        onClick={() => {
                          drumEngine.clearCustomSample(piece.id);
                          const nextSamples = { ...draft.customSamples };
                          delete nextSamples[piece.id];
                          void persistDraft({ ...draft, customSamples: nextSamples }, 'Som restaurado.');
                        }}
                        className="p-1.5 text-red-400 cursor-pointer"
                        title="Restaurar som padrão"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 6: QUESTIONS */}
      {tab === 'questions' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-white/10 bg-[#111216] p-6 space-y-4">
            <h2 className="font-display text-xl font-semibold text-white">
              Criar Pergunta no Quiz do Baterista
            </h2>
            <div className="grid sm:grid-cols-2 gap-3 text-xs">
              <select
                value={newQuizQ.category}
                onChange={(e) => setNewQuizQ({ ...newQuizQ, category: e.target.value as QuizCategory })}
                className="bg-[#08080A] border border-white/15 rounded-lg px-3 py-2 text-white"
              >
                {QUIZ_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <select
                value={newQuizQ.difficulty}
                onChange={(e) =>
                  setNewQuizQ({ ...newQuizQ, difficulty: e.target.value as 'Fácil' | 'Médio' | 'Difícil' })
                }
                className="bg-[#08080A] border border-white/15 rounded-lg px-3 py-2 text-white"
              >
                <option value="Fácil">Fácil</option>
                <option value="Médio">Médio</option>
                <option value="Difícil">Difícil</option>
              </select>
              <input
                placeholder="Enunciado da pergunta"
                value={newQuizQ.question}
                onChange={(e) => setNewQuizQ({ ...newQuizQ, question: e.target.value })}
                className="sm:col-span-2 bg-[#08080A] border border-white/15 rounded-lg px-3 py-2 text-white"
              />
              <input
                placeholder="Opção A"
                value={newQuizQ.opt0}
                onChange={(e) => setNewQuizQ({ ...newQuizQ, opt0: e.target.value })}
                className="bg-[#08080A] border border-white/15 rounded-lg px-3 py-2 text-white"
              />
              <input
                placeholder="Opção B"
                value={newQuizQ.opt1}
                onChange={(e) => setNewQuizQ({ ...newQuizQ, opt1: e.target.value })}
                className="bg-[#08080A] border border-white/15 rounded-lg px-3 py-2 text-white"
              />
              <input
                placeholder="Opção C"
                value={newQuizQ.opt2}
                onChange={(e) => setNewQuizQ({ ...newQuizQ, opt2: e.target.value })}
                className="bg-[#08080A] border border-white/15 rounded-lg px-3 py-2 text-white"
              />
              <input
                placeholder="Opção D"
                value={newQuizQ.opt3}
                onChange={(e) => setNewQuizQ({ ...newQuizQ, opt3: e.target.value })}
                className="bg-[#08080A] border border-white/15 rounded-lg px-3 py-2 text-white"
              />
              <select
                value={newQuizQ.correctIndex}
                onChange={(e) => setNewQuizQ({ ...newQuizQ, correctIndex: Number(e.target.value) })}
                className="bg-[#08080A] border border-white/15 rounded-lg px-3 py-2 text-white"
              >
                <option value={0}>Correta: Opção A</option>
                <option value={1}>Correta: Opção B</option>
                <option value={2}>Correta: Opção C</option>
                <option value={3}>Correta: Opção D</option>
              </select>
              <input
                placeholder="Explicação técnica após a resposta"
                value={newQuizQ.explanation}
                onChange={(e) => setNewQuizQ({ ...newQuizQ, explanation: e.target.value })}
                className="bg-[#08080A] border border-white/15 rounded-lg px-3 py-2 text-white"
              />
            </div>
            <button
              type="button"
              onClick={() => {
                if (!newQuizQ.question || !newQuizQ.opt0 || !newQuizQ.opt1) return;
                const q = {
                  id: `q-custom-${Date.now()}`,
                  category: newQuizQ.category,
                  difficulty: newQuizQ.difficulty,
                  question: newQuizQ.question,
                  options: [newQuizQ.opt0, newQuizQ.opt1, newQuizQ.opt2 || 'Nenhuma das anteriores', newQuizQ.opt3 || 'Todas as anteriores'],
                  correctIndex: newQuizQ.correctIndex,
                  explanation: newQuizQ.explanation || 'Informação técnica cadastrada pelo administrador.',
                };
                void persistDraft({ ...draft, quizQuestions: [q, ...draft.quizQuestions] }, 'Pergunta adicionada.');
                setNewQuizQ({ ...newQuizQ, question: '', opt0: '', opt1: '', opt2: '', opt3: '', explanation: '' });
              }}
              className="px-4 py-2 rounded-lg bg-[#D4AF37] text-[#08080A] text-xs font-semibold cursor-pointer"
            >
              Salvar Pergunta
            </button>
          </div>

          <div className="rounded-xl border border-white/10 bg-[#111216] divide-y divide-white/5">
            {draft.quizQuestions.map((q) => (
              <div key={q.id} className="p-4 flex items-center justify-between gap-4 text-xs">
                <div>
                  <p className="font-semibold text-white">{q.question}</p>
                  <p className="text-zinc-400 mt-0.5">{q.category} · {q.difficulty}</p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    persistDraft(
                      { ...draft, quizQuestions: draft.quizQuestions.filter((x) => x.id !== q.id) },
                      'Pergunta removida.'
                    )
                  }
                  className="p-1.5 text-red-400 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 7: CHALLENGES & PROMO CAMPAIGNS */}
      {tab === 'campaigns' && (
        <div className="grid lg:grid-cols-2 gap-6">
          <div className="rounded-xl border border-white/10 bg-[#111216] p-6 space-y-4">
            <h2 className="font-display text-xl font-semibold text-white">
              Campanhas Promocionais e Cupons Autorizados
            </h2>
            <p className="text-xs text-zinc-400">
              Cupons nunca são gerados automaticamente. Somente campanhas autorizadas e ativadas aqui aparecem aos jogadores.
            </p>
            <div className="space-y-2.5 text-xs">
              <input
                placeholder="Título da campanha"
                value={newCampaign.title}
                onChange={(e) => setNewCampaign({ ...newCampaign, title: e.target.value })}
                className="w-full bg-[#08080A] border border-white/15 rounded-lg px-3 py-2 text-white"
              />
              <input
                placeholder="Descrição da premiação ou desconto"
                value={newCampaign.description}
                onChange={(e) => setNewCampaign({ ...newCampaign, description: e.target.value })}
                className="w-full bg-[#08080A] border border-white/15 rounded-lg px-3 py-2 text-white"
              />
              <div className="grid grid-cols-3 gap-2">
                <input
                  placeholder="Código do cupom"
                  value={newCampaign.couponCode}
                  onChange={(e) => setNewCampaign({ ...newCampaign, couponCode: e.target.value })}
                  className="bg-[#08080A] border border-white/15 rounded-lg px-3 py-2 text-white"
                />
                <input
                  placeholder="Validade"
                  value={newCampaign.validUntil}
                  onChange={(e) => setNewCampaign({ ...newCampaign, validUntil: e.target.value })}
                  className="bg-[#08080A] border border-white/15 rounded-lg px-3 py-2 text-white"
                />
                <input
                  type="number"
                  min={1}
                  placeholder="Nível mín."
                  value={newCampaign.minLevel}
                  onChange={(e) => setNewCampaign({ ...newCampaign, minLevel: Number(e.target.value) })}
                  className="bg-[#08080A] border border-white/15 rounded-lg px-3 py-2 text-white"
                />
              </div>
              <input
                placeholder="Regras e condições"
                value={newCampaign.rules}
                onChange={(e) => setNewCampaign({ ...newCampaign, rules: e.target.value })}
                className="w-full bg-[#08080A] border border-white/15 rounded-lg px-3 py-2 text-white"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newCampaign.title) return;
                  const camp = {
                    id: `camp-${Date.now()}`,
                    ...newCampaign,
                    active: true,
                  };
                  void persistDraft({ ...draft, campaigns: [camp, ...draft.campaigns] }, 'Campanha autorizada e publicada.');
                  setNewCampaign({ title: '', description: '', couponCode: '', rules: '', validUntil: '2026-12-31', minLevel: 1 });
                }}
                className="px-4 py-2 rounded-lg bg-[#D4AF37] text-[#08080A] font-semibold cursor-pointer"
              >
                Autorizar Campanha
              </button>
            </div>

            <div className="space-y-2 pt-2">
              {draft.campaigns.map((c) => (
                <div key={c.id} className="p-3 rounded-lg bg-[#08080A] border border-white/10 flex items-center justify-between text-xs">
                  <div>
                    <p className="font-semibold text-white">{c.title}</p>
                    <p className="text-zinc-400">{c.couponCode || 'Sem código'} · Nível {c.minLevel}+ · {c.validUntil}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      persistDraft({ ...draft, campaigns: draft.campaigns.filter((x) => x.id !== c.id) }, 'Campanha removida.')
                    }
                    className="p-1.5 text-red-400 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-[#111216] p-6 space-y-4">
            <h2 className="font-display text-xl font-semibold text-white">
              Criar Desafios para Jogadores
            </h2>
            <div className="space-y-2.5 text-xs">
              <input
                placeholder="Título do desafio"
                value={newChallenge.title}
                onChange={(e) => setNewChallenge({ ...newChallenge, title: e.target.value })}
                className="w-full bg-[#08080A] border border-white/15 rounded-lg px-3 py-2 text-white"
              />
              <input
                placeholder="Descrição"
                value={newChallenge.description}
                onChange={(e) => setNewChallenge({ ...newChallenge, description: e.target.value })}
                className="w-full bg-[#08080A] border border-white/15 rounded-lg px-3 py-2 text-white"
              />
              <div className="grid grid-cols-3 gap-2">
                <select
                  value={newChallenge.period}
                  onChange={(e) => setNewChallenge({ ...newChallenge, period: e.target.value as 'Diário' | 'Semanal' })}
                  className="bg-[#08080A] border border-white/15 rounded-lg px-3 py-2 text-white"
                >
                  <option value="Diário">Diário</option>
                  <option value="Semanal">Semanal</option>
                </select>
                <input
                  type="number"
                  placeholder="Meta"
                  value={newChallenge.targetValue}
                  onChange={(e) => setNewChallenge({ ...newChallenge, targetValue: Number(e.target.value) })}
                  className="bg-[#08080A] border border-white/15 rounded-lg px-3 py-2 text-white"
                />
                <input
                  type="number"
                  placeholder="XP"
                  value={newChallenge.rewardXp}
                  onChange={(e) => setNewChallenge({ ...newChallenge, rewardXp: Number(e.target.value) })}
                  className="bg-[#08080A] border border-white/15 rounded-lg px-3 py-2 text-white"
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  if (!newChallenge.title) return;
                  const ch = { id: `ch-${Date.now()}`, ...newChallenge };
                  void persistDraft({ ...draft, challenges: [ch, ...draft.challenges] }, 'Desafio adicionado.');
                  setNewChallenge({ ...newChallenge, title: '', description: '' });
                }}
                className="px-4 py-2 rounded-lg bg-[#D4AF37] text-[#08080A] font-semibold cursor-pointer"
              >
                Adicionar Desafio
              </button>
            </div>
            <div className="space-y-2 pt-2">
              {draft.challenges.map((c) => (
                <div key={c.id} className="p-3 rounded-lg bg-[#08080A] border border-white/10 flex items-center justify-between text-xs">
                  <div>
                    <p className="font-semibold text-white">{c.title}</p>
                    <p className="text-zinc-400">{c.period} · Meta {c.targetValue} · +{c.rewardXp} XP</p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      persistDraft({ ...draft, challenges: draft.challenges.filter((x) => x.id !== c.id) }, 'Desafio removido.')
                    }
                    className="p-1.5 text-red-400 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 7B: CHAMPIONSHIPS */}
      {tab === 'championships' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-white/10 bg-[#111216] p-6 space-y-4">
            <h2 className="font-display text-xl font-semibold text-white">
              Criar Campeonato JM DRUMS ABC
            </h2>
            <div className="grid sm:grid-cols-2 gap-3 text-xs">
              <input
                placeholder="Título do campeonato"
                value={newChamp.title}
                onChange={(e) => setNewChamp({ ...newChamp, title: e.target.value })}
                className="bg-[#08080A] border border-white/15 rounded-lg px-3 py-2 text-white"
              />
              <input
                placeholder="Descrição curta"
                value={newChamp.description}
                onChange={(e) => setNewChamp({ ...newChamp, description: e.target.value })}
                className="bg-[#08080A] border border-white/15 rounded-lg px-3 py-2 text-white"
              />
              <input
                type="date"
                value={newChamp.startDate}
                onChange={(e) => setNewChamp({ ...newChamp, startDate: e.target.value })}
                className="bg-[#08080A] border border-white/15 rounded-lg px-3 py-2 text-white"
              />
              <input
                type="date"
                value={newChamp.endDate}
                onChange={(e) => setNewChamp({ ...newChamp, endDate: e.target.value })}
                className="bg-[#08080A] border border-white/15 rounded-lg px-3 py-2 text-white"
              />
              <select
                value={newChamp.style}
                onChange={(e) => setNewChamp({ ...newChamp, style: e.target.value as MusicStyle })}
                className="bg-[#08080A] border border-white/15 rounded-lg px-3 py-2 text-white"
              >
                {RHYTHM_TRACKS.map((t) => (
                  <option key={t.style} value={t.style}>{t.style}</option>
                ))}
              </select>
              <select
                value={newChamp.difficulty}
                onChange={(e) => setNewChamp({ ...newChamp, difficulty: e.target.value as DifficultyLevel })}
                className="bg-[#08080A] border border-white/15 rounded-lg px-3 py-2 text-white"
              >
                {(Object.keys(DIFFICULTY_CONFIG) as DifficultyLevel[]).map((lvl) => (
                  <option key={lvl} value={lvl}>{DIFFICULTY_CONFIG[lvl].label}</option>
                ))}
              </select>
              <input
                placeholder="Regulamento do torneio"
                value={newChamp.rules}
                onChange={(e) => setNewChamp({ ...newChamp, rules: e.target.value })}
                className="sm:col-span-2 bg-[#08080A] border border-white/15 rounded-lg px-3 py-2 text-white"
              />
              <input
                placeholder="Premiação (somente se autorizada pela administração)"
                value={newChamp.prizeDescription}
                onChange={(e) => setNewChamp({ ...newChamp, prizeDescription: e.target.value })}
                className="sm:col-span-2 bg-[#08080A] border border-white/15 rounded-lg px-3 py-2 text-white"
              />
              <label className="sm:col-span-2 flex items-center gap-2 text-zinc-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={newChamp.prizeAuthorized}
                  onChange={(e) => setNewChamp({ ...newChamp, prizeAuthorized: e.target.checked })}
                  className="accent-[#D4AF37]"
                />
                <span>Autorizo oficialmente a exibição e entrega desta premiação</span>
              </label>
            </div>
            <button
              type="button"
              onClick={() => {
                if (!newChamp.title) return;
                const item: Championship = {
                  id: `champ-${Date.now()}`,
                  title: newChamp.title,
                  description: newChamp.description || 'Torneio oficial JM DRUMS ABC.',
                  rules: newChamp.rules || 'Válida a maior pontuação verificada dentro do prazo oficial.',
                  startDate: newChamp.startDate,
                  endDate: newChamp.endDate,
                  style: newChamp.style,
                  difficulty: newChamp.difficulty,
                  prizeDescription: newChamp.prizeDescription || 'Certificado Digital Oficial.',
                  prizeAuthorized: newChamp.prizeAuthorized,
                  active: true,
                };
                void persistDraft(
                  { ...draft, championships: [item, ...(draft.championships || [])] },
                  'Campeonato criado e publicado.'
                );
                setNewChamp({ ...newChamp, title: '', description: '', rules: '', prizeDescription: '', prizeAuthorized: false });
              }}
              className="px-4 py-2 rounded-lg bg-[#D4AF37] text-[#08080A] text-xs font-semibold cursor-pointer"
            >
              Publicar Campeonato
            </button>
          </div>

          <div className="rounded-xl border border-white/10 bg-[#111216] divide-y divide-white/5">
            {(draft.championships || []).map((c) => (
              <div key={c.id} className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div>
                  <p className="font-semibold text-white">{c.title}</p>
                  <p className="text-zinc-400">
                    {c.startDate} até {c.endDate} · {c.style} ({DIFFICULTY_CONFIG[c.difficulty].label}) ·{' '}
                    {c.active ? 'Ativo' : 'Encerrado'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      persistDraft(
                        {
                          ...draft,
                          championships: draft.championships.map((x) =>
                            x.id === c.id ? { ...x, active: !x.active } : x
                          ),
                        },
                        'Status do campeonato atualizado.'
                      )
                    }
                    className="px-2.5 py-1.5 rounded bg-white/10 text-zinc-200 cursor-pointer"
                  >
                    {c.active ? 'Encerrar' : 'Reativar'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      persistDraft(
                        { ...draft, championships: draft.championships.filter((x) => x.id !== c.id) },
                        'Campeonato removido.'
                      )
                    }
                    className="p-1.5 text-red-400 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 8: RANKING MODERATION */}
      {tab === 'rankings' && (
        <div className="rounded-xl border border-white/10 bg-[#111216] p-6 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <h2 className="font-display text-xl font-semibold text-white">
              Gerenciamento do Ranking ({rankings.length})
            </h2>
            <button
              type="button"
              onClick={() => onResetRankings(adminToken)}
              className="px-3 py-1.5 rounded-lg bg-red-950/60 border border-red-500/40 text-red-300 text-xs font-semibold cursor-pointer"
            >
              Zerar Ranking
            </button>
          </div>
          <div className="divide-y divide-white/5">
            {rankings.map((r) => (
              <div key={r.id} className="py-3 flex items-center justify-between gap-4 text-xs">
                <div>
                  <span className="font-semibold text-white">{r.nickname}</span>
                  <span className="text-zinc-400 ml-2">
                    · {r.detail} · {r.score.toLocaleString('pt-BR')} pts ({r.accuracy}%)
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteRanking(r.id, adminToken)}
                  className="p-1.5 text-red-400 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
