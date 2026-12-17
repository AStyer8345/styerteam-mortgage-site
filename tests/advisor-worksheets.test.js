const test = require('node:test');
const assert = require('node:assert/strict');
const tools = require('../js/advisor-guide.js');

test('refinance compares interest and net costs, including a longer amortization', () => {
  assert.match(tools.refi.compute([400000,6.5,240,36,6,6500,6,360,6500]), /2,134 more/);
  assert.match(tools.refi.compute([10000,0,10,100,0,0,0,20,100]), /100 more/);
});
test('recast caps the last payment and handles a one-month payoff', () => {
  const result = tools.recast.compute([400000,6.5,240,36,399900,0]);
  assert.match(result, /Pay down¹<\/th><td>\$101<\/td><td>\$0/);
  assert.match(result, />1 month</);
  assert.doesNotMatch(result, />1 months</);
  assert.match(tools.recast.compute([1000,6,240,24,1000,0]), /full payoff/);
});
test('equity applies the limit to combined liens', () => {
  assert.match(tools.equity.compute([750000,475000,130000]), /exceeds.*5,000/);
  assert.match(tools.equity.compute([750000,475000,125000,36,3,180,8,180,500,6,360,2000]), /First \+ second/);
});
test('retirement assets deduct penalties, costs and reserves once', () => {
  assert.match(tools.retire.compute([1000000,10000,65000,25000,360,3000]), /2,500/);
  assert.match(tools.retire.compute([990,0,400,600,360,0]), /exceed/);
});
