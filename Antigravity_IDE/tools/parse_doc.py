import sys
import os
import json
import zipfile
import xml.etree.ElementTree as ET
import re
import logging

logging.getLogger('pypdf').setLevel(logging.ERROR)

MAX_CHARS = 48000


def read_text_fallback(path):
    raw = open(path, 'rb').read()
    for enc in ('utf-8-sig', 'utf-8', 'utf-16', 'cp1258', 'cp1252', 'latin-1'):
        try:
            text = raw.decode(enc)
            # Check if mostly printable
            sample = text[:2000]
            non_print = sum(1 for c in sample if ord(c) < 32 and c not in '\r\n\t')
            if len(sample) > 0 and (non_print / len(sample)) > 0.2:
                continue
            return text
        except Exception:
            continue
    # Binary fallback: extract readable ASCII/UTF-8 strings
    found = re.findall(rb'[\x20-\x7e]{5,}', raw[:500000])
    preview = '\n'.join(s.decode('ascii', errors='ignore') for s in found[:120])
    return f"[Tệp nhị phân / Binary file: {os.path.basename(path)} ({len(raw)} bytes)]\n" + (preview or "(Không có chuỗi văn bản đọc được)")


def parse_pdf(path):
    from pypdf import PdfReader
    reader = PdfReader(path)
    pages_count = len(reader.pages)
    chunks = []
    total = 0
    for idx, page in enumerate(reader.pages, 1):
        try:
            txt = (page.extract_text() or '').strip()
        except Exception:
            txt = ''
        if txt:
            block = f"--- Trang {idx}/{pages_count} ---\n{txt}"
            chunks.append(block)
            total += len(block)
            if total > MAX_CHARS + 2000:
                break
    full = '\n\n'.join(chunks)
    if not full.strip():
        full = f"[PDF gồm {pages_count} trang nhưng không có lớp văn bản (có thể là PDF dạng ảnh scan). Hãy chụp ảnh trang cần đọc và dán vào khung chat để mô hình Vision phân tích.]"
    return full, pages_count


def parse_docx(path):
    try:
        import docx
        doc = docx.Document(path)
        parts = []
        for p in doc.paragraphs:
            if p.text.strip():
                parts.append(p.text.strip())
        for t_idx, table in enumerate(doc.tables, 1):
            rows = []
            for row in table.rows:
                cells = [c.text.strip().replace('\n', ' ') for c in row.cells]
                rows.append('| ' + ' | '.join(cells) + ' |')
            if rows:
                parts.append(f"\n[Bảng {t_idx}]\n" + '\n'.join(rows))
        return '\n\n'.join(parts), None
    except Exception:
        # Pure stdlib fallback
        with zipfile.ZipFile(path, 'r') as z:
            xml_data = z.read('word/document.xml')
        root = ET.fromstring(xml_data)
        texts = [el.text for el in root.iter() if el.tag.endswith('}t') and el.text]
        return ' '.join(texts), None


def parse_pptx(path):
    try:
        from pptx import Presentation
        prs = Presentation(path)
        slides_out = []
        for i, slide in enumerate(prs.slides, 1):
            lines = [f"--- Slide {i}/{len(prs.slides)} ---"]
            for shape in slide.shapes:
                if shape.has_text_frame:
                    t = shape.text_frame.text.strip()
                    if t:
                        lines.append(t)
                if shape.has_table:
                    for row in shape.table.rows:
                        lines.append('| ' + ' | '.join(c.text.strip().replace('\n', ' ') for c in row.cells) + ' |')
            if slide.has_notes_slide and slide.notes_slide.notes_text_frame:
                note = slide.notes_slide.notes_text_frame.text.strip()
                if note:
                    lines.append(f"[Ghi chú]: {note}")
            slides_out.append('\n'.join(lines))
        return '\n\n'.join(slides_out), len(prs.slides)
    except Exception:
        with zipfile.ZipFile(path, 'r') as z:
            slide_files = sorted(f for f in z.namelist() if re.match(r'ppt/slides/slide\d+\.xml$', f))
            out = []
            for idx, sf in enumerate(slide_files, 1):
                root = ET.fromstring(z.read(sf))
                txts = [el.text for el in root.iter() if el.tag.endswith('}t') and el.text]
                out.append(f"--- Slide {idx} ---\n" + ' '.join(txts))
            return '\n\n'.join(out), len(slide_files)


