/* 18411 血盟团事件
 * 选择并弃置至多3张手牌，摸等量牌。[失去2分] 改为洗入牌堆。
 *
 * 复用参考（每次复用都给出对象）：
 *   弃至多3张   <- discard_hand atMost（先验 _test_else_atmost）
 *   洗回正式牌堆 <- 17812 亚洲人力储备 step='deck'
 *   摸等量牌     <- draw nFrom:'discarded'
 *   失去2分      <- 18412 近卫文麿 seg2
 *   跳过仍抽牌   <- seg2.elseEffect（先验）
 */
const rules = require('./rules.js')

let pass = 0, fail = 0
function ok(x, name) { x ? (pass++, console.log('   PASS  ' + name)) : (fail++, console.log('   FAIL  ' + name)) }
function ln(s) { console.log(s) }

function fresh(hand) {
	let g = rules.setup(20261127, 'Episode 2', {})
	for (let k = 0; k < 6; k++) {
		const n = g.current_nation
		const h = (g.hands[n] || []).slice(0, 3)
		g = rules.action(g, g.active, 'opening_discard', { cards: h })
	}
	g.prelude.current_nation = '日本'
	g.prelude.turn_phase = 'action'
	g.current_nation = '日本'
	g.active = 'Axis'
	g.prelude.hands['日本'] = ['18411']
	g.hands['日本'] = hand || ['15200#901','15201#902','15202#903','15203#904']
	return g
}
function fDeck(g) { return (g.decks['日本'] || []).length }
function fDisc(g) { return (g.discard['日本'] || []).length }
function toChoice(g, count) {
	g = rules.action(g, 'Axis', 'prelude_play_hand', { card: '18411' })
	const pd = g.prelude.pending
	if (pd && pd.kind === 'discard_hand') {
		g = rules.action(g, 'Axis', 'prelude_pay_cards', { cards: pd.candidates.slice(0, count) })
	}
	g = rules.action(g, 'Axis', 'prelude_end_seg1', {})
	return g
}

ln('=== 0) 定义与参考对象 ===')
const def = require('./prelude/cards.js').EFFECTS['18411']
ln('   ' + JSON.stringify(def))
ok(def.seg1.cost[0].atMost === true, 'seg1: discard_hand atMost（至多3张）')
ok(def.seg2.cost[0].n === -2, 'seg2: 失去2分')
ok(def.seg2.effect[0].op === 'discarded_to_deck', '付了: 洗回牌堆（17812 口径）')
ok(def.seg2.effect[1].nFrom === 'discarded', '付了: 抽 discarded 张新牌')
ok(def.seg2.elseEffect[0].nFrom === 'discarded', '不付: 也抽 discarded 张新牌')

ln('')
ln('=== 1) 至多3张：弃 2 张即可提交（0/1/2/3 都行）===')
let g1 = fresh()
g1 = rules.action(g1, 'Axis', 'prelude_play_hand', { card: '18411' })
const pd1 = g1.prelude.pending
ok(pd1.atMost === true, 'pending.atMost=true（view 也会下发）')
const viewPd = rules.view(g1, 'Axis').prelude.pending
ok(viewPd.atMost === true, 'view.pending.atMost=true（客户端据此放宽按钮）')
const h0 = g1.hands['日本'].length
g1 = rules.action(g1, 'Axis', 'prelude_pay_cards', { cards: pd1.candidates.slice(0, 2) })
ln('   正式手牌 ' + h0 + '->' + g1.hands['日本'].length +
	'   discarded=' + JSON.stringify(g1.prelude.resolving.discarded))
ok(g1.hands['日本'].length === h0 - 2, '弃 2 张成功（不是必须 3 张）')
ok(g1.prelude.resolving.discarded.length === 2, '记录 discarded 2 个 id')

ln('')
ln('=== 2) 付2分：弃牌洗回正式牌堆 + 抽等量新牌 ===')
let g2 = fresh()
const deck0 = fDeck(g2), disc0 = fDisc(g2), hand0 = g2.hands['日本'].length
const sc0 = g2.score.axis || 0
g2 = toChoice(g2, 3)                       /* 弃 3 张 */
g2 = rules.action(g2, 'Axis', 'prelude_choose_option', { key: 'yes' })
ln('   分 ' + sc0 + '->' + (g2.score.axis||0) +
	'  正式牌堆 ' + deck0 + '->' + fDeck(g2) +
	'  弃牌堆 ' + disc0 + '->' + fDisc(g2) +
	'  手牌 ' + hand0 + '->' + g2.hands['日本'].length)
ok((g2.score.axis||0) === sc0 - 2, '【核心】失去 2 分')
/*
 * 牌堆变化 = -3（抽新牌） +3（洗回弃牌）= 0
 * 弃牌堆变化 = +3（弃牌） -3（洗回）= 0
 * 手牌变化 = -3（弃牌） +3（抽新牌）= 0
 */
ok(fDeck(g2) === deck0, '【核心】牌堆净变化 0（-3抽 +3洗回）')
ok(fDisc(g2) === disc0, '【核心】弃牌堆净变化 0（+3弃 -3洗回）')
ok(g2.hands['日本'].length === hand0, '手牌净变化 0（-3弃 +3抽）')

ln('')
ln('=== 3) 不付：只抽等量新牌，弃牌留在弃牌堆 ===')
let g3 = fresh()
const deck3 = fDeck(g3), disc3 = fDisc(g3), hand3 = g3.hands['日本'].length
const sc3 = g3.score.axis || 0
g3 = toChoice(g3, 2)                       /* 弃 2 张 */
g3 = rules.action(g3, 'Axis', 'prelude_choose_option', { key: 'no' })
ln('   分 ' + sc3 + '->' + (g3.score.axis||0) +
	'  正式牌堆 ' + deck3 + '->' + fDeck(g3) +
	'  弃牌堆 ' + disc3 + '->' + fDisc(g3) +
	'  手牌 ' + hand3 + '->' + g3.hands['日本'].length)
ok((g3.score.axis||0) === sc3, '不扣分')
ok(fDeck(g3) === deck3 - 2, '【核心】牌堆 -2（抽 2 张新牌）')
ok(fDisc(g3) === disc3 + 2, '【核心】弃牌堆 +2（洗回没发生）')
ok(g3.hands['日本'].length === hand3, '手牌净变化 0（-2弃 +2抽）')

ln('')
ln('=== 4) 弃 0 张：两分支都不抽 ===')
let g4 = fresh([])
g4.hands['日本'] = ['15200#905']
const deck4 = fDeck(g4)
g4 = toChoice(g4, 0)                       /* 弃 0 张 */
g4 = rules.action(g4, 'Axis', 'prelude_choose_option', { key: 'no' })
ln('   正式牌堆 ' + deck4 + '->' + fDeck(g4))
ok(fDeck(g4) === deck4, '弃 0 张不抽牌')

ln('')
ln('=== 5) 参考对象 17812 仍在 ===')
const c17812 = require('./rules.js')._internal.ECHO_EFFECTS['17812']
ok(!!c17812, '17812 亚洲人力储备存在（洗回口径来源）')

console.log('')
console.log('结果：' + pass + ' PASS / ' + fail + ' FAIL')
