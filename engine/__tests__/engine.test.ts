/// <reference types="node" />
// ↑ Expo's TypeScript settings leave out Node's types; tests run in Node, so they need them.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import deckJson from '../../content/challenges.v3.en.json';
import {
  bingoLines,
  complete,
  completedLines,
  drawableNumbers,
  flip,
  flipStatus,
  harderStars,
  isFullBoard,
  isStar,
  jokersLeft,
  lineKey,
  luckyFill,
  moveStar,
  newCells,
  numberProblems,
  numbersReady,
  openStar,
  skip,
  skipsLeft,
  swapNumber,
  type Cell,
} from '../board';
import { cellChallenge, challengeFor, gamePool, maskForTypes, optionalTypesInMask, poolSize, typesInMask } from '../deck';
import { ALPHABET, decodeGameCode, encodeGameCode, extractCode, gameLink, MAX_SEED, normalizeCode } from '../gameCode';
import { seededRng } from '../random';
import type { Deck, GameConfig } from '../types';
import { checkWitnessPin, checkWitnessQr, drawPin, isValidPin, PIN_DIVISOR, witnessQrPayload } from '../witness';
import { writtenChallenge } from '../written';

const deck = deckJson as Deck;

const config: GameConfig = {
  deckVersion: deck.version,
  language: 'en',
  size: 4,
  openLimit: 3,
  cooldownMin: 5,
  skips: 3,
  starSquares: 1,
  typeMask: maskForTypes(deck, ['social', 'strangers', 'undercover']),
  seed: 123_456,
};

describe('challenge file', () => {
  it('has unique permanent ids, known types and short keywords', () => {
    const ids = new Set(deck.challenges.map((c) => c.id));
    assert.equal(ids.size, deck.challenges.length);
    const types = new Set(deck.types.map((t) => t.id));
    for (const c of deck.challenges) {
      assert.ok(types.has(c.type), `${c.id} has unknown type ${c.type}`);
      assert.ok(c.keyword.length <= 11, `${c.id} keyword too long`);
      assert.ok(c.text.length > 0);
      assert.ok([1, 2, 3].includes(c.stars), `${c.id} needs 1 to 3 stars`);
    }
  });

  it('fits in a game code (at most 6 types, version below 64)', () => {
    assert.ok(deck.types.length <= 6);
    assert.ok(deck.version < 64);
  });

  it('fills a 5x5 board with only the always-on types', () => {
    const always = deck.types.filter((t) => t.alwaysOn).map((t) => t.id);
    assert.ok(always.length > 0);
    assert.ok(poolSize(deck, maskForTypes(deck, always)) >= 25);
  });

  it('leaves the always-on types out of the optional types a game has on', () => {
    assert.deepEqual(optionalTypesInMask(deck, maskForTypes(deck, ['social', 'strangers', 'undercover'])), ['social']);
    assert.deepEqual(optionalTypesInMask(deck, maskForTypes(deck, ['strangers', 'undercover'])), []);
  });
});

