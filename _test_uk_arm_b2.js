/* 英国军备批次 2：18314 我们决不投降 */
const rules = require('./rules.js')
const I = rules._internal
const D = require('./data.js').data
const C = require('./cards.js')

let pass = 0, fail = 0
function ok(x, name) { x ? (pass++, console.log('   PASS  ' + name)) : (fail++, console.log('   FAIL  ' + name)) }
function ln(s) { console.log(s) }

const GB = D.id_of('不列颠')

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
/* 张数随批次增长，按 id 判断即可 */
ok(ukArm.length >= 3, '已实现的军备卡都在（当前 ' + ukArm.length + ' 张）')
ok(ukArm.indexOf('18314') >= 0, '18314 已收录')

ln('')
ln('=== 1) 触发条件：不列颠得有敌方陆军 ===')
const f = I.RESPONSE_EFFECTS['18314'].trigger.filter
let g1 = fresh()
ln('   默认盘面（不列颠无敌方陆军）: ' + f(g1, { nation: '英国' }, 'allies'))
ok(f(g1, { nation: '英国' }, 'allies') === false, '没有敌方陆军 -> 不触发')

addPiece(g1, 'pGER_GB', GB, '德国', 'army')
I.refresh(g1)
ln('   放 1 支德国陆军后: ' + f(g1, { nation: '英国' }, 'allies'))
ok(f(g1, { nation: '英国' }, 'allies') === true, '有敌方陆军 -> 触发')

ln('   德国回合: ' + f(g1, { nation: '德国' }, 'axis'))
ok(f(g1, { nation: '德国' }, 'axis') === false, '不是英国回合 -> 不触发')

/* 友军陆军不算敌方 */
let g1b = fresh()
addPiece(g1b, 'pSOV_GB', GB, '苏联', 'army')
I.refresh(g1b)
ln('   放 1 支苏联陆军（同盟国）: ' + f(g1b, { nation: '英国' }, 'allies'))
ok(f(g1b, { nation: '英国' }, 'allies') === false, '同盟国陆军不算敌方 -> 不触发')

ln('')
ln('=== 2) 效果：消灭那支敌方陆军 ===')
let g2 = fresh()
addPiece(g2, 'pGER_GB2', GB, '德国', 'army')
addPiece(g2, 'pUK_GB', GB, '英国', 'army')
I.refresh(g2)
ln('   执行前 <不列颠>: ' + Object.keys(g2.location).filter(id => g2.location[id] === GB)
	.map(id => g2.piece_nation[id] + '/' + g2.piece_type[id]).join(', '))
const r2 = I.RESPONSE_EFFECT_IMPL['18314'](g2, 'allies', { nation: '英国' })
ln('   ' + JSON.stringify(r2))
const left = Object.keys(g2.location).filter(id => g2.location[id] === GB)
ln('   执行后 <不列颠>: ' + left.map(id => g2.piece_nation[id] + '/' + g2.piece_type[id]).join(', '))
ok(r2 && r2.ok === true, '执行成功')
ok(g2.location['pGER_GB2'] == null, '德国陆军被消灭')
ok(g2.location['pUK_GB'] === GB, '英国自己的陆军不受影响')

ln('')
ln('=== 3) 没有敌方陆军时给出原因 ===')
let g3 = fresh()
const r3 = I.RESPONSE_EFFECT_IMPL['18314'](g3, 'allies', { nation: '英国' })
ln('   ' + JSON.stringify(r3))
ok(r3 && r3.ok === false, '返回失败')
ok(String(r3.desc).indexOf('没有敌方陆军') >= 0, '说明原因')

ln('')
ln('=== 4) 只消灭陆军，不动海军 ===')
let g4 = fresh()
addPiece(g4, 'pGER_NAVY', GB, '德国', 'navy')
I.refresh(g4)
const r4 = I.RESPONSE_EFFECT_IMPL['18314'](g4, 'allies', { nation: '英国' })
ln('   ' + JSON.stringify(r4))
ok(r4 && r4.ok === false, '不列颠只有敌方海军 -> 不消灭')
ok(g4.location['pGER_NAVY'] === GB, '敌方海军保留')

ln('')
ln('=== 5) fire_trigger 命中 ===')
let g5 = fresh()
addPiece(g5, 'pGER_GB5', GB, '德国', 'army')
I.refresh(g5)
g5.table_responses = [{ card_id: '18314', card_face: '18314', owner_side: 'allies', nation: '英国' }]
const hits = I.fire_trigger(g5, 'scoring', { nation: '英国' })
ln('   命中 ' + hits.length + ': ' + hits.map(h => h.card_id + '(' + h.name + ')').join(', '))
ok(hits.length === 1 && hits[0].card_id === '18314', '18314 在 scoring 被收集')
ok(hits[0].isArmament === true, '标记为军备卡')

console.log('')
console.log('结果：' + pass + ' PASS / ' + fail + ' FAIL')
