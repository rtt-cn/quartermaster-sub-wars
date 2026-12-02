/* 18301 不信任动议案：[紧张度+1] 摸2张前奏牌。[失去2分] 执行1个前奏行动阶段 */
const rules = require('./rules.js')
const I = rules._internal

let pass = 0, fail = 0
function ok(x, name) { x ? (pass++, console.log('   PASS  ' + name)) : (fail++, console.log('   FAIL  ' + name)) }
function ln(s) { console.log(s) }

function fresh(hand) {
	let g = rules.setup(20261127, 'Episode 2', {})
	for (let k = 0; k < 6; k++) {
		const n = g.current_nation
		const h = (g.hands[n] || []).slice(0, 3)
		g = rules.action(g, g.active, 'opening_discard', { cards: h })
	}
	/*
	 * 清掉其他国家，只给【苏联】留一张牌当作"下一个国家"——
	 * 否则 nextNation 绕一圈又回到英国，看不出"确实换国了"。
	 */
	for (const n of Object.keys(g.prelude.decks)) {
		if (n !== '英国') { g.prelude.decks[n] = []; g.prelude.hands[n] = [] }
	}
	g.prelude.decks['苏联'] = ['18309']
	g.prelude.current_nation = '英国'
	g.prelude.turn_phase = 'action'
	g.prelude.hands['英国'] = hand
	g.current_nation = '英国'
	g.active = 'Allies'
	return g
}

ln('=== 1) seg1：紧张度 +1，摸 2 张【前奏牌】===')
let g = fresh(['18301', '18304'])
const t0 = g.prelude.tension
const hand0 = (g.prelude.hands['英国'] || []).length
const deck0 = (g.prelude.decks['英国'] || []).length
g = rules.action(g, 'Allies', 'prelude_play_hand', { card: '18301' })
ln('   tension ' + t0 + ' -> ' + g.prelude.tension +
	'  手牌 ' + hand0 + ' -> ' + (g.prelude.hands['英国'] || []).length +
	'  牌堆 ' + deck0 + ' -> ' + (g.prelude.decks['英国'] || []).length)
ok(g.prelude.tension === t0 + 1, '代价：紧张度 +1')
ok((g.prelude.decks['英国'] || []).length === deck0 - 2, '前奏牌堆 -2')
ok(g.log.some(x => String(x).indexOf('摸 2 张前奏牌') >= 0), '日志写明摸的是前奏牌')

ln('')
ln('=== 2) 走完 seg1 -> 询问 seg2 ===')
if (g.prelude.resolving && g.prelude.resolving.stage === 'seg1_done') {
	g = rules.action(g, 'Allies', 'prelude_end_seg1', {})
}
const v = rules.view(g, 'Allies').prelude
ln('   pending=' + (v.pending && v.pending.kind))
ok(v.pending && v.pending.kind === 'choice', '询问第二段')

ln('')
ln('=== 3) seg2：失去 2 分 -> 获得额外行动阶段 ===')
const s0 = g.score.allies || 0
const handBeforeExtra = (g.prelude.hands['英国'] || []).length
g = rules.action(g, 'Allies', 'prelude_choose_option', { key: 'yes' })
ln('   分数 ' + s0 + ' -> ' + (g.score.allies || 0) +
	'  extra_action=' + (g.prelude.extra_action || 0))
ok((g.score.allies || 0) === s0 - 2, 'seg2 代价：失去 2 分')
ok((g.prelude.extra_action || 0) === 1, '记下 1 个额外行动阶段')
ok(g.log.some(x => String(x).indexOf('额外执行 1 个行动阶段') >= 0), '日志提示')

