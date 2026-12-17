import { Flame, Snowflake, Sun } from "lucide-react";
import { STAGE_LABELS, TEMPERATURE_LABELS, label } from "./leads";

export function StageBadge({ stage }: { stage: string }) {
  return <span className={`crm-stage is-${stage}`}>{label(STAGE_LABELS, stage)}</span>;
}

export function TempBadge({ temperature }: { temperature: string | null }) {
  if (!temperature) return null;
  const Icon = temperature === "hot" ? Flame : temperature === "warm" ? Sun : Snowflake;
  return <span className={`crm-temp is-${temperature}`}><Icon size={12} /> {label(TEMPERATURE_LABELS, temperature)}</span>;
}
