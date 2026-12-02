/* 回归：响应候选必须带 isArmament，客户端才能决定是否弹弃牌框 */
const rules = require('./rules.js')
const I = rules._internal

let pass = 0, fail = 0
function ok(x, name) { x ? (pass++, console.log('   PASS  ' + name)) : (fail++, console.log('   FAIL  ' + name)) }
function ln(s) { console.log(s) }

function fresh() {
	let g = rules.setup(1, 'Standard', {})
	for (let k = 0; k < 6; k++) {
		const n = g.current_nation
		const h = (g.hands[n] || []).slice(0, 3)
		g = rules.action(g, g.active, 'opening_discard', { cards: h })
	}
	return g
}

ln('=== 1) 军备卡候选带 isArmament ===')
let g = fresh()
g.table_responses = [{ card_id: '14917', owner_side: 'axis', nation: '德国' }]
I.request_responses(g, 'scoring', { nation: '德国' })
const pt = rules.view(g, 'Axis').pending_trigger
ln('   pending_trigger.on=' + (pt && pt.on) + ' current=' + (pt && pt.current))
ok(!!pt, '响应窗口已开')
const c0 = (pt.candidates || [])[0]
ln('   candidate: ' + JSON.stringify(c0))
ok(c0 && c0.isArmament === true, 'isArmament = true')
ok(c0 && c0.isResponse === false, 'isResponse = false')

ln('')
ln('=== 2) 非军备卡不会被标成军备 ===')
/* 15328 不在 scoring 上触发，这里直接验查表口径（view 用的是同一张表） */
const c = require('./cards.js')
const respFace = Object.keys(c.CARD_BY_ID).find(id => {
	const x = c.CARD_BY_ID[id]
	return x && x.type === 'RESPONSE'
})
const armFace = Object.keys(c.CARD_BY_ID).find(id => {
	const x = c.CARD_BY_ID[id]
	return x && x.type === 'ARMAMENT'
})
ln('   响应卡样例 [' + respFace + '] ' + c.CARD_BY_ID[respFace].name +
	' -> type=' + c.CARD_BY_ID[respFace].type)
ln('   军备卡样例 [' + armFace + '] ' + c.CARD_BY_ID[armFace].name +
	' -> type=' + c.CARD_BY_ID[armFace].type)
ok(c.CARD_BY_ID[respFace].type !== 'ARMAMENT', '响应卡 type 不是 ARMAMENT（不会被标记）')
ok(c.CARD_BY_ID[armFace].type === 'ARMAMENT', '军备卡 type 是 ARMAMENT（会被标记）')

ln('')
ln('=== 3) 多个候选逐个带标记 ===')
let g3 = fresh()
g3.table_responses = [
	{ card_id: '14917', owner_side: 'axis', nation: '德国' },
	{ card_id: '14911', owner_side: 'axis', nation: '德国' },
]
I.request_responses(g3, 'scoring', { nation: '德国' })
const pt3 = rules.view(g3, 'Axis').pending_trigger
const list = (pt3 && pt3.candidates) || []
ln('   候选 ' + list.length + ' 个: ' + list.map(c => c.name + '(' + (c.isArmament ? '军备' : '其它') + ')').join(', '))
ok(list.length >= 1, '有候选')
ok(list.every(c => c.isArmament === true), '全部标记为军备卡（build 触发的 14911 不在 scoring 上，故只 1 个也通过）')

ln('')
ln('=== 4) 老存档兼容：栈帧没有 isArmament 也不影响 ===')
let g4 = fresh()
g4.table_responses = [{ card_id: '14917', owner_side: 'axis', nation: '德国' }]
I.request_responses(g4, 'scoring', { nation: '德国' })
/* 模拟老存档：把帧上的 isArmament 抹掉 */
for (const f of (g4.response_stack || [])) delete f.isArmament
const pt4 = rules.view(g4, 'Axis').pending_trigger
const c4 = pt4 && (pt4.candidates || [])[0]
ln('   帧字段已抹除, view 里仍是: isArmament=' + (c4 && c4.isArmament))
ok(c4 && c4.isArmament === true, '按卡面查表，不依赖栈帧字段')

console.log('')
console.log('结果：' + pass + ' PASS / ' + fail + ' FAIL')
