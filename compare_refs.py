"""Which object types point at a player AND are held by the human club?  Compact table.
python compare_refs.py            (edit NAMES below to taste)"""
import sys
from collections import defaultdict
import numpy as np
from fm26mem import layout as L
from fm26mem.reader import FM26Reader, CHUNK
from fm26mem.winmem import MEM_MAPPED, MEM_PRIVATE

GROUPS = {
    'retiring': ['Adam Marriott', 'Seb Dunbar', 'Wyatt Hill', 'Kyle Callan-McFadden', 'Willie Clemons', 'Ryan Jarvis'],
    'released': ['Adam Mills', 'Ben Acey', 'Morgan Williams', 'Jay Reynolds', 'Aaron Holder'],
    'squad':    ['Breyton Lukungu', 'Mike Morris', 'Harvey Sayer'],
}
s = FM26Reader().scan()
home = s.home_club_ptr
who = {}
for g, names in GROUPS.items():
    for n in names:
        hits = [i for i, x in enumerate(s.names) if x == n and s.my_squad[i]]
        if hits:
            who[int(s.addrs[hits[0]]) + L.PRE] = (g, n, hits[0])
        else:
            print('not found:', n)
targets = np.array(sorted(who), dtype=np.uint64)
refs = []
for base, size, _p, _t in s.proc.regions(types=(MEM_PRIVATE, MEM_MAPPED), writable_only=True, min_size=4096):
    off = 0
    while off < size:
        arr = s.proc.read(base + off, min(CHUNK + 16, size - off))
        if arr is not None and len(arr) >= 8:
            q = arr[:len(arr) // 8 * 8].view(np.uint64)
            for k in np.flatnonzero(np.isin(q, targets)):
                refs.append((base + off + int(k) * 8 - L.OWNER_PTR, int(q[k])))
        off += CHUNK
club, owner = s._chain_club(np.array([r[0] for r in refs], dtype=np.uint64))
raw, ok = __import__('fm26mem.reader', fromlist=['gather']).gather(s.proc, np.array([r[0] for r in refs], dtype=np.uint64), 0x20)
vt = np.ascontiguousarray(raw[:, 0:8]).view('<u8').ravel()
tbl = defaultdict(lambda: defaultdict(int))
for (o, p), c, w, v in zip(refs, club.tolist(), owner.tolist(), vt.tolist()):
    if int(c) == home and int(w) == p:
        g, n, i = who[p]
        tbl[(v, int(raw[0, 0]) * 0)][n] += 1
names = [who[p][1] for p in sorted(who, key=lambda p: (who[p][0], who[p][1]))]
print('objects owned by the player and held by %s, by type (vtable):' % s.home_club_name)
print('%-16s' % 'type' + ' '.join('%-5s' % n.split()[-1][:5] for n in names))
for (v, _), row in sorted(tbl.items()):
    print('%-16x' % v + ' '.join('%-5d' % row.get(n, 0) for n in names))
print('groups:', {who[p][1].split()[-1][:5]: who[p][0] for p in who})
