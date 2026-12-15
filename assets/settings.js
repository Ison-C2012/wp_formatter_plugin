(function () {
    const field = document.getElementById('wpf-json');
    document.getElementById('wpf-import').onchange = async e => {
        const file = e.target.files[0];
        if (!file) return;
        try { const text = await file.text(); JSON.parse(text); field.value = text; }
        catch { window.alert('JSONファイルを読み込めませんでした。'); }
    };
    document.getElementById('wpf-export').onclick = () => {
        const url = URL.createObjectURL(new Blob([field.value], { type: 'application/json' }));
        const a = document.createElement('a'); a.href = url; a.download = 'dictionary.json'; a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    };
})();
