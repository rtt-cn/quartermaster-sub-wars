/* 18307 殖民帝国 / 18308 法国殖民地基地：英国 或 法国 在<非洲南部>征召陆军 */
const rules = require('./rules.js')
const I = rules._internal
const D = require('./data.js').data

let pass = 0, fail = 0
function ok(x, name) { x ? (pass++, console.log('   PASS  ' + name)) : (fail++, console.log('   FAIL  ' + name)) }
function ln(s) { console.log(s) }

const SAF = D.id_of('非洲南部')

function fresh(hand) {
	let g = rules.setup(20261127, 'Episode 2', { preludeOnly: '英国' })
	for (let k = 0; k < 6; k++) {
		const n = g.current_nation
		const h = (g.hands[n] || []).slice(0, 3)
		g = rules.action(g, g.active, 'opening_discard', { cards: h })
	}
	g.prelude.current_nation = '英国'
	g.prelude.turn_phase = 'action'
	g.prelude.hands['英国'] = hand
	g.current_nation = '英国'
	g.active = 'Allies'
	return g
}

function countAt(g, sp, nation, type) {
	return Object.keys(g.location).filter(id =>
		g.location[id] === sp && g.piece_nation[id] === nation &&
		(!type || g.piece_type[id] === type)).length
}

ln('=== 1) 打出 18307 -> 挂起选执行国 ===')
let g = fresh(['18307'])
g = rules.action(g, 'Allies', 'prelude_play_hand', { card: '18307' })
const pd = g.prelude.pending
ln('   pending=' + (pd && pd.kind) + '  选项=' + JSON.stringify(pd && pd.options))
ok(pd && pd.kind === 'pick_nation', '挂起 pick_nation')
ok((pd.options || []).length === 2, '两个选项')
ok((pd.options || []).indexOf('英国') >= 0 && (pd.options || []).indexOf('法国') >= 0,
	'选项是 英国 / 法国')

ln('')
ln('=== 2) 视图下发 ===')
const v = rules.view(g, 'Allies').prelude
ln('   view.pending=' + (v.pending && v.pending.kind) +
	'  options=' + JSON.stringify((v.pending && v.pending.options) || []))
ok(v.pending && v.pending.kind === 'pick_nation', '视图下发 pick_nation')

ln('')
ln('=== 3) 选法国 -> 由法国征召 ===')
const fr0 = countAt(g, SAF, '法国', 'army')
const uk0 = countAt(g, SAF, '英国', 'army')
g = rules.action(g, 'Allies', 'prelude_pick_nation', { nation: '法国' })
const fr1 = countAt(g, SAF, '法国', 'army')
const uk1 = countAt(g, SAF, '英国', 'army')
ln('   <非洲南部> 法国陆军 ' + fr0 + ' -> ' + fr1 + '  英国陆军 ' + uk0 + ' -> ' + uk1)
ok(fr1 === fr0 + 1, '法国陆军 +1')
ok(uk1 === uk0, '英国陆军没变')
ok(g.log.some(x => String(x).indexOf('由【法国】执行') >= 0), '日志写明由法国执行')
ok(!g.prelude.pending, 'pending 已清')

ln('')
ln('=== 4) 非法国家被拒 ===')
let g2 = fresh(['18307'])
g2 = rules.action(g2, 'Allies', 'prelude_play_hand', { card: '18307' })
g2 = rules.action(g2, 'Allies', 'prelude_pick_nation', { nation: '德国' })
ln('   提交德国后 pending=' + (g2.prelude.pending && g2.prelude.pending.kind))
ok(g2.prelude.pending && g2.prelude.pending.kind === 'pick_nation', '挂起保留（可重选）')

ln('')
ln('=== 5) 18308 同样可选国家 ===')
let g3 = fresh(['18308'])
g3 = rules.action(g3, 'Allies', 'prelude_play_hand', { card: '18308' })
const pd3 = g3.prelude.pending
ln('   pending=' + (pd3 && pd3.kind))
ok(pd3 && pd3.kind === 'pick_nation', '18308 也挂起选国家')
const ukB = countAt(g3, SAF, '英国', 'army')
g3 = rules.action(g3, 'Allies', 'prelude_pick_nation', { nation: '英国' })
ln('   选英国后 <非洲南部>英国陆军 ' + ukB + ' -> ' + countAt(g3, SAF, '英国', 'army'))
ok(countAt(g3, SAF, '英国', 'army') === ukB + 1, '由英国征召成功')

console.log('')
console.log('结果：' + pass + ' PASS / ' + fail + ' FAIL')
