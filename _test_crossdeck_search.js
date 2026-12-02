/* 先验「跨牌堆按卡名取出 + 打出结算」链路
 *
 * 缺口：
 *   ① search_deck 加 fromNation（牌堆国，与操作者 nation 分离）
 *   ② search_deck 加 card（按 face id 指定要找的牌）
 *   ③ to:'play' —— 取出后走 nestPlay 结算（cost+effect），不是入手/明置
 *
 * 先验：用测试牌模拟 18407 seg2，从苏联牌堆取出 18006 并打出。
 */
const rules = require('./rules.js')
const I = rules._internal

let pass = 0, fail = 0
function ok(x, name) { x ? (pass++, console.log('   PASS  ' + name)) : (fail++, console.log('   FAIL  ' + name)) }
function ln(s) { console.log(s) }

/* 测试牌： purely 用现有 op 组合，验证跨牌堆 to:'play' */
const P = require('./prelude/index.js')
P.EFFECTS['TEST_CROSSDECK'] = {
	name: '（测试）跨牌堆取出打出',
	seg1: {
		effect: [{
			op: 'search_deck', deck: 'prelude',
			fromNation: '苏联', card: '18006', to: 'play',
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
	g.prelude.current_nation = '日本'
	g.prelude.turn_phase = 'action'
	g.current_nation = '日本'
	g.active = 'Axis'
	g.prelude.hands['日本'] = ['TEST_CROSSDECK']
	return g
}

ln('=== 0) 参考对象检查 ===')
ln('   play_prelude_top -> nestPlayTop 存在: ' +
	(require('fs').readFileSync(__dirname + '/prelude/engine.js','utf8').indexOf('function nestPlayTop') >= 0))
ok(require('fs').readFileSync(__dirname+'/prelude/engine.js','utf8').indexOf('function nestPlayTop') >= 0,
	'nestPlayTop 存在（to:play 的参考对象）')

ln('')
ln('=== 1) 苏联牌堆里有 18006 -> 挂起，候选只有它 ===')
let g1 = fresh()
g1.prelude.decks['苏联'] = ['18409', '18006', '18410']
g1.prelude.tension = 3   /* 设高，才能看出 -1（0 会被钳到 0 看不出变化） */
const suDeck0 = g1.prelude.decks['苏联'].slice()
g1 = rules.action(g1, 'Axis', 'prelude_play_hand', { card: 'TEST_CROSSDECK' })
const pd = g1.prelude.pending
ln('   pending=' + (pd && pd.kind) +
	'  fromNation=' + (pd && pd.fromNation) + '  to=' + (pd && pd.to))
ln('   候选=' + JSON.stringify(pd && pd.candidates))
ok(pd && pd.kind === 'search_deck', '挂起 search_deck')
ok(pd.fromNation === '苏联', 'pending 带 fromNation=苏联')
ok(pd.to === 'play', 'pending 带 to=play')
ok(pd.candidates.length === 1 && pd.candidates[0] === '18006',
	'候选只有 18006（按 card 过滤）')
ok(pd.nation === '日本', '操作者 nation 仍是日本（提交校验用）')

ln('')
ln('=== 2) view：日本能操作，候选下发 ===')
const vJP = rules.view(g1, 'Axis')
const vpd = vJP.prelude.pending
ln('   view 候选=' + JSON.stringify((vpd.candidates||[]).map(c => c.id + '/' + c.name)))
ok((vpd.candidates||[]).length === 1 && vpd.candidates[0].id === '18006',
	'候选 18006 下发')
ok(Object.keys(vJP.actions||{}).indexOf('prelude_search_pick') >= 0,
	'日本拿到 prelude_search_pick')
const vSU = rules.view(g1, 'Allies')
ok(Object.keys(vSU.actions||{}).indexOf('prelude_search_pick') < 0,
	'苏联拿不到（不是操作者）')

ln('')
ln('=== 3) 提交：从苏联牌堆移除，嵌套打出 18006 ===')
const suBefore = g1.prelude.decks['苏联'].length
const suTensionBeforeSubmit = g1.prelude.tension
g1 = rules.action(g1, 'Axis', 'prelude_search_pick', { card: '18006' })
ln('   苏联牌堆 ' + suBefore + ' -> ' + g1.prelude.decks['苏联'].length)
ln('   苏联弃牌堆 ' + JSON.stringify(g1.prelude.discard['苏联']))
ln('   resolving=' + JSON.stringify(g1.prelude.resolving &&
	{ cardId:g1.prelude.resolving.cardId, stage:g1.prelude.resolving.stage }))
ok(g1.prelude.decks['苏联'].length === suBefore - 1, '从苏联牌堆移除')
ok((g1.prelude.discard['苏联']||[]).indexOf('18006') >= 0, '18006 进苏联弃牌堆')
/* 18006 的 seg1 会立即结算完并出栈，所以提交后栈顶回到父牌；
   嵌套打出的证据是【日志 + 标记建立】，见下一段。 */
ok(g1.log.some(x => String(x).indexOf('嵌套结算') >= 0 &&
	String(x).indexOf('苏日中立条约') >= 0), '【核心】日志写明嵌套打出 18006')

ln('')
ln('=== 4) 18006 的 seg1 结算：tension -1 + 中立标记 ===')
let g2 = g1
/* tension 在 search_pick 提交时（18006 的 seg1）已经扣掉了，这里对照提交前的值 */
ln('   苏联紧张度 ' + suTensionBeforeSubmit + ' -> ' + g2.prelude.tension)
ln('   pact=' + JSON.stringify((g2.ongoing||{}).soviet_japan_pact))
ok(g2.prelude.tension === suTensionBeforeSubmit - 1, '【核心 B 口径】tension -1 照付')
ok((g2.ongoing||{}).soviet_japan_pact && g2.ongoing.soviet_japan_pact['18006'],
	'【核心】18006 的持续标记已建立')

ln('')
ln('=== 5) 找不到卡 -> 跳过，不挂起 ===')
let g3 = fresh()
g3.prelude.decks['苏联'] = ['18409', '18410']   /* 没有 18006 */
g3 = rules.action(g3, 'Axis', 'prelude_play_hand', { card: 'TEST_CROSSDECK' })
ln('   pending=' + (g3.prelude.pending && g3.prelude.pending.kind))
ok(!g3.prelude.pending || g3.prelude.pending.kind !== 'search_deck',
	'找不到目标卡时不挂起')
ok(g3.log.some(x => String(x).indexOf('没有') >= 0), '日志说明跳过')

delete P.EFFECTS['TEST_CROSSDECK']

console.log('')
console.log('结果：' + pass + ' PASS / ' + fail + ' FAIL')
