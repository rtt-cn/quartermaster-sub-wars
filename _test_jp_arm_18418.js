/* 18418 联合舰队
 * 建设海军后：对相邻地区发起1次海战。
 *
 * 参考对象：18312 Z舰队（build + ctx.type==='navy'）+ 18417（相邻海战共用 helper）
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

const cfg = I.RESPONSE_EFFECTS['18418'], impl = I.RESPONSE_EFFECT_IMPL['18418']
const filter = cfg.trigger.filter

ln('=== 0) 注册 + 时点 ===')
ok(!!cfg && !!impl, '18418 已注册')
ok(cfg.trigger.on === 'build', '时点 = build（同 18312）')

ln('')
ln('=== 1) filter：只认【日本建海军】 ===')
ok(filter({}, { nation:'日本', type:'navy', space:1 }, 'axis') === true, '日本建海军 -> true')
ok(filter({}, { nation:'日本', type:'army', space:1 }, 'axis') === false, '日本建陆军 -> false')
ok(filter({}, { nation:'德国', type:'navy', space:1 }, 'axis') === false, '德国建海军 -> false')
ok(filter({}, { nation:'日本', type:'navy', space:1 }, 'allies') === false, '同盟视角 -> false')
ok(filter({}, null, 'axis') === false, '无 ctx -> false')

ln('')
ln('=== 2) 候选 = 锚点相邻海域，排除本格，且有可发起部队 ===')
{
	const base = D.id_of('日本')
	const nearSeas = (D.spaces[base].connections || []).map(Number)
		.filter(i => D.spaces[i] && D.spaces[i].terrain === 'sea')
	ln('   <日本>相邻海域: ' + nearSeas.map(i => D.name_of(i)).join(', '))

	let g = fresh()
	I.refresh(g)
	const r = impl(g, 'axis', { nation:'日本', space:base, type:'navy' })
	ln('   候选=' + JSON.stringify((r.candidates||[]).map(x => D.name_of(x.id))))
	ok(r && r.pending === true, '有候选时挂起')
	ok(r.kind === 'space', 'kind=space')
	ok((r.candidates||[]).every(x => nearSeas.indexOf(Number(x.id)) >= 0), '候选都在相邻海域')
	ok((r.candidates||[]).every(x => Number(x.id) !== Number(base)), '排除本格')
	ok(String(r.prompt).indexOf('联合舰队') >= 0, '弹窗标题是联合舰队（不是 18417）')
}

ln('')
ln('=== 3) 无可发起部队 -> 静默跳过（与 18417 同口径）===')
{
	const A = D.id_of('东海')
	let g = fresh()
	for (const id of Object.keys(g.location || {})) {
		if (g.piece_nation[id] === '日本') g.location[id] = null
	}
	I.refresh(g)
	const r = impl(g, 'axis', { nation:'日本', space:A, type:'navy' })
	ln('   ' + JSON.stringify(r))
	ok(r && r.ok === true, '候选空 -> ok:true 跳过')
	ok(String(r.desc).indexOf('跳过') >= 0, '说明跳过')
}

ln('')
ln('=== 4) 无锚点 -> 失败说明 ===')
{
	let g = fresh()
	const r = impl(g, 'axis', { nation:'日本', type:'navy' })
	ln('   ' + JSON.stringify(r))
	ok(r && r.ok === false, '无 space -> ok:false')
	ok(String(r.desc).indexOf('无海军建设地区') >= 0, '说明原因')
}

ln('')
ln('=== 5) 执行：fromCard=18418（与 18417 各自独立）===')
{
	const base = D.id_of('日本')
	let g = fresh()
	I.refresh(g)
	const r = impl(g, 'axis', { nation:'日本', space:base, type:'navy' })
	if (r && r.pending && (r.candidates||[]).length) {
		const sp = Number(r.candidates[0].id)
		const r2 = impl(g, 'axis', { nation:'日本', space:base, type:'navy' }, sp)
		ln('   ' + JSON.stringify(r2))
		ok(r2 && r2.ok === true, '海战发起成功')
		ok(g.__battle_from_card == null || g.__battle_from_card !== '18418',
			'fromCard 由 do_battle 栈式恢复')
	} else {
		ok(true, '（无候选，跳过执行断言）')
	}
}

ln('')
ln('=== 6) 与 18417 共用 helper 但互不干扰 ===')
{
	const f17 = I.RESPONSE_EFFECTS['18417'].trigger.filter
	/* 18418 发起的海战：ctx.kind='sea' 且 fromCard='18418' -> 18417 应触发 */
	const g = fresh()
	g.__battle_from_card = '18418'
	ok(f17(g, { nation:'日本', kind:'sea' }, 'axis') === true,
		'【核心】18418 发起的海战仍能触发 18417（各自独立连锁）')
	g.__battle_from_card = '18417'
	ok(f17(g, { nation:'日本', kind:'sea' }, 'axis') === false,
		'18417 自己发起的不自触发')
}

console.log('')
console.log('结果：' + pass + ' PASS / ' + fail + ' FAIL')
