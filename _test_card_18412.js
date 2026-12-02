/* 18412 近卫文麿上台组阁：[紧张度+1] 检视牌堆前10张，打出1张[响应卡]（暗置） */
const rules = require('./rules.js')

let pass = 0, fail = 0
function ok(c, name) { c ? (pass++, console.log('   PASS  ' + name)) : (fail++, console.log('   FAIL  ' + name)) }
function ln(s) { console.log(s) }

function fresh() {
	let g = rules.setup(20261127, 'Episode 2', {})
	for (let k = 0; k < 6; k++) {
		const n = g.current_nation
		const h = (g.hands[n] || []).slice(0, 3)
		g = rules.action(g, g.active, 'opening_discard', { cards: h })
	}
	g.prelude.current_nation = '日本'
	g.prelude.turn_phase = 'action'
	g.prelude.hands['日本'] = ['18412']
	g.current_nation = '日本'
	g.active = 'Axis'
	return g
}

let g = fresh()
const t0 = g.prelude.tension
const respBefore = (g.table_responses || []).length
const handBefore = (g.hands['日本'] || []).length

ln('=== 打出 18412 ===')
g = rules.action(g, 'Axis', 'prelude_play_hand', { card: '18412' })
let v = rules.view(g, 'Axis').prelude
ln('   tension=' + g.prelude.tension + '  pending=' + (v.pending && v.pending.kind) +
	'  to=' + (v.pending && v.pending.to))
ok(g.prelude.tension === t0 + 1, '紧张度 +1')
ok(v.pending && v.pending.kind === 'search_deck', '挂起「检视牌堆」')
ok(v.pending.to === 'table_response', 'to = table_response（暗置）')

const cands = (v.pending && v.pending.candidates) || []
ln('   候选 ' + cands.length + ' 张：' + cands.slice(0, 6).map(c => c.name).join(' / '))
ok(cands.length > 0, '牌堆顶 10 张里有响应卡')

ln('')
ln('=== 选一张 -> 暗置到桌面 ===')
/* 18412 现要求 pickType:'RESPONSE' —— 候选 10 张全显示，但只能选响应卡 */
const pick = cands.find(c => c.type === 'RESPONSE')
ok(!!pick, '候选里有响应卡')
g = rules.action(g, 'Axis', 'prelude_search_pick', { card: pick.id })
ln('   table_responses ' + respBefore + ' -> ' + (g.table_responses || []).length +
	'  正式手牌 ' + handBefore + ' -> ' + (g.hands['日本'] || []).length)
ok((g.table_responses || []).length === respBefore + 1, '进了 game.table_responses')
const last = (g.table_responses || [])[g.table_responses.length - 1]
ln('   最后一条：' + JSON.stringify(last))
ok(last && String(last.card_id) === String(pick.id), '正是选中的那张')
ok(last && last.owner_side === 'axis', 'owner_side = axis')
ok((g.hands['日本'] || []).length === handBefore, '没有进手牌')
ok(g.log.some(x => String(x).indexOf('暗置于桌面') >= 0), '日志写明暗置')
ok((g.prelude.placed || []).length === 1 && g.prelude.placed[0].kind === 'response',
	'记入 P.placed（kind=response）')

ln('')
ln('=== 日志 ===')
g.log.filter(x => String(x).indexOf('【前奏】') === 0).slice(-8).forEach(x => ln('  ' + x))

console.log('')
console.log('结果：' + pass + ' PASS / ' + fail + ' FAIL')
