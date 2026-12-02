/* 回归：军备卡在 guard（保护窗口）发动时必须先弃 1 张手牌
 *
 * bug（game 14）：英国发动《哈肯贝格堡》保护法国陆军，
 * 日志只有「【军备】英国 发动《哈肯贝格堡》…」，没有「弃置 1 张手牌」。
 * 根因：guard_card_candidates 里响应区军备卡 cost:0（客户端不弹弃牌框），
 *       resolve_battle 的 guard 分支也没调 charge_armament_cost。
 *
 * 参考对象：charge_armament_cost（trigger_response 路径的统一定价）
 */
const r = require('./rules.js')
const I = r._internal
const D = require('./data.js').data

let pass = 0, fail = 0
function ok(x, name) { x ? (pass++, console.log('   PASS  ' + name)) : (fail++, console.log('   FAIL  ' + name)) }
function ln(s) { console.log(s) }

function setup(cardId, ownerSide, ownerNation) {
	let g = r.setup(20261127, 'Standard', {})
	for (let k = 0; k < 6; k++) {
		const n = g.current_nation
		const h = (g.hands[n] || []).slice(0, 3)
		g = r.action(g, g.active, 'opening_discard', { cards: h })
	}
	const WE = D.id_of('西欧')
	const land = (D.spaces[WE].connections || []).map(Number).find(i => D.spaces[i].terrain === 'land')
	g.location['victim'] = WE; g.piece_nation['victim'] = '法国'; g.piece_type['victim'] = 'army'
	g.location['atk'] = land; g.piece_nation['atk'] = '德国'; g.piece_type['atk'] = 'army'
	g.table_responses = [{ card_id: cardId, card_face: cardId, owner_side: ownerSide, nation: ownerNation }]
	I.refresh(g)
	g.turn_phase = 'card'; g.current_nation = '德国'; g.active = 'Axis'
	return { g, sp: WE }
}

ln('=== 1) guard 候选：军备卡标 cost:1（客户端据此弹弃牌框）===')
{
	const { g, sp } = setup('18317', 'allies', '英国')
	I.do_battle(g, '德国', sp, null, 'land', { from: 'atk' })
	const gc = (g.pending_battle.guard_cards || []).find(x => String(x.card_id) === '18317')
	ln('   guard card: ' + JSON.stringify(gc))
	ok(gc && gc.cost === 1, '【核心】cost=1')
	ok(gc && gc.discard_nation === '英国', 'discard_nation=英国（持卡国）')
}

ln('')
ln('=== 2) 没指定弃牌 -> 拒绝发动，挂起保留 ===')
{
	const { g, sp } = setup('18317', 'allies', '英国')
	I.do_battle(g, '德国', sp, null, 'land', { from: 'atk' })
	const l0 = g.log.length
	const g2 = r.action(g, 'Allies', 'resolve_battle', { guard: '18317' })
	ln('   日志: ' + JSON.stringify(g2.log.slice(l0)))
	ok(g2.log.slice(l0).some(x => String(x).indexOf('需先选择弃置 1 张手牌') >= 0),
		'拒绝原因清楚')
	ok(g2.pending_battle && g2.pending_battle.stage === 'guard', '挂起保留（可重选）')
	ok((g2.table_responses || []).some(x => String(x.card_id) === '18317'), '卡还在响应区')
}

ln('')
ln('=== 3) 指定弃 1 张 -> 成功发动，手牌-1 弃牌堆+1，保护生效 ===')
{
	const { g, sp } = setup('18317', 'allies', '英国')
	const ukHand0 = (g.hands['英国'] || []).length
	const ukDisc0 = (g.discard['英国'] || []).length
	const drop = g.hands['英国'][0]
	I.do_battle(g, '德国', sp, null, 'land', { from: 'atk' })
	const l0 = g.log.length
	const g2 = r.action(g, 'Allies', 'resolve_battle', { guard: '18317', drop: [drop] })
	const logs = g2.log.slice(l0).map(String)
	ln('   日志: ' + JSON.stringify(logs.slice(0, 5)))
	ln('   英国手牌 ' + ukHand0 + '->' + (g2.hands['英国']||[]).length +
		'  弃牌堆 ' + ukDisc0 + '->' + (g2.discard['英国']||[]).length)
	ok(logs.some(x => x.indexOf('弃置 1 张手牌') >= 0),
		'【核心】日志有弃牌')
	ok((g2.hands['英国'] || []).length === ukHand0 - 1, '【核心】英国手牌 -1')
	/* +2 = 弃的代价牌 + 军备卡用完后自己进弃牌堆 */
ok((g2.discard['英国'] || []).length === ukDisc0 + 2, '弃牌堆 +2（代价牌+军备卡）')
	ok((g2.discard['英国'] || []).indexOf(drop) >= 0, '弃的就是玩家指定的那张')
	ok(g2.location['victim'] === sp, '法国陆军仍受保护')
}

ln('')
ln('=== 4) 手牌 0 -> 自动改损耗牌库 1（charge_armament_cost 口径）===')
{
	const { g, sp } = setup('18317', 'allies', '英国')
	g.hands['英国'] = []
	I.refresh(g)
	I.do_battle(g, '德国', sp, null, 'land', { from: 'atk' })
	const l0 = g.log.length
	const g2 = r.action(g, 'Allies', 'resolve_battle', { guard: '18317', drop: [] })
	const logs = g2.log.slice(l0).map(String)
	ln('   日志: ' + JSON.stringify(logs.slice(0, 5)))
	ok(logs.some(x => x.indexOf('无手牌可弃，改为损耗牌库') >= 0),
		'【核心】无手牌改损耗')
	ok(g2.location['victim'] === sp, '保护仍生效')
}

ln('')
ln('=== 5) 手牌响应卡（15410 武士道）不走 charge_armament_cost，不重复扣牌 ===')
{
	/* 15410 是手牌 EFFECT，candidates.src='hand'，cost 由 entry.cost（弃1响应牌）处理 */
	const { g, sp } = setup(null, null, null)
	g.piece_nation['victim'] = '日本'
	g.hands['日本'] = ['15410#901', '15401#902']
	g.table_responses = []
	I.refresh(g)
	/* guard 候选应来自手牌 armed */
	resCheck: {
		const gc = I.guard_card_candidates(g, 'victim', 'atk', sp, 'land')
		ln('   hand guard 候选: ' + JSON.stringify(gc.map(x => x.card_id + '/' + x.src + '/cost' + x.cost)))
		const w = gc.find(x => String(x.card_id).indexOf('15410') >= 0)
		ok(!w || w.src === 'hand', '武士道走手牌路径（另有代价语义）')
	}
}

console.log('')
console.log('结果：' + pass + ' PASS / ' + fail + ' FAIL')
