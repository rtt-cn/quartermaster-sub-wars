# -*- coding: utf-8 -*-
import io

p = r'C:\Users\24968\Desktop\rtt\server-official\public\quartermaster-sub-wars\_test_guard_full.js'
t = io.open(p, encoding='utf-8').read()

# 14919：用苏联攻击德国（苏联在东欧有补给部队，与德国相邻）
old = "run('14919 西墙（德国轴心陆军）', '英国', '德国', 'army', '德国', '14919', 'axis', 'Axis')"
new = "run('14919 西墙（德国轴心陆军）', '苏联', '德国', 'army', '德国', '14919', 'axis', 'Axis')"
assert old in t, 'MISS 14919'
t = t.replace(old, new, 1)

old2 = "run('14914 弗莱雅-维尔茨堡（德国陆军？）', '英国', '德国', 'army', '德国', '14914', 'axis', 'Axis')"
new2 = "run('14914 弗莱雅-维尔茨堡（德国陆军？）', '苏联', '德国', 'army', '德国', '14914', 'axis', 'Axis')"
assert old2 in t, 'MISS 14914'
t = t.replace(old2, new2, 1)

io.open(p, 'w', encoding='utf-8').write(t)
print('ok')
