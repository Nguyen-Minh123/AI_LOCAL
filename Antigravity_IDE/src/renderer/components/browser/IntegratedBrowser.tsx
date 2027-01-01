import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  RotateCw,
  Home,
  Camera,
  Sparkles,
  ExternalLink,
  Loader2,
} from 'lucide-react';
import { ArtifactRecord, LangCode } from '@shared/types';

interface WebviewElementLike extends HTMLElement {
  src: string;
  getURL: () => string;
  getWebContentsId: () => number;
  goBack: () => void;
  goForward: () => void;
  reload: () => void;
  canGoBack: () => boolean;
  canGoForward: () => boolean;
  loadURL: (url: string) => void;
}

interface IntegratedBrowserProps {
  homeUrl: string;
  language: LangCode;
  onArtifactCreated: (art: ArtifactRecord) => void;
  onSendInspectionToAgent: (summary: string) => void;
}

export const IntegratedBrowser: React.FC<IntegratedBrowserProps> = ({
  homeUrl,
  language,
  onArtifactCreated,
  onSendInspectionToAgent,
}) => {
  const webviewRef = useRef<WebviewElementLike | null>(null);
  const [urlInput, setUrlInput] = useState(homeUrl);
  const [currentUrl, setCurrentUrl] = useState(homeUrl);
  const [loading, setLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    if (homeUrl && homeUrl !== currentUrl) {
      setUrlInput(homeUrl);
      setCurrentUrl(homeUrl);
      try {
        webviewRef.current?.loadURL(homeUrl);
      } catch {
        if (webviewRef.current) webviewRef.current.src = homeUrl;
      }
    }
  }, [homeUrl]);

  useEffect(() => {
    const wv = webviewRef.current;
    if (!wv) return;
    const onStart = () => setLoading(true);
    const onStop = () => {
      setLoading(false);
      try {
        const u = wv.getURL();
        if (u && !u.startsWith('data:')) {
          setCurrentUrl(u);
          setUrlInput(u);
        }
      } catch {
        // ignore
      }
    };
    const onNav = (e: Event) => {
      const evt = e as Event & { url?: string };
      if (evt.url && !evt.url.startsWith('data:')) {
        setCurrentUrl(evt.url);
        setUrlInput(evt.url);
      }
    };
    wv.addEventListener('did-start-loading', onStart);
    wv.addEventListener('did-stop-loading', onStop);
    wv.addEventListener('did-navigate', onNav);
    return () => {
      wv.removeEventListener('did-start-loading', onStart);
      wv.removeEventListener('did-stop-loading', onStop);
      wv.removeEventListener('did-navigate', onNav);
    };
  }, []);

  useEffect(() => {
    return window.antigravity.browser.onRequestScreenshot(async (req) => {
      const wv = webviewRef.current;
      if (!wv) {
        await window.antigravity.browser.submitScreenshotResult(req.requestId, null, 'No webview mounted');
        return;
      }
      try {
        if (req.url) {
          setUrlInput(req.url);
          wv.loadURL(req.url);
          await new Promise((r) => setTimeout(r, 1200));
        }
        const wcId = wv.getWebContentsId();
        const art = await window.antigravity.browser.captureScreenshot(wcId, req.label, req.agentId);
        if (art) onArtifactCreated(art);
        await window.antigravity.browser.submitScreenshotResult(req.requestId, art);
      } catch (err) {
        await window.antigravity.browser.submitScreenshotResult(req.requestId, null, (err as Error).message);
      }
    });
  }, [onArtifactCreated]);

  const navigate = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) return;
    const normalized =
      trimmed.startsWith('http://') ||
      trimmed.startsWith('https://') ||
      trimmed.startsWith('file://') ||
      trimmed.startsWith('data:')
        ? trimmed
        : `http://${trimmed}`;
    setUrlInput(normalized);
    setCurrentUrl(normalized);
    try {
      webviewRef.current?.loadURL(normalized);
    } catch {
      if (webviewRef.current) webviewRef.current.src = normalized;
    }
  };

  const captureNow = async () => {
    const wv = webviewRef.current;
    if (!wv) return;
    try {
      setStatusMsg(language === 'vi' ? 'Đang chụp ảnh...' : 'Capturing...');
      const art = await window.antigravity.browser.captureScreenshot(wv.getWebContentsId(), `Preview: ${currentUrl.slice(0, 40)}`);
      if (art) {
        onArtifactCreated(art);
        setStatusMsg(language === 'vi' ? 'Đã lưu Artifact ảnh chụp!' : 'Saved screenshot artifact!');
      } else {
        setStatusMsg(language === 'vi' ? 'Không thể chụp trang này.' : 'Capture failed.');
      }
    } catch (err) {
      setStatusMsg((err as Error).message);
    }
    setTimeout(() => setStatusMsg(null), 2500);
  };

  const inspectWithAi = async () => {
    const wv = webviewRef.current;
    if (!wv) return;
    const info = await window.antigravity.browser.inspectPageDom(wv.getWebContentsId());
    if (!info.ok) {
      setStatusMsg(info.error || 'Inspect failed');
      return;
    }
    const summary = `Please inspect the rendered page in the integrated browser:\nURL: ${info.url}\nTitle: ${info.title}\nBroken images/errors: ${
      info.errors?.length ? info.errors.join('; ') : 'None'
    }\n\nVisible text preview:\n${info.textPreview || '(empty)'}`;
    onSendInspectionToAgent(summary);
  };

  return (
    <div className="h-full w-full flex flex-col bg-ide-editor overflow-hidden">
      <div className="h-9 px-2 bg-ide-sidebar border-b border-ide-border flex items-center gap-1.5 shrink-0">
        <button
          onClick={() => webviewRef.current?.goBack()}
          className="p-1 rounded hover:bg-ide-hover text-ide-muted hover:text-ide-text"
          title="Back"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={() => webviewRef.current?.goForward()}
          className="p-1 rounded hover:bg-ide-hover text-ide-muted hover:text-ide-text"
          title="Forward"
        >
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={() => webviewRef.current?.reload()}
          className="p-1 rounded hover:bg-ide-hover text-ide-muted hover:text-ide-text"
          title="Refresh"
        >
          {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin text-ide-text" /> : <RotateCw className="w-3.5 h-3.5" />}
        </button>
        <button
          onClick={() => navigate('http://127.0.0.1:3099')}
          className="p-1 rounded hover:bg-ide-hover text-ide-muted hover:text-ide-text"
          title="Workspace Preview Home"
        >
          <Home className="w-3.5 h-3.5" />
        </button>

        <input
          value={urlInput.startsWith('data:') ? 'inline-preview://html' : urlInput}
          onChange={(e) => setUrlInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') navigate(urlInput);
          }}
          className="flex-1 h-6 px-2.5 rounded-md bg-ide-bg border border-ide-border text-[12px] text-ide-text outline-none focus:border-ide-muted selectable"
          placeholder="http://127.0.0.1:3099"
        />

        <button
          onClick={captureNow}
          className="px-2 py-1 rounded-md bg-ide-panel border border-ide-border hover:bg-ide-hover flex items-center gap-1 text-[11px] text-ide-text shrink-0"
          title={language === 'vi' ? 'Chụp ảnh màn hình lưu vào Artifacts' : 'Capture Screenshot Artifact'}
        >
          <Camera className="w-3.5 h-3.5" />
          <span className="hidden xl:inline">{language === 'vi' ? 'Chụp' : 'Shot'}</span>
        </button>
        <button
          onClick={inspectWithAi}
          className="px-2.5 py-1 rounded-md btn-primary font-semibold flex items-center gap-1 text-[11px] shrink-0"
          title={language === 'vi' ? 'Gửi DOM & trạng thái trang cho AI Agent kiểm tra' : 'AI Inspect UI'}
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span className="hidden xl:inline">{language === 'vi' ? 'AI soi UI' : 'AI Inspect'}</span>
        </button>
        {!currentUrl.startsWith('data:') && (
          <a
            href={currentUrl}
            target="_blank"
            rel="noreferrer"
            className="p-1 rounded hover:bg-ide-hover text-ide-muted hover:text-ide-text"
            title="Open URL"
          >
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        )}
      </div>

      {statusMsg && (
        <div className="px-3 py-1 bg-ide-panel border-b border-ide-border text-[11px] text-ide-text font-medium">
          {statusMsg}
        </div>
      )}

      <webview
        ref={webviewRef as unknown as React.RefObject<HTMLWebViewElement>}
        src={homeUrl}
        className="flex-1 w-full h-full bg-white"
      />
    </div>
  );
};
