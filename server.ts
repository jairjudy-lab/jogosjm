import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import type { ServerStore } from './server/securityHelpers.ts';
import {
  assertSafePublicHttpsUrl,
  checkRateLimit,
  hashPassword,
  isProductionEnvironment,
  parseJsonCatalogFeedResponse,
  sanitizeText,
  signToken,
  validateRankingSubmission,
  verifyAdminPasscodeAgainstEnv,
  verifyPassword,
  verifyToken,
} from './server/securityHelpers.ts';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const ROOT_DIR = process.cwd();
const DATA_DIR = path.resolve(ROOT_DIR, 'data');
const DATA_FILE = path.resolve(DATA_DIR, 'store.json');

// Verify path confinement inside ROOT_DIR
if (!DATA_FILE.startsWith(DATA_DIR + path.sep)) {
  throw new Error('Invalid storage path configuration.');
}

function ensureStoreDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function readStore(): ServerStore {
  ensureStoreDir();
  if (!fs.existsSync(DATA_FILE)) {
    const initial: ServerStore = {
      adminAuth: null,
      appData: null,
      rankings: [],
      stats: { totalVisits: 0, totalGamesSubmitted: 0, lastVisitAt: null },
    };
    fs.writeFileSync(DATA_FILE, JSON.stringify(initial, null, 2), 'utf8');
    return initial;
  }
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<ServerStore>;
    return {
      adminAuth: parsed.adminAuth ?? null,
      appData: parsed.appData ?? null,
      rankings: Array.isArray(parsed.rankings) ? parsed.rankings : [],
      stats: parsed.stats ?? { totalVisits: 0, totalGamesSubmitted: 0, lastVisitAt: null },
    };
  } catch {
    return {
      adminAuth: null,
      appData: null,
      rankings: [],
      stats: { totalVisits: 0, totalGamesSubmitted: 0, lastVisitAt: null },
    };
  }
}

function writeStore(store: ServerStore) {
  try {
    ensureStoreDir();
    fs.writeFileSync(DATA_FILE, JSON.stringify(store, null, 2), 'utf8');
  } catch (err) {
    console.warn('Could not persist store file:', err);
  }
}

function getClientIp(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) {
    return fwd.split(',')[0].trim();
  }
  return req.ip || 'unknown';
}

