# Deploy — Frontend (CI/CD)

Workflow ativo: `.github/workflows/ci-cd.yml`

## Pipeline

Disparos:
- `push` em `main`, `homolog` e `ci/setup-github-actions`;
- `pull_request` para `main` e `homolog`.

### Job `test-and-build`
- Node.js 22 + pnpm 10;
- `pnpm install --no-frozen-lockfile` (o `pnpm-lock.yaml` também é mantido atualizado no repositório);
- `pnpm test` (Vitest);
- `pnpm build` (`vue-tsc` + `vite build`) com as URLs de API/Socket por ambiente:
  - `main`: `https://api.hermes.elysiummcz.qd.je`
  - `homolog`: `https://api-homolog.hermes.elysiummcz.qd.je`
- upload do `dist/` como artifact para pushes em `main`/`homolog`.

### Job `deploy`
Roda em `push` para `main` ou `homolog` e envia o `dist/` via `rsync -az --delete` por SSH:

| Branch | Diretório no servidor |
|---|---|
| `main` | `/opt/hermes/frontend/dist` |
| `homolog` | `/opt/hermes-homolog/frontend/dist` |

## Secrets no GitHub

Em **Settings → Secrets and variables → Actions** (os mesmos do backend):

| Secret | Descrição |
|---|---|
| `SSH_PRIVATE_KEY` | Chave privada SSH usada no deploy |
| `SSH_HOST` | IP/hostname do servidor (ex.: `129.146.46.57`) |
| `SSH_USER` | Usuário SSH (ex.: `ubuntu`) |

## Pré-requisitos do servidor

- `rsync` instalado no servidor;
- diretórios `/opt/hermes/frontend/dist` (e `/opt/hermes-homolog/frontend/dist`) existentes e com permissão de escrita para o usuário SSH;
- Nginx (ou proxy) servindo o `dist/` de cada ambiente nos domínios configurados;
- chave pública correspondente ao `SSH_PRIVATE_KEY` no `authorized_keys` do usuário.

## Docker + Nginx (alternativa local)

Também incluímos `Dockerfile` (build Vite multi-stage + Nginx), `nginx.conf` e `docker-compose.yml` para rodar localmente/em container:

```bash
docker network create elysium 2>/dev/null || true
docker compose up --build -d
```

O `nginx.conf` serve o SPA e faz proxy de `/api/` (removendo o prefixo) e `/socket.io/` (WebSocket) para `elysium-backend:3000` pela rede Docker `elysium`.

> O deploy de produção do GitHub Actions é **rsync do `dist/`** direto para o servidor; os arquivos Docker são uma alternativa para desenvolvimento/testes e para um deploy containerizado futuro.
