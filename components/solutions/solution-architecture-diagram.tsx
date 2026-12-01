/** A compact system map of the hosting, access, database, and recovery services. */
export function SolutionArchitectureDiagram() {
  return (
    <svg
      className="solutions-architecture h-auto w-full"
      viewBox="0 0 640 420"
      role="img"
      aria-labelledby="solution-map-title solution-map-description"
    >
      <title id="solution-map-title">SAP hosting architecture</title>
      <desc id="solution-map-description">
        Cloud and dedicated hosting connect to an SAP application and database, with secure remote access and backup services around the landscape.
      </desc>
      <defs>
        <linearGradient id="map-panel" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#eaf1ff" />
        </linearGradient>
        <linearGradient id="map-core" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#eef4ff" />
          <stop offset="1" stopColor="#dbe7ff" />
        </linearGradient>
        <linearGradient id="map-blue" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#4e8cff" />
          <stop offset="1" stopColor="#176bff" />
        </linearGradient>
        <pattern id="map-grid" width="24" height="24" patternUnits="userSpaceOnUse">
          <path d="M24 0H0V24" fill="none" stroke="#cddafa" strokeOpacity=".42" strokeWidth=".7" />
        </pattern>
        <marker id="map-arrow" markerHeight="7" markerWidth="7" orient="auto" refX="5.5" refY="3.5">
          <path d="M0 0 7 3.5 0 7" fill="none" stroke="#5686ea" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
        </marker>
        <filter id="map-shadow" height="140%" width="140%" x="-20%" y="-20%">
          <feDropShadow dx="0" dy="9" floodColor="#315ba9" floodOpacity=".11" stdDeviation="10" />
        </filter>
      </defs>

      <rect fill="url(#map-panel)" height="420" rx="28" width="640" />
      <rect fill="url(#map-grid)" height="420" rx="28" width="640" />
      <path d="M18 60h604" stroke="#dce5f6" />
      <text fill="#647394" fontSize="10" fontWeight="700" letterSpacing="2.2" x="32" y="39">SAP LANDSCAPE · SERVICE MAP</text>

      <g fill="none" stroke="#5686ea" strokeDasharray="4 5" strokeLinecap="round" strokeWidth="1.8">
        <path data-flow-line d="M178 151h37" markerEnd="url(#map-arrow)" />
        <path data-flow-line d="M425 151h37" markerEnd="url(#map-arrow)" />
        <path data-flow-line d="M320 235c-20 30-66 34-115 54" markerEnd="url(#map-arrow)" />
        <path data-flow-line d="M320 235c22 30 67 34 115 54" markerEnd="url(#map-arrow)" />
      </g>

      <g data-architecture-node filter="url(#map-shadow)">
        <rect fill="#fff" height="132" rx="18" stroke="#d5e1f7" width="148" x="30" y="91" />
        <rect fill="#eaf1ff" height="46" rx="13" width="46" x="48" y="109" />
        <path d="M57 135c-8 0-10-10-3-14 1-10 16-12 20-3 9-1 12 12 4 16H57Z" fill="none" stroke="#176bff" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" />
        <text fill="#18264d" fontSize="13" fontWeight="700" x="48" y="178">Cloud hosting</text>
        <text fill="#697797" fontSize="10" x="48" y="196">Managed environment</text>
      </g>

      <g data-architecture-node filter="url(#map-shadow)">
        <rect fill="url(#map-core)" height="168" rx="20" stroke="#abc4f4" width="210" x="215" y="79" />
        <rect fill="url(#map-blue)" height="34" rx="10" width="174" x="233" y="97" />
        <text fill="#fff" fontSize="12" fontWeight="700" letterSpacing="1.4" x="250" y="119">SAP APPLICATION</text>
        <rect fill="#fff" height="45" rx="10" stroke="#cfddf7" width="174" x="233" y="142" />
        <rect fill="#e8f0ff" height="25" rx="6" width="29" x="244" y="152" />
        <path d="M251 159h15M251 165h15" stroke="#176bff" strokeLinecap="round" strokeWidth="1.6" />
        <text fill="#18264d" fontSize="11" fontWeight="700" x="282" y="161">Application tier</text>
        <text fill="#697797" fontSize="9" x="282" y="176">Securely managed</text>
        <rect fill="#fff" height="45" rx="10" stroke="#cfddf7" width="174" x="233" y="195" />
        <ellipse cx="258.5" cy="207" fill="#e8f0ff" rx="12.5" ry="4.5" />
        <path d="M246 207v17c0 6 25 6 25 0v-17M246 215c0 6 25 6 25 0" fill="none" stroke="#7356f5" strokeWidth="1.5" />
        <text fill="#18264d" fontSize="11" fontWeight="700" x="282" y="214">Database tier</text>
        <text fill="#697797" fontSize="9" x="282" y="229">HANA administration</text>
      </g>

      <g data-architecture-node filter="url(#map-shadow)">
        <rect fill="#fff" height="132" rx="18" stroke="#d5e1f7" width="148" x="462" y="91" />
        <rect fill="#eef2ff" height="46" rx="13" width="46" x="480" y="109" />
        <g fill="#fff" stroke="#7356f5" strokeWidth="1.5">
          <rect height="9" rx="2" width="22" x="492" y="118" />
          <rect height="9" rx="2" width="22" x="492" y="130" />
          <rect height="5" rx="2" width="3" x="495" y="121" />
          <rect height="5" rx="2" width="3" x="495" y="133" />
        </g>
        <text fill="#18264d" fontSize="13" fontWeight="700" x="480" y="178">Dedicated hosting</text>
        <text fill="#697797" fontSize="10" x="480" y="196">Physical server option</text>
      </g>

      <g data-architecture-node>
        <rect fill="#fff" height="78" rx="16" stroke="#d5e1f7" width="204" x="73" y="296" />
        <circle cx="101" cy="325" fill="#eaf1ff" r="16" />
        <circle cx="96" cy="322" fill="none" r="4" stroke="#176bff" strokeWidth="1.5" />
        <path d="M88 334c1-7 15-7 16 0M106 322h9M110.5 317.5v9" fill="none" stroke="#176bff" strokeLinecap="round" strokeWidth="1.5" />
        <text fill="#18264d" fontSize="12" fontWeight="700" x="128" y="322">Remote access</text>
        <text fill="#697797" fontSize="10" x="128" y="340">Secure user connections</text>
      </g>

      <g data-architecture-node>
        <rect fill="#fff" height="78" rx="16" stroke="#d5e1f7" width="204" x="363" y="296" />
        <circle cx="392" cy="325" fill="#f0edff" r="16" />
        <ellipse cx="392" cy="318" fill="none" rx="7" ry="3" stroke="#7356f5" strokeWidth="1.5" />
        <path d="M385 318v13c0 4 14 4 14 0v-13M385 324c0 4 14 4 14 0M385 330c0 4 14 4 14 0" fill="none" stroke="#7356f5" strokeWidth="1.5" />
        <text fill="#18264d" fontSize="12" fontWeight="700" x="419" y="322">Backup &amp; recovery</text>
        <text fill="#697797" fontSize="10" x="419" y="340">Snapshot and continuity</text>
      </g>
    </svg>
  )
}
