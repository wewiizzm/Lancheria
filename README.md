# Back-end do Cardapio Tendel

Servidor Node.js sem dependencias externas para:

- servir `index.html`, `admin.html` e os assets atuais no modo local;
- expor a API usada por `script.js` e `admin.js`;
- rodar localmente com arquivo JSON;
- rodar na Vercel com Vercel Function.

## Como rodar localmente

1. Opcional: copie `.env.example` para `.env` e ajuste as credenciais.
2. Execute `npm start`.
3. Abra `http://localhost:3000`.

Nao e necessario rodar `npm install`, porque o servidor usa apenas modulos nativos do Node.

## Como publicar na Vercel

1. Suba o projeto para um repositorio.
2. Importe o repositorio na Vercel.
3. Use o preset `Other`.
4. Configure estas variaveis:
   - `ADMIN_USERNAME`
   - `ADMIN_PASSWORD`
   - `ADMIN_SESSION_SECRET`
5. Para persistencia real em producao, conecte um Redis e configure:
   - `UPSTASH_REDIS_REST_URL`
   - `UPSTASH_REDIS_REST_TOKEN`

Sem Redis, a Vercel vai usar memoria temporaria. Isso evita erro de escrita, mas pedidos e alteracoes podem sumir entre invocacoes.

## Arquivos principais

- `api/index.mjs`: entrypoint da Vercel Function.
- `api/_lib/api-handler.cjs`: rotas da API e autenticacao.
- `api/_lib/state-store.cjs`: persistencia com arquivo, Redis ou memoria.
- `server/index.js`: servidor local para desenvolvimento.
- `data/app-state.json`: estado persistido no modo local.

## Endpoints

- `GET /api/health`
- `GET /api/state`
- `POST /api/orders`
- `POST /api/admin/login`
- `POST /api/admin/logout`
- `GET /api/admin/state`
- `PUT /api/admin/state`
- `POST /api/admin/verify-password`
- `PATCH /api/admin/orders`
- `DELETE /api/admin/orders`
