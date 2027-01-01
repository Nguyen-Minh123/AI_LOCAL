import React, { useState } from 'react';
import { LayoutGrid, Image as ImageIcon, Loader2, Sparkles, Check, FileCode2 } from 'lucide-react';
import { AppSettings, LangCode, SkillItem } from '@shared/types';

interface PluginsPageProps {
  settings: AppSettings;
  language: LangCode;
  onUpdateSettings: (partial: Partial<AppSettings>) => void;
  onTryPrompt: (prompt: string) => void;
}

const STARTER_PLUGINS = [
  {
    id: 'gamedev',
    name: 'Game Dev 2D/3D Kit',
    descVi: 'Prompt mẫu tối ưu vòng lặp game HTML5 Canvas, Three.js, Unity & Godot 4.',
    descEn: 'Starter workflows for HTML5 Canvas, Three.js, Unity & Godot 4.',
    prompt: 'Create a smooth 2D arcade game in HTML5 Canvas with clamped delta-time physics, score tracking, and crisp visual feedback.',
  },
  {
    id: 'web-ui',
    name: 'Modern Web UI Architect',
    descVi: 'Thiết kế giao diện React + Tailwind hai tông trắng đen tối giản chuẩn Antigravity.',
    descEn: 'Build clean monochrome React + Tailwind UI layouts with dark/light theming.',
    prompt: 'Build a responsive monochrome dashboard using clean black & white tokens, Lucide icons, and accessible controls.',
  },
  {
    id: 'doc-analyst',
    name: 'Document & OCR Analyst',
    descVi: 'Đọc PDF, DOCX, XLSX, PPTX và phân tích ảnh chụp màn hình bằng Qwen 3.5 Vision.',
    descEn: 'Parse PDF, DOCX, XLSX, PPTX and run Qwen 3.5 Vision OCR on UI screenshots.',
    prompt: 'List all documents and images in the current project folder and summarize their key takeaways in a clean Markdown table.',
  },
  {
    id: 'code-reviewer',
    name: 'Git Reviewer & Refactor',
    descVi: 'Phân tích thay đổi chưa commit, tìm bug tiềm ẩn và đề xuất tối ưu.',
    descEn: 'Audit uncommitted Git diffs, spot subtle bugs, and suggest minimal refactors.',
    prompt: 'Inspect the current repository with inspect_project and search for potential bugs, unused code, or missing error handling.',
  },
];

