/* 14906 秃鹰军团：所有敌国损耗 1 张前奏牌 + 打出手中和牌堆顶的军备卡 */
const rules = require('./rules.js')

let pass = 0, fail = 0
function ok(c, name) { c ? (pass++, console.log('   PASS  ' + name)) : (fail++, console.log('   FAIL  ' + name)) }
function ln(s) { console.log(s) }

function fresh(hand, topCard) {
	let g = rules.setup(20261127, 'Episode 2', {})
	for (let k = 0; k < 6; k++) {
		const n = g.current_nation
		const h = (g.hands[n] || []).slice(0, 3)
		g = rules.action(g, g.active, 'opening_discard', { cards: h })
	}
	g.prelude.current_nation = '德国'
	g.prelude.turn_phase = 'action'
	g.prelude.hands['德国'] = hand || ['14906']
	g.current_nation = '德国'
	g.active = 'Axis'
	if (topCard) g.prelude.decks['德国'][0] = topCard
	return g
}

ln('=== 1) 所有敌国各损耗 1 张前奏牌 ===')
/* 手牌 2 张军备卡 + 牌堆顶 1 张军备卡 */
let g = fresh(['14906', '14911', '14917'], '14922')
const enemies = ['英国', '苏联', '美国']
const deckBefore = {}
const discBefore = {}
for (const e of enemies) {
	deckBefore[e] = (g.prelude.decks[e] || []).length
	discBefore[e] = (g.prelude.discard[e] || []).length
}
const t0 = g.prelude.tension
g = rules.action(g, 'Axis', 'prelude_play_hand', { card: '14906' })
ln('   tension ' + t0 + ' -> ' + g.prelude.tension)
ok(g.prelude.tension === t0 + 1, '紧张度 +1')

for (const e of enemies) {
	const d1 = (g.prelude.decks[e] || []).length
	const c1 = (g.prelude.discard[e] || []).length
	ln('   ' + e + ': 前奏牌堆 ' + deckBefore[e] + ' -> ' + d1 +
		'  弃牌堆 ' + discBefore[e] + ' -> ' + c1)
	ok(d1 === deckBefore[e] - 1, e + ' 前奏牌堆 -1')
	ok(c1 === discBefore[e] + 1, e + ' 前奏弃牌堆 +1')
}

ln('')
ln('=== 2) 手中的 2 张军备卡都打出 ===')
const resp = g.table_responses || []
ln('   响应区 ' + resp.length + ' 条：' + resp.map(r => r.card_id).join(', '))
ok(resp.length >= 2, '至少 2 张进了响应区')
const ids = resp.map(r => String(r.card_id))
ok(ids.indexOf('14911') >= 0, '14911 合成橡胶已暗置')
ok(ids.indexOf('14917') >= 0, '14917 斯洛伐克军事化已暗置')

ln('')
ln('=== 3) 牌堆顶的军备卡打出 1 次 ===')
ok(ids.indexOf('14922') >= 0, '14922 古德里安（牌堆顶）已暗置')
const deckGer = g.prelude.decks['德国'] || []
ln('   德国前奏牌堆顶现在是: ' + (deckGer[0] || '(空)'))
const topFace = deckGer[0] ? String(deckGer[0]).split('#')[0] : null
/* 原顶被弹出后，新的顶不应再被当作军备卡打出 */
ok(ids.filter(x => x === '14922').length === 1, '牌堆顶只打出 1 次，不接续')

ln('')
ln('=== 4) 手牌清空（2 张军备卡已移出）===')
ln('   前奏手牌: ' + JSON.stringify(g.prelude.hands['德国']))
ok((g.prelude.hands['德国'] || []).length === 0, '手牌里的军备卡已全部移出')

ln('')
ln('=== 5) 牌堆顶不是军备卡 -> 跳过 ===')
let g2 = fresh(['14906'], null)
/* 找一个非军备卡放到顶 */
const c = require('./cards.js')
let notArm = null
for (const id of (g2.prelude.decks['德国'] || [])) {
	const cd = c.CARD_BY_ID[String(id).split('#')[0]]
	if (cd && cd.type !== 'ARMAMENT') { notArm = id; break }
}
g2.prelude.decks['德国'][0] = notArm
const respBefore = (g2.table_responses || []).length
g2 = rules.action(g2, 'Axis', 'prelude_play_hand', { card: '14906' })
ln('   顶是《' + (c.CARD_BY_ID[String(notArm).split('#')[0]] || {}).name + '》(非军备)')
ok((g2.table_responses || []).length === respBefore, '没有放进响应区')
ok(g2.log.some(x => String(x).indexOf('不是军备卡，跳过') >= 0), '日志写明跳过')

ln('')
ln('=== 6) 手牌有牌但没有军备卡 ===')
/* 手牌留一张普通前奏牌，打出 14906 后手牌非空但无军备卡 */
let g3 = fresh(['14906', '14901'], null)
g3.prelude.decks['德国'][0] = notArm
g3 = rules.action(g3, 'Axis', 'prelude_play_hand', { card: '14906' })
ok(g3.log.some(x => String(x).indexOf('前奏手牌里没有军备卡') >= 0), '给出「没有军备卡」提示（而非「手牌为空」）')
ok((g3.prelude.hands['德国'] || []).length === 1, '普通前奏牌仍在手牌里')

ln('')
ln('=== 日志（场景 1）===')
g.log.filter(x => String(x).indexOf('【前奏】') === 0).slice(0, 12).forEach(x => ln('  ' + x))

console.log('')
console.log('结果：' + pass + ' PASS / ' + fail + ' FAIL')
