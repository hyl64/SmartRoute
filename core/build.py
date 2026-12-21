#!/usr/bin/env python3
"""将 C11 核心编译为 WebAssembly，再嵌入网页脚本。依赖 clang、wasm-ld。"""
import base64
from pathlib import Path
import subprocess
import tempfile

here = Path(__file__).resolve().parent
with tempfile.TemporaryDirectory() as tmp:
    binary = Path(tmp) / 'smartroute.wasm'
    subprocess.run([
        'clang', '--target=wasm32', '-std=c11', '-Oz', '-Wall', '-Wextra',
        '-Werror', '-ffreestanding', '-nostdlib', '-Wl,--no-entry',
        '-Wl,--strip-all', 'smartroute.c', '-o', str(binary)
    ], cwd=here, check=True)
    content = base64.b64encode(binary.read_bytes()).decode('ascii')
    template = (here / 'bridge.js.in').read_text(encoding='utf-8')
    output = here.parent / 'web' / 'engine.js'
    output.parent.mkdir(exist_ok=True)
    output.write_text(template.replace('__SMARTROUTE_WASM__', content), encoding='utf-8')
    print('C11 → WebAssembly', binary.stat().st_size, 'bytes →', output)
