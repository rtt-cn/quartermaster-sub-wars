/* 18300 军情五处：检视前奏牌堆顶 3 张，任意排列置顶/置底 */
const rules = require('./rules.js')
const I = rules._internal

let pass = 0, fail = 0
function ok(x, name) { x ? (pass++, console.log('   PASS  ' + name)) : (fail++, console.log('   FAIL  ' + name)) }
function ln(s) { console.log(s) }

function fresh(hand) {
	let g = rules.setup(20261127, 'Episode 2', { preludeOnly: '英国' })
	for (let k = 0; k < 6; k++) {
		const n = g.current_nation
		const h = (g.hands[n] || []).slice(0, 3)
		g = rules.action(g, g.active, 'opening_discard', { cards: h })
	}
	g.prelude.current_nation = '英国'
	g.prelude.turn_phase = 'action'
	g.prelude.hands['英国'] = hand
	g.current_nation = '英国'
	g.active = 'Allies'
	return g
}

ln('=== 1) 打出 -> 挂起 reorder_deck + 写入 game.peek ===')
let g = fresh(['18300'])
const deck0 = (g.prelude.decks['英国'] || []).slice()
ln('   牌堆顶 5 张: ' + deck0.slice(0, 5).join(', ') + '（共 ' + deck0.length + ' 张）')

g = rules.action(g, 'Allies', 'prelude_play_hand', { card: '18300' })
const pd = g.prelude.pending
ln('   pending=' + (pd && pd.kind) + '  检视=' + JSON.stringify(pd && pd.picked))
ok(pd && pd.kind === 'reorder_deck', '挂起 reorder_deck')
ok((pd.picked || []).length === 3, '检视 3 张')
ok(JSON.stringify(pd.picked) === JSON.stringify(deck0.slice(0, 3)), '检视的就是牌堆顶 3 张')

ln('')
ln('   game.peek:')
ln('     ' + JSON.stringify({ card: g.peek.card, topBottom: g.peek.topBottom, viewer: g.peek.viewer, cards: g.peek.cards }))
ok(!!g.peek, '写了 game.peek（客户端据此弹排列框）')
ok(g.peek.topBottom === true, 'topBottom = true（每张可选顶/底）')
ok(g.peek.viewer === '英国', 'viewer = 英国（只有他能看到）')

ln('')
ln('=== 2) 视图下发 peek 与 pending ===')
const v = rules.view(g, 'Allies').prelude
const vp = rules.view(g, 'Allies')
ln('   view.peek = ' + JSON.stringify(vp.peek && { count: vp.peek.count, topBottom: vp.peek.topBottom, cards: vp.peek.cards }))
ln('   view.prelude.pending.kind = ' + (v.pending && v.pending.kind))
ok(vp.peek && vp.peek.count === 3, 'view.peek 下发 3 张')
ok(vp.peek && vp.peek.topBottom === true, 'view.peek.topBottom = true')
ok(v.pending && v.pending.kind === 'reorder_deck', 'view.prelude.pending 下发 reorder_deck')
/* 同阵营可见、敌对不可见 */
const foe = rules.view(g, 'axis')
ok(!foe.peek, '敌对阵营看不到 peek（保密裁剪）')

ln('')
ln('=== 3) 提交排列：A置顶 / B置底 / C置顶 ===')
const A = pd.picked[0], B = pd.picked[1], C = pd.picked[2]
ln('   A=' + A + '  B=' + B + '  C=' + C)
ln('   规则：顶组 order 升序 -> 逆序 unshift；底组 order 升序 -> 依次 push')
g = rules.action(g, 'Allies', 'prelude_reorder', {
	placement: [
		{ id: A, where: 'top', order: 0 },
		{ id: B, where: 'bottom', order: 1 },
		{ id: C, where: 'top', order: 2 },
	],
})
const deck1 = g.prelude.decks['英国'] || []
ln('   新牌堆顶 4 张: ' + deck1.slice(0, 4).join(', '))
ln('   新牌堆底 1 张: ' + deck1[deck1.length - 1])
/* 期望：[A, C, ...中间..., B] */
ok(deck1[0] === A, '第 1 张 = A（顶组 order 最小，最靠近顶）')
ok(deck1[1] === C, '第 2 张 = C（顶组 order 次之）')
ok(deck1[deck1.length - 1] === B, '最后 1 张 = B（置底）')
ok(deck1.length === deck0.length, '总张数不变')
ok(!g.peek, 'game.peek 已清空')
ok(!g.prelude.pending, 'pending 已清空')

