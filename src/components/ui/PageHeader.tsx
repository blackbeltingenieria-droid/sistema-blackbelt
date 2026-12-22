// components/ui/PageHeader.tsx — cabecera común de página: dibujo del módulo, título, bajada corta y acciones.

import type { ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { Dibujo, dibujoDe } from './Dibujo';

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}

export function PageHeader({ title, subtitle, actions }: PageHeaderProps) {
  const dibujo = dibujoDe(useLocation().pathname);
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
      <div className="min-w-0 flex items-center gap-4">
        {dibujo && <Dibujo de={dibujo} tam={76} className="shrink-0 max-sm:w-14 max-sm:h-12" />}
        <div className="min-w-0">
          <h1 className="bb-titulo">{title}</h1>
          {subtitle && <p className="bb-body text-sm text-ink-soft mt-0.5">{subtitle}</p>}
        </div>
      </div>
      {actions && <div className="flex flex-col sm:flex-row gap-2 shrink-0">{actions}</div>}
    </div>
  );
}
