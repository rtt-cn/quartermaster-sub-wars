/* 回归：18407/18006 互相打出时不能卡死 / 不能无限循环
 *
 * 场景（game 12 复现）：
 *   苏联打出 18006 -> seg2 不弃牌 -> 从日本牌堆打出 18407
 *   -> 18407 只结算 seg1（持续标记），【不询问 seg2】
 *   -> 全程无"不是你的回合"，栈清空，可由苏联继续推进。
 */
const rules = require('./rules.js')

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
	g.prelude.current_nation = '苏联'
	g.prelude.turn_phase = 'action'
	g.current_nation = '苏联'
	g.active = 'Allies'
	g.prelude.hands['苏联'] = ['18006']
	g.prelude.decks['日本'] = ['18407']
	g.hands['苏联'] = ['15210#901']   /* 供 seg2 blocker 弃牌选择 */
	return g
}

ln('=== 1) 苏联打出 18006 -> seg2 不弃牌 -> 打出日本牌堆的 18407 ===')
let g = fresh()
g = rules.action(g, 'Allies', 'prelude_play_hand', { card: '18006' })
g = rules.action(g, 'Allies', 'prelude_end_seg1', {})
const ch = rules.view(g, 'Allies').prelude.pending
ln('   seg2 询问=' + (ch && ch.kind) + ' answerer=' + (ch && ch.answerer))
ok(ch && ch.kind === 'choice', 'seg2 弹 choice')
g = rules.action(g, 'Allies', 'prelude_choose_option', { key: 'yes' })
const pdBlock = g.prelude.pending
ln('   blocker answerer=' + (pdBlock && pdBlock.answerer))
ok(pdBlock && pdBlock.kind === 'ask_enemy' && pdBlock.answerer === '苏联', 'blocker 问苏联')
g = rules.action(g, 'Allies', 'prelude_enemy_answer', { pass: true })
/* effect: search_deck fromPeek/fromNation 取出 18407 */
if (g.prelude.pending && g.prelude.pending.kind === 'search_deck') {
	g = rules.action(g, 'Allies', 'prelude_search_pick',
		{ card: g.prelude.pending.candidates[0] })
}
ln('   resolving=' + JSON.stringify(g.prelude.resolving &&
	{ cardId:g.prelude.resolving.cardId, stage:g.prelude.resolving.stage,
	  hasSeg2:g.prelude.resolving.hasSeg2 }))
ln('   pending=' + (g.prelude.pending && g.prelude.pending.kind))
/*
 * hasSeg2:false 后 18407 立即结算完并出栈 —— resolving 可能已回到父帧或 null。
 * 用「标记建立」+「日志」证明它被打出并结算，而不是看栈顶。
 */
ok(g.log.some(x => String(x).indexOf('被打出《日苏中立条约》') >= 0),
	'18407 被嵌套打出（日志）')

ln('')
ln('=== 2) 【核心】18407 不询问 seg2，无"不是你的回合"卡死 ===')
const l0 = g.log.length
/* 尝试推进：不应需要日本来 end_seg1 */
let guard = 0
while (g.prelude.resolving && g.prelude.resolving.stage === 'seg1_done' && guard++ < 3) {
	g = rules.action(g, 'Allies', 'prelude_end_seg1', {})
}
const newLogs = g.log.slice(l0).map(String)
ln('   新日志: ' + JSON.stringify(newLogs.slice(0, 6)))
ok(!newLogs.some(x => x.indexOf('不是你的回合') >= 0), '【核心】没有"不是你的回合"')
ok(!g.prelude.resolving || g.prelude.resolving.stage !== 'seg1_done',
	'没有停在 seg1_done 等日本决策')

ln('')
ln('=== 3) 两张标记都建立，但没有无限互打 ===')
const pact = (g.ongoing||{}).soviet_japan_pact || {}
ln('   pact keys=' + JSON.stringify(Object.keys(pact)))
ok(!!pact['18006'], '18006 标记存在')
ok(!!pact['18407'], '【核心】18407 标记也存在（对方免费打出的效果生效）')
const jpDeck = (g.prelude.decks['日本'] || []).length
const suDeck = (g.prelude.decks['苏联'] || []).length
ln('   日本牌堆=' + jpDeck + '  苏联牌堆=' + suDeck)
ok(g.log.filter(x => String(x).indexOf('被打出《日苏中立条约》') >= 0).length <= 1 &&
	g.log.filter(x => String(x).indexOf('被打出《苏日中立条约》') >= 0).length <= 1,
	'【核心】没有无限互打')

console.log('')
console.log('结果：' + pass + ' PASS / ' + fail + ' FAIL')
