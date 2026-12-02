/*
 * 【2026-11-28】白名单一致性测试
 *
 * 为什么需要它：所有前奏测试都是直接调 rules.action(...)，**绕过了
 * build_actions 的白名单**。于是出现过两种情况：
 *   · pick_piece / pick_nation 落进兜底分支，客户端拿到的动作名是错的
 *     -> 地图高亮正常，但点下去发出去的动作不在白名单里，被静默拒绝
 *   · debug_prelude_only 压根没下发
 * 测试全绿，客户端点不动 —— 只有这条测试能提前发现。
 */
const rules = require('./rules.js')
const fs = require('fs')
const path = require('path')

let pass = 0, fail = 0
function ok(x, name) { x ? (pass++, console.log('   PASS  ' + name)) : (fail++, console.log('   FAIL  ' + name)) }
function ln(s) { console.log(s) }

const BASE = __dirname

ln('=== 1) engine 里实际用到的 kind ===')
const eng = fs.readFileSync(path.join(BASE, 'prelude', 'engine.js'), 'utf8')
const kinds = new Set()
let m
const re1 = /kind:\s*'([a-z_]+)'/g
while ((m = re1.exec(eng))) kinds.add(m[1])
const kindList = [...kinds].sort()
ln('   ' + kindList.join(', '))

ln('')
ln('=== 2) rules 的白名单映射覆盖了全部 kind ===')
const rul = fs.readFileSync(path.join(BASE, 'rules.js'), 'utf8')
const mapBlock = rul.slice(rul.indexOf('const KIND_ACT = {'), rul.indexOf('}', rul.indexOf('const KIND_ACT = {')) + 1)
const mapped = new Set()
const re2 = /([a-z_]+):\s*'prelude_[a-z_]+'/g
while ((m = re2.exec(mapBlock))) mapped.add(m[1])
const mappedList = [...mapped].sort()
ln('   ' + mappedList.join(', '))
/*
 * 排除三类：
 *   response / status —— 这是 P.placed 的 kind 字段（暗置/明置），不是挂起类型
 *   ask_enemy        —— 在 build_actions 里【单独】处理（要按 answerer 下发），
 *                        不经过 KIND_ACT，但第 3 段会验证它确实有动作
 */
const NON_PENDING = new Set(['response', 'status'])
const SPECIAL = new Set(['ask_enemy'])
const needMap = kindList.filter(k => !NON_PENDING.has(k) && !SPECIAL.has(k))
const missing = needMap.filter(k => !mapped.has(k))
ln('   需要映射的 kind: ' + needMap.join(', '))
ln('   未映射: ' + (missing.length ? missing.join(', ') : '（无）'))
ok(missing.length === 0, 'engine 里每个 pending.kind 都有对应的白名单动作')

ln('')
ln('=== 3) 每种 kind 在 view.actions 里给出正确的动作名 ===')
function fresh() {
	let g = rules.setup(20261127, 'Episode 2', { preludeOnly: '英国' })
	for (let k = 0; k < 6; k++) {
		const n = g.current_nation
		const h = (g.hands[n] || []).slice(0, 3)
		g = rules.action(g, g.active, 'opening_discard', { cards: h })
	}
	g.prelude.current_nation = '英国'
	g.prelude.turn_phase = 'action'
	g.current_nation = '英国'
	g.active = 'Allies'
	return g
}

/* kind -> 期望动作 / 构造所需的最小字段 */
const CASES = [
	['discard_hand', 'prelude_pay_cards', { candidates: ['a', 'b'], n: 1 }],
	['discard_prelude', 'prelude_pay_cards', { candidates: ['a', 'b'], n: 1 }],
	['choice', 'prelude_choose_option', { options: [{ key: 'yes', label: '是', enabled: true }] }],
	['nested_play', 'prelude_nested_play', { candidates: ['18304'] }],
	['pick_space', 'prelude_pick_space', { spaces: [2] }],
	['pick_piece', 'prelude_pick_piece', { pieces: ['p1'], labels: { p1: '德国陆军@东欧' } }],
	['pick_nation', 'prelude_pick_nation', { options: ['英国', '法国'] }],
	['reorder_deck', 'prelude_reorder', { picked: ['18304', '18309'], deckFrom: 'prelude' }],
	['search_deck', 'prelude_search_pick', { candidates: ['18304'], n: 1, to: 'hand', deck: 'formal' }],
	['place_card', 'prelude_place_card', { candidates: ['6601#901'], placeKind: 'status', n: 1 }],
	/* ask_enemy 走单独分支：视角必须是【回答方】才会下发 prelude_enemy_answer */
	['ask_enemy', 'prelude_enemy_answer', { answerer: '英国', answerers: ['英国'], n: 2, candidates: ['a', 'b'] }],
]

const allPreludeActs = [
	'prelude_play_hand', 'prelude_play_top', 'prelude_swap',
	'prelude_end_seg1', 'prelude_advance_phase',
	'prelude_pay_cards', 'prelude_choose_option', 'prelude_nested_play',
	'prelude_pick_space', 'prelude_pick_piece', 'prelude_pick_nation',
	'prelude_reorder', 'prelude_search_pick', 'prelude_place_card',
	'prelude_enemy_answer',
]

for (const [kind, expectAct, extra] of CASES) {
	const g = fresh()
	g.prelude.resolving = { cardId: '18300', nation: '英国', stage: 'seg1', hasSeg2: true, restEffects: [] }
	g.prelude.resolveStack = [g.prelude.resolving]
	g.prelude.pending = Object.assign({ kind: kind, nation: '英国' }, extra)
	const acts = (rules.view(g, 'Allies').actions) || {}
	const got = allPreludeActs.filter(a => acts[a])
	const label = kind + ' -> ' + (got.join(',') || '（无）')
	if (got.length === 1 && got[0] === expectAct) {
		ok(true, label)
	} else {
		ok(false, label + '  （期望只有 ' + expectAct + '）')
	}
}

ln('')
ln('=== 4) 调试动作在前奏期也放行 ===')
const g2 = fresh()
const acts2 = (rules.view(g2, 'Allies').actions) || {}
ln('   debug_prelude_only = ' + !!acts2.debug_prelude_only)
ok(!!acts2.debug_prelude_only, 'debug_prelude_only 可见')

ln('')
ln('=== 5) 非本方回合不给任何前奏动作 ===')
const g3 = fresh()
const acts3 = (rules.view(g3, 'axis').actions) || {}
const got3 = allPreludeActs.filter(a => acts3[a])
ln('   轴心视角的前奏动作: ' + (got3.join(',') || '（无）'))
ok(got3.length === 0, '不是本方回合 -> 一个都不给')

console.log('')
console.log('结果：' + pass + ' PASS / ' + fail + ' FAIL')
