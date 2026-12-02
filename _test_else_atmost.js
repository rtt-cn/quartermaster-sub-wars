/* 先验 18411 需要的三条机制：
 *   ① discard_hand atMost:true —— 0~n 张都接受
 *   ② seg2.elseEffect —— 跳过第二段时执行的分支
 *   ③ draw nFrom:'discarded' —— 抽「本牌弃牌数」张新牌
 *
 * 用虚构测试牌验证机制本身，不涉及 18411 卡面。
 */
const rules = require('./rules.js')
const I = rules._internal

let pass = 0, fail = 0
function ok(x, name) { x ? (pass++, console.log('   PASS  ' + name)) : (fail++, console.log('   FAIL  ' + name)) }
function ln(s) { console.log(s) }

const P = require('./prelude/index.js')
P.EFFECTS['TEST_ELSE'] = {
	name: '（测试）至多弃牌+双分支抽牌',
	seg1: {
		cost: [{ op:'discard_hand', n:3, atMost:true }],
		effect: [],
	},
	seg2: {
		cost: [{ op:'score', n:-2 }],
		effect: [{ op:'draw', nFrom:'discarded' }],
		elseEffect: [{ op:'draw', nFrom:'discarded' }],
	},
}

function fresh(hand) {
	let g = rules.setup(20261127, 'Episode 2', {})
	for (let k = 0; k < 6; k++) {
		const n = g.current_nation
		const h = (g.hands[n] || []).slice(0, 3)
		g = rules.action(g, g.active, 'opening_discard', { cards: h })
	}
	g.prelude.current_nation = '日本'
	g.prelude.turn_phase = 'action'
	g.current_nation = '日本'
	g.active = 'Axis'
	g.prelude.hands['日本'] = ['TEST_ELSE']
	g.hands['日本'] = hand || ['15200#901','15201#902','15202#903','15203#904']
	return g
}
function formalDeck(g) { return (g.decks['日本'] || []).length }

ln('=== 0) 参考对象检查 ===')
ok(P.EFFECTS['TEST_ELSE'].seg2.elseEffect !== undefined, '测试牌带 elseEffect')
ok(typeof I.draw_cards !== 'undefined' || typeof I.drawCards !== 'undefined' ||
	require('fs').readFileSync(__dirname+'/prelude/engine.js','utf8').indexOf('eff.op === \'draw\'')>=0,
	'draw op 存在')

ln('')
ln('=== 1) atMost：弃 0 张也能提交 ===')
let g0 = fresh()
g0 = rules.action(g0, 'Axis', 'prelude_play_hand', { card: 'TEST_ELSE' })
const pd0 = g0.prelude.pending
ln('   pending=' + (pd0 && pd0.kind) + ' atMost=' + (pd0 && pd0.atMost))
ok(pd0 && pd0.kind === 'discard_hand', 'seg1 挂起弃牌')
ok(pd0.atMost === true, 'pending 带 atMost=true')
g0 = rules.action(g0, 'Axis', 'prelude_pay_cards', { cards: [] })
ln('   弃0张后 resolving=' + JSON.stringify(g0.prelude.resolving &&
	{discarded:g0.prelude.resolving.discarded, stage:g0.prelude.resolving.stage}))
ok(Array.isArray(g0.prelude.resolving.discarded), '【核心】resolving.discarded 已记录')
ok(g0.prelude.resolving.discarded.length === 0, '弃 0 张，discarded=[]')

ln('')
ln('=== 2) atMost：弃 2 张，discarded 记录 2 个 id ===')
let g1 = fresh()
g1 = rules.action(g1, 'Axis', 'prelude_play_hand', { card: 'TEST_ELSE' })
const pick2 = g1.prelude.pending.candidates.slice(0, 2)
g1 = rules.action(g1, 'Axis', 'prelude_pay_cards', { cards: pick2 })
ln('   discarded=' + JSON.stringify(g1.prelude.resolving.discarded))
ok(g1.prelude.resolving.discarded.length === 2, '【核心】弃 2 张，discarded 记录 2 个')
ok(g1.prelude.resolving.discarded[0] === pick2[0], '记录的就是弃掉的实例 id')

ln('')
ln('=== 3) elseEffect：跳过 seg2 时执行（不扣分也抽牌）===')
let g2 = fresh()
g2 = rules.action(g2, 'Axis', 'prelude_play_hand', { card: 'TEST_ELSE' })
g2 = rules.action(g2, 'Axis', 'prelude_pay_cards',
	{ cards: g2.prelude.pending.candidates.slice(0, 2) })  /* 弃2张 */
g2 = rules.action(g2, 'Axis', 'prelude_end_seg1', {})
const ch = rules.view(g2, 'Axis').prelude.pending
ln('   choice=' + (ch && ch.kind))
ok(ch && ch.kind === 'choice', 'seg2 询问')
const deckBefore = formalDeck(g2)
const scBefore = g2.score.axis || 0
g2 = rules.action(g2, 'Axis', 'prelude_choose_option', { key: 'no' })   /* 跳过 */
ln('   正式牌堆 ' + deckBefore + '->' + formalDeck(g2) + '  分 ' + scBefore + '->' + (g2.score.axis||0))
ok(formalDeck(g2) === deckBefore - 2, '【核心】elseEffect 执行：抽了 discarded 张（2张）新牌')
ok((g2.score.axis||0) === scBefore, '不扣分')

ln('')
ln('=== 4) effect 分支：执行 seg2 也抽同样的牌 ===')
let g3 = fresh()
g3 = rules.action(g3, 'Axis', 'prelude_play_hand', { card: 'TEST_ELSE' })
g3 = rules.action(g3, 'Axis', 'prelude_pay_cards',
	{ cards: g3.prelude.pending.candidates.slice(0, 3) })  /* 弃3张 */
g3 = rules.action(g3, 'Axis', 'prelude_end_seg1', {})
const deckBefore3 = formalDeck(g3)
const scBefore3 = g3.score.axis || 0
g3 = rules.action(g3, 'Axis', 'prelude_choose_option', { key: 'yes' })
ln('   正式牌堆 ' + deckBefore3 + '->' + formalDeck(g3) + '  分 ' + scBefore3 + '->' + (g3.score.axis||0))
ok((g3.score.axis||0) === scBefore3 - 2, '扣分 -2')
ok(formalDeck(g3) === deckBefore3 - 3, '【核心】effect 执行：抽了 discarded 张（3张）新牌')

ln('')
ln('=== 5) 弃 0 张时两分支都不抽 ===')
let g4 = fresh([])
g4.hands['日本'] = ['15200#905']
g4 = rules.action(g4, 'Axis', 'prelude_play_hand', { card: 'TEST_ELSE' })
g4 = rules.action(g4, 'Axis', 'prelude_pay_cards', { cards: [] })
g4 = rules.action(g4, 'Axis', 'prelude_end_seg1', {})
const deckBefore4 = formalDeck(g4)
g4 = rules.action(g4, 'Axis', 'prelude_choose_option', { key: 'no' })
ln('   正式牌堆 ' + deckBefore4 + '->' + formalDeck(g4))
ok(formalDeck(g4) === deckBefore4, '弃0张 -> 不抽牌')

delete P.EFFECTS['TEST_ELSE']

console.log('')
console.log('结果：' + pass + ' PASS / ' + fail + ' FAIL')