describe('game code', () => {
  it('round-trips every setting', () => {
    const code = encodeGameCode(config);
    assert.match(code, /^[0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z]{3}$/);
    const back = decodeGameCode(code);
    assert.ok(back.ok);
    if (back.ok) assert.deepEqual(back.config, config);
  });

  it('round-trips the extremes', () => {
    for (const c of [
      { ...config, size: 3 as const, openLimit: 1, cooldownMin: 0, skips: 0, starSquares: 1, typeMask: 1, seed: 0 },
      { ...config, size: 5 as const, openLimit: 5, cooldownMin: 15, skips: 5, starSquares: 5, typeMask: 63, seed: MAX_SEED },
      { ...config, openLimit: 0 },
    ]) {
      const back = decodeGameCode(encodeGameCode(c));
      assert.ok(back.ok);
      if (back.ok) assert.deepEqual(back.config, c);
    }
  });

  it('round-trips every mix of skips and star squares', () => {
    for (let skips = 0; skips <= 5; skips++) {
      for (let starSquares = 1; starSquares <= 5; starSquares++) {
        const back = decodeGameCode(encodeGameCode({ ...config, skips, starSquares }));
        assert.ok(back.ok);
        if (back.ok) assert.deepEqual([back.config.skips, back.config.starSquares], [skips, starSquares]);
      }
    }
    assert.throws(() => encodeGameCode({ ...config, skips: 6 }));
    assert.throws(() => encodeGameCode({ ...config, starSquares: 0 }));
  });

  it('reads lower case, no dashes, look-alike letters and full links', () => {
    const code = encodeGameCode(config);
    const plain = code.replace(/-/g, '');
    assert.ok(decodeGameCode(plain.toLowerCase()).ok);
    assert.ok(decodeGameCode(gameLink('https://example.github.io/party-bingo', code)).ok);
    assert.equal(extractCode('https://x.io/party-bingo/#g=AB12-CD34-EF'), 'AB12-CD34-EF');
    assert.equal(normalizeCode('o1l-i'), '0111');
  });

  it('catches every single mistyped character', () => {
    const raw = encodeGameCode(config).replace(/-/g, '');
    for (let i = 0; i < raw.length; i++) {
      for (const ch of ALPHABET) {
        if (ch === raw[i]) continue;
        const typo = raw.slice(0, i) + ch + raw.slice(i + 1);
        const r = decodeGameCode(typo);
        // A typo may only "work" if it is caught as a wrong checksum or bad settings.
        assert.ok(!r.ok, `typo ${typo} decoded as a game`);
      }
    }
  });

  it('catches swapped neighbours', () => {
    const raw = encodeGameCode(config).replace(/-/g, '');
    for (let i = 0; i < raw.length - 1; i++) {
      if (raw[i] === raw[i + 1]) continue;
      const swapped = raw.slice(0, i) + raw[i + 1] + raw[i] + raw.slice(i + 2);
      assert.equal(decodeGameCode(swapped).ok, false, `swap at ${i}`);
    }
  });

  it('rejects wrong length and unknown characters', () => {
    assert.deepEqual(decodeGameCode('ABC'), { ok: false, error: 'length' });
    assert.deepEqual(decodeGameCode('7K2F-QX9M-4T'), { ok: false, error: 'length' }, 'codes from before skips');
    assert.deepEqual(decodeGameCode('UUUU-UUUU-UUU'), { ok: false, error: 'characters' });
  });

  it('builds the link with the code after #', () => {
    assert.equal(gameLink('https://a.io/party-bingo', 'X'), 'https://a.io/party-bingo/#g=X');
    assert.equal(gameLink('https://a.io/party-bingo/', 'X'), 'https://a.io/party-bingo/#g=X');
  });
});

describe('game pool', () => {
  it('only holds switched-on types', () => {
    const pool = gamePool(deck, config);
    const on = new Set(typesInMask(deck, config.typeMask));
    assert.equal(pool.length, poolSize(deck, config.typeMask));
    assert.ok(pool.every((c) => on.has(c.type)));
    assert.ok(!on.has('drinks'));
  });

  it('is the same on every phone for the same code, and different for another seed', () => {
    const a = gamePool(deck, config).map((c) => c.id);
    const decoded = decodeGameCode(encodeGameCode(config));
    assert.ok(decoded.ok);
    const b = decoded.ok ? gamePool(deck, decoded.config).map((c) => c.id) : [];
    assert.deepEqual(a, b);
    const other = gamePool(deck, { ...config, seed: 654_321 }).map((c) => c.id);
    assert.notDeepEqual(a, other);
  });

  it('maps number n to the n-th challenge', () => {
    const pool = gamePool(deck, config);
    assert.equal(challengeFor(pool, 1), pool[0]);
    assert.equal(challengeFor(pool, pool.length), pool[pool.length - 1]);
    assert.equal(challengeFor(pool, 0), undefined);
    assert.equal(challengeFor(pool, pool.length + 1), undefined);
  });
});

describe('picking numbers', () => {
  it('flags empty, out-of-range and duplicate squares', () => {
    assert.deepEqual(numberProblems([1, null, 99, 4, 4], 50), [null, 'empty', 'range', 'duplicate', 'duplicate']);
    assert.equal(numbersReady([1, 2, 3], 3), true);
  });

  it('lucky fill only fills empty squares, with unused numbers', () => {
    const filled = luckyFill([5, null, null, 7, null], 9, seededRng(1));
    assert.equal(filled[0], 5);
    assert.equal(filled[3], 7);
    assert.ok(numbersReady(filled, 9));
  });
});

