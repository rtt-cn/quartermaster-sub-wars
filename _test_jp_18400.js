/* 18400 九一八事变
 * [紧张度+1] 在<中国东北>征召陆军。[弃置1张手牌][持续] <中国东北>的日本陆军总是处于补给状态。
 */
const rules = require('./rules.js')
const I = rules._internal
const D = require('./data.js').data
const C = require('./cards.js')

let pass = 0, fail = 0
function ok(x, name) { x ? (pass++, console.log('   PASS  ' + name)) : (fail++, console.log('   FAIL  ' + name)) }
function ln(s) { console.log(s) }

const NEC = D.id_of('中国东北')
const EAST = D.id_of('中国东部')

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
	if (hand) g.prelude.hands['日本'] = hand
	return g
}
function armyAt(g, sp, nation) {
	return Object.keys(g.location).filter(id =>
		g.location[id] === sp && g.piece_nation[id] === nation && g.piece_type[id] === 'army').length
}

ln('=== 0) 自动进前奏牌堆 ===')
{
	const g0 = fresh()
	const jp = (g0.prelude.decks['日本'] || []).concat(g0.prelude.hands['日本'] || [])
	ln('   日本前奏牌堆 ' + jp.length + ' 张')
	ok(jp.indexOf('18400') >= 0, '18400 已在牌堆里')
}

ln('')
ln('=== 1) seg1：紧张度 +1，在<中国东北>征召陆军 ===')
/* 多给一张：18400 打出后手牌空了，seg2 的 discard_hand 会付不起而被置灰 */
let g = fresh(['18400', '18401'])
const t0 = g.prelude.tension
const a0 = armyAt(g, NEC, '日本')
ln('   施放前: tension=' + t0 + '  <中国东北>日本陆军=' + a0)
g = rules.action(g, 'Axis', 'prelude_play_hand', { card: '18400' })
ln('   施放后: tension=' + g.prelude.tension + '  <中国东北>日本陆军=' + armyAt(g, NEC, '日本'))
ok(g.prelude.tension === t0 + 1, '紧张度 +1')
ok(armyAt(g, NEC, '日本') === a0 + 1, '在<中国东北>征召了 1 支陆军')
ok(g.prelude.resolving && g.prelude.resolving.stage === 'seg1_done', '第一段结算完成，等第二段询问')

ln('')
ln('=== 2) seg2：弃 1 张手牌 -> 补给豁免生效 ===')
/* markSeg1Done 只把 stage 置成 seg1_done，询问要等玩家主动 end_seg1 才创建（endSeg1 里） */
g = rules.action(g, 'Axis', 'prelude_end_seg1', {})
const v = rules.view(g, 'Allies').prelude
ln('   pending=' + (v.pending && v.pending.kind) + '  options=' +
	JSON.stringify((v.pending && v.pending.options || []).map(o => o.key + (o.enabled ? '+' : '-'))))
ok(v.pending && v.pending.kind === 'choice', '询问第二段')

const supBefore = I.supply_aura_covers(g, '日本', 'army', NEC)
ln('   施放前 <中国东北>日本陆军补给豁免: ' + supBefore)
ok(supBefore === false, '施放前没有豁免')

/*
 * 只补【正式手牌】—— discard_hand 读 game.hands，不读前奏手牌。
 * （早先这里还补了 g.prelude.hands，纯属多余，已删。）
 */
if (!Array.isArray(g.hands['日本']) || !g.hands['日本'].length) {
	g.hands['日本'] = ['15200#901']
}
const h0 = (g.prelude.hands['日本'] || []).length
g = rules.action(g, 'Axis', 'prelude_choose_option', { key: 'yes' })
ln('   选择执行第二段后: pending=' + (g.prelude.pending && g.prelude.pending.kind))
if (g.prelude.pending && g.prelude.pending.kind === 'discard_hand') {
	const pick = (g.prelude.pending.candidates || []).slice(0, 1)
	g = rules.action(g, 'Axis', 'prelude_pay_cards', { cards: pick })
}

const supAfter = I.supply_aura_covers(g, '日本', 'army', NEC)
ln('   施放后 <中国东北>日本陆军补给豁免: ' + supAfter)
ok(supAfter === true, '【核心】补给豁免已生效')
ln('   status_aura: ' + JSON.stringify(g.status_aura && {
	imm: g.status_aura.supply_immune,
	scope: g.status_aura.supply_immune_scope,
}))

ln('')
ln('=== 3) 豁免范围校验 ===')
const cases = [
	['日本', 'army', NEC, true, '<中国东北>日本陆军 -> 豁免'],
	['日本', 'army', EAST, false, '<中国东部>日本陆军 -> 不豁免（地区限定）'],
	['日本', 'navy', NEC, false, '<中国东北>日本海军 -> 不豁免（兵种限定）'],
	['德国', 'army', NEC, false, '<中国东北>德国陆军 -> 不豁免（国家限定）'],
]
for (const [nm, tp, sp, want, desc] of cases) {
	const got = I.supply_aura_covers(g, nm, tp, sp)
	ok(got === want, desc)
}

ln('')
ln('=== 4) persistent 标记与状态区展示条目 ===')
const def = require('./prelude/cards.js').EFFECTS['18400']
ok(def.persistent === true, 'cards.js 标了 persistent')
const cfg = I.STATUS_EFFECTS['18400']
ln('   STATUS_EFFECTS: ' + JSON.stringify(cfg))
ok(cfg && cfg.name === '九一八事变', '状态区展示条目存在')
ok(!cfg.auto && !cfg.trigger, '只做展示，不参与结算')

ln('')
ln('=== 5) 手牌不足 1 张时第二段跳过（硬代价） ===')
let g5 = fresh(['18400'])
g5 = rules.action(g5, 'Axis', 'prelude_play_hand', { card: '18400' })
g5.prelude.hands['日本'] = []
g5.hands['日本'] = []
g5 = rules.action(g5, 'Axis', 'prelude_end_seg1', {})
const v5 = rules.view(g5, 'Allies').prelude
const optYes = (v5.pending && v5.pending.options || []).find(o => o.key === 'yes')
ln('   手牌清零后第二段可选项: ' + JSON.stringify((v5.pending && v5.pending.options || []).map(o => o.key + (o.enabled ? '+' : '-'))))
ok(!optYes || optYes.enabled === false, '付不起时「执行第二段」置灰')

console.log('')
console.log('结果：' + pass + ' PASS / ' + fail + ' FAIL')
