import { User } from '../types';

type LoginResult = {
  ok: true;
  user: User;
} | {
  ok: false;
  message?: string;
};

function resolveAppsScriptUrl(): string | null {
  const url = process.env.REACT_APP_AUTH_API_URL;
  if (!url) return null;

  // In development we proxy through the CRA dev server to avoid CORS,
  // and this also works when accessing the app via LAN IP (e.g. 192.168.x.x).
  if (process.env.NODE_ENV === 'development') {
    return '/apps-script';
  }

  return url;
}

const SPREADSHEET_ID = '1Qx9lAw67Ly6zfzqWSRl8D3lgVnQ0qE-bSs9kmsl4x1M';

function parseCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];

    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }

    if (ch === ',' && !inQuotes) {
      out.push(cur);
      cur = '';
      continue;
    }

    cur += ch;
  }

  out.push(cur);
  return out.map((v) => v.trim());
}

async function loginDirectFromPublicSheet(login: string, senha: string): Promise<User> {
  // Usa a primeira aba (gid=0). Se sua aba for outra, podemos ajustar para o gid correto.
  const csvUrl = `https://docs.google.com/spreadsheets/d/${SPREADSHEET_ID}/export?format=csv&gid=0`;
  const res = await fetch(csvUrl);
  if (!res.ok) {
    throw new Error('Não foi possível acessar a planilha (verifique se está compartilhada/publicada)');
  }

  const text = await res.text();
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  const rows = lines.map(parseCsvLine);
  if (rows.length === 0) {
    throw new Error('Planilha vazia');
  }

  // Se houver cabeçalho, ignora
  const first = rows[0];
  const looksLikeHeader =
    (first?.[1] || '').toLowerCase() === 'login' ||
    (first?.[2] || '').toLowerCase() === 'senha' ||
    (first?.[0] || '').toLowerCase() === 'nome';

  const dataRows = looksLikeHeader ? rows.slice(1) : rows;

  for (const r of dataRows) {
    const nome = (r[0] || '').trim();
    const loginRow = (r[1] || '').trim();
    const senhaRow = (r[2] || '').trim();

    if (loginRow === login && senhaRow === senha) {
      return { username: nome || loginRow, role: 'user' };
    }
  }

  throw new Error('Usuário ou senha inválidos');
}

export async function loginWithSheet(username: string, password: string): Promise<User> {
  const url = resolveAppsScriptUrl();
  if (!url) {
    // Fallback para desenvolvimento/demonstração: consulta a planilha pública diretamente.
    return loginDirectFromPublicSheet(username, password);
  }

  const body = new URLSearchParams();
  body.set('action', 'login');
  body.set('login', username);
  body.set('senha', password);

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
    },
    body,
  });

  const raw = await res.text();

  if (!res.ok) {
    const snippet = raw.slice(0, 200);
    const looksLikeHtml = /<!doctype html/i.test(raw) || /<html/i.test(raw);
    if (res.status === 405) {
      const qs = new URLSearchParams();
      qs.set('action', 'login');
      qs.set('login', username);
      qs.set('senha', password);

      const sep = url.includes('?') ? '&' : '?';
      const getRes = await fetch(`${url}${sep}${qs.toString()}`, { method: 'GET' });
      const getRaw = await getRes.text();
      if (!getRes.ok) {
        const getSnippet = getRaw.slice(0, 200);
        throw new Error(`Falha ao autenticar (HTTP ${getRes.status}): ${getSnippet}`);
      }

      let getData: LoginResult;
      try {
        getData = JSON.parse(getRaw) as LoginResult;
      } catch {
        const getSnippet = getRaw.slice(0, 200);
        throw new Error(`Resposta inválida do Apps Script (não-JSON). Primeiros caracteres: ${getSnippet}`);
      }

      if (!getData.ok) {
        throw new Error(getData.message || 'Usuário ou senha inválidos');
      }

      return getData.user;
    }
    if (res.status === 401 && looksLikeHtml) {
      throw new Error(
        'Falha ao autenticar: o Apps Script está exigindo permissão/login para requisições POST. ' +
          'No Apps Script, vá em Deploy -> Manage deployments -> Edit e configure: Execute as = Me, Who has access = Anyone. ' +
          'Depois faça Deploy (New version) e teste novamente.'
      );
    }
    throw new Error(`Falha ao autenticar (HTTP ${res.status}): ${snippet}`);
  }

  let data: LoginResult;
  try {
    data = JSON.parse(raw) as LoginResult;
  } catch {
    const snippet = raw.slice(0, 200);
    throw new Error(`Resposta inválida do Apps Script (não-JSON). Primeiros caracteres: ${snippet}`);
  }

  if (!data.ok) {
    throw new Error(data.message || 'Usuário ou senha inválidos');
  }

  return data.user;
}
