/**
 * Sound Sprout — 26 Unique Botanical Inline-SVG Flowers
 * One distinct flower unlocked for each mastered letter (a-z, with qu).
 */

const STEM_BASE = (leafColor = "#4CAF50", leafLight = "#66BB6A", bend = 0) => `
  <path d="M40 91 Q${40 + bend} 66 40 42" stroke="#388E3C" stroke-width="5.5" stroke-linecap="round" fill="none"/>
  <path d="M40 74 C23 74 16 62 18 51 C30 50 40 60 40 74 Z" fill="${leafColor}" stroke="#388E3C" stroke-width="2" stroke-linejoin="round"/>
  <path d="M40 68 C57 68 64 56 62 45 C50 44 40 54 40 68 Z" fill="${leafLight}" stroke="#388E3C" stroke-width="2" stroke-linejoin="round"/>
`;

const radialPetals = (count, cx, cy, dist, rx, ry, fill, stroke = "#5C4033", sw = 1.6, rotOffset = 0) => {
  const parts = [];
  for (let i = 0; i < count; i += 1) {
    const angle = (i * 360) / count + rotOffset;
    parts.push(
      `<ellipse cx="${cx}" cy="${cy - dist}" rx="${rx}" ry="${ry}" transform="rotate(${angle} ${cx} ${cy})" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`
    );
  }
  return parts.join("");
};

const wrap = (inner) => `<svg viewBox="0 0 80 96" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${inner}</svg>`;

