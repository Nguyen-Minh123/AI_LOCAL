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

// Rich colorful syntax highlighting on a pure monochrome editor canvas
monaco.editor.defineTheme('antigravity-dark', {
  base: 'vs-dark',
  inherit: true,
  rules: [
    { token: 'comment', foreground: '6A737D', fontStyle: 'italic' },
    { token: 'keyword', foreground: 'C792EA' },
    { token: 'string', foreground: 'A5D6A7' },
    { token: 'number', foreground: 'F78C6C' },
    { token: 'type', foreground: 'FFCB6B' },
    { token: 'identifier.function', foreground: '82AAFF' },
  ],
  colors: {
    'editor.background': '#09090B',
    'editor.foreground': '#E6E6E6',
    'editorLineNumber.foreground': '#52525B',
    'editorLineNumber.activeForeground': '#FAFAFA',
    'editor.selectionBackground': '#27272A',
    'editor.lineHighlightBackground': '#121216',
    'editorCursor.foreground': '#FFFFFF',
    'editorWidget.background': '#131316',
    'editorWidget.border': '#26262C',
    'minimap.background': '#09090B',
  },
});

monaco.editor.defineTheme('antigravity-light', {
  base: 'vs',
  inherit: true,
  rules: [
    { token: 'comment', foreground: '6E7781', fontStyle: 'italic' },
    { token: 'keyword', foreground: '8250DF' },
    { token: 'string', foreground: '116329' },
    { token: 'number', foreground: '953800' },
    { token: 'type', foreground: '0550AE' },
  ],
  colors: {
    'editor.background': '#FFFFFF',
    'editor.foreground': '#09090B',
    'editorLineNumber.foreground': '#A1A1AA',
    'editorLineNumber.activeForeground': '#09090B',
    'editor.selectionBackground': '#E4E4E7',
    'editor.lineHighlightBackground': '#FAFAFB',
    'editorCursor.foreground': '#09090B',
    'editorWidget.background': '#FFFFFF',
    'editorWidget.border': '#E2E2E7',
  },
});

export { monaco };
