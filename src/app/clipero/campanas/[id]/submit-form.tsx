"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { Loader2, Send, Wand2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { canonicalVideoUrl, makeVideoId } from "@/lib/tiktok/url";
import { submitClipAction } from "@/server/actions/submissions";
import { initialActionState } from "@/server/actions/types";

export function SubmitClipForm({
  campaignId,
  mockUsername,
  hashtags,
}: {
  campaignId: string;
  /** Solo en modo mock: usuario de la cuenta simulada, para generar un video de prueba. */
  mockUsername: string | null;
  hashtags: string[];
}) {
  const [state, action, pending] = useActionState(submitClipAction, initialActionState);
  const [url, setUrl] = useState("");
  const [disclosure, setDisclosure] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (!state.message) return;
    if (state.ok) {
      toast.success(state.message);
      formRef.current?.reset();
      setUrl("");
      setDisclosure(false);
    } else toast.error(state.message);
  }, [state]);

  return (
    <form ref={formRef} action={action} className="space-y-4" noValidate>
      <input type="hidden" name="campaignId" value={campaignId} />
      <div className="space-y-1.5">
        <Label htmlFor="videoUrl">Enlace de tu video en TikTok</Label>
        <Input
          id="videoUrl"
          name="videoUrl"
          type="url"
          inputMode="url"
          required
          autoComplete="off"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://www.tiktok.com/@tuusuario/video/7300000000000000000"
          className="h-11 text-base md:text-sm"
          aria-describedby="videoUrl-help"
          aria-invalid={Boolean(state.fieldErrors?.videoUrl)}
        />
        <p id="videoUrl-help" className="text-muted-foreground text-xs">
          Publica el clip en tu cuenta conectada y copia el enlace completo desde el navegador.
        </p>
        {mockUsername && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() =>
              setUrl(
                canonicalVideoUrl(
                  mockUsername,
                  makeVideoId(Date.now() / 1000, Math.floor(Math.random() * 2 ** 31)),
                ),
              )
            }
          >
            <Wand2 /> Usar un video de prueba
          </Button>
        )}
      </div>

      {mockUsername && (
        <div className="space-y-1.5">
          <Label htmlFor="mockCaption">Descripción del video (simulada)</Label>
          <Textarea
            id="mockCaption"
            name="mockCaption"
            rows={2}
            maxLength={2200}
            defaultValue={`Lo mejor del episodio 🔥 ${hashtags.join(" ")} #publicidad`.trim()}
          />
          <p className="text-muted-foreground text-xs">
            Modo de prueba: en producción la descripción se lee de TikTok.
          </p>
        </div>
      )}

      <div className="bg-muted/60 flex items-start gap-3 rounded-xl p-3">
        <Checkbox
          id="disclosure"
          name="disclosure"
          checked={disclosure}
          onCheckedChange={(v) => setDisclosure(v === true)}
          className="mt-0.5"
          aria-invalid={Boolean(state.fieldErrors?.disclosure)}
        />
        <Label htmlFor="disclosure" className="block text-sm leading-relaxed font-normal">
          Confirmo que activé la etiqueta <strong>«Contenido de marca»</strong> (o «Colaboración
          pagada») en TikTok para este video y que no es contenido político.
        </Label>
      </div>

      <Button type="submit" className="h-11 w-full sm:w-auto" disabled={pending || !disclosure}>
        {pending ? <Loader2 className="animate-spin" /> : <Send />} Enviar clip
      </Button>
    </form>
  );
}
