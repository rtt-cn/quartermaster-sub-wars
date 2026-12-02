/* 18405 卢沟桥事变
 * [紧张度+2] 在<中国东部>消灭1支中国陆军。
 * [紧张度+3][弃置1张手牌] 在<中国东部>征召陆军。
 *
 * 复用参考：
 *   onlyNation:'中国'  <- 15433 皖南事变（pick_enemy_army_then_eliminate）
 *   eliminate 基础结构 <- 18310 唯有荣誉
 *   seg2 多代价        <- 18412 近卫文麿 seg2
 *   recruit            <- 18400 九一八事变 seg1
 */
const rules = require('./rules.js')
const I = rules._internal
const D = require('./data.js').data

let pass = 0, fail = 0
function ok(x, name) { x ? (pass++, console.log('   PASS  ' + name)) : (fail++, console.log('   FAIL  ' + name)) }
function ln(s) { console.log(s) }

const CE = D.id_of('中国东部')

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
	g.prelude.hands['日本'] = hand || ['18405']
	return g
}
function clearCE(g) {
	/* <中国东部> 初始就有 p8 中国陆军；测试前先清干净，避免干扰候选数 */
	for (const id of Object.keys(g.location || {})) {
		if (g.location[id] === CE) g.location[id] = null
	}
	I.refresh(g)
}
function add(g, id, nat, type, sp) {
	g.location[id] = sp == null ? CE : sp
	g.piece_nation[id] = nat
	g.piece_type[id] = type
}
function armyAt(g, nat, sp) {
	return Object.keys(g.location).filter(id =>
		g.location[id] === (sp == null ? CE : sp) &&
		g.piece_nation[id] === nat && g.piece_type[id] === 'army').length
}

ln('=== 0) 自动进前奏牌堆 ===')
{
	const g0 = fresh()
	const jp = (g0.prelude.decks['日本'] || []).concat(g0.prelude.hands['日本'] || [])
	ok(jp.indexOf('18405') >= 0, '18405 已在日本前奏牌堆')
}

ln('')
ln('=== 1) 定义与参考对象一致 ===')
const def = require('./prelude/cards.js').EFFECTS['18405']
ln('   ' + JSON.stringify(def))
ok(def.seg1.cost[0].delta === 2, 'seg1 紧张度 +2')
ok(def.seg1.effect[0].op === 'eliminate' &&
	def.seg1.effect[0].onlyNation === '中国', 'eliminate onlyNation:中国（15433 同款）')
ok(def.seg2.cost.length === 2, 'seg2 两个代价（tension + discard_hand）')
ok(def.seg2.effect[0].op === 'recruit' &&
	def.seg2.effect[0].space === '中国东部', 'seg2 在中国东部征召')

ln('')
ln('=== 2) eliminate_candidates 的 onlyNation 参数 ===')
let g0 = fresh()
clearCE(g0)
add(g0, 'pCHN_CE', '中国', 'army')
add(g0, 'pUK_CE', '英国', 'army')
add(g0, 'pFRA_CE', '法国', 'army')
I.refresh(g0)
/*
 * 日本是轴心，所以敌国 = 同盟阵营（中国/英国/法国）。
 * 德国/意大利与日本同阵营，本来就不会进候选 —— 不能拿它们做 onlyNation 的对照。
 */
const all = I.eliminate_candidates(g0, '日本', CE, 'army')
const cn = I.eliminate_candidates(g0, '日本', CE, 'army', '中国')
ln('   无 onlyNation: ' + JSON.stringify(all.map(p => g0.piece_nation[p])))
ln('   onlyNation=中国: ' + JSON.stringify(cn.map(p => g0.piece_nation[p])))
ok(all.length === 3, '无参数时三个敌国部队都是候选')
ok(cn.length === 1 && g0.piece_nation[cn[0]] === '中国', '加参数后只剩中国部队')

