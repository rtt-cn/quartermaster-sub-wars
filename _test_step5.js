/* 第 5 步验收：牌耗尽 / tension>=10 / 跳过无牌国 / 剔 5 张 */
const rules = require('./rules.js')
const { settle } = require('./_test_util.js')

let pass = 0, fail = 0
function ok(c, name) { c ? (pass++, console.log('   PASS  ' + name)) : (fail++, console.log('   FAIL  ' + name)) }
function ln(s) { console.log(s) }

function startPrelude(seed) {
	let g = rules.setup(seed, 'Episode 2', {})
	for (let k = 0; k < 6; k++) {
		const n = g.current_nation
		const h = (g.hands[n] || []).slice(0, 3)
		g = rules.action(g, g.active, 'opening_discard', { cards: h })
	}
	return g
}

/* ---------- 0) 剔 5 张正式牌 ---------- */
ln('=== 0) 规则书 B 节：剔除 5 张正式牌 ===')
const g0 = startPrelude(11)
const REMOVE = ['伪满洲国', '卢沟桥事变', '苏德友好条约', '埃塞俄比亚战争后勤', '花园口决堤']
const allFormal = []
for (const n of Object.keys(g0.decks)) {
	const cards = (g0.decks[n] || []).concat(g0.hands[n] || [])
	for (const id of cards) {
		const c = require('./cards.js').CARD_BY_ID[id] || require('./cards.js').CARD_BY_ID[String(id)]
		if (c && REMOVE.indexOf(c.name) >= 0) allFormal.push(n + ':' + c.name)
	}
}
ln('   牌堆+手牌中残留：' + (allFormal.length ? allFormal.join(', ') : '（无，正确）'))
ok(allFormal.length === 0, '5 张正式牌已从牌堆删除')

/* ---------- 1) 牌耗尽结束 ---------- */
ln('')
ln('=== 1) 一路打到牌耗尽 ===')
let g = startPrelude(22)
let steps = 0
while (!g.prelude.ended && steps < 600) {
	g = settle(g, g.active)                 /* 走完分步 / 代价 / 二选一 */
	if (g.prelude.ended) break
	const n = g.prelude.current_nation
	const hand = g.prelude.hands[n] || []
	const deck = g.prelude.decks[n] || []
	if (hand.length) g = rules.action(g, g.active, 'prelude_play_hand', { card: hand[0] })
	else if (deck.length) g = rules.action(g, g.active, 'prelude_play_top', {})
	else break
	steps++
}
g = settle(g, g.active)
ln('   用了 ' + steps + ' 步；ended=' + g.prelude.ended + '  原因=' + g.prelude.end_reason)
ok(g.prelude.ended === true, '前奏已结束')
/*
 * 【2026-11-28】18301《不信任动议案》带 [紧张度+1]，这个 seed 下会先撞到
 * 紧张度上限（10）而不是把牌堆打空 —— 两种都是合法结束原因。
 * 牌耗尽那条路径由本文件第 2 段（六国全空）单独覆盖，不会失去保护。
 */
ok(g.prelude.end_reason === 'deck_empty' || g.prelude.end_reason === 'tension',
	'结束原因合法（实际 ' + g.prelude.end_reason + '）')
ok(g.prelude.active === false, 'active 置 false')
ok(g.turn === 1, '正式 turn = 1')
ok(g.turn_phase === 'resource', '正式相位 = resource（第一相位）')
ok(g.current_nation === '德国', '正式第一回合从德国开始')
ok(Object.keys(g.prelude.hands).length === 0, '前奏手牌已清空')
const endLog = g.log.filter(x => String(x).indexOf('前奏】结束') >= 0)
ok(endLog.length === 1, '日志有且仅有一条「前奏结束」')
ln('   ' + (endLog[0] || ''))

