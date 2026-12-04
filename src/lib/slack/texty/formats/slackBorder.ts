/** `border` marks list and code lines nested in a blockquote; it lives on the line and its list */
export function getSlackBorderFormat(Quill: any) {
	const Parchment = Quill.import('parchment');
	class BorderAttributor extends Parchment.Attributor.Class {
		add(node: HTMLElement, value: string | number): boolean {
			let next = String(value);
			if (next === '+1' || next === '-1') {
				const current = this.value(node) || 0;
				next = (next === '+1' ? current + 1 : current - 1).toString();
			}
			if (Number.parseInt(next, 10) === 0) {
				this.remove(node, next);
				return true;
			}
			const parent = node?.parentNode as HTMLElement | null;
			if (node.tagName === 'LI' && parent && Number.parseInt(next, 10) > 0) {
				super.add(parent, next);
				parent.querySelectorAll('li').forEach((li) => super.add(li, next));
			} else {
				super.add(node, next);
				this.cleanup();
			}
			return true;
		}
		remove(node: HTMLElement, value?: string) {
			if (Number.parseInt(value ?? '', 10) !== 0) return;
			const parent = node?.parentNode as HTMLElement | null;
			if (parent && (parent.tagName === 'OL' || parent.tagName === 'UL')) {
				super.remove(parent);
				parent.querySelectorAll('li').forEach((li) => super.remove(li));
			}
			if (
				node.tagName === 'DIV' &&
				node.classList.contains('ql-border-1') &&
				node.classList.contains('ql-code-block')
			) {
				super.remove(node);
			}
			if (node.tagName === 'BLOCKQUOTE' && node.classList.contains('ql-border-1')) super.remove(node);
		}
		canAdd(node: HTMLElement, value: string) {
			return (
				(node && super.canAdd(node, value)) ||
				(node && super.canAdd(node, Number.parseInt(value, 10))) ||
				(node?.parentNode && super.canAdd(node.parentNode, value))
			);
		}
		value(node: HTMLElement): number | undefined {
			return (
				(node && Number.parseInt(super.value(node), 10)) ||
				(node?.parentNode && Number.parseInt(super.value(node.parentNode), 10)) ||
				undefined
			);
		}
		cleanup() {
			setTimeout(() => {
				document.querySelectorAll("p[class*='ql-border-']").forEach((p) => super.remove(p));
			}, 0);
		}
	}
	return new (BorderAttributor as any)('border', 'ql-border', { scope: Parchment.Scope.BLOCK, whitelist: [1, 2] });
}
