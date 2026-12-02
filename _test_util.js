/*
 * 测试辅助：把「分步结算 / 代价支付 / 二选一」这些挂起全部自动走完，
 * 直到回到「可以出牌」或「已结束」的状态。
 *
 * 用于第 5 步那种"一路打到底"的测试；单点验收请直接断言中间状态。
 */
const rules = require('./rules.js')

function settle(g, role) {
	let guard = 0
	while (guard++ < 30) {
		const P = g.prelude
		if (!P || P.ended) return g

		/* 第一段走完 -> 结束第一段 */
		if (P.resolving && P.resolving.stage === 'seg1_done') {
			g = rules.action(g, role, 'prelude_end_seg1', {})
			continue
		}

		/* 结算完毕 -> 进入卡牌阶段 */
		if (P.resolving && P.resolving.stage === 'settled') {
			g = rules.action(g, role, 'prelude_advance_phase', {})
			continue
		}

		/* 待支付 / 二选一 / 嵌套打出 / 选建设地区 */
		if (P.pending) {
			if (P.pending.kind === 'choice') {
				const opt = (P.pending.options || []).filter(o => o.enabled)[0]
				if (!opt) return g
				g = rules.action(g, role, 'prelude_choose_option', { key: opt.key })
			} else if (P.pending.kind === 'nested_play') {
				const c = (P.pending.candidates || [])[0]
				if (c == null) return g
				g = rules.action(g, role, 'prelude_nested_play', { card: String(c) })
			} else if (P.pending.kind === 'pick_space') {
				const sp = (P.pending.spaces || [])[0]
				if (sp == null) return g
				g = rules.action(g, role, 'prelude_pick_space', { space: Number(sp) })
			} else if (P.pending.kind === 'pick_piece') {
				/* 【2026-11-28】选要消灭的部队：自动挑第一支 */
				const pc = (P.pending.pieces || [])[0]
				if (pc == null) return g
				g = rules.action(g, role, 'prelude_pick_piece', { piece: String(pc) })
			} else if (P.pending.kind === 'pick_nation') {
				/* 【2026-11-28】选执行国家：自动挑第一个 */
				const nm = (P.pending.options || [])[0]
				if (!nm) return g
				g = rules.action(g, role, 'prelude_pick_nation', { nation: nm })
			} else if (P.pending.kind === 'reorder_deck') {
				/* 【2026-11-28】牌堆顶重排：全部置顶、保持原顺序（等价于不重排） */
				const picked = (P.pending.picked || []).slice()
				if (!picked.length) return g
				g = rules.action(g, role, 'prelude_reorder', {
					placement: picked.map((id, i) => ({ id: id, where: 'top', order: i })),
				})
			} else {
				const ids = (P.pending.candidates || []).slice(0, P.pending.n)
				if (!ids.length) return g
				g = rules.action(g, role, 'prelude_pay_cards', { cards: ids })
			}
			continue
		}
		break
	}
	return g
}

/* 打完一张牌并把后续挂起全部走完 */
function playAndSettle(g, role, action, arg) {
	g = rules.action(g, role, action, arg)
	return settle(g, role)
}

module.exports = { settle, playAndSettle }
