/* 14914 弗莱雅-维尔茨堡：被攻击时部署空军 + 消灭发起地敌方空军 */
const rules = require('./rules.js')
const I = rules._internal
const D = require('./data.js').data

let pass = 0, fail = 0
function ok(c, name) { c ? (pass++, console.log('   PASS  ' + name)) : (fail++, console.log('   FAIL  ' + name)) }
function ln(s) { console.log(s) }

function fresh() {
	let g = rules.setup(20261127, 'Standard', {})
	for (let k = 0; k < 6; k++) {
		const n = g.current_nation
		const h = (g.hands[n] || []).slice(0, 3)
		g = rules.action(g, g.active, 'opening_discard', { cards: h })
	}
	return g
}

ln('=== 0) 注册 ===')
const cfg = I.RESPONSE_EFFECTS['14914']
ok(!!cfg, '14914 已注册')
ok(cfg.suspend === true, 'suspend = true（战斗前挂起）')
ok(!!I.RESPONSE_EFFECT_IMPL['14914'], '有实现')

ln('')
ln('=== 1) 触发条件：友方部队被攻击 ===')
let g = fresh()
const GER = D.id_of('德国')
const vic = 'pGER_14914'
g.location[vic] = GER
g.piece_nation[vic] = '德国'
g.piece_type[vic] = 'army'
I.refresh(g)

const f = cfg.trigger.filter
ok(f(g, { piece: vic, kind: 'land', space: GER }, 'axis') === true, '德国陆军被攻击 -> 触发')
ok(f(g, { piece: vic, kind: 'land', space: GER }, 'allies') === false, '同盟视角 -> false')

const italyVic = 'pITA_14914'
g.location[italyVic] = GER
g.piece_nation[italyVic] = '意大利'
g.piece_type[italyVic] = 'army'
ok(f(g, { piece: italyVic, kind: 'land', space: GER }, 'axis') === true, '意大利陆军（友方）-> 也触发')

ln('')
ln('=== 2) guard_card_candidates 能扫到 ===')
g.table_responses = [{ card_id: '14914', owner_side: 'axis', nation: '德国' }]
const gc = I.guard_card_candidates(g, vic, 'pATK', GER, 'land')
ln('   候选 ' + gc.length + ' 张：' + gc.map(x => x.name + '(' + (x.src || 'hand') + ')').join(' / '))
ok(gc.length === 1 && String(gc[0].card_id) === '14914', '扫到弗莱雅-维尔茨堡')
ok(gc[0].src === 'response', '来源标记 = response')

ln('')
ln('=== 3) 效果：部署空军 + 消灭发起地敌方空军 ===')
/* 攻击方从"东欧"发起，那里有 1 支英国空军 */
const EAST = D.id_of('东欧')
const atk = 'pUK_ATK'
g.location[atk] = EAST
g.piece_nation[atk] = '英国'
g.piece_type[atk] = 'army'
const ukAir = 'pUK_AIR'
g.location[ukAir] = EAST
g.piece_nation[ukAir] = '英国'
g.piece_type[ukAir] = 'air'
I.refresh(g)

const airAtGer0 = Object.keys(g.location).filter(id =>
	g.location[id] === GER && g.piece_type[id] === 'air' && g.piece_nation[id] === '德国').length

const r = I.RESPONSE_EFFECT_IMPL['14914'](g, 'axis', {
	space: GER, piece: vic, attacker: atk, kind: 'land',
})
ln('   ' + JSON.stringify(r))

const airAtGer1 = Object.keys(g.location).filter(id =>
	g.location[id] === GER && g.piece_type[id] === 'air' && g.piece_nation[id] === '德国').length
ln('   <德国>德国空军: ' + airAtGer0 + ' -> ' + airAtGer1)
ok(airAtGer1 === airAtGer0 + 1, '在战斗地区部署了 1 支空军')

ln('   东欧的英国空军还在吗: ' + (g.location[ukAir] == null ? '已消灭' : '仍在'))
ok(g.location[ukAir] == null, '发起战斗地区的敌方空军被消灭')
ok(g.location[atk] != null, '攻击方陆军不受影响（只消灭空军）')

ln('')
ln('=== 4) 无敌方空军时只部署 ===')
let g2 = fresh()
g2.location[vic] = GER
g2.piece_nation[vic] = '德国'
g2.piece_type[vic] = 'army'
I.refresh(g2)
const r2 = I.RESPONSE_EFFECT_IMPL['14914'](g2, 'axis', {
	space: GER, piece: vic, attacker: null, kind: 'land',
})
ln('   ' + JSON.stringify(r2))
ok(r2 && r2.ok === true, '执行成功')
ok(/没有可消灭的敌方空军/.test(String(r2.desc)), '给出"无敌方空军"提示')

console.log('')
console.log('结果：' + pass + ' PASS / ' + fail + ' FAIL')
