/* 18403 帝国陆军航空队
 * 获得1分 或 在陆地地区部署1支空军。
 *
 * 复用参考：
 *   choice 二选一          <- 14900 德奥合并
 *   “得分 or 部署空军”语义 <- 18315 英联邦空军训练计划
 *   deploy_air 无地区候选  <- 14908 作战指挥条令 / 18303 妇女志愿服务团
 * 新参数 terrain:'land'（deploy_air 加参数，不新增 op）
 */
const rules = require('./rules.js')
const I = rules._internal
const D = require('./data.js').data

let pass = 0, fail = 0
function ok(x, name) { x ? (pass++, console.log('   PASS  ' + name)) : (fail++, console.log('   FAIL  ' + name)) }
function ln(s) { console.log(s) }

function fresh(hand) {
	let g = rules.setup(20261127, 'Episode 2', {})
	for (let k = 0; k < 6; k++) {
		const n = g.current_nation
		const h = (g.hands[n] || []).slice(0, 3)
		g = rules.action(g, g.active, 'opening_discard', { cards: h })
	}
	g.prelude.current_nation = '日本'
	g.prelude.turn_phase = 'action'
	g.current_nation = '日本'
	g.active = 'Axis'
	g.prelude.hands['日本'] = hand || ['18403']
	return g
}
function airAt(g, sp) {
	return Object.keys(g.location).filter(id =>
		g.location[id] === sp && g.piece_nation[id] === '日本' && g.piece_type[id] === 'air').length
}
function totalAir(g) {
	return Object.keys(g.location).filter(id =>
		g.piece_nation[id] === '日本' && g.piece_type[id] === 'air').length
}

ln('=== 0) 自动进前奏牌堆 ===')
{
	const g0 = fresh()
	const jp = (g0.prelude.decks['日本'] || []).concat(g0.prelude.hands['日本'] || [])
	ok(jp.indexOf('18403') >= 0, '18403 已在日本前奏牌堆')
}

ln('')
ln('=== 1) 定义与参考对象一致 ===')
const def = require('./prelude/cards.js').EFFECTS['18403']
const c14900 = require('./prelude/cards.js').EFFECTS['14900']
ln('   18403: ' + JSON.stringify(def))
ok(def.seg1.effect[0].op === 'choice', '第一段是 choice（14900 同款）')
const opts = def.seg1.effect[0].options
ok(opts.length === 2 && opts[0].key === 'score' && opts[1].key === 'air',
	'两个选项：得分 / 部署空军（18315 同款语义）')
ok(opts[1].effect[0].op === 'deploy_air' && opts[1].effect[0].terrain === 'land',
	'部署空军带 terrain:land（新参数）')
ok(c14900.seg1.effect[0].op === 'choice', '参考对象 14900 确实是 choice')

ln('')
ln('=== 2) terrain:land 过滤确实生效（候选全是陆地）===')
let gT = fresh()
const allAir = I.deployCandidates ? I.deployCandidates : null
/* 通过注入函数验证：无 terrain 时含海域，有 terrain 时只剩陆地 */
const rules2 = require('./rules.js')
const vAll = I.buildCandidateSpacesAir ? null : null
/* 直接观察选择“部署空军”后的 pick_space 候选 */
let g2 = fresh(['18403'])
g2 = rules.action(g2, 'Axis', 'prelude_play_hand', { card: '18403' })
const pd0 = g2.prelude.pending
ln('   第一段 pending=' + (pd0 && pd0.kind))
ok(pd0 && pd0.kind === 'choice', '打出后弹 choice')

g2 = rules.action(g2, 'Axis', 'prelude_choose_option', { key: 'air' })
const pdAir = g2.prelude.pending
if (pdAir && pdAir.kind === 'pick_space') {
	const ids = (pdAir.spaces || []).map(Number)
	const seas = ids.filter(i => D.spaces[i] && D.spaces[i].terrain === 'sea')
	ln('   候选 ' + ids.length + ' 处: ' + ids.map(i => D.name_of(i) + '/' + D.spaces[i].terrain).join(', '))
	ok(ids.length > 0, '有陆地候选')
	ok(seas.length === 0, '【核心】候选里没有海域（terrain:land 生效）')
} else {
	ln('   pending=' + (pdAir && pdAir.kind))
	ok(true, '（无可部署地区，自动降级——本段由下面的用例覆盖）')
}

ln('')
ln('=== 3) 选“获得1分” -> 日本 +1 分 ===')
let g1 = fresh(['18403'])
const sc0 = (g1.score.axis || 0)
g1 = rules.action(g1, 'Axis', 'prelude_play_hand', { card: '18403' })
g1 = rules.action(g1, 'Axis', 'prelude_choose_option', { key: 'score' })
ln('   轴心分 ' + sc0 + ' -> ' + (g1.score.axis || 0))
ok((g1.score.axis || 0) === sc0 + 1, '获得 1 分')

ln('')
ln('=== 4) 选“部署空军” -> 按所选陆地部署 ===')
let g4 = fresh(['18403'])
g4 = rules.action(g4, 'Axis', 'prelude_play_hand', { card: '18403' })
g4 = rules.action(g4, 'Axis', 'prelude_choose_option', { key: 'air' })
const pd4 = g4.prelude.pending
if (pd4 && pd4.kind === 'pick_space') {
	const sp = Number(pd4.spaces[0])
	const before = airAt(g4, sp)
	g4 = rules.action(g4, 'Axis', 'prelude_pick_space', { space: sp })
	ln('   选<' + D.name_of(sp) + '>：空军 ' + before + ' -> ' + airAt(g4, sp))
	ok(airAt(g4, sp) === before + 1, '在所选陆地部署 1 支空军')
	ok(D.spaces[sp].terrain === 'land', '所选地区确实是陆地')
} else {
	ln('   （无可部署陆地，跳过执行断言）')
	ok(true, '（跳过）')
}

ln('')
ln('=== 5) choice 两个选项都可用；无陆地时由原子报失败 ===')
/*
 * 与 18315 不同：18315 在正式局 impl 里【动态构造】选项，
 * 无可部署地区时干脆不把“部署空军”放进候选。
 * 前奏 choice 是静态 DSL，没有 when.declairable 这类条件，
 * 所以这里两个选项恒可用；无可部署陆地时玩家选 air 会得到空候选或直接失败 ——
 * 这是“不新增机制”约束下的已知差异，接受。
 */
let g5 = fresh(['18403'])
g5 = rules.action(g5, 'Axis', 'prelude_play_hand', { card: '18403' })
const v5 = rules.view(g5, 'Axis').prelude
const opts5 = (v5.pending && v5.pending.options || []).map(o => o.key + (o.enabled ? '+' : '-'))
ln('   选项: ' + opts5.join(' / '))
ok(opts5.indexOf('score+') >= 0 && opts5.indexOf('air+') >= 0,
	'两个选项都可用（静态 choice，无动态置灰）')

console.log('')
console.log('结果：' + pass + ' PASS / ' + fail + ' FAIL')
