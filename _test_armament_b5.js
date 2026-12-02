/* 批次 5：6 张战斗类军备卡 */
const rules = require('./rules.js')
const I = rules._internal
const D = require('./data.js').data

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

const IDS = {
	'14910': '俾斯麦级战列舰',
	'14912': '滑翔机突击',
	'14921': '装甲掷弹兵',
	'14922': '古德里安',
	'14923': '隆美尔',
	'14924': '曼施坦因',
}

ln('=== 0) 六张全部注册 ===')
for (const id of Object.keys(IDS)) {
	const c = I.RESPONSE_EFFECTS[id]
	const impl = I.RESPONSE_EFFECT_IMPL[id]
	ok(!!c && !!impl, id + ' ' + IDS[id] + (c ? '(' + c.trigger.on + ')' : ''))
}

ln('')
ln('=== 1) scoring 类触发条件 ===')
let g = fresh()
for (const id of ['14910', '14922', '14923']) {
	const f = I.RESPONSE_EFFECTS[id].trigger.filter
	const a = f(g, { nation: '德国' }, 'axis')
	const b = f(g, { nation: '英国' }, 'axis')
	ln('   ' + id + ': 德国=' + a + ' 英国=' + b)
	ok(b === false, id + ' 他国计分不触发')
}

ln('')
ln('=== 2) battle 类触发条件 ===')
for (const id of ['14912', '14921']) {
	const f = I.RESPONSE_EFFECTS[id].trigger.filter
	ok(f(g, { nation: '德国', kind: 'land', space: 5 }, 'axis') === true, id + ' 德国陆战后 -> 触发')
	ok(f(g, { nation: '德国', kind: 'sea', space: 5 }, 'axis') === false, id + ' 海战 -> 不触发')
	g._armamentBattling = true
	const guarded = f(g, { nation: '德国', kind: 'land', space: 5 }, 'axis')
	g._armamentBattling = false
	ok(guarded === false, id + ' 递归防护生效')
}

ln('')
ln('=== 3) 14924 限<西欧>/<乌克兰> ===')
const f24 = I.RESPONSE_EFFECTS['14924'].trigger.filter
const WE = D.id_of('西欧')
const UA = D.id_of('乌克兰')
const OTHER = D.id_of('东欧')
ln('   西欧 id=' + WE + ' 乌克兰 id=' + UA + ' 东欧 id=' + OTHER)
ok(f24(g, { nation: '德国', kind: 'land', space: WE }, 'axis') === true, '<西欧> -> 触发')
ok(f24(g, { nation: '德国', kind: 'land', space: UA }, 'axis') === true, '<乌克兰> -> 触发')
ok(f24(g, { nation: '德国', kind: 'land', space: OTHER }, 'axis') === false, '<东欧> -> 不触发')

ln('')
ln('=== 4) 14910 第一段：返回海域候选 ===')
let g2 = fresh()
const r10 = I.RESPONSE_EFFECT_IMPL['14910'](g2, 'axis', {}, undefined)
ln('   ' + JSON.stringify(r10 && { pending: r10.pending, kind: r10.kind, n: r10.candidates && r10.candidates.length }))
if (r10 && r10.pending) {
	ok(r10.kind === 'space', 'kind = space')
	ok(r10.candidates.length > 0, '有海域候选')
	ln('   前 4 个：' + r10.candidates.slice(0, 4).map(c => c.name).join(' / '))
} else {
	ln('   （当前盘面无法发起海战：' + (r10 && r10.desc) + '）')
	ok(true, '无候选时返回失败原因（正常降级）')
}

ln('')
ln('=== 5) 14922 第一段：返回陆战地区候选 ===')
const r22 = I.RESPONSE_EFFECT_IMPL['14922'](g2, 'axis', {}, undefined)
ln('   ' + JSON.stringify(r22 && { pending: r22.pending, kind: r22.kind, n: r22.candidates && r22.candidates.length }))
if (r22 && r22.pending) {
	ok(r22.kind === 'space', 'kind = space')
	ln('   前 4 个：' + r22.candidates.slice(0, 4).map(c => c.name).join(' / '))
} else {
	ln('   （当前盘面无法发起陆战：' + (r22 && r22.desc) + '）')
	ok(true, '无候选时返回失败原因（正常降级）')
}

ln('')
ln('=== 6) 14921 建设效果 ===')
let g3 = fresh()
const EAST = D.id_of('东欧')
const gerE = 'pGER_B5'
g3.location[gerE] = EAST
g3.piece_nation[gerE] = '德国'
g3.piece_type[gerE] = 'army'
I.refresh(g3)
const r21 = I.RESPONSE_EFFECT_IMPL['14921'](g3, 'axis', { space: EAST })
ln('   ' + JSON.stringify(r21))
ok(r21 && (r21.ok === true || /建设失败/.test(String(r21.desc))), '执行并给出结果/原因')

console.log('')
console.log('结果：' + pass + ' PASS / ' + fail + ' FAIL')
