import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { listFocos } from "@/lib/db/focos";
import { FocosEditor } from "../_components/focos-editor";
import { Screen } from "../_components/screen";

export const metadata: Metadata = { title: "Focos · PoM" };

async function Editor() {
  await connection();
  const focos = await listFocos();
  return <FocosEditor initial={focos} />;
}

/** Más → Focos (PER-155): las categorías a las que dedicás tus PoM. */
export default function FocosPage() {
  return (
    <Screen back="/mas" title="Focos" subtitle="A qué le dedicás tus bloques. Archivar no borra el historial.">
      <Suspense fallback={<p className="text-sm text-muted">Cargando…</p>}>
        <Editor />
      </Suspense>
    </Screen>
  );
}
