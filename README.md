# Generic Frontend Architecture Template

Este repositório serve como um **template base** e **guia de arquitetura** para projetos de Frontend. O objetivo é fornecer uma estrutura de pastas escalável, modular e independente de framework (seja React, Vue, Angular, Svelte, etc).

A arquitetura foi baseada nos princípios do **Feature-Sliced Design (FSD)** e da **Clean Architecture**, com foco na divisão por domínios de negócio (features) em vez de apenas tipos técnicos de arquivos.

---

## 🔗 URLs de servidor

O endereço canônico de um servidor usa o `slug` único do guild e o UUID do canal:

```text
/servers/:serverSlug/:channelId?
```

Exemplos:

```text
/servers/comunidade-hermes/9a1b2c3d-...
/servers/comunidade-hermes
```

O `slug` é gerado automaticamente a partir do nome do servidor (letras minúsculas, números e hífens, com sufixo numérico em caso de colisão) e pode ser editado nas configurações do servidor. URLs antigas com o UUID do servidor em `/servers/:guildId/:channelId?` continuam funcionando e são redirecionadas para a URL canônica com o `slug`.

---

## 📂 Estrutura de Diretórios

A pasta principal do código fonte é a `src/`. Abaixo está a explicação de cada diretório contido nela:

```text
src/
├── app/          # Configurações globais e ponto de entrada da aplicação
├── assets/       # Arquivos estáticos (imagens, fontes, css global, ícones)
├── features/     # Módulos específicos do domínio de negócio (A alma da arquitetura)
├── pages/        # Páginas da aplicação (Composições de features e componentes compartilhados)
├── router/       # Configurações de rotas e navegação
├── services/     # Configurações de API globais (ex: Axios, interceptors)
├── shared/       # Código altamente reutilizável e agnóstico de domínio
└── state/        # Configuração global de estado (Redux, Pinia, Vuex, Zustand, etc)
```

---

## 📖 Detalhamento das Pastas

### 1. `app/`
Onde a aplicação inicializa. Aqui ficam os pontos de entrada, configurações principais, provedores de contexto (providers) e estilos globais que precisam ser carregados logo no início.
- Exemplos: `main.ts`, `App.vue` (ou `App.tsx`), configurações de plugins.

### 2. `assets/`
Recursos estáticos globais. 
- Imagens, fontes, variáveis de CSS/SCSS globais, etc.

### 3. `features/` (✨ O Coração da Arquitetura)
Aqui o código é agrupado por **domínio/funcionalidade**, e não por tipo (componentes, serviços, etc). Se a sua aplicação tem um sistema de autenticação, você terá uma feature `auth`. Se tem um gerenciamento de usuários, terá `users`.

> **Flexibilidade de Nomenclatura:** Sinta-se à vontade para renomear esta pasta como preferir no seu projeto real (ex: `use-cases`, `feats`, `modules`, `domains`). O mais importante aqui não é o nome exato da pasta, mas sim entender o **conceito** por trás dela: agrupar o código pelo contexto e regra de negócio!

Cada *feature* deve ser o mais independente possível, contendo tudo o que precisa para funcionar:
```text
features/
└── exemplo-feature/
    ├── components/ # Componentes UI específicos desta feature
    ├── hooks/      # Lógica da feature (React Hooks, Vue Composables)
    ├── services/   # Chamadas de API específicas desta feature
    ├── state/      # Gerenciamento de estado local da feature
    ├── types/      # Tipagens TypeScript específicas
    └── utils/      # Funções de ajuda e formatações específicas
```
> **Regra de ouro:** Uma feature pode consumir código da pasta `shared/`, mas não deve depender diretamente dos componentes internos de outra feature.

### 4. `pages/` (ou `views/`)
Componentes que representam uma página ou tela inteira da aplicação. Elas não devem conter muita lógica de negócio complexa. O papel das páginas é **orquestrar e agrupar** as *features* e os componentes do `shared/` para montar a interface final atrelada a uma rota.

### 5. `router/` (ou `routes/`)
Definição das rotas da aplicação, mapeando URLs para as `pages/`. Aqui também podem ficar *guards* de rotas (ex: redirecionar usuário não logado).

### 6. `services/` (ou `api/` no nível global)
Configuração do cliente HTTP (Axios, Fetch API) e interceptadores. Diferente da pasta `services/` dentro de uma feature, aqui fica apenas o que for de escopo global.

### 7. `shared/`
O reino do código genérico e reutilizável. Nada aqui deve estar atrelado a uma regra de negócio específica.
```text
shared/
├── components/ # Botões, Modais, Inputs genéricos (UI Kit da aplicação)
├── hooks/      # Hooks utilitários genéricos (ex: useWindowSize, useClickOutside)
├── utils/      # Funções genéricas (ex: formatação de data, máscara de moeda)
├── types/      # Tipos e interfaces globais
└── constants/  # Constantes da aplicação (ex: Regex globais, temas)
```

### 8. `state/` (ou `store/`)
Configuração global do gerenciador de estados. O estado *global* (ex: informações do usuário logado, tema dark/light) vai aqui. Lembre-se: se o estado é usado em apenas uma funcionalidade, ele deve ficar dentro da própria `feature`.

---

## 🎯 Por que usar essa arquitetura?

1. **Escalabilidade:** Conforme o projeto cresce, adicionar novas funcionalidades não polui as pastas de componentes e serviços globais. Tudo fica encapsulado na sua respectiva `feature`.
2. **Manutenibilidade:** Ao dar manutenção, por exemplo, no carrinho de compras, você abre a pasta `features/cart` e tudo relacionado a ele (UI, API, Estado, Tipos) estará ali, junto.
3. **Reutilização Consciente:** Componentes e funções de fato genéricos ficam separados em `shared/`, enquanto regras de negócio ficam contidas em `features/`.

## 🚀 Como iniciar um projeto com esse template?

Basta copiar a pasta `src/` para o seu projeto recém-criado pelo Vite, Create React App, Angular CLI, ou Next/Nuxt (adaptando o padrão do framework), e começar a construir suas features!
