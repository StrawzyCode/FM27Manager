"""What is different about records the scan skips?  python odd_records.py"""
import numpy as np
from fm26mem import layout as L
from fm26mem.reader import FM26Reader

s = FM26Reader().scan()
p = s.proc
good = int(np.flatnonzero(s.valid)[0])
def vts(rec):
    b = p.read_bytes(rec, 0x150)
    return int.from_bytes(b[0:8], 'little'), int.from_bytes(b[0x140:0x148], 'little')
print('normal record: +0x000=0x%X  +0x140=0x%X' % vts(int(s.addrs[good])))
for r in (0x2679C68D200, 0x2679AAC6080, 0x2679C6CFA00, 0x2679B722A80, 0x2679BF488C0):
    a, b = vts(r)
    nb = p.read_bytes(r + L.RECORD_SIZE, 8)
    pb = p.read_bytes(r - L.RECORD_SIZE, 8)
    print('odd 0x%X: +0x000=0x%X  +0x140=0x%X   next-record-vtable=0x%X prev=0x%X' % (
        r, a, b, int.from_bytes(nb, 'little') if nb else 0, int.from_bytes(pb, 'little') if pb else 0))
# how many records carry the odd class' +0 vtable?
a, b = vts(0x2679C68D200)
print('odd +0x000 equals normal +0x000: %s;  +0x140 equals normal +0x140: %s' % (a == vts(int(s.addrs[good]))[0], b == vts(int(s.addrs[good]))[1]))
