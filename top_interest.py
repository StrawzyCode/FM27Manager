"""What do the top 'interested in a transfer' results look like?   python top_interest.py
Uses the Scouting Pool defaults: age <= 24, potential >= 120, Transfer only + Interested, best potential first."""
import numpy as np
from fm26mem import layout as L
from fm26mem.reader import FM26Reader

s = FM26Reader().scan()
mine = s.club_reputation()
per, by_club, rank = s.stature()
my_st = by_club.get(s.home_club_ptr)
print('my club %s: reputation %s, stature %.0f, squad best CA %d / 11th %d' % (
    s.home_club_name, mine, my_st, s.ca[s.squad_indices()].max(), np.sort(s.ca[s.squad_indices()])[::-1][10]))
idx = s.query(max_age=24, min_pa=120, interest_mode='transfer', interest_level=3, sort='pa', limit=2000)
t, ln = s.interest_levels()
print('matches: %d' % len(idx))
free = [i for i in idx if s.club_ptr[i] == 0]
print('of which free agents (no club): %d (%.0f%%)' % (len(free), 100 * len(free) / max(len(idx), 1)))
cn = s.club_names([int(s.club_ptr[i]) for i in idx[:40] if s.club_ptr[i]])
print('\n%-24s age ca  pa  worldrep  club (stature)           months ambition loyalty' % 'top 25')
ml = s.contract_months_left()
for i in idx[:25]:
    st = per[i]
    print('%-24s %3d %3d %3d %6d    %-22s %s  %4s   %2d  %2d' % (
        s.names[i][:24], s.age[i], s.ca[i], s.pa[i], s.rep[i, 2], (cn.get(int(s.club_ptr[i]), 'FREE AGENT') + (' (%d)' % st if st == st else ''))[:30],
        '' if True else '', ('%.0f' % ml[i]) if ml[i] == ml[i] else '-', s.personality[i, 1], s.personality[i, 2]))
