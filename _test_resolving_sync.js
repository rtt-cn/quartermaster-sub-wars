/* 回退/读档后 resolving 与栈帧脱钩的修复 */
const rules = require('./rules.js')
const I = rules._internal
const engine = require('./prelude/engine.js')

let pass = 0, fail = 0
function ok(x, name) { x ? (pass++, console.log('   PASS  ' + name)) : (fail++, console.log('   FAIL  ' + name)) }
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
	g.current_nation = '德国'
	g.active = 'Axis'
	return g
}

ln('=== 1) 回退后脱钩：以 resolving 为准写回栈顶 ===')
let g = fresh()
/* 模拟 JSON 序列化把两者拆成独立对象，且 resolving 更新过 */
g.prelude.resolveStack = [{
	cardId: '14905', nation: '德国', stage: 'seg1_done',
	hasSeg2: true, restEffects: [],
}]
g.prelude.resolving = {
	cardId: '14905', nation: '德国', stage: 'settled',
	hasSeg2: true, restEffects: [],
}
ln('   修复前: stack.stage=' + g.prelude.resolveStack[0].stage +
	'  resolving.stage=' + g.prelude.resolving.stage +
	'  同一对象=' + (g.prelude.resolveStack[0] === g.prelude.resolving))

engine.syncResolving(g)
ln('   修复后: stack.stage=' + g.prelude.resolveStack[0].stage +
	'  resolving.stage=' + g.prelude.resolving.stage +
	'  同一对象=' + (g.prelude.resolveStack[0] === g.prelude.resolving))
ok(g.prelude.resolveStack[0].stage === 'settled', '栈帧被同步为 settled')
ok(g.prelude.resolveStack[0] === g.prelude.resolving, '两者重新成为同一对象')

ln('')
ln('=== 2) 正常流程不受影响（连续两次 sync 幂等）===')
let g2 = fresh()
g2.prelude.hands['德国'] = ['14905', '14902']
g2 = rules.action(g2, 'Axis', 'prelude_play_hand', { card: '14905' })
const st1 = g2.prelude.resolveStack[0].stage
engine.syncResolving(g2)
engine.syncResolving(g2)
const st2 = g2.prelude.resolveStack[0].stage
ln('   sync 前 stage=' + st1 + '  连续两次 sync 后 stage=' + st2)
ok(st1 === st2, '幂等，不会改掉正常状态')
ok(g2.prelude.resolveStack[0] === g2.prelude.resolving, '仍为同一对象')

ln('')
ln('=== 3) 模拟回退后继续操作：不应重复询问第二段 ===')
let g3 = fresh()
g3.prelude.hands['德国'] = ['14905', '14902']
g3 = rules.action(g3, 'Axis', 'prelude_play_hand', { card: '14905' })
g3 = rules.action(g3, 'Axis', 'prelude_end_seg1', {})       /* seg2_ask */
g3 = rules.action(g3, 'Axis', 'prelude_choose_option', { key: 'yes' })   /* 进 seg2，挂起选牌 */
ln('   进 seg2 后: stage=' + g3.prelude.resolving.stage +
	'  pending=' + (g3.prelude.pending && g3.prelude.pending.kind))

/* ★ 关键：模拟一次回退/存档读档，把 resolving 与栈帧拆开 */
g3 = JSON.parse(JSON.stringify(g3))
ln('   JSON 往返后 同一对象=' + (g3.prelude.resolveStack[0] === g3.prelude.resolving))

/* 选牌 -> 嵌套高速公路 -> 结算完 -> 回父层 */
g3 = rules.action(g3, 'Axis', 'prelude_nested_play', { card: '14902' })
g3 = rules.action(g3, 'Axis', 'prelude_end_seg1', {})
g3 = rules.action(g3, 'Axis', 'prelude_choose_option', { key: 'yes' })

ln('   走完高速公路后:')
ln('     resolving=' + (g3.prelude.resolving ? g3.prelude.resolving.cardId + ':' + g3.prelude.resolving.stage : 'null'))
ln('     pending=' + (g3.prelude.pending ? g3.prelude.pending.kind + (g3.prelude.pending.seg2Ask ? '(seg2Ask)' : '') : 'null'))
ln('     栈=' + (g3.prelude.resolveStack || []).map(f => f.cardId + ':' + f.stage).join(' > '))

ok(!(g3.prelude.pending && g3.prelude.pending.seg2Ask),
	'没有再次弹出四年计划的第二段询问')
const seg1DoneCount = g3.log.filter(x => String(x).indexOf('第一段结算完成') >= 0).length
ln('   「第一段结算完成」出现 ' + seg1DoneCount + ' 次（四年计划 1 + 高速公路 1 = 2）')
ok(seg1DoneCount === 2, '恰好两次（每张牌一次），没有重复')

ln('')
ln('=== 日志 ===')
g3.log.filter(x => String(x).indexOf('【前奏】') === 0).slice(-10).forEach(x => ln('  ' + x))

console.log('')
console.log('结果：' + pass + ' PASS / ' + fail + ' FAIL')
