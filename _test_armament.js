/* 军备卡：触发收集 + 发动代价 */
const rules = require('./rules.js')
const I = rules._internal

let pass = 0, fail = 0
function ok(c, name) { c ? (pass++, console.log('   PASS  ' + name)) : (fail++, console.log('   FAIL  ' + name)) }
function ln(s) { console.log(s) }

function fresh() {
	let g = rules.setup(20261127, 'Standard', {})
	for (let k = 0; k < 6; k++) {
		const n = g.current_nation
		const h = (g.hands[n] || []).slice(0, 3)
		g = rules.action(g, g.active, 'opening_discard', { cards: h })
	}
	return g
}

ln('=== 1) 14917 的触发配置存在 ===')
const cfg = I.RESPONSE_EFFECTS['14917']
ln('   ' + JSON.stringify(cfg && { name: cfg.name, on: cfg.trigger && cfg.trigger.on }))
ok(cfg && cfg.name === '斯洛伐克军事化', '已注册')
ok(cfg.trigger && cfg.trigger.on === 'scoring', '触发时点 = scoring')
ok(!!I.RESPONSE_EFFECT_IMPL['14917'], '效果实现存在')

ln('')
ln('=== 2) fire_trigger 能收集到它 ===')
let g = fresh()
g.table_responses = [{ card_id: '14917', owner_side: 'axis' }]
const hits = I.fire_trigger(g, 'scoring', { nation: '德国' })
ln('   收集到 ' + hits.length + ' 张：' + hits.map(h => h.name).join(' / '))
ok(hits.length === 1, '德国计分阶段 -> 命中 1 张')
ok(hits[0] && hits[0].card_face === '14917', '就是斯洛伐克军事化')

const hits2 = I.fire_trigger(g, 'scoring', { nation: '英国' })
ln('   英国计分阶段收集到 ' + hits2.length + ' 张')
ok(hits2.length === 0, '别国计分阶段不触发')

const hits3 = I.fire_trigger(g, 'battle', { nation: '德国' })
ok(hits3.length === 0, '非 scoring 时点不触发')

ln('')
ln('=== 3) 发动代价：有手牌 -> 弃 1 张 ===')
let g2 = fresh()
g2.table_responses = [{ card_id: '14917', owner_side: 'axis' }]
const hand0 = (g2.hands['德国'] || []).length
const disc0 = (g2.discard['德国'] || []).length
/* 【2026-11-28】代价改为自选弃牌：必须指定弃哪一张（不再自动弃最后一张） */
const pick = (g2.hands['德国'] || [])[1]
const r1 = I.charge_armament_cost ? I.charge_armament_cost(g2, '14917', '14917', [pick]) : null
ln('   charge_armament_cost 导出: ' + (typeof I.charge_armament_cost))
if (r1) {
	ln('   mode=' + r1.mode + '  手牌 ' + hand0 + ' -> ' + (g2.hands['德国'] || []).length +
		'  弃牌堆 ' + disc0 + ' -> ' + (g2.discard['德国'] || []).length)
	ok(r1.mode === 'discard', '走弃手牌分支')
	ok((g2.hands['德国'] || []).length === hand0 - 1, '手牌 -1')
	ok((g2.discard['德国'] || []).length === disc0 + 1, '进了弃牌堆')
} else {
	ln('   （未导出，跳过细项断言）')
}

ln('')
ln('=== 4) 响应卡不付这个代价 ===')
let g3 = fresh()
g3.table_responses = [{ card_id: '15328', owner_side: 'allies' }]
const hand3 = (g3.hands['英国'] || []).length
const r3 = I.charge_armament_cost ? I.charge_armament_cost(g3, '15328', '15328') : 'skip'
ln('   15328（英国响应卡）代价结果: ' + JSON.stringify(r3))
if (r3 !== 'skip') {
	ok(r3 === null, '响应卡返回 null（不付代价）')
	ok((g3.hands['英国'] || []).length === hand3, '手牌未变')
}

ln('')
ln('=== 日志 ===')
g2.log.filter(x => String(x).indexOf('【军备卡】') === 0).slice(-3).forEach(x => ln('  ' + x))

console.log('')
console.log('结果：' + pass + ' PASS / ' + fail + ' FAIL')
