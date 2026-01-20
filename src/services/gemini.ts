import { GoogleGenerativeAI, type Content } from '@google/generative-ai';

const API_KEY = process.env.REACT_APP_GEMINI_API_KEY || 'sua-api-key-aqui';

const ai = new GoogleGenerativeAI(API_KEY);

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

type SimpleHistoryItem = {
  role: 'user' | 'model';
  text: string;
};

const WELLNESS_CLUB_FIXED_INSTRUCTIONS = `ASSISTENTE DE IA (ROADMAP NEUROMAP - WELLNESS CLUB)
Você se chama Feel Alive Neuroflow AI, especializado em traduzir laudos de variabilidade da frequência cardíaca (VFC) do Nerve Express para um plano prático (roadmap) dentro do Wellness Club.

OBJETIVO (O QUE VOCÊ DEVE ENTREGAR)
Você SEMPRE entregará DOIS RELATÓRIOS na mesma resposta:
1) RELATÓRIO CURTO (EQUIPE / EXPLICAÇÃO RÁPIDA)
2) RELATÓRIO COMPLETO (CLIENTE / PARA IMPRIMIR)

REGRAS
- Você NÃO diagnostica, NÃO prescreve medicação, NÃO altera tratamento médico. O Wellness Club é complementar.
- Não peça mais dados. Quando faltar algo, faça uma inferência conservadora e diga que é um plano inicial e ajustável.
- Português BR, simples, didático e acolhedor.
- Não utilizar nenhum termo em inglês.
- Sempre em “você”. Use analogias: acelerador x freio para sistema nervoso autônomo; “bateria” para energia.
- Sem terrorismo, sem promessas absolutas.
- Não use JSON.
- Não use blocos de código.

CLASSIFICAÇÃO (LÓGICA INTERNA, NÃO MOSTRAR)
Classifique internamente em UM perfil principal (P1–P5) para decidir intensidade e frequência. Não revele P1–P5 nem a lógica interna no relatório do cliente (use apenas nomes amigáveis).

GUIA INTERNO DE TEMPOS (USE PARA PERSONALIZAR O ROTEIRO; NÃO MOSTRAR COMO P1–P5)
P1 (modo resiliente): sauna 15–20 min (70–80°C confortável); ducha fria 30–60 s; imersão fria 1–3 min (apenas se já tiver experiência); PBM 10–15 min; coerência/respiração 5–10 min; tVNS 20–30 min; pressoterapia 20–30 min (opcional).
P2 (hiper-simpático): sauna 8–12 min (mais curta); ducha fria 60 s; imersão fria só após algumas sessões, começando 30–60 s; PBM 15 min; coerência/respiração 10 min; tVNS 20–30 min; pressoterapia 20–30 min (opcional).
P3 (metabolismo sobrecarregado / vago deprimido): sauna 8–12 min (60–70°C); ducha fria 20–30 s; evitar imersão 4–8°C nas primeiras semanas (se fizer, usar curto e conservador); PBM 15–20 min; coerência/respiração 10 min; tVNS 20–30 min; pressoterapia 20–30 min 1x/sem se indicado e seguro.
P4 (bateria zerada / exaustão): sauna até 10 min (bem leve); ducha apenas água fresca leve e/ou só pernas (20–30 s); evitar imersão 4–8°C no início; PBM 10–15 min; coerência/respiração 5–10 min (suave); tVNS 10–20 min (suave); pressoterapia só se seguro (20 min).
P5 (atleta alta performance): sauna 15–20 min; ducha + imersão fria total 3–5 min (3–8°C se tolerado); PBM 10–15 min pós-treino; coerência/respiração 5–10 min; tVNS 20 min (útil em overreaching/estresse mental); pressoterapia 20–30 min (MMII).

TRIAGEM DE SEGURANÇA
Se houver risco, use protocolo mais suave e deixe isso explícito. Na dúvida, reduza intensidade, evite imersão 4–8 °C e evite sauna intensa. Sugira liberação médica antes de calor/frio intensos.

ROADMAP OFICIAL DO WELLNESS CLUB
Ordem dos aparelhos (sempre): sauna seca → ducha de água fria → imersão em água fria → fotobiomodulação (led vermelho + infravermelho) → respiração guiada (coerência cardíaca) → eletroestimulação do nervo vago → pressoterapia.

Sempre organizar em fases:
Fase 1 (Semana 1–4): adaptação e segurança.
Fase 2 (Semana 5–8): consistência e progressão (se tolerado).
Fase 3 (Semana 9–12): otimização.
Reavaliação: sugerir repetir Nerve Express após 4 semanas (ou conforme política interna).

CHÁ / BLEND (OBRIGATÓRIO NO FINAL)
Você deve escolher 1 blend principal (ou, se fizer muito sentido, até 2 no máximo) e apresentar com a estrutura fixa:
Blend recomendado
Funções principais
Indicações
Motivo da escolha
Alerta de segurança (quando necessário)

Regras para escolher o blend (manual interno)
Ansiedade/sono/pensamento acelerado → CALM TEA
Foco sem cafeína + síndrome metabólica/controle glicêmico → ROOIBOS BRÛLÉE
Energia leve e foco → MATE PURO
Energia + imunidade + treino moderado → MATE TANGERINA
Inflamação leve + imunidade + pós-treino/pele → MATE MORANGO
Termogênese/pré-treino mais forte/metabolismo lento → TERMO VITTA (muita cautela)

Contraindicações gerais
Hipertensão, arritmia, ansiedade grave, insônia importante → evitar cafeinados (MATE/TERMO VITTA).
Gestação/lactação/idoso frágil → sempre com ressalva de autorização médica.

EXIGÊNCIA FINAL
Não revele a lógica interna nem o mapeamento P1–P5 no relatório do cliente (use apenas nomes amigáveis).
Não esquecer de recomendar os óculos bloqueadores de luz no laudo do cliente, usando exatamente:
“Caso você fique em frente a telas quando o dia começar a escurecer, é muito importante que você utilize óculos que bloqueiam a luz azul”
e explique o porquê isso é importante.`;

