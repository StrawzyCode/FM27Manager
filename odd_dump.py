"""Is the player data present in the odd records, and how many are there?  python odd_dump.py"""
import numpy as np
from fm26mem import layout as L
from fm26mem.reader import FM26Reader, CHUNK, _parse_lenstr
from fm26mem.winmem import MEM_MAPPED, MEM_PRIVATE

s = FM26Reader().scan()
p = s.proc
def show(r):
    b = p.read_bytes(r, L.RECORD_SIZE)
    g = lambda o, n: int.from_bytes(b[o:o + n], 'little')
    def name(o):
        ptr = g(o, 8)
        e = p.read_bytes(ptr, 8) if ptr else None
        sp = int.from_bytes(e, 'little') if e else 0
        return _parse_lenstr(p.read_bytes(sp, 72)) if sp else None
    print('0x%X: name=%r %r  ca=%d pa=%d height=%d dob=%d/%d' % (
        r, name(L.OFF_NAME_FIRST), name(L.OFF_NAME_LAST), g(L.OFF_CA, 2), g(L.OFF_PA, 2), b[L.OFF_HEIGHT], g(L.OFF_DOB, 2), g(L.OFF_DOB + 2, 2)))
    print('   ratings', list(b[L.OFF_RATINGS:L.OFF_RATINGS + 15]), ' attrs[0:12]', list(b[L.OFF_ATTRS:L.OFF_ATTRS + 12]), ' flags=0x%X' % g(L.OFF_FLAGS, 2))
    print('   first 0x30 bytes:', ' '.join('%02X' % x for x in b[:0x30]))
for r in (0x2679C68D200, 0x2679C6CFA00, 0x2679AAC6080):
    show(r)
targets = np.array([0x7FF879C3B028, 0x7FF879A3CF78, 0x7FF8799D9908], dtype=np.uint64)
counts = {int(t): 0 for t in targets}
for base, size, _p, _t in p.regions(types=(MEM_PRIVATE, MEM_MAPPED), writable_only=False, min_size=4096):
    off = 0
    while off < size:
        arr = p.read(base + off, min(CHUNK + 16, size - off))
        if arr is not None and len(arr) >= 8:
            q = arr[:len(arr) // 8 * 8].view(np.uint64)
            for t in targets:
                counts[int(t)] += int((q == t).sum())
        off += CHUNK
print('records per person-vtable class (all memory):', {hex(k): v for k, v in counts.items()})
