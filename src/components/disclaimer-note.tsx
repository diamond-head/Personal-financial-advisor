import { DISCLAIMER } from "@/lib/constants";

/** Quiet line. The recommendation result is the place the full sentence must appear. */
export function DisclaimerNote() {
  return <p className="text-sm leading-6 text-muted-foreground">{DISCLAIMER}</p>;
}
