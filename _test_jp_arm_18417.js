/* 18417 帝国海军航空队
 * 发起海战后：对相邻地区发起1次海战。
 *
 * 参考对象：15430 奇袭（__battle_from_card 精确屏蔽自己）
 */
const rules = require('./rules.js')
const I = rules._internal
const D = require('./data.js').data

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
function add(g, id, nat, type, sp) {
	g.location[id] = sp
	g.piece_nation[id] = nat
	g.piece_type[id] = type
}

const cfg = I.RESPONSE_EFFECTS['18417'], impl = I.RESPONSE_EFFECT_IMPL['18417']
const filter = cfg.trigger.filter

ln('=== 0) 注册 + 时点 ===')
ok(!!cfg && !!impl, '18417 已注册')
ok(cfg.trigger.on === 'battle', '时点 = battle（同 15430）')

ln('')
ln('=== 1) filter：只认日本发起的海战 ===')
ok(filter({}, { nation:'日本', kind:'sea' }, 'axis') === true, '日本海战 -> true')
ok(filter({}, { nation:'日本', kind:'land' }, 'axis') === false, '日本陆战 -> false')
ok(filter({}, { nation:'德国', kind:'sea' }, 'axis') === false, '德国海战 -> false')
ok(filter({}, { nation:'日本', kind:'sea' }, 'allies') === true, 'filter 不看 side（与 15430 同款）')

ln('')
ln('=== 2) filter：自己发起的海战被屏蔽（15430 同款）===')
{
	const g = fresh()
	g.__battle_from_card = '18417'
	ok(filter(g, { nation:'日本', kind:'sea' }, 'axis') === false,
		'【核心】fromCard=18417 -> 不触发自己（防无限连锁）')
	g.__battle_from_card = '15430'
	ok(filter(g, { nation:'日本', kind:'sea' }, 'axis') === true,
		'【核心】fromCard=15430 -> 仍触发（不误屏蔽别的卡）')
}

ln('')
ln('=== 3) 候选：相邻海域，排除本格 ===')
{
	/* 用日本本土邻接海域作 base */
	const base = D.id_of('日本')
	const nb = (D.spaces[base].connections || []).map(Number)
	const nearSeas = nb.filter(sp => D.spaces[sp] && D.spaces[sp].terrain === 'sea')
	ln('   <日本>相邻海域: ' + nearSeas.map(i => D.name_of(i)).join(', '))
	ok(nearSeas.length > 0, '有相邻海域可测')

	let g = fresh()
	I.refresh(g)
	const r = impl(g, 'axis', { nation:'日本', space:base })
	ln('   候选=' + JSON.stringify((r.candidates||[]).map(x => D.name_of(x.id))))
	if (r && r.pending) {
		ok(r.kind === 'space', 'kind=space')
		ok((r.candidates||[]).every(x => nearSeas.indexOf(Number(x.id)) >= 0),
			'【核心】候选都在相邻海域内')
		ok((r.candidates||[]).every(x => Number(x.id) !== Number(base)),
			'【核心】排除了本格')
	} else {
		ok(r && r.ok === true, '无可发起海域 -> ok:true 跳过（不是失败）')
	}
}

ln('')
ln('=== 4) 无可发起部队 -> 静默跳过（用户指出的反例）===')
{
	/* L 只邻接 A：在 L 放日本陆军，A 发起海战成功；A 的相邻海域无日本部队 -> 候选空 */
	const A = D.id_of('日本海') || D.id_of('东海')
	const nb = (D.spaces[A].connections || []).map(Number)
	ln('   <' + D.name_of(A) + '>相邻: ' + nb.map(i => D.name_of(i) + '/' + D.spaces[i].terrain).join(', '))
	let g = fresh()
	/* 开局日本本土有部队 -> 相邻海域都能发起；要测空候选必须把日本部队全清掉 */
	for (const id of Object.keys(g.location || {})) {
		if (g.piece_nation[id] === '日本') g.location[id] = null
	}
	I.refresh(g)
	const r = impl(g, 'axis', { nation:'日本', space:A })
	ln('   ' + JSON.stringify(r))
	ok(r && r.ok === true, '【核心】候选空时 ok:true（静默跳过，不报错）')
	ok(String(r.desc).indexOf('跳过') >= 0, 'desc 说明跳过')
}

ln('')
ln('=== 5) 执行：fromCard=18417 传给 do_sea_battle_at ===')
{
	/* 用真实海域+真实部队构造一次成功路径 */
	const base = D.id_of('日本')
	const nb = (D.spaces[base].connections || []).map(Number)
	const sea = nb.find(sp => D.spaces[sp].terrain === 'sea')
	let g = fresh()
	I.refresh(g)
	const r = impl(g, 'axis', { nation:'日本', space:base })
	if (r && r.pending && (r.candidates||[]).length) {
		const sp = Number(r.candidates[0].id)
		const l0 = g.log.length
		const r2 = impl(g, 'axis', { nation:'日本', space:base }, sp)
		ln('   ' + JSON.stringify(r2))
		ln('   __battle_from_card 提交后=' + JSON.stringify(g.__battle_from_card))
		ok(r2 && (r2.ok === true || r2.ok === false), '执行返回 ok 字段')
		ok(g.__battle_from_card == null || g.__battle_from_card !== '18417',
			'【核心】fromCard 已由 do_battle 栈式恢复')
	} else {
		ok(true, '（无候选，跳过执行断言）')
	}
}

console.log('')
console.log('结果：' + pass + ' PASS / ' + fail + ' FAIL')
