/*
 * 回归：四年计划 seg2 -> 高速公路 seg2 -> 战备卡（不嵌套）
 *
 * 关键：手牌必须 > need，才会走 nestedPlay（玩家选牌后）那条路径 ——
 * 手牌恰好 1 张时 play_prelude_hand 会自动打，绕过要测的分支。
 */
const rules = require('./rules.js')
const c = require('./cards.js')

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
	g.prelude.current_nation = '德国'
	g.prelude.turn_phase = 'action'
	g.prelude.hands['德国'] = hand
	g.current_nation = '德国'
	g.active = 'Axis'
	return g
}

function dump(g, tag) {
	const P = g.prelude
	const st = (P.resolveStack || []).map(f => f.cardId + ':' + f.stage).join(' > ')
	console.log('   ' + tag + '  stack=[' + st + ']  pending=' + (P.pending ? P.pending.kind : 'null'))
}

/* 手牌 4 张：四年计划 / 高速公路 / 战备卡 / 备用 */
let g = fresh(['14905', '14902', '14917', '14901'])

g = rules.action(g, 'Axis', 'prelude_play_hand', { card: '14905' })
g = rules.action(g, 'Axis', 'prelude_end_seg1', {})
g = rules.action(g, 'Axis', 'prelude_choose_option', { key: 'yes' })
dump(g, '[1] 四年计划 seg2')
ok(g.prelude.pending && g.prelude.pending.kind === 'nested_play', '四年计划：挂起选牌（手牌 3 > 1）')

g = rules.action(g, 'Axis', 'prelude_nested_play', { card: '14902' })
dump(g, '[2] 嵌套高速公路')
ok(g.prelude.resolving && g.prelude.resolving.cardId === '14902', '栈顶 = 高速公路')

g = rules.action(g, 'Axis', 'prelude_end_seg1', {})
g = rules.action(g, 'Axis', 'prelude_choose_option', { key: 'yes' })
dump(g, '[3] 高速公路 seg2（代价是 -2 分，无挂起）')
ok(g.prelude.pending && g.prelude.pending.kind === 'nested_play',
	'高速公路：挂起选牌（手牌 2 > 1）')
ok(g.log.some(x => String(x).indexOf('代价：分数 -2') >= 0), '扣了 2 分')

/* ★ 关键：选战备卡（ARMAMENT，打出后不嵌套） */
const arm = (g.prelude.pending.candidates || []).find(id =>
	(c.CARD_BY_ID[String(id).split('#')[0]] || {}).type === 'ARMAMENT')
ln('   选择战备卡: ' + arm + '（' +
	((c.CARD_BY_ID[String(arm).split('#')[0]] || {}).name) + '）')

g = rules.action(g, 'Axis', 'prelude_nested_play', { card: String(arm) })
dump(g, '[4] 打出战备卡后')

ln('')
ln('=== 断言：必须收尾，不能停在某个 seg2 ===')
ok(!g.prelude.pending, 'pending 已清空')
ok(g.prelude.resolving && g.prelude.resolving.stage === 'settled',
	'整条链收尾，停在 settled')
ok((g.prelude.resolveStack || []).length === 1, '栈回到栈底')
ok((g.table_responses || []).some(x => String(x.card_id) === String(arm)), '战备卡已暗置')
ok(!(g.prelude.pending && g.prelude.pending.seg2Ask), '没有残留的第二段询问')

ln('')
ln('=== 视图确认 ===')
const v = rules.view(g, 'Axis').prelude
ln('   view.resolving=' + (v.resolving && v.resolving.stage) +
	'  view.pending=' + (v.pending && v.pending.kind))
ok(v.resolving && v.resolving.stage === 'settled', '视图显示 settled')
ok(!v.pending, '视图没有挂起')

ln('')
ln('=== 日志 ===')
g.log.filter(x => String(x).indexOf('【前奏】') === 0).slice(-8).forEach(x => ln('  ' + x))

console.log('')
console.log('结果：' + pass + ' PASS / ' + fail + ' FAIL')