export const FLOWERS = {
  a: {
    name: "Aster",
    color: "#9575CD",
    render: () =>
      wrap(
        `${STEM_BASE("#4CAF50", "#66BB6A", -2)}
        ${radialPetals(12, 40, 29, 14, 4.4, 10, "#9575CD", "#5C4033", 1.3)}
        <circle cx="40" cy="29" r="8.5" fill="#F4C430" stroke="#5C4033" stroke-width="2"/>`
      )
  },
  b: {
    name: "Bluebell",
    color: "#5DA9E9",
    render: () =>
      wrap(
        `<path d="M36 91 Q28 60 32 32 Q36 16 50 18 Q56 19 54 28" stroke="#388E3C" stroke-width="5" stroke-linecap="round" fill="none"/>
        <path d="M32 72 C18 70 12 58 15 48 C25 49 32 58 32 72 Z" fill="#4CAF50" stroke="#388E3C" stroke-width="2"/>
        <path d="M34 64 C48 64 56 54 54 44 C44 45 36 52 34 64 Z" fill="#66BB6A" stroke="#388E3C" stroke-width="2"/>
        <path d="M40 24 Q42 42 35 48 Q44 44 50 49 Q56 44 65 48 Q58 42 60 24 Q50 18 40 24 Z" fill="#5DA9E9" stroke="#5C4033" stroke-width="2.2" stroke-linejoin="round"/>
        <circle cx="50" cy="49" r="3" fill="#F4C430"/>`
      )
  },
  c: {
    name: "Cosmos",
    color: "#F06292",
    render: () =>
      wrap(
        `${STEM_BASE("#4CAF50", "#66BB6A", 3)}
        ${radialPetals(8, 40, 29, 13, 7.5, 11.5, "#F06292", "#5C4033", 1.8, 22.5)}
        <circle cx="40" cy="29" r="8" fill="#F4C430" stroke="#5C4033" stroke-width="2"/>
        <circle cx="37.5" cy="27.5" r="1.4" fill="#5C4033"/>
        <circle cx="42.5" cy="27.5" r="1.4" fill="#5C4033"/>`
      )
  },
  d: {
    name: "Daisy",
    color: "#FFFFFF",
    render: () =>
      wrap(
        `${STEM_BASE("#4CAF50", "#66BB6A", -1)}
        ${radialPetals(10, 40, 29, 13, 5.2, 11, "#FFFFFF", "#5C4033", 1.7)}
        <circle cx="40" cy="29" r="9.5" fill="#F4C430" stroke="#5C4033" stroke-width="2.1"/>`
      )
  },
  e: {
    name: "Edelweiss",
    color: "#ECEFF1",
    render: () =>
      wrap(
        `${STEM_BASE("#66BB6A", "#81C784", 0)}
        ${radialPetals(9, 40, 29, 12, 5.4, 12.5, "#ECEFF1", "#78909C", 1.7, 10)}
        <circle cx="40" cy="29" r="7.5" fill="#FFD54F" stroke="#5C4033" stroke-width="1.8"/>
        <circle cx="37" cy="27" r="2" fill="#F4C430"/>
        <circle cx="43" cy="27" r="2" fill="#F4C430"/>
        <circle cx="40" cy="32" r="2" fill="#F4C430"/>`
      )
  },
  f: {
    name: "Forget-Me-Not",
    color: "#64B5F6",
    render: () =>
      wrap(
        `<path d="M40 91 Q40 68 40 48 M40 62 Q28 50 24 38 M40 58 Q54 46 58 34" stroke="#388E3C" stroke-width="4.5" stroke-linecap="round" fill="none"/>
        <path d="M40 78 C24 78 18 68 20 58 C31 58 40 66 40 78 Z" fill="#4CAF50" stroke="#388E3C" stroke-width="2"/>
        <g>${radialPetals(5, 40, 24, 7.5, 5, 6.2, "#64B5F6", "#2979B8", 1.4)}<circle cx="40" cy="24" r="3.6" fill="#F4C430"/></g>
        <g>${radialPetals(5, 22, 36, 6.5, 4.5, 5.5, "#81D4FA", "#2979B8", 1.4)}<circle cx="22" cy="36" r="3" fill="#F4C430"/></g>
        <g>${radialPetals(5, 58, 33, 6.5, 4.5, 5.5, "#64B5F6", "#2979B8", 1.4)}<circle cx="58" cy="33" r="3" fill="#F4C430"/></g>`
      )
  },
  g: {
    name: "Gerbera",
    color: "#FF7043",
    render: () =>
      wrap(
        `${STEM_BASE("#4CAF50", "#66BB6A", 1)}
        ${radialPetals(12, 40, 29, 14, 4.8, 10.5, "#FF7043", "#5C4033", 1.4, 0)}
        ${radialPetals(12, 40, 29, 9.5, 3.6, 7.5, "#FFAB91", "#5C4033", 1.1, 15)}
        <circle cx="40" cy="29" r="7.5" fill="#5C4033"/>
        <circle cx="40" cy="29" r="4" fill="#F4C430"/>`
      )
  },
  h: {
    name: "Hibiscus",
    color: "#E57373",
    render: () =>
      wrap(
        `${STEM_BASE("#388E3C", "#4CAF50", -2)}
        ${radialPetals(5, 40, 29, 12, 11.5, 13, "#E57373", "#5C4033", 1.9, 18)}
        <circle cx="40" cy="29" r="6" fill="#B71C1C" opacity="0.5"/>
        <line x1="40" y1="29" x2="50" y2="17" stroke="#F4C430" stroke-width="3.2" stroke-linecap="round"/>
        <circle cx="50" cy="17" r="3.4" fill="#FFF3C4" stroke="#5C4033" stroke-width="1.3"/>
        <circle cx="46" cy="21" r="2.1" fill="#F4C430"/>`
      )
  },
  i: {
    name: "Iris",
    color: "#7E57C2",
    render: () =>
      wrap(
        `<path d="M40 91 L40 44" stroke="#388E3C" stroke-width="5.5" stroke-linecap="round"/>
        <path d="M40 82 L22 50 Q30 48 40 72 Z" fill="#4CAF50" stroke="#388E3C" stroke-width="1.8"/>
        <path d="M40 80 L58 46 Q50 46 40 68 Z" fill="#66BB6A" stroke="#388E3C" stroke-width="1.8"/>
        <ellipse cx="40" cy="17" rx="9" ry="12" fill="#9575CD" stroke="#5C4033" stroke-width="2"/>
        <path d="M40 28 C20 26 13 38 22 48 C31 49 38 40 40 28 Z" fill="#7E57C2" stroke="#5C4033" stroke-width="2"/>
        <path d="M40 28 C60 26 67 38 58 48 C49 49 42 40 40 28 Z" fill="#7E57C2" stroke="#5C4033" stroke-width="2"/>
        <ellipse cx="40" cy="34" rx="7" ry="11" fill="#673AB7" stroke="#5C4033" stroke-width="2"/>
        <ellipse cx="40" cy="31" rx="3.2" ry="6" fill="#F4C430"/>`
      )
  },
  j: {
    name: "Jasmine",
    color: "#FFFDE7",
    render: () =>
      wrap(
        `${STEM_BASE("#388E3C", "#66BB6A", 2)}
        <path d="M40 29 C32 10 48 10 40 29 C58 21 58 37 40 29 C48 48 32 48 40 29 C22 37 22 21 40 29 Z" fill="#FFFDE7" stroke="#5C4033" stroke-width="2" stroke-linejoin="round"/>
        ${radialPetals(5, 40, 29, 12, 6, 11.5, "#FFFDE7", "#5C4033", 1.9, 36)}
        <circle cx="40" cy="29" r="5.5" fill="#F4C430" stroke="#5C4033" stroke-width="1.6"/>`
      )
  },
  k: {
    name: "Kangaroo Paw",
    color: "#EF5350",
    render: () =>
      wrap(
        `<path d="M40 91 Q38 66 36 42" stroke="#388E3C" stroke-width="5.5" stroke-linecap="round" fill="none"/>
        <path d="M38 78 L22 46 Q30 48 38 70 Z" fill="#4CAF50" stroke="#388E3C" stroke-width="1.8"/>
        <path d="M38 44 Q42 28 54 18 Q56 26 48 32 Q58 28 60 36 Q50 40 44 46 Z" fill="#EF5350" stroke="#5C4033" stroke-width="2" stroke-linejoin="round"/>
        <path d="M36 40 Q28 22 20 14 Q28 14 34 24 Q34 12 42 12 Q42 24 38 38 Z" fill="#F4C430" stroke="#5C4033" stroke-width="2" stroke-linejoin="round"/>
        <path d="M35 45 L46 42 L48 50 L36 52 Z" fill="#4CAF50" stroke="#388E3C" stroke-width="1.6"/>`
      )
  },
  l: {
    name: "Lavender",
    color: "#AB47BC",
    render: () =>
      wrap(
        `<path d="M40 91 L40 16" stroke="#4CAF50" stroke-width="4.5" stroke-linecap="round"/>
        <path d="M40 82 C26 76 22 66 24 58 C33 60 40 70 40 82 Z" fill="#66BB6A" stroke="#388E3C" stroke-width="1.8"/>
        <path d="M40 78 C54 72 58 62 56 54 C47 56 40 66 40 78 Z" fill="#81C784" stroke="#388E3C" stroke-width="1.8"/>
        <ellipse cx="33" cy="50" rx="6" ry="4.5" transform="rotate(-25 33 50)" fill="#9C27B0" stroke="#5C4033" stroke-width="1.5"/>
        <ellipse cx="47" cy="50" rx="6" ry="4.5" transform="rotate(25 47 50)" fill="#AB47BC" stroke="#5C4033" stroke-width="1.5"/>
        <ellipse cx="32" cy="40" rx="6.5" ry="4.5" transform="rotate(-25 32 40)" fill="#BA68C8" stroke="#5C4033" stroke-width="1.5"/>
        <ellipse cx="48" cy="40" rx="6.5" ry="4.5" transform="rotate(25 48 40)" fill="#AB47BC" stroke="#5C4033" stroke-width="1.5"/>
        <ellipse cx="33" cy="30" rx="6" ry="4.2" transform="rotate(-25 33 30)" fill="#CE93D8" stroke="#5C4033" stroke-width="1.5"/>
        <ellipse cx="47" cy="30" rx="6" ry="4.2" transform="rotate(25 47 30)" fill="#BA68C8" stroke="#5C4033" stroke-width="1.5"/>
        <ellipse cx="36" cy="21" rx="5" ry="3.8" transform="rotate(-20 36 21)" fill="#CE93D8" stroke="#5C4033" stroke-width="1.4"/>
        <ellipse cx="44" cy="21" rx="5" ry="3.8" transform="rotate(20 44 21)" fill="#E1BEE7" stroke="#5C4033" stroke-width="1.4"/>
        <ellipse cx="40" cy="14" rx="4.8" ry="6" fill="#CE93D8" stroke="#5C4033" stroke-width="1.6"/>`
      )
  },
  m: {
    name: "Marigold",
    color: "#FFA726",
    render: () =>
      wrap(
        `${STEM_BASE("#4CAF50", "#66BB6A", 0)}
        ${radialPetals(10, 40, 29, 13, 6.5, 9, "#FB8C00", "#5C4033", 1.5)}
        ${radialPetals(8, 40, 29, 8.5, 5.5, 7, "#FFA726", "#5C4033", 1.3, 22)}
        <circle cx="40" cy="29" r="7" fill="#FFD54F" stroke="#5C4033" stroke-width="1.8"/>`
      )
  },
  n: {
    name: "Narcissus",
    color: "#FFF59D",
    render: () =>
      wrap(
        `${STEM_BASE("#4CAF50", "#66BB6A", -2)}
        ${radialPetals(6, 40, 29, 12.5, 7, 11.5, "#FFFDE7", "#5C4033", 1.8)}
        <circle cx="40" cy="29" r="10.5" fill="#F4C430" stroke="#E65100" stroke-width="2.4"/>
        <circle cx="40" cy="29" r="5.5" fill="#FFB300"/>`
      )
  },
  o: {
    name: "Orchid",
    color: "#BA68C8",
    render: () =>
      wrap(
        `${STEM_BASE("#388E3C", "#66BB6A", 2)}
        <ellipse cx="40" cy="17" rx="8.5" ry="10.5" fill="#CE93D8" stroke="#5C4033" stroke-width="2"/>
        <ellipse cx="22" cy="28" rx="12" ry="8.5" transform="rotate(-12 22 28)" fill="#BA68C8" stroke="#5C4033" stroke-width="2"/>
        <ellipse cx="58" cy="28" rx="12" ry="8.5" transform="rotate(12 58 28)" fill="#BA68C8" stroke="#5C4033" stroke-width="2"/>
        <ellipse cx="30" cy="40" rx="8" ry="10" transform="rotate(24 30 40)" fill="#E1BEE7" stroke="#5C4033" stroke-width="1.8"/>
        <ellipse cx="50" cy="40" rx="8" ry="10" transform="rotate(-24 50 40)" fill="#E1BEE7" stroke="#5C4033" stroke-width="1.8"/>
        <path d="M33 30 Q40 22 47 30 Q46 42 40 44 Q34 42 33 30 Z" fill="#8E24AA" stroke="#5C4033" stroke-width="1.8"/>
        <circle cx="40" cy="31" r="3.6" fill="#F4C430"/>`
      )
  },
  p: {
    name: "Poppy",
    color: "#E53935",
    render: () =>
      wrap(
        `${STEM_BASE("#4CAF50", "#66BB6A", -1)}
        <circle cx="40" cy="17" r="12" fill="#E53935" stroke="#5C4033" stroke-width="2"/>
        <circle cx="27" cy="31" r="12.5" fill="#EF5350" stroke="#5C4033" stroke-width="2"/>
        <circle cx="53" cy="31" r="12.5" fill="#EF5350" stroke="#5C4033" stroke-width="2"/>
        <circle cx="40" cy="37" r="11" fill="#E53935" stroke="#5C4033" stroke-width="2"/>
        <circle cx="40" cy="29" r="7.5" fill="#3E2723" stroke="#5C4033" stroke-width="1.5"/>
        <circle cx="40" cy="29" r="3" fill="#81C784"/>`
      )
  },
  qu: {
    name: "Queen Anne's Lace",
    color: "#F5F5F5",
    render: () =>
      wrap(
        `<path d="M40 91 L40 42 M40 48 L22 31 M40 46 L31 25 M40 46 L49 25 M40 48 L58 31" stroke="#388E3C" stroke-width="3.6" stroke-linecap="round" fill="none"/>
        <path d="M40 76 L20 64 Q26 56 40 70 Z" fill="#4CAF50" stroke="#388E3C" stroke-width="1.8"/>
        <path d="M40 72 L60 60 Q54 52 40 66 Z" fill="#66BB6A" stroke="#388E3C" stroke-width="1.8"/>
        <circle cx="22" cy="29" r="7" fill="#FFFFFF" stroke="#B0BEC5" stroke-width="1.6"/>
        <circle cx="31" cy="22" r="7.5" fill="#FFFFFF" stroke="#B0BEC5" stroke-width="1.6"/>
        <circle cx="49" cy="22" r="7.5" fill="#FFFFFF" stroke="#B0BEC5" stroke-width="1.6"/>
        <circle cx="58" cy="29" r="7" fill="#FFFFFF" stroke="#B0BEC5" stroke-width="1.6"/>
        <circle cx="40" cy="24" r="8.5" fill="#FFFFFF" stroke="#B0BEC5" stroke-width="1.6"/>
        <circle cx="40" cy="24" r="2.8" fill="#8E24AA"/>`
      )
  },
  r: {
    name: "Rose",
    color: "#D81B60",
    render: () =>
      wrap(
        `${STEM_BASE("#388E3C", "#4CAF50", 0)}
        <circle cx="40" cy="28" r="18" fill="#EC407A" stroke="#5C4033" stroke-width="2.2"/>
        <path d="M26 28 Q30 14 44 16 Q56 18 52 32 Q48 42 35 39 Q26 36 30 26 Q34 19 43 21 Q48 24 45 31 Q41 35 36 31 Q35 26 40 26" fill="none" stroke="#880E4F" stroke-width="2.8" stroke-linecap="round"/>
        <path d="M29 41 Q40 48 51 41 Q46 50 40 50 Q34 50 29 41 Z" fill="#4CAF50" stroke="#388E3C" stroke-width="1.6"/>`
      )
  },
  s: {
    name: "Sunflower",
    color: "#F4C430",
    render: () =>
      wrap(
        `${STEM_BASE("#4CAF50", "#66BB6A", 1)}
        ${radialPetals(12, 40, 29, 15, 4.8, 9.5, "#F4C430", "#5C4033", 1.5)}
        <circle cx="40" cy="29" r="12" fill="#5C4033" stroke="#3E2723" stroke-width="2"/>
        <circle cx="35.5" cy="26.5" r="1.8" fill="#F4FAF3"/>
        <circle cx="44.5" cy="26.5" r="1.8" fill="#F4FAF3"/>
        <path d="M35.5 32 Q40 36 44.5 32" stroke="#F4FAF3" stroke-width="1.9" fill="none" stroke-linecap="round"/>`
      )
  },
  t: {
    name: "Tulip",
    color: "#E57373",
    render: () =>
      wrap(
        `<path d="M40 91 L40 46" stroke="#388E3C" stroke-width="6" stroke-linecap="round"/>
        <path d="M40 84 C19 80 14 58 20 44 C32 50 38 66 40 84 Z" fill="#4CAF50" stroke="#388E3C" stroke-width="2"/>
        <path d="M40 80 C61 76 66 56 60 42 C48 48 42 64 40 80 Z" fill="#66BB6A" stroke="#388E3C" stroke-width="2"/>
        <path d="M23 20 L32 30 L40 12 L48 30 L57 20 C60 36 54 48 40 48 C26 48 20 36 23 20 Z" fill="#E57373" stroke="#5C4033" stroke-width="2.4" stroke-linejoin="round"/>
        <path d="M32 30 Q40 44 48 30" fill="none" stroke="#C62828" stroke-width="2" opacity="0.45"/>`
      )
  },
  u: {
    name: "Urn Blossom",
    color: "#4DB6AC",
    render: () =>
      wrap(
        `<path d="M38 91 Q34 58 38 30 Q42 18 52 22" stroke="#388E3C" stroke-width="4.8" stroke-linecap="round" fill="none"/>
        <path d="M36 74 C20 72 16 60 19 50 C28 52 34 62 36 74 Z" fill="#4CAF50" stroke="#388E3C" stroke-width="2"/>
        <path d="M38 66 C54 64 58 54 55 44 C46 46 40 56 38 66 Z" fill="#66BB6A" stroke="#388E3C" stroke-width="2"/>
        <path d="M44 26 Q38 36 42 46 Q50 50 58 46 Q62 36 56 26 Q50 22 44 26 Z" fill="#4DB6AC" stroke="#5C4033" stroke-width="2.2" stroke-linejoin="round"/>
        <path d="M42 46 L46 51 L50 47 L54 51 L58 46" fill="none" stroke="#5C4033" stroke-width="2" stroke-linejoin="round"/>`
      )
  },
  v: {
    name: "Violet",
    color: "#7B1FA2",
    render: () =>
      wrap(
        `${STEM_BASE("#4CAF50", "#66BB6A", -2)}
        <circle cx="31" cy="20" r="10.5" fill="#8E24AA" stroke="#5C4033" stroke-width="2"/>
        <circle cx="49" cy="20" r="10.5" fill="#8E24AA" stroke="#5C4033" stroke-width="2"/>
        <circle cx="26" cy="33" r="10" fill="#AB47BC" stroke="#5C4033" stroke-width="2"/>
        <circle cx="54" cy="33" r="10" fill="#AB47BC" stroke="#5C4033" stroke-width="2"/>
        <circle cx="40" cy="40" r="10.5" fill="#7B1FA2" stroke="#5C4033" stroke-width="2"/>
        <circle cx="40" cy="30" r="5" fill="#F4C430"/>`
      )
  },
  w: {
    name: "Water Lily",
    color: "#F48FB1",
    render: () =>
      wrap(
        `<ellipse cx="40" cy="70" rx="28" ry="12" fill="#4CAF50" stroke="#388E3C" stroke-width="2.4"/>
        <polygon points="40,70 64,63 66,73" fill="#E7F4E9"/>
        <path d="M16 58 Q20 34 32 50 Z" fill="#F8BBD0" stroke="#5C4033" stroke-width="1.8"/>
        <path d="M64 58 Q60 34 48 50 Z" fill="#F8BBD0" stroke="#5C4033" stroke-width="1.8"/>
        <path d="M22 60 Q28 24 40 48 Z" fill="#F48FB1" stroke="#5C4033" stroke-width="1.9"/>
        <path d="M58 60 Q52 24 40 48 Z" fill="#F48FB1" stroke="#5C4033" stroke-width="1.9"/>
        <ellipse cx="40" cy="44" rx="9" ry="17" fill="#FCE4EC" stroke="#5C4033" stroke-width="2"/>
        <circle cx="40" cy="52" r="5.5" fill="#F4C430"/>`
      )
  },
  x: {
    name: "Xeranthemum",
    color: "#EC407A",
    render: () =>
      wrap(
        `${STEM_BASE("#66BB6A", "#81C784", 0)}
        ${radialPetals(8, 40, 29, 13, 3.8, 12, "#F48FB1", "#5C4033", 1.5, 0)}
        ${radialPetals(8, 40, 29, 11, 3.2, 9.5, "#EC407A", "#5C4033", 1.3, 22.5)}
        <circle cx="40" cy="29" r="7" fill="#FFF3C4" stroke="#5C4033" stroke-width="1.8"/>`
      )
  },
  y: {
    name: "Yarrow",
    color: "#FDD835",
    render: () =>
      wrap(
        `<path d="M40 91 L40 42 M40 50 L24 34 M40 46 L56 34" stroke="#388E3C" stroke-width="4.5" stroke-linecap="round" fill="none"/>
        <path d="M40 78 C24 76 18 66 20 58 C30 60 38 68 40 78 Z" fill="#4CAF50" stroke="#388E3C" stroke-width="1.8"/>
        <path d="M40 74 C56 72 62 62 60 54 C50 56 42 64 40 74 Z" fill="#66BB6A" stroke="#388E3C" stroke-width="1.8"/>
        <circle cx="24" cy="31" r="8" fill="#FDD835" stroke="#5C4033" stroke-width="1.8"/>
        <circle cx="33" cy="22" r="8.5" fill="#FFEB3B" stroke="#5C4033" stroke-width="1.8"/>
        <circle cx="47" cy="22" r="8.5" fill="#FFEB3B" stroke="#5C4033" stroke-width="1.8"/>
        <circle cx="56" cy="31" r="8" fill="#FDD835" stroke="#5C4033" stroke-width="1.8"/>
        <circle cx="40" cy="27" r="9.5" fill="#F4C430" stroke="#5C4033" stroke-width="1.9"/>`
      )
  },
  z: {
    name: "Zinnia",
    color: "#FF8A65",
    render: () =>
      wrap(
        `${STEM_BASE("#4CAF50", "#66BB6A", 1)}
        ${radialPetals(10, 40, 29, 13, 6.2, 10, "#FF5252", "#5C4033", 1.6, 0)}
        ${radialPetals(8, 40, 29, 9, 4.8, 7.2, "#FFAB40", "#5C4033", 1.3, 22.5)}
        <circle cx="40" cy="29" r="6" fill="#5C4033"/>
        <circle cx="40" cy="29" r="2.6" fill="#F4C430"/>`
      )
  }
};

export function getFlowerMeta(soundId) {
  return FLOWERS[soundId] || FLOWERS.d;
}

export function renderFlowerSvg(soundId) {
  return getFlowerMeta(soundId).render();
}
