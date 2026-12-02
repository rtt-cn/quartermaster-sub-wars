/* 14903 进军莱茵兰 seg1：[紧张度+2] 检视前奏牌堆，打出1张[军备卡]（暗置到响应区） */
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
	g.prelude.current_nation = '德国'
	g.prelude.turn_phase = 'action'
	g.prelude.hands['德国'] = ['14903']
	g.current_nation = '德国'
	g.active = 'Axis'
	return g
}

let g = fresh()
const t0 = g.prelude.tension
const deck0 = (g.prelude.decks['德国'] || []).length
const resp0 = (g.table_responses || []).length

ln('=== 打出 14903 ===')
g = rules.action(g, 'Axis', 'prelude_play_hand', { card: '14903' })
let v = rules.view(g, 'Axis').prelude
ln('   tension=' + g.prelude.tension + '  pending=' + (v.pending && v.pending.kind) +
	'  deck=' + (v.pending && v.pending.deck) + '  to=' + (v.pending && v.pending.to))
ok(g.prelude.tension === t0 + 2, '紧张度 +2')
ok(v.pending && v.pending.kind === 'search_deck', '挂起「检视牌堆」')
ok(v.pending.deck === 'prelude', '来源是前奏牌堆')
ok(v.pending.to === 'table_response', '去向是响应区')

const cands = (v.pending && v.pending.candidates) || []
ln('   候选 ' + cands.length + ' 张（应为德国前奏牌堆里的军备卡）')
ln('   ' + cands.slice(0, 5).map(c => c.name).join(' / '))
ok(cands.length > 0, '有候选')

ln('')
ln('=== 选一张 -> 装备到响应区 ===')
const pick = cands[0]
g = rules.action(g, 'Axis', 'prelude_search_pick', { card: pick.id })
ln('   前奏牌堆 ' + deck0 + ' -> ' + (g.prelude.decks['德国'] || []).length +
	'  响应区 ' + resp0 + ' -> ' + (g.table_responses || []).length)
ok((g.prelude.decks['德国'] || []).length === deck0 - 1, '从前奏牌堆移除')
ok((g.table_responses || []).length === resp0 + 1, '进了响应区')

const last = (g.table_responses || [])[g.table_responses.length - 1]
ln('   响应区最后一条：' + JSON.stringify(last))
ok(last && String(last.card_id) === String(pick.id), '正是选中的军备卡')
ok(last && last.owner_side === 'axis', 'owner_side = axis')
ok(g.log.some(x => String(x).indexOf('暗置于桌面') >= 0), '日志写明暗置')
ok(!g.log.some(x => String(x).indexOf('洗混牌堆') >= 0), '前奏牌堆不洗混')

ln('')
ln('=== 日志 ===')
g.log.filter(x => String(x).indexOf('【前奏】') === 0).slice(-8).forEach(x => ln('  ' + x))

console.log('')
console.log('结果：' + pass + ' PASS / ' + fail + ' FAIL')
