/* P1 验收：主区显示当前行动国；轮到队友国时仍可操作 */
const rules = require('./rules.js')
const { settle } = require('./_test_util.js')

let pass = 0, fail = 0
function ok(c, name) {
	if (c) { pass++; console.log('   PASS  ' + name) }
	else { fail++; console.log('   FAIL  ' + name) }
}

let g = rules.setup(20261127, 'Episode 2', {})
for (let k = 0; k < 6; k++) {
	const n = g.current_nation
	const h = (g.hands[n] || []).slice(0, 3)
	g = rules.action(g, g.active, 'opening_discard', { cards: h })
}

function snap(tag) {
	const v = rules.view(g, 'Axis').prelude
	console.log(tag)
	console.log('   当前国=' + v.currentNation + '  actingNation=' + v.actingNation +
		'  isMyTurn=' + v.isMyTurn)
	console.log('   主区手牌=' + (v.myHand || []).map(c => c.nation + ':' + c.name).join(' / '))
	console.log('   主区牌堆=' + v.deckCount + '  顶=' + (v.topCard && v.topCard.name))
	console.log('   友军=' + Object.keys(v.allyHands || {}).map(k =>
		k + '(' + v.allyHands[k].length + ')').join(' '))
	console.log('   can=' + JSON.stringify(v.can))
	return v
}

console.log('=== 1) 德国行动（玩家代表国就是德国）===')
let v = snap('')
ok(v.actingNation === '德国', '主区是德国')
ok(v.myHand.every(c => c.nation === '德国'), '主区手牌都属于德国')
ok(Object.keys(v.allyHands).indexOf('德国') < 0, '友军区不含德国（不重复）')
ok(v.can.playHand && v.can.playTop, 'can 可操作')

/* 推进到日本：德国打牌 -> 英国（敌方）-> ... 直接按顺序推到日本 */
console.log('')
console.log('=== 2) 依次推进到日本 ===')
let guard = 0
while (g.prelude.current_nation !== '日本' && guard < 8) {
	const nat = g.prelude.current_nation
	const hand = g.prelude.hands[nat] || []
	const deck = g.prelude.decks[nat] || []
	/*
	 * 卡牌结算改成「人工推进」之后，打完必须 settle 走完
	 * （结束第一段 / 第二段询问 / 挂起 / 进入卡牌阶段），否则 current_nation 不会前进。
	 * 18300 军情五处有降重排挂起后，这里不 settle 就直接卡在挂起上了。
	 */
	if (hand.length) g = rules.action(g, g.active, 'prelude_play_hand', { card: hand[0] })
	else if (deck.length) g = rules.action(g, g.active, 'prelude_play_top', {})
	else break
	g = settle(g, g.active)
	guard++
}
v = snap('')
ok(v.actingNation === '日本', '主区切到日本')
ok(v.myHand.every(c => c.nation === '日本'), '主区手牌都属于日本')
ok(Object.keys(v.allyHands).indexOf('日本') < 0, '友军区不含日本')
ok(Object.keys(v.allyHands).indexOf('德国') >= 0, '德国挪到友军区')
ok(v.isMyTurn === true, '轮到队友国时 isMyTurn 仍为 true（阵营判定）')
ok(v.can.playHand === true, '轮日本时德国玩家仍可出牌')

/* 真正替日本打一张 */
const jpHand = g.prelude.hands['日本'].slice()
const before = g.prelude.current_nation
g = rules.action(g, g.active, 'prelude_play_hand', { card: jpHand[0] })
g = settle(g, g.active)
console.log('')
console.log('=== 3) 替日本打出《' + jpHand[0] + '》===')
console.log('   当前国 ' + before + ' -> ' + g.prelude.current_nation)
ok(g.prelude.current_nation !== before, '替队友国出牌成功，已推进')

/* 推进到敌方（同盟）回合 */
console.log('')
console.log('=== 4) 轮到敌方（同盟国）===')
guard = 0
while (!['英国', '苏联', '美国'].includes(g.prelude.current_nation) && guard < 8) {
	const nat = g.prelude.current_nation
	const hand = g.prelude.hands[nat] || []
	const deck = g.prelude.decks[nat] || []
	if (hand.length) g = rules.action(g, g.active, 'prelude_play_hand', { card: hand[0] })
	else if (deck.length) g = rules.action(g, g.active, 'prelude_play_top', {})
	else break
	guard++
}
v = snap('')
ok(v.isMyTurn === false, '敌方回合 isMyTurn=false')
ok(v.can.playHand === false && v.can.playTop === false && v.can.swap === false,
	'敌方回合 can 全 false（按钮不可点）')

/* 同盟视角看：应该能操作 */
const vL = rules.view(g, 'Allies').prelude
console.log('   同盟视角 can=' + JSON.stringify(vL.can) + '  isMyTurn=' + vL.isMyTurn)
ok(vL.can.playHand === true, '同盟玩家在自己的回合可操作')

console.log('')
console.log('结果：' + pass + ' PASS / ' + fail + ' FAIL')
