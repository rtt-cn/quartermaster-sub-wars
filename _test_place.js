/*
 * 放置机制：place_status_from_hand / place_response_from_hand
 *
 * 【2026-11-28】14907 改成「检视牌堆 + to:'auto'」后不再经过这两个 op，
 * 所以这里改用临时测试牌直接驱动，保证机制本身仍被覆盖
 * （黑龙会、一国建成社会主义等仍走这条路）。
 */
const rules = require('./rules.js')
const prelude = require('./prelude/index.js')
const c = require('./cards.js')

let pass = 0, fail = 0
function ok(x, name) { x ? (pass++, console.log('   PASS  ' + name)) : (fail++, console.log('   FAIL  ' + name)) }
function ln(s) { console.log(s) }

/* 临时测试牌：一张放状态卡、一张放响应卡 */
prelude.EFFECTS['TPLACE_ST'] = { name: '测试·明置状态卡', seg1: { effect: [{ op: 'place_status_from_hand', n: 1 }] } }
prelude.EFFECTS['TPLACE_RS'] = { name: '测试·暗置响应卡', seg1: { effect: [{ op: 'place_response_from_hand', n: 1 }] } }

function findHandCard(nation, type) {
	for (const id of (g.hands[nation] || [])) {
		const card = c.CARD_BY_ID[String(id).split('#')[0]]
		if (card && card.type === type) return id
	}
	return null
}

let g
function fresh() {
	g = rules.setup(20261127, 'Episode 2', {})
	for (let k = 0; k < 6; k++) {
		const n = g.current_nation
		const h = (g.hands[n] || []).slice(0, 3)
		g = rules.action(g, g.active, 'opening_discard', { cards: h })
	}
	g.prelude.current_nation = '德国'
	g.prelude.turn_phase = 'action'
	g.current_nation = '德国'
	g.active = 'Axis'
	return g
}

ln('=== 1) 明置状态卡 ===')
let gg = fresh()
/* 德国开局手牌是随机的，直接塞一张确定的状态卡（6601 大德意志帝国） */
const stId = '6601#901'
gg.hands['德国'] = (gg.hands['德国'] || []).concat([stId])
ln('   手牌里的状态卡: ' + stId + '（' + c.CARD_BY_ID['6601'].name + '）')
if (!stId) {
	ln('   跳过')
} else {
	gg.prelude.hands['德国'] = ['TPLACE_ST']
	gg = rules.action(gg, 'Axis', 'prelude_play_hand', { card: 'TPLACE_ST' })
	let v = rules.view(gg, 'Axis').prelude
	ln('   pending=' + (v.pending && v.pending.kind) + '  placeKind=' + (v.pending && v.pending.placeKind) +
		'  候选=' + (v.pending && (v.pending.candidates || []).length))
	ok(v.pending && v.pending.kind === 'place_card', '挂起「放置到桌面」')
	ok(v.pending.placeKind === 'status', 'placeKind = status')
	ok((v.pending.candidates || []).length === 1, '候选就是那张状态卡')

	const tableBefore = (gg.table['德国'] || []).length
	const handBefore = (gg.hands['德国'] || []).length
	gg = rules.action(gg, 'Axis', 'prelude_place_card', { card: stId })
	ln('   桌面状态卡 ' + tableBefore + ' -> ' + (gg.table['德国'] || []).length +
		'  手牌 ' + handBefore + ' -> ' + (gg.hands['德国'] || []).length)
	ok((gg.table['德国'] || []).length === tableBefore + 1, '进了 game.table（明置）')
	ok((gg.hands['德国'] || []).length === handBefore - 1, '手牌移除')
	ok((gg.prelude.placed || []).some(x => x.card_id === stId), '记入 P.placed')
}

ln('')
ln('=== 2) 暗置响应卡 ===')
let g2 = fresh()
const rsId = findHandCard('德国', 'RESPONSE')
ln('   手牌里的响应卡: ' + (rsId || '(没有)'))
if (!rsId) {
	ln('   跳过（德国开局手牌无响应卡）')
} else {
	g2.prelude.hands['德国'] = ['TPLACE_RS']
	g2 = rules.action(g2, 'Axis', 'prelude_play_hand', { card: 'TPLACE_RS' })
	let v = rules.view(g2, 'Axis').prelude
	ln('   pending=' + (v.pending && v.pending.kind) + '  placeKind=' + (v.pending && v.pending.placeKind))
	ok(v.pending && v.pending.placeKind === 'response', 'placeKind = response')

	const respBefore = (g2.table_responses || []).length
	g2 = rules.action(g2, 'Axis', 'prelude_place_card', { card: rsId })
	ln('   响应区 ' + respBefore + ' -> ' + (g2.table_responses || []).length)
	ok((g2.table_responses || []).length === respBefore + 1, '进了 table_responses（暗置）')
	const rec = (g2.table_responses || [])[respBefore]
	ok(rec && String(rec.card_id) === String(rsId), '记录的就是那张卡')
	ok(rec.owner_side === 'axis', '带 owner_side')
	ok(rec.nation === '德国', '带 nation')
}

ln('')
ln('=== 3) 手牌里没有该类型 -> 不挂起 ===')
let g3 = fresh()
g3.hands['德国'] = []
g3.prelude.hands['德国'] = ['TPLACE_ST']
g3 = rules.action(g3, 'Axis', 'prelude_play_hand', { card: 'TPLACE_ST' })
ln('   pending=' + (g3.prelude.pending && g3.prelude.pending.kind))
ok(!g3.prelude.pending, '没有候选时不挂起（直接跳过）')
ok(g3.log.some(x => String(x).indexOf('状态卡') >= 0), '日志给出提示')

console.log('')
console.log('结果：' + pass + ' PASS / ' + fail + ' FAIL')
