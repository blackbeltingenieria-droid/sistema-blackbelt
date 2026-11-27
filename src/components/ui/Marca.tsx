// components/ui/Marca.tsx
// Marca de BlackBelt Group: isotipo de la llama + BLACKBELT / GROUP (fondos oscuros) y logo completo (fondos claros).

export function MarcaGroup({ subtitulo = 'Group' }: { subtitulo?: string }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <img src="/marca/isotipo-oscuro.png" alt="" width={24} height={44} className="h-11 w-auto shrink-0" />
      <span className="leading-none">
        <span className="block bb-display font-semibold text-paper tracking-[0.18em] text-[15px]">BLACK<span className="text-gold">BELT</span></span>
        <span className="block text-[length:var(--fs-mini)] tracking-[0.32em] text-white/60 mt-1 uppercase">{subtitulo}</span>
      </span>
    </span>
  );
}

export function LogoBlackBelt({ subtitulo }: { subtitulo?: string }) {
  return (
    <div className="text-center">
      <img src="/marca/logo-claro.png" alt="BlackBelt" width={220} height={132} className="mx-auto w-[220px] h-auto" />
      {subtitulo && <div className="mt-2 text-[length:var(--fs-mini)] uppercase tracking-[0.3em] text-ink-soft">{subtitulo}</div>}
    </div>
  );
}
