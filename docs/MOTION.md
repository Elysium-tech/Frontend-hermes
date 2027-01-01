# Guia de animação e movimento (Motion Guide)

Este guia define como o Hermes anima interface. O objetivo é ter um vocabulário pequeno, previsível e acessível: **tokens + primitivas + checklist de review**. Não adicionamos biblioteca de animação (GSAP/Framer Motion etc.) enquanto CSS/Vue Transitions/Web Animations API resolverem.

Arquivos base:
- `src/shared/motion/motion.css`: tokens e classes de transição compartilhadas.
- `src/shared/motion/tokens.ts`: espelho dos tokens para JS (`MOTION`, `prefersReducedMotion`).
- `src/shared/motion/index.ts`: `animateFlipFromRect` para continuidade espacial (FLIP).

## Tokens

Definidos em `motion.css` (`:root`). **Não use durações/curvas hardcoded** em componentes novos.

| Token | Valor | Uso |
| --- | --- | --- |
| `--motion-duration-fast` | `150ms` | Hover/press, ícones, cores, chevrons, feedback de botão |
| `--motion-duration-base` | `220ms` | Popovers, dropdowns, tooltips, modal central, pills de status |
| `--motion-duration-slow` | `320ms` | Chat, painéis/acordeões, sheets, overlays |
| `--motion-duration-spatial` | `420ms` | FLIP / continuidade espacial (PiP ↔ tela cheia) |
| `--motion-duration-instant` | `80ms` | Exceção: medidores de áudio em tempo real |
| `--motion-duration-highlight` | `1500ms` | Exceção: flash de “ir para mensagem” |
| `--motion-ease-out` | `cubic-bezier(0.22, 1, 0.36, 1)` | Entrada/movimento padrão (quase tudo) |
| `--motion-ease-in-out` | `cubic-bezier(0.65, 0, 0.35, 1)` | Mudança de estado/layout quando necessário |
| `--motion-ease-in` | `cubic-bezier(0.4, 0, 1, 1)` | Saída discreta |
| `--motion-distance-sm` / `--motion-distance-md` | `4px` / `8px` | Deslocamento de entrada |
| `--motion-scale-soft` | `0.96` | Escala de entrada de overlays/superfícies |

Em JS, use `MOTION` de `src/shared/motion/tokens.ts` (`durationFast`, `durationBase`, `durationSlow`, `durationSpatial`, `easeOut`, `easeInOut`, `easeIn`).

## Receitas por intenção

| Intenção | Classe/helper | Duração/easing | Exemplos |
| --- | --- | --- | --- |
| Feedback de botão/controle | `motion-control` + `hover:scale-*`/`active:scale-*` | fast / ease-out | botões da chamada, ícones de header, itens da GuildRail |
| Trocar ícone (mic, câmera, chevron) | `<Transition name="motion-icon">` / `motion-transform` | fast / ease-out | botões de mic/câmera/sons/chat |
| Fade simples/status | `<Transition name="motion-fade">` | fast / ease-out | botão “Ir para o fim”, badges |
| Aviso que entra pelo topo | `<Transition name="motion-slide-down">` | fast–base / ease-out | `ConnectionPill` |
| Popover, dropdown, menu, tooltip | `<Transition name="motion-pop">` | base / ease-out | `Select`, `ContextMenu`, popover de perfil, popover de áudio, painel de ruído |
| Painel/chat/colapso | `motion-panel` | slow / ease-out | chat da chamada, recolher/expandir PiP |
| Overlay/tela cheia | `<Transition name="motion-overlay">` ou CSS com tokens | base–slow / ease-out | foco em tela cheia, PiP nativo |
| Modal/sheet | tokens em `Modal.vue` | fast–base / ease-out | modais de confirmação, drawer de canais/membros |
| Continuidade espacial (FLIP) | `animateFlipFromRect(prevRect, el)` | spatial / ease-out | PiP ↔ tela cheia no `ServerView` |

Regras de bolso:
- Distância de entrada: `4px–8px`. Escala de entrada: `0.95–0.98`. Evite entradas maiores que `12px`.
- Hover de escala: no máximo `1.05`; press/active: `0.9–0.97`.
- Ordem de preferência de propriedades: `transform`/`opacity` > cores/sombra > layout.
- `origin` de popovers: `origin-top-left` (menus/dropdowns), `origin-bottom` (painéis acima do gatilho), `origin-bottom-right` (popover de canto).

Exemplos:

```vue
<Transition name="motion-pop">
  <div v-if="open" class="origin-top-left">...</div>
</Transition>
```

```css
.my-popover {
  transition: opacity var(--motion-duration-fast) ease,
    transform var(--motion-duration-base) var(--motion-ease-out);
}
```

