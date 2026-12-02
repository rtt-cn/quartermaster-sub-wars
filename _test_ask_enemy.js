/* 14903 seg2：跨玩家挂起（英国可弃 2 张阻止） */
const rules = require('./rules.js')
const I = rules._internal

let pass = 0, fail = 0
function ok(c, name) { c ? (pass++, console.log('   PASS  ' + name)) : (fail++, console.log('   FAIL  ' + name)) }
function ln(s) { console.log(s) }

function fresh() {
	let g = rules.setup(20261127, 'Episode 2', {})
	for (let k = 0; k < 6; k++) {
		const n = g.current_nation
		const h = (g.hands[n] || []).slice(0, 3)
		g = rules.action(g, g.active, 'opening_discard', { cards: h })
	}
	g.prelude.current_nation = '德国'
	g.prelude.turn_phase = 'action'
	g.prelude.hands['德国'] = ['14903', '14901']
	g.current_nation = '德国'
	g.active = 'Axis'
	return g
}

/* 走到 seg2 挂起 */
function toBlocker(g) {
	g = rules.action(g, 'Axis', 'prelude_play_hand', { card: '14903' })
	/* seg1 是 search_deck：选一张军备卡 */
	const pd = g.prelude.pending
	if (pd && pd.kind === 'search_deck') {
		g = rules.action(g, 'Axis', 'prelude_search_pick', { card: String(pd.candidates[0]) })
	}
	/* seg1 完 -> 结束第一段 */
	if (g.prelude.resolving && g.prelude.resolving.stage === 'seg1_done') {
		g = rules.action(g, 'Axis', 'prelude_end_seg1', {})
	}
	/* 询问 seg2 -> 执行 */
	if (g.prelude.pending && g.prelude.pending.kind === 'choice') {
		g = rules.action(g, 'Axis', 'prelude_choose_option', { key: 'yes' })
	}
	return g
}

ln('=== 1) seg2 触发 -> 挂起 ask_enemy ===')
let g = fresh()
g = toBlocker(g)
const pd = g.prelude.pending
ln('   pending=' + (pd && pd.kind) + '  answerer=' + (pd && pd.answerer) +
	'  n=' + (pd && pd.n) + '  候选=' + (pd && (pd.candidates || []).length))
ok(pd && pd.kind === 'ask_enemy', '挂起 ask_enemy')
ok(pd.answerer === '英国', '回答方 = 英国')
ok(pd.n === 2, '需弃 2 张')

ln('')
ln('=== 2) 白名单：只有英国拿到应答动作 ===')
const vDE = rules.view(g, 'Axis')
const vUK = rules.view(g, 'Allies')
const actsDE = Object.keys(vDE.actions || {}).filter(k => k.indexOf('prelude') === 0)
const actsUK = Object.keys(vUK.actions || {}).filter(k => k.indexOf('prelude') === 0)
ln('   德国视角 prelude 动作: ' + JSON.stringify(actsDE))
ln('   英国视角 prelude 动作: ' + JSON.stringify(actsUK))
ok(actsDE.length === 0, '德国没有任何 prelude 动作（不能替对手决定）')
ok(actsUK.indexOf('prelude_enemy_answer') >= 0, '英国拿到 prelude_enemy_answer')

ln('')
ln('=== 3) 视图：候选只给回答方 ===')
const pDE = vDE.prelude.pending
const pUK = vUK.prelude.pending
ln('   德国 pending: isAnswerer=' + pDE.isAnswerer + ' 候选=' + (pDE.candidates || []).length)
ln('   英国 pending: isAnswerer=' + pUK.isAnswerer + ' 候选=' + (pUK.candidates || []).length)
ok(pDE.isAnswerer === false && (pDE.candidates || []).length === 0, '德国看不到英国手牌')
ok(pUK.isAnswerer === true && (pUK.candidates || []).length > 0, '英国能看到自己的手牌')

ln('')
ln('=== 4) 英国弃 2 张 -> 阻止（本段不结算）===')
const handUK0 = (g.hands['英国'] || []).length
const preHand0 = (g.prelude.hands['德国'] || []).length
const drop = (pd.candidates || []).slice(0, 2)
g = rules.action(g, 'Allies', 'prelude_enemy_answer', { drop: drop })
ln('   英国手牌 ' + handUK0 + ' -> ' + (g.hands['英国'] || []).length +
	'   pending=' + (g.prelude.pending && g.prelude.pending.kind) +
	'  resolving=' + (g.prelude.resolving && g.prelude.resolving.stage))
ok((g.hands['英国'] || []).length === handUK0 - 2, '英国弃了 2 张')
ok(g.log.some(x => String(x).indexOf('阻止了本段效果') >= 0), '日志写明阻止')
ok((g.prelude.hands['德国'] || []).length === preHand0,
	'德国没有打出前奏手牌（效果被阻止）')
ok(!g.prelude.pending, 'pending 已清')

ln('')
ln('=== 5) 英国跳过 -> 效果发生（打出前奏手牌）===')
let g2 = toBlocker(fresh())
const preHand2 = (g2.prelude.hands['德国'] || []).length
ln('   跳过前 德国前奏手牌: ' + preHand2)
g2 = rules.action(g2, 'Allies', 'prelude_enemy_answer', { pass: true })
ln('   跳过后 pending=' + (g2.prelude.pending && g2.prelude.pending.kind) +
	'  前奏手牌=' + (g2.prelude.hands['德国'] || []).length)
ok(g2.log.some(x => String(x).indexOf('未弃牌') >= 0), '日志写明未弃牌')
ok(g2.log.some(x => String(x).indexOf('嵌套打出') >= 0), '打出了前奏手牌（效果生效）')

ln('')
ln('=== 6) 英国手牌不足 2 张 -> 不问，直接结算 ===')
let g3 = fresh()
g3.hands['英国'] = ['dummy1']
g3 = toBlocker(g3)
ln('   pending=' + (g3.prelude.pending && g3.prelude.pending.kind) +
	'  resolving=' + (g3.prelude.resolving && g3.prelude.resolving.stage))
ok(g3.log.some(x => String(x).indexOf('没有对手付得起') >= 0), '日志写明没人付得起')

ln('')
ln('=== 日志（场景 4）===')
g.log.filter(x => String(x).indexOf('【前奏】') === 0).slice(-8).forEach(x => ln('  ' + x))

console.log('')
console.log('结果：' + pass + ' PASS / ' + fail + ' FAIL')
