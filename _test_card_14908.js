/* 14908 作战指挥条令：获得1分。部署1支空军（点地图选） */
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
	g.prelude.hands['德国'] = ['14908']
	g.current_nation = '德国'
	g.active = 'Axis'
	return g
}

let g = fresh()
const s0 = g.score.axis || 0
const air0 = Object.keys(g.piece_type).filter(id => g.piece_type[id] === 'air' && g.piece_nation[id] === '德国').length
ln('=== 打出 14908 ===')
ln('   打出前：轴心分=' + s0 + '  德国空军=' + air0)

g = rules.action(g, 'Axis', 'prelude_play_hand', { card: '14908' })

const v = rules.view(g, 'Axis').prelude
const pd = v.pending
ln('   打出后：轴心分=' + (g.score.axis || 0) + '  pending.kind=' + (pd && pd.kind) +
	'  then=' + JSON.stringify(pd && pd.then))
ok((g.score.axis || 0) === s0 + 1, '获得 1 分')
ok(pd && pd.kind === 'pick_space', '挂起「选部署地区」')
ok(pd.then && pd.then.op === 'deploy_air', 'then.op = deploy_air')
ok((pd.spaces || []).length > 0, '有候选地区（需有载体）')
ln('   候选 ' + (pd.spaces || []).length + ' 处，前 5：' +
	(pd.spaces || []).slice(0, 5).map(s => s.name).join(' / '))

ln('')
ln('=== 选一个地区部署 ===')
const target = pd.spaces[0]
g = rules.action(g, 'Axis', 'prelude_pick_space', { space: target.id })
const air1 = Object.keys(g.piece_type).filter(id => g.piece_type[id] === 'air' && g.piece_nation[id] === '德国').length
ln('   选中 ' + target.name + '：德国空军 ' + air0 + ' -> ' + air1)
ok(air1 === air0 + 1, '空军数量 +1')
ok(!g.prelude.pending, 'pending 已清')

const atTarget = Object.keys(g.location).filter(id =>
	g.location[id] === target.id && g.piece_nation[id] === '德国' && g.piece_type[id] === 'air')
ok(atTarget.length === 1, '空军落在所选地区')

ln('')
ln('=== 日志 ===')
g.log.filter(x => String(x).indexOf('【前奏】') === 0).slice(-7).forEach(x => ln('  ' + x))

console.log('')
console.log('结果：' + pass + ' PASS / ' + fail + ' FAIL')
