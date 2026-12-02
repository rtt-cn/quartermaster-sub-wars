/* 英国军备 18316 英镑区（方案 A：通用弃 1 张 + 再弃 1 张【建设陆军】） */
const rules = require('./rules.js')
const I = rules._internal
const D = require('./data.js').data
const C = require('./cards.js')

let pass = 0, fail = 0
function ok(x, name) { x ? (pass++, console.log('   PASS  ' + name)) : (fail++, console.log('   FAIL  ' + name)) }
function ln(s) { console.log(s) }

const BUILD_ARMY = '15300'   /* 英国【建设陆军】 */

function fresh() {
	let g = rules.setup(20261127, 'Episode 2', {})
	for (let k = 0; k < 6; k++) {
		const n = g.current_nation
		const h = (g.hands[n] || []).slice(0, 3)
		g = rules.action(g, g.active, 'opening_discard', { cards: h })
	}
	return g
}
function armyAt(g, sp) {
	return Object.keys(g.location).filter(id =>
		g.location[id] === sp && g.piece_nation[id] === '英国' && g.piece_type[id] === 'army').length
}

ln('=== 0) 自动进前奏牌堆 ===')
const g0 = fresh()
const ukDeck = (g0.prelude.decks['英国'] || []).concat(g0.prelude.hands['英国'] || [])
const ukArm = ukDeck.filter(id => {
	const c = C.CARD_BY_ID[String(id).split('#')[0]]
	return c && c.type === 'ARMAMENT'
}).sort()
ln('   英国前奏牌堆 ' + ukDeck.length + ' 张，军备卡 ' + ukArm.length + ' 张: ' + ukArm.join(', '))
ok(ukArm.indexOf('18316') >= 0, '18316 已收录')

ln('')
ln('=== 1) 触发条件：手牌里得有【建设陆军】 ===')
const f = I.RESPONSE_EFFECTS['18316'].trigger.filter
let g1 = fresh()
g1.hands['英国'] = ['6601#901']          /* 一张状态卡，没有建设陆军 */
ln('   手牌无【建设陆军】: ' + f(g1, { nation: '英国' }, 'allies'))
ok(f(g1, { nation: '英国' }, 'allies') === false, '没有【建设陆军】-> 不触发')

g1.hands['英国'] = [BUILD_ARMY + '#901']
ln('   手牌有【建设陆军】: ' + f(g1, { nation: '英国' }, 'allies'))
ok(f(g1, { nation: '英国' }, 'allies') === true, '有【建设陆军】-> 触发')

ln('   德国回合: ' + f(g1, { nation: '德国' }, 'axis'))
ok(f(g1, { nation: '德国' }, 'axis') === false, '不是英国回合 -> 不触发')

ln('')
ln('=== 2) 第一段：选 1 张【建设陆军】弃置 ===')
let g2 = fresh()
g2.hands['英国'] = [BUILD_ARMY + '#901', '6601#901']
const r2 = I.RESPONSE_EFFECT_IMPL['18316'](g2, 'allies', { nation: '英国' })
ln('   ' + JSON.stringify({ pending: r2.pending, kind: r2.kind }))
ln('   候选: ' + (r2.candidates || []).map(c => c.id + '=' + c.name).join(' / '))
ok(r2 && r2.pending === true, '返回 pending')
ok(r2.kind === 'card', 'kind = card（卡图网格）')
ok((r2.candidates || []).length === 1, '只列出【建设陆军】（不含状态卡）')

ln('')
ln('=== 3) 第二段：弃掉后选征召地区 ===')
const picked = r2.candidates[0].id
const handBefore = (g2.hands['英国'] || []).length
const r3 = I.RESPONSE_EFFECT_IMPL['18316'](g2, 'allies', { nation: '英国' }, picked)
ln('   ' + JSON.stringify({ pending: r3.pending, kind: r3.kind, extra: r3.extra }))
ln('   手牌 ' + handBefore + ' -> ' + (g2.hands['英国'] || []).length)
ln('   <建设陆军>还在手牌? ' + ((g2.hands['英国'] || []).indexOf(picked) >= 0))
ln('   候选地区: ' + (r3.candidates || []).map(c => c.name).join(' / '))
ok((g2.hands['英国'] || []).indexOf(picked) < 0, '【建设陆军】已从手牌移除')
ok((g2.discard['英国'] || []).indexOf(picked) >= 0, '进了弃牌堆')
ok(r3 && r3.pending === true, '继续挂起选地区')
ok(r3.kind === 'space', 'kind = space')
ok(r3.extra && r3.extra.step === 'pick_region', 'extra.step = pick_region')
const okSpace = (r3.candidates || []).every(c => ['加拿大', '非洲南部', '印度'].indexOf(D.name_of(Number(c.id))) >= 0)
ok(okSpace, '候选只在这三处之内')

ln('')
ln('=== 4) 第三段：征召陆军 ===')
const sp = Number(r3.candidates[0].id)
const before = armyAt(g2, sp)
const r4 = I.RESPONSE_EFFECT_IMPL['18316'](g2, 'allies', { nation: '英国' }, sp, r3.extra)
ln('   ' + JSON.stringify(r4))
ln('   <' + D.name_of(sp) + '> 英国陆军 ' + before + ' -> ' + armyAt(g2, sp))
ok(r4 && r4.ok === true, '征召成功')
ok(armyAt(g2, sp) === before + 1, '征召了 1 支陆军')

ln('')
ln('=== 5) 手牌没有【建设陆军】时给原因 ===')
let g5 = fresh()
g5.hands['英国'] = ['6601#901']
const r5 = I.RESPONSE_EFFECT_IMPL['18316'](g5, 'allies', { nation: '英国' })
ln('   ' + JSON.stringify(r5))
ok(r5 && r5.ok === false, '返回失败')
ok(String(r5.desc).indexOf('没有【建设陆军】') >= 0, '说明原因')

ln('')
ln('=== 6) fire_trigger 命中（需手牌有建设陆军）===')
let g6 = fresh()
g6.hands['英国'] = [BUILD_ARMY + '#901']
g6.table_responses = [{ card_id: '18316', card_face: '18316', owner_side: 'allies', nation: '英国' }]
const hits = I.fire_trigger(g6, 'scoring', { nation: '英国' })
ln('   命中 ' + hits.length + ': ' + hits.map(h => h.card_id + '(' + h.name + ')').join(', '))
ok(hits.length === 1 && hits[0].card_id === '18316', '18316 在 scoring 被收集')
ok(hits[0].isArmament === true, '标记为军备卡')

console.log('')
console.log('结果：' + pass + ' PASS / ' + fail + ' FAIL')
