"""Widest possible search for a player. python find_anything.py 29020302 Marriott"""
import sys
import numpy as np
from fm26mem.reader import FM26Reader, CHUNK
from fm26mem.winmem import MEM_MAPPED, MEM_PRIVATE

pid = int(sys.argv[1]); text = sys.argv[2]
s = FM26Reader().scan()
print('names in scan containing %r: %s' % (text, sorted(n for n in s.names if text.lower() in n.lower())))
for label, kw in (('writable', dict(writable_only=True)), ('ANY protection', dict(writable_only=False))):
    regs = s.proc.regions(types=(MEM_PRIVATE, MEM_MAPPED), min_size=4096, **kw)
    n_id = n_txt = 0
    sample = []
    for base, size, prot, typ in regs:
        off = 0
        while off < size:
            arr = s.proc.read(base + off, min(CHUNK + 64, size - off))
            if arr is not None and len(arr) >= 8:
                u = arr[:len(arr) // 4 * 4].view(np.uint32)
                n_id += int((u == pid).sum())
                b = arr.tobytes()
                for pat in (text.encode('utf-16le'),):
                    k = b.find(pat)
                    while k != -1:
                        n_txt += 1
                        if len(sample) < 3:
                            sample.append((hex(base + off + k), b[max(0, k - 24):k + 48].decode('utf-16le', 'replace')))
                        k = b.find(pat, k + 2)
            off += CHUNK
    print('%-15s regions=%d  u32 hits for ID=%d  utf16 hits for %r=%d  %s' % (label, len(regs), n_id, text, n_txt, sample))
