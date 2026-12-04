"use client";

import { ErrorView } from "@/components/feedback/error-view";

export default function PanelError(props: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <ErrorView {...props} homeHref="/anunciante" />;
}
