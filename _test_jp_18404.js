/* 18404 黑龙会
 * 弃置1张[响应卡]：获得2分。[紧张度+1] 打出1张[响应卡]。摸1张牌。
 *
 * 复用参考（每次复用都给出对象）：
 *   弃1张响应卡 <- 15412 御前会议（cost:{discard:1, filter:'response'}）
 *   打出响应卡  <- place_response_from_hand（前奏 op，_test_place_response_from_hand 已验）
 *   摸1张牌     <- 18301 不信任动议案 draw + 裁定⑨（没写"前奏"=正式牌）
 */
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
	g.prelude.current_nation = '日本'
	g.prelude.turn_phase = 'action'
	g.current_nation = '日本'
	g.active = 'Axis'
	g.prelude.hands['日本'] = hand || ['18404']
	return g
}
function respInHand(g) {
	return (g.hands['日本'] || []).filter(id => {
		const c = require('./cards.js').CARD_BY_ID[String(id).split('#')[0]]
		return c && c.type === 'RESPONSE'
	})
}

ln('=== 0) 自动进前奏牌堆 ===')
{
	const g0 = fresh()
	const jp = (g0.prelude.decks['日本'] || []).concat(g0.prelude.hands['日本'] || [])
	ok(jp.indexOf('18404') >= 0, '18404 已在日本前奏牌堆')
}

ln('')
ln('=== 1) 定义与参考对象一致 ===')
const def = require('./prelude/cards.js').EFFECTS['18404']
ln('   ' + JSON.stringify(def))
ok(def.seg1.cost[0].op === 'discard_hand' && def.seg1.cost[0].filter === 'response',
	'seg1.cost = discard_hand filter:response（15412 同款）')
ok(def.seg1.effect[0].op === 'score' && def.seg1.effect[0].n === 2, 'seg1 得 2 分')
ok(def.seg2.cost[0].op === 'tension' && def.seg2.cost[0].delta === 1, 'seg2 紧张度 +1')
ok(def.seg2.effect[0].op === 'place_response_from_hand', 'seg2 打出正式手牌响应卡')
ok(def.seg2.effect[1].op === 'draw' && def.seg2.effect[1].n === 1 &&
	def.seg2.effect[1].deck === undefined, 'seg2 摸 1 张正式牌（没写 deck）')

ln('')
ln('=== 2) 参考对象 15412 与 place_response_from_hand 都还在 ===')
const cfg15412 = I.ECHO_EFFECTS['15412']   /* 15412 是 ECHO_EFFECT，不是 response */
ln('   15412 cost=' + JSON.stringify(cfg15412 && cfg15412.cost) +
	'  one_step=' + JSON.stringify(cfg15412 && cfg15412.one_step))
ok(cfg15412 && cfg15412.cost.filter === 'response', '15412 的 filter:response 存在')
const src = require('fs').readFileSync(__dirname + '/prelude/engine.js', 'utf8')
ok(src.indexOf("eff.op === 'place_response_from_hand'") >= 0, 'place_response_from_hand op 已实现')

ln('')
ln('=== 3) seg1：正式手牌里没有响应卡 -> 整段跳过 ===')
let g1 = fresh(['18404'])
g1.hands['日本'] = ['15200#901']   /* 只有建设陆军，无响应卡 */
const d0 = (g1.prelude.decks['日本'] || []).length
const H0 = g1.hands['日本'].length
g1 = rules.action(g1, 'Axis', 'prelude_play_hand', { card: '18404' })
ln('   日志尾: ' + (g1.log.slice(-1)[0] || ''))
ok(g1.hands['日本'].length === H0, '没有响应卡 -> 不弃任何牌')
ok(g1.log.some(x => String(x).indexOf('代价不足') >= 0), '日志说明代价不足')

ln('')
ln('=== 4) seg1：有响应卡 -> 只弃响应卡，得 2 分 ===')
let g2 = fresh(['18404', '18401'])
g2.hands['日本'] = ['15328#901', '15200#902']  /* 响应卡 + 非响应卡 */
const s0 = (g2.score.axis || 0)
g2 = rules.action(g2, 'Axis', 'prelude_play_hand', { card: '18404' })
ln('   pending=' + (g2.prelude.pending && g2.prelude.pending.kind) +
	'  候选=' + JSON.stringify(g2.prelude.pending && g2.prelude.pending.candidates))
