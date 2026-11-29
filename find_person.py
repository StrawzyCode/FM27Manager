"""Find every place in FM's memory that holds a person ID, and show what surrounds it.
Run with FM27 open:   python find_person.py 0x01BAD08E
"""
import sys
import numpy as np
from fm26mem import layout as L
from fm26mem.reader import FM26Reader, CHUNK
from fm26mem.winmem import MEM_MAPPED, MEM_PRIVATE


def main():
    target = int(sys.argv[1], 0)
    r = FM26Reader()
    proc = r.connect()
    hits = []
    for base, size, _p, _t in proc.regions(types=(MEM_PRIVATE, MEM_MAPPED), writable_only=True, min_size=4096):
        off = 0
        while off < size:
            n = min(CHUNK + 16, size - off)
            arr = proc.read(base + off, n)
            if arr is not None and len(arr) >= 8:
                u = arr[:len(arr) // 4 * 4].view(np.uint32)
                for k in np.flatnonzero(u == target):
                    hits.append(base + off + int(k) * 4)
            off += CHUNK
    print('%d occurrences of 0x%08X' % (len(hits), target))
    for a in hits[:40]:
        # if this looks like a record's ID_COPY (+0x150 from person vtable at +0x140) show record start
        rec_start = a - L.OFF_ID_COPY
        hdr = proc.read_bytes(rec_start, 8)
        vt = int.from_bytes(hdr, 'little') if hdr else 0
        tag = proc.read_bytes(rec_start + L.OFF_ID, 4)
        pid = int.from_bytes(tag, 'little') if tag else -1
        print('  at 0x%X  (as ID_COPY: record 0x%X vtable=0x%X ID=0x%X)' % (a, rec_start, vt, pid & 0xFFFFFFFF))
        ctx = proc.read_bytes(a - 0x10, 0x30)
        if ctx:
            print('     ', ' '.join('%02X' % b for b in ctx))


if __name__ == '__main__':
    main()
