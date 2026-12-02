/* 18415 空袭达尔文港
 * 出牌阶段开始时，若<澳大利亚>相邻地区有日本海军：英国损耗2张牌，日本获得2分。
 *
 * 参考对象：
 *   14915 轰炸纽约（has_pieces 邻接判定 + attrition_passive + add_axis_score）
 *   14918 替代物资（play_start + filter 条件）
 */
const rules = require('./rules.js')
const I = rules._internal
const D = require('./data.js').data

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
	g.turn_phase = 'play'
	g.current_nation = '日本'
	g.active = 'Axis'
	return g
}
function ax(g) { return g.score.axis || 0 }
function ukCards(g) { return (g.hands['英国'] || []).length + (g.decks['英国'] || []).length }

const AUS = D.id_of('澳大利亚')
const NEIGH = (D.spaces[AUS].connections || []).map(Number)
const SEA_NEIGH = NEIGH.filter(i => D.spaces[i].terrain === 'sea')

ln('=== 0) 注册 + 时点 ===')
const cfg = I.RESPONSE_EFFECTS['18415'], impl = I.RESPONSE_EFFECT_IMPL['18415']
ok(!!cfg && !!impl, '18415 已注册')
ok(cfg.trigger.on === 'play_start', '时点 = play_start（同 14918）')
console.log('   澳大利亚相邻: ' + NEIGH.map(i => D.name_of(i) + '/' + D.spaces[i].terrain).join(', '))

ln('')
ln('=== 1) filter：相邻无日本海军 -> 不触发 ===')
{
	const g = fresh()
	I.refresh(g)
	const f = cfg.trigger.filter
	ok(f(g, { nation: '日本' }, 'axis') === false, '无日本海军 -> false（不弹窗）')
	/* 放一支日本【陆军】在相邻地区，仍不触发（只要海军） */
	let g2 = fresh()
	g2.location['pJP_A'] = NEIGH[0]
	g2.piece_nation['pJP_A'] = '日本'
	g2.piece_type['pJP_A'] = 'army'
	I.refresh(g2)
	ok(f(g2, { nation: '日本' }, 'axis') === false, '【核心】只有陆军不算（types:navy）')
}

ln('')
ln('=== 2) filter：相邻有日本海军 -> 触发 ===')
{
	let g = fresh()
	const sp = SEA_NEIGH[0]
	g.location['pJP_N'] = sp
	g.piece_nation['pJP_N'] = '日本'
	g.piece_type['pJP_N'] = 'navy'
	I.refresh(g)
	const f = cfg.trigger.filter
	ln('   海军放在<' + D.name_of(sp) + '>')
	ok(f(g, { nation: '日本' }, 'axis') === true, '【核心】相邻有日本海军 -> true')
	ok(f(g, { nation: '日本' }, 'allies') === false, '同盟视角 -> false')
	ok(f(g, { nation: '德国' }, 'axis') === false, '别国 -> false')
}

ln('')
ln('=== 3) filter：海军在<澳大利亚>本身（excludeSelf）不算 ===')
{
	let g = fresh()
	g.location['pJP_SELF'] = AUS
	g.piece_nation['pJP_SELF'] = '日本'
	g.piece_type['pJP_SELF'] = 'navy'
	I.refresh(g)
	ok(cfg.trigger.filter(g, { nation: '日本' }, 'axis') === false,
		'【核心】excludeSelf：只在本格不算"相邻"')
}

ln('')
ln('=== 4) 效果：英国损耗2张 + 日本+2分 ===')
{
	let g = fresh()
	const uk0 = ukCards(g)
	const a0 = ax(g)
	const r = impl(g, 'axis', { nation: '日本' })
	ln('   ' + JSON.stringify(r))
	ln('   英国手牌+牌库 ' + uk0 + ' -> ' + ukCards(g) + '   轴心 ' + a0 + ' -> ' + ax(g))
	ok(r && r.ok === true, 'impl 返回 ok')
	ok(ukCards(g) === uk0 - 2, '【核心】英国损耗 2 张')
	ok(ax(g) === a0 + 2, '【核心】日本获得 2 分')
	ok(String(r.desc).indexOf('英国损耗 2') >= 0, '日志写清损耗数量')
}

ln('')
ln('=== 5) 英国牌不足时按规则折算扣分（attrition_passive 原生行为）===')
{
	let g = fresh()
	g.hands['英国'] = []
	g.decks['英国'] = []
	const al0 = g.score.allies || 0
	const r = impl(g, 'axis', { nation: '日本' })
	ln('   ' + JSON.stringify(r) + '  同盟分 ' + al0 + ' -> ' + (g.score.allies || 0))
	ok(r && r.ok === true, '仍返回 ok（不中断）')
	ok((g.score.allies || 0) === al0 - 2, '牌不足 -> 同盟扣 2 分')
}

ln('')
ln('=== 6) 对照 14915 结构同源 ===')
{
	const c14915 = I.RESPONSE_EFFECTS['14915']
	ln('   14915 filter 片段: ' + String(c14915.trigger.filter).replace(/\s+/g, ' ').slice(0, 150))
	ok(String(c14915.trigger.filter).indexOf('adjacent: true') >= 0 &&
		String(c14915.trigger.filter).indexOf('excludeSelf: true') >= 0,
		'14915 用的是同一套 adjacent/excludeSelf（18415 照抄）')
}

console.log('')
console.log('结果：' + pass + ' PASS / ' + fail + ' FAIL')
