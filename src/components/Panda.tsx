export default function Panda({
  mood = "welcome",
  small = false,
}: {
  mood?:
    | "welcome"
    | "thinking"
    | "writing"
    | "reading"
    | "editing"
    | "celebrating"
    | "confident";
  small?: boolean;
}) {
  const reading = mood === "reading",
    editing = mood === "editing",
    writing = mood === "writing";
  return (
    <svg
      className={small ? "panda panda-small" : "panda"}
      viewBox="0 0 320 320"
      role="img"
      aria-label={`WriteStep panda ${mood}`}
    >
      <ellipse cx="160" cy="287" rx="100" ry="13" fill="#b7cdb1" opacity=".4" />
      <ellipse cx="158" cy="224" rx="76" ry="67" fill="#203d32" />
      <ellipse cx="161" cy="225" rx="55" ry="58" fill="#fffdf5" />
      <ellipse
        cx="106"
        cy="277"
        rx="35"
        ry="24"
        fill="#203d32"
        transform="rotate(-15 106 277)"
      />
      <ellipse
        cx="216"
        cy="277"
        rx="35"
        ry="24"
        fill="#203d32"
        transform="rotate(15 216 277)"
      />
      <ellipse cx="105" cy="279" rx="15" ry="10" fill="#43604d" />
      <ellipse cx="217" cy="279" rx="15" ry="10" fill="#43604d" />
      <circle cx="91" cy="82" r="35" fill="#203d32" />
      <circle cx="228" cy="82" r="35" fill="#203d32" />
      <circle cx="91" cy="81" r="21" fill="#385442" />
      <circle cx="228" cy="81" r="21" fill="#385442" />
      <path
        d="M64 141C64 75 104 61 159 61s99 20 99 82c0 52-41 78-97 78-57 0-97-30-97-80"
        fill="#fffdf5"
        stroke="#203d32"
        strokeWidth="3"
      />
      <ellipse
        cx="116"
        cy="137"
        rx="26"
        ry="33"
        fill="#203d32"
        transform="rotate(28 116 137)"
      />
      <ellipse
        cx="204"
        cy="137"
        rx="26"
        ry="33"
        fill="#203d32"
        transform="rotate(-28 204 137)"
      />
      {mood === "celebrating" ? (
        <g fill="none" stroke="#fffdf5" strokeWidth="6" strokeLinecap="round">
          <path d="m105 140 10-9 10 9m69 0 10-9 10 9" />
        </g>
      ) : (
        <g>
          <ellipse cx="122" cy="136" rx="9" ry="12" fill="white" />
          <ellipse cx="198" cy="136" rx="9" ry="12" fill="white" />
          <circle cx="124" cy="139" r="5" fill="#172e24" />
          <circle cx="196" cy="139" r="5" fill="#172e24" />
          <circle cx="126" cy="135" r="2" fill="white" />
          <circle cx="198" cy="135" r="2" fill="white" />
        </g>
      )}
      <ellipse cx="100" cy="170" rx="17" ry="9" fill="#e9b8a4" opacity=".65" />
      <ellipse cx="220" cy="170" rx="17" ry="9" fill="#e9b8a4" opacity=".65" />
      <path
        d="M149 165Q160 158 171 165Q172 176 160 178Q149 176 149 165"
        fill="#203d32"
      />
      <path
        d="M160 177v7m-14-1q14 17 28 0"
        fill="none"
        stroke="#203d32"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      {mood === "welcome" || mood === "celebrating" ? (
        <g>
          <ellipse
            cx="64"
            cy="201"
            rx="23"
            ry="48"
            fill="#203d32"
            transform="rotate(35 64 201)"
          />
          <ellipse
            cx="261"
            cy="162"
            rx="23"
            ry="50"
            fill="#203d32"
            transform="rotate(30 261 162)"
          />
          <ellipse cx="277" cy="136" rx="13" ry="16" fill="#62775e" />
          <path
            d="M287 96q16 7 13 23m-1-39q22 10 18 32"
            fill="none"
            stroke="#7f9c70"
            strokeWidth="4"
            strokeLinecap="round"
          />
        </g>
      ) : (
        <g>
          <ellipse
            cx="93"
            cy="226"
            rx="23"
            ry="39"
            fill="#203d32"
            transform="rotate(-30 93 226)"
          />
          <ellipse
            cx="226"
            cy="223"
            rx="23"
            ry="39"
            fill="#203d32"
            transform="rotate(35 226 223)"
          />
        </g>
      )}
      {(reading || mood === "confident") && (
        <g stroke="#1d5c43" strokeWidth="3">
          <path
            d="M110 215q25-9 50 7q25-16 50-7v53q-27-8-50 5q-25-13-50-5z"
            fill="#9fc597"
          />
          <path
            d="M160 222v49m-39-43 28 8m-28 3 28 8m23-12 26-8m-26 19 26-8"
            fill="none"
          />
        </g>
      )}
      {(writing || mood === "welcome") && (
        <g transform="rotate(25 137 235)">
          <rect x="126" y="194" width="14" height="75" rx="3" fill="#ddb45b" />
          <path d="m126 269 7 15 7-15" fill="#dbc5a1" />
          <path d="m130 278 3 6 3-6" fill="#203d32" />
          <rect x="126" y="191" width="14" height="10" rx="3" fill="#e4a799" />
        </g>
      )}
      {editing && (
        <g stroke="#1d5c43" strokeWidth="7">
          <circle cx="195" cy="222" r="27" fill="#dcf0e6" fillOpacity=".8" />
          <path d="m214 243 20 28" strokeLinecap="round" />
        </g>
      )}
      {mood === "thinking" && (
        <g transform="translate(247 18)">
          <path
            d="M0 24a22 22 0 1 1 34 18l-5 11H10L5 42A22 22 0 0 1 0 24"
            fill="#edcf75"
          />
          <path
            d="M12 58h16m-14 7h12M19-5v-9M-8 2l-7-7m59 7 7-7"
            fill="none"
            stroke="#b48d37"
            strokeWidth="4"
            strokeLinecap="round"
          />
        </g>
      )}
      {mood === "celebrating" && (
        <g fill="#d7ad51">
          <path d="m36 56 4 11 12 1-10 7 3 12-10-7-10 7 4-12-10-7 12-1zM270 35l4 11 12 1-10 7 3 12-10-7-10 7 4-12-10-7 12-1z" />
          <circle cx="67" cy="26" r="5" />
          <circle cx="264" cy="260" r="5" />
        </g>
      )}
    </svg>
  );
}
