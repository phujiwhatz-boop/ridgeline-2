# Ridgeline

A first-person ski bike game in the browser, with lobbies so you can ride and race with friends.

## Put it online (GitHub Pages, free)

1. Make a free account at github.com if you don't have one.
2. Click **New repository**. Name it `ridgeline` and set it to **Public**.
3. On the new repo page, click **uploading an existing file**. Drag in everything from this folder, including the `lib` folder, then click **Commit changes**.
4. Go to **Settings → Pages**. Under "Branch" pick `main` and `/ (root)`, then **Save**.
5. After a minute your game is live at `https://YOUR-USERNAME.github.io/ridgeline/`.

Send that link to your friends. Everyone needs to use the same link.

To update the game later, upload the changed files to the same repo. They replace the old ones.

## Play together

1. Everyone opens the game link and waits for the mountain to load.
2. One person clicks **Multiplayer → Host a game** and gets a 5-letter code.
3. Friends click **Multiplayer**, type the code and click **Join**. Up to 8 riders.
4. The host picks **Free ride** or **Race**, and the weather, then clicks **Start game**.
5. In a race everyone starts together, and the lobby standings show on the right.
6. Press **Esc → Multiplayer lobby** to chat, warp to a friend ("Go to"), or, if you're the host, start the next race.

### How it works and what to know

- The host's browser runs the lobby. If the host closes the game, the lobby ends.
- Browsers connect to each other directly. PeerJS's free service (0.peerjs.com) introduces them, so you don't need your own server.
- Some school or work networks block direct connections or that service. If friends can't join, try a home network or a phone hotspot.

## Run it on your own computer

Opening `index.html` by double-clicking may not load everything. Instead, from this folder run:

```
python3 -m http.server 8000
```

and open http://localhost:8000.

## Files

- `index.html`: the page and all the menus
- `core.js`, `weather.js`, `models.js`, `bike.js`, `world_fixed.js`, `world.js`, `map3d.js`, `garage.js`, `races.js`, `game.js`: the game
- `mp.js`: multiplayer lobbies
- `lib/three.min.js`, `lib/peerjs.min.js`: libraries, included so the game doesn't depend on other websites


## Bear Valley map data

The Bear Valley resort option uses ski-run and aerialway alignments from the supplied OpenStreetMap extract (`map.osm`). The game converts those geographic paths into its local terrain coordinates and builds a playable terrain around the mapped lift-served ridges. OpenStreetMap data is available under the Open Database License (ODbL): https://www.openstreetmap.org/copyright. The terrain elevations and visual details are procedural approximations; the supplied extract does not provide a complete elevation model.

## Bear Valley elevation terrain

Bear Valley uses the supplied OpenStreetMap ski-run and lift geometry. On startup, `dem.js` queries the official USGS 3DEP Seamless 1-meter DEM index for the resort extent and downloads intersecting GeoTIFF elevation tiles when coverage is available. It resamples those bare-earth elevations onto the game's terrain grid. If USGS 1-meter coverage is incomplete or the service is unavailable, the game reports that status and uses the included procedural fallback rather than pretending the fallback is real elevation data.

The terrain grid is approximately 2.6 m in ground spacing; the source DEM is queried at 1 m. The game grid is coarser than the source to keep the playable resort performant.
