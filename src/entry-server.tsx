// @refresh reload
import { createHandler, StartServer } from "@solidjs/start/server";

export default createHandler(() => (
  <StartServer
    document={({ assets, children, scripts }) => (
      <html lang="en">
        <head>
          <meta charset="utf-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1" />
          <title>Game Dev Grab Bag Tools</title>
          <meta name="title" content="Game Dev Grab Bag Tools" />
          <meta
            name="description"
            content="Free client and desktop tools for game developers. Generate seamless loops, pixel art, tileable textures, LUTs, and normal maps instantly."
          />
          <meta
            name="keywords"
            content="game dev tools, procedural textures, pixel art generator, seamless texture maker, normal map generator, noise synthesizer, skybox generator"
          />

          <meta property="og:type" content="website" />
          <meta property="og:title" content="Game Dev Grab Bag Tools" />
          <meta
            property="og:description"
            content="Privacy-focused, high-performance asset tools for game developers."
          />
          <meta property="twitter:card" content="summary_large_image" />
          <meta property="twitter:title" content="Game Dev Grab Bag Tools" />
          <meta
            property="twitter:description"
            content="Accelerate your game dev workflow with professional-grade browser tools."
          />
          <link rel="preconnect" href="https://fonts.googleapis.com" />
          <link rel="preconnect" href="https://fonts.gstatic.com" />
          <link
            href="https://fonts.googleapis.com/css2?family=Google+Sans+Code:ital,wght@0,300..800;1,300..800&family=Google+Sans+Flex:opsz,wght@6..144,1..1000&family=Inter:ital,opsz,wght@0,14..32,100..900;1,14..32,100..900&family=Noto+Sans:ital,wght@0,100..900;1,100..900&display=swap"
            rel="stylesheet"
          />
          <link
            href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;700&display=swap"
            rel="stylesheet"
          />
          <script
            defer
            src="https://cloud.umami.is/script.js"
            data-website-id="43764a2d-c651-40a5-833b-8364a7ec981e"
          ></script>
          <link rel="icon" href="/favicon.ico" />
          {assets}
        </head>
        <body>
          <div id="app">{children}</div>
          {scripts}
        </body>
      </html>
    )}
  />
));
