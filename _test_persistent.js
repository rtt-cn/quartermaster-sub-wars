/* 持续型前奏卡：前奏结束时明置到正式局状态区 */
const rules = require('./rules.js')
const I = rules._internal
const D = require('./data.js').data

let pass = 0, fail = 0
function ok(x, name) { x ? (pass++, console.log('   PASS  ' + name)) : (fail++, console.log('   FAIL  ' + name)) }
function ln(s) { console.log(s) }

const NATIONS = ['德国', '英国', '日本', '苏联', '意大利', '美国']

function fresh() {
	let g = rules.setup(20261127, 'Episode 2', {})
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

/* 把前奏推到结束：清空所有牌堆/手牌，让 nextNation 绕一圈 -> deck_empty */
function endPreludeNow(g) {
	const U = require('./_test_util.js')
	/*
	 * endPrelude 只有两条触发路径：紧张度满、或 nextNation 绕一圈发现全空。
	 * 这里走后者：清空所有牌堆/手牌，只给当前国留一张无副作用的牌，
	 * 打出去 -> finishActionPhase -> nextNation 全空 -> endPrelude('deck_empty')。
	 */
	for (const n of NATIONS) {
		g.prelude.decks[n] = []
		g.prelude.hands[n] = []
	}
	/* 把行动权强制交回英国，并清掉残留结算，否则打牌会被「不是你的回合」拒 */
	g.prelude.pending = null
	g.prelude.resolving = null
	g.prelude.resolveStack = []
	g.prelude.current_nation = '英国'
	g.prelude.turn_phase = 'action'
	g.prelude.play_done['英国'] = false
	g.current_nation = '英国'
	g.active = 'Allies'
	g.prelude.hands['英国'] = ['18304']     /* 一代人的和平：无第二段、无持久标记 */
	g = rules.action(g, 'Allies', 'prelude_play_hand', { card: '18304' })
	g = U.settle(g, 'Allies')
	return g
}

ln('=== 1) 18305 意大利煤炭禁运（persistent 标记）===')
let g = fresh()
ln('   cards.js 里 persistent = ' + g.prelude && require('./prelude/cards.js').EFFECTS['18305'].persistent)
ok(require('./prelude/cards.js').EFFECTS['18305'].persistent === true, '18305 标了 persistent')
ok(require('./prelude/cards.js').EFFECTS['18308'].persistent === true, '18308 标了 persistent')
ok(!require('./prelude/cards.js').EFFECTS['18313'], '18313 不是前奏普通牌（军备卡，不在 EFFECTS）')

ln('')
ln('=== 2) 打出 18305 -> 进弃牌堆 ===')
g.prelude.hands['英国'] = ['18305']
g = rules.action(g, 'Allies', 'prelude_play_hand', { card: '18305' })
const U = require('./_test_util.js')
g = U.settle(g, 'Allies')
const disc = g.prelude.discard['英国'] || []
ln('   英国前奏弃牌堆: ' + JSON.stringify(disc))
ok(disc.indexOf('18305') >= 0, '18305 在弃牌堆里')
ln('   ongoing 标记: ' + JSON.stringify((g.ongoing || {})['18305']))
ok(!!(g.ongoing || {})['18305'], 'ongoing 标记已建立')

ln('')
ln('=== 3) 前奏结束 -> 明置到状态区 ===')
const tableBefore = JSON.stringify(g.table && g.table['英国'] || [])
ln('   结束前 table[英国]: ' + tableBefore)
g = endPreludeNow(g)
ln('    ended=' + g.prelude.ended + '  reason=' + g.prelude.end_reason)
ok(g.prelude.ended === true, '前奏已结束')

const tableUK = (g.table && g.table['英国']) || []
ln('   结束后 table[英国]: ' + JSON.stringify(tableUK))
ok(tableUK.indexOf('18305') >= 0, '【核心】18305 明置到状态区')

ln('')
ln('=== 4) 视图能看到（table_status）===')
const v = rules.view(g, 'Allies')
const ts = (v.table_status || []).filter(x => String(x.face || x.card_id || '') === '18305' ||
	(x.name && String(x.name).indexOf('煤炭') >= 0))
ln('   table_status 里匹配项: ' + JSON.stringify(ts).slice(0, 300))
ln('   table_status 总数: ' + (v.table_status || []).length)
ok((v.table_status || []).some(x => String(x.name || '').indexOf('煤炭禁运') >= 0),
	'【核心】状态区里能看到《意大利煤炭禁运》')

ln('')
ln('=== 5) 无 persistent 的前奏卡不会进状态区 ===')
let g2 = fresh()
g2.prelude.hands['英国'] = ['18304']    /* 一代人的和平：普通牌，无 persistent */
g2 = rules.action(g2, 'Allies', 'prelude_play_hand', { card: '18304' })
g2 = U.settle(g2, 'Allies')
g2 = endPreludeNow(g2)
const table2 = (g2.table && g2.table['英国']) || []
ln('   table[英国]: ' + JSON.stringify(table2))
ok(table2.indexOf('18304') < 0, '18304 没有进状态区')

ln('')
ln('=== 6) 展示条目不会误参与结算 ===')
const cfg5 = I.STATUS_EFFECTS['18305']
ln('   18305 配置: ' + JSON.stringify(cfg5))
ok(cfg5 && cfg5.name, '有 name（能展示）')
ok(!cfg5.auto, '没有 auto（不会自动结算）')
ok(!cfg5.trigger, '没有 trigger（不会被触发）')
const cfg8 = I.STATUS_EFFECTS['18308']
ok(cfg8 && !cfg8.auto && !cfg8.trigger, '18308 同样只做展示')

console.log('')
console.log('结果：' + pass + ' PASS / ' + fail + ' FAIL')
