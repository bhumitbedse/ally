import { JSDOM } from 'jsdom';
import axe from 'axe-core';
import {
  normalizeAxeResults,
  type AxeResultsLike,
  type Issue,
  type NormalizeContext,
} from '@ally/core';

export async function scanHtml(html: string, urlForDom: string, ctx: NormalizeContext): Promise<Issue[]> {
  const dom = new JSDOM(html, {
    url: urlForDom,
    pretendToBeVisual: true,
    runScripts: 'outside-only',
  });

  try {
    dom.window.eval(axe.source);
    const axeInstance = (
      dom.window as unknown as {
        axe: { run: (doc: Document, options?: unknown) => Promise<unknown> };
      }
    ).axe;

    const results = await axeInstance.run(dom.window.document, { resultTypes: ['violations'] });
    return normalizeAxeResults(results as AxeResultsLike, ctx);
  } finally {
    dom.window.close();
  }
}
