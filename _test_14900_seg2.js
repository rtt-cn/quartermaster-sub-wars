/* 14900 seg2：[弃置1张手牌] 检视牌堆，选择1张[基本卡]入手 */
const rules = require('./rules.js')

let pass = 0, fail = 0
function ok(c, name) { c ? (pass++, console.log('   PASS  ' + name)) : (fail++, console.log('   FAIL  ' + name)) }
function ln(s) { console.log(s) }

function fresh() {
	let g = rules.setup(20261127, 'Episode 2', {})
	for (let k = 0; k < 6; k++) {
		const n = g.current_nation
		const h = (g.hands[n] || []).slice(0, 3)
		g = rules.action(g, g.active, 'opening_discard', { cards: h })
	}
	g.prelude.current_nation = '德国'
	g.prelude.turn_phase = 'action'
	g.prelude.hands['德国'] = ['14900']
	g.current_nation = '德国'
	g.active = 'Axis'
	return g
}

let g = fresh()
const formalHand0 = (g.hands['德国'] || []).length

/* seg1：打出 -> 选「打牌堆顶」 */
g = rules.action(g, 'Axis', 'prelude_play_hand', { card: '14900' })
g = rules.action(g, 'Axis', 'prelude_choose_option', { key: 'top' })
let v = rules.view(g, 'Axis').prelude
ln('=== seg1 结束 ===')
ln('   stage=' + (v.resolving && v.resolving.stage) + '  depth=' + (v.resolving && v.resolving.depth))
ok(v.resolving && v.resolving.stage === 'seg1_done', '停在「结束第一段」')

/* 询问第二段 */
g = rules.action(g, 'Axis', 'prelude_end_seg1', {})
v = rules.view(g, 'Axis').prelude
ln('   第二段询问：' + JSON.stringify(v.pending && v.pending.options))
ok(v.pending && v.pending.kind === 'choice', '有第二段询问')
ok(v.pending.options.every(o => o.enabled), '分数可为负 -> 两项都可用')

/* 执行第二段：先付代价 */
ln('')
ln('=== 付代价（弃 1 张正式手牌）===')
g = rules.action(g, 'Axis', 'prelude_choose_option', { key: 'yes' })
v = rules.view(g, 'Axis').prelude
ln('   pending=' + (v.pending && v.pending.kind) +
	'  候选=' + (v.pending && (v.pending.candidates || []).length))
ok(v.pending && v.pending.kind === 'discard_hand', '挂起「弃置手牌」代价')

const payId = v.pending.candidates[0].id
g = rules.action(g, 'Axis', 'prelude_pay_cards', { cards: [payId] })
v = rules.view(g, 'Axis').prelude
ln('   支付后：正式手牌 ' + formalHand0 + ' -> ' + (g.hands['德国'] || []).length)
ok((g.hands['德国'] || []).length === formalHand0 - 1, '弃掉 1 张正式手牌')

ln('')
ln('=== 检视牌堆 ===')
ok(v.pending && v.pending.kind === 'search_deck', '挂起「检视牌堆」')
const cands = (v.pending && v.pending.candidates) || []
ln('   候选 ' + cands.length + ' 张')
ln('   前 6 张：' + cands.slice(0, 6).map(c => c.name).join(' / '))
ok(cands.length > 0, '牌堆里有基本卡')
ok(cands.every(c => c.name && c.name.indexOf('卡') !== 0), '候选名解析正确（实例 id 已处理）')

const deckBefore = (g.decks['德国'] || []).length
const pick = cands[0]

ln('')
ln('=== 选一张入手 ===')
g = rules.action(g, 'Axis', 'prelude_search_pick', { card: pick.id })
v = rules.view(g, 'Axis').prelude
ln('   取得《' + pick.name + '》：牌堆 ' + deckBefore + ' -> ' + (g.decks['德国'] || []).length +
	'  手牌=' + (g.hands['德国'] || []).length +
	'  stage=' + (v.resolving && v.resolving.stage))
ok((g.hands['德国'] || []).length === formalHand0, '手牌数量恢复（弃1得1）')
ok((g.decks['德国'] || []).length === deckBefore - 1, '牌堆少 1 张')
/* 文案在 2026-11-28 改成「洗混<国名>的牌堆」（跨牌堆时须标明国别），这里只验动作发生 */
ok(g.log.some(x => String(x).indexOf('洗混') >= 0), '检索后洗混')
ok(!g.prelude.pending, 'pending 已清')
ok(v.resolving && v.resolving.stage === 'settled', '整张牌结算完')

ln('')
ln('=== 日志 ===')
g.log.filter(x => String(x).indexOf('【前奏】') === 0).slice(-9).forEach(x => ln('  ' + x))

console.log('')
console.log('结果：' + pass + ' PASS / ' + fail + ' FAIL')
