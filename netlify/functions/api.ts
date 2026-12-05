import fs from 'fs';
import path from 'path';
import type { ServerStore } from '../../server/securityHelpers.ts';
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
} from '../../server/securityHelpers.ts';

const TMP_STORE_FILE = path.resolve('/tmp', 'jm-drums-store.json');

function readStore(): ServerStore {
  try {
    if (!fs.existsSync(TMP_STORE_FILE)) {
      const initial: ServerStore = {
        adminAuth: null,
        appData: null,
        rankings: [],
        stats: { totalVisits: 0, totalGamesSubmitted: 0, lastVisitAt: null },
      };
      fs.writeFileSync(TMP_STORE_FILE, JSON.stringify(initial), 'utf8');
      return initial;
    }
    const parsed = JSON.parse(fs.readFileSync(TMP_STORE_FILE, 'utf8')) as Partial<ServerStore>;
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

function writeStore(store: ServerStore): void {
  try {
    fs.writeFileSync(TMP_STORE_FILE, JSON.stringify(store), 'utf8');
  } catch {
    // Ignore ephemeral disk write constraints
  }
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
    },
  });
}

function getClientIp(req: Request): string {
  const fwd = req.headers.get('x-nf-client-connection-ip') || req.headers.get('x-forwarded-for');
  if (fwd) return fwd.split(',')[0].trim();
  return 'netlify-client';
}

function isAuthorizedAdmin(req: Request): { ok: true } | { ok: false; status: number; error: string } {
  const authHeader = req.headers.get('authorization') || '';
  if (!authHeader.startsWith('Bearer ')) {
    return { ok: false, status: 401, error: 'Autenticação administrativa necessária.' };
  }
  const token = authHeader.slice(7).trim();
  if (!verifyToken(token)) {
    return { ok: false, status: 403, error: 'Sessão administrativa inválida ou expirada.' };
  }
  return { ok: true };
}

