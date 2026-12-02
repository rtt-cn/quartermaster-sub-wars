/* 18407/18006 seg2：除非自己弃1手牌，否则从对方前奏牌堆打出对应条约
 *
 * 参考对象：
 *   blocker 结构       <- 14903 进军莱茵兰（targets/cost/label）；targets 填自己
 *   跨牌堆按卡名打出   <- search_deck fromNation/card/to:'play'（先验已过）
 *   persistent 明置    <- 18305/18308
 */
const rules = require('./rules.js')
const I = rules._internal

let pass = 0, fail = 0
function ok(x, name) { x ? (pass++, console.log('   PASS  ' + name)) : (fail++, console.log('   FAIL  ' + name)) }
function ln(s) { console.log(s) }

function fresh(id, nation, role) {
	let g = rules.setup(20261127, 'Episode 2', {})
	for (let k = 0; k < 6; k++) {
		const n = g.current_nation
		const h = (g.hands[n] || []).slice(0, 3)
		g = rules.action(g, g.active, 'opening_discard', { cards: h })
	}
	g.prelude.current_nation = nation
	g.prelude.turn_phase = 'action'
	g.current_nation = nation
	g.active = role
	g.prelude.hands[nation] = [id]
	return g
}
function pact(g, id) { return ((g.ongoing||{}).soviet_japan_pact||{})[id] }
function toSeg2(g, role) {
	if (g.prelude.resolving && g.prelude.resolving.stage === 'seg1_done') {
		g = rules.action(g, role, 'prelude_end_seg1', {})
	}
	const ch = rules.view(g, role).prelude.pending
	if (ch && ch.kind === 'choice') {
		g = rules.action(g, role, 'prelude_choose_option', { key: 'yes' })
	}
	return g
}

ln('=== 0) 定义：persistent + seg2 ===')
for (const [id, self, other] of [['18407','日本','苏联'], ['18006','苏联','日本']]) {
	const def = require('./prelude/cards.js').EFFECTS[id]
	ln('   '+id+' persistent='+def.persistent+'  blocker.targets='+JSON.stringify(def.seg2.blocker.targets))
	ok(def.persistent === true, id+' 标了 persistent')
	ok(def.seg2.blocker.targets.indexOf(self)>=0, id+' blocker 问自己（'+self+'）')
	const e = def.seg2.effect[0]
	ok(e.fromNation === other && e.card === (id==='18407'?'18006':'18407') && e.to === 'play',
		id+' 从'+other+'牌堆取出对应条约并打出')
}

ln('')
ln('=== 1) 18407 不弃牌 -> 苏联前奏牌堆的 18006 被打出 ===')
let g1 = fresh('18407', '日本', 'Axis')
g1.prelude.decks['苏联'] = ['18006']
g1.prelude.tension = 3
g1.hands['日本'] = ['15200#901']       /* 有牌可弃，选择不弃 */
g1 = rules.action(g1, 'Axis', 'prelude_play_hand', { card: '18407' })
g1 = toSeg2(g1, 'Axis')
const pd1 = g1.prelude.pending
ln('   seg2 pending=' + (pd1 && pd1.kind) + ' answerer=' + (pd1 && pd1.answerer))
ok(pd1 && pd1.kind === 'ask_enemy', 'seg2 挂起 ask_enemy')
ok(pd1.answerer === '日本', '回答方是自己（日本）')

/* 选择 pass（不弃牌）*/
const tBefore = g1.prelude.tension
g1 = rules.action(g1, 'Axis', 'prelude_enemy_answer', { pass: true })
/* effect 是 search_deck -> 还会挂起一次让玩家确认取出，需 prelude_search_pick 提交 */
ln('   effect pending=' + (g1.prelude.pending && g1.prelude.pending.kind))
if (g1.prelude.pending && g1.prelude.pending.kind === 'search_deck') {
	g1 = rules.action(g1, 'Axis', 'prelude_search_pick',
		{ card: g1.prelude.pending.candidates[0] })
}
ln('   苏联牌堆=' + JSON.stringify(g1.prelude.decks['苏联']) +
	'  苏联弃牌堆=' + JSON.stringify(g1.prelude.discard['苏联']))
