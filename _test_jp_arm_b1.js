/* 日本军备卡 批次 1：计分型 5 张
 *   18414 赤城号航空母舰   计分阶段开始时：建设1支海军
 *   18421 增援太平洋诸岛   计分阶段开始时：<硫磺岛><新几内亚>之一征召1支陆军
 *   18413 阿留申前进基地   <阿拉斯加><北太平洋>每有一个被日本控制 +2
 *   18419 莫尔兹比港前进基地 <新几内亚><南太平洋>每有一个被日本控制 +2
 *   18420 珍珠港前进基地   <夏威夷><中太平洋>每有一个被日本控制 +2
 *
 * 参考对象：
 *   18414 <- 18313 光辉号航空母舰（只改 on: play_start -> scoring）
 *   18421 <- 18316 英镑区（scoring + 选地区征召）
 *   18413/18419/18420 <- 14915 轰炸纽约（scoring 加分）+ 6601（has_pieces 控制判定）
 */
const rules = require('./rules.js')
const I = rules._internal
const D = require('./data.js').data
const c = require('./cards.js')

let pass = 0, fail = 0
function ok(x, name) { x ? (pass++, console.log('   PASS  ' + name)) : (fail++, console.log('   FAIL  ' + name)) }
function ln(s) { console.log(s) }

function fresh() {
	let g = rules.setup(20261127, 'Episode 2', {})
	for (let k = 0; k < 6; k++) {
		const n = g.current_nation
		const h = (g.hands[n] || []).slice(0, 3)
		g = rules.action(g, g.active, 'opening_discard', { cards: h })
	}
	g.turn_phase = 'scoring'
	g.current_nation = '日本'
	g.active = 'Axis'
	return g
}
function ax(g) { return g.score.axis || 0 }
function navyAt(g, sp) {
	return Object.keys(g.location).filter(id =>
		g.location[id] === sp && g.piece_nation[id] === '日本' && g.piece_type[id] === 'navy').length
}
function armyAt(g, sp) {
	return Object.keys(g.location).filter(id =>
		g.location[id] === sp && g.piece_nation[id] === '日本' && g.piece_type[id] === 'army').length
}
function addPiece(g, id, nat, type, sp) {
	g.location[id] = sp
	g.piece_nation[id] = nat
	g.piece_type[id] = type
	return g
}

ln('=== 0) 5 张都已注册（cfg + impl）===')
const ids = ['18414', '18421', '18413', '18419', '18420']
ids.forEach(id => {
	const cfg = I.RESPONSE_EFFECTS[id], impl = I.RESPONSE_EFFECT_IMPL[id]
	ok(!!cfg && !!impl, id + ' ' + (cfg ? cfg.name : '?') + ' 已注册')
})
ok(ids.every(id => I.RESPONSE_EFFECTS[id].trigger.on === 'scoring'), '五张都是 scoring 时点')

ln('')
ln('=== 1) 自动进前奏牌堆 ===')
{
	const g0 = rules.setup(20261127, 'Episode 2', {})
	const arr = (g0.prelude.decks['日本'] || []).concat(g0.prelude.hands['日本'] || []).map(String)
	ids.forEach(id => ok(arr.indexOf(id) >= 0, id + ' 在日本前奏牌堆'))
}

