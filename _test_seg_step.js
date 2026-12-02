/* 分步结算验收：seg1 -> 结束第一段 -> 询问 seg2 -> 执行/跳过 */
const rules = require('./rules.js')
const prelude = require('./prelude/index.js')

let pass = 0, fail = 0
function ok(c, name) { c ? (pass++, console.log('   PASS  ' + name)) : (fail++, console.log('   FAIL  ' + name)) }
function ln(s) { console.log(s) }

prelude.EFFECTS['T2'] = {
	name: '测试·两段',
	seg1: {
		cost: [{ op: 'tension', delta: 1 }],
		effect: [{ op: 'score', n: 1 }],
	},
	seg2: {
		cost: [{ op: 'discard_prelude', n: 1 }],
		effect: [{ op: 'tension', delta: 3 }],
	},
}

function fresh(handCards) {
	let g = rules.setup(20261127, 'Episode 2', {})
	for (let k = 0; k < 6; k++) {
		const n = g.current_nation
		const h = (g.hands[n] || []).slice(0, 3)
		g = rules.action(g, g.active, 'opening_discard', { cards: h })
	}
	g.prelude.current_nation = '英国'
	g.prelude.turn_phase = 'action'
	g.prelude.hands['英国'] = handCards || ['T2', 'x1', 'x2']
	g.current_nation = '英国'
	g.active = 'Allies'
	return g
}

/* ---------- 1) seg1 完成后停下 ---------- */
ln('=== 1) 打出后第一段结算完成，停在原地 ===')
let g = fresh()
const t0 = g.prelude.tension
const s0 = g.score.allies || 0
g = rules.action(g, 'Allies', 'prelude_play_hand', { card: 'T2' })

let v = rules.view(g, 'Allies').prelude
ln('   resolving=' + JSON.stringify(v.resolving))
ln('   当前国=' + g.prelude.current_nation + '（应仍是英国）')
ok(v.resolving && v.resolving.stage === 'seg1_done', 'stage = seg1_done')
ok(v.resolving.hasSeg2 === true, '标记有第二段')
ok(g.prelude.current_nation === '英国', '没有推进（等玩家确认）')
ok(g.prelude.tension === t0 + 1, '第一段代价已付')
ok((g.score.allies || 0) === s0 + 1, '第一段效果已执行')

const acts = rules.view(g, 'Allies').actions || {}
ln('   actions: ' + Object.keys(acts).filter(k => k.indexOf('prelude') === 0).join(', '))
ok(acts.prelude_end_seg1 === 1, '白名单只给「结束第一段」')
ok(!acts.prelude_play_hand, '此时不能出牌')

/* ---------- 2) 点结束后弹出询问 ---------- */
ln('')
ln('=== 2) 点击「结束第一段」 -> 询问是否执行第二段 ===')
g = rules.action(g, 'Allies', 'prelude_end_seg1', {})
v = rules.view(g, 'Allies').prelude
ln('   pending=' + JSON.stringify(v.pending && v.pending.options))
ok(v.pending && v.pending.kind === 'choice', '弹出二选一')
ok(v.pending.options.length === 2, '两个选项：执行 / 跳过')
ok(v.pending.options.every(o => o.enabled), '前奏手牌足够时两项都可用')
ok(g.prelude.current_nation === '英国', '仍未推进')

/* ---------- 3) 执行第二段（其代价需要选牌 -> 再支付） ---------- */
ln('')
ln('=== 3) 选「执行第二段」-> 支付其代价 ===')
const t1 = g.prelude.tension
const handBefore = (g.prelude.hands['英国'] || []).length
g = rules.action(g, 'Allies', 'prelude_choose_option', { key: 'yes' })

let v3 = rules.view(g, 'Allies').prelude
ln('   选执行后 pending=' + (v3.pending && v3.pending.kind) +
	'  当前国=' + g.prelude.current_nation)
