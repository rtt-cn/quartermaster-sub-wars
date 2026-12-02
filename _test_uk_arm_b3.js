/* 英国军备批次 3：18317 哈肯贝格堡 / 18319 总参二局 */
const rules = require('./rules.js')
const I = rules._internal
const D = require('./data.js').data
const C = require('./cards.js')

let pass = 0, fail = 0
function ok(x, name) { x ? (pass++, console.log('   PASS  ' + name)) : (fail++, console.log('   FAIL  ' + name)) }
function ln(s) { console.log(s) }

const WE = D.id_of('西欧')
const EE = D.id_of('东欧')

function fresh() {
	let g = rules.setup(20261127, 'Episode 2', {})
	for (let k = 0; k < 6; k++) {
		const n = g.current_nation
		const h = (g.hands[n] || []).slice(0, 3)
		g = rules.action(g, g.active, 'opening_discard', { cards: h })
	}
	return g
}
function addPiece(g, id, sp, nation, type) {
	g.location[id] = sp
	g.piece_nation[id] = nation
	g.piece_type[id] = type
}

ln('=== 0) 自动进前奏牌堆 ===')
const g0 = fresh()
const ukDeck = (g0.prelude.decks['英国'] || []).concat(g0.prelude.hands['英国'] || [])
const ukArm = ukDeck.filter(id => {
	const c = C.CARD_BY_ID[String(id).split('#')[0]]
	return c && c.type === 'ARMAMENT'
}).sort()
ln('   英国前奏牌堆 ' + ukDeck.length + ' 张，军备卡 ' + ukArm.length + ' 张: ' + ukArm.join(', '))
ok(ukArm.indexOf('18317') >= 0 && ukArm.indexOf('18319') >= 0, '18317 / 18319 都已收录')

/* ---------------- 18317 ---------------- */
ln('')
ln('=== 18317 哈肯贝格堡：触发条件 ===')
const f17 = I.RESPONSE_EFFECTS['18317'].trigger.filter
let g1 = fresh()
addPiece(g1, 'pFR_WE', WE, '法国', 'army')
I.refresh(g1)

const mk = (sp, nation, type, kind) => ({ space: sp, piece: 'pFR_WE', piece_nation: nation, piece_type: type, kind: kind || 'land' })
ln('   西欧法国陆军被陆战攻击: ' + f17(g1, mk(WE, '法国', 'army'), 'allies'))
ok(f17(g1, mk(WE, '法国', 'army'), 'allies') === true, '命中')

ln('   海战: ' + f17(g1, mk(WE, '法国', 'army', 'sea'), 'allies'))
ok(f17(g1, mk(WE, '法国', 'army', 'sea'), 'allies') === false, '海战不触发')

addPiece(g1, 'pFR_EE', EE, '法国', 'army')
I.refresh(g1)
const mkEE = (sp) => ({ space: sp, piece: 'pFR_EE', piece_nation: '法国', piece_type: 'army', kind: 'land' })
ln('   东欧法国陆军被攻击: ' + f17(g1, mkEE(EE), 'allies'))
ok(f17(g1, mkEE(EE), 'allies') === false, '不在<西欧>不触发')

addPiece(g1, 'pUK_WE', WE, '英国', 'army')
I.refresh(g1)
const mkUK = () => ({ space: WE, piece: 'pUK_WE', piece_nation: '英国', piece_type: 'army', kind: 'land' })
ln('   西欧英国陆军被攻击: ' + f17(g1, mkUK(), 'allies'))
ok(f17(g1, mkUK(), 'allies') === false, '不是法国陆军不触发')

ln('   轴心视角: ' + f17(g1, mk(WE, '法国', 'army'), 'axis'))
ok(f17(g1, mk(WE, '法国', 'army'), 'axis') === false, '轴心视角不触发')

ln('')
ln('=== 18317 效果：注册 battleOnly 保护 ===')
let g2 = fresh()
addPiece(g2, 'pFR_WE2', WE, '法国', 'army')
I.refresh(g2)
const r17 = I.RESPONSE_EFFECT_IMPL['18317'](g2, 'allies', { piece: 'pFR_WE2', space: WE })
ln('   ' + JSON.stringify(r17))
const mods = (g2.modifiers || []).filter(m => m.key === 'protect')
ln('   protect 修饰器: ' + JSON.stringify(mods))
ok(r17 && r17.ok === true, '执行成功')
ok(mods.length === 1, '注册了 1 条 protect')
ok(mods[0] && mods[0].battleOnly === true, 'battleOnly = true（仅本次战斗）')
ok(mods[0] && mods[0].nation === '法国', '作用于法国')

