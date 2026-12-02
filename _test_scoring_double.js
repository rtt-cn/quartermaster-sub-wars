/* 回归：计分阶段的响应/军备窗口不得在弃牌阶段再问一次 */
const rules = require('./rules.js')
const I = rules._internal

let pass = 0, fail = 0
function ok(x, name) { x ? (pass++, console.log('   PASS  ' + name)) : (fail++, console.log('   FAIL  ' + name)) }
function ln(s) { console.log(s) }

function fresh() {
	let g = rules.setup(1, 'Standard', {})
	for (let k = 0; k < 6; k++) {
		const n = g.current_nation
		const h = (g.hands[n] || []).slice(0, 3)
		g = rules.action(g, g.active, 'opening_discard', { cards: h })
	}
	return g
}

function stackLen(g) { return (g.response_stack || []).length }

ln('=== 1) 进入计分阶段：派发 1 次（正常）===')
let g = fresh()
g.table_responses = [{ card_id: '14917', owner_side: 'axis', nation: '德国' }]
g.turn_phase = 'scoring'
g.current_nation = '德国'
g.active = 'Axis'
I.phase_scoring(g, '德国')
const l1 = stackLen(g)
ln('   响应栈帧数=' + l1)
ok(l1 === 1, '压了 1 帧')

ln('')
ln('=== 2) 玩家处理完（栈清空）后 silent 重算：不应再派发 ===')
g.response_stack = []      /* 模拟玩家已发动/不发动、帧已消费 */
I.phase_scoring(g, '德国', { silent: true })
const l2 = stackLen(g)
ln('   silent 重算后响应栈帧数=' + l2)
ok(l2 === 0, 'silent 重算没有再压帧（修复点）')

ln('')
ln('=== 3) 对照：非 silent 的正常重入仍会派发 ===')
g.response_stack = []
I.phase_scoring(g, '德国', {})
const l3 = stackLen(g)
ln('   正常派发后帧数=' + l3)
ok(l3 === 1, '正常路径不受影响')

ln('')
ln('=== 4) __afterIntercept 续跑也不重复派发 ===')
g.response_stack = []
I.phase_scoring(g, '德国', { __afterIntercept: true })
const l4 = stackLen(g)
ln('   __afterIntercept 后帧数=' + l4)
ok(l4 === 0, '拦截续跑不重复派发')

ln('')
ln('=== 5) 真实推进：scoring -> discard 全程只派发一次 ===')
let g2 = fresh()
g2.table_responses = [{ card_id: '14917', owner_side: 'axis', nation: '德国' }]
g2.turn_phase = 'scoring'
g2.current_nation = '德国'
g2.active = 'Axis'
g2.phase_index = 4
let pushed = 0
/* 进入 scoring */
I.phase_scoring(g2, '德国')
pushed = stackLen(g2)
ln('   进入 scoring: 帧数=' + pushed)
/* 模拟玩家处理完 */
g2.response_stack = []
/* 离开 scoring（advance_phase 内部会 silent 重算） */
const before = (g2.response_stack || []).length
I.advance_phase(g2)
const after = (g2.response_stack || []).length
ln('   advance_phase 后: phase=' + g2.turn_phase + '  帧数 ' + before + ' -> ' + after)
ok(after === 0, '进入弃牌阶段没有再弹窗口')
ok(g2.turn_phase === 'discard', '确实推进到了弃牌阶段')

console.log('')
console.log('结果：' + pass + ' PASS / ' + fail + ' FAIL')
