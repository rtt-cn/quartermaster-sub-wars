/* 验证：分数可以为负（tension 仍然钳位到 0） */
const rules = require('./rules.js')
const prelude = require('./prelude/index.js')

/* 临时测试牌：代价 -3 分，效果 +1 紧张度 */
prelude.EFFECTS['TESTNEG'] = {
	name: '测试·失去分数',
	seg1: {
		cost: [{ op: 'score', n: -3 }],
		effect: [{ op: 'tension', delta: 1 }],
	},
}

function fresh() {
	let g = rules.setup(20261127, 'Episode 2', {})
	for (let k = 0; k < 6; k++) {
		const n = g.current_nation
		const h = (g.hands[n] || []).slice(0, 3)
		g = rules.action(g, g.active, 'opening_discard', { cards: h })
	}
	return g
}

let g = fresh()
g.prelude.current_nation = '英国'
g.prelude.turn_phase = 'action'
g.prelude.hands['英国'] = ['TESTNEG']
g.current_nation = '英国'
g.active = 'Allies'

console.log('打出前：allies 分 =', g.score.allies || 0, ' tension =', g.prelude.tension)
g = rules.action(g, 'Allies', 'prelude_play_hand', { card: 'TESTNEG' })
console.log('打出后：allies 分 =', g.score.allies || 0, ' tension =', g.prelude.tension)
console.log('')
g.log.filter(x => String(x).indexOf('【前奏】') === 0).slice(-5).forEach(x => console.log('  ' + x))

console.log('')
const pass = (g.score.allies === -3) ? 'PASS' : 'FAIL'
console.log(pass + '  分数允许为负（0 - 3 = ' + g.score.allies + '）')
console.log((g.prelude.tension === 1 ? 'PASS' : 'FAIL') + '  tension 正常 +1')
