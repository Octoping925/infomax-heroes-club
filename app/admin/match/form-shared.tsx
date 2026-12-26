import type { PlayerListItem } from "@/app/api/players/route";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";

export function SelectField({
  id,
  label,
  value,
  options,
  onChange,
  disabled = false,
}: {
  readonly id: string;
  readonly label: string;
  readonly value: string;
  readonly options: ReadonlyArray<{ readonly id: string; readonly label: string }>;
  readonly onChange: (value: string) => void;
  readonly disabled?: boolean;
}) {
  return (
    <label className="space-y-2 text-sm font-medium text-gray-300">
      <span>{label}</span>
      <NativeSelect
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
        className="w-full"
      >
        <NativeSelectOption value="">선택</NativeSelectOption>
        {options.map((option) => (
          <NativeSelectOption key={option.id} value={option.id}>
            {option.label}
          </NativeSelectOption>
        ))}
      </NativeSelect>
    </label>
  );
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function readApiMessage(value: unknown, fallback: string): string {
  if (!isRecord(value)) return fallback;
  if (typeof value.error === "string") return value.error;
  return isRecord(value.error) && typeof value.error.message === "string" ? value.error.message : fallback;
}

export function toSelectOption(player: PlayerListItem): { readonly id: string; readonly label: string } {
  return { id: player.id, label: `${player.nickname} (${player.name})` };
}
