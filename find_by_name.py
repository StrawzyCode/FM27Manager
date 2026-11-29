"""Find every record that points at a surname entry, scanned or not.  python find_by_name.py Marriott"""
import sys
import numpy as np
from fm26mem import layout as L
from fm26mem.reader import FM26Reader, CHUNK
from fm26mem.winmem import MEM_MAPPED, MEM_PRIVATE

text = sys.argv[1]
s = FM26Reader().scan()
vt = int.from_bytes(bytes(s.N[int(np.flatnonzero(s.valid)[0])][L.OFF_PERSON_VTABLE:L.OFF_PERSON_VTABLE + 8]), 'little')
ref = [i for i, n in enumerate(s.names) if n.split()[-1] == text and s.ptr_name[1][i]]
ptrs = sorted({int(s.ptr_name[1][i]) for i in ref})
print('surname entries for %r in scan: %s' % (text, [hex(p) for p in ptrs]))
scanned = set(int(a) for a in s.addrs)
targets = np.array(ptrs, dtype=np.uint64)
rows = []
for base, size, _p, _t in s.proc.regions(types=(MEM_PRIVATE, MEM_MAPPED), writable_only=False, min_size=4096):
    off = 0
    while off < size:
        arr = s.proc.read(base + off, min(CHUNK + 16, size - off))
        if arr is not None and len(arr) >= 8:
            q = arr[:len(arr) // 8 * 8].view(np.uint64)
            for k in np.flatnonzero(np.isin(q, targets)):
                rows.append(base + off + int(k) * 8 - L.OFF_NAME_LAST)
        off += CHUNK
print('places pointing at those entries: %d' % len(rows))
for r in rows:
    b = s.proc.read_bytes(r, L.RECORD_SIZE)
    if not b:
        continue
    g = lambda o, n: int.from_bytes(b[o:o + n], 'little')
    is_rec = g(L.OFF_PERSON_VTABLE, 8) == vt
    first = g(L.OFF_NAME_FIRST, 8)
    fn = s.proc.read_bytes(first, 4)
    print('  0x%X record_shape=%s in_scan=%s id=0x%X tag=0x%X idcopy=0x%X contract=0x%X flags=0x%X' % (
        r, is_rec, r in scanned, g(L.OFF_ID, 4), g(L.OFF_TAG, 4), g(L.OFF_ID_COPY, 4), g(L.OFF_CONTRACT, 8), g(L.OFF_FLAGS, 2)))
