"""Explain why a player is missing from the FM27Plus scan.

Run with FM27 open and your save loaded:   python why_missing.py Marriott
"""
import sys
import numpy as np
from fm26mem import layout as L
from fm26mem.reader import FM26Reader


def main():
    needle = (sys.argv[1] if len(sys.argv) > 1 else 'Marriott').lower()
    r = FM26Reader()
    s = r.scan()
    print('scan: %d players, %d pages, %d duplicates dropped, %d retired, game %s' % (
        s.info['players'], s.info['pages'], s.info.get('duplicates', 0), s.retired, s.info.get('game_date')))
    hits = [i for i, n in enumerate(s.names) if needle in n.lower()]
    print('records whose name contains %r in the raw scan (incl. ones later dropped): %d' % (needle, len(hits)))
    for i in hits:
        print('-' * 60)
        print('name=%r  addr=0x%X' % (s.names[i], s.addrs[i]))
        print('  id=0x%08X tag=0x%08X  dob=%d/%d  dob_ok=%s' % (s.ids[i], s.tags[i], s.dob_day[i], s.dob_year[i], s.dob_ok[i]))
        print('  valid_after_all_filters=%s  ca=%d pa=%d  contract_ptr=0x%X loan_ptr=0x%X' % (
            s.valid[i], s.ca[i], s.pa[i], s.ptr_contract[i], s.ptr_loan[i]))
        print('  club_ptr=0x%X  squad_status=%d  my_flag=%s' % (s.club_ptr[i], s.squad_status[i], s.my_squad[i]))
        why = []
        if not s.dob_ok[i]: why.append('birth date out of 1960-2015 range')
        if s.tags[i] == L.TAG_UNUSED: why.append('tag = unused slot')
        if s.ids[i] == L.ID_NONE: why.append('player ID wiped (treated as retired)')
        if not s.valid[i] and not why: why.append('dropped as a stale duplicate of another record with the same ID')
        print('  excluded because:', '; '.join(why) if why else 'not excluded')
    if not hits:
        print('Not in the scanned records at all: the scan itself missed him (his record lives in a memory '
              'page the scan did not pick up). Tell me the build id and page count above.')
    nm = np.array([needle in x.lower() for x in s.names])
    print('\nCounts across the whole scan: no-name records=%d, dob_bad=%d, tag_unused=%d, id_none=%d' % (
        sum(1 for x in s.names if not x), int((~s.dob_ok).sum()),
        int((s.tags == L.TAG_UNUSED).sum()), int((s.ids == L.ID_NONE).sum())))


if __name__ == '__main__':
    main()
