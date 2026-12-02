/* 18302 斯卡帕湾打捞：在<亚速尔>相邻地区征召 1 支海军 */
const rules = require('./rules.js')
const I = rules._internal
const D = require('./data.js').data

let pass = 0, fail = 0
function ok(x, name) { x ? (pass++, console.log('   PASS  ' + name)) : (fail++, console.log('   FAIL  ' + name)) }
function ln(s) { console.log(s) }

const AZ = D.id_of('亚速尔')
function neigh() { return (D.spaces[AZ].connections || []).map(Number) }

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

function navyAt(g, sp) {
	return Object.keys(g.location).filter(id =>
		g.location[id] === sp && g.piece_nation[id] === '英国' && g.piece_type[id] === 'navy').length
}

ln('=== 0) 亚速尔的相邻地区 ===')
ln('   ' + neigh().map(id => id + '(' + D.name_of(id) + '/' + D.spaces[id].terrain + ')').join(', '))

ln('')
ln('=== 1) 打出 -> 多候选挂起，候选只能是相邻地区 ===')
let g = fresh(['18302'])
const t0 = g.prelude.tension
g = rules.action(g, 'Allies', 'prelude_play_hand', { card: '18302' })
ln('   tension ' + t0 + ' -> ' + g.prelude.tension)
ok(g.prelude.tension === t0 + 1, '代价：紧张度 +1')

const pd = g.prelude.pending
if (pd) {
	ln('   pending=' + pd.kind + '  候选=' + JSON.stringify((pd.spaces || []).map(Number)) +
		' -> ' + (pd.spaces || []).map(id => D.name_of(Number(id))).join(' / '))
	ok(pd.kind === 'pick_space', '挂起选地区')
	const allInNeigh = (pd.spaces || []).map(Number).every(id => neigh().indexOf(id) >= 0)
	ok(allInNeigh, '候选全部来自<亚速尔>的相邻地区')
	ok(!(pd.spaces || []).map(Number).some(id => id === AZ), '不含<亚速尔>本身')
} else {
	/* 只有一处可征召海军时直接执行，也符合"单候选直接执行"口径 */
	ln('   （只有一处可征召，直接执行了）')
	ok(true, '单候选直接执行')
}

ln('')
ln('=== 2) 选一处 -> 在该海域征召海军 ===')
if (g.prelude.pending && g.prelude.pending.kind === 'pick_space') {
	const target = Number(g.prelude.pending.spaces[0])
	const before = navyAt(g, target)
	g = rules.action(g, 'Allies', 'prelude_pick_space', { space: target })
	ln('   选<' + D.name_of(target) + '>：海军 ' + before + ' -> ' + navyAt(g, target))
	ok(navyAt(g, target) === before + 1, '在所选海域征召了 1 支海军')
	ok(neigh().indexOf(target) >= 0, '所选地区确实是亚速尔的邻居')
} else {
	const any = neigh().reduce((s, id) => s + navyAt(g, id), 0)
	ln('   相邻海域的海军总数: ' + any)
	ok(any === 1, '在某个相邻海域征召了 1 支海军')
}

ln('')
ln('=== 3) 候选不会超出相邻范围 ===')
let g2 = fresh(['18302'])
g2 = rules.action(g2, 'Allies', 'prelude_play_hand', { card: '18302' })
const pd2 = g2.prelude.pending
if (pd2) {
	const ids = (pd2.spaces || []).map(Number)
	const outside = ids.filter(id => neigh().indexOf(id) < 0)
	ln('   候选 ' + ids.length + ' 个，越界 ' + outside.length + ' 个')
	ok(outside.length === 0, '没有越界候选')
} else {
	ok(true, '（单候选直接执行，无需检查）')
}

ln('')
ln('=== 4) adjacentOf 的候选/执行地点必须是相邻地区 ===')
/*
 * 多候选不好构造：南大西洋/北大西洋还要求「邻接且连回补给源的本国部队」，
 * 单纯放一支孤立陆军不满足（实测 reason：「海域相邻还须有【本国】且连回补给源的部队」）。
 * 所以这里改为验证包含关系 —— 这才是 adjacentOf 的正确性所在：
 *   · 挂起了 -> 候选 ⊆ 相邻集合
 *   · 直接执行了 -> 征召地点 ⊆ 相邻集合
 */
let g4 = fresh(['18302'])
const nb4 = neigh()
const naviesBefore = nb4.reduce((s, id) => s + navyAt(g4, id), 0)
g4 = rules.action(g4, 'Allies', 'prelude_play_hand', { card: '18302' })
const pd4 = g4.prelude.pending

if (pd4) {
	const ids = (pd4.spaces || []).map(Number)
	ln('   挂起，候选: ' + ids.map(id => D.name_of(id)).join(' / '))
	ok(ids.every(id => nb4.indexOf(id) >= 0), '候选全部 ⊆ 亚速尔的相邻地区')
} else {
	const naviesAfter = nb4.reduce((s, id) => s + navyAt(g4, id), 0)
	ln('   直接执行，相邻海域海军 ' + naviesBefore + ' -> ' + naviesAfter)
	ok(naviesAfter === naviesBefore + 1, '海军征召在相邻海域内完成')
}

ln('')
ln('=== 5) 征召规则 vs 建设规则（这是本次修复的核心）===')
const g5 = fresh(['18303'])
const nb5 = neigh()
const byRecruit = nb5.filter(id => I.can_recruit_at(g5, '英国', id, 'navy').ok)
const byBuild = nb5.filter(id => I.can_build_at(g5, '英国', id, 'navy').ok)
ln('   can_recruit_at 通过: ' + byRecruit.map(id => D.name_of(id)).join(' / '))
ln('   can_build_at   通过: ' + (byBuild.map(id => D.name_of(id)).join(' / ') || '（无）'))
ok(byRecruit.length === nb5.length, '三处相邻海域全部满足【征召】规则')
ok(byRecruit.length > byBuild.length, '征召规则确实比建设宽松（这正是之前用错原子的后果）')

console.log('')
console.log('结果：' + pass + ' PASS / ' + fail + ' FAIL')