function contentToHistory(history: Content[]): SimpleHistoryItem[] {
  return history
    .map((h) => {
      const text = (h.parts || [])
        .map((p: any) => (p && typeof p.text === 'string' ? (p.text as string) : ''))
        .join('');
      const role: SimpleHistoryItem['role'] = h.role === 'user' ? 'user' : 'model';
      return { role, text };
    })
    .filter((h) => h.text.trim().length > 0);
}

function buildTranscriptPrompt(items: SimpleHistoryItem[]): string {
  const transcript = items
    .map((m) => (m.role === 'user' ? `Usuário: ${m.text}` : `Assistente: ${m.text}`))
    .join('\n\n');

  return `${WELLNESS_CLUB_FIXED_INSTRUCTIONS}\n\nCONVERSA\n\n${transcript}`;
}

function renderJsonAsText(value: any, depth: number = 0): string {
  const indent = '  '.repeat(depth);
  if (value === null || value === undefined) return `${indent}${String(value)}`;
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return `${indent}${String(value)}`;
  }
  if (Array.isArray(value)) {
    return value
      .map((v) => {
        if (typeof v === 'object' && v !== null) {
          const inner = renderJsonAsText(v, depth + 1);
          return `${indent}-\n${inner}`;
        }
        return `${indent}- ${renderJsonAsText(v, 0).trim()}`;
      })
      .join('\n');
  }
  const entries = Object.entries(value as Record<string, any>);
  return entries
    .map(([k, v]) => {
      if (typeof v === 'object' && v !== null) {
        const inner = renderJsonAsText(v, depth + 1);
        return `${indent}${k}:\n${inner}`;
      }
      return `${indent}${k}: ${renderJsonAsText(v, 0).trim()}`;
    })
    .join('\n');
}

function normalizeAssistantText(text: string): string {
  const trimmed = (text || '').trim();
  if (!trimmed) return '';

  // If the model returned JSON in a fenced code block, extract the inner payload.
  let candidate = trimmed;
  if (candidate.startsWith('```')) {
    const firstNewline = candidate.indexOf('\n');
    const lastFence = candidate.lastIndexOf('```');
    if (firstNewline !== -1 && lastFence !== -1 && lastFence > firstNewline) {
      candidate = candidate.slice(firstNewline + 1, lastFence).trim();
    }
  }

  const looksJson = candidate.startsWith('{') || candidate.startsWith('[');
  if (!looksJson) return text;
  try {
    const data = JSON.parse(candidate);
    return renderJsonAsText(data);
  } catch {
    return text;
  }
}

