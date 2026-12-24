// The pill navigation above the tool cards: follows the scroll and slides its thumb.
export function createTabs(nav, thumb, { scrollTo }) {
    const tabs = [...nav.querySelectorAll('[data-tab]')];
    const cards = tabs.map((tab) => document.querySelector(tab.getAttribute('href')));
    let current = null;
    let chosenUntil = 0;

    const select = (tab) => {
        current = tab;
        for (const other of tabs) other.setAttribute('aria-current', String(other === tab));
        thumb.style.width = `${tab.offsetWidth}px`;
        thumb.style.transform = `translateX(${tab.offsetLeft}px)`;
    };
    tabs.forEach((tab, i) => tab.addEventListener('click', (event) => {
        event.preventDefault();
        select(tab);
        // Neighbouring cards share a row, so keep the clicked tab while the page moves.
        chosenUntil = performance.now() + 1600;
        scrollTo(cards[i]);
    }));

    const follow = () => {
        if (performance.now() < chosenUntil) return;
        const middle = window.innerHeight * 0.5;
        const row = cards.filter((card) => {
            const rect = card.getBoundingClientRect();
            return rect.top < middle && rect.bottom > middle;
        });
        const next = row.length ? tabs[cards.indexOf(row[0])] : null;
        if (next && !row.includes(cards[tabs.indexOf(current)])) select(next);
    };
    cards.forEach((card, i) => card.addEventListener('pointerenter', () => { if (performance.now() > chosenUntil) select(tabs[i]); }));
    new ResizeObserver(() => select(current ?? tabs[0])).observe(nav);
    thumb.getBoundingClientRect();
    thumb.style.transition = 'transform .45s cubic-bezier(.2,.9,.2,1), width .45s cubic-bezier(.2,.9,.2,1)';
    return { follow };
}
