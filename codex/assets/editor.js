(function () {
    'use strict';
    const F = window.WPFFormatter, config = window.WPFConfig;
    const fields = {
        'core/paragraph': ['content'], 'core/heading': ['content'], 'core/list-item': ['content'],
        'core/list': ['values'], 'core/quote': ['value', 'citation'], 'core/pullquote': ['value', 'citation'],
        'core/image': ['caption'], 'core/gallery': ['caption'], 'core/video': ['caption'],
        'core/audio': ['caption'], 'core/button': ['text'], 'core/freeform': ['content']
    };
    const containers = ['core/group', 'core/columns', 'core/column', 'core/cover', 'core/media-text', 'core/buttons'];
    function classicEditor() { return window.tinymce && window.tinymce.get('content'); }
    function units() {
        const out = [], skipped = new Set();
        function add(label, read, write, html, focus) {
            const readSource = read;
            read = () => {
                const source = readSource();
                return source && typeof source.toHTMLString === 'function' ? source.toHTMLString() : source;
            };
            const value = read();
            if (typeof value === 'string') out.push({ label, read, write, html, focus, value });
        }
        if (config.block) {
            const editor = wp.data.select('core/editor');
            add('タイトル', () => wp.data.select('core/editor').getEditedPostAttribute('title'), value => wp.data.dispatch('core/editor').editPost({ title: value }), false);
            function walk(blocks) {
                blocks.forEach(b => {
                    const read = () => wp.data.select('core/block-editor').getBlock(b.clientId);
                    const focus = () => wp.data.dispatch('core/block-editor').selectBlock(b.clientId);
                    if (b.attributes?.metadata?.bindings || b.name === 'core/block') { skipped.add(b.name + '（共有・外部データ）'); return; }
                    (fields[b.name] || []).forEach(key => add(b.name + ' / ' + key, () => read()?.attributes[key], value => wp.data.dispatch('core/block-editor').updateBlockAttributes(b.clientId, { [key]: value }), true, focus));
                    if (b.name === 'core/table') {
                        ['head', 'body', 'foot'].forEach(section => (b.attributes[section] || []).forEach((row,r) => (row.cells || []).forEach((cell,c) => {
                            add('表 / ' + section + ' ' + (r+1) + ':' + (c+1), () => read()?.attributes[section]?.[r]?.cells[c]?.content, value => {
                                const data = JSON.parse(JSON.stringify(read().attributes[section]));
                                data[r].cells[c].content = value;
                                wp.data.dispatch('core/block-editor').updateBlockAttributes(b.clientId, { [section]: data });
                            }, true, focus);
                        })));
                    } else if (!fields[b.name] && !containers.includes(b.name)) skipped.add(b.name);
                    walk(b.innerBlocks || []);
                });
            }
            if (editor) walk(wp.data.select('core/block-editor').getBlocks());
        } else {
            const title = document.getElementById('title'), content = document.getElementById('content');
            if (title) add('タイトル', () => title.value, value => { title.value = value; title.dispatchEvent(new Event('input', { bubbles: true })); }, false, () => title.focus());
            if (content) add('本文・見出し・絵解き', () => { const ed = classicEditor(); return ed && !ed.isHidden() ? ed.getContent() : content.value; }, value => {
                const ed = classicEditor();
                if (ed && !ed.isHidden()) { ed.undoManager.transact(() => ed.setContent(value)); ed.save(); }
                else { content.value = value; content.dispatchEvent(new Event('input', { bubbles: true })); }
            }, true, () => { const ed = classicEditor(); if (ed && !ed.isHidden()) ed.focus(); else content.focus(); });
        }
        return { out, skipped: [...skipped] };
    }
    function mount(host) {
        let scanned = [], undo = [];
        host.className = 'wpf-panel';
        const bar = document.createElement('div'), status = document.createElement('p'), list = document.createElement('div');
        status.setAttribute('role', 'status');
        function button(label, fn, parent = bar) { const b = document.createElement('button'); b.type = 'button'; b.className = 'button'; b.textContent = label; b.onclick = fn; parent.append(b); return b; }
        function inspect() {
            list.replaceChildren();
            try { F.validate(config.dictionary); } catch (e) { status.textContent = e.message; return; }
            const data = units();
            scanned = data.out.map(u => ({ ...u, findings: u.html ? F.html(u.value, config.dictionary).findings : F.changes(u.value, config.dictionary) }));
            let count = 0;
            scanned.forEach(u => u.findings.forEach(e => {
                count++;
                const row = document.createElement('div'); row.className = 'wpf-finding';
                const text = document.createElement('p'); text.textContent = `${u.label}: ${e.from} → ${e.to}（${e.reason}）`; row.append(text);
                button('適用', () => apply([{ u, edits: [e] }]), row);
                if (u.focus) button('場所へ移動', u.focus, row);
                list.append(row);
            }));
            status.textContent = `${count} 件の修正候補。` + (data.skipped.length ? ' 対象外: ' + data.skipped.join(', ') : '');
        }
        function apply(items) {
            if (items.some(({ u }) => u.read() !== u.value)) { inspect(); status.textContent = '文章が変更されたため再チェックしました。内容を確認して適用してください。'; return; }
            undo = items.map(({ u, edits }) => ({ u, before: u.value, after: u.html ? F.html(u.value, config.dictionary, edits).value : F.apply(u.value, edits) }));
            undo.forEach(x => { x.u.write(x.after); x.after = x.u.read(); });
            inspect();
        }
        button('チェック', inspect);
        button('一括適用', () => apply(scanned.filter(u => u.findings.length).map(u => ({ u, edits: u.findings }))));
        button('直前の修正を戻す', () => {
            if (!undo.length) { status.textContent = '取り消す修正はありません。'; return; }
            if (undo.some(x => x.u.read() !== x.after)) { status.textContent = '修正後に文章が変更されています。上書きを防ぐため取り消しを中止しました。'; return; }
            undo.forEach(x => x.u.write(x.before)); undo = []; inspect();
        });
        const help = document.createElement('p'); help.textContent = '修正は編集中の原稿に反映します。保存・公開は通常の操作で行ってください。';
        host.append(bar, help, status, list);
    }
    if (config.block) {
        const el = wp.element.createElement;
        function PanelContent() {
            const ref = wp.element.useRef(null);
            wp.element.useEffect(() => {
                const host = ref.current;
                mount(host);
                return () => host.replaceChildren();
            }, []);
            return el('div', { ref });
        }
        function Panel() {
            return el(wp.editor.PluginSidebar, { name: 'wpf-sidebar', title: 'WordPress Formatter', icon: 'editor-spellcheck' }, el(PanelContent));
        }
        wp.plugins.registerPlugin('wordpress-formatter', { render: Panel });
    } else {
        const boot = () => { const host = document.getElementById('wpf-classic'); if (host) mount(host); };
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
    }
})();