describe('star squares', () => {
  const rules = { openLimit: 2, cooldownMin: 5 };
  const written = writtenChallenge('Bow to three people', 'big bow', 'Anna')!;

  it('count as filled and are left alone by lucky fill', () => {
    assert.deepEqual(numberProblems(['star', 'star', null], 9), [null, null, 'empty']);
    const filled = luckyFill(['star', null, 2], 9, seededRng(1));
    assert.equal(filled[0], 'star');
    assert.ok(numbersReady(filled, 9));
  });

  it('move from the row onto the board, around it and off again', () => {
    assert.deepEqual(moveStar([1, null, 3], null, 0, 1), ['star', null, 3]);
    assert.deepEqual(moveStar(['star', null, 3], 0, 2, 1), [null, null, 'star']);
    assert.deepEqual(moveStar(['star', null, 3], 0, null, 1), [null, null, 3]);
  });

  it('never go over the limit or on top of each other', () => {
    assert.equal(moveStar(['star', null, 3], null, 1, 1), null);
    assert.equal(moveStar(['star', 'star', 3], 0, 1, 2), null);
    assert.equal(moveStar(['star', null, 3], null, 0, 2), null);
    assert.equal(moveStar(['star', null, 3], 0, 0, 2), null);
  });

  it('open only with a written challenge, and that counts as a flip', () => {
    const start = newCells(['star', 2, 3]);
    assert.ok(isStar(start[0]));
    assert.equal(flip(start, 0, rules, 0, 0), null, 'a plain flip');
    assert.equal(openStar(start, 1, written, rules, 0, 0), null, 'not a star');
    const r = openStar(start, 0, written, rules, 0, 1000)!;
    assert.deepEqual(r.cells[0], { n: null, written, state: 'open', openedAt: 1000 });
    assert.equal(r.cooldownEnd, 1000 + 5 * 60_000);
    assert.equal(isStar(r.cells[0]), false);
    assert.equal(openStar(newCells(['star', 'star']), 0, written, rules, 5000, 1000), null, 'cooldown');
    assert.equal(complete(r.cells, 0, '1234', 2000)![0].state, 'done');
  });

  it('show the written challenge', () => {
    const pool = gamePool(deck, config);
    assert.equal(cellChallenge(pool, newCells(['star'])[0]), undefined);
    assert.equal(cellChallenge(pool, newCells([4])[0]), pool[3]);
    assert.deepEqual(cellChallenge(pool, { n: null, written, state: 'open' }), {
      type: 'written',
      stars: 0,
      text: 'Bow to three people',
      keyword: 'BIG BOW',
      author: 'Anna',
    });
  });

  it('tidy up what the writer typed', () => {
    assert.equal(writtenChallenge('  \n '), null);
    assert.deepEqual(writtenChallenge(' Sing\n a  song ', ' ', ' '), { text: 'Sing a song', keyword: 'CUSTOM' });
    const long = writtenChallenge('x'.repeat(500), 'abcdefghijklmnop', 'y'.repeat(50))!;
    assert.deepEqual([long.text.length, long.keyword.length, long.author!.length], [140, 11, 14]);
  });
});