async function readJsonBody(req: Request): Promise<Record<string, unknown>> {
  try {
    const parsed = (await req.json()) as unknown;
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

function isNetlifyOrProd(): boolean {
  return isProductionEnvironment() || Boolean(process.env.DEPLOY_ID || process.env.SITE_ID);
}

export default async function handler(req: Request): Promise<Response> {
  try {
    const url = new URL(req.url);
    let route = url.pathname;
    if (route.startsWith('/.netlify/functions/api')) {
      route = route.slice('/.netlify/functions/api'.length) || '/';
    } else if (route.startsWith('/api')) {
      route = route.slice('/api'.length) || '/';
    }
    if (!route.startsWith('/')) route = `/${route}`;
    if (route.length > 1 && route.endsWith('/')) route = route.slice(0, -1);

    const method = req.method.toUpperCase();
    if (method === 'OPTIONS') {
      return new Response(null, { status: 204 });
    }

    const ip = getClientIp(req);

    if (method === 'GET' && route === '/bootstrap') {
      const store = readStore();
      return jsonResponse({
        appData: store.appData,
        rankings: store.rankings.slice(0, 100),
        serverAvailable: true,
        persistenceMode: 'ephemeral-tmp',
      });
    }

    if (method === 'POST' && route === '/stats/visit') {
      if (!checkRateLimit(`nf:visit:${ip}`, 30, 60_000)) {
        return jsonResponse({ error: 'Limite de requisições excedido.' }, 429);
      }
      const store = readStore();
      store.stats.totalVisits += 1;
      store.stats.lastVisitAt = new Date().toISOString();
      writeStore(store);
      return jsonResponse({ ok: true });
    }

    if (method === 'GET' && route === '/rankings') {
      const store = readStore();
      return jsonResponse({ rankings: store.rankings.slice(0, 100) });
    }

    if (method === 'POST' && route === '/rankings') {
      if (!checkRateLimit(`nf:rank:${ip}`, 25, 60_000)) {
        return jsonResponse({ error: 'Aguarde alguns segundos antes de enviar nova pontuação.' }, 429);
      }
      const body = await readJsonBody(req);
      const validation = validateRankingSubmission(body);
      if (!validation.ok) {
        return jsonResponse({ error: validation.error }, validation.status);
      }
      const store = readStore();
      store.rankings = [validation.entry, ...store.rankings]
        .sort((a, b) => b.score - a.score)
        .slice(0, 200);
      store.stats.totalGamesSubmitted += 1;
      writeStore(store);
      return jsonResponse({ entry: validation.entry, rankings: store.rankings.slice(0, 100) }, 201);
    }

    if (method === 'GET' && route === '/admin/status') {
      const store = readStore();
      const envPass = (process.env.ADMIN_PASSCODE || '').trim();
      const prod = isNetlifyOrProd();
      return jsonResponse({
        needsSetup: !prod && !envPass && !store.adminAuth,
        envConfigured: Boolean(envPass),
        adminLocked: prod && !envPass,
        persistenceMode: 'ephemeral-tmp',
      });
    }

    if (method === 'POST' && route === '/admin/claim') {
      if (!checkRateLimit(`nf:claim:${ip}`, 5, 15 * 60_000)) {
        return jsonResponse({ error: 'Muitas tentativas. Tente novamente mais tarde.' }, 429);
      }
      if (isNetlifyOrProd()) {
        return jsonResponse(
          {
            error:
              'Em produção no Netlify, defina ADMIN_PASSCODE nas variáveis de ambiente para habilitar o Painel Administrativo.',
          },
          403
        );
      }
      const envPass = (process.env.ADMIN_PASSCODE || '').trim();
      if (envPass) {
        return jsonResponse({ error: 'ADMIN_PASSCODE já configurado nas variáveis de ambiente.' }, 403);
      }
      const store = readStore();
      if (store.adminAuth) {
        return jsonResponse({ error: 'Administrador inicial já configurado.' }, 409);
      }
      const body = await readJsonBody(req);
      const password = typeof body.password === 'string' ? body.password.trim() : '';
      if (password.length < 6 || password.length > 128) {
        return jsonResponse({ error: 'A senha administrativa deve ter entre 6 e 128 caracteres.' }, 400);
      }
      store.adminAuth = hashPassword(password);
      writeStore(store);
      const token = signToken({ role: 'admin', exp: Date.now() + 8 * 60 * 60 * 1000 });
      return jsonResponse({ token });
    }

    if (method === 'POST' && route === '/admin/login') {
      if (!checkRateLimit(`nf:login:${ip}`, 10, 15 * 60_000)) {
        return jsonResponse({ error: 'Muitas tentativas de login. Aguarde 15 minutos.' }, 429);
      }
      const envPass = (process.env.ADMIN_PASSCODE || '').trim();
      if (isNetlifyOrProd() && !envPass) {
        return jsonResponse(
          {
            error:
              'Acesso administrativo bloqueado em produção: configure ADMIN_PASSCODE nas variáveis de ambiente do Netlify.',
          },
          503
        );
      }
      const body = await readJsonBody(req);
      const password = typeof body.password === 'string' ? body.password.trim() : '';
      if (!password) {
        return jsonResponse({ error: 'Informe a senha administrativa.' }, 400);
      }

      if (envPass) {
        if (!verifyAdminPasscodeAgainstEnv(password)) {
          return jsonResponse({ error: 'Senha administrativa incorreta.' }, 401);
        }
        const token = signToken({ role: 'admin', exp: Date.now() + 8 * 60 * 60 * 1000 });
        return jsonResponse({ token });
      }

      const store = readStore();
      if (!store.adminAuth) {
        return jsonResponse({ error: 'Configure ADMIN_PASSCODE no painel do Netlify.' }, 412);
      }
      if (!verifyPassword(password, store.adminAuth)) {
        return jsonResponse({ error: 'Senha administrativa incorreta.' }, 401);
      }
      const token = signToken({ role: 'admin', exp: Date.now() + 8 * 60 * 60 * 1000 });
      return jsonResponse({ token });
    }

    // Protected routes below
    if (method === 'GET' && route === '/admin/stats') {
      const auth = isAuthorizedAdmin(req);
      if (!auth.ok) return jsonResponse({ error: auth.error }, auth.status);
      const store = readStore();
      return jsonResponse({ stats: store.stats, rankingsCount: store.rankings.length });
    }

    if (method === 'PUT' && route === '/admin/data') {
      const auth = isAuthorizedAdmin(req);
      if (!auth.ok) return jsonResponse({ error: auth.error }, auth.status);
      const body = await readJsonBody(req);
      if (!body.appData || typeof body.appData !== 'object') {
        return jsonResponse({ error: 'Dados inválidos.' }, 400);
      }
      const store = readStore();
      store.appData = body.appData as Record<string, unknown>;
      writeStore(store);
      return jsonResponse({ ok: true });
    }

    if (method === 'POST' && route === '/admin/catalog-sync') {
      const auth = isAuthorizedAdmin(req);
      if (!auth.ok) return jsonResponse({ error: auth.error }, auth.status);
      const body = await readJsonBody(req);
      const feedUrl = typeof body.feedUrl === 'string' ? body.feedUrl : '';
      if (!feedUrl.trim()) {
        return jsonResponse({ error: 'Informe a URL HTTPS do feed JSON do catálogo.' }, 400);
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
          return jsonResponse({ error: `O catálogo retornou status ${upstream.status}.` }, 502);
        }
        const products = await parseJsonCatalogFeedResponse(upstream);
        if (products.length === 0) {
          return jsonResponse({ error: 'Nenhum produto válido encontrado no JSON informado.' }, 422);
        }
        return jsonResponse({ products });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Erro ao sincronizar catálogo.';
        return jsonResponse({ error: message }, 400);
      }
    }

    if (method === 'POST' && route === '/admin/rankings/reset') {
      const auth = isAuthorizedAdmin(req);
      if (!auth.ok) return jsonResponse({ error: auth.error }, auth.status);
      const store = readStore();
      store.rankings = [];
      writeStore(store);
      return jsonResponse({ rankings: [] });
    }

    if (method === 'DELETE' && route.startsWith('/admin/rankings/')) {
      const auth = isAuthorizedAdmin(req);
      if (!auth.ok) return jsonResponse({ error: auth.error }, auth.status);
      const id = sanitizeText(decodeURIComponent(route.slice('/admin/rankings/'.length)), 64);
      const store = readStore();
      store.rankings = store.rankings.filter((r) => r.id !== id);
      writeStore(store);
      return jsonResponse({ rankings: store.rankings.slice(0, 100) });
    }

    return jsonResponse({ error: 'Rota não encontrada.' }, 404);
  } catch {
    return jsonResponse({ error: 'Erro interno na função serverless.' }, 500);
  }
}
