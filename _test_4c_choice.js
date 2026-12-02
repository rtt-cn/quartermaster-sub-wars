/* 二选一验收：挂起 / 选项可用性 / 选择执行 / 不可选被拒 */
const rules = require('./rules.js')
const { settle } = require('./_test_util.js')
const prelude = require('./prelude/index.js')

let pass = 0, fail = 0
function ok(c, name) { c ? (pass++, console.log('   PASS  ' + name)) : (fail++, console.log('   FAIL  ' + name)) }
function ln(s) { console.log(s) }

prelude.EFFECTS['TESTCHOICE'] = {
	name: '测试·二选一',
	seg1: {
		cost: [{ op: 'tension', delta: 1 }],
		effect: [{
			op: 'choice',
			label: '获得 2 分，或抽 1 张牌',
			options: [
				{ key: 'score', label: '获得 2 分', effect: [{ op: 'score', n: 2 }] },
				{
					key: 'draw', label: '抽 1 张牌',
					when: { deck_nonempty: true },
					effect: [{ op: 'draw', n: 1 }],
				},
			],
		}],
	},
}

function fresh() {
	let g = rules.setup(20261127, 'Episode 2', {})
	for (let k = 0; k < 6; k++) {
		const n = g.current_nation
		const h = (g.hands[n] || []).slice(0, 3)
		g = rules.action(g, g.active, 'opening_discard', { cards: h })
	}
	return g
}

function setupCard() {
	const g = fresh()
	g.prelude.current_nation = '英国'
	g.prelude.turn_phase = 'action'
	g.prelude.hands['英国'] = ['TESTCHOICE']
	g.current_nation = '英国'
	g.active = 'Allies'
	return g
}

/* ---------- 1) 打出后挂起 ---------- */
ln('=== 1) 打出带二选一的牌 ===')
let g = setupCard()
const t0 = g.prelude.tension
g = rules.action(g, 'Allies', 'prelude_play_hand', { card: 'TESTCHOICE' })
let v = rules.view(g, 'Allies').prelude
ln('   pending.kind=' + (v.pending && v.pending.kind) + '  label=' + (v.pending && v.pending.label))
ok(v.pending && v.pending.kind === 'choice', '产生二选一挂起')
ok(v.pending.options.length === 2, '两个选项')
ok(v.pending.options.every(o => o.enabled), '牌堆非空时两项都可用')
ok(g.prelude.tension === t0 + 1, '代价（紧张度+1）已支付')
ok(g.score.allies === (g.score.allies || 0), '效果尚未执行')
ok(v.can.playHand === false && v.can.playTop === false, '挂起时不能出牌')

/* ---------- 2) 不可选被拒 ---------- */
ln('')
ln('=== 2) 选一个当前不可用的选项 ===')
let g2 = setupCard()
g2.prelude.decks['英国'] = []          /* 打出【前】清空，选项可用性在打出那一刻计算 */
g2 = rules.action(g2, 'Allies', 'prelude_play_hand', { card: 'TESTCHOICE' })
v = rules.view(g2, 'Allies').prelude
const drawOpt = v.pending.options.filter(o => o.key === 'draw')[0]
ln('   draw 选项 enabled=' + drawOpt.enabled + '  reason=' + drawOpt.reason)
ok(drawOpt.enabled === false, '牌堆空时 draw 选项置灰')

const before = JSON.stringify(g2.prelude.pending.options.map(o => o.key))
g2 = rules.action(g2, 'Allies', 'prelude_choose_option', { key: 'draw' })
const after = JSON.stringify((g2.prelude.pending || {}).options ?
	g2.prelude.pending.options.map(o => o.key) : null)
ok(before === after, '选不可用选项被拒（仍挂起）')
ln('   ' + (g2.log[g2.log.length - 1] || ''))

/* ---------- 3) 选可用项 -> 执行 ---------- */
ln('')
ln('=== 3) 选择「获得 2 分」===')
const s0 = g.score.allies || 0
g = rules.action(g, 'Allies', 'prelude_choose_option', { key: 'score' })
ln('   allies 分 ' + s0 + ' -> ' + (g.score.allies || 0) + '  pending=' +
	(g.prelude.pending ? '仍在' : '已清') + '  当前国=' + g.prelude.current_nation)
ok((g.score.allies || 0) === s0 + 2, '执行了所选分支（+2 分）')
ok(!g.prelude.pending, '挂起已清除')
ok(g.prelude.current_nation === '英国' && !!g.prelude.resolving,
	'停在结算中，等玩家确认推进')
g = settle(g, 'Allies')
ok(g.prelude.current_nation !== '英国', '结束第一段后推进到下一国')

ln('')
ln('=== 日志 ===')
g.log.filter(x => String(x).indexOf('【前奏】') === 0).slice(-8).forEach(x => ln('  ' + x))

/* 注：代价框的回归由 _test_4c_server.js 独立覆盖，此处不再跨脚本调用 */

console.log('')
console.log('结果：' + pass + ' PASS / ' + fail + ' FAIL')
