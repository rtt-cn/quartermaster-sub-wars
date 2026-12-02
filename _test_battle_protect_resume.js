/* 回归：battleOnly 保护在【多次挂起重放】后仍然有效
 *
 * bug（game 14）：18317 哈肯贝格堡 guard 发动后注册 battleOnly protect，
 * 战斗进入 defend（空军代受）阶段再重放时，opt 漏了 resume:true，
 * do_battle 开头把 protect 清掉 -> 法国陆军仍被移除。
 *
 * 参考对象/同类：
 *   18317 哈肯贝格堡（英国保护法国陆军，battleOnly）
 *   14919 西墙（德国保护友方陆军，整回合）
 *   15410 武士道（日本保护陆军，battleOnly，手牌 armed）
 *   云雾 air_no_defend（强迫 defend 阶段表态）
 */
const r = require('./rules.js')
const I = r._internal
const D = require('./data.js').data

let pass = 0, fail = 0
function ok(x, name) { x ? (pass++, console.log('   PASS  ' + name)) : (fail++, console.log('   FAIL  ' + name)) }
function ln(s) { console.log(s) }

function setup(spaceName, victimNat, victimType, atkNat, cardId, ownerSide, ownerNation, withCloud) {
	let g = r.setup(20261127, 'Standard', {})
	for (let k = 0; k < 6; k++) {
		const n = g.current_nation
		const h = (g.hands[n] || []).slice(0, 3)
		g = r.action(g, g.active, 'opening_discard', { cards: h })
	}
	const sp = D.id_of(spaceName)
	const nb = (D.spaces[sp].connections || []).map(Number)
	const land = nb.find(i => D.spaces[i].terrain === 'land')
	g.location['victim'] = sp; g.piece_nation['victim'] = victimNat; g.piece_type['victim'] = victimType
	g.location['atk'] = land; g.piece_nation['atk'] = atkNat; g.piece_type['atk'] = 'army'
	g.table_responses = cardId ? [{ card_id: cardId, card_face: cardId, owner_side: ownerSide, nation: ownerNation }] : []
	if (withCloud) g.modifiers = [{ key: 'air_no_defend', nation: atkNat, untilTurn: g.turn, card: '15213' }]
	I.refresh(g)
	g.turn_phase = 'card'
	g.current_nation = atkNat
	g.active = I.faction_of_nation(atkNat)
	return { g, sp }
}

ln('=== 1) game 14 场景：18317 + 云雾 + 空军代受阶段 ===')
{
	const { g, sp } = setup('西欧', '法国', 'army', '德国', '18317', 'allies', '英国', true)
	/* 同地区放法国空军（触发 defend 阶段） */
	g.location['fr_air'] = sp; g.piece_nation['fr_air'] = '法国'; g.piece_type['fr_air'] = 'air'
	I.refresh(g)

	const res = I.do_battle(g, '德国', sp, null, 'land', { from: 'atk' })
	ok(res && res.guard === true, 'guard 挂起')
	/* 军备卡发动需弃 1 张手牌（cost + drop） */
const _drop17 = (g.hands['英国'] || [])[0]
const g2 = r.action(g, 'Allies', 'resolve_battle',
    { guard: '18317', drop: _drop17 ? [_drop17] : [] })
	ok(g2.pending_battle && g2.pending_battle.stage === 'defend', 'guard 后进入 defend 阶段')
	ok(g2.modifiers.filter(m => m.key === 'protect').length === 1, 'protect 已注册')
	const l0 = g2.log.length
	const g3 = r.action(g2, 'Allies', 'resolve_battle', { defend_air: null })
	ln('   defend 日志: ' + JSON.stringify(g3.log.slice(l0).slice(0, 4)))
	ok(g3.log.slice(l0).some(x => String(x).indexOf('受保护') >= 0),
		'【核心】defend 重放时日志确认保护')
	ok(g3.location['victim'] === sp, '【核心】法国陆军未被移除')
	ln('   fr_air location=' + g3.location['fr_air'] +
       ' pending=' + (g3.pending_battle && g3.pending_battle.stage))
ok(g3.location['fr_air'] != null || !g3.pending_battle, '空军状态与结算一致')
}

ln('')
ln('=== 2) 对照：无空军时 protect 仍有效（已有路径不回归）===')
{
	const { g, sp } = setup('西欧', '法国', 'army', '德国', '18317', 'allies', '英国', false)
	I.do_battle(g, '德国', sp, null, 'land', { from: 'atk' })
	const _drop17b = (g.hands['英国'] || [])[0]
const g2 = r.action(g, 'Allies', 'resolve_battle',
    { guard: '18317', drop: _drop17b ? [_drop17b] : [] })
	ok(g2.location['victim'] === sp, '无空军时法国陆军仍在')
}

ln('')
ln('=== 3) 14919 西墙（整回合 protect，不受 resume 影响但确认不回归）===')
{
	const { g, sp } = setup('德国', '德国', 'army', '苏联', '14919', 'axis', '德国', false)
	I.do_battle(g, '苏联', sp, null, 'land', { from: 'atk' })
	const _drop19 = (g.hands['德国'] || [])[0]
const g2 = r.action(g, 'Axis', 'resolve_battle',
    { guard: '14919', drop: _drop19 ? [_drop19] : [] })
	ok(g2.location['victim'] === sp, '西墙保护生效')
}

console.log('')
console.log('结果：' + pass + ' PASS / ' + fail + ' FAIL')
