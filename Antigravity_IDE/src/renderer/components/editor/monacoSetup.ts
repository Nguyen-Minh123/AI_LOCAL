import * as monaco from 'monaco-editor';
import { loader } from '@monaco-editor/react';
import editorWorker from 'monaco-editor/esm/vs/editor/editor.worker?worker';
import jsonWorker from 'monaco-editor/esm/vs/language/json/json.worker?worker';
import cssWorker from 'monaco-editor/esm/vs/language/css/css.worker?worker';
import htmlWorker from 'monaco-editor/esm/vs/language/html/html.worker?worker';
import tsWorker from 'monaco-editor/esm/vs/language/typescript/ts.worker?worker';

// 100% OFFLINE Monaco workers — zero CDN requests
(self as unknown as { MonacoEnvironment: unknown }).MonacoEnvironment = {
  getWorker(_: unknown, label: string) {
    if (label === 'json') return new jsonWorker();
    if (label === 'css' || label === 'scss' || label === 'less') return new cssWorker();
    if (label === 'html' || label === 'handlebars' || label === 'razor') return new htmlWorker();
    if (label === 'typescript' || label === 'javascript') return new tsWorker();
    return new editorWorker();
  },
};

loader.config({ monaco });

monaco.editor.defineTheme('antigravity-dark', {
  base: 'vs-dark',
  inherit: true,
  rules: [
    { token: 'comment', foreground: '6A737D', fontStyle: 'italic' },
    { token: 'keyword', foreground: '8AB4F8' },
    { token: 'string', foreground: 'A5D6A7' },
    { token: 'number', foreground: 'F8BBD0' },
    { token: 'type', foreground: 'FFCB6B' },
  ],
  colors: {
    'editor.background': '#181818',
    'editor.foreground': '#E6E6E6',
    'editorLineNumber.foreground': '#666666',
    'editorLineNumber.activeForeground': '#E6E6E6',
    'editor.selectionBackground': '#264F78',
    'editor.lineHighlightBackground': '#202020',
    'editorCursor.foreground': '#8AB4F8',
    'editorWidget.background': '#1D1D1D',
    'editorWidget.border': '#303030',
    'minimap.background': '#181818',
  },
});

monaco.editor.defineTheme('oled-black', {
  base: 'vs-dark',
  inherit: true,
  rules: [],
  colors: {
    'editor.background': '#050507',
    'editor.foreground': '#F4F4F5',
    'editorLineNumber.foreground': '#52525B',
    'editorLineNumber.activeForeground': '#F4F4F5',
    'editor.lineHighlightBackground': '#111114',
    'editorCursor.foreground': '#FFFFFF',
  },
});

export { monaco };
