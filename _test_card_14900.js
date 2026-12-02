/* 14900 德奥合并 seg1：[紧张度+1] 打出1张前奏手牌 或 前奏牌堆顶 */
const rules = require('./rules.js')
const prelude = require('./prelude/index.js')

let pass = 0, fail = 0
function ok(c, name) { c ? (pass++, console.log('   PASS  ' + name)) : (fail++, console.log('   FAIL  ' + name)) }
function ln(s) { console.log(s) }

/* 内层测试牌：+4 分 */
prelude.EFFECTS['TINNER'] = { name: '测试·内层', seg1: { effect: [{ op: 'score', n: 4 }] } }
prelude.EFFECTS['TINNER2'] = { name: '测试·内层B', seg1: { effect: [{ op: 'tension', delta: 1 }] } }

function fresh(hand) {
	let g = rules.setup(20261127, 'Episode 2', {})
	for (let k = 0; k < 6; k++) {
		const n = g.current_nation
		const h = (g.hands[n] || []).slice(0, 3)
		g = rules.action(g, g.active, 'opening_discard', { cards: h })
	}
	g.prelude.current_nation = '德国'
	g.prelude.turn_phase = 'action'
	g.prelude.hands['德国'] = hand || ['14900']
	g.current_nation = '德国'
	g.active = 'Axis'
	return g
}

/* ---------- 1) 手牌只有这张：只能打牌堆顶 ---------- */
ln('=== 1) 手牌仅 14900 -> 选项 hand 应置灰 ===')
let g = fresh(['14900'])
/* 把牌堆顶设成可识别的内层牌，便于核对嵌套结算 */
g.prelude.decks['德国'][0] = 'TINNER'   /* 牌堆顶 = 数组开头 */
const t0 = g.prelude.tension
const s0 = g.score.axis || 0

g = rules.action(g, 'Axis', 'prelude_play_hand', { card: '14900' })
let v = rules.view(g, 'Axis').prelude
ln('   tension=' + g.prelude.tension + '  pending=' + (v.pending && v.pending.kind))
ln('   选项：' + JSON.stringify(v.pending && v.pending.options))
ok(g.prelude.tension === t0 + 1, '紧张度 +1')
ok(v.pending && v.pending.kind === 'choice', '弹出二选一')
const handOpt = v.pending.options.filter(o => o.key === 'hand')[0]
const topOpt = v.pending.options.filter(o => o.key === 'top')[0]
ok(handOpt.enabled === false, '手牌为空 -> 「打出手牌」置灰')
ok(topOpt.enabled === true, '牌堆非空 -> 「打牌堆顶」可用')

/* ---------- 2) 选「打牌堆顶」-> 嵌套结算 ---------- */
ln('')
ln('=== 2) 选「打出前奏牌堆顶」===')
g = rules.action(g, 'Axis', 'prelude_choose_option', { key: 'top' })
v = rules.view(g, 'Axis').prelude
ln('   轴心分 ' + s0 + ' -> ' + (g.score.axis || 0) +
	'  stage=' + (v.resolving && v.resolving.stage) +
	'  depth=' + (v.resolving && v.resolving.depth))
ok((g.score.axis || 0) === s0 + 4, '内层牌（+4 分）被结算')
ok(v.resolving && (v.resolving.stage === 'settled' || v.resolving.stage === 'seg1_done'),
	'第一段结算完（14900 有第二段，停在 seg1_done 等确认）')
ok(v.resolving.depth === 1, '栈回到 1 层')

ln('   日志：')
g.log.filter(x => String(x).indexOf('【前奏】') === 0).slice(-8).forEach(x => ln('     ' + x))

/* ---------- 3) 手牌多张：可以选「打出手牌」 ---------- */
ln('')
ln('=== 3) 手牌多张 -> 「打出手牌」可用 ===')
let g2 = fresh(['14900', 'TINNER', 'TINNER2'])
g2 = rules.action(g2, 'Axis', 'prelude_play_hand', { card: '14900' })
v = rules.view(g2, 'Axis').prelude
ln('   选项：' + JSON.stringify(v.pending && v.pending.options))
const ho = v.pending.options.filter(o => o.key === 'hand')[0]
ok(ho.enabled === true, '手牌非空 -> 可用')

g2 = rules.action(g2, 'Axis', 'prelude_choose_option', { key: 'hand' })
v = rules.view(g2, 'Axis').prelude
ln('   选后：pending=' + (v.pending && v.pending.kind))
ok(v.pending && v.pending.kind === 'nested_play', '转成 nested_play 让玩家选牌')

g2 = rules.action(g2, 'Axis', 'prelude_nested_play', { card: 'TINNER' })
v = rules.view(g2, 'Axis').prelude
ln('   打出内层后：stage=' + (v.resolving && v.resolving.stage) +
	'  depth=' + (v.resolving && v.resolving.depth) +
	'  轴心分=' + (g2.score.axis || 0))
ok(v.resolving && (v.resolving.stage === 'settled' || v.resolving.stage === 'seg1_done'),
	'嵌套完成后回到外层')

console.log('')
console.log('结果：' + pass + ' PASS / ' + fail + ' FAIL')
