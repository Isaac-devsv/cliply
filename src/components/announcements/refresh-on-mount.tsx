"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Refresca una vez para que el contador de la barra lateral refleje lo recién leído. */
export function RefreshOnMount() {
  const router = useRouter();
  useEffect(() => {
    router.refresh();
  }, [router]);
  return null;
}
