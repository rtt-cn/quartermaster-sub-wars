/* 英国军备批次 1：18313 光辉号航空母舰 / 18315 英联邦空军训练计划 */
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
	return g
}

function navyAt(g, sp) {
	return Object.keys(g.location).filter(id =>
		g.location[id] === sp && g.piece_nation[id] === '英国' && g.piece_type[id] === 'navy').length
}
function airAt(g, sp) {
	return Object.keys(g.location).filter(id =>
		g.location[id] === sp && g.piece_nation[id] === '英国' && g.piece_type[id] === 'air').length
}

/* ---------------- 0) 前奏牌堆自动收录 ---------------- */
ln('=== 0) 实现后自动进前奏牌堆 ===')
const g0 = fresh()
const ukDeck = (g0.prelude.decks['英国'] || []).concat(g0.prelude.hands['英国'] || [])
const ukArm = ukDeck.filter(id => {
	const c = require('./cards.js').CARD_BY_ID[String(id).split('#')[0]]
	return c && c.type === 'ARMAMENT'
})
ln('   英国前奏牌堆 ' + ukDeck.length + ' 张，其中军备卡 ' + ukArm.length + ' 张')
ln('   军备: ' + ukArm.join(', '))
/* 数量会随批次增长，这里只按 id 判断，不写死张数 */
ok(ukArm.length >= 2, '已实现的军备卡自动进牌堆（当前 ' + ukArm.length + ' 张）')
ok(ukArm.indexOf('18313') >= 0 && ukArm.indexOf('18315') >= 0, '18313 / 18315 都在牌堆里')

/* ---------------- 1) 触发条件 ---------------- */
ln('')
ln('=== 1) 触发条件：只有英国自己的 play_start ===')
const f13 = I.RESPONSE_EFFECTS['18313'].trigger.filter
const f15 = I.RESPONSE_EFFECTS['18315'].trigger.filter
let g1 = fresh()
ln('   18313 英国回合: ' + f13(g1, { nation: '英国' }, 'allies'))
ln('   18313 德国回合: ' + f13(g1, { nation: '德国' }, 'axis'))
ln('   18313 盟军视角(德国回合): ' + f13(g1, { nation: '德国' }, 'allies'))
ok(f13(g1, { nation: '英国' }, 'allies') === true, '英国回合 -> 触发')
ok(f13(g1, { nation: '德国' }, 'axis') === false, '德国回合 -> 不触发')
ok(f13(g1, { nation: '德国' }, 'allies') === false, '他国回合（即使同阵营）-> 不触发')
ok(f15(g1, { nation: '英国' }, 'allies') === true, '18315 英国回合 -> 触发')

/* ---------------- 2) 18313 第一段：选海域 ---------------- */
ln('')
ln('=== 2) 18313 第一段：返回选海域 ===')
let g2 = fresh()
const r13a = I.RESPONSE_EFFECT_IMPL['18313'](g2, 'allies', { nation: '英国' })
ln('   ' + JSON.stringify(r13a))
ok(r13a && r13a.pending === true, '返回 pending')
ok(r13a.kind === 'space', 'kind = space')
ln('   候选: ' + (r13a.candidates || []).map(c => c.name).join(' / '))
ok((r13a.candidates || []).length > 0, '有候选海域')

/* ---------------- 3) 18313 第二段：建设海军 ---------------- */
ln('')
ln('=== 3) 18313 第二段：在该海域建设 1 支海军 ===')
const sp13 = Number(r13a.candidates[0].id)
const before13 = navyAt(g2, sp13)
const r13b = I.RESPONSE_EFFECT_IMPL['18313'](g2, 'allies', { nation: '英国' }, sp13)
ln('   ' + JSON.stringify(r13b))
ln('   <' + D.name_of(sp13) + '> 英国海军 ' + before13 + ' -> ' + navyAt(g2, sp13))
ok(r13b && r13b.ok === true, '执行成功')
ok(navyAt(g2, sp13) === before13 + 1, '建设了 1 支海军')

/* ---------------- 4) 18315 第一段：二选一 ---------------- */
ln('')
ln('=== 4) 18315 第一段：2 分 或 部署空军 ===')
let g4 = fresh()
const r15a = I.RESPONSE_EFFECT_IMPL['18315'](g4, 'allies', { nation: '英国' })
ln('   ' + JSON.stringify({ pending: r15a.pending, kind: r15a.kind }))
ln('   选项: ' + (r15a.candidates || []).map(c => c.id + '=' + c.name).join(' / '))
ok(r15a && r15a.pending === true, '返回 pending')
ok(r15a.kind === 'option', 'kind = option')
ok((r15a.candidates || []).length >= 2, '至少两个选项')

/* ---------------- 5) 18315 选「2 分」 ---------------- */
ln('')
ln('=== 5) 18315 选 1：获得 2 分 ===')
const sc0 = g4.score.allies || 0
const r15b = I.RESPONSE_EFFECT_IMPL['18315'](g4, 'allies', { nation: '英国' }, 1)
ln('   ' + JSON.stringify(r15b))
ln('   同盟分 ' + sc0 + ' -> ' + (g4.score.allies || 0))
ok(g4.score.allies === sc0 + 2, '获得 2 分')
ok(!r15b.pending, '不再挂起')

/* ---------------- 6) 18315 选「部署空军」-> 再选地区 ---------------- */
ln('')
ln('=== 6) 18315 选 2 -> 待选地区 -> 部署空军 ===')
let g6 = fresh()
const r15c = I.RESPONSE_EFFECT_IMPL['18315'](g6, 'allies', { nation: '英国' }, 2)
ln('   ' + JSON.stringify({ pending: r15c.pending, kind: r15c.kind, extra: r15c.extra }))
ok(r15c && r15c.pending === true, '再次挂起')
ok(r15c.kind === 'space', 'kind = space')
ok(r15c.extra && r15c.extra.step === 'build_air', 'extra.step = build_air（多步串联）')

const sp15 = Number(r15c.candidates[0].id)
const airBefore = airAt(g6, sp15)
const r15d = I.RESPONSE_EFFECT_IMPL['18315'](g6, 'allies', { nation: '英国' }, sp15, r15c.extra)
ln('   ' + JSON.stringify(r15d))
ln('   <' + D.name_of(sp15) + '> 英国空军 ' + airBefore + ' -> ' + airAt(g6, sp15))
ok(r15d && r15d.ok === true, '部署成功')
ok(airAt(g6, sp15) === airBefore + 1, '部署了 1 支空军')

/* ---------------- 7) fire_trigger 能收到 ---------------- */
ln('')
ln('=== 7) 放到响应区后 fire_trigger 命中 ===')
let g7 = fresh()
g7.table_responses = [
	{ card_id: '18313', card_face: '18313', owner_side: 'allies', nation: '英国' },
]
const hits = I.fire_trigger(g7, 'play_start', { nation: '英国' })
ln('   命中 ' + hits.length + ' 张: ' + hits.map(h => h.card_id + '(' + h.name + ')').join(', '))
ok(hits.length === 1 && hits[0].card_id === '18313', '18313 在 play_start 被收集')
ok(hits[0].isArmament === true, '标记为军备卡（走弃 1 张手牌的代价）')

console.log('')
console.log('结果：' + pass + ' PASS / ' + fail + ' FAIL')
