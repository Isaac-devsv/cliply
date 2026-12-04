"use client";

import { useActionState, useEffect } from "react";
import { Link2, Loader2, Unlink } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { connectTikTokAction, disconnectTikTokAction } from "@/server/actions/tiktok";
import { initialActionState, type ActionState } from "@/server/actions/types";

function useToast(state: ActionState) {
  useEffect(() => {
    if (!state.message) return;
    if (state.ok) toast.success(state.message);
    else toast.error(state.message);
  }, [state]);
}

export type TikTokCardAccount = {
  username: string;
  followers: string;
  connectedAt: string;
  isMock: boolean;
  expired: boolean;
};

export function TikTokCard({
  account,
  mode,
}: {
  account: TikTokCardAccount | null;
  mode: "mock" | "live";
}) {
  const [cState, connect, connecting] = useActionState(connectTikTokAction, initialActionState);
  const [dState, disconnect, disconnecting] = useActionState(
    disconnectTikTokAction,
    initialActionState,
  );
  useToast(cState);
  useToast(dState);

  return (
    <section
      id="tiktok"
      className="border-border bg-card rounded-2xl border p-5"
      aria-labelledby="tiktok-title"
    >
      <h2 id="tiktok-title" className="mb-1 text-lg font-semibold">
        Tu cuenta de TikTok
      </h2>
      {account && !account.expired ? (
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-sm">
            <p className="font-medium">
              @{account.username}
              {account.isMock && (
                <span className="bg-secondary ml-2 rounded-full px-2 py-0.5 text-xs font-normal">
                  simulada
                </span>
              )}
            </p>
            <p className="text-muted-foreground">
              {account.followers} seguidores · conectada el {account.connectedAt}
            </p>
          </div>
          <form
            action={disconnect}
            onSubmit={(e) => {
              if (
                !window.confirm(
                  "¿Desconectar tu cuenta de TikTok? No podrás enviar clips ni verificar vistas hasta que la vuelvas a conectar.",
                )
              )
                e.preventDefault();
            }}
          >
            <Button type="submit" variant="outline" className="h-10" disabled={disconnecting}>
              {disconnecting ? <Loader2 className="animate-spin" /> : <Unlink />} Desconectar
            </Button>
          </form>
        </div>
      ) : (
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-muted-foreground max-w-prose text-sm">
            {account?.expired
              ? "Tu conexión con TikTok venció. Vuelve a conectarla para seguir verificando vistas."
              : "Conéctala con el inicio de sesión oficial de TikTok. Solo leemos tu perfil básico y las estadísticas de los videos que envíes; nunca publicamos por ti."}
            {mode === "mock" && (
              <span className="mt-1 block text-xs">
                Modo de prueba: se conectará una cuenta simulada.
              </span>
            )}
          </p>
          <form action={connect}>
            <Button type="submit" className="h-10" disabled={connecting}>
              {connecting ? <Loader2 className="animate-spin" /> : <Link2 />}
              {account?.expired ? "Reconectar TikTok" : "Conectar TikTok"}
            </Button>
          </form>
        </div>
      )}
    </section>
  );
}
