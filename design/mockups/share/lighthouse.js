// The tower of ../login-faro/login.js, with its lamp at 0,0, plus shade, gallery and lantern.
function lighthouse() {
  const rail = [-34, -23, -12, 0, 12, 23, 34].map((x) => `M${x} 6v18`).join('');
  return `<g transform="translate(${f.x} ${f.lamp}) scale(${f.s})">
    <circle r="78" fill="url(#halo)"/>
    <path d="M-38 280L-22 30H22L38 280Z" fill="var(--tower)"/>
    <path d="M4 30H22L38 280H8Z" fill="var(--tower-shade)"/>
    <path d="M-34 218L-30 156H30L34 218ZM-26.6 102L-23.6 56H23.6L26.6 102Z" fill="var(--band)"/>
    <path d="M5 156H30L34 218H7ZM4.5 56H23.6L26.6 102H5.5Z" fill="var(--band-shade)"/>
    <path d="M-10 280V254a10 10 0 0 1 20 0V280ZM-44 279H44V286H-44Z" fill="var(--iron)"/>
    <path d="M-5 130a5 5 0 0 1 10 0v12H-5Z" fill="var(--lamp)"/>
    <path d="M-38 24H38V33H-38ZM-30 33H30L24 42H-24Z" fill="var(--iron)"/>
    <path d="${rail}M-37 6H37" stroke="var(--iron)" stroke-width="3" fill="none"/>
    <path d="M-22-22H22V24H-22Z" fill="var(--iron)"/>
    <path d="M-17-17H17V19H-17Z" fill="var(--lamp)"/>
    <ellipse rx="9" ry="14" fill="var(--lamp-core)"/>
    <path d="M-6-17V19M6-17V19" stroke="var(--iron)" stroke-width="2"/>
    <path d="M-28-20C-24-40-12-46 0-47C12-46 24-40 28-20Z" fill="var(--band)"/>
    <path d="M0-47C12-46 24-40 28-20H8C8-32 5-42 0-47Z" fill="var(--band-shade)"/>
    <path d="M-30-22H30V-17H-30ZM-1.5-60H1.5V-46H-1.5Z" fill="var(--iron)"/>
    <circle cy="-61" r="3.5" fill="var(--band)"/></g>`;
}
