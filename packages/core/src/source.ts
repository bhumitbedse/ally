import type { IssueSource } from './types.ts';

export function parseSourceLocation(value: string): IssueSource | undefined {
  const trimmed = value.trim();
  if (!trimmed) return undefined;

  const withColumn = /^(.*):(\d+):(\d+)$/.exec(trimmed);
  if (withColumn) {
    const line = Number.parseInt(withColumn[2]!, 10);
    const column = Number.parseInt(withColumn[3]!, 10);
    if (!Number.isFinite(line) || line < 1) return undefined;
    return {
      file: withColumn[1]!,
      line,
      ...(Number.isFinite(column) && column > 0 ? { column } : {}),
    };
  }

  const withLine = /^(.*):(\d+)$/.exec(trimmed);
  if (withLine) {
    const line = Number.parseInt(withLine[2]!, 10);
    if (!Number.isFinite(line) || line < 1) return undefined;
    return { file: withLine[1]!, line };
  }

  return undefined;
}

export function formatSourceLocation(source: IssueSource): string {
  return `${source.file}:${source.line}${source.column ? `:${source.column}` : ''}`;
}
