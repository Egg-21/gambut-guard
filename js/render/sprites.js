/** All original sprites of the map and the interface, written as text grids (see pixel-art.js). */
import { createSprite, spriteToCanvas } from './pixel-art.js';

const TREE_PALETTE = { o: '#0F2A12', H: '#66BB4A', G: '#2E7D32', S: '#1B4D1F', t: '#6B4226' };
export const TREE_LARGE = createSprite(['..ooo..', '.oHHGo.', 'oHHGGSo', 'oHGGGSo', 'oGGGSSo', '.oSSSo.', '...t...'], TREE_PALETTE);
export const TREE_SMALL = createSprite(['.ooo.', 'oHGGo', 'oGGSo', 'oGSSo', '.ooo.', '..t..'], TREE_PALETTE);
export const OIL_PALM_TREE = createSprite(
  ['.olLlo.', 'olLLLlo', 'oL.t.Lo', 'o..t..o', '...t...', '...t...'],
  { o: '#2E4A12', l: '#8BC34A', L: '#C5E1A5', t: '#6B4A2A' },
);

const FLAME_PALETTE = { o: '#8B1A00', r: '#C42A00', O: '#FF6A00', b: '#FF9A00', y: '#FFC400', w: '#FFF1A8' };
/** 7×8 pixels: the bottom 5 rows sit on the cell, the top 3 lick into the cell above. 4 animation frames. */
export const FLAME_FRAMES = [
  ['...o...', '..oro..', '..orOo.', '.orObro', '.rbyOro', 'orbyybo', 'rOywwyO', 'rOywwyO'],
  ['..o....', '.oro...', '.orOo..', '.rObro.', 'orbybOo', 'rObyybo', 'rOywwyO', 'rOywwyO'],
  ['....o..', '...oro.', '..oOro.', '.orbOro', 'oObybro', 'obyybOr', 'Oywwyor', 'Oywwyor'],
  ['.......', '...o...', '..oro..', '.orObo.', '.rbybro', 'orbyybo', 'rOywwyO', 'rOywwyO'],
].map((rows) => spriteToCanvas(createSprite(rows, FLAME_PALETTE)));

const TRUCK_ROWS = ['.....kbrk.......', '.kkkkkkkkkkk....', '.kwwwwwwwwwk....', '.kwkwkwkwkwkkkk.', '.kRRRRRRRRRkLLk.',
  '.kRRRRRRRRRkLLRk', '.kYYYYYYYYYYYYRk', '.kRRRRRRRRRRRRRk', '.kkGGkkkkkkGGkkk', '...GG......GG...'];
const TRUCK_PALETTE = { k: '#1A0E08', w: '#F3F3F3', R: '#E53935', L: '#9FD8FF', Y: '#FFD400', G: '#202020', b: '#2F8CFF', r: '#FF2A2A' };
/** Two frames so the siren lights blink blue/red. */
export const FIRE_TRUCK_FRAMES = [
  spriteToCanvas(createSprite(TRUCK_ROWS, TRUCK_PALETTE)),
  spriteToCanvas(createSprite(TRUCK_ROWS, { ...TRUCK_PALETTE, b: '#FF2A2A', r: '#2F8CFF' })),
];

export const SMOULDER_GLOW_DIM = spriteToCanvas(createSprite(['.ooo.', 'orrro', 'orOro', 'orrOo', '.ooo.'], { o: '#5A0A00', r: '#B3260A', O: '#FF6A00' }));
export const SMOULDER_GLOW_HOT = spriteToCanvas(createSprite(['.....', '.yOy.', '.OwO.', '.yOy.', '.....'], { y: '#FFC400', O: '#FF9A00', w: '#FFF1A8' }));