ok(g2.prelude.pending && g2.prelude.pending.kind === 'discard_hand', 'seg1 挂起选牌')
ok(g2.prelude.pending.candidates.length === 1 &&
	String(g2.prelude.pending.candidates[0]).indexOf('15328') === 0,
	'候选只有响应卡（filter 生效）')
g2 = rules.action(g2, 'Axis', 'prelude_pay_cards',
	{ cards: g2.prelude.pending.candidates.slice() })
ln('   手牌=' + JSON.stringify(g2.hands['日本']) + '  轴心分 ' + s0 + ' -> ' + (g2.score.axis || 0))
ok(g2.hands['日本'].length === 1 && g2.hands['日本'][0] === '15200#902',
	'只弃了响应卡，非响应卡保留')
ok((g2.score.axis || 0) === s0 + 2, '获得 2 分')
ok(g2.prelude.resolving && g2.prelude.resolving.stage === 'seg1_done', '进入第二段询问')

ln('')
ln('=== 5) seg2：紧张度+1 -> 打出正式手牌响应卡 + 摸1张正式牌 ===')
g2 = rules.action(g2, 'Axis', 'prelude_end_seg1', {})
const choice = rules.view(g2, 'Axis').prelude.pending
ln('   seg2 询问=' + (choice && choice.kind) +
	'  options=' + JSON.stringify((choice && choice.options || []).map(o => o.key + (o.enabled ? '+' : '-'))))
ok(choice && choice.kind === 'choice', 'seg2 弹 choice（紧张度代价付得起）')
/* 必须在 choose_option 之前补牌 —— 选完 yes 就会立刻执行 place_response_from_hand */
if (!respInHand(g2).length) g2.hands['日本'].push('15329#902')
g2 = rules.action(g2, 'Axis', 'prelude_choose_option', { key: 'yes' })
ln('   选完 pending=' + (g2.prelude.pending && g2.prelude.pending.kind) +
	'  placeKind=' + (g2.prelude.pending && g2.prelude.pending.placeKind))
ok(g2.prelude.pending && g2.prelude.pending.kind === 'place_card', '挂起 place_card')
ok(g2.prelude.pending.placeKind === 'response', 'placeKind=response')
ok(g2.prelude.tension === 1, '紧张度 +1')

const respBefore = respInHand(g2).slice()
const formalDeckBefore = (g2.decks['日本'] || []).length
const formalHandBefore = (g2.hands['日本'] || []).length
g2 = rules.action(g2, 'Axis', 'prelude_place_card', { card: respBefore[0] })
ln('   table_responses=' + (g2.table_responses || []).length +
	'  正式手牌 ' + formalHandBefore + ' -> ' + (g2.hands['日本'] || []).length +
	'  正式牌堆 ' + formalDeckBefore + ' -> ' + (g2.decks['日本'] || []).length)
ok((g2.table_responses || []).some(x => x.card_id === respBefore[0]), '响应卡暗置到桌面')
/*
 * 手牌总数不变是对的：place_card 移走 1 张，紧随其后的 draw{n:1} 又补回 1 张。
 * 要验的是【那张响应卡确实不在手里了】。
 */
ok((g2.hands['日本'] || []).indexOf(respBefore[0]) < 0, '提交的响应卡从正式手牌移除')
/* draw 缺省 formal：抽 1 张后应少 1（抽牌动作在 place_card 后继帧里） */
const U = require('./_test_util.js')
g2 = U.settle(g2, 'Axis')
const formalDeckAfter = (g2.decks['日本'] || []).length
ln('   settle 后正式牌堆 ' + formalDeckBefore + ' -> ' + formalDeckAfter)
ok(formalDeckAfter === formalDeckBefore - 1, '摸 1 张正式牌（deck 缺省 formal）')

console.log('')
console.log('结果：' + pass + ' PASS / ' + fail + ' FAIL')
