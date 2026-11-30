/* Stress test: N AI-vs-AI games (default 1000).
 * Run: node tests/stress.js [games]
 */
'use strict';

var path = require('path');
require(path.join(__dirname, '..', 'js', 'cards.js'));
var E = require(path.join(__dirname, '..', 'js', 'engine.js'));
var A = require(path.join(__dirname, '..', 'js', 'ai.js'));

var games = parseInt(process.argv[2], 10) || 1000;
var wins = { player: 0, ai: 0, none: 0 };
var turns = [], maxSteps = 0;

for (var g = 0; g < games; g++) {
  var d = E.createDuel();
  d.start();
  var steps = 0;
  while (!d.state.winner && steps++ < 900) {
    var s = A.step(d, d.state.window ? d.state.window.side : d.state.active);
    if (s.result && s.result.ok === false) {
      console.error('Illegal action:', JSON.stringify(s.action), s.result.error);
      process.exit(1);
    }
    d.events.length = 0;
  }
  if (!d.state.winner) {
    console.error('Game did not terminate in 900 steps');
    process.exit(1);
  }
  wins[d.state.winner]++;
  turns.push(d.state.turn);
  maxSteps = Math.max(maxSteps, steps);
}

turns.sort(function (a, b) { return a - b; });
console.log('games: ' + games);
console.log('wins: player ' + wins.player + ' / ai ' + wins.ai);
console.log('turns: median ' + turns[Math.floor(turns.length / 2)] +
  ', min ' + turns[0] + ', max ' + turns[turns.length - 1]);
console.log('max loop steps: ' + maxSteps);
