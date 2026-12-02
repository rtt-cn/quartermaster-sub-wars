/* 18310 唯有荣誉：在<东欧>消灭 1 支敌方国家陆军（pick_piece） */
const rules = require('./rules.js')
const I = rules._internal
const D = require('./data.js').data

let pass = 0, fail = 0
function ok(x, name) { x ? (pass++, console.log('   PASS  ' + name)) : (fail++, console.log('   FAIL  ' + name)) }
function ln(s) { console.log(s) }

const EAST = D.id_of('东欧')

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

function addPiece(g, id, sp, nation, type) {
	g.location[id] = sp
	g.piece_nation[id] = nation
	g.piece_type[id] = type
}
function piecesAt(g, sp) {
	return Object.keys(g.location).filter(id => g.location[id] === sp)
}

ln('=== 1) 多个敌方部队 -> 挂起选部队 ===')
let g = fresh(['18310'])
/* 东欧放两个【轴心】部队（对英国都是敌方） */
addPiece(g, 'pGER_EAST', EAST, '德国', 'army')
addPiece(g, 'pITA_EAST', EAST, '意大利', 'army')
I.refresh(g)
ln('   <东欧>部队: ' + piecesAt(g, EAST).map(id => g.piece_nation[id] + '/' + g.piece_type[id]).join(', '))

const t0 = g.prelude.tension
g = rules.action(g, 'Allies', 'prelude_play_hand', { card: '18310' })
const pd = g.prelude.pending
ln('   tension ' + t0 + ' -> ' + g.prelude.tension +
	'  pending=' + (pd && pd.kind) + '  候选=' + (pd && (pd.pieces || []).length))
ok(g.prelude.tension === t0 + 1, '代价：紧张度 +1')
ok(pd && pd.kind === 'pick_piece', '挂起 pick_piece')
ok((pd.pieces || []).length === 2, '候选 2 支')
ln('   候选名: ' + Object.values(pd.labels || {}).join(' / '))
ok(Object.values(pd.labels || {}).some(x => String(x).indexOf('德国') >= 0), '候选名带国家（避免同名）')
ok(Object.values(pd.labels || {}).some(x => String(x).indexOf('意大利') >= 0), '两支都在候选里')

ln('')
ln('=== 2) 视图下发给客户端 ===')
const v = rules.view(g, 'Allies').prelude
ln('   view.pending.kind=' + (v.pending && v.pending.kind) +
	'  pieces=' + ((v.pending && v.pending.pieces) || []).length)
ok(v.pending && v.pending.kind === 'pick_piece', '视图下发 pick_piece')
ok(((v.pending && v.pending.pieces) || []).length === 2, '视图带候选')

ln('')
ln('=== 3) 选德国那支 -> 只消灭它 ===')
g = rules.action(g, 'Allies', 'prelude_pick_piece', { piece: 'pGER_EAST' })
const left = piecesAt(g, EAST).filter(id => g.location[id] === EAST)
ln('   <东欧>剩余部队: ' + left.map(id => g.piece_nation[id] + '/' + g.piece_type[id]).join(', '))
ok(g.location['pGER_EAST'] == null, '德国陆军已被消灭')
ok(g.location['pITA_EAST'] === EAST, '意大利陆军保留')
ok(g.log.some(x => String(x).indexOf('消灭') >= 0 && String(x).indexOf('德国') >= 0), '日志写明消灭了德国')
ok(!g.prelude.pending, 'pending 已清')

ln('')
ln('=== 4) 单一敌方 -> 直接执行，不挂起 ===')
let g2 = fresh(['18310'])
addPiece(g2, 'pGER_ONLY', EAST, '德国', 'army')
I.refresh(g2)
g2 = rules.action(g2, 'Allies', 'prelude_play_hand', { card: '18310' })
ln('   pending=' + (g2.prelude.pending && g2.prelude.pending.kind) +
	'  德国陆军还在=' + (g2.location['pGER_ONLY'] != null))
ok(!g2.prelude.pending, '没有挂起')
ok(g2.location['pGER_ONLY'] == null, '直接消灭了唯一的那支')

ln('')
ln('=== 5) 没有敌方部队 -> 跳过 ===')
let g3 = fresh(['18310'])
/* 清掉东欧所有部队 */
for (const id of Object.keys(g3.location)) {
	if (g3.location[id] === EAST) g3.location[id] = null
}
I.refresh(g3)
g3 = rules.action(g3, 'Allies', 'prelude_play_hand', { card: '18310' })
ln('   pending=' + (g3.prelude.pending && g3.prelude.pending.kind))
ok(!g3.prelude.pending, '没有挂起')
ok(g3.log.some(x => String(x).indexOf('没有可消灭的敌方部队') >= 0), '日志写明没有目标')

ln('')
ln('=== 6) 非法候选被拒 ===')
let g4 = fresh(['18310'])
addPiece(g4, 'pGER_A', EAST, '德国', 'army')
addPiece(g4, 'pITA_A', EAST, '意大利', 'army')
I.refresh(g4)
g4 = rules.action(g4, 'Allies', 'prelude_play_hand', { card: '18310' })
g4 = rules.action(g4, 'Allies', 'prelude_pick_piece', { piece: 'NOT_A_PIECE' })
ln('   提交非法 id 后 pending=' + (g4.prelude.pending && g4.prelude.pending.kind))
ok(g4.prelude.pending && g4.prelude.pending.kind === 'pick_piece', '挂起保留（可重选）')
ok(g4.location['pGER_A'] === EAST && g4.location['pITA_A'] === EAST, '两支都还在')

console.log('')
console.log('结果：' + pass + ' PASS / ' + fail + ' FAIL')