ln('')
ln('=== 3) seg1：多候选时让玩家选，只消灭中国部队 ===')
let g1 = fresh(['18405'])
clearCE(g1)
add(g1, 'pCHN_CE', '中国', 'army')
add(g1, 'pUK_CE', '英国', 'army')
I.refresh(g1)
const t0 = g1.prelude.tension
g1 = rules.action(g1, 'Axis', 'prelude_play_hand', { card: '18405' })
ln('   tension ' + t0 + ' -> ' + g1.prelude.tension)
ok(g1.prelude.tension === t0 + 2, '紧张度 +2')
const pd = g1.prelude.pending
ln('   pending=' + (pd && pd.kind) + '  pieces=' + JSON.stringify(pd && pd.pieces))
/*
 * 只有 1 个合法候选（中国军）时 engine 直接执行，不挂起（18310 同款口径）。
 * 这里断言的是"没有挂起 + 已经只消灭了中国军"。
 */
ok(!pd || pd.kind !== 'pick_piece', '单候选直接执行，不弹选部队框')
ln('   消灭后: 中国军=' + armyAt(g1, '中国') + '  英国军=' + armyAt(g1, '英国'))
ok(armyAt(g1, '中国') === 0, '中国陆军被消灭')
ok(armyAt(g1, '英国') === 1, '【核心】英国陆军保留（不误杀）')

ln('')
ln('=== 4) 只有别国陆军（无中国）-> 候选为空，跳过 ===')
let g2 = fresh(['18405'])
clearCE(g2)
add(g2, 'pUK_CE2', '英国', 'army')
I.refresh(g2)
g2 = rules.action(g2, 'Axis', 'prelude_play_hand', { card: '18405' })
ln('   pending=' + (g2.prelude.pending && g2.prelude.pending.kind))
ln('   日志: ' + (g2.log.slice(-2)[0] || ''))
ok(armyAt(g2, '英国') === 1, '【确认】英国陆军没有被消灭')
ok(g2.log.some(x => String(x).indexOf('没有可消灭的敌方部队') >= 0), '日志说明跳过')

ln('')
ln('=== 5) seg2：紧张度+3 + 弃1手牌 -> 中国东部征召 ===')
let g3 = fresh(['18405', '18401'])
clearCE(g3)
add(g3, 'pCHN_CE3', '中国', 'army')
I.refresh(g3)
g3 = rules.action(g3, 'Axis', 'prelude_play_hand', { card: '18405' })
if (g3.prelude.pending && g3.prelude.pending.kind === 'pick_piece') {
	g3 = rules.action(g3, 'Axis', 'prelude_pick_piece', { piece: g3.prelude.pending.pieces[0] })
}
const tBefore = g3.prelude.tension
const armyBefore = armyAt(g3, '日本')
g3 = rules.action(g3, 'Axis', 'prelude_end_seg1', {})
const choice = rules.view(g3, 'Axis').prelude.pending
ln('   seg2 询问=' + (choice && choice.kind))
ok(choice && choice.kind === 'choice', 'seg2 弹 choice')
g3 = rules.action(g3, 'Axis', 'prelude_choose_option', { key: 'yes' })
ln('   选完 pending=' + (g3.prelude.pending && g3.prelude.pending.kind))
if (g3.prelude.pending && g3.prelude.pending.kind === 'discard_hand') {
	g3 = rules.action(g3, 'Axis', 'prelude_pay_cards',
		{ cards: g3.prelude.pending.candidates.slice(0, 1) })
}
ln('   tension ' + tBefore + ' -> ' + g3.prelude.tension)
ln('   <中国东部>日本陆军 ' + armyBefore + ' -> ' + armyAt(g3, '日本'))
ok(g3.prelude.tension === tBefore + 3, '紧张度 +3')
ok(armyAt(g3, '日本') === armyBefore + 1, '在中国东部征召 1 支日本陆军')

console.log('')
console.log('结果：' + pass + ' PASS / ' + fail + ' FAIL')