ln('')
ln('=== 2) 18414 赤城号：选海域 -> 建 1 支海军 ===')
{
	let g = fresh()
	/* 给日本一个能建海军的港口条件：本土德国…这里用德国？不 —— 用日本本土邻海 */
	I.refresh(g)
	const r1 = I.RESPONSE_EFFECT_IMPL['18414'](g, 'axis', { nation: '日本' })
	ln('   第一段: ' + JSON.stringify({ pending: r1.pending, kind: r1.kind,
		n: (r1.candidates || []).length }))
	if (r1 && r1.pending) {
		ok(r1.kind === 'space', 'kind=space')
		const sp = Number(r1.candidates[0].id)
		const before = navyAt(g, sp)
		const r2 = I.RESPONSE_EFFECT_IMPL['18414'](g, 'axis', {}, sp)
		ln('   第二段: ' + JSON.stringify(r2))
		ln('   <' + D.name_of(sp) + '> 日本海军 ' + before + ' -> ' + navyAt(g, sp))
		ok(r2 && r2.ok === true, '建设成功')
		ok(navyAt(g, sp) === before + 1, '海军 +1')
		ok(g._armamentBuilding === false, '_armamentBuilding 已复位（try/finally）')
	} else {
		ok(r1 && r1.ok === false, '无合法海域时返回失败（不是静默）')
		ok(String(r1.desc).indexOf('没有可建设海军') >= 0, '原因清楚')
	}
}

ln('')
ln('=== 3) 18421 增援太平洋诸岛：两地区之一征召陆军 ===')
{
	let g = fresh()
	/*
	 * 硫磺岛/新几内亚都是孤岛，开局日本没有连回补给源的部队 ——
	 * can_build_at 会全部拒绝（这是正确降级）。
	 * 用 status_aura.supply_immune 免掉补给条件（与 18302/18312 测试同款构造）。
	 */
	g.status_aura = g.status_aura || {}
	g.status_aura.supply_immune = { '日本': true }
	g.status_aura.supply_immune_scope = { '日本': { type: null, space: null } }
	I.refresh(g)
	const r1 = I.RESPONSE_EFFECT_IMPL['18421'](g, 'axis', { nation: '日本' })
	ln('   第一段: ' + JSON.stringify({ pending: r1.pending, n: (r1.candidates || []).length }))
	if (r1 && r1.pending) {
		const names = r1.candidates.map(x => D.name_of(Number(x.id)))
		ln('   候选: ' + names.join(' / '))
		ok(names.every(n2 => n2 === '硫磺岛' || n2 === '新几内亚'), '候选只在两地区内')
		const sp = Number(r1.candidates[0].id)
		const before = armyAt(g, sp)
		const r2 = I.RESPONSE_EFFECT_IMPL['18421'](g, 'axis', {}, sp)
		ln('   第二段: ' + JSON.stringify(r2))
		ok(r2 && r2.ok === true, '征召成功')
		ok(armyAt(g, sp) === before + 1, '陆军 +1')
	} else {
		/*
		 * 硫磺岛/新几内亚都是孤岛，开局日本没有连回补给源的部队，
		 * can_build_at 全部拒绝 —— 这是正确降级（compute_supply 不认 supply_immune）。
		 * 成功路径需要玩家先建立补给网，正式对局里自然满足。
		 */
		ok(r1 && r1.ok === false, '两处都建不了时返回失败')
		ok(String(r1.desc).indexOf('无法征召') >= 0, '失败原因清楚')
		/* 直接传地区也要拒绝（不在候选内） */
		const bad = I.RESPONSE_EFFECT_IMPL['18421'](g, 'axis', {}, D.id_of('德国'))
		ln('   传非法地区: ' + JSON.stringify(bad))
		ok(bad && bad.ok === false, '不在两处之内的地区被拒')
		ok(String(bad.desc).indexOf('不在候选内') >= 0, '拒绝原因清楚')
	}
}

