import React, { useState } from 'react';
import Editor, { OnValidate } from '@monaco-editor/react';
import {
  X,
  Save,
  Columns2,
  Sparkles,
  FileCode2,
  Globe,
  Layers,
  Bot,
  Loader2,
  Eye,
} from 'lucide-react';
import { AppSettings, LangCode, ProblemItem } from '@shared/types';
import { CenterTabKind, EditorTab } from '../../stores/ideStore';

interface EditorAreaProps {
  tabs: EditorTab[];
  activeTabId: string | null;
  activeView: CenterTabKind;
  splitEnabled: boolean;
  onToggleSplit: () => void;
  onSelectTab: (id: string) => void;
  onCloseTab: (id: string) => void;
  onChangeContent: (id: string, value: string) => void;
  onSaveTab: (id: string) => void;
  onSelectView: (view: CenterTabKind) => void;
  onProblemsUpdate: (filePath: string, items: ProblemItem[]) => void;
  onSendOcrToAgent: (fileName: string, text: string) => void;
  settings: AppSettings;
  language: LangCode;
  browserSlot: React.ReactNode;
  artifactsSlot: React.ReactNode;
  agentManagerSlot: React.ReactNode;
  workspaceRoot: string;
  onOpenFolder: () => void;
}

export const EditorArea: React.FC<EditorAreaProps> = ({
  tabs,
  activeTabId,
  activeView,
  splitEnabled,
  onToggleSplit,
  onSelectTab,
  onCloseTab,
  onChangeContent,
  onSaveTab,
  onSelectView,
  onProblemsUpdate,
  onSendOcrToAgent,
  settings,
  language,
  browserSlot,
  artifactsSlot,
  agentManagerSlot,
  workspaceRoot,
  onOpenFolder,
}) => {
  const [ocrLoading, setOcrLoading] = useState(false);
  const [ocrText, setOcrText] = useState<string | null>(null);
  const activeTab = tabs.find((t) => t.id === activeTabId) || null;
  const monacoTheme =
    settings.theme === 'light'
      ? 'vs'
      : settings.theme === 'oled-black'
      ? 'oled-black'
      : 'antigravity-dark';

  const handleValidate = (tab: EditorTab): OnValidate => {
    return (markers) => {
      const rel = workspaceRoot
        ? tab.filePath.replace(workspaceRoot, '').replace(/^[\\/]/, '').replace(/\\/g, '/')
        : tab.title;
      const items: ProblemItem[] = markers.map((m, i) => ({
        id: `${tab.filePath}-${m.startLineNumber}-${i}`,
        filePath: tab.filePath,
        relativePath: rel,
        line: m.startLineNumber,
        column: m.startColumn,
        severity: m.severity === 8 ? 'error' : m.severity === 4 ? 'warning' : 'info',
        message: m.message,
        source: m.source || 'Monaco',
      }));
      onProblemsUpdate(tab.filePath, items);
    };
  };

  const runVisionOcr = async (tab: EditorTab) => {
    setOcrLoading(true);
    setOcrText(null);
    const res = await window.antigravity.fs.analyzeImageOcr(tab.filePath);
    setOcrLoading(false);
    if (res.ok && res.text) {
      setOcrText(res.text);
    } else {
      setOcrText(`Error: ${res.error || 'Vision OCR failed'}`);
    }
  };

  const renderTabContent = (tab: EditorTab) => {
    if (tab.kind === 'image' && tab.dataUrl) {
      return (
        <div className="h-full w-full flex flex-col items-center justify-start p-4 overflow-y-auto bg-ide-editor selectable">
          <div className="flex items-center gap-2 mb-3">
            <span className="text-[12px] text-ide-muted">{tab.title}</span>
            <button
              onClick={() => runVisionOcr(tab)}
              disabled={ocrLoading}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-ide-panel border border-ide-border hover:border-ide-accent text-[11px] text-ide-accent"
            >
              {ocrLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Eye className="w-3 h-3" />}
              {language === 'vi' ? 'Đọc ảnh bằng Qwen Vision' : 'Analyze with Qwen Vision'}
            </button>
          </div>
          <img
            src={tab.dataUrl}
            alt={tab.title}
            className="max-w-full max-h-[60vh] rounded border border-ide-border object-contain"
          />
          {ocrText && (
            <div className="mt-4 w-full max-w-3xl bg-ide-panel border border-ide-border rounded-md p-3">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-semibold text-ide-accent">
                  {language === 'vi' ? 'Kết quả phân tích Vision OCR' : 'Vision OCR Output'}
                </span>
                <button
                  onClick={() => onSendOcrToAgent(tab.title, ocrText)}
                  className="flex items-center gap-1 px-2 py-0.5 rounded bg-ide-accent text-black text-[11px] font-medium"
                >
                  <Sparkles className="w-3 h-3" />
                  {language === 'vi' ? 'Gửi cho Agent' : 'Send to Agent'}
                </button>
              </div>
              <pre className="whitespace-pre-wrap text-[12px] text-ide-text font-mono leading-relaxed">{ocrText}</pre>
            </div>
          )}
        </div>
      );
    }

    if (tab.kind === 'doc') {
      return (
        <div className="h-full w-full flex flex-col bg-ide-editor overflow-hidden">
          <div className="px-4 py-2 border-b border-ide-border bg-ide-sidebar flex items-center justify-between">
            <span className="text-[11px] text-ide-muted">
              {language === 'vi' ? 'Trích xuất tài liệu cục bộ' : 'Offline Document Extract'} • {tab.title}
              {tab.pages ? ` • ${tab.pages} pages` : ''}
            </span>
            <button
              onClick={() => onSendOcrToAgent(tab.title, tab.content)}
              className="flex items-center gap-1 px-2.5 py-1 rounded bg-ide-accent text-black text-[11px] font-medium hover:opacity-90"
            >
              <Sparkles className="w-3 h-3" />
              {language === 'vi' ? 'Phân tích bằng Agent' : 'Analyze with Agent'}
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-5 selectable">
            <pre className="whitespace-pre-wrap text-[12.5px] leading-relaxed text-ide-text font-mono max-w-4xl">
              {tab.content}
            </pre>
          </div>
        </div>
      );
    }

    return (
      <Editor
        key={tab.id}
        height="100%"
        language={tab.language}
        theme={monacoTheme}
        value={tab.content}
        onChange={(v) => onChangeContent(tab.id, v ?? '')}
        onValidate={handleValidate(tab)}
        onMount={(editor, monacoInstance) => {
          editor.addCommand(monacoInstance.KeyMod.CtrlCmd | monacoInstance.KeyCode.KeyS, () => {
            onSaveTab(tab.id);
          });
        }}
        options={{
          fontSize: settings.fontSize,
          fontFamily: settings.fontFamily,
          tabSize: settings.tabSize,
          wordWrap: settings.wordWrap,
          minimap: { enabled: settings.minimap },
          automaticLayout: true,
          scrollBeyondLastLine: false,
          smoothScrolling: true,
          padding: { top: 8 },
          bracketPairColorization: { enabled: true },
          renderLineHighlight: 'line',
        }}
      />
    );
  };

  return (
    <div className="h-full w-full flex flex-col bg-ide-editor min-w-0 overflow-hidden">
      {/* Top Tab Strip */}
      <div className="h-9 bg-ide-sidebar border-b border-ide-border flex items-center justify-between shrink-0 overflow-x-auto">
        <div className="flex items-center h-full min-w-0 overflow-x-auto">
          {/* Special IDE view tabs */}
          <button
            onClick={() => onSelectView('browser')}
            className={`h-full px-2.5 flex items-center gap-1.5 text-[12px] border-r border-ide-border shrink-0 ${
              activeView === 'browser' ? 'bg-ide-editor text-ide-accent border-t-2 border-t-ide-accent' : 'text-ide-muted hover:bg-ide-hover hover:text-ide-text'
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            <span>{language === 'vi' ? 'Browser' : 'Browser'}</span>
          </button>
          <button
            onClick={() => onSelectView('artifacts')}
            className={`h-full px-2.5 flex items-center gap-1.5 text-[12px] border-r border-ide-border shrink-0 ${
              activeView === 'artifacts' ? 'bg-ide-editor text-ide-accent border-t-2 border-t-ide-accent' : 'text-ide-muted hover:bg-ide-hover hover:text-ide-text'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Artifacts</span>
          </button>
          <button
            onClick={() => onSelectView('agent-manager')}
            className={`h-full px-2.5 flex items-center gap-1.5 text-[12px] border-r border-ide-border shrink-0 ${
              activeView === 'agent-manager' ? 'bg-ide-editor text-ide-accent border-t-2 border-t-ide-accent' : 'text-ide-muted hover:bg-ide-hover hover:text-ide-text'
            }`}
          >
            <Bot className="w-3.5 h-3.5" />
            <span>Agents</span>
          </button>

          {/* Open File Tabs */}
          {tabs.map((tab) => {
            const isActive = activeView === 'file' && tab.id === activeTabId;
            return (
              <div
                key={tab.id}
                onClick={() => {
                  onSelectTab(tab.id);
                  onSelectView('file');
                }}
                className={`group h-full px-2.5 flex items-center gap-1.5 text-[12px] border-r border-ide-border cursor-pointer shrink-0 max-w-[180px] ${
                  isActive
                    ? 'bg-ide-editor text-ide-text border-t-2 border-t-ide-accent'
                    : 'text-ide-muted hover:bg-ide-hover hover:text-ide-text'
                }`}
              >
                <FileCode2 className="w-3.5 h-3.5 shrink-0 opacity-80" />
                <span className="truncate">{tab.title}</span>
                {tab.dirty && <span className="w-1.5 h-1.5 rounded-full bg-ide-accent shrink-0" />}
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onCloseTab(tab.id);
                  }}
                  className="p-0.5 rounded hover:bg-ide-active opacity-0 group-hover:opacity-100 shrink-0"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            );
          })}
        </div>

        {/* Right Editor Actions */}
        <div className="flex items-center gap-1 px-2 shrink-0">
          {activeView === 'file' && activeTab && activeTab.kind === 'text' && (
            <button
              onClick={() => onSaveTab(activeTab.id)}
              className={`p-1 rounded hover:bg-ide-hover ${activeTab.dirty ? 'text-ide-accent' : 'text-ide-muted'}`}
              title="Save (Ctrl+S)"
            >
              <Save className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            onClick={onToggleSplit}
            className={`p-1 rounded hover:bg-ide-hover ${splitEnabled ? 'text-ide-accent' : 'text-ide-muted'}`}
            title={language === 'vi' ? 'Chia đôi Editor / Browser' : 'Split Editor / Browser'}
          >
            <Columns2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Main Content Area (always keep browser mounted hidden when needed so agents can capture screenshots!) */}
      <div className="flex-1 flex min-h-0 overflow-hidden relative">
        {/* Left/Main pane */}
        <div className={`${splitEnabled ? 'w-1/2 border-r border-ide-border' : 'w-full'} h-full min-w-0 relative`}>
          {activeView === 'file' && (
            activeTab ? (
              renderTabContent(activeTab)
            ) : (
              <div className="h-full w-full flex flex-col items-center justify-center text-center p-8 gap-3">
                <img src="./logo.svg" alt="MinhPhe" className="w-12 h-12 rounded-xl opacity-90" />
                <h2 className="text-[15px] font-semibold text-ide-text">MinhPhe studio — Antigravity IDE</h2>
                <p className="text-[12px] text-ide-muted max-w-sm">
                  {language === 'vi'
                    ? 'Chọn tệp ở Explorer, nhấn Ctrl+P để mở nhanh, hoặc giao việc trực tiếp cho AI Agent bên phải.'
                    : 'Select a file in Explorer, press Ctrl+P to quick-open, or assign a task to an AI Agent on the right.'}
                </p>
                <div className="flex items-center gap-2 mt-2">
                  <button
                    onClick={onOpenFolder}
                    className="px-3 py-1.5 rounded bg-ide-panel border border-ide-border hover:border-ide-accent text-[12px] text-ide-text"
                  >
                    {language === 'vi' ? 'Mở thư mục dự án' : 'Open Folder'}
                  </button>
                  <button
                    onClick={() => onSelectView('agent-manager')}
                    className="px-3 py-1.5 rounded bg-ide-accent text-black font-medium text-[12px] hover:opacity-90"
                  >
                    {language === 'vi' ? 'Mở Agent Manager' : 'Open Agent Manager'}
                  </button>
                </div>
              </div>
            )
          )}
          {activeView === 'artifacts' && artifactsSlot}
          {activeView === 'agent-manager' && agentManagerSlot}
          {!splitEnabled && (
            <div className={activeView === 'browser' ? 'h-full w-full' : 'hidden'}>
              {browserSlot}
            </div>
          )}
        </div>

        {/* Right Split Pane: Integrated Browser always visible in split mode */}
        {splitEnabled && (
          <div className="w-1/2 h-full min-w-0">
            {browserSlot}
          </div>
        )}
      </div>
    </div>
  );
};
