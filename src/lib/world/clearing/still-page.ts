// The page render-town.mjs opens: draws one still into the canvas, by name, and says when it is done.
import { renderClearing } from './render';
import { renderSquare } from './square';
import { renderStream } from './stream';

const params = new URLSearchParams(location.search);
const view = params.get('view') === 'tall' ? 'tall' : 'wide';
const width = Number(params.get('w'));
const height = Number(params.get('h'));
const canvas = document.createElement('canvas');
document.body.append(canvas);
const STILLS = { clearing: renderClearing, square: renderSquare, stream: renderStream } as const;
const name = params.get('still');
const draw = name === 'clearing' || name === 'stream' ? STILLS[name] : STILLS.square;
void draw(canvas, { width, height, view }).then(() => {
	document.body.dataset.ready = '1';
});
