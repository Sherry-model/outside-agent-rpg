// One print throughout the exhibition. The near half of the foot covers the
// spokes, the three far toes go behind them. Only the group adds the red mark.
function wheel(x:number){
  return `<g transform="translate(${x} 75)">
    <circle r="23" fill="#f7ebcd" stroke="#233441" stroke-width="4"/>
    <circle r="20" fill="#b4ccbf" stroke="#778f89"/>
    <path d="M0-20V20M-20 0H20M-14-14L14 14M-14 14L14-14M-18-8L18 8M-18 8L18-8M-8-18L8 18M8-18L-8 18" stroke="#637d80"/>
    <circle r="4" fill="#233441"/><circle r="2" fill="#fff4cb"/>
  </g>`;
}
export function print(alt:string,marked=false){
  return `<svg class="pelican-print" viewBox="0 0 160 104" role="img" aria-label="${alt}" shape-rendering="crispEdges">
    <path fill="#9fcfc5" d="M0 0H160V104H0Z"/>
    <circle cx="129" cy="25" r="17" fill="#ffe199"/>
    <path fill="#f9ebc6" d="M0 19H9V16H15V13H23V14H27V18H37V20H0ZM92 8H98V6H106V7H109V9H92ZM139 39H144V36H153V34H160V40H139Z"/>
    <path fill="#77aca9" d="M0 52H10V49H17V47H28V50H36V53H88V49H96V51H132V48H143V45H151V47H160V66H0Z"/>
    <path fill="#558a91" d="M0 57H160V78H0Z"/><path stroke="#f6dba2" d="M2 61H22M132 61H154M6 65H15M65 60H78M144 67H159"/>
    <path fill="#dcb889" d="M0 73H160V104H0Z"/><path fill="#f9dda6" d="M0 72H160V75H0Z"/>
    <path fill="#aa8464" d="M12 97H145V100H12ZM2 86H11V87H2ZM145 81H157V82H145ZM57 92H69V93H57Z"/>
    ${wheel(41)}${wheel(116)}
    <g fill="none" stroke="#243746" stroke-width="5" stroke-linejoin="round">
      <path d="M41 75L61 48L72 75ZM72 75L101 48H61M116 75L96 38H104"/>
      <path stroke="#b43f34" stroke-width="3" d="M41 75L61 48L72 75ZM72 75L101 48H61M116 75L96 38"/>
    </g>
    <path fill="#293441" d="M50 46H67V50H50ZM93 35H105V39H93Z"/>
    <circle cx="72" cy="75" r="6" fill="#e9dab2" stroke="#203445" stroke-width="2"/>
    <path stroke="#223441" stroke-width="3" d="M72 75L65 84H79"/>
    <path fill="#fa9a38" stroke="#623e34" stroke-width="1.5" d="M56 44L79 56L68 77L78 79V82H61V76L71 59L50 48Z"/>
    <path fill="#fff6dc" stroke="#263542" stroke-width="2" d="M26 26L40 30Q58 21 68 36L72 29L68 20V13H64L71 10L72 6H77V4H86V6H90L93 12V20L84 23L87 35Q85 51 65 49Q40 47 26 26Z"/>
    <path fill="#bad4c9" d="M40 35Q69 50 79 35L76 23H81L84 35Q81 50 60 47Z"/>
    <path fill="#4b6674" d="M32 29Q60 24 67 40L57 41L45 38L37 34Z"/>
    <path fill="#fbefd4" d="M37 30Q61 22 67 37L54 32L59 36L46 33L50 35Z"/>
    <path fill="#ffb444" stroke="#433a35" stroke-width="1.5" d="M87 13L141 17V20L134 21L124 29L112 32H98L87 24Z"/>
    <path fill="#e97839" d="M89 20H132L119 28L110 30H99L89 24Z"/>
    <path stroke="#704739" d="M87 17L138 19"/><path fill="#243343" d="M82 9H86V13H82Z"/>
    <path fill="#fff8d8" stroke="#283743" stroke-width="2" d="M61 32Q68 28 79 35L97 33V38L79 42L67 39"/>
    <path fill="#ff9d27" stroke="#643828" stroke-width="1.5" d="M107 67L124 56L128 59L119 68L134 63L136 67L121 73L133 78L131 82L109 75Z"/>
    <path fill="none" stroke="#263b48" stroke-width="1.8" d="M116 55V75L130 61M116 75L135 67M116 75H136"/>
    <path fill="#ffad2e" stroke="#653523" stroke-width="1.7" d="M71 46L93 47L106 64L115 62L112 69L115 74L101 72L88 54L67 51Z"/>
    <path fill="none" stroke="#ffdf74" stroke-width="2" d="M79 49L92 50L104 67L110 66"/>
    ${marked?'<ellipse cx="117" cy="69" rx="24" ry="17" fill="none" stroke="#db252c" stroke-width="2.5" shape-rendering="geometricPrecision" transform="rotate(9 117 69)"/>':''}
  </svg>`;
}