ln('   紧张度 ' + tBefore + ' -> ' + g1.prelude.tension)
ok((g1.prelude.discard['苏联']||[]).indexOf('18006') >= 0, '18006 从苏联牌堆取出进弃牌堆')
ok(g1.prelude.tension === tBefore - 1, 'B 口径：18006 的 tension-1 照付')
ok(!!pact(g1, '18006'), '【核心】18006 的对称标记已建立')

ln('')
ln('=== 2) 18407 弃牌 -> 阻止，18006 不被打出 ===')
let g2 = fresh('18407', '日本', 'Axis')
g2.prelude.decks['苏联'] = ['18006']
g2.prelude.tension = 3
g2.hands['日本'] = ['15200#901']
g2 = rules.action(g2, 'Axis', 'prelude_play_hand', { card: '18407' })
g2 = toSeg2(g2, 'Axis')
const h0 = g2.hands['日本'].length
g2 = rules.action(g2, 'Axis', 'prelude_enemy_answer', { drop: ['15200#901'] })
ln('   日本手牌 ' + h0 + ' -> ' + g2.hands['日本'].length +
	'  苏联牌堆=' + JSON.stringify(g2.prelude.decks['苏联']))
ok(g2.hands['日本'].length === h0 - 1, '日本弃了 1 张手牌')
ok((g2.prelude.decks['苏联']||[]).indexOf('18006') >= 0, '【核心】18006 仍在苏联牌堆（被阻止）')
ok(!pact(g2, '18006'), '没有建立 18006 标记')

ln('')
ln('=== 3) 18006 镜像：苏联不弃 -> 日本牌堆的 18407 被打出 ===')
let g3 = fresh('18006', '苏联', 'Allies')
g3.prelude.decks['日本'] = ['18407']
g3.prelude.tension = 3
g3.hands['苏联'] = ['15203#904']
g3 = rules.action(g3, 'Allies', 'prelude_play_hand', { card: '18006' })
g3 = toSeg2(g3, 'Allies')
const pd3 = g3.prelude.pending
ln('   seg2 answerer=' + (pd3 && pd3.answerer))
ok(pd3 && pd3.answerer === '苏联', '回答方是自己（苏联）')
g3 = rules.action(g3, 'Allies', 'prelude_enemy_answer', { pass: true })
if (g3.prelude.pending && g3.prelude.pending.kind === 'search_deck') {
	g3 = rules.action(g3, 'Allies', 'prelude_search_pick',
		{ card: g3.prelude.pending.candidates[0] })
}
ln('   日本弃牌堆=' + JSON.stringify(g3.prelude.discard['日本']))
ok((g3.prelude.discard['日本']||[]).indexOf('18407') >= 0, '18407 从日本牌堆打出')
ok(!!pact(g3, '18407'), '【核心】18407 标记建立')

ln('')
ln('=== 4) 对方牌堆没有对应卡 -> 跳过，不挂起 ===')
let g4 = fresh('18407', '日本', 'Axis')
g4.prelude.decks['苏联'] = ['18409', '18410']
g4.hands['日本'] = []
g4 = rules.action(g4, 'Axis', 'prelude_play_hand', { card: '18407' })
g4 = toSeg2(g4, 'Axis')
ln('   pending=' + (g4.prelude.pending && g4.prelude.pending.kind))
ok(!g4.prelude.pending || g4.prelude.pending.kind !== 'ask_enemy',
	'没有对应卡时不进入阻止询问（effect 直接跳过）')

console.log('')
console.log('结果：' + pass + ' PASS / ' + fail + ' FAIL')