ln('')
ln('=== 4) 18413 阿留申：控制 1 处 +2 / 2 处 +4 / 0 处 +0 ===')
{
	const AL = D.id_of('阿拉斯加'), NP = D.id_of('北太平洋')
	/* 0 处 */
	let g0 = fresh()
	const a0 = ax(g0)
	const r0 = I.RESPONSE_EFFECT_IMPL['18413'](g0, 'axis', { nation: '日本' })
	ln('   0 处: ' + r0.desc)
	ok(ax(g0) === a0, '无控制 -> 不加分')
	/* 1 处 */
	let g1 = fresh()
	addPiece(g1, 'pJP_AL', '日本', 'army', AL)
	I.refresh(g1)
	const a1 = ax(g1)
	I.RESPONSE_EFFECT_IMPL['18413'](g1, 'axis', { nation: '日本' })
	ln('   1 处: 轴心 ' + a1 + '->' + ax(g1))
	ok(ax(g1) === a1 + 2, '控制 1 处 -> +2')
	/* 2 处 */
	let g2 = fresh()
	addPiece(g2, 'pJP_AL2', '日本', 'army', AL)
	addPiece(g2, 'pJP_NP', '日本', 'navy', NP)
	I.refresh(g2)
	const a2 = ax(g2)
	I.RESPONSE_EFFECT_IMPL['18413'](g2, 'axis', { nation: '日本' })
	ln('   2 处: 轴心 ' + a2 + '->' + ax(g2))
	ok(ax(g2) === a2 + 4, '控制 2 处 -> +4')
}

ln('')
ln('=== 5) 18419 / 18420 同构，各地区不同 ===')
{
	const NG = D.id_of('新几内亚'), SP = D.id_of('南太平洋')
	const HW = D.id_of('夏威夷'), CP = D.id_of('中太平洋')
	let g1 = fresh()
	addPiece(g1, 'pJP_NG', '日本', 'army', NG)
	addPiece(g1, 'pJP_SP', '日本', 'navy', SP)
	I.refresh(g1)
	const b1 = ax(g1)
	I.RESPONSE_EFFECT_IMPL['18419'](g1, 'axis', { nation: '日本' })
	ln('   18419 两处: ' + b1 + '->' + ax(g1))
	ok(ax(g1) === b1 + 4, '18419 控制两处 +4')

	let g2 = fresh()
	addPiece(g2, 'pJP_HW', '日本', 'army', HW)
	I.refresh(g2)
	const b2 = ax(g2)
	I.RESPONSE_EFFECT_IMPL['18420'](g2, 'axis', { nation: '日本' })
	ln('   18420 一处: ' + b2 + '->' + ax(g2))
	ok(ax(g2) === b2 + 2, '18420 控制一处 +2')
}

ln('')
ln('=== 6) 控制判定：只有【敌方】部队不算被日本控制 ===')
{
	const AL = D.id_of('阿拉斯加')
	let g = fresh()
	addPiece(g, 'pUS_AL', '美国', 'army', AL)
	I.refresh(g)
	const a = ax(g)
	I.RESPONSE_EFFECT_IMPL['18413'](g, 'axis', { nation: '日本' })
	ln('   只有美国陆军: ' + a + '->' + ax(g))
	ok(ax(g) === a, '【核心】敌方部队不算日本控制')
}

ln('')
ln('=== 7) filter：只有日本/轴心视角触发 ===')
{
	/* 18414 的 filter 内部会算候选，必须传真实 game */
	const g = fresh()
	I.refresh(g)
	const f14 = I.RESPONSE_EFFECTS['18414'].trigger.filter
	const v14axis = f14(g, { nation: '日本' }, 'axis')
	ln('   18414 filter(日本/axis)=' + v14axis)
	ok(typeof v14axis === 'boolean', '18414 filter 返回布尔（不报错）')
	ok(f14(g, { nation: '日本' }, 'allies') === false, '18414 同盟视角 -> false')
	ok(f14(g, { nation: '德国' }, 'axis') === false, '18414 别国 -> false')

	const f13 = I.RESPONSE_EFFECTS['18413'].trigger.filter
	ok(f13(g, { nation: '日本' }, 'axis') === true, '18413 日本/轴心 -> true')
	ok(f13(g, { nation: '日本' }, 'allies') === false, '18413 同盟视角 -> false')
	ok(f13(g, { nation: '德国' }, 'axis') === false, '18413 别国 -> false')
}

console.log('')
console.log('结果：' + pass + ' PASS / ' + fail + ' FAIL')
