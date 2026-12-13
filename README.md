# Five Nights at the Lantern House

A night-watch survival game from Miftah Studios. Keep one lamp lit until dawn.

Play: https://miftahstudios.github.io/lantern-house/

## Run it locally

    npm start

Then open http://localhost:3001/.

## Checks

    npm run verify                    the rules, in Node
    npm ci                            needed once for the two below (uses Microsoft Edge)
    node tools/sound-check.mjs        measures the sounds
    node tools/browser-check.mjs      plays the game in a browser, pictures in shots/

Set `LANTERN_URL` to the address of a deployed build to check that one instead.
