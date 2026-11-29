"""Find a player's record anywhere in memory by person ID, even outside the scanned pages.
python find_record.py 29020302"""
import sys
import numpy as np
from fm26mem import layout as L
from fm26mem.reader import FM26Reader, CHUNK
from fm26mem.winmem import MEM_MAPPED, MEM_PRIVATE

pid = int(sys.argv[1], 0)
s = FM26Reader().scan()
vt = int.from_bytes(bytes(s.N[int(np.flatnonzero(s.valid)[0])][L.OFF_PERSON_VTABLE:L.OFF_PERSON_VTABLE + 8]), 'little')
print('person vtable in this session: 0x%X;  scanned records: %d' % (vt, s.n))
scanned = set(int(a) for a in s.addrs)
found = []
for base, size, _p, _t in s.proc.regions(types=(MEM_PRIVATE, MEM_MAPPED), writable_only=True, min_size=4096):
    off = 0
    while off < size:
        arr = s.proc.read(base + off, min(CHUNK + 0x400, size - off))
        if arr is not None and len(arr) >= 0x20:
            q = arr[:len(arr) // 8 * 8].view(np.uint64)
            for k in np.flatnonzero(q == np.uint64(vt)):
                a = base + off + int(k) * 8
                if int.from_bytes(bytes(arr[int(k) * 8 + 0x10:int(k) * 8 + 0x14]), 'little') == pid:
                    found.append(a - L.PRE)
        off += CHUNK
print('records carrying person ID %d: %d' % (pid, len(found)))
for r in found:
    b = s.proc.read_bytes(r, L.RECORD_SIZE)
    g = lambda o, n: int.from_bytes(b[o:o + n], 'little')
    print('  record 0x%X  in_scan=%s  tag=0x%X id=0x%X flags=0x%X contract=0x%X loan=0x%X dob=%d/%d ca=%d pa=%d' % (
        r, r in scanned, g(L.OFF_TAG, 4), g(L.OFF_ID, 4), g(L.OFF_FLAGS, 2), g(L.OFF_CONTRACT, 8), g(L.OFF_LOAN, 8),
        g(L.OFF_DOB, 2), g(L.OFF_DOB + 2, 2), g(L.OFF_CA, 2), g(L.OFF_PA, 2)))
