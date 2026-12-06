# Credits

Outside work adapted in the mobile app. Each file also credits its source at the top.

| What | Where in this app | Source | Terms |
|---|---|---|---|
| Crowd of people walking by on sign-in | `src/components/crowd/` | "Canvas crowd" (skiper39) from [Skiper UI](https://skiper-ui.com), by [gxuri](https://gxuri.me), itself adapted from [a CodePen by zadvorsky](https://codepen.io/zadvorsky/pen/xxwbBQV) | Free component; attribution to Skiper UI required |
| Rolling headline on sign-in | `src/components/TextRoll.js` | TextRoll (skiper58) from [Skiper UI](https://skiper-ui.com), by gxuri | Credited as Skiper UI's free components are |
| The people in the crowd | `assets/peeps/` | [Open Peeps](https://www.openpeeps.com) by Pablo Stanley, cut from the sheet skiper39 uses | CC0 (public domain) |
| St. Charles streetcar opening and splash | `src/components/stcharles/`, `assets/splash-stcharles.png` | Drawn for this app as vector shapes, in the Open Peeps ink style, from reference photos of the RTA's Perley Thomas 900-series cars on St. Charles Avenue | Original drawing; no photo or artwork copied |
| Look of the dithered streetcar | `src/components/dither/` | Modelled on cult-ui's hero-dithering, which uses Paper's Dithering shader (@paper-design/shaders-react); the shader and both streetcar scenes were written for this app | No code copied |

The code pieces were rewritten for React Native: the originals draw on a web `<canvas>` or animate on hover, neither of which exists on a phone.
