import React, { useCallback, useEffect, useRef } from 'react';
import { Terminal as XTerm } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import { WebglAddon } from '@xterm/addon-webgl';
import '@xterm/xterm/css/xterm.css';
import { subscribeTerminalTab } from './terminalEvents';

interface TerminalProps {
  tabId: string;
  connectionName: string;
  isActive: boolean;
  scrollback: number;
  fontSize: number;
}

const Terminal: React.FC<TerminalProps> = ({ tabId, connectionName, isActive, scrollback, fontSize }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const terminalRef = useRef<XTerm | null>(null);
  const fitAddonRef = useRef<FitAddon | null>(null);
  const webglAddonRef = useRef<WebglAddon | null>(null);
  const isActiveRef = useRef<boolean>(isActive);
  const resizeRafRef = useRef<number | null>(null);
  const lastCopiedSelectionRef = useRef<string>('');

  useEffect(() => {
    isActiveRef.current = isActive;
  }, [isActive]);

  const focusTerminal = useCallback(() => {
    if (terminalRef.current) {
      terminalRef.current.focus();
    }
  }, []);

  const fitAndResizeTerminal = useCallback(() => {
    if (!isActiveRef.current || !fitAddonRef.current || !terminalRef.current) {
      return;
    }

    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) {
      return;
    }

    try {
      fitAddonRef.current.fit();

      // Always sync the current dimensions to the backend PTY after fitting.
      // xterm's onResize callback only fires when cols/rows actually *change*,
      // but the backend PTY can be out-of-sync after tab switches, initial spawn
      // (which uses hardcoded 120x30), or if a previous resize IPC was dropped.
      // Sending unconditionally ensures the remote shell's COLUMNS/LINES always
      // match the visible terminal, fixing line-wrap/backspace overlap and Vim sizing.
      const term = terminalRef.current;
      if (term) {
        window.electron?.ipcRenderer.invoke('terminal:resize', {
          tabId,
          cols: term.cols,
          rows: term.rows,
        });
      }
    } catch (error) {
      console.error('Failed to fit terminal:', error);
    }
  }, [tabId]);

  const scheduleFitAndResize = useCallback(() => {
    if (resizeRafRef.current !== null) {
      cancelAnimationFrame(resizeRafRef.current);
    }

    resizeRafRef.current = requestAnimationFrame(() => {
      resizeRafRef.current = null;
      fitAndResizeTerminal();
    });
  }, [fitAndResizeTerminal]);

  useEffect(() => {
    if (!containerRef.current) return;

    // Initialize xterm
    const term = new XTerm({
      theme: {
        background: '#0C0C0C',
        foreground: '#CCCCCC',
        cursor: '#FFFFFF',
        cursorAccent: '#0C0C0C',
        selectionBackground: '#FFFFFF',
        selectionForeground: '#000000',
        black: '#0C0C0C',
        red: '#C50F1F',
        green: '#13A10E',
        yellow: '#C19C00',
        blue: '#0037DA',
        magenta: '#881798',
        cyan: '#3A96DD',
        white: '#CCCCCC',
        brightBlack: '#767676',
        brightRed: '#E74856',
        brightGreen: '#16C60C',
        brightYellow: '#F9F1A5',
        brightBlue: '#3B78FF',
        brightMagenta: '#B4009E',
        brightCyan: '#61D6D6',
        brightWhite: '#F2F2F2',
      },
      fontFamily: '"SF Mono", Menlo, Monaco, "Cascadia Mono", Consolas, "Lucida Console", monospace',
      fontSize: Math.max(8, Math.min(32, fontSize || 12)),
      lineHeight: 1.2,
      scrollback: Math.max(500, Math.min(200000, scrollback || 10000)),
      convertEol: false,
      macOptionClickForcesSelection: true,
    });

    const fitAddon = new FitAddon();
    term.loadAddon(fitAddon);

    term.open(containerRef.current);
    terminalRef.current = term;
    fitAddonRef.current = fitAddon;

    // Delay initial fit so layout is ready.
    const initialFitTimer = window.setTimeout(() => {
      scheduleFitAndResize(); // fit() now also syncs dimensions to the backend
      if (isActiveRef.current) {
        term.focus();
      }
    }, 100);

    // Safety net: re-fit after a longer delay to handle slow layout cases.
    // The first fit at 100ms can sometimes run before the container has its
    // final dimensions (e.g., CSS transitions, lazy rendering).
    const safetyFitTimer = window.setTimeout(() => {
      scheduleFitAndResize();
    }, 300);

    // Handle terminal input
    const inputDisposable = term.onData((input: string) => {
      window.electron?.ipcRenderer.send('terminal:input', { tabId, input });
    });

    const selectionDisposable = term.onSelectionChange(() => {
      const selection = term.getSelection();
      const trimmed = selection?.trim();
      if (!trimmed) {
        return;
      }

      if (trimmed === lastCopiedSelectionRef.current) {
        return;
      }

      lastCopiedSelectionRef.current = trimmed;
      void window.electron?.ipcRenderer.invoke('clipboard:write-text', selection);
    });

    const cleanupTabEvents = subscribeTerminalTab(tabId, {
      onData: (data: string) => {
        terminalRef.current?.write(data);
      },
      onClosed: () => {
        terminalRef.current?.write('\r\n\r\n[Connection closed]\r\n');
      },
      onReset: () => {
        if (terminalRef.current) {
          terminalRef.current.clear();
          terminalRef.current.write('[Reconnecting...]\r\n');
        }
      },
    });

    // Handle window resize
    const handleResize = () => {
      scheduleFitAndResize();
    };

    window.addEventListener('resize', handleResize);

    const observer = new ResizeObserver(() => {
      scheduleFitAndResize();
    });

    if (containerRef.current) {
      observer.observe(containerRef.current);
    }

    return () => {
      window.clearTimeout(initialFitTimer);
      window.clearTimeout(safetyFitTimer);
      if (resizeRafRef.current !== null) {
        cancelAnimationFrame(resizeRafRef.current);
        resizeRafRef.current = null;
      }
      inputDisposable.dispose();
      selectionDisposable.dispose();
      window.removeEventListener('resize', handleResize);
      observer.disconnect();
      cleanupTabEvents();
      try {
        webglAddonRef.current?.dispose();
      } catch (e) {
        // Ignore WebGL dispose errors
      }
      webglAddonRef.current = null;
      try {
        term.dispose();
      } catch (e) {
        // Ignore xterm.js dispose errors
      }
      terminalRef.current = null;
      fitAddonRef.current = null;
    };
  }, [scheduleFitAndResize, tabId]); // Removed fontSize and scrollback to prevent buffer clearing

  useEffect(() => {
    if (terminalRef.current) {
      terminalRef.current.options.fontSize = Math.max(8, Math.min(32, fontSize || 12));
      terminalRef.current.options.scrollback = Math.max(500, Math.min(200000, scrollback || 10000));
      scheduleFitAndResize();
    }
  }, [fontSize, scrollback, scheduleFitAndResize]);

  useEffect(() => {
    const term = terminalRef.current;

    if (!isActive) {
      if (webglAddonRef.current) {
        try {
          webglAddonRef.current.dispose();
        } catch (e) {
          // Ignore WebGL dispose errors
        }
        webglAddonRef.current = null;
      }
      return;
    }

    if (term && !webglAddonRef.current) {
      try {
        const webglAddon = new WebglAddon();
        webglAddon.onContextLoss(() => {
          try {
            webglAddon.dispose();
          } catch (e) {
            // Ignore WebGL dispose errors
          }
          if (webglAddonRef.current === webglAddon) {
            webglAddonRef.current = null;
          }
        });
        term.loadAddon(webglAddon);
        webglAddonRef.current = webglAddon;
      } catch {
        // Fallback to default xterm renderer when WebGL2 is unavailable (e.g. VMs, RDP).
      }
    }

    // Fit immediately for responsiveness.
    scheduleFitAndResize();
    focusTerminal();

    // Safety net: re-fit after a delay. When a tab transitions from
    // display:none → display:block, the first requestAnimationFrame can fire
    // before the browser has fully settled the layout. This second fit
    // guarantees the remote shell's COLUMNS/LINES match the visible terminal.
    const activationSafetyFit = window.setTimeout(() => {
      scheduleFitAndResize();
    }, 100);

    return () => window.clearTimeout(activationSafetyFit);
  }, [focusTerminal, isActive, scheduleFitAndResize]);

  return (
    <div
      ref={containerRef}
      onClick={focusTerminal}
      onContextMenu={async (e) => {
        e.preventDefault();
        focusTerminal();

        try {
          const result = await window.electron?.ipcRenderer.invoke('clipboard:read-text');
          const text = result?.text;
          if (typeof text === 'string' && text.length > 0) {
            window.electron?.ipcRenderer.send('terminal:input', { tabId, input: text });
          }
        } catch (error) {
          console.error('Failed to paste clipboard text:', error);
        }
      }}
      tabIndex={0}
      style={{
        width: '100%',
        height: '100%',
        overflow: 'hidden',
      }}
    />
  );
};

export default Terminal;
