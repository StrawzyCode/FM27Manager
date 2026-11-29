"""Do records of the odd class keep their player half 0xF8 bytes earlier?  python verify_split.py"""
import numpy as np
from fm26mem import layout as L
from fm26mem.reader import FM26Reader, CHUNK, _parse_lenstr
from fm26mem.winmem import MEM_MAPPED, MEM_PRIVATE

SHIFT = 0xF8
s = FM26Reader().scan()
p = s.proc
V0 = int.from_bytes(bytes(s.N[int(np.flatnonzero(s.valid)[0])][0:8]), 'little')       # normal player-half vtable
VB = 0x7FF879C3B028                                                                    # odd person vtable (this session)
scanned = set(int(a) for a in s.addrs)
grid = []
for base, size, _p, _t in p.regions(types=(MEM_PRIVATE, MEM_MAPPED), writable_only=False, min_size=4096):
    off = 0
    while off < size:
        arr = p.read(base + off, min(CHUNK + 16, size - off))
        if arr is not None and len(arr) >= 8:
            q = arr[:len(arr) // 8 * 8].view(np.uint64)
            grid += [base + off + int(k) * 8 - L.PRE for k in np.flatnonzero(q == np.uint64(VB))]
        off += CHUNK
print('odd-class person objects: %d' % len(grid))
good = bad = already = 0
sample = []
for G in grid:
    P = p.read_bytes(G - SHIFT, 0x140)
    T = p.read_bytes(G + 0x140, 0x40)
    if not P or not T:
        bad += 1; continue
    ok = int.from_bytes(P[0:8], 'little') == V0 and max(P[L.OFF_ATTRS:L.OFF_ATTRS + 54]) <= 100 \
        and max(P[L.OFF_RATINGS:L.OFF_RATINGS + 15]) <= 20 and int.from_bytes(P[L.OFF_CA:L.OFF_CA + 2], 'little') <= 200
    if ok:
        good += 1
        if (G - SHIFT) in scanned:
            already += 1
        if len(sample) < 6 and int.from_bytes(P[L.OFF_FLAGS:L.OFF_FLAGS + 2], 'little') & 0x10:
            sample.append((hex(G), int.from_bytes(P[L.OFF_CA:L.OFF_CA + 2], 'little'), int.from_bytes(P[L.OFF_PA:L.OFF_PA + 2], 'little')))
    else:
        bad += 1
print('player half found %#x earlier and sane: %d   not: %d   (of the sane, already in the scan: %d)' % (SHIFT, good, bad, already))
print('flagged as ever-at-your-club (flag 0x10), sample (grid, ca, pa):', sample)
