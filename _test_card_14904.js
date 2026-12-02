/* 14904 撕毁海军协定：[紧张度+1] 建设1支海军（点地图选地区） */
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
	g.prelude.hands['德国'] = ['14904']
	g.current_nation = '德国'
	g.active = 'Axis'
	return g
}

let g = fresh()
const t0 = g.prelude.tension
ln('=== 打出 14904 ===')
g = rules.action(g, 'Axis', 'prelude_play_hand', { card: '14904' })

const v = rules.view(g, 'Axis').prelude
const pd = v.pending
ln('   tension=' + g.prelude.tension + '  pending.kind=' + (pd && pd.kind) +
	'  候选=' + (pd && pd.spaces ? pd.spaces.length : 0) + ' 处')
ok(g.prelude.tension === t0 + 1, '紧张度 +1')
ok(pd && pd.kind === 'pick_space', '挂起「选建设地区」')
ok(pd.spaces && pd.spaces.length > 0, '有候选地区（海域）')
ln('   候选前 6 个：' + (pd.spaces || []).slice(0, 6).map(s => s.name + '(' + s.id + ')').join(' / '))

const acts = rules.view(g, 'Axis').actions || {}
ok(acts.prelude_pick_space === 1, '白名单给了 prelude_pick_space')
ok(!acts.prelude_play_hand, '挂起时不能出牌')

ln('')
ln('=== 选一个地区建设 ===')
const target = pd.spaces[0]
ln('   选中：' + target.name + ' (' + target.id + ')')
g = rules.action(g, 'Axis', 'prelude_pick_space', { space: target.id })

const navyThere = Object.keys(g.location).filter(id =>
	g.location[id] === target.id && g.piece_nation[id] === '德国' && g.piece_type[id] === 'navy')
ln('   该地区的德国海军：' + navyThere.length + ' 支')
ok(navyThere.length === 1, '海军建在所选地区')
ok(!g.prelude.pending, 'pending 已清')
ok(g.prelude.resolving && g.prelude.resolving.stage === 'settled', '结算完停在 settled')

ln('')
ln('=== 非法选择被拒 ===')
let g2 = fresh()
g2 = rules.action(g2, 'Axis', 'prelude_play_hand', { card: '14904' })
const bad = rules.action(g2, 'Axis', 'prelude_pick_space', { space: 999 })
ok(bad.prelude.pending && bad.prelude.pending.kind === 'pick_space', '非候选地区被拒（仍挂起）')
ln('   ' + bad.log[bad.log.length - 1])

ln('')
ln('=== 日志 ===')
g.log.filter(x => String(x).indexOf('【前奏】') === 0).slice(-7).forEach(x => ln('  ' + x))

console.log('')
console.log('结果：' + pass + ' PASS / ' + fail + ' FAIL')
