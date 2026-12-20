interface Chrome {
  tabs: {
    query(queryInfo: { active: boolean; currentWindow: boolean }): Promise<{ id?: number }[]>;
  };
  scripting: {
    executeScript<Result = unknown>(injection: {
      target: { tabId: number };
      files: string[];
    }): Promise<{ result?: Result }[]>;
    executeScript<Result = unknown>(injection: {
      target: { tabId: number };
      func: () => unknown;
    }): Promise<{ result?: Result }[]>;
  };
  storage?: {
    local: {
      get(keys: string[]): Promise<Record<string, string | undefined>>;
      set(items: Record<string, string>): Promise<void>;
    };
  };
}

declare const chrome: Chrome;
