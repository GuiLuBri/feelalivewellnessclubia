# Feel Alive Wellness Club

Aplicação React + TypeScript para análise de laudos de Variabilidade da Frequência Cardíaca (VFC) com IA Gemini.

## Instalação

1. Instale as dependências:
```bash
npm install
```

2. Configure a API Key do Gemini:
   - Crie um arquivo `.env` na raiz do projeto
   - Adicione: `REACT_APP_GEMINI_API_KEY=sua-chave-api-aqui`

3. Inicie a aplicação:
```bash
npm start
```

## Funcionalidades

- Dashboard para análise de laudos VFC
- Chat com IA para gerar roadmaps personalizados
- Histórico de análises
- Interface responsiva com TailwindCSS

## Estrutura do Projeto

```
src/
├── components/
│   └── Dashboard.tsx
├── services/
│   └── gemini.ts
├── types/
│   └── index.ts
├── App.tsx
├── index.tsx
└── index.css
```

## Tecnologias

- React 18
- TypeScript
- TailwindCSS
- Google Gemini AI
- localStorage para persistência
