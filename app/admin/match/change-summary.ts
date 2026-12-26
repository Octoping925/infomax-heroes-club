export type FieldChange = { readonly label: string; readonly from: string; readonly to: string };

/** 저장 전에 처음 불러온 값과 지금 값을 비교해 바뀐 필드만 뽑는다. */
export function diffFields<T extends object>(
  before: Readonly<Record<string, T>>,
  after: Readonly<Record<string, T>>,
  labelFor: (id: string, field: keyof T & string) => string,
  format: (value: unknown) => string = String,
): FieldChange[] {
  const show = (value: unknown) => (value === null || value === undefined || value === "" ? "-" : format(value));
  return Object.entries(after).flatMap(([id, next]) => {
    const prev = before[id];
    if (!prev) return [];
    return (Object.keys(next) as Array<keyof T & string>).flatMap((field) =>
      prev[field] === next[field]
        ? []
        : [{ label: labelFor(id, field), from: show(prev[field]), to: show(next[field]) }],
    );
  });
}

export function formatChangeMessage(
  changes: ReadonlyArray<FieldChange>,
  maxLines = 15,
): { readonly title: string; readonly description: string } | null {
  if (changes.length === 0) return null;
  const lines = changes.slice(0, maxLines).map((c) => `- ${c.label}: ${c.from} → ${c.to}`);
  if (changes.length > maxLines) lines.push(`…외 ${changes.length - maxLines}건`);
  return { title: `변경 ${changes.length}건을 저장할까요?`, description: lines.join("\n") };
}
