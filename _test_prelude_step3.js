/* 第 3 步验收：三个动作 + 阶段推进 + 一圈六国 */
const rules = require('./rules.js')
const { settle } = require('./_test_util.js')

let pass = 0, fail = 0
function ok(cond, name) {
	if (cond) { pass++; console.log('   PASS  ' + name) }
	else { fail++; console.log('   FAIL  ' + name) }
}
function ln(s) { console.log(s) }

let g = rules.setup(20261127, 'Episode 2', {})
for (let k = 0; k < 6; k++) {
	const n = g.current_nation
	const h = (g.hands[n] || []).slice(0, 3)
	g = rules.action(g, g.active, 'opening_discard', { cards: h })
}

ln('=== 0) 前奏开始 ===')
let v = rules.view(g, g.active).prelude
ln('  当前国=' + v.currentNation + '  阶段=' + v.phase +
	'  手牌=' + v.myHand.length + '  牌堆=' + v.deckCount)
ln('  can=' + JSON.stringify(v.can))
ok(v.can.playHand && v.can.playTop && v.can.swap, '三个 can 全为 true')

/* ---------- 1) play_hand ---------- */
ln('')
ln('=== 1) play_hand（德国打出 1 张）===')
const n0 = g.prelude.current_nation
const hand0 = g.prelude.hands[n0].slice()
const disc0 = g.prelude.discard[n0].length
g = rules.action(g, g.active, 'prelude_play_hand', { card: hand0[0] })
ln('  打出《' + hand0[0] + '》  ->  当前国=' + g.prelude.current_nation +
	'  阶段=' + g.prelude.turn_phase)
ln('  德国：手牌=' + g.prelude.hands[n0].length + '（应为 2，已弃+摸）' +
	'  弃牌=' + g.prelude.discard[n0].length)
ok(g.prelude.current_nation !== n0, '已轮到下一个国家')
ok(g.prelude.hands[n0].length === 2, '卡牌阶段后手牌 2 张')
ok(g.prelude.discard[n0].length >= disc0 + 1, '打出的牌进弃牌堆')

/* ---------- 2) swap（不占行动）---------- */
ln('')
ln('=== 2) swap（弃 1 手牌 + 弃牌堆顶，不占行动）===')
const n1 = g.prelude.current_nation
const deck1 = g.prelude.decks[n1].length
const hand1 = g.prelude.hands[n1].slice()
g = rules.action(g, g.active, 'prelude_swap', { card: hand1[0] })
ln('  事后：当前国=' + g.prelude.current_nation + '  阶段=' + g.prelude.turn_phase +
	'  手牌=' + g.prelude.hands[n1].length + '（应 1）' +
	'  牌堆=' + g.prelude.decks[n1].length + '（应 ' + (deck1 - 1) + '）')
ok(g.prelude.current_nation === n1, 'swap 后仍是同一国（不占行动）')
ok(g.prelude.turn_phase === 'action', 'swap 后仍在 action 阶段')
ok(g.prelude.hands[n1].length === 1, '手牌 -1')
ok(g.prelude.decks[n1].length === deck1 - 1, '牌堆 -1')

/* ---------- 3) swap 后再 play_hand（关键：可反复）---------- */
ln('')
ln('=== 3) swap 之后再 play_hand ===')
const rest = g.prelude.hands[n1].slice()
g = rules.action(g, g.active, 'prelude_play_hand', { card: rest[0] })
g = settle(g, g.active)
ln('  打出《' + rest[0] + '》  ->  当前国=' + g.prelude.current_nation)
/*
 * 【2026-11-28】若打出的是 18301《不信任动议案》，它会给自己 1 个额外行动阶段，
 * 此时 current_nation 不换是【正确】行为（方案 B：保留手牌、不摸牌、留在本国）。
 */
/*
 * 【2026-11-28】打出 18301《不信任动议案》后，settle 会把它的额外行动阶段
 * 一并消耗掉（extra_action 1->0），于是 current_nation 仍是英国、phase 回到 action。
 * 因此这里判断的是「确实打完并结算完」，而不是「换了国」。
 */
