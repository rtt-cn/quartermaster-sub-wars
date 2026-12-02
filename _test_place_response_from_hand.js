/* 先验 place_response_from_hand 这条链路（18404 会用到，目前无卡使用）
 *
 * 服务端：engine.js 1031-1063
 *   从【正式手牌】挑 1 张 RESPONSE -> P.pending kind='place_card' placeKind='response'
 * 客户端：play.js 743-744 / 763-766 / 836-838
 *   标题"暗置响应卡" -> send_action('prelude_place_card', {card})
 * 白名单：_test_whitelist.js 已覆盖 place_card -> prelude_place_card
 */
const rules = require('./rules.js')
const I = rules._internal

let pass = 0, fail = 0
function ok(x, name) { x ? (pass++, console.log('   PASS  ' + name)) : (fail++, console.log('   FAIL  ' + name)) }
function ln(s) { console.log(s) }

/* 临时注册一张测试牌（虚构 id，符合文档 10.6 的纪律） */
const P = require('./prelude/index.js')
P.EFFECTS['TEST_PLACE_RESP'] = {
	name: '（测试）暗置响应卡',
	seg1: { effect: [{ op: 'place_response_from_hand' }] },
}

function fresh() {
	let g = rules.setup(20261127, 'Episode 2', {})
	for (let k = 0; k < 6; k++) {
		const n = g.current_nation
		const h = (g.hands[n] || []).slice(0, 3)
		g = rules.action(g, g.active, 'opening_discard', { cards: h })
	}
	g.prelude.current_nation = '英国'
	g.prelude.turn_phase = 'action'
	g.current_nation = '英国'
	g.active = 'Allies'
	g.prelude.hands['英国'] = ['TEST_PLACE_RESP']
	return g
}
function respAtTable(g) { return (g.table_responses || []).length }

ln('=== 0) 服务端 pending 结构 ===')
let g = fresh()
g.hands['英国'] = ['15328#901', '15200#902']   /* 响应卡 + 非响应卡 */
g = rules.action(g, 'Allies', 'prelude_play_hand', { card: 'TEST_PLACE_RESP' })
const pd = g.prelude.pending
ln('   pending=' + JSON.stringify({ kind: pd && pd.kind, placeKind: pd && pd.placeKind,
	n: pd && pd.n, candidates: pd && pd.candidates }))
ok(pd && pd.kind === 'place_card', 'kind = place_card')
ok(pd.placeKind === 'response', 'placeKind = response')
ok(pd.n === 1, 'n = 1')
ok(pd.candidates.length === 1 && String(pd.candidates[0]).indexOf('15328') === 0,
	'候选只有那张响应卡（非响应卡被过滤）')

ln('')
ln('=== 1) view 下发与白名单 ===')
const v = rules.view(g, 'Allies')
const vpd = v.prelude.pending
ln('   view.pending=' + JSON.stringify({ kind: vpd.kind, placeKind: vpd.placeKind,
	candidates: vpd.candidates.map(c => c.id + '/' + c.name) }))
ok(vpd.placeKind === 'response', 'view 带 placeKind=response（客户端据此显示"暗置响应卡"）')
ok(vpd.candidates[0].img, '候选带 img（cardInfo 转换成功）')
const acts = Object.keys(v.actions || {})
ln('   prelude 动作: ' + acts.filter(x => x.indexOf('prelude') === 0).join(', '))
ok(acts.indexOf('prelude_place_card') >= 0, '白名单有 prelude_place_card')
ok(acts.indexOf('prelude_pay_cards') < 0, '没有误下发 prelude_pay_cards')

ln('')
ln('=== 2) 敌对阵营视角：看不到候选也拿不到动作 ===')
const vAxis = rules.view(g, 'Axis')
const vpAxis = vAxis.prelude.pending
ln('   轴心视角 candidates=' + (vpAxis.candidates || []).length)
ok((vpAxis.candidates || []).length === 0, '轴心看不到英国的响应卡')
ok(Object.keys(vAxis.actions || {}).indexOf('prelude_place_card') < 0,
	'轴心拿不到 prelude_place_card')

ln('')
ln('=== 3) 提交：暗置到 game.table_responses ===')
const before = respAtTable(g)
g = rules.action(g, 'Allies', 'prelude_place_card', { card: pd.candidates[0] })
ln('   table_responses ' + before + ' -> ' + respAtTable(g))
ok(respAtTable(g) === before + 1, '响应卡进了桌面响应区')
const placed = (g.table_responses || []).find(x => x.card_id === pd.candidates[0])
ok(!!placed, '就是提交的那张实例')
ok(!(g.hands['英国'] || []).includes(pd.candidates[0]), '从正式手牌移除')

ln('')
ln('=== 4) 手牌里没有响应卡 -> 跳过，不挂起 ===')
let g2 = fresh()
g2.hands['英国'] = ['15200#903']
g2 = rules.action(g2, 'Allies', 'prelude_play_hand', { card: 'TEST_PLACE_RESP' })
ln('   pending=' + (g2.prelude.pending && g2.prelude.pending.kind))
ok(!g2.prelude.pending || g2.prelude.pending.kind !== 'place_card',
	'没有响应卡时不挂起')
ok(g2.log.some(x => String(x).indexOf('手牌里没有响应卡') >= 0), '日志说明原因')

delete P.EFFECTS['TEST_PLACE_RESP']

console.log('')
console.log('结果：' + pass + ' PASS / ' + fail + ' FAIL')