```ts
import { animateFlipFromRect } from '@/shared/motion'
animateFlipFromRect(previousRect, element) // usa spatial/easeOut e respeita reduced-motion
```

## Mobile e toque

- **Hover só onde existe hover**: Tailwind v4 aplica `hover:` apenas em dispositivos compatíveis; em CSS customizado use `@media (hover: hover) and (pointer: fine)` (ex.: `CallPipWindow`). Não dependa de hover para descobrir ações críticas.
- **Sempre dê feedback no toque**: use `active:scale-*`/`active:bg-*` (feedback imediato), não apenas hover.
- **Alvo de toque**: mínimo ~40–44px quando possível; ícones pequenos em listas devem ter padding/área clicável adequada.
- **Performance**: anime `transform`/`opacity`. Evite animar `width`, `height`, `top/left`, `filter`/`backdrop-filter` e `box-shadow` em áreas grandes; prefira sombra estática e transform.
- **Exceção de layout**: `motion-panel` anima `grid-template-rows/columns` para colapso de chat/PiP. É aceitável em painéis pequenos, mas monitore jank em aparelhos fracos; se necessário, migrar para altura medida/transform.
- **Blur**: `backdrop-filter` só em áreas pequenas e estáticas (ex.: halo do popover de perfil). Nunca anime o valor do blur.
- **Sem animações decorativas em loop** em tela de chamada/chat; `animate-ping/pulse/bounce` são desligados globalmente com `prefers-reduced-motion`.
- **Viewport**: cuidado com popovers perto das bordas; posicione com clamp/flip para cima quando não couber (ver `UserProfilePopover` e `tooltip.ts`).
- **Teclado**: transições não podem atrasar foco/ação; `Enter`/`Esc` devem funcionar durante a animação.

## Acessibilidade / `prefers-reduced-motion`

- A regra fica **centralizada** em `motion.css`: com `prefers-reduced-motion: reduce`, todos os tokens de duração viram `1ms`, distâncias viram `0` e entradas por transform são neutralizadas. Não duplique `@media (prefers-reduced-motion)` em componentes.
- Em JS (WAAPI/FLIP), use `prefersReducedMotion()` ou `animateFlipFromRect` (que já retorna `null` quando reduzido).
- Nunca use animação como único indicador de estado (loading/erro/sucesso precisam de texto/ícone/aria).
- Respeite `prefers-reduced-motion` também em animações de destaque (flash de resposta usa `--motion-duration-highlight`, que vira `1ms`).

## Anti-padrões

- Duração “no olho” (`180ms`, `300ms`, `430ms`) e `cubic-bezier` hardcoded em componente.
- Bounce/elastic/spring decorativo sem necessidade de produto.
- `transition-all` genérico em componentes novos (use `motion-control`, `motion-transform` ou propriedades explícitas).
- `will-change` permanente; use só durante uma animação específica, se medido necessário.
- Animar `backdrop-filter`, `filter: blur`, `box-shadow` grande ou `height:auto`.
- Várias animações concorrentes competindo com a ação principal (ex.: shake + bounce + glow ao mesmo tempo).
- Delay artificial para “parecer fluido”.

## Checklist de PR (motion)

- [ ] Usei tokens (`--motion-*` / `MOTION`) ou classes `motion-*` em vez de valores hardcoded?
- [ ] Escolhi a receita pela intenção (feedback, popover, painel, overlay, FLIP)?
- [ ] `prefers-reduced-motion` funciona sem media query/check local?
- [ ] No mobile: hover não é obrigatório, há feedback `active`, alvo de toque adequado e animação usa transform/opacity?
- [ ] Nada de blur/layout/box-shadow animado em área grande sem justificativa?
- [ ] `pnpm test` e `pnpm build` passando; smoke em desktop e viewport mobile?

## Status da migração

Migrado para tokens/primitivas:
- `CallOverlay.vue` (icon-pop → `motion-icon`, popover → `motion-pop`, overlay de foco com tokens, painéis → `motion-panel`, botões → `motion-control`)
- `ServerView.vue` (FLIP via `animateFlipFromRect`)
- `RemotePeerTile.vue` (popover → `motion-pop`, controles → `motion-control`)
- `UserProfilePopover.vue` (popover → `motion-pop`)
- `Modal.vue` (tokens de duração/easing; sem media query local)
- `Select.vue`, `ContextMenu.vue`, `ChannelSidebar.vue`, `GuildRail.vue`, `ConnectionPill.vue`
- `CallPipWindow.vue`, `tooltip.ts`, `MessageList.vue`, `MessageItem.vue` (highlight via token), `AudioRecordingBar.vue` (medidor via token instantâneo)

Ainda permitido como legado (migrar ao tocar): `transition-colors`/`duration-150` simples do Tailwind em hover de baixo risco, spinners `animate-spin` de loading e o flash/keyframe de resposta.
