/* 18416 国家总动员法
 * 计分阶段开始时：打出1张[响应卡]。
 *
 * 参考对象：7904 亡命之计（kind:'card' 选牌 + facedown_response 暗置）
 * 客户端：play.js L9164 kind:'card' 走卡片网格，候选带 img 即可。
 */
const rules = require('./rules.js')
const I = rules._internal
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
function findResp() {
	return Object.values(c.CARD_BY_ID).filter(x => x && x.type === 'RESPONSE').slice(0, 3)
}

const cfg = I.RESPONSE_EFFECTS['18416'], impl = I.RESPONSE_EFFECT_IMPL['18416']

ln('=== 0) 注册 + 时点 ===')
ok(!!cfg && !!impl, '18416 已注册')
ok(cfg.trigger.on === 'scoring', '时点 = scoring')

const resps = findResp()
ln('   测试用响应卡: ' + resps.map(x => x.id + '/' + x.name).join(', '))

ln('')
ln('=== 1) filter：日本/轴心 + 手牌有响应卡才触发 ===')
{
	let g = fresh()
	g.hands['日本'] = ['15200#901']   /* 显式清空响应卡（开局手牌可能自带） */
	ok(cfg.trigger.filter(g, { nation:'日本' }, 'axis') === false,
		'手牌无响应卡 -> false（不弹窗）')
	g.hands['日本'] = [resps[0].id + '#901']
	ok(cfg.trigger.filter(g, { nation:'日本' }, 'axis') === true,
		'手牌有响应卡 -> true')
	ok(cfg.trigger.filter(g, { nation:'日本' }, 'allies') === false, '同盟 -> false')
	ok(cfg.trigger.filter(g, { nation:'德国' }, 'axis') === false, '别国 -> false')
}

ln('')
ln('=== 2) impl 第一段：候选只含响应卡，且带客户端卡图字段 ===')
{
	let g = fresh()
	g.hands['日本'] = [resps[0].id + '#901', '15200#902']
	const r = impl(g, 'axis', { nation:'日本' })
	ln('   ' + JSON.stringify({ pending:r.pending, kind:r.kind, n:(r.candidates||[]).length }))
	ok(r && r.pending === true && r.kind === 'card', '挂起 kind=card（与 7904 同款）')
	ok((r.candidates||[]).length === 1, '只 1 张响应卡（非响应牌被过滤）')
	const cand = r.candidates[0]
	ln('   候选: ' + JSON.stringify(cand))
	ok(cand.id === resps[0].id + '#901', '候选 id 是正式手牌的实例 id')
	ok(cand.face === String(resps[0].id), '候选带 face（归一成面 id）')
	ok(cand.type === 'RESPONSE', '候选带 type')
	ok(cand.img != null, '候选带 img（客户端卡片网格需要）')
	ok(cand.name === resps[0].name, '候选带 name')
	ok(String(r.prompt).indexOf('手牌') >= 0, '提示写"手牌"（不是弃牌堆）')
}

ln('')
ln('=== 3) 无响应牌 -> 不挂起，说明原因 ===')
{
	let g = fresh()
	g.hands['日本'] = ['15200#901']
	const r = impl(g, 'axis', { nation:'日本' })
	ln('   ' + JSON.stringify(r))
	ok(r && r.ok === false, 'ok:false')
	ok(String(r.desc).indexOf('手牌中没有响应牌') >= 0, '原因清楚')
}

ln('')
ln('=== 4) 第二段：从【手牌】暗置到桌面，不从弃牌堆 ===')
{
	let g = fresh()
	const inst = resps[1].id + '#902'
	g.hands['日本'] = [inst, '15200#903']
	const beforeHand = g.hands['日本'].length
	const beforeDisc = (g.discard['日本'] || []).length
	const beforeTable = (g.table_responses || []).length
	const r = impl(g, 'axis', { nation:'日本' }, inst)
	ln('   ' + JSON.stringify(r))
	ln('   手牌 ' + beforeHand + '->' + g.hands['日本'].length +
		'  弃牌堆 ' + beforeDisc + '->' + (g.discard['日本']||[]).length +
		'  桌面响应 ' + beforeTable + '->' + (g.table_responses||[]).length)
	ok(r && r.ok === true, '暗置成功')
	ok(g.hands['日本'].length === beforeHand - 1, '从手牌移除')
	ok((g.discard['日本'] || []).length === beforeDisc, '【核心】没有进弃牌堆')
	ok((g.table_responses || []).length === beforeTable + 1, '进桌面响应区')
	ok((g.table_responses || []).some(x => x.card_id === inst), '就是提交的那张实例')
}

ln('')
ln('=== 5) 提交不在手牌里的实例 -> 拒绝（服务端兜底）===')
{
	let g = fresh()
	g.hands['日本'] = []
	const r = impl(g, 'axis', { nation:'日本' }, '15419#999')
	ln('   ' + JSON.stringify(r))
	ok(r && r.ok === false, '拒绝')
	ok(String(r.desc).indexOf('手牌') >= 0, '说明原因')
}

ln('')
ln('=== 6) 客户端 UI 参考对象确认 ===')
{
	const src = require('fs').readFileSync(__dirname + '/play.js', 'utf8')
	ok(src.indexOf("rc.kind === 'card'") >= 0, 'play.js 有 kind:card 分支（L9164）')
	ok(src.indexOf('card_elt(c, () => submit(c.id))') >= 0,
		'卡片网格用 card_elt 渲染（不需要新 UI）')
	/* 7904 参考对象仍在 */
	ok(!!I.RESPONSE_EFFECT_IMPL['7904'], '7904 亡命之计 impl 存在（参考对象）')
}

console.log('')
console.log('结果：' + pass + ' PASS / ' + fail + ' FAIL')
