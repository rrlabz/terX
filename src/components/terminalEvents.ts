interface TerminalTabHandlers {
  onData?: (data: string) => void;
  onClosed?: () => void;
  onReset?: () => void;
}

const tabHandlers = new Map<string, TerminalTabHandlers>();
const anyDataListeners = new Set<(tabId: string, data: string) => void>();
let isInitialized = false;

function ensureInitialized(): void {
  if (isInitialized) {
    return;
  }

  const ipc = window.electron?.ipcRenderer;
  if (!ipc) {
    return;
  }

  isInitialized = true;

  ipc.on('terminal:data', (_event: unknown, payload: { tabId?: string; data?: string }) => {
    const tabId = payload?.tabId;
    const data = payload?.data;
    if (!tabId || typeof data !== 'string') {
      return;
    }

    tabHandlers.get(tabId)?.onData?.(data);
    anyDataListeners.forEach((listener) => listener(tabId, data));
  });

  ipc.on('terminal:closed', (_event: unknown, payload: { tabId?: string }) => {
    const tabId = payload?.tabId;
    if (!tabId) {
      return;
    }
    tabHandlers.get(tabId)?.onClosed?.();
  });

  ipc.on('terminal:reset', (_event: unknown, payload: { tabId?: string }) => {
    const tabId = payload?.tabId;
    if (!tabId) {
      return;
    }
    tabHandlers.get(tabId)?.onReset?.();
  });
}

export function subscribeTerminalTab(tabId: string, handlers: TerminalTabHandlers): () => void {
  ensureInitialized();
  tabHandlers.set(tabId, handlers);
  return () => {
    if (tabHandlers.get(tabId) === handlers) {
      tabHandlers.delete(tabId);
    }
  };
}

export function subscribeAllTerminalData(listener: (tabId: string, data: string) => void): () => void {
  ensureInitialized();
  anyDataListeners.add(listener);
  return () => {
    anyDataListeners.delete(listener);
  };
}
