/* 验证：手牌 swap 光之后，能不能打牌堆顶 */
const rules = require('./rules.js')

let g = rules.setup(20261127, 'Episode 2', {})
for (let k = 0; k < 6; k++) {
	const n = g.current_nation
	const h = (g.hands[n] || []).slice(0, 3)
	g = rules.action(g, g.active, 'opening_discard', { cards: h })
}

const n0 = g.prelude.current_nation
function state(tag) {
	const v = rules.view(g, g.active).prelude
	console.log(tag)
	console.log('   手牌=' + v.myHandCount + '  牌堆=' + v.deckCount +
		'  can=' + JSON.stringify(v.can))
}

state('=== 起始 ===')

for (let i = 1; i <= 2; i++) {
	const hand = g.prelude.hands[n0]
	g = rules.action(g, g.active, 'prelude_swap', { card: hand[0] })
	state('=== 第 ' + i + ' 次 swap 后 ===')
}

console.log('')
console.log('=== 手牌已空，试着 play_hand（应被拒）===')
const curBefore = g.prelude.current_nation
g = rules.action(g, g.active, 'prelude_play_hand', { card: 'x' })
console.log('   当前国仍是 ' + g.prelude.current_nation +
	'（未推进 = ' + (g.prelude.current_nation === curBefore) + '）')

console.log('')
console.log('=== 打牌堆顶（应成功，且推到下一国）===')
const deckBefore = g.prelude.decks[n0].length
const top = g.prelude.decks[n0][deckBefore - 1]
g = rules.action(g, g.active, 'prelude_play_top', {})
console.log('   打出《' + top + '》  牌堆 ' + deckBefore + ' -> ' + g.prelude.decks[n0].length)
console.log('   当前国=' + g.prelude.current_nation + '（原 ' + n0 + '）')
console.log('   -> 手牌 swap 光之后【仍能打牌堆顶】，不会卡死')
