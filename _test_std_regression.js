/* Standard 局回归：确认前奏接入没有影响正式流程 */
const rules = require('./rules.js')

let g = rules.setup(99, 'Standard', {})
console.log('setup: opening=' + (g.opening ? 'index=' + g.opening.index : 'null') +
	'  prelude=' + (g.prelude ? 'EXISTS' : 'undefined') +
	'  turn=' + g.turn)

for (let k = 0; k < 6; k++) {
	const n = g.current_nation
	const role = g.active
	const h = (g.hands[n] || []).slice(0, 3)
	if (h.length < 3) { console.log('!! ' + n + ' 手牌不足'); break }
	const before = g
	g = rules.action(g, role, 'opening_discard', { cards: h })
	if (!g) { console.log('!! action 返回 undefined，第 ' + (k + 1) + ' 次'); g = before; break }
	console.log('  [' + (k + 1) + '/6] ' + n + ' -> opening=' + (g.opening ? 'idx' + g.opening.index : 'null') +
		'  turn=' + g.turn + '  phase=' + g.turn_phase)
}

console.log('')
console.log('弃3后:')
console.log('  turn          =', g.turn)
console.log('  turn_phase    =', g.turn_phase)
console.log('  turn_owner    =', g.turn_owner)
console.log('  current_nation=', g.current_nation)
console.log('  opening       =', g.opening)
console.log('  prelude       =', g.prelude === undefined ? 'undefined（正确）' : 'EXISTS（不应存在）')
console.log('  phase_note    =', JSON.stringify(g.phase_note))
console.log('  hands 长度     =', Object.keys(g.hands).map(n => n + '=' + (g.hands[n] || []).length).join(' '))

const v = rules.view(g, 'Axis')
console.log('')
console.log('view.prelude =', v.prelude === null || v.prelude === undefined ? 'null（正确）' : 'EXISTS（不应存在）')
console.log('view 基本字段 =', ['turn', 'turn_phase', 'score', 'pieces'].map(k => k + ':' + (v[k] === undefined ? 'MISSING' : typeof v[k])).join(' '))
