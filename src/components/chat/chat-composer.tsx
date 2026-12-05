"use client";

/* eslint-disable @next/next/no-img-element -- GIFs del CDN de GIPHY */
import { useEffect, useRef, useState } from "react";
import { Popover } from "radix-ui";
import { Loader2, Search, SendHorizontal, Smile } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EMOJI_GROUPS } from "@/lib/chat/emojis";
import { cn } from "@/lib/utils";

type Gif = { id: string; url: string; preview: string; title: string };

const POPOVER =
  "border-border bg-popover text-popover-foreground z-50 rounded-2xl border p-3 shadow-xl outline-none";

function EmojiPicker({ onPick }: { onPick: (e: string) => void }) {
  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <Button type="button" variant="ghost" size="icon" className="size-11 shrink-0" aria-label="Emojis">
          <Smile aria-hidden="true" />
        </Button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content side="top" align="start" sideOffset={8} className={cn(POPOVER, "w-80")}>
          <div className="max-h-72 space-y-3 overflow-y-auto pr-1">
            {EMOJI_GROUPS.map((g) => (
              <div key={g.label}>
                <p className="text-muted-foreground mb-1 text-[10px] font-semibold tracking-wider uppercase">
                  {g.label}
                </p>
                <div className="grid grid-cols-8 gap-0.5">
                  {g.emojis.map((e) => (
                    <button
                      key={e}
                      type="button"
                      onClick={() => onPick(e)}
                      className="hover:bg-muted focus-visible:ring-ring/50 grid size-8 place-items-center rounded-lg text-xl outline-none focus-visible:ring-2"
                      aria-label={`Insertar ${e}`}
                    >
                      {e}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

function GifPicker({ onPick }: { onPick: (url: string) => void }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [gifs, setGifs] = useState<Gif[]>([]);
  const [state, setState] = useState<"idle" | "loading" | "disabled" | "error">("idle");

  useEffect(() => {
    if (!open) return;
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      setState("loading");
      try {
        const r = await fetch(`/api/gifs?q=${encodeURIComponent(q)}`, { signal: ctrl.signal });
        const json = (await r.json()) as { enabled?: boolean; results?: Gif[]; error?: string };
        if (json.enabled === false) return setState("disabled");
        setGifs(json.results ?? []);
        setState(json.error ? "error" : "idle");
      } catch {
        if (!ctrl.signal.aborted) setState("error");
      }
    }, 300);
    return () => {
      ctrl.abort();
      clearTimeout(t);
    };
  }, [q, open]);

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-11 shrink-0 font-mono text-[11px] font-bold"
          aria-label="GIFs"
        >
          GIF
        </Button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content side="top" align="start" sideOffset={8} className={cn(POPOVER, "w-80")}>
          <label className="border-input bg-background mb-2 flex h-9 items-center gap-2 rounded-lg border px-2.5">
            <Search className="text-muted-foreground size-4" aria-hidden="true" />
            <span className="sr-only">Buscar GIF</span>
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Buscar GIFs…"
              className="w-full bg-transparent text-sm outline-none"
              autoFocus
            />
          </label>
          {state === "disabled" ? (
            <p className="text-muted-foreground py-8 text-center text-sm">
              Los GIFs aún no están activados en Cliply.
            </p>
          ) : (
            <div className="grid max-h-72 grid-cols-2 gap-1.5 overflow-y-auto pr-1">
              {state === "loading" && gifs.length === 0 && (
                <Loader2 className="text-muted-foreground col-span-2 mx-auto my-8 animate-spin" />
              )}
              {state === "error" && (
                <p className="text-muted-foreground col-span-2 py-6 text-center text-sm">
                  No pudimos cargar GIFs.
                </p>
              )}
              {gifs.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => {
                    onPick(g.url);
                    setOpen(false);
                  }}
                  className="bg-muted focus-visible:ring-ring/60 overflow-hidden rounded-lg outline-none focus-visible:ring-2"
                  aria-label={`Enviar GIF: ${g.title}`}
                >
                  <img src={g.preview} alt="" className="h-24 w-full object-cover" loading="lazy" />
                </button>
              ))}
            </div>
          )}
          <p className="text-muted-foreground mt-2 text-right text-[10px]">Powered by GIPHY</p>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

/**
 * Caja para escribir de todos los chats: texto, emojis y GIFs. Usa un <form> con
 * server action; los campos ocultos van como children. Enter envía, Shift+Enter salta línea.
 */
export function ChatComposer({
  action,
  pending,
  maxLength,
  placeholder = "Escribe un mensaje…",
  resetKey,
  children,
}: {
  action: (fd: FormData) => void;
  pending: boolean;
  maxLength: number;
  placeholder?: string;
  /** Cambia tras un envío correcto para limpiar la caja. */
  resetKey?: unknown;
  children?: React.ReactNode;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const gifRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    formRef.current?.reset();
    if (gifRef.current) gifRef.current.value = "";
  }, [resetKey]);

  function insertEmoji(e: string) {
    const el = textRef.current;
    if (!el) return;
    const start = el.selectionStart ?? el.value.length;
    const end = el.selectionEnd ?? el.value.length;
    el.value = el.value.slice(0, start) + e + el.value.slice(end);
    const pos = start + e.length;
    el.focus();
    el.setSelectionRange(pos, pos);
  }

  function sendGif(url: string) {
    if (!gifRef.current) return;
    gifRef.current.value = url;
    formRef.current?.requestSubmit();
  }

  return (
    <form
      ref={formRef}
      action={(fd) => {
        action(fd);
        if (gifRef.current) gifRef.current.value = "";
      }}
      className="flex items-end gap-1.5"
    >
      {children}
      <input ref={gifRef} type="hidden" name="gifUrl" defaultValue="" />
      <EmojiPicker onPick={insertEmoji} />
      <GifPicker onPick={sendGif} />
      <label htmlFor="chat-body" className="sr-only">
        Mensaje
      </label>
      <textarea
        ref={textRef}
        id="chat-body"
        name="body"
        rows={1}
        maxLength={maxLength}
        placeholder={placeholder}
        className="border-input bg-background focus-visible:ring-ring/50 field-sizing-content max-h-40 min-h-11 min-w-0 flex-1 resize-none rounded-xl border px-3.5 py-2.5 text-sm outline-none focus-visible:ring-[3px]"
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            if (e.currentTarget.value.trim()) formRef.current?.requestSubmit();
          }
        }}
      />
      <Button
        type="submit"
        variant="brand"
        size="icon"
        disabled={pending}
        aria-label="Enviar"
        className="size-11 shrink-0"
        onClick={(e) => {
          if (!textRef.current?.value.trim() && !gifRef.current?.value) e.preventDefault();
        }}
      >
        <SendHorizontal aria-hidden="true" />
      </Button>
    </form>
  );
}

/** GIF dentro de una burbuja de chat. */
export function ChatGif({ url }: { url: string }) {
  return (
    <img
      src={url}
      alt="GIF"
      loading="lazy"
      className="mt-1 max-h-56 w-auto max-w-full rounded-xl"
      referrerPolicy="no-referrer"
    />
  );
}
