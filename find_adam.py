"""Where is a player in the current scan?  python find_adam.py "Adam Marriott" """
import sys
import numpy as np
from fm26mem import layout as L
from fm26mem.reader import FM26Reader, _u32
name = (sys.argv[1] if len(sys.argv) > 1 else 'Adam Marriott').lower()
s = FM26Reader().scan()
print('scan: players=%d pages=%d records=%d (valid %d)  retired=%d  rescued=%s' % (
    s.info['players'], s.info['pages'], s.n, int(s.valid.sum()), s.retired, s.info.get('rescued')))
idc = _u32(s.N, L.OFF_ID_COPY)
hits = [i for i, n in enumerate(s.names) if name in n.lower() and 'marr' in n.lower() or n.lower() == name]
print('records matching: %d' % len(hits))
for i in hits:
    print('%-20s valid=%s dob_ok=%s tag=0x%X id=0x%X idcopy=0x%X flags=0x%X contract=0x%X club=0x%X status=%d age=%d ca=%d' % (
        s.names[i], s.valid[i], s.dob_ok[i], s.tags[i], s.ids[i], idc[i], s.flags[i], s.ptr_contract[i],
        s.club_ptr[i], s.squad_status[i], s.age[i], s.ca[i]))
print('flagged records (any state): %d, of which valid %d' % (int(s.my_squad.sum()), int((s.my_squad & s.valid).sum())))
