export function initializePageSearch(form, pages, openPage) {
    const input = form.querySelector('input');
    const results = form.querySelector('[data-page-results]');
    const shortcuts = Object.entries(pages).map(([id, [title]]) => ({ id, title }));
    let matches = [];

    function showMatches() {
        const term = input.value.trim().toLowerCase();
        matches = shortcuts.filter(page => page.title.toLowerCase().includes(term));
        results.replaceChildren();
        for (const { id, title } of matches) {
            const choice = document.createElement('button');
            choice.type = 'button';
            choice.dataset.destination = id;
            choice.textContent = title;
            results.append(choice);
        }
        if (!matches.length) {
            const message = document.createElement('p');
            message.setAttribute('role', 'status');
            message.textContent = 'No pages match.';
            results.append(message);
        }
        results.hidden = false;
    }

    function navigate(id) {
        input.value = '';
        results.hidden = true;
        openPage(id);
    }

    input.oninput = input.onfocus = showMatches;
    form.onsubmit = event => {
        event.preventDefault();
        if (matches.length) navigate(matches[0].id);
    };
    results.onclick = event => {
        const button = event.target.closest('[data-destination]');
        if (button) navigate(button.dataset.destination);
    };
    form.onfocusout = event => {
        if (!form.contains(event.relatedTarget)) results.hidden = true;
    };
    document.addEventListener('keydown', event => {
        if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
            event.preventDefault();
            input.focus();
            input.select();
            showMatches();
        }
        if (event.key === 'Escape' && form.contains(document.activeElement) && !results.hidden) {
            event.preventDefault();
            input.focus();
            results.hidden = true;
        }
    });
}
