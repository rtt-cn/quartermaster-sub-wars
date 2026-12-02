/* 18408 天津事变
 * [紧张度+1] 美国损耗3张前奏牌。
 * [紧张度-1][失去2分] 日本损耗1张前奏牌。
 *
 * 复用参考（每次复用都给出对象）：
 *   attrition_prelude targets <- 18305 意大利煤炭禁运 / 18401 非暴力不合作
 *   tension ±1 代价           <- 18401 / 18406
 *   score -2 代价             <- 18412 近卫文麿 seg2
 *   同段多代价                <- 18405 卢沟桥事变 seg2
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
	g.prelude.hands['日本'] = hand || ['18408']
	return g
}
function deck(g, nat) { return (g.prelude.decks[nat] || []).length }

ln('=== 0) 自动进牌堆 + 定义 ===')
{
	const g0 = fresh()
	const jp = (g0.prelude.decks['日本'] || []).concat(g0.prelude.hands['日本'] || [])
	ok(jp.indexOf('18408') >= 0, '18408 已在日本前奏牌堆')
}
const def = require('./prelude/cards.js').EFFECTS['18408']
ln('   ' + JSON.stringify(def))
ok(def.seg1.cost[0].delta === 1 && def.seg1.effect[0].n === 3 &&
	def.seg1.effect[0].targets[0] === '美国', 'seg1：紧张+1 + 美国损耗3')
ok(def.seg2.cost.length === 2 && def.seg2.cost[0].delta === -1 &&
	def.seg2.cost[1].n === -2, 'seg2：两个代价 tension-1 + score-2')
ok(def.seg2.effect[0].n === 1 && def.seg2.effect[0].targets[0] === '日本',
	'seg2：日本自损1张前奏牌')

ln('')
ln('=== 1) seg1 强制执行：美国 -3，紧张度 +1 ===')
let g1 = fresh(['18408'])
const us0 = deck(g1, '美国'), jp0 = deck(g1, '日本')
const t0 = g1.prelude.tension
g1 = rules.action(g1, 'Axis', 'prelude_play_hand', { card: '18408' })
ln('   美国 ' + us0 + ' -> ' + deck(g1, '美国') + '  日本 ' + jp0 + ' -> ' + deck(g1, '日本'))
ln('   紧张度 ' + t0 + ' -> ' + g1.prelude.tension)
ok(deck(g1, '美国') === us0 - 3, '【core】美国损耗 3 张')
ok(deck(g1, '日本') === jp0, 'seg1 不动日本牌堆')
ok(g1.prelude.tension === t0 + 1, '紧张度 +1')
ok(g1.prelude.resolving && g1.prelude.resolving.stage === 'seg1_done', '进入第二段询问')

ln('')
ln('=== 2) seg2 不执行（no）：不扣紧张、不失分、日本不损耗 ===')
let g2 = fresh(['18408'])
const us2 = deck(g2, '美国'), jp2 = deck(g2, '日本')
const sc2 = (g2.score.axis || 0), t2 = g2.prelude.tension
g2 = rules.action(g2, 'Axis', 'prelude_play_hand', { card: '18408' })
g2 = rules.action(g2, 'Axis', 'prelude_end_seg1', {})
const ch2 = rules.view(g2, 'Axis').prelude.pending
ln('   choice=' + (ch2 && ch2.kind) +
	' options=' + JSON.stringify((ch2&&ch2.options||[]).map(o=>o.key+(o.enabled?'+':'-'))))
ok(ch2 && ch2.kind === 'choice', 'seg2 弹 choice')
g2 = rules.action(g2, 'Axis', 'prelude_choose_option', { key: 'no' })
ln('   日本 ' + jp2 + ' -> ' + deck(g2, '日本') +
	'  分 ' + sc2 + ' -> ' + (g2.score.axis||0) + '  紧张 ' + t2 + ' -> ' + g2.prelude.tension)
ok(deck(g2, '日本') === jp2, 'no -> 日本不损耗')
ok((g2.score.axis||0) === sc2, 'no -> 不失分')
ok(g2.prelude.tension === t2 + 1, 'no -> 紧张度只 +1（seg1 的，seg2 的 -1 没发生）')

ln('')
ln('=== 3) seg2 执行（yes）：日本自损1张 + 紧张-1 + 失2分 ===')
let g3 = fresh(['18408'])
const us3 = deck(g3, '美国'), jp3 = deck(g3, '日本')
const sc3 = (g3.score.axis || 0), t3 = g3.prelude.tension
g3.prelude.tension = 3   /* 设高才能看出 -1 */
const tHigh = g3.prelude.tension
g3 = rules.action(g3, 'Axis', 'prelude_play_hand', { card: '18408' })
const tAfterSeg1 = g3.prelude.tension
g3 = rules.action(g3, 'Axis', 'prelude_end_seg1', {})
g3 = rules.action(g3, 'Axis', 'prelude_choose_option', { key: 'yes' })
ln('   紧张 ' + tHigh + ' -(seg1)1-> ' + tAfterSeg1 + ' -(seg2)1-> ' + g3.prelude.tension)
ln('   日本 ' + jp3 + ' -> ' + deck(g3, '日本') +
	'  分 ' + sc3 + ' -> ' + (g3.score.axis||0))
ok(g3.prelude.tension === tAfterSeg1 - 1, '【core】紧张度再 -1')
ok((g3.score.axis||0) === sc3 - 2, '【core】失去 2 分')
ok(deck(g3, '日本') === jp3 - 1, '【core】日本自损 1 张前奏牌')
ok(deck(g3, '美国') === us3 - 3, '美国只在 seg1 损耗 3（seg2 不影响）')

ln('')
ln('=== 4) 自损进弃牌堆，不进手牌 ===')
const jpDiscard = (g3.prelude.discard['日本'] || []).length
const jpHand = (g3.prelude.hands['日本'] || []).length
ln('   日本弃牌堆=' + jpDiscard + '  手牌=' + jpHand)
ok(jpDiscard >= 1, '损耗的牌进前奏弃牌堆')
/* 18408 打出后自己也进弃牌堆，所以手牌为 0 —— 要验的是「损耗没有误进手牌」 */
ok(jpHand === 0, '损耗的牌没进手牌（手牌只剩打出的 18408 已离手）')

console.log('')
console.log('结果：' + pass + ' PASS / ' + fail + ' FAIL')
