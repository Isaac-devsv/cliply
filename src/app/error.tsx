"use client";

import { ErrorView } from "@/components/feedback/error-view";

export default function RootError(props: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="min-h-dvh">
      <ErrorView {...props} />
    </main>
  );
}