ok(v3.pending && v3.pending.kind === 'discard_prelude', '第二段代价也走选牌挂起')
ok(g.prelude.current_nation === '英国', '仍在英国回合')

const costId = (g.prelude.hands['英国'] || [])[0]
g = rules.action(g, 'Allies', 'prelude_pay_cards', { cards: [costId] })
ln('   支付后 tension ' + t1 + ' -> ' + g.prelude.tension +
	'  前奏手牌 ' + handBefore + ' -> ' + (g.prelude.hands['英国'] || []).length +
	'  当前国=' + g.prelude.current_nation)
ok(g.prelude.tension === t1 + 3, '第二段效果生效（+3）')
ok(g.log.some(x => String(x).indexOf('弃置 1 张前奏手牌作为代价') >= 0),
	'第二段代价（弃 1 张前奏手牌）已支付')
ln('   支付后 resolving=' + JSON.stringify(g.prelude.resolving) +
	'  当前国=' + g.prelude.current_nation)
ok(g.prelude.resolving && g.prelude.resolving.stage === 'settled',
	'结算完毕停在 settled（不自动推进）')
ok(g.prelude.current_nation === '英国', '尚未推进')

g = rules.action(g, 'Allies', 'prelude_advance_phase', {})
ln('   进入卡牌阶段后：当前国=' + g.prelude.current_nation +
	'  手牌=' + (g.prelude.hands['英国'] || []).length)
ok(!g.prelude.resolving, 'resolving 已清')
ok(g.prelude.current_nation === '日本', '推进到下一国')

/* ---------- 4) 跳过第二段 ---------- */
ln('')
ln('=== 4) 跳过第二段 ===')
let g2 = fresh()
g2 = rules.action(g2, 'Allies', 'prelude_play_hand', { card: 'T2' })
g2 = rules.action(g2, 'Allies', 'prelude_end_seg1', {})
const t2 = g2.prelude.tension
g2 = rules.action(g2, 'Allies', 'prelude_choose_option', { key: 'no' })
ln('   tension ' + t2 + ' -> ' + g2.prelude.tension +
	'（应不变）  当前国=' + g2.prelude.current_nation)
ok(g2.prelude.tension === t2, '跳过时不执行第二段效果')
ok(g2.prelude.resolving && g2.prelude.resolving.stage === 'settled', '停在 settled')
g2 = rules.action(g2, 'Allies', 'prelude_advance_phase', {})
ok(!g2.prelude.resolving, 'resolving 已清')
ok(g2.prelude.current_nation !== '英国', '点推进后已进入下一国')

/* ---------- 5) 第二段代价付不起 -> 执行项置灰 ---------- */
ln('')
ln('=== 5) 前奏手牌不足时「执行第二段」置灰 ===')
let g3 = fresh(['T2'])            /* 只有这一张，打出后手牌空 */
g3 = rules.action(g3, 'Allies', 'prelude_play_hand', { card: 'T2' })
g3 = rules.action(g3, 'Allies', 'prelude_end_seg1', {})
v = rules.view(g3, 'Allies').prelude
ln('   ' + JSON.stringify(v.pending && v.pending.options))
const yes = v.pending.options.filter(o => o.key === 'yes')[0]
ok(yes.enabled === false, '付不起时「执行第二段」不可选')
ok(yes.reason === '代价付不起', '给出原因')

const before2 = JSON.stringify(v.pending.options.map(o => o.key))
g3 = rules.action(g3, 'Allies', 'prelude_choose_option', { key: 'yes' })
ok(g3.prelude.pending && before2 === JSON.stringify(g3.prelude.pending.options.map(o => o.key)),
	'强行选它被拒（仍挂起）')

ln('')
ln('=== 日志 ===')
g.log.filter(x => String(x).indexOf('【前奏】') === 0).slice(-7).forEach(x => ln('  ' + x))

console.log('')
console.log('结果：' + pass + ' PASS / ' + fail + ' FAIL')
