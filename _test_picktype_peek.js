/* 先验 18412 需要的两条机制：
 *   ① search_deck pickType —— 候选 10 张全显示，但只能选指定类型
 *   ② fromPeek —— 从第一次检视的余下牌里选（余下 9 张）
 *
 * 参考对象：
 *   to:'auto' 10 张全显示 <- 14907 威廉皇帝学会（_test_14907_auto）
 *   帧级数据传递          <- P.resolving.discarded（18411）
 */
const rules = require('./rules.js')
const I = rules._internal
const c = require('./cards.js')

let pass = 0, fail = 0
function ok(x, name) { x ? (pass++, console.log('   PASS  ' + name)) : (fail++, console.log('   FAIL  ' + name)) }
function ln(s) { console.log(s) }

const P = require('./prelude/index.js')
P.EFFECTS['TEST_PICK'] = {
	name: '（测试）检索+余下',
	seg1: {
		effect: [{ op:'search_deck', topN:10, pickType:'RESPONSE', to:'table_response' }],
	},
	seg2: {
		effect: [{ op:'search_deck', fromPeek:true, n:1, to:'hand' }],
	},
}
function typeOf(id) { const x = c.CARD_BY_ID[String(id).split('#')[0]]; return x && x.type }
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
	g.prelude.hands['日本'] = ['TEST_PICK']
	return g
}

ln('=== 0) 参考对象 14907 还在 ===')
const ref = P.EFFECTS['14907']
ln('   14907 seg1: ' + JSON.stringify(ref.seg1.effect[0]))
ok(ref.seg1.effect[0].topN === 10, '14907 也是 topN:10（10 张全显示）')

ln('')
ln('=== 1) seg1：候选 10 张全显示（不只响应卡）===')
let g1 = fresh()
g1 = rules.action(g1, 'Axis', 'prelude_play_hand', { card: 'TEST_PICK' })
const pd1 = g1.prelude.pending
const types = (pd1.candidates || []).map(id => typeOf(id))
const respCount = types.filter(t => t === 'RESPONSE').length
const nonRespCount = types.length - respCount
ln('   候选 ' + types.length + ' 张: 响应卡 ' + respCount + ' / 非响应 ' + nonRespCount)
ln('   pickType=' + pd1.pickType)
ok((pd1.candidates || []).length === 10, '【核心】候选 10 张全显示（不是只响应卡）')
ok(pd1.pickType === 'RESPONSE', 'pending 带 pickType=RESPONSE')
ok(nonRespCount > 0, '候选里确实有非响应卡（验证展示）')

ln('')
ln('=== 2) view 下发 pickType；客户端据此判定确认按钮 ===')
const v1 = rules.view(g1, 'Axis').prelude.pending
ln('   view.pickType=' + v1.pickType + '  候选带 type=' + JSON.stringify(v1.candidates[0].type))
ok(v1.pickType === 'RESPONSE', 'view 下发 pickType')
ok(v1.candidates.every(x => x.type != null), '候选带 type 字段（客户端据此判断能否确认）')

ln('')
ln('=== 3) 服务端二次校验：选非响应卡被拒 ===')
const nonResp = (pd1.candidates || []).find(id => typeOf(id) !== 'RESPONSE')
const before = g1.table_responses.length
g1 = rules.action(g1, 'Axis', 'prelude_search_pick', { card: nonResp })
ln('   日志尾: ' + (g1.log.slice(-1)[0] || ''))
ok(g1.table_responses.length === before, '【核心】非响应卡不能打出')
ok(g1.log.some(x => String(x).indexOf('只能选择') >= 0), '日志说明原因')

ln('')
ln('=== 4) 选响应卡成功，记录余下 9 张 ===')
const resp = (pd1.candidates || []).find(id => typeOf(id) === 'RESPONSE')
g1 = rules.action(g1, 'Axis', 'prelude_search_pick', { card: resp })
ln('   table_responses=' + g1.table_responses.length +
	'  peekRemaining=' + JSON.stringify((g1.prelude.resolving||{}).peekRemaining &&
	((g1.prelude.resolving.peekRemaining||[]).length)))
ok(g1.table_responses.length === before + 1, '响应卡暗置到桌面')
ok(g1.prelude.resolving && (g1.prelude.resolving.peekRemaining||[]).length === 9,
	'【核心】余下 9 张记录在帧上')

ln('')
ln('=== 5) seg2 fromPeek：候选就是余下 9 张 ===')
g1 = rules.action(g1, 'Axis', 'prelude_end_seg1', {})
const ch = rules.view(g1, 'Axis').prelude.pending
if (ch && ch.kind === 'choice') g1 = rules.action(g1, 'Axis', 'prelude_choose_option', { key:'yes' })
const pd2 = g1.prelude.pending
ln('   seg2 pending=' + (pd2 && pd2.kind) + '  候选=' + (pd2 && (pd2.candidates||[]).length))
ok(pd2 && pd2.kind === 'search_deck', 'seg2 挂起 search_deck')
ok((pd2.candidates || []).length === 9, '【核心】候选是余下 9 张')
ok((pd2.candidates || []).indexOf(resp) < 0, '已选走的响应卡不在候选里')

ln('')
ln('=== 6) 从余下9张选1张入手 ===')
const pick2 = pd2.candidates[0]
/* search_deck to:'hand' 进的是【正式手牌】game.hands，不是前奏手牌 */
const handBefore = (g1.hands['日本'] || []).length
g1 = rules.action(g1, 'Axis', 'prelude_search_pick', { card: pick2 })
ln('   正式手牌 ' + handBefore + '->' + (g1.hands['日本'] || []).length)
ok((g1.hands['日本'] || []).indexOf(pick2) >= 0, '余下牌进正式手牌')

delete P.EFFECTS['TEST_PICK']

console.log('')
console.log('结果：' + pass + ' PASS / ' + fail + ' FAIL')
