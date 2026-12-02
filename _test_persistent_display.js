/* 回归：持续型前奏卡只在实际【打出】时明置到状态区
 *
 * bug（game 14）：英国在卡牌阶段弃置 1 张手牌时弃掉了 18308 法国殖民地基地，
 * endPrelude 扫 P.discard 误把它明置到状态区 —— 显示有、效果没有。
 * 修法：新增 P.played（只记真正打出的牌），明置只读 P.played。
 */
const rules = require('./rules.js')
const I = rules._internal

let pass = 0, fail = 0
function ok(x, name) { x ? (pass++, console.log('   PASS  ' + name)) : (fail++, console.log('   FAIL  ' + name)) }
function ln(s) { console.log(s) }

function fresh() {
	let g = rules.setup(20261127, 'Episode 2', {})
	for (let k = 0; k < 6; k++) {
		const n = g.current_nation
		const h = (g.hands[n] || []).slice(0, 3)
		g = rules.action(g, g.active, 'opening_discard', { cards: h })
	}
	return g
}

ln('=== 0) P.played 初始化 ===')
{
	const g = fresh()
	ok(g.prelude.played && typeof g.prelude.played === 'object', 'played 对象存在')
	ok(Object.keys(g.prelude.played).length === 6, '六国都有 played 数组')
}

ln('')
ln('=== 1) 开局弃牌不进 played（game 14 复现前提）===')
{
	/* fresh() 已经走完 6 国开局各弃 3 张 —— 这些弃牌都不能算「打出」 */
	let g = fresh()
	const anyPlayed = Object.keys(g.prelude.played).some(n => (g.prelude.played[n]||[]).length > 0)
	ln('   played totals: ' + JSON.stringify(Object.fromEntries(
		Object.entries(g.prelude.played).map(([k,v])=>[k,v.length]))))
	ok(!anyPlayed, '【核心】开局弃牌不进 played')
}

ln('')
ln('=== 2) 打出进 played ===')
{
	let g = fresh()
	g.prelude.current_nation = '英国'
	g.prelude.turn_phase = 'action'
	g.current_nation = '英国'
	g.active = 'Allies'
	g.prelude.hands['英国'] = ['18308']
	g = rules.action(g, 'Allies', 'prelude_play_hand', { card: '18308' })
	ln('   played=' + JSON.stringify(g.prelude.played['英国']))
	ok((g.prelude.played['英国'] || []).indexOf('18308') >= 0,
		'【核心】打出的 18308 进 played')
}

ln('')
ln('=== 3) 明置来源：只读 played，不读 discard ===')
{
	/* 直接构造：discard 里有 18308（弃掉的），played 里没有 */
	let g = fresh()
	g.prelude.ended = false
	g.prelude.discard['英国'] = ['18308']
	g.prelude.played['英国'] = []
	g.table = {}
	const l0 = g.log.length
	const deps = {
		cards: require('./prelude/cards.js').EFFECTS,
		nations: ['德国','英国','日本','苏联','意大利','美国'],
		roleOfNation: (n) => require('./rules.js')._internal.faction_of_nation(n),
		nameOf: (id) => id,
	}
	const PE = require('./prelude/engine.js')
	PE.endPrelude(g, 'tension', deps)
	const msgs = g.log.slice(l0).map(String)
	ln('   明置日志: ' + JSON.stringify(msgs.filter(x=>x.indexOf('前奏·持续')>=0)))
	ok(!msgs.some(x => x.indexOf('法国殖民地基地') >= 0 && x.indexOf('明置') >= 0),
		'【核心】只是弃掉的 18308 不被明置')
}

ln('')
ln('=== 4) 如果 played 里有 18308，则明置 ===')
{
	let g = fresh()
	g.prelude.ended = false
	g.prelude.discard['英国'] = ['18308']
	g.prelude.played['英国'] = ['18308']
	g.table = {}
	g.prelude.current_nation = '英国'
	g.prelude.turn_phase = 'action'
	g.prelude.hands['英国'] = []
	g.prelude.decks['英国'] = []
	const l0 = g.log.length
	const deps4 = {
		cards: require('./prelude/cards.js').EFFECTS,
		nations: ['德国','英国','日本','苏联','意大利','美国'],
		roleOfNation: (n) => require('./rules.js')._internal.faction_of_nation(n),
		nameOf: (id) => id,
	}
	require('./prelude/engine.js').endPrelude(g, 'tension', deps4)
	const msgs = g.log.slice(l0).map(String)
	ln('   明置日志: ' + JSON.stringify(msgs.filter(x=>x.indexOf('前奏·持续')>=0)))
	ok(msgs.some(x => x.indexOf('法国殖民地基地') >= 0 && x.indexOf('明置') >= 0),
		'【核心】打出的 18308 被明置')
}

console.log('')
console.log('结果：' + pass + ' PASS / ' + fail + ' FAIL')
