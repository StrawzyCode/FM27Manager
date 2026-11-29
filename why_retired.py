"""What separates announced-but-still-playing players (ID wiped) from long-retired ones?
Run with FM27 open:   python why_retired.py Marriott
"""
import sys
import numpy as np
from fm26mem import layout as L
from fm26mem.reader import FM26Reader, _u32, _u16


def main():
    needle = (sys.argv[1] if len(sys.argv) > 1 else 'Marriott').lower()
    s = FM26Reader().scan()
    N = s.N
    gone = s.dob_ok & (s.tags != L.TAG_UNUSED) & (s.ids == L.ID_NONE)
    idc = _u32(N, L.OFF_ID_COPY)
    today = s.game_year * 1000 + s.game_day
    print('game date', s.game_date, ' retired-looking records:', int(gone.sum()))
    for name, m in [('my_flag', s.my_squad), ('contract_ptr!=0', s.ptr_contract != 0),
                    ('loan_ptr!=0', s.ptr_loan != 0), ('club_ptr!=0', s.club_ptr != 0),
                    ('stamp within 30d of today', (s.stamp > 0) & (today - s.stamp < 30) & (s.stamp // 1000 == s.game_year)),
                    ('stamp this year', s.stamp // 1000 == s.game_year),
                    ('stamp last year', s.stamp // 1000 == s.game_year - 1),
                    ('age<=35', s.age <= 35), ('ca>=40', s.ca >= 40)]:
        print('  %-28s %6d' % (name, int((gone & m).sum())))
    print()
    for i in [i for i, n in enumerate(s.names) if needle in n.lower() and gone[i]]:
        print('%s  addr=0x%X stamp=%d idcopy=0x%08X flags=0x%04X' % (
            s.names[i], s.addrs[i], s.stamp[i], idc[i], s.flags[i]))
        rec = N[i]
        for off in range(0x1C0, 0x260, 8):
            v = int.from_bytes(bytes(rec[off:off + 8]), 'little')
            print('   +0x%03X = 0x%016X' % (off, v))
    print('\nExample my_flag + ID-wiped records (name, stamp, contract_ptr, club_ptr):')
    for i in np.flatnonzero(gone & s.my_squad)[:25]:
        print('  %-26s stamp=%d contract=0x%X club=0x%X age=%d ca=%d' % (s.names[i], s.stamp[i], s.ptr_contract[i], s.club_ptr[i], s.age[i], s.ca[i]))


if __name__ == '__main__':
    main()
