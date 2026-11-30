import { LogOut } from "lucide-react";
import { BrandIsotipo, BrandLogo } from "./brand";

/** URL de Cloudflare Access para cerrar la sesión (y poder entrar con otra cuenta). */
export const LOGOUT_URL = "/cdn-cgi/access/logout";

/** Pantalla para quien entró con Google pero no está invitado (PER-165). */
export function NoAccess({ email }: { email: string | null }) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center gap-6 px-6 text-center">
      <BrandIsotipo className="h-14 w-auto" />
      <div className="flex flex-col gap-2">
        <h1 className="font-display text-5xl font-bold leading-none">Todavía no tenés acceso</h1>
        <p className="text-muted">
          PoM es por invitación.
          {email ? (
            <>
              {" "}
              Pedile a quien te invitó que agregue <b className="text-foreground">{email}</b>.
            </>
          ) : (
            " No pudimos identificar tu cuenta."
          )}
        </p>
      </div>
      <a
        href={LOGOUT_URL}
        className="press flex items-center gap-2 rounded-2xl border border-line bg-surface px-5 py-3 font-bold shadow-[var(--shadow)]"
      >
        <LogOut className="size-4" /> Entrar con otra cuenta
      </a>
      <a href="/bienvenida.html" className="text-sm font-semibold text-muted underline">
        Qué es PoM
      </a>
      <BrandLogo className="mt-6 h-7 w-auto opacity-70" />
    </main>
  );
}
