"""Why does the estimate rate these players the way it does?   python check_interest.py "Ben Ramsey" ["Another Name" ...]"""
import sys
import numpy as np
from fm26mem import interest as I
from fm26mem import layout as L
from fm26mem.reader import FM26Reader

s = FM26Reader().scan()
per, by_club, rank = s.stature()
my_st = by_club.get(s.home_club_ptr)
t, ln = s.interest_levels()
sq = s.ca[s.squad_indices()]
srt = np.sort(sq)[::-1]
print('my club %s: reputation %s  stature %.0f  squad CA best %d, 11th %d, 22nd %d' % (
    s.home_club_name, s.club_reputation(), my_st, srt[0], srt[min(10, len(srt) - 1)], srt[min(21, len(srt) - 1)]))
for n in sys.argv[1:]:
    for i in [k for k, x in enumerate(s.names) if n.lower() in x.lower()]:
        club = 'FREE AGENT' if s.club_ptr[i] == 0 else s.club_names([int(s.club_ptr[i])]).get(int(s.club_ptr[i]), '?')
        ml = s.contract_months_left()[i]
        print('\n%s  age %d  ca %d  pa %d  nation %s  club %s' % (s.names[i], s.age[i], s.ca[i], s.pa[i], s.nations[i], club))
        print('  reputation: home %d  current %d  world %d   (ceiling for interest = %d)' % (
            s.rep[i, 0], s.rep[i, 1], s.rep[i, 2], s.club_reputation() + I.TOO_GOOD_MARGIN))
        print('  his own standing - %d bonus = %d  vs my stature %.0f  -> step %.0f' % (
            I.FREE_AGENT_BONUS, s.rep[i, 1] - I.FREE_AGENT_BONUS, my_st, s.rep[i, 1] - I.FREE_AGENT_BONUS - my_st))
        print('  ambition %d  loyalty %d  value %s  months left %s' % (s.personality[i, 1], s.personality[i, 2], s.value[i], ml))
        pc = int.from_bytes(bytes(s.N[i][L.OFF_PREV_CLUB:L.OFF_PREV_CLUB + 8]), 'little')
        pname = s.club_names([pc]).get(pc, '?') if pc else '-'
        pst = by_club.get(np.uint64(pc)) if pc else None
        pst = by_club.get(pc) if pst is None and pc else pst
        print('  previous club: %s  (stature %s)' % (pname, ('%.0f' % pst) if pst is not None else '?'))
        print('  estimate: transfer=%s  loan=%s' % (I.LABELS[int(t[i])], I.LABELS[int(ln[i])]))
