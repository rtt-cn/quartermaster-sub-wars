/* 英国批次 1：18306 战争迫近 / 18303 妇女志愿服务团（两地区「之一」） */
const rules = require('./rules.js')
const I = rules._internal
const D = require('./data.js').data

let pass = 0, fail = 0
function ok(x, name) { x ? (pass++, console.log('   PASS  ' + name)) : (fail++, console.log('   FAIL  ' + name)) }
function ln(s) { console.log(s) }

const GB = D.id_of('不列颠')
const NS = D.id_of('北海')

function fresh(hand) {
	let g = rules.setup(20261127, 'Episode 2', { preludeOnly: '英国' })
	for (let k = 0; k < 6; k++) {
		const n = g.current_nation
		const h = (g.hands[n] || []).slice(0, 3)
		g = rules.action(g, g.active, 'opening_discard', { cards: h })
	}
	g.prelude.current_nation = '英国'
	g.prelude.turn_phase = 'action'
	g.prelude.hands['英国'] = hand
	g.current_nation = '英国'
	g.active = 'Allies'
	return g
}

function countAt(g, sp, nation, type) {
	return Object.keys(g.location).filter(id =>
		g.location[id] === sp && g.piece_nation[id] === nation &&
		(!type || g.piece_type[id] === type)).length
}

function addPiece(g, id, sp, nation, type) {
	g.location[id] = sp
	g.piece_nation[id] = nation
	g.piece_type[id] = type
}

function stageOf(g) {
	const R = g.prelude.resolving
	return R ? R.cardId + ':' + R.stage : 'null'
}

/* ---------------- 18306 战争迫近 ---------------- */
ln('=== 18306 战争迫近 ===')
let g = fresh(['18306', '18304'])
const sc0 = g.score.allies || 0
g = rules.action(g, 'Allies', 'prelude_play_hand', { card: '18306' })
ln('   tension=' + g.prelude.tension + '  分数 ' + sc0 + ' -> ' + (g.score.allies || 0) +
	'  stage=' + stageOf(g))
ok(g.log.some(x => String(x).indexOf('代价：紧张度 +1') >= 0), 'seg1 代价：紧张度 +1')
ok(g.log.some(x => String(x).indexOf('一代人的和平') >= 0), 'seg1 效果：打出了 18304')
ok((g.score.allies || 0) === sc0 + 3, '18304 的 +3 分生效')

if (g.prelude.resolving && g.prelude.resolving.stage === 'seg1_done') {
	g = rules.action(g, 'Allies', 'prelude_end_seg1', {})
}
const s1 = g.score.allies || 0
g = rules.action(g, 'Allies', 'prelude_choose_option', { key: 'yes' })
ln('   seg2: 分数 ' + s1 + ' -> ' + (g.score.allies || 0))
/* seg2 打出牌堆顶，那张可能是加分牌，总分不可预测 —— 只验代价扣分 */
ok(g.log.some(x => String(x).indexOf('代价：分数 -2') >= 0), 'seg2 代价：失去 2 分')
ok(g.log.some(x => String(x).indexOf('嵌套打出牌堆顶') >= 0), 'seg2 效果：打出牌堆顶')

/* ---------------- 18303 ---------------- */
ln('')
ln('=== 18303 情形 A：只有<不列颠>合法 -> 直接执行（不弹框）===')
let gA = fresh(['18303'])
addPiece(gA, 'pUK_A', GB, '英国', 'army')      /* 不列颠有载体 */
I.refresh(gA)
const airGB0 = countAt(gA, GB, '英国', 'air')
gA = rules.action(gA, 'Allies', 'prelude_play_hand', { card: '18303' })
ln('   pending=' + (gA.prelude.pending && gA.prelude.pending.kind) +
	'  <不列颠>空军 ' + airGB0 + ' -> ' + countAt(gA, GB, '英国', 'air'))
ok(!gA.prelude.pending, '没有挂起（直接执行）')
ok(countAt(gA, GB, '英国', 'air') === airGB0 + 1, '在<不列颠>部署了 1 支空军')
ok(gA.log.some(x => String(x).indexOf('唯一可') >= 0), '日志写明"唯一可部署的地区"')