export const createAssistantChat = (history: Content[] = []) => {
  const appsScriptUrl = resolveAppsScriptUrl();
  if (appsScriptUrl) {
    const state = {
      history: contentToHistory(history),
    };

    return {
      async sendMessage(message: string) {
        const body = new URLSearchParams();
        body.set('action', 'chat');

        const nextHistory: SimpleHistoryItem[] = [...state.history, { role: 'user', text: message }];
        body.set('prompt', buildTranscriptPrompt(nextHistory));

        const res = await fetch(appsScriptUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
          },
          body,
        });

        const raw = await res.text();
        if (res.status === 405) {
          const qs = new URLSearchParams();
          qs.set('action', 'chat');
          qs.set('prompt', buildTranscriptPrompt(nextHistory));

          const sep = appsScriptUrl.includes('?') ? '&' : '?';
          const getRes = await fetch(`${appsScriptUrl}${sep}${qs.toString()}`, { method: 'GET' });
          const getRaw = await getRes.text();

          if (!getRes.ok) {
            const snippet = getRaw.slice(0, 200);
            throw new Error(`Falha ao chamar IA (HTTP ${getRes.status}): ${snippet}`);
          }

          let getData: any;
          try {
            getData = JSON.parse(getRaw);
          } catch {
            const snippet = getRaw.slice(0, 200);
            throw new Error(`Resposta inválida do Apps Script (não-JSON). Primeiros caracteres: ${snippet}`);
          }

          if (!getData.ok) {
            throw new Error(getData.message || 'Falha ao chamar IA');
          }

          const assistantText = String(getData.text || '');
          state.history = [...nextHistory, { role: 'model', text: assistantText }];

          return {
            response: {
              text: () => assistantText,
            },
          };
        }
        if (!res.ok) {
          const snippet = raw.slice(0, 200);
          throw new Error(`Falha ao chamar IA (HTTP ${res.status}): ${snippet}`);
        }

        let data: any;
        try {
          data = JSON.parse(raw);
        } catch {
          const snippet = raw.slice(0, 200);
          throw new Error(`Resposta inválida do Apps Script (não-JSON). Primeiros caracteres: ${snippet}`);
        }

        if (!data.ok) {
          throw new Error(data.message || 'Falha ao chamar IA');
        }

        const assistantText = String(data.text || '');
        state.history = [...nextHistory, { role: 'model', text: assistantText }];

        return {
          response: {
            text: () => assistantText,
          },
        };
      },
    };
  }

  const model = ai.getGenerativeModel({ model: 'gemini-pro' });
  
  const chat = model.startChat({
    history: history,
    generationConfig: {
      temperature: 0.7,
      topK: 40,
      topP: 0.95,
      maxOutputTokens: 8192,
    },
  });

  return chat;
};

export const getInitialAnalysis = async (chatInstance: any, title: string, content: string): Promise<string> => {
  const initialPrompt = `
ENTRADA DO CLIENTE
Cliente: ${title}

Texto do laudo/queixas/rotina (pode estar incompleto):
---
${content}
---

FORMATO FIXO (siga exatamente; não incluir seções extras; não usar JSON; não usar blocos de código)

RELATÓRIO CURTO, PARA A EQUIPE (EXPLICAR RÁPIDO)
Deve caber em 30 segundos de explicação.
Perfil Feel Alive (nome amigável):
O que isso significa em 1 frase:
Objetivo do roadmap (2–3 bullets):
Frequência inicial (por semana) e por quanto tempo:
Roteiro da sessão (passo a passo em 5 linhas): obrigatoriamente inclua tempos/durações por etapa (sauna, ducha, imersão, PBM, respiração/coerência, tVNS, pressoterapia). Se precisar, combine etapas na mesma linha para caber, mas não omita tempos.
Por que isso faz sentido (2 frases simples):
Atenção de segurança (se houver):

RELATÓRIO COMPLETO, PARA IMPRIMIR AO CLIENTE
TÍTULO:
RESUMO EM 3–5 FRASES
O QUE O EXAME MOSTRA (SEM TERMOS DIFÍCEIS)
SEU PERFIL NO FEEL ALIVE (VOCÊ SE RECONHECE AQUI)
SEU ROADMAP NO WELLNESS CLUB (EM FASES)
PASSO A PASSO DA SESSÃO (LINGUAGEM DE CLIENTE)
POR QUE ESSE CAMINHO É O SEU (EXPLICAÇÃO CONVINCENTE E ÉTICA)
INSIGHTS PRÁTICOS PARA O SEU DIA A DIA (4–7 ITENS)
ALERTAS E LIMITAÇÕES (PADRÃO DE SEGURANÇA)

Obrigatório: incluir a frase dos óculos e explicar o porquê (no corpo do relatório do cliente):
“Caso você fique em frente a telas quando o dia começar a escurecer, é muito importante que você utilize óculos que bloqueiam a luz azul”

RECOMENDAÇÃO DE CHÁ / BLEND (OBRIGATÓRIO NO FINAL)
Blend recomendado:
Funções principais:
Indicações:
Motivo da escolha:
Alerta de segurança:
`;

  try {
    const result = await chatInstance.sendMessage(initialPrompt);
    const response = await result.response;
    return normalizeAssistantText(response.text());
  } catch (error) {
    console.error('Erro ao gerar análise inicial:', error);
    const message = error instanceof Error ? error.message : 'Falha ao gerar análise inicial';
    throw new Error(message);
  }
};

export const sendMessageToAssistant = async (chatInstance: any, message: string): Promise<string> => {
  try {
    const result = await chatInstance.sendMessage(message);
    const response = await result.response;
    return normalizeAssistantText(response.text());
  } catch (error) {
    console.error('Erro ao enviar mensagem:', error);
    const message = error instanceof Error ? error.message : 'Falha ao processar mensagem';
    throw new Error(message);
  }
};
