/* 4C 服务端验收：弃手牌代价挂起 -> 支付 -> 继续结算 */
const rules = require('./rules.js')
const { settle } = require('./_test_util.js')
const prelude = require('./prelude/index.js')

let pass = 0, fail = 0
function ok(c, name) { c ? (pass++, console.log('   PASS  ' + name)) : (fail++, console.log('   FAIL  ' + name)) }
function ln(s) { console.log(s) }

/* 临时牌：代价弃 1 张正式手牌，效果紧张度 +2 */
prelude.EFFECTS['TESTCOST'] = {
	name: '测试·弃牌代价',
	seg1: {
		cost: [{ op: 'discard_hand', n: 1 }],
		effect: [{ op: 'tension', delta: 2 }],
	},
}

function fresh() {
	let g = rules.setup(20261127, 'Episode 2', {})
	for (let k = 0; k < 6; k++) {
		const n = g.current_nation
		const h = (g.hands[n] || []).slice(0, 3)
		g = rules.action(g, g.active, 'opening_discard', { cards: h })
	}
	return g
}

let g = fresh()
g.prelude.current_nation = '英国'
g.prelude.turn_phase = 'action'
g.prelude.hands['英国'] = ['TESTCOST']
g.current_nation = '英国'
g.active = 'Allies'

const handBefore = (g.hands['英国'] || []).length
const tBefore = g.prelude.tension
ln('=== 1) 打出带弃牌代价的牌 ===')
ln('   出牌前：正式手牌 ' + handBefore + ' 张，tension=' + tBefore)

g = rules.action(g, 'Allies', 'prelude_play_hand', { card: 'TESTCOST' })

const v = rules.view(g, 'Allies').prelude
ln('   出牌后：pending=' + (v.pending ? v.pending.kind + '×' + v.pending.n : 'null') +
	'  tension=' + g.prelude.tension)
ok(v.pending !== null, '产生待支付代价')
ok(v.pending && v.pending.kind === 'discard_hand', '代价类型是正式手牌')
ok(v.pending && v.pending.candidates.length === handBefore, '候选 = 全部正式手牌')
ok(g.prelude.tension === tBefore, '效果尚未执行（停在代价这一步）')
ok((g.hands['英国'] || []).length === handBefore, '手牌尚未扣除')

ln('')
ln('=== 2) 挂起期间其它动作被拒 ===')
const curBefore = g.prelude.current_nation
const tryPlay = rules.action(g, 'Allies', 'prelude_play_top', {})
ok(tryPlay.prelude.current_nation === curBefore, '挂起时不能打牌堆顶')
const tryHand = rules.action(g, 'Allies', 'prelude_play_hand', { card: 'x' })
ok(tryHand.prelude.current_nation === curBefore, '挂起时不能出牌')

ln('')
ln('=== 3) 支付代价 ===')
const payId = v.pending.candidates[0].id
ln('   选中的手牌 id = ' + payId + '（' + v.pending.candidates[0].name + '）')
g = rules.action(g, 'Allies', 'prelude_pay_cards', { cards: [payId] })

ln('   支付后：手牌 ' + (g.hands['英国'] || []).length +
	' 张，tension=' + g.prelude.tension +
	'，pending=' + (g.prelude.pending ? '仍在' : '已清'))
ok((g.hands['英国'] || []).length === handBefore - 1, '扣除了 1 张正式手牌')
ok(g.prelude.tension === tBefore + 2, '效果执行：tension +2')
ok(g.prelude.pending === null, 'pending 已清除')

ln('')
ln('=== 4) 支付后停在「第一段已结算」，推进要显式结束 ===')
let v2 = rules.view(g, 'Allies').prelude
ln('   resolving=' + JSON.stringify(v2.resolving) + '  当前国=' + v2.currentNation)
ok(!!v2.resolving && v2.resolving.stage !== 'seg2', '仍在结算中（未推进）')
ok(v2.currentNation === '英国', '尚未推进')

g = settle(g, 'Allies')
v2 = rules.view(g, 'Allies').prelude
ln('   结束第一段后：当前国=' + v2.currentNation)
ok(v2.currentNation === '日本', '结束后推进到下一国')

ln('')
ln('=== 代价不足时整段跳过 ===')
let g2 = fresh()
g2.prelude.current_nation = '英国'
g2.prelude.turn_phase = 'action'
g2.prelude.hands['英国'] = ['TESTCOST']
g2.current_nation = '英国'
g2.active = 'Allies'
g2.hands['英国'] = []            /* 正式手牌清空 */
const t2 = g2.prelude.tension
g2 = rules.action(g2, 'Allies', 'prelude_play_hand', { card: 'TESTCOST' })
ln('   手牌 0 时打出：pending=' + (g2.prelude.pending ? '有' : 'null') +
	'  tension=' + g2.prelude.tension)
ok(!g2.prelude.pending, '付不起不挂起')
ok(g2.prelude.tension === t2, '该段整段跳过（效果没执行）')
ok(g2.prelude.current_nation === '英国' && !!g2.prelude.resolving,
	'牌正常打出，停在结算中（未推进）')
g2 = settle(g2, 'Allies')
ok(g2.prelude.current_nation !== '英国', '结束第一段后推进')

ln('')
ln('=== 日志 ===')
g.log.filter(x => String(x).indexOf('【前奏】') === 0).slice(-8).forEach(x => ln('  ' + x))

console.log('')
console.log('结果：' + pass + ' PASS / ' + fail + ' FAIL')
