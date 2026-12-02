/* 18406 仆从国军
 * [若<中国>有日本陆军] 紧张度-1。增加1支陆军后备。
 * [否则弃置1张手牌] 增加1支陆军后备。
 *
 * 复用参考：
 *   条件 has_pieces <- 14913 继续战争
 *   地区组 <中国>   <- space_ids_expand（[19,21,22]）
 *   后备           <- 17750 / 17537 / 17829（add_army_bonus）
 */
const rules = require('./rules.js')
const I = rules._internal
const D = require('./data.js').data

let pass = 0, fail = 0
function ok(x, name) { x ? (pass++, console.log('   PASS  ' + name)) : (fail++, console.log('   FAIL  ' + name)) }
function ln(s) { console.log(s) }

const CHINA = I.space_ids_expand(['中国'])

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
	g.prelude.hands['日本'] = hand || ['18406']
	return g
}
function clearChina(g) {
	for (const id of Object.keys(g.location || {})) {
		if (CHINA.indexOf(Number(g.location[id])) >= 0) g.location[id] = null
	}
	I.refresh(g)
}
function add(g, id, nat, type, sp) {
	g.location[id] = sp
	g.piece_nation[id] = nat
	g.piece_type[id] = type
}
function bonus(g, nat) { return I.army_bonus_of(g, nat) }

ln('=== 0) 地区组展开 <中国> ===')
ln('   ' + CHINA.map(i => D.name_of(i)).join(' / '))
ok(CHINA.length === 3, '<中国> 展开为 3 个地区')

ln('')
ln('=== 1) 自动进牌堆 + 定义 ===')
{
	const g0 = fresh()
	const jp = (g0.prelude.decks['日本'] || []).concat(g0.prelude.hands['日本'] || [])
	ok(jp.indexOf('18406') >= 0, '18406 已在日本牌堆')
}
const def = require('./prelude/cards.js').EFFECTS['18406']
ln('   ' + JSON.stringify(def))
ok(def.seg1.when.has_pieces.space_group === '中国', 'seg1 条件 = <中国>有日本陆军')
ok(def.seg2.when.negated === true, 'seg2 用 negated 取反（否则）')
ok(def.seg1.effect[0].op === 'army_bonus' && def.seg2.effect[0].op === 'army_bonus',
	'两个分支都给中国后备+1')

ln('')
ln('=== 2) 参考对象 14913 / 17750 仍在 ===')
const cfg14913 = I.RESPONSE_EFFECTS['14913']
ok(!!cfg14913, '14913 继续战争存在（has_pieces 口径来源）')
ok(typeof I.add_army_bonus === 'function', 'add_army_bonus 原子存在（17750 同款）')

ln('')
ln('=== 3) 条件成立：中国有日本陆军 -> 紧张-1 + 后备+1 ===')
let g1 = fresh(['18406'])
clearChina(g1)
add(g1, 'pJP_CN', '日本', 'army', CHINA[0])
I.refresh(g1)
const b0 = bonus(g1, '中国')
g1.prelude.tension = 3
g1 = rules.action(g1, 'Axis', 'prelude_play_hand', { card: '18406' })
ln('   紧张度 3 -> ' + g1.prelude.tension + '  中国后备 ' + b0 + ' -> ' + bonus(g1, '中国'))
ok(g1.prelude.tension === 2, '紧张度 -1')
ok(bonus(g1, '中国') === b0 + 1, '中国后备 +1')
ok(g1.log.some(x => String(x).indexOf('否则') < 0 && String(x).indexOf('陆军后备') >= 0),
	'日志写明后备增加')

ln('')
ln('=== 4) 条件不成立（中国无日本陆军）-> 弃1手牌 + 后备+1 ===')
let g2 = fresh(['18406'])
clearChina(g2)
add(g2, 'pCHN_CN', '中国', 'army', CHINA[1])   /* 只有中国军，没有日本军 */
I.refresh(g2)
const b2 = bonus(g2, '中国')
g2.hands['日本'] = ['15200#901', '15201#902']
const t2 = g2.prelude.tension
g2 = rules.action(g2, 'Axis', 'prelude_play_hand', { card: '18406' })
ln('   pending=' + (g2.prelude.pending && g2.prelude.pending.kind))
ok(g2.prelude.tension === t2, '紧张度不变（seg1 未执行）')
/* seg2 需要 choice 确认，再付 discard_hand */
if (g2.prelude.resolving && g2.prelude.resolving.stage === 'seg1_done') {
	g2 = rules.action(g2, 'Axis', 'prelude_end_seg1', {})
}
const ch2 = rules.view(g2, 'Axis').prelude.pending
ln('   seg2 询问=' + (ch2 && ch2.kind))
if (ch2 && ch2.kind === 'choice') {
	g2 = rules.action(g2, 'Axis', 'prelude_choose_option', { key: 'yes' })
}
if (g2.prelude.pending && g2.prelude.pending.kind === 'discard_hand') {
	const h0 = g2.hands['日本'].length
	g2 = rules.action(g2, 'Axis', 'prelude_pay_cards',
		{ cards: g2.prelude.pending.candidates.slice(0, 1) })
	ln('   正式手牌 ' + h0 + ' -> ' + g2.hands['日本'].length)
	ok(g2.hands['日本'].length === h0 - 1, '弃了 1 张正式手牌')
}
ok(bonus(g2, '中国') === b2 + 1, '中国后备 +1（否则分支同样给）')

ln('')
ln('=== 5) 后备封顶不溢出 ===')
let g3 = fresh(['18406'])
clearChina(g3)
add(g3, 'pJP_CN3', '日本', 'army', CHINA[2])
I.refresh(g3)
/* 直接把后备打到上限，再执行 */
for (let i = 0; i < 4; i++) I.add_army_bonus(g3, '中国')
const capped = bonus(g3, '中国')
g3 = rules.action(g3, 'Axis', 'prelude_play_hand', { card: '18406' })
ln('   封顶 ' + capped + ' -> ' + bonus(g3, '中国'))
ok(bonus(g3, '中国') === capped, '到上限后不再增加（add_army_bonus 原生行为）')

console.log('')
console.log('结果：' + pass + ' PASS / ' + fail + ' FAIL')
