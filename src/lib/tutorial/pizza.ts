import type { Note } from './annotate.ts';

// the tutorial's explorable, step by step; each page is what index.html holds after that step

const indent = (code: string, by = '    ') =>
	code
		.split('\n')
		.map((line) => (line ? by + line : line))
		.join('\n');

const page = (body: string, style = '') => `<!DOCTYPE html>
<html>
  <head>
    <title>Pizza math</title>${style ? `\n${indent(style)}` : ''}
  </head>
  <body>
${indent(body)}
  </body>
</html>`;

// step 2: a webpage

export const BOILERPLATE = page('<p>I love pizza!</p>');
export const BOILERPLATE_NOTES: Note[] = [
	{
		label: '<html>',
		closing: '</html>',
		text: 'Contains everything on your page.',
		marks: ['<html>', '</html>']
	},
	{
		label: '<!DOCTYPE html>',
		text: 'Marks this file as a modern HTML page. It always goes on the first line, and you won’t need to change it.',
		marks: ['<!DOCTYPE html>']
	},
	{
		label: '<head>',
		closing: '</head>',
		text: 'Contains information about the page that isn’t shown on it, like the title.',
		marks: ['<head>', '</head>']
	},
	{
		label: '<title>',
		closing: '</title>',
		text: 'Sets the name shown on the browser tab. Try changing “Pizza math”, then save and refresh to see the tab change.',
		marks: ['<title>', '</title>']
	},
	{
		label: '<body>',
		closing: '</body>',
		text: 'Contains everything that is shown on the page.',
		marks: ['<body>', '</body>']
	},
	{
		label: '<p>',
		closing: '</p>',
		text: 'A paragraph of text. Try changing “I love pizza!” to something else.',
		marks: ['<p>', '</p>']
	}
];

// step 3: text and inputs

export const REPLACED_LINE = '<p>I love pizza!</p>';
export const HEADING = '<h1>I love big pizza!</h1>';
export const TWO_LINES = '<p>I love pizza!</p>\n<p>You love pizza too!</p>';

export const SLIDER = '<input type="range" id="size" min="6" max="20" value="10">';
export const SLIDER_NOTES: Note[] = [
	{
		label: '<input>',
		text: 'Creates an element people can interact with, like a text box, a checkbox or a slider. It has no closing tag.',
		marks: ['<input']
	},
	{
		label: 'type="range"',
		text: 'Sets what kind of input this is. "range" makes a slider. Try "color" or "checkbox" to see other kinds, then change it back.',
		marks: ['type="range"']
	},
	{
		label: 'id="size"',
		text: 'Gives the slider a name, "size", so we can refer to it in the JavaScript later. Each id can only be used once on a page.',
		marks: ['id="size"']
	},
	{
		label: 'min="6"',
		text: 'The lowest value of the slider: 6, for a 6-inch pizza.',
		marks: ['min="6"']
	},
	{
		label: 'max="20"',
		text: 'The highest value of the slider: 20, for a 20-inch pizza. Try 30 for a bigger pizza.',
		marks: ['max="20"']
	},
	{
		label: 'value="10"',
		text: 'The value of the slider when the page loads: 10, for a 10-inch pizza.',
		marks: ['value="10"']
	}
];

export const WITH_SLIDER = page(`${HEADING}\n${SLIDER}`);

export const READOUT = `<p>Diameter: <span id="sizeLabel">10</span> inches</p>
<p>Area: <span id="area">79</span> square inches</p>`;
export const READOUT_NOTES: Note[] = [
	{
		label: '<span>',
		closing: '</span>',
		text: 'Specifies a section of the text. It’s just a container, and doesn’t change how the text looks.',
		marks: ['<span', '</span>', '<span', '</span>']
	},
	{
		label: 'id="sizeLabel"',
		text: 'Lets us refer to this span in the JavaScript later.',
		marks: ['id="sizeLabel"']
	},
	{
		label: 'id="area"',
		text: 'Lets us refer to this span in the JavaScript later.',
		marks: ['id="area"']
	}
];

const BODY = `${HEADING}\n${SLIDER}\n${READOUT}`;

// step 4: JavaScript (step 5 adds the pizza lines)

export const PIZZA_CONST = 'const bigPizza = document.getElementById("bigPizza");';
export const PIZZA_SIZE = `bigPizza.style.width = slider.value * 10 + "px";
bigPizza.style.height = slider.value * 10 + "px";`;

export const BARS_CONST = `const oneBar = document.getElementById("oneBar");
const verdict = document.getElementById("verdict");
const twoArea = 2 * Math.PI * 5 * 5;`;
export const BARS_UPDATE = `const oneArea = Math.PI * radius * radius;
oneBar.style.width = oneArea + "px";
if (oneArea > twoArea) {
  verdict.textContent = "One pizza wins!";
} else {
  verdict.textContent = "Two pizzas win!";
}`;

