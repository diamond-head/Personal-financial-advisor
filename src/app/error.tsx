"use client";

import { Button } from "@/components/ui/button";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="mx-auto w-full max-w-xl px-5 py-16">
      <h1 className="text-3xl">This page hit a problem.</h1>
      <p className="mt-3 text-muted-foreground">{error.message || "Something failed while loading."}</p>
      <Button className="mt-6 h-12 px-6 text-base" type="button" onClick={reset}>
        Try again
      </Button>
    </div>
  );
}
