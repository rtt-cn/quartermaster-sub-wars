/* 18410 伪满洲国（前奏版）
 * [紧张度-1] <中国东北>增加1个计分标记。[失去2分] 在<中国东北>征召1支陆军。
 *
 * 复用参考：
 *   marker           <- 现有 op（正式 add_marker）
 *   recruit 中国东北  <- 18400
 *   tension -1       <- 18406
 *   score -2         <- 18412
 * 同名正式版 15434 不应影响前奏版。
 */
const rules = require('./rules.js')
const I = rules._internal
const D = require('./data.js').data

let pass = 0, fail = 0
function ok(x, name) { x ? (pass++, console.log('   PASS  ' + name)) : (fail++, console.log('   FAIL  ' + name)) }
function ln(s) { console.log(s) }

const NEC = D.id_of('中国东北')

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
	g.prelude.hands['日本'] = hand || ['18410']
	return g
}
function markers(g, sp) { return ((g.markers || {})[sp] || []).length }
function armyJP(g) {
	return Object.keys(g.location).filter(id =>
		g.location[id] === NEC && g.piece_nation[id] === '日本' && g.piece_type[id] === 'army').length
}

ln('=== 0) 已实现 + 在前奏牌堆 ===')
ok(!!require('./prelude/index.js').EFFECTS['18410'], '【核心】18410 有 EFFECTS 定义')
{
	const g0 = fresh()
	const jp = (g0.prelude.decks['日本'] || []).map(String)
	ok(jp.indexOf('18410') >= 0, '18410 在日本前奏牌堆')
}

ln('')
ln('=== 1) 同名正式版 15434 不干扰 ===')
const c = require('./cards.js')
ok(c.CARD_BY_ID['15434'].name === c.CARD_BY_ID['18410'].name, '两版同名（伪满洲国）')
ok(c.CARD_BY_ID['15434'].type === 'RESPONSE' && c.CARD_BY_ID['18410'].type === 'PRELUDE',
	'正式版 RESPONSE / 前奏版 PRELUDE')
{
	const g = rules.setup(20261127, 'Episode 2', {})
	ok((g.prelude.decks['日本'] || []).map(String).indexOf('18410') >= 0,
		'前奏局建立后 18410 仍在前奏牌堆（未被 strip_formal_cards 误删）')
}

ln('')
ln('=== 2) seg1：紧张-1 + <中国东北>计分标记 +1 ===')
let g1 = fresh(['18410'])
g1.prelude.tension = 3
const t0 = g1.prelude.tension
const m0 = markers(g1, NEC)
g1 = rules.action(g1, 'Axis', 'prelude_play_hand', { card: '18410' })
ln('   tension ' + t0 + '->' + g1.prelude.tension + '  标记 ' + m0 + '->' + markers(g1, NEC))
ok(g1.prelude.tension === t0 - 1, '紧张度 -1')
ok(markers(g1, NEC) === m0 + 1, '【核心】<中国东北>计分标记 +1')
ok(g1.prelude.resolving && g1.prelude.resolving.stage === 'seg1_done', '进入第二段询问')

ln('')
ln('=== 3) seg2 不执行：不失分、不征召 ===')
let g2 = fresh(['18410'])
const sc2 = g2.score.axis || 0, a2 = armyJP(g2)
g2 = rules.action(g2, 'Axis', 'prelude_play_hand', { card: '18410' })
g2 = rules.action(g2, 'Axis', 'prelude_end_seg1', {})
const ch2 = rules.view(g2, 'Axis').prelude.pending
ln('   choice=' + (ch2 && ch2.kind))
ok(ch2 && ch2.kind === 'choice', 'seg2 弹 choice')
g2 = rules.action(g2, 'Axis', 'prelude_choose_option', { key: 'no' })
ln('   分 ' + sc2 + '->' + (g2.score.axis||0) + '  陆军 ' + a2 + '->' + armyJP(g2))
ok((g2.score.axis||0) === sc2, '不扣分')
ok(armyJP(g2) === a2, '不征召')

ln('')
ln('=== 4) seg2 执行：失2分 + <中国东北>征召1支陆军 ===')
let g3 = fresh(['18410'])
/* 清空中国东北，避免初始部队干扰计数 */
for (const id of Object.keys(g3.location || {})) {
	if (g3.location[id] === NEC) g3.location[id] = null
}
I.refresh(g3)
const sc3 = g3.score.axis || 0, a3 = armyJP(g3)
g3 = rules.action(g3, 'Axis', 'prelude_play_hand', { card: '18410' })
g3 = rules.action(g3, 'Axis', 'prelude_end_seg1', {})
g3 = rules.action(g3, 'Axis', 'prelude_choose_option', { key: 'yes' })
ln('   分 ' + sc3 + '->' + (g3.score.axis||0) + '  陆军 ' + a3 + '->' + armyJP(g3))
ok((g3.score.axis||0) === sc3 - 2, '【核心】失去 2 分')
ok(armyJP(g3) === a3 + 1, '【核心】在<中国东北>征召 1 支陆军')

console.log('')
console.log('结果：' + pass + ' PASS / ' + fail + ' FAIL')
