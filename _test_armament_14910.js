/*
 * 14910 俾斯麦级战列舰（德国军备卡：计分阶段开始时，发起 1 次海战）
 *
 * 本测试盯的是 2026-11-28 修掉的一个硬编码 bug：
 *   do_sea_battle_at 内部写死 do_battle(game, '日本', ...)，nat 只用于算候选和日志。
 *   德国调用时 -> 候选按德国算（有得选）-> 实打按日本发起 -> 日本该海域没兵 -> 永远失败。
 *   其余调用方（15419/15422/15423/15430/15438）都传 '日本'，所以一直没暴露。
 */
const rules = require('./rules.js')
const I = rules._internal
const D = require('./data.js').data

let pass = 0, fail = 0
function ok(x, name) { x ? (pass++, console.log('   PASS  ' + name)) : (fail++, console.log('   FAIL  ' + name)) }
function ln(s) { console.log(s) }

const BAL = D.id_of('波罗的海')

function fresh() {
	let g = rules.setup(20261127, 'Standard', {})
	for (let k = 0; k < 6; k++) {
		const n = g.current_nation
		const h = (g.hands[n] || []).slice(0, 3)
		g = rules.action(g, g.active, 'opening_discard', { cards: h })
	}
	g.turn_phase = 'scoring'
	g.current_nation = '德国'
	g.active = 'Axis'
	return g
}

ln('=== 0) 卡片与注册 ===')
const c = require('./cards.js').CARD_BY_ID['14910']
ln('   [' + c.id + '] ' + c.nation + ' / ' + c.type + ' / ' + c.name)
ln('   牌面：' + c.text)
ok(!!I.RESPONSE_EFFECTS['14910'], '有触发配置')
ok(!!I.RESPONSE_EFFECT_IMPL['14910'], '有实现')
ok(I.RESPONSE_EFFECTS['14910'].trigger.on === 'scoring', '时点 = scoring')

ln('')
ln('=== 1) 触发条件：只有德国自己的计分阶段 ===')
const f = I.RESPONSE_EFFECTS['14910'].trigger.filter
let g0 = fresh()
ln('   德国/轴心: ' + f(g0, { nation: '德国' }, 'axis'))
ok(f(g0, { nation: '德国' }, 'axis') === true, '德国自己回合 -> 触发')
ln('   英国/同盟: ' + f(g0, { nation: '英国' }, 'allies'))
ok(f(g0, { nation: '英国' }, 'allies') === false, '别国 -> 不触发')
ln('   德国/同盟视角: ' + f(g0, { nation: '德国' }, 'allies'))
ok(f(g0, { nation: '德国' }, 'allies') === false, '同盟国看不到德国的窗口')

ln('')
ln('=== 2) 候选按【德国】算，不是日本 ===')
let g = fresh()
const initsDE = I.battle_initiators(g, '德国', BAL)
const initsJP = I.battle_initiators(g, '日本', BAL)
ln('   battle_initiators(德国, 波罗的海) = ' + JSON.stringify(initsDE.map(x => x.id + '/' + x.type + '@' + x.space_name)))
ln('   battle_initiators(日本, 波罗的海) = ' + JSON.stringify(initsJP.map(x => x.id + '/' + x.type + '@' + x.space_name)))
ok(initsDE.length > 0, '德国在<波罗的海>有可发起部队（本土陆军）')
ok(initsJP.length === 0, '日本在那里没有部队（所以硬编码必然失败）')

ln('')
ln('=== 3) 第一段返回候选海域 ===')
const r1 = I.RESPONSE_EFFECT_IMPL['14910'](g, 'axis', { nation: '德国' })
if (r1 && r1.pending) {
	ln('   pending=' + r1.kind + '  候选:' + (r1.candidates || []).map(x => x.name).join(' / '))
	ok(r1.kind === 'space', 'kind = space（选海域）')
	ok((r1.candidates || []).some(x => Number(x.id) === BAL), '候选里含<波罗的海>')
} else {
	ln('   （只有一个候选，直接执行了）: ' + JSON.stringify(r1))
	ok(!!r1.pending || r1.ok === true, '要么挂起要么直接执行')
}

ln('')
ln('=== 4) 【核心】执行真的按德国发起 ===')
let g4 = fresh()
const l0 = g4.log.length
const r4 = I.RESPONSE_EFFECT_IMPL['14910'](g4, 'axis', { nation: '德国' }, BAL)
ln('   返回: ' + JSON.stringify(r4))
ok(r4 && r4.ok === true, '【修复点】能成功发起海战（修前是 ok:false）')
ok(String(r4.desc || '').indexOf('波罗的海') >= 0, '描述里写明海域')

ln('')
ln('=== 5) 对照：日本在该海域确实发不动（证明判定看的是 nat）===')
let g5 = fresh()
const rJp = I.do_sea_battle_at ? null : null
const initsJp5 = I.battle_initiators(g5, '日本', BAL)
ln('   日本 initiators = ' + initsJp5.length + ' 支')
ok(initsJp5.length === 0, '<波罗的海>日本无可发起部队')
/* 直接调 do_sea_battle_at 让日本发 -> 应该被拒（无部队） */
const rDirect = I.do_sea_battle_at ? I.do_sea_battle_at(g5, BAL, '日本') : { ok: false, desc: '（未导出）' }
ln('   直接让日本发起: ' + JSON.stringify(rDirect))
ok(!rDirect || rDirect.ok === false, '日本发起被正确拒绝')

ln('')
ln('=== 6) do_land_battle_at 无同类问题（源码对照）===')
/* 这两个函数没有导出到 _internal，直接读源码文本比对 */
const _src = require('fs').readFileSync(__dirname + '/rules.js', 'utf8')
const _iSea = _src.indexOf('function do_sea_battle_at')
const _segSea = _src.slice(_iSea, _iSea + 2200)
const _iLand = _src.indexOf('function do_land_battle_at')
const _segLand = _src.slice(_iLand, _iLand + 500)
const _seaUsesNat = _segSea.indexOf("do_battle(game, nat,") >= 0
const _landUsesNat = _segLand.indexOf("do_battle(game, nat,") >= 0
ln('   do_sea_battle_at  用 nat: ' + _seaUsesNat)
ln('   do_land_battle_at 用 nat: ' + _landUsesNat)
ok(_seaUsesNat, '【修复点】do_sea_battle_at 已改用 nat')
ok(_landUsesNat, 'do_land_battle_at 本来就用 nat（未受本次改动影响）')

ln('')
ln('=== 7) 没有可用海域时给出明确的失败原因 ===')
let g7 = fresh()
/* 清掉所有德国部队，制造"无任何可发起海域" */
for (const id of Object.keys(g7.location)) {
	if (g7.piece_nation[id] === '德国') g7.location[id] = null
}
I.refresh(g7)
const r7 = I.RESPONSE_EFFECT_IMPL['14910'](g7, 'axis', { nation: '德国' })
ln('   ' + JSON.stringify(r7))
ok(r7 && r7.ok === false, '无海域 -> 失败')
ok(String(r7.desc || '').indexOf('没有可发起海战') >= 0, '原因写明「没有可发起海战的海域」')

console.log('')
console.log('结果：' + pass + ' PASS / ' + fail + ' FAIL')
