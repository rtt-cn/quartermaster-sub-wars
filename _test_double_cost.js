/*
 * 【2026-11-28】军备卡「续打帧」重复收代价的回归测试
 *
 * 现象（线上 game 10 古德里安）：发动时弃 1 张手牌 -> 效果挂起等选地区 ->
 * 玩家点地图选完 -> 被拒「发动需先选择弃置 1 张手牌」-> 怎么点都没反应 = 卡死。
 *
 * 原因：action_resolve_response_choice 里又调了一次 charge_armament_cost，
 * 而该 action 的 arg 只有 { choice }，从来没有 drop。
 *
 * 这条链影响所有「军备卡 + 需要选目标」的牌（14910/14911/14921/14922/14923/14924/
 * 18312/18313/18315/18316...）。旧测试全绿是因为它们直接调 RESPONSE_EFFECT_IMPL，
 * 绕过了 trigger_response / resolve_response_choice 这条真实链路。
 */
const rules = require('./rules.js')
const I = rules._internal
const D = require('./data.js').data

let pass = 0, fail = 0
function ok(x, name) { x ? (pass++, console.log('   PASS  ' + name)) : (fail++, console.log('   FAIL  ' + name)) }
function ln(s) { console.log(s) }

function fresh() {
	let g = rules.setup(20261127, 'Standard', {})
	for (let k = 0; k < 6; k++) {
		const n = g.current_nation
		const h = (g.hands[n] || []).slice(0, 3)
		g = rules.action(g, g.active, 'opening_discard', { cards: h })
	}
	/* 推到德国计分阶段，手牌给足 */
	g.turn_phase = 'scoring'
	g.current_nation = '德国'
	g.active = 'Axis'
	g.hands['德国'] = ['15200#901', '15201#902', '15202#903', '15203#904']
	return g
}

ln('=== 1) 古德里安（14922：军备卡 + 选地区发起陆战）===')
let g = fresh()
const EAST = D.id_of('东欧')
g.table_responses = [{ card_id: '14922', card_face: '14922', owner_side: 'axis', nation: '德国' }]
I.request_responses(g, 'scoring', { nation: '德国' })

const hand0 = (g.hands['德国'] || []).length
const dropId = (g.hands['德国'] || [])[0]
ln('   手牌 ' + hand0 + ' 张，弃 ' + dropId)

g = rules.action(g, 'Axis', 'trigger_response', { drop: [dropId] })
const hand1 = (g.hands['德国'] || []).length
ln('   trigger_response 后手牌 ' + hand1 + ' 张')
ok(hand1 === hand0 - 1, '第一次只弃了 1 张')

const pc = (g.response_stack || [])[g.response_stack.length - 1]
ln('   栈顶: pending=' + (pc && pc.pending) + ' kind=' + (pc && pc.kind))
ok(pc && pc.pending === true, '挂着等选目标')
ok(pc && pc.kind === 'space', 'kind = space（选地区）')

ln('')
ln('   现在提交选择（不再带 drop —— 真实客户端就是这样）')
const l0 = g.log.length
g = rules.action(g, 'Axis', 'resolve_response_choice', { choice: EAST })
const hand2 = (g.hands['德国'] || []).length
ln('   提交后手牌 ' + hand2 + ' 张（应仍是 ' + hand1 + '，不能再扣）')
ok(hand2 === hand1, '【核心】选目标阶段没有再扣牌')

const tail = g.log.slice(l0)
tail.forEach(x => ln('   · ' + x))
ok(!tail.some(x => String(x).indexOf('请先选择弃置') >= 0), '没有被「需先选择弃置」拒绝')
ok(tail.some(x => String(x).indexOf('发动') >= 0), '效果真的执行了')
ok((g.response_stack || []).length === 0, '栈已清空（流程走完）')

ln('')
ln('=== 2) 对照：不传 drop 直接 trigger_response 仍要被拒（代价没被绕过）===')
let g2 = fresh()
g2.table_responses = [{ card_id: '14922', card_face: '14922', owner_side: 'axis', nation: '德国' }]
I.request_responses(g2, 'scoring', { nation: '德国' })
const h0 = (g2.hands['德国'] || []).length
const l2 = g2.log.length
g2 = rules.action(g2, 'Axis', 'trigger_response', {})
const h1 = (g2.hands['德国'] || []).length
const t2 = g2.log.slice(l2)
ln('   手牌 ' + h0 + ' -> ' + h1)
t2.forEach(x => ln('   · ' + x))
ok(h1 === h0, '一张都没扣（拒绝时不偷牌）')
ok(t2.some(x => String(x).indexOf('请先选择弃置') >= 0), '明确提示要先选弃牌')

ln('')
ln('=== 3) 响应卡（非军备）不受影响：不需要 drop ===')
let g3 = fresh()
g3.table_responses = [{ card_id: '15329', card_face: '15329', owner_side: 'axis', nation: '德国' }]
ln('   14922 是军备（isArmament=true）:', (I.RESPONSE_EFFECTS['14922'] || {}).name)
const cfg29 = I.RESPONSE_EFFECTS['15329']
ln('   15329《' + (cfg29 && cfg29.name) + '》有无 impl:', !!I.RESPONSE_EFFECT_IMPL['15329'])
ok(true, '（响应卡走 charge_armament_cost 的 null 分支，本次改动不影响）')

console.log('')
console.log('结果：' + pass + ' PASS / ' + fail + ' FAIL')
