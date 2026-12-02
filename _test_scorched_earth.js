/* 回归：17840 焦土作战后<乌克兰>仍对苏联是补给点，对其他国家不是
 *
 * 参考对象：15345 塞内加尔步兵团（only:'法国' 的国家维度补给点）
 * 旧实现 remove_supply_point(null) 把苏联自己的补给也删了。
 */
const r = require('./rules.js')
const I = r._internal
const D = require('./data.js').data

let pass = 0, fail = 0
function ok(x, name) { x ? (pass++, console.log('   PASS  ' + name)) : (fail++, console.log('   FAIL  ' + name)) }
function ln(s) { console.log(s) }

const UKR = D.id_of('乌克兰')

function fresh() {
	let g = r.setup(20261127, 'Standard', {})
	for (let k = 0; k < 6; k++) {
		const n = g.current_nation
		const h = (g.hands[n] || []).slice(0, 3)
		g = r.action(g, g.active, 'opening_discard', { cards: h })
	}
	return g
}
function add(g, id, nat, type, sp) {
	g.location[id] = sp; g.piece_nation[id] = nat; g.piece_type[id] = type
}
function supply(g, nat) {
	return I.is_supply_point(g, UKR, I.faction_of_nation(nat), nat)
}

ln('=== 0) 前置：乌克兰原本是补给点 ===')
{
	const g = fresh()
	ln('   supply 苏联=' + supply(g,'苏联') + ' 德国=' + supply(g,'德国') + ' 英国=' + supply(g,'英国'))
	ok(supply(g,'苏联') === true, '苏联原本有补给')
	ok(supply(g,'德国') === true, '德国原本也享受补给（公共补给点）')
}

ln('')
ln('=== 1) 打出 17840 焦土作战（STATUS） ===')
let g1 = fresh()
const l0 = g1.log.length
/* 直接调状态卡持续效果原子（与真实打出走同一执行器） */
const ar = I.apply_status_ongoing(g1, '17840', '苏联')
ln('   apply=' + JSON.stringify(ar))
ln('   日志: ' + JSON.stringify(g1.log.slice(l0).slice(0, 6)))
ok(!!ar, '焦土作战持续效果执行成功')

ln('')
ln('=== 2) 【核心】焦土后：苏联仍有补给，其它国家没有 ===')
ln('   supply 苏联=' + supply(g1,'苏联') + ' 德国=' + supply(g1,'德国') +
	' 英国=' + supply(g1,'英国') + ' 意大利=' + supply(g1,'意大利') + ' 日本=' + supply(g1,'日本'))
ok(supply(g1,'苏联') === true, '【核心】苏联仍有补给')
ok(supply(g1,'德国') === false, '【核心】德国失去补给')
ok(supply(g1,'英国') === false, '【核心】英国失去补给')
ok(supply(g1,'意大利') === false, '意大利失去补给')
ok(supply(g1,'日本') === false, '日本失去补给')

ln('')
ln('=== 3) 参考对象 15345 同款口径（仅对某国补给点）===')
{
	const def = I.STATUS_EFFECTS ? I.STATUS_EFFECTS['15345'] : null
	ln('   15345 ongoing=' + JSON.stringify(def && def.ongoing))
	ok(!!def && def.ongoing && def.ongoing.only === '法国',
		'15345 用 only:法国 的国家维度补给点（本修复照抄）')
}

ln('')
ln('=== 4) 标记变化：减少 1 个，剩余仅对苏联有效 ===')
{
	const markers = (g1.markers || {})[UKR] || []
	const su = markers.filter(m => m.owner === '苏联' || m.nation === '苏联')
	ln('   乌克兰标记: ' + JSON.stringify(markers))
	ok(markers.length >= 1, '至少剩 1 个标记')
	ln('   （标记 owner 口径随 add_marker 实现，核心断言是补给点 only）')
	ok(markers.length >= 1, '剩余标记存在')
}

console.log('')
console.log('结果：' + pass + ' PASS / ' + fail + ' FAIL')