/** Coloured interface icons (12×12 unless noted). */
export const ICON_SPRITES = {
  fire: createSprite(['............', '.....oo.....', '....orro....', '....oOro....', '...oOOOro...', '..oOyyOOro..',
    '.orOyyyOOro.', '.oOyywyyOro.', '.oOywwwyOro.', '.orOywwyOro.', '..orOOOOro..', '...oooooo...'],
  { o: '#8B1A00', r: '#C42A00', O: '#FF6A00', y: '#FFC400', w: '#FFF1A8' }),
  fence: createSprite(['............', '..o...o...o.', '.oWo.oWo.oWo', 'ooWoooWoooWo', 'oWWWWWWWWWWo', 'ooWoooWoooWo',
    '.oWo.oWo.oWo', 'ooWoooWoooWo', 'oWWWWWWWWWWo', 'ooWoooWoooWo', 'dddddddddddd', 'DdDdDDdDdDdD'],
  { o: '#2A1606', W: '#D9A866', d: '#8E6A3A', D: '#6B4A26' }),
  drop: createSprite(['.....oo.....', '.....oo.....', '....oLLo....', '....oLbo....', '...oLbbbo...', '..oLbbbbbo..',
    '..oLbbbbbo..', '.oLbbbbbbbo.', '.oWbbbbbbBo.', '.oWLbbbbBBo.', '..oBBBBBBo..', '...oooooo...'],
  { o: '#0B1E33', b: '#2F7FC1', L: '#7EC8F2', W: '#FFFFFF', B: '#1C4E80' }),
  truck: createSprite(['............', '............', '....obro....', '.ooooooooo..', '.owwwwwwwo..', '.oRRRRRRRoo.',
    '.oRRRRRRRoLo', '.oRRRRRRRRRo', '.oYYYYYYYYYo', '.oRRRRRRRRRo', '.ooKKooooKKo', '...KK....KK.'],
  { o: '#1A0E08', b: '#2F8CFF', r: '#FF2A2A', w: '#F3F3F3', R: '#E53935', L: '#9FD8FF', Y: '#FFD400', K: '#202020' }),
  warning: createSprite(['.....oo.....', '....oyyo....', '....oyyo....', '...oyyyyo...', '...oykkyo...', '..oyykkyyo..',
    '..oyykkyyo..', '.oyyykkyyyo.', '.oyyyyyyyyo.', 'oyyyykkyyyyo', 'oyyyyyyyyyyo', 'oooooooooooo'],
  { o: '#2A1A00', y: '#FFC400', k: '#2A1A00' }),
  lock: createSprite(['..ooooo..', '.oo...oo.', '.o.....o.', '.o.....o.', 'ooooooooo', 'oYYYYYYYo', 'oYYYkYYYo', 'oYYYkYYYo', 'oYYYYYYYo', 'ooooooooo'],
    { o: '#0B0705', Y: '#FFC400', k: '#2A1A00' }),
  smallWarning: createSprite(['...oo...', '..oyyo..', '..okko..', '.oykkyo.', '.oykkyo.', 'oyyyyyyo', 'oyykkyyo', 'oooooooo'],
    { o: '#2A1A00', y: '#FFC400', k: '#2A1A00' }),
  keyboard: createSprite(['............', '............', 'oooooooooooo', 'owwwwwwwwwwo', 'owowowowowwo', 'owwwwwwwwwwo',
    'owwowowowowo', 'owwwwwwwwwwo', 'owwoooooowwo', 'owwwwwwwwwwo', 'oooooooooooo', '............'],
  { o: '#0B0705', w: '#F3E6C8' }),
};

/**
 * 8×8 one-colour icons for buttons. They replace characters the BoldPixels font does not contain
 * (pause, reset, fullscreen, close, keyboard, speaker). '#' is painted in the button's text colour.
 */
export const SINGLE_COLOUR_ICONS = {
  pause: ['........', '.##..##.', '.##..##.', '.##..##.', '.##..##.', '.##..##.', '.##..##.', '........'],
  reset: ['..###.#.', '.#...##.', '#...###.', '#.......', '#......#', '#......#', '.#....#.', '..####..'],
  fullscreen: ['###..###', '#......#', '#......#', '........', '........', '#......#', '#......#', '###..###'],
  close: ['##....##', '###..###', '.######.', '..####..', '..####..', '.######.', '###..###', '##....##'],
  keys: ['........', '########', '#.#.#.##', '########', '##.#.#.#', '########', '#.####.#', '########'],
  speaker: ['...#....', '..##..#.', '####...#', '####.#.#', '####.#.#', '####...#', '..##..#.', '...#....'],
  speakerOff: ['...#....', '..##....', '####.#.#', '####..#.', '####.#.#', '####....', '..##....', '...#....'],
};
