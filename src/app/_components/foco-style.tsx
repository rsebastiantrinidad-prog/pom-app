import type { Foco, FocoColor } from "@/lib/pom";

/** Color de cada foco como variable CSS (cambia sola con el tema claro/oscuro). */
export const FOCO_VAR: Record<FocoColor, string> = {
  violeta: "var(--foco-violeta)",
  turquesa: "var(--foco-turquesa)",
  noche: "var(--foco-noche)",
  indigo: "var(--foco-indigo)",
  petroleo: "var(--foco-petroleo)",
  gris: "var(--foco-gris)",
};

/** Textura de cada color (clases literales, para que Tailwind las genere). */
export const FOCO_TEX: Record<FocoColor, string> = {
  violeta: "tex-violeta",
  turquesa: "tex-turquesa",
  noche: "tex-noche",
  indigo: "tex-indigo",
  petroleo: "tex-petroleo",
  gris: "tex-gris",
};

/** Punto de color del foco. */
export function FocoDot({ foco, className = "size-2.5" }: { foco: Pick<Foco, "color">; className?: string }) {
  return <span aria-hidden className={`inline-block shrink-0 rounded-full ${className}`} style={{ background: FOCO_VAR[foco.color] }} />;
}

/** Muestra con textura (para gráficos y leyendas). */
export function FocoSwatch({ foco, className = "size-3.5" }: { foco: Pick<Foco, "color">; className?: string }) {
  return <span aria-hidden className={`inline-block shrink-0 rounded-[3px] ${FOCO_TEX[foco.color]} ${className}`} />;
}

/** Nombre del foco con su punto de color. */
export function FocoTag({ foco, className = "" }: { foco: Pick<Foco, "color" | "name">; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 ${className}`}>
      <FocoDot foco={foco} className="size-2" />
      {foco.name}
    </span>
  );
}

export function FocoLegend({ focos }: { focos: Foco[] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs font-semibold text-muted">
      {focos.map((f) => (
        <li key={f.id} className="flex items-center gap-1.5">
          <FocoSwatch foco={f} /> {f.name}
        </li>
      ))}
    </ul>
  );
}
