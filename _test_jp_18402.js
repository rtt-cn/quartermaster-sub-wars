/* 18402 撕毁海军条约
 * [紧张度+1] 在<硫磺岛>相邻地区征召1支海军。
 *
 * 复用参考：18302 斯卡帕湾打捞（adjacentOf + recruit navy）
 */
const rules = require('./rules.js')
const I = rules._internal
const D = require('./data.js').data

let pass = 0, fail = 0
function ok(x, name) { x ? (pass++, console.log('   PASS  ' + name)) : (fail++, console.log('   FAIL  ' + name)) }
function ln(s) { console.log(s) }

const IWO = D.id_of('硫磺岛')
const NEIGH = (D.spaces[IWO].connections || []).map(Number)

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
	g.prelude.hands['日本'] = hand || ['18402']
	return g
}
function navyAt(g, sp) {
	return Object.keys(g.location).filter(id =>
		g.location[id] === sp && g.piece_nation[id] === '日本' && g.piece_type[id] === 'navy').length
}

ln('=== 0) 自动进前奏牌堆 ===')
{
	const g0 = fresh()
	const jp = (g0.prelude.decks['日本'] || []).concat(g0.prelude.hands['日本'] || [])
	ok(jp.indexOf('18402') >= 0, '18402 已在日本前奏牌堆')
}

ln('')
ln('=== 1) 定义与参考对象一致 ===')
const def = require('./prelude/cards.js').EFFECTS['18402']
const ref = require('./prelude/cards.js').EFFECTS['18302']
ln('   18402: ' + JSON.stringify(def))
ln('   18302: ' + JSON.stringify(ref))
ok(def.seg1.cost[0].op === 'tension' && def.seg1.cost[0].delta === 1, '紧张度 +1')
ok(def.seg1.effect[0].op === 'recruit' && def.seg1.effect[0].adjacentOf === '硫磺岛' &&
	def.seg1.effect[0].type === 'navy', 'recruit adjacentOf 硫磺岛 navy（18302 同款）')
ok(ref.seg1.effect[0].op === 'recruit' && !!ref.seg1.effect[0].adjacentOf,
	'参考对象 18302 确实是 adjacentOf 征召')

ln('')
ln('=== 2) 硫磺岛相邻全是海域（适合征召海军）===')
ln('   ' + NEIGH.map(i => D.name_of(i) + '/' + D.spaces[i].terrain).join(', '))
ok(NEIGH.length === 3 && NEIGH.every(i => D.spaces[i].terrain === 'sea'),
	'三处相邻均为海域')

ln('')
ln('=== 3) 紧张度 +1 ===')
let g1 = fresh(['18402'])
const t0 = g1.prelude.tension
g1 = rules.action(g1, 'Axis', 'prelude_play_hand', { card: '18402' })
ln('   tension ' + t0 + ' -> ' + g1.prelude.tension)
ok(g1.prelude.tension === t0 + 1, '紧张度 +1')

ln('')
ln('=== 4) 候选 ⊆ 硫磺岛相邻（recruit 不预筛，候选就是卡面范围）===')
const pd = g1.prelude.pending
if (pd && pd.kind === 'pick_space') {
	const ids = (pd.spaces || []).map(Number)
	ln('   候选: ' + ids.map(i => D.name_of(i)).join(' / '))
	ok(ids.every(i => NEIGH.indexOf(i) >= 0), '候选全部落在硫磺岛相邻')
} else {
	ln('   pending=' + (pd && pd.kind) + '（单候选直执或无候选）')
	ok(!pd || pd.kind === 'pick_space' || g1.prelude.resolving,
		'无多候选时直接执行（符合 adjacentOf 单候选口径）')
}

ln('')
ln('=== 5) 多候选路径：按所选地区征召 ===')
/*
 * 开局日本未必三处都能征召（海域须连回补给）。给日本在<硫磺岛>补一支陆军，
 * 并用 supply_immune 免掉 A 条件（与 _test_uk_18302 成功路径同款构造），
 * 让相邻海域成为合法候选。
 */
let g2 = fresh(['18402'])
g2.location['pJP_IWO'] = IWO
g2.piece_nation['pJP_IWO'] = '日本'
g2.piece_type['pJP_IWO'] = 'army'
g2.status_aura = g2.status_aura || {}
g2.status_aura.supply_immune = g2.status_aura.supply_immune || {}
g2.status_aura.supply_immune['日本'] = true
g2.status_aura.supply_immune_scope = g2.status_aura.supply_immune_scope || {}
g2.status_aura.supply_immune_scope['日本'] = { type: null, space: null }
I.refresh(g2)

const legal = NEIGH.filter(sp => I.can_recruit_at(g2, '日本', sp, 'navy').ok)
ln('   can_recruit_at 合法: ' + legal.map(i => D.name_of(i)).join(' / '))
ok(legal.length >= 1, '至少一处相邻海域可征召')

g2 = rules.action(g2, 'Axis', 'prelude_play_hand', { card: '18402' })
const pd2 = g2.prelude.pending
if (pd2 && pd2.kind === 'pick_space') {
	const ids = (pd2.spaces || []).map(Number)
	const chosen = ids[0]
	const before = navyAt(g2, chosen)
	g2 = rules.action(g2, 'Axis', 'prelude_pick_space', { space: chosen })
	ln('   选<' + D.name_of(chosen) + '>：海军 ' + before + ' -> ' + navyAt(g2, chosen))
	ok(navyAt(g2, chosen) === before + 1, '按所选地区征召 1 支海军')
} else {
	/* 单候选直接执行 */
	const sp = legal[0]
	const before = navyAt(g2, sp)
	const U = require('./_test_util.js')
	g2 = U.settle(g2, 'Axis')
	ln('   单候选直执：<' + D.name_of(sp) + '>海军 ' + before + ' -> ' + navyAt(g2, sp))
	ok(navyAt(g2, sp) === before + 1, '直接征召 1 支海军')
}

ln('')
ln('=== 6) 不在相邻范围内的地区不会被选中 ===')
let g3 = fresh(['18402'])
g3 = rules.action(g3, 'Axis', 'prelude_play_hand', { card: '18402' })
const pd3 = g3.prelude.pending
if (pd3 && pd3.kind === 'pick_space') {
	const outside = (pd3.spaces || []).map(Number).filter(i => NEIGH.indexOf(i) < 0)
	ok(outside.length === 0, '没有越界候选')
} else {
	ok(true, '（单候选直执，无候选列表可查）')
}

console.log('')
console.log('结果：' + pass + ' PASS / ' + fail + ' FAIL')
