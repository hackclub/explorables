import { expect, test } from 'vitest';
import { annotate } from './annotate.ts';
import * as pizza from './pizza.ts';

test('every note on the tutorial page finds its marks in its code', () => {
	const pairs = [
		[pizza.BOILERPLATE, pizza.BOILERPLATE_NOTES],
		[pizza.SLIDER, pizza.SLIDER_NOTES],
		[pizza.READOUT, pizza.READOUT_NOTES],
		[pizza.SCRIPT, pizza.SCRIPT_NOTES],
		[pizza.PIZZAS, pizza.PIZZAS_NOTES],
		[pizza.SQUARE_STYLE, pizza.STYLE_NOTES],
		[pizza.ROUND_LINE, pizza.ROUND_NOTES],
		[pizza.PIZZA_SIZE, pizza.PIZZA_SIZE_NOTES],
		[pizza.BARS, pizza.BARS_NOTES],
		[pizza.BAR_STYLE, pizza.BAR_STYLE_NOTES],
		[pizza.BARS_CONST, pizza.BARS_CONST_NOTES],
		[pizza.BARS_UPDATE, pizza.BARS_UPDATE_NOTES]
	] as const;
	for (const [code, notes] of pairs) expect(() => annotate(code, notes)).not.toThrow();
});

test('the finished file holds every step', () => {
	for (const part of [
		pizza.SLIDER,
		pizza.PIZZA_CONST,
		pizza.ROUND_LINE,
		'id="bigPizza"',
		'bigPizza.style.height',
		pizza.BAR_STYLE.split('\n')[1],
		'oneBar.style.width'
	]) {
		expect(pizza.FINISHED).toContain(part);
	}
});

test('the finished explorable works: the slider moves the numbers, the pizza, the bar and the verdict', async () => {
	const { parseHTML } = await import('linkedom');
	const { document, window } = parseHTML(pizza.FINISHED);
	new Function('document', document.querySelector('script')!.textContent!)(document);
	const slider = document.getElementById('size') as HTMLInputElement;
	const drag = (to: number) => {
		slider.value = String(to);
		slider.dispatchEvent(new window.Event('input'));
		return {
			area: document.getElementById('area')!.textContent,
			pizza: document.getElementById('bigPizza')!.style.width,
			bar: Math.round(Number.parseFloat(document.getElementById('oneBar')!.style.width)),
			verdict: document.getElementById('verdict')!.textContent
		};
	};
	expect(drag(14)).toEqual({ area: '154', pizza: '140px', bar: 154, verdict: 'Two pizzas win!' });
	expect(drag(15)).toEqual({ area: '177', pizza: '150px', bar: 177, verdict: 'One pizza wins!' });
	expect(drag(16)).toMatchObject({ area: '201', verdict: 'One pizza wins!' });
});
