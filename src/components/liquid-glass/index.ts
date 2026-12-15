// Liquid Glass — componentes de vidro em WebGL2, copiados VERBATIM do kit de
// bilalgursen/liquid-glass (MIT), v3.4.13 de 2026-12-12, pela registry do shadcn
// (https://liquidglass.onemorethink.dev/r/<peça>.json). Não editar à mão: para
// atualizar, baixar de novo da registry.
//
// Procedência e medições: docs/superpowers/capturas/fase-7-previa-vidro/README.md.
//
// O motor (engine.ts + glass-layer.tsx + dom-snapshot.ts) é o piso de qualquer
// peça daqui: 180 KB crus / ~53 KB gzip. Só usar em tela carregada sob demanda,
// nunca em peça alcançável pela casca — lá o Rollup joga tudo no arranque de
// todo mundo (+47 KB gzip medidos na fase 7).
export { GlassCard } from "./glass-card";
export { GlassSlideToConfirm } from "./glass-slide-to-confirm";
