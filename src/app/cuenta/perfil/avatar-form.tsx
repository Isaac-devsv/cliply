"use client";

import { useActionState, useEffect, useRef, useTransition } from "react";
import { Camera, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { UserAvatar } from "@/components/user-avatar";
import { Button } from "@/components/ui/button";
import { removeAvatarAction, uploadAvatarAction } from "@/server/actions/account";
import { initialActionState } from "@/server/actions/types";

export function AvatarForm({ image, name }: { image: string | null; name: string }) {
  const [state, action, pending] = useActionState(uploadAvatarAction, initialActionState);
  const [removing, startRemove] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (!state.message) return;
    if (state.ok) toast.success(state.message);
    else toast.error(state.message);
  }, [state]);

  return (
    <div className="flex flex-col items-center gap-3">
      <form ref={formRef} action={action} className="group relative">
        <UserAvatar image={image} name={name} className="size-24 rounded-3xl text-3xl" />
        <label
          className="bg-background/70 focus-within:ring-ring/60 absolute inset-0 grid cursor-pointer place-items-center rounded-3xl opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100 focus-within:ring-3"
          aria-label="Cambiar foto de perfil"
        >
          {pending ? <Loader2 className="size-6 animate-spin" /> : <Camera className="size-6" />}
          <input
            type="file"
            name="avatar"
            accept="image/png,image/jpeg,image/webp"
            className="sr-only"
            onChange={() => formRef.current?.requestSubmit()}
          />
        </label>
      </form>
      <div className="flex gap-1">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => formRef.current?.querySelector("input")?.click()}
          disabled={pending}
        >
          <Camera /> {image ? "Cambiar" : "Subir foto"}
        </Button>
        {image && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={removing}
            onClick={() =>
              startRemove(async () => {
                const r = await removeAvatarAction();
                if (r.ok) toast.success(r.message);
                else toast.error(r.message ?? "No se pudo quitar");
              })
            }
          >
            <Trash2 /> Quitar
          </Button>
        )}
      </div>
      <p className="text-muted-foreground text-xs">JPG, PNG o WebP · máx. 2 MB</p>
    </div>
  );
}
