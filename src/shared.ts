/**
 * 공유 유틸리티 — MCP 도구 핸들러 공통 함수
 */

export const MAX_CONTENT_LENGTH = 8000;

export function truncate(text: string, max = MAX_CONTENT_LENGTH): string {
  if (text.length <= max) return text;
  return text.substring(0, max) + "\n\n... (내용이 길어 일부만 표시)";
}

/**
 * offset 기반 본문 윈도우 추출.
 * 큰 본문(판례 의견서 등)을 여러 호출로 나눠 가져올 때 사용.
 *
 * 단순 substring보다 메타데이터가 많아: hasMore/totalLength로 LLM이
 * 다음 호출을 판단하고, windowStart/windowEnd로 사용자에게 위치를 보여줄 수 있다.
 */
interface TruncateWindowOptions {
  max?: number;
  offset?: number;
}

interface TruncateWindowResult {
  text: string;
  totalLength: number;
  windowStart: number;
  windowEnd: number;
  hasMore: boolean;
}

export function truncateWindow(
  text: string,
  options: TruncateWindowOptions = {},
): TruncateWindowResult {
  const total = text.length;
  const max = Math.max(1, options.max ?? MAX_CONTENT_LENGTH);
  const start = Math.min(Math.max(0, options.offset ?? 0), total);
  const end = Math.min(start + max, total);
  return {
    text: text.substring(start, end),
    totalLength: total,
    windowStart: start,
    windowEnd: end,
    hasMore: end < total,
  };
}

export function errorResponse(label: string, error: unknown) {
  const message = error instanceof Error ? error.message : "알 수 없는 오류";
  return {
    content: [{ type: "text" as const, text: `${label} 오류: ${message}` }],
    isError: true,
  };
}

/** HTML 태그·엔티티 제거. 도메인 비종속 공유 유틸. */
/**
 * 숫자 문자참조(&#13; · &#x0A; 등)를 실제 문자로 푼다. fast-xml-parser 는 이를 풀지 않으며,
 * 법제처 별표내용은 줄바꿈을 &#13;&#10; 로 보낸다 — 지우면 표가 한 줄로 붙는다.
 * 줄바꿈·탭 외 제어문자는 버린다.
 */
function decodeNumericEntity(_: string, hex: string | undefined, dec: string | undefined): string {
  const code = hex !== undefined ? parseInt(hex, 16) : Number(dec);
  if (!Number.isFinite(code) || code > 0x10ffff) return "";
  if (code === 10 || code === 13 || code === 9) return String.fromCharCode(code);
  if (code < 32 || code === 127) return "";
  return String.fromCodePoint(code);
}

export function stripHtmlTags(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    // &amp; 를 풀기 전에 처리 — "&amp;#13;" 이 문자참조로 둔갑하지 않게
    .replace(/&#(?:[xX]([0-9a-fA-F]+)|(\d+));/g, decodeNumericEntity)
    .replace(/\r\n?/g, "\n")
    .replace(/&nbsp;/g, " ")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&middot;/g, "·")
    .replace(/&hellip;/g, "…")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
