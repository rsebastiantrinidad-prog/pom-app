import Link from "next/link";
import type { Metadata } from "next";
import { connection } from "next/server";
import { ChevronRight, Download, HelpCircle, LogOut, Settings2, Smartphone, Target, Users } from "lucide-react";
import { getSession } from "@/lib/db/users";
import { LOGOUT_URL } from "../_components/no-access";
import { BrandLogo } from "../_components/brand";
import { Screen } from "../_components/screen";

export const metadata: Metadata = { title: "Más · PoM" };

const rows = [
  { href: "/focos", icon: Target, title: "Focos", desc: "Tus categorías: nombre, color y meta diaria" },
  { href: "/movil", icon: Smartphone, title: "Uso del móvil", desc: "Cargá el tiempo de pantalla por app" },
  { href: "/ajustes", icon: Settings2, title: "Ajustes", desc: "Tema, avisos, horario opcional y apps del móvil" },
  { href: "/ajustes#como-funciona", icon: HelpCircle, title: "Cómo funciona", desc: "Qué es un PoM, los focos y el horario" },
];

/** Pestaña Más: todo lo que no es del día a día, en una lista simple. */
export default async function MasPage() {
  await connection();
  const session = await getSession();
  const isAdmin = session.status === "ok" && session.user.role === "admin";
  const list = isAdmin
    ? [...rows, { href: "/invitaciones", icon: Users, title: "Invitaciones", desc: "Quién puede usar PoM" }]
    : rows;
  return (
    <Screen title="Más">
      <ul className="card animate-fade-up divide-y divide-line overflow-hidden">
        {list.map(({ href, icon: Icon, title, desc }) => (
          <li key={href}>
            <Link href={href} className="press flex items-center gap-3 px-4 py-3.5 hover:bg-surface-2">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                <Icon className="size-5" />
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="font-bold">{title}</span>
                <span className="truncate text-xs text-muted">{desc}</span>
              </span>
              <ChevronRight className="size-5 text-muted" />
            </Link>
          </li>
        ))}
        {/* Copia de seguridad (PER-111): enlace común, el navegador descarga con la sesión de Access. */}
        <li>
          <a href="/exportar" download className="press flex items-center gap-3 px-4 py-3.5 hover:bg-surface-2">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent-strong">
              <Download className="size-5" />
            </span>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="font-bold">Descargar mis datos</span>
              <span className="truncate text-xs text-muted">Copia de seguridad en CSV (.zip)</span>
            </span>
          </a>
        </li>
      </ul>
      <a href="/privacidad.html" className="-mt-2 text-center text-xs font-semibold text-muted underline">
        Política de privacidad
      </a>
      {/* Cuenta: con qué mail entraste y cómo cambiar de cuenta. */}
      {session.status === "ok" && (
        <div className="card flex items-center gap-3 px-4 py-3">
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-xs font-semibold text-muted">Entraste como</span>
            <span className="truncate font-bold">{session.user.email}</span>
          </span>
          <a href={LOGOUT_URL} className="press flex items-center gap-1.5 text-sm font-bold text-muted hover:text-primary">
            <LogOut className="size-4" /> Salir
          </a>
        </div>
      )}
      <footer className="mt-auto flex flex-col items-center gap-2 pt-8 opacity-70">
        <BrandLogo className="h-7 w-auto" />
      </footer>
    </Screen>
  );
}
