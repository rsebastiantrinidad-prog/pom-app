"use client";

import { useState, useTransition } from "react";
import { UserPlus } from "lucide-react";
import { inviteUserAction, setUserAccessAction } from "@/app/actions";

export interface InvitedUser {
  id: string;
  email: string | null;
  role: "admin" | "member";
  created_at: string;
  last_seen_at: string | null;
  disabled_at: string | null;
}

const fmt = new Intl.DateTimeFormat("es-AR", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "America/Argentina/Cordoba",
});
const when = (iso: string) => fmt.format(new Date(iso)).replace(/\./g, "");

/** Invitaciones (PER-165): invitar por mail y quitar o devolver el acceso. */
export function Invitations({ users }: { users: InvitedUser[] }) {
  const [email, setEmail] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, okText: string) =>
    startTransition(async () => {
      setMsg(null);
      const res = await fn();
      setMsg(res.ok ? { ok: true, text: okText } : { ok: false, text: res.error ?? "Algo salió mal." });
    });

  return (
    <div className="flex flex-col gap-5">
      <form
        className="card flex flex-col gap-3 p-4"
        onSubmit={(e) => {
          e.preventDefault();
          const value = email;
          run(async () => {
            const res = await inviteUserAction(value);
            if (res.ok) setEmail("");
            return res;
          }, `Listo: ${value.trim().toLowerCase()} ya puede entrar con Google.`);
        }}
      >
        <label htmlFor="invite" className="font-bold">
          Invitar a alguien
        </label>
        <input
          id="invite"
          type="email"
          inputMode="email"
          autoComplete="off"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="nombre@gmail.com"
          className="rounded-xl border border-line bg-surface-2 px-3 py-3 text-base focus:border-primary focus:outline-none"
        />
        <button
          type="submit"
          disabled={pending || !email.trim()}
          className="press flex items-center justify-center gap-2 rounded-xl bg-primary py-3 font-bold text-primary-fg disabled:opacity-40"
        >
          <UserPlus className="size-4" /> Invitar
        </button>
        <p className="text-xs text-muted">
          La persona entra en la misma dirección de PoM con “Entrar con Google” usando ese mail. Arranca con sus propios
          focos y nadie ve sus datos.
        </p>
      </form>

      {msg && <p className={`text-sm font-bold ${msg.ok ? "text-accent-strong" : "text-red-600"}`}>{msg.text}</p>}

      <section className="flex flex-col gap-3">
        <h2 className="font-display text-3xl font-bold leading-none">Personas</h2>
        <ul className="card divide-y divide-line overflow-hidden">
          {users.map((u) => {
            const status = u.disabled_at
              ? "Sin acceso"
              : u.last_seen_at
                ? `Entró por última vez: ${when(u.last_seen_at)}`
                : "Invitada, todavía no entró";
            return (
              <li key={u.id} className={`flex items-center gap-3 px-4 py-3 ${u.disabled_at ? "opacity-60" : ""}`}>
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate font-bold">
                    {u.email ?? "(sin mail)"}
                    {u.role === "admin" && <span className="ml-2 text-xs font-bold text-primary">Administrador</span>}
                  </span>
                  <span className="text-xs text-muted">{status}</span>
                </div>
                {u.role !== "admin" && (
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() =>
                      run(
                        () => setUserAccessAction(u.id, !!u.disabled_at),
                        u.disabled_at ? "Acceso devuelto." : "Acceso quitado. Sus datos se conservan.",
                      )
                    }
                    className={`press shrink-0 rounded-full px-3 py-1.5 text-xs font-bold ${
                      u.disabled_at ? "bg-primary/10 text-primary" : "bg-surface-2 text-muted hover:text-red-600"
                    }`}
                  >
                    {u.disabled_at ? "Devolver acceso" : "Quitar acceso"}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