ln('')
ln('=== 4) 非法排列被拒 ===')
let g2 = fresh(['18300'])
g2 = rules.action(g2, 'Allies', 'prelude_play_hand', { card: '18300' })
const pd2 = g2.prelude.pending
/* 4-1 数量不对 */
g2 = rules.action(g2, 'Allies', 'prelude_reorder', { placement: [{ id: pd2.picked[0], where: 'top', order: 0 }] })
ln('   只交 1 张: pending=' + (g2.prelude.pending && g2.prelude.pending.kind))
ok(g2.prelude.pending && g2.prelude.pending.kind === 'reorder_deck', '数量不对 -> 拒绝，挂起保留')
/* 4-2 牌不对 */
g2 = rules.action(g2, 'Allies', 'prelude_reorder', {
	placement: [
		{ id: pd2.picked[0], where: 'top', order: 0 },
		{ id: pd2.picked[1], where: 'top', order: 1 },
		{ id: 'NOT_A_CARD', where: 'top', order: 2 },
	],
})
ln('   含非法 id: pending=' + (g2.prelude.pending && g2.prelude.pending.kind))
ok(g2.prelude.pending && g2.prelude.pending.kind === 'reorder_deck', '牌不一致 -> 拒绝，挂起保留')

ln('')
ln('=== 5) seg2：失去 2 分 -> 打出牌堆顶 ===')
let g3 = fresh(['18300'])
g3 = rules.action(g3, 'Allies', 'prelude_play_hand', { card: '18300' })
const pd3 = g3.prelude.pending
g3 = rules.action(g3, 'Allies', 'prelude_reorder', {
	placement: pd3.picked.map((id, i) => ({ id: id, where: 'top', order: i })),
})
let vv = rules.view(g3, 'Allies').prelude
ln('   stage=' + (vv.resolving && vv.resolving.stage))
if (g3.prelude.resolving && g3.prelude.resolving.stage === 'seg1_done') {
	g3 = rules.action(g3, 'Allies', 'prelude_end_seg1', {})
}
vv = rules.view(g3, 'Allies').prelude
ok(vv.pending && vv.pending.kind === 'choice', '询问第二段')
const s0 = g3.score.allies || 0
const d0 = (g3.prelude.decks['英国'] || []).length
g3 = rules.action(g3, 'Allies', 'prelude_choose_option', { key: 'yes' })
ln('   分数 ' + s0 + ' -> ' + (g3.score.allies || 0) + '  牌堆 ' + d0 + ' -> ' + (g3.prelude.decks['英国'] || []).length)
/*
 * seg2 会打出牌堆顶，若那张是加分牌（如 18304 一代人的和平 +3），总分会被抬高。
 * 所以只验证【代价确实扣了 2 分】，不验证最终总分。
 */
ok(g3.log.some(x => String(x).indexOf('代价：分数 -2') >= 0), 'seg2 代价：失去 2 分')
ok(g3.log.some(x => String(x).indexOf('嵌套打出牌堆顶') >= 0), 'seg2 效果：打出牌堆顶')

ln('')
ln('=== 6) 牌堆不足 3 张时按实际张数 ===')
let g4 = fresh(['18300'])
g4.prelude.decks['英国'] = ['18304', '18309']
g4 = rules.action(g4, 'Allies', 'prelude_play_hand', { card: '18300' })
const pd4 = g4.prelude.pending
ln('   pending=' + (pd4 && pd4.kind) + '  检视=' + JSON.stringify(pd4 && pd4.picked))
ok(pd4 && pd4.kind === 'reorder_deck' && pd4.picked.length === 2, '只有 2 张就检视 2 张')

ln('')
ln('=== 7) 牌堆只有 1 张 -> 不挂起 ===')
let g5 = fresh(['18300'])
g5.prelude.decks['英国'] = ['18304']
g5 = rules.action(g5, 'Allies', 'prelude_play_hand', { card: '18300' })
ln('   pending=' + (g5.prelude.pending && g5.prelude.pending.kind))
ok(!g5.prelude.pending, '不挂起（单张无需重排）')
ok(g5.log.some(x => String(x).indexOf('只剩 1 张') >= 0), '日志说明原因')

console.log('')
console.log('结果：' + pass + ' PASS / ' + fail + ' FAIL')
