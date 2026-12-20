import { initAlly } from './index.ts';

export * from './index.ts';

const script =
  typeof document !== 'undefined' ? (document.currentScript as HTMLScriptElement | null) : null;

if (script) {
  const ingestKey = script.dataset.allyKey;
  if (ingestKey) {
    initAlly({
      ingestKey,
      apiUrl: script.dataset.allyApi,
      autoScan: script.dataset.allyAuto !== 'false',
    });
  }
}
