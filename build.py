"""Gom mã nguồn vào sources.js. Chạy lại (python build.py) mỗi khi bạn SỬA CODE."""
import json, pathlib

root = pathlib.Path(__file__).resolve().parent
names = ['index.html', 'style.css'] + sorted(p.name for p in root.glob('*.js') if p.name != 'sources.js')
data = {n: (root / n).read_text(encoding='utf-8') for n in names}
(root / 'sources.js').write_text('window.SOURCES = ' + json.dumps(data, ensure_ascii=False) + ';\n', encoding='utf-8')
print('OK:', ', '.join(names))
