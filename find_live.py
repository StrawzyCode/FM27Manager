"""Look for any live-looking record for one player: same person vtable as his stale record,
with his ID at +0x14C or +0x150 - wherever it is in memory (even outside the scanned pages).
Run with FM27 open:   python find_live.py Marriott "Adam Marriott"
"""
import sys
import numpy as np
from fm26mem import layout as L
from fm26mem.reader import FM26Reader, CHUNK, _u32
from fm26mem.winmem import MEM_MAPPED, MEM_PRIVATE


def main():
    full = sys.argv[1] if len(sys.argv) > 1 else 'Adam Marriott'
    r = FM26Reader()
    s = r.scan()
    cand = [i for i, n in enumerate(s.names) if n.lower() == full.lower()]
    print('records named %r in scan: %d' % (full, len(cand)))
    idc = _u32(s.N, L.OFF_ID_COPY)
    for i in cand:
        pid = int(idc[i])
        vt = int.from_bytes(bytes(s.N[i][L.OFF_PERSON_VTABLE:L.OFF_PERSON_VTABLE + 8]), 'little')
        print('\n%s: record 0x%X person vtable 0x%X  person ID 0x%08X  ID 0x%08X  tag 0x%X' % (
            full, s.addrs[i], vt, pid, s.ids[i], s.tags[i]))
        proc = s.proc
        n_found = 0
        for base, size, _p, _t in proc.regions(types=(MEM_PRIVATE, MEM_MAPPED), writable_only=True, min_size=4096):
            off = 0
            while off < size:
                n = min(CHUNK + 0x400, size - off)
                arr = proc.read(base + off, n)
                if arr is not None and len(arr) >= 0x20:
                    q = arr[:len(arr) // 8 * 8].view(np.uint64)
                    for k in np.flatnonzero(q == np.uint64(vt)):
                        a = base + off + int(k) * 8
                        rec = proc.read_bytes(a, 0x20)
                        if not rec:
                            continue
                        id14c = int.from_bytes(rec[0x0C:0x10], 'little')
                        id150 = int.from_bytes(rec[0x10:0x14], 'little')
                        tag = int.from_bytes(rec[0x08:0x0C], 'little')
                        if id150 == pid or id14c == pid:
                            n_found += 1
                            contract = proc.read_bytes(a - L.PRE + L.OFF_CONTRACT, 8)
                            print('  vtable hit at 0x%X: record 0x%X tag=0x%X id=0x%X idcopy=0x%X contract=0x%X%s' % (
                                a, a - L.PRE, tag, id14c, id150,
                                int.from_bytes(contract, 'little') if contract else 0,
                                '   <-- the stale record already seen' if a - L.PRE == int(s.addrs[i]) else ''))
                off += CHUNK
        print('  total vtable hits carrying this person ID: %d' % n_found)


if __name__ == '__main__':
    main()
