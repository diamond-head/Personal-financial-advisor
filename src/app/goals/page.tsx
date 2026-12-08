import type { Metadata } from "next";
import { GoalSimulator } from "@/components/goal-simulator";

export const metadata: Metadata = { title: "Goals" };

export default function Page() {
  return <GoalSimulator />;
}
