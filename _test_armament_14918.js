/* 14918 替代物资：弃牌堆取回状态卡 -> 本回合可额外打出 -> 回合结束即便上桌也弃 */
const rules = require('./rules.js')
const I = rules._internal

let pass = 0, fail = 0
function ok(c, name) { c ? (pass++, console.log('   PASS  ' + name)) : (fail++, console.log('   FAIL  ' + name)) }
function ln(s) { console.log(s) }

const STATUS = '6601#901'   /* 大德意志帝国（德国状态卡） */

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
ok(!!I.RESPONSE_EFFECTS['14918'], '14918 已注册')
ok(!!I.RESPONSE_EFFECT_IMPL['14918'], '有实现')
ok(typeof I.clear_temp_status === 'function', 'clear_temp_status 可用')
ok(I.RESPONSE_EFFECTS['14918'].trigger.on === 'play_start', '触发时点 = play_start')

ln('')
ln('=== 1) 触发条件：弃牌堆里得有状态卡 ===')
let g = fresh()
const f = I.RESPONSE_EFFECTS['14918'].trigger.filter
const ctxDE = { nation: '德国' }
/* 清空弃牌堆以确保"没有状态卡"的前提（开局弃 3 张可能已含状态卡） */
g.discard['德国'] = []
ln('   弃牌堆置空: ' + f(g, ctxDE, 'axis'))
ok(f(g, ctxDE, 'axis') === false, '没有状态卡 -> 不触发')

g.discard['德国'] = [STATUS]
ln('   放了 1 张状态卡后: ' + f(g, ctxDE, 'axis'))
ok(f(g, ctxDE, 'axis') === true, '有状态卡 -> 触发')
ok(f(g, ctxDE, 'allies') === false, '同盟视角 -> false')

ln('')
ln('=== 2) 第一段：返回选牌挂起 ===')
const r1 = I.RESPONSE_EFFECT_IMPL['14918'](g, 'axis', ctxDE)
ln('   ' + JSON.stringify({ pending: r1.pending, kind: r1.kind, n: (r1.candidates || []).length, prompt: r1.prompt }))
ok(r1 && r1.pending === true, '返回 pending')
ok(r1.kind === 'card', 'kind = card（卡图网格）')
ok((r1.candidates || []).length >= 1, '有候选')
ln('   候选：' + (r1.candidates || []).map(c => c.name).join(' / '))

ln('')
ln('=== 3) 选中 -> 入手 + 额外打出权 + 记账 ===')
const discBefore = (g.discard['德国'] || []).length
const handBefore = (g.hands['德国'] || []).length
const r2 = I.RESPONSE_EFFECT_IMPL['14918'](g, 'axis', ctxDE, STATUS)
ln('   ' + JSON.stringify(r2))
ok(r2 && r2.ok === true, '执行成功')
ok((g.discard['德国'] || []).length === discBefore - 1, '从弃牌堆移除')
ok((g.hands['德国'] || []).length === handBefore + 1, '加入手牌')
ok((g.hands['德国'] || []).indexOf(STATUS) >= 0, '就是那张状态卡')

const ep = g.extra_play
ln('   extra_play: ' + JSON.stringify(ep && { filter: ep.filter, cards: ep.cards, count: ep.count, phase: ep.phase, turn: ep.turn }))
ok(!!ep, '授予了额外打出权')
ok(ep.filter === 'card' && (ep.cards || []).indexOf(STATUS) >= 0, '限定为这一张')
ok((g._temp_status || []).length === 1, '记入 _temp_status')
ok(g._temp_status[0].inst === STATUS, '记账的实例正确')

ln('')
ln('=== 4) 回合结束：已打出到桌面 -> 弃置 ===')
/* 模拟玩家把它明置到桌面 */
const hi = g.hands['德国'].indexOf(STATUS)
g.hands['德国'].splice(hi, 1)
g.table = g.table || {}
g.table['德国'] = (g.table['德国'] || []).concat([STATUS])
ln('   桌面上的德国状态卡: ' + JSON.stringify(g.table['德国']))

/* 换国 -> 触发清理 */
g.current_nation = '英国'
g.turn = (g.turn || 1) + 1
I.clear_temp_status(g)
ln('   清理后 桌面: ' + JSON.stringify(g.table['德国']) +
	'  弃牌堆含该卡: ' + ((g.discard['德国'] || []).indexOf(STATUS) >= 0))
ok((g.table['德国'] || []).indexOf(STATUS) < 0, '桌面上已移除')
ok((g.discard['德国'] || []).indexOf(STATUS) >= 0, '已进弃牌堆')
ok((g._temp_status || []).length === 0, '记账已清空')
ok(g.log.some(x => String(x).indexOf('弃置桌面上的') >= 0), '日志写明弃置桌面')

ln('')
ln('=== 5) 回合结束：没打出（仍在手牌）-> 同样作废 ===')
let g2 = fresh()
g2.discard['德国'] = (g2.discard['德国'] || []).concat([STATUS])
I.RESPONSE_EFFECT_IMPL['14918'](g2, 'axis', { nation: '德国' }, STATUS)
ln('   取回后手牌数: ' + (g2.hands['德国'] || []).length)
g2.current_nation = '英国'
g2.turn = (g2.turn || 1) + 1
I.clear_temp_status(g2)
ln('   清理后手牌含该卡: ' + ((g2.hands['德国'] || []).indexOf(STATUS) >= 0) +
	'  弃牌堆含该卡: ' + ((g2.discard['德国'] || []).indexOf(STATUS) >= 0))
ok((g2.hands['德国'] || []).indexOf(STATUS) < 0, '手牌里已移除')
ok((g2.discard['德国'] || []).indexOf(STATUS) >= 0, '已进弃牌堆')
ok(g2.log.some(x => String(x).indexOf('弃置手牌中的') >= 0), '日志写明弃置手牌')

ln('')
ln('=== 6) 同一回合内不清 ===')
let g3 = fresh()
g3.discard['德国'] = (g3.discard['德国'] || []).concat([STATUS])
I.RESPONSE_EFFECT_IMPL['14918'](g3, 'axis', { nation: '德国' }, STATUS)
const turnNow = g3.turn
I.clear_temp_status(g3)      /* 仍是德国回合、同一 turn */
ln('   _temp_status 保留: ' + (g3._temp_status || []).length)
ok((g3._temp_status || []).length === 1, '同回合内不清（玩家还能打它）')

console.log('')
console.log('结果：' + pass + ' PASS / ' + fail + ' FAIL')
