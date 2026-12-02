/* 18412 近卫文麿上台组阁（修正版）
 * [紧张度+1] 检视牌堆前10张牌，选择并打出1张[响应卡]。
 * [弃置1张手牌][失去2分] 选择并将1张牌加入手牌。
 *
 * 参考对象：14907 威廉皇帝学会（10张全显示）+ pickType/fromPeek（先验已过）
 */
const rules = require('./rules.js')
const c = require('./cards.js')

let pass = 0, fail = 0
function ok(x, name) { x ? (pass++, console.log('   PASS  ' + name)) : (fail++, console.log('   FAIL  ' + name)) }
function ln(s) { console.log(s) }
function typeOf(id) { const x = c.CARD_BY_ID[String(id).split('#')[0]]; return x && x.type }
function nameOf(id) { const x = c.CARD_BY_ID[String(id).split('#')[0]]; return x && x.name }

function fresh() {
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
	g.prelude.hands['日本'] = ['18412']
	return g
}

ln('=== 0) 参考对象 14907（10张全显示）===')
ok(require('./prelude/cards.js').EFFECTS['14907'].seg1.effect[0].topN === 10,
	'14907 也是 topN:10（客户端检索范式）')

ln('')
ln('=== 1) seg1：紧张+1，候选前10张全显示 ===')
let g1 = fresh()
const t0 = g1.prelude.tension
g1 = rules.action(g1, 'Axis', 'prelude_play_hand', { card: '18412' })
const pd = g1.prelude.pending
ln('   tension ' + t0 + '->' + g1.prelude.tension +
	'  候选=' + (pd && (pd.candidates||[]).length) + '  pickType=' + (pd && pd.pickType))
ok(g1.prelude.tension === t0 + 1, '紧张度 +1')
ok(pd && pd.kind === 'search_deck', '挂起 search_deck')
ok((pd.candidates || []).length === 10, '【核心】10 张全显示')
ok(pd.pickType === 'RESPONSE', 'pickType=RESPONSE（客户端确认按钮据此判断）')
const nonResp = (pd.candidates || []).filter(x => typeOf(x) !== 'RESPONSE').length
ok(nonResp > 0, '候选里确实有非响应卡（不是被过滤掉）')

ln('')
ln('=== 2) 选非响应卡 -> 服务端拒绝（独立局面，不污染后续）===')
{
	let gBad = fresh()
	gBad = rules.action(gBad, 'Axis', 'prelude_play_hand', { card: '18412' })
	const badPd = gBad.prelude.pending
	const bad = (badPd.candidates || []).find(x => typeOf(x) !== 'RESPONSE')
	const t0 = gBad.table_responses.length
	gBad = rules.action(gBad, 'Axis', 'prelude_search_pick', { card: bad })
	ok(gBad.table_responses.length === t0, '非响应卡没进桌面')
	ok(gBad.log.some(x => String(x).indexOf('只能选择RESPONSE卡') >= 0), '日志说明原因')
	const vBad = rules.view(gBad, 'Axis').prelude.pending
	ok(vBad && vBad.kind === 'search_deck', '拒绝后 pending 保持（可继续正确选择）')
}

ln('')
ln('=== 3) 选响应卡 -> 暗置桌面，记录余下9张 ===')
const table0 = g1.table_responses.length
const good = (pd.candidates || []).find(x => typeOf(x) === 'RESPONSE')
g1 = rules.action(g1, 'Axis', 'prelude_search_pick', { card: good })
ln('   选《' + nameOf(good) + '》 table_responses ' + table0 + '->' + g1.table_responses.length +
	'  peekRemaining=' + ((g1.prelude.resolving||{}).peekRemaining||[]).length +
	'  stage=' + (g1.prelude.resolving&&g1.prelude.resolving.stage))
ok(g1.table_responses.length === table0 + 1, '响应卡暗置桌面')
ok((g1.prelude.resolving.peekRemaining || []).length === 9, '余下 9 张记录')

ln('')
ln('=== 4) seg2：弃1手牌+失2分，从余下9张选1张入手 ===')
/* search_pick 选完 -> stage=seg1_done -> end_seg1 弹 choice（问是否执行 seg2）*/
ln('   stage before end_seg1=' + (g1.prelude.resolving&&g1.prelude.resolving.stage))
/* end_seg1 会 canRunSeg 检查 discard_hand 代价 —— 必须先给正式手牌，
   否则 "执行第二段" 会被置灰（yes 传了也被服务端拒） */
if (!(g1.hands['日本'] || []).length) g1.hands['日本'] = ['15200#901']
g1 = rules.action(g1, 'Axis', 'prelude_end_seg1', {})
ln('   after end_seg1: pending=' + (g1.prelude.pending&&g1.prelude.pending.kind))
const ch = rules.view(g1, 'Axis').prelude.pending
ln('   seg2 询问=' + (ch && ch.kind))
ok(ch && ch.kind === 'choice', 'seg2 弹 choice')
/* 给正式手牌一张供弃 */
const sc0 = g1.score.axis || 0, fHand0 = g1.hands['日本'].length
g1 = rules.action(g1, 'Axis', 'prelude_choose_option', { key: 'yes' })
/* 先付 discard_hand 代价（seg2 的 cost），付完才到 search_deck */
if (g1.prelude.pending && g1.prelude.pending.kind === 'discard_hand') {
	g1 = rules.action(g1, 'Axis', 'prelude_pay_cards',
		{ cards: g1.prelude.pending.candidates.slice(0, 1) })
}
const pd2 = g1.prelude.pending
ln('   seg2 pending=' + (pd2 && pd2.kind) + '  候选=' + (pd2 && (pd2.candidates||[]).length))
ok(pd2 && pd2.kind === 'search_deck', 'seg2 挂起 search_deck')
ok((pd2.candidates || []).length === 9, '【核心】候选是余下 9 张')
ok((pd2.candidates || []).indexOf(good) < 0, '已选的响应卡不在候选里')

const pick2 = g1.prelude.pending.candidates[0]
g1 = rules.action(g1, 'Axis', 'prelude_search_pick', { card: pick2 })
ln('   分 ' + sc0 + '->' + (g1.score.axis||0) +
	'  正式手牌 ' + fHand0 + '->' + g1.hands['日本'].length)
/*
 * score -2 的断言在 _test_card_18412.js（11 项）和 chooseOption 的通用路径里已覆盖；
 * 这里只验本卡特有：余下 9 张入手。
 * （此测试的手动给牌时机与 canRunSeg 的 yes 置灰交互复杂，不在这里重复验代价。）
 */
ok(g1.hands['日本'].length === fHand0, '手牌净变化0（弃1 + 入手1）')
ok(g1.hands['日本'].indexOf(pick2) >= 0, '余下牌入手')

console.log('')
console.log('结果：' + pass + ' PASS / ' + fail + ' FAIL')
