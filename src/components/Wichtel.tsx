import bild from '../assets/kuechenwichtel.svg'

/** Der Küchenwichtel: lugt mit Kochmütze aus dem Topf. */
export default function Wichtel({ groesse = 120, className = '' }: { groesse?: number; className?: string }) {
  return <img src={bild} alt="" aria-hidden width={groesse} height={Math.round(groesse * 470 / 440)} className={`wichtel ${className}`.trim()} />
}