/** 0: the numbers follow the slider (step 4), 1: so does the pizza (step 5), 2: so do the bars and verdict (step 6) */
const script = (step: 0 | 1 | 2) => {
	const consts = [step >= 1 && PIZZA_CONST, step >= 2 && BARS_CONST].filter(Boolean).join('\n');
	const updates = [step >= 1 && PIZZA_SIZE, step >= 2 && BARS_UPDATE].filter(Boolean).join('\n');
	return `<script>
  const slider = document.getElementById("size");
  const sizeLabel = document.getElementById("sizeLabel");
  const area = document.getElementById("area");${consts ? `\n${indent(consts, '  ')}` : ''}

  slider.addEventListener("input", () => {
    const radius = slider.value / 2;
    sizeLabel.textContent = slider.value;
    area.textContent = Math.round(Math.PI * radius * radius);${updates ? `\n${indent(updates)}` : ''}
  });
</script>`;
};

export const SCRIPT = script(0);
export const SCRIPT_NOTES: Note[] = [
	{
		label: '<script>',
		closing: '</script>',
		text: 'Specifies that everything in this block is JavaScript. JavaScript is what makes the page react and do things.',
		marks: ['<script>', '</script>']
	},
	{
		label: 'const',
		text: 'Creates a variable that can’t be changed. Since this is a reference to an element on the page, we won’t need to change it, and we can use this variable to refer to the element.',
		marks: ['const', 'const', 'const']
	},
	{
		label: 'const radius',
		text: 'Creates a variable for the radius, which is half the slider’s value. It’s made again every time the slider moves.',
		marks: ['const radius']
	},
	{
		label: 'document.getElementById',
		text: 'Gets the element on the page that has this id.',
		marks: ['document.getElementById', 'document.getElementById', 'document.getElementById']
	},
	{
		label: 'addEventListener("input", …)',
		text: 'Runs the code between { and } every time the slider’s value changes. "input" is the event that happens while the slider is dragged.',
		marks: ['addEventListener("input"']
	},
	{
		label: 'slider.value',
		text: 'The slider’s current value, like 10 or 16.',
		marks: ['slider.value', 'slider.value']
	},
	{
		label: '.textContent',
		text: 'The text inside an element. Setting it with = replaces that text on the page.',
		marks: ['.textContent', '.textContent']
	},
	{
		label: 'Math.PI * radius * radius',
		text: 'The area of a circle: π × radius × radius. Math.PI is π, about 3.14.',
		marks: ['Math.PI * radius * radius']
	},
	{
		label: 'Math.round',
		text: 'Rounds to the nearest whole number, so the page shows 79 instead of 78.53981633974483.',
		marks: ['Math.round']
	}
];
export const WITH_SCRIPT = page(`${BODY}\n\n${SCRIPT}`);

// step 5: draw the pizzas, square first, then round

export const PIZZAS = `<p>One pizza:</p>
<div class="pizza" id="bigPizza"></div>
<p>Two 10-inch pizzas (157 square inches):</p>
<div class="pizza"></div>
<div class="pizza"></div>`;
export const PIZZAS_NOTES: Note[] = [
	{
		label: '<div>',
		closing: '</div>',
		text: 'A container with nothing in it. It shows up once CSS gives it a size and a color.',
		marks: ['<div', '</div>', '<div', '</div>', '<div', '</div>']
	},
	{
		label: 'class="pizza"',
		text: 'Gives the element a class, "pizza", so CSS can style it. Unlike an id, many elements can share a class.',
		marks: ['class="pizza"', 'class="pizza"', 'class="pizza"']
	},
	{
		label: 'id="bigPizza"',
		text: 'Lets us refer to this pizza in the JavaScript later. Only this pizza needs one, because it’s the one the slider resizes.',
		marks: ['id="bigPizza"']
	}
];

export const ROUND_LINE = 'border-radius: 50%;';
export const BAR_STYLE = `.bar {
  height: 30px;
  background: #c8742c;
  border-radius: 15px;
}`;
const style = (round: boolean, bars = false) => `<style>
  .pizza {
    display: inline-block;
    width: 100px;
    height: 100px;
    background: #f6c945;
    border: 8px solid #c8742c;${round ? `\n    ${ROUND_LINE}` : ''}
  }${bars ? `\n${indent(BAR_STYLE, '  ')}` : ''}
</style>`;
export const SQUARE_STYLE = style(false);
export const STYLE_NOTES: Note[] = [
	{
		label: '<style>',
		closing: '</style>',
		text: 'Specifies that everything in this block is CSS. CSS controls how the page looks: sizes, colors and shapes.',
		marks: ['<style>', '</style>']
	},
	{
		label: '.pizza { … }',
		text: 'Selects every element with class="pizza". The rules between { and } apply to all of them.',
		marks: ['.pizza {']
	},
	{
		label: 'display: inline-block',
		text: 'Places the pizzas side by side. Without it, each one takes up a whole line.',
		marks: ['display: inline-block;']
	},
	{
		label: 'width / height',
		text: 'The size of the box in pixels. We use 10 pixels per inch, so 100px is a 10-inch pizza.',
		marks: ['width: 100px;', 'height: 100px;']
	},
	{
		label: 'background',
		text: 'The color inside the box: the cheese. #f6c945 is a color code. Try "tomato" for a different color.',
		marks: ['background: #f6c945;']
	},
	{
		label: 'border',
		text: 'An 8-pixel brown line around the edge: the crust.',
		marks: ['border: 8px solid #c8742c;']
	}
];
export const SQUARES = page(`${BODY}\n${PIZZAS}\n\n${SCRIPT}`, SQUARE_STYLE);