describe('skips', () => {
  const pool = gamePool(deck, config);
  const numberWith = (stars: number, not: number[] = []) => pool.findIndex((c, i) => c.stars === stars && !not.includes(i + 1)) + 1;
  const board = (n: number): Cell[] => [{ n, state: 'open' }, ...newCells([numberWith(2, [n]), numberWith(3, [n])])];
  const rng = seededRng(5);

  it('counts down from the number allowed', () => {
    assert.equal(skipsLeft(3, 1), 2);
    assert.equal(skipsLeft(0, 0), 0);
  });

  it('harder draws exactly one star more', () => {
    for (const stars of [1, 2]) {
      const cells = board(numberWith(stars));
      for (let i = 0; i < 40; i++) {
        const next = skip(cells, 0, 'harder', pool, [], 7, rng)!;
        assert.equal(pool[next[0].n! - 1].stars, stars + 1);
        assert.deepEqual([next[0].state, next[0].openedAt], ['open', 7]);
        assert.ok(!cells.some((c) => c.n === next[0].n));
      }
    }
  });

  it('nothing is harder than 3 stars or a written challenge', () => {
    assert.equal(skip(board(numberWith(3)), 0, 'harder', pool, [], 0, rng), null);
    const cells: Cell[] = [{ n: null, written: { keyword: 'A', text: 'B' }, state: 'open' }];
    assert.equal(harderStars(cells[0], pool), null);
    assert.equal(skip(cells, 0, 'harder', pool, [], 0, rng), null);
    assert.ok(skip(cells, 0, 'random', pool, [], 0, rng)![0].n);
  });

  it('never draws a number that is on the board or was dropped before', () => {
    const cells = board(numberWith(1));
    const keep = pool.length;
    const dropped = pool.map((_, i) => i + 1).filter((n) => n !== keep && !cells.some((c) => c.n === n));
    assert.deepEqual(drawableNumbers(cells, pool, dropped), [keep]);
    assert.equal(skip(cells, 0, 'random', pool, dropped, 0, rng)![0].n, keep);
    assert.equal(skip(cells, 0, 'random', pool, [...dropped, keep], 0, rng), null);
  });

  it('can be replaced by a written challenge, which leaves nothing of the old one', () => {
    const written = { keyword: 'SING', text: 'Sing a song' };
    const next = skip(board(5), 0, written, pool, [], 9, rng)!;
    assert.deepEqual(next[0], { n: null, written, state: 'open', openedAt: 9 });
    const back = skip(next, 0, 'random', pool, [], 10, rng)!;
    assert.equal(back[0].written, undefined);
  });

  it('only works on open squares', () => {
    assert.equal(skip(board(5), 1, 'random', pool, [], 0, rng), null);
  });
});

describe('flipping', () => {
  const rules = { openLimit: 2, cooldownMin: 5 };
  const start = newCells([1, 2, 3, 4, 5, 6, 7, 8, 9]);

  it('starts a cooldown after each flip', () => {
    const r = flip(start, 0, rules, 0, 1000)!;
    assert.equal(r.cells[0].state, 'open');
    assert.equal(r.cooldownEnd, 1000 + 5 * 60_000);
    assert.deepEqual(flipStatus(r.cells, rules, r.cooldownEnd, 2000), { kind: 'cooldown', msLeft: r.cooldownEnd - 2000 });
    assert.equal(flip(r.cells, 1, rules, r.cooldownEnd, 2000), null);
  });

  it('stops at the open limit until one is done', () => {
    let s = flip(start, 0, rules, 0, 0)!;
    s = flip(s.cells, 1, rules, s.cooldownEnd, s.cooldownEnd)!;
    const later = s.cooldownEnd + 1;
    assert.equal(flipStatus(s.cells, rules, s.cooldownEnd, later).kind, 'limit');
    const cells = complete(s.cells, 0, '1234', later)!;
    assert.equal(cells[0].confirmedBy, '1234');
    assert.equal(flipStatus(cells, rules, s.cooldownEnd, later).kind, 'ready');
  });

  it('only completes open squares', () => {
    assert.equal(complete(start, 0, '1', 0), null);
  });

  it('open limit 0 means no limit', () => {
    const free = { openLimit: 0, cooldownMin: 0 };
    let cells = start;
    for (let i = 0; i < 9; i++) cells = flip(cells, i, free, 0, 0)!.cells;
    assert.ok(cells.every((c) => c.state === 'open'));
  });

  it('cooldown 0 lets you flip straight away', () => {
    const r = flip(start, 0, { openLimit: 3, cooldownMin: 0 }, 0, 500)!;
    assert.equal(flipStatus(r.cells, { openLimit: 3, cooldownMin: 0 }, r.cooldownEnd, 500).kind, 'ready');
  });
});

describe('bingo', () => {
  it('has rows, columns and two diagonals', () => {
    assert.equal(bingoLines(3).length, 8);
    assert.equal(bingoLines(5).length, 12);
    assert.deepEqual(bingoLines(3)[6], [0, 4, 8]);
    assert.deepEqual(bingoLines(3)[7], [2, 4, 6]);
  });

  it('finds completed lines and a full board', () => {
    const cells = newCells([1, 2, 3, 4, 5, 6, 7, 8, 9]).map(
      (c, i) => ({ ...c, state: [0, 4, 8].includes(i) ? 'done' : 'hidden' }) as const,
    );
    assert.deepEqual(completedLines(cells, 3), [[0, 4, 8]]);
    assert.equal(isFullBoard(cells), false);
    assert.equal(isFullBoard(cells.map((c) => ({ ...c, state: 'done' as const }))), true);
  });
});

