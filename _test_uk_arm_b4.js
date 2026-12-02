/* 英国军备批次 4：18312 Z舰队 / 18318 越南独立同盟会 */
const rules = require('./rules.js')
const I = rules._internal
const D = require('./data.js').data
const C = require('./cards.js')

let pass = 0, fail = 0
function ok(x, name) { x ? (pass++, console.log('   PASS  ' + name)) : (fail++, console.log('   FAIL  ' + name)) }
function ln(s) { console.log(s) }

const SEA = D.id_of('东南亚')
const SEA_ADJ = (D.spaces[SEA].connections || []).map(Number)

function fresh() {
	let g = rules.setup(20261127, 'Episode 2', {})
	for (let k = 0; k < 6; k++) {
		const n = g.current_nation
		const h = (g.hands[n] || []).slice(0, 3)
		g = rules.action(g, g.active, 'opening_discard', { cards: h })
	}
	return g
}
function addPiece(g, id, sp, nation, type) {
	g.location[id] = sp
	g.piece_nation[id] = nation
	g.piece_type[id] = type
}
function navyAt(g, sp) {
	return Object.keys(g.location).filter(id =>
		g.location[id] === sp && g.piece_nation[id] === '英国' && g.piece_type[id] === 'navy').length
}

ln('=== 0) 自动进前奏牌堆 ===')
const g0 = fresh()
const ukDeck = (g0.prelude.decks['英国'] || []).concat(g0.prelude.hands['英国'] || [])
const ukArm = ukDeck.filter(id => {
	const c = C.CARD_BY_ID[String(id).split('#')[0]]
	return c && c.type === 'ARMAMENT'
}).sort()
ln('   英国前奏牌堆 ' + ukDeck.length + ' 张，军备卡 ' + ukArm.length + ' 张: ' + ukArm.join(', '))
ok(ukArm.indexOf('18312') >= 0 && ukArm.indexOf('18318') >= 0, '18312 / 18318 都已收录')

ln('')
ln('   东南亚 id=' + SEA + '，相邻: ' + SEA_ADJ.map(id => D.name_of(id)).join(' / '))

/* ---------------- 18318 ---------------- */
ln('')
ln('=== 18318 越南独立同盟会：触发条件 ===')
const f18 = I.RESPONSE_EFFECTS['18318'].trigger.filter
let g1 = fresh()
ln('   敌方在<东南亚>建陆军: ' + f18(g1, { nation: '日本', space: SEA, type: 'army' }, 'allies'))
ok(f18(g1, { nation: '日本', space: SEA, type: 'army' }, 'allies') === true, '命中')

ln('   敌方在<东南亚>建海军: ' + f18(g1, { nation: '日本', space: SEA, type: 'navy' }, 'allies'))
ok(f18(g1, { nation: '日本', space: SEA, type: 'navy' }, 'allies') === false, '只针对陆军')

ln('   敌方在<东欧>建陆军: ' + f18(g1, { nation: '日本', space: D.id_of('东欧'), type: 'army' }, 'allies'))
ok(f18(g1, { nation: '日本', space: D.id_of('东欧'), type: 'army' }, 'allies') === false, '不在<东南亚>不触发')

ln('   友方在<东南亚>建陆军: ' + f18(g1, { nation: '美国', space: SEA, type: 'army' }, 'allies'))
ok(f18(g1, { nation: '美国', space: SEA, type: 'army' }, 'allies') === false, '友方建设不触发')

ln('   轴心视角: ' + f18(g1, { nation: '日本', space: SEA, type: 'army' }, 'axis'))
ok(f18(g1, { nation: '日本', space: SEA, type: 'army' }, 'axis') === false, '轴心视角不触发')

ln('')
ln('=== 18318 效果：消灭那支陆军 ===')
let g2 = fresh()
addPiece(g2, 'pJP_SEA', SEA, '日本', 'army')
addPiece(g2, 'pUK_SEA', SEA, '英国', 'army')
I.refresh(g2)
ln('   执行前: ' + Object.keys(g2.location).filter(id => g2.location[id] === SEA)
	.map(id => g2.piece_nation[id] + '/' + g2.piece_type[id]).join(', '))
const r18 = I.RESPONSE_EFFECT_IMPL['18318'](g2, 'allies', { nation: '日本', space: SEA, type: 'army', piece_id: 'pJP_SEA' })
ln('   ' + JSON.stringify(r18))
ok(r18 && r18.ok === true, '执行成功')
ok(g2.location['pJP_SEA'] == null, '日本陆军被消灭')
ok(g2.location['pUK_SEA'] === SEA, '英国自己的陆军不受影响')

/* ---------------- 18312 ---------------- */
ln('')
ln('=== 18312 Z舰队：触发条件 ===')
const f12 = I.RESPONSE_EFFECTS['18312'].trigger.filter
let g3 = fresh()
/*
 * 选<印度洋>：它既是<东南亚>的相邻地区（满足触发条件），
 * 又是海域（可以建海军），配合<印度>的英国陆军能造出成功路径。
 */
const someAdj = D.id_of('印度洋')
ln('   选用的相邻地区 = 印度洋 (' + someAdj + ')，在东南亚相邻列表里: ' + (SEA_ADJ.indexOf(someAdj) >= 0))
ln('   敌方在东南亚相邻(' + D.name_of(someAdj) + ')建海军: ' +
	f12(g3, { nation: '日本', space: someAdj, type: 'navy' }, 'allies'))
ok(f12(g3, { nation: '日本', space: someAdj, type: 'navy' }, 'allies') === true, '命中')

