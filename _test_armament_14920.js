/* 14920 铀工程：选 1 个敌方国家损耗 2 张 + 德国 +2 分 */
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

ln('=== 0) 注册 ===')
ok(!!I.RESPONSE_EFFECTS['14920'], '14920 已注册')
ok(!!I.RESPONSE_EFFECT_IMPL['14920'], '14920 有实现')

ln('')
ln('=== 1) 条件：<北欧>有德国陆军 ===')
let g = fresh()
const f = I.RESPONSE_EFFECTS['14920'].trigger.filter
const before = f(g, { nation: '德国' }, 'axis')
ln('   默认盘面: ' + before)
ok(f(g, { nation: '英国' }, 'axis') === false, '非德国计分 -> false')

/* 往北欧放一支德国陆军（若原本没有） */
const nor = D.id_of('北欧')
if (!before) {
	const id = 'pNOR_TEST'
	g.location[id] = nor
	g.piece_nation[id] = '德国'
	g.piece_type[id] = 'army'
	const after = f(g, { nation: '德国' }, 'axis')
	ln('   加德国陆军到<北欧>后: ' + after)
	ok(after === true, '北欧有德军 -> 可触发')
} else {
	ok(true, '默认盘面已满足（北欧有德军）')
}

ln('')
ln('=== 2) 第一段：返回 pending，让玩家选国家 ===')
const r1 = I.RESPONSE_EFFECT_IMPL['14920'](g, 'axis', { nation: '德国' })
ln('   ' + JSON.stringify(r1))
ok(r1 && r1.pending === true, '返回 pending')
ok(r1.kind === 'nation', 'kind = nation')
ok(Array.isArray(r1.candidates) && r1.candidates.length > 0, '有候选国家')
ln('   候选：' + (r1.candidates || []).map(c => c.name).join(' / '))

ln('')
ln('=== 3) 第二段：指定国家 -> 损耗 + 得分 ===')
const target = r1.candidates[0].id
const deck0 = (g.decks[target] || []).length
const sc0 = g.score.axis || 0
const r2 = I.RESPONSE_EFFECT_IMPL['14920'](g, 'axis', { nation: '德国' }, target)
ln('   ' + JSON.stringify(r2))
ln('   ' + target + ' 牌堆 ' + deck0 + ' -> ' + (g.decks[target] || []).length +
	'  德国分数 ' + sc0 + ' -> ' + (g.score.axis || 0))
ok(r2 && r2.ok === true, '执行成功')
ok((g.decks[target] || []).length === deck0 - 2, '目标损耗 2 张')
ok((g.score.axis || 0) === sc0 + 2, '德国 +2 分')

ln('')
ln('=== 4) 非法目标被拒 ===')
const r3 = I.RESPONSE_EFFECT_IMPL['14920'](g, 'axis', { nation: '德国' }, '德国')
ln('   ' + JSON.stringify(r3))
ok(r3 && r3.ok === false, '选自己 -> 被拒')

ln('')
ln('=== 5) fire_trigger 能收到 ===')
let g2 = fresh()
g2.table_responses = [{ card_id: '14920', owner_side: 'axis', nation: '德国' }]
const hits = I.fire_trigger(g2, 'scoring', { nation: '德国' })
ln('   命中 ' + hits.length + ' 张：' + hits.map(h => h.name + (h.isArmament ? '(军备)' : '')).join(' / '))
ln('   （条件不满足则 0 张，属正常）')

console.log('')
console.log('结果：' + pass + ' PASS / ' + fail + ' FAIL')
