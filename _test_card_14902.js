/* 14902 建设高速公路：将1张[高速公路]洗入正式牌堆。[失去2分] 打出1张前奏手牌 */
const rules = require('./rules.js')

let pass = 0, fail = 0
function ok(c, name) { c ? (pass++, console.log('   PASS  ' + name)) : (fail++, console.log('   FAIL  ' + name)) }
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
	g.prelude.hands['德国'] = hand || ['14902']
	g.current_nation = '德国'
	g.active = 'Axis'
	return g
}

const HWY = '15228'   /* 高速公路 */

let g = fresh()
const deck0 = (g.decks['德国'] || []).length
const hwy0 = (g.decks['德国'] || []).filter(x => String(x).split('#')[0] === HWY).length
ln('=== 打出前 ===')
ln('   德国正式牌堆 ' + deck0 + ' 张，其中《高速公路》' + hwy0 + ' 张')

g = rules.action(g, 'Axis', 'prelude_play_hand', { card: '14902' })
const deck1 = (g.decks['德国'] || []).length
const hwy1 = (g.decks['德国'] || []).filter(x => String(x).split('#')[0] === HWY).length
ln('')
ln('=== 第一段：洗入 ===')
ln('   牌堆 ' + deck0 + ' -> ' + deck1 + '，其中《高速公路》' + hwy0 + ' -> ' + hwy1)
ok(deck1 === deck0 + 1, '牌堆多 1 张')
ok(hwy1 === hwy0 + 1, '多出来的就是《高速公路》')
const insts = (g.decks['德国'] || []).filter(x => String(x).split('#')[0] === HWY)
ln('   两个实例 id：' + insts.join(' / '))
ok(insts.length === 2 && insts[0] !== insts[1], '实例 id 不重复（card_inst 计数器生效）')

let v = rules.view(g, 'Axis').prelude
ok(v.resolving && v.resolving.stage === 'seg1_done', '停在「结束第一段」')

ln('')
ln('=== 第二段：[失去2分] 打出1张前奏手牌 ===')
g = rules.action(g, 'Axis', 'prelude_end_seg1', {})
v = rules.view(g, 'Axis').prelude
ok(v.pending && v.pending.kind === 'choice', '询问第二段')
ok(v.pending.options.every(o => o.enabled), '分数可为负 -> 可执行')

const s0 = g.score.axis || 0
const preHand0 = (g.prelude.hands['德国'] || []).length
g = rules.action(g, 'Axis', 'prelude_choose_option', { key: 'yes' })
ln('   轴心分 ' + s0 + ' -> ' + (g.score.axis || 0) +
	'  前奏手牌 ' + preHand0 + ' -> ' + (g.prelude.hands['德国'] || []).length)
ok((g.score.axis || 0) === s0 - 2, '失去 2 分')

v = rules.view(g, 'Axis').prelude
ln('   pending=' + (v.pending && v.pending.kind) + '  stage=' + (v.resolving && v.resolving.stage))
ok(!g.prelude.pending && v.resolving && v.resolving.stage !== 'seg1', '第二段跑完')

ln('')
ln('=== 日志 ===')
g.log.filter(x => String(x).indexOf('【前奏】') === 0).slice(-9).forEach(x => ln('  ' + x))

console.log('')
console.log('结果：' + pass + ' PASS / ' + fail + ' FAIL')