export const PluginsPage: React.FC<PluginsPageProps> = ({
  settings,
  language,
  onUpdateSettings,
  onTryPrompt,
}) => {
  const [tab, setTab] = useState<'installed' | 'marketplace' | 'image'>('installed');
  const [imgPrompt, setImgPrompt] = useState('');
  const [imgLoading, setImgLoading] = useState(false);
  const [imgRes, setImgRes] = useState<{ dataUrl?: string; outputPath?: string; error?: string; durationMs?: number } | null>(null);
  const [continuePath, setContinuePath] = useState('');

  const toggleSkill = (id: string) => {
    const next: SkillItem[] = settings.skills.map((s) => (s.id === id ? { ...s, enabled: !s.enabled } : s));
    onUpdateSettings({ skills: next });
  };

  return (
    <div className="flex-1 h-full overflow-y-auto bg-ide-editor p-8 selectable anim-fade-up">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-ide-panel border border-ide-border flex items-center justify-center">
              <LayoutGrid className="w-5 h-5 text-ide-text" />
            </div>
            <div>
              <h1 className="text-[20px] font-semibold text-ide-text">
                {language === 'vi' ? 'Plugins, Kỹ năng & Xưởng ảnh' : 'Plugins, Skills & Image Studio'}
              </h1>
              <p className="text-[12.5px] text-ide-muted">
                {language === 'vi'
                  ? 'Quản lý Skills, Rules, mẫu tác vụ nhanh và tạo ảnh offline DreamShaper 8.'
                  : 'Manage Skills, Rules, starter workflows, and offline DreamShaper 8 generation.'}
              </p>
            </div>
          </div>

          <div className="flex p-1 rounded-xl bg-ide-panel border border-ide-border text-[12px]">
            {[
              { id: 'installed' as const, label: language === 'vi' ? 'Đã cài' : 'Installed' },
              { id: 'marketplace' as const, label: 'Starter Packs' },
              { id: 'image' as const, label: 'DreamShaper 8' },
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`px-3 py-1 rounded-lg ${
                  tab === t.id ? 'btn-primary font-semibold' : 'text-ide-muted hover:text-ide-text'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {tab === 'installed' && (
          <div className="space-y-5">
            <div>
              <div className="text-[12px] font-semibold uppercase tracking-wider text-ide-muted mb-2.5">
                Skills ({settings.skills.filter((s) => s.enabled).length}/{settings.skills.length})
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {settings.skills.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => toggleSkill(s.id)}
                    className={`p-4 rounded-2xl border text-left ${
                      s.enabled ? 'bg-ide-panel border-ide-text/35' : 'bg-ide-bg border-ide-border opacity-70'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13.5px] font-semibold text-ide-text">{s.name}</span>
                      <span
                        className={`w-5 h-5 rounded-full flex items-center justify-center ${
                          s.enabled ? 'btn-primary' : 'bg-ide-panel border border-ide-border'
                        }`}
                      >
                        {s.enabled && <Check className="w-3 h-3" />}
                      </span>
                    </div>
                    <p className="text-[12px] text-ide-muted mt-1">
                      {language === 'vi' ? s.descriptionVi : s.descriptionEn}
                    </p>
                  </button>
                ))}
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-ide-panel border border-ide-border space-y-2.5">
              <div className="text-[13px] font-semibold text-ide-text">
                {language === 'vi' ? 'Quy tắc tùy chỉnh (Rules)' : 'Custom Agent Rules'}
              </div>
              <textarea
                rows={4}
                value={settings.customRules}
                onChange={(e) => onUpdateSettings({ customRules: e.target.value })}
                placeholder={
                  language === 'vi'
                    ? 'VD: Luôn viết mã TypeScript rõ ràng, ưu tiên Tailwind CSS, trả lời bằng tiếng Việt...'
                    : 'e.g. Always use strict TypeScript, Tailwind CSS, and verify builds after edits...'
                }
                className="w-full p-3 rounded-xl bg-ide-bg border border-ide-border text-[12.5px] outline-none focus:border-ide-muted resize-none"
              />
            </div>

            <div className="p-4 rounded-2xl bg-ide-panel border border-ide-border flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <FileCode2 className="w-5 h-5 text-ide-text shrink-0" />
                <div className="min-w-0">
                  <div className="text-[13px] font-semibold">VS Code Continue Config</div>
                  <div className="text-[11.5px] text-ide-muted truncate">
                    {continuePath || 'cau_hinh_vscode_continue.json (Offline Ollama)'}
                  </div>
                </div>
              </div>
              <button
                onClick={async () => {
                  const res = await window.antigravity.ai.exportContinueConfig();
                  setContinuePath(res.ok ? res.path || '' : res.error || 'Error');
                }}
                className="px-3.5 h-8 rounded-lg bg-ide-bg border border-ide-border hover:bg-ide-hover text-[12px] shrink-0"
              >
                {language === 'vi' ? 'Xem đường dẫn' : 'Reveal Path'}
              </button>
            </div>
          </div>
        )}

        {tab === 'marketplace' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {STARTER_PLUGINS.map((p) => (
              <div key={p.id} className="p-4 rounded-2xl bg-ide-panel border border-ide-border flex flex-col gap-3">
                <div>
                  <div className="text-[14px] font-semibold text-ide-text">{p.name}</div>
                  <p className="text-[12px] text-ide-muted mt-1">{language === 'vi' ? p.descVi : p.descEn}</p>
                </div>
                <button
                  onClick={() => onTryPrompt(p.prompt)}
                  className="mt-auto px-3 py-2 rounded-xl btn-primary text-[12px] font-semibold flex items-center justify-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  {language === 'vi' ? 'Dùng mẫu lệnh này' : 'Use Starter Prompt'}
                </button>
              </div>
            ))}
          </div>
        )}

        {tab === 'image' && (
          <div className="p-5 rounded-2xl bg-ide-panel border border-ide-border space-y-4">
            <div className="flex items-center gap-2 text-[14px] font-semibold">
              <ImageIcon className="w-4 h-4 text-ide-text" />
              DreamShaper 8 — Offline Vulkan Image Studio
            </div>
            <textarea
              rows={3}
              value={imgPrompt}
              onChange={(e) => setImgPrompt(e.target.value)}
              placeholder="2D RPG crystal sword icon, sharp contrast, dark background, game asset..."
              className="w-full p-3 rounded-xl bg-ide-bg border border-ide-border text-[13px] outline-none focus:border-ide-muted resize-none"
            />
            <button
              disabled={imgLoading}
              onClick={async () => {
                if (!imgPrompt.trim()) return;
                setImgLoading(true);
                setImgRes(null);
                const r = await window.antigravity.ai.generateImage({
                  prompt: imgPrompt.trim(),
                  width: 512,
                  height: 512,
                  steps: 20,
                });
                setImgLoading(false);
                setImgRes(r);
              }}
              className="px-5 h-9 rounded-xl btn-primary font-semibold text-[12.5px] flex items-center gap-2 disabled:opacity-40"
            >
              {imgLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ImageIcon className="w-4 h-4" />}
              {imgLoading
                ? language === 'vi' ? 'Đang tạo ảnh bằng RTX 5060 Vulkan...' : 'Generating...'
                : language === 'vi' ? 'Tạo ảnh Offline (512×512)' : 'Generate Offline Image'}
            </button>
            {imgRes?.error && <div className="text-[12px] text-ide-muted">{imgRes.error}</div>}
            {imgRes?.dataUrl && (
              <div className="space-y-2 pt-2">
                <img src={imgRes.dataUrl} alt="Generated" className="max-w-md rounded-xl border border-ide-border" />
                <div className="text-[11.5px] text-ide-muted font-mono">
                  {Math.round((imgRes.durationMs || 0) / 1000)}s • {imgRes.outputPath}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