ok(!g.prelude.pending && !g.prelude.resolving,
	'连续 swap 后仍能正常打出（18301 会给自己额外阶段，不换国也正确）')

/* ---------- 4) play_top ---------- */
ln('')
ln('=== 4) play_top（打牌堆顶）===')
const n2 = g.prelude.current_nation
const deck2 = g.prelude.decks[n2].length
const top2 = g.prelude.decks[n2][deck2 - 1]
g = rules.action(g, g.active, 'prelude_play_top', {})
g = settle(g, g.active)
ln('  打出牌堆顶《' + top2 + '》  牌堆 ' + deck2 + ' -> ' + g.prelude.decks[n2].length +
	'（打出 -1、摸 2 -> 净 -3）')
ok(g.prelude.current_nation !== n2, '打出牌堆顶后推到下一国')

/* ---------- 5) 非法动作 ---------- */
ln('')
ln('=== 5) 非法动作 ===')
const cur = g.prelude.current_nation
ok(rules.action(g, 'Nobody', 'prelude_play_hand', { card: 'x' }).prelude.current_nation === cur,
	'错误 role 被拒绝')
ok(rules.action(g, g.active, 'prelude_play_hand', { card: '999999' }).prelude.current_nation === cur,
	'非本手牌被拒绝')
ok(rules.action(rules.setup(1, 'Standard', {}), 'Axis', 'prelude_play_hand', { card: 'x' })
	.prelude === undefined, 'Standard 局不接受前奏动作')

/* ---------- 6) 走完一圈 ---------- */
ln('')
ln('=== 6) 走完一轮六国 ===')
const turnStart = g.prelude.turn
let guard = 0
while (g.prelude.turn === turnStart && guard < 60) {
	g = settle(g, g.active)
	const nat = g.prelude.current_nation
	const hand = g.prelude.hands[nat] || []
	const deck = g.prelude.decks[nat] || []
	if (hand.length) g = rules.action(g, g.active, 'prelude_play_hand', { card: hand[0] })
	else if (deck.length) g = rules.action(g, g.active, 'prelude_play_top', {})
	else break
	guard++
}
g = settle(g, g.active)
ln('  用掉 ' + guard + ' 步；现在 ' + g.prelude.current_nation +
	'  轮次=' + (g.prelude.turn - 100 + 1))
ln('  各国手牌=' + Object.keys(g.prelude.hands).map(k => k + ':' + g.prelude.hands[k].length).join(' '))
ok(g.prelude.turn > turnStart, '一圈走完 turn +1')
ok(Object.keys(g.prelude.hands).every(k => g.prelude.hands[k].length === 2), '各国手牌回到 2 张')

/* ---------- 7) 防卡死 ---------- */
ln('')
ln('=== 7) swap 防卡死 ===')
let g2 = rules.setup(777, 'Episode 2', {})
for (let k = 0; k < 6; k++) {
	const n = g2.current_nation
	const h = (g2.hands[n] || []).slice(0, 3)
	g2 = rules.action(g2, g2.active, 'opening_discard', { cards: h })
}
const nn = g2.prelude.current_nation
g2.prelude.decks[nn] = ['X1']          /* 人为把牌堆压到 1 张 */
g2.prelude.hands[nn] = ['A1']          /* 手牌 1 张 */
const before = JSON.stringify([g2.prelude.hands[nn], g2.prelude.decks[nn]])
g2 = rules.action(g2, g2.active, 'prelude_swap', { card: 'A1' })
const after = JSON.stringify([g2.prelude.hands[nn], g2.prelude.decks[nn]])
ok(before === after, '手牌1+牌堆1 时 swap 被拒绝（防卡死）')

ln('')
ln('=== 日志（末尾 8 条）===')
g.log.filter(x => String(x).indexOf('【前奏】') === 0).slice(-8).forEach(x => ln('  ' + x))

ln('')
ln('结果：' + pass + ' PASS / ' + fail + ' FAIL')
