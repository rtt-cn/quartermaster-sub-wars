/* 14901 瓜分捷克斯洛伐克 验收
   seg1: [紧张度+1] 在<东欧>征召1支陆军
   seg2: [失去2分] <东欧>增加1个计分标记 */
const rules = require('./rules.js')
const { settle } = require('./_test_util.js')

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
	g.prelude.hands['德国'] = hand || ['14901']
	g.current_nation = '德国'
	g.active = 'Axis'
	return g
}

const EAST = 5   /* <东欧> */
function armiesIn(g, spaceId, nation) {
	return Object.keys(g.location).filter(id =>
		g.location[id] === spaceId && g.piece_nation[id] === nation).length
}
function markersIn(g, spaceId) {
	return ((g.markers || {})[spaceId] || []).length
}

let g = fresh()
const t0 = g.prelude.tension
const a0 = armiesIn(g, EAST, '德国')
const m0 = markersIn(g, EAST)
const s0 = g.score.axis || 0
ln('=== 打出前 ===')
ln('   tension=' + t0 + '  东欧德国陆军=' + a0 + '  东欧标记=' + m0 + '  轴心分=' + s0)

g = rules.action(g, 'Axis', 'prelude_play_hand', { card: '14901' })
ln('')
ln('=== 第一段 ===')
ln('   tension=' + g.prelude.tension + '  东欧德国陆军=' + armiesIn(g, EAST, '德国') +
	'  stage=' + (g.prelude.resolving && g.prelude.resolving.stage))
ok(g.prelude.tension === t0 + 1, '紧张度 +1')
ok(armiesIn(g, EAST, '德国') === a0 + 1, '东欧新增 1 支德国陆军')
ok(g.prelude.resolving.stage === 'seg1_done', '停在「结束第一段」')

ln('')
ln('=== 结束第一段 -> 询问第二段 ===')
g = rules.action(g, 'Axis', 'prelude_end_seg1', {})
const pd = g.prelude.pending
ln('   pending=' + JSON.stringify(pd && pd.options))
ok(pd && pd.kind === 'choice', '弹出「执行第二段 / 跳过」')
ok(pd.options.every(o => o.enabled), '分数可为负 -> 两项都可用')

ln('')
ln('=== 执行第二段 ===')
g = rules.action(g, 'Axis', 'prelude_choose_option', { key: 'yes' })
ln('   轴心分 ' + s0 + ' -> ' + (g.score.axis || 0) +
	'  东欧标记 ' + m0 + ' -> ' + markersIn(g, EAST))
ok((g.score.axis || 0) === s0 - 2, '失去 2 分')
ok(markersIn(g, EAST) === m0 + 1, '东欧增加 1 个计分标记')
ok(g.prelude.resolving && g.prelude.resolving.stage === 'settled', '结算完停在 settled')

ln('')
ln('=== 标记归属 ===')
const mk = (g.markers || {})[EAST] || []
ln('   最后一个标记：' + JSON.stringify(mk[mk.length - 1]))
ok(mk[mk.length - 1] && mk[mk.length - 1].owner === null, '通用标记（owner=null，谁占谁得）')
ok(mk[mk.length - 1] && mk[mk.length - 1].value === 1, '标记价值 1')

ln('')
ln('=== 跳过第二段（对照）===')
let g2 = fresh()
g2 = rules.action(g2, 'Axis', 'prelude_play_hand', { card: '14901' })
g2 = rules.action(g2, 'Axis', 'prelude_end_seg1', {})
const s2 = g2.score.axis || 0
const m2 = markersIn(g2, EAST)
g2 = rules.action(g2, 'Axis', 'prelude_choose_option', { key: 'no' })
ok((g2.score.axis || 0) === s2, '跳过时不扣分')
ok(markersIn(g2, EAST) === m2, '跳过时不加标记')

ln('')
ln('=== 日志 ===')
g.log.filter(x => String(x).indexOf('【前奏】') === 0).slice(-9).forEach(x => ln('  ' + x))

console.log('')
console.log('结果：' + pass + ' PASS / ' + fail + ' FAIL')
