(function (root) {
    'use strict';
    const narrow = s => s.replace(/[！-～]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xfee0));
    function validate(rows) {
        if (!Array.isArray(rows)) throw new Error('辞書は配列にしてください。');
        const seen = new Set();
        rows.forEach(r => {
            if (!r || typeof r.variant !== 'string' || typeof r.preferred !== 'string' || !r.variant.trim() || !r.preferred.trim()) throw new Error('variant と preferred に文字列が必要です。');
            if (seen.has(r.variant)) throw new Error('ゆれ表記が重複しています。');
            seen.add(r.variant);
        });
        rows.forEach(a => rows.forEach(b => {
            if (a.preferred.includes(b.variant) && !a.preferred.includes(b.preferred) && a.variant !== a.preferred) throw new Error('推奨表記に別のゆれ表記が含まれています。');
        }));
        return rows;
    }
    function changes(text, rows) {
        const words = rows.flatMap(r => [{ from: r.preferred, to: r.preferred, reason: '辞書' }, { from: r.variant, to: r.preferred, reason: r.note || '辞書' }]).sort((a,b) => b.from.length - a.from.length);
        const result = [];
        for (let i = 0; i < text.length;) {
            const tail = text.slice(i);
            const protectedText = tail.match(/^(?:(?:https?:\/\/|ftp:\/\/|www\.)[^\s<>「」]+|[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}|`[^`]*`)/i);
            if (protectedText) { i += protectedText[0].length; continue; }
            const word = words.find(w => tail.startsWith(w.from));
            let from, to, reason;
            if (word) ({ from, to, reason } = word);
            else {
                const number = tail.match(/^[0-9０-９]+(?:[.,．，][0-9０-９]+)*/);
                if (number) {
                    from = number[0]; const n = narrow(from);
                    to = n.replace(/\D/g, '').length === 1 ? String.fromCharCode(n.charCodeAt(0) + 0xfee0) : n;
                    reason = '数字の桁数';
                } else {
                    from = text[i]; to = /[A-Za-z!?()]/.test(from) ? String.fromCharCode(from.charCodeAt(0) + 0xfee0) : from;
                    reason = '英字・記号の全角化';
                }
            }
            if (from !== to) result.push({ start: i, end: i + from.length, from, to, reason });
            i += from.length;
        }
        return result;
    }
    function apply(text, edits) {
        return [...edits].sort((a,b) => b.start - a.start).reduce((s,e) => s.slice(0,e.start) + e.to + s.slice(e.end), text);
    }
    // Work on text nodes only; attributes and comments never enter the formatter.
    function html(source, rows, selected) {
        const box = document.createElement('div'); box.innerHTML = source;
        const groups = []; let current = [];
        const flush = () => { if (current.length) groups.push(current); current = []; };
        function walk(node) {
            if (node.nodeType === 3) { current.push(node); return; }
            if (node.nodeType !== 1) { flush(); return; }
            if (node.matches('script,style,code,pre,textarea,svg,math,[contenteditable="false"]')) { flush(); return; }
            const boundary = /^(P|DIV|H[1-6]|LI|TD|TH|BLOCKQUOTE|FIGCAPTION|BR|HR|FIGURE|UL|OL|TABLE|TR)$/.test(node.tagName);
            if (boundary) flush();
            [...node.childNodes].forEach(walk);
            if (boundary) flush();
        }
        [...box.childNodes].forEach(walk); flush();
        const findings = [];
        groups.forEach((nodes, group) => {
            const text = nodes.map(n => n.data).join('');
            // Shortcode attributes are not visible text. Protect shortcode syntax.
            const spans = [...text.matchAll(/\[[^\]\n]*\]/g)].map(m => [m.index, m.index + m[0].length]);
            const edits = changes(text, rows).filter(e => !spans.some(([a,b]) => e.start < b && e.end > a));
            edits.forEach(e => findings.push({ ...e, group }));
            const chosen = edits.filter(e => !selected || selected.some(s => s.group === group && s.start === e.start));
            const starts = []; let offset = 0;
            nodes.forEach(n => { starts.push(offset); offset += n.data.length; });
            [...chosen].reverse().forEach(e => {
                nodes.forEach((n,k) => {
                    const a = Math.max(e.start, starts[k]), b = Math.min(e.end, starts[k] + n.data.length);
                    if (a < b) n.data = n.data.slice(0, a - starts[k]) + (e.start >= starts[k] ? e.to : '') + n.data.slice(b - starts[k]);
                });
            });
        });
        return { value: findings.length ? box.innerHTML : source, findings };
    }
    const api = { validate, changes, apply, html };
    if (typeof module !== 'undefined') module.exports = api;
    root.WPFFormatter = api;
})(typeof window !== 'undefined' ? window : globalThis);
