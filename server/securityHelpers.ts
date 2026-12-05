import crypto from 'crypto';
import dns from 'dns/promises';
import net from 'net';

export interface AdminAuthRecord {
  salt: string;
  hash: string;
}

export interface ServerRankingRecord {
  id: string;
  nickname: string;
  score: number;
  mode: string;
  detail: string;
  accuracy: number;
  maxCombo: number;
  stars?: number;
  championshipId?: string;
  createdAt: string;
  verifiedServer: boolean;
}

export interface ServerStore {
  adminAuth: AdminAuthRecord | null;
  appData: Record<string, unknown> | null;
  rankings: ServerRankingRecord[];
  stats: {
    totalVisits: number;
    totalGamesSubmitted: number;
    lastVisitAt: string | null;
  };
}

let processFallbackSecret: string | null = null;

export function getSessionSecret(): string {
  const envSecret = (process.env.SESSION_SECRET || '').trim();
  if (envSecret.length >= 16) return envSecret;
  if (!processFallbackSecret) {
    processFallbackSecret = crypto.randomBytes(32).toString('hex');
  }
  return processFallbackSecret;
}

export function isProductionEnvironment(): boolean {
  return (
    process.env.NETLIFY === 'true' ||
    process.env.CONTEXT === 'production' ||
    process.env.NODE_ENV === 'production'
  );
}

export function hashPassword(password: string, salt?: string): AdminAuthRecord {
  const actualSalt = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, actualSalt, 64).toString('hex');
  return { salt: actualSalt, hash: derived };
}

