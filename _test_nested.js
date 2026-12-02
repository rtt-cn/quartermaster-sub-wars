/* 嵌套结算验收 */
const rules = require('./rules.js')
const prelude = require('./prelude/index.js')

let pass = 0, fail = 0
function ok(c, name) { c ? (pass++, console.log('   PASS  ' + name)) : (fail++, console.log('   FAIL  ' + name)) }
function ln(s) { console.log(s) }

/* A：打出 1 张前奏手牌（嵌套） */
prelude.EFFECTS['TNEST'] = {
	name: '测试·嵌套打出',
	seg1: {
		cost: [{ op: 'tension', delta: 1 }],
		effect: [{ op: 'play_prelude_hand', n: 1 }],
	},
}
/* B：加 5 分 */
prelude.EFFECTS['TNEST_B'] = {
	name: '测试·内层A',
	seg1: { effect: [{ op: 'score', n: 5 }] },
}
/* C：紧张度 +2（再嵌一层） */
prelude.EFFECTS['TNEST_C'] = {
	name: '测试·内层B',
	seg1: { effect: [{ op: 'tension', delta: 2 }] },
}
/* D：垫牌，只为了让内层有「多张可选」从而挂起 */
prelude.EFFECTS['TNEST_D'] = {
	name: '测试·垫牌',
	seg1: { effect: [] },
}

function fresh(hand) {
	let g = rules.setup(20261127, 'Episode 2', {})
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

/* ---------- 1) 只有一张手牌：自动嵌套 ---------- */
ln('=== 1) 打出 A，手牌只剩 B -> 自动嵌套打 B ===')
let g = fresh(['TNEST', 'TNEST_B'])
const s0 = g.score.allies || 0
const t0 = g.prelude.tension
g = rules.action(g, 'Allies', 'prelude_play_hand', { card: 'TNEST' })

let v = rules.view(g, 'Allies').prelude
ln('   resolving=' + JSON.stringify(v.resolving && {
	cardId: v.resolving.cardId, stage: v.resolving.stage, depth: v.resolving.depth, chain: v.resolving.chain,
}))
ln('   allies 分 ' + s0 + ' -> ' + (g.score.allies || 0) + '   tension ' + t0 + ' -> ' + g.prelude.tension)
ok((g.score.allies || 0) === s0 + 5, '内层 B 的效果生效（+5 分）')
ok(g.prelude.tension === t0 + 1 + 2 || g.prelude.tension === t0 + 1,
	'紧张度：外层 +1（内层 B 不加）')
ok(g.prelude.hands['英国'].length === 0, '两张前奏手牌都已打出')
ok(v.resolving && v.resolving.stage === 'settled', '全部结算完，停在 settled')
ok(v.resolving.depth === 1, '栈已回到 1 层（只剩外层）')

ln('   日志：')
g.log.filter(x => String(x).indexOf('【前奏】') === 0).slice(-8).forEach(x => ln('     ' + x))

/* ---------- 2) 多张手牌：挂起选牌 ---------- */
ln('')
ln('=== 2) 手牌 3 张 -> 挂起让玩家选 ===')
let g2 = fresh(['TNEST', 'TNEST_B', 'TNEST_C'])
g2 = rules.action(g2, 'Allies', 'prelude_play_hand', { card: 'TNEST' })
v = rules.view(g2, 'Allies').prelude
ln('   pending=' + JSON.stringify(v.pending && { kind: v.pending.kind, candidates: (v.pending.candidates || []).map(c => c.name) }))
ok(v.pending && v.pending.kind === 'nested_play', '挂起 nested_play')
ok((v.pending.candidates || []).length === 2, '候选 = 剩余 2 张')
ok(v.can.playHand === false, '挂起时不能出牌')

const acts = rules.view(g2, 'Allies').actions || {}
ok(acts.prelude_nested_play === 1, '白名单给了 nested_play')

const s2 = g2.score.allies || 0
g2 = rules.action(g2, 'Allies', 'prelude_nested_play', { card: 'TNEST_B' })
ln('   选 B 后：allies 分 ' + s2 + ' -> ' + (g2.score.allies || 0) +
	'  手牌=' + g2.prelude.hands['英国'].length +
	'  stage=' + (g2.prelude.resolving && g2.prelude.resolving.stage) +
	'  depth=' + (g2.prelude.resolving && rules.view(g2, 'Allies').prelude.resolving.depth))
ok((g2.score.allies || 0) === s2 + 5, '内层 B 效果生效')
ok(g2.prelude.hands['英国'].length === 1, '打出了 B，剩 1 张')
ok(g2.prelude.resolving.stage === 'settled', '回到外层并结算完')

/* ---------- 3) 两层嵌套 ---------- */
ln('')
ln('=== 3) A 打 B，B 再打 C（两层嵌套）===')
prelude.EFFECTS['TNEST_B'] = {
	name: '测试·内层A',
	seg1: {
		effect: [
			{ op: 'score', n: 5 },
			{ op: 'play_prelude_hand', n: 1 },
		],
	},
}
/* 4 张手牌：打 A 后剩 3 张，选 B 后剩 2 张 -> B 的「打出一张」会挂起 */
let g3 = fresh(['TNEST', 'TNEST_B', 'TNEST_C', 'TNEST_D'])
const t3 = g3.prelude.tension
g3 = rules.action(g3, 'Allies', 'prelude_play_hand', { card: 'TNEST' })
/* 现在手牌 [B, C] -> 挂起；选 B */
g3 = rules.action(g3, 'Allies', 'prelude_nested_play', { card: 'TNEST_B' })
v = rules.view(g3, 'Allies').prelude
ln('   选 B 后：pending=' + (v.pending && v.pending.kind) +
	'  depth=' + (v.resolving && v.resolving.depth) +
	'  chain=' + JSON.stringify(v.resolving && v.resolving.chain))
ok(v.pending && v.pending.kind === 'nested_play', 'B 又要打一张 -> 再挂起')
ok(v.resolving.depth === 2, '此时栈深 2（A、B）')

/* 选 C */
g3 = rules.action(g3, 'Allies', 'prelude_nested_play', { card: 'TNEST_C' })
v = rules.view(g3, 'Allies').prelude
ln('   选 C 后：tension=' + g3.prelude.tension +
	'  stage=' + (v.resolving && v.resolving.stage) +
	'  depth=' + (v.resolving && v.resolving.depth) +
	'  chain=' + JSON.stringify(v.resolving && v.resolving.chain))
ok(g3.prelude.tension === t3 + 1 + 2, 'C 的 +2 生效（叠在外层 +1 上）')
ok(v.resolving.depth === 1, '逐层弹出，回到最外层')
ok(v.resolving && v.resolving.stage === 'settled', '最外层结算完')

ln('   日志：')
g3.log.filter(x => String(x).indexOf('【前奏】') === 0).slice(-12).forEach(x => ln('     ' + x))

/* ---------- 4) 回归 ---------- */
ln('')
ln('=== 4) 回归：无嵌套的牌仍正常 ===')
let g4 = fresh(['18309'])
g4.prelude.hands['英国'] = ['18309']
const t4 = g4.prelude.tension
g4 = rules.action(g4, 'Allies', 'prelude_play_hand', { card: '18309' })
ln('   波兰动员：tension ' + t4 + ' -> ' + g4.prelude.tension +
	'  stage=' + (g4.prelude.resolving && g4.prelude.resolving.stage))
ok(g4.prelude.tension === t4 + 1, '普通牌效果正常')

console.log('')
console.log('结果：' + pass + ' PASS / ' + fail + ' FAIL')
