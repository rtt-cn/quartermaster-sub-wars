/* 第 1 步验收：Episode 2 能开局、弃 3 阶段无前奏手牌、弃完后才有 */
const rules = require('./rules.js')

function line(s) { console.log(s) }
function kv(k, v) { console.log('   ' + k + ': ' + v) }

line('=== A. Standard 局（不应有前奏）===')
const gs = rules.setup(7, 'Standard', {})
kv('scenarios', JSON.stringify(rules.scenarios))
kv('game.prelude', gs.prelude ? 'EXISTS(不应存在)' : 'undefined(正确)')
const vs = rules.view(gs, 'Axis')
kv('view.prelude', vs.prelude === null || vs.prelude === undefined ? 'null(正确)' : 'EXISTS(不应存在)')

line('')
line('=== B. Episode 2：setup 后（弃 3 前）===')
let g = rules.setup(12345, 'Episode 2', {})
kv('prelude.enabled', g.prelude.enabled)
kv('prelude.active', g.prelude.active + '（应为 false）')
kv('prelude.turn', g.prelude.turn + '（应为 100）')
kv('prelude.tension', g.prelude.tension)
kv('各国前奏牌堆', Object.keys(g.prelude.decks).map(n => n + '=' + g.prelude.decks[n].length).join(' '))
kv('各国前奏手牌', Object.keys(g.prelude.hands).map(n => n + '=' + g.prelude.hands[n].length).join(' ') + '（应全为 0）')
kv('game.opening', g.opening ? 'index=' + g.opening.index : 'null(异常)')

line('')
line('=== C. 依次让 6 国弃 3 ===')
for (let k = 0; k < 6; k++) {
	const nation = g.current_nation
	const role = g.active
	const hand = (g.hands[nation] || []).slice(0, 3)
	if (hand.length < 3) { line('   !! ' + nation + ' 手牌不足 3 张'); break }
	g = rules.action(g, role, 'opening_discard', { cards: hand })
	line('   [' + (k + 1) + '/6] ' + nation + ' 弃 3 -> opening=' +
		(g.opening ? 'index=' + g.opening.index : 'null') +
		'  prelude.active=' + g.prelude.active)
}

line('')
line('=== D. 弃 3 全部完成后 ===')
kv('prelude.active', g.prelude.active + '（应为 true）')
kv('各国前奏手牌', Object.keys(g.prelude.hands).map(n => n + '=' + g.prelude.hands[n].length).join(' ') + '（应全为 2）')
kv('game.current_nation', g.current_nation)
kv('game.active', g.active)
kv('game.turn', g.turn + '（前奏期间应为 1，尚未重置）')
kv('phase_note', g.phase_note)

line('')
line('=== E. view 裁剪（牌堆顶仅当前国可见）===')
const vA = rules.view(g, 'Axis')
const vL = rules.view(g, 'Allies')
kv('Axis  prelude', JSON.stringify({
	active: vA.prelude.active,
	phase: vA.prelude.phase,
	currentNation: vA.prelude.currentNation,
	myNation: vA.prelude.myNation,
	round: vA.prelude.round,
	tension: vA.prelude.tension,
	myHand: vA.prelude.myHand.map(c => c.name),
	topCard: vA.prelude.topCard ? vA.prelude.topCard.name : null,
	deckCount: vA.prelude.deckCount,
	isMyTurn: vA.prelude.isMyTurn,
}))
kv('Allies prelude.active', vL.prelude.active)
kv('Allies myNation', vL.prelude.myNation)
kv('Allies isMyTurn', vL.prelude.isMyTurn + '（当前国是德国，应为 false）')
kv('Allies topCard', vL.prelude.topCard === null ? 'null（正确：非当前国不可见）' : JSON.stringify(vL.prelude.topCard))
kv('Allies myHand', vL.prelude.myHand.map(c => c.name).join(',') + '（同盟国自己的手牌，应可见）')

line('')
line('=== F. 前奏日志 ===')
const logs = g.log.filter(x => String(x).indexOf('前奏') >= 0 || String(x).indexOf('初始阶段') >= 0)
logs.slice(-8).forEach(x => line('   ' + x))

line('')
line('=== G. 断言 ===')
let pass = 0, fail = 0
function ok(cond, name) {
	if (cond) { pass++; line('   PASS  ' + name) }
	else { fail++; line('   FAIL  ' + name) }
}
ok(!gs.prelude, 'Standard 局无 prelude')
ok(g.prelude.enabled === true, 'Episode 2 开启前奏')
ok(g.prelude.active === true, '弃 3 后 active=true')
ok(g.prelude.turn === 100, 'turn 从 100 起')
ok(Object.keys(g.prelude.hands).every(n => g.prelude.hands[n].length === 2), '各国前奏手牌 2 张')
ok(vA.prelude.topCard !== null, '当前国可见牌堆顶')
ok(vL.prelude.topCard === null, '非当前国不可见牌堆顶')
ok(vA.prelude.tensionMax === 10, 'tensionMax=10')
ok(g.opening === null, 'opening 已清除')

line('')
line('   结果：' + pass + ' PASS / ' + fail + ' FAIL')
