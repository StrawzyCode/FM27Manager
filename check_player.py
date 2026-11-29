"""How does the scanner see these players?   python check_player.py "Kyle Callan-McFadden" "Adam Marriott" """
import sys
import numpy as np
from fm26mem import layout as L
from fm26mem.reader import FM26Reader, ST_LABELS, _u32

names = sys.argv[1:] or ['Kyle Callan-McFadden', 'Adam Marriott']
s = FM26Reader().scan()
idc = _u32(s.N, L.OFF_ID_COPY)
print('club', s.home_club_name, hex(s.home_club_ptr), ' rescued by old heuristic:', s.info.get('rescued'), s.info.get('rescued_names'))
for n in names:
    for i in [k for k, x in enumerate(s.names) if x.lower() == n.lower()]:
        s.enrich([i])
        club, wage, expiry = s._club_cache[i]
        print('\n%s  addr=0x%X split=%s valid=%s status=%s' % (s.names[i], s.addrs[i], s.split[i], s.valid[i], ST_LABELS.get(int(s.squad_status[i]), '?')))
        print('  id=0x%X idcopy=0x%X tag=0x%X flags=0x%X age=%d ca=%d pa=%d' % (s.ids[i], idc[i], s.tags[i], s.flags[i], s.age[i], s.ca[i], s.pa[i]))
        print('  contract=0x%X owner=0x%X person=0x%X owner_matches=%s' % (
            s.ptr_contract[i], s.contract_owner[i], s.addrs[i] + L.PRE, int(s.contract_owner[i]) == int(s.addrs[i]) + L.PRE))
        print('  contract club=0x%X  loan=0x%X  club_ptr=0x%X -> %r  wage=%s expiry=%r' % (
            s.contract_club_ptr[i], s.ptr_loan[i], s.club_ptr[i], club, wage, expiry))