export function verifyPassword(password: string, record: AdminAuthRecord): boolean {
  const derived = crypto.scryptSync(password, record.salt, 64);
  const storedBuf = Buffer.from(record.hash, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

export function signToken(payload: { role: 'admin'; exp: number }): string {
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyToken(token: string): boolean {
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return false;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as {
      role?: string;
      exp?: number;
    };
    return parsed.role === 'admin' && typeof parsed.exp === 'number' && parsed.exp > Date.now();
  } catch {
    return false;
  }
}

export function verifyAdminPasscodeAgainstEnv(password: string): boolean {
  const envPass = (process.env.ADMIN_PASSCODE || '').trim();
  if (!envPass) return false;
  const a = crypto.createHash('sha256').update(password).digest();
  const b = crypto.createHash('sha256').update(envPass).digest();
  return crypto.timingSafeEqual(a, b);
}

export function sanitizeText(input: unknown, maxLen: number): string {
  if (typeof input !== 'string') return '';
  return input.replace(/[<>]/g, '').trim().slice(0, maxLen);
}

export function sanitizePublicMediaUrl(input: unknown): string {
  if (typeof input !== 'string') return '';
  const trimmed = input.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/src/') || trimmed.startsWith('/assets/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return '';
  }
  return '';
}

const rateBuckets = new Map<string, number[]>();

export function checkRateLimit(
  bucketKey: string,
  maxRequests: number,
  windowMs: number
): boolean {
  const now = Date.now();
  const cutoff = now - windowMs;
  const prev = rateBuckets.get(bucketKey) || [];
  const active = prev.filter((ts) => ts > cutoff);
  if (active.length >= maxRequests) {
    rateBuckets.set(bucketKey, active);
    return false;
  }
  active.push(now);
  rateBuckets.set(bucketKey, active);
  if (rateBuckets.size > 2000) {
    for (const [k, list] of rateBuckets.entries()) {
      if (list.every((t) => t <= cutoff)) rateBuckets.delete(k);
    }
  }
  return true;
}

const DIFFICULTY_MAX_BONUS: Record<string, number> = {
  iniciante: 1.0,
  intermediario: 1.25,
  avancado: 1.5,
  profissional: 1.8,
  lenda: 2.2,
};

export function validateRankingSubmission(
  body: Record<string, unknown>
):
  | { ok: true; entry: ServerRankingRecord }
  | { ok: false; status: number; error: string } {
  const nickname = sanitizeText(body?.nickname, 32);
  const mode = sanitizeText(body?.mode, 32);
  const detail = sanitizeText(body?.detail, 80);
  const score = Number(body?.score);
  const accuracy = Number(body?.accuracy);
  const maxCombo = Number(body?.maxCombo);
  const starsRaw = body?.stars !== undefined ? Number(body.stars) : undefined;
  const totalNotesRaw = body?.totalNotes !== undefined ? Number(body.totalNotes) : undefined;
  const difficulty = sanitizeText(body?.difficulty, 24);
  const championshipId = sanitizeText(body?.championshipId, 64).replace(/[^a-zA-Z0-9_-]/g, '');

  const allowedModes = [
    'Desafio Rítmico',
    'Campeonato',
    'Adivinhe a Bateria',
    'Quiz do Baterista',
  ];

  if (!nickname || nickname.length < 2) {
    return { ok: false, status: 400, error: 'Informe um apelido válido (mínimo 2 caracteres).' };
  }
  if (!allowedModes.includes(mode)) {
    return { ok: false, status: 400, error: 'Modo de jogo inválido.' };
  }
  if (!Number.isFinite(score) || score < 0 || score > 250000) {
    return { ok: false, status: 400, error: 'Pontuação fora dos limites válidos.' };
  }
  if (!Number.isFinite(accuracy) || accuracy < 0 || accuracy > 100) {
    return { ok: false, status: 400, error: 'Precisão inválida.' };
  }
  if (!Number.isFinite(maxCombo) || maxCombo < 0 || maxCombo > 3000) {
    return { ok: false, status: 400, error: 'Combo inválido.' };
  }

  let validatedStars: number | undefined;
  if (starsRaw !== undefined) {
    if (!Number.isFinite(starsRaw) || starsRaw < 1 || starsRaw > 5) {
      return { ok: false, status: 400, error: 'Classificação por estrelas inválida.' };
    }
    validatedStars = Math.round(starsRaw);
  }

  // Anti-manipulation ceiling verification
  if (mode === 'Adivinhe a Bateria' || mode === 'Quiz do Baterista') {
    if (score > 25000 || maxCombo > 100) {
      return { ok: false, status: 400, error: 'Pontuação incompatível com este modo.' };
    }
  } else if (totalNotesRaw !== undefined) {
    if (!Number.isFinite(totalNotesRaw) || totalNotesRaw < 1 || totalNotesRaw > 2500) {
      return { ok: false, status: 400, error: 'Total de notas inválido.' };
    }
    if (maxCombo > totalNotesRaw + 2) {
      return { ok: false, status: 400, error: 'Combo inconsistente com a quantidade de notas.' };
    }
    const diffBonus = DIFFICULTY_MAX_BONUS[difficulty] ?? 2.2;
    const mathematicalCap = Math.ceil(totalNotesRaw * 100 * 4 * diffBonus) + 500;
    if (score > mathematicalCap) {
      return { ok: false, status: 400, error: 'Pontuação excede o máximo matemático possível.' };
    }
  }

  const entry: ServerRankingRecord = {
    id: `rk-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    nickname,
    score: Math.round(score),
    mode,
    detail: detail || mode,
    accuracy: Math.round(accuracy),
    maxCombo: Math.round(maxCombo),
    ...(validatedStars !== undefined ? { stars: validatedStars } : {}),
    ...(championshipId ? { championshipId } : {}),
    createdAt: new Date().toISOString(),
    verifiedServer: true,
  };

  return { ok: true, entry };
}

function ipv4ToInt(ip: string): number | null {
  const parts = ip.split('.').map((n) => Number(n));
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return null;
  }
  return ((parts[0] << 24) | (parts[1] << 16) | (parts[2] << 8) | parts[3]) >>> 0;
}

function isPrivateOrReservedIp(ipRaw: string): boolean {
  const ip = ipRaw.trim().toLowerCase();
  if (net.isIPv4(ip)) {
    const val = ipv4ToInt(ip);
    if (val === null) return true;
    const inRange = (cidrStart: string, maskBits: number) => {
      const base = ipv4ToInt(cidrStart) ?? 0;
      const mask = maskBits === 0 ? 0 : (0xffffffff << (32 - maskBits)) >>> 0;
      return (val & mask) === (base & mask);
    };
    return (
      inRange('0.0.0.0', 8) ||
      inRange('10.0.0.0', 8) ||
      inRange('100.64.0.0', 10) ||
      inRange('127.0.0.0', 8) ||
      inRange('169.254.0.0', 16) ||
      inRange('172.16.0.0', 12) ||
      inRange('192.0.0.0', 24) ||
      inRange('192.168.0.0', 16) ||
      inRange('198.18.0.0', 15) ||
      inRange('224.0.0.0', 4) ||
      inRange('240.0.0.0', 4)
    );
  }
  if (net.isIPv6(ip)) {
    if (ip === '::' || ip === '::1') return true;
    if (ip.startsWith('fc') || ip.startsWith('fd')) return true; // ULA fc00::/7
    if (ip.startsWith('fe8') || ip.startsWith('fe9') || ip.startsWith('fea') || ip.startsWith('feb')) {
      return true; // Link-local fe80::/10
    }
    if (ip.startsWith('::ffff:')) {
      return isPrivateOrReservedIp(ip.slice(7));
    }
    return false;
  }
  return true;
}

export async function assertSafePublicHttpsUrl(rawUrl: string): Promise<URL> {
  const trimmed = rawUrl.trim();
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('URL do feed inválida.');
  }
  if (parsed.protocol !== 'https:') {
    throw new Error('Por segurança, o feed do catálogo deve usar protocolo HTTPS.');
  }
  if (parsed.username || parsed.password) {
    throw new Error('URL com credenciais embutidas não é permitida.');
  }
  const host = parsed.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    throw new Error('Endereços locais ou internos não são permitidos.');
  }
  if (net.isIP(host) && isPrivateOrReservedIp(host)) {
    throw new Error('Endereços IP privados ou reservados não são permitidos.');
  }

  let addresses: Array<{ address: string }>;
  try {
    addresses = await dns.lookup(host, { all: true });
  } catch {
    throw new Error('Não foi possível resolver o domínio do feed informado.');
  }
  if (!addresses || addresses.length === 0) {
    throw new Error('Domínio do feed sem resolução DNS válida.');
  }
  for (const addr of addresses) {
    if (isPrivateOrReservedIp(addr.address)) {
      throw new Error('Destino DNS bloqueado por política de rede privada.');
    }
  }
  return parsed;
}

const ALLOWED_CATALOG_CATEGORIES = new Set([
  'Baterias Acústicas',
  'Baterias Eletrônicas',
  'Caixas',
  'Pratos',
  'Ferragens',
  'Peles',
  'Acessórios',
  'Baterias Vintage e Raridades',
]);

export function sanitizeSyncedCatalogItems(payload: unknown): Array<Record<string, unknown>> {
  let rawList: unknown[] = [];
  if (Array.isArray(payload)) {
    rawList = payload;
  } else if (payload && typeof payload === 'object') {
    const obj = payload as Record<string, unknown>;
    if (Array.isArray(obj.products)) rawList = obj.products;
    else if (Array.isArray(obj.items)) rawList = obj.items;
    else if (Array.isArray(obj.data)) rawList = obj.data;
  }

  const normalized: Array<Record<string, unknown>> = [];
  for (let i = 0; i < Math.min(rawList.length, 100); i++) {
    const item = rawList[i];
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const name = sanitizeText(rec.name ?? rec.title ?? rec.model, 120);
    const brand = sanitizeText(rec.brand ?? rec.marca ?? 'JM DRUMS ABC', 60);
    if (!name || !brand) continue;

    const rawCategory = sanitizeText(rec.category ?? rec.categoria, 60);
    const category = ALLOWED_CATALOG_CATEGORIES.has(rawCategory)
      ? rawCategory
      : 'Baterias Acústicas';

    const priceLabel = sanitizeText(rec.priceLabel ?? rec.price, 60);
    const availabilityLabel =
      sanitizeText(rec.availabilityLabel ?? rec.availability, 80) ||
      'Consultar disponibilidade no catálogo oficial';

    normalized.push({
      id: `sync-${Date.now()}-${i}`,
      name,
      brand,
      category,
      description:
        sanitizeText(rec.description ?? rec.descricao, 400) ||
        'Instrumento sincronizado do catálogo oficial JM DRUMS ABC.',
      specs: sanitizeText(rec.specs ?? rec.specifications ?? rec.especificacoes, 240),
      ...(priceLabel ? { priceLabel } : {}),
      availabilityLabel,
      imageUrl: sanitizePublicMediaUrl(rec.imageUrl ?? rec.image ?? rec.photo),
      productUrl: sanitizePublicMediaUrl(rec.productUrl ?? rec.url ?? rec.link),
      accentHex: '#D4AF37',
    });
  }
  return normalized;
}

export async function parseJsonCatalogFeedResponse(
  upstream: globalThis.Response
): Promise<Array<Record<string, unknown>>> {
  const ct = (upstream.headers.get('content-type') || '').toLowerCase();
  if (ct.includes('text/html')) {
    throw new Error(
      'A URL informada retornou uma página HTML em vez de dados JSON. Informe o endereço direto de um endpoint/arquivo JSON.'
    );
  }
  if (ct && !ct.includes('json') && !ct.includes('text/plain')) {
    throw new Error(`Formato incompatível retornado pelo catálogo (${ct}). Esperado JSON.`);
  }
  const rawText = await upstream.text();
  if (rawText.length > 2_000_000) {
    throw new Error('Arquivo JSON do catálogo excede o limite de 2 MB.');
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('Conteúdo retornado pela URL não é um JSON válido.');
  }
  return sanitizeSyncedCatalogItems(parsed);
}
