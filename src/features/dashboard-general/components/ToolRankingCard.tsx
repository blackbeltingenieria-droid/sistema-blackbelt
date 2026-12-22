// features/dashboard-general/components/ToolRankingCard.tsx — gasto en herramientas digitales por proveedor.
import { ListaBarras } from '../../../components/ui/visual';
import type { ToolRank } from '../domain/tool-ranking';

export const ToolRankingCard = ({ ranking, onTrace }: { ranking: ToolRank[]; onTrace: (title: string, ids: number[]) => void }) => (
  <section className="pn"><h2>Herramientas digitales</h2>
    <ListaBarras items={ranking.map((r) => ({ key: r.name, name: r.name, amount: r.total, ids: r.ids }))} vacio="Sin gasto en herramientas este mes." onAbrir={(n, ids) => onTrace(`Herramienta ${n}`, ids)} />
  </section>
);
