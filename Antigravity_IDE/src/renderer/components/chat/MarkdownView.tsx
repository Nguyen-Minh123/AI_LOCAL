import React, { useState } from 'react';
import { Check, Copy, ExternalLink, FilePlus2, Play, Code2 } from 'lucide-react';

const CODE_KEYWORDS = new Set([
  'import', 'export', 'from', 'default', 'const', 'let', 'var', 'function', 'return',
  'if', 'else', 'for', 'while', 'do', 'switch', 'case', 'break', 'continue', 'try',
  'catch', 'finally', 'throw', 'new', 'class', 'extends', 'implements', 'interface',
  'type', 'enum', 'public', 'private', 'protected', 'static', 'readonly', 'async',
  'await', 'yield', 'true', 'false', 'null', 'undefined', 'void', 'typeof', 'instanceof',
  'in', 'of', 'as', 'def', 'elif', 'except', 'lambda', 'with', 'pass', 'raise', 'None',
  'True', 'False', 'self', 'struct', 'fn', 'mut', 'pub', 'use', 'mod', 'match', 'package',
  'func', 'defer', 'go', 'select', 'WHERE', 'SELECT', 'FROM', 'INSERT', 'UPDATE', 'DELETE',
  'CREATE', 'TABLE', 'JOIN', 'ORDER', 'BY', 'GROUP', 'LIMIT',
]);

