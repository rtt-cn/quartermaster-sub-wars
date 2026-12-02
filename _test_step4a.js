/* 4A 验收：两段式 DSL 骨架 + 三张牌跑通 */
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
	return g
}

/* ---------- 1) [紧张度-1] 获得3分（紧张度 0-1 仍为 0）---------- */
ln('=== 1) 一代人的和平：紧张度 0-1 -> 0，获得 3 分 ===')
let g = fresh()
/* 人为把当前国设为英国并给这张牌 */
g.prelude.current_nation = '英国'
g.prelude.turn_phase = 'action'
g.prelude.hands['英国'] = ['18304']
g.current_nation = '英国'
g.active = 'Allies'
const t0 = g.prelude.tension
const s0 = g.score.allies || 0
ln('   打出前：tension=' + t0 + '  allies分=' + s0)

g = rules.action(g, 'Allies', 'prelude_play_hand', { card: '18304' })
ln('   打出后：tension=' + g.prelude.tension + '  allies分=' + (g.score.allies || 0))
ok(g.prelude.tension === 0, '紧张度 0-1 钳为 0（不是 -1）')
ok((g.score.allies || 0) === s0 + 3, '同盟 +3 分')

const logs1 = g.log.filter(x => String(x).indexOf('【前奏】') === 0)
ln('   日志：')
logs1.slice(-5).forEach(x => ln('     ' + x))

/* ---------- 2) [紧张度+1] 在<东欧>征召陆军 ---------- */
ln('')
ln('=== 2) 波兰动员：紧张度 +1，在<东欧>征召陆军 ===')
let g2 = fresh()
g2.prelude.current_nation = '英国'
g2.prelude.turn_phase = 'action'
g2.prelude.hands['英国'] = ['18309']
g2.current_nation = '英国'
g2.active = 'Allies'
const t2 = g2.prelude.tension
const armyBefore = Object.keys(g2.location).filter(id => g2.piece_nation[id] === '英国').length

g2 = rules.action(g2, 'Allies', 'prelude_play_hand', { card: '18309' })
const armyAfter = Object.keys(g2.location).filter(id => g2.piece_nation[id] === '英国').length
ln('   tension ' + t2 + ' -> ' + g2.prelude.tension + '（应 +1）')
ln('   英国部队 ' + armyBefore + ' -> ' + armyAfter)
ok(g2.prelude.tension === t2 + 1, '紧张度 +1')
ok(armyAfter === armyBefore + 1, '东欧新增 1 支英国陆军')
const eastEurope = g2.location
const unitsInEE = Object.keys(eastEurope).filter(id => g2.location[id] === 5 && g2.piece_nation[id] === '英国')
ln('   东欧(id=5) 上的英国部队：' + unitsInEE.length + ' 支')
ok(unitsInEE.length >= 1, '部队确实落在东欧')

const logs2 = g2.log.filter(x => String(x).indexOf('【前奏】') === 0)
logs2.slice(-6).forEach(x => ln('     ' + x))

/* ---------- 3) 未实装的牌 ---------- */
ln('')
ln('=== 3) 未实装的牌只记日志，不崩 ===')
let g3 = fresh()
g3.prelude.current_nation = '德国'
g3.prelude.turn_phase = 'action'
/* 用一个【卡库里不存在】的 id 验证降级路径（148xx/149xx 陆续都会实装，故用虚构 id） */
g3.prelude.hands['德国'] = ['TEST_UNKNOWN']
g3.current_nation = '德国'
g3.active = 'Axis'
g3 = rules.action(g3, 'Axis', 'prelude_play_hand', { card: 'TEST_UNKNOWN' })
const unrealized = g3.log.filter(x => String(x).indexOf('效果未实装') >= 0)
ln('   ' + (unrealized[0] || '（没有未实装日志）'))
ok(unrealized.length === 1, '未实装牌只记一条日志')
ok(g3.prelude.current_nation !== '德国', '未实装牌仍能打出并推进')

console.log('')
console.log('结果：' + pass + ' PASS / ' + fail + ' FAIL')