/* ---------- 2) tension >= 10 结束（等回合走完）---------- */
ln('')
ln('=== 2) 紧张度达到 10 ===')
let g2 = startPrelude(33)
g2.prelude.tension = 10
ln('   人为设 tension=10，当前国=' + g2.prelude.current_nation)
const curN = g2.prelude.current_nation
const h2 = g2.prelude.hands[curN].slice()
g2 = rules.action(g2, g2.active, 'prelude_play_hand', { card: h2[0] })
ln('   打出 1 张后：ended=' + g2.prelude.ended + '  原因=' + g2.prelude.end_reason)
ok(g2.prelude.ended === true, 'tension 达到上限后结束')
ok(g2.prelude.end_reason === 'tension', '结束原因 = tension')
ln('   日志：' + (g2.log.filter(x => String(x).indexOf('前奏】结束') >= 0).pop() || ''))

/* ---------- 3) 跳过无牌国 ---------- */
ln('')
ln('=== 3) 跳过既无手牌也无牌堆的国家 ===')
let g3 = startPrelude(44)
/* 清空日本，让它在轮到之前就是空国 */
g3.prelude.hands['日本'] = []
g3.prelude.decks['日本'] = []
/*
 * 移走 18301《不信任动议案》：它会给自己一个额外行动阶段（方案 B：保留手牌、不换国），
 * 一旦在推进循环里被打出，current_nation 就会停在该国，本段"英国->苏联"的断言无从成立。
 * 这不是 bug，是那张牌的预期效果 —— 但会干扰这一段想验证的"空国被跳过"。
 */
for (const n of Object.keys(g3.prelude.hands)) {
	g3.prelude.hands[n] = (g3.prelude.hands[n] || []).filter(x => x !== '18301')
	g3.prelude.decks[n] = (g3.prelude.decks[n] || []).filter(x => x !== '18301')
}
let guard = 0
while (g3.prelude.current_nation !== '英国' && guard < 20) {
	g3 = settle(g3, g3.active)
	const n = g3.prelude.current_nation
	const hand = g3.prelude.hands[n] || []
	const deck = g3.prelude.decks[n] || []
	if (hand.length) g3 = rules.action(g3, g3.active, 'prelude_play_hand', { card: hand[0] })
	else if (deck.length) g3 = rules.action(g3, g3.active, 'prelude_play_top', {})
	else break
	guard++
}
ln('   现在轮到=' + g3.prelude.current_nation)
/*
 * 手牌固定为《一代人的和平》(18304)：无第二段、无额外行动阶段。
 * 否则随机抽到 18301《不信任动议案》会给自己一个额外行动阶段，
 * current_nation 故意不换国 —— 那是正确行为，但会让本段"英国->苏联"的断言失效。
 */
g3.prelude.hands['英国'] = ['18304']
const h3 = ['18304']
g3 = rules.action(g3, g3.active, 'prelude_play_hand', { card: h3[0] })
/* 卡牌结算改人工推进后，打完必须 settle 才会推进到下一国 */
g3 = settle(g3, g3.active)
ln('   英国打完后轮到=' + g3.prelude.current_nation + '（应跳过日本到苏联）')
ok(g3.prelude.current_nation === '苏联', '空国被跳过（英国 -> 苏联）')
const skipLog = g3.log.filter(x => String(x).indexOf('跳过') >= 0)
ok(skipLog.length >= 1, '日志记录了跳过')
ln('   ' + (skipLog[skipLog.length - 1] || ''))

/* ---------- 4) 全部为空才结束 ---------- */
ln('')
ln('=== 4) 六国全空 -> 结束 ===')
let g4 = startPrelude(55)
for (const n of Object.keys(g4.prelude.hands)) {
	g4.prelude.hands[n] = []
	g4.prelude.decks[n] = []
}
const curN4 = g4.prelude.current_nation
g4.prelude.hands[curN4] = ['X']
g4 = rules.action(g4, g4.active, 'prelude_play_hand', { card: 'X' })
ln('   ended=' + g4.prelude.ended + '  原因=' + g4.prelude.end_reason)
ok(g4.prelude.ended === true, '六国全空后结束')
ok(g4.prelude.end_reason === 'deck_empty', '原因仍是牌耗尽')

console.log('')
console.log('结果：' + pass + ' PASS / ' + fail + ' FAIL')