function highlightCodeLine(line: string, lineIdx: number): React.ReactNode {
  // Fast single-pass regex tokenizer for vibrant colorful syntax inside dark code blocks
  const tokenRe =
    /(\/\/.*$|#.*$|--.*$)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`)|(\b\d+(?:\.\d+)?\b)|(\b[A-Z][A-Za-z0-9_]*\b)|(\b[a-zA-Z_][a-zA-Z0-9_]*\b(?=\s*\())|(\b[a-zA-Z_][a-zA-Z0-9_]*\b)|(<\/?[a-zA-Z0-9_-]+|\/>|>)/g;

  const nodes: React.ReactNode[] = [];
  let lastIdx = 0;
  let m: RegExpExecArray | null;
  let k = 0;

  while ((m = tokenRe.exec(line)) !== null) {
    if (m.index > lastIdx) {
      nodes.push(<span key={`${lineIdx}-p-${k++}`}>{line.slice(lastIdx, m.index)}</span>);
    }
    const [full, comment, str, num, pascal, fnCall, ident, tag] = m;
    if (comment) {
      nodes.push(
        <span key={`${lineIdx}-c-${k++}`} className="italic text-[#6E7681]">
          {full}
        </span>
      );
    } else if (str) {
      nodes.push(
        <span key={`${lineIdx}-s-${k++}`} className="text-[#A5D6A7]">
          {full}
        </span>
      );
    } else if (num) {
      nodes.push(
        <span key={`${lineIdx}-n-${k++}`} className="text-[#F78C6C]">
          {full}
        </span>
      );
    } else if (ident && CODE_KEYWORDS.has(ident)) {
      nodes.push(
        <span key={`${lineIdx}-kw-${k++}`} className="text-[#C792EA] font-medium">
          {full}
        </span>
      );
    } else if (fnCall) {
      nodes.push(
        <span key={`${lineIdx}-fn-${k++}`} className="text-[#82AAFF]">
          {full}
        </span>
      );
    } else if (pascal) {
      nodes.push(
        <span key={`${lineIdx}-ty-${k++}`} className="text-[#FFCB6B]">
          {full}
        </span>
      );
    } else if (tag) {
      nodes.push(
        <span key={`${lineIdx}-tg-${k++}`} className="text-[#7EE787]">
          {full}
        </span>
      );
    } else {
      nodes.push(<span key={`${lineIdx}-i-${k++}`}>{full}</span>);
    }
    lastIdx = m.index + full.length;
  }

  if (lastIdx < line.length) {
    nodes.push(<span key={`${lineIdx}-end`}>{line.slice(lastIdx)}</span>);
  }
  return nodes;
}

interface CodeBlockCardProps {
  lang: string;
  code: string;
  onOpenEditor?: (code: string, lang: string) => void;
  onSaveToFile?: (code: string, lang: string) => void;
  onRunInTerminal?: (cmd: string) => void;
  onPreviewHtml?: (html: string) => void;
}

const CodeBlockCard: React.FC<CodeBlockCardProps> = ({
  lang,
  code,
  onOpenEditor,
  onSaveToFile,
  onRunInTerminal,
  onPreviewHtml,
}) => {
  const [copied, setCopied] = useState(false);
  const normLang = (lang || 'text').toLowerCase();
  const isShell = ['bash', 'sh', 'powershell', 'ps1', 'cmd', 'bat', 'shell'].includes(normLang);
  const isHtml = ['html', 'htm', 'svg'].includes(normLang);
  const lines = code.replace(/\n$/, '').split('\n');

  const copy = () => {
    navigator.clipboard?.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div className="my-3 rounded-xl border border-[#27272D] bg-ide-codeBg text-[#E6E6E6] overflow-hidden shadow-sm">
      <div className="px-3 py-1.5 bg-[#16161B] border-b border-[#27272D] flex items-center justify-between gap-2 text-[11px] text-[#9CA3AF]">
        <span className="font-mono uppercase tracking-wider text-[#D4D4D8]">{normLang}</span>
        <div className="flex items-center gap-2">
          {isHtml && onPreviewHtml && (
            <button
              onClick={() => onPreviewHtml(code)}
              className="flex items-center gap-1 hover:text-white transition-colors"
              title="Preview HTML in Integrated Browser"
            >
              <ExternalLink className="w-3 h-3" /> Preview
            </button>
          )}
          {isShell && onRunInTerminal && (
            <button
              onClick={() => onRunInTerminal(code)}
              className="flex items-center gap-1 hover:text-white transition-colors"
              title="Open in Terminal"
            >
              <Play className="w-3 h-3" /> Run
            </button>
          )}
          {onSaveToFile && (
            <button
              onClick={() => onSaveToFile(code, normLang)}
              className="flex items-center gap-1 hover:text-white transition-colors"
              title="Save code block into active project"
            >
              <FilePlus2 className="w-3 h-3" /> Save
            </button>
          )}
          {onOpenEditor && (
            <button
              onClick={() => onOpenEditor(code, normLang)}
              className="flex items-center gap-1 hover:text-white transition-colors"
              title="Open in Side Panel Editor"
            >
              <Code2 className="w-3 h-3" /> Editor
            </button>
          )}
          <button
            onClick={copy}
            className="flex items-center gap-1 hover:text-white transition-colors"
            title="Copy code"
          >
            {copied ? <Check className="w-3 h-3 text-[#7EE787]" /> : <Copy className="w-3 h-3" />}
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
      </div>
      <pre className="p-3.5 overflow-x-auto text-[12.5px] font-mono leading-[1.6] selectable">
        {lines.map((ln, i) => (
          <div key={i}>{ln ? highlightCodeLine(ln, i) : '\u00A0'}</div>
        ))}
      </pre>
    </div>
  );
};

function renderInline(text: string): React.ReactNode {
  // Split inline code first so markdown tokens inside `code` are untouched
  const codeSegments = text.split(/(`[^`\n]+`)/g);
  return codeSegments.map((seg, idx) => {
    if (seg.startsWith('`') && seg.endsWith('`') && seg.length >= 2) {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 mx-0.5 rounded-md bg-ide-codeBg text-[#79C0FF] border border-[#27272D] font-mono text-[12px]"
        >
          {seg.slice(1, -1)}
        </code>
      );
    }

    // Parse **bold**, *italic*, and [label](url)
    const inlineRe = /(\*\*[^*\n]+\*\*)|(\*[^*\n]+\*)|(\[[^\]]+\]\([^)]+\))/g;
    const out: React.ReactNode[] = [];
    let last = 0;
    let m: RegExpExecArray | null;
    let k = 0;
    while ((m = inlineRe.exec(seg)) !== null) {
      if (m.index > last) out.push(seg.slice(last, m.index));
      const [full, bold, italic, link] = m;
      if (bold) {
        out.push(
          <strong key={`${idx}-b-${k++}`} className="font-semibold text-ide-text">
            {bold.slice(2, -2)}
          </strong>
        );
      } else if (italic) {
        out.push(
          <em key={`${idx}-i-${k++}`} className="italic">
            {italic.slice(1, -1)}
          </em>
        );
      } else if (link) {
        const lm = link.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
        if (lm) {
          out.push(
            <a
              key={`${idx}-l-${k++}`}
              href={lm[2]}
              target="_blank"
              rel="noreferrer"
              className="underline decoration-ide-muted hover:decoration-ide-text font-medium"
            >
              {lm[1]}
            </a>
          );
        } else {
          out.push(full);
        }
      }
      last = m.index + full.length;
    }
    if (last < seg.length) out.push(seg.slice(last));
    return <React.Fragment key={idx}>{out}</React.Fragment>;
  });
}

function renderProseBlock(prose: string, blockKey: number): React.ReactNode {
  const lines = prose.split(/\r?\n/);
  const elements: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      elements.push(<hr key={`${blockKey}-hr-${i}`} className="my-3 border-ide-border" />);
      i++;
      continue;
    }

    // Headings
    const hm = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (hm) {
      const level = hm[1].length;
      const cls =
        level === 1
          ? 'text-[18px] font-bold mt-4 mb-1.5 tracking-tight'
          : level === 2
          ? 'text-[15.5px] font-semibold mt-3.5 mb-1 tracking-tight'
          : 'text-[14px] font-semibold mt-2.5 mb-0.5';
      elements.push(
        <div key={`${blockKey}-h-${i}`} className={`${cls} text-ide-text`}>
          {renderInline(hm[2])}
        </div>
      );
      i++;
      continue;
    }

    // Markdown table
    if (
      trimmed.includes('|') &&
      i + 1 < lines.length &&
      /^\s*\|?[\s:-]+\|[\s|:-]*$/.test(lines[i + 1].trim())
    ) {
      const parseRow = (r: string) =>
        r
          .trim()
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((c) => c.trim());
      const headers = parseRow(trimmed);
      i += 2; // skip header + separator
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().includes('|')) {
        rows.push(parseRow(lines[i]));
        i++;
      }
      elements.push(
        <div key={`${blockKey}-tbl-${i}`} className="my-3 overflow-x-auto rounded-xl border border-ide-border">
          <table className="w-full text-left border-collapse text-[12.5px]">
            <thead className="bg-ide-panel border-b border-ide-border text-ide-text font-semibold">
              <tr>
                {headers.map((h, hi) => (
                  <th key={hi} className="px-3 py-2">
                    {renderInline(h)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-ide-border">
              {rows.map((r, ri) => (
                <tr key={ri} className="hover:bg-ide-hover/60">
                  {headers.map((_, ci) => (
                    <td key={ci} className="px-3 py-1.5 text-ide-text/90">
                      {renderInline(r[ci] || '')}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    // Blockquote
    if (trimmed.startsWith('> ')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i++;
      }
      elements.push(
        <blockquote
          key={`${blockKey}-bq-${i}`}
          className="my-2 pl-3.5 border-l-2 border-ide-text/40 text-ide-muted italic space-y-1"
        >
          {quoteLines.map((ql, qi) => (
            <div key={qi}>{renderInline(ql)}</div>
          ))}
        </blockquote>
      );
      continue;
    }

    // Unordered or Ordered List
    if (/^([-*•]|\d+\.)\s+/.test(trimmed)) {
      const items: Array<{ bullet: string; content: string }> = [];
      while (i < lines.length && /^\s*([-*•]|\d+\.)\s+/.test(lines[i])) {
        const lm = lines[i].match(/^\s*([-*•]|\d+\.)\s+(.+)$/);
        if (lm) items.push({ bullet: lm[1], content: lm[2] });
        i++;
      }
      elements.push(
        <ul key={`${blockKey}-ul-${i}`} className="my-1.5 space-y-1 pl-1">
          {items.map((it, li) => (
            <li key={li} className="flex items-start gap-2 leading-6">
              <span className="text-ide-muted select-none shrink-0 font-mono text-[12px] mt-0.5">
                {/\d+\./.test(it.bullet) ? it.bullet : '•'}
              </span>
              <span className="flex-1 min-w-0">{renderInline(it.content)}</span>
            </li>
          ))}
        </ul>
      );
      continue;
    }

    // Regular paragraph (group consecutive plain lines)
    const para: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^(#{1,4}\s+|[-*•]\s+|\d+\.\s+|>\s?|-{3,}$|\*{3,}$)/.test(lines[i].trim()) &&
      !(lines[i].includes('|') && i + 1 < lines.length && /^\s*\|?[\s:-]+\|/.test(lines[i + 1].trim()))
    ) {
      para.push(lines[i]);
      i++;
    }
    elements.push(
      <p key={`${blockKey}-p-${i}`} className="my-1.5 leading-7 whitespace-pre-wrap">
        {renderInline(para.join('\n'))}
      </p>
    );
  }

  return <React.Fragment key={blockKey}>{elements}</React.Fragment>;
}

export interface MarkdownViewProps {
  content: string;
  onOpenCodeSnippet?: (code: string, lang: string) => void;
  onSaveCodeToFile?: (code: string, lang: string) => void;
  onRunInTerminal?: (cmd: string) => void;
  onPreviewHtml?: (html: string) => void;
}

export const MarkdownView: React.FC<MarkdownViewProps> = ({
  content,
  onOpenCodeSnippet,
  onSaveCodeToFile,
  onRunInTerminal,
  onPreviewHtml,
}) => {
  const parts = (content || '').split(/(```[\s\S]*?```)/g);
  return (
    <div className="text-[13.5px] text-ide-text space-y-1">
      {parts.map((part, idx) => {
        if (part.startsWith('```') && part.endsWith('```')) {
          const inner = part.slice(3, -3);
          const nl = inner.indexOf('\n');
          const lang = nl !== -1 ? inner.slice(0, nl).trim() || 'text' : 'text';
          const code = nl !== -1 ? inner.slice(nl + 1) : inner;
          return (
            <CodeBlockCard
              key={idx}
              lang={lang}
              code={code}
              onOpenEditor={onOpenCodeSnippet}
              onSaveToFile={onSaveCodeToFile}
              onRunInTerminal={onRunInTerminal}
              onPreviewHtml={onPreviewHtml}
            />
          );
        }
        return renderProseBlock(part, idx);
      })}
    </div>
  );
};
