"""Step-by-step view of rescue_retiring(). Short output. Run with FM27 open:  python debug_rescue.py"""
import numpy as np
from fm26mem import layout as L
from fm26mem.reader import FM26Reader, CHUNK
from fm26mem.winmem import MEM_MAPPED, MEM_PRIVATE

s = FM26Reader().scan()
print('rescued by scan:', s.info.get('rescued'), s.info.get('rescued_names'))
cand = np.flatnonzero(s.dob_ok & (s.tags != L.TAG_UNUSED) & (~s.valid | (s.ids == L.ID_NONE)) & s.my_squad)
print('flagged + not valid:', [s.names[i] for i in cand][:12])
flagged = s.my_squad & s.valid & (s.club_ptr != 0)
vals, counts = np.unique(s.club_ptr[flagged], return_counts=True)
print('flagged clubs (ptr:count):', {hex(int(v)): int(c) for v, c in zip(vals, counts) if c >= 3})
print('home club', hex(s.home_club_ptr), s.home_club_name)
person = {int(s.addrs[i]) + L.PRE: int(i) for i in cand}
targets = np.array(sorted(person), dtype=np.uint64)
print('targets', [hex(int(t)) for t in targets])
refs = []
for base, size, _p, _t in s.proc.regions(types=(MEM_PRIVATE, MEM_MAPPED), writable_only=True, min_size=4096):
    off = 0
    while off < size:
        n = min(CHUNK + 16, size - off)
        arr = s.proc.read(base + off, n)
        if arr is not None and len(arr) >= 8:
            q = arr[:len(arr) // 8 * 8].view(np.uint64)
            for k in np.flatnonzero(np.isin(q, targets)):
                refs.append((base + off + int(k) * 8 - L.OWNER_PTR, person[int(q[k])]))
        off += CHUNK
print('refs found:', len(refs))
if refs:
    club, owner = s._chain_club(np.array([r[0] for r in refs], dtype=np.uint64))
    from collections import Counter
    c = Counter((s.names[i], hex(int(cl))) for (o, i), cl in zip(refs, club.tolist()) if cl)
    for k, v in c.most_common(15):
        print('  ', k, v)