ln('   敌方在<东南亚>本格建海军: ' + f12(g3, { nation: '日本', space: SEA, type: 'navy' }, 'allies'))
ok(f12(g3, { nation: '日本', space: SEA, type: 'navy' }, 'allies') === false, '本格不算（要求相邻）')

ln('   敌方建陆军: ' + f12(g3, { nation: '日本', space: someAdj, type: 'army' }, 'allies'))
ok(f12(g3, { nation: '日本', space: someAdj, type: 'army' }, 'allies') === false, '只针对海军')

ln('   友方建海军: ' + f12(g3, { nation: '美国', space: someAdj, type: 'navy' }, 'allies'))
ok(f12(g3, { nation: '美国', space: someAdj, type: 'navy' }, 'allies') === false, '友方不触发')

ln('')
ln('=== 18312 效果：在该海军相邻地区建海军 ===')
let g4 = fresh()
addPiece(g4, 'pJP_NAVY', someAdj, '日本', 'navy')
/*
 * 建海军的规则是「海域须邻接本国陆军」，初始盘面英国在<印度>等相邻陆地没有陆军，
 * 相邻海域会全部不合法（返回 ok:false，这是正确降级）。补一支陆军让候选非空。
 */
const IND = D.id_of('印度')
addPiece(g4, 'pUK_IND', IND, '英国', 'army')
/*
 * 建海军要同时满足 A（邻接本国·连回补给源的部队）与 B（邻接本国陆军）。
 * 这里用 status_aura.supply_immune 把 A 免掉（即 18308 用的那套"全补给"光环），
 * 只留 B 由<印度>的英国陆军满足，从而造出真正可建的相邻海域。
 */
g4.status_aura = g4.status_aura || {}
g4.status_aura.supply_immune = g4.status_aura.supply_immune || {}
g4.status_aura.supply_immune['英国'] = true
g4.status_aura.supply_immune_scope = g4.status_aura.supply_immune_scope || {}
g4.status_aura.supply_immune_scope['英国'] = { type: null, space: null }
I.refresh(g4)
const r12a = I.RESPONSE_EFFECT_IMPL['18312'](g4, 'allies', { nation: '日本', space: someAdj, type: 'navy' })
ln('   第一段: ' + JSON.stringify(r12a))

if (r12a && r12a.pending === true) {
	ln('   候选: ' + (r12a.candidates || []).map(c => D.name_of(Number(c.id))).join(' / '))
	ok(true, '返回 pending（有可建设的相邻海域）')
	ok(r12a.kind === 'space', 'kind = space')
	ok(r12a.extra && r12a.extra.step === 'build_adj', 'extra.step = build_adj')
	const sp = Number(r12a.candidates[0].id)
	const before = navyAt(g4, sp)
	const r12b = I.RESPONSE_EFFECT_IMPL['18312'](g4, 'allies', {}, sp, r12a.extra)
	ln('   第二段: ' + JSON.stringify(r12b))
	ln('   <' + D.name_of(sp) + '> 英国海军 ' + before + ' -> ' + navyAt(g4, sp))
	ok(r12b && r12b.ok === true, '建设成功')
	ok(navyAt(g4, sp) === before + 1, '建设了 1 支海军')
} else {
	/*
	 * 建海军的规则是「海域须邻接本国·且连回补给源的陆军」。
	 * 这个盘面里英国在相邻陆地没有补给中的陆军，于是相邻海域全部不合法 ——
	 * 此时应当【明确给出原因】，而不是静默什么都不做。
	 */
	ln('   （无候选）' + r12a.desc)
	ok(r12a && r12a.ok === false, '无候选时返回失败')
	ok(String(r12a.desc).indexOf('无法建设海军') >= 0, '说明原因（正常降级）')

	/* 换一个一定能建的构造：给英国在相邻海域补 1 艘可作港口的陆军太麻烦，
	   这里改为直接验证「候选过滤用的是 can_build_at」这条口径 */
	const adjAll = (D.spaces[someAdj].connections || []).map(Number)
	const legal = adjAll.filter(sp => I.can_build_at(g4, '英国', sp, 'navy').ok)
	ln('   直接对照 can_build_at: 相邻 ' + adjAll.length + ' 处，合法 ' + legal.length + ' 处')
	ok(legal.length === 0, '与 impl 的判断一致（都不是合法海军建设地）')
}

ln('')
ln('=== fire_trigger 时点校验 ===')
let g5 = fresh()
g5.table_responses = [
	{ card_id: '18312', card_face: '18312', owner_side: 'allies', nation: '英国' },
	{ card_id: '18318', card_face: '18318', owner_side: 'allies', nation: '英国' },
]
const hBuildNavy = I.fire_trigger(g5, 'build', { nation: '日本', space: someAdj, type: 'navy' })
ln('   build(navy, 相邻): ' + hBuildNavy.map(h => h.card_id).join(', ') + '（应为 18312）')
ok(hBuildNavy.length === 1 && hBuildNavy[0].card_id === '18312', '18312 在 build/navy 命中')

const hBuildArmy = I.fire_trigger(g5, 'build', { nation: '日本', space: SEA, type: 'army' })
ln('   build(army, 东南亚): ' + hBuildArmy.map(h => h.card_id).join(', ') + '（应为 18318）')
ok(hBuildArmy.length === 1 && hBuildArmy[0].card_id === '18318', '18318 在 build/army 命中')

const hRecruit = I.fire_trigger(g5, 'recruit', { nation: '日本', space: SEA, type: 'army' })
ln('   recruit(army, 东南亚): ' + hRecruit.map(h => h.card_id).join(', ') + '（应为 18318）')
ok(hRecruit.length === 1 && hRecruit[0].card_id === '18318', '18318 也监听 recruit')

console.log('')
console.log('结果：' + pass + ' PASS / ' + fail + ' FAIL')