ln('')
ln('=== 18303 情形 B：两地都合法 -> 挂起让玩家选 ===')
let gB = fresh(['18303'])
addPiece(gB, 'pUK_B1', GB, '英国', 'army')     /* 不列颠载体 */
addPiece(gB, 'pUK_B2', NS, '英国', 'navy')     /* 北海载体 */
I.refresh(gB)
gB = rules.action(gB, 'Allies', 'prelude_play_hand', { card: '18303' })
const pB = gB.prelude.pending
ln('   pending=' + (pB && pB.kind) + '  候选=' + (pB && (pB.spaces || []).length) +
	'  -> ' + (pB && (pB.spaces || []).map(id => D.name_of(id)).join(' / ')))
ok(pB && pB.kind === 'pick_space', '挂起选地区')
ok((pB.spaces || []).length === 2, '候选 2 处（不列颠 / 北海）')

/* 选<北海> */
const airNS0 = countAt(gB, NS, '英国', 'air')
gB = rules.action(gB, 'Allies', 'prelude_pick_space', { space: NS })
ln('   选<北海>后：<北海>空军 ' + airNS0 + ' -> ' + countAt(gB, NS, '英国', 'air') +
	'  <不列颠>空军 ' + countAt(gB, GB, '英国', 'air'))
ok(countAt(gB, NS, '英国', 'air') === airNS0 + 1, '部署到了所选地区')
ok(countAt(gB, GB, '英国', 'air') === 0, '没部署到另一个地区')

ln('')
ln('=== 18303 情形 C：两处都不合法 -> 跳过 ===')
let gC = fresh(['18303'])
/* <不列颠> 是英国大本营、开局就有陆军，先清空才能构造"两处都不合法" */
for (const id of Object.keys(gC.location)) {
	if (gC.location[id] === GB && gC.piece_nation[id] === '英国') gC.location[id] = null
}
for (const id of Object.keys(gC.location)) {
	if (gC.location[id] === NS && gC.piece_nation[id] === '英国') gC.location[id] = null
}
I.refresh(gC)
ln('   清空后 <不列颠>英国部队=' + countAt(gC, GB, '英国') +
	'  <北海>英国部队=' + countAt(gC, NS, '英国'))
gC = rules.action(gC, 'Allies', 'prelude_play_hand', { card: '18303' })
ln('   pending=' + (gC.prelude.pending && gC.prelude.pending.kind) +
	'  stage=' + stageOf(gC))
ok(!gC.prelude.pending, '没有挂起')
ok(gC.log.some(x => String(x).indexOf('没有可部署的地区') >= 0), '日志写明没有可部署地区')

ln('')
ln('=== 18303 seg2：<北海>征召海军 ===')
let gD = fresh(['18303'])
addPiece(gD, 'pUK_D', GB, '英国', 'army')
I.refresh(gD)
gD = rules.action(gD, 'Allies', 'prelude_play_hand', { card: '18303' })
if (gD.prelude.resolving && gD.prelude.resolving.stage === 'seg1_done') {
	gD = rules.action(gD, 'Allies', 'prelude_end_seg1', {})
}
const v = rules.view(gD, 'Allies').prelude
if (v.pending && v.pending.kind === 'choice') {
	const sD = gD.score.allies || 0
	const navy0 = countAt(gD, NS, '英国', 'navy')
	gD = rules.action(gD, 'Allies', 'prelude_choose_option', { key: 'yes' })
	ln('   分数 ' + sD + ' -> ' + (gD.score.allies || 0) +
		'  <北海>海军 ' + navy0 + ' -> ' + countAt(gD, NS, '英国', 'navy'))
	ok((gD.score.allies || 0) === sD - 2, 'seg2 代价：失去 2 分')
	ok(countAt(gD, NS, '英国', 'navy') === navy0 + 1, '在<北海>征召了 1 支海军')
} else {
	ln('   （没进 seg2，stage=' + stageOf(gD) + '）')
	ok(false, '应询问第二段')
}

console.log('')
console.log('结果：' + pass + ' PASS / ' + fail + ' FAIL')
