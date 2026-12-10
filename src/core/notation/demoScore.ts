/**
 * Built-in multi-track alphaTex demo score so users can immediately test
 * playback, tempo/speed trainer, loop ranges, metronome, count-in, and mixer
 * right after opening AlphaGuitar.
 */
export const DEMO_SCORE_ALPHATEX = `
\\title "Midnight Riff (Demo)"
\\subtitle "AlphaGuitar Multi-Track Preview"
\\artist "AlphaGuitar Studio"
\\tempo 116

\\track ("Lead Guitar" "Lead")
  \\staff {score tabs}
  \\instrument "electricguitaroverdriven"
  \\tuning (E4 B3 G3 D3 A2 E2)
  :4 r r r r |
  :4 r r r r |
  :8 12.1{v} 15.1 14.1 12.1 15.2 12.1 14.1 12.1 |
  :8 15.2{h} 17.2 15.2 12.2 :4 14.3{v} 12.3 |
  :8 12.1 15.1 17.1{b (0 4 4 0)} 15.1 14.1 12.1 15.2 12.2 |
  :4 14.3{s} 12.3 :2 12.3{v} |
  :8 0.1 3.1 5.1 7.1 8.1 7.1 5.1 3.1 |
  :2 0.1{v} 12.1{nh} |

\\track ("Rhythm Guitar" "Rhythm")
  \\staff {score tabs}
  \\instrument "electricguitardistortion"
  \\tuning (E4 B3 G3 D3 A2 E2)
  :8 (0.6{pm} 2.5{pm}) 0.6{pm} 0.6{pm} (3.6 5.5) 0.6{pm} (5.6 7.5) 0.6{pm} (3.6 5.5) |
  :8 (0.6{pm} 2.5{pm}) 0.6{pm} 0.6{pm} (7.6 9.5) (5.6 7.5) (3.6 5.5) :4 (2.6 4.5) |
  :8 (0.6 2.5) 0.6{pm} 0.6{pm} (3.6 5.5) 0.6{pm} (5.6 7.5) 0.6{pm} (3.6 5.5) |
  :8 (0.6 2.5) 0.6{pm} 0.6{pm} (7.6 9.5) (5.6 7.5) (3.6 5.5) :4 (2.6 4.5) |
  :8 (8.6 10.5) 8.6{pm} 8.6{pm} (8.6 10.5) (10.6 12.5) 10.6{pm} 10.6{pm} (10.6 12.5) |
  :8 (7.6 9.5) 7.6{pm} 7.6{pm} (7.6 9.5) :4 (5.6 7.5) (3.6 5.5) |
  :8 (0.6{pm} 2.5{pm}) 0.6{pm} (3.6 5.5) 0.6{pm} (5.6 7.5) 0.6{pm} (7.6 9.5) (5.6 7.5) |
  :2 (0.6 2.5 2.4) (0.6 2.5 2.4) |

\\track ("Electric Bass" "Bass")
  \\staff {tabs}
  \\instrument "electricbasspick"
  \\tuning (G2 D2 A1 E1)
  :8 0.4 0.4 0.4 3.4 0.4 5.4 0.4 3.4 |
  :8 0.4 0.4 0.4 7.4 5.4 3.4 :4 2.4 |
  :8 0.4 0.4 0.4 3.4 0.4 5.4 0.4 3.4 |
  :8 0.4 0.4 0.4 7.4 5.4 3.4 :4 2.4 |
  :8 8.4 8.4 8.4 8.4 10.4 10.4 10.4 10.4 |
  :8 7.4 7.4 7.4 7.4 :4 5.4 3.4 |
  :8 0.4 0.4 3.4 0.4 5.4 0.4 7.4 5.4 |
  :2 0.4 0.4 |
`;