ln('')
ln('=== 4) 结束行动阶段 -> 保留手牌、不摸牌、阶段拨回 action ===')
const deckBefore = (g.prelude.decks['英国'] || []).length
const handBefore = (g.prelude.hands['英国'] || []).slice()
g = rules.action(g, 'Allies', 'prelude_advance_phase', {})
const handAfter = (g.prelude.hands['英国'] || []).slice()
const deckAfter = (g.prelude.decks['英国'] || []).length
ln('   phase=' + g.prelude.turn_phase + '  current=' + g.prelude.current_nation)
ln('   手牌 ' + handBefore.length + ' -> ' + handAfter.length +
	'（内容不变=' + (JSON.stringify(handBefore) === JSON.stringify(handAfter)) + '）')
ln('   牌堆 ' + deckBefore + ' -> ' + deckAfter)
ln('   extra_action=' + (g.prelude.extra_action || 0) + '  play_done=' + !!g.prelude.play_done['英国'])
ok(g.prelude.turn_phase === 'action', '阶段拨回 action')
ok(g.prelude.current_nation === '英国', '仍是英国（未换国）')
ok(JSON.stringify(handBefore) === JSON.stringify(handAfter), '手牌完整保留（没被弃光重摸）')
ok(deckBefore === deckAfter, '没有摸牌')
ok((g.prelude.extra_action || 0) === 0, '额外次数已消耗')
ok(!g.prelude.play_done['英国'], '可以再打一张')

ln('')
ln('=== 5) 额外阶段里再打一张 -> 正常走卡牌阶段并换国 ===')
/*
 * 注意：没有「结束行动阶段」这个动作 —— 一个国家的行动阶段就是【打一张牌】，
 * 打完结算完（advance_phase）就进卡牌阶段。所以这里必须真打一张。
 */
const hExtra = (g.prelude.hands['英国'] || []).slice()
ln('   额外阶段手牌: ' + hExtra.length + ' 张')
ok(hExtra.length > 0, '额外阶段手牌非空（能再打）')
const deckBefore5 = (g.prelude.decks['英国'] || []).length
g = rules.action(g, 'Allies', 'prelude_play_hand', { card: hExtra[0] })
/* 用 settle 把后续（第二段询问等）走完 */
const U = require('./_test_util.js')
g = U.settle(g, 'Allies')
ln('   phase=' + g.prelude.turn_phase + '  current=' + g.prelude.current_nation +
	'  牌堆 ' + deckBefore5 + ' -> ' + (g.prelude.decks['英国'] || []).length)
ok(g.log.some(x => String(x).indexOf('卡牌阶段：摸') >= 0), '这次正常进了卡牌阶段')
ok(g.prelude.current_nation !== '英国' || g.prelude.ended, '已换国或前奏结束')

ln('')
ln('=== 6) 额外次数用完后才换国；换国后清零 ===')
/*
 * 用手牌塞 2 张无副作用的牌（18304 一代人的和平 / 18309 波兰动员都不带第二段），
 * 再加 2 个额外阶段：总共应能打 3 张（原 1 + 额外 2），第 3 张之后才换国。
 */
let g2 = fresh(['18304', '18309', '18306'])
g2.prelude.extra_action = 2
ln('   初始 current=' + g2.prelude.current_nation + '  extra_action=' + g2.prelude.extra_action)

for (let k = 1; k <= 3; k++) {
	const h = (g2.prelude.hands['英国'] || []).slice()
	if (!h.length) { ln('   第 ' + k + ' 张：没牌了'); break }
	g2 = rules.action(g2, 'Allies', 'prelude_play_hand', { card: h[0] })
	g2 = U.settle(g2, 'Allies')
	ln('   第 ' + k + ' 张后 current=' + g2.prelude.current_nation +
		'  extra_action=' + (g2.prelude.extra_action || 0) +
		'  phase=' + g2.prelude.turn_phase)
}

ln('   最终 current=' + g2.prelude.current_nation +
	'  extra_action=' + (g2.prelude.extra_action || 0))
ok((g2.prelude.extra_action || 0) === 0, '额外次数已耗尽')
ok(g2.prelude.current_nation !== '英国', '次数用完后正常换国（到了苏联）')

console.log('')
console.log('结果：' + pass + ' PASS / ' + fail + ' FAIL')
