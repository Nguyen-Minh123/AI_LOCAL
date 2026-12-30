import sys
import os
import ctypes
import tkinter as tk
from tkinter import filedialog


def main():
    try:
        ctypes.windll.shcore.SetProcessDpiAwareness(1)
    except Exception:
        pass

    initial = sys.argv[1] if len(sys.argv) > 1 and os.path.isdir(sys.argv[1]) else 'D:\\'
    title = sys.argv[2] if len(sys.argv) > 2 else 'MinhPhe studio — Chọn thư mục dự án'

    root = tk.Tk()
    root.withdraw()
    root.attributes('-topmost', True)
    root.update()
    try:
        root.lift()
        root.focus_force()
    except Exception:
        pass

    folder = filedialog.askdirectory(
        parent=root,
        initialdir=initial,
        title=title,
        mustexist=True
    )
    root.destroy()

    if folder:
        # Normalize to Windows backslashes
        print(os.path.normpath(folder), flush=True)


if __name__ == '__main__':
    main()
