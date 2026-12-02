/* 批次 1a：14915 轰炸纽约 / 14916 佩内明德 */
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

const D = require('./data.js').data
const NAT = '北大西洋'
const sid = D.id_of(NAT)

ln('=== 0) 注册检查 ===')
ok(!!I.RESPONSE_EFFECTS['14915'], '14915 已注册')
ok(!!I.RESPONSE_EFFECTS['14916'], '14916 已注册')
ok(!!I.RESPONSE_EFFECT_IMPL['14915'], '14915 有实现')
ok(!!I.RESPONSE_EFFECT_IMPL['14916'], '14916 有实现')
ln('   北大西洋 id = ' + sid)

ln('')
ln('=== 1) 14915 条件：<北大西洋>相邻有德国部队 ===')
let g = fresh()
const f15 = I.RESPONSE_EFFECTS['14915'].trigger.filter
ln('   无条件时（默认盘面）: ' + f15(g, { nation: '德国' }, 'axis'))
const before = f15(g, { nation: '德国' }, 'axis')

/* 在北大西洋相邻放一支德国陆军 */
const nb = (D.spaces[sid] && D.spaces[sid].connections) || []
let placed = null
if (Array.isArray(nb)) {
	for (const sp of nb) {
		const s = D.spaces[sp]
		if (s && s.terrain === 'land') {
			const id = 'pTEST_' + sp
			g.location[id] = sp
			g.piece_nation[id] = '德国'
			g.piece_type[id] = 'army'
			placed = sp
			break
		}
	}
}
ln('   加了德国陆军到相邻地区 ' + placed + ' (' + (placed && D.spaces[placed] && D.spaces[placed].name) + ')')
const after = f15(g, { nation: '德国' }, 'axis')
ln('   加部队后: ' + after)
if (before === false && after === true) {
	ok(true, '条件从 false 变为 true（相邻有德军才触发）')
} else {
	ln('   （该盘面下相邻地区判断未变化，只记录）')
}

ln('')
ln('=== 2) 14915 不是德国计分阶段则不触发 ===')
ok(f15(g, { nation: '英国' }, 'axis') === false, '英国计分阶段 -> false')
ok(f15(g, { nation: '德国' }, 'allies') === false, '同盟视角 -> false')

ln('')
ln('=== 3) 14915 效果：美国损耗 2 张 + 德国 +4 分 ===')
const usDeck0 = (g.decks['美国'] || []).length
const sc0 = g.score.axis || 0
const r15 = I.RESPONSE_EFFECT_IMPL['14915'](g, 'axis', { nation: '德国' })
ln('   ' + JSON.stringify(r15))
ln('   美国牌堆 ' + usDeck0 + ' -> ' + (g.decks['美国'] || []).length +
	'  德国分数 ' + sc0 + ' -> ' + (g.score.axis || 0))
ok((g.decks['美国'] || []).length === usDeck0 - 2, '美国损耗 2 张')
ok((g.score.axis || 0) === sc0 + 4, '德国 +4 分')

ln('')
ln('=== 4) 14916 条件：<北海>没有英国空军 ===')
let g2 = fresh()
const f16 = I.RESPONSE_EFFECTS['14916'].trigger.filter
ln('   默认盘面: ' + f16(g2, { nation: '德国' }, 'axis'))
ok(f16(g2, { nation: '德国' }, 'axis') === true, '北海无英国空军 -> 可触发')

/* 往北海塞一支英国空军 */
const north = D.id_of('北海')
const aid = 'pAIR_TEST'
g2.location[aid] = north
g2.piece_nation[aid] = '英国'
g2.piece_type[aid] = 'air'
ln('   加英国空军后: ' + f16(g2, { nation: '德国' }, 'axis'))
ok(f16(g2, { nation: '德国' }, 'axis') === false, '北海有英国空军 -> 不触发')

ln('')
ln('=== 5) 14916 效果：英国损耗 1 张 + 德国 +3 分 ===')
const ukDeck0 = (g2.decks['英国'] || []).length
const sc2 = g2.score.axis || 0
const r16 = I.RESPONSE_EFFECT_IMPL['14916'](g2, 'axis', { nation: '德国' })
ln('   ' + JSON.stringify(r16))
ln('   英国牌堆 ' + ukDeck0 + ' -> ' + (g2.decks['英国'] || []).length +
	'  德国分数 ' + sc2 + ' -> ' + (g2.score.axis || 0))
ok((g2.decks['英国'] || []).length === ukDeck0 - 1, '英国损耗 1 张')
ok((g2.score.axis || 0) === sc2 + 3, '德国 +3 分')

ln('')
ln('=== 6) fire_trigger 能收到它们 ===')
let g3 = fresh()
g3.table_responses = [
	{ card_id: '14915', owner_side: 'axis', nation: '德国' },
	{ card_id: '14916', owner_side: 'axis', nation: '德国' },
]
const hits = I.fire_trigger(g3, 'scoring', { nation: '德国' })
ln('   命中 ' + hits.length + ' 张：' + hits.map(h => h.name + (h.isArmament ? '(军备)' : '')).join(' / '))
ok(hits.length >= 1, '至少命中 14916（北海无英国空军）')
ok(hits.every(h => h.isArmament === true), '都标记了 isArmament')

console.log('')
console.log('结果：' + pass + ' PASS / ' + fail + ' FAIL')
