# Credits

Outside work adapted in the mobile app. Each file also credits its source at the top.

| What | Where in this app | Source | Terms |
|---|---|---|---|
| Crowd of people walking by on the welcome and sign-in | `src/components/crowd/` | "Canvas crowd" (skiper39) from [Skiper UI](https://skiper-ui.com), by [gxuri](https://gxuri.me), itself adapted from [a CodePen by zadvorsky](https://codepen.io/zadvorsky/pen/xxwbBQV) | Free component; attribution to Skiper UI required |
| The roll that brings in TODAY. on the welcome | `src/components/HeadlineOpening.js` | After TextRoll (skiper58) from [Skiper UI](https://skiper-ui.com), by gxuri | Credited as Skiper UI's free components are |
| The coloured G on "Continue with Google" | `assets/google-g.png` | Google's "G" logo, from its [sign-in branding guidelines](https://developers.google.com/identity/branding-guidelines) | Used as those guidelines ask, unaltered, on a Google sign-in button |
| The people in the crowd | `assets/peeps/` | [Open Peeps](https://www.openpeeps.com) by Pablo Stanley, cut from the sheet skiper39 uses | CC0 (public domain) |
| Look of the dithered streetcar | `src/components/dither/` | Modelled on cult-ui's hero-dithering, which uses Paper's Dithering shader (@paper-design/shaders-react); the shader and both streetcar scenes were written for this app | No code copied |

The code pieces were rewritten for React Native: the originals draw on a web `<canvas>` or animate on hover, neither of which exists on a phone.
