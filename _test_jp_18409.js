/* 18409 天羽声明
 * [紧张度+1] 获得1分。[除非英国或美国弃置1张手牌] 获得3分。
 *
 * 复用参考（每次复用都给出对象）：
 *   blocker 三字段 <- 14903 进军莱茵兰
 *   score +1/+3    <- 18309 波兰动员 / 18403
 *   tension +1     <- 18402 / 18408
 *   多目标队列     <- engine.askBlocker 的 answerers（首次使用）
 */
const rules = require('./rules.js')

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
	g.prelude.current_nation = '日本'
	g.prelude.turn_phase = 'action'
	g.current_nation = '日本'
	g.active = 'Axis'
	g.prelude.hands['日本'] = hand || ['18409']
	return g
}
function toBlocker(g) {
	g = rules.action(g, 'Axis', 'prelude_play_hand', { card: '18409' })
	g = rules.action(g, 'Axis', 'prelude_end_seg1', {})
	const ch = rules.view(g, 'Axis').prelude.pending
	if (ch && ch.kind === 'choice') g = rules.action(g, 'Axis', 'prelude_choose_option', { key:'yes' })
	return g
}
function ax(g) { return g.score.axis || 0 }

ln('=== 0) 自动进牌堆 + 定义 ===')
{
	const g0 = fresh()
	const jp = (g0.prelude.decks['日本'] || []).concat(g0.prelude.hands['日本'] || [])
	ok(jp.indexOf('18409') >= 0, '18409 已在日本牌堆')
}
const def = require('./prelude/cards.js').EFFECTS['18409']
ln('   ' + JSON.stringify(def))
ok(def.seg1.cost[0].delta === 1 && def.seg1.effect[0].n === 1, 'seg1: 紧张+1 +1分')
ok(def.seg2.blocker.targets.length === 2 &&
	def.seg2.blocker.targets.indexOf('英国')>=0 && def.seg2.blocker.targets.indexOf('美国')>=0,
	'seg2 blocker 多目标 [英国,美国]')
ok(def.seg2.effect[0].n === 3, 'seg2: +3分')

ln('')
ln('=== 1) seg1 强制：紧张+1 +1分 ===')
let g1 = fresh(['18409'])
const a0 = ax(g1), t0 = g1.prelude.tension
g1 = rules.action(g1, 'Axis', 'prelude_play_hand', { card: '18409' })
ln('   轴心 ' + a0 + '->' + ax(g1) + '  紧张 ' + t0 + '->' + g1.prelude.tension)
ok(ax(g1) === a0 + 1, 'seg1 +1分')
ok(g1.prelude.tension === t0 + 1, 'seg1 紧张+1')

ln('')
ln('=== 2) 多目标队列：先问英国，跳过则问美国 ===')
let g2 = fresh(['18409'])
g2.hands['英国'] = ['15210#901']   /* 两家都有牌 */
g2.hands['美国'] = ['15220#902']
g2 = toBlocker(g2)
const pd2 = g2.prelude.pending
ln('   answerer=' + (pd2 && pd2.answerer) + '  answerers=' + JSON.stringify(pd2 && pd2.answerers))
ok(pd2 && pd2.kind === 'ask_enemy', '挂起 ask_enemy')
ok(pd2.answerer === '英国', '先问英国（targets 第一个）')
ok(pd2.answerers.length === 2 && pd2.answerers[1] === '美国', '队列含英国+美国')

/* 英国跳过 -> 应问美国 */
g2 = rules.action(g2, 'Allies', 'prelude_enemy_answer', { pass: true })
const pd2b = g2.prelude.pending
ln('   英国跳过后 answerer=' + (pd2b && pd2b.answerer))
ok(pd2b && pd2b.answerer === '美国', '英国跳过 -> 问美国')

/* 美国也跳过 -> +3 分生效 */
const a2 = ax(g2)
g2 = rules.action(g2, 'Allies', 'prelude_enemy_answer', { pass: true })
ln('   两家都跳过: 轴心 ' + a2 + '->' + ax(g2))
ok(ax(g2) === a2 + 3, '【核心】都跳过 -> +3分')

ln('')
ln('=== 3) 任一弃牌 -> 阻止，只 +1 分 ===')
let g3 = fresh(['18409'])
g3.hands['英国'] = ['15210#903']
g3.hands['美国'] = ['15220#904']
const a3Before = ax(g3)
g3 = toBlocker(g3)
const hUK0 = g3.hands['英国'].length
g3 = rules.action(g3, 'Allies', 'prelude_enemy_answer', { drop: ['15210#903'] })
ln('   英国手牌 ' + hUK0 + '->' + g3.hands['英国'].length +
	'  轴心 ' + a3Before + '->' + ax(g3))
ok(g3.hands['英国'].length === hUK0 - 1, '英国弃了 1 张')
ok(ax(g3) === a3Before + 1, '【核心】阻止 -> 只 +1分')

ln('')
ln('=== 4) 英国无手牌 -> payable 过滤，直接问美国 ===')
let g4 = fresh(['18409'])
g4.hands['英国'] = []
g4.hands['美国'] = ['15220#905']
g4 = toBlocker(g4)
const pd4 = g4.prelude.pending
ln('   answerer=' + (pd4 && pd4.answerer) + '  answerers=' + JSON.stringify(pd4 && pd4.answerers))
ok(pd4 && pd4.answerer === '美国', '【核心】英国付不起 -> 直接问美国')
ok(pd4.answerers.length === 1, '队列只剩美国')

ln('')
ln('=== 5) 两家都无手牌 -> 不问，直接 +3 ===')
let g5 = fresh(['18409'])
g5.hands['英国'] = []
g5.hands['美国'] = []
const a5before = ax(g5)
g5 = toBlocker(g5)
ln('   pending=' + (g5.prelude.pending && g5.prelude.pending.kind) +
	'  轴心 ' + a5before + '->' + ax(g5))
ok(!g5.prelude.pending || g5.prelude.pending.kind !== 'ask_enemy', '没人付得起 -> 不挂起')
/* seg1 已 +1，seg2 再 +3，合计 +4 */
ok(ax(g5) === a5before + 4, '直接 +3分（加 seg1 共 +4）')

console.log('')
console.log('结果：' + pass + ' PASS / ' + fail + ' FAIL')
