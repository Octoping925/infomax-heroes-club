export interface MarkdownSection {
  readonly id: string | null;
  readonly title: string | null;
  readonly body: string;
}

const FENCE_OPEN_REGEX = /^(\s{0,3})(`{3,}|~{3,})/;
const H2_REGEX = /^##\s+(.+?)\s*#*\s*$/;

function stripInlineMarkdown(title: string): string {
  return title
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/__([^_]+)__/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/_([^_]+)_/g, "$1")
    .trim();
}

export function slugifySectionHeading(title: string, fallbackIndex: number): string {
  const plain = stripInlineMarkdown(title)
    .toLowerCase()
    .replace(/[^a-z0-9가-힣\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-");

  return plain ? `fb-${plain}` : `fb-section-${fallbackIndex}`;
}

/**
 * 마크다운 문서를 ATX 2단계 제목(`## `) 기준으로 섹션 목록으로 분리한다.
 * 펜스 코드블록(``` 또는 ~~~) 내부의 `## ` 줄은 제목으로 오인하지 않는다.
 */
export function splitMarkdownSections(markdown: string): MarkdownSection[] {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const sections: MarkdownSection[] = [];
  const usedIds = new Map<string, number>();

  let currentTitle: string | null = null;
  let currentId: string | null = null;
  let buffer: string[] = [];
  let activeFence: { readonly char: string; readonly length: number } | null = null;
  let headingCount = 0;

  const flush = () => {
    const body = buffer.join("\n").trim();
    if (currentTitle !== null || body.length > 0) {
      sections.push({ id: currentId, title: currentTitle, body });
    }
    buffer = [];
  };

  for (const line of lines) {
    if (activeFence !== null) {
      buffer.push(line);
      const closePattern = new RegExp(`^\\s{0,3}${activeFence.char}{${activeFence.length},}\\s*$`);
      if (closePattern.test(line)) {
        activeFence = null;
      }
      continue;
    }

    const fenceMatch = FENCE_OPEN_REGEX.exec(line);
    if (fenceMatch) {
      const marker = fenceMatch[2];
      activeFence = { char: marker[0], length: marker.length };
      buffer.push(line);
      continue;
    }

    const h2Match = H2_REGEX.exec(line);
    if (h2Match) {
      flush();
      headingCount += 1;
      const rawTitle = stripInlineMarkdown(h2Match[1]);
      const baseId = slugifySectionHeading(rawTitle, headingCount);
      const seen = usedIds.get(baseId) ?? 0;
      usedIds.set(baseId, seen + 1);
      currentTitle = rawTitle;
      currentId = seen === 0 ? baseId : `${baseId}-${seen + 1}`;
      continue;
    }

    buffer.push(line);
  }

  flush();
  return sections;
}
