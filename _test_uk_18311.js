/* 英国军备 18311 军情六处：敌方使用军备卡时使其无效（镜像 15329 的 PRE_CANCEL） */
const rules = require('./rules.js')
const I = rules._internal
const D = require('./data.js').data
const C = require('./cards.js')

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
	g.turn_phase = 'scoring'
	g.current_nation = '德国'
	g.active = 'Axis'
	g.hands['德国'] = ['15200#901', '15201#902', '15202#903']
	g.hands['英国'] = ['15203#904', '15204#905']
	return g
}

ln('=== 0) 自动进前奏牌堆（英国 9 张军备全部实现）===')
const g0 = rules.setup(20261127, 'Episode 2', {})
const ukDeck = (g0.prelude.decks['英国'] || []).concat(g0.prelude.hands['英国'] || [])
const ukArm = ukDeck.filter(id => {
	const c = C.CARD_BY_ID[String(id).split('#')[0]]
	return c && c.type === 'ARMAMENT'
}).sort()
ln('   英国前奏牌堆 ' + ukDeck.length + ' 张，军备卡 ' + ukArm.length + ' 张')
ln('   ' + ukArm.join(', '))
ok(ukArm.length === 9, '9 张军备卡全部进牌堆')
ok(ukArm.indexOf('18311') >= 0, '18311 已收录')

ln('')
ln('=== 1) 触发条件：只拦敌方发动的军备卡 ===')
const f = I.RESPONSE_EFFECTS['18311'].trigger.filter
let g1 = fresh()
ln('   德国发动: ' + f(g1, { nation: '德国', card: '14922' }, 'allies'))
ok(f(g1, { nation: '德国', card: '14922' }, 'allies') === true, '敌方发动 -> 触发')
ln('   英国自己发动: ' + f(g1, { nation: '英国', card: '18313' }, 'allies'))
ok(f(g1, { nation: '英国', card: '18313' }, 'allies') === false, '自己发动 -> 不触发')
ln('   轴心视角: ' + f(g1, { nation: '德国', card: '14922' }, 'axis'))
ok(f(g1, { nation: '德国', card: '14922' }, 'axis') === false, '轴心视角不触发')

ln('')
ln('=== 2) 完整链路：德国发动古德里安 -> 英国拦截 -> 效果作废 ===')
let g = fresh()
g.table_responses = [
	{ card_id: '14922#1', card_face: '14922', owner_side: 'axis', nation: '德国' },
	{ card_id: '18311', card_face: '18311', owner_side: 'allies', nation: '英国' },
]
I.request_responses(g, 'scoring', { nation: '德国' })
ln('   压栈后帧数: ' + (g.response_stack || []).length)

const deHand0 = (g.hands['德国'] || []).length
const deDrop = (g.hands['德国'] || [])[0]
g = rules.action(g, 'Axis', 'trigger_response', { drop: [deDrop] })
ln('   德国发动后: 手牌 ' + deHand0 + ' -> ' + (g.hands['德国'] || []).length +
	'  栈 ' + (g.response_stack || []).length + ' 层')
ok((g.hands['德国'] || []).length === deHand0 - 1, '德国付了弃牌代价')

const top = (g.response_stack || [])[g.response_stack.length - 1]
ln('   栈顶现在是: ' + (top && top.card_face) + ' pre=' + (top && top.pre) + ' on=' + (top && top.on))
ok(top && String(top.card_face) === '18311', '拦截帧被压到栈顶')
ok(top && top.pre === true, '是拦截帧（pre=true）')

ln('')
ln('   英国发动拦截')
const ukHand0 = (g.hands['英国'] || []).length
const ukDrop = (g.hands['英国'] || [])[0]
const l0 = g.log.length
g = rules.action(g, 'Allies', 'trigger_response', { drop: [ukDrop] })
ln('   英国手牌 ' + ukHand0 + ' -> ' + (g.hands['英国'] || []).length)
g.log.slice(l0).forEach(x => ln('   · ' + x))
ok((g.hands['英国'] || []).length === ukHand0 - 1, '英国也付了自己的弃牌代价')

const anyLanded = g.log.slice(l0).some(x => String(x).indexOf('发起 1 次陆战') >= 0)
ln('   古德里安效果是否执行: ' + anyLanded)
ok(!anyLanded, '【核心】被拦后效果没有执行')

const cancelledLog = g.log.some(x => String(x).indexOf('已被拦截') >= 0)
ok(cancelledLog, '日志写明「已被拦截，效果作废」')
ok((g.hands['德国'] || []).length === deHand0 - 1, '【代价照付】德国弃的牌不退')

ln('')
ln('=== 3) 没有 18311 时正常执行（不能误拦）===')
let g3 = fresh()
g3.table_responses = [
	{ card_id: '14922#2', card_face: '14922', owner_side: 'axis', nation: '德国' },
]
I.request_responses(g3, 'scoring', { nation: '德国' })
const d3 = (g3.hands['德国'] || [])[0]
const l3 = g3.log.length
g3 = rules.action(g3, 'Axis', 'trigger_response', { drop: [d3] })
const pc3 = (g3.response_stack || [])[g3.response_stack.length - 1]
ln('   栈顶: pending=' + (pc3 && pc3.pending) + ' kind=' + (pc3 && pc3.kind))
ok(pc3 && pc3.pending === true, '直接进入「选地区」（没被拦）')
ok(!g3.log.slice(l3).some(x => String(x).indexOf('等待拦截表态') >= 0), '没有出现拦截窗口')

ln('')
ln('=== 4) 英国自己发动军备卡不会被自己拦 ===')
let g4 = fresh()
g4.table_responses = [
	{ card_id: '18313', card_face: '18313', owner_side: 'allies', nation: '英国' },
]
g4.current_nation = '英国'
g4.active = 'Allies'
g4.turn_phase = 'play'
I.request_responses(g4, 'play_start', { nation: '英国' })
const ukH0 = (g4.hands['英国'] || []).length
g4 = rules.action(g4, 'Allies', 'trigger_response', { drop: [(g4.hands['英国'] || [])[0]] })
const pc4 = (g4.response_stack || [])[g4.response_stack.length - 1]
ln('   栈顶: pending=' + (pc4 && pc4.pending) + ' kind=' + (pc4 && pc4.kind))
ok(pc4 && pc4.pending === true && pc4.kind === 'space', '英国自己的 18313 正常进入选海域（未被拦）')

console.log('')
console.log('结果：' + pass + ' PASS / ' + fail + ' FAIL')
