"""Find everything in memory that points at a player's person object (his contract, injuries, ...)
and, for anything shaped like a contract, which club it belongs to.
Run with FM27 open:   python find_refs.py "Adam Marriott"
"""
import sys
import numpy as np
from fm26mem import layout as L
from fm26mem.reader import FM26Reader, CHUNK
from fm26mem.winmem import MEM_MAPPED, MEM_PRIVATE


def main():
    full = sys.argv[1] if len(sys.argv) > 1 else 'Adam Marriott'
    s = FM26Reader().scan()
    proc = s.proc
    i = [k for k, n in enumerate(s.names) if n.lower() == full.lower()][0]
    person = int(s.addrs[i]) + L.PRE
    print('%s: person object 0x%X' % (full, person))
    refs = []
    for base, size, _p, _t in proc.regions(types=(MEM_PRIVATE, MEM_MAPPED), writable_only=True, min_size=4096):
        off = 0
        while off < size:
            n = min(CHUNK + 16, size - off)
            arr = proc.read(base + off, n)
            if arr is not None and len(arr) >= 8:
                q = arr[:len(arr) // 8 * 8].view(np.uint64)
                refs += [base + off + int(k) * 8 for k in np.flatnonzero(q == np.uint64(person))]
            off += CHUNK
    print('%d pointers to him' % len(refs))
    for a in refs:
        print('\n  pointer at 0x%X' % a)
        # as a contract: owner is at +0x08, so the object starts at a-0x08
        obj = a - L.OWNER_PTR
        raw = proc.read_bytes(obj, 0x60)
        if not raw:
            continue
        holder = int.from_bytes(raw[L.HOLDER_PTR:L.HOLDER_PTR + 8], 'little')
        club = 0
        hb = proc.read_bytes(holder + L.HOLDER_CLUB, 8) if holder else None
        if hb:
            club = int.from_bytes(hb, 'little')
        name = s.club_names([club]).get(club, '') if club else ''
        wage = int.from_bytes(raw[L.CONTRACT_WAGE:L.CONTRACT_WAGE + 4], 'little')
        print('    as object @0x%X: holder=0x%X club=0x%X %r wage-field=%d' % (obj, holder, club, name, wage))
        for off in range(0, 0x60, 8):
            print('      +0x%02X = 0x%016X' % (off, int.from_bytes(raw[off:off + 8], 'little')))


if __name__ == '__main__':
    main()
