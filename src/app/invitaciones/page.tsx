import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { getSession, listUsers } from "@/lib/db/users";
import { Invitations } from "../_components/invitations";
import { Screen } from "../_components/screen";

export const metadata: Metadata = { title: "Invitaciones · PoM" };

async function List() {
  const users = await listUsers();
  return <Invitations users={users} />;
}

/** Más → Invitaciones (PER-165): solo para el administrador. */
export default async function InvitacionesPage() {
  await connection();
  // Solo el administrador: para el resto, la página no existe.
  const session = await getSession();
  if (session.status !== "ok" || session.user.role !== "admin") notFound();
  return (
    <Screen back="/mas" title="Invitaciones" subtitle="Quién puede usar PoM. Cada persona ve solo sus datos.">
      <Suspense fallback={<p className="text-sm text-muted">Cargando…</p>}>
        <List />
      </Suspense>
    </Screen>
  );
}
