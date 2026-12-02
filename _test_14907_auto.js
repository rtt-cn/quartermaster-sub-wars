/* 14907 威廉皇帝学会：看顶 10 张，状态卡明置 / 其余入手 */
const rules = require('./rules.js')
const c = require('./cards.js')

let pass = 0, fail = 0
function ok(x, name) { x ? (pass++, console.log('   PASS  ' + name)) : (fail++, console.log('   FAIL  ' + name)) }
function ln(s) { console.log(s) }

function typeOf(id) {
	const card = c.CARD_BY_ID[String(id).split('#')[0]]
	return card ? card.type : null
}
function nameOf(id) {
	const card = c.CARD_BY_ID[String(id).split('#')[0]]
	return card ? card.name : String(id)
}

function fresh() {
	let g = rules.setup(20261127, 'Episode 2', {})
	for (let k = 0; k < 6; k++) {
		const n = g.current_nation
		const h = (g.hands[n] || []).slice(0, 3)
		g = rules.action(g, g.active, 'opening_discard', { cards: h })
	}
	g.prelude.current_nation = '德国'
	g.prelude.turn_phase = 'action'
	g.prelude.hands['德国'] = ['14907']
	g.current_nation = '德国'
	g.active = 'Axis'
	return g
}

ln('=== 1) 打出后直接挂起 search_deck（不再二选一）===')
let g = fresh()
g = rules.action(g, 'Axis', 'prelude_play_hand', { card: '14907' })
const pd = g.prelude.pending
ln('   pending=' + (pd && pd.kind) + '  to=' + (pd && pd.to) + '  候选=' + (pd && (pd.candidates || []).length))
ok(pd && pd.kind === 'search_deck', '挂起 search_deck')
ok(pd.to === 'auto', 'to = auto（按牌型分派）')
ok((pd.candidates || []).length === 10, '候选正好 10 张（顶 10 张）')

ln('')
ln('   候选明细：')
for (const x of (pd.candidates || [])) {
	ln('     [' + typeOf(x) + '] ' + nameOf(x))
}

ln('')
ln('=== 2) 选状态卡 -> 明置到桌面 ===')
const st = (pd.candidates || []).filter(x => typeOf(x) === 'STATUS')
if (!st.length) {
	ln('   （顶 10 张里没有状态卡，跳过此段）')
} else {
	const pick = st[0]
	const tableBefore = (g.table['德国'] || []).length
	g = rules.action(g, 'Axis', 'prelude_search_pick', { card: String(pick) })
	const tableAfter = (g.table['德国'] || []).length
	ln('   选了《' + nameOf(pick) + '》（状态卡）')
	ln('   桌面状态卡 ' + tableBefore + ' -> ' + tableAfter)
	ok(tableAfter === tableBefore + 1, '明置到桌面')
	ok((g.hands['德国'] || []).indexOf(pick) < 0, '没有进手牌')
	ok(g.log.some(x => String(x).indexOf('状态卡 -> 明置到桌面') >= 0), '日志写明分派')
}

ln('')
ln('=== 3) 选普通牌 -> 置入手牌 ===')
let g2 = fresh()
g2 = rules.action(g2, 'Axis', 'prelude_play_hand', { card: '14907' })
const pd2 = g2.prelude.pending
const normal = (pd2.candidates || []).filter(x => typeOf(x) !== 'STATUS')[0]
if (!normal) {
	ln('   （顶 10 张全是状态卡，跳过此段）')
} else {
	const handBefore = (g2.hands['德国'] || []).length
	const tableBefore = (g2.table['德国'] || []).length
	g2 = rules.action(g2, 'Axis', 'prelude_search_pick', { card: String(normal) })
	ln('   选了《' + nameOf(normal) + '》（' + typeOf(normal) + '）')
	ln('   手牌 ' + handBefore + ' -> ' + (g2.hands['德国'] || []).length +
		'  桌面 ' + tableBefore + ' -> ' + (g2.table['德国'] || []).length)
	ok((g2.hands['德国'] || []).indexOf(normal) >= 0, '进了手牌')
	ok((g2.table['德国'] || []).length === tableBefore, '桌面未变')
	ok(g2.log.some(x => String(x).indexOf('普通牌 -> 置入手牌') >= 0), '日志写明分派')
}

ln('')
ln('=== 4) 洗完混后继续结算 ===')
ln('   resolving=' + JSON.stringify(g2.prelude.resolving && g2.prelude.resolving.stage) +
	'  pending=' + (g2.prelude.pending && g2.prelude.pending.kind))
ok(!g2.prelude.pending, 'pending 已清')
ok(g2.log.some(x => String(x).indexOf('洗混') >= 0), '牌堆已洗混')

console.log('')
console.log('结果：' + pass + ' PASS / ' + fail + ' FAIL')
