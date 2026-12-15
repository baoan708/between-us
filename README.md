# Between Us — Kean Vo
An interactive art project about connection and distance. Each visitor becomes a light in a shared space. Inspired by my experience as an international student living far away from my family and friends, the piece explores how people can still feel connected despite physical separation. When visitors move closer together, their lights interact in real time; when they leave, their lights fade away.

## Run locally
Install Node.js 22 or newer. Run `node server.js` and open http://localhost:3000 in two browser tabs. Move the cursor or touch the canvas. No dependencies are required.

## Deploy
Upload the files inside this folder to a new public GitHub repository. On Render, create a Web Service and connect that repo. Use Node runtime, build command `npm install`, start command `npm start`, and the free instance if available. Open the live URL in two devices or tabs and verify the interaction. Submit the GitHub repository URL and Render live URL to Canvas.

## How it works
A Node.js HTTP server serves the website and upgrades WebSocket connections at /live. It assigns each client a light and broadcasts movement, arrivals, and departures to connected browsers. A canvas draws the shared state with trails, glows, and proximity-based connections.