def parse_xlsx(path):
    with zipfile.ZipFile(path, 'r') as z:
        shared = []
        if 'xl/sharedStrings.xml' in z.namelist():
            sroot = ET.fromstring(z.read('xl/sharedStrings.xml'))
            for si in sroot:
                txt = ''.join(t.text or '' for t in si.iter() if t.tag.endswith('}t'))
                shared.append(txt)

        sheet_names = {}
        if 'xl/workbook.xml' in z.namelist():
            wroot = ET.fromstring(z.read('xl/workbook.xml'))
            idx = 1
            for el in wroot.iter():
                if el.tag.endswith('}sheet'):
                    sheet_names[idx] = el.attrib.get('name', f'Sheet{idx}')
                    idx += 1

        sheet_files = sorted(
            (f for f in z.namelist() if re.match(r'xl/worksheets/sheet\d+\.xml$', f)),
            key=lambda s: int(re.search(r'(\d+)\.xml$', s).group(1))
        )
        out = [f"[Tệp Excel gồm {len(sheet_files)} sheet]"]
        for idx, sf in enumerate(sheet_files, 1):
            sname = sheet_names.get(idx, f'Sheet {idx}')
            all_rows = []
            max_cols = 0
            # Stream with iterparse to stay fast & low-RAM on 10MB+ spreadsheets
            with z.open(sf) as fp:
                for _event, elem in ET.iterparse(fp, events=('end',)):
                    if elem.tag.endswith('}row'):
                        vals = []
                        for c in elem:
                            if not c.tag.endswith('}c'):
                                continue
                            ctype = c.attrib.get('t', '')
                            val = ''
                            if ctype == 'inlineStr':
                                val = ''.join(t.text or '' for t in c.iter() if t.tag.endswith('}t'))
                            else:
                                v_el = next((ch for ch in c if ch.tag.endswith('}v')), None)
                                if v_el is not None and v_el.text is not None:
                                    if ctype == 's':
                                        try:
                                            si_idx = int(v_el.text)
                                            val = shared[si_idx] if 0 <= si_idx < len(shared) else v_el.text
                                        except Exception:
                                            val = v_el.text
                                    else:
                                        val = v_el.text
                            vals.append(val.replace('\n', ' ').strip())
                        if any(vals):
                            if len(vals) > max_cols:
                                max_cols = len(vals)
                            all_rows.append(vals)
                        elem.clear()

            total_rows = len(all_rows)
            sheet_lines = [f"--- Sheet: {sname} ({total_rows} dòng có dữ liệu, ~{max_cols} cột) ---"]
            if total_rows == 0:
                sheet_lines.append("(Sheet trống)")
            elif total_rows <= 65:
                for r in all_rows:
                    sheet_lines.append('| ' + ' | '.join(r) + ' |')
            else:
                header = all_rows[0]
                sheet_lines.append('Header: | ' + ' | '.join(header) + ' |')
                for r in all_rows[1:41]:
                    sheet_lines.append('| ' + ' | '.join(r) + ' |')
                mid_start = max(41, (total_rows // 2) - 5)
                mid_end = min(total_rows - 15, mid_start + 10)
                if mid_start > 41:
                    sheet_lines.append(f"... [đã rút gọn {mid_start - 41} dòng giữa] ...")
                for r in all_rows[mid_start:mid_end]:
                    sheet_lines.append('| ' + ' | '.join(r) + ' |')
                tail_start = max(mid_end, total_rows - 15)
                if tail_start > mid_end:
                    sheet_lines.append(f"... [đã rút gọn {tail_start - mid_end} dòng trước cuối] ...")
                for r in all_rows[tail_start:]:
                    sheet_lines.append('| ' + ' | '.join(r) + ' |')
                sheet_lines.append(f"[Tổng cộng sheet '{sname}': {total_rows} dòng dữ liệu]")
            out.append('\n'.join(sheet_lines))
        return '\n\n'.join(out), len(sheet_files)


def parse_csv(path):
    raw = read_text_fallback(path)
    lines = [l for l in raw.splitlines() if l.strip()]
    total = len(lines)
    if total <= 400:
        return raw, total
    out = [f"[Tệp CSV/TSV gồm {total} dòng]"]
    out.extend(lines[:51])
    out.append(f"... [đã rút gọn {total - 71} dòng ở giữa] ...")
    out.extend(lines[-20:])
    return '\n'.join(out), total


def parse_odf(path):
    with zipfile.ZipFile(path, 'r') as z:
        root = ET.fromstring(z.read('content.xml'))
    lines = []
    for el in root.iter():
        if el.tag.endswith(('}p', '}h')):
            txt = ''.join(el.itertext()).strip()
            if txt:
                lines.append(txt)
    return '\n'.join(lines), None


def parse_zip(path):
    with zipfile.ZipFile(path, 'r') as z:
        infos = z.infolist()
        lines = [f"[Kho lưu trữ ZIP gồm {len(infos)} mục]"]
        for inf in infos[:100]:
            lines.append(f"- {inf.filename} ({inf.file_size} bytes)")
        # Also preview small text files inside zip
        text_exts = ('.txt', '.md', '.json', '.csv', '.py', '.js', '.ts', '.html', '.css', '.cs', '.cpp', '.xml', '.yml', '.yaml')
        previewed = 0
        for inf in infos:
            if previewed >= 5:
                break
            if not inf.is_dir() and inf.file_size < 40000 and inf.filename.lower().endswith(text_exts):
                try:
                    content = z.read(inf.filename).decode('utf-8', errors='replace')
                    lines.append(f"\n--- {inf.filename} ---\n{content[:3000]}")
                    previewed += 1
                except Exception:
                    pass
        return '\n'.join(lines), len(infos)


def main():
    if len(sys.argv) < 2:
        print(json.dumps({'ok': False, 'error': 'Missing file path'}, ensure_ascii=False))
        return
    path = sys.argv[1]
    orig_name = sys.argv[2] if len(sys.argv) >= 3 else os.path.basename(path)
    try:
        max_chars = int(sys.argv[3]) if len(sys.argv) >= 4 else MAX_CHARS
    except Exception:
        max_chars = MAX_CHARS
    ext = os.path.splitext(orig_name)[1].lower()
    pages = None

    try:
        if ext == '.pdf':
            text, pages = parse_pdf(path)
            ftype = 'PDF'
        elif ext == '.docx':
            text, pages = parse_docx(path)
            ftype = 'DOCX'
        elif ext == '.pptx':
            text, pages = parse_pptx(path)
            ftype = 'PPTX'
        elif ext in ('.xlsx', '.xlsm'):
            text, pages = parse_xlsx(path)
            ftype = 'XLSX'
        elif ext in ('.csv', '.tsv'):
            text, pages = parse_csv(path)
            ftype = ext[1:].upper()
        elif ext in ('.odt', '.ods', '.odp'):
            text, pages = parse_odf(path)
            ftype = ext[1:].upper()
        elif ext == '.zip':
            text, pages = parse_zip(path)
            ftype = 'ZIP'
        else:
            text = read_text_fallback(path)
            ftype = ext[1:].upper() if ext else 'FILE'

        truncated = False
        if len(text) > max_chars:
            text = text[:max_chars] + f'\n\n[... Nội dung dài đã được rút gọn ở mức {max_chars:,} ký tự để tối ưu ngữ cảnh AI cục bộ ...]'
            truncated = True

        print(json.dumps({
            'ok': True,
            'filename': orig_name,
            'type': ftype,
            'pages': pages,
            'chars': len(text),
            'truncated': truncated,
            'text': text
        }, ensure_ascii=False))
    except Exception as e:
        print(json.dumps({'ok': False, 'error': f'Lỗi đọc tệp {orig_name}: {str(e)}'}, ensure_ascii=False))


if __name__ == '__main__':
    main()
