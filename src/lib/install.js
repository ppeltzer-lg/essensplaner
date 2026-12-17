let angebot = null;
const hoerer = new Set();
window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    angebot = e;
    hoerer.forEach((f) => f());
});
window.addEventListener('appinstalled', () => {
    angebot = null;
    hoerer.forEach((f) => f());
});
export const kannInstallieren = () => angebot !== null;
export const laeuftAlsApp = () => window.matchMedia('(display-mode: standalone)').matches;
export async function installieren() {
    if (!angebot)
        return;
    await angebot.prompt();
    await angebot.userChoice;
    angebot = null;
    hoerer.forEach((f) => f());
}
export function beobachteInstallation(f) {
    hoerer.add(f);
    return () => { hoerer.delete(f); };
}
