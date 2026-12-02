/* 18401 非暴力不合作运动
 * 英国损耗3张前奏牌。[除非英国弃置1张手牌] 英国损耗2张前奏牌。
 *
 * 复用参考：
 *   blocker              —— 14903 进军莱茵兰（targets/cost/label）
 *   attrition_prelude 带 targets —— 18305 意大利煤炭禁运 seg2
 */
const rules = require('./rules.js')
const I = rules._internal
const U = require('./_test_util.js')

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
	g.prelude.hands['日本'] = hand || ['18401']
	return g
}
function ukDeck(g) { return (g.prelude.decks['英国'] || []).length }

/*
 * 到 blocker 的完整路径（参考 _test_ask_enemy.js 的 toBlocker）：
 * 打牌 -> end_seg1 -> choice(yes) -> ask_enemy
 */
function toBlocker(g) {
	g = rules.action(g, 'Axis', 'prelude_end_seg1', {})
	if (g.prelude.pending && g.prelude.pending.kind === 'choice') {
		g = rules.action(g, 'Axis', 'prelude_choose_option', { key: 'yes' })
	}
	return g
}

ln('=== 0) 自动进前奏牌堆 ===')
{
	const g0 = fresh()
	const jp = (g0.prelude.decks['日本'] || []).concat(g0.prelude.hands['日本'] || [])
	ok(jp.indexOf('18401') >= 0, '18401 已在日本前奏牌堆')
}

ln('')
ln('=== 1) 定义与参考对象一致 ===')
const def = require('./prelude/cards.js').EFFECTS['18401']
ln('   ' + JSON.stringify(def))
ok(def.seg1.effect[0].op === 'attrition_prelude' && def.seg1.effect[0].n === 3,
	'seg1：无条件损耗 3')
ok(def.seg1.effect[0].targets.indexOf('英国') >= 0, 'seg1 目标是英国')
ok(def.seg2.blocker && def.seg2.blocker.cost.op === 'discard_hand' &&
	def.seg2.blocker.cost.n === 1, 'seg2.blocker = 弃 1 张手牌（14903 同款结构）')
ok(def.seg2.effect[0].op === 'attrition_prelude' && def.seg2.effect[0].n === 2,
	'seg2：不付则再损耗 2')

ln('')
ln('=== 2) seg1 无条件损耗 3 ===')
let g1 = fresh(['18401'])
const d0 = ukDeck(g1)
g1 = rules.action(g1, 'Axis', 'prelude_play_hand', { card: '18401' })
const d1 = ukDeck(g1)
ln('   英国前奏牌堆 ' + d0 + ' -> ' + d1)
ok(d1 === d0 - 3, '第一段损耗 3')
ok(g1.prelude.resolving && g1.prelude.resolving.stage === 'seg1_done', '进入第二段询问')

ln('')
ln('=== 3) 第二段挂起 ask_enemy，英国可回答 ===')
g1 = toBlocker(g1)
const v1 = rules.view(g1, 'Allies').prelude
ln('   pending=' + (v1.pending && v1.pending.kind) +
	' answerer=' + (v1.pending && v1.pending.answerer) +
	'  n=' + (v1.pending && v1.pending.n))
ok(v1.pending && v1.pending.kind === 'ask_enemy', '挂起 ask_enemy')
ok(v1.pending.answerer === '英国', '回答方是英国')
ok(v1.pending.n === 1, '需弃 1 张手牌')
const actsUK = Object.keys(rules.view(g1, 'Allies').actions || {})
ok(actsUK.indexOf('prelude_enemy_answer') >= 0, '英国拿到 prelude_enemy_answer')

ln('')
ln('=== 4) 英国弃 1 张手牌 -> 阻止第二段，只损耗 3 ===')
/* 给英国正式手牌一张 */
if (!(g1.hands['英国'] || []).length) g1.hands['英国'] = ['15200#901']
const dBeforePay = ukDeck(g1)
const handBefore = g1.hands['英国'].length
const drop = g1.hands['英国'][0]
g1 = rules.action(g1, 'Allies', 'prelude_enemy_answer', { drop: [drop] })
ln('   英国正式手牌 ' + handBefore + ' -> ' + g1.hands['英国'].length)
ln('   英国前奏牌堆 ' + dBeforePay + ' -> ' + ukDeck(g1))
ok(g1.hands['英国'].length === handBefore - 1, '英国确实弃了 1 张正式手牌')
ok(ukDeck(g1) === dBeforePay, '【核心】付了 -> 第二段不损耗，只损 3')

ln('')
ln('=== 5) 英国不弃 -> 第二段生效，再损耗 2（共 5）===')
let g2 = fresh(['18401'])
const d0b = ukDeck(g2)
g2 = rules.action(g2, 'Axis', 'prelude_play_hand', { card: '18401' })
/* 确保英国无正式手牌付不起 -> askBlocker 不问，直接结算第二段 */
g2.hands['英国'] = []
g2 = toBlocker(g2)
const v2 = rules.view(g2, 'Allies').prelude
ln('   pending=' + (v2.pending && v2.pending.kind))
g2 = U.settle(g2, 'Axis') // 把剩余 seg2 走完
const d2b = ukDeck(g2)
ln('   英国前奏牌堆 ' + d0b + ' -> ' + d2b)
ok(d2b === d0b - 5, '【核心】不付 -> 3 + 2 = 5')

ln('')
ln('=== 6) 对照：pass 也等价于不付 ===')
let g3 = fresh(['18401'])
const d0c = ukDeck(g3)
g3 = rules.action(g3, 'Axis', 'prelude_play_hand', { card: '18401' })
if (!(g3.hands['英国'] || []).length) g3.hands['英国'] = ['15200#902']
g3 = toBlocker(g3)
ok(g3.prelude.pending && g3.prelude.pending.kind === 'ask_enemy', '第6段也到了 ask_enemy')
g3 = rules.action(g3, 'Allies', 'prelude_enemy_answer', { pass: true })
const d3c = ukDeck(g3)
ln('   英国前奏牌堆 ' + d0c + ' -> ' + d3c)
ok(d3c === d0c - 5, 'pass -> 第二段生效，共损耗 5')

console.log('')
console.log('结果：' + pass + ' PASS / ' + fail + ' FAIL')
