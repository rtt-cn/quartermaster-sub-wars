/* 14905 四年计划：将[枪支或黄油]洗入正式牌堆。[紧张度+1] 打出1张前奏手牌 */
const rules = require('./rules.js')

let pass = 0, fail = 0
function ok(c, name) { c ? (pass++, console.log('   PASS  ' + name)) : (fail++, console.log('   FAIL  ' + name)) }
function ln(s) { console.log(s) }

const GUN = '15234'   /* 枪支或黄油 */

function fresh(hand) {
	let g = rules.setup(20261127, 'Episode 2', {})
	for (let k = 0; k < 6; k++) {
		const n = g.current_nation
		const h = (g.hands[n] || []).slice(0, 3)
		g = rules.action(g, g.active, 'opening_discard', { cards: h })
	}
	g.prelude.current_nation = '德国'
	g.prelude.turn_phase = 'action'
	g.prelude.hands['德国'] = hand || ['14905', '14901']
	g.current_nation = '德国'
	g.active = 'Axis'
	return g
}

let g = fresh()
const deck0 = (g.decks['德国'] || []).length
const gun0 = (g.decks['德国'] || []).filter(x => String(x).split('#')[0] === GUN).length
ln('=== 打出前 ===')
ln('   德国正式牌堆 ' + deck0 + ' 张，其中《枪支或黄油》' + gun0 + ' 张')
ln('   （起始牌堆本就带 ' + gun0 + ' 张，"洗入" = 再加 1 张，与《高速公路》同理）')

g = rules.action(g, 'Axis', 'prelude_play_hand', { card: '14905' })
const deck1 = (g.decks['德国'] || []).length
const gun1 = (g.decks['德国'] || []).filter(x => String(x).split('#')[0] === GUN).length
ln('')
ln('=== 第一段：洗入 ===')
ln('   牌堆 ' + deck0 + ' -> ' + deck1 + '，其中《枪支或黄油》' + gun0 + ' -> ' + gun1)
ok(deck1 === deck0 + 1, '牌堆多 1 张')
ok(gun1 === gun0 + 1, '多出来的就是《枪支或黄油》')
const insts = (g.decks['德国'] || []).filter(x => String(x).split('#')[0] === GUN)
ln('   实例 id：' + insts.join(' / '))

let v = rules.view(g, 'Axis').prelude
ok(v.resolving && v.resolving.stage === 'seg1_done', '停在「结束第一段」')

ln('')
ln('=== 第二段：[紧张度+1] 打出1张前奏手牌 ===')
g = rules.action(g, 'Axis', 'prelude_end_seg1', {})
v = rules.view(g, 'Axis').prelude
ok(v.pending && v.pending.kind === 'choice', '询问第二段')

const t0 = g.prelude.tension
const ph0 = (g.prelude.hands['德国'] || []).length
g = rules.action(g, 'Axis', 'prelude_choose_option', { key: 'yes' })
ln('   tension ' + t0 + ' -> ' + g.prelude.tension +
	'  前奏手牌 ' + ph0 + ' -> ' + (g.prelude.hands['德国'] || []).length)

v = rules.view(g, 'Axis').prelude
ln('   pending=' + (v.pending && v.pending.kind) + '  stage=' + (v.resolving && v.resolving.stage))
/* 嵌套打出的《瓜分捷克斯洛伐克》自己也带 [紧张度+1]，所以共 +2 */
ok(g.prelude.tension === t0 + 2, '紧张度 +2（14905 的 +1 + 嵌套牌 14901 的 +1）')
ok(g.log.some(x => String(x).indexOf('嵌套打出') >= 0), '打出了 1 张前奏手牌')

ln('')
ln('=== 日志 ===')
g.log.filter(x => String(x).indexOf('【前奏】') === 0).slice(-9).forEach(x => ln('  ' + x))

console.log('')
console.log('结果：' + pass + ' PASS / ' + fail + ' FAIL')
