const KEY = 'essensplaner-design';
export function ladeDesign() {
    const d = localStorage.getItem(KEY);
    return d === 'hell' || d === 'dunkel' ? d : 'auto';
}
const media = window.matchMedia('(prefers-color-scheme: dark)');
export function wendeDesignAn(d = ladeDesign()) {
    const dunkel = d === 'dunkel' || (d === 'auto' && media.matches);
    document.documentElement.dataset.theme = dunkel ? 'dark' : 'light';
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dunkel ? '#1a1412' : '#d23f27');
}
export function speichereDesign(d) {
    localStorage.setItem(KEY, d);
    wendeDesignAn(d);
}
media.addEventListener('change', () => wendeDesignAn());
