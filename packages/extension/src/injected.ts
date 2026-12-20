export interface PageScanResult {
  url: string;
  results: { violations?: unknown[] };
  sources: Record<string, string>;
}

export function runAxeInPage(): Promise<PageScanResult> {
  const flatten = (target: unknown): string[] => {
    if (typeof target === 'string') return [target];
    if (Array.isArray(target)) return target.flatMap(flatten);
    return [];
  };

  const axe = (
    window as unknown as {
      axe?: { run: (context: Document, options: unknown) => Promise<unknown> };
    }
  ).axe;
  if (!axe) return Promise.reject(new Error('axe-core was not injected'));

  return axe.run(document, { resultTypes: ['violations'] }).then((results) => {
    const sources: Record<string, string> = {};
    const violations =
      (results as { violations?: { nodes?: { target?: unknown }[] }[] }).violations ?? [];
    for (const violation of violations) {
      for (const node of violation.nodes ?? []) {
        const flat = flatten(node.target);
        const selector = flat.join(' >> ');
        const first = flat[0];
        if (!first) continue;
        try {
          const raw = document
            .querySelector(first)
            ?.closest('[data-ally-source]')
            ?.getAttribute('data-ally-source');
          if (raw) sources[selector] = raw;
        } catch {
          // ignore selectors that cannot be queried
        }
      }
    }
    return {
      url: location.href,
      results: results as PageScanResult['results'],
      sources,
    };
  });
}