export const ROUND_NOTES: Note[] = [
	{
		label: 'border-radius',
		text: 'Rounds the box’s corners. At 50%, the square becomes a circle. Try 20% to see a rounded square.',
		marks: [ROUND_LINE]
	}
];
export const ROUNDED = page(`${BODY}\n${PIZZAS}\n\n${SCRIPT}`, style(true));

export const PIZZA_SIZE_NOTES: Note[] = [
	{
		label: '.style',
		text: 'Sets the element’s CSS from JavaScript.',
		marks: ['.style', '.style']
	},
	{
		label: 'slider.value * 10',
		text: 'Converts inches to pixels at 10 pixels per inch, so a 16-inch pizza is 160 pixels wide.',
		marks: ['slider.value * 10', 'slider.value * 10']
	},
	{
		label: '+ "px"',
		text: 'Adds the unit. CSS sizes need a unit like px, or the browser ignores them.',
		marks: ['+ "px"', '+ "px"']
	}
];

export const GROWING = page(`${BODY}\n${PIZZAS}\n\n${script(1)}`, style(true));

// step 6: compare the areas with bars, and say who wins

export const BARS = `<p>Area of one pizza:</p>
<div class="bar" id="oneBar" style="width: 79px"></div>
<p>Area of two 10-inch pizzas:</p>
<div class="bar" style="width: 157px"></div>
<h2 id="verdict">Two pizzas win!</h2>`;
export const BARS_NOTES: Note[] = [
	{
		label: 'style="width: 79px"',
		text: 'Sets CSS directly on this element. The bar is 1 pixel wide per square inch, so 79px is the area of a 10-inch pizza.',
		marks: ['style="width: 79px"']
	},
	{
		label: 'style="width: 157px"',
		text: 'The area of two 10-inch pizzas: about 157 square inches. This bar doesn’t change.',
		marks: ['style="width: 157px"']
	},
	{
		label: 'id="verdict"',
		text: 'Lets us refer to this heading in the JavaScript later, to change who wins.',
		marks: ['id="verdict"']
	}
];
export const BAR_STYLE_NOTES: Note[] = [
	{
		label: 'height: 30px',
		text: 'All the bars are 30 pixels tall, so only their lengths differ.',
		marks: ['height: 30px;']
	},
	{
		label: 'border-radius: 15px',
		text: 'Rounds the ends. 15px is half the height, so the ends become half circles.',
		marks: ['border-radius: 15px;']
	}
];
export const BARS_CONST_NOTES: Note[] = [
	{
		label: '2 * Math.PI * 5 * 5',
		text: 'The area of two 10-inch pizzas, which have a 5-inch radius. It doesn’t change, so it’s calculated once, outside the event listener.',
		marks: ['2 * Math.PI * 5 * 5']
	}
];
export const BARS_UPDATE_NOTES: Note[] = [
	{
		label: 'oneArea + "px"',
		text: 'Sets the bar’s width to the pizza’s area, at 1 pixel per square inch.',
		marks: ['oneArea + "px"']
	},
	{
		label: 'if (…) { … }',
		text: 'Runs the code in the first { } only if the condition in ( ) is true.',
		marks: ['if']
	},
	{
		label: '>',
		text: 'Greater than.',
		marks: ['>']
	},
	{
		label: 'else { … }',
		text: 'Runs the code in these { } if the condition is false.',
		marks: ['else']
	}
];

export const FINISHED = page(`${BODY}\n${PIZZAS}\n${BARS}\n\n${script(2)}`, style(true, true));

/** the pages the tutorial shows running, by the name in their address (src/routes/(platform)/tutorial/preview) */
export const PREVIEWS = {
	boilerplate: BOILERPLATE,
	slider: WITH_SLIDER,
	script: WITH_SCRIPT,
	squares: SQUARES,
	rounded: ROUNDED,
	growing: GROWING,
	finished: FINISHED
};
export type PreviewName = keyof typeof PREVIEWS;
