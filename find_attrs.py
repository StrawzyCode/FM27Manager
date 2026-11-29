"""Find the memory holding Adam Marriott's attributes (values read off the game's player screen).
python find_attrs.py"""
import numpy as np
from fm26mem import layout as L
from fm26mem.reader import FM26Reader, CHUNK
from fm26mem.winmem import MEM_MAPPED, MEM_PRIVATE

SHOWN = [8, 3, 11, 8, 9, 4, 12, 9, 12, 5, 8]          # Crossing .. Vision, as ATTR_ORDER lists them
s = FM26Reader().scan()
p = s.proc
target = np.array(SHOWN, dtype=np.int32) * 5
scanned = set(int(a) for a in s.addrs)
hits = []
for base, size, _p, _t in p.regions(types=(MEM_PRIVATE, MEM_MAPPED), writable_only=False, min_size=4096):
    off = 0
    while off < size:
        arr = p.read(base + off, min(CHUNK + 64, size - off))
        if arr is not None and len(arr) > 64:
            a = arr.astype(np.int16)
            n = len(a) - 12
            ok = np.abs(a[:n] - target[0]) <= 2
            for k in range(1, len(target)):
                ok &= np.abs(a[k:n + k] - target[k]) <= 2
            for i in np.flatnonzero(ok):
                hits.append(base + off + int(i))
        off += CHUNK
print('attribute-pattern hits: %d' % len(hits))
for h in hits[:20]:
    rec = h - L.OFF_ATTRS
    b = p.read_bytes(rec, L.RECORD_SIZE)
    if not b:
        print('  0x%X (unreadable record)' % h); continue
    g = lambda o, n: int.from_bytes(b[o:o + n], 'little')
    print('  hit 0x%X -> record 0x%X in_scan=%s  +0=0x%X +0x140=0x%X id=0x%X ca=%d pa=%d' % (
        h, rec, rec in scanned, g(0, 8), g(0x140, 8), g(L.OFF_ID, 4), g(L.OFF_CA, 2), g(L.OFF_PA, 2)))
