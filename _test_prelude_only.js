/* 前奏测试模式：preludeOnly / preludeHand / preludeDeckTop */
const rules = require('./rules.js')
const I = rules._internal

let pass = 0, fail = 0
function ok(c, name) { c ? (pass++, console.log('   PASS  ' + name)) : (fail++, console.log('   FAIL  ' + name)) }
function ln(s) { console.log(s) }

function skip3(g) {
	for (let k = 0; k < 6; k++) {
		const n = g.current_nation
		const h = (g.hands[n] || []).slice(0, 3)
		g = rules.action(g, g.active, 'opening_discard', { cards: h })
	}
	return g
}

ln('=== 1) preludeOnly: 只给德国发前奏牌 ===')
let g = rules.setup(20261127, 'Episode 2', { preludeOnly: '德国' })
const dk = g.prelude.decks
const stat = Object.keys(dk).map(n => n + ':' + (dk[n] || []).length).join('  ')
ln('   各国前奏牌堆: ' + stat)
/* init 阶段还没发牌：25 张全在牌堆；start 后才摸 2 张 */
ok((dk['德国'] || []).length === 25, '德国 25 张全在牌堆（尚未发牌）')
ok((dk['英国'] || []).length === 0, '英国 0 张')
ok((dk['日本'] || []).length === 0, '日本 0 张')
ok((dk['苏联'] || []).length === 0, '苏联 0 张')

ln('')
ln('=== 2) 弃 3 完成后：前奏只由德国行动 ===')
g = skip3(g)
ln('   current_nation=' + g.prelude.current_nation + '  active=' + g.active)
ok(g.prelude.current_nation === '德国', '当前行动国 = 德国')
ok(g.prelude.active === true, '前奏已开始')
ln('   德国手牌 ' + (g.prelude.hands['德国'] || []).length + ' 张，牌堆 ' +
	(g.prelude.decks['德国'] || []).length + ' 张')
ln('   英国手牌 ' + (g.prelude.hands['英国'] || []).length + ' 张，牌堆 ' +
	(g.prelude.decks['英国'] || []).length + ' 张')
ok((g.prelude.hands['英国'] || []).length === 0, '英国无前奏手牌')

ln('')
ln('=== 3) 打完一张后仍停在德国（其他国被跳过）===')
const h0 = (g.prelude.hands['德国'] || []).slice()
g = rules.action(g, 'Axis', 'prelude_play_hand', { card: h0[0] })
/* 走完结算 */
let guard = 0
while (guard++ < 20 && g.prelude.active && !g.prelude.ended) {
	const P = g.prelude
	if (P.resolving && P.resolving.stage === 'seg1_done') { g = rules.action(g, g.active, 'prelude_end_seg1', {}); continue }
	if (P.resolving && P.resolving.stage === 'settled') { g = rules.action(g, g.active, 'prelude_advance_phase', {}); continue }
	if (P.pending) {
		if (P.pending.kind === 'choice') {
			const o = (P.pending.options || []).filter(x => x.enabled)[0]
			if (!o) break
			g = rules.action(g, g.active, 'prelude_choose_option', { key: o.key })
		} else if (P.pending.kind === 'nested_play') {
			const c = (P.pending.candidates || [])[0]
			if (c == null) break
			g = rules.action(g, g.active, 'prelude_nested_play', { card: String(c) })
		} else if (P.pending.kind === 'pick_space') {
			const sp = (P.pending.spaces || [])[0]
			if (sp == null) break
			g = rules.action(g, g.active, 'prelude_pick_space', { space: Number(sp) })
		} else {
			const ids = (P.pending.candidates || []).slice(0, P.pending.n)
			if (!ids.length) break
			g = rules.action(g, g.active, 'prelude_pay_cards', { cards: ids })
		}
		continue
	}
	break
}
ln('   打完一张后 current_nation=' + g.prelude.current_nation)
ok(g.prelude.current_nation === '德国', '仍轮到德国（其他国被跳过）')

ln('')
ln('=== 4) preludeHand / preludeDeckTop 指定 ===')
let g2 = rules.setup(20261127, 'Episode 2', {
	preludeOnly: '德国',
	preludeHand: ['14903', '14915'],
	preludeDeckTop: '14917',
	preludeTension: 3,
})
g2 = skip3(g2)
ln('   德国手牌: ' + JSON.stringify(g2.prelude.hands['德国']))
ln('   德国牌堆顶: ' + (g2.prelude.decks['德国'] || [])[0])
ln('   紧张度: ' + g2.prelude.tension)
ok((g2.prelude.hands['德国'] || []).length === 2, '手牌被设为 2 张')
ok((g2.prelude.hands['德国'] || [])[0] === '14903', '第一张是 14903')
ok((g2.prelude.decks['德国'] || [])[0] === '14917', '牌堆顶是 14917')
ok(g2.prelude.tension === 3, '紧张度初始为 3')

ln('')
ln('=== 5) 正常对局（不传 preludeOnly）零影响 ===')
let g3 = rules.setup(20261127, 'Episode 2', {})
const cnt = Object.keys(g3.prelude.decks).map(n => g3.prelude.decks[n].length)
ln('   各国牌堆张数: ' + cnt.join(', '))
ok(cnt.every(x => x > 0), '各国都有前奏牌（正常分配）')
ok(g3.prelude.tension === 0, '紧张度仍从 0 开始')

console.log('')
console.log('结果：' + pass + ' PASS / ' + fail + ' FAIL')
