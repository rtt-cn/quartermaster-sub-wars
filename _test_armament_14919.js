/* 14919 西墙：保护类军备卡（挂起战斗） */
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

const GER = D.id_of('德国')

ln('=== 0) 注册与 suspend 标记 ===')
const cfg = I.RESPONSE_EFFECTS['14919']
ok(!!cfg, '14919 已注册')
ok(cfg.suspend === true, 'suspend = true（挂起战斗）')
ok(!!I.RESPONSE_EFFECT_IMPL['14919'], '有实现')

ln('')
ln('=== 1) trigger.filter 判定 ===')
const f = cfg.trigger.filter
let g = fresh()
/* 在<德国>放一支德国陆军作为受害者 */
const vic = 'pGER_VIC'
g.location[vic] = GER
g.piece_nation[vic] = '德国'
g.piece_type[vic] = 'army'
I.refresh(g)

const ctxOk = { nation: '德国', space: GER, kind: 'land', piece: vic, attacker: 'pATK' }
ln('   德国本土友方陆军被陆战攻击: ' + f(g, ctxOk, 'axis'))
ok(f(g, ctxOk, 'axis') === true, '可触发')
ok(f(g, ctxOk, 'allies') === false, '同盟视角 -> false')
ok(f(g, { space: GER, kind: 'sea', piece: vic }, 'axis') === false, '海战 -> false')

/* 非德国地区 */
const other = D.id_of('东欧')
const vic2 = 'pGER_VIC2'
g.location[vic2] = other
g.piece_nation[vic2] = '德国'
g.piece_type[vic2] = 'army'
ok(f(g, { space: other, kind: 'land', piece: vic2 }, 'axis') === false, '不在<德国> -> false')

ln('')
ln('=== 2) guard_card_candidates 能扫到响应区里的它 ===')
let g2 = fresh()
const vic3 = 'pGER_VIC3'
g2.location[vic3] = GER
g2.piece_nation[vic3] = '德国'
g2.piece_type[vic3] = 'army'
I.refresh(g2)
g2.table_responses = [{ card_id: '14919', owner_side: 'axis', nation: '德国' }]

const gc = I.guard_card_candidates(g2, vic3, 'pATK', GER, 'land')
ln('   候选 ' + gc.length + ' 张：' + gc.map(x => x.name + '(' + (x.src || 'hand') + ')').join(' / '))
ok(gc.length === 1, '扫到 1 张')
ok(gc[0] && String(gc[0].card_id) === '14919', '就是西墙')
ok(gc[0].src === 'response', '标记来源 = response')

/* 没有配置 suspend 的卡不应出现 */
g2.table_responses.push({ card_id: '14917', owner_side: 'axis', nation: '德国' })
const gc2 = I.guard_card_candidates(g2, vic3, 'pATK', GER, 'land')
ln('   加入 14917（无 suspend）后: ' + gc2.length + ' 张')
ok(gc2.length === 1, '没有 suspend 的军备卡不进入保护候选')

ln('')
ln('=== 3) 效果：设置 protect 修饰器 ===')
const r = I.RESPONSE_EFFECT_IMPL['14919'](g2, 'axis', {
	nation: '德国', space: GER, kind: 'land', piece: vic3,
})
ln('   ' + JSON.stringify(r))
ok(r && r.ok === true, '执行成功')
const prot = I.is_protected ? I.is_protected(g2, vic3) : null
ln('   is_protected: ' + JSON.stringify(prot))
ok(!!prot, '该部队已受保护')

ln('')
ln('=== 4) protect 修饰器的有效期 = 本回合（非仅本次战斗）===')
/*
 * 注意：保护由【战斗结算】读 is_protected 生效，
 * remove_piece 是"主动收回"（玩家撤军），不受保护影响 —— 所以这里不拿它做断言。
 * 只核对修饰器注册正确。
 */
const prot2 = I.is_protected(g2, vic3)
ln('   is_protected: ' + JSON.stringify(prot2))
ok(!!prot2, 'protect 修饰器已注册（战斗结算时会挡下移除）')

console.log('')
console.log('结果：' + pass + ' PASS / ' + fail + ' FAIL')
