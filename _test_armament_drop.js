/* 军备卡发动代价：自选弃牌（不再自动弃最后一张） */
const rules = require('./rules.js')
const I = rules._internal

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

ln('=== 1) 有手牌但没指定弃哪张 -> 拒绝（不自动挑）===')
let g = fresh()
g.table_responses = [{ card_id: '14917', owner_side: 'axis', nation: '德国' }]
const hand0 = (g.hands['德国'] || []).slice()
const r1 = I.charge_armament_cost(g, '14917', '14917', undefined)
ln('   返回: ' + JSON.stringify(r1))
ln('   手牌 ' + hand0.length + ' -> ' + (g.hands['德国'] || []).length)
ok(r1 && r1.ok === false && r1.mode === 'need_drop', '拒绝发动，要求先选牌')
ok((g.hands['德国'] || []).length === hand0.length, '没有偷偷扣牌')
ok(/发动需先选择弃置/.test(String(r1.reason)), '给出原因')

ln('')
ln('=== 2) 指定弃第 2 张 -> 弃的就是它（不是最后一张）===')
let g2 = fresh()
g2.table_responses = [{ card_id: '14917', owner_side: 'axis', nation: '德国' }]
const hand2 = (g2.hands['德国'] || []).slice()
const target = hand2[1]
const discBefore = (g2.discard['德国'] || []).length
const r2 = I.charge_armament_cost(g2, '14917', '14917', [target])
ln('   手牌 ' + JSON.stringify(hand2))
ln('   指定弃: ' + target)
ln('   返回: ' + JSON.stringify(r2))
ln('   弃牌堆 ' + discBefore + ' -> ' + (g2.discard['德国'] || []).length)
ok(r2 && r2.ok === true && r2.mode === 'discard', '执行成功')
ok(r2.card === target, '弃的就是指定的那张')
ok((g2.hands['德国'] || []).indexOf(target) < 0, '它已离开手牌')
ok((g2.hands['德国'] || []).indexOf(hand2[hand2.length - 1]) >= 0 ||
	hand2.length === 1, '最后一张没被无脑弃掉')
ok((g2.discard['德国'] || []).indexOf(target) >= 0, '进了弃牌堆')

ln('')
ln('=== 3) 指定了不在手里的牌 -> 仍拒绝 ===')
let g3 = fresh()
g3.table_responses = [{ card_id: '14917', owner_side: 'axis', nation: '德国' }]
const before3 = (g3.hands['德国'] || []).length
const r3 = I.charge_armament_cost(g3, '14917', '14917', ['NOT_IN_HAND#1'])
ln('   返回: ' + JSON.stringify(r3))
ok(r3 && r3.ok === false, '非法 id 被拒')
ok((g3.hands['德国'] || []).length === before3, '手牌未变')

ln('')
ln('=== 4) 无手牌 -> 自动折算损耗 ===')
let g4 = fresh()
g4.table_responses = [{ card_id: '14917', owner_side: 'axis', nation: '德国' }]
g4.hands['德国'] = []
const deckBefore = (g4.decks['德国'] || []).length
const r4 = I.charge_armament_cost(g4, '14917', '14917', undefined)
ln('   返回: ' + JSON.stringify(r4 && { ok: r4.ok, mode: r4.mode }))
ln('   牌堆 ' + deckBefore + ' -> ' + (g4.decks['德国'] || []).length)
ok(r4 && r4.ok === true && r4.mode === 'attrition', '走损耗')
ok((g4.decks['德国'] || []).length === deckBefore - 1, '牌堆 -1')

ln('')
ln('=== 5) 响应卡不付这个代价 ===')
let g5 = fresh()
g5.table_responses = [{ card_id: '15328', owner_side: 'allies', nation: '英国' }]
const r5 = I.charge_armament_cost(g5, '15328', '15328', undefined)
ln('   返回: ' + JSON.stringify(r5))
ok(r5 === null, '响应卡返回 null（免代价）')

console.log('')
console.log('结果：' + pass + ' PASS / ' + fail + ' FAIL')
