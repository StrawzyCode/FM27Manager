"""Why are flagged players not counted in the squad?  python debug_status.py"""
import numpy as np
from fm26mem import layout as L
from fm26mem.reader import FM26Reader, ST_LABELS

s = FM26Reader().scan()
print('home', hex(s.home_club_ptr), s.home_club_name, ' squad', s.info['squad'], ' left', s.info['left'])
idx = np.flatnonzero(s.my_squad & s.valid & (s.squad_status == 4) | (s.my_squad & s.valid & (s.squad_status == 0)))
print('flagged valid players not in the squad: %d' % len(idx))
cn = s.club_names([int(p) for i in idx for p in (s.club_ptr[i], s.contract_club_ptr[i], s.loan_club_ptr[i]) if p])
idx = [i for i in idx if s.age[i] >= 18]
print('aged 18+: %d' % len(idx))
for i in idx:
    print('%-24s status=%s contract=0x%X(%s) loan=0x%X club=0x%X(%s) owner_ok=%s age=%d ca=%d' % (
        s.names[i], ST_LABELS.get(int(s.squad_status[i]), s.squad_status[i]), s.ptr_contract[i],
        cn.get(int(s.contract_club_ptr[i]), ''), s.ptr_loan[i], s.club_ptr[i], cn.get(int(s.club_ptr[i]), ''),
        int(s.contract_owner[i]) == int(s.addrs[i]) + L.PRE, s.age[i], s.ca[i]))
m = [i for i, n in enumerate(s.names) if n == 'Adam Marriott']
for i in m:
    print('Adam Marriott: valid=%s id=0x%X flags=0x%X contract=0x%X club=0x%X' % (s.valid[i], s.ids[i], s.flags[i], s.ptr_contract[i], s.club_ptr[i]))
