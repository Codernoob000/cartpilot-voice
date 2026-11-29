export default function PulseCart({ size = 34 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      stroke="#1C1917"
      strokeWidth="3"
      strokeLinecap="square"
      aria-hidden="true"
    >
      <path d="M4 7h5l3.2 24.2a2.5 2.5 0 0 0 2.5 2.2h20.4a2.5 2.5 0 0 0 2.5-2L40.5 13H11" />
      <polyline points="14,22 20,22 22.5,16.5 26,27 28.5,22 35,22" stroke="#1f7a74" strokeWidth="3.4" />
      <circle cx="17" cy="40" r="2.6" fill="#1C1917" stroke="none" />
      <circle cx="33" cy="40" r="2.6" fill="#1C1917" stroke="none" />
    </svg>
  )
}