/* ---------------- 18319 ---------------- */
ln('')
ln('=== 18319 总参二局：触发条件 ===')
const f19 = I.RESPONSE_EFFECTS['18319'].trigger.filter
let g3 = fresh()
const ctx19 = { piece: 'pUK_EE', piece_nation: '英国', piece_type: 'army', space: EE }
ln('   东欧英国陆军被移除: ' + f19(g3, ctx19, 'allies'))
ok(f19(g3, ctx19, 'allies') === true, '命中')

ln('   西欧英国陆军被移除: ' + f19(g3, Object.assign({}, ctx19, { space: WE }), 'allies'))
ok(f19(g3, Object.assign({}, ctx19, { space: WE }), 'allies') === false, '不在<东欧>不触发')

ln('   东欧法国陆军被移除: ' + f19(g3, Object.assign({}, ctx19, { piece_nation: '法国' }), 'allies'))
ok(f19(g3, Object.assign({}, ctx19, { piece_nation: '法国' }), 'allies') === false, '不是英国陆军不触发')

ln('   东欧英国海军被移除: ' + f19(g3, Object.assign({}, ctx19, { piece_type: 'navy' }), 'allies'))
ok(f19(g3, Object.assign({}, ctx19, { piece_type: 'navy' }), 'allies') === false, '不是陆军不触发')

ln('')
ln('=== 18319 效果：还原 + 本回合保护 ===')
let g4 = fresh()
/* 模拟"已被移除"：location 里没有这支部队了 */
const ctx19b = { piece: 'pUK_EE2', piece_nation: '英国', piece_type: 'army', space: EE }
g4.location['pUK_EE2'] = null
I.refresh(g4)
const r19 = I.RESPONSE_EFFECT_IMPL['18319'](g4, 'allies', ctx19b)
ln('   ' + JSON.stringify(r19))
ln('   还原后 location: ' + JSON.stringify(g4.location['pUK_EE2']))
const mods19 = (g4.modifiers || []).filter(m => m.key === 'protect')
ln('   protect: ' + JSON.stringify(mods19))
ok(r19 && r19.ok === true, '执行成功')
ok(Number(g4.location['pUK_EE2']) === Number(EE), '部队被还原到<东欧>')
ok(mods19.length === 1 && mods19[0].nation === '英国', '注册了英国的 protect')
ok(!mods19[0].battleOnly, '不是 battleOnly（卡面是「本回合内」）')

ln('')
ln('=== 走哪条链路：piece_attacked -> guard，piece_removed -> fire_trigger ===')
let g5 = fresh()
/*
 * piece_attacked 在 rules 里【没有 fire_trigger 派发点】——它只用于
 * armed.when 与 guard_card_candidates（战斗前挂起、问玩家、再重放战斗）。
 * 所以 18317 必须靠 suspend:true 进保护候选，不能用 fire_trigger 验证。
 */
addPiece(g5, 'pFR_WEG', WE, '法国', 'army')
I.refresh(g5)
g5.table_responses = [
	{ card_id: '18317', card_face: '18317', owner_side: 'allies', nation: '英国' },
	{ card_id: '18319', card_face: '18319', owner_side: 'allies', nation: '英国' },
]
const gc = I.guard_card_candidates(g5, 'pFR_WEG', 'pATK', WE, 'land')
ln('   guard 候选 ' + gc.length + ' 张: ' + gc.map(x => x.card_id + '(' + x.name + '/' + (x.src || 'hand') + ')').join(' / '))
ok(gc.length === 1, '只有 suspend 的卡进保护候选')
ok(gc[0] && String(gc[0].card_id) === '18317', '就是哈肯贝格堡')
ok(gc[0].src === 'response', '来源标记 = response')

const hRemoved = I.fire_trigger(g5, 'piece_removed', { space: EE, piece_nation: '英国', piece_type: 'army' })
ln('   piece_removed 命中: ' + hRemoved.map(h => h.card_id).join(', ') + '（应为 18319）')
ok(hRemoved.length === 1 && hRemoved[0].card_id === '18319', '18319 走 fire_trigger')
ok(!hRemoved.some(h => String(h.card_id) === '18317'), '18317 不会出现在 piece_removed')

console.log('')
console.log('结果：' + pass + ' PASS / ' + fail + ' FAIL')
