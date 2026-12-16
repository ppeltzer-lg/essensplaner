// Merkt sich das Installations-Angebot des Browsers (Android/Chrome/Edge),
// damit wir einen eigenen „App installieren“-Knopf anbieten können.
type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }

let angebot: InstallEvent | null = null
const hoerer = new Set<() => void>()

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault()
  angebot = e as InstallEvent
  hoerer.forEach((f) => f())
})
window.addEventListener('appinstalled', () => {
  angebot = null
  hoerer.forEach((f) => f())
})

export const kannInstallieren = () => angebot !== null
export const laeuftAlsApp = () => window.matchMedia('(display-mode: standalone)').matches

export async function installieren() {
  if (!angebot) return
  await angebot.prompt()
  await angebot.userChoice
  angebot = null
  hoerer.forEach((f) => f())
}

export function beobachteInstallation(f: () => void) {
  hoerer.add(f)
  return () => { hoerer.delete(f) }
}