function requireAdmin(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Autenticação administrativa necessária.' });
    return;
  }
  const token = authHeader.slice(7).trim();
  if (!verifyToken(token)) {
    res.status(403).json({ error: 'Sessão administrativa inválida ou expirada.' });
    return;
  }
  next();
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '6mb' }));

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Public app data & rankings
  app.get('/api/bootstrap', (_req, res) => {
    const store = readStore();
    res.json({
      appData: store.appData,
      rankings: store.rankings.slice(0, 100),
      serverAvailable: true,
      persistenceMode: 'file-local',
    });
  });

  app.post('/api/stats/visit', (req, res) => {
    if (!checkRateLimit(`visit:${getClientIp(req)}`, 30, 60_000)) {
      res.status(429).json({ error: 'Limite de requisições excedido.' });
      return;
    }
    const store = readStore();
    store.stats.totalVisits += 1;
    store.stats.lastVisitAt = new Date().toISOString();
    writeStore(store);
    res.json({ ok: true });
  });

  app.get('/api/rankings', (_req, res) => {
    const store = readStore();
    res.json({ rankings: store.rankings.slice(0, 100) });
  });

  // Server-validated ranking submission with anti-manipulation bounds
  app.post('/api/rankings', (req, res) => {
    if (!checkRateLimit(`rank:${getClientIp(req)}`, 25, 60_000)) {
      res.status(429).json({ error: 'Aguarde alguns segundos antes de enviar nova pontuação.' });
      return;
    }

    const validation = validateRankingSubmission(req.body as Record<string, unknown>);
    if (!validation.ok) {
      res.status(validation.status).json({ error: validation.error });
      return;
    }

    const store = readStore();
    store.rankings = [validation.entry, ...store.rankings]
      .sort((a, b) => b.score - a.score)
      .slice(0, 200);
    store.stats.totalGamesSubmitted += 1;
    writeStore(store);

    res.status(201).json({ entry: validation.entry, rankings: store.rankings.slice(0, 100) });
  });

  // Admin authentication status
  app.get('/api/admin/status', (_req, res) => {
    const store = readStore();
    const envPass = (process.env.ADMIN_PASSCODE || '').trim();
    const prod = isProductionEnvironment();
    const adminLocked = prod && !envPass;
    const needsSetup = !prod && !envPass && !store.adminAuth;
    res.json({
      needsSetup,
      envConfigured: Boolean(envPass),
      adminLocked,
      persistenceMode: 'file-local',
    });
  });

  // One-time initial admin password claim (dev only when ADMIN_PASSCODE env var is unset)
  app.post('/api/admin/claim', (req, res) => {
    if (!checkRateLimit(`claim:${getClientIp(req)}`, 5, 15 * 60_000)) {
      res.status(429).json({ error: 'Muitas tentativas. Tente novamente mais tarde.' });
      return;
    }
    if (isProductionEnvironment()) {
      res.status(403).json({
        error: 'Em produção, defina ADMIN_PASSCODE nas variáveis de ambiente para habilitar o Painel Administrativo.',
      });
      return;
    }
    const envPass = (process.env.ADMIN_PASSCODE || '').trim();
    if (envPass) {
      res.status(403).json({ error: 'ADMIN_PASSCODE já está configurado nas variáveis de ambiente.' });
      return;
    }
    const store = readStore();
    if (store.adminAuth) {
      res.status(409).json({ error: 'Administrador inicial já foi configurado.' });
      return;
    }
    const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({ error: 'A senha administrativa deve ter entre 6 e 128 caracteres.' });
      return;
    }
    store.adminAuth = hashPassword(password);
    writeStore(store);
    const token = signToken({ role: 'admin', exp: Date.now() + 8 * 60 * 60 * 1000 });
    res.json({ token });
  });

  // Admin login
  app.post('/api/admin/login', (req, res) => {
    if (!checkRateLimit(`login:${getClientIp(req)}`, 10, 15 * 60_000)) {
      res.status(429).json({ error: 'Muitas tentativas de login. Aguarde 15 minutos.' });
      return;
    }
    const envPass = (process.env.ADMIN_PASSCODE || '').trim();
    if (isProductionEnvironment() && !envPass) {
      res.status(503).json({
        error: 'Acesso administrativo bloqueado em produção: configure ADMIN_PASSCODE nas variáveis de ambiente.',
      });
      return;
    }
    const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';
    if (!password) {
      res.status(400).json({ error: 'Informe a senha administrativa.' });
      return;
    }

    if (envPass) {
      if (!verifyAdminPasscodeAgainstEnv(password)) {
        res.status(401).json({ error: 'Senha administrativa incorreta.' });
        return;
      }
      const token = signToken({ role: 'admin', exp: Date.now() + 8 * 60 * 60 * 1000 });
      res.json({ token });
      return;
    }

    const store = readStore();
    if (!store.adminAuth) {
      res.status(412).json({ error: 'Configure a senha inicial do administrador.' });
      return;
    }
    if (!verifyPassword(password, store.adminAuth)) {
      res.status(401).json({ error: 'Senha administrativa incorreta.' });
      return;
    }
    const token = signToken({ role: 'admin', exp: Date.now() + 8 * 60 * 60 * 1000 });
    res.json({ token });
  });

  // Admin protected endpoints
  app.get('/api/admin/stats', requireAdmin, (_req, res) => {
    const store = readStore();
    res.json({
      stats: store.stats,
      rankingsCount: store.rankings.length,
    });
  });

  app.put('/api/admin/data', requireAdmin, (req, res) => {
    const appData = req.body?.appData;
    if (!appData || typeof appData !== 'object') {
      res.status(400).json({ error: 'Dados inválidos.' });
      return;
    }
    const store = readStore();
    store.appData = appData as Record<string, unknown>;
    writeStore(store);
    res.json({ ok: true });
  });

  app.post('/api/admin/catalog-sync', requireAdmin, async (req, res) => {
    const feedUrl = typeof req.body?.feedUrl === 'string' ? req.body.feedUrl : '';
    if (!feedUrl.trim()) {
      res.status(400).json({ error: 'Informe a URL HTTPS do feed JSON do catálogo.' });
      return;
    }
    try {
      const safeUrl = await assertSafePublicHttpsUrl(feedUrl);
      const upstream = await fetch(safeUrl.toString(), {
        method: 'GET',
        headers: { Accept: 'application/json' },
        redirect: 'error',
        signal: AbortSignal.timeout(8000),
      });
      if (!upstream.ok) {
        res.status(502).json({ error: `O catálogo retornou status ${upstream.status}.` });
        return;
      }
      const products = await parseJsonCatalogFeedResponse(upstream);
      if (products.length === 0) {
        res.status(422).json({ error: 'Nenhum produto válido encontrado no JSON informado.' });
        return;
      }
      res.json({ products });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Erro ao sincronizar catálogo.';
      res.status(400).json({ error: message });
    }
  });

  app.delete('/api/admin/rankings/:id', requireAdmin, (req, res) => {
    const id = sanitizeText(req.params.id, 64);
    const store = readStore();
    store.rankings = store.rankings.filter((r) => r.id !== id);
    writeStore(store);
    res.json({ rankings: store.rankings.slice(0, 100) });
  });

  app.post('/api/admin/rankings/reset', requireAdmin, (_req, res) => {
    const store = readStore();
    store.rankings = [];
    writeStore(store);
    res.json({ rankings: [] });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(ROOT_DIR, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`JM DRUMS CHALLENGE server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
