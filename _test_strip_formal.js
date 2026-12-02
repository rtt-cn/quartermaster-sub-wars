/* 回归：前奏局删除正式牌时不能误删【同名前奏版】
 *
 * 规则书 B 节要删 5 张正式牌，按卡名匹配：
 *   伪满洲国   15434 RESPONSE / 18410 PRELUDE
 *   卢沟桥事变 15429 RESPONSE / 18405 PRELUDE
 * 修复前会把前奏版一起删掉。
 */
const rules = require('./rules.js')
const c = require('./cards.js')
const st = require('./prelude/state.js')

let pass = 0, fail = 0
function ok(x, name) { x ? (pass++, console.log('   PASS  ' + name)) : (fail++, console.log('   FAIL  ' + name)) }
function ln(s) { console.log(s) }

ln('=== 0) 同名对照确认 ===')
ln('   伪满洲国: 15434=' + c.CARD_BY_ID['15434'].type + ' / 18410=' + c.CARD_BY_ID['18410'].type)
ln('   卢沟桥事变: 15429=' + c.CARD_BY_ID['15429'].type + ' / 18405=' + c.CARD_BY_ID['18405'].type)
ok(c.CARD_BY_ID['15434'].name === c.CARD_BY_ID['18410'].name, '两版卡名确实相同（误删前提）')

ln('')
ln('=== 1) 构造：正式牌堆同时含正式版与前奏版 ===')
let g = rules.setup(20261127, 'Episode 2', {})
/* 手动塞入，模拟"前奏版因检索等效果进了正式牌堆"的极端情况 */
g.decks['日本'] = ['15434#901', '18410#902', '15429#903', '18405#904', '15200#905']
g.hands['日本'] = ['18410#906']
const before = g.decks['日本'].slice(), hBefore = g.hands['日本'].slice()
st.strip_formal_cards(g, c.CARD_BY_ID, ['德国','英国','日本','苏联','意大利','美国'])
const after = g.decks['日本'], hAfter = g.hands['日本']
function faces(arr) { return arr.map(x => String(x).split('#')[0]) }

ln('   牌堆前: ' + JSON.stringify(faces(before)))
ln('   牌堆后: ' + JSON.stringify(faces(after)))
ln('   手牌前: ' + JSON.stringify(faces(hBefore)))
ln('   手牌后: ' + JSON.stringify(faces(hAfter)))
ln('   移除日志: ' + JSON.stringify(g.log.filter(x => String(x).indexOf('移除正式牌') >= 0)))

ok(faces(after).indexOf('15434') < 0, '【核心】正式版 15434 被移除')
ok(faces(after).indexOf('15429') < 0, '【核心】正式版 15429 被移除')
ok(faces(after).indexOf('18410') >= 0, '【核心】前奏版 18410 保留（牌堆）')
ok(faces(after).indexOf('18405') >= 0, '【核心】前奏版 18405 保留（牌堆）')
ok(faces(after).indexOf('15200') >= 0, '无关牌不受影响')
ok(faces(hAfter).indexOf('18410') >= 0, '【核心】前奏版 18410 保留（手牌）')

ln('')
ln('=== 2) 真实前奏局：前奏牌堆含 18410，正式牌堆不含前奏牌 ===')
let g2 = rules.setup(20261127, 'Episode 2', {})
const preDeck = (g2.prelude.decks['日本'] || []).map(String)
ln('   前奏牌堆含 18410: ' + (preDeck.indexOf('18410') >= 0) +
	'  含 18405: ' + (preDeck.indexOf('18405') >= 0))
ok(preDeck.indexOf('18410') >= 0, '前奏牌堆有 18410 伪满洲国（前奏版）')
ok(preDeck.indexOf('18405') >= 0, '前奏牌堆有 18405 卢沟桥事变（前奏版）')
ok(preDeck.indexOf('15434') < 0, '前奏牌堆没有正式版 15434')

const formalFaces = (g2.decks['日本'] || []).map(x => String(x).split('#')[0])
const leaked = formalFaces.filter(f => {
	const x = c.CARD_BY_ID[f]
	return x && x.type === 'PRELUDE'
})
ln('   日本正式牌堆里的 PRELUDE 类型卡: ' + JSON.stringify(leaked))
ok(leaked.length === 0, '正式牌堆里没有前奏牌')

ln('')
ln('=== 3) 其余三条规则仍然生效 ===')
let g3 = rules.setup(20261127, 'Episode 2', {})
g3.decks['苏联'] = ['17824#911']
g3.decks['意大利'] = ['16702#912']
st.strip_formal_cards(g3, c.CARD_BY_ID, ['苏联','意大利'])
ok((g3.decks['苏联'] || []).length === 0, '苏联：苏德友好条约被移除')
ok((g3.decks['意大利'] || []).length === 0, '意大利：埃塞俄比亚战争后勤被移除')

console.log('')
console.log('结果：' + pass + ' PASS / ' + fail + ' FAIL')
