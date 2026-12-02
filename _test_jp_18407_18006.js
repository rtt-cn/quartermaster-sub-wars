/* 18407 日苏中立条约 / 18006 苏日中立条约（对称）
 *
 * 参考对象：maybe_end_neutral_by_attack(game, victim, attacker)（苏联中立受攻击参战）
 *          18305 coal_ban（game.ongoing + 钩子）
 * 当前只做 seg1 持续标记；seg2 跨牌堆后补。
 */
const rules = require('./rules.js')
const I = rules._internal

let pass = 0, fail = 0
function ok(x, name) { x ? (pass++, console.log('   PASS  ' + name)) : (fail++, console.log('   FAIL  ' + name)) }
function ln(s) { console.log(s) }

function fresh(hand, nation) {
	let g = rules.setup(20261127, 'Episode 2', {})
	for (let k = 0; k < 6; k++) {
		const n = g.current_nation
		const h = (g.hands[n] || []).slice(0, 3)
		g = rules.action(g, g.active, 'opening_discard', { cards: h })
	}
	g.prelude.current_nation = nation || '日本'
	g.prelude.turn_phase = 'action'
	g.current_nation = nation || '日本'
	g.active = nation === '苏联' ? 'Allies' : 'Axis'
	g.prelude.hands[g.prelude.current_nation] = hand
	return g
}
function pact(g, id) {
	const t = (g.ongoing || {}).soviet_japan_pact || {}
	return t[id]
}
function axis(g) { return g.score.axis || 0 }
function allies(g) { return g.score.allies || 0 }
function fireBattle(g, attacker, victim) {
	I.request_responses(g, 'battle', {
		nation: attacker, space: 1, kind: 'land', victimNation: victim,
		result: { removed: null, removed_nation: victim },
	})
}

ln('=== 0) 自动进牌堆 ===')
for (const [id, nat] of [['18407','日本'], ['18006','苏联']]) {
	const g = rules.setup(20261127, 'Episode 2', {})
	const all = (g.prelude.decks[nat] || []).concat(g.prelude.hands[nat] || [])
	ok(all.indexOf(id) >= 0, id + ' 已在' + nat + '牌堆')
}

ln('')
ln('=== 1) 18407：日本打出 -> 标记写入 ===')
let g1 = fresh(['18407'], '日本')
g1.prelude.tension = 3
g1 = rules.action(g1, 'Axis', 'prelude_play_hand', { card: '18407' })
ln('   tension 3 -> ' + g1.prelude.tension)
ln('   pact: ' + JSON.stringify(pact(g1, '18407')))
ok(g1.prelude.tension === 2, '紧张度 -1')
ok(pact(g1, '18407') && pact(g1, '18407').owner === '日本', '标记 owner=日本')
ok(pact(g1, '18407').target === '苏联', '标记 target=苏联')
ok(pact(g1, '18407').broken === false, '初始未作废')

ln('')
ln('=== 2) 日本攻苏 -> 条约作废，不扣分 ===')
const ax0 = axis(g1), al0 = allies(g1)
fireBattle(g1, '日本', '苏联')      // 直接派发 battle ctx，不调 do_battle
ln('   轴心 ' + ax0 + '->' + axis(g1) + '  同盟 ' + al0 + '->' + allies(g1))
ln('   pact: ' + JSON.stringify(pact(g1, '18407')))
ok(pact(g1, '18407').broken === true, '【核心】日本先动手 -> 作废')
ok(axis(g1) === ax0 && allies(g1) === al0, '不扣分')

ln('')
ln('=== 3) 苏联攻日 -> 同盟失 4 分 ===')
let g3 = fresh(['18407'], '日本')
g3 = rules.action(g3, 'Axis', 'prelude_play_hand', { card: '18407' })
const al3 = allies(g3), ax3 = axis(g3)
fireBattle(g3, '苏联', '日本')
ln('   同盟 ' + al3 + '->' + allies(g3) + '  轴心 ' + ax3 + '->' + axis(g3))
ok(allies(g3) === al3 - 4, '【核心】苏联失 4 分（同盟分）')
ok(axis(g3) === ax3, '轴心分不变')
ok(pact(g3, '18407').broken === true, '触发后条约作废（一次性）')

ln('')
ln('=== 4) 作废后苏联再攻日 -> 不再扣分 ===')
const al4 = allies(g3)
fireBattle(g3, '苏联', '日本')
ok(allies(g3) === al4, '作废后不再扣分')

ln('')
ln('=== 5) 18006 对称：苏联打出，日本攻苏 -> 轴心失 4 ===')
let g5 = fresh(['18006'], '苏联')
g5 = rules.action(g5, 'Allies', 'prelude_play_hand', { card: '18006' })
ln('   pact: ' + JSON.stringify(pact(g5, '18006')))
ok(pact(g5, '18006') && pact(g5, '18006').owner === '苏联', '标记 owner=苏联')
ok(pact(g5, '18006').target === '日本', '标记 target=日本')
const ax5 = axis(g5), al5 = allies(g5)
fireBattle(g5, '日本', '苏联')
ln('   轴心 ' + ax5 + '->' + axis(g5) + '  同盟 ' + al5 + '->' + allies(g5))
ok(axis(g5) === ax5 - 4, '【核心】日本失 4 分（轴心分）')
ok(allies(g5) === al5, '同盟分不变')

ln('')
ln('=== 6) 两张共存：各自独立 ===')
let g6 = fresh(['18407'], '日本')
g6 = rules.action(g6, 'Axis', 'prelude_play_hand', { card: '18407' })
/* 手动补苏联那张的标记（模拟苏联也打出） */
g6.ongoing.soviet_japan_pact['18006'] =
	{ owner:'苏联', target:'日本', points:4, broken:false }
const ax6 = axis(g6), al6 = allies(g6)
fireBattle(g6, '苏联', '日本')
ln('   轴心 ' + ax6 + '->' + axis(g6) + '  同盟 ' + al6 + '->' + allies(g6))
ok(allies(g6) === al6 - 4, '18407 生效：苏联（攻击方）失 4')
/*
 * 18006 的 owner 是苏联 —— 苏联先动手，按牌面「若苏联未对日本发起战斗」
 * 这张条约【作废】，不扣分。只有 18407 扣分。
 */
ok(axis(g6) === ax6, '18006：苏联先动手 -> 作废，不扣分')
ok(pact(g6, '18407').broken && pact(g6, '18006').broken, '两张都作废')

ln('')
ln('=== 7) 空打（victimNation=null）不触发 ===')
let g7 = fresh(['18407'], '日本')
g7 = rules.action(g7, 'Axis', 'prelude_play_hand', { card: '18407' })
const al7 = allies(g7)
I.request_responses(g7, 'battle', { nation:'苏联', space:1, kind:'land', victimNation:null })
ok(allies(g7) === al7, '空打不扣分')
ok(pact(g7, '18407').broken === false, '空打不作废')

console.log('')
console.log('结果：' + pass + ' PASS / ' + fail + ' FAIL')