describe('jokers', () => {
  const done = (cells: ReturnType<typeof newCells>, idx: number[]) =>
    cells.map((c, i) => (idx.includes(i) ? { ...c, state: 'done' as const } : c));

  it('earns one joker per completed line', () => {
    const cells = done(newCells([1, 2, 3, 4, 5, 6, 7, 8, 9]), [0, 1, 2, 4, 8]);
    assert.equal(jokersLeft(cells, 3, 0), 2);
    assert.equal(jokersLeft(cells, 3, 2), 0);
    assert.deepEqual(completedLines(cells, 3).map(lineKey), ['0-1-2', '0-4-8']);
  });

  it('swaps an open square to an unused number in range', () => {
    const cells = flip(newCells([1, 2, 3, 4]), 0, { openLimit: 2, cooldownMin: 0 }, 0, 0)!.cells;
    assert.equal(swapNumber(cells, 0, 3, 20, 5), null, 'already on the board');
    assert.equal(swapNumber(cells, 0, 21, 20, 5), null, 'out of range');
    assert.equal(swapNumber(cells, 1, 9, 20, 5), null, 'not open');
    const swapped = swapNumber(cells, 0, 9, 20, 5)!;
    assert.deepEqual(swapped[0], { n: 9, state: 'open', openedAt: 5 });
  });
});

describe('witness PIN', () => {
  it('draws valid PINs, about 1 in 50 of all PINs are valid', () => {
    const rng = seededRng(7);
    for (let i = 0; i < 20; i++) assert.ok(isValidPin(config, drawPin(config, rng)));
    let valid = 0;
    for (let p = 0; p < 10_000; p++) if (isValidPin(config, String(p).padStart(4, '0'))) valid++;
    assert.ok(valid > 10_000 / PIN_DIVISOR / 2 && valid < (10_000 / PIN_DIVISOR) * 2, `valid PINs: ${valid}`);
  });

  it('valid PINs depend on the game', () => {
    const pin = drawPin(config, seededRng(3));
    let stillValid = 0;
    for (let seed = 0; seed < 200; seed++) if (isValidPin({ ...config, seed }, pin)) stillValid++;
    assert.ok(stillValid < 20);
  });

  it('refuses your own PIN and wrong PINs', () => {
    const own = drawPin(config, seededRng(1));
    const friend = drawPin(config, seededRng(2), own);
    assert.equal(checkWitnessPin(config, own, own), 'own');
    assert.equal(checkWitnessPin(config, friend, own), 'ok');
    assert.equal(checkWitnessPin(config, 'abcd', own), 'invalid');
  });

  it('new PIN avoids the old one', () => {
    const own = drawPin(config, seededRng(1));
    assert.notEqual(drawPin(config, seededRng(1), own), own);
  });
});

describe('witness QR', () => {
  const own = drawPin(config, seededRng(1));
  const friend = drawPin(config, seededRng(2), own);

  it("accepts a friend's code, and it stays the same", () => {
    const payload = witnessQrPayload(config, friend);
    assert.equal(witnessQrPayload(config, friend), payload);
    assert.deepEqual(checkWitnessQr(config, payload, own), { ok: true, pin: friend });
  });

  it('rejects your own code, another game and random QR codes', () => {
    assert.deepEqual(checkWitnessQr(config, witnessQrPayload(config, own), own), { ok: false, reason: 'own' });
    const other = witnessQrPayload({ ...config, seed: 1 }, friend);
    assert.deepEqual(checkWitnessQr(config, other, own), { ok: false, reason: 'otherGame' });
    assert.deepEqual(checkWitnessQr(config, 'https://example.com', own), { ok: false, reason: 'notWitness' });
  });

  it('rejects a tampered PIN', () => {
    const payload = witnessQrPayload(config, friend).split('.');
    payload[1] = own === '0000' ? '0001' : '0000';
    assert.equal(checkWitnessQr(config, payload.join('.'), own).ok, false);
  });
});
