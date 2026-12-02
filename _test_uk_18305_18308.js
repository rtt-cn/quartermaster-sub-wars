/* 18305 意大利煤炭禁运（持续：T1 意大利战斗失3分）/ 18308 法国殖民地基地（持续：补给光环） */
const rules = require('./rules.js')
const I = rules._internal
const D = require('./data.js').data

let pass = 0, fail = 0
function ok(x, name) { x ? (pass++, console.log('   PASS  ' + name)) : (fail++, console.log('   FAIL  ' + name)) }
function ln(s) { console.log(s) }

const SAF = D.id_of('非洲南部')
const EAST = D.id_of('东欧')

function fresh(hand) {
	let g = rules.setup(20261127, 'Episode 2', {})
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

/* ---------------- 18308 ---------------- */
ln('=== 18308 法国殖民地基地：seg2 持续补给光环 ===')
let g = fresh(['18308'])
const supBefore = I.supply_aura_covers(g, '英国', 'army', SAF)
ln('   施放前 <非洲南部>英国陆军补给豁免: ' + supBefore)
ok(supBefore === false, '施放前没有豁免')

g = rules.action(g, 'Allies', 'prelude_play_hand', { card: '18308' })
/* seg1 会挂起选执行国 */
if (g.prelude.pending && g.prelude.pending.kind === 'pick_nation') {
	g = rules.action(g, 'Allies', 'prelude_pick_nation', { nation: '英国' })
}
if (g.prelude.resolving && g.prelude.resolving.stage === 'seg1_done') {
	g = rules.action(g, 'Allies', 'prelude_end_seg1', {})
}
const v = rules.view(g, 'Allies').prelude
ln('   seg2 询问: ' + (v.pending && v.pending.kind))
ok(v.pending && v.pending.kind === 'choice', '询问第二段')

const s0 = g.score.allies || 0
g = rules.action(g, 'Allies', 'prelude_choose_option', { key: 'yes' })
ln('   分数 ' + s0 + ' -> ' + (g.score.allies || 0))
ok((g.score.allies || 0) === s0 - 2, 'seg2 代价：失去 2 分')

ln('')
ln('   supply_aura:')
ln('     ' + JSON.stringify(g.status_aura && { imm: g.status_aura.supply_immune, scope: g.status_aura.supply_immune_scope }))
ok(g.status_aura && g.status_aura.supply_immune['英国'] === true, '英国已豁免补给')
ok(g.status_aura && g.status_aura.supply_immune['法国'] === true, '法国已豁免补给')

ln('')
ln('   豁免范围校验:')
const cases = [
	['英国', 'army', SAF, true, '<非洲南部>英国陆军 -> 豁免'],
	['法国', 'army', SAF, true, '<非洲南部>法国陆军 -> 豁免'],
	['英国', 'army', EAST, false, '<东欧>英国陆军 -> 不豁免（地区限定）'],
	['英国', 'navy', SAF, false, '<非洲南部>英国海军 -> 不豁免（兵种限定）'],
	['德国', 'army', SAF, false, '<非洲南部>德国陆军 -> 不豁免（国家限定）'],
]
for (const [nm, tp, sp, want, desc] of cases) {
	const got = I.supply_aura_covers(g, nm, tp, sp)
	ok(got === want, desc)
}

/* ---------------- 18305 ---------------- */
ln('')
ln('=== 18305 意大利煤炭禁运：seg1 标记 ===')
let g2 = fresh(['18305'])
const t0 = g2.prelude.tension
g2 = rules.action(g2, 'Allies', 'prelude_play_hand', { card: '18305' })
ln('   tension ' + t0 + ' -> ' + g2.prelude.tension)
ok(g2.prelude.tension === t0 + 1, 'seg1 代价：紧张度 +1')

const o = (g2.ongoing || {})['18305']
ln('   ongoing[18305] = ' + JSON.stringify(o))
ok(!!o, '写入了 ongoing 标记')
ok(o && o.target === '意大利', '目标 = 意大利')
ok(o && o.untilTurn === 1, '有效期 = 第 1 回合')

ln('')
ln('=== T1 意大利发起战斗 -> 轴心 -3 ===')
g2.turn = 1
const ax0 = g2.score.axis || 0
I.request_responses(g2, 'battle', { nation: '意大利', space: EAST, kind: 'land' })
const ax1 = g2.score.axis || 0
ln('   轴心分 ' + ax0 + ' -> ' + ax1)
ok(ax1 === ax0 - 3, '意大利战斗后失 3 分')
ok(g2.log.some(x => String(x).indexOf('意大利煤炭禁运') >= 0), '日志写明原因')

ln('')
ln('   === kind（陆战/海战）与发起兵种（陆军/海军）是两个独立维度 ===')
/*
 * 规则（resolve_basic_card 注释原文）：
 *   发起陆战：目标须为陆地；发起单位可为本国陆军或海军（海军发起 = 两栖登陆）
 *   发起海战：目标须为海域；发起单位可为本国陆军或海军（陆军发起 = 岸防炮击）
 * 所以钩子不能按 kind 或兵种过滤 —— battle ctx 里也只有 nation/space/kind/victimNation，
 * 根本没有 piece_type 字段。下面四种组合逐一验证。
 */
const SEA1 = D.id_of('北海')

const axSea = g2.score.axis || 0
I.request_responses(g2, 'battle', { nation: '意大利', space: SEA1, kind: 'sea' })
ln('   海军发起海战: 轴心分 ' + axSea + ' -> ' + (g2.score.axis || 0))
ok((g2.score.axis || 0) === axSea - 3, '发起海战同样失 3 分')

const axAmp = g2.score.axis || 0
I.request_responses(g2, 'battle', { nation: '意大利', space: EAST, kind: 'land', piece: 'pIT_NAVY' })
ln('   海军发起陆战(两栖): 轴心分 ' + axAmp + ' -> ' + (g2.score.axis || 0))
ok((g2.score.axis || 0) === axAmp - 3, '海军发起陆战同样失 3 分')

const axGun = g2.score.axis || 0
I.request_responses(g2, 'battle', { nation: '意大利', space: SEA1, kind: 'sea', piece: 'pIT_ARMY' })
ln('   陆军发起海战(岸防炮击): 轴心分 ' + axGun + ' -> ' + (g2.score.axis || 0))
ok((g2.score.axis || 0) === axGun - 3, '陆军发起海战同样失 3 分')

ln('')
ln('   === 只认【发起方】，不认参战方 ===')
const axEmpty = g2.score.axis || 0
I.request_responses(g2, 'battle', {
	nation: '意大利', space: EAST, kind: 'land',
	victimNation: null, result: { empty: true },
})
ln('   空打(无守军): 轴心分 ' + axEmpty + ' -> ' + (g2.score.axis || 0))
ok((g2.score.axis || 0) === axEmpty - 3, '空打也算发起战斗（照样失分）')

const axDef = g2.score.axis || 0
I.request_responses(g2, 'battle', {
	nation: '德国', space: EAST, kind: 'land', victimNation: '意大利',
})
ln('   意大利只是防守方: 轴心分 ' + axDef + ' -> ' + (g2.score.axis || 0))
ok((g2.score.axis || 0) === axDef, '【核心】意大利被动挨打不扣分')

ln('')
ln('   再次战斗 -> 再扣 3（整个 T1 有效，不是一次性）')
const ax2 = g2.score.axis || 0
I.request_responses(g2, 'battle', { nation: '意大利', space: EAST, kind: 'land' })
ln('   轴心分 ' + ax2 + ' -> ' + (g2.score.axis || 0))
ok((g2.score.axis || 0) === ax2 - 3, '每次战斗都扣')

ln('')
ln('   其他国家发起战斗 -> 不扣')
const ax3 = g2.score.axis || 0
I.request_responses(g2, 'battle', { nation: '德国', space: EAST, kind: 'land' })
ln('   轴心分 ' + ax3 + ' -> ' + (g2.score.axis || 0))
ok((g2.score.axis || 0) === ax3, '非目标国不扣')

ln('')
ln('   T2 意大利战斗 -> 不扣（只限第1回合）')
g2.turn = 2
const ax4 = g2.score.axis || 0
I.request_responses(g2, 'battle', { nation: '意大利', space: EAST, kind: 'land' })
ln('   轴心分 ' + ax4 + ' -> ' + (g2.score.axis || 0))
ok((g2.score.axis || 0) === ax4, '过了第 1 回合不再扣')

ln('')
ln('=== 18305 seg2：意大利损耗 2 张前奏牌 ===')
let g3 = fresh(['18305'])
g3 = rules.action(g3, 'Allies', 'prelude_play_hand', { card: '18305' })
if (g3.prelude.resolving && g3.prelude.resolving.stage === 'seg1_done') {
	g3 = rules.action(g3, 'Allies', 'prelude_end_seg1', {})
}
const itDeck0 = (g3.prelude.decks['意大利'] || []).length
const ukDeck0 = (g3.prelude.decks['英国'] || []).length
const s3 = g3.score.allies || 0
g3 = rules.action(g3, 'Allies', 'prelude_choose_option', { key: 'yes' })
ln('   意大利前奏牌堆 ' + itDeck0 + ' -> ' + (g3.prelude.decks['意大利'] || []).length)
ln('   英国前奏牌堆 ' + ukDeck0 + ' -> ' + (g3.prelude.decks['英国'] || []).length)
ok((g3.score.allies || 0) === s3 - 2, 'seg2 代价：失去 2 分')
ok((g3.prelude.decks['意大利'] || []).length === itDeck0 - 2, '意大利损耗 2 张')
ok((g3.prelude.decks['英国'] || []).length === ukDeck0, '英国自己不受影响（targets 限定生效）')

console.log('')
console.log('结果：' + pass + ' PASS / ' + fail + ' FAIL')
