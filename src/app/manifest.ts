import type { MetadataRoute } from "next";

/** iPhones and iPads only allow web push from a Home Screen app, which needs a standalone manifest. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Save the Noms",
    short_name: "Noms",
    description: "A demo food rescue coordination app.",
    start_url: "/",
    display: "standalone",
    background_color: "#fffaf0",
    theme_color: "#047a4e",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
