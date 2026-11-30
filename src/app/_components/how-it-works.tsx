import { CalendarClock, Target, Timer } from "lucide-react";

/** Explicación breve de cómo funciona PoM, arriba de la configuración. */
export function HowItWorks({ pomMinutes, restMinutes }: { pomMinutes: number; restMinutes: number }) {
  const items = [
    {
      icon: Timer,
      title: "Qué es un PoM",
      text: (
        <>
          Un bloque de <b>{pomMinutes} minutos de foco</b> en una sola tarea, seguido de{" "}
          <b>{restMinutes} minutos de descanso</b>. Antes de empezar escribís qué vas a lograr; al terminar, lo valorás
          con estrellas. Solo cuenta si llegás al final sin interrumpirlo.
        </>
      ),
    },
    {
      icon: Target,
      title: "Qué es un foco",
      text: (
        <>
          Es a qué le dedicás el bloque: por ejemplo <b>Driven By People</b>, <b>Estudio</b> o <b>Casa</b>. Los creás vos en{" "}
          <b>Más → Focos</b>, cada uno con su color y, si querés, una <b>meta diaria</b> (ej. 5 h). Con la meta, la app te
          muestra un anillo que se cierra al cumplirla.
        </>
      ),
    },
    {
      icon: CalendarClock,
      title: "Horario (opcional)",
      text: (
        <>
          Si cargás tus horarios, la app mira la hora y te sugiere el foco que te toca, con cuántos bloques planificaste
          (<b>“bloque 3 de 8”</b>). Si no cargás nada, te propone el último foco que usaste.
        </>
      ),
    },
  ];

  return (
    <section id="como-funciona" className="scroll-mt-4 rounded-2xl flex animate-fade-up flex-col gap-4 border border-line bg-surface p-5 shadow-[var(--shadow)]">
      <h2 className="font-display text-3xl font-bold leading-none">Cómo funciona</h2>
      <ul className="flex flex-col gap-4">
        {items.map(({ icon: Icon, title, text }) => (
          <li key={title} className="flex gap-3">
            <span className="rounded-xl grid size-9 shrink-0 place-items-center bg-primary/10 text-primary">
              <Icon className="size-5" />
            </span>
            <div className="flex flex-col gap-0.5">
              <p className="font-bold">{title}</p>
              <p className="text-sm leading-relaxed text-muted [&_b]:font-bold [&_b]:text-foreground">{text}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
