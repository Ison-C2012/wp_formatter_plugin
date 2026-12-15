const { test } = require('node:test');
const assert = require('node:assert/strict');
const F = require('../assets/formatter.js');
const rows = require('../data/dictionary.json');
const format = (s, dictionary = rows) => F.apply(s, F.changes(s, dictionary));
test('英字と指定記号のみ全角化、スペース維持', () => assert.equal(format('ABC !?() #/&'), 'ＡＢＣ ！？（） #/&'));
test('桁数と数値内の区切り', () => assert.equal(format('3 １２ ３．１４ １，０００ ０ 1２ 3.'), '３ 12 3.14 1,000 ０ 12 ３.'));
test('辞書を優先し推奨形を保護', () => {
    const d = [...rows, { variant: 'wordpress', preferred: 'WordPress' }];
    assert.equal(format('wordpress WordPress ユーザ ユーザー', d), 'WordPress WordPress ユーザー ユーザー');
});
test('URL・メール・バッククォート保護', () => {
    const s = 'https://example.com/a?x=12 me@example.com `a(1)`';
    assert.equal(format(s), s);
});
test('繰り返し適用で変わらない', () => {
    const s = format('予めユーザ ABC(3) １２ ３．１４'); assert.equal(format(s), s);
});
test('辞書の不正・重複・連鎖を拒否', () => {
    assert.throws(() => F.validate({}));
    assert.throws(() => F.validate([{ variant: '', preferred: 'a' }]));
    assert.throws(() => F.validate([{ variant: 'a', preferred: 'b' }, { variant: 'b', preferred: 'c' }]));
    assert.doesNotThrow(() => F.validate(rows));
});